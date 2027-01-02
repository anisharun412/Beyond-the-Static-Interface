import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {ResearchPermission} from "./ResearchPermission";
import {prepareResearch,researchSubject} from "./visualResearch";
import {engineeringSources} from "./engineeringSources";
import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import { createCatalog } from "@ls/catalog";
import { createSolver } from "@ls/layout-worker";
import { tideSample } from "./tideSample";
import { eclipseSample } from "./eclipseSample";
import { circuitSample } from "./circuitSample";
import { paymentSample } from "./paymentSample";
import { prismSample } from "./prism";
import { illustratedSample, layoutNodes, restore, sample } from "@ls/presentation";
import type { SceneItem, Projection, ExplanationPlayback, PlaybackSample } from "@ls/presentation";
import {ExplorationDock} from "./ExplorationDock";
import type { RegionContext, SolveRequest, SolveResult } from "@ls/protocol";
import {DiagramEditor} from "./Diagram";
import {renderDiagram} from "./diagramEngine";
import {reviewDrawings} from "./figureCheck";
import { SceneField } from "./SceneField";
import { OpeningPlayer } from "./OpeningPlayer";
import type { Opening } from "./cinematicTimeline";
import { narrate } from "./narration";
import { HistoryBar } from "./HistoryBar";
import type { ObjectControls } from "./SceneObjects";
import { ChatControls, type Mode } from "./ChatControls";
import { effortLevels, textOnlyRequest } from "@ls/protocol";
import { ClaudeSettings, reviewPolicy, specialistModel, type ProviderStatus, type TurnMetrics } from "./ClaudeSettings";
import {reviewFrame,reviewStudioPixels,type ReviewFrame} from "./reviewFrame";
import type { Release, Target } from "./SceneField";
import "./style.css";
import { Glyph, Mark, type Surface } from "./Desktop";
import { Reply } from "./Reply";
import "./desktop.css";
import "./reply.css";
import {useSceneConversation} from "./SceneConversation";
import "./scene-workspace.css";

declare const PROSE_DIGEST: string;
declare const CSV_DIGEST: string;
declare const STAGE_DIGEST: string;
declare const PERFORMANCE_DIGEST: string;
declare const FIGURE_DIGEST: string;
declare const STUDIO_DIGEST: string;
declare const COMPOSITION_DIGEST: string;
declare const TRACE_DIGEST: string;
declare const CINEMA_DIGEST: string;
declare const ASSEMBLY_DIGEST: string;
declare const MERMAID_DIGEST: string;
declare const PORTAL_DIGEST: string;
declare const STORY_DIGEST: string;
declare const FLOW_DIGEST: string;
type Catalog = Awaited<ReturnType<typeof createCatalog>>;
type SceneReceipt = { revision: number; nodeId: string; answer?:string };
const root = createRoot(document.getElementById("root")!);

function Artwork() {
  return <svg aria-hidden="true" viewBox="0 0 76 46" width="76" height="46">
    <defs><linearGradient id="dusk" x2="0" y2="1">
      <stop stopColor="#193776"/><stop offset=".6" stopColor="#8da4dc"/><stop offset="1" stopColor="#ffc7a0"/>
    </linearGradient></defs>
    <rect width="76" height="46" fill="url(#dusk)"/>
    <circle cx="54" cy="14" r="6" fill="#fff4cf"/>
    <path fill="#465a92" d="M0 28 19 19 37 31 65 23 76 26V46H0Z"/>
    <path fill="#233760" d="M0 26 23 32 44 37 76 27V46H0Z"/>
    <path fill="#122948" d="M0 39 25 35 44 39 76 36V46H0Z"/>
    <path stroke="#ffd590" strokeWidth="1.6" strokeDasharray="1 4 2 3" d="M31 39h21"/>
    <path stroke="white" strokeLinecap="round" d="M20 9h.4M35 16h.3M10 17h.2M65 6h.2"/>
  </svg>;
}

function Arrow({ direction = "up" }: { direction?: "left" | "right" | "up" }) {
  return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 20 20" fill="none"
    stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path transform={`rotate(${direction === "up" ? 0 : direction === "left" ? -90 : 90} 10 10)`}
      d="M10 17V3m-6 6 6-6 6 6"/>
  </svg>;
}

function Scene({ catalog, initial, warning, onSwitch, destination }: { catalog: Catalog; initial: Projection; warning: string; onSwitch:(p:Projection,next?:Surface)=>void; destination?:Surface }) {
  const tree=initial.exploration;
  const [chatTitle,setChatTitle]=useState(tree?.trail.at(-1)?.title??"");
  const cursor=useRef<PlaybackSample|undefined>(tree?.sample);
  const branching=useRef(false);
  const linked=!!tree && (tree.trail.length>1 || tree.children.length>0);
  const returning=!!tree?.focus && initial.nodes.some(node=>node.id===tree.focus);
  const [surface,setSurface]=useState<Surface>(()=>{
    if(!initial.viewId || initial.playback?.held)return "scene";
    if(destination)return destination;
    const last=localStorage.getItem("dyui.view."+initial.sessionId);
    return last==="work" || last==="chat"?last:initial.nodes.length?"scene":"chat";
  });
  const [switching,setSwitching]=useState(false);
  const menu=useRef<(()=>void)|null>(null);
  function settings(){document.querySelector<HTMLButtonElement>("button.provider")?.click();}
  const [epoch] = useState(()=>initial.viewId ?? crypto.randomUUID());
  const [items, setItems] = useState(() => restore(initial, catalog));
  const [restoring, setRestoring] = useState(() => isTauri() && initial.nodes.length > 0);
  const [index, setIndex] = useState(()=>Math.max(0,initial.nodes.findIndex(n=>n.id===(tree?.focus ?? initial.playback?.focus ?? initial.focusId))));
  const [revision, setRevision] = useState(initial.rev);
  const [saveCount, setSaveCount] = useState(initial.saveCount);
  const [historyPosition, setHistoryPosition] = useState<number>();
  const [historyRevision, setHistoryRevision] = useState<number | null>();
  const [player,setPlayer]=useState(initial.playback);
  const [watching,setWatching]=useState(!returning && Boolean(initial.playback?.held));
  const [playing,setPlaying]=useState(false);
  const [narration, setNarration] = useState(false);
  const [dock,setDock]=useState<HTMLDivElement|null>(null);
  const [cinematic,setCinematic]=useState(false);
  const [rate,setRate]=useState(1);
  const [speaking, setSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [playerBusy,setPlayerBusy]=useState(false);
  const [resumeAfterRestore,setResumeAfterRestore]=useState<string>();
  const playerLock=useRef(false);
  const held=player?.beats.find(beat=>beat.ordinal===player.held);
  const frozenBeat=watching && held && held.revision<revision ? held.save : undefined;
  const displayedPosition=historyPosition ?? frozenBeat;
  const [resumeSaved, setResumeSaved] = useState(Boolean(warning));
  const [loadError, setLoadError] = useState(warning);
  const [release, setRelease] = useState<Release>();
  const [context, setContext] = useState<RegionContext|undefined>(returning?tree?.selection:undefined);
  const [selectionGeneration,setSelectionGeneration]=useState(0);
  const [editingDiagram,setEditingDiagram]=useState<false|"new"|"edit">(false);
  const [draft, setDraft] = useState(initial.draft ?? "");
  const [mode,setMode] = useState<Mode>(destination==="chat" && !initial.draft ? "prompt" :
    initial.mode ?? (initial.viewId ? "prompt" : "text"));
  const flow=mode==="flow";
  const setFlow=(enabled:boolean)=>setMode(enabled?"flow":"text");
  const draftQueue=useRef(Promise.resolve());
  const written=useRef({text:initial.draft ?? "",mode:initial.mode ?? "prompt"});
  function flushDraft() {
    if (!initial.viewId) return Promise.resolve();
    const next={text:draft,mode};
    const write=draftQueue.current.then(async()=>{
      if (written.current.text===next.text && written.current.mode===next.mode) return;
      await invoke("scene_chat",{view:initial.viewId,action:{type:"draft",...next}});
      written.current=next;
    });
    draftQueue.current=write.catch(()=>{});
    return write;
  }
  useEffect(()=>{void flushDraft().catch(()=>setLoadError("Could not save your draft."));},[draft,mode]);
  const steps = draft.trim().split(/->|→|\r?\n/).map(s => s.trim());
  const invalidFlow = flow && !!draft.trim() && !catalog.accepts(catalog.refFor("diagram"), { steps });
  const [provider, setProvider] = useState<ProviderStatus>({ source: "offline", model: null });
  const [reviewNotice,setReviewNotice]=useState("");
  const [textOnly,setTextOnly]=useState(false);
  const levels=effortLevels(provider.model,provider.route);
  const effortKey="dyui.effort."+provider.model;
  const [efforts,setEfforts]=useState<Record<string,string>>({});
  const preference=efforts[effortKey] ?? localStorage.getItem(effortKey);
  const effort=levels.find(level=>level===preference);
  const agentAvailable = provider.source !== "offline" && !specialistModel(provider.model);
  const agentName=provider.route?"model":"Claude";
  const [saving, setSaving] = useState(false);
  const savePending = useRef(false);
  const [total, setTotal] = useState(initial.total);
  const [asking, setAsking] = useState(false);
  const [research,setResearch]=useState<{subject:string;choose:(search:boolean)=>void}>();
  const dismissResearch=useRef<(()=>void)|undefined>(undefined);
  useEffect(()=>()=>{dismissResearch.current?.();},[]);
  const [metrics,setMetrics] = useState<TurnMetrics>();
  const [progress, setProgress] = useState("");
  const [preview,setPreview]=useState("");
  const [answer, setAnswer] = useState("");
  const [answerError,setAnswerError]=useState(false);
  const [failedPrompt,setFailedPrompt]=useState("");
  const [turnStarted,setTurnStarted]=useState(0);
  const [undisplayed, setUndisplayed] = useState<SceneReceipt>();
  const [opening,setOpening]=useState<Opening>();
  const prefix=useRef<{revision:number;opening:Opening}|undefined>(undefined);
  const viewIntent = useRef(0);
  const questionPending = useRef<{ turn?: string; revision: number; cancelled: boolean; previewing:boolean } | undefined>(undefined);
  useEffect(()=>{
    if(!initial.viewId)return;
    let current=true;
    void invoke<ExplanationPlayback|null>("scene_chat",{view:initial.viewId,action:{type:"playback"}})
      .then(next=>{if(current && !playerLock.current)setPlayer(next);}).catch(()=>{});
    return ()=>{current=false;};
  },[revision,initial.viewId]);
  const shownRevision = useRef(initial.rev);
  useEffect(() => {
    if (isTauri()) void invoke<ProviderStatus>("scene_agent_status").then(setProvider).catch(() => {});
  }, []);
  const [layout, setLayout] = useState<SolveResult>();
  const [expected, setExpected] = useState(0);
  const [layoutFailed, setLayoutFailed] = useState(false);
  const [size, setSize] = useState({ w: 0, h: 0, bottom: 0, boxW: 0, boxH: 0, generation: 0 });
  const latestSize=useRef(size);
  useLayoutEffect(()=>{latestSize.current=size;},[size]);
  const readyDisplay = useRef<{display:NonNullable<Target["restoreDisplay"]>;revision:number}|undefined>(undefined);
  const composer = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const client = useRef<ReturnType<typeof createSolver> | null>(null);
  const generation = useRef(0);
  const selected = items[index];
  const active = !!selected;
  const savedView = isTauri() && active && items.every(note => note.source === "Saved");
  const persistent = isTauri() && !resumeSaved && (!active || savedView);
  const workspace=initial.viewId && !active && surface==="scene" ? "chat" : surface;
  useEffect(()=>{
    if(initial.sessionId && !resumeSaved)localStorage.setItem("dyui.view."+initial.sessionId,workspace);
  },[workspace,initial.sessionId,resumeSaved]);
  const studio=!!initial.viewId && active && workspace==="scene" && !watching && historyPosition===undefined;
  const conversation=useSceneConversation(studio);
  function persistSample(sample:PlaybackSample){
    if(!linked || !savedView || !initial.viewId || branching.current || switching || watching || historyPosition!==undefined)return;
    void invoke("scene_chat",{view:initial.viewId,action:{type:"checkpoint",revision,sample}})
      .catch(()=>{if(!branching.current && shownRevision.current===revision)setLoadError("Could not save the playback position.");});
  }
  async function visit(target?:string){
    if(!initial.viewId || branching.current || asking || restoring || saving || switching)return;
    branching.current=true;
    setSwitching(true);
    setLoadError("");
    const selection=context?.scope==="committed" && context.revision===revision?context:null;
    const sample=cursor.current;
    try{
      await flushDraft();
      const next=await invoke<Projection>("scene_chat",{view:initial.viewId,action:{
        type:"explore",target,revision,focus:selection?.nodeId??selected?.id,selection,sample
      }});
      onSwitch(next,next.nodes.length?"scene":"chat");
    }catch{
      branching.current=false;
      setSwitching(false);
      setLoadError("Could not open the exploration. Select the object again and retry.");
    }
  }
  function navigate(next:Surface){
    if (next==="chat" && workspace!=="chat" && !draft && agentAvailable) setMode("prompt");
    if(next!=="scene"){
      if(selected?.source==="Sample" && initial.viewId){
        void showSavedNote(undefined,next);
        return;
      }
      setPlaying(false);
      setWatching(false);
      if(historyPosition!==undefined)browse();
    }
    setSurface(next);
    requestAnimationFrame(()=>{if(next==="chat")input.current?.focus();else if(next==="scene")field.current?.focus();});
  }

  function cancelPending() {
    viewIntent.current++;
    const request = questionPending.current;
    if (!request || request.cancelled) return;
    request.cancelled = true;
    dismissResearch.current?.();
    setOpening(undefined);
    if (request.turn) void invoke("scene_cancel_question", { turn: request.turn, revision: request.revision }).catch(() => {});
  }
  // A chat switch can retire this view while a reference lookup is in
  // flight, before the native host has issued a turn id to cancel.
  useEffect(()=>()=>{cancelPending();},[]);

  async function showSavedNote(receipt?: SceneReceipt, returnTo?:Surface) {
    const intent = ++viewIntent.current;
    try {
      const projection = await invoke<Projection>("scene_projection");
      if (intent !== viewIntent.current) return;
      if (projection.rev < (receipt?.revision ?? shownRevision.current)) throw new Error("Stale projection");
      if (!receipt || shownRevision.current < projection.rev) {
        const cards = restore(projection, catalog);
        if (!cards.length && projection.rev) throw new Error("Missing committed items");
        shownRevision.current = projection.rev;
        setRevision(projection.rev);
        setSaveCount(projection.saveCount);
        setTotal(projection.total);
        setRelease(undefined);
        setContext(undefined);
        setItems(cards);
        setSurface(returnTo??(cards.length?"scene":"chat"));
        setIndex(Math.max(0, cards.findIndex(card => card.id === (projection.focusId ?? receipt?.nodeId))));
        setRestoring(cards.length > 0);
      }
      setUndisplayed(undefined);
      setResumeSaved(false);
      setLoadError("");
    } catch {
      if (intent === viewIntent.current) setLoadError("Could not load the saved scene. Try again.");
    }
  }

  async function save(content: {type:"spawn_diagram";title:string;code:string} | { type: "spawn_flow"; steps: string[] } | { type: "spawn_prose"; text: string }, edit?:string) {
    if (savePending.current || undisplayed || asking || historyPosition !== undefined) return;
    savePending.current = true;
    setSaving(true);
    const submitted = draft;
    setLoadError("");
    try {
      const receipt = await invoke<SceneReceipt>("scene_save_content", {
        revision, content, edit, reference: !edit && context?.scope === "committed" ? context : null,
        display: { ...size, epoch, reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches },
      });
      if(content.type==="spawn_diagram")setEditingDiagram(false);
      else setDraft(current => current === submitted ? "" : current);
      if (content.type === "spawn_flow") setFlow(false);
      setContext(undefined);
      setUndisplayed(receipt);
      await showSavedNote(receipt);
    } catch (error) {
      setLoadError(typeof error === "string" ? error : "Could not save. Your draft is still here.");
    } finally {
      savePending.current = false;
      setSaving(false);
    }
  }

  async function ask(createItem = false,resume?:string) {
    if (questionPending.current || (!resume && !draft.trim())) return;
    setOpening(undefined);
    prefix.current=undefined;
    setReviewNotice("");
    conversation.setOpen(false);
    viewIntent.current++;
    const request = { revision, cancelled: false, turn: "", previewing:false };
    questionPending.current = request;
    setAnswer("");
    setFailedPrompt("");
    setAnswerError(false);
    setProgress("Starting the agent…");
    setPreview("");
    setAsking(true);
    // Admission follows the durable user message. Consume its draft once,
    // so even a newly typed identical question survives a late reply.
    let admitted=false;
    let committed=false;
    function acceptPrompt() {
      if(admitted || resume || request.cancelled || questionPending.current!==request)return;
      admitted=true;
      setDraft(current=>current===draft?"":current);
    }
    setMetrics(undefined);
    const started = new Channel<string | {metrics:TurnMetrics} | {opening:Opening} | {metricsRejected:true} | {preview:string|null}>();
    started.onmessage = turn => {
      if(typeof turn!=="string"){
        if("preview" in turn){
          if(questionPending.current===request && !request.cancelled && !committed && !request.previewing)
            setPreview(p=>turn.preview===null?"":(p+turn.preview).slice(-8192));
          return;
        }
        if("metricsRejected" in turn){
          if(questionPending.current===request && !request.cancelled)performance.mark("dyui:metrics-rejected");
          return;
        }
        if("opening" in turn){
          if(createItem && !resume && !active && workspace==="chat" && revision===0 &&
             !request.previewing && !committed && !request.cancelled && questionPending.current===request){
            request.previewing=true;
            setOpening(turn.opening);
          }
          return;
        }
        if(questionPending.current===request && !request.cancelled && turn.metrics?.version===1){
          setMetrics(turn.metrics);
          performance.clearMarks("dyui:turn");
          performance.mark("dyui:turn",{detail:turn.metrics});
        }
        return;
      }
      if (turn === "provider_request" || turn === "provider_response" || turn === "provider_backoff") {
        if (questionPending.current === request && !request.cancelled) {
          setProgress(turn === "provider_backoff" ? "Groq is busy. Waiting for its retry window…" :
            turn === "provider_request" ? "Contacting the provider…" : "Provider responded. Preparing your answer…");
        }
        return;
      }
      request.turn = turn;
      acceptPrompt();
      setTurnStarted(value=>value+1);
      if (request.cancelled) void invoke("scene_cancel_question", { turn, revision }).catch(() => {});
    };
    try {
      await flushDraft();
      if(request.cancelled)return;
      let prompt=draft;
      const subject=createItem && !resume && !context && !active && revision===0 && initial.viewId &&
        workspace==="chat" && provider.source!=="fixture" && provider.route?.protocol==="openai" &&
        /(?:^|\/)deepseek[-/]/i.test(provider.model??"") && researchSubject(draft);
      if(subject && initial.viewId){
        const local=engineeringSources(subject).length>=2;
        const approved=local || await new Promise<boolean>(resolve=>{
          const choose=(allow:boolean)=>{dismissResearch.current=undefined;setResearch(undefined);resolve(allow);};
          dismissResearch.current=()=>{request.cancelled=true;choose(false);};
          setResearch({subject,choose});
        });
        if(request.cancelled || questionPending.current!==request)return;
        if(approved){
          setProgress(local?"Checking built-in engineering references…":"Checking public references…");
          let unavailable=false;
          const evidence=await prepareResearch(draft,subject,query=>invoke("work_reference",{view:initial.viewId,query}))
            .catch(()=>{unavailable=true;return undefined;});
          if(request.cancelled || questionPending.current!==request)return;
          if(evidence){
            prompt=evidence.text;
            setProgress("Planning the illustration…");
          }else{
            setReviewNotice(unavailable?"Reference lookup failed. Continuing with your question alone.":
              "No suitable reference matched. Continuing with your question alone.");
          }
        }
        // Approval and lookup can outlive a resize. Do not submit a stale
        // display measurement if the original view was replaced.
        if(shownRevision.current!==request.revision)return;
      }
      // Focusing a field drawing and removing the previous answer can each
      // resize the display. Wait for the host's acknowledgement of the latest
      // frame before opening the turn. Never resubmit a provider request.
      let display = { ...size, epoch };
      if (initial.viewId && (revision===0 || savedView)) {
        const deadline=performance.now()+12000;
        let prior:typeof readyDisplay.current|typeof size;
        let waitingForFocus=false;
        for (;;) {
          await new Promise(resolve=>window.setTimeout(resolve,32));
          if (request.cancelled) return;
          if (shownRevision.current!==revision || !composer.current || performance.now()>deadline)
            throw "The scene isn't ready. Return to the current scene and send your draft again.";
          if(document.hidden || !document.hasFocus()){
            if(!waitingForFocus)setProgress("Return to DyUI to continue…");
            waitingForFocus=true;
            prior=undefined;
            continue;
          }
          if(waitingForFocus){
            setProgress("Starting the agent…");
            waitingForFocus=false;
            continue;
          }
          // A new chat has no presentation to acknowledge. Read the latest
          // measurement after the lookup and progress UI have settled.
          const ready=revision===0?latestSize.current:readyDisplay.current;
          const measured=ready && ("display" in ready?
            ready.revision===revision && ready.display.epoch===epoch?ready.display:undefined : {...ready,epoch});
          if (measured && prior===ready &&
              measured.boxW===composer.current.offsetWidth && measured.boxH===composer.current.offsetHeight &&
              measured.w===document.documentElement.clientWidth && measured.h===document.documentElement.clientHeight) {
            display=measured;
            break;
          }
          prior=ready;
        }
      }
      const args = { utterance: resume?"Continue the interrupted explanation.":prompt, started, effort:effort??null,
        reference: !resume && context?.scope === "committed" ? context : null, display: { ...display,
          reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches } };
      if (!createItem) {
        const text = await invoke<string>("scene_ask", args);
        if (!request.cancelled) {
          setAnswer(text);
          if(studio)conversation.setOpen(true);
          setTextOnly(false);
          acceptPrompt();
        }
        return;
      }
      const policy=reviewPolicy(provider);
      const beats=new Channel<SceneReceipt | {raster:string;frame:ReviewFrame;local?:boolean} | {vision:string;issue?:string} |
        {check:string;codes:string[];figures:unknown[];limit:number} |
        {waiting:string;revision:number;redraw:boolean}>(receipt=>{
        if("raster" in receipt){
          void (async()=>{
          let image:string|null=null;
          if(receipt.local && !request.cancelled && questionPending.current===request){
            setProgress("Checking rendered frames…");
            try{image=await reviewStudioPixels(receipt.frame);}
            catch{image="pixels:unavailable";}
            performance.mark("dyui:pixel-review",{detail:image});
            if(image==="pixels:unavailable")setReviewNotice("Image check unavailable. Structural checks applied.");
          }else if(!receipt.local && policy!=="off" && !request.cancelled && questionPending.current===request){
            setProgress("Reviewing the visual with Qwen…");
            try{image=await reviewFrame(receipt.frame);}
            catch{setReviewNotice("Preview unavailable. Using local checks.");}
          }
          if(request.cancelled || questionPending.current!==request)image=null;
          await invoke("scene_review_frame",{token:receipt.raster,image});
          })().catch(()=>setLoadError("Visual review could not reach the desktop host."));
          return;
        }
        if("vision" in receipt){
          if(!request.cancelled && questionPending.current===request){
            const result=receipt.vision;
            performance.mark("dyui:vision",{detail:{result,issue:receipt.issue}});
            setReviewNotice(result==="pass"?"Qwen reviewed the visual.":
              result==="revise"?"Visual review flagged a problem.":result==="uncertain"?"Visual review was inconclusive. Local checks applied.":
              result==="rate_limit"?"Visual review reached Groq’s rate limit. Local checks applied.":"Visual review unavailable. Local checks applied.");
            if(result==="revise")setProgress("Requesting a revised visual…");
          }
          return;
        }
        if("waiting" in receipt){
          if(request.cancelled || questionPending.current!==request)return;
          setProgress(receipt.waiting==="focus" ? "Return to DyUI to continue…" :
            receipt.waiting==="viewport" ? "Restore the window to continue…" :
            "Waiting for the current scene to finish displaying…");
          if(receipt.redraw && receipt.revision===shownRevision.current && receipt.revision>0){
            setRelease(undefined);
            setSelectionGeneration(n=>n+1);
          }
          return;
        }
        if("check" in receipt){
          void (async()=>{
            let error:string|null=null;
            let orders:number[][]=[];
            const cancelled=()=>request.cancelled || questionPending.current!==request;
            try {
              if(cancelled())throw Error("Cancelled");
              if(receipt.figures.length){
                setProgress("Checking illustrated parts…");
                const review=await reviewDrawings(receipt.figures,receipt.limit,cancelled);
                orders=review.orders;
                if(review.repairs)setProgress("Corrected hidden parts. Verifying scene…");
                performance.mark("dyui:visual-review",{detail:{drawings:orders.length,repairs:review.repairs}});
              }
              for(const code of receipt.codes) await renderDiagram(code);
              if(cancelled())throw Error("Cancelled");
            } catch(e) {
              error=e instanceof Error ? e.message : "Check diagram syntax.";
              if(!cancelled() && receipt.figures.length){
                performance.mark("dyui:visual-rejection");
                setProgress(receipt.limit?"Requesting a corrected drawing…":"Drawing could not be verified.");
              }
            }
            await invoke("scene_diagram_check",{token:receipt.check,error,orders});
          })().catch(()=>setLoadError("The diagram check could not reach the desktop host."));
          return;
        }
        if (receipt.revision>request.revision) committed=true;
        if (request.cancelled || receipt.revision<=shownRevision.current) return;
        // The first commit has no live subscription. Keep its receipt until
        // the reading ends or the user releases the inspected opening.
        if(request.previewing){setUndisplayed(receipt);return;}
        // The plan and its durable receipt arrive over different channels.
        // Let the witnessed live delivery win before requesting a restore.
        requestAnimationFrame(()=>requestAnimationFrame(()=>{
          if(request.cancelled || receipt.revision<=shownRevision.current)return;
          setUndisplayed(receipt);
          void showSavedNote(receipt);
        }));
      });
      const receipt = await invoke<SceneReceipt | {conversational:true; revision:number; answer:string}>(
        "scene_create_content", {...args,beats,resume:resume ?? null,visualReview:policy,
          originalDraft:prompt!==draft && !resume ? draft : null});
      // A commit can win the race with Cancel. Keep its recovery control
      // even if we have stopped displaying the answer for this request.
      if (!("conversational" in receipt) && shownRevision.current < receipt.revision) {
        setUndisplayed(receipt);
      }
      if (request.cancelled) return;
      acceptPrompt();
      setAnswer(receipt.answer ?? "");
      if ("conversational" in receipt) {
        setOpening(undefined);
        if(studio)conversation.setOpen(true);
        return;
      }
      setContext(undefined);
      if(initial.viewId){
        const next=await invoke<ExplanationPlayback|null>("scene_chat",{view:initial.viewId,
          action:{type:resume?"leave_playback":"playback"}});
        setPlayer(next);
      }
      // The first commit has no subscribed view. A lost live delivery uses the
      // same verified restore as a reopened scene, starting at the durable head.
      if (!request.previewing && shownRevision.current < receipt.revision) {
        await showSavedNote(receipt);
      }
    } catch (error) {
      if (!request.cancelled) {
        if(admitted && !committed && shownRevision.current===request.revision)setFailedPrompt(draft);
        setAnswerError(true);
        const message=typeof error === "string" ? error : "The model could not finish this request.";
        setAnswer(committed ? "Scene changes were saved before the interruption. "+message : message);
      }
    } finally {
      questionPending.current = undefined;
      setAsking(false);
    }
  }

  useLayoutEffect(() => {
    const box = composer.current!;
    const measure = () => {
      const w = document.documentElement.clientWidth, h = document.documentElement.clientHeight;
      const bottom = parseFloat(getComputedStyle(box).getPropertyValue("--bottom"));
      const boxW = box.offsetWidth, boxH = box.offsetHeight;
      setSize(old => old.w === w && old.h === h && old.boxW === boxW && old.boxH === boxH && old.bottom === bottom
        ? old : { w, h, bottom, boxW, boxH, generation: old.generation + 1 });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    observer.observe(document.documentElement);
    measure();
    return () => observer.disconnect();
  }, [active, historyPosition !== undefined]);

  useLayoutEffect(() => {
    const fail = () => setLayoutFailed(true);
    try {
      client.current = createSolver(setLayout, fail);
    } catch { fail(); }
    return () => client.current?.dispose();
  }, []);

  useLayoutEffect(() => {
    if (savedView) return;
    const solveId = ++generation.current;
    setExpected(solveId);
    if (!selected || !size.w || !size.h) return;
    const { w, h, boxW, boxH, bottom } = size;
    const request: SolveRequest = {
      stamp: { version: 1, sessionId: "view", viewEpoch: epoch, candidateId: selected.id,
        baseRev: revision, displayGeneration: size.generation, layoutGeneration: solveId },
      solveId, safe: { x: 18, y: 18, w: w-36, h: h-36 },
      exclusions: [{ x: Math.floor((w-boxW)/2), y: h-bottom-boxH, w: boxW, h: boxH }],
      activeMs: initial.activeMs, nodes: layoutNodes(items, catalog),
      focus: [{ id: selected.id, omegaQ: 1000 }],
      links: items.flatMap(n => n.causeOf ? [[n.causeOf, n.id] as [string,string]] : []),
    };
    client.current?.submit(request);
  }, [selected, size, initial, revision, items, catalog, savedView]);

  function accept(release: Release) {
    if (release.revision <= shownRevision.current) return;
    setSurface("scene");
    shownRevision.current = release.revision;
    setUndisplayed(old => old && old.revision > release.revision ? old : undefined);
    setContext(undefined);
    const cards = release.plan.tracks.filter(t => t.verb !== "contract").map(t => t.item);
    setItems(cards);
    setIndex(cards.findIndex(c => c.band === "focus"));
    setRevision(release.revision);
    setSaveCount(count => count + 1);
    setTotal(cards.length);
    setResumeSaved(false);
    setLoadError("");
    setRelease(release);
  }
  const canBrowse = savedView && saveCount > 1 && !asking && !undisplayed && !restoring && !saving;
  function browse(position?: number) {
    setSurface("scene");
    cancelPending();
    setRelease(undefined);
    setContext(undefined);
    setHistoryRevision(undefined);
    setRestoring(position === undefined);
    setHistoryPosition(position);
  }

  async function seekBeat(ordinal:number, playNext=false, inspect=false) {
    if(!player || playerLock.current || !initial.viewId)return;
    const destination=player.beats.find(beat=>beat.ordinal===ordinal);
    if(!destination)return;
    playerLock.current=true;setPlayerBusy(true);
    try{
      const next=await invoke<ExplanationPlayback>("scene_chat",{view:initial.viewId,action:{
        type:"hold",turn:player.turn,ordinal,focus:inspect ? selected?.id ?? null : null,
      }});
      cancelPending();setRelease(undefined);setContext(undefined);
      setPlayer(next);setPlaying(playNext);setWatching(!inspect);setHistoryRevision(undefined);
    }catch{setLoadError("Could not open that explanation beat.");}
    finally{playerLock.current=false;setPlayerBusy(false);}
  }
  async function leavePlayer(){
    if(playerLock.current || !initial.viewId)return;
    playerLock.current=true;setPlayerBusy(true);setPlaying(false);
    try{
      const next=await invoke<ExplanationPlayback|null>("scene_chat",{view:initial.viewId,action:{type:"leave_playback"}});
      setPlayer(next);setWatching(false);setRelease(undefined);
    }catch{setLoadError("Could not return to the current scene.");}
    finally{playerLock.current=false;setPlayerBusy(false);}
  }
  function continueGenerating(){
    if(!player?.held || player.finished || !agentAvailable || asking)return;
    if(watching){
      setPlaying(false);setWatching(false);setRelease(undefined);setRestoring(true);
      setResumeAfterRestore(player.turn);
    }else void ask(true,player.turn);
  }
  function togglePlayback(){
    if(!player?.beats.length)return;
    if(asking){
      const beat=player.beats.filter(beat=>beat.revision<=shownRevision.current).at(-1);
      if(beat)void seekBeat(beat.ordinal);
      return;
    }
    if(watching){setPlaying(value=>!value);return;}
    void seekBeat(player.held ?? player.beats[0].ordinal,true);
  }
  useEffect(()=>{
    if(resumeAfterRestore && !watching && !restoring && !asking){
      setResumeAfterRestore(undefined);
      void ask(true,resumeAfterRestore);
    }
  },[resumeAfterRestore,watching,restoring,asking]);
  useEffect(()=>{
    if(cinematic || !watching || !playing || !held || !player || playerBusy)return;
    if(held.revision<revision && historyRevision!==held.revision)return;
    let elapsed = false;
    let spoken = !narration;
    const advance = () => {
      if (!elapsed || !spoken) return;
      if(document.hidden){setPlaying(false);return;}
      const next=player.beats.find(beat=>beat.ordinal===held.ordinal+1);
      if(next)void seekBeat(next.ordinal,true);
      else setPlaying(false);
    };
    let timer:number|undefined;
    const pause = () => setPlaying(false);
    window.addEventListener("blur", pause);
    const frame = field.current;
    const start = performance.now();
    let stop: (() => void) | undefined;
    function read() {
      if (timer!==undefined || frame?.querySelector(".cinematic,.live-stage"))return;
      timer=window.setTimeout(()=>{elapsed=true;advance();},1800/rate);
      if (!narration || stop) return;
      const article = frame?.querySelector("article");
      const text = [...(article?.querySelectorAll<HTMLElement>("[data-region]") ?? [])]
        .map(region => region.innerText).join(". ");
      stop = narrate(text, () => {
        performance.measure("dyui.narration.start", { start });
        setSpeaking(true);
      }, ok => {
        setSpeaking(false);
        if (!ok) setVoiceError("Local narration unavailable. Check your Windows speech voices.");
        spoken = true;
        advance();
      },rate);
    }
    function presented(event: Event) {
      if ((event as CustomEvent).detail.phase === "settled") read();
    }
    if (frame?.querySelector('.motion-layer[data-phase="settled"]')) read();
    else frame?.addEventListener("dyui:presentation", presented);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("blur", pause);
      frame?.removeEventListener("dyui:presentation", presented);
      stop?.();
      setSpeaking(false);
    };
  },[cinematic,watching,playing,held,player,playerBusy,historyRevision,revision,narration,rate]);
  useEffect(() => {
    const navigate = (event: KeyboardEvent) => {
      if (event.isComposing || event.defaultPrevented || event.repeat) return;
      if (historyPosition !== undefined) {
        if (event.key === "Escape") browse();
      } else if (canBrowse && event.ctrlKey && event.shiftKey && !event.altKey && !event.metaKey &&
          event.key.toLowerCase() === "h") {
        event.preventDefault();
        browse(saveCount - 1);
      }
    };
    window.addEventListener("keydown", navigate);
    return () => window.removeEventListener("keydown", navigate);
  }, [historyPosition, canBrowse, saveCount]);
  function clearReference(){
    cancelPending();
    setContext(undefined);
    if(context && initial.viewId && savedView && !switching && !watching && historyPosition===undefined)
      void invoke("scene_chat",{view:initial.viewId,action:{type:"clear_reference",revision}})
        .catch(()=>setLoadError("Could not clear the saved reference."));
  }
  function cycle(step: number) {
    if (restoring || saving) return;
    clearReference();
    setRelease(undefined);
    setIndex(i => (i + items.length + step) % items.length);
  }
  function add() {
    const text = draft.trim();
    if (switching || restoring || saving || asking || undisplayed || !text || invalidFlow) return;
    if (agentAvailable && mode==="prompt" && persistent) {
      if (text.length>4096) {setLoadError("Use up to 4096 characters for a prompt.");return;}
      void ask(!textOnly && !textOnlyRequest(text));
      return;
    }
    if(items.length>=64){setLoadError("This scene is full. Start a new chat to save more items.");return;}
    const content = flow ? catalog.resolve(catalog.refFor("diagram"), { steps }) : catalog.resolve(catalog.ref, { text });
    if (!content) return;
    if (persistent) {
      void save(flow ? { type: "spawn_flow", steps } : { type: "spawn_prose", text });
      return;
    }
    cancelPending();
    const next: SceneItem = { id: crypto.randomUUID(), ...content, source: "Preview", causeOf: context?.nodeId ?? selected?.id,
      ...(context && { reference: context }),
      intentQ: 600, intentAtMs: initial.activeMs };
    setRelease(undefined);
    setItems([...items, next]);
    setIndex(items.length);
    setDraft("");
    setContext(undefined);
    input.current?.focus();
  }
  function dismiss() {
    if (selected.source === "Saved") return;
    if (selected.source==="Sample" && initial.viewId) {
      void showSavedNote();
      return;
    }
    setContext(undefined);
    const remaining = items.filter(n => selected.source === "Sample" ? n.source !== "Sample" : n.id !== selected.id);
    setIndex(Math.max(0, Math.min(index, remaining.length-1)));
    setItems(remaining);
    input.current?.focus();
  }
  const live = useMemo<Target | undefined>(() => {
    if (!release || release.plan.stamp.displayGeneration !== size.generation) return;
    return { stamp: release.plan.stamp, next: release.plan.tracks.map(t => t.item), viewport: size,
      live: release, restoreDisplay: { ...size, epoch }, focusId: selected?.id };
  }, [release, size, selected]);
  const target = useMemo<Target | undefined>(() => {
    if (!size.w || !size.h) return;
    const stamp: SolveRequest["stamp"] = { version: 1, sessionId: "view", viewEpoch: epoch,
      baseRev: revision, candidateId: selected?.id ?? "", layoutGeneration: expected,
      displayGeneration: size.generation };
    if (!selected) return { stamp, viewport: size, next: [] };
    if (savedView) return { stamp, viewport: size, next: [], restoreDisplay: { ...size, epoch }, focusId: selected.id, historyPosition:displayedPosition };
    if (!layoutFailed && (layout?.solveId !== expected || layout.stamp.displayGeneration !== size.generation ||
      layout.stamp.candidateId !== selected.id)) return;
    if (!layout || layoutFailed || layout.status === "infeasible") {
      const rect = { x: 12, y: 12, w: Math.max(1, size.w-24), h: Math.max(1, size.h-size.boxH-size.bottom-36) };
      return { stamp, viewport: size, next: [{ ...selected, rect, band: "focus", compact: true }] };
    }
    const {w,h,boxW,boxH,bottom}=size;
    return { stamp: layout.stamp, viewport: size,
      exclusions:[{x:Math.floor((w-boxW)/2),y:h-bottom-boxH,w:boxW,h:boxH}],
      next: layout.layout.map(({id,rect,band}) =>
      ({ ...items.find(n => n.id === id)!, band, rect })) };
  }, [size, expected, items, selected, revision, savedView, layout, layoutFailed, displayedPosition,watching,selectionGeneration]);
  const full = items.length >= 64;
  const csvPicker=useRef<HTMLInputElement>(null);
  const requestedCsv=useRef<{node?:string;revision:number;workflow:boolean}|undefined>(undefined);
  const pickCsv=(node?:string, workflow=false)=>{
    requestedCsv.current={node,revision,workflow};
    if(csvPicker.current)csvPicker.current.accept = workflow ? ".json,application/json" : ".csv,text/csv";
    csvPicker.current?.click();
  };
  async function importCsv(file:File){
    const request=requestedCsv.current;
    requestedCsv.current=undefined;
    if (!request || request.revision !== revision || savePending.current || !canImport || !initial.viewId) return;
    savePending.current = true;
    setSaving(true);
    setLoadError("");
    try {
      if(file.size>(request.workflow ? 1048576 : 131072))throw new Error("Choose a CSV file of 128 KiB or less.");
      const text=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());
      const receipt=await invoke<SceneReceipt>("scene_chat",{view:initial.viewId,action:{type:request.workflow ? "import_workflow" : "import_csv",
        ...(!request.workflow && {node:request.node ?? null}),name:file.name,text,revision,display:{...size,epoch,reducedMotion:matchMedia("(prefers-reduced-motion: reduce)").matches}}});
      setUndisplayed(receipt);
      setContext(undefined);
      await showSavedNote(receipt);
    } catch (error) {
      setLoadError(request.workflow ? "Choose a GitHub Actions job or jobs export up to 1 MiB with ordered steps and commit IDs." :
        file.size > 131072 ? "Choose a CSV file of 128 KiB or less." :
        error instanceof TypeError ? "Save this CSV as UTF-8 and retry." :
        "Could not import this CSV. Check the headers, row lengths and limits of 2,000 rows and 64 columns.");
    } finally {
      savePending.current = false;
      setSaving(false);
    }
  }
  const canImport=!undisplayed && !watching && historyPosition===undefined && !asking && !saving && !restoring && !resumeSaved;
  const objects: ObjectControls | undefined = savedView && !watching && !asking && !resumeSaved && historyPosition === undefined ? {
    revision,
    async arrange(node, action, degrees) {
      if (savePending.current || !initial.viewId) throw new Error("Busy");
      savePending.current = true;
      setSaving(true);
      const started = performance.now();
      try {
        const receipt = await invoke<SceneReceipt>("scene_chat", {
          view: initial.viewId,
          action: { type: "arrange", node, action, degrees, revision,
            display: { ...size, epoch, reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches } }
        });
        setUndisplayed(receipt);
        if (action === "recover") recoveryStart.current = started;
        await showSavedNote(receipt);
      } finally {
        savePending.current = false;
        setSaving(false);
      }
    }
  } : undefined;
  const recoveryStart = useRef<number | undefined>(undefined);
  const navigation=initial.viewId && <ChatControls visualDraft={brief=>{
    if(asking||draft)return;
    setMode("prompt");setDraft(brief);navigate("chat");
  }} onTitle={setChatTitle} opening={opening && <OpeningPlayer opening={opening} ready={!!undisplayed}
      active={workspace==="chat" && !switching}
      failed={!asking && !undisplayed} onDismiss={()=>setOpening(undefined)}
      onOpen={count=>{
        if(!undisplayed)return;
        if(questionPending.current)questionPending.current.previewing=false;
        prefix.current={revision:undisplayed.revision,opening:{...opening,steps:opening.steps.slice(0,count)}};
        setOpening(undefined);
        void showSavedNote(undisplayed);
      }}/>} conversation={{...conversation,selected:context?.nodeId??selected?.id,
    region:context?.regionId,latest:answerError?"":answer,agent:agentName}} objects={objects} menu={menu} surface={workspace} navigate={navigate}
    workDraft={initial.workDraft??""} active={active} asking={asking} revision={revision} connected={agentAvailable}
    onBusy={setSwitching} hasDraft={!!draft} turnStarted={turnStarted}
    editDiagram={canImport && savedView && selected?.kind==="diagram" && selected.mermaid ? ()=>{setLoadError("");setEditingDiagram("edit");}:undefined}
    diagram={canImport && persistent ? ()=>{setLoadError("");setEditingDiagram("new");} : undefined}
    background={agentAvailable && canImport ? prompt => invoke<void>("scene_background_question", {
      view: initial.viewId, prompt,
      display: { ...size, epoch, reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches }
    }) : undefined} view={initial.viewId} onSwitch={onSwitch} flush={flushDraft}
    importWorkflow={canImport ? () => pickCsv(undefined, true) : undefined}
    importCsv={canImport?()=>pickCsv():undefined} refreshCsv={canImport && selected?.kind==="chart" && selected.simulation===false?()=>pickCsv(selected.id):undefined}
    choose={next=>{
      setWatching(false);setPlaying(false);setHistoryPosition(undefined);
      if(workspace==="work")navigate("chat");
      setMode(next);
      requestAnimationFrame(()=>input.current?.focus());
    }} tide={()=>playExample("tide")} circuit={()=>playExample("circuit")} eclipse={()=>playExample("eclipse")} liveExample={()=>playExample("live")} drawings={()=>playExample("prism")} illustrations={()=>playExample(true)} example={()=>playExample()} settings={settings} disabled={saving || switching}/>;
  const commands=initial.viewId && <button type="button" className="command-trigger" aria-label="Commands"
    title="Commands (Ctrl+K)" aria-keyshortcuts="Control+K" aria-haspopup="dialog" disabled={saving} onClick={()=>menu.current?.()}><Glyph name="plus"/></button>;
  function playExample(illustrated:boolean|"prism"|"live"|"eclipse"|"circuit"|"tide"=false){
    setSurface("scene");
    setWatching(false);setPlaying(false);setHistoryPosition(undefined);
    cancelPending();setResumeSaved(isTauri());setItems(illustrated==="tide" ? tideSample(catalog) : illustrated==="circuit" ? circuitSample(catalog) : illustrated==="eclipse" ? eclipseSample(catalog) : illustrated==="live" ? paymentSample(catalog) : illustrated==="prism" ? prismSample(catalog) : illustrated ? illustratedSample(catalog) : sample(catalog));setRestoring(false);
    setRelease(undefined);setContext(undefined);setIndex(0);field.current?.focus();
  }
  const sceneNavigation=active && workspace==="scene" && historyPosition===undefined && !watching && <nav aria-label="Scene navigation" inert={restoring || saving}>
        {player && (asking || player.beats.length>1 || !cinematic) && <button disabled={playerBusy} onClick={togglePlayback}>{asking?"Pause explanation":cinematic?"Review beats":held?"Resume explanation":"Replay explanation"}</button>}
        {player && held && !player.finished && !asking && agentAvailable && <button disabled={playerBusy} onClick={continueGenerating}>Continue generating</button>}
        {savedView && <button disabled={!canBrowse} aria-keyshortcuts="Control+Shift+H"
          title={saveCount < 2 ? "Save one more item to open history" : "History (Ctrl+Shift+H)"}
          onClick={() => browse(saveCount - 1)}>History</button>}
        {items.length > 1 && <button aria-label="Previous item" onClick={() => cycle(-1)}><Arrow direction="left"/></button>}
        <span aria-live="polite">{index + 1} / {items.length}</span>
        {items.length > 1 && <button aria-label="Next item" onClick={() => cycle(1)}><Arrow direction="right"/></button>}
        {selected.source !== "Saved" && <button className="dismiss" onClick={dismiss}>
          {selected.source === "Sample" ? "Close sample" : "Remove item"}
        </button>}
  </nav>;
  const modelPicker=initial.viewId && <button type="button" className="model-picker" disabled={asking || saving}
    onClick={()=>{document.getElementById("scene-options")?.hidePopover();settings();}}
    title={agentAvailable?provider.model??"Model settings":"Connect a model"}><span>{agentAvailable?provider.model:"Connect a model"}</span><Glyph name="down"/></button>;
  const effortPicker=agentAvailable && mode==="prompt" && workspace!=="work" && (
            <select className="chat-choice effort" aria-label="Reasoning effort"
              title={levels.length?"Reasoning effort · Higher levels may take longer and use more tokens":"No verified reasoning control for this model and endpoint"}
              disabled={asking || saving || !levels.length} value={effort??""}
              onChange={event=>{
                const value=event.target.value;
                localStorage.setItem(effortKey,value);
                setEfforts(old=>({...old,[effortKey]:value}));
              }}>
              <option value="">{levels.length?"Effort · Default":"Effort · Fixed"}</option>
              {levels.map(level=><option key={level} value={level}>Effort · {level[0].toUpperCase()+level.slice(1)}</option>)}
            </select>
  );
  return <section data-studio={studio || undefined} className={active ? "workspace open" : "workspace"} aria-label="DyUI workspace"
    data-surface={initial.viewId?workspace:undefined} style={{"--composer-height":size.boxH+"px"} as React.CSSProperties}
    onKeyDown={event => {
      if (event.defaultPrevented || historyPosition !== undefined) return;
      if (!(event.target instanceof Element) || !field.current?.contains(event.target) ||
          event.target.closest("select,input,textarea") || !active || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        const step=event.key==="ArrowLeft"?-1:1;
        const beat = held ?? player?.beats.filter(b => b.revision <= shownRevision.current).at(-1);
        if (beat && savedView) void seekBeat(beat.ordinal + step);
        else cycle(step);
        field.current?.focus();
      }else if(event.key===" " && player && !(event.target as Element).closest("button,[role=button]")){
        event.preventDefault();togglePlayback();
      }
    }}>
    {navigation}
    {research && <ResearchPermission {...research}/>}
    {studio && cinematic && <div className="scene-actions">{sceneNavigation}</div>}
    {editingDiagram && <DiagramEditor saving={saving} error={loadError} initial={editingDiagram==="edit" && selected?.kind==="diagram"?selected.mermaid:undefined} close={()=>setEditingDiagram(false)} save={diagram=>{
      if(persistent) {void save({type:"spawn_diagram",...diagram},editingDiagram==="edit"?selected.id:undefined);return;}
      setEditingDiagram(false);
      const content=catalog.mermaidRef && catalog.resolve(catalog.mermaidRef,diagram);
      if(!content){setLoadError("Invalid diagram.");return;}
      setItems([...items,{...content,id:crypto.randomUUID(),source:"Preview",intentQ:800,intentAtMs:0}]);
      setIndex(items.length);setContext(undefined);
    }}/>}
    <input ref={csvPicker} hidden type="file" aria-label="CSV file" accept=".csv,text/csv" onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)void importCsv(file);}}/>
    <section className="field" onPointerDownCapture={()=>conversation.setOpen(false)} ref={field} tabIndex={0} aria-label="Scene" inert={saving || switching || workspace!=="scene"}>
      {asking && !active && <div className="pending-scene" role="status" aria-label="Preparing the first scene">
        <i/><i/><i/>
      </div>}
      <SceneField cinema={{dock,cursor,bookmark:cursor.current,persist:persistSample,active:workspace==="scene" && !switching && historyPosition===undefined,
        opening:prefix.current?.revision===revision?prefix.current.opening:undefined,
        voice:narration,setVoice:setNarration,rate,setRate,available:setCinematic,
        review:watching && held && player?{id:player.turn+"/"+held.ordinal,play:playing,selection:player.selection,setPlaying,ended:()=>{
          if(held.ordinal<player.beats.length)void seekBeat(held.ordinal+1,true);
          else setPlaying(false);
        }}:undefined}} onInterrupt={cancelPending} onReady={(display,rev)=>{
        readyDisplay.current=display && rev!==undefined ? {display,revision:rev} : undefined;
      }} onArrange={objects && canImport ? (node, action, degrees) => {
        void objects.arrange(node, action, degrees).catch(error =>
          setLoadError(typeof error === "string" ? error : "Could not rearrange the scene."));
      } : undefined} selection={watching ? player?.selection : context} onGround={next => { cancelPending(); setContext(next);
        if(next && initial.viewId)void invoke<ExplanationPlayback|null>("scene_chat",{view:initial.viewId,action:{type:"playback"}})
          .then(setPlayer).catch(()=>{});
      }} target={live ?? target} onCommit={accept} onRestored={() => {
        setRestoring(false);
        if (recoveryStart.current !== undefined) {
          performance.measure("dyui.object.recovery", {start: recoveryStart.current});
          recoveryStart.current = undefined;
        }
      }}
        onHistory={setHistoryRevision}
        onPreview={() => {
          cancelPending();
          setResumeSaved(true);
          setItems([]); setIndex(0); setRelease(undefined); setContext(undefined);
          setRestoring(false); input.current?.focus();
        }} onSelect={id => {
        setRelease(undefined);
        const next = items.findIndex(n => n.id === id);
        if (next >= 0) setIndex(next);
        setSelectionGeneration(value=>value+1);
        field.current?.focus();
      }}/>
    </section>
    <div ref={composer} className="composer" inert={switching || workspace==="work"}>
      <div ref={setDock} className="cinema-dock"/>
      {(watching || historyPosition!==undefined) && commands}
      {watching && player && held ? <nav aria-label="Explanation playback">
        <strong aria-live="polite">Beat {held.ordinal} of {player.beats.length}</strong>
        {player.selection?.excerpt && <span aria-label="Held selection">Selected · {player.selection.excerpt}</span>}
        {!cinematic && <><button aria-pressed={narration} onClick={() => {
          window.speechSynthesis?.getVoices();
          setVoiceError("");
          setNarration(value => !value);
        }}>Narration {narration ? "on" : "off"}</button>
        {speaking && <span role="status">Speaking</span>}
        {voiceError && <span role="alert">{voiceError}</span>}
        <select aria-label="Playback speed" value={rate} onChange={e=>setRate(Number(e.currentTarget.value))}>
          {[.5,.75,1,1.25,1.5,2].map(n=><option key={n} value={n}>{n}×</option>)}
        </select></>}
        <button disabled={playerBusy || held.ordinal===1} onClick={()=>void seekBeat(held.ordinal-1)}>Previous beat</button>
        {!cinematic && <button disabled={playerBusy} onClick={()=>{
          if(player.finished && !playing && held.ordinal===player.beats.at(-1)?.ordinal)void seekBeat(player.beats[0].ordinal,true);
          else togglePlayback();
        }}>{playing?"Pause":player.finished && held.ordinal===player.beats.at(-1)?.ordinal?"Replay from start":"Resume"}</button>}
        {!player.finished && agentAvailable && <button disabled={playerBusy || asking} onClick={continueGenerating}>Continue generating</button>}
        <button disabled={playerBusy || held.ordinal===player.beats.length} onClick={()=>void seekBeat(held.ordinal+1)}>Next beat</button>
        <button disabled={playerBusy} onClick={()=>{setPlaying(false);setWatching(false);}}>Inspect scene</button>
        <button disabled={playerBusy} onClick={()=>void leavePlayer()}>Back to current scene</button>
      </nav> : historyPosition !== undefined ? <HistoryBar position={historyPosition} last={saveCount - 1}
        revision={historyRevision} onSeek={browse}/> : <>
      {!active && <div className="brand"><Mark/><h1 aria-label="DyUI">{initial.viewId?"What’s on your mind?":"DyUI"}</h1>
      </div>}
      {loadError && <div className="notice" role="alert">{loadError}</div>}
      {resumeSaved && !active && !undisplayed && <button type="button" className="resume" onClick={() => void showSavedNote()}>
        Return to saved scene
      </button>}
      {layoutFailed && <div className="notice" role="alert">Layout unavailable. Showing one item at a time.</div>}
      {total > items.length && savedView && <div className="notice">
        Showing {items.length} of {total} saved items
      </div>}
      {(!studio || !cinematic) && sceneNavigation}
      {tree && workspace!=="work" && persistent && (studio || linked) &&
        <ExplorationDock tree={tree} title={chatTitle} canExplore={studio && savedView} detail={context?.excerpt}
          disabled={asking || saving || switching || restoring || !!undisplayed} visit={id=>void visit(id)}/>}
      <form data-activity={asking || saving ? "working" : "ready"} onSubmit={e => { e.preventDefault(); add(); }}>
        {reviewNotice && !asking && <div className="notice" role="status">{reviewNotice}
          <button type="button" onClick={()=>setReviewNotice("")}>Dismiss</button></div>}
        {(asking || saving) && <span role="status" className="activity-state">{asking?progress:"Saving on this device…"}</span>}
        {asking && preview && !studio && !opening && <div className="reply-preview" aria-label="Partial answer">{preview}</div>}
        {undisplayed && !opening && <div className="notice" role="status">Scene saved.
          {(!active || savedView) && <button type="button" disabled={asking || restoring || saving}
            onClick={() => void showSavedNote(undisplayed)}>Show saved item</button>}
        </div>}
        {answer && ((workspace==="scene" && !studio) || answerError) && <div className="agent-answer" role="status" aria-label={agentName+" response"}>
          {answerError?answer:<Reply text={answer}/>}
          {answerError && failedPrompt && !draft && <button type="button" onClick={()=>{
            setDraft(failedPrompt);setAnswer("");input.current?.focus();
          }}>Edit prompt</button>}
          <button type="button" onClick={() => setAnswer("")}>Dismiss</button></div>}
        {!studio && selected?.reference && <small className="reference" title={selected.reference.excerpt}>In reply to “{selected.reference.excerpt}”</small>}
        {studio && <div className="scene-tools">
          {commands}
          <button type="button" className="conversation-toggle" aria-label="Conversation" title="Conversation (Ctrl+Shift+C)"
            aria-controls="scene-conversation" aria-expanded={conversation.open} aria-keyshortcuts="Control+Shift+C"
            data-response={!!answer && !answerError} onClick={()=>conversation.setOpen(!conversation.open)}><Glyph name="chat"/></button>
        </div>}
        <textarea onFocus={()=>{if(matchMedia("(max-width: 800px)").matches)conversation.setOpen(false);}} rows={2} aria-label="Scene input" ref={input} maxLength={8192}
          value={draft} onChange={e => setDraft(e.target.value)}
          placeholder={studio && !persistent && !flow?"Write a preview note…":studio && mode==="prompt" && agentAvailable && persistent?(textOnly?"Ask for a text reply…":context?"Ask about the selection…":"Ask about this scene…"):flow ? "Build → Test → Deploy" : agentAvailable && mode==="prompt" ? "Ask anything or describe a scene…" : "Write a local note…"}
          aria-invalid={invalidFlow} aria-describedby={invalidFlow ? "flow-error" : undefined}
          onKeyDown={e => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); add(); }
          }}/>
        {invalidFlow && <small id="flow-error" role="alert">Enter 2–8 steps separated by →, {"->"} or new lines. Use up to 96 characters per step.</small>}
        <footer>
          {studio ? <>
            <button type="button" className="options-trigger" popoverTarget="scene-options" aria-label="Response options"
              title="Model, effort and response format">{textOnly && mode==="prompt"?"Text":null}<Glyph name="settings"/></button>
            <div id="scene-options" popover="auto">
              <strong>Response options</strong>
              {modelPicker}
              {persistent && effortPicker}
              {agentAvailable && persistent && mode==="prompt" && <select className="chat-choice medium" aria-label="Response format"
                disabled={asking || saving} value={textOnly?"text":"auto"} onChange={e=>setTextOnly(e.target.value==="text")}>
                <option value="auto">Auto visuals</option><option value="text">Text only</option>
              </select>}
            </div>
          </>:<>{commands}{modelPicker}</>}
          {!initial.viewId && !full && <button type="button" onClick={()=>{setLoadError("");setEditingDiagram("new");}}>Diagram</button>}
          {!initial.viewId && <select className="format" value={flow ? "flow" : "text"} aria-label="Local format" disabled={saving || asking}
            onChange={e => { setFlow(e.target.value === "flow"); input.current?.focus(); }}>
            <option value="text">Text</option><option value="flow">Flow</option>
          </select>}
          {context ? <button type="button" className="context" aria-label={"Clear reference: " + context.excerpt}
            title={"Clear reference: " + context.excerpt} onClick={clearReference}>↳ {context.excerpt}{!studio && " ×"}</button> :
          initial.viewId && workspace==="scene" && selected?.kind==="diagram" && selected.stage ?
          <span className="selection-hint">Select a part to pause and inspect it.</span> :
          <span className="hint">{flow ? "Separate steps with → or ->" : persistent && agentAvailable && mode==="prompt" ? "Enter to ask "+agentName : persistent ? (saveCount === 1 ? "Saved · One more save unlocks history" :
            saveCount ? "Saved on this device" : "Enter to save · Shift+Enter for a new line") :
            full ? "Remove an item to add more" : "Local preview · Unsaved"}</span>}
          {!studio && initial.viewId && agentAvailable && mode==="prompt" && workspace!=="work" && <>
            {effortPicker}
            {workspace==="chat" && !asking && <select className="chat-choice medium" aria-label="Response format"
              title="Auto uses live visuals when helpful. Text only applies to this message."
              disabled={saving} value={textOnly?"text":"auto"} onChange={event=>setTextOnly(event.target.value==="text")}>
              <option value="auto">Auto visuals</option>
              <option value="text">Text only</option>
            </select>}
          </>}
          {agentAvailable && !flow && (asking || ((!studio || mode!=="prompt") && (!initial.viewId || workspace!=="chat" || mode!=="prompt") && !resumeSaved && !undisplayed && (!active || savedView))) &&
            <><button type="button" className="agent-action" disabled={!asking && (saving || restoring || !draft.trim() || draft.length > 4096)}
              aria-label={asking?"Cancel request":"Ask "+agentName} title={asking?"Cancel request":"Ask for a text reply without changing the scene"}
              onClick={() => { if (asking) cancelPending(); else void ask(); }}>{asking ? "Cancel request" : "Text only"}</button>
              {(!initial.viewId || mode==="text") && <button type="button" disabled={asking || saving || restoring || !draft.trim() || draft.length > 4096}
                onClick={() => void ask(true)}>Create with {agentName}</button>}</>}
          {!(studio && asking) && (persistent ? <button type="submit" className="submit save" disabled={saving || asking || restoring || !!undisplayed || invalidFlow || !draft.trim()}>
            {agentAvailable && mode==="prompt" && !saving ? <><span className="sr-only">Send</span><Glyph name="arrow"/></> :
              saving ? "Saving…" : flow ? "Save flow" : "Save note"}</button> :
            <button type="submit" className="submit" aria-label="Add to preview" disabled={restoring || invalidFlow || !draft.trim() || full}><Arrow/></button>)}
        </footer>
      </form>
      {!active && !initial.viewId && <button type="button" className="tide-preview" onClick={()=>playExample("tide")}>Explore the tides</button>}
      {!active && !initial.viewId && <button type="button" className="sky-preview" onClick={()=>playExample("eclipse")}>Watch a solar eclipse</button>}
      {!active && !initial.viewId && <button type="button" className="live-preview" onClick={()=>playExample("live")}>Follow a live payment</button>}
      {!active && !initial.viewId && <button type="button" className="freeform-preview" onClick={()=>playExample("prism")}>Explore light through a prism</button>}
      {!active && !initial.viewId && <button type="button" className="story-preview" onClick={()=>playExample(true)}>Explore animated diagrams</button>}
      {!active && !!initial.viewId && <div className="starters">
        <button type="button" onClick={()=>playExample("eclipse")}><Glyph name="eclipse"/>Solar eclipse</button>
        <button type="button" onClick={()=>playExample("live")}><Glyph name="flow"/>Payment journey</button>
        <button type="button" onClick={()=>{setMode(mode==="text"?"prompt":"text");input.current?.focus();}}><Glyph name="note"/>{mode==="text"?"Ask a question":"Write a note"}</button>
        {canImport && <button type="button" onClick={()=>pickCsv()}><Glyph name="csv"/>Import CSV</button>}
      </div>}
      {!active && !initial.viewId && <button className="sample" disabled={saving} onClick={()=>playExample()}>
        <Artwork/><span><small>Try a sample scene</small>The blue hour</span><Arrow direction="right"/>
      </button>}
      </>}
    </div>
    {isTauri() && <ClaudeSettings status={provider} onChange={setProvider} disabled={saving} metrics={metrics}/>}
  </section>;
}

async function start() {
  const catalog = await createCatalog(PROSE_DIGEST, FLOW_DIGEST, CSV_DIGEST, STORY_DIGEST, PORTAL_DIGEST, MERMAID_DIGEST, STAGE_DIGEST, PERFORMANCE_DIGEST, FIGURE_DIGEST, ASSEMBLY_DIGEST, CINEMA_DIGEST, TRACE_DIGEST, COMPOSITION_DIGEST, STUDIO_DIGEST);
  const { color } = catalog.manifest().theme;
  for (const [key,token] of Object.entries(color)) document.documentElement.style.setProperty("--"+key.replace(".", "-"),token);
  let projection: Projection = { rev: 0, saveCount: 0, activeMs: 0, nodes: [], total: 0 };
  let warning = "";
  if (isTauri()) {
    try { projection = await invoke<Projection>("scene_projection"); }
    catch { warning = "Saved scene unavailable. Your local preview is still usable."; }
  }
  function display(next:Projection,destination?:Surface){
    root.render(<Scene key={next.viewId ?? "preview"} catalog={catalog} initial={next} destination={destination} warning={warning} onSwitch={display}/>);
  }
  display(projection);
}
start().catch(() => root.render(<p role="alert">The component catalog could not load. Restart DyUI to try again.</p>));
