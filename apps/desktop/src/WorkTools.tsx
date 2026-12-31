import {Channel,invoke} from "@tauri-apps/api/core";
import {lazy,Suspense,useEffect,useRef,useState} from "react";
import type {ConsolePort} from "./WorkConsole";
const WorkCode=lazy(()=>import("./WorkCode"));
const WorkConsole=lazy(()=>import("./WorkConsole"));

export type Draft={path:string;old:string|null;text:string};
export type Shell={output:string;ready?:{id:string;detail:string};active:boolean};
type GitItem={path:string;from?:string;side:string;code:string};
type GitState={branch:string;items:GitItem[];hidden:number;total:number};
type GitReply={type:"result";git:GitState&{patch?:string;partial?:boolean}}|{type:"error";code:string};
const notices:Record<string,string>={
  changed:"The file status changed. Refresh Git and try again.",
  repository:"Choose the root of a local Git repository with a .git directory.",
  gitconfig:"Review is unavailable for repositories with custom filters, config includes or worktree overrides.",
  git:"Cannot read Git data. Check Git for Windows and the size of this comparison."
};

export type GitAction={locked:boolean;change:(path:string,subject?:string)=>void;notice:string};
export function GitPanel({token,view,locked,change,notice}:{token:string;view:string}&GitAction){
  const [subject,setSubject]=useState("");
  const [state,setState]=useState<GitState>();
  const [patch,setPatch]=useState<{file:GitItem;text:string;partial?:boolean}>();
  const [offset,setOffset]=useState(0),[filter,setFilter]=useState("");
  const [loading,setLoading]=useState(false),[error,setError]=useState("");
  async function load(page=0,file?:GitItem){
    setLoading(true);setError("");
    try{
      const out=await invoke<GitReply>("work_run",{token,view,events:new Channel(),request:{
        action:"git",path:file?file.side+":"+file.path:"page:"+page,readOnly:true,fork:false,specialists:false,structured:false
      }});
      if(out.type==="error"){setError(notices[out.code]??notices.git);return;}
      if(file)setPatch({file,text:out.git.patch??"",partial:out.git.partial});
      else{setOffset(page);setState(out.git);setPatch(undefined);}
    }catch{setError(notices.git);}finally{setLoading(false);}
  }
  useEffect(()=>{void load();},[]);
  return <>
    <div className="wi-line">
      {patch?<button type="button" onClick={()=>setPatch(undefined)}>← Working tree</button>:<strong>{state?.branch??"Working tree"}</strong>}
      <button type="button" disabled={loading} onClick={()=>void load()}>Refresh Git</button>
    </div>
    {notice && <p role="status">{notice}</p>}
    {locked && <small>Enable Ask before actions and finish any active task to stage or commit.</small>}
    {loading && <p role="status">Reading Git…</p>}
    {error && <p role="alert">{error}</p>}
    {patch?<><h3>{patch.file.path}</h3><small>{patch.file.side}</small>
      <pre className="wi-diff" aria-label="Git diff">{patch.text.split("\n").map((line,i)=>
        <span key={i} data-prefix={line[0]}>{line+"\n"}</span>)}</pre>
      {patch.partial?<p>Preview truncated.</p>:patch.file.side!=="Conflicts" &&
        <button disabled={locked||loading} onClick={()=>change(patch.file.side+":"+patch.file.path)} type="button" className="pa-primary">
          {patch.file.side==="Staged"?"Review unstage":"Review stage"}</button>}</>:state && <>
      <small>Local comparison · {state.total} entries</small>
      {!!state.hidden && <p>{state.hidden} restricted paths omitted.</p>}
      {!state.total && !state.hidden && <p>Working tree clean.</p>}
      {state.items.some(f=>f.side==="Staged") && <div className="wi-commit">
        <input aria-label="Commit message" placeholder="Describe the staged changes" maxLength={160} value={subject} onChange={e=>setSubject(e.target.value)}/>
        <button className="pa-primary" disabled={locked||loading||!subject.trim()} type="button" onClick={()=>change("commit",subject)}>Review commit</button>
      </div>}
      {state.total>0 && <input type="search" aria-label="Filter Git changes" placeholder="Filter paths on this page" value={filter} onChange={e=>setFilter(e.target.value)}/>}
      {["Conflicts","Staged","Unstaged","Untracked"].map(side=>{
        const items=state.items.filter(i=>i.side===side && i.path.toLowerCase().includes(filter.toLowerCase()));
        return items.length?<div key={side}><h3>{side} · {items.length}</h3>
          {items.map(f=><button type="button" className="wi-item" key={f.path} disabled={loading} aria-label={side+" "+f.path}
            onClick={()=>void load(offset,f)}><b>{f.code}</b>{f.from?f.from+" → ":""}{f.path}</button>)}</div>:null;
      })}
      {state.total>300 && <div className="wi-line">
        <button type="button" disabled={loading||!offset} onClick={()=>void load(offset-300)}>Previous</button>
        <button type="button" disabled={loading||offset+300>=state.total} onClick={()=>void load(offset+300)}>Next</button>
      </div>}
    </>}
  </>;
}

export type EditorProps={
  drafts:Draft[];setDrafts:(drafts:Draft[])=>void;save:()=>void;files:()=>void;
  busy:boolean;locked:boolean;readOnly:boolean;
};
export function Editor(p:EditorProps){
  const [name,setName]=useState("");
  const [discard,setDiscard]=useState("");
  const active=p.drafts[0];
  const dirty=p.drafts.filter(d=>d.text!==d.old);
  const permitted=!p.busy&&!p.readOnly&&!p.locked;
  const duplicate=p.drafts.some(d=>d.path.toLowerCase()===name.trim().toLowerCase());
  return <>
    <div className="wi-line"><button type="button" onClick={p.files}>Open file</button>
      <button type="button" className="pa-primary" disabled={!permitted||!dirty.length} onClick={p.save}>Review edits ({dirty.length})</button>
    </div>
    {p.readOnly && <p>Choose Ask before actions to save changes.</p>}
    <form className="wi-line" onSubmit={e=>{e.preventDefault();if(name.trim()&&!duplicate&&p.drafts.length<8){
      p.setDrafts([{path:name.trim(),old:null,text:""},...p.drafts]);setName("");}}}>
      <input placeholder="New file path" maxLength={240} aria-label="New file path" value={name} onChange={e=>setName(e.target.value)}/>
      <button type="submit" disabled={!name.trim()||duplicate||p.drafts.length>=8||p.busy}>New</button>
    </form>
    {!!active && <>
      <div className="wi-docs">{p.drafts.map(d=><button key={d.path} type="button" aria-pressed={d===active}
        onClick={()=>{setDiscard("");p.setDrafts([d,...p.drafts.filter(v=>v!==d)]);}}>{d.old!==d.text?"● ":""}{d.path}</button>)}</div>
      <Suspense fallback={<p>Opening editor…</p>}><WorkCode draft={active} disabled={p.busy}
        onChange={text=>p.setDrafts([{...active,text},...p.drafts.slice(1)])}/></Suspense>
      <div className="wi-line"><small>{active.text.length} / 16000</small>
        <button type="button" disabled={p.busy} onClick={()=>{
          if(active.old!==active.text && discard!==active.path){setDiscard(active.path);return;}
          setDiscard("");p.setDrafts(p.drafts.slice(1));
        }}>{discard===active.path?"Discard changes":"Close file"}</button></div>
    </>}
    <p>Up to eight text files. Drafts are temporary. Save before leaving Work or switching chats.</p>
  </>;
}

export function ConsolePanel({shell,locked,start,stop,submit,clear,port,launch}:{port:ConsolePort;launch:()=>void;shell:Shell;locked:boolean;start:()=>void;stop:()=>void;submit:(s:string)=>void;clear:()=>void}){
  const [line,setLine]=useState(""),[history,setHistory]=useState<string[]>([]);
  const [position,setPosition]=useState(0),[review,setReview]=useState(false);
  const log=useRef<HTMLPreElement>(null);
  const [interactive,setInteractive]=useState(false);
  useEffect(()=>{if(log.current)log.current.scrollTop=log.current.scrollHeight;},[shell.output]);
  useEffect(()=>{if(!shell.active)setReview(false);},[shell.active]);
  return <>
    {!shell.active && <div className="wi-line"><button type="button" aria-pressed={!interactive} onClick={()=>setInteractive(false)}>Reviewed commands</button>
      <button type="button" aria-pressed={interactive} onClick={()=>setInteractive(true)}>Interactive</button></div>}
    {interactive?<><p>Launch a local PowerShell with your Windows permissions. Keystrokes and pasted commands run directly, including network access. No agent input or undo. Ends after ten minutes.</p>
      <Suspense fallback={<p>Loading terminal…</p>}><WorkConsole port={port}/></Suspense>
      {shell.active?<button type="button" onClick={stop}>End interactive session</button>:
       <button type="button" disabled={locked} onClick={launch}>Authorize interactive PowerShell</button>}
      {shell.output && <p role="status">{shell.output}</p>}
    </>:<>
    <div className="wi-line"><strong>Windows PowerShell</strong>
      {shell.active?<button type="button" onClick={stop}>{shell.ready?"End session":"Stop terminal"}</button>:
        <button type="button" disabled={locked} onClick={start}>Start terminal</button>}
      <button type="button" onClick={clear}>Clear</button></div>
    <p>{locked&&!shell.active?"Choose Ask before actions and finish any active task to start. ":""}Runs with your Windows permissions, including network and files outside the folder. No undo. Output stays local.</p>
    <pre className="wi-console" aria-label="Terminal output" ref={log}>{shell.output||"Ready for a PowerShell session."}</pre>
    {shell.active && <small>{shell.ready?.detail??"Waiting for PowerShell…"}</small>}
    <form className="wi-line" onSubmit={e=>{
      e.preventDefault();if(!shell.ready||!line.trim())return;
      if(!review){setReview(true);return;}
      submit(line);setHistory([line,...history].slice(0,40));setPosition(0);setLine("");setReview(false);
    }}>
      <input aria-label="PowerShell command" placeholder="Enter a command" autoComplete="off" spellCheck={false} disabled={!shell.ready}
        maxLength={1024} value={line} onChange={e=>{setLine(e.target.value);setReview(false);setPosition(0);}}
        onKeyDown={e=>{
          if(e.key!=="ArrowUp"&&e.key!=="ArrowDown")return;
          e.preventDefault();const i=Math.min(history.length,Math.max(0,position+(e.key==="ArrowUp"?1:-1)));
          setPosition(i);setLine(history[i-1]??"");setReview(false);
        }}/>
      <button type="submit" disabled={!shell.ready||!line.trim()}>{review?"Run command":"Review"}</button>
    </form>
    {review && <><pre>{line}</pre><button type="button" onClick={()=>setReview(false)}>Cancel</button></>}
    </>}
  </>;
}
