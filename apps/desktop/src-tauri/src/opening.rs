//! The progress channel cannot carry a scene operation, markup or a receipt.
use crate::host::{Error, Result};
use serde::Deserialize;
use serde_json::Value;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Opening {
    source: String,
    title: String,
    steps: Vec<Step>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Step {
    caption: String,
    readings: Vec<Reading>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Reading {
    key: String,
    text: String,
}

fn label(s: &str, limit: usize) -> bool {
    !s.trim().is_empty() && s.chars().count() <= limit && !s.chars().any(char::is_control)
}

pub fn checked(value: Value) -> Result<Value> {
    let opening = Opening::deserialize(&value).map_err(|_| Error::Protocol)?;
    if !matches!(opening.source.as_str(), "cache" | "model" | "lesson")
        || !label(&opening.title, 96)
        || !(1..=2).contains(&opening.steps.len())
    {
        return Err(Error::Protocol);
    }
    for step in &opening.steps {
        let mut keys = std::collections::HashSet::new();
        if !label(&step.caption, 240)
            || !(1..=6).contains(&step.readings.len())
            || step.readings.iter().any(|r| {
                !label(&r.key, 48) || !label(&r.text, 128) || !keys.insert(&r.key)
            })
        {
            return Err(Error::Protocol);
        }
    }
    Ok(value)
}

#[test]
fn opening_is_bounded_display_data_only() {
    use serde_json::json;
    let mark = json!({"key":"v-T","text":"Temperature 42"});
    let step = json!({"caption":"First sample","readings":[mark]});
    let mut value = json!({"source":"model","title":"Cooling","steps":[step]});
    assert!(checked(value.clone()).is_ok());
    value["steps"][0]["readings"] = json!([mark,mark]);
    assert!(checked(value.clone()).is_err());
    value["steps"] = json!([step,step,step]);
    assert!(checked(value.clone()).is_err());
    value["steps"] = json!([step]);
    value["ops"] = json!([]);
    assert!(checked(value).is_err());
}
