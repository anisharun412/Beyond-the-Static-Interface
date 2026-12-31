import {Channel,invoke} from "@tauri-apps/api/core";
import {useEffect,useRef,useState} from "react";
import {Glyph} from "./Desktop";
import {GitPanel,ConsolePanel,Editor,type EditorProps} from "./WorkTools";

export const sections=["Files","Editor","Git","Changes","Tasks","Agents","Terminal"] as const;
export type Section=typeof sections[number];
export type AgentEvent={turn:string;at:number;agent:string;role:string;phase:string;text:string};
export type TaskChange={action:"add";title:string}|{action:"toggle"|"remove";id:string};
type Edit={key:number;path:string;status:string};
export type Records={tasks?:{id:string;title:string;done:number}[];plan?:string;agents?:AgentEvent[];changes?:Edit[]};
type FileInfo={path:string;entries?:{name:string;directory:boolean}[];text?:string;partial:boolean};
type Version={before:string|null;after:string;files?:(Version&{path:string})[]};
type Result={type:"result";file?:FileInfo;change?:Version&Edit}|{type:"error"};
type Props={
  git:Omit<Parameters<typeof GitPanel>[0],"token"|"view">;
  editor:EditorProps;edit:(path:string,text:string)=>void;terminal:Parameters<typeof ConsolePanel>[0];
  section:Section;view:string;token:string;session?:string;history:Records;agents:AgentEvent[];
  busy:boolean;running:boolean;locked:boolean;enabled:boolean;plan:string[];
  close:()=>void;mention:(path:string)=>void;update:(task:TaskChange)=>Promise<boolean>;
  settings:()=>void;
};

// A single contiguous hunk keeps work linear even for large replacements.
// The complete texts remain available for checking whitespace and context.
export function Review({before,after}:Version){
  const a=before===null?[]:before.split("\n"),b=after.split("\n");
  let start=0,end=0;
  while(start<Math.min(a.length,b.length) && a[start]===b[start])start++;
  while(end<Math.min(a.length,b.length)-start && a[a.length-end-1]===b[b.length-end-1])end++;
  const removed=a.slice(start,a.length-end),added=b.slice(start,b.length-end);
  return <div className="wi-review">
    <small>{before===null?"New file":"Changed block from line "+(start+1)}</small>
    <pre aria-label="Changed lines">{removed.length>0 && <del>{removed.map(l=>"− "+l).join("\n")}</del>}
      {added.length>0 && <ins>{added.map(l=>"+ "+l).join("\n")}</ins>}</pre>
    <details><summary>Full comparison</summary><b>Before</b><pre>{before??"(new file)"}</pre><b>After</b><pre>{after}</pre></details>
  </div>;
}

function Specialists({events,running}:{events:AgentEvent[];running:boolean}){
  const groups=new Map<string,AgentEvent[]>();
  for(const e of events){
    const key=e.turn+"/"+e.agent;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key)!.push(e);
  }
  return <>{[...groups].reverse().map(([key,series])=>{
    const first=series[0],last=series.at(-1)!;
    const finished=last.phase==="specialist" && last.text==="Finished";
    return <article className="wi-agent" key={key}>
      <strong>{first.role}</strong> · {finished?"Finished":running?"Working":"Stopped or interrupted"}
      <small>Read only · {new Date(first.at).toLocaleString()}</small>
      <ol>{series.map((e,i)=><li key={i}><time>{new Date(e.at).toLocaleTimeString()}</time>
        {e.phase==="specialist"?e.text:(e.phase==="toolFailed"?"Failed · ":"Used · ")+e.text}</li>)}</ol>
    </article>;
  })}</>;
}

let panelWidth=0;
export function WorkInspector(p:Props){
  const [width,setWidth]=useState(panelWidth);
  function resize(value:number){
    const size=Math.max(32,Math.min(70,Math.round(value)));
    panelWidth=size;setWidth(size);
  }
  const [file,setFile]=useState<FileInfo>();
  const [change,setChange]=useState<Version&Edit>();
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(false);
  const [filter,setFilter]=useState("");
  const [title,setTitle]=useState("");
  const active=useRef(true);
  const heading=useRef<HTMLHeadingElement>(null);
  async function inspect(path:string){
    if(loading)return;
    const action=p.section==="Changes"?"review":"inspect";
    setError("");setLoading(true);
    try{
      const value=await invoke<Result>("work_run",{view:p.view,token:p.token,events:new Channel(),request:{
        action,path,id:p.session??null,fork:false,readOnly:true,specialists:false,structured:false
      }});
      if(value.type==="error")throw Error();
      if(active.current){setFile(value.file);setChange(value.change);setFilter("");}
    }catch{if(active.current)setError(action==="review"?"Edit unavailable. Refresh the session.":"Cannot open this entry. Choose an accessible UTF-8 file up to 256 KiB or retry.");}
    finally{if(active.current)setLoading(false);}
  }
  useEffect(()=>{
    active.current=true;heading.current?.focus();
    if(p.section==="Files")void inspect(".");
    return ()=>{active.current=false;};
  },[]);
  const path=file?.path??".",parent=path.includes("/")?path.slice(0,path.lastIndexOf("/")):".";
  const entries=file?.entries?.filter(d=>d.name.toLowerCase().includes(filter.toLowerCase()));
  const tasks=p.history.tasks??[],changes=p.history.changes??[];
  return <aside className="wi" style={width?{"--panel-size":width+"%"} as React.CSSProperties:undefined} data-wide={["Editor","Terminal","Git"].includes(p.section)} aria-label="Project inspector" onKeyDown={e=>{if(e.key==="Escape"){e.stopPropagation();p.close();}}}>
    <div role="separator" aria-label="Resize project panel" aria-orientation="vertical" tabIndex={0}
      aria-valuenow={width||48} aria-valuemin={32} aria-valuemax={70} className="wi-divider"
      onKeyDown={e=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();resize((width||48)+(e.key==="ArrowLeft"?3:-3));}}}
      onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={e=>{
        if(!e.currentTarget.hasPointerCapture(e.pointerId))return;
        const rect=e.currentTarget.closest(".wi-body")!.getBoundingClientRect();
        resize(100*(rect.right-e.clientX)/rect.width);
      }}/>
    <header><h2 tabIndex={-1} ref={heading}>{p.section==="Agents"?"Specialist activity":p.section}</h2>
      <button type="button" onClick={p.close} disabled={p.terminal.shell.active} aria-label="Close inspector">×</button></header>
    <div className="wi-scroll">
      {p.section==="Git" && <GitPanel token={p.token} view={p.view} {...p.git}/>}
      {p.section==="Terminal" && <ConsolePanel {...p.terminal}/>}
      {p.section==="Editor" && <Editor {...p.editor}/>}
      {loading && <p role="status">Opening…</p>}
      {error && <p role="alert">{error}</p>}
      {p.section==="Files" && <>
        <div className="wi-line">
          <button disabled={loading||path==="."} onClick={()=>void inspect(parent)} type="button">↑ Up</button>
          <button disabled={loading} onClick={()=>void inspect(path)} type="button">Refresh files</button>
        </div>
        <strong>{path==="."?"Project root":path}</strong>
        {entries && <>
          <input type="search" aria-label="Filter files" placeholder="Filter this folder" value={filter} onChange={e=>setFilter(e.target.value)}/>
          {!entries.length && <p>No matching project files.</p>}
          {entries.map(({name,directory})=><button className="wi-item" type="button" key={name} disabled={loading}
            onClick={()=>void inspect(path==="."?name:path+"/"+name)}>
            <Glyph name={directory?"folder":"note"}/>{name}{directory?"/":""}</button>)}
        </>}
        {file?.text!==undefined && <>
          <button type="button" className="wi-item" disabled={p.busy||p.locked||file.partial||file.text.length>16000||
            (p.editor.drafts.length>=8 && !p.editor.drafts.some(d=>d.path===path))}
            onClick={()=>p.edit(path,file.text!)}><Glyph name="note"/>Edit file</button>
          <button type="button" className="wi-item" disabled={p.busy||p.locked} onClick={()=>p.mention(path)}><Glyph name="plus"/>Add path to prompt</button>
          <pre aria-label="File preview">{file.text||"(empty file)"}</pre>
        </>}
        {file?.partial && <p>Showing only the first {entries?"500 entries":"64,000 characters"}.</p>}
      </>}
      {p.section==="Changes" && <>
        <p>Saved edits in this session, newest first. Open Git for the full working tree.</p>
        {!changes.length && <p>No saved file edits yet.</p>}
        {change?<><button type="button" onClick={()=>setChange(undefined)}>← All edits</button>
          <h3>{change.path}</h3><p>{change.status}</p>
          {change.files?change.files.map(f=><article key={f.path}><strong>{f.path}</strong><Review {...f}/></article>):<Review {...change}/>}</>:
          changes.map(c=><button type="button" key={c.key} className="wi-item" disabled={loading} onClick={()=>void inspect(String(c.key))}>
            <Glyph name="note"/>{c.path}<small>{c.status}</small></button>)}
        {changes.length===100 && <p>Showing the latest 100 edits.</p>}
      </>}
      {p.section==="Tasks" && <>
        <h3>My checklist · {tasks.filter(t=>t.done).length}/{tasks.length}</h3>
        {!p.session?<p>Send a project request or open a session to save tasks.</p>:<>
          <form className="wi-line" onSubmit={async e=>{e.preventDefault();
            if(title.trim() && await p.update({action:"add",title:title.trim()}))setTitle("");
          }}>
            <input aria-label="New task" placeholder="Add a task" maxLength={160} disabled={p.locked||p.busy} value={title} onChange={e=>setTitle(e.target.value)}/>
            <button type="submit" disabled={p.locked||p.busy||!title.trim()||tasks.length>=64}>Add</button>
          </form>
          {tasks.map(t=><div className="wi-line" key={t.id}>
            <label><input type="checkbox" checked={!!t.done} disabled={p.locked||p.busy} onChange={()=>void p.update({action:"toggle",id:t.id})}/>{t.title}</label>
            <button type="button" aria-label={"Remove "+t.title} disabled={p.locked||p.busy} onClick={()=>void p.update({action:"remove",id:t.id})}>×</button>
          </div>)}
          <small>Saved locally. Only you manage these items.</small>
        </>}
        <h3>Latest agent plan</h3>
        {p.plan.length?p.plan.map((line,i)=><p key={i}>{line.replace("in_progress","in progress")}</p>):<p>No plan published yet.</p>}
      </>}
      {p.section==="Agents" && <>
        <p>{p.enabled?"Specialists enabled":"Specialists off"} · Latest 100 events</p>
        <button type="button" disabled={p.busy} onClick={p.settings}>Configure specialists</button>
        {!p.agents.length && <p>No delegation recorded. Enable specialists and ask the agent to delegate a review or investigation.</p>}
        <Specialists events={p.agents} running={p.running}/>
      </>}
    </div>
  </aside>;
}
