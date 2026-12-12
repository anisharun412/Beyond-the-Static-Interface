//! Only accept changes to DyUI's own credential. No saved key crosses back to the WebView.
use serde::Serialize;
use windows_sys::Win32::{
    Foundation::{GetLastError, ERROR_NOT_FOUND},
    Security::Credentials::{
        CredDeleteW, CredFree, CredReadW, CredWriteW, CREDENTIALW, CRED_PERSIST_LOCAL_MACHINE,
        CRED_PERSIST_SESSION, CRED_TYPE_GENERIC,
    },
};

const STORE_ERROR: &str = "Windows couldn’t access the saved key. Try again.";
type Result<T> = std::result::Result<T, &'static str>;

#[derive(Clone, Debug, PartialEq, serde::Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Route {
    pub protocol: String,
    pub endpoint: String,
}
const GEMINI_CHAT: &str =
    "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";

impl Route {
    // Resolve only documented AI Studio aliases at Google's exact HTTPS origin.
    // Check the original string before normalization so a URL with credentials,
    // a query or a fragment can never become a valid saved route.
    fn normalized(mut self, model: &str) -> Result<(Self, String)> {
        if !self.valid() {
            return Err(
                "Use an HTTPS endpoint or a local loopback endpoint. Keep API keys out of URLs.",
            );
        }
        let url = tauri::Url::parse(&self.endpoint).map_err(|_| "Invalid endpoint.")?;
        if url.host_str() != Some("generativelanguage.googleapis.com") || url.port().is_some() {
            return Ok((self, model.to_owned()));
        }
        let id = model
            .strip_prefix("models/")
            .or_else(|| model.strip_prefix("google/"))
            .unwrap_or(model);
        let path = url.path().trim_end_matches('/');
        let native = ["v1", "v1beta"]
            .iter()
            .any(|version| path == format!("/{version}/models/{id}:generateContent"));
        if native
            || matches!(
                path,
                "" | "/v1"
                    | "/v1beta"
                    | "/v1beta/openai"
                    | "/v1beta/openai/chat/completions"
                    | "/v1/chat/completions"
                    | "/v1beta/chat/completions"
                    | "/v1beta/models"
            )
        {
            self.protocol = "openai".to_owned();
            self.endpoint = GEMINI_CHAT.to_owned();
            return Ok((self, id.to_owned()));
        }
        Ok((self, model.to_owned()))
    }

    fn valid(&self) -> bool {
        let Ok(url) = tauri::Url::parse(&self.endpoint) else {
            return false;
        };
        let local = matches!(url.host_str(), Some("localhost" | "127.0.0.1" | "[::1]"));
        matches!(self.protocol.as_str(), "openai" | "anthropic")
            && (url.scheme() == "https" || (local && url.scheme() == "http"))
            && url.host().is_some()
            && url.username().is_empty()
            && url.password().is_none()
            && url.fragment().is_none()
            && url.query().is_none()
    }
}
pub struct Provider {
    pub route: Option<Route>,
    pub model: String,
    pub key: String,
    source: &'static str,
}

#[derive(Serialize)]
pub struct Status {
    pub source: &'static str,
    model: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    route: Option<Route>,
}

fn status_of(provider: Option<Provider>) -> Status {
    match provider {
        Some(p) => Status {
            source: p.source,
            route: p.route,
            model: Some(p.model),
        },
        None => Status {
            source: "offline",
            model: None,
            route: None,
        },
    }
}

fn pair(model: &str, key: &str, source: &'static str) -> Option<Provider> {
    let (model, key) = (model.trim(), key.trim());
    if model.is_empty()
        || model.starts_with("sk-")
        || model == key
        || key.is_empty()
        || model.chars().any(char::is_control)
        || key.chars().any(char::is_control)
    {
        return None;
    }
    Some(Provider {
        model: model.to_owned(),
        route: None,
        key: key.to_owned(),
        source,
    })
}

struct Store {
    target: String,
    temporary: bool,
}

impl Store {
    fn current() -> Self {
        #[cfg(debug_assertions)]
        if let Ok(id) = std::env::var("DYUI_TEST_PROFILE") {
            return Self {
                target: format!("DyUI/Test/{id}"),
                temporary: true,
            };
        }
        Self {
            target: "DyUI/Anthropic".into(),
            temporary: false,
        }
    }

    fn name(&self) -> Vec<u16> {
        self.target.encode_utf16().chain([0]).collect()
    }

    fn environment(&self) -> Option<Provider> {
        if self.temporary {
            return None;
        }
        pair(
            &std::env::var("DYUI_AGENT_MODEL").ok()?,
            &std::env::var("DYUI_ANTHROPIC_API_KEY").ok()?,
            "environment",
        )
    }

    fn read(&self) -> Result<Option<Provider>> {
        if let Some(config) = self.environment() {
            return Ok(Some(config));
        }
        let mut ptr = std::ptr::null_mut();
        // SAFETY: One CredReadW allocation owns both fields. UserName is NUL
        // terminated. The blob contains UTF-16 bytes and need not be aligned.
        let name = self.name();
        unsafe {
            if CredReadW(name.as_ptr(), CRED_TYPE_GENERIC, 0, &mut ptr) == 0 {
                return if GetLastError() == ERROR_NOT_FOUND {
                    Ok(None)
                } else {
                    Err(STORE_ERROR)
                };
            }
            let value = (|| {
                let entry = &*ptr;
                let size = entry.CredentialBlobSize as usize;
                if entry.UserName.is_null()
                    || entry.CredentialBlob.is_null()
                    || size == 0
                    || size > 2560
                    || size % 2 != 0
                {
                    return None;
                }
                let length = (0..=512).find(|i| *entry.UserName.add(*i) == 0)?;
                let model =
                    String::from_utf16(std::slice::from_raw_parts(entry.UserName, length)).ok()?;
                let bytes = std::slice::from_raw_parts(entry.CredentialBlob, size);
                let key: Vec<u16> = bytes
                    .chunks_exact(2)
                    .map(|b| u16::from_le_bytes([b[0], b[1]]))
                    .collect();
                let secret = String::from_utf16(&key).ok()?;
                if model.starts_with('{') {
                    #[derive(serde::Deserialize)]
                    struct Config {
                        model: String,
                        route: Route,
                    }
                    let conf: Config = serde_json::from_str(&model).ok()?;
                    let (route, model) = conf.route.normalized(&conf.model).ok()?;
                    let mut provider = pair(&model, &secret, "windows")?;
                    provider.route = Some(route);
                    Some(provider)
                } else {
                    pair(&model, secret.trim_end_matches('\0'), "windows")
                }
            })();
            CredFree(ptr.cast());
            value.map(Some).ok_or(STORE_ERROR)
        }
    }

    #[cfg(test)]
    fn save(&self, model: &str, replacement: Option<&str>) -> Result<Status> {
        self.save_route(model, replacement, None)
    }

    fn save_route(
        &self,
        model: &str,
        replacement: Option<&str>,
        route: Option<Route>,
    ) -> Result<Status> {
        if self.environment().is_some() {
            return Err("Claude is managed by the launch environment.");
        }
        let model = model.trim();
        let normalized = route.map(|r| r.normalized(model)).transpose()?;
        let (route, model) = match normalized.as_ref() {
            Some((route, id)) => (Some(route.clone()), id.as_str()),
            None => (None, model),
        };
        if route.as_ref().is_some_and(|r| r.endpoint == GEMINI_CHAT) && model.contains('/') {
            return Err("Use the Gemini model ID from Google AI Studio, without a URL.");
        }
        if model.is_empty()
            || model.starts_with("sk-")
            || (route.is_none() && (!model.starts_with("claude-") || model.len() <= 7))
            || model.len() > 128
            || !model
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || b"-_./:@".contains(&b))
        {
            return Err("Enter a valid model ID for the selected provider.");
        }
        let key = match replacement {
            Some(value) => {
                let value = value.trim();
                if value.is_empty()
                    || model == value
                    || (route.is_none() && (!value.starts_with("sk-ant-") || value.len() < 16))
                    || value.len() > 1280
                    || !value.bytes().all(|b| b.is_ascii_graphic())
                {
                    return Err(if route.is_none() {
                        "Enter an Anthropic API key that starts with sk-ant-."
                    } else {
                        "Enter a valid API key for the selected provider."
                    });
                }
                value.to_owned()
            }
            None => {
                self.read()?
                    .filter(|p| p.route == route)
                    .ok_or("Enter a key for this endpoint.")?
                    .key
            }
        };
        if key == model {
            return Err("Enter the model ID in the model field.");
        }
        let mut name = self.name();
        let metadata = if let Some(route) = &route {
            serde_json::json!({"model":model,"route":route}).to_string()
        } else {
            model.to_owned()
        };
        if metadata.encode_utf16().count() > 512 {
            return Err("Endpoint and model name are too long.");
        }
        let mut user: Vec<u16> = metadata.encode_utf16().chain([0]).collect();
        let mut blob: Vec<u16> = key.encode_utf16().collect();
        let entry = CREDENTIALW {
            Type: CRED_TYPE_GENERIC,
            Persist: if self.temporary {
                CRED_PERSIST_SESSION
            } else {
                CRED_PERSIST_LOCAL_MACHINE
            },
            TargetName: name.as_mut_ptr(),
            UserName: user.as_mut_ptr(),
            CredentialBlob: blob.as_mut_ptr().cast(),
            CredentialBlobSize: (blob.len() * 2) as u32,
            ..Default::default()
        };
        // SAFETY: All three buffers outlive the call. Windows copies the supplied bytes.
        if unsafe { CredWriteW(&entry, 0) } == 0 {
            return Err(STORE_ERROR);
        }
        Ok(Status {
            source: "windows",
            model: Some(model.to_owned()),
            route,
        })
    }

    fn remove(&self) -> Result<Status> {
        if self.environment().is_some() {
            return Err("Claude is managed by the launch environment.");
        }
        let name = self.name();
        // SAFETY: This NUL-terminated target is selected solely by the host.
        unsafe {
            if CredDeleteW(name.as_ptr(), CRED_TYPE_GENERIC, 0) == 0
                && GetLastError() != ERROR_NOT_FOUND
            {
                return Err(STORE_ERROR);
            }
        }
        Ok(status_of(None))
    }
}

#[test]
fn ai_studio_routes_are_scoped_to_google() {
    let route = |url: &str| Route {
        protocol: "openai".into(),
        endpoint: url.to_owned(),
    };
    for suffix in [
        "",
        "/v1beta/openai/",
        "/v1beta/openai/chat/completions",
        "/v1beta/models/gemini-test:generateContent",
    ] {
        let (fixed, id) = route(&format!(
            "https://generativelanguage.googleapis.com{suffix}"
        ))
        .normalized("models/gemini-test")
        .unwrap();
        assert_eq!(fixed.endpoint, GEMINI_CHAT);
        assert_eq!(id, "gemini-test");
    }
    for url in [
        "https://generativelanguage.googleapis.com.example.org/v1beta/openai/",
        "https://example.org/v1beta/openai",
        "https://generativelanguage.googleapis.com:8443/v1beta/openai",
    ] {
        assert_eq!(
            route(url).normalized("google/test").unwrap(),
            (route(url), "google/test".into())
        );
    }
    assert!(
        route("https://generativelanguage.googleapis.com/v1beta/openai?key=private")
            .normalized("test")
            .is_err()
    );
}

pub fn status() -> Result<Status> {
    if offline_fixture() {
        return Ok(Status {
            source: "fixture",
            model: Some("Offline test fixture".into()),
            route: None,
        });
    }
    Store::current().read().map(status_of)
}

pub fn offline_fixture() -> bool {
    cfg!(debug_assertions)
        && std::env::var("DYUI_OFFLINE_SCENE_SMOKE").as_deref() == Ok("1")
        && std::env::var("DYUI_TEST_PROFILE")
            .is_ok_and(|id| id.len() == 32 && id.bytes().all(|b| b.is_ascii_hexdigit()))
}
pub fn save(model: &str, key: Option<&str>, route: Option<Route>) -> Result<Status> {
    Store::current().save_route(model, key, route)
}
pub fn remove() -> Result<Status> {
    Store::current().remove()
}
pub fn load() -> Option<Provider> {
    let store = Store::current();
    // Disposable profiles can test Settings but must never contact the provider.
    if store.temporary {
        return None;
    }
    store.read().ok().flatten()
}

#[cfg(test)]
#[test]
fn settings_round_trip_never_returns_saved_key() {
    let store = Store {
        target: format!("DyUI/Test/{}", ulid::Ulid::generate()),
        temporary: true,
    };
    let key = "sk-ant-fixture-only";
    assert!(store.save("claude-test", None).is_err());
    assert!(store.save("claude-test", Some("invalid")).is_err());
    let saved = store.save("claude-test", Some(key)).unwrap();
    assert_eq!(
        serde_json::to_value(saved).unwrap(),
        serde_json::json!({"source":"windows","model":"claude-test"})
    );
    assert!(store.save("bad\0model", Some(key)).is_err());
    assert!(store
        .save("claude-test", Some("sk-ant-bad\nsecret"))
        .is_err());
    store.save("claude-other", None).unwrap();
    let old = store.read().unwrap().unwrap();
    assert_eq!(old.model, "claude-other");
    assert_eq!(old.key, key);
    store
        .save("claude-other", Some("sk-ant-second-fixture"))
        .unwrap();
    let new = store.read().unwrap().unwrap();
    let mut route = Route {
        protocol: "openai".into(),
        endpoint: "https://example.org/v1/chat/completions".into(),
    };
    assert!(store
        .save_route("qwen/qwen3.8-27b", None, Some(route.clone()))
        .is_err());
    store
        .save_route(
            "qwen/qwen3.8-27b",
            Some("fixture-only"),
            Some(route.clone()),
        )
        .unwrap();
    assert_eq!(store.read().unwrap().unwrap().route, Some(route.clone()));
    assert!(store
        .save_route("fixture-only", None, Some(route.clone()))
        .is_err());
    assert_eq!(store.read().unwrap().unwrap().model, "qwen/qwen3.8-27b");
    route.endpoint = "https://second.example.org/v1/chat/completions".into();
    assert!(store
        .save_route("openai/gpt-oss-20b", None, Some(route.clone()))
        .is_err());
    for invalid in [
        "http://example.org",
        "https://u:p@example.org",
        "https://example.org/?key=secret",
        "file:///tmp",
    ] {
        route.endpoint = invalid.into();
        assert!(!route.valid());
    }
    store.remove().unwrap();
    assert_eq!(new.key, "sk-ant-second-fixture");
    assert!(store.read().unwrap().is_none());
    assert_eq!(store.remove().unwrap().source, "offline");
}
