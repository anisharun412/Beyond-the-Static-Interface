import { invoke } from "@tauri-apps/api/core";
import { useEffect, useState } from "react";

type Question = {
  id: string;
  prompt: string;
  revision: number;
  status: "running" | "failed" | "cancelled" | "completed" | "interrupted";
  result: string | null;
};

export function BackgroundQuestions({ view, start }: { view: string; start?: (prompt: string) => Promise<void> }) {
  const [questions, setQuestions] = useState<Question[]>();
  const [prompt, setPrompt] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [generation, setGeneration] = useState(0);
  const running = questions?.some(q => q.status === "running");

  useEffect(() => {
    let active = true;
    let timer: number;
    async function load() {
      try {
        const rows = await invoke<Question[]>("scene_chat", { view, action: {type:"questions"} });
        if (!active) return;
        setQuestions(rows);
        if (rows.some(q => q.status === "running")) timer = window.setTimeout(load, 1200);
      } catch {
        if (active) setError("Could not read background questions. Reopen Tasks to retry.");
      }
    }
    void load();
    return () => { active = false; clearTimeout(timer); };
  }, [view, generation]);

  async function submit(task?: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (task) await invoke("scene_chat", { view, action: { type: "cancel_task", task } });
      else if (start) { await start(prompt); setPrompt(""); }
      setGeneration(current => current + 1);
    } catch (reason) {
      setError(typeof reason === "string" ? reason : "Could not update this task.");
    } finally { setBusy(false); }
  }

  return <fieldset disabled={busy}>
    <p>Ask about this chat’s saved scene while you work elsewhere. Results stay in this chat.</p>
    {start ? <>
      <label>Background question<textarea value={prompt} maxLength={4096} rows={3}
        onChange={event => setPrompt(event.target.value)}/></label>
      <button type="button" disabled={running || !prompt.trim()} onClick={() => void submit()}>Ask in background</button>
    </> : <p>Connect a chat model and return to the current scene to ask a question.</p>}
    {error && <p role="alert">{error}</p>}
    <div aria-live="polite">
      {questions?.length === 0 && <p>No background questions yet.</p>}
      {questions?.map(q => <section key={q.id}>
        <strong>{q.prompt}</strong>
        <p>Revision {q.revision} · {q.status}</p>
        {q.result && <p>{q.result}</p>}
        {q.status === "running" && <button type="button" onClick={() => void submit(q.id)}>Cancel task</button>}
        {q.status === "failed" && <p>Could not get a response. Check the provider and network.</p>}
        {start && !running && q.status !== "completed" &&
          <button type="button" onClick={() => setPrompt(q.prompt)}>Retry with current scene</button>}
      </section>)}
    </div>
  </fieldset>;
}
