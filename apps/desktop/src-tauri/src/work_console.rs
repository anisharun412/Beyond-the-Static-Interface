use crate::agent_process::{job_with_limit, Attributes};
use serde_json::{json, Value};
use std::{
    io::{pipe, Read, Write},
    os::windows::{
        ffi::OsStrExt,
        io::{AsRawHandle, FromRawHandle, OwnedHandle},
    },
    path::Path,
    ptr::{null, null_mut},
    sync::mpsc,
    time::{Duration, Instant},
};
use tauri::ipc::Channel;
use windows_sys::Win32::System::{Console::*, Threading::*};

struct Console(HPCON);
impl Drop for Console {
    fn drop(&mut self) {
        unsafe { ClosePseudoConsole(self.0) }
    }
}

pub(super) fn run(
    folder: &Path,
    input: mpsc::Receiver<Value>,
    events: Channel<Value>,
    valid: impl Fn() -> super::Result<bool>,
) -> super::Result<Value> {
    let error = "Cannot open the Windows interactive console.";
    let (reader, mut writer) = pipe().map_err(|_| error)?;
    let (mut output, send) = pipe().map_err(|_| error)?;
    let mut handle = 0;
    // ConPTY owns references to its pipe ends after creation. Drain the output
    // independently, including during ClosePseudoConsole on older Windows.
    if unsafe {
        CreatePseudoConsole(
            COORD { X: 90, Y: 24 },
            reader.as_raw_handle(),
            send.as_raw_handle(),
            0,
            &mut handle,
        )
    } < 0
    {
        return Err(error);
    }
    let console = Console(handle);
    drop((reader, send));
    let (tx, rx) = mpsc::sync_channel(64);
    std::thread::spawn(move || {
        let mut buf = [0; 8192];
        while let Ok(n @ 1..) = output.read(&mut buf) {
            if tx.send(buf[..n].to_vec()).is_err() {
                let _ = std::io::copy(&mut output, &mut std::io::sink());
                break;
            }
        }
    });
    let job = job_with_limit(64).map_err(|_| error)?;
    let jobs = [job.as_raw_handle()];
    let mut attrs = Attributes::new(2).map_err(|_| error)?;
    let system = std::env::var("SystemRoot").map_err(|_| error)?;
    let programs = std::env::var("ProgramFiles").unwrap_or_else(|_| r"C:\Program Files".into());
    let bin = format!(r"{system}\System32");
    let ps = format!(r"{bin}\WindowsPowerShell\v1.0");
    // A GUI host can have redirected or missing standard handles even when
    // ConPTY is attached. Bind all three explicitly to the new console.
    // Only fixed system paths enter this command. User input goes to ConPTY.
    let exe = format!(r"{bin}\cmd.exe");
    let mut env = vec![
        format!(r"ComSpec={bin}\cmd.exe"),
        format!(r"Path={bin};{system};{ps};{programs}\Git\cmd;{programs}\nodejs"),
        "TERM=xterm-256color".into(),
    ];
    for key in [
        "SystemRoot",
        "ProgramFiles",
        "TEMP",
        "TMP",
        "USERPROFILE",
        "LOCALAPPDATA",
        "APPDATA",
        "PATHEXT",
    ] {
        if let Ok(v) = std::env::var(key) {
            env.push(format!("{key}={v}"));
        }
    }
    env.sort_by_key(|k| k.to_lowercase());
    let env: Vec<_> = (env.join("\0") + "\0\0").encode_utf16().collect();
    let cwd: Vec<_> = folder.as_os_str().encode_wide().chain([0]).collect();
    let mut cmd: Vec<_> = format!("\"{exe}\" /d /q /s /c \"\"{ps}\\powershell.exe\" -NoProfile -NoLogo <CONIN$ >CONOUT$ 2>&1\"\0")
        .encode_utf16()
        .collect();
    let app: Vec<_> = exe.encode_utf16().chain([0]).collect();
    let mut startup = STARTUPINFOEXW::default();
    startup.StartupInfo.cb = size_of::<STARTUPINFOEXW>() as u32;
    let mut result = PROCESS_INFORMATION::default();
    // The pseudoconsole attribute takes the handle value directly. The job
    // attribute takes a pointer to a handle array alive through CreateProcess.
    let process = unsafe {
        attrs
            .add(PROC_THREAD_ATTRIBUTE_JOB_LIST, &jobs)
            .map_err(|_| error)?;
        if UpdateProcThreadAttribute(
            attrs.ptr(),
            0,
            PROC_THREAD_ATTRIBUTE_PSEUDOCONSOLE as usize,
            handle as *const _,
            size_of::<HPCON>(),
            null_mut(),
            null(),
        ) == 0
        {
            return Err(error);
        }
        startup.lpAttributeList = attrs.ptr();
        if CreateProcessW(
            app.as_ptr(),
            cmd.as_mut_ptr(),
            null(),
            null(),
            0,
            EXTENDED_STARTUPINFO_PRESENT | CREATE_UNICODE_ENVIRONMENT,
            env.as_ptr().cast(),
            cwd.as_ptr(),
            &startup.StartupInfo,
            &mut result,
        ) == 0
        {
            return Err(error);
        }
        drop(OwnedHandle::from_raw_handle(result.hThread));
        OwnedHandle::from_raw_handle(result.hProcess)
    };
    let id = ulid::Ulid::generate().to_string();
    events
        .send(json!({"type":"activity","phase":"consoleReady","text":id}))
        .map_err(|_| error)?;
    // Blocking writes cannot hold up cancellation or output drainage.
    let (keys, commands) = mpsc::sync_channel::<String>(64);
    std::thread::spawn(move || {
        for command in commands {
            if writer.write_all(command.as_bytes()).is_err() {
                break;
            }
        }
    });
    let start = Instant::now();
    let mut checked = start;
    loop {
        if start.elapsed() > Duration::from_secs(600) {
            return Err("Terminal reached its ten-minute limit.");
        }
        if checked.elapsed() > Duration::from_millis(400) {
            if !valid()? {
                return Err("Project changed.");
            }
            checked = Instant::now();
        }
        for reply in input.try_iter().take(64) {
            if reply.is_null() {
                return Ok(json!({"type":"result"}));
            }
            if reply["id"] != id || !valid()? {
                return Err("Terminal session expired.");
            }
            let message: Value =
                serde_json::from_str(reply["answer"].as_str().ok_or(error)?).map_err(|_| error)?;
            if let Some(text) = message["keys"].as_str() {
                keys.try_send(text.to_owned())
                    .map_err(|_| "Terminal input queue is full.")?;
            } else if let (Some(cols), Some(rows)) =
                (message["cols"].as_u64(), message["rows"].as_u64())
            {
                let size = COORD {
                    X: cols.clamp(10, 400) as i16,
                    Y: rows.clamp(3, 150) as i16,
                };
                if unsafe { ResizePseudoConsole(console.0, size) } < 0 {
                    return Err("Console resize failed.");
                }
            }
        }
        match rx.recv_timeout(Duration::from_millis(12)) {
            Ok(bytes) => events
                .send(json!({"type":"activity","phase":"consoleData","bytes":bytes}))
                .map_err(|_| error)?,
            Err(mpsc::RecvTimeoutError::Disconnected) => break,
            Err(_) if unsafe { WaitForSingleObject(process.as_raw_handle(), 0) } == 0 => {
                if start.elapsed() < Duration::from_secs(1) {
                    return Err("PowerShell exited during initialization.");
                }
                break;
            }
            Err(_) => {}
        }
    }
    Ok(json!({"type":"result"}))
}

#[test]
fn interactive_console_accepts_input_under_redirected_host_handles() {
    use tauri::ipc::InvokeResponseBody;
    let dir = tempfile::tempdir().unwrap();
    let (send, input) = mpsc::channel();
    let (tx, output) = mpsc::channel();
    let events = Channel::new(move |body| {
        if let InvokeResponseBody::Json(data) = body {
            let _ = tx.send(serde_json::from_str::<Value>(&data).unwrap());
        }
        Ok(())
    });
    let client = std::thread::spawn(move || {
        let mut id = Value::Null;
        let mut screen = String::new();
        let mut step = 0;
        let start = Instant::now();
        let result = loop {
            let Ok(frame) = output.recv_timeout(Duration::from_secs(25)) else {
                break false;
            };
            if start.elapsed() > Duration::from_secs(40) {
                break false;
            }
            if frame["phase"] == "consoleReady" {
                id = frame["text"].clone();
                continue;
            }
            let data: Vec<u8> = serde_json::from_value(frame["bytes"].clone()).unwrap();
            screen.push_str(&String::from_utf8_lossy(&data));
            let command = match step {
                0 if screen.contains("PS ") => "$n=Read-Host 'Count'",
                1 if screen.contains("Count:") => "11",
                2 if screen.contains("PS ") => "Write-Output ('verified=' + ([int]$n * 13))",
                3 if screen.contains("verified=143") => break true,
                _ => continue,
            };
            let answer = json!({"keys":format!("{command}\r")}).to_string();
            if send.send(json!({"id":id,"answer":answer})).is_err() {
                break false;
            }
            screen.clear();
            step += 1;
        };
        let _ = send.send(Value::Null);
        result
    });
    let result = run(dir.path(), input, events, || Ok(true));
    assert!(
        client.join().unwrap(),
        "PowerShell did not complete the interactive exchange"
    );
    result.unwrap();
}
