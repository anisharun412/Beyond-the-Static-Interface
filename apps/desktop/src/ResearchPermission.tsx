import {useEffect,useRef} from "react";

export function ResearchPermission({subject,choose}:{subject:string;choose:(search:boolean)=>void}){
  const modal=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog=modal.current!;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  return <dialog className="pa-dialog" ref={modal} aria-labelledby="reference-heading" onCancel={()=>choose(false)}>
    <strong id="reference-heading">Check a public reference?</strong>
    <p>DyUI can check English Wikipedia and Europe PMC for open-access research. Only this phrase goes to both services.</p>
    <blockquote>{subject}</blockquote>
    <p>Up to two sources and short excerpts go to your model and stay in this chat. Planning can use one additional model request.</p>
    <div className="pa-row">
      <button type="button" onClick={()=>choose(false)}>Continue without search</button>
      <button type="button" className="pa-primary" onClick={()=>choose(true)}>Allow this search</button>
    </div>
  </dialog>;
}
