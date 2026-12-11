import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { createPortal } from "react-dom";

export type ProviderStatus = { source: "offline" | "environment" | "windows" | "fixture"; model: string | null };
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

export function ClaudeSettings({ status, onChange, disabled }: {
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
  const selected = (model === "custom" ? custom : model).trim();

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
    const known = models.some(([value]) => value === id);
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
    if (!remove && key && !/^sk-ant-[!-~]{9,1273}$/.test(key)) {
      setError("Enter an Anthropic API key starting with sk-ant- and containing no spaces.");
      secret.current?.focus();
      return;
    }
    setPending(true);
    setMessage("");
    setError("");
    try {
      const next = remove ? await invoke<ProviderStatus>("scene_remove_provider") :
        await invoke<ProviderStatus>("scene_save_provider", { model: selected, key });
      onChange(next);
      reset(next);
      setMessage(remove ? "Claude disconnected. Your saved notes are unchanged." : "Settings saved. No request was sent to Claude.");
    } catch {
      setError(remove ? "Couldn’t remove the saved key. Try again." : "Couldn’t save settings. Check your model ID and API key, then try again.");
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
          <button aria-pressed={section === "claude"} onClick={() => setSection("claude")}><Icon name="claude"/>Claude</button>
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
          <dl>{[["Save a scene item", "Enter"], ["New line", "Shift + Enter"], ["Previous or next item", "←  →"],
            ["New chat","Ctrl + N"],["Commands","Ctrl + K"],["Toggle full screen","F11"],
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
          <div className="prefs-heading"><h3>Claude</h3>
            <span className={status.source === "offline" ? "" : "configured"}>
              {managed ? "Managed" : saved ? "Configured" : "Offline"}
            </span>
          </div>
          <p>Ask questions or create text and flow diagrams with Claude. You can also build scenes offline.</p>
          {managed ? <div className="prefs-info"><b>{status.model}</b>
            <p>Your launch environment supplies the model and API key. Remove both DyUI environment variables and restart to manage them here.</p>
          </div> : confirm ? <div className="prefs-info">
            <h4>Disconnect Claude?</h4>
            <p>This removes the saved API key from this device. Your notes and history stay here.</p>
            <div className="prefs-actions"><button onClick={() => setConfirm(false)} disabled={pending}>Cancel</button>
              <button className="danger" disabled={pending} onClick={() => void update(true)}>Remove key</button></div>
          </div> : <form className="prefs-form" onSubmit={event => { event.preventDefault(); void update(); }}
              onChange={() => { setError(""); setMessage(""); }} autoComplete="off">
            <label>Model<select disabled={pending} value={model} onChange={e => setModel(e.target.value)}>
              {models.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              <option value="custom">Custom model ID</option>
            </select></label>
            {model === "custom" && <label>Model ID<input value={custom} maxLength={128} required
              disabled={pending} placeholder="claude-…" pattern="claude-[a-zA-Z0-9._\-]+" onChange={e => setCustom(e.target.value)}/></label>}
            <label>Anthropic API key<input ref={secret} type="password" autoComplete="new-password"
              disabled={pending} required={!saved} spellCheck={false} maxLength={1280}
              placeholder={saved ? "Key saved · Paste a new key to replace it" : "sk-ant-…"}
              onInput={event => setHasKey(!!event.currentTarget.value.trim())}/></label>
            <small><Icon name="lock"/>Stored securely on this device.</small>
            <p className="prefs-disclosure">Only Claude actions send your prompt and scene excerpts to Anthropic. API usage may incur charges.</p>
            <div className="prefs-actions">
              {saved && <button className="disconnect" type="button" disabled={pending} onClick={() => {
                clearKey(); setError(""); setMessage(""); setConfirm(true);
              }}>Disconnect</button>}
              <button className="primary" type="submit" disabled={pending || !selected || (!hasKey && (!saved || selected === status.model))}>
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
