use crate::host::{Error, Result};
use serde_json::{json, Value};
use std::{
    fs::OpenOptions,
    io::{BufRead, BufReader, Read, Write},
    os::windows::{fs::OpenOptionsExt, process::CommandExt},
    path::PathBuf,
    process::{Command, Stdio},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc,
    },
    time::{Duration, Instant},
};

// Send the actual read failure down the same ordered channel as frames.
// A dead reader must not look like a generic protocol failure, nor should
// a pipe closing during shutdown replace an already delivered result.
fn worker_frame(reader: &mut impl BufRead) -> Result<Value> {
    let mut line = Vec::new();
    let length = reader.by_ref().take(65537).read_until(b'\n', &mut line)
        .map_err(|_| Error::Provider("The local worker pipe failed while reading a reply."))?;
    if length > 65536 {
        return Err(Error::Provider("The local worker reply exceeded the size limit."));
    }
    if !line.ends_with(b"\n") {
        return Err(Error::Provider("The local worker closed before completing its reply."));
    }
    serde_json::from_slice(&line)
        .map_err(|_| Error::Provider("The local worker sent an invalid message."))
}

#[test]
fn worker_frames_are_bounded_ordered_and_complete() {
    let mut input = &b"{\"kind\":\"progress\"}\r\n{\"kind\":\"answer\"}\n"[..];
    assert_eq!(worker_frame(&mut input).unwrap()["kind"], "progress");
    assert_eq!(worker_frame(&mut input).unwrap()["kind"], "answer");
    assert!(worker_frame(&mut input).is_err());
    assert!(worker_frame(&mut &b"{}"[..]).is_err());
    assert!(worker_frame(&mut &b"not-json\n"[..]).is_err());
    let mut padded = format!("{}{{}}\n", " ".repeat(65533));
    assert!(worker_frame(&mut padded.as_bytes()).is_ok());
    padded.insert(0, ' ');
    assert!(worker_frame(&mut padded.as_bytes()).is_err());
}

pub struct Question {
    pub session_id: String,
    pub initial_display: Value,
    pub provider: Option<crate::provider_config::Provider>,
    pub cancel_token: String,
    pub create_note: bool,
    pub handoff: Value,
    pub evidence: Option<Value>,
    pub reference: Option<Value>,
    pub resources: PathBuf,
    pub cancelled: Arc<AtomicBool>,
}
fn provider_message(code: Option<&str>) -> &'static str {
    match code {
        Some("turn_budget") => "This turn reached its request or output budget. Try a shorter explanation.",
        Some("startup") => {
            "The local agent stopped before contacting the provider. Restart DyUI and retry."
        }
        Some("timeout") => "The agent timed out waiting for a reply. Try a shorter request.",
        Some("provider_length") => "The model ran out of output space while composing the scene. Try a shorter sequence.",
        Some("provider_tool_sequence") => "The model returned conflicting or parallel tool calls. Try one scene at a time.",
        Some("provider_tool") => "The model returned an unavailable or incomplete tool call. Try a model with function calling.",
        Some("provider_tool_arguments") => "The model returned malformed tool data. Try a simpler scene.",
        Some("provider_empty") => "The model returned no text or scene. Try again or choose another model.",
        Some("groq_tool") => "Groq rejected the generated tool call. Try fewer steps or choose another model with tool support.",
        Some("groq_size") => "This request exceeds the Groq size limit. Try a shorter question or a fresh chat.",
        Some("groq_request") => "Groq rejected the request format. Check whether this model supports the selected effort and tools.",
        Some("groq_length") => "Groq reached the output limit. Try fewer parts or one drawing per question.",
        Some("groq_sequence") => "Groq returned incompatible tool calls. Ask for one scene change at a time.",
        Some("groq_arguments") => "Groq returned invalid drawing or animation data. Try fewer parts.",
        Some("groq_format") => "Groq returned an incomplete or unreadable reply. Try a shorter prompt.",
        Some("groq_call") => "Groq returned a missing, malformed or unavailable tool. Try one illustration at a time.",
        Some("groq_empty") => "Groq returned neither a visible answer nor a tool call. Try another effort level.",
        Some("gemini_model") => "Google AI Studio could not find this model. Check the Gemini model ID and its availability in your project.",
        Some("gemini_length") => "Gemini reached its output limit. Try asking for a smaller diagram or one stage at a time.",
        Some("gemini_filtered") => "Google blocked this response. Try rephrasing the request.",
        Some("gemini_parallel") => "Gemini requested multiple tools at once. Ask for one scene change at a time.",
        Some("gemini_tool") => "Gemini could not complete a valid tool call. Try a simpler scene or another function-calling Gemini model.",
        Some("gemini_empty") => "Gemini returned no visible answer or tool call. Try a shorter prompt or another Gemini model.",
        Some("gemini_format") => "DyUI could not read the Gemini reply. Check that your Google AI Studio model supports Chat Completions.",
        Some("gemini_request") => "Google AI Studio rejected the request (400). Check your Gemini API key and choose a model that supports function calling.",
        Some("authorization") => {
            "The provider refused access. Check the key and model permissions in Settings."
        }
        Some("rate_limit") => "The provider rate limit was reached. Wait before trying again.",
        Some("unavailable") => "The provider is temporarily unavailable. Try again later.",
        Some("request") => {
            "The provider rejected this request. Check the endpoint, model ID and tool support."
        }
        Some("connection") => "Could not connect to the provider. Check the network and endpoint.",
        Some("response") => {
            "The provider returned an unsupported response. Check the API format and tool support."
        }
        _ => "The model worker stopped before finishing. Your saved items are still available.",
    }
}

impl Question {
    fn stale(&self) -> bool {
        self.cancelled.load(Ordering::Acquire)
    }

    pub(crate) fn run(
        &self,
        utterance: String,
        effort: Option<crate::ReasoningEffort>,
        mut progress: impl FnMut(Value),
        mut submit: impl FnMut(Value, &mut dyn FnMut(Value)->Result<Value>) -> Result<Value>,
    ) -> Result<Value> {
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
        ] {
            if let Some(value) = std::env::var_os(key) {
                command.env(key, value);
            }
        }
        // Only the host can admit a disposable debug profile. Bind the
        // private request and the child's clean environment to one decision.
        let offline_fixture = crate::provider_config::offline_fixture();
        if offline_fixture {
            command
                .env("DYUI_OFFLINE_SCENE_SMOKE", "1")
                .env("DYUI_AGENT_MODEL", "claude-sonnet-4-6");
        } else {
            let provider = self.provider.as_ref().ok_or(Error::Provider(
                "No connection available. Open Settings and check the saved provider and model.",
            ))?;
            if let Some(route) = &provider.route {
                command
                    .env("DYUI_PROVIDER_PROTOCOL", &route.protocol)
                    .env("DYUI_PROVIDER_ENDPOINT", &route.endpoint);
            }
            command
                .env("DYUI_AGENT_MODEL", &provider.model)
                .env("DYUI_ANTHROPIC_API_KEY", &provider.key);
        }
        // Never inherit SDK stderr for a real provider connection.
        let diagnostics = offline_fixture
            && std::env::var("DYUI_TEST_TRACE").as_deref() == Ok("1");
        if diagnostics {
            command.env("NODE_DEBUG", "dyui-turn");
        }
        let mut child = command
            .arg(self.resources.join("provider-runner.mjs"))
            .arg({
                let executable = std::env::current_exe()?;
                // The Cargo test harness has no --agent-bridge entry point.
                #[cfg(test)]
                let executable = executable.with_file_name("..").join("dyui-desktop.exe");
                executable
            })
            .arg(&self.resources)
            .creation_flags(0x08000000)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(if diagnostics {
                Stdio::inherit()
            } else {
                Stdio::null()
            })
            .spawn()?;
        let mut input = child.stdin.take();
        let stdout = child.stdout.take().ok_or(Error::Protocol)?;
        let (sender, frames) = std::sync::mpsc::sync_channel(1);
        let reader = std::thread::spawn(move || {
            let mut reader = BufReader::new(stdout);
            loop {
                let frame = worker_frame(&mut reader);
                let failed = frame.is_err();
                if sender.send(frame).is_err() || failed {
                    break;
                }
            }
        });
        let start = Instant::now();
        let mut opened = false;
        let result = (|| {
            let pipe = input.as_mut().ok_or(Error::Protocol)?;
            // Opt in per process. Never inherit arbitrary environment values
            // into the isolated worker or add study instructions to prompts.
            let evaluation = std::env::var("DYUI_EVALUATION_VARIANT")
                .ok()
                .filter(|v| matches!(v.as_str(), "original" | "director" | "delegated"));
            serde_json::to_writer(
                &mut *pipe,
                &json!({"sessionId":self.session_id,"handoff":self.handoff,"utterance":utterance,"evidence":self.evidence,
                    "offlineFixture":offline_fixture,
                    "effort":effort,"evaluation":evaluation,"reportProgress":true,"reportMetrics":true,"createNote":self.create_note,"sceneTurn":self.create_note}),
            )?;
            pipe.write_all(b"\n")?;
            loop {
                if start.elapsed() >= Duration::from_secs(190) {
                    return Err(Error::Provider(
                        "The agent timed out. Try a shorter request.",
                    ));
                }
                if self.stale() {
                    return Err(Error::Denied);
                }
                use std::sync::mpsc::RecvTimeoutError;
                let next = match frames.recv_timeout(Duration::from_millis(50)) {
                    Ok(frame) => Ok(frame?),
                    Err(timeout) => Err(timeout),
                };
                match next {
                    Ok(frame) if frame["kind"] == "preview" => {
                        if frame["text"].is_null() || frame["text"].as_str().is_some_and(|s|s.len()<=16384) {
                            progress(json!({"preview":frame["text"]}));
                        }
                    }
                    Ok(mut frame) if frame["kind"] == "opening" => {
                        if opened || !self.create_note || self.handoff["revision"] != 0 {
                            return Err(Error::Protocol);
                        }
                        let opening = crate::opening::checked(frame["opening"].take())?;
                        opened = true;
                        progress(json!({"opening":opening}));
                    }
                    Ok(mut frame) if frame["kind"] == "metrics" => {
                        // Telemetry cannot authorize a change. Reject invalid
                        // diagnostics independently from the verified answer.
                        match crate::turn_metrics::checked(frame["metrics"].take()) {
                            Ok(metrics) => progress(json!({"metrics":metrics})),
                            Err(_) => progress(json!({"metricsRejected":true})),
                        }
                    }
                    Ok(frame) if frame["kind"] == "progress" => match frame["phase"].as_str() {
                        Some("request") => progress("provider_request".into()),
                        Some("backoff") => progress("provider_backoff".into()),
                        Some("response") => progress("provider_response".into()),
                        _ => return Err(Error::Protocol),
                    },
                    Ok(frame) if frame["kind"] == "turn_error" => {
                        return Err(Error::Provider(provider_message(frame["code"].as_str())));
                    }
                    Ok(frame) if self.create_note && frame["kind"] == "beat" => {
                        let receipt = submit(frame["beat"].clone(), &mut |preview|{
                            serde_json::to_writer(&mut *pipe,&json!({"kind":"review","preview":preview}))?;
                            pipe.write_all(b"\n")?;
                            let waiting=Instant::now();
                            loop {
                                if self.stale() { return Err(Error::Denied); }
                                if waiting.elapsed()>=Duration::from_secs(20) {
                                    return Err(Error::Provider("The visual reviewer did not respond in time."));
                                }
                                match frames.recv_timeout(Duration::from_millis(50)){
                                    Ok(Ok(reply)) if reply["kind"]=="verdict"=>return Ok(reply["verdict"].clone()),
                                    Ok(Err(error))=>return Err(error),
                                    Err(RecvTimeoutError::Timeout)=>continue,
                                    _=>return Err(Error::Protocol),
                                }
                            }
                        })?;
                        serde_json::to_writer(
                            &mut *pipe,
                            &json!({"kind":"receipt","receipt":receipt}),
                        )?;
                        pipe.write_all(b"\n")?;
                    }
                    Ok(frame) if self.create_note && frame["kind"] == "answer" => {
                        return Ok(frame["answer"].clone())
                    }
                    Ok(frame) if !self.create_note => return Ok(frame),
                    Ok(_) | Err(RecvTimeoutError::Disconnected) => return Err(Error::Protocol),
                    Err(RecvTimeoutError::Timeout) => (),
                }
            }
        })();
        drop(input); // EOF aborts the upstream request and releases both Windows jobs.
        drop(frames);
        {
            let grace = Instant::now();
            while child.try_wait()?.is_none() && grace.elapsed() < Duration::from_secs(16) {
                std::thread::sleep(Duration::from_millis(50));
            }
            if child.try_wait()?.is_none() {
                let _ = child.kill();
            }
        }
        let status = child.wait()?;
        reader.join().map_err(|_| Error::Protocol)?;
        if diagnostics {
            eprintln!(
                "fixture turn complete, elapsed={}ms, stale={}, success={}, reply={}",
                start.elapsed().as_millis(),
                self.stale(),
                status.success(),
                result.is_ok()
            );
        }
        let reply = result?;
        if self.stale() {
            return Err(Error::Denied);
        }
        if !status.success()
            || reply["turn"] != self.handoff["turn"]
            || reply["revision"] != self.handoff["revision"]
            || !reply["text"]
                .as_str()
                .is_some_and(|s| !s.trim().is_empty() && s.encode_utf16().count() <= 8192)
        {
            return Err(Error::Provider(
                "The agent returned an invalid answer. Retry or check model compatibility.",
            ));
        }
        Ok(reply)
    }
}
