//! Only bounded, content-free diagnostic fields may reach the WebView.
use crate::host::{Error, Result};
use serde::{Deserialize, Serialize};
use serde_json::Value;

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
enum Adapter {
    Messages,
    Chat,
    Groq,
    Gemini,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Attempt {
    review: bool,
    start_ms: u32,
    duration_ms: u32,
    status: u16,
    input: Option<u32>,
    output: Option<u32>,
}

#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Rejections {
    model: u8,
    drawing: u8,
    host: u8,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Report {
    version: u8,
    adapter: Adapter,
    elapsed_ms: u32,
    first_commit_ms: Option<u32>,
    input_tokens: Option<u64>,
    output_tokens: Option<u64>,
    retries: u8,
    rejections: Rejections,
    attempts: Vec<Attempt>,
}

pub fn checked(value: Value) -> Result<Value> {
    let report: Report = serde_json::from_value(value)?;
    let attempts = &report.attempts;
    let reviews = attempts.iter().filter(|a| a.review).count();
    let total = |field: fn(&Attempt) -> Option<u32>| {
        if attempts.is_empty() {
            return None;
        }
        attempts.iter().try_fold(0u64, |sum, a| Some(sum + u64::from(field(a)?)))
    };
    if report.version != 1
        || reviews > 3
        || attempts.len() - reviews > 12
        || usize::from(report.retries) > attempts.len() - reviews
        || report.input_tokens != total(|a| a.input)
        || report.output_tokens != total(|a| a.output)
        || report.first_commit_ms.is_some_and(|t| t > report.elapsed_ms)
        || attempts.iter().any(|a| a.status > 599 || a.start_ms.saturating_add(a.duration_ms) > report.elapsed_ms)
    {
        return Err(Error::Protocol);
    }
    Ok(serde_json::to_value(report)?)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn turn_metrics_exclude_untrusted_strings_and_inconsistent_totals() {
        let mut report = json!({
            "version":1, "adapter":"chat", "elapsedMs":13, "firstCommitMs":null,
            "inputTokens":12,"outputTokens":null,"retries":0,
            "rejections":{"model":0,"drawing":0,"host":0},
            "attempts":[{"review":false,"startMs":1,"durationMs":10,"status":200,"input":12,"output":null}]
        });
        assert_eq!(checked(report.clone()).unwrap(), report);
        report["outputTokens"] = json!(0);
        assert!(checked(report.clone()).is_err());
        report["outputTokens"] = Value::Null;
        report["attempts"][0]["prompt"] = json!("private fixture");
        assert!(checked(report).is_err());
    }
}
