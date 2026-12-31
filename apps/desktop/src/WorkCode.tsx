import {useLayoutEffect,useRef} from "react";
import {basicSetup} from "codemirror";
import {EditorState} from "@codemirror/state";
import {EditorView} from "@codemirror/view";
import {unifiedMergeView} from "@codemirror/merge";
import {javascript} from "@codemirror/lang-javascript";
import {css} from "@codemirror/lang-css";
import {json} from "@codemirror/lang-json";
import {html} from "@codemirror/lang-html";
import {markdown} from "@codemirror/lang-markdown";
import {rust} from "@codemirror/lang-rust";
import {python} from "@codemirror/lang-python";
import type {Draft} from "./WorkTools";
import {workStyleNonce} from "./workStyles";

function language(path:string){
  const ext=path.split(".").at(-1)?.toLowerCase()??"";
  if(/^[cm]?[jt]sx?$/.test(ext))return javascript({typescript:ext.includes("ts"),jsx:ext.endsWith("x")});
  const modes={css,json,html,md:markdown,rs:rust,py:python};
  return Object.hasOwn(modes,ext)?modes[ext as keyof typeof modes]():[];
}

export default function WorkCode({draft,disabled,onChange}:{draft:Draft;disabled:boolean;onChange:(value:string)=>void}){
  const root=useRef<HTMLDivElement>(null);
  const update=useRef(onChange);
  update.current=onChange;
  useLayoutEffect(()=>{
    const crlf=draft.old?.includes("\r\n");
    const view=new EditorView({
      parent:root.current!,
      doc:draft.text,
      extensions:[basicSetup,language(draft.path),EditorState.readOnly.of(disabled),
        EditorView.cspNonce.of(workStyleNonce()),
        EditorView.contentAttributes.of({"aria-label":"Edit "+draft.path,spellcheck:"false"}),
        EditorState.changeFilter.of(t=>!t.docChanged || (!disabled && t.newDoc.length+(crlf?t.newDoc.lines-1:0)<=16000)),
        EditorView.updateListener.of(v=>{
          if(v.docChanged)update.current(v.state.doc.sliceString(0,undefined,crlf?"\r\n":"\n"));
        }),
        unifiedMergeView({original:draft.old??"",highlightChanges:true,mergeControls:disabled?false:(type,act)=>{
          const button=document.createElement("button");
          button.type="button";
          if(type==="accept")button.hidden=true; // Only the broker can accept a change.
          else{button.title="Restore saved lines";button.textContent="Revert block";button.addEventListener("click",act);}
          return button;
        }})
      ]
    });
    return ()=>view.destroy();
  },[draft.path,draft.old,disabled]);
  return <div className="wi-source" ref={root}/>;
}
