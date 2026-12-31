import {spawn,execFile} from "node:child_process";
import {randomUUID} from "node:crypto";
import {join} from "node:path";

// One PowerShell process per explicitly opened terminal. Only the local user
// can answer its single-use prompts. No model, transcript or provider env.
export async function terminal(root,ask,output,signal){
  const {SystemRoot,TEMP,TMP,ProgramFiles,USERPROFILE}=process.env;
  const system=join(SystemRoot,"System32"),programs=ProgramFiles??"C:\\Program Files";
  const marker=randomUUID();
  const wrapper=[
    "[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)",
    "$OutputEncoding = [Console]::OutputEncoding",
    "while ($null -ne ($dyuiInput = [Console]::ReadLine())) {",
    "  $global:LASTEXITCODE = 0",
    "  try {",
    "    . ([scriptblock]::Create([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($dyuiInput)))) 2>&1 | Out-Host",
    "    $dyuiOK = $?",
    "  } catch { $dyuiOK=$false; Write-Output $_.Exception.Message }",
    "  $dyuiCode = if ($LASTEXITCODE) { $LASTEXITCODE } elseif (!$dyuiOK) { 1 } else { 0 }",
    "  [Console]::WriteLine('"+marker+"' + ($dyuiCode.ToString()) + ' ' + $PWD.Path)",
    "}"
  ].join("\n");
  const shell=spawn(join(system,"WindowsPowerShell","v1.0","powershell.exe"),
    ["-NoLogo","-NoProfile","-NonInteractive","-OutputFormat","Text","-Command",wrapper],
    {cwd:root,windowsHide:true,env:{SystemRoot,TEMP,TMP,USERPROFILE,ProgramFiles:programs,ComSpec:join(system,"cmd.exe"),
      PATH:[system,SystemRoot,join(programs,"Git","cmd"),join(programs,"nodejs"),join(system,"WindowsPowerShell","v1.0")].join(";")}});
  const ended=new Promise(resolve=>{
    shell.once("close",()=>resolve(null));shell.once("error",()=>resolve(null));shell.stdin.on("error",()=>resolve(null));
  });
  let completion,bytes=0;
  const send=text=>{
    if(bytes>=128000)return;
    const piece=text.slice(0,128000-bytes);
    bytes+=piece.length;
    output(piece+(bytes===128000?"\n[Output truncated]\n":""));
  };
  // Stream even output without newlines. Retain only a possible split marker
  // or its unfinished status line, never an entire command's output.
  let pending="";
  shell.stdout.setEncoding("utf8").on("data",chunk=>{
    pending+=chunk;
    const index=pending.indexOf(marker);
    if(index<0){
      let keep=Math.min(marker.length-1,pending.length);
      while(keep && !pending.endsWith(marker.slice(0,keep)))keep--;
      const end=pending.length-keep;
      if(end)send(pending.slice(0,end));
      pending=pending.slice(end);
      return;
    }
    if(index)send(pending.slice(0,index));
    pending=pending.slice(index);
    const end=pending.indexOf("\n");
    if(end<0){
      if(pending.length>65536)completion?.resolve(null);
      return;
    }
    completion?.resolve(pending.slice(marker.length,end).trimEnd());
    pending=pending.slice(end+1);
  });
  shell.stderr.setEncoding("utf8").on("data",send);
  const stop=()=>{
    if(shell.pid && shell.exitCode===null){
      execFile(join(system,"taskkill.exe"),["/T","/F","/PID",String(shell.pid)],{windowsHide:true,timeout:1200},()=>shell.kill());
    }
  };
  signal.addEventListener("abort",stop,{once:true});
  try{
    let cwd=root;
    while(!signal.aborted){
      const command=await Promise.race([ask({name:"terminal",detail:cwd}),ended]);
      if(!command || signal.aborted)return;
      if(typeof command!=="string" || !command.trim() || Buffer.byteLength(command)>4096 ||
        /[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(command))throw Error("terminal");
      bytes=0;completion=Promise.withResolvers();
      shell.stdin.write(Buffer.from(command).toString("base64")+"\n");
      const timer=setTimeout(stop,120000);
      const result=await Promise.race([completion.promise,ended]);
      clearTimeout(timer);
      if(!result)throw Error("terminal");
      const space=result.indexOf(" ");
      output("[exit "+result.slice(0,space)+"]\n");
      cwd=result.slice(space+1);
    }
  }finally{
    signal.removeEventListener("abort",stop);
    shell.stdin.end();
    if(!signal.aborted && shell.exitCode===null)shell.kill();
    await ended;
  }
}
