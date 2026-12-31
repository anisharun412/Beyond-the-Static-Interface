import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {lstatSync,realpathSync} from "node:fs";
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

export async function gitReview(root,selector,project,signal){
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
