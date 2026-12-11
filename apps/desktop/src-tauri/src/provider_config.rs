//! The WebView receives only the source of configuration, never the key.
use windows_sys::Win32::Security::Credentials::{CredFree, CredReadW, CRED_TYPE_GENERIC};

pub struct Provider {
    pub model: String,
    pub key: String,
    pub source: &'static str,
}

fn pair(model: &str, key: &str, source: &'static str) -> Option<Provider> {
    let (model, key) = (model.trim(), key.trim());
    if model.is_empty()
        || key.is_empty()
        || model.chars().any(char::is_control)
        || key.chars().any(char::is_control)
    {
        return None;
    }
    Some(Provider {
        model: model.to_owned(),
        key: key.to_owned(),
        source,
    })
}

pub fn load() -> Option<Provider> {
    #[cfg(debug_assertions)]
    if std::env::var_os("DYUI_TEST_PROFILE").is_some() {
        return None;
    }
    if let (Ok(model), Ok(key)) = (
        std::env::var("DYUI_AGENT_MODEL"),
        std::env::var("DYUI_ANTHROPIC_API_KEY"),
    ) {
        if let Some(config) = pair(&model, &key, "environment") {
            return Some(config);
        }
    }
    read_named("DyUI/Anthropic")
}

fn read_named(target: &str) -> Option<Provider> {
    let name: Vec<u16> = target.encode_utf16().chain([0]).collect();
    let mut ptr = std::ptr::null_mut();
    // SAFETY: One CredReadW allocation owns both fields. UserName is NUL
    // terminated. The blob contains UTF-16 bytes and need not be aligned.
    unsafe {
        if CredReadW(name.as_ptr(), CRED_TYPE_GENERIC, 0, &mut ptr) == 0 {
            return None;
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
            pair(&model, secret.trim_end_matches('\0'), "windows")
        })();
        CredFree(ptr.cast());
        value
    }
}

#[cfg(test)]
#[test]
fn generic_credential_round_trip_uses_a_disposable_session_entry() {
    use windows_sys::Win32::Security::Credentials::*;
    let target = format!("DyUI/Test/{}", ulid::Ulid::generate());
    let mut name: Vec<u16> = target.encode_utf16().chain([0]).collect();
    let mut model: Vec<u16> = "fixture-model".encode_utf16().chain([0]).collect();
    let mut key: Vec<u16> = "fixture-only".encode_utf16().collect();
    let entry = CREDENTIALW {
        Type: CRED_TYPE_GENERIC,
        Persist: CRED_PERSIST_SESSION,
        TargetName: name.as_mut_ptr(),
        UserName: model.as_mut_ptr(),
        CredentialBlob: key.as_mut_ptr().cast(),
        CredentialBlobSize: (key.len() * 2) as u32,
        ..Default::default()
    };
    // SAFETY: all buffers outlive the calls. Only the random test entry is deleted.
    unsafe {
        assert_ne!(CredWriteW(&entry, 0), 0);
    }
    let result = read_named(&target);
    unsafe {
        assert_ne!(CredDeleteW(name.as_ptr(), CRED_TYPE_GENERIC, 0), 0);
    }
    let config = result.unwrap();
    assert_eq!(config.model, "fixture-model");
    assert_eq!(config.key, "fixture-only");
    assert!(read_named(&target).is_none());
}
