//! Read-only conversion of exported GitHub Actions job evidence to a bounded table.
//! Job order in a list does not imply a dependency between those jobs.
use serde::Deserialize;

#[derive(Deserialize)]
#[serde(untagged)]
enum Export {
    List { jobs: Vec<Job> },
    Single(Job),
}

#[derive(Deserialize)]
struct Job {
    id: u64,
    run_id: u64,
    head_sha: String,
    name: String,
    steps: Vec<Step>,
}

#[derive(Deserialize)]
struct Step {
    number: u32,
    name: String,
    status: String,
    conclusion: Option<String>,
}

pub const HEADERS: &str = "Actions step,Outcome,Job,Commit,Run ID,Job ID,Step number";

fn quote(value: &str) -> Option<String> {
    if value.trim().is_empty() || value.len() > 1024 || value.chars().any(char::is_control) {
        return None;
    }
    Some(format!("\"{}\"", value.replace('"', "\"\"")))
}

pub fn normalize(input: &str) -> Option<String> {
    if input.len() > 1024 * 1024 {
        return None;
    }
    let jobs = match serde_json::from_str(input.trim_start_matches('\u{feff}')).ok()? {
        Export::List { jobs } => jobs,
        Export::Single(job) => vec![job],
    };
    let run = jobs.first()?.run_id;
    let mut seen = std::collections::HashSet::new();
    let mut csv = HEADERS.to_owned();
    for job in jobs {
        if job.run_id != run
            || !seen.insert(job.id)
            || job.steps.is_empty()
            || job.head_sha.len() != 40
            || !job.head_sha.bytes().all(|b| b.is_ascii_hexdigit())
        {
            return None;
        }
        let mut previous = 0;
        let name = quote(&job.name)?;
        for step in job.steps {
            if step.number <= previous {
                return None;
            }
            previous = step.number;
            let outcome = step.conclusion.as_deref().unwrap_or(&step.status);
            csv.push_str(&format!(
                "\n{},{},{},{},{},{},{}",
                quote(&step.name)?,
                quote(outcome)?,
                name,
                job.head_sha,
                run,
                job.id,
                step.number
            ));
            if csv.len() > 128 * 1024 {
                return None;
            }
        }
    }
    Some(csv)
}

#[test]
fn replay_preserves_evidence_and_rejects_ambiguous_order() {
    let step = serde_json::json!({"name":"Run, \"test\"","number":1,"status":"completed","conclusion":"failure"});
    let mut job = serde_json::json!({"id":2,"run_id":3,"head_sha":"b".repeat(40),"name":"Build","steps":[step]});
    let table = normalize(&job.to_string()).unwrap();
    assert!(table.contains("\"Run, \"\"test\"\"\",\"failure\""));
    job["steps"] = serde_json::json!([step, step]);
    assert!(normalize(&job.to_string()).is_none());
    assert!(normalize(r#"{"jobs":[]}"#).is_none());
}
