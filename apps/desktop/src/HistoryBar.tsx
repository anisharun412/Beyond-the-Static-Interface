import { useEffect, useRef, useState } from "react";

export function HistoryBar({ position, last, revision, onSeek }: {
  position: number; last: number; revision: number | null | undefined;
  onSeek: (position?: number) => void;
}) {
  const [preview, setPreview] = useState<number>();
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const cursor = preview ?? position;
  function seek(next?: number) {
    window.clearTimeout(timer.current);
    setPreview(undefined);
    if (next !== position) onSeek(next);
  }
  function scrub(next: number) {
    // Coalesce rapid key repeats and drag events before requesting a replay.
    window.clearTimeout(timer.current);
    setPreview(next);
    timer.current = window.setTimeout(() => seek(next), 180);
  }
  const status = cursor !== position ? "Preview" : revision === undefined ? "Loading…" :
    revision === null ? "Unavailable" : "Revision " + revision;
  return <nav className="history" aria-label="Saved scene history">
    <div className="history-status" aria-live="polite">
      <strong>Past save {cursor} of {last}</strong>
      <span>{status} · Read-only</span>
    </div>
    <button onClick={() => seek()} autoFocus={last === 1}>Back to latest</button>
    {last > 1 && <div className="history-scrub">
      <button disabled={cursor === 1} onClick={() => seek(cursor - 1)}>Earlier</button>
      <input autoFocus type="range" min={1} max={last} step={1} value={cursor}
        aria-label="Earlier saves" aria-valuetext={`Save ${cursor} of ${last}`}
        onChange={event => scrub(event.currentTarget.valueAsNumber)}
        onPointerUp={event => seek(event.currentTarget.valueAsNumber)}/>
      <button disabled={cursor === last} onClick={() => seek(cursor + 1)}>Later</button>
    </div>}
  </nav>;
}
