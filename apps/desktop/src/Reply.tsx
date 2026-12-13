import { createElement, Fragment, memo, useEffect, useState, type ReactNode } from "react";
import { lexer, type MarkedToken, type Token } from "marked";

function CodeBlock({language,text}:{language?:string;text:string}) {
  const [status,setStatus]=useState("");
  useEffect(()=>{
    if(!status)return;
    const timer=setTimeout(()=>setStatus(""),2600);
    return ()=>clearTimeout(timer);
  },[status]);
  async function copy(){
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Copied");
    } catch {
      setStatus("Select code to copy");
    }
  }
  const label=language?.trim().split(/\s+/)[0]?.slice(0,32) || "Code";
  return <div className="reply-code">
    <div><span>{label}</span><button type="button" onClick={()=>void copy()} aria-live="polite">{status || "Copy code"}</button></div>
    <pre tabIndex={0} aria-label={label+" code"}><code>{text}</code></pre>
  </div>;
}

// Accept only built-in Markdown tokens. No model-controlled HTML, DOM props,
// navigation or resource requests are passed to the WebView.
function render(tokens:Token[],depth=0):ReactNode {
  if(depth>24)throw new Error("Deeply nested Markdown");
  const children=(parts:Token[])=>render(parts,depth+1);
  function node(t:MarkedToken):ReactNode {
    switch(t.type){
      case "space":case "def":return null;
      case "paragraph":return <p>{children(t.tokens)}</p>;
      case "heading":return createElement("h"+t.depth,null,children(t.tokens));
      case "strong":return <strong>{children(t.tokens)}</strong>;
      case "em":return <em>{children(t.tokens)}</em>;
      case "del":return <del>{children(t.tokens)}</del>;
      case "blockquote":return <blockquote>{children(t.tokens)}</blockquote>;
      case "list":{
        const items=t.items.map((item,i)=><li key={i} className={item.task?"reply-task":undefined}>
          {item.task && <input type="checkbox" checked={!!item.checked} disabled aria-label={item.checked?"Completed":"Incomplete"}/>}
          {children(item.tokens)}
        </li>);
        return t.ordered?<ol start={t.start===""?1:t.start}>{items}</ol>:<ul>{items}</ul>;
      }
      case "code":return <CodeBlock language={t.lang} text={t.text}/>;
      case "codespan":return <code>{t.text}</code>;
      case "hr":return <hr/>;
      case "br":return <br/>;
      case "table": {
        if(t.header.length*(1+t.rows.length)>2048)return <div className="reply-plain">{t.raw}</div>;
        return <div className="reply-table" role="region" tabIndex={0} aria-label="Response table"><table>
          <thead><tr>{t.header.map((cell,i)=><th key={i} scope="col" style={{textAlign:cell.align??"left"}}>{children(cell.tokens)}</th>)}</tr></thead>
          <tbody>{t.rows.map((row,i)=><tr key={i}>{row.map((cell,j)=>
            <td key={j} style={{textAlign:cell.align??"left"}}>{children(cell.tokens)}</td>)}</tr>)}</tbody>
        </table></div>;
      }
      case "link":return <span className="reply-link">{children(t.tokens)}
        {t.href!==t.text && /^https?:\/\//i.test(t.href) && <span> ({t.href})</span>}
      </span>;
      case "image":return t.text || "[Image]";
      case "escape":return t.text;
      case "text":return t.tokens?children(t.tokens):t.text;
      default:return t.raw;
    }
  }
  return tokens.map((token,i)=><Fragment key={i}>{node(token as MarkedToken)}</Fragment>);
}

export const Reply=memo(function Reply({text}:{text:string}){
  let body:ReactNode;
  try {
    body=text.length<=8192 ? render(lexer(text,{gfm:true,breaks:true})) : null;
  } catch {
    // Preserve a readable answer if a malformed or deeply nested reply fails.
    body=null;
  }
  return <div className="reply">{body ?? <div className="reply-plain">{text}</div>}</div>;
});
