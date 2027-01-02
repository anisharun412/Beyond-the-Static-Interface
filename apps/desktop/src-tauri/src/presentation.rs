use crate::host::{Error, Result};
use dyui_scene_store::canonical_hash;
use serde_json::{json, Value};

/// Only constructed by checking the private controller response. Never deserialize
/// this type from IPC, and never publish it before the native receipt is durable.
pub struct Verified {
    pub plan: Value,
    pub display: Value,
    pub revision: i64,
    started: Option<u64>,
    settled: Option<u64>,
    witnessed_hit: Option<(u64, String)>,
}

#[cfg(windows)]
impl Verified {
    pub(crate) fn is_settled(&self) -> bool {
        self.settled.is_some()
    }
}

pub struct Binding<'a> {
    pub session: &'a str,
    pub candidate: &'a Value,
    pub generation: u64,
    pub base: i64,
    pub ops: &'a [Value],
    pub view: &'a Value,
    pub catalog_hash: &'a str,
    pub theme: &'a Value,
}

impl Binding<'_> {
    pub fn verify(&self, gate: &Value) -> Result<Verified> {
        let display = &self.view["display"];
        let revision = self.base + self.ops.len() as i64;
        let stamp = json!({"version":1,"sessionId":self.session,"candidateId":self.candidate,
            "baseRev":self.base,"viewEpoch":display["epoch"],"displayGeneration":display["generation"],
            "layoutGeneration":self.generation});
        let plan = &gate["plan"];
        let expected = json!({"version":2,"stamp":stamp,"opsHash":canonical_hash(&json!(self.ops))?,
            "revision":revision,"catalogHash":self.catalog_hash,"themeHash":self.theme,
            "viewHash":canonical_hash(self.view)?,"planHash":canonical_hash(plan)?});
        if gate["proof"] != expected
            || plan["stamp"] != stamp
            || plan["overBudget"] != false
            || plan["sourceFrame"] != self.view["sourceFrame"]
            || plan["reducedMotion"] != display["reducedMotion"]
            || plan["mode"]
                != if self.ops.is_empty() {
                    "restore"
                } else {
                    "live"
                }
            || !plan["tracks"]
                .as_array()
                .is_some_and(|t| (1..=24).contains(&t.len()))
        {
            return Err(Error::Protocol);
        }
        Ok(Verified {
            plan: plan.clone(),
            display: display.clone(),
            revision,
            started: None,
            settled: None,
            witnessed_hit: None,
        })
    }
}

impl Verified {
    fn rendered(&self) -> Vec<Value> {
        self.plan["tracks"]
            .as_array()
            .expect("verified tracks")
            .iter()
            .filter(|t| t["verb"] != "contract")
            .map(|t| json!({"item":t["item"],"pose":t["to"],"velocity":{}}))
            .collect()
    }
}

#[derive(Default)]
pub struct Presentations {
    pub current: Option<Verified>,
    last_settled: Option<Value>,
    pub started_rev: i64,
    pub settled_rev: i64,
}

impl Presentations {
    pub fn source(&self, display: &Value, head: i64) -> Result<Value> {
        if head == 0 {
            return Ok(json!({"display":display,"sourceFrame":0,"rendered":[]}));
        }
        let run = self
            .current
            .as_ref()
            .filter(|p| p.revision == head && p.display == *display)
            .ok_or(Error::Denied)?;
        let frame = run.settled.ok_or(Error::Denied)?;
        Ok(json!({"display":display,"sourceFrame":frame,"rendered":run.rendered()}))
    }

    pub fn restore_source(&self, display: &Value, head: i64, witness: Option<&Value>) -> Value {
        if let Some(old) = self.last_settled.as_ref().filter(|old| {
            Some(&old["witness"]) == witness
                && old["revision"] == head
                && old["witness"]["stamp"]["viewEpoch"] == display["epoch"]
        }) {
            return json!({"display":display,"sourceFrame":old["witness"]["frameId"],"rendered":old["rendered"]});
        }
        json!({"display":display,"sourceFrame":0,"rendered":[]})
    }

    pub fn grounded_text(&self, hit: &Value, head: i64) -> Option<(Value, String)> {
        let run = self.current.as_ref()?;
        let frame = hit["frameId"].as_u64()?;
        let node = hit["nodeId"].as_str()?;
        let witnessed = run
            .witnessed_hit
            .as_ref()
            .is_some_and(|(at, id)| *at == frame && id == node);
        if run.revision != head
            || hit["revision"] != head
            || hit["stamp"] != run.plan["stamp"]
            || (Some(frame) != run.settled && !witnessed)
        {
            return None;
        }
        let id = hit["nodeId"].as_str()?;
        let item = &run.plan["tracks"]
            .as_array()?
            .iter()
            .find(|t| t["item"]["id"] == id && t["verb"] != "contract")?["item"];
        let modality = hit["modality"].as_str()?;
        if !matches!(modality, "pointer" | "keyboard" | "text")
            || (modality == "text") != hit.get("selection").is_some()
        {
            return None;
        }
        let regions = item["regions"].as_array()?;
        let region = match hit.get("regionId") {
            Some(region_id) => regions.iter().find(|r| r["id"] == *region_id)?,
            None if modality != "text" => regions.first()?,
            None => return None,
        };
        let start = usize::try_from(region["start"].as_u64()?).ok()?;
        let end = usize::try_from(region["end"].as_u64()?).ok()?;
        let utf16: Vec<_> = item["text"].as_str()?.encode_utf16().collect();
        let paragraph = utf16.get(start..end)?;
        let slice = if let Some(selection) = hit.get("selection") {
            let a = usize::try_from(selection["start"].as_u64()?).ok()?;
            let b = usize::try_from(selection["end"].as_u64()?).ok()?;
            if a >= b {
                return None;
            }
            paragraph.get(a..b)?
        } else {
            paragraph
        };
        let text = String::from_utf16(slice).ok()?;
        let excerpt: String = text.chars().take(160).collect();
        let mut context = json!({"nodeId":id,"stamp":run.plan["stamp"],"frameId":frame,
            "revision":head,"modality":modality,"band":item["band"],"scope":"committed",
            "contentVersion":item["contentVersion"].as_str()?,"excerpt":excerpt});
        if hit.get("regionId").is_some() {
            context["regionId"] = region["id"].clone();
        }
        if let Some(value) = hit.get("cueProgress") {
            let progress = value.as_f64()?;
            let stage = &item["stage"];
            let (index, actor) = region["id"].as_str()?.strip_prefix("cue-")?.split_once('-')?;
            let cue = stage["cues"].as_array()?.get(index.parse::<usize>().ok()?)?;
            if modality == "text" || !(0.0..=1.0).contains(&progress)
                || (stage["cinema"] != true && !stage["structure"].is_string())
                || !cue["rows"].as_array()?.iter().any(|row| {
                    row.as_array().is_some_and(|ids| ids.iter().any(|id| id == actor))
                })
            {
                return None;
            }
            context["cueProgress"] = json!(progress);
        }
        if let Some(sample) = hit.get("studioSample") {
            let index = usize::try_from(sample["index"].as_u64()?).ok()?;
            let progress = sample["progress"].as_f64()?;
            let entrance = sample["entrance"].as_f64()?;
            let key = region["id"].as_str()?.strip_prefix(&format!("cue-{index}-"))?;
            let frame = item["stage"]["studio"]["frames"].as_array()?.get(index)?.as_array()?;
            if modality == "text" || !(0.0..=1.0).contains(&progress)
                || !(0.0..=1.0).contains(&entrance) || !frame.iter().any(|m| m[1] == key)
            {
                return None;
            }
            context["studioSample"] = json!({"index":index,"progress":progress,"entrance":entrance});
        }
        if let Some(component) = item.get("component") {
            context["component"] = component.clone();
        }
        if let Some(range) = hit.get("selection") {
            context["selection"] = json!({"start":range["start"],"end":range["end"]});
        }
        Some((context, text))
    }

    pub fn ack(&mut self, ack: &Value, head: i64) -> bool {
        let Some(run) = self.current.as_mut() else {
            return false;
        };
        let Some(frame) = ack["frameId"].as_u64().filter(|f| *f > 0 && *f < (1 << 53)) else {
            return false;
        };
        if run.revision != head
            || ack["revision"] != head
            || ack["stamp"] != run.plan["stamp"]
            || run.settled.is_some()
            || frame <= run.plan["sourceFrame"].as_u64().unwrap_or(0)
        {
            return false;
        }
        match ack["phase"].as_str() {
            Some("hit_frame") if run.started.is_some_and(|start| frame >= start) => {
                let Some(id) = ack["nodeId"].as_str() else {
                    return false;
                };
                let visible = run.plan["tracks"].as_array().is_some_and(|tracks| {
                    tracks.iter().any(|track| {
                        track["verb"] != "contract"
                            && track["item"]["id"] == id
                            && track["item"]["contentVersion"] == ack["contentVersion"]
                            && track["item"]["band"] == ack["band"]
                    })
                });
                if !visible
                    || run
                        .witnessed_hit
                        .as_ref()
                        .is_some_and(|(at, _)| *at > frame)
                {
                    return false;
                }
                run.witnessed_hit = Some((frame, id.into()));
            }
            Some("started") if run.started.is_none() && head >= self.started_rev => {
                run.started = Some(frame);
                self.started_rev = head;
            }
            Some("settled")
                if run.started.is_some_and(|s| frame > s) && head >= self.settled_rev =>
            {
                run.settled = Some(frame);
                self.settled_rev = head;
                self.last_settled = Some(
                    json!({"witness":{"stamp":run.plan["stamp"],"frameId":frame},
                    "revision":head,"rendered":run.rendered()}),
                );
            }
            _ => return false,
        }
        true
    }
}

#[test]
fn proof_cannot_be_reused_for_a_different_plan_or_request() {
    let view =
        json!({"display":{"epoch":"view","generation":2,"reducedMotion":false},"sourceFrame":7});
    let candidate = json!("candidate");
    let catalog_hash = "catalog";
    let theme = json!("theme");
    let ops = vec![json!({"type":"spawn"})];
    let binding = Binding {
        session: "s",
        candidate: &candidate,
        generation: 3,
        base: 9,
        ops: &ops,
        view: &view,
        catalog_hash,
        theme: &theme,
    };
    let stamp = json!({"version":1,"sessionId":"s","candidateId":candidate,"baseRev":9,
        "viewEpoch":"view","displayGeneration":2,"layoutGeneration":3});
    let plan = json!({"stamp":stamp,"sourceFrame":7,"reducedMotion":false,"mode":"live",
        "overBudget":false,"tracks":[{"duration":300}]});
    let gate = json!({"plan":plan,"proof":{"version":2,"stamp":stamp,
        "opsHash":canonical_hash(&json!(ops)).unwrap(),"revision":10,"catalogHash":"catalog",
        "themeHash":"theme","viewHash":canonical_hash(&view).unwrap(),"planHash":canonical_hash(&plan).unwrap()}});
    assert!(binding.verify(&gate).is_ok());
    for field in [
        "catalogHash",
        "themeHash",
        "opsHash",
        "planHash",
        "viewHash",
        "revision",
        "stamp",
    ] {
        let mut forged = gate.clone();
        forged["proof"][field] = json!("forged");
        assert!(binding.verify(&forged).is_err());
    }
    let mut altered = gate;
    altered["plan"]["tracks"][0]["duration"] = json!(100);
    assert!(binding.verify(&altered).is_err());
}
