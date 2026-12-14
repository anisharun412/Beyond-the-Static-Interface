import {useEffect,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import type {CsvDataRef} from "@ls/protocol";
import { workflowDwell } from "@ls/choreography";

interface Page { mode:"attachment"|"simulation";headers:string[]; rows:string[][]; offset:number; total:number; numericColumns:number[]; column:number|null;
  values:number[]; minimum:number; maximum:number; name:string; importedAt:number; ref:CsvDataRef }
export function CsvVisual({reference,view,revision,selected,interactive}:{
  reference:CsvDataRef;view:string;revision:number;selected?:string;interactive:boolean}) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [offset,setOffset]=useState(0), [column,setColumn]=useState<number|null>(null);
  const [page,setPage]=useState<Page>(), [error,setError]=useState(false);
  useEffect(()=>{
    let current=true;setPage(undefined);setError(false);
    invoke<Page>("scene_chat",{view,action:{type:"csv_page",revision,reference,offset,column}}).then(next=>{
      if(current && next.ref.snapshotId===reference.snapshotId)setPage(next);
    }).catch(()=>{if(current)setError(true);});
    return ()=>{current=false;};
  },[view,revision,reference.snapshotId,offset,column]);
  const replay = page?.mode==="simulation" &&
    page.headers.join(",") === "Actions step,Outcome,Job,Commit,Run ID,Job ID,Step number";
  function seek(index: number) {
    setStep(index);
    setOffset(Math.floor(index / 12) * 12);
  }
  useEffect(() => {
    if (!playing || !page || !replay || !interactive) return;
    const timer = setTimeout(() => {
      if (document.hidden || step + 1 >= page.total) setPlaying(false);
      else seek(step + 1);
    }, workflowDwell(page.rows[step-page.offset]?.[0]??""));
    return () => clearTimeout(timer);
  }, [step, playing, page, replay, interactive]);
  if(!page || page.offset !== offset || page.ref.snapshotId !== reference.snapshotId)return <p role="status">{error?"Could not verify this CSV snapshot.":"Reading CSV…"}</p>;
  if (replay) {
    const [name, outcome, job, sha, run, jobId, ordinal] = page.rows[step - offset];
    return <div className="csv-visual workflow">
      <p className="csv-meta">Simulated replay · {step + 1} of {page.total}</p>
      <section key={step} aria-live="polite">
        <p>{job} · Step {ordinal}</p>
        <button type="button" onClick={() => setPlaying(false)} data-region={"cell-" + step + "-1"} disabled={!interactive}
          aria-current={selected === "cell-" + step + "-1" || undefined}>
          <strong>{name}</strong> · {outcome}
        </button>
        <p>Run {run} · Job {jobId}<br/>Commit <code>{sha}</code></p>
      </section>
      <nav aria-label="Simulation controls" onClick={event => event.stopPropagation()}>
        <button type="button" disabled={!step} onClick={() => { setPlaying(false); seek(step - 1); }}>Previous step</button>
        {interactive && <button type="button" onClick={() => {
          if (step + 1 === page.total) seek(0);
          setPlaying(current => !current);
        }}>{playing ? "Pause simulation" : "Play simulation"}</button>}
        <button type="button" disabled={step + 1 >= page.total}
          onClick={() => { setPlaying(false); seek(step + 1); }}>Next step</button>
      </nav>
    </div>;
  }
  const extent = page.maximum - page.minimum || 1;
  const zero = -page.minimum / extent * 100;
  const stop=(event:{stopPropagation():void})=>event.stopPropagation();
  const mark=(kind:string,row:number,col:number)=>({ "data-region":kind+"-"+row+"-"+col,
    "aria-current":selected===kind+"-"+row+"-"+col || undefined, tabIndex:interactive?0:-1 });
  return <div className="csv-visual">
    <div className="csv-meta">Measured · {page.total} rows · {page.headers.length} columns · {new Date(page.importedAt).toLocaleDateString()}</div>
    {page.column === null ? <p>Chart unavailable. A measure needs a number in every row.</p> : <section aria-label="Bar chart"><label onClick={stop} onKeyUp={stop}>Measure <select aria-label="Chart measure" value={page.column}
      onChange={e=>setColumn(Number(e.target.value))}>{page.numericColumns.map(i=><option key={i} value={i}>{page.headers[i]} · {i+1}</option>)}</select></label>
      {page.values.map((value,i)=><button type="button" className="csv-bar" key={i} {...mark("bar",offset+i,page.column!)}
        aria-label={page.rows[i][0]+" · "+page.headers[page.column!]+" · "+page.rows[i][page.column!]}>
        <span>{page.rows[i][0]}</span>
        <span className="bar-track" aria-hidden="true">
          <i className="bar-zero" style={{left:zero+"%"}}/>
          <i className={value<0?"negative":"positive"} style={{
            left: (zero + Math.min(0,value)/extent*100)+"%", width: Math.abs(value)/extent*100+"%"
          }}/>
        </span>
        <b>{page.rows[i][page.column!]}</b>
      </button>)}</section>}
    <div className="csv-scroll"><table aria-label="CSV table"><thead><tr>{page.headers.map((h,i)=><th key={i}>{h}</th>)}</tr></thead>
    <tbody>{page.rows.map((row,i)=><tr key={i}>{row.map((value,c)=><td key={c}><button type="button" {...mark("cell",offset+i,c)}>{value || "∅"}</button></td>)}</tr>)}</tbody></table></div>
    {page.total>12 && <nav aria-label="CSV rows" onClick={stop} onKeyUp={stop}><button disabled={!offset} onClick={()=>setOffset(offset-12)}>Previous rows</button>
      <span>{offset+1}–{Math.min(page.total,offset+12)} of {page.total}</span><button disabled={offset+12>=page.total} onClick={()=>setOffset(offset+12)}>Next rows</button></nav>}
  </div>;
}
