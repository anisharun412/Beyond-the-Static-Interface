import {dirname,join,relative,isAbsolute,resolve} from "node:path";
import {readdirSync,readFileSync,lstatSync,realpathSync,writeFileSync,renameSync,unlinkSync} from "node:fs";
import {randomUUID} from "node:crypto";
import {execFile} from "node:child_process";
import {ranges,resolveEdits} from "./work-selection.mjs";
import {remoteTool} from "./remote-tools.mjs";

const blocked=/^(?:\.git|\.ssh|\.aws|\.azure|\.gnupg|\.env.*|\.npmrc|\.netrc|\.pypirc|node_modules|\.venv|target|credentials.*|secrets?.*|id_rsa.*|id_ed25519.*|.*\.(?:pem|key|pfx|db|sqlite3?|kdbx)|con|nul|aux|prn|com\d|lpt\d)$/i;
const valid=s=>typeof s==="string" && s.length>0 && s.length<=240 && !/[\x00-\x1f<>:"|?*\\\u202a-\u202e\u2066-\u2069]/.test(s);
const clean=s=>valid(s) && s!=="." && s!==".." && !/[. ]$/.test(s) && !blocked.test(s);
const result=(text,error=false)=>({text,error});
const reject=()=>result("Project tool declined, unavailable or outside its limits.",true);
const textFile=(path)=>{
  const stat=lstatSync(path);
  if(!stat.isFile() || stat.nlink!==1 || stat.size>256*1024)throw Error("Invalid file");
  const text=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(readFileSync(path));
  if(text.includes("\0"))throw Error("Binary file");
  return text;
};

export function projectTools({root,readOnly,signal,approve,checkpoint,run=runCommand,get=fetch,mcp,oauth}){
  if(resolve(root)!==realpathSync.native(root) || lstatSync(root).isSymbolicLink())throw Error("Project changed");
  function pathOf(name,create=false){
    if(root!==realpathSync.native(root) || lstatSync(root).isSymbolicLink())throw Error("Project changed");
    if(name===".")return root;
    if(!valid(name) || !name.split("/").every(clean))throw Error("Invalid path");
    const path=resolve(root,name);
    const rel=relative(root,path);
    if(!rel || isAbsolute(rel) || rel.startsWith(".."))throw Error("Outside project");
    let current=root;
    for(const part of name.split("/")){
      current=join(current,part);
      const info=lstatSync(current,{throwIfNoEntry:false});
      if(!info && create && current===path)return path;
      if(!info || info.isSymbolicLink() || realpathSync.native(current)!==current)throw Error("Ineligible path");
    }
    return path;
  }
  function list(path){
    return readdirSync(pathOf(path),{withFileTypes:true}).filter(d=>clean(d.name) && !d.isSymbolicLink() &&
      (d.isDirectory() || d.isFile())).slice(0,200).map(d=>d.name+(d.isDirectory()?"/":""));
  }
  function replace(name,before,after,recovery=false){
    if(!recovery)signal.throwIfAborted();
    const file=pathOf(name,true);
    if(before===null)writeFileSync(file,after,{flag:"wx"});
    else{
      if(textFile(file)!==before)throw Error("Changed during approval");
      if(after===null){unlinkSync(file);return;}
      const tmp=join(dirname(file),".dyui-"+randomUUID());
      writeFileSync(tmp,after,{flag:"wx"});
      try{renameSync(tmp,file);}catch(e){unlinkSync(tmp);throw e;}
    }
  }
  function current(path){
    const file=pathOf(path,true);
    return lstatSync(file,{throwIfNoEntry:false})?textFile(file):null;
  }
  // Preflight the entire set and recheck each destination just before writing.
  // If a later write fails, restore only files still equal to our own output.
  function apply(files,finish){
    for(const f of files)if(current(f.path)!==f.before)throw Error("changed");
    const done=[];
    try{
      for(const f of files){replace(f.path,f.before,f.after);done.push(f);}
      finish?.();
    }catch(error){
      let failed=false;
      for(const f of done.reverse()){
        try{replace(f.path,f.after,f.before,true);}catch{failed=true;}
      }
      throw Error(failed?"rollback":"changed",{cause:error});
    }
  }
  async function batch(edits,manual=false){
    if(readOnly || !Array.isArray(edits) || edits.length<1 || edits.length>8)throw Error("batch");
    const seen=new Set();
    let size=0;
    const files=edits.map(({path,old,text})=>{
      if(typeof path!=="string" || seen.has(path.toLowerCase()) || typeof text!=="string" ||
        text.includes("\0") || !text.isWellFormed())throw Error("batch");
      seen.add(path.toLowerCase());
      const before=current(path);
      if(manual && old!==before)throw Error("changed");
      if(!manual && (before===null?old!==null:typeof old!=="string" || !old ||
        before.indexOf(old)<0 || before.indexOf(old)!==before.lastIndexOf(old)))throw Error("batch");
      const after=manual || before===null?text:before.replace(old,()=>text);
      size+=(before?.length??0)+after.length;
      if(before===after || (before?.length??0)>16000 || after.length>16000 || size>96000 || !after.isWellFormed())throw Error("batch");
      return {path,before,after};
    });
    const hunks=files.map(ranges);
    const answer=await approve({name:"edit_files",detail:"Review "+files.length+" file changes",files,hunks});
    const selected=resolveEdits(files,hunks,answer);
    const path=selected.map(f=>f.path).join(", ");
    const save=checkpoint({path,files:selected});
    apply(selected,save);
    const omitted=files.filter(f=>!selected.some(s=>s.path===f.path && s.after===f.after));
    return manual?selected.map(({path,after})=>({path,after})):result("Saved together: "+path+(omitted.length?
      ". User declined "+omitted.map(f=>f.path).join(", ")+". Do not retry these changes.":""));
  }
  let pending=false;
  async function call(name,args){
    signal.throwIfAborted();
    const {path}=args;
    if(name==="list")return result(list(path).join("\n").slice(0,8192)||"Empty directory");
    if(name==="read"){
      const start=(args.line??1)-1;
      if(!Number.isSafeInteger(start) || start<0)return reject();
      const lines=textFile(pathOf(path)).split("\n");
      const slice=lines.slice(start,start+160).map((l,i)=>(start+i+1)+" "+l).join("\n");
      return result(slice.slice(0,12000)+(slice.length>12000||lines.length>start+160?"\n[partial file]":""));
    }
    if(name==="search"){
      if(!valid(args.query))return reject();
      const queue=["."],hits=[];
      let examined=0;
      while(queue.length && examined<500 && hits.length<40){
        const dir=queue.shift();
        for(const n of list(dir)){
          if(++examined>500 || hits.length>=40)break;
          const path=(dir==="."?"":dir+"/")+n;
          if(n.endsWith("/")){queue.push(path.slice(0,-1));continue;}
          let lines;
          try{lines=textFile(pathOf(path)).split("\n");}catch{continue;}
          const i=lines.findIndex(l=>l.includes(args.query));
          if(i>=0)hits.push(path+":"+(i+1)+" "+lines[i].slice(0,150));
        }
      }
      return result("Bounded search of up to 500 entries, first hit per file\n"+hits.join("\n").slice(0,10000));
    }
    if(name==="skill"){
      if(!args.name)return result(list(".claude/skills").filter(n=>n.endsWith("/")).join("\n")||"No skills");
      if(!/^[\w-]{1,64}$/.test(args.name))return reject();
      return result(textFile(pathOf(".claude/skills/"+args.name+"/SKILL.md")).slice(0,12000));
    }
    if(pending || (readOnly && name!=="ask"))return reject();
    pending=true;
    try{
      if(name==="edit_files")return await batch(args.edits);
      if(name==="mcp" && mcp)return await remoteTool(mcp,args,approve,signal,get,oauth);
      if(name==="ask" && typeof args.question==="string"){
        const reply=await approve({name,detail:args.question.slice(0,400)});
        return reply?.trim()?result(reply):reject();
      }
      if(name==="edit" || name==="write"){
        const file=pathOf(path,true);
        const before=lstatSync(file,{throwIfNoEntry:false})?textFile(file):null;
        if(typeof args.text!=="string" || args.text.includes("\0") || (before?.length??0)>16000)return reject();
        if(name==="edit" && (before===null || typeof args.old!=="string" || !args.old ||
          before.indexOf(args.old)<0 || before.indexOf(args.old)!==before.lastIndexOf(args.old)))return reject();
        const after=name==="write"?args.text:before.replace(args.old,()=>args.text);
        // Splitting a surrogate pair in an edit can invalidate an otherwise
        // well-formed replacement. Check the full text before requesting approval.
        if(after===before || after.length>16000 || !after.isWellFormed())return reject();
        const files=[{path,before,after}],hunks=files.map(ranges);
        const decision=await approve({name,detail:path,before,after,hunks});
        if(!decision)return reject();
        const selected=resolveEdits(files,hunks,decision)[0];
        const save=checkpoint(selected);
        apply([selected],save);
        return result("Saved "+path+(after!==selected.after?". User accepted only some changes. Do not retry omissions.":""));
      }
      if(name==="command" && typeof args.command==="string" && args.command.trim() &&
        args.command.length<=1024 && !/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(args.command)){
        if(!await approve({name,detail:args.command}))return reject();
        signal.throwIfAborted();
        return await run(pathOf("."),args.command,signal);
      }
      if(name==="fetch" && typeof args.url==="string" && args.url.length<=1024){
        const url=new URL(args.url);
        if(url.protocol!=="https:" || url.username || url.password || url.hash ||
          !await approve({name,detail:url.href}))return reject();
        const res=await get(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(15000)]),redirect:"error",credentials:"omit"});
        if(!res.ok || !/^(text\/|application\/json)/i.test(res.headers.get("content-type")??"")){
          await res.body?.cancel();return reject();
        }
        const chunks=[];
        let bytes=0;
        for await(const chunk of res.body){chunks.push(chunk);if((bytes+=chunk.length)>=16000)break;}
        return result(Buffer.concat(chunks).toString("utf8").slice(0,12000));
      }
      return reject();
    }finally{pending=false;}
  }
  return {
    allowed:name=>valid(name) && name.split("/").every(clean),
    save:edits=>batch(edits,true),
    // Local inspector reads never enter the model transcript. Reuse the
    // project tools' path, symlink and text checks for every navigation.
    inspect(path){
      const target=pathOf(path);
      if(!lstatSync(target).isDirectory()){
        const text=textFile(target);
        return {path,text:text.slice(0,64000),partial:text.length>64000};
      }
      const entries=readdirSync(target,{withFileTypes:true})
        .filter(d=>clean(d.name) && !d.isSymbolicLink() && (d.isFile() || d.isDirectory()))
        .map(d=>({name:d.name,directory:d.isDirectory()}))
        .sort((a,b)=>Number(b.directory)-Number(a.directory)||a.name.localeCompare(b.name));
      return {path,entries:entries.slice(0,500),partial:entries.length>500};
    },
    // Only selected by the user. Never mount folders from the project in the CLI.
    plugin(name){
      try{
        if(!/^[a-z][a-z0-9-]{0,38}$/.test(name) || name==="dyui")throw Error();
        const base=".claude/plugins/"+name;
        const manifest=JSON.parse(textFile(pathOf(base+"/.claude-plugin/plugin.json")));
        if(manifest.name!==name || Object.keys(manifest).some(k=>!["name","author","description","version","license","homepage","keywords","repository"].includes(k)))throw Error();
        const entries=list(base);
        if(entries.some(e=>![".claude-plugin/","commands/","skills/","agents/","README.md","LICENSE"].includes(e)))throw Error();
        const files=[];
        for(const kind of ["skills","commands","agents"]){
          if(!entries.includes(kind+"/"))continue;
          for(const file of list(base+"/"+kind)){
            const suffix=kind==="skills"?"/":".md";
            const id=file.slice(0,-suffix.length);
            if(!file.endsWith(suffix) || !/^[a-z][a-z0-9-]{0,38}$/.test(id) || files.length>=12 || files.some(f=>f.id===id))throw Error();
            const text=textFile(pathOf(base+"/"+kind+"/"+file+(kind==="skills"?"SKILL.md":"")));
            if(text.length>12000 || !text.trim() || /(^|\n)\s*!|!\s*\x60/.test(text))throw Error();
            files.push({kind,id,text});
          }
        }
        if(!files.length || JSON.stringify(files).length>36000)throw Error();
        return {name,files};
      }catch{throw Error("plugin");}
    },
    call:async(name,args)=>{try{return await call(name,args);}catch(e){
      if(e.message==="rollback")throw e;
      return reject();
    }},
    undo:({path,before,after,files},finish)=>apply(
      (files??[{path,before,after}]).map(f=>({path:f.path,before:f.after,after:f.before})),finish)
  };
}

// The user approves the complete command. This is a host action with normal
// account rights. Never inherit the provider key, SDK ticket or CLI settings.
function runCommand(cwd,command,signal){
  const {SystemRoot,TEMP,TMP}=process.env;
  const system=join(SystemRoot,"System32");
  return new Promise(resolve=>execFile(join(system,"WindowsPowerShell","v1.0","powershell.exe"),
    ["-NoProfile","-NonInteractive","-Command",command],
    {cwd,windowsHide:true,timeout:30000,signal,maxBuffer:64000,env:{SystemRoot,TEMP,TMP,PATH:system+";"+SystemRoot}},
    (e,out,err)=>resolve(result(((e?"Command failed":"Command succeeded")+"\n"+out+"\n"+err).slice(0,12000),!!e))));
}
