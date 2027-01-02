import {createRoot} from "react-dom/client";
import {useRef,useState} from "react";
import {conditions} from "./interruption.ts";
import {demonstration} from "./pilot-example.mjs";
import {report,validateRecord} from "./pilot-report.mjs";
import "./results.css";

const labels={replace:"Replacement",instant:"Retained instant",motion:"Retained motion"};
const groups={standard:"Standard motion",standardWithoutExtraPauses:"Standard without extra pauses",reduced:"Reduced motion"};
const metrics=["prediction","tracking","recall"];
const seconds=x=>x===null?"—":(x/1000).toFixed(2)+" s";
const points=x=>x===null?"—":(x>0?"+":"")+(100*x).toFixed(1)+" pp";

function Results({data,demo}){
  const [view,select]=useState("standard");
  const g=data[view],delta=g.meanWithinSessionAccuracyDifference.motionMinusInstant;
  const flags=conditions.reduce((sum,c)=>sum+g.arms[c].flagged,0);
  const counts=g.predictionDirection;
  const repeats=data.allocations.flatMap((count,i)=>count>1?[i]:[]);
  function download(){
    const aggregate={source:demo?"synthetic-example":"local-import",...data};
    const url=URL.createObjectURL(new Blob([JSON.stringify(aggregate,null,2)],{type:"application/json"}));
    const link=document.createElement("a");link.href=url;
    link.download="dyui-summary-"+(demo?"demo":"local")+".json";link.click();
    setTimeout(()=>URL.revokeObjectURL(url),3000);
  }
  return <>
    <div className="toolbar"><b>{demo?"Synthetic example":"Local files"} · {data.sessions} {data.sessions===1?"session":"sessions"}</b>
      <button onClick={download}>Save aggregate JSON</button></div>
    {demo && <p className="warn">Invented responses for practice. No participant results are shown.</p>}
    <p>{data.allocations.filter(Boolean).length} of 36 sequences represented across all files. {repeats.length?
      "Check repeated sequences against your block log before interpreting results. Repeats occur at "+repeats.join(", ")+".":"No repeated sequence."}</p>
    <nav aria-label="Session groups">{Object.entries(groups).map(([k,label])=>
      <button key={k} aria-pressed={view===k} onClick={()=>select(k)}>{label} ({data[k].sessions})</button>)}</nav>
    {view==="reduced" && <p className="warn">Motion was suppressed. Labels refer to the assigned conditions. Keep these sessions separate.</p>}
    {!g.sessions?<p role="status">No sessions in this group.</p>:<>
      <section>
        <h2>{view==="reduced"?"Assigned conditions":"Prediction after interruption"}</h2>
        {view!=="reduced" && <p><strong>{points(delta.prediction)}</strong> for motion minus instant, averaged across {g.sessions} {g.sessions===1?"session":"sessions"}.
          {" "}Prediction accuracy was higher in {counts.higher}, equal in {counts.same} and lower in {counts.lower}.</p>}
        {conditions.map(k=>{
          const a=g.arms[k];
          return <div className="bar" key={k}><span>{labels[k]}</span>
            <div><i style={{width:a.accuracy.prediction*100+"%"}}/></div>
            <b>{a.correct.prediction}/{a.trials} · {(100*a.accuracy.prediction).toFixed(1)}%</b></div>;
        })}
        <p>Each session contributes two trials per condition. The unit of comparison is a session. These figures are descriptive. A positive difference alone does not establish a benefit.</p>
      </section>
      <h2>Accuracy and perceived ease</h2>
      <div className="scroll"><table><thead><tr><th>Condition</th><th>Prediction</th><th>Tracking</th><th>Recall</th><th>Ease / 5</th><th>Flagged trials</th></tr></thead>
        <tbody>{conditions.map(k=>{const a=g.arms[k];return <tr key={k}><th>{labels[k]}</th>
          {metrics.map(m=><td key={m}>{a.correct[m]} / {a.trials}</td>)}<td>{a.medianEase}</td><td>{a.flagged}</td></tr>;})}</tbody></table></div>
      <p>Prediction and recall have two choices each. Tracking has six. Ease is the median rating. {flags} {flags===1?"trial":"trials"} had a manual pause or a hidden page. Compare the unflagged-session group to see how sensitive results are to those interruptions.</p>
      <h2>Median times</h2>
      <div className="scroll"><table><thead><tr><th>Condition</th><th>Predict</th><th>Track</th><th>Recall</th><th>Recall delay</th><th>Interruption</th><th>Exposure</th><th>Motion onset</th></tr></thead>
        <tbody>{conditions.map(k=>{const a=g.arms[k];return <tr key={k}><th>{labels[k]}</th>
          {metrics.map(m=><td key={m}>{seconds(a.medianResponseMs[m])}</td>)}
          <td>{seconds(a.medianRecallDelayMs)}</td><td>{seconds(a.medianInterruptionMs)}</td><td>{seconds(a.medianExposureMs)}</td><td>{seconds(a.medianFirstMotionMs)}</td></tr>;})}</tbody></table></div>
      <p>Times are pooled by trial. A dash means no sampled motion. The aggregate JSON contains all three groups and all paired accuracy contrasts as proportions. Multiply by 100 for percentage points (pp).</p>
    </>}
  </>;
}

function App(){
  const [state,set]=useState({});
  const latest=useRef(0);
  function show(s){latest.current++;set(s);}
  async function load(files){
    const turn=++latest.current;
    set({loading:true});
    const batch=[],seen=new Map();
    try{
      for(const [i,file] of files.entries()){
        if(turn!==latest.current)return;
        let record;
        try{
          if(file.size>65536)throw Error();
          record=validateRecord(JSON.parse(await file.text()));
        }catch{throw Error("File "+(i+1)+" is unreadable or fails the pilot checks. Select only complete original exports.");}
        const key=JSON.stringify(record);
        if(seen.has(key))throw Error("Files "+seen.get(key)+" and "+(i+1)+" contain identical responses. Verify which copy to keep.");
        seen.set(key,i+1);batch.push(record);
      }
      if(turn===latest.current)set({data:report(batch)});
    }catch(e){if(turn===latest.current)set({error:e.message});}
  }
  return <main><div className="brand">DyUI / Researcher workspace</div>
    <h1>Interruption pilot results</h1>
    <p>Choose the complete set of consented response files each time. A new selection replaces the previous batch. Files stay on this device. Identical records and incomplete sessions stop the entire import.</p>
    <div className="toolbar">
      <label className="import">Choose JSON files<input type="file" accept=".json" multiple onChange={e=>{
        const files=Array.from(e.target.files);e.target.value="";if(files.length)void load(files);
      }}/></label>
      <button onClick={()=>show({demo:true,data:demonstration()})}>Explore synthetic example</button>
      <button onClick={()=>show({})}>Clear results</button>
    </div>
    {state.loading && <p role="status">Checking files…</p>}
    {state.error && <p role="alert">{state.error} No results were calculated.</p>}
    {state.data?<Results key={latest.current} {...state}/>:<section>
      <h2>Before you analyze</h2>
      <ol><li>Reconcile one file per completed, consented session with the allocation log. Exclude withdrawn sessions and practice runs.</li>
        <li>Review sequence coverage and separate reduced motion. Check whether the prediction difference changes when flagged sessions are omitted.</li>
        <li>Report denominators, timing and limitations. Keep aggregate downloads private, especially for small groups.</li></ol>
    </section>}
  </main>;
}
createRoot(document.getElementById("pilot")).render(<App/>);
