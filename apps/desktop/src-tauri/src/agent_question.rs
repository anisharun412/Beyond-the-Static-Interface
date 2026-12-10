use crate::host::{Error, Result, ViewClock};
use serde_json::{json, Value};
use std::{
    fs::OpenOptions,
    io::{Read, Write},
    os::windows::{fs::OpenOptionsExt, process::CommandExt},
    path::PathBuf,
    process::{Command, Stdio},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc,
    },
    time::{Duration, Instant},
};

pub fn configured() -> bool {
    ["DYUI_ANTHROPIC_API_KEY", "DYUI_AGENT_MODEL"]
        .iter()
        .all(|k| std::env::var(k).is_ok_and(|v| !v.trim().is_empty()))
}
pub struct Question {
    pub create_note: bool,
    pub handoff: Value,
    pub evidence: Option<Value>,
    pub resources: PathBuf,
    pub cancelled: Arc<AtomicBool>,
    pub clock: ViewClock,
    pub epoch: u64,
}
impl Question {
    fn stale(&self) -> bool {
        self.cancelled.load(Ordering::Acquire) || self.clock.read() != self.epoch
    }

    pub fn run(&self, utterance: String) -> Result<Value> {
        let checks: Value =
            serde_json::from_str(include_str!(concat!(env!("OUT_DIR"), "/checksums.json")))?;
        let mut images = Vec::new();
        for name in ["provider-runner.mjs", "node.exe"] {
            let mut file = OpenOptions::new()
                .read(true)
                .share_mode(1)
                .open(self.resources.join(name))?;
            crate::transport::verify_resource(&mut file, &checks[name])?;
            images.push(file);
        }
        if self.stale() {
            return Err(Error::Denied);
        }
        let mut command = Command::new(self.resources.join("node.exe"));
        command.env_clear();
        for key in [
            "SystemRoot",
            "LOCALAPPDATA",
            "APPDATA",
            "USERPROFILE",
            "TEMP",
            "TMP",
            "DYUI_AGENT_MODEL",
            "DYUI_ANTHROPIC_API_KEY",
        ] {
            if let Some(value) = std::env::var_os(key) {
                command.env(key, value);
            }
        }
        let mut child = command
            .arg(self.resources.join("provider-runner.mjs"))
            .arg(std::env::current_exe()?)
            .arg(&self.resources)
            .creation_flags(0x08000000)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()?;
        let mut input = child.stdin.take();
        let stdout = child.stdout.take().ok_or(Error::Protocol)?;
        let reader = std::thread::spawn(move || {
            let mut response = Vec::new();
            stdout.take(65537).read_to_end(&mut response)?;
            Ok::<_, std::io::Error>(response)
        });
        let start = Instant::now();
        let result = (|| {
            let pipe = input.as_mut().ok_or(Error::Protocol)?;
            serde_json::to_writer(
                &mut *pipe,
                &json!({"handoff":self.handoff,"utterance":utterance,"evidence":self.evidence,
                    "createNote":self.create_note}),
            )?;
            pipe.write_all(b"\n")?;
            loop {
                if self.stale() || start.elapsed() >= Duration::from_secs(190) {
                    return Err(Error::Denied);
                }
                if let Some(status) = child.try_wait()? {
                    return if status.success() {
                        Ok(())
                    } else {
                        Err(Error::Protocol)
                    };
                }
                std::thread::sleep(Duration::from_millis(50));
            }
        })();
        drop(input); // EOF aborts the upstream request and releases both Windows jobs.
        if result.is_err() {
            let grace = Instant::now();
            while child.try_wait()?.is_none() && grace.elapsed() < Duration::from_secs(16) {
                std::thread::sleep(Duration::from_millis(50));
            }
            if child.try_wait()?.is_none() {
                let _ = child.kill();
            }
        }
        child.wait()?;
        let bytes = reader.join().map_err(|_| Error::Protocol)??;
        result?;
        let reply: Value = serde_json::from_slice(&bytes)?;
        if self.stale()
            || bytes.len() > 65536
            || reply["turn"] != self.handoff["turn"]
            || reply["revision"] != self.handoff["revision"]
            || !reply["text"]
                .as_str()
                .is_some_and(|s| !s.trim().is_empty() && s.encode_utf16().count() <= 8192)
        {
            return Err(Error::Denied);
        }
        Ok(reply)
    }
}
