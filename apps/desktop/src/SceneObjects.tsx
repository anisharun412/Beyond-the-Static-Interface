import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { FieldGesture } from "@ls/protocol";

type ObjectSummary = {
  id: string;
  label: string;
  pinned: boolean;
  primary: boolean;
  comparison: boolean;
  dormant: boolean;
  provenance: {author:"agent"|"system"|"user";seq:number;wallMs:number};
};

export interface ObjectControls {
  revision: number;
  arrange: (node: string, action: FieldGesture["action"], degrees?: number) => Promise<void>;
}

export function SceneObjects({ view, controls, close }: {
  view: string;
  controls: ObjectControls;
  close: () => void;
}) {
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [page, setPage] = useState<{ total: number; items: ObjectSummary[] }>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { revision, arrange } = controls;

  useEffect(() => {
    let active = true;
    setPage(undefined);
    setError("");
    invoke<{ total: number; items: ObjectSummary[] }>("scene_chat", {
      view, action: { type: "objects", revision, query, offset }
    }).then(result => {
      if (active) setPage(result);
    }).catch(() => {
      if (active) setError("Could not load this chat’s objects. Reopen the panel to retry.");
    });
    return () => { active = false; };
  }, [view, revision, query, offset]);

  async function change(id: string, action: FieldGesture["action"]) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await arrange(id, action);
      close();
    } catch (reason) {
      setError(typeof reason === "string" ? reason : "Could not rearrange this scene.");
    } finally {
      setBusy(false);
    }
  }

  return <fieldset disabled={busy}>
    <label>Find an object<input type="search" autoFocus value={query} maxLength={100}
      onChange={event => { setQuery(event.target.value); setOffset(0); }}/></label>
    {error && <p role="alert">{error}</p>}
    {!page && !error && <p role="status">Loading objects…</p>}
    {page?.total === 0 && <p>No matching objects.</p>}
    {page?.items.map(item => <div className="chat-row" key={item.id}>
      <small>{item.dormant ? "Dormant" : item.primary ? "Focus" : item.comparison ? "Comparison" : "In view"}
        {item.pinned && " · Pinned"}
        <span title={new Date(item.provenance.wallMs).toLocaleString()}>
          {" · "}{item.provenance.author==="agent"?"AI":item.provenance.author==="system"?"Local":"User"}
          {" · Event "}{item.provenance.seq}
        </span></small>
      <button type="button" className="object-title" onClick={() => void change(item.id, item.dormant ? "recover" : "focus")}>
        {item.label}
      </button>
      {(!item.dormant || item.pinned) &&
        <button type="button" onClick={() => void change(item.id, item.pinned ? "unpin" : "pin")}>{item.pinned ? "Unpin" : "Pin"}</button>}
      {!item.dormant && !item.primary &&
        <button type="button" onClick={() => void change(item.id, "compare")}>{item.comparison ? "End comparison" : "Compare"}</button>}
      {!item.dormant && !item.pinned &&
        <button type="button" onClick={() => void change(item.id, "dismiss")}>Dismiss</button>}
    </div>)}
    {offset > 0 && <button type="button" onClick={() => setOffset(offset - 32)}>Previous objects</button>}
    {page && offset + 32 < page.total && <button type="button" onClick={() => setOffset(offset + 32)}>More objects</button>}
  </fieldset>;
}
