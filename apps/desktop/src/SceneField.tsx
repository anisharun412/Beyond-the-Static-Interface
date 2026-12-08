import { useLayoutEffect, useRef, useState } from "react";
import { compile } from "@ls/choreography";
import type { Request, Sample } from "@ls/choreography";
import { paragraphs } from "@ls/presentation";
import { play } from "./playback";
import type { Card } from "./playback";

export type Target = Pick<Request<Card>, "stamp" | "next" | "viewport">;
type Plan = ReturnType<typeof compile<Card>> & { generation: number };

function body(card: Card) {
  return <>
    <span className="source"><i/>{card.source}</span>
    {paragraphs(card, card.band).map(p => p.role === "heading"
      ? <span key={p.id} className="heading" role="heading" aria-level={p.level}>{p.text}</span>
      : <span key={p.id} className="paragraph">{p.text}</span>)}
  </>;
}

const face = (card: Card) => card.band === "focus" ? (card.compact ? "focus compact" : "focus") : "summary";

export function SceneField({ target, onSelect }: { target?: Target; onSelect: (id: string) => void }) {
  const layer = useRef<HTMLDivElement>(null);
  const samples = useRef<Sample<Card>[]>([]);
  const frameId = useRef(0);
  const serial = useRef(0);
  const [plan, setPlan] = useState<Plan>();
  const [settled, setSettled] = useState(0);
  const stop = useRef<(() => void) | undefined>(undefined);

  useLayoutEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    function retarget() {
      stop.current?.();
      const generation = ++serial.current;
      if (!target || document.hidden) {
        layer.current!.dataset.phase = "held";
        layer.current!.inert = true;
        return;
      }
      const mode = !frameId.current && target.next.some(n => n.source === "Saved") ? "restore" :
        samples.current.length && samples.current.some(s => s.item.band === "focus" &&
          s.item.id === target.stamp.candidateId) ? "reconcile" : "live";
      setPlan({ ...compile({ ...target, mode, sourceFrame: frameId.current, rendered: samples.current,
        reducedMotion: query.matches }), generation });
    }
    retarget();
    query.addEventListener("change", retarget);
    document.addEventListener("visibilitychange", retarget);
    return () => {
      query.removeEventListener("change", retarget);
      document.removeEventListener("visibilitychange", retarget);
      stop.current?.();
    };
  }, [target]);

  useLayoutEffect(() => {
    if (!plan || plan.generation !== serial.current) return;
    const el = layer.current!;
    const { generation, stamp, sourceFrame, tracks, mode } = plan;
    el.inert = true;
    el.dataset.phase = "ready";
    el.dataset.generation = String(generation);
    stop.current = play(el, tracks, plan.reducedMotion, next => {
      samples.current = next;
      frameId.current++;
    }, phase => {
      if (serial.current !== generation) return;
      if (phase === "settled") {
        samples.current = samples.current.filter((_,i) => tracks[i].verb !== "contract");
        setSettled(generation);
        el.inert = false;
      }
      el.dataset.phase = phase;
      el.dispatchEvent(new CustomEvent("dyui:presentation", { bubbles: true,
        detail: { phase, generation, stamp, sourceFrame, frameId: frameId.current, mode } }));
    });
  }, [plan]);

  const done = settled === plan?.generation;
  return <div className="motion-layer" ref={layer}>
    {plan?.tracks.map(({item, previous, verb, from, to}) => {
      const exiting = verb === "contract";
      if (done && exiting) return null;
      const other: Card = verb === "morph" && previous ? previous :
        { ...item, band: item.band === "focus" ? "field" : "focus" };
      return <div className="moving" key={item.id} data-verb={verb}
        style={{ width: item.rect.w, height: item.rect.h }}>
        {exiting ? <div className={"ghost " + face(item)} aria-hidden="true" inert>{body(item)}</div> :
          item.band === "focus" ? <article className={"node " + face(item)} tabIndex={0}
            aria-label={paragraphs(item,item.band)[0]?.text.slice(0,80)}>{body(item)}</article> :
            <button type="button" className="node related summary" onClick={() => onSelect(item.id)}>{body(item)}</button>}
        {!done && (from.contentMorph !== Number(item.band === "focus") || to.contentMorph !== from.contentMorph) &&
          <div className={"ghost " + face(other)} aria-hidden="true" inert>{body(other)}</div>}
      </div>;
    })}
  </div>;
}
