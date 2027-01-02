import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { invoke } from "@tauri-apps/api/core";
import { BackgroundQuestions } from "./BackgroundQuestions";
import { ProjectAgent } from "./ProjectAgent";
import { SceneObjects } from "./SceneObjects";
import type { ObjectControls } from "./SceneObjects";
import { createPortal } from "react-dom";
import type { Projection } from "@ls/presentation";
import { Desktop, type Chat, type Message, type Surface } from "./Desktop";
import { Reply } from "./Reply";
import {SceneConversation,type SceneConversationState} from "./SceneConversation";

type Projects = { current: string | null; projects: {id: string; name: string; allowed: boolean}[] };
export type Mode = "prompt" | "text" | "flow";

export function ChatControls({ visualDraft, view, flush, onSwitch, choose, example, illustrations, drawings, liveExample, tide, circuit, eclipse, diagram, editDiagram, settings, objects, background, importWorkflow, importCsv, refreshCsv, disabled,
  surface, navigate, active, asking, revision, menu, connected, workDraft, onBusy, hasDraft, turnStarted, conversation, onTitle, opening }: {
  opening?:React.ReactNode;
  visualDraft?:(brief:string)=>void;
  onTitle:(title:string)=>void;
  conversation:SceneConversationState;
  turnStarted:number;
  surface:Surface; navigate:(next:Surface)=>void; active:boolean; asking:boolean; revision:number;
  menu:Ref<()=>void>; connected:boolean; workDraft:string; onBusy:(busy:boolean)=>void; hasDraft:boolean;
  background?: (prompt:string) => Promise<void>;
  objects?: ObjectControls;
  importWorkflow?: () => void;
  view: string; flush: () => Promise<void>; onSwitch: (p: Projection, next?:Surface) => void;
  choose: (mode: Mode) => void; example: () => void; illustrations: () => void; drawings: () => void; liveExample: () => void; tide: () => void; circuit: () => void; eclipse: () => void; diagram?:()=>void; editDiagram?:()=>void; settings: () => void; importCsv?:()=>void; refreshCsv?:()=>void; disabled: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const dwell = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lock = useRef(false);
  const [busy,setBusy] = useState(false);
  const [panel,setPanel] = useState<"commands"|"chats"|"objects"|"tasks"|"projects"|"manage"|"search">("commands");
  const [open,setOpen] = useState(false);
  const [query,setQuery] = useState("");
  const [offset,setOffset] = useState(0);
  const [refresh,setRefresh] = useState(0);
  const [projects, setProjects] = useState<Projects>();
  const [projectName, setProjectName] = useState("");
  const project = projects?.projects.find(p => p.id === projects.current);
  const [chats,setChats] = useState<Chat[]>([]);
  const [searching,setSearching]=useState(false);
  const [recent,setRecent] = useState<Chat[]>([]);
  const [loading,setLoading] = useState(true);
  const [work,setWork]=useState(workDraft);
  const [unsaved,setUnsaved]=useState(false);
  const pendingEdits="Save or discard your edits in Work → Project → Editor before leaving this workspace.";
  useEffect(()=>{if(!unsaved)setError(message=>message===pendingEdits?"":message);},[unsaved]);
  function protectEditor(){
    if(!unsaved)return false;
    setError(pendingEdits);
    return true;
  }
  const workQueue=useRef(Promise.resolve());
  const [projectOpen,setProjectOpen]=useState(false);
  const [messages,setMessages] = useState<Message[]>([]);
  const [reading,setReading]=useState(true);
  const [older,setOlder] = useState(false);
  const [rename,setRename] = useState<Chat>();
  const [error,setError] = useState("");
  const command = <T,>(action: object) => invoke<T>("scene_chat",{view,action});
  function writeWork(text:string) {
    setWork(text);
    const pending=workQueue.current.catch(()=>{}).then(()=>command<void>({type:"work_draft",text}));
    workQueue.current=pending;
    void pending.catch(()=>setError("Could not save the Work draft. Edit it to retry."));
  }
  function show(which:typeof panel, chat?:Chat) {
    if (disabled || lock.current || document.querySelector("dialog[open]")) return;
    if(which==="commands" && protectEditor())return;
    setProjectOpen(which==="projects");setQuery("");setOffset(0);setChats([]);
    setPanel(which); setError(""); setRename(chat); setOpen(true);
    dialog.current?.showModal();
    if(which!=="commands")requestAnimationFrame(()=>dialog.current?.querySelector<HTMLInputElement>(
      which==="projects"?"details input:not([type=checkbox])":chat?".chat-title":"input[type=search]")?.focus());
  }
  useImperativeHandle(menu,()=>()=>show("commands"));
  function select(action:()=>void) { dialog.current?.close(); action(); }
  async function change(action:{type:string;[key:string]:unknown}, nextSurface?:Surface) {
    if (lock.current || disabled) return;
    if(action.type!=="rename" && protectEditor())return;
    lock.current=true; setBusy(true); onBusy(true);setError("");
    try {
      await Promise.all([flush(),workQueue.current]);
      const next=await command<Projection|null>(action);
      if (next) { dialog.current?.close(); onSwitch(next,nextSurface ?? (action.type==="new"?"chat":undefined)); }
      else {
        if(panel==="manage")dialog.current?.close();
        if(action.type==="rename")setQuery("");
        setRename(undefined); setRefresh(n=>n+1);
      }
    } catch (reason) { setError(typeof reason === "string" ? reason : "Could not change chats. Your current draft is still here."); }
    finally { lock.current=false; setBusy(false); onBusy(false); }
  }
  useEffect(()=>{
    if (!open || (panel!=="chats" && panel!=="search")) return;
    let current=true;
    setChats([]);setSearching(true);
    const timer=setTimeout(()=>void command<Chat[]>({type:"list",query,offset}).then(value=>{if(current)setChats(value);})
      .catch(()=>{if(current)setError("Could not read chats.");})
      .finally(()=>{if(current)setSearching(false);}),query?120:0);
    return ()=>{current=false;clearTimeout(timer);};
  },[view,open,panel,query,offset,refresh]);
  useEffect(()=>{
    let current=true;
    let timer:number | undefined;
    function load(){
      void command<Chat[]>({type:"list",query:"",offset:0}).then(rows=>{
        if(!current)return;
        const active=rows.find(c=>c.status==="active");
        if(active && active.title!=="New chat")onTitle(active.title);
        setRecent(rows.filter(c=>c.status!=="archived"));
        if(rows.some(c=>c.task==="running"))timer=window.setTimeout(load,1800);
      }).catch(()=>{if(current)setError("Could not load recent chats.");})
        .finally(()=>{if(current)setLoading(false);});
    }
    load();
    return ()=>{current=false;clearTimeout(timer);};
  },[view,refresh,asking,revision,open,turnStarted]);
  useEffect(()=>{
    let current=true;
    command<Projects>({ type:"projects" }).then(value => {
      if (current) { setProjects(value); setProjectName(""); }
    }).catch(() => { if (current) setError("Could not read projects."); });
    setReading(true);
    command<Message[]>({type:"messages",before:null}).then(value=>{
      if(current){setMessages(value);setOlder(value.length===32);}
    }).catch(()=>{if(current)setError("Could not read the transcript.");})
      .finally(()=>{if(current)setReading(false);});
    return ()=>{current=false;};
  },[view,refresh,asking,revision,turnStarted]);
  async function earlier(){
    if(!messages.length || busy)return;
    setBusy(true);
    try {
      const page=await command<Message[]>({type:"messages",before:messages[0].id});
      setMessages(existing=>existing[0]?.id===messages[0].id?[...page,...existing]:existing);
      setOlder(page.length===32);
    }catch{setError("Could not load older messages.");}finally{setBusy(false);}
  }
  useEffect(()=>{
    function key(e:KeyboardEvent) {
      if(e.key==="F11" && !e.repeat && !document.querySelector("dialog[open]")){
        e.preventDefault();void invoke("scene_toggle_fullscreen").catch(()=>show("commands"));return;
      }
      if(e.isComposing || e.repeat || e.altKey || e.shiftKey || !e.ctrlKey || disabled ||
        document.querySelector("dialog[open]")) return;
      if(e.key.toLowerCase()==="k"){e.preventDefault();show("commands");}
      if(e.key.toLowerCase()==="n"){e.preventDefault();void change({type:"new"});}
    }
    window.addEventListener("keydown",key);
    return ()=>window.removeEventListener("keydown",key);
  });
  useEffect(()=>()=>clearTimeout(dwell.current),[]);
  const tasks=<BackgroundQuestions view={view} prompt={work} setPrompt={writeWork} blocked={busy}
    connect={!connected?()=>select(settings):undefined} onChange={()=>setRefresh(n=>n+1)}
    start={background && project?.allowed!==false ? async prompt=>{
      await workQueue.current;
      await background(prompt);
    }:undefined}/>;
  const rows=recent.map(c=>c.status==="active"?{...c,hasDraft:hasDraft || !!work}:c);
  const results=chats.filter(c=>!c.blank || c.status==="archived");
  return <>
    {lock.current && <div className="desk-progress" role="status">Updating session…</div>}
    {conversation.open && <SceneConversation state={conversation} messages={messages} loading={reading}
      title={rows.find(c=>c.status==="active")?.title} earlier={older?()=>void earlier():undefined}
      waiting={asking} error={error} retry={()=>{setError("");setRefresh(n=>n+1);}}/>}
    <Desktop surface={surface} opening={opening} navigate={next=>{if(next===surface || !protectEditor())navigate(next);}} active={active} asking={asking} blocked={disabled||busy}
      settings={settings} commands={()=>show("commands")} projects={()=>show("projects")}
      manage={chat=>show(chat?"manage":"search",chat)} create={()=>void change({type:"new"})}
      createWork={()=>void change({type:"new"},"work")}
      select={chat=>{if(chat.status!=="active")void change({type:"open",id:chat.id},surface==="work"?"work":undefined);}}
      chats={rows.filter(c=>!c.blank || c.hasDraft)} current={rows.find(c=>c.status==="active")} project={project?.name}
      fullscreen={()=>void invoke("scene_toggle_fullscreen").catch(()=>setError("Could not change the display."))}
      messages={messages} earlier={older?()=>void earlier():undefined}
      projectAgent={(unsaved || connected && project?.allowed!==false) && <ProjectAgent onDirty={setUnsaved}
        visualize={!asking&&!hasDraft?visualDraft:undefined} key={view+"-"+project?.id} view={view}
        disabled={disabled||busy||!connected||project?.allowed===false}/>}
      work={open && panel==="tasks"?null:tasks}
      error={open?"":error} retry={()=>{setError(""); setRefresh(n=>n+1);}} loading={loading}/>
    {surface==="scene" && createPortal(<button className="chat-edge" aria-label="Open chat history" type="button" onClick={()=>show("chats")}
      onPointerEnter={()=>{dwell.current=setTimeout(()=>show("chats"),350);}}
      onPointerLeave={()=>clearTimeout(dwell.current)}>Chats</button>, document.body)}
    <dialog className="chat-panel" ref={dialog} aria-labelledby="chat-heading"
      onClose={event=>{
        // A previous close event can arrive after Ctrl+K reopened the same dialog.
        if (!event.currentTarget.open) setOpen(false);
      }} onKeyDown={e=>{
        e.stopPropagation();
        if (e.key === "Enter" && e.target instanceof HTMLInputElement && !e.nativeEvent.isComposing) {
          e.preventDefault();
        }
      }}>
      <header><h2 id="chat-heading">{{commands:"Commands",objects:"Scene objects",tasks:"Tasks",chats:"Chats",manage:"Manage chat",projects:"Projects",search:"Search chats"}[panel]}</h2>
        <button type="button" onClick={()=>dialog.current?.close()}>Close</button></header>
      {error && <p role="alert">{error}</p>}
      {open && panel === "tasks" ? tasks :
        open && panel === "objects" && objects ? <SceneObjects controls={objects} view={view}
        close={() => dialog.current?.close()}/> : <fieldset disabled={busy}>
        {panel==="commands"?<>
        <button type="button" onClick={() => setPanel("tasks")}>Tasks</button>
        {objects && <button type="button" onClick={() => setPanel("objects")}>Scene objects</button>}<button type="button" onClick={()=>void change({type:"new"})}>New Chat</button>
          <button type="button" onClick={()=>setPanel("chats")}>Chat history</button>
          <button type="button" onClick={()=>select(()=>choose("prompt"))}>Ask about the scene</button>
          <button type="button" onClick={()=>select(()=>choose("text"))}>Write a local note</button>
          {editDiagram && <button type="button" onClick={()=>select(editDiagram)}>Edit this diagram</button>}
          {diagram && <button type="button" onClick={()=>select(diagram)}>Create a Mermaid diagram</button>}
          <button type="button" onClick={()=>select(()=>choose("flow"))}>Create a local flow</button>
          {importWorkflow && <button type="button" onClick={() => select(importWorkflow)}>Replay GitHub Actions JSON</button>}
          {importCsv && <button type="button" onClick={()=>select(importCsv)}>Import CSV</button>}
          {refreshCsv && <button type="button" onClick={()=>select(refreshCsv)}>Refresh CSV</button>}
          <button type="button" onClick={()=>select(tide)}>Explore the tides</button>
          <button type="button" onClick={()=>select(circuit)}>Compare two circuits</button>
          <button type="button" onClick={()=>select(eclipse)}>Watch a solar eclipse</button>
          <button type="button" onClick={()=>select(liveExample)}>Follow a live payment</button>
          <button type="button" onClick={()=>select(drawings)}>Explore light through a prism</button>
          <button type="button" onClick={()=>select(illustrations)}>Explore animated diagrams</button>
          <button type="button" onClick={()=>select(example)}>Explore the blue hour</button>
          <button type="button" onClick={()=>select(settings)}>Settings</button>
          <button type="button" onClick={()=>void invoke("scene_toggle_fullscreen").then(()=>dialog.current?.close()).catch(()=>setError("Could not change the display."))}>Toggle full screen</button>
        </>:<>
          {projects && (panel==="projects" || panel==="chats") && <details open={projectOpen} onToggle={e=>setProjectOpen(e.currentTarget.open)}>
            <summary>Project · {project?.name ?? "Unassigned"}</summary>
            <label>Move this chat to<select value={projects.current ?? ""}
              onChange={e => void change({type:"move_chat", project:e.target.value || null})}>
              <option value="">Unassigned</option>
              {projects.projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select></label>
            {project && <label><input type="checkbox" checked={project.allowed}
              onChange={e => void change({type:"allow_provider", project:project.id, allowed:e.target.checked})}/>
              Allow model requests for this project</label>}
            <label>New project<input maxLength={100} value={projectName} onChange={e => setProjectName(e.target.value)}/></label>
            <button type="button" disabled={!projectName.trim()}
              onClick={() => void change({type:"create_project", name:projectName})}>Create project and move chat</button>
            <small>New chats inherit the current project. New projects start offline.</small>
          </details>}
          {(panel==="search" || panel==="chats") && <label>Search chats<input type="search" value={query} maxLength={100}
            placeholder="Title, message, project or task" onChange={e=>{setQuery(e.target.value);setOffset(0);setRename(undefined);}}/></label>}
          {rename && <label>Chat title<input className="chat-title" value={rename.title} maxLength={100} onChange={e=>setRename({...rename,title:e.target.value})}
            onKeyDown={e=>{if(e.key==="Enter" && !e.nativeEvent.isComposing && rename.title.trim())void change({type:"rename",id:rename.id,title:rename.title});}}/>
            <button type="button" disabled={!rename.title.trim()} onClick={()=>void change({type:"rename",id:rename.id,title:rename.title})}>Save title</button></label>}
          {panel==="manage" && rename && <button type="button" onClick={()=>void change({type:"archive",id:rename.id})}>Archive chat</button>}
          {(panel==="search" || panel==="chats") && <>
          {searching ? <p role="status">Searching…</p> : !results.length && <p>No matching chats.</p>}
          {results.map(chat=><div className="chat-row" key={chat.id}>
            {chat.project && <small>{chat.project}</small>}
            {chat.status==="history"?<button type="button" onClick={()=>void change({type:"open",id:chat.id})}>{chat.title}</button>
              :<strong>{chat.title} <small>{chat.status==="active"?"Current":"Archived"}</small></strong>}
            <button type="button" aria-label={"Rename "+chat.title} onClick={()=>setRename(chat)}>Rename</button>
            <button type="button" onClick={()=>void change({type:chat.status==="archived"?"restore":"archive",id:chat.id})}>
              {chat.status==="archived"?"Restore":"Archive"}</button>
          </div>)}
          {offset>0 && <button type="button" onClick={()=>setOffset(offset-50)}>Previous chats</button>}
          {chats.length===50 && <button type="button" onClick={()=>setOffset(offset+50)}>More chats</button>}
          </>}
          {panel==="chats" && <><h3>Current conversation</h3>
          {older && <button type="button" onClick={()=>void earlier()}>Earlier messages</button>}
          {messages.length===0 && <p>No messages yet.</p>}
          {messages.map(m=>m.role==="assistant"
            ? <div key={m.id}><strong>DyUI</strong><Reply text={m.body}/></div>
            : <p key={m.id}><strong>{m.role==="user"?"You":"Tool"}</strong><br/>{m.body}</p>)}
          </>}
        </>}
      </fieldset>}
    </dialog>
  </>;
}
