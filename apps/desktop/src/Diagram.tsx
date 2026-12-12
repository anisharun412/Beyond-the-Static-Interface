import {useEffect,useRef,useState} from "react";
import {diagramRegions,type Diagram} from "@ls/catalog";
import {cachedDiagram,labelLine,renderDiagram,type Chart} from "./diagramEngine";
import "./diagram.css";

function useDiagram(code:string) {
  const [state,setState]=useState<{code:string;chart?:Chart;error?:string}>();
  useEffect(()=>{
    let active=true;
    const timer=setTimeout(()=>renderDiagram(code).then(
      chart=>{if(active)setState({code,chart});},
      err=>{if(active)setState({code,error:err.message});}
    ),cachedDiagram(code) ? 0 : 160);
    return ()=>{active=false;clearTimeout(timer);};
  },[code]);
  return state?.code===code ? state : undefined;
}

export function TechnicalDiagram({diagram,focus,interactive,selected}:{
  diagram:Diagram;focus:boolean;interactive:boolean;selected?:string;
}){
  const {title,code}=diagram;
  const result=useDiagram(code);
  const chart=result?.chart;
  const [source,setSource]=useState(false);
  const [zoom,setZoom]=useState(1);
  const art=useRef<HTMLSpanElement>(null);
  const [size,setSize]=useState({w:0,h:0});
  useEffect(()=>{
    if(!art.current)return;
    const observer=new ResizeObserver(([entry])=>setSize({w:entry.contentRect.width,h:entry.contentRect.height}));
    observer.observe(art.current);
    return ()=>observer.disconnect();
  },[]);
  const ratio=chart ? Math.max(0,Math.min((size.w-2)/chart.width,(size.h-2)/chart.height,2))*zoom : 1;
  const lines=diagramRegions(diagram).slice(1);
  const actions=focus && interactive;
  return <span className="technical" data-format={code.trim().split(/\s/)[0]}>
    <span className="tech-header">
      <strong data-region="diagram-title" aria-current={selected==="diagram-title" || undefined}>{title}</strong>
      {focus && <span className="tech-tools" onPointerUp={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
        {!source && chart && <>
          <button type="button" disabled={zoom<=1} aria-label="Zoom out" onClick={()=>setZoom(Math.max(1,zoom/1.5))}>−</button>
          <button type="button" onClick={()=>setZoom(1)} aria-label="Fit diagram">{zoom===1?"Fit":Math.round(zoom*100)+"%"}</button>
          <button type="button" disabled={zoom>=8} aria-label="Zoom in" onClick={()=>setZoom(Math.min(8,zoom*1.5))}>+</button>
        </>}
        <button type="button" onClick={()=>setSource(!source)}>{source?"Diagram":"Source"}</button>
      </span>}
    </span>
    <span ref={art} className="tech-viewport" data-fit={!source && chart && zoom===1 || undefined}>
      {result?.error && <span role="alert">{result.error}</span>}
      {(source || result?.error) ? <span className="tech-code">
        {lines.map(({text,id})=><span key={id} data-region={id} role={actions?"button":undefined} onKeyDown={e=>{if(actions && e.key===" "){e.preventDefault();e.currentTarget.click();}}}
          tabIndex={actions?0:undefined} aria-current={selected===id || undefined}>{text}</span>)}
      </span> : chart ? <span className="tech-image" style={{width:chart.width*ratio,height:chart.height*ratio}}>
        <img className="diagram-base" src={chart.url} alt={title} draggable={false}/>
        {chart.actors.map(({x,y,w,h},i)=><span key={i} aria-hidden="true" className="diagram-actor" style={{
          left:x*100+"%",top:y*100+"%",width:w*100+"%",height:h*100+"%",
          "--arrival":i/Math.max(1,chart.actors.length-1)*.45,
          backgroundImage:`url("${chart.url}")`,backgroundSize:`${chart.width*ratio}px ${chart.height*ratio}px`,
          backgroundPosition:`${-x*chart.width*ratio}px ${-y*chart.height*ratio}px`,
        } as React.CSSProperties}/>)}
        {actions && chart.labels.map(({text,x,y,w,h},i)=>{
          const line=labelLine(code,text);
          if(line===undefined)return null;
          const id="source-"+line;
          return <button type="button" key={i} className="diagram-hit" data-region={id} aria-label={text}
            title={text} aria-current={selected===id || undefined}
            style={{left:x*100+"%",top:y*100+"%",width:w*100+"%",height:h*100+"%"}}/>;
        })}
      </span> : <span role="status">Drawing diagram…</span>}
    </span>
  </span>;
}

const examples=[
  {title:"Order data model",code:`erDiagram
  CUSTOMER ||--o{ PURCHASE : places
  PURCHASE ||--|{ LINE_ITEM : contains
  PRODUCT ||--o{ LINE_ITEM : appears_in
  CUSTOMER {
    int customer_id PK
    string email
  }
  PURCHASE {
    int purchase_id PK
    int customer_id FK
    date placed_at
  }
  LINE_ITEM {
    int purchase_id PK, FK
    int product_id PK, FK
    int quantity
  }
  PRODUCT {
    int product_id PK
    string name
  }`},
  {title:"Service architecture",code:`architecture-beta
  group app(cloud)[Application]
  service client(internet)[Browser]
  service api(server)[API] in app
  service db(database)[Orders] in app
  service disk(disk)[Backups] in app
  client:R --> L:api
  api:R --> L:db
  db:B --> T:disk`},
  {title:"Review workflow",code:`flowchart LR
  A[Open pull request] --> B{Tests pass?}
  B -->|No| C[Fix failure]
  C --> B
  B -->|Yes| D[Request review]
  D --> E[Merge]`},
  {title:"Request sequence",code:`sequenceDiagram
  participant Browser
  participant API
  participant Database
  Browser->>API: Request order
  API->>Database: Find purchase
  Database-->>API: Order details
  API-->>Browser: Show confirmation`},
];

export function DiagramEditor({initial,close,save,saving,error}:{saving:boolean;error:string;initial?:Diagram;close:()=>void;save:(d:Diagram)=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [draft,setDraft]=useState(initial ?? examples[0]);
  const result=useDiagram(draft.code);
  useEffect(()=>{dialog.current?.showModal();},[]);
  return <dialog className="diagram-editor" ref={dialog} onCancel={close} aria-label="Mermaid diagram">
    <header><h2>Mermaid diagram</h2><button type="button" onClick={close}>Cancel</button></header>
    <div className="tech-examples">{examples.map(d=><button type="button" key={d.title}
      onClick={()=>setDraft(d)}>{d.title}</button>)}</div>
    <label>Diagram title<input value={draft.title} maxLength={80}
      onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
    <div className="diagram-draft">
      <textarea autoFocus aria-label="Mermaid source" spellCheck={false} maxLength={8192}
        value={draft.code} onChange={e=>setDraft({...draft,code:e.target.value.replace(/\r\n?/g,"\n")})}/>
      {result?.chart ? <img src={result.chart.url} alt="Diagram preview"/> :
        <p role={result?.error?"alert":"status"}>{result?.error ?? "Checking diagram…"}</p>}
    </div>
    {error && <span role="alert">{error}</span>}
    <footer>Local preview <button type="button" disabled={saving || !result?.chart || !draft.title.trim()}
      onClick={()=>save({title:draft.title.trim(),code:draft.code})}>{initial?"Save changes":"Add to scene"}</button></footer>
  </dialog>;
}
