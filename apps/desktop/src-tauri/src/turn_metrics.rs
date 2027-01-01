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
#[serde(rename_all = "lowercase")]
enum Specialist {
    Research,
    Visual,
    Simulation,
    Staging,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
enum Outcome {
    Accepted,
    Fallback,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
enum FallbackReason {
    Transport,
    Response,
    Truncated,
    Tool,
    Arguments,
    Parts,
    Motion,
    Signal,
    Geometry,
    Binding,
    Bounds,
    Layout,
    Static,
    Format,
    Validation,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
enum RetryCause {
    Length,
    Arguments,
    Format,
    Unknown,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Attempt {
    #[serde(skip_serializing_if = "Option::is_none")]
    retry_cause: Option<RetryCause>,
    #[serde(skip_serializing_if = "Option::is_none")]
    primary_issue: Option<DecodeIssue>,
    review: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    specialist: Option<Specialist>,
    #[serde(skip_serializing_if = "Option::is_none")]
    outcome: Option<Outcome>,
    #[serde(skip_serializing_if = "Option::is_none")]
    reason: Option<FallbackReason>,
    #[serde(skip_serializing_if = "Option::is_none")]
    recovered_from: Option<FallbackReason>,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    simplified: bool,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    fitted: bool,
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
#[serde(rename_all = "lowercase")]
enum ModelIssue {
    Description,
    Identity,
    Quantity,
    Caption,
    Check,
    Fields,
    Expression,
    Layout,
    Validation,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
enum DrawingIssue {
    Causality,
    Payload,
    Placement,
    Preflight,
    Illustration,
    BeatFields,
    ActorFields,
    Head,
    Housing,
    Engraving,
    Mount,
    Palette,
    Direction,
    Schema,
    Contour,
    Rect,
    RectSchema,
    RectEmpty,
    RectBounds,
    Circle,
    Outline,
    Path,
    Identity,
    Contact,
    Trajectory,
    Motion,
    Composition,
    Size,
    Validation,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
enum DecodeIssue {
    Box,
    Paint,
    Identity,
    Primitive,
    Schema,
    Fields,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
enum Artwork {
    Material, Missing, Director, Specialist, Budget, Salvaged, Plots, Composed,
    Unframed, Illustrated, Parts, Format, Validation, Geometry, Bounds, Layout,
    Signal, Binding, Static, Motion, Sparse, Covered, Subject, Sequence, Arguments, Truncated, Transport,
    Tool, Response,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
enum Variant {
    Original,
    Director,
    Delegated,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Report {
    #[serde(skip_serializing_if = "Option::is_none")]
    variant: Option<Variant>,
    version: u8,
    adapter: Adapter,
    elapsed_ms: u32,
    first_commit_ms: Option<u32>,
    input_tokens: Option<u64>,
    output_tokens: Option<u64>,
    retries: u8,
    rejections: Rejections,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    artwork: Vec<Artwork>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    model_issues: Vec<ModelIssue>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    drawing_issues: Vec<DrawingIssue>,
    attempts: Vec<Attempt>,
}

pub fn checked(value: Value) -> Result<Value> {
    let report: Report = serde_json::from_value(value)?;
    let attempts = &report.attempts;
    let reviews = attempts.iter().filter(|a| a.review).count();
    let specialists = attempts.iter().filter(|a| a.specialist.is_some()).count();
    let total = |field: fn(&Attempt) -> Option<u32>| {
        if attempts.is_empty() {
            return None;
        }
        attempts.iter().try_fold(0u64, |sum, a| Some(sum + u64::from(field(a)?)))
    };
    if report.version != 1
        || attempts.iter().filter(|a| a.retry_cause.is_some()).count() > usize::from(report.retries)
        || attempts.iter().enumerate().any(|(i, a)| {
            a.retry_cause.is_some() && (a.review || a.specialist.is_some()
                || !attempts[..i].iter().any(|prev| !prev.review && prev.specialist.is_none()))
        })
        || report.model_issues.len() > usize::from(report.rejections.model.min(3))
        || report.drawing_issues.len() > usize::from(report.rejections.drawing.min(3))
        || report.artwork.len() > 12
        || reviews > 3
        || attempts.iter().skip(1).any(|a| matches!(a.specialist, Some(Specialist::Research)))
        || specialists > 1 + usize::from(attempts.first().is_some_and(|a| matches!(a.specialist, Some(Specialist::Research))))
        || (specialists > 0 && !matches!(report.adapter, Adapter::Chat))
        || attempts.iter().any(|a| {
            a.specialist.is_some() != a.outcome.is_some()
                || (a.primary_issue.is_some()
                    && !(matches!(a.specialist, Some(Specialist::Visual))
                        && (matches!(a.outcome, Some(Outcome::Fallback))
                            || matches!(a.recovered_from, Some(FallbackReason::Parts)))))
                || ((a.simplified || a.fitted || a.recovered_from.is_some()) &&
                    !(matches!(a.specialist, Some(Specialist::Visual)) && matches!(a.outcome, Some(Outcome::Accepted))))
                || (a.recovered_from.is_some() && (a.simplified || !matches!(a.recovered_from,
                    Some(FallbackReason::Parts | FallbackReason::Motion | FallbackReason::Format |
                        FallbackReason::Signal | FallbackReason::Binding | FallbackReason::Bounds |
                        FallbackReason::Layout | FallbackReason::Static))))
                || matches!(a.outcome, Some(Outcome::Fallback)) != a.reason.is_some()
                || (a.specialist.is_some() && a.review)
                || (matches!(a.outcome, Some(Outcome::Accepted)) && a.status != 200)
        })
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
        let mut trace = report.clone();
        trace["artwork"] = json!(["material", "director", "covered", "specialist", "composed"]);
        assert_eq!(checked(trace.clone()).unwrap(), trace);
        trace["artwork"] = json!(["director", "sequence", "specialist", "composed"]);
        assert_eq!(checked(trace.clone()).unwrap(), trace);
        trace["artwork"] = json!(["private text"]);
        assert!(checked(trace.clone()).is_err());
        trace["artwork"] = json!(vec!["director"; 13]);
        assert!(checked(trace).is_err());
        let mut retry = report.clone();
        retry["attempts"][0]["retryCause"] = json!("arguments");
        assert!(checked(retry).is_err());
        let mut retry = report.clone();
        retry["attempts"].as_array_mut().unwrap().push(report["attempts"][0].clone());
        retry["inputTokens"] = json!(24);
        retry["retries"] = json!(1);
        retry["attempts"][1]["retryCause"] = json!("length");
        assert_eq!(checked(retry.clone()).unwrap(), retry);
        retry["attempts"][1]["retryCause"] = json!("private fixture");
        assert!(checked(retry).is_err());
        let mut failures = report.clone();
        failures["modelIssues"] = json!(["identity"]);
        assert!(checked(failures.clone()).is_err());
        failures["rejections"]["model"] = json!(1);
        assert_eq!(checked(failures.clone()).unwrap(), failures);
        failures["modelIssues"] = json!(["private fixture"]);
        assert!(checked(failures).is_err());
        let mut drawing = report.clone();
        drawing["drawingIssues"] = json!(["contact"]);
        assert!(checked(drawing.clone()).is_err());
        drawing["rejections"]["drawing"] = json!(1);
        assert_eq!(checked(drawing.clone()).unwrap(), drawing);
        for issue in [
            "rect", "rectschema", "rectempty", "rectbounds", "circle", "path", "outline",
            "causality", "payload", "placement", "preflight", "illustration", "beatfields", "actorfields",
            "head", "housing", "engraving", "mount", "palette", "direction",
        ] {
            drawing["drawingIssues"] = json!([issue]);
            assert_eq!(checked(drawing.clone()).unwrap(), drawing);
        }
        drawing["drawingIssues"] = json!(["private fixture"]);
        assert!(checked(drawing).is_err());
        let mut study = report.clone();
        study["variant"] = json!("director");
        assert_eq!(checked(study.clone()).unwrap(), study);
        study["variant"] = json!("unknown");
        assert!(checked(study).is_err());
        let mut delegated = report.clone();
        delegated["attempts"][0]["specialist"] = json!("visual");
        assert!(checked(delegated.clone()).is_err());
        delegated["attempts"][0]["outcome"] = json!("accepted");
        assert_eq!(checked(delegated.clone()).unwrap(), delegated);
        let mut coordinated = delegated.clone();
        let mut research = coordinated["attempts"][0].clone();
        research["specialist"] = json!("research");
        coordinated["attempts"].as_array_mut().unwrap().insert(0, research);
        coordinated["inputTokens"] = json!(24);
        assert_eq!(checked(coordinated.clone()).unwrap(), coordinated);
        coordinated["attempts"][1]["specialist"] = json!("research");
        assert!(checked(coordinated).is_err());
        let mut partial = delegated.clone();
        partial["attempts"][0]["simplified"] = json!(true);
        partial["attempts"][0]["fitted"] = json!(true);
        assert_eq!(checked(partial.clone()).unwrap(), partial);
        partial["attempts"][0]["specialist"] = json!("staging");
        assert!(checked(partial).is_err());
        let mut recovered = delegated.clone();
        recovered["attempts"][0]["recoveredFrom"] = json!("bounds");
        assert_eq!(checked(recovered.clone()).unwrap(), recovered);
        recovered["attempts"][0]["recoveredFrom"] = json!("transport");
        assert!(checked(recovered).is_err());
        let mut decoded = delegated.clone();
        decoded["attempts"][0]["primaryIssue"] = json!("box");
        assert!(checked(decoded.clone()).is_err());
        decoded["attempts"][0]["recoveredFrom"] = json!("parts");
        assert!(checked(decoded.clone()).is_ok());
        decoded["attempts"][0]["primaryIssue"] = json!("private text");
        assert!(checked(decoded).is_err());
        delegated["attempts"][0]["outcome"] = json!("fallback");
        assert!(checked(delegated.clone()).is_err());
        delegated["attempts"][0]["reason"] = json!("validation");
        assert_eq!(checked(delegated.clone()).unwrap(), delegated);
        delegated["attempts"][0]["specialist"] = json!("untrusted");
        assert!(checked(delegated).is_err());
        report["outputTokens"] = json!(0);
        assert!(checked(report.clone()).is_err());
        report["outputTokens"] = Value::Null;
        report["attempts"][0]["prompt"] = json!("private fixture");
        assert!(checked(report).is_err());
    }
}
