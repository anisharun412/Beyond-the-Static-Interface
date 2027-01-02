import {invoke} from "@tauri-apps/api/core";
import {useState} from "react";
import {visualBrief} from "@ls/protocol";

type Source={title:string;url:string;extract:string};

export function ReferenceResearch({view,onDraft}:{view:string;onDraft?:(text:string)=>void}){
  const [subject,setSubject]=useState("");
  const [results,setResults]=useState<Source[]>([]);
  const [searching,setSearching]=useState(false);
  const [remaining,setRemaining]=useState(2);
  const [notice,setNotice]=useState("");
  const [source,setSource]=useState("");
  const [note,setNote]=useState("");
  const [question,setQuestion]=useState("");
  const draft=visualBrief(question,source,note);
  async function search(){
    if(searching || !remaining)return;
    setSearching(true);setNotice("");setResults([]);setRemaining(n=>n-1);
    try{
      const list=await invoke<Source[]>("work_reference",{view,query:subject.trim()});
      setResults(list);
      setNotice(list.length?"Choose a source and describe the relevant detail.":"No results. Try another term or enter a source below.");
    }catch{setNotice("Search failed. Use a short public subject or supply your own source.");}
    finally{setSearching(false);}
  }
  return <div className="pa-research">
    <p>Use your own source or send this phrase to English Wikipedia and Europe PMC. Keep private details out.</p>
    <label>Public subject<input maxLength={96} disabled={searching} placeholder="Optical fiber" value={subject} onChange={e=>setSubject(e.target.value)}/></label>
    <button type="button" onClick={()=>void search()} disabled={searching||!remaining||subject.trim().length<3}>Search public sources</button>
    <small role="status">{searching?"Searching…":notice} {!remaining&&!searching?"Search limit reached for this panel.":""}</small>
    {results.map(s=><details key={s.url}>
      <summary>{s.title}</summary>
      <p>{s.extract}</p><small>{s.url.startsWith("https://europepmc.org/")?"Europe PMC · Article abstract":"Wikipedia contributors · CC BY-SA"} · {s.url}</small>
      <button type="button" onClick={()=>setSource(s.title+" "+s.url)}>Use {s.title}</button>
    </details>)}
    <label>Source<input maxLength={200} placeholder="Source name or public URL" value={source} onChange={e=>setSource(e.target.value)}/></label>
    <label>Observation<input maxLength={300} value={note} placeholder="What shape, connection or motion matters?" onChange={e=>setNote(e.target.value)}/></label>
    <label>Visual question<textarea className="wi-brief" maxLength={3500} value={question} onChange={e=>setQuestion(e.target.value)}/></label>
    <p>Chat saves these three fields as an editable draft. Send shares them with your model. Source links are never fetched by Chat.</p>
    <button className="pa-primary" type="button" disabled={!draft||!onDraft||searching} onClick={()=>onDraft?.(draft)}>Move to Chat draft</button>
  </div>;
}
