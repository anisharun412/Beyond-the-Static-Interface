//! Private launcher used by the trusted turn coordinator. Each peer has its own
//! one-process job and the same freshly allocated, zero-capability package SID.
use crate::{
    agent_process::{Runtime, Worker},
    host::{Error, Result},
};
use serde_json::{json, Value};
use std::{
    io::{self, BufRead, BufReader, Read, Write},
    os::windows::io::{AsRawHandle, OwnedHandle},
    path::Path,
};
use windows_sys::Win32::System::Threading::{GetExitCodeProcess, WaitForSingleObject};

const LIMIT: usize = 2 * 1024 * 1024;
fn line(reader: &mut impl BufRead) -> io::Result<Option<String>> {
    let mut text = String::new();
    if reader.take(LIMIT as u64 + 1).read_line(&mut text)? == 0 {
        return Ok(None);
    }
    if text.len() > LIMIT || !text.ends_with('\n') {
        return Err(io::ErrorKind::InvalidData.into());
    }
    text.pop();
    Ok(Some(text))
}
fn emit(event: Value) -> io::Result<()> {
    let mut out = io::stdout().lock();
    serde_json::to_writer(&mut out, &event)?;
    out.write_all(b"\n")?;
    out.flush()
}
struct Peer {
    job: Option<OwnedHandle>,
    output: Option<std::thread::JoinHandle<()>>,
    input: Option<io::PipeWriter>,
}
impl Peer {
    fn attach(worker: Worker, peer: &'static str) -> Self {
        let Worker {
            job,
            process,
            send,
            receive,
        } = worker;
        let output = std::thread::spawn(move || {
            let mut stdout = BufReader::new(receive);
            loop {
                match line(&mut stdout) {
                    Ok(Some(text)) => {
                        if emit(json!({"peer":peer,"text":text})).is_err() {
                            return;
                        }
                    }
                    Ok(None) => break,
                    Err(_) => {
                        let _ = emit(json!({"peer":peer,"error":true}));
                        return;
                    }
                }
            }
            let mut code = 1;
            unsafe {
                WaitForSingleObject(process.as_raw_handle(), 1000);
                GetExitCodeProcess(process.as_raw_handle(), &mut code);
            }
            let _ = emit(json!({"peer":peer,"exit":code}));
        });
        Self {
            job: Some(job),
            output: Some(output),
            input: Some(send),
        }
    }
    fn write(&mut self, text: &str) -> Result<()> {
        self.input
            .as_mut()
            .ok_or(Error::Protocol)?
            .write_all(text.as_bytes())?;
        Ok(())
    }
}

impl Drop for Peer {
    fn drop(&mut self) {
        self.input.take();
        self.job.take();
        if let Some(output) = self.output.take() {
            let _ = output.join();
        }
    }
}

// Win32 passes one command-line string to the child. Quote each SDK argument
// independently according to the Windows C runtime's backslash/quote rules.
fn quote(arg: &str) -> String {
    let mut result = String::from("\"");
    let mut slashes = 0;
    for ch in arg.chars() {
        if ch == '\\' {
            slashes += 1;
            continue;
        }
        result.push_str(&"\\".repeat(if ch == '"' { 2 * slashes + 1 } else { slashes }));
        result.push(ch);
        slashes = 0;
    }
    result.push_str(&"\\".repeat(2 * slashes));
    result.push('"');
    result
}

pub fn serve(resources: &Path) -> Result<()> {
    let mut runtime = Runtime::stage(resources)?;
    runtime.stage_sdk(resources)?;
    // These listeners belong to the host. Keep them alive for the entire
    // session so a refusal cannot be mistaken for a missing test endpoint.
    let sentinel = std::net::TcpListener::bind(("127.0.0.1", 0))?;
    let port = sentinel.local_addr()?.port().to_string();
    let sentinel_v6 = match std::net::TcpListener::bind(("::1", 0)) {
        Ok(listener) => Some(listener),
        Err(error) if matches!(error.raw_os_error(), Some(10047 | 10049)) => None,
        Err(error) => return Err(error.into()),
    };
    let port_v6 = sentinel_v6
        .as_ref()
        .map(|s| s.local_addr())
        .transpose()?
        .map(|a| a.port().to_string())
        .unwrap_or_default();
    let mut sdk = Peer::attach(
        runtime.launch(
            "node.exe",
            "node.exe --no-addons --preserve-symlinks --preserve-symlinks-main sdk-worker.mjs",
            &[("DYUI_HOST_PORT", &port), ("DYUI_HOST_PORT_V6", &port_v6),
              ("DYUI_CLI_CONFIG_DIR",runtime.data_dir().to_str().ok_or(Error::Protocol)?)],
        )?,
        "sdk",
    );
    let mut cli = None;
    let mut started = false;
    let mut input = io::stdin().lock();
    while let Some(text) = line(&mut input)? {
        let msg: Value = serde_json::from_str(&text)?;
        let data = || msg["text"].as_str().ok_or(Error::Protocol);
        match msg["kind"].as_str() {
            Some("sdkInput") => sdk.write(data()?)?,
            Some("spawn") if !started => {
                let args = msg["args"]
                    .as_array()
                    .filter(|a| a.len() <= 128)
                    .ok_or(Error::Protocol)?;
                let mut command = "claude.exe".to_owned();
                for arg in args {
                    let arg = arg
                        .as_str()
                        .filter(|s| !s.contains('\0'))
                        .ok_or(Error::Protocol)?;
                    command.push(' ');
                    command.push_str(&quote(arg));
                }
                if command.len() > 30_000 {
                    return Err(Error::Protocol);
                }
                let ticket = msg["ticket"]
                    .as_str()
                    .filter(|s| s.len() == 64 && s.bytes().all(|b| b.is_ascii_hexdigit()))
                    .ok_or(Error::Protocol)?;
                let url = msg["url"].as_str().ok_or(Error::Protocol)?;
                url.strip_prefix("http://127.0.0.1:")
                    .and_then(|p| p.parse::<u16>().ok())
                    .filter(|p| *p != 0)
                    .ok_or(Error::Protocol)?;
                let config = runtime.data_dir().to_str().ok_or(Error::Protocol)?;
                let vars = [
                    ("ANTHROPIC_BASE_URL", url),
                    ("ANTHROPIC_AUTH_TOKEN", ticket),
                    ("CLAUDE_CONFIG_DIR", config),
                    ("CLAUDE_CODE_PROJECT_DIR_NAME","dyui-work"),
                    ("CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC", "1"),
                    ("DISABLE_AUTOUPDATER", "1"),
                    ("ENABLE_TOOL_SEARCH", "false"),
                    ("CLAUDE_CODE_ENTRYPOINT", "sdk-ts"),
                ];
                cli = Some(Peer::attach(
                    runtime.launch("claude.exe", &command, &vars)?,
                    "cli",
                ));
                started = true;
            }
            Some("cliInput") => cli.as_mut().ok_or(Error::Protocol)?.write(data()?)?,
            Some("cliEnd") => {
                if let Some(child) = cli.as_mut() {
                    child.input.take();
                }
            }
            Some("cliKill") => {
                cli.take();
            }
            Some("close") => break,
            _ => return Err(Error::Protocol),
        }
    }
    Ok(())
}
