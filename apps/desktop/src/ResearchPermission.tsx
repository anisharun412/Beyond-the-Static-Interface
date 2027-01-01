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
    <p>DyUI can look up the subject and plan the illustration. Only this phrase goes to English Wikipedia.</p>
    <blockquote>{subject}</blockquote>
    <p>DyUI selects a source automatically. Its revision link and a short excerpt go to your model and stay in this chat. The visual planner can make one additional model request.</p>
    <div className="pa-row">
      <button type="button" onClick={()=>choose(false)}>Continue without search</button>
      <button type="button" className="pa-primary" onClick={()=>choose(true)}>Allow this search</button>
    </div>
  </dialog>;
}
