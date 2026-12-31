import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {lstatSync,realpathSync} from "node:fs";
import {existsSync} from "node:fs";
import {join} from "node:path";

const execute=promisify(execFile);
const conflicts=new Set(["DD","AU","UD","UA","DU","AA","UU"]);

// Git status -z uses the destination first and an extra NUL field for
// rename/copy sources. A single path can have two different comparisons.
function changes(raw,allowed){
  const fields=raw.split("\0"),items=[];
  const branch=fields[0].slice(3);
  let hidden=0;
  for(let i=1;i<fields.length && fields[i];i++){
    const xy=fields[i].slice(0,2),path=fields[i].slice(3);
    const from=/[RC]/.test(xy)?fields[++i]:undefined;
    if(!allowed(path) || (from && !allowed(from))){hidden++;continue;}
    if(xy==="??")items.push({side:"Untracked",path,code:"?"});
    else if(conflicts.has(xy))items.push({side:"Conflicts",path,code:xy});
    else{
      if(xy[0]!==" ")items.push({side:"Staged",path,code:xy[0],from});
      if(xy[1]!==" ")items.push({side:"Unstaged",path,code:xy[1]});
    }
  }
  return {branch,items,hidden};
}

export async function gitReview(root,selector,project,signal,change){
  const dot=join(root,".git");
  if(!lstatSync(dot,{throwIfNoEntry:false})?.isDirectory() || realpathSync.native(dot)!==dot)throw Error("repository");
  const {SystemRoot,ProgramFiles}=process.env;
  const exe=process.platform==="win32"?join(ProgramFiles??"C:\\Program Files","Git","cmd","git.exe"):"/usr/bin/git";
  // Never search the project for a Git executable, follow a parent repository,
  // run diff drivers, contact remotes, or reuse the agent's environment.
  const git=async(...args)=>{
    const result=await execute(exe,["--no-pager","--no-optional-locks","--literal-pathspecs",
      "-c","core.fsmonitor=false","-c","core.hooksPath=NUL","-c","core.untrackedCache=false",
      "-c","color.ui=false","-c","core.quotePath=false",...args],{
      cwd:root,windowsHide:true,timeout:15000,maxBuffer:8388608,signal,
      env:{SystemRoot,GIT_DIR:dot,GIT_WORK_TREE:root,GIT_CONFIG_NOSYSTEM:"1",GIT_CONFIG_GLOBAL:process.platform==="win32"?"NUL":"/dev/null",
        GIT_NO_LAZY_FETCH:"1",GIT_TERMINAL_PROMPT:"0",GIT_ALLOW_PROTOCOL:"",GIT_PAGER:"",LC_ALL:"C"}
    });
    return result.stdout;
  };
  const keys=await git("config","--local","--no-includes","--name-only","--list");
  if(/^(?:filter\.|include(?:if)?\.|extensions\.worktreeconfig|core\.worktree)/im.test(keys))throw Error("gitconfig");
  if(change){
    const {approve,subject}=change;
    const commit=selector==="commit";
    const option=async (scope,key)=>{
      try{return (await git("config",...scope,"--no-includes","--get",key)).trim();}
      catch(e){if(e.code===1)return "";throw e;}
    };
    const snapshot=async()=>{
      const list=changes(await git("status","--porcelain=v1","--branch","-z","--untracked-files=all","--ignore-submodules=dirty","--renames"),project.allowed);
      const row=list.items.find(i=>i.side+":"+i.path===selector);
      const target=commit?list.items.filter(i=>i.side==="Staged"):row?[row]:[];
      if(!target.length || target.length>100 || target.some(i=>i.side==="Conflicts"))throw Error("changed");
      const head=await git("symbolic-ref","--quiet","HEAD");
      const refs=await git("for-each-ref","--format=%(refname) %(objectname)",head.trim());
      let action,preview,author=[];
      if(commit){
        if(!subject?.trim() || subject.length>160 || /[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(subject))throw Error("subject");
        if(["MERGE_HEAD","CHERRY_PICK_HEAD","REVERT_HEAD","rebase-merge","rebase-apply","sequencer"].some(f=>existsSync(join(dot,f))) ||
           list.items.some(i=>i.side==="Conflicts"))throw Error("gitpolicy");
        const staged=(await git("diff","--cached","--no-renames","--name-only","-z","--no-ext-diff","--no-textconv")).split("\0").filter(Boolean);
        if(staged.some(p=>!project.allowed(p)))throw Error("restricted");
        const globalFile=join(process.env.USERPROFILE??process.env.HOME??root,".gitconfig");
        const global=existsSync(globalFile)?["--file",globalFile]:null;
        const config=async k=>await option(["--local"],k)||(global?await option(global,k):"");
        if(await config("core.hooksPath") || /^(?:true|on|yes|1)$/i.test(await config("commit.gpgSign")) ||
          ["pre-commit","prepare-commit-msg","commit-msg","post-commit","reference-transaction"].some(f=>existsSync(join(dot,"hooks",f))))throw Error("gitpolicy");
        const name=await config("user.name"),email=await config("user.email");
        if(!name||!email||/[\r\n<>]/.test(name+email))throw Error("identity");
        author=["-c","user.name="+name,"-c","user.email="+email];
        action="Commit staged changes";
        preview=subject.trim()+"\n"+name+" <"+email+">\n\n"+await git("diff","--cached","--no-ext-diff","--no-textconv","--no-color","--full-index","--");
      }else{
        const patch=await gitReview(root,selector,project,signal);
        if(patch.partial||patch.patch.startsWith("Binary, restricted"))throw Error("gitlarge");
        if(row.side!=="Staged" && row.code!=="D")project.inspect(row.path);
        preview=patch.patch;
        action=row.side==="Staged"?"Unstage":"Stage";
      }
      if(preview.length>64000 || /^(?:Binary files |GIT binary patch)/m.test(preview))throw Error("gitlarge");
      return {head,refs,action,author,target,preview,index:await git("ls-files","--stage","-z")};
    };
    const plan=await snapshot();
    const detail=[plan.action+" · "+plan.head.trim().replace(/^refs\/heads\//,""),...plan.target.map(i=>i.path),plan.preview].join("\n");
    if(await approve({name:"git",detail})!==true)throw Error("declined");
    if(JSON.stringify(plan)!==JSON.stringify(await snapshot()))throw Error("changed");
    signal.throwIfAborted();
    const row=plan.target[0];
    if(commit){
      await git(...plan.author,"commit","-m",subject.trim());
      return {notice:"Committed "+(await git("rev-parse","--short","HEAD")).trim()};
    }
    if(row.side!=="Staged")await git("add","--",row.path);
    else if(!plan.refs.trim())await git("rm","--cached","--",row.path);
    else await git("restore","--staged","--",row.path,...(row.from?[row.from]:[]));
    return {notice:(row.side==="Staged"?"Unstaged ":"Staged ")+row.path};
  }
  const state=changes(await git("status","--porcelain=v1","--branch","-z","--untracked-files=all","--ignore-submodules=dirty","--renames"),project.allowed);
  if(!selector || selector.startsWith("page:")){
    const offset=Number(selector?.slice(5)??0);
    if(!Number.isSafeInteger(offset) || offset<0)throw Error("git");
    return {...state,total:state.items.length,items:state.items.slice(offset,offset+300)};
  }
  const row=state.items.find(item=>item.side+":"+item.path===selector);
  if(!row)throw Error("changed");
  if(row.side==="Untracked"){
    try{
      const {text,partial}=project.inspect(row.path);
      if(text===undefined)throw Error();
      return {patch:text.split("\n").map(l=>"+"+l).join("\n"),partial};
    }catch{return {patch:"Binary, restricted or too large to preview."};}
  }
  const patch=await git("diff","--no-ext-diff","--no-textconv","--no-color","--find-renames","--ignore-submodules=dirty",
    ...(row.side==="Staged"?["--cached"]:row.side==="Conflicts"?["--cc"]:[]),"--",row.path,...(row.from?[row.from]:[]));
  return {patch:patch.slice(0,120000)||"No textual difference available. Refresh the working tree.",partial:patch.length>120000};
}
