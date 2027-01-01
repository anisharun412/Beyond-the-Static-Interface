import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { createPortal } from "react-dom";

type Route = { protocol:"openai"|"anthropic";endpoint:string };
const geminiModel="gemini-3.8-flash";
const endpoints={gemini:"https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",groq:"https://api.groq.com/openai/v1/chat/completions",openai:"https://api.openai.com/v1/chat/completions"};
export const specialistModel=(id:string|null)=>/^(whisper-|canopylabs\/orpheus|meta-llama\/llama-prompt-guard)/i.test(id ?? "");
export type ProviderStatus = { source: "offline" | "environment" | "windows" | "fixture"; model: string | null; route?: Route };
const reviewKey=(status:ProviderStatus)=>"dyui.review.groq."+status.model;
export function reviewPolicy(status:ProviderStatus){
  if(status.route?.endpoint!==endpoints.groq || status.route.protocol!=="openai")return "off";
  const saved=localStorage.getItem(reviewKey(status));
  return saved==="auto" || saved==="always"?saved:"off";
}
const models = [
  ["claude-sonnet-5-5", "Claude Sonnet 5.5"],
  ["claude-haiku-5-5", "Claude Haiku 5.5"],
  ["claude-opus-5-5", "Claude Opus 5.5"],
  ["claude-fable-5-2", "Claude Fable 5.2"],
] as const;

function Icon({ name }: { name: "settings" | "claude" | "keys" | "close" | "lock" }) {
  const paths = {
    settings: "M4 7h5m4 0h7M4 17h9m4 0h3M9 4v6m6 4v6",
    claude: "M12 2v20M2 12h20M5 5l14 14M5 19L19 5M8 3l8 18M3 8l18 8M3 16l18-8M8 21l8-18",
    keys: "M3 5h18v14H3zM6 9h1m3 0h1m3 0h1m2 0h1M6 12h1m3 0h1m3 0h1m2 0h1M9 15h6",
    close: "M6 6l12 12M6 18L18 6",
    lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3",
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}

export interface TurnMetrics {
  version:1;
  variant?:"original"|"director"|"delegated";
  adapter:"chat"|"messages"|"groq"|"gemini";
  elapsedMs:number;
  firstCommitMs:number|null;
  inputTokens:number|null;
  outputTokens:number|null;
  retries:number;
  drawingIssues?:string[];
  artwork?:string[];
  rejections:{model:number;drawing:number;host:number};
  attempts:Array<{review:boolean;status:number;startMs:number;durationMs:number;input:number|null;output:number|null;
    retryCause?:"length"|"arguments"|"format"|"unknown";
    specialist?:"research"|"simulation"|"visual"|"staging";simplified?:boolean;fitted?:boolean;outcome?:"accepted"|"fallback";
    primaryIssue?:"box"|"paint"|"identity"|"primitive"|"schema"|"fields";
    recoveredFrom?:"parts"|"motion"|"signal"|"binding"|"bounds"|"layout"|"static"|"format";
    reason?:"transport"|"response"|"truncated"|"tool"|"arguments"|"parts"|"motion"|"signal"|"geometry"|"binding"|"bounds"|"layout"|"static"|"format"|"validation"}>;
}

const drawingReasons:Record<string,string>={
  causality:"Transfer order or delivery",payload:"Signal or payload mismatch",placement:"No clear route",
  preflight:"Rendered bounds or motion",illustration:"Illustration detail",beatfields:"Transfer fields",
  path:"Invalid drawing path",motion:"Moving part or animation",outline:"Outline or unclosed fill",
  head:"Working head outline",housing:"Housing outline",engraving:"Rotor detail",
  mount:"Rod attachment",palette:"Material colors",direction:"Shot or stroke settings",
  actorfields:"Component fields",identity:"Component identity",schema:"Scene fields"
};
const artLabels:Record<string,string>={
  material:"Material change",missing:"No matching director artwork",director:"Director design",specialist:"Artist review",
  budget:"Request budget reached",salvaged:"Optional layers repaired",plots:"Verified readings only",
  composed:"Framed illustration",unframed:"Camera plan skipped",illustrated:"Illustration",
  sequence:"Sequence mismatch",subject:"Subject mismatch",sparse:"Insufficient subject detail",covered:"Hidden change",signal:"Unknown signal",binding:"Invalid motion binding",
  geometry:"Mechanism geometry",parts:"Invalid shape data",bounds:"Outside drawing area",static:"No visible change"
};
function LastRequest({metrics:m}:{metrics:TurnMetrics}){
  const count=(value:number|null)=>value===null?"unavailable":value.toLocaleString();
  return <details className="prefs-info">
    <summary>Last request details</summary>
    {m.variant && <p>Evaluation mode · {m.variant}</p>}
    <p>Input tokens {count(m.inputTokens)} · Output tokens {count(m.outputTokens)}</p>
    <p>Provider calls {m.attempts.length} · Automatic retries {m.retries} · Runner time {m.elapsedMs} ms
      {m.firstCommitMs!==null && <> · First scene saved at {m.firstCommitMs} ms</>}</p>
    <p>Rejected proposals · Simulation {m.rejections.model} · Drawing {m.rejections.drawing} · Host {m.rejections.host}</p>
    {!!m.drawingIssues?.length && <p>Drawing checks · {m.drawingIssues.map(code=>drawingReasons[code]??code).join(" · ")}</p>}
    {!!m.artwork?.length && <p>Artwork · {m.artwork.map(code=>artLabels[code]??code).join(" → ")}</p>}
    <ol>{m.attempts.map((a,i)=><li key={i}>{a.specialist?
      ({research:"Visual research",simulation:"Simulation repair",visual:"Visual design",staging:"Scene staging"}[a.specialist]+" specialist · "+
      (a.outcome==="accepted"?(a.simplified?"Drawing accepted with reduced detail":"Proposal accepted"):"Director fallback ("+a.reason+")")):a.review?"Visual review":"Generation"} · {a.status?"HTTP "+a.status:"No response"} · {a.durationMs} ms
      {a.retryCause && " · Retried after "+({length:"output limit",arguments:"unreadable tool arguments",format:"rejected tool format",unknown:"unclassified attempt"})[a.retryCause]}
      {a.fitted && " · Repositioned to fit"}
      {a.primaryIssue && " · Primary drawing issue ("+a.primaryIssue+")"}
      {a.recoveredFrom && " · Alternate drawing used ("+a.recoveredFrom+")"}
      <br/>Input {count(a.input)} · Output {count(a.output)}</li>)}</ol>
    <p>Totals require usage from every call. These counts include retries and reviews.</p>
  </details>;
}

export function ClaudeSettings({ status, onChange, disabled, metrics }: {
  metrics?: TurnMetrics;
  status: ProviderStatus; onChange: (status: ProviderStatus) => void; disabled: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const secret = useRef<HTMLInputElement>(null);
  const [section, setSection] = useState<"claude" | "keys" | "display">("claude");
  type Display = {id:string;label:string|null;width:number;height:number;selected:boolean};
  const [displays,setDisplays]=useState<Display[]>([]);
  async function loadDisplays(){
    clearKey();setConfirm(false);setError("");setSection("display");setPending(true);
    try{setDisplays(await invoke<Display[]>("scene_displays"));}
    catch{setError("Could not read the connected monitors.");}
    finally{setPending(false);}
  }
  const [provider,setProvider]=useState("anthropic"), [endpoint,setEndpoint]=useState("");
  const route:Route|undefined=provider==="anthropic"?undefined:{protocol:provider==="custom-messages"?"anthropic":"openai",endpoint:endpoint.trim()};
  const sameRoute=(route?.endpoint??"")===(status.route?.endpoint??"") && route?.protocol===status.route?.protocol;
  const [model, setModel] = useState("");
  const [custom, setCustom] = useState("");
  const [pending, setPending] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [hasKey, setHasKey] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const saved = status.source === "windows";
  const [top,setTop]=useState(false);
  const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  useEffect(()=>()=>clearTimeout(timer.current),[]);
  const managed = status.source === "environment" || status.source==="fixture";
  const selected = (provider!=="anthropic" || model === "custom" ? custom : model).trim();

  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if (e.ctrlKey && !e.altKey && !e.shiftKey && e.key === "," && !e.repeat && !e.isComposing) {
        e.preventDefault();
        if (!dialog.current?.open) trigger.current?.click();
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  function clearKey() {
    if (secret.current) secret.current.value = "";
    setHasKey(false);
  }
  function reset(next: ProviderStatus) {
    clearKey();
    setConfirm(false);
    setError("");
    const id = next.model ?? models[0][0];
    setProvider(next.route ? (Object.entries(endpoints).find(([,url])=>url===next.route!.endpoint && next.route!.protocol==="openai")?.[0] ?? (next.route.protocol==="openai"?"custom-chat":"custom-messages")) : "anthropic");
    setEndpoint(next.route?.endpoint??"");
    const known = !next.route && models.some(([value]) => value === id);
    setModel(known ? id : "custom");
    setCustom(known ? "" : id);
  }
  async function open() {
    setSection("claude");
    setMessage("");
    reset(status);
    setPending(true);
    dialog.current?.showModal();
    try {
      const next = await invoke<ProviderStatus>("scene_agent_status");
      onChange(next);
      reset(next);
    } catch { setError("Couldn’t read your settings. Close and reopen Settings to retry."); }
    finally { setPending(false); }
  }
  async function update(remove = false) {
    if (pending || managed) return;
    const key = secret.current?.value.trim() || null;
    if (!remove && !route && key && !/^sk-ant-[!-~]{9,1273}$/.test(key)) {
      setError("Enter an Anthropic API key starting with sk-ant- and containing no spaces.");
      secret.current?.focus();
      return;
    }
    setPending(true);
    setMessage("");
    setError("");
    try {
      const next = remove ? await invoke<ProviderStatus>("scene_remove_provider") :
        await invoke<ProviderStatus>("scene_save_provider", { model: selected, key, route:route??null });
      onChange(next);
      reset(next);
      setMessage(remove ? "Provider disconnected." : "Settings saved on this device.");
    } catch (reason) {
      setError(typeof reason === "string" ? reason : remove ? "Couldn’t remove the saved key. Try again." : "Couldn’t save settings. Check your model ID and API key, then try again.");
    } finally { setPending(false); }
  }

  return <>
    {createPortal(<div className={"top-controls"+(top?" revealed":"")}
      onPointerEnter={()=>{timer.current=setTimeout(()=>setTop(true),350);}}
      onPointerLeave={()=>{clearTimeout(timer.current);setTop(false);}}>
    <button ref={trigger} type="button" className="provider" aria-keyshortcuts="Control+,"
      aria-haspopup="dialog" title="Settings (Ctrl+,)" disabled={disabled} onClick={() => void open()}>
      <Icon name="settings"/>Settings
    </button></div>,document.body)}
    <dialog ref={dialog} className="preferences" aria-labelledby="settings-title" onClose={clearKey}
      onCancel={event => { if (pending) event.preventDefault(); }} onKeyDown={event => event.stopPropagation()}>
      <div className="prefs-frame">
        <aside>
          <h2 id="settings-title">Settings</h2>
          <button aria-pressed={section === "claude"} onClick={() => setSection("claude")}><Icon name="claude"/>Models</button>
          <button aria-pressed={section === "keys"} disabled={pending} onClick={() => {
            clearKey(); setConfirm(false); setSection("keys");
          }}><Icon name="keys"/>Shortcuts</button>
          <button disabled={pending} aria-pressed={section==="display"} onClick={()=>void loadDisplays()}>Display</button>
        </aside>
        <button className="prefs-close" aria-label="Close settings" disabled={pending}
          onClick={() => dialog.current?.close()}><Icon name="close"/></button>
        {section === "keys" ? <section className="prefs-content">
          <h3>Keyboard shortcuts</h3>
          <p>Notes and history work offline.</p>
          <dl>{[["Save a scene item", "Enter"], ["New line", "Shift + Enter"], ["Windows voice typing in the composer", "Win + H"], ["Previous or next item", "←  →"],
            ["New chat","Ctrl + N"],["Commands","Ctrl + K"],["Toggle full screen","F11"],
            ["Scene conversation","Ctrl + Shift + C"],
            ["Open scene history", "Ctrl + Shift + H"], ["Back to latest", "Esc"], ["Open settings", "Ctrl + ,"]].map(([label, keys]) =>
              <div key={label}><dt>{label}</dt><dd><kbd>{keys}</kbd></dd></div>)}</dl>
        </section> : section==="display" ? <section className="prefs-content">
          <h3>Scene display</h3>
          <p>Choose the monitor for the scene. Motion follows your Windows animation setting.</p>
          {displays.map((d,i)=><button key={d.id} type="button" disabled={pending} aria-pressed={d.selected}
            onClick={async()=>{setPending(true);try{await invoke("scene_select_display",{id:d.id});await loadDisplays();}
              catch{setError("Could not move the scene to that display.");}finally{setPending(false);}}}>
            {d.label || "Display "+(i+1)} · {d.width} × {d.height}{d.selected?" · Current":""}</button>)}
          {error && <p role="alert">{error}</p>}
        </section> : <section className="prefs-content">
          <div className="prefs-heading"><h3>Model connection</h3>
            <span className={status.source === "offline" ? "" : "configured"}>
              {managed ? "Managed" : saved ? "Configured" : "Offline"}
            </span>
          </div>
          <p>Choose the service that hosts your model. Scene generation uses a chat model that supports function calling.</p>
          {metrics && <LastRequest metrics={metrics}/>}
          {status.route?.endpoint===endpoints.groq && status.route.protocol==="openai" &&
            <div className="prefs-info">
              <label>Visual review
                <select aria-label="Visual review" key={reviewKey(status)} defaultValue={reviewPolicy(status)}
                  disabled={disabled || pending} onChange={e=>localStorage.setItem(reviewKey(status),e.currentTarget.value)}>
                  <option value="off">Local checks only</option>
                  <option value="auto">Review complex visuals</option>
                  <option value="always">Review all eligible visuals</option>
                </select>
              </label>
              <p>Applies immediately to {status.model}. Review sends your prompt, proposed drawing or stage preview and labels to Groq’s Qwen 3.8 27B. Up to three additional paid requests per turn. If unavailable, local checks still apply.</p>
            </div>}
          {managed ? <div className="prefs-info"><b>{status.model}</b>
            <p>Your launch environment supplies the model and API key. Remove both DyUI environment variables and restart to manage them here.</p>
          </div> : confirm ? <div className="prefs-info">
            <h4>Disconnect provider?</h4>
            <p>This removes the saved API key from this device. Your notes and history stay here.</p>
            <div className="prefs-actions"><button onClick={() => setConfirm(false)} disabled={pending}>Cancel</button>
              <button className="danger" disabled={pending} onClick={() => void update(true)}>Remove key</button></div>
          </div> : <form className="prefs-form" onSubmit={event => { event.preventDefault(); void update(); }}
              onChange={() => { setError(""); setMessage(""); }} autoComplete="off">
            <label>Provider<select aria-label="Provider" value={provider} disabled={pending} onChange={e=>{
              const p=e.target.value;clearKey();setProvider(p);setEndpoint(endpoints[p as keyof typeof endpoints]??"");
              setCustom(p==="gemini"?geminiModel:"");setModel(models[0][0]);
            }}>
              <option value="anthropic">Anthropic</option><option value="gemini">Google AI Studio (Gemini)</option><option value="groq">Groq</option><option value="openai">OpenAI</option>
              <option value="custom-chat">Custom · OpenAI Chat Completions</option><option value="custom-messages">Custom · Anthropic Messages</option>
            </select></label>
            {provider.startsWith("custom") && <label>API endpoint<input type="url" required maxLength={320} value={endpoint} disabled={pending}
              placeholder={provider==="custom-chat"?"https://host/v1/chat/completions":"https://host/v1/messages"} onChange={e=>{clearKey();setEndpoint(e.target.value);}}/></label>}
            {provider==="anthropic" && <label>Model<select disabled={pending} value={model} onChange={e => setModel(e.target.value)}>
              {models.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              <option value="custom">Custom model ID</option>
            </select></label>}
            {(provider!=="anthropic" || model === "custom") && <label>Model ID<input value={custom} maxLength={128} required
              disabled={pending} placeholder={provider==="anthropic"?"claude-…":"Exact model ID, including its namespace"} onChange={e => setCustom(e.target.value)}/></label>}
            {provider==="gemini" && <p>Use a Gemini API key from Google AI Studio. Enter the model ID from your project. DyUI supplies the endpoint automatically.</p>}
            {provider==="groq" && <div className="prefs-actions" role="group" aria-label="Groq model shortcuts">
              {["openai/gpt-oss-120b","qwen/qwen3.8-27b"].map((id,i)=>
                <button key={id} type="button" disabled={pending} aria-pressed={selected===id}
                  onClick={()=>{setCustom(id);setMessage("");setError("");}}>
                  {i===0 ? "GPT-OSS 120B" : "Qwen 3.8 27B"}
                </button>)}
            </div>}
            {specialistModel(selected) && <p>This model serves audio or moderation. Choose a text model with tool calling for visual explanations.</p>}
            <label>{route?"Provider API key":"Anthropic API key"}<input ref={secret} type="password" autoComplete="new-password"
              disabled={pending} required={!saved || !sameRoute} spellCheck={false} maxLength={1280}
              placeholder={saved && sameRoute ? "Key saved · Paste a replacement" : route?"API key for this endpoint":"sk-ant-…"}
              onInput={event => setHasKey(!!event.currentTarget.value.trim())}/></label>
            <small><Icon name="lock"/>Stored securely on this device.</small>
            <p className="prefs-disclosure">Asking the model sends your prompt and scene excerpts to {route?.endpoint ?? "Anthropic"}. Provider charges may apply.</p>
            <div className="prefs-actions">
              {saved && <button className="disconnect" type="button" disabled={pending} onClick={() => {
                clearKey(); setError(""); setMessage(""); setConfirm(true);
              }}>Disconnect</button>}
              <button className="primary" type="submit" disabled={pending || !selected || (!hasKey && (!saved || !sameRoute || selected === status.model))}>
                {pending ? "Please wait…" : "Save settings"}
              </button>
            </div>
          </form>}
          {error && <div role="alert">{error}</div>}
          {message && <div role="status">{message}</div>}
        </section>}
      </div>
    </dialog>
  </>;
}
