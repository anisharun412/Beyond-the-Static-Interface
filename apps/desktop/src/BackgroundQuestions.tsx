import { invoke } from "@tauri-apps/api/core";
import { useEffect, useState } from "react";
import { Reply } from "./Reply";

type Question = {
  id: string;
  prompt: string;
  revision: number;
  status: "running" | "failed" | "cancelled" | "completed" | "interrupted";
  result: string | null;
};

export function BackgroundQuestions({ view, start, prompt, setPrompt, onChange, connect, blocked }: {
  view:string; start?:(prompt:string)=>Promise<void>; prompt:string; setPrompt:(text:string)=>void;
  onChange:()=>void; connect?:()=>void; blocked?:boolean;
}) {
  const [questions, setQuestions] = useState<Question[]>();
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
      onChange();
    } catch (reason) {
      setError(typeof reason === "string" ? reason : "Could not update this task.");
    } finally { setBusy(false); }
  }

  const ready=!!start && !!questions && !running && !!prompt.trim() && !blocked;
  return <fieldset disabled={busy || blocked}>
    <p>Ask about this chat’s saved scene while you work in another chat. Tasks are read-only and stop if you quit DyUI.</p>
    <div className="task-composer">
      <textarea value={prompt} aria-label="Background question" placeholder="What should I look into?" maxLength={4096} rows={3}
        onKeyDown={event=>{
          if(event.key==="Enter" && !event.shiftKey && !event.nativeEvent.isComposing){
            event.preventDefault(); if(ready)void submit();
          }
        }} onChange={event => setPrompt(event.target.value)}/>
      {start ? <button type="button" disabled={!ready} onClick={() => void submit()}>{busy?"Starting…":"Ask in background"}</button>
        : connect ? <button type="button" onClick={connect}>Connect a model</button>
        : <p>Return to the current scene and check project permissions to start a task.</p>}
    </div>
    {error && <p role="alert">{error}</p>}
    <div aria-live="polite">
      <h2>Tasks in this chat</h2>
      {!questions && !error && <p>Loading tasks…</p>}
      {questions?.length === 0 && <p>No background questions yet.</p>}
      {questions?.map(q => <section key={q.id}>
        <strong>{q.prompt}</strong>
        <p data-task={q.status}>Revision {q.revision} · {q.status}</p>
        {q.result && <Reply text={q.result}/>}
        {q.status === "running" && <button type="button" onClick={() => void submit(q.id)}>Cancel task</button>}
        {q.status === "failed" && <p>Could not get a response. Check the provider and network.</p>}
        {start && !running && !prompt.trim() && q.status !== "completed" &&
          <button type="button" onClick={() => setPrompt(q.prompt)}>Retry with current scene</button>}
      </section>)}
    </div>
  </fieldset>;
}
