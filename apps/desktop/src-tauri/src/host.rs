//! Private broker API. Only the host may open or revoke a turn.
//! A mutable borrow under the managed mutex spans preparation and commit.
use crate::presentation::{Binding, Presentations, Verified};
use crate::transport::Controller;
use dyui_scene_store::{
    AdmissionFence, Author, Candidate, Event, Presentation, Profile, SceneStore, SubmitBatch,
};
use serde_json::{json, Value};
use std::{
    path::Path,
    sync::{Arc, Mutex, RwLock},
    time::{Instant, SystemTime, UNIX_EPOCH},
};
use ulid::Ulid;

#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error(transparent)]
    Io(#[from] std::io::Error),
    #[error(transparent)]
    Store(#[from] dyui_scene_store::Error),
    #[error(transparent)]
    Json(#[from] serde_json::Error),
    #[error("trusted controller unavailable or invalid response")]
    Protocol,
    #[error("scene controller disconnected")]
    Disconnected,
    #[error("provider request failed")]
    Provider(&'static str),
    #[error("scene admission denied")]
    Denied,
    #[error("scene validation rejected the batch: {0}")]
    Rejected(String),
}
pub type Result<T> = std::result::Result<T, Error>;

// Exists only on the stack of one admitted foreground submission. A preview
// is rolled back before releasing the mutex for rasterization and model I/O.
#[derive(Default)]
pub(crate) struct VisualPass {
    stamp: Option<Value>,
    proof: Option<Value>,
    pub frame: Option<Value>,
}

#[derive(serde::Deserialize, serde::Serialize)]
#[serde(deny_unknown_fields)]
pub struct StoryStage {
    label: String,
    symbol: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    detail: Option<String>,
}

fn story_line(text: &str, max: usize) -> bool {
    !text.trim().is_empty() && text.encode_utf16().count() <= max && !text.contains(['\n', '\r'])
}

// Agent input is intentionally narrower than the persisted stage schema.
// Old recordings keep their local artwork, shots and cue timings on replay.
#[derive(serde::Deserialize, serde::Serialize)]
#[serde(deny_unknown_fields)]
pub struct Participant {
    id: String,
    label: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    glyph: Option<String>,
}

#[derive(serde::Deserialize, serde::Serialize)]
#[serde(deny_unknown_fields)]
pub struct Transfer {
    from: String,
    to: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    label: Option<String>,
}

#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct SceneCue {
    caption: String,
    visible: Vec<String>,
    focus: Option<String>,
    #[serde(default)]
    routes: Vec<Transfer>,
}

impl SceneCue {
    fn compile(self, actors: &[Participant]) -> Result<Value> {
        let cast: std::collections::HashSet<_> = self.visible.iter().collect();
        let ids: Vec<_> = actors
            .iter()
            .filter(|a| cast.contains(&a.id))
            .map(|a| &a.id)
            .collect();
        if ids.is_empty() || ids.len() != self.visible.len() || cast.len() != ids.len() {
            return Err(Error::Rejected("Use each visible actor ID once".into()));
        }
        // Preserve cast order across cues, regardless of set enumeration.
        // Only the host chooses row breaks. The renderer fits them to the viewport.
        let columns = ((ids.len() as f64 * 1.6).sqrt().ceil() as usize).min(ids.len());
        let rows: Vec<_> = ids.chunks(columns).collect();
        let mut cue = json!({"caption": self.caption, "rows":rows,"routes": self.routes});
        if let Some(focus) = self.focus {
            cue["focus"] = json!(focus);
        }
        Ok(cue)
    }
}

pub(crate) fn stage_context(props: &Value) -> Option<Value> {
    // Never teach the agent to re-submit legacy renderer fields on update.
    let select = |value: &Value, keys: &[&str]| {
        let mut out = json!({});
        for key in keys {
            if let Some(v) = value.get(*key) {
                out[*key] = v.clone();
            }
        }
        out
    };
    let actors: Vec<_> = props["actors"]
        .as_array()?
        .iter()
        .map(|a| select(a, &["id", "label", "glyph"]))
        .collect();
    let mut cues = Vec::new();
    for cue in props["cues"].as_array()? {
        let mut item = select(cue, &["caption", "focus"]);
        item["visible"] = json!(cue["rows"]
            .as_array()?
            .iter()
            .filter_map(Value::as_array)
            .flatten()
            .filter(|id| *id != "-")
            .collect::<Vec<_>>());
        if let Some(routes) = cue["routes"].as_array() {
            item["routes"] = json!(routes
                .iter()
                .map(|r| select(r, &["from", "to", "label"]))
                .collect::<Vec<_>>());
        }
        cues.push(item);
    }
    Some(json!({"title":props["title"],"actors":actors,"cues":cues}))
}

// Generated drawings have local geometry only. Scene layout and presentation
// remain host responsibilities. An instance can replace text, never code.
#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct FigurePart {
    id: String,
    label: String,
    path: String,
    detail: String,
    parent: Option<String>,
    after: Option<String>,
    motion: Option<String>,
}

#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PartValue {
    id: String,
    detail: String,
}

#[derive(serde::Deserialize)]
#[serde(tag = "type", deny_unknown_fields)]
pub enum SceneContent {
    #[serde(rename = "spawn_component")]
    Figure { title: String, parts: Vec<FigurePart> },
    #[serde(rename = "spawn_instance")]
    Instance { title: String, from: String, values: Vec<PartValue> },
    #[serde(rename = "spawn_prose")]
    Prose { text: String },
    #[serde(rename = "spawn_flow")]
    Flow { steps: Vec<String> },
    // The registered performance module validates the nested semantic schema
    // before any of these fields can be persisted or enter a display plan.
    #[serde(rename = "spawn_studio")]
    Studio {
        title: String,
        background: String,
        finish: Option<String>,
        steps: Vec<String>,
        semantic: Option<Value>,
        frames: Vec<Value>,
        tracks: Option<Vec<Value>>,
    },
    #[serde(rename = "spawn_composition")]
    Composition {
        title: String,
        background: Option<String>,
        accent: Option<String>,
        font: Option<String>,
        views: Option<Vec<String>>,
        parts: Vec<Value>,
    },
    #[serde(rename = "spawn_trace")]
    Trace { title: String, program: Value },
    #[serde(rename = "spawn_cinema")]
    Cinema {
        title: String,
        background: String,
        scenery: Option<Vec<Value>>,
        actors: Vec<Value>,
        cues: Vec<Value>,
    },
    #[serde(rename = "spawn_performance")]
    Performance {
        title: String,
        structure: String,
        actors: Vec<Value>,
        cues: Vec<Value>,
    },
    #[serde(rename = "spawn_stage")]
    Stage {
        title: String,
        actors: Vec<Participant>,
        cues: Vec<SceneCue>,
    },
    #[serde(rename = "spawn_subject")]
    Subject {
        title: String,
        detail: String,
        glyph: Option<String>,
    },
    #[serde(rename = "spawn_diagram")]
    Diagram { title: String, code: String },
    #[serde(rename = "spawn_visual")]
    Visual {
        title: String,
        caption: Option<String>,
        layers: Vec<Value>,
    },
    #[serde(rename = "spawn_story")]
    Story {
        title: String,
        relation: String,
        stages: Vec<StoryStage>,
    },
}

impl SceneContent {
    pub(crate) fn into_props(self) -> Result<(&'static str, Value)> {
        match self {
            Self::Figure { title, parts } => {
                if !(2..=12).contains(&parts.len()) || !story_line(&title,80) {
                    return Err(Error::Rejected("Use 2 to 12 named parts and a short title.".into()));
                }
                let mut slots = Vec::new();
                let mut values = Vec::new();
                let mut seen = std::collections::HashSet::new();
                let mut articulated = false;
                for part in parts {
                    let mut slot = json!({"id":part.id,"label":part.label,"path":part.path});
                    for (key, link) in [("parent",part.parent),("after",part.after)] {
                        if let Some(id) = link {
                            if !seen.contains(&id) {
                                return Err(Error::Rejected("Use only earlier part IDs for parent and after.".into()));
                            }
                            slot[key] = json!(id);
                            articulated = true;
                        }
                    }
                    if !seen.insert(part.id.clone()) {
                        return Err(Error::Rejected("Use unique part IDs per drawing.".into()));
                    }
                    if let Some(motion) = part.motion {
                        slot["motion"] = json!(motion);
                        articulated = true;
                    }
                    slots.push(slot);
                    values.push(json!({"id":part.id,"detail":part.detail}));
                }
                let design = json!({"version":if articulated {2} else {1},"parts":slots});
                let hash = dyui_scene_store::canonical_hash(&design)?;
                Ok((if articulated {"assembly"} else {"figure"},json!({"title":title,"design":design,"designHash":hash,"values":values})))
            }
            Self::Prose { text }
                if !text.trim().is_empty() && text.encode_utf16().count() <= 8192 =>
            {
                Ok(("prose", json!({"text":text})))
            }
            Self::Studio { title, background, finish, steps, frames, tracks, semantic } => {
                let mut props = json!({"title":title,"background":background,"steps":steps,"frames":frames});
                if let Some(finish) = finish {
                    if !matches!(finish.as_str(), "flat" | "alloy" | "section" | "luminous") {
                        return Err(Error::Denied);
                    }
                    props["finish"] = json!(finish);
                }
                if let Some(tracks) = tracks {
                    props["tracks"] = json!(tracks);
                }
                if let Some(graph) = semantic { props["semantic"] = graph; }
                Ok(("studio", props))
            }
            Self::Composition { title, background, accent, font, views, parts }
                if story_line(&title, 80) && (1..=40).contains(&parts.len()) =>
            {
                let mut props = json!({"title":title,"parts":parts});
                for (key, value) in [("background", background), ("accent", accent), ("font", font)] {
                    if let Some(token) = value {
                        props[key] = json!(token);
                    }
                }
                if let Some(labels) = views {
                    props["views"] = json!(labels);
                }
                Ok(("composition", props))
            }
            Self::Trace { title, program } if story_line(&title, 64) => {
                Ok(("execution-trace", json!({"title":title,"program":program})))
            }
            Self::Cinema { title, background, scenery, actors, cues }
                if story_line(&title, 80)
                    && (1..=12).contains(&actors.len())
                    && (1..=12).contains(&cues.len()) =>
            {
                let mut props = json!({"title":title,"background":background,"actors":actors,"cues":cues});
                if let Some(layers) = scenery {
                    props["scenery"] = json!(layers);
                }
                Ok(("cinema", props))
            }
            Self::Performance {
                title,
                structure,
                actors,
                mut cues,
            } if story_line(&title, 80)
                && (1..=24).contains(&actors.len())
                && (1..=24).contains(&cues.len()) =>
            {
                // Resolve implicit visibility before validation and persistence. Explicit
                // partial casts still need a repair, and old recordings remain unchanged.
                if structure == "comparison" || (structure == "cycle" && (3..=6).contains(&actors.len())) {
                    let cast = Value::Array(actors.iter().map(|a| a["id"].clone()).collect());
                    for cue in &mut cues {
                        if let Some(fields) = cue.as_object_mut() {
                            fields.entry("visible").or_insert_with(|| cast.clone());
                        }
                    }
                }
                // Keep a short loop spatially legible when the active path changes.
                if structure == "cycle" && (3..=6).contains(&actors.len()) {
                    let order: Vec<_> = actors.iter().map(|a| &a["id"]).collect();
                    if cues.iter().any(|cue| {
                        cue["visible"].as_array().is_none_or(|ids| {
                            !ids.iter().eq(order.iter().copied())
                        })
                    }) {
                        return Err(Error::Rejected(
                            "Keep the full short cycle visible. In every cue list all actors in cast order in visible. Change focus, states and active routes instead.".into(),
                        ));
                    }
                }
                // A comparison must support simultaneous inspection. Reject
                // disjoint slides before the first write, with a repair hint.
                if structure == "comparison" && (actors.len() < 2 || cues.iter().any(|cue| {
                    cue["visible"].as_array().map(Vec::len) != Some(actors.len())
                })) {
                    return Err(Error::Rejected(
                        "Keep all alternatives visible together in every comparison cue. Include all actor IDs in visible, show the changed states side by side and use routes for real flows.".into(),
                    ));
                }
                Ok((
                    "performance",
                    json!({"title":title,"structure":structure,"actors":actors,"cues":cues}),
                ))
            }
            Self::Stage {
                title,
                actors,
                cues,
            } if story_line(&title, 80)
                && (1..=32).contains(&actors.len())
                && (1..=24).contains(&cues.len()) =>
            {
                let cues = cues
                    .into_iter()
                    .map(|cue| cue.compile(&actors))
                    .collect::<Result<Vec<_>>>()?;
                Ok(("stage", json!({"title":title,"actors":actors,"cues":cues})))
            }
            Self::Subject {
                title,
                detail,
                glyph,
            } if story_line(&title, 48) && story_line(&detail, 240) => {
                // One registered instance per independently addressable subject.
                let actor = Participant {
                    id: "subject".into(),
                    label: title.clone(),
                    glyph,
                };
                Ok((
                    "stage",
                    json!({"title":title,"actors":[actor],
                    "cues":[{"caption":detail,"rows":[["subject"]]}]}),
                ))
            }
            Self::Diagram { title, code }
                if story_line(&title, 80)
                    && !code.trim().is_empty()
                    && code.encode_utf16().count() <= 8192 =>
            {
                Ok(("mermaid", json!({"title":title,"code":code})))
            }
            Self::Visual {
                title,
                caption,
                layers,
            } => {
                if !(1..=32).contains(&layers.len())
                    || !story_line(&title, 44)
                    || caption.as_ref().is_some_and(|s| !story_line(s, 96))
                {
                    return Err(Error::Rejected(
                        "Check drawing title, caption and layer count".into(),
                    ));
                }
                let mut props = json!({"title":title,"layers":layers});
                if let Some(text) = caption {
                    props["caption"] = json!(text);
                }
                Ok(("portal", props))
            }
            Self::Story {
                title,
                relation,
                stages,
            } => {
                let count = match relation.as_str() {
                    "cycle" => 3..=4,
                    "sequence" => 2..=4,
                    "compare" => 2..=2,
                    _ => return Err(Error::Rejected("Unknown story relation".into())),
                };
                if !count.contains(&stages.len())
                    || !story_line(&title, 64)
                    || !stages.iter().all(|s| {
                        story_line(&s.label, 36)
                            && story_line(&s.symbol, 16)
                            && s.detail.as_ref().is_none_or(|text| story_line(text, 72))
                    })
                {
                    return Err(Error::Rejected(
                        "Check story stage count and label lengths".into(),
                    ));
                }
                // The catalog verifies each symbol against the registered vocabulary.
                Ok((
                    "story",
                    json!({"title":title,"relation":relation,"stages":stages}),
                ))
            }
            Self::Flow { steps }
                if (2..=8).contains(&steps.len())
                    && steps.iter().all(|s| {
                        !s.trim().is_empty()
                            && s.encode_utf16().count() <= 96
                            && !s.contains(['\n', '\r'])
                    }) =>
            {
                Ok(("flow", json!({"steps":steps})))
            }
            _ => Err(Error::Denied),
        }
    }
}

fn id() -> String {
    Ulid::generate().to_string()
}
fn wall() -> Result<i64> {
    Ok(SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|_| Error::Protocol)?
        .as_millis() as i64)
}

// Window callbacks signal invalidation before waiting for the host mutex.
// This also fences a slow sidecar response inside the native writer transaction.
#[derive(Clone, Default)]
pub struct ViewClock(Arc<RwLock<u64>>);
impl ViewClock {
    pub fn invalidate(&self) -> u64 {
        let mut epoch = self.0.write().expect("window generation lock");
        *epoch += 1;
        *epoch
    }
    pub(crate) fn read(&self) -> u64 {
        *self.0.read().expect("window generation lock")
    }
}

struct Fence<'a> {
    clock: &'a ViewClock,
    admitted_at: u64,
    request: &'a SubmitBatch,
    turn: &'a str,
    generation: u64,
    stamp: &'a Value,
    prepared_events: &'a Value,
    plan: Candidate,
}

impl AdmissionFence for Fence<'_> {
    fn matches_event(&self, ordinal: usize, hash: &str) -> bool {
        self.prepared_events[ordinal]["hash"] == hash
    }

    fn commit_if_current(
        &self,
        _request: &SubmitBatch,
        commit: impl FnOnce() -> std::result::Result<(), dyui_scene_store::Error>,
    ) -> std::result::Result<(), dyui_scene_store::Error> {
        let generation = self
            .clock
            .0
            .read()
            .map_err(|_| dyui_scene_store::Error::NotAdmitted)?;
        if *generation != self.admitted_at {
            return Err(dyui_scene_store::Error::NotAdmitted);
        }
        commit()
    }

    fn verified_candidate(&self, request: &SubmitBatch) -> Option<&Candidate> {
        (self.clock.read() == self.admitted_at
            && std::ptr::eq(request, self.request)
            && self.turn == request.agent_beat.turn_id
            && self.stamp["generation"] == self.generation
            && self.stamp["candidateId"] == self.plan.id)
            .then_some(&self.plan)
    }
}

pub struct SceneHost {
    // Only native-verified selections. View hints never rewrite past folds.
    attention: std::collections::VecDeque<(String, i64)>,
    importing_csv: Option<dyui_scene_store::CsvSnapshot>,
    last_selection: Option<(Value, String)>,
    cancel_token: Option<String>,
    stream: Option<SceneStream>,
    view_id: String,
    #[cfg(windows)]
    agent: Option<crate::agent_process::Runtime>,
    resources: std::path::PathBuf,
    pending_scope: Option<Value>,
    admitted_handoff: Option<Value>,
    background: std::collections::HashMap<String, (String, Arc<std::sync::atomic::AtomicBool>)>,
    question_cancel: Option<Arc<std::sync::atomic::AtomicBool>>,
    clock: ViewClock,
    admitted_at: u64,
    store: SceneStore,
    profile: Profile,
    controller: Option<Controller>,
    // One entry per complete, verified receipt. No event payloads are cached here.
    save_ends: Vec<i64>,
    frozen: Option<(i64, Controller)>,
    turn: Option<String>,
    generation: u64,
    components: std::collections::BTreeMap<String, Value>,
    theme: Value,
    catalog_digest: String,
    foreground: Option<Value>,
    presentations: Presentations,
    delivery: Option<tauri::ipc::Channel<Value>>,
    focused_since: Option<Instant>,
    usable_view: bool,
}

impl SceneHost {
    pub fn open(dir: &Path, resources: &Path) -> Result<Self> {
        let mut controller = Controller::start(resources)?;
        let reply = controller.call(json!({"type":"init"}))?;
        if reply["type"] != "catalog" {
            return Err(Error::Protocol);
        }
        let seed = &reply["seed"];
        let mut components = std::collections::BTreeMap::new();
        for def in seed["components"].as_array().ok_or(Error::Protocol)? {
            let name = def["componentId"].as_str().ok_or(Error::Protocol)?;
            let identity = json!({"kind":def["kind"],"componentId":name,"version":def["version"],"hash":def["hash"]});
            if components.insert(name.to_owned(), identity).is_some() {
                return Err(Error::Protocol);
            }
        }
        std::fs::create_dir_all(dir)?;
        let mut store = SceneStore::open(dir.join("scene.sqlite3"))?;
        store.interrupt_unfinished_questions()?;
        let profile = store.bootstrap(seed, &controller.module_digests, &id(), wall()?)?;
        let save_ends = Self::replay_session(
            &mut controller,
            &profile.session_id,
            profile.head,
            |first| Ok(store.next_range(&profile.session_id, first)?),
        )?;
        Ok(Self {
            importing_csv: None,
            last_selection: None,
            attention: Default::default(),
            cancel_token: None,
            stream: None,
            view_id: id(),
            #[cfg(windows)]
            agent: None,
            resources: resources.to_owned(),
            pending_scope: None,
            admitted_handoff: None,
            background: Default::default(),
            question_cancel: None,
            store,
            clock: ViewClock::default(),
            admitted_at: 0,
            profile,
            controller: Some(controller),
            save_ends,
            frozen: None,
            turn: None,
            generation: 0,
            components,
            theme: seed["theme"]["hash"].clone(),
            catalog_digest: dyui_scene_store::canonical_hash(seed)?,
            foreground: None,
            presentations: Presentations::default(),
            delivery: None,
            focused_since: None,
            usable_view: false,
        })
    }

    fn replay_session(
        channel: &mut Controller,
        session: &str,
        head: i64,
        mut next: impl FnMut(i64) -> Result<Value>,
    ) -> Result<Vec<i64>> {
        if channel.call(json!({"type":"open","sessionId":session}))?["type"] != "opened" {
            return Err(Error::Protocol);
        }
        let mut ends = Vec::new();
        let mut seq = 0;
        while seq < head {
            let range = next(seq + 1)?;
            let last = range["last"]
                .as_i64()
                .filter(|n| *n > seq && *n <= head)
                .ok_or(Error::Protocol)?;
            let ack = channel.call(json!({"type":"restore","range":range}))?;
            if ack["type"] != "restored" || ack["rev"] != last {
                return Err(Error::Protocol);
            }
            ends.push(last);
            seq = last;
        }
        let ack = channel.call(json!({"type":"ready","head":head}))?;
        if ack["type"] != "ready" || ack["rev"] != head {
            return Err(Error::Protocol);
        }
        Ok(ends)
    }

    fn new_controller(resources: &Path, catalog_digest: &str) -> Result<Controller> {
        let mut controller = Controller::start(resources)?;
        let init = controller.call(json!({"type":"init"}))?;
        if init["type"] != "catalog"
            || dyui_scene_store::canonical_hash(&init["seed"])? != catalog_digest
        {
            return Err(Error::Protocol);
        }
        Ok(controller)
    }

    fn recover_controller(&self) -> Result<Controller> {
        let mut controller = Self::new_controller(&self.resources, &self.catalog_digest)?;
        let ends = Self::replay_session(
            &mut controller,
            self.session_id(),
            self.profile.head,
            |first| Ok(self.store.next_range(self.session_id(), first)?),
        )?;
        if ends != self.save_ends {
            return Err(Error::Protocol);
        }
        Ok(controller)
    }

    fn record_commit(&mut self, revision: i64) {
        // Lost acknowledgement recovery may see this same receipt a second time.
        if revision > self.profile.head {
            self.last_selection = None;
            self.save_ends.push(revision);
            self.profile.head = revision;
            self.frozen = None;
        }
    }

    fn discard_controller(&mut self) {
        self.controller.take();
        self.close_turn();
        self.presentations = Presentations::default();
        self.delivery = None;
    }

    #[cfg(test)]
    pub(super) fn frozen_process(&self) -> Option<u32> {
        self.frozen.as_ref().map(|(_, reader)| reader.process_id())
    }

    #[cfg(test)]
    pub(super) fn stop_controller_on(&mut self, command: &'static str) {
        self.controller.as_mut().unwrap().stop_on = Some(command);
    }

    // Only read operations may run again. All retries build their witnesses anew.
    fn read_replica(&mut self, read: impl Fn(&mut Self) -> Result<Value>) -> Result<Value> {
        let had_controller = self.controller.is_some();
        if !had_controller {
            self.controller = Some(self.recover_controller()?);
        }
        let mut result = read(self);
        if had_controller && matches!(result, Err(Error::Disconnected)) {
            self.discard_controller();
            self.controller = Some(self.recover_controller()?);
            result = read(self);
        }
        if matches!(result, Err(Error::Protocol | Error::Disconnected)) {
            self.discard_controller();
        }
        result
    }

    pub fn view_clock(&self) -> ViewClock {
        self.clock.clone()
    }

    pub fn observe_window_change(&mut self, generation: u64) {
        self.last_selection = None;
        self.presentations.current = None;
        self.close_turn();
        self.admitted_at = generation;
    }

    pub fn session_id(&self) -> &str {
        &self.profile.session_id
    }

    pub fn provider_allowed(&self) -> Result<bool> {
        Ok(self.store.provider_allowed(self.session_id())?)
    }

    pub fn check_view(&self, view: &str) -> Result<()> {
        if view == self.view_id {
            Ok(())
        } else {
            Err(Error::Denied)
        }
    }

    #[cfg(windows)]
    pub fn background_question(
        &mut self,
        view: &str,
        prompt: &str,
        display: &Value,
    ) -> Result<(String, crate::agent_question::Question)> {
        self.check_view(view)?;
        if display["epoch"] != view {
            return Err(Error::Denied);
        }
        if self.background.len() >= 3 || self.turn.is_some() || self.frozen.is_some() {
            return Err(Error::Rejected("WORK_BUSY".into()));
        }
        if self.focused_since.is_none() || !self.usable_view {
            return Err(Error::Rejected("WORK_FOCUS".into()));
        }
        if !self.provider_allowed()? {
            return Err(Error::Rejected("WORK_OFFLINE".into()));
        }
        if !crate::provider_config::offline_fixture() && crate::provider_config::load().is_none() {
            return Err(Error::Rejected("WORK_CONNECTION".into()));
        }
        let question = self
            .begin_request(display, None, false, None)
            .map_err(|err| match err {
                Error::Denied => Error::Rejected("WORK_FRAME".into()),
                other => other,
            })?;
        self.question_cancel = None;
        self.close_turn();
        // An admitted read-only task owns its snapshot and no presentation channel.
        let session = self.session_id().to_owned();
        let task = &question.cancel_token;
        self.store
            .start_question(&session, task, prompt, self.profile.head, wall()?)?;
        self.background
            .insert(task.clone(), (session.clone(), question.cancelled.clone()));
        Ok((session, question))
    }

    pub fn complete_background(
        &mut self,
        session: &str,
        task: &str,
        result: Option<&str>,
    ) -> Result<()> {
        self.background.remove(task);
        self.store.finish_question(
            task,
            session,
            if result.is_some() {
                "completed"
            } else {
                "failed"
            },
            result,
        )?;
        Ok(())
    }

    pub fn chat_command(&mut self, view: &str, action: ChatAction) -> Result<Value> {
        self.check_view(view)?;
        match action {
            ChatAction::Explore {
                revision,
                focus,
                selection,
                sample,
                target,
            } => {
                if revision != self.profile.head || self.question_cancel.is_some() {
                    return Err(Error::Denied);
                }
                let visible = self.read_replica(Self::read_projection)?;
                let node = visible["nodes"]
                    .as_array()
                    .ok_or(Error::Protocol)?
                    .iter()
                    .find(|n| n["id"].as_str() == focus.as_deref());
                if focus.is_some() && node.is_none() {
                    return Err(Error::Denied);
                }
                let saved = self.store.exploration(self.session_id())?;
                if let Some(hit) = &selection {
                    if hit["revision"] != revision
                        || hit["nodeId"].as_str() != focus.as_deref()
                        || !(self.last_selection.as_ref().is_some_and(|(c, _)| c == hit)
                            || saved["selection"] == *hit)
                    {
                        return Err(Error::Denied);
                    }
                }
                let anchor = if let Some(id) = &target {
                    if !["trail", "children"].iter().any(|k| {
                        saved[*k].as_array().is_some_and(|items| {
                            items.iter().any(|item| {
                                item["id"].as_str() == Some(id.as_str()) && item["archived"] != true
                            })
                        })
                    }) || id == self.session_id()
                    {
                        return Err(Error::Denied);
                    }
                    None
                } else {
                    let node = node.ok_or(Error::Denied)?;
                    let props = &node["props"];
                    let topic = saved["trail"]
                        .as_array()
                        .and_then(|p| p.last())
                        .and_then(|p| p["title"].as_str())
                        .unwrap_or("Scene");
                    let detail = selection
                        .as_ref()
                        .and_then(|s| s["excerpt"].as_str())
                        .or_else(|| props["title"].as_str())
                        .or_else(|| props["text"].as_str())
                        .or_else(|| props["name"].as_str())
                        .or_else(|| props["steps"][0].as_str())
                        .unwrap_or(topic);
                    Some(json!({"topic":topic.chars().take(80).collect::<String>(),
                        "excerpt":detail.chars().take(160).collect::<String>(), "nodeId":focus,
                        "scope":selection.as_ref().map(Self::agent_scope)}))
                };
                let point = dyui_scene_store::Exploration {
                    revision,
                    focus,
                    selection,
                    anchor,
                    sample: sample.map(PlaybackSample::validated).transpose()?,
                };
                return self.change_session(target, false, Some(&point));
            }
            ChatAction::ClearReference { revision } => {
                self.store.clear_reference(self.session_id(), revision)?;
                self.last_selection = None;
                self.pending_scope = None;
            }
            ChatAction::Checkpoint { revision, sample } => {
                self.store
                    .save_sample(self.session_id(), revision, &sample.validated()?)?;
            }
            ChatAction::Questions => return Ok(self.store.questions(self.session_id())?),
            ChatAction::WorkDraft { text } => {
                self.store.save_work_draft(self.session_id(), &text)?
            }
            ChatAction::CancelTask { task } => {
                let (session, flag) = self.background.get(&task).ok_or(Error::Denied)?;
                if session != self.session_id()
                    || !self
                        .store
                        .finish_question(&task, session, "cancelled", None)?
                {
                    return Err(Error::Denied);
                }
                flag.store(true, std::sync::atomic::Ordering::Release);
            }
            ChatAction::Projects => return Ok(self.store.projects(self.session_id())?),
            ChatAction::CreateProject { .. }
            | ChatAction::MoveChat { .. }
            | ChatAction::AllowProvider { .. }
                if !self.background.is_empty() =>
            {
                return Err(Error::Rejected("TASK_ACTIVE".into()))
            }
            ChatAction::CreateProject { name } => {
                if self.turn.is_some() {
                    return Err(Error::Denied);
                }
                self.store
                    .create_project(&self.profile.session_id, &id(), &name)?;
            }
            ChatAction::MoveChat { project } => {
                if self.turn.is_some() {
                    return Err(Error::Denied);
                }
                self.store
                    .move_chat(self.session_id(), project.as_deref())?;
            }
            ChatAction::AllowProvider { project, allowed } => {
                if self.turn.is_some() {
                    return Err(Error::Denied);
                }
                self.store
                    .allow_provider(self.session_id(), &project, allowed)?;
            }
            ChatAction::Objects {
                revision,
                query,
                offset,
            } => {
                if revision != self.profile.head || query.len() > 512 || self.frozen.is_some() {
                    return Err(Error::Denied);
                }
                let tracks = self
                    .presentations
                    .current
                    .as_ref()
                    .ok_or(Error::Denied)?
                    .plan["tracks"]
                    .as_array()
                    .ok_or(Error::Protocol)?;
                let visible: Vec<_> = tracks
                    .iter()
                    .filter(|t| t["verb"] != "contract")
                    .map(|t| t["item"]["id"].clone())
                    .collect();
                let response = self.read_replica(|host| {
                    host.controller.as_mut().ok_or(Error::Disconnected)?.call(
                        json!({"type":"objects","visible":visible,"query":query,"offset":offset}),
                    )
                })?;
                if response["type"] != "objects" || response["rev"] != revision {
                    return Err(Error::Protocol);
                }
                return Ok(response);
            }
            ChatAction::Arrange {
                revision,
                node,
                action,
                degrees,
                display,
            } => {
                self.check_view(display["epoch"].as_str().unwrap_or(""))?;
                if revision != self.profile.head
                    || self.turn.is_some()
                    || self.frozen.is_some()
                    || !self.usable_view
                    || self.focused_since.is_none()
                    || self.clock.read() != self.admitted_at
                    || !valid_display(&display)
                    || node.len() != 64
                {
                    return Err(Error::Denied);
                }
                let source = self.presentations.source(&display, revision)?;
                let mut op = json!({"type":"arrange","id":node,"action":action});
                if let Some(value) = degrees {
                    op["degrees"] = json!(value);
                }
                return self.commit_direct(revision, source, op, None, Author::User);
            }
            ChatAction::ImportWorkflow {
                revision,
                name,
                text,
                display,
            } => {
                let table = crate::workflow::normalize(&text).ok_or(Error::Denied)?;
                let source = format!("Simulated · {name}");
                return self.import_csv(
                    revision,
                    source,
                    table,
                    None,
                    &display,
                    dyui_scene_store::CsvOrigin::Workflow,
                );
            }
            ChatAction::ImportCsv {
                revision,
                name,
                text,
                node,
                display,
            } => {
                return self.import_csv(
                    revision,
                    name,
                    text,
                    node,
                    &display,
                    dyui_scene_store::CsvOrigin::Attachment,
                )
            }
            ChatAction::CsvPage {
                revision,
                reference,
                offset,
                column,
            } => return self.csv_page(revision, &reference, offset, column),
            ChatAction::Playback => return Ok(self.store.playback(self.session_id())?),
            ChatAction::Hold {
                turn,
                ordinal,
                focus,
            } => {
                self.store
                    .hold_beat(self.session_id(), &turn, ordinal, focus.as_deref())?;
                return Ok(self.store.playback(self.session_id())?);
            }
            ChatAction::LeavePlayback => {
                self.store.leave_playback(self.session_id())?;
                return Ok(self.store.playback(self.session_id())?);
            }
            ChatAction::List { query, offset } => {
                return Ok(json!(self.store.chats(&query, offset)?))
            }
            ChatAction::Messages { before } => {
                return Ok(json!(self
                    .store
                    .recent_messages(self.session_id(), before)?))
            }
            ChatAction::Draft { text, mode } => {
                self.store.save_draft(self.session_id(), &text, &mode)?
            }
            ChatAction::Rename { id, title } => self.store.rename_chat(&id, &title)?,
            ChatAction::Restore { id } => self.store.set_archived(&id, false)?,
            ChatAction::Archive { id } if id != self.session_id() => {
                self.store.set_archived(&id, true)?
            }
            ChatAction::Archive { .. } => {
                return self.switch_chat(self.store.latest_history()?, true)
            }
            ChatAction::New => {
                let target = self.store.blank_chat(self.session_id())?;
                if target.as_deref() == Some(self.session_id()) {
                    self.store.save_draft(self.session_id(), "", "prompt")?;
                    self.close_turn();
                    self.view_id = id();
                    return self.projection();
                }
                return self.switch_chat(target, false);
            }
            ChatAction::Open { id } if id != self.session_id() => {
                return self.switch_chat(Some(id), false)
            }
            ChatAction::Open { .. } => (),
        }
        Ok(Value::Null)
    }

    fn switch_chat(&mut self, target: Option<String>, archive: bool) -> Result<Value> {
        self.change_session(target, archive, None)
    }

    fn change_session(
        &mut self,
        target: Option<String>,
        archive: bool,
        point: Option<&dyui_scene_store::Exploration>,
    ) -> Result<Value> {
        let fresh = target.is_none();
        let profile = match target {
            Some(target) => self.store.session_profile(&target)?,
            None => Profile {
                session_id: id(),
                head: 0,
                active_ms: 0,
            },
        };
        let mut controller = Self::new_controller(&self.resources, &self.catalog_digest)?;
        let ends = Self::replay_session(
            &mut controller,
            &profile.session_id,
            profile.head,
            |first| Ok(self.store.next_range(&profile.session_id, first)?),
        )?;
        self.store.switch_session(
            &self.profile.session_id,
            &profile,
            fresh,
            archive,
            wall()?,
            point,
        )?;
        self.close_turn();
        self.frozen = None;
        self.presentations = Presentations::default();
        self.delivery = None;
        self.controller = Some(controller);
        self.profile = profile;
        self.attention.clear();
        self.last_selection = None;
        self.save_ends = ends;
        self.view_id = id();
        if self.focused_since.is_some() {
            self.focused_since = Some(Instant::now())
        }
        self.projection()
    }

    pub fn record_prompt(&mut self, turn: &str, text: &str, original: Option<&str>) -> Result<()> {
        Ok(self.store.record_prompt(
            &self.profile.session_id,
            turn,
            text,
            original,
            self.profile.head,
        )?)
    }

    pub fn message(&mut self, turn: &str, role: &str, text: &str) -> Result<()> {
        Ok(self.store.record_message(
            &self.profile.session_id,
            turn,
            role,
            text,
            self.profile.head,
        )?)
    }

    /// Only expose the active session's bounded read model. The caller cannot
    /// choose a session, pass a database path or send controller instructions.
    pub fn projection(&mut self) -> Result<Value> {
        let mut projection = self.read_replica(Self::read_projection)?;
        for node in projection["nodes"].as_array_mut().ok_or(Error::Protocol)? {
            if node["component"]["componentId"] == "csv" {
                let reference = serde_json::from_value(node["props"]["dataRef"].clone())?;
                let data = self
                    .store
                    .resolve_csv(self.session_id(), self.profile.head, &reference)?
                    .ok_or(Error::Denied)?;
                node["simulation"] = json!(match data.origin {
                    dyui_scene_store::CsvOrigin::Workflow => true,
                    dyui_scene_store::CsvOrigin::Attachment => false,
                    dyui_scene_store::CsvOrigin::Legacy => data.name.starts_with("Simulated · "),
                });
            }
        }
        projection["saveCount"] = json!(self.save_ends.len());
        projection["viewId"] = json!(self.view_id);
        projection["playback"] = self.store.playback(self.session_id())?;
        projection["sessionId"] = json!(self.session_id());
        projection["exploration"] = self.store.exploration(self.session_id())?;
        let (draft, mode) = self.store.draft(self.session_id())?;
        projection["draft"] = json!(draft);
        projection["workDraft"] = json!(self.store.work_draft(self.session_id())?);
        projection["mode"] = json!(mode);
        Ok(projection)
    }

    fn parse_csv(
        &mut self,
        reference: &dyui_scene_store::CsvDataRef,
        name: &str,
        text: &str,
        imported: i64,
        offset: usize,
        column: Option<usize>,
    ) -> Result<Value> {
        if self.controller.is_none() {
            self.controller = Some(self.recover_controller()?);
        }
        let reply=self.controller.as_mut().ok_or(Error::Disconnected)?.call(json!({
            "type":"csvPage","origin":{"locator":reference.locator,"name":name,"importedAt":imported},"text":text,"offset":offset,"column":column
        }))?;
        if reply["type"] == "rejected" {
            return Err(Error::Rejected("Invalid CSV data or column".into()));
        }
        if reply["type"] != "csvPage" || reply["page"]["ref"] != json!(reference) {
            return Err(Error::Protocol);
        }
        Ok(reply["page"].clone())
    }

    fn csv_page(
        &mut self,
        revision: i64,
        reference: &dyui_scene_store::CsvDataRef,
        offset: usize,
        column: Option<usize>,
    ) -> Result<Value> {
        let data = self
            .store
            .resolve_csv(self.session_id(), revision, reference)?
            .ok_or(Error::Denied)?;
        let text = std::str::from_utf8(&data.bytes).map_err(|_| Error::Protocol)?;
        let mut page = self.parse_csv(
            reference,
            &data.name,
            text,
            data.imported_wall,
            offset,
            column,
        )?;
        use dyui_scene_store::CsvOrigin;
        let simulated = match data.origin {
            CsvOrigin::Workflow => true,
            CsvOrigin::Attachment => false,
            CsvOrigin::Legacy => {
                data.name.starts_with("Simulated · ")
                    && page["headers"]
                        == json!(crate::workflow::HEADERS.split(',').collect::<Vec<_>>())
            }
        };
        page["mode"] = json!(if simulated {
            "simulation"
        } else {
            "attachment"
        });
        Ok(page)
    }

    fn import_csv(
        &mut self,
        revision: i64,
        name: String,
        text: String,
        node: Option<String>,
        display: &Value,
        origin: dyui_scene_store::CsvOrigin,
    ) -> Result<Value> {
        self.check_view(display["epoch"].as_str().unwrap_or(""))?;
        if revision != self.profile.head
            || self.turn.is_some()
            || !self.usable_view
            || self.focused_since.is_none()
            || self.clock.read() != self.admitted_at
            || !valid_display(display)
            || text.len() > 131072
        {
            return Err(Error::Denied);
        }
        let source = self.presentations.source(display, revision)?;
        let locator = if let Some(id) = &node {
            let scene = self.projection()?;
            let previous = scene["nodes"]
                .as_array()
                .and_then(|nodes| {
                    nodes
                        .iter()
                        .find(|n| n["id"] == *id && n["component"]["componentId"] == "csv")
                })
                .ok_or(Error::Denied)?;
            if previous["simulation"] == true {
                return Err(Error::Denied);
            }
            previous["props"]["dataRef"]["locator"]
                .as_str()
                .ok_or(Error::Protocol)?
                .to_owned()
        } else {
            format!("attachment:{:032x}", u128::from(Ulid::generate()))
        };
        let snapshot =
            dyui_scene_store::CsvSnapshot::from_bytes(&locator, &name, text.as_bytes().to_vec())?;
        self.parse_csv(snapshot.reference(), &name, &text, wall()?, 0, None)?;
        let props = json!({"name":name,"dataRef":snapshot.reference()});
        let op = match &node {
            Some(id) => json!({"type":"update","id":id,"props":props}),
            None => {
                json!({"type":"spawn","ref":"item","component":self.components.get("csv").ok_or(Error::Protocol)?,"props":props})
            }
        };
        self.commit_direct(
            revision,
            source,
            op,
            Some((snapshot, origin)),
            Author::System,
        )
    }

    fn commit_direct(
        &mut self,
        revision: i64,
        source: Value,
        op: Value,
        snapshot: Option<(dyui_scene_store::CsvSnapshot, dyui_scene_store::CsvOrigin)>,
        author: Author,
    ) -> Result<Value> {
        let node = op.get("id").cloned();
        self.close_turn();
        let prefix = if author == Author::User {
            "gesture"
        } else if let Some((_, origin)) = &snapshot {
            origin.prefix()
        } else {
            "local"
        };
        let turn = format!("{prefix}-{}", id());
        self.turn = Some(turn.clone());
        self.foreground = Some(source);
        self.importing_csv = snapshot.map(|(data, _)| data);
        let result = self.submit_as(
            &SubmitBatch {
                session_id: self.session_id().into(),
                correlation: turn.clone(),
                alias_scope: Some(turn.clone()),
                base_rev: revision,
                agent_beat: dyui_scene_store::AgentBeat {
                    version: 1,
                    turn_id: turn,
                    batch_id: "item".into(),
                    beat_no: 1,
                },
                ops: vec![op],
            },
            author,
        );
        self.importing_csv = None;
        self.close_turn();
        let receipt = result?;
        Ok(
            json!({"revision":receipt["rev"],"nodeId":node.unwrap_or_else(||receipt["refMap"]["item"].clone())}),
        )
    }

    fn read_projection(&mut self) -> Result<Value> {
        let channel = self.controller.as_mut().ok_or(Error::Denied)?;
        let data = channel.call(json!({"type":"projection"}))?;
        if data["type"] != "projection"
            || data["rev"] != self.profile.head
            || !data["nodes"]
                .as_array()
                .is_some_and(|nodes| nodes.len() <= 24)
        {
            return Err(Error::Protocol);
        }
        Ok(data)
    }
    #[cfg(test)]
    pub fn component(&self) -> &Value {
        &self.components["prose"]
    }

    pub fn viewport(&mut self, usable: bool) {
        self.usable_view = usable;
        // Tauri may exit without dropping managed state. Release the idle
        // admission runtime while the window teardown callback still runs.
        // A restored viewport stages a new one on its next handoff.
        #[cfg(windows)]
        if !usable {
            self.agent = None;
        }
        if !usable || self.foreground.is_some() || self.presentations.current.is_some() {
            self.presentations.current = None;
            self.close_turn();
        }
    }

    pub fn observe_focus_change(&mut self, generation: u64, focused: bool) {
        self.admitted_at = generation;
        self.focus(focused);
    }

    pub fn focus(&mut self, focused: bool) {
        if focused != self.focused_since.is_some() {
            self.last_selection = None;
            // Focus changes revoke frame witnesses, not an admitted question.
            // An empty scene has no measured objects to restore.
            if self.question_cancel.is_none() || self.profile.head > 0 {
                self.invalidate_presentation();
            }
            self.presentations.current = None;
        }
        if focused {
            self.focused_since.get_or_insert_with(Instant::now);
        } else if let Some(start) = self.focused_since.take() {
            self.profile.active_ms += start.elapsed().as_millis() as i64;
        }
    }

    /// Called by the trusted scheduler after the first usable viewport measurement.
    pub fn open_background_turn(&mut self) -> Result<String> {
        if self.clock.read() != self.admitted_at
            || !self.usable_view
            || self.focused_since.is_some()
        {
            return Err(Error::Denied);
        }
        self.close_turn();
        self.admit_agent(None, None)
    }

    /// Private scheduler API. Telemetry cannot issue a turn or submit operations.
    pub fn open_foreground_turn(&mut self, display: &Value) -> Result<String> {
        self.foreground_with_continuation(display, None)
    }

    fn foreground_with_continuation(
        &mut self,
        display: &Value,
        continuation: Option<(&str, Value)>,
    ) -> Result<String> {
        if self.clock.read() != self.admitted_at
            || !valid_display(display)
            || !self.usable_view
            || self.focused_since.is_none()
        {
            return Err(Error::Denied);
        }
        let source = self.presentations.source(display, self.profile.head)?;
        let scope = self.pending_scope.take();
        self.close_turn();
        let turn = self.admit_agent(scope, continuation)?;
        self.foreground = Some(source);
        Ok(turn)
    }

    fn admit_agent(
        &mut self,
        scope: Option<Value>,
        continuation: Option<(&str, Value)>,
    ) -> Result<String> {
        let generation = self.generation;
        let snapshot = self.read_replica(Self::read_projection)?;
        if self.generation != generation {
            return Err(Error::Denied);
        }
        let turn = continuation
            .as_ref()
            .map(|(root, _)| (*root).to_owned())
            .unwrap_or_else(id);
        let nodes: Vec<_> = snapshot["nodes"]
            .as_array()
            .ok_or(Error::Protocol)?
            .iter()
            .map(|node| {
                let props = &node["props"];
                let text = match props["steps"].as_array() {
                    Some(steps) => steps
                        .iter()
                        .filter_map(Value::as_str)
                        .collect::<Vec<_>>()
                        .join(" → "),
                    None => props["title"]
                        .as_str()
                        .or_else(|| props["text"].as_str())
                        .or_else(|| props["name"].as_str())
                        .unwrap_or_default()
                        .to_owned(),
                };
                let mut item = json!({"id":node["id"], "kind":node["component"]["kind"],
                    "excerpt":text.chars().take(160).collect::<String>()});
                if node["component"]["componentId"] == "story" {
                    item["story"] = props.clone();
                } else if node["component"]["componentId"] == "portal"
                    && scope.as_ref().is_some_and(|s| s["nodeId"] == node["id"])
                {
                    item["visual"] = props.clone();
                } else if matches!(node["component"]["componentId"].as_str(),Some("figure" | "assembly")) {
                    item["format"] = node["component"]["componentId"].clone();
                    item["designHash"] = props["designHash"].clone();
                    item["parts"] = json!(props["design"]["parts"].as_array().ok_or(Error::Protocol)?
                        .iter().map(|p| json!({"id":p["id"],"label":p["label"]})).collect::<Vec<_>>());
                    if scope.as_ref().is_some_and(|s| s["nodeId"] == node["id"]) {
                        item["figure"] = props.clone();
                    }
                } else if node["component"]["componentId"] == "studio" {
                    item["format"] = json!("studio");
                    if scope.as_ref().is_some_and(|s| s["nodeId"] == node["id"]) {
                        item["studio"] = props.clone();
                    }
                } else if node["component"]["componentId"] == "composition" {
                    item["format"] = json!("composition");
                    if scope.as_ref().is_some_and(|s| s["nodeId"] == node["id"]) {
                        item["composition"] = props.clone();
                    }
                } else if node["component"]["componentId"] == "execution-trace" {
                    item["format"] = json!("trace");
                    if scope.as_ref().is_some_and(|s| s["nodeId"] == node["id"]) {
                        item["trace"] = props.clone();
                    }
                } else if node["component"]["componentId"] == "cinema" {
                    item["format"] = json!("cinema");
                    if scope.as_ref().is_some_and(|s| s["nodeId"] == node["id"]) {
                        item["cinema"] = props.clone();
                    }
                } else if node["component"]["componentId"] == "performance" {
                    item["format"] = json!("performance");
                    if scope.as_ref().is_some_and(|s| s["nodeId"] == node["id"]) {
                        item["performance"] = props.clone();
                    }
                } else if node["component"]["componentId"] == "stage" {
                    item["format"] = json!("stage");
                    if scope.as_ref().is_some_and(|s| s["nodeId"] == node["id"]) {
                        item["stage"] = stage_context(props).ok_or(Error::Protocol)?;
                    }
                } else if node["component"]["componentId"] == "mermaid" {
                    item["format"] = json!("mermaid");
                    if scope.as_ref().is_some_and(|s| s["nodeId"] == node["id"]) {
                        item["mermaid"] = props.clone();
                    }
                }
                Ok(item)
            })
            .collect::<Result<Vec<_>>>()?;
        let messages = self.store.recent_messages(self.session_id(), None)?;
        let mut conversation:Vec<_>=messages.iter().skip(messages.len().saturating_sub(8)).map(|message|{
            json!({"role":message["role"],"revision":message["revision"],
                "excerpt":message["body"].as_str().unwrap_or_default().chars().take(320).collect::<String>()})
        }).collect();
        if conversation.len() == 8 {
            if let Some(body) = self.store.branch_context(self.session_id())? {
                conversation[0] = json!({"role":"tool","revision":0,"excerpt":body});
            }
        }
        let mut handoff = json!({"type":"open","version":1,"turn":turn,"revision":self.profile.head,
            "conversation":conversation,"nodes":nodes,"scope":scope,"tools":[]});
        if let Some((_, resume)) = continuation {
            handoff["continuation"] = resume;
        }
        let received = self.exchange_agent(&handoff)?;
        if received
            != json!({"type":"received","version":1,"turn":turn,"revision":self.profile.head,
            "nodeCount":nodes.len(),"scopedNode":handoff["scope"]["nodeId"]})
        {
            return Err(Error::Protocol);
        }
        if self.clock.read() != self.admitted_at {
            return Err(Error::Denied);
        }
        self.admitted_handoff = Some(handoff);
        self.turn = Some(turn.clone());
        Ok(turn)
    }

    #[cfg(windows)]
    pub(crate) fn stage_admission_runtime(&mut self) -> Result<bool> {
        if self.agent.is_some() {
            return Ok(false);
        }
        self.agent = Some(crate::agent_process::Runtime::stage(&self.resources)?);
        Ok(true)
    }

    #[cfg(windows)]
    fn exchange_agent(&mut self, handoff: &Value) -> Result<Value> {
        self.stage_admission_runtime()?;
        self.agent.as_ref().ok_or(Error::Denied)?.exchange(handoff)
    }

    #[cfg(not(windows))]
    fn exchange_agent(&mut self, _: &Value) -> Result<Value> {
        Err(Error::Denied)
    }

    pub fn release(&self, display: &Value, revision: i64, source_frame: u64) -> Result<Value> {
        let run = self.presentations.current.as_ref().ok_or(Error::Denied)?;
        if self.clock.read() != self.admitted_at
            || revision != self.profile.head
            || run.revision != revision
            || run.display != *display
            || run.plan["sourceFrame"] != source_frame
            || !self.usable_view
        {
            return Err(Error::Denied);
        }
        Ok(run.plan.clone())
    }

    pub fn subscribe(&mut self, channel: tauri::ipc::Channel<Value>) {
        self.delivery = Some(channel);
    }

    pub fn ground(&mut self, hit: &Value) -> Option<Value> {
        if self.focused_since.is_none()
            || !self.usable_view
            || self.clock.read() != self.admitted_at
        {
            return None;
        }
        let (context, text) = if let Some(region) = hit["regionId"]
            .as_str()
            .filter(|r| r.starts_with("cell-") || r.starts_with("bar-"))
        {
            let mut parts = region.split('-');
            let kind = parts.next()?;
            let row: usize = parts.next()?.parse().ok()?;
            let col: usize = parts.next()?.parse().ok()?;
            if parts.next().is_some() || hit["modality"] == "text" {
                return None;
            }
            let mut header_hit = hit.clone();
            header_hit["regionId"] = json!("dataset");
            let (mut context, _) = self
                .presentations
                .grounded_text(&header_hit, self.profile.head)?;
            let item = &self.presentations.current.as_ref()?.plan["tracks"]
                .as_array()?
                .iter()
                .find(|t| t["item"]["id"] == hit["nodeId"])?["item"];
            if item["kind"] != "chart" || item["band"] != "focus" {
                return None;
            }
            let reference = serde_json::from_value(item["dataRef"].clone()).ok()?;
            let page = self
                .csv_page(
                    self.profile.head,
                    &reference,
                    row,
                    if kind == "bar" { Some(col) } else { None },
                )
                .ok()?;
            let raw = page["rows"][0].get(col)?.as_str()?;
            let header = page["headers"].get(col)?.as_str()?;
            let label = page["rows"][0][0].as_str()?;
            let evidence = if page["mode"] == "simulation"
                && page["headers"] == json!(crate::workflow::HEADERS.split(',').collect::<Vec<_>>())
            {
                let cells = page["rows"][0].as_array()?;
                format!(
                    "Simulated · {} · {} = {} · job {} · step {} · commit {} · run {} · job ID {}",
                    label,
                    header,
                    raw,
                    cells[2].as_str()?,
                    cells[6].as_str()?,
                    cells[3].as_str()?,
                    cells[4].as_str()?,
                    cells[5].as_str()?
                )
            } else {
                format!("Row {} · {} · {} = {}", row + 1, label, header, raw)
            };
            context["excerpt"] = json!(evidence.chars().take(160).collect::<String>());
            context["regionId"] = json!(region);
            context["dataCell"] = json!({"ref":reference,"row":row,"column":col,"header":header.chars().take(160).collect::<String>(),"label":label.chars().take(160).collect::<String>()});
            (context, evidence)
        } else {
            self.presentations.grounded_text(hit, self.profile.head)?
        };
        self.store
            .remember_selection(
                self.session_id(),
                self.profile.head,
                context["nodeId"].as_str()?,
                &Self::agent_scope(&context),
                &context,
            )
            .ok()?;
        let selected = context["nodeId"].as_str()?.to_owned();
        let now = self.active_time();
        self.attention.retain(|(id, _)| *id != selected);
        self.attention.push_back((selected, now));
        if self.attention.len() > 24 {
            self.attention.pop_front();
        }
        // An explicit user target supersedes the open scheduler turn.
        self.close_turn();
        // Presentation stamps and native witnesses stay with their verifier.
        self.pending_scope = Some(Self::agent_scope(&context));
        self.last_selection = Some((context.clone(), text));
        Some(context)
    }

    fn active_time(&self) -> i64 {
        self.profile.active_ms
            + self
                .focused_since
                .map_or(0, |t| t.elapsed().as_millis() as i64)
    }

    fn attention_view(&self) -> Value {
        json!({"now":self.active_time(),"hits":self.attention})
    }

    fn selected_text(&self, hit: &Value, revision: i64) -> Option<(Value, String)> {
        self.presentations
            .grounded_text(hit, revision)
            .or_else(|| {
                self.last_selection
                    .as_ref()
                    .filter(|(context, _)| {
                        context == hit
                            && context["revision"] == revision
                            && revision == self.profile.head
                    })
                    .cloned()
            })
            .or_else(|| {
                // A return point may supply only the exact selection previously
                // verified here, at this session's unchanged immutable event head.
                if revision != self.profile.head || hit["revision"] != revision {
                    return None;
                }
                let saved = self.store.exploration(self.session_id()).ok()?;
                if saved["selection"] != *hit {
                    return None;
                }
                Some((hit.clone(), hit["excerpt"].as_str()?.to_owned()))
            })
    }

    fn agent_scope(context: &Value) -> Value {
        let mut scope = json!({
            "nodeId":context["nodeId"], "revision":context["revision"],
            "regionId":context["regionId"], "contentVersion":context["contentVersion"],
            "excerpt":context["excerpt"], "selection":context["selection"],
            "dataCell":context["dataCell"],"modality":context["modality"],"component":context["component"],"frameId":context["frameId"]
        });
        if let Some(progress) = context.get("cueProgress") {
            scope["cueProgress"] = progress.clone();
        }
        if let Some(sample) = context.get("studioSample") {
            scope["studioSample"] = sample.clone();
        }
        scope
    }

    pub fn acknowledge(&mut self, ack: &Value) -> bool {
        if self.clock.read() != self.admitted_at || !self.presentations.ack(ack, self.profile.head)
        {
            return false;
        }
        if ack["phase"] == "settled" && self.focused_since.is_some() && self.usable_view {
            if let Some(plan) = self.presentations.current.as_ref().map(|run| &run.plan) {
                if let (Some("live"), Some(signature)) =
                    (plan["mode"].as_str(), plan["pattern"].as_str())
                {
                    let delivery = format!("{}:{}", self.session_id(), self.profile.head);
                    // A pacing failure must never cause a durable beat to be reissued.
                    if wall()
                        .and_then(|now| {
                            Ok(self.store.record_exposure(&delivery, signature, now)?)
                        })
                        .is_err()
                    {
                        eprintln!(r#"{{"event":"exposure_store_failed"}}"#);
                    }
                }
            }
        }
        true
    }

    pub fn interrupt(&mut self, stamp: &Value) {
        if self
            .presentations
            .current
            .as_ref()
            .is_some_and(|p| p.plan["stamp"] == *stamp)
        {
            self.presentations.current = None;
            self.invalidate_presentation();
        }
    }

    /// Replan the committed head on focus, resize, resume or initial restore.
    pub fn restore_plan(
        &mut self,
        display: &Value,
        revision: i64,
        focus: Option<&str>,
        witness: Option<&Value>,
    ) -> Result<Value> {
        self.frozen = None;
        self.read_replica(|host| host.restore_current(display, revision, focus, witness))
    }

    fn restore_current(
        &mut self,
        display: &Value,
        revision: i64,
        focus: Option<&str>,
        witness: Option<&Value>,
    ) -> Result<Value> {
        if self.clock.read() != self.admitted_at
            || !self.usable_view
            || focus.is_some_and(|id| id.is_empty() || id.len() > 128)
            || (self.turn.is_some() && self.foreground.is_none())
            || revision == 0
            || revision != self.profile.head
            || !valid_display(display)
        {
            return Err(Error::Denied);
        }
        self.invalidate_presentation();
        self.presentations.current = None;
        let candidate = json!(id());
        let mut view = self
            .presentations
            .restore_source(display, revision, witness);
        view["attention"] = self.attention_view();
        if let Some(id) = focus {
            view["focusId"] = json!(id);
        }
        let response = self.controller.as_mut().ok_or(Error::Denied)?.call(json!({
            "type":"restorePlan","view":view,"candidateId":candidate,"generation":self.generation
        }))?;
        self.presentations.current =
            Some(self.verify_restore(&response, &candidate, &view, revision)?);
        self.release(
            display,
            revision,
            view["sourceFrame"].as_u64().ok_or(Error::Protocol)?,
        )
    }

    /// Positions are one-based save numbers, never arbitrary event offsets.
    /// Window callbacks can invalidate a read while Node is starting or replaying.
    #[cfg(test)]
    pub fn history_plan(
        state: &Mutex<Self>,
        display: &Value,
        head: i64,
        position: usize,
    ) -> Result<Value> {
        Self::scoped_history_plan(state, display, head, position, None)
    }
    pub fn scoped_history_plan(
        state: &Mutex<Self>,
        display: &Value,
        head: i64,
        position: usize,
        expected_view: Option<&str>,
    ) -> Result<Value> {
        let lock = || state.lock().map_err(|_| Error::Denied);
        let (revision, generation, session, resources, digest, cached) = {
            let mut host = lock()?;
            if let Some(view) = expected_view {
                host.check_view(view)?;
            }
            if head != host.profile.head
                || position == 0
                || position >= host.save_ends.len()
                || host.turn.is_some()
                || !host.usable_view
                || !valid_display(display)
                || host.clock.read() != host.admitted_at
            {
                return Err(Error::Denied);
            }
            let revision = host.save_ends[position - 1];
            host.presentations = Presentations::default();
            host.delivery = None;
            host.close_turn();
            (
                revision,
                host.generation,
                host.session_id().to_owned(),
                host.resources.clone(),
                host.catalog_digest.clone(),
                host.frozen.take(),
            )
        };
        let current = || {
            let host = lock()?;
            if host.generation != generation
                || host.profile.head != head
                || host.clock.read() != host.admitted_at
                || !host.usable_view
                || host.turn.is_some()
            {
                return Err(Error::Denied);
            }
            Ok(host)
        };
        // Keep one isolated fold for re-layout. Always obtain a fresh plan and proof.
        let mut reader = if let Some((_, reader)) = cached.filter(|(rev, _)| *rev == revision) {
            reader
        } else {
            let mut reader = Self::new_controller(&resources, &digest)?;
            let ends = Self::replay_session(&mut reader, &session, revision, |first| {
                Ok(current()?.store.next_range(&session, first)?)
            })?;
            if ends != current()?.save_ends[..position] {
                return Err(Error::Protocol);
            }
            reader
        };
        let candidate = json!(id());
        let view = json!({"display":display,"sourceFrame":0,"rendered":[]});
        let response = reader.call(json!({"type":"restorePlan","view":view,
            "candidateId":candidate,"generation":generation}))?;
        let mut host = current()?;
        let verified = host.verify_restore(&response, &candidate, &view, revision)?;
        if host.clock.read() != host.admitted_at {
            return Err(Error::Denied);
        }
        host.frozen = Some((revision, reader));
        Ok(json!({"plan":verified.plan,"position":position,"revision":revision,"head":head}))
    }

    fn verify_restore(
        &self,
        response: &Value,
        candidate: &Value,
        view: &Value,
        revision: i64,
    ) -> Result<Verified> {
        if response["type"] == "rejected" {
            return Err(Error::Denied);
        }
        if response["type"] != "restoration" {
            return Err(Error::Protocol);
        }
        let binding = Binding {
            session: self.session_id(),
            candidate,
            generation: self.generation,
            base: revision,
            ops: &[],
            view,
            catalog_hash: &self.catalog_digest,
            theme: &self.theme,
        };
        binding.verify(&response["gate"])
    }

    pub fn close_turn(&mut self) {
        self.cancel_token = None;
        self.stream = None;
        if let Some(flag) = self.question_cancel.take() {
            flag.store(true, std::sync::atomic::Ordering::Release);
        }
        self.end_beat();
    }

    fn end_beat(&mut self) {
        self.admitted_handoff = None;
        self.pending_scope = None;
        self.foreground = None;
        self.generation += 1;
        self.turn = None;
    }

    // Replacing a measured frame invalidates its geometry. The logical SDK
    // turn can continue once a fresh frame has settled. Read-only questions
    // already own their quoted snapshot and need no presentation to answer.
    fn invalidate_presentation(&mut self) {
        if self.stream.is_some() {
            self.end_beat()
        } else if self.question_cancel.is_none() {
            self.close_turn()
        }
    }

    #[cfg(windows)]
    pub(crate) fn start_scene_stream(&mut self, q: &crate::agent_question::Question) -> Result<()> {
        let turn = q.handoff["turn"].as_str().ok_or(Error::Denied)?;
        if self.turn.as_deref() != Some(turn) {
            return Err(Error::Denied);
        }
        self.stream = Some(SceneStream {
            turn: turn.into(),
            initial_revision: self.profile.head,
            last: Value::Null,
        });
        Ok(())
    }

    #[cfg(all(windows, test))]
    pub(crate) fn begin_question(
        &mut self,
        display: &Value,
        reference: Option<&Value>,
        create_note: bool,
    ) -> Result<crate::agent_question::Question> {
        self.begin_request(display, reference, create_note, None)
    }

    #[cfg(windows)]
    pub(crate) fn begin_request(
        &mut self,
        display: &Value,
        reference: Option<&Value>,
        create_note: bool,
        resume: Option<&str>,
    ) -> Result<crate::agent_question::Question> {
        if !self.provider_allowed()? {
            return Err(Error::Denied);
        }
        let continuation = match resume {
            Some(turn) if create_note && reference.is_none() => {
                Some((turn, self.store.continuation(self.session_id(), turn)?))
            }
            Some(_) => return Err(Error::Denied),
            None => None,
        };
        // A follow-up can reuse a selection while its original frame is current.
        // Re-derive the excerpt from the native presentation for every question.
        let (scope, evidence) = match reference {
            Some(hit) => {
                let (context, text) = self
                    .selected_text(hit, self.profile.head)
                    .ok_or(Error::Denied)?;
                if &context != hit {
                    return Err(Error::Denied);
                }
                let mut chars = text.chars();
                let excerpt: String = chars.by_ref().take(4096).collect();
                let evidence = json!({"text":excerpt, "truncated":chars.next().is_some()});
                (Some(Self::agent_scope(&context)), Some(evidence))
            }
            None => (None, None),
        };
        self.pending_scope = scope;
        self.foreground_with_continuation(display, continuation)?;
        let handoff = self.admitted_handoff.take().ok_or(Error::Denied)?;
        let cancelled = Arc::new(std::sync::atomic::AtomicBool::new(false));
        self.question_cancel = Some(cancelled.clone());
        let cancel_token = id();
        self.cancel_token = Some(cancel_token.clone());
        Ok(crate::agent_question::Question {
            session_id: self.session_id().to_owned(),
            initial_display: display.clone(),
            provider: crate::provider_config::load(),
            cancel_token,
            create_note,
            reference: reference.cloned(),
            handoff,
            evidence,
            cancelled,
            resources: self.resources.clone(),
        })
    }

    #[cfg(test)]
    pub(crate) fn finish_question(&mut self, turn: &str, revision: i64) -> bool {
        let streaming = self
            .stream
            .as_ref()
            .is_some_and(|s| s.turn == turn && s.initial_revision == revision);
        if self.question_cancel.is_none()
            || (!streaming && (self.turn.as_deref() != Some(turn) || self.profile.head != revision))
        {
            return false;
        }
        let current = self.clock.read() == self.admitted_at;
        self.close_turn();
        current
    }

    pub(crate) fn finish_request(&mut self, token: &str) -> bool {
        if self.cancel_token.as_deref() != Some(token) {
            return false;
        }
        self.close_turn();
        true
    }

    #[cfg(windows)]
    pub(crate) fn complete_agent_turn(
        &mut self,
        question: &crate::agent_question::Question,
        reply: &Value,
    ) -> Result<Value> {
        if self.cancel_token.as_deref() != Some(&question.cancel_token) {
            return Err(Error::Denied);
        }
        let turn = question.handoff["turn"].as_str().ok_or(Error::Protocol)?;
        let revision = question.handoff["revision"]
            .as_i64()
            .ok_or(Error::Protocol)?;
        if let Some(stream) = self.stream.as_ref() {
            if stream.turn != turn
                || reply["turn"] != turn
                || reply["revision"] != revision
                || stream.initial_revision != revision
                || self.clock.read() != self.admitted_at
            {
                return Err(Error::Denied);
            }
            if stream.last.is_null() {
                if self.profile.head != revision
                    || !reply["text"]
                        .as_str()
                        .is_some_and(|s| !s.trim().is_empty() && s.encode_utf16().count() <= 8192)
                {
                    return Err(Error::Denied);
                }
                return Ok(
                    json!({"conversational":true,"revision":revision,"answer":reply["text"]}),
                );
            }
            let mut result = stream.last.clone();
            result["answer"] = reply["text"].clone();
            return Ok(result);
        }
        if self.turn.as_deref() != Some(turn)
            || self.foreground.is_none()
            || self.question_cancel.is_none()
            || self.clock.read() != self.admitted_at
            || self.profile.head != revision
            || reply["turn"] != turn
            || reply["revision"] != revision
        {
            return Err(Error::Denied);
        }
        let text = reply["text"].as_str().ok_or(Error::Protocol)?;
        if !question.create_note {
            return Ok(json!(text));
        }
        let proposal: Value = serde_json::from_str(text)?;
        if proposal.get("version").is_some() {
            let beat: SemanticBeat = serde_json::from_value(proposal)?;
            return self.submit_semantic(turn, beat, question.reference.as_ref(), None);
        }
        self.commit_content(
            turn,
            revision,
            serde_json::from_str(text)?,
            question.reference.as_ref(),
            Author::Agent,
            None,
        )
    }

    /// A direct save is a single broker-built system operation. No agent turn,
    /// provider handoff, arbitrary operation or renderer-supplied identity.
    #[cfg(test)]
    pub fn save_content(
        &mut self,
        display: &Value,
        revision: i64,
        content: SceneContent,
        reference: Option<&Value>,
    ) -> Result<Value> {
        self.save_local(display, revision, content, reference, None)
    }
    pub fn save_local(
        &mut self,
        display: &Value,
        revision: i64,
        content: SceneContent,
        reference: Option<&Value>,
        edit: Option<&str>,
    ) -> Result<Value> {
        if revision != self.profile.head
            || self.turn.is_some()
            || !self.usable_view
            || self.focused_since.is_none()
            || self.clock.read() != self.admitted_at
            || !valid_display(display)
        {
            return Err(Error::Denied);
        }
        let source = self.presentations.source(display, revision)?;
        if let Some(target) = edit {
            if reference.is_some()
                || !matches!(content, SceneContent::Diagram { .. })
                || !source["rendered"].as_array().is_some_and(|items| {
                    items.iter().any(|entry| {
                        let item = &entry["item"];
                        item["id"] == target
                            && item["band"] == "focus"
                            && item["component"]["componentId"] == "mermaid"
                    })
                })
            {
                return Err(Error::Denied);
            }
        }
        let cause = match reference {
            Some(hit) => {
                let (context, _) = self.selected_text(hit, revision).ok_or(Error::Denied)?;
                if &context != hit {
                    return Err(Error::Denied);
                }
                Some(hit)
            }
            None => None,
        };
        if self.controller.is_none() {
            self.controller = Some(self.recover_controller()?);
        }
        self.close_turn();
        let turn = format!("local-{}", id());
        self.turn = Some(turn.clone());
        self.foreground = Some(source);
        let result = self.commit_content(&turn, revision, content, cause, Author::System, edit);
        if self.turn.is_some() {
            self.close_turn();
        }
        result
    }

    fn commit_content(
        &mut self,
        turn: &str,
        revision: i64,
        content: SceneContent,
        reference: Option<&Value>,
        author: Author,
        edit: Option<&str>,
    ) -> Result<Value> {
        let (name, props) = content.into_props()?;
        let component = self.components.get(name).ok_or(Error::Denied)?;
        let mut op = match edit {
            Some(id) => json!({"type":"update","id":id,"props":props}),
            None => json!({"type":"spawn","ref":"item","component":component,"props":props}),
        };
        if let Some(hit) = reference {
            op["cause"] = hit["nodeId"].clone();
            op["witness"] = hit.clone();
        }
        let receipt = self.submit_as(
            &SubmitBatch {
                session_id: self.session_id().into(),
                correlation: turn.into(),
                alias_scope: Some(turn.into()),
                base_rev: revision,
                agent_beat: dyui_scene_store::AgentBeat {
                    version: 1,
                    turn_id: turn.into(),
                    batch_id: "item".into(),
                    beat_no: 1,
                },
                ops: vec![op],
            },
            author,
        )?;
        Ok(
            json!({"revision":receipt["rev"],"nodeId":edit.map(Value::from).unwrap_or_else(||receipt["refMap"]["item"].clone())}),
        )
    }

    fn resolve_content(&mut self, content: SceneContent, earlier: &[Value]) -> Result<(&'static str, Value)> {
        let SceneContent::Instance {title,from,values} = content else {
            return content.into_props();
        };
        // Resolve against admitted nodes in this session, or an earlier
        // create in this same atomic beat. No filesystem or URL lookup.
        let snapshot;
        let source = if let Some(alias) = from.strip_prefix('@') {
            earlier.iter().find(|op| op["type"]=="spawn" && op["ref"]==alias)
        } else {
            snapshot = self.read_projection()?;
            snapshot["nodes"].as_array().ok_or(Error::Protocol)?.iter().find(|node| node["id"]==from)
        }.filter(|node| matches!(node["component"]["componentId"].as_str(),Some("figure" | "assembly")))
            .ok_or_else(|| Error::Rejected("Use a current figure node ID or an earlier @alias.".into()))?;
        let mut props = source["props"].clone();
        if dyui_scene_store::canonical_hash(&props["design"])? != props["designHash"] {
            return Err(Error::Protocol);
        }
        props["title"] = json!(title);
        let bindings = props["values"].as_array_mut().ok_or(Error::Protocol)?;
        let mut seen = std::collections::HashSet::new();
        for value in values {
            let binding = bindings.iter_mut().find(|v| v["id"]==value.id)
                .filter(|_| seen.insert(value.id))
                .ok_or_else(|| Error::Rejected("Use each declared part ID at most once.".into()))?;
            binding["detail"] = json!(value.detail);
        }
        Ok((if props["design"]["version"]==2 {"assembly"} else {"figure"},props))
    }

    fn submit_semantic(
        &mut self,
        turn: &str,
        beat: SemanticBeat,
        reference: Option<&Value>,
        review: Option<&mut VisualPass>,
    ) -> Result<Value> {
        if beat.version != 1
            || !(1..=16).contains(&beat.beat_no)
            || !(1..=12).contains(&beat.ops.len())
        {
            return Err(Error::Denied);
        }
        let mut operations = Vec::with_capacity(beat.ops.len());
        for proposal in beat.ops {
            let operation = match proposal {
                SemanticOp::Create {
                    alias,
                    content,
                    cause,
                } => {
                    let (kind, props) = self.resolve_content(content,&operations)?;
                    let component = self.components.get(kind).ok_or(Error::Denied)?;
                    let mut op =
                        json!({"type":"spawn","component":component,"ref":alias,"props":props});
                    if let Some(source) = cause {
                        op["cause"] = target(&source)?;
                    } else if let Some(hit) = reference {
                        op["cause"] = hit["nodeId"].clone();
                    }
                    if let Some(hit) = reference.filter(|hit| op["cause"] == hit["nodeId"]) {
                        op["witness"] = hit.clone();
                    }
                    op
                }
                SemanticOp::Update { id, content } => {
                    let (_, props) = self.resolve_content(content,&operations)?;
                    json!({"type":"update","id":target(&id)?,"props":props})
                }
                SemanticOp::Focus { id } => {
                    json!({"type":"promote","id":target(&id)?,"deltaQ":1000})
                }
                SemanticOp::Demote { id } => {
                    json!({"type":"demote","id":target(&id)?,"deltaQ":1000})
                }
                SemanticOp::Relate { id, source } => {
                    json!({"type":"relate","id":target(&id)?,"source":target(&source)?})
                }
                SemanticOp::Trace { id, source } => {
                    json!({"type":"trace","id":target(&id)?,"source":target(&source)?})
                }
            };
            operations.push(operation);
        }
        let receipt = self.submit_checked(&SubmitBatch {
            session_id: self.session_id().into(),
            correlation: turn.into(),
            alias_scope: Some(turn.into()),
            base_rev: beat.base_rev,
            agent_beat: dyui_scene_store::AgentBeat {
                version: 1,
                turn_id: turn.into(),
                batch_id: format!("beat-{}", beat.beat_no),
                beat_no: beat.beat_no,
            },
            ops: operations,
        }, Author::Agent, review)?;
        if receipt.is_null() {
            return Ok(Value::Null);
        }
        // Derive the result entirely from the committed receipt so an identical
        // retry returns the same bytes even after the display has moved on.
        Ok(
            json!({"revision":receipt["rev"],"beatNo":beat.beat_no,"refMap":receipt["refMap"],
            "nodeId":receipt["refMap"].as_object().and_then(|refs|refs.values().next()),"receipt":receipt}),
        )
    }

    #[cfg(windows)]
    pub(crate) fn head_revision(&self) -> i64 {
        self.profile.head
    }

    #[cfg(windows)]
    pub(crate) fn display_wait(&self) -> Option<DisplayWait> {
        if self.clock.read() != self.admitted_at {
            Some(DisplayWait::Window)
        } else if !self.usable_view {
            Some(DisplayWait::Viewport)
        } else if self.focused_since.is_none() {
            Some(DisplayWait::Focus)
        } else if self.profile.head == 0 || self.foreground.is_some() {
            None
        } else {
            match self.presentations.current.as_ref() {
                Some(p) if p.revision == self.profile.head => {
                    (!p.is_settled()).then_some(DisplayWait::Settlement)
                }
                _ => Some(DisplayWait::Restore),
            }
        }
    }

    /// A subsequent beat must start at a settled, witnessed frame of the
    /// previous commit. The caller releases the mutex while waiting for it.
    #[cfg(windows)]
    pub(crate) fn stream_beat(
        &mut self,
        q: &crate::agent_question::Question,
        input: &Value,
    ) -> Result<Option<Value>> {
        self.reviewed_beat(q, input, None)
    }

    #[cfg(windows)]
    pub(crate) fn reviewed_beat(
        &mut self,
        q: &crate::agent_question::Question,
        input: &Value,
        review: Option<&mut VisualPass>,
    ) -> Result<Option<Value>> {
        let turn = q.handoff["turn"].as_str().ok_or(Error::Protocol)?;
        let revision = q.handoff["revision"].as_i64().ok_or(Error::Protocol)?;
        if q.cancelled.load(std::sync::atomic::Ordering::Acquire)
            || !self
                .question_cancel
                .as_ref()
                .is_some_and(|flag| Arc::ptr_eq(flag, &q.cancelled))
        {
            return Err(Error::Denied);
        }
        let wait = self.display_wait();
        if matches!(wait, Some(DisplayWait::Focus | DisplayWait::Window | DisplayWait::Viewport)) {
            return Ok(None);
        }
        let beat: SemanticBeat = serde_json::from_value(input.clone())?;
        if let Some(stream) = &self.stream {
            if stream.turn != turn {
                return Err(Error::Denied);
            }
        } else if self.turn.as_deref() == Some(turn) && self.profile.head == revision {
            self.stream = Some(SceneStream {
                turn: turn.into(),
                initial_revision: revision,
                last: Value::Null,
            });
        } else {
            return Err(Error::Denied);
        }
        if beat.base_rev == self.profile.head && self.foreground.is_none() {
            if wait.is_some() {
                return Ok(None);
            }
            // A blank document has no prior frame. Resizing and switching
            // chats revoke the question, so only its own blank view qualifies.
            let display = match self.profile.head {
                0 if revision == 0 => &q.initial_display,
                _ => &self.presentations.current.as_ref().ok_or(Error::Denied)?.display,
            };
            let source = self.presentations.source(display, self.profile.head)?;
            self.turn = Some(turn.into());
            self.foreground = Some(source);
        }
        let before = self.profile.head;
        let receipt = self.submit_semantic(turn, beat, q.reference.as_ref(), review)?;
        if self.profile.head > before {
            self.stream.as_mut().ok_or(Error::Denied)?.last = receipt.clone();
        }
        Ok(Some(receipt))
    }

    pub fn submit(&mut self, request: &SubmitBatch) -> Result<Value> {
        self.submit_as(request, Author::Agent)
    }

    fn submit_as(&mut self, request: &SubmitBatch, author: Author) -> Result<Value> {
        self.submit_checked(request, author, None)
    }

    fn submit_checked(&mut self, request: &SubmitBatch, author: Author, review: Option<&mut VisualPass>) -> Result<Value> {
        if request.session_id != self.profile.session_id {
            return Err(Error::Denied);
        }
        if let Some(receipt) = self.store.lookup(request)? {
            return Ok(receipt);
        }
        if self.turn.as_deref() != Some(&request.agent_beat.turn_id)
            || request.ops.is_empty()
            || request.ops.len() > 64
            || request.base_rev != self.profile.head
        {
            return Err(Error::Denied);
        }
        let mut channel = self.controller.take().ok_or(Error::Denied)?;
        let result = self.send(&mut channel, request, author, review);
        // A broken protocol cannot reuse the old turn or a partially advanced replica.
        if matches!(
            result,
            Ok(_) | Err(Error::Rejected(_)) | Err(Error::Store(_))
        ) {
            self.controller = Some(channel);
        } else {
            drop(channel);
            self.discard_controller();
            // A dead pipe after COMMIT cannot turn a durable success into a rejected
            // proposal. The stored request hash binds this receipt to the exact beat.
            if let Some(receipt) = self.store.lookup(request)? {
                self.record_commit(receipt["durableRev"].as_i64().ok_or(Error::Protocol)?);
                return Ok(receipt);
            }
        }
        result
    }

    fn send(
        &mut self,
        channel: &mut Controller,
        request: &SubmitBatch,
        author: Author,
        review: Option<&mut VisualPass>,
    ) -> Result<Value> {
        let mut stamp = json!({"author":author.name(),"generation":self.generation,"candidateId":id(),"txn":id(),
            "eventIds":request.ops.iter().map(|_|id()).collect::<Vec<_>>(),
            "activeMs":self.profile.active_ms,"wallMs":wall()?});
        if let Some(view) = &self.foreground {
            stamp["view"] = view.clone();
            stamp["view"]["exposures"] = json!(self.store.exposure_snapshot(wall()?)?);
            stamp["view"]["attention"] = self.attention_view();
            let start = self.focused_since.ok_or(Error::Denied)?;
            stamp["activeMs"] = json!(self.profile.active_ms + start.elapsed().as_millis() as i64);
        }
        if let Some(original) = review.as_ref().and_then(|r| r.stamp.as_ref()) {
            if original["generation"] != self.generation || self.foreground.is_none()
                || original["view"]["display"] != stamp["view"]["display"]
                || original["view"]["sourceFrame"] != stamp["view"]["sourceFrame"] {
                return Err(Error::Denied);
            }
            // Reproduce the original transaction IDs, timestamps and view.
            stamp = original.clone();
        }
        let response = channel.call(json!({"type":"submit","batch":request,"admission":stamp}))?;
        if response["type"] == "rejected" {
            return Err(Error::Rejected(
                response["code"].as_str().ok_or(Error::Protocol)?.to_owned(),
            ));
        }
        let plan = decode_plan(&response, request, &stamp, &self.components, author)?;
        let verified = if self.foreground.is_some() {
            let view = &stamp["view"];
            let binding = Binding {
                session: self.session_id(),
                candidate: &stamp["candidateId"],
                generation: self.generation,
                base: request.base_rev,
                ops: &plan.accepted_ops,
                view,
                catalog_hash: &self.catalog_digest,
                theme: &self.theme,
            };
            Some(binding.verify(&response["gate"])?)
        } else {
            None
        };
        if let Some(pass) = review {
            let verified = verified.as_ref().ok_or(Error::Denied)?;
            if pass.stamp.is_none() {
                let ack = channel.call(json!({"type":"rollback"}))?;
                if ack["type"] != "rejected" || ack["code"] != "ROLLED_BACK" {
                    return Err(Error::Protocol);
                }
                pass.frame = Some(crate::visual_review::projection(&verified.plan, &response["events"], &verified.display));
                pass.proof = Some(response["gate"]["proof"].clone());
                pass.stamp = Some(stamp);
                return Ok(Value::Null);
            }
            if pass.frame.is_some() || pass.proof.as_ref() != Some(&response["gate"]["proof"]) {
                return Err(Error::Protocol);
            }
        }
        let guard = Fence {
            clock: &self.clock,
            admitted_at: self.admitted_at,
            request,
            turn: self.turn.as_deref().ok_or(Error::Denied)?,
            generation: self.generation,
            stamp: &stamp,
            prepared_events: &response["events"],
            plan,
        };
        let committed = match &self.importing_csv {
            Some(csv) => self.store.commit_csv(request, &guard, csv),
            None => self.store.commit_agent(request, &guard),
        };
        let bytes = match committed {
            Ok(bytes) => bytes,
            Err(err) => {
                let ack = channel.call(json!({"type":"rollback"}))?;
                if ack["type"] != "rejected" || ack["code"] != "ROLLED_BACK" {
                    return Err(Error::Protocol);
                }
                return Err(err.into());
            }
        };
        let receipt: Value = serde_json::from_slice(&bytes)?;
        self.record_commit(receipt["rev"].as_i64().ok_or(Error::Protocol)?);
        let ack = channel.call(json!({"type":"committed","receipt":receipt}))?;
        if ack["type"] != "accepted" || ack["receipt"] != receipt {
            return Err(Error::Protocol);
        }
        self.presentations.current = verified;
        // Direct saves re-read the bounded projection so that even in compact
        // mode the user can navigate to the other notes.
        if author != Author::Agent {
            self.delivery = None;
        }
        if let Some(view) = &self.foreground {
            if let Some(sink) = &self.delivery {
                if let Ok(plan) = self.release(
                    &view["display"],
                    self.profile.head,
                    view["sourceFrame"].as_u64().unwrap_or(0),
                ) {
                    // Delivery failure cannot undo or retry the durable write.
                    let _ = sink.send(json!({"plan":plan,"revision":self.profile.head}));
                }
            }
            if self.stream.is_some() {
                self.end_beat()
            } else {
                self.close_turn()
            }
        }
        Ok(receipt)
    }
}

#[cfg(windows)]
#[derive(Debug, PartialEq, Eq, Clone, Copy)]
pub(crate) enum DisplayWait {
    Focus,
    Window,
    Viewport,
    Restore,
    Settlement,
}

struct SceneStream {
    turn: String,
    initial_revision: i64,
    last: Value,
}

#[derive(serde::Deserialize,serde::Serialize)]
#[serde(deny_unknown_fields)]
pub struct PlaybackSample {
    key: String,
    index: u32,
    progress: f64,
}
impl PlaybackSample {
    fn validated(self) -> Result<Value> {
        if self.key.is_empty()
            || self.key.len() > 16384
            || self.index > 1024
            || !(0.0..=1.0).contains(&self.progress)
        {
            return Err(Error::Denied);
        }
        Ok(json!(self))
    }
}

#[derive(serde::Deserialize)]
#[serde(tag = "type", rename_all = "snake_case", deny_unknown_fields)]
pub enum ChatAction {
    Explore {
        revision: i64,
        focus: Option<String>,
        selection: Option<Value>,
        sample: Option<PlaybackSample>,
        target: Option<String>,
    },
    ClearReference {
        revision: i64,
    },
    Checkpoint {
        revision: i64,
        sample: PlaybackSample,
    },
    Questions,
    WorkDraft {
        text: String,
    },
    CancelTask {
        task: String,
    },
    ImportWorkflow {
        revision: i64,
        name: String,
        text: String,
        display: Value,
    },
    Projects,
    CreateProject {
        name: String,
    },
    MoveChat {
        project: Option<String>,
    },
    AllowProvider {
        project: String,
        allowed: bool,
    },
    Objects {
        revision: i64,
        query: String,
        offset: u32,
    },
    Arrange {
        revision: i64,
        node: String,
        action: String,
        degrees: Option<u16>,
        display: Value,
    },
    ImportCsv {
        revision: i64,
        name: String,
        text: String,
        node: Option<String>,
        display: Value,
    },
    CsvPage {
        revision: i64,
        reference: dyui_scene_store::CsvDataRef,
        offset: usize,
        column: Option<usize>,
    },
    Playback,
    Hold {
        turn: String,
        ordinal: i64,
        focus: Option<String>,
    },
    LeavePlayback,
    List {
        query: String,
        offset: u32,
    },
    Messages {
        before: Option<i64>,
    },
    Draft {
        text: String,
        mode: String,
    },
    Rename {
        id: String,
        title: String,
    },
    Archive {
        id: String,
    },
    Restore {
        id: String,
    },
    New,
    Open {
        id: String,
    },
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct SemanticBeat {
    version: u8,
    beat_no: i64,
    base_rev: i64,
    ops: Vec<SemanticOp>,
}

#[derive(serde::Deserialize)]
#[serde(tag = "type", rename_all = "snake_case", deny_unknown_fields)]
enum SemanticOp {
    Create {
        alias: String,
        content: SceneContent,
        cause: Option<String>,
    },
    Update {
        id: String,
        content: SceneContent,
    },
    Focus {
        id: String,
    },
    Demote {
        id: String,
    },
    Relate {
        id: String,
        source: String,
    },
    Trace {
        id: String,
        source: String,
    },
}

fn target(name: &str) -> Result<Value> {
    if let Some(alias) = name.strip_prefix('@') {
        if !alias.is_empty()
            && alias.len() <= 64
            && alias
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
        {
            return Ok(json!({"ref":alias}));
        }
    } else if name.len() == 64 && name.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Ok(json!(name));
    }
    Err(Error::Denied)
}

fn decode_plan(
    response: &Value,
    request: &SubmitBatch,
    stamp: &Value,
    registry: &std::collections::BTreeMap<String, Value>,
    author: Author,
) -> Result<Candidate> {
    let original = serde_json::to_value(request)?;
    if response["type"] != "prepared"
        || response["presentation"]
            != if stamp.get("view").is_some() {
                "pending"
            } else {
                "background"
            }
        || response["batch"] != original
        || response["admission"] != *stamp
        || response["requestHash"] != dyui_scene_store::canonical_hash(&original)?
    {
        return Err(Error::Protocol);
    }
    let source = response["events"]
        .as_array()
        .filter(|a| a.len() == request.ops.len())
        .ok_or(Error::Protocol)?;
    let mut events = Vec::new();
    let mut bindings = std::collections::BTreeMap::new();
    for (i, e) in source.iter().enumerate() {
        let op = &e["payload"];
        let raw = &request.ops[i];
        if e["sessionId"] != request.session_id
            || e["txn"] != stamp["txn"]
            || e["seq"] != request.base_rev + i as i64 + 1
            || e["correlation"] != request.correlation
            || e["author"] != author.name()
            || e["schemaVersion"] != 1
            || e["eventId"] != stamp["eventIds"][i]
            || e["activeMs"] != stamp["activeMs"]
            || e["wallMs"] != stamp["wallMs"]
            || e["type"] != op["type"]
            || op["type"] != raw["type"]
        {
            return Err(Error::Protocol);
        }
        let mut components = std::collections::BTreeSet::new();
        let kind = op["type"].as_str().ok_or(Error::Protocol)?;
        for target in ["id", "cause", "source"] {
            if raw[target].is_string() && raw[target] != op[target] {
                return Err(Error::Protocol);
            }
        }
        match kind {
            "spawn"
                if registry.get(
                    op["component"]["componentId"]
                        .as_str()
                        .ok_or(Error::Protocol)?,
                ) == Some(&op["component"])
                    && op["component"] == raw["component"]
                    && op["props"] == raw["props"]
                    && op["witness"] == raw["witness"]
                    && op["turnId"] == request.agent_beat.turn_id
                    && op["ref"] == raw["ref"] =>
            {
                components.insert(
                    op["component"]["hash"]
                        .as_str()
                        .ok_or(Error::Protocol)?
                        .to_owned(),
                );
                bindings.insert(
                    op["ref"].as_str().ok_or(Error::Protocol)?.to_owned(),
                    op["id"].as_str().ok_or(Error::Protocol)?.to_owned(),
                );
            }
            "arrange" if author == Author::User && op == raw => {}
            "promote" | "demote" if op["deltaQ"] == raw["deltaQ"] => {}
            "update" if op["props"] == raw["props"] => {}
            "relate" | "trace" if op["source"].is_string() => {}
            _ => return Err(Error::Protocol),
        }
        events.push(Event {
            id: e["eventId"].as_str().ok_or(Error::Protocol)?.into(),
            kind: kind.into(),
            schema_version: 1,
            causation: None,
            payload: op.clone(),
            components,
            themes: Default::default(),
            snapshots: op["props"]["dataRef"]["snapshotId"]
                .as_str()
                .into_iter()
                .map(str::to_owned)
                .collect(),
            active_ms: e["activeMs"].as_i64().ok_or(Error::Protocol)?,
            wall_ms: e["wallMs"].as_i64().ok_or(Error::Protocol)?,
        });
    }
    if json!(bindings) != response["refMap"] {
        return Err(Error::Protocol);
    }
    Ok(Candidate {
        author,
        id: stamp["candidateId"].as_str().ok_or(Error::Protocol)?.into(),
        txn: stamp["txn"].as_str().ok_or(Error::Protocol)?.into(),
        presentation: if stamp.get("view").is_some() {
            Presentation::Pending
        } else {
            Presentation::Background
        },
        ref_map: bindings,
        accepted_ops: events.iter().map(|e| e.payload.clone()).collect(),
        events,
    })
}

fn valid_display(display: &Value) -> bool {
    display.as_object().is_some_and(|m| m.len() == 8)
        && display["epoch"]
            .as_str()
            .is_some_and(|s| !s.is_empty() && s.len() <= 128)
        && display["reducedMotion"].is_boolean()
        && ["w", "h", "boxW", "boxH", "bottom", "generation"]
            .iter()
            .all(|key| display[*key].as_u64().is_some_and(|n| n <= 1_000_000))
}
