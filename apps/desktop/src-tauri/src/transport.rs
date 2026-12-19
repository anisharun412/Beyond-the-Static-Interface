use super::host::{Error, Result};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::{
    fs,
    io::{Read, Write},
    path::Path,
    process::{Child, Command, Stdio},
    sync::mpsc,
    time::Duration,
};

const MAX_FRAME: usize = 2 * 1024 * 1024;
const CHECKSUMS: &str = include_str!(concat!(env!("OUT_DIR"), "/checksums.json"));

pub(crate) fn verify_resource(file: &mut fs::File, expected: &Value) -> Result<()> {
    let mut digest = Sha256::new();
    let mut buffer = [0; 16 * 1024];
    loop {
        let count = file.read(&mut buffer)?;
        if count == 0 {
            break;
        }
        digest.update(&buffer[..count]);
    }
    let hash: String = digest
        .finalize()
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect();
    if *expected != hash {
        return Err(Error::Protocol);
    }
    Ok(())
}

pub struct Controller {
    #[cfg(test)]
    pub(super) stop_on: Option<&'static str>,
    child: Child,
    input: mpsc::Sender<Vec<u8>>,
    output: mpsc::Receiver<Value>,
    pub module_digests: Value,
}

fn exchange(
    input: &mut impl Write,
    output: &mut impl Read,
    bytes: &[u8],
) -> std::io::Result<Value> {
    input.write_all(&(bytes.len() as u32).to_be_bytes())?;
    input.write_all(bytes)?;
    input.flush()?;
    let mut header = [0; 4];
    output.read_exact(&mut header)?;
    let length = u32::from_be_bytes(header) as usize;
    if !(1..=MAX_FRAME).contains(&length) {
        return Err(std::io::ErrorKind::InvalidData.into());
    }
    let mut buffer = vec![0; length];
    output.read_exact(&mut buffer)?;
    Ok(serde_json::from_slice(&buffer)?)
}

impl Controller {
    #[cfg(test)]
    pub(super) fn process_id(&self) -> u32 {
        self.child.id()
    }

    pub fn start(dir: &Path) -> Result<Self> {
        let checks: Value = serde_json::from_str(CHECKSUMS)?;
        for name in [
            "node.exe",
            "controller.mjs",
            "prose.mjs",
            "flow.mjs",
            "story.mjs",
            "portal.mjs",
            "mermaid.mjs",
            "stage.mjs",
            "performance.mjs",
            "figure.mjs",
            "assembly.mjs",
            "cinema.mjs",
            "trace.mjs",
            "composition.mjs",
            "studio.mjs",
            "csv.mjs",
        ] {
            verify_resource(&mut fs::File::open(dir.join(name))?, &checks[name])?;
        }
        let script = dir.join("controller.mjs");
        // Tauri can return a verbatim Windows path. Give Node's permission
        // matcher and module loader the same equivalent drive-letter spelling.
        #[cfg(windows)]
        let script = dunce::simplified(&script);
        let mut read_permission = std::ffi::OsString::from("--allow-fs-read=");
        read_permission.push(script.as_os_str());
        let mut cmd = Command::new(dir.join("node.exe"));
        cmd.env_clear()
            .current_dir(dir)
            .args(["--permission", "--no-addons", "--disable-proto=throw"])
            .arg(read_permission)
            .arg(script)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::inherit());
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW
            if let Some(root) = std::env::var_os("SystemRoot") {
                cmd.env("SystemRoot", root);
            }
        }
        let mut child = cmd.spawn()?;
        let mut stdin = child.stdin.take().unwrap();
        let mut stdout = child.stdout.take().unwrap();
        let (input, requests) = mpsc::channel::<Vec<u8>>();
        let (responses, output) = mpsc::channel();
        std::thread::spawn(move || {
            for bytes in requests {
                let Ok(value) = exchange(&mut stdin, &mut stdout, &bytes) else {
                    break;
                };
                if responses.send(value).is_err() {
                    break;
                }
            }
        });
        Ok(Self {
            #[cfg(test)]
            stop_on: None,
            child,
            input,
            output,
            module_digests: serde_json::json!({"prose": checks["prose.mjs"], "flow": checks["flow.mjs"], "csv": checks["csv.mjs"], "story": checks["story.mjs"], "portal": checks["portal.mjs"], "mermaid": checks["mermaid.mjs"], "stage": checks["stage.mjs"], "performance": checks["performance.mjs"], "figure": checks["figure.mjs"], "assembly": checks["assembly.mjs"], "cinema": checks["cinema.mjs"], "execution-trace": checks["trace.mjs"], "composition": checks["composition.mjs"], "studio": checks["studio.mjs"]}),
        })
    }

    pub fn call(&mut self, request: Value) -> Result<Value> {
        #[cfg(test)]
        if self.stop_on.is_some() && request["type"].as_str() == self.stop_on {
            self.child.kill()?;
            self.child.wait()?;
        }
        let bytes = serde_json::to_vec(&request)?;
        if bytes.len() > MAX_FRAME {
            return Err(Error::Protocol);
        }
        self.input.send(bytes).map_err(|_| Error::Disconnected)?;
        self.output
            .recv_timeout(Duration::from_secs(10))
            .map_err(|_| {
                let _ = self.child.kill();
                Error::Disconnected
            })
    }
}

impl Drop for Controller {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}
