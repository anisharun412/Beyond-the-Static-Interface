import {useEffect,useRef} from "react";
import {Terminal} from "@xterm/xterm";
import {FitAddon} from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";

export type ConsolePort={ready?:()=>void;receive?:(bytes:Uint8Array)=>void;send?:(payload:object)=>void};

export default function WorkConsole({port}:{port:ConsolePort}){
  const holder=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const el=holder.current!;
    const term=new Terminal({fontFamily:"Consolas, monospace",fontSize:14,scrollback:2500,
      screenReaderMode:true,allowProposedApi:false,theme:{background:"#10172e",foreground:"#e7efff",cursor:"#6ff3ce"}});
    const fit=new FitAddon();
    term.loadAddon(fit);
    term.open(el);
    port.receive=bytes=>term.write(bytes);
    // Never delegate URI handling or clipboard access to programs.
    term.parser.registerOscHandler(52,()=>true);
    term.parser.registerOscHandler(8,()=>true);
    term.onData(data=>{
      let keys="";
      for(const c of data){
        if(keys.length>500){port.send?.({keys});keys="";}
        keys+=c;
      }
      if(keys)port.send?.({keys});
    });
    term.onResize(({cols,rows})=>port.send?.({cols,rows}));
    const observer=new ResizeObserver(()=>{if(el.clientWidth>60&&el.clientHeight>60)fit.fit();});
    observer.observe(el);
    port.ready=()=>{term.reset();fit.fit();port.send?.({cols:term.cols,rows:term.rows});term.focus();};
    fit.fit();term.focus();
    return ()=>{observer.disconnect();port.ready=undefined;port.receive=undefined;term.dispose();};
  },[port]);
  return <div ref={holder} className="wi-pty" aria-label="Interactive PowerShell"/>;
}
