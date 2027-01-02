#[path = "work_console.rs"]
mod console;
use crate::{
    host::{ChatAction, SceneHost},
    provider_config, transport,
};
use serde_json::{json, Value};
use std::{
    fs::OpenOptions,
    io::{BufRead, BufReader, Read, Write},
    os::windows::{fs::OpenOptionsExt, process::CommandExt},
    path::PathBuf,
    process::{Command, Stdio},
    sync::{mpsc, Mutex},
    time::{Duration, Instant},
};
use tauri::{ipc::Channel, Manager, WebviewWindow};

type Result<T> = std::result::Result<T, &'static str>;
struct Folder {
    view: String,
    project: Value,
    root: PathBuf,
    token: String,
}
struct Active {
    token: String,
    reply: mpsc::Sender<Value>,
}
pub struct Work {
    inspect: Mutex<()>,
    profile: PathBuf,
    folder: Mutex<Option<Folder>>,
    active: Mutex<Option<Active>>,
}
impl Work {
    pub fn new(profile: PathBuf) -> Self {
        Self {
            inspect: Mutex::new(()),
            profile,
            folder: Mutex::new(None),
            active: Mutex::new(None),
        }
    }
}
fn context(window: &WebviewWindow, view: &str) -> Result<(String, Value)> {
    if window.label() != "main" {
        return Err("Unavailable");
    }
    let state = window.state::<Mutex<SceneHost>>();
    let mut host = state.lock().map_err(|_| "Chat unavailable")?;
    host.check_view(view).map_err(|_| "Chat changed")?;
    if !host.provider_allowed().unwrap_or(false) {
        return Err("This project is offline. Allow model requests in Projects.");
    }
    let projects = host
        .chat_command(view, ChatAction::Projects)
        .map_err(|_| "Projects unavailable")?;
    Ok((host.session_id().to_owned(), projects["current"].clone()))
}

#[tauri::command]
pub async fn work_reference(window: WebviewWindow, view: String, query: String) -> Result<Value> {
    tauri::async_runtime::spawn_blocking(move || {
        let scope = context(&window, &view)?;
        if query.trim().chars().count() < 3 || query.encode_utf16().count() > 96
            || query.chars().any(char::is_control)
        {
            return Err("Enter a short public subject.");
        }
        let state = window.state::<Work>();
        let _lock = state.inspect.try_lock().map_err(|_| "Work is busy.")?;
        let dir = window.path().resource_dir().map_err(|_| "Resources unavailable")?.join("controller");
        let checks: Value = serde_json::from_str(include_str!(concat!(env!("OUT_DIR"),"/checksums.json")))
            .map_err(|_| "Invalid manifest")?;
        let mut files = Vec::new();
        for name in ["node.exe", "work-runner.mjs"] {
            let mut f = OpenOptions::new().read(true).share_mode(1).open(dir.join(name))
                .map_err(|_| "Missing Work resources")?;
            transport::verify_resource(&mut f, &checks[name]).map_err(|_| "Work resources changed")?;
            files.push(f);
        }
        // No model key, Work database, project path or shell argument.
        let mut child = Command::new(dir.join("node.exe")).env_clear()
            .env("SystemRoot", std::env::var_os("SystemRoot").ok_or("Windows unavailable")?)
            .current_dir(&dir).arg(dir.join("work-runner.mjs")).arg("--reference")
            .creation_flags(0x08000000).stdin(Stdio::piped()).stdout(Stdio::piped())
            .stderr(Stdio::null()).spawn().map_err(|_| "Research could not start")?;
        let mut out = child.stdout.take().ok_or("Missing research channel")?;
        let (tx, rx) = mpsc::channel();
        std::thread::spawn(move || {
            let mut bytes = Vec::new();
            if out.by_ref().take(16385).read_to_end(&mut bytes).is_ok() && bytes.len() <= 16384 {
                let _ = tx.send(bytes);
            }
        });
        let sent = writeln!(child.stdin.take().unwrap(), "{}", json!({"query":query})).is_ok();
        let reply = sent.then(|| rx.recv_timeout(Duration::from_secs(13)).ok()).flatten();
        if reply.is_none() { let _ = child.kill(); }
        let status = child.wait().map_err(|_| "Research ended unexpectedly")?;
        if context(&window,&view)? != scope { return Err("Project changed"); }
        let data: Value = serde_json::from_slice(&reply.ok_or("Lookup timed out")?)
            .map_err(|_| "Invalid search result")?;
        if !status.success() || !data["references"].is_array() {
            return Err("Lookup unavailable. Enter a public subject or use a manual source.");
        }
        Ok(data["references"].clone())
    }).await.map_err(|_| "Research unavailable")?
}

#[tauri::command]
pub async fn work_folder(window: WebviewWindow, view: String) -> Result<Value> {
    tauri::async_runtime::spawn_blocking(move||{
        let (_,project)=context(&window,&view)?;
        let state=window.state::<Work>();
        if state.active.lock().map_err(|_|"Busy")?.is_some(){return Err("Stop the current task first.");}
        let system=PathBuf::from(std::env::var_os("SystemRoot").ok_or("Windows unavailable")?);
        let out=Command::new(system.join(r"System32\WindowsPowerShell\v1.0\powershell.exe"))
            .args(["-NoProfile","-NonInteractive","-STA","-Command",r#"
Add-Type -AssemblyName System.Windows.Forms
$d = New-Object System.Windows.Forms.FolderBrowserDialog
$d.Description = 'DyUI Work can read files under this folder and send them to your configured provider. Choose a trusted project without secrets.'
$d.ShowNewFolderButton = $false
if ($d.ShowDialog() -eq 'OK') { [Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false); [Console]::Write($d.SelectedPath) }
"#]).creation_flags(0x08000000).output().map_err(|_|"Folder picker unavailable")?;
        if !out.status.success(){return Err("Windows could not select a folder");}
        if out.stdout.is_empty(){return Ok(Value::Null);}
        let selected=String::from_utf8(out.stdout).map_err(|_|"Invalid folder")?;
        let root=dunce::canonicalize(selected).map_err(|_|"Folder unavailable")?;
        if !root.is_dir() || root.parent().is_none() || root.starts_with(&system) ||
            root.starts_with(&state.profile) || state.profile.starts_with(&root) ||
            root.to_string_lossy().starts_with(r"\\"){return Err("Choose a local project directory outside Windows and the DyUI profile.");}
        if context(&window,&view)?.1!=project{return Err("Project changed");}
        let token=ulid::Ulid::generate().to_string();
        let provider=provider_config::load().ok_or("Connect a provider in Settings.")?;
        let info=json!({"token":token,"folder":root,"native":provider.route.is_none(),"model":provider.model});
        *state.folder.lock().map_err(|_|"Busy")?=Some(Folder{root,view,token,project});
        Ok(info)
    }).await.map_err(|_|"Picker failed")?
}

#[tauri::command]
pub fn work_reply(
    window: WebviewWindow,
    token: String,
    id: Option<String>,
    answer: Option<String>,
) -> Result<()> {
    if window.label() != "main" || answer.as_ref().is_some_and(|s| s.len() > 4096) {
        return Err("Invalid response");
    }
    let state = window.state::<Work>();
    let active = state.active.lock().map_err(|_| "Busy")?;
    let task = active
        .as_ref()
        .filter(|v| v.token == token)
        .ok_or("Task ended")?;
    task.reply
        .send(if let Some(id) = id {
            json!({"id":id,"answer":answer})
        } else {
            Value::Null
        })
        .map_err(|_| "Task ended")
}

#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
struct Labels {
    title: String,
    tag: String,
    archived: bool,
}

#[derive(serde::Deserialize,serde::Serialize)]
#[serde(deny_unknown_fields)]
struct TaskChange {
    action: String,
    title: Option<String>,
    id: Option<String>,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Request {
    edits: Option<Vec<FileEdit>>,
    task: Option<TaskChange>,
    action: String,
    id: Option<String>,
    prompt: Option<String>,
    path: Option<String>,
    read_only: bool,
    specialists: bool,
    structured: bool,
    effort: Option<String>,
    budget: Option<f64>,
    mcp: Option<String>,
    fork: bool,
    skill: Option<String>,
    plugin: Option<String>,
    collector: Option<String>,
    oauth: Option<String>,
    model: Option<String>,
    labels: Option<Labels>,
    search: Option<String>,
}
#[derive(serde::Deserialize,serde::Serialize)]
#[serde(deny_unknown_fields)]
struct FileEdit {
    path: String,
    old: Option<String>,
    text: String,
}
// Match textarea.maxLength and the native chat prompt contract. UTF-8
// byte lengths reject valid non-Latin prompts long before the UI limit.
fn valid_prompt(text: &str) -> bool {
    !text.trim().is_empty() && text.encode_utf16().count() <= 4096
}

#[test]
fn work_prompt_uses_the_composer_length_unit() {
    assert!(valid_prompt(&"图".repeat(4096)));
    assert!(valid_prompt(&"📐".repeat(2048)));
    assert!(!valid_prompt(&"📐".repeat(2049)));
    assert!(!valid_prompt(" \t "));
}

#[tauri::command]
pub async fn work_run(
    window: WebviewWindow,
    view: String,
    token: String,
    request: Request,
    events: Channel<Value>,
) -> Result<Value> {
    tauri::async_runtime::spawn_blocking(move||{
        let (chat,project)=context(&window,&view)?;
        let state=window.state::<Work>();
        let root=state.folder.lock().map_err(|_|"Busy")?.as_ref()
          .filter(|f|f.token==token && f.view==view && f.project==project).ok_or("Select a folder for this project.")?.root.clone();
        let inspect=matches!(request.action.as_str(),"inspect"|"review"|"git");
        if !matches!(request.action.as_str(),"history"|"send"|"undo"|"organize"|"connect"|"inspect"|"review"|"task"|"git"|"terminal"|"interactive"|"gitChange"|"save") ||
           matches!(request.action.as_str(),"save"|"terminal"|"gitChange"|"interactive") && request.read_only ||
           request.action=="gitChange" && (request.path.as_ref().is_none_or(|p|p.is_empty()||p.len()>1024) || request.prompt.as_ref().is_some_and(|p|p.len()>640)) ||
           (request.action=="save")!=request.edits.is_some() ||
           request.edits.as_ref().is_some_and(|files|files.is_empty() || files.len()>8 ||
             files.iter().any(|f|f.path.len()>960 || f.text.len()>64000 || f.old.as_ref().is_some_and(|s|s.len()>64000))) ||
           (request.action=="task")!=request.task.is_some() ||
           request.task.as_ref().is_some_and(|t|request.id.is_none() || t.title.as_ref().is_some_and(|s|s.len()>640) ||
             t.id.as_ref().is_some_and(|s|s.len()>36) || !matches!(t.action.as_str(),"add"|"toggle"|"remove")) ||
           inspect && request.path.as_ref().is_none_or(|p|p.is_empty() || p.len()>1024) ||
           request.action=="review" && request.id.is_none() ||
           request.action=="connect" && (request.mcp.is_none() || request.read_only || request.prompt.is_some()) ||
           (request.action=="organize")!=request.labels.is_some() ||
           request.labels.as_ref().is_some_and(|l|request.id.is_none() || l.title.trim().is_empty() || l.title.encode_utf16().count()>120 || l.tag.encode_utf16().count()>40) ||
           request.search.as_ref().is_some_and(|q|q.encode_utf16().count()>120) ||
           request.action=="send" && !request.prompt.as_deref().is_some_and(valid_prompt) ||
           request.id.as_ref().is_some_and(|id|id.len()!=36) ||
           request.effort.as_deref().is_some_and(|e|!matches!(e,"low"|"medium"|"high")) ||
           request.skill.as_ref().is_some_and(|s|s.len()>49) ||
           request.plugin.as_ref().is_some_and(|s|s.len()>39) ||
           request.collector.as_ref().is_some_and(|s|s.len()>1024 || request.read_only) ||
           request.oauth.as_ref().is_some_and(|s|s.len()>256 || request.mcp.is_none()) ||
           request.model.as_ref().is_some_and(|s|s.is_empty() || s.len()>160 || s.starts_with("sk-") || s.chars().any(char::is_control)) ||
           request.mcp.as_ref().is_some_and(|s|s.len()>1024 || request.read_only || !s.starts_with("https://")) ||
           request.budget.is_some_and(|b|!(0.01..=10.0).contains(&b)) {return Err("Invalid Work request.");}
        let (reply,input)=mpsc::channel();
        // A bounded read may run alongside the agent. It never owns the
        // approval channel and cannot displace the foreground task.
        let _reader=if inspect {Some(state.inspect.try_lock().map_err(|_|"A file is opening. Try again.")?)}else{None};
        if !inspect {
            let mut active=state.active.lock().map_err(|_|"Busy")?;
            if active.is_some(){return Err("Work is already running.");}
            *active=Some(Active{token:token.clone(),reply});
        }
        let result=(||{
            if request.action=="interactive" {
                if dunce::canonicalize(&root).ok().as_ref()!=Some(&root){return Err("Folder changed.");}
                return console::run(&root,input,events,||Ok(context(&window,&view)?.1==project));
            }
            let provider=provider_config::load().ok_or("Connect a provider in Settings.")?;
            let resources=window.path().resource_dir().map_err(|_|"Resources unavailable")?.join("controller");
            let checks:Value=serde_json::from_str(include_str!(concat!(env!("OUT_DIR"),"/checksums.json"))).map_err(|_|"Invalid manifest")?;
            let mut files=Vec::new();
            for name in ["node.exe","work-runner.mjs"]{
                let mut file=OpenOptions::new().read(true).share_mode(1).open(resources.join(name)).map_err(|_|"Missing Work resources")?;
                transport::verify_resource(&mut file,&checks[name]).map_err(|_|"Work resources changed")?;
                files.push(file);
            }
            let mut cmd=Command::new(resources.join("node.exe"));
            cmd.env_clear();
            for key in ["SystemRoot","LOCALAPPDATA","APPDATA","USERPROFILE","TEMP","TMP","ProgramFiles"]{
                if let Some(v)=std::env::var_os(key){cmd.env(key,v);}
            }
            if let Some(route)=provider.route{cmd.env("DYUI_PROVIDER_PROTOCOL",route.protocol).env("DYUI_PROVIDER_ENDPOINT",route.endpoint);}
            cmd.env("DYUI_AGENT_MODEL",provider.model);
            if request.action=="send"{cmd.env("DYUI_ANTHROPIC_API_KEY",provider.key);}
            let mut child=cmd.arg(resources.join("work-runner.mjs")).arg(std::env::current_exe().map_err(|_|"App missing")?).arg(resources)
              .creation_flags(0x08000000).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null()).spawn().map_err(|_|"Work could not start")?;
            let mut pipe=child.stdin.take().unwrap();
            let mut out=BufReader::new(child.stdout.take().unwrap());
            let (tx,rx)=mpsc::sync_channel(64);
            std::thread::spawn(move||loop{
                let mut line=Vec::new();
                if !matches!(out.by_ref().take(1048576).read_until(b'\n',&mut line),Ok(1..)) || !line.ends_with(b"\n"){break;}
                let Ok(frame)=serde_json::from_slice::<Value>(&line)else{break;};
                if tx.send(frame).is_err(){break;}
            });
            let labels=request.labels.map(|l|json!({"title":l.title,"tag":l.tag,"archived":l.archived}));
            let message=json!({"action":request.action,"edits":request.edits,"id":request.id,"prompt":request.prompt,"path":request.path,"task":request.task,
              "plugin":request.plugin,"collector":request.collector,"oauth":request.oauth,"model":request.model,
              "labels":labels,"search":request.search.unwrap_or_default(),
              "readOnly":request.read_only,"structured":request.structured,"specialists":request.specialists,
              "effort":request.effort,"budget":request.budget,"mcp":request.mcp,"skill":request.skill,"fork":request.fork,"chat":chat,"project":project,"root":root,
              "turn":ulid::Ulid::generate().to_string(),"file":state.profile.join("work.sqlite3")});
            let result=(||{
                writeln!(pipe,"{message}").map_err(|_|"Work unavailable")?;
                let started=Instant::now();
                let mut last=started;
                let mut approval=None;
                loop{
                    if started.elapsed()>Duration::from_secs(610){return Err("Work timed out.");}
                    if last.elapsed()>Duration::from_millis(400){
                        if context(&window,&view)?.1!=project{return Err("Project changed.");}
                        last=Instant::now();
                    }
                    if let Ok(reply)=input.try_recv(){
                        if reply.is_null(){return Err("Work cancelled.");}
                        if context(&window,&view)?.1!=project{return Err("Project changed.");}
                        if reply["id"].as_str().is_some_and(|id|id.starts_with("model:")){
                            if request.action!="send" || reply["id"]!=format!("model:{}",message["turn"].as_str().unwrap()) ||
                                !reply["answer"].as_str().is_some_and(|s| !s.trim().is_empty() && s.len()<=160 && !s.starts_with("sk-")){
                                return Err("Invalid model change.");
                            }
                        }else if reply["id"].as_str().is_some_and(|id|id.starts_with("steer:")){
                            if request.action!="send" || reply["id"]!=format!("steer:{}",message["turn"].as_str().unwrap()) ||
                                !reply["answer"].as_str().is_some_and(|s| !s.trim().is_empty() && s.encode_utf16().count()<=800){
                                return Err("Direction expired.");
                            }
                        }else if approval.take()!=Some(reply["id"].clone()){return Err("Approval expired.");}
                        writeln!(pipe,"{reply}").map_err(|_|"Approval expired.")?;
                    }
                    match rx.recv_timeout(Duration::from_millis(60)){
                        Ok(frame)=>match frame["type"].as_str(){
                            Some("result"|"error")=>{
                                if inspect && (context(&window,&view)?.1!=project ||
                                    !state.folder.lock().map_err(|_|"Busy")?.as_ref().is_some_and(|f|f.token==token)){
                                    return Err("Project changed.");
                                }
                                return Ok(frame);
                            },
                            Some("approval"|"activity"|"status")=>{
                                if frame["type"]=="approval"{approval=Some(frame["id"].clone());}
                                events.send(frame).map_err(|_|"Window closed")?;
                            }
                            _=>return Err("Invalid Work event"),
                        },
                        Err(mpsc::RecvTimeoutError::Timeout)=>continue,
                        _=>return Err("Work stopped before completion."),
                    }
                }
            })();
            drop(pipe);
            for _ in 0..30{
                if matches!(child.try_wait(),Ok(Some(_))){break;}
                std::thread::sleep(Duration::from_millis(50));
            }
            let _=child.kill();let _=child.wait();
            result
        })();
        if !inspect {*state.active.lock().map_err(|_|"Busy")?=None;}
        result
    }).await.map_err(|_|"Work could not complete")?
}
