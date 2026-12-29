import {Channel,invoke} from "@tauri-apps/api/core";
import {useEffect,useRef,useState} from "react";
import {Reply} from "./Reply";
import "./project-agent.css";

type Folder={token:string;folder:string;native:boolean};
type Request={id:string;name:"ask"|"write"|"edit"|"command"|"fetch"|"mcp";detail:string;before?:string|null;after?:string};
type Event=({type:"approval"}&Request)|{type:"status";calls:number;run:string;specialist?:boolean}|{type:"activity";phase:string;text:string};
type Labels={title:string;tag:string;archived:boolean};
type History={id?:string;sessions:{id:string;title:string;tag:string;archived:number}[];turns:{prompt:string;answer:string}[];undo?:string;calls?:number;
  usage?:{input:number;output:number;turns?:number;cost?:number};updates?:number};
const empty:History={sessions:[],turns:[]};
const errors:Record<string,string>={
  requests:"The 24-request limit was reached. Resume with a smaller task.",
  provider_tool:"The model requested a tool outside this run’s tool list or sent an invalid call.",
  provider_tool_arguments:"The model supplied invalid tool arguments.",
  provider_tool_sequence:"The model returned an unsupported batch of tool calls.",
  provider_empty:"The model returned no visible answer or usable tool call.",
  provider_length:"The provider ran out of output space. Ask for a smaller result.",
  provider_busy:"The provider is temporarily unavailable. Check saved changes before retrying.",
  provider_request:"The service rejected the request format. Check its tool and model support.",
  metadata:"Check the session title and tag. Use a single line for each.",archived:"Restore this session to make changes.",
  skill:"This skill is missing or unsupported. Check the name and use plain Markdown.",
  scope:"Choose a session for this project and provider.",auth:"The saved provider rejected the credentials.",
  rate:"The provider is rate limited. Try again later.",connection:"The provider could not complete this request. Check the model and its tool support.",
  budget:"The SDK cost limit was reached.",turns:"The SDK turn limit was reached.",format:"The structured result did not match the requested report.",
  changed:"The file or checkpoint changed. No rollback was applied.",mirror:"The transcript could not be saved. Check Work history before retrying.",
  capacity:"This transcript reached the resume limit. Start another session.",tools:"The SDK requested an unavailable tool."
};
const headings={ask:"A question for you",command:"Run a PowerShell command?",write:"Save this file?",edit:"Apply this edit?",fetch:"Contact this address?",mcp:"Allow this remote MCP request?"};
export function ProjectAgent({view,disabled}:{view:string;disabled:boolean}){
  const [folder,setFolder]=useState<Folder>();
  const [history,setHistory]=useState(empty);
  const [labels,setLabels]=useState<Labels>();
  const [search,setSearch]=useState("");
  const selected=history.sessions.find(s=>s.id===history.id);
  const [busy,setBusy]=useState(false);
  const [prompt,setPrompt]=useState("");
  const [runId,setRunId]=useState("");
  const [direction,setDirection]=useState("");
  const [queued,setQueued]=useState(false);
  const [applied,setApplied]=useState(0);
  const sent=useRef(0);
  const drafts=useRef(new Map<string,string>());
  const [status,setStatus]=useState("");
  const [error,setError]=useState("");
  const [approval,setApproval]=useState<Request>();
  const [reply,setReply]=useState("");
  const [preview,setPreview]=useState("");
  const [todos,setTodos]=useState("");
  const [steps,setSteps]=useState<string[]>([]);
  const [readOnly,setReadOnly]=useState(true);
  const [structured,setStructured]=useState(false);
  const [specialists,setSpecialists]=useState(false);
  const [effort,setEffort]=useState("");
  const [budget,setBudget]=useState("");
  const [mcp,setMcp]=useState("");
  const [skill,setSkill]=useState("");
  const [confirm,setConfirm]=useState(false);
  const current=useRef<Folder|undefined>(undefined);
  const alert=useRef<HTMLDivElement>(null);
  const bearer=useRef<HTMLInputElement>(null);
  useEffect(()=>()=>{if(current.current)void invoke("work_reply",{token:current.current.token,id:null,answer:null}).catch(()=>{});current.current=undefined;},[]);
  useEffect(()=>{if(approval)alert.current?.focus();},[approval]);
  async function choose(){
    setBusy(true);setError("");
    try{
      const choice=await invoke<Folder|null>("work_folder",{view});
      if(choice){setFolder(choice);setHistory(empty);setPrompt("");setPreview("");setSteps([]);setTodos("");setConfirm(false);setReadOnly(true);setMcp("");setSkill("");
        drafts.current.clear();setSearch("");setLabels(undefined);await run("history",choice);}
    }catch(e){setError(String(e));}finally{setBusy(false);}
  }
  async function run(action:"send"|"history"|"undo"|"organize",target=folder,id?:string,fork=false){
    if(!target || current.current || disabled)return;
    current.current=target;
    setDirection("");setQueued(false);setApplied(0);sent.current=0;
    setError("");setBusy(true);setPreview("");setSteps([]);setTodos("");setConfirm(false);
    setStatus(action==="send"?"Starting project agent…":"Opening project history…");
    const events=new Channel<Event>(e=>{
      if(current.current!==target)return;
      if(e.type==="approval"){setApproval(e);setReply("");setStatus("Waiting for you");return;}
      if(e.type==="status"){setStatus((e.specialist?"Specialist request ":"Provider request ")+e.calls);setRunId(e.run);return;}
      if(e.phase==="repair"){setSteps(p=>[...p.slice(-39),(errors[e.text]??"Unusable response.")+" Retrying once."]);return;}
      if(e.phase==="directionApplied"){
        setApplied(n=>n+1);setQueued(false);setDirection("");setStatus("Updated request received");return;
      }
      if(e.phase==="directionRejected"){setQueued(false);setError("This run cannot accept another update.");return;}
      if(e.phase==="answer"){setPreview(p=>(p+e.text).slice(-12000));return;}
      if(e.phase==="reset"){setPreview("");return;}
      if(e.phase==="todos"){setTodos(e.text);return;}
      const label=e.phase==="tool"?"Using "+e.text:e.phase==="toolFailed"?"Tool failed · "+e.text:e.phase==="specialist"?"Specialist · "+e.text:e.phase==="compacting"?"Compacting context":"Tool completed";
      setStatus(label);setSteps(p=>[...p.slice(-39),label]);
    });
    try{
      const result=await invoke<(History&{type:"result"})|{type:"error";code:string}>("work_run",{
        view,token:target.token,events,request:{action,fork,id:id??null,prompt:action==="send"?prompt:null,
          labels:action==="organize"?labels:null,search:target===folder?search.trim():"",
          readOnly,specialists,structured,effort:target.native?effort||null:null,budget:target.native && budget?Number(budget):null,
          skill:action==="send"?skill.trim()||null:null,
          mcp:action==="send" && !readOnly?mcp.trim()||null:null,path:action==="undo"?history.undo:null}});
      if(result.type==="error")setError(errors[result.code]??"Work stopped. Reopen the session to check saved activity before retrying.");
      else{
        setHistory(result);setLabels(undefined);
        if(action==="send"){
          drafts.current.delete(history.id??"");
          setPrompt("");
          if(sent.current>(result.updates??0))setError("The task finished before the last update was applied. Send it as a follow-up.");
        }else if(action==="history" && target===folder && result.id!==history.id){
          drafts.current.set(history.id??"",prompt);
          setPrompt(drafts.current.get(result.id??"")??"");
        }
      }
    }catch(e){setError(String(e));}
    finally{current.current=undefined;setBusy(false);setRunId("");setApproval(undefined);setStatus("");setPreview("");}
  }
  async function steer(){
    if(!runId || queued || !direction.trim() || sent.current>=4)return;
    setQueued(true);sent.current++;
    try{await invoke("work_reply",{token:folder?.token,id:"steer:"+runId,answer:direction.trim()});}
    catch{setQueued(false);setError("The task ended before the update arrived.");}
  }
  async function respond(id:string|null,answer:string|null){
    try{await invoke("work_reply",{token:folder?.token,id,answer});setApproval(undefined);setStatus(id?"Continuing…":"Stopping…");}
    catch{setError("That request is no longer active.");}
  }
  return <div className="project-agent">
    <div className="pa-row"><strong>Project agent</strong>
      <button type="button" disabled={busy||disabled} onClick={()=>void choose()}>{folder?"Change folder":"Choose folder"}</button>
    </div>
    <p>{folder?.folder??"Choose a trusted folder without secrets. Project files can be read and shared with your configured model. Chat has no access to this folder."}</p>
    {folder && <>
      <div className="pa-row">
        <input type="search" aria-label="Find agent sessions" placeholder="Find by title or tag" maxLength={120} value={search}
          disabled={busy} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();void run("history");}}}/>
        <button type="button" disabled={busy} onClick={()=>void run("history")}>Search sessions</button>
      </div>
      <div className="pa-row">
        <select aria-label="Project agent session" disabled={busy} value={history.id??""} onChange={e=>{
          setLabels(undefined);setConfirm(false);setTodos("");setSteps([]);
          if(e.target.value)void run("history",folder,e.target.value);
          else{drafts.current.set(history.id??"",prompt);setPrompt(drafts.current.get("")??"");setHistory({...empty,sessions:history.sessions});}
        }}>
          <option value="">New agent session</option>
          {history.sessions.map(s=><option value={s.id} key={s.id}>{s.archived?"Archived · ":""}{s.title}{s.tag?" · "+s.tag:""}</option>)}
        </select>
        <button type="button" disabled={busy} onClick={()=>void run("history",folder,history.id)}>Refresh</button>
        {selected && <button type="button" disabled={busy} onClick={()=>{setConfirm(false);setLabels({title:selected.title.replace(/\s+/g," "),tag:selected.tag??"",archived:!!selected.archived});}}>Manage session</button>}
        {history.undo && !selected?.archived && <button type="button" disabled={busy} onClick={()=>setConfirm(true)}>Undo last edit</button>}
      </div>
      {labels && <fieldset disabled={busy} className="pa-row">
        <legend>Session details</legend>
        <label>Title<input value={labels.title} maxLength={120} onChange={e=>setLabels({...labels,title:e.target.value})}/></label>
        <label>Tag<input value={labels.tag} maxLength={40} onChange={e=>setLabels({...labels,tag:e.target.value})}/></label>
        <label><input type="checkbox" checked={labels.archived} onChange={e=>setLabels({...labels,archived:e.target.checked})}/>Archived</label>
        <button type="button" disabled={!labels.title.trim()} onClick={()=>void run("organize",folder,history.id)}>Save details</button>
        <button type="button" onClick={()=>setLabels(undefined)}>Cancel</button>
      </fieldset>}
      {!!selected?.archived && <p>Archived. Open Manage session and clear Archived to resume.</p>}
      {confirm && <div className="pa-prompt">Restore the previous contents of {history.undo}? A file created by this edit will be removed.
        <div className="pa-row"><button type="button" onClick={()=>setConfirm(false)}>Keep file</button>
        <button type="button" onClick={()=>void run("undo",folder,history.id)}>Restore</button></div></div>}
      {history.turns.map((t,i)=><div className="pa-turn" key={i}><strong>{t.prompt}</strong><Reply text={t.answer}/></div>)}
      {!!history.calls && <p>Last run · {history.calls} provider requests
        {history.usage && <> · {history.usage.input} input and {history.usage.output} output tokens
          {history.usage.cost!==undefined && <> · {history.usage.turns} turns · Estimated USD {history.usage.cost.toFixed(4)}</>}</>}</p>}
      <fieldset disabled={busy||disabled||!!selected?.archived}>
        <div className="pa-row">
          <select aria-label="Project permissions" value={readOnly?"read":"approve"} onChange={e=>setReadOnly(e.target.value==="read")}>
            <option value="read">Read only</option><option value="approve">Ask before actions</option></select>
          <label><input type="checkbox" checked={specialists} onChange={e=>setSpecialists(e.target.checked)}/> Specialists</label>
          <label><input type="checkbox" checked={structured} onChange={e=>setStructured(e.target.checked)}/> JSON report</label>
          {folder.native && <><select aria-label="Project reasoning effort" value={effort} onChange={e=>setEffort(e.target.value)}>
            <option value="">Default effort</option>{["low","medium","high"].map(v=><option key={v}>{v}</option>)}</select>
            <select aria-label="SDK budget" value={budget} onChange={e=>setBudget(e.target.value)}><option value="">SDK cost limit</option>
              {["0.25","1","5"].map(v=><option key={v} value={v}>${v}</option>)}</select></>}
        </div>
        <p>Up to 12 turns · 24 requests · 10 minutes. Specialists may use additional tokens. Session transcripts stay in your local Work history.</p>
        <details><summary>Project skill</summary>
          <label>Skill folder name<input type="text" maxLength={49} value={skill} onChange={e=>setSkill(e.target.value)} placeholder="code-review"/></label>
          <p>Load .claude/skills/NAME/SKILL.md as a text-only plugin. Ask the agent to use the skill by name.</p>
        </details>
        {!readOnly && <details><summary>Connect a remote tool server</summary>
          <label>Streamable HTTP MCP endpoint<input type="url" maxLength={1024} value={mcp} onChange={e=>setMcp(e.target.value)} placeholder="https://example.org/mcp"/></label>
          <p>Optional. Use an HTTPS endpoint without credentials or a query string. Approve discovery and individual tool calls separately.</p>
        </details>}
        <div className="task-composer">
          <textarea aria-label="Project request" placeholder="Trace a bug, review changes or use a project skill…" value={prompt} maxLength={4096} onChange={e=>setPrompt(e.target.value)}/>
          <button type="button" disabled={!prompt.trim()} onClick={()=>void run("send",folder,history.id)}>Run in project</button>
          {history.id && <button type="button" disabled={!prompt.trim()} title="Continue with the same context in a separate session. Files are shared." onClick={()=>void run("send",folder,history.id,true)}>Fork and run</button>}
        </div>
      </fieldset>
      {busy && <div className="pa-row"><span role="status">{status}</span><button type="button" onClick={()=>void respond(null,null)}>Stop</button></div>}
      {busy && runId && !approval && applied<4 && <div className="task-composer">
        <textarea aria-label="Update running task" disabled={queued} maxLength={800} value={direction} onChange={e=>setDirection(e.target.value)}
          placeholder="Redirect at the next tool or answer…"/>
        <button type="button" disabled={queued||!direction.trim()} onClick={()=>void steer()}>{queued?"Queued":"Send update"}</button>
      </div>}
      {!busy && direction && <button type="button" onClick={()=>{setPrompt(direction);setDirection("");}}>Use update as follow-up</button>}
      {!!steps.length && <details><summary>Agent activity</summary>{steps.map((s,i)=><div key={i}>{s}</div>)}</details>}
      {todos && <pre>{todos}</pre>}
      {preview && <pre aria-label="Partial response">{preview}</pre>}
      {approval && <div className="pa-prompt" ref={alert} tabIndex={-1}>
        <strong>{headings[approval.name]}</strong>
        {approval.name==="command" && <p>This runs with your Windows account permissions. It can change files outside this folder, use the network and start other processes. Stopping Work may leave those processes running.</p>}
        {approval.name==="fetch" && <p>The response will be shared with the model.</p>}
        {approval.name==="mcp" && <p>A remote tool may change external data. Check the endpoint and arguments. The response will be shared with the model.</p>}
        <pre>{approval.detail}</pre>
        {approval.name==="mcp" && <label>Optional MCP server token
          <input ref={bearer} type="password" autoComplete="off" maxLength={2048} spellCheck={false}/>
          <small>Only enter a token issued by this server. It will be sent to this endpoint for this operation only. Never enter your model key.</small>
        </label>}
        {approval.after!==undefined && <><b>Before</b><pre>{approval.before??"(new file)"}</pre><b>After</b><pre>{approval.after}</pre></>}
        {approval.name==="ask" && <textarea aria-label="Your reply" value={reply} onChange={e=>setReply(e.target.value)} maxLength={1024}/>}
        <div className="pa-row"><button type="button" onClick={()=>void respond(approval.id,null)}>Decline</button>
        <button type="button" disabled={approval.name==="ask" && !reply.trim()} onClick={()=>{
          const token=bearer.current?.value.trim();
          if(bearer.current)bearer.current.value="";
          void respond(approval.id,approval.name==="ask"?reply:approval.name==="mcp" && token?"bearer:"+token:"yes");
        }}>{approval.name==="ask"?"Reply":"Allow once"}</button></div>
      </div>}
    </>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
