import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Channel, invoke } from "@tauri-apps/api/core";
import { compile } from "@ls/choreography";
import type { Request, Sample } from "@ls/choreography";
import { LiveStage } from "./LiveStage";
import { StageGroup, type CinemaHost } from "./StageGroup";
import { timeline } from "./cinematicTimeline";
import { MechanismPlayer } from "./MechanismPlayer";
import { TechnicalDiagram } from "./Diagram";
import { CompositionView } from "./CompositionView";
import { Drawing } from "./Drawing";
import { GeneratedFigure } from "./GeneratedFigure";
import { StoryVisual } from "./StoryVisual";
import { CsvVisual } from "./CsvVisual";
import { regionsFor } from "@ls/catalog";
import type { RegionContext } from "@ls/protocol";
import { readHit } from "./proseInput";
import { play } from "./playback";
import type { Card } from "./playback";

export type Target = Pick<Request<Card>, "stamp" | "next" | "viewport" | "exclusions"> & {
  live?: Release;
  historyPosition?: number;
  focusId?: string;
  restoreDisplay?: { w: number; h: number; boxW: number; boxH: number; bottom: number; generation: number; epoch: string };
};
type Timeline = ReturnType<typeof compile<Card>>;
export type Release = { plan: Timeline; revision: number };
type Plan = Timeline & { generation: number; revision?: number; viewport: Target["viewport"] };

function subjectOnly(stage:import("@ls/catalog").Stage){
  const subject=stage.actors[0];
  return !stage.structure && stage.actors.length===1 && subject.id==="subject" && stage.cues.length===1 &&
    subject.label===stage.title && !subject.layers && !stage.cues[0].shot;
}

function body(card: Card, interactive = false, selectedRegion?: string, display?:{view:string;revision:number;review:boolean}) {
  if(card.kind==="portal") return <Drawing visual={card.visual} selected={selectedRegion==="visual"}/>;
  if(card.kind==="chart")return <><span className="heading" data-region="dataset">{card.name}</span>{card.band==="focus" && display && <CsvVisual key={card.dataRef.snapshotId} reference={card.dataRef} selected={selectedRegion} interactive={interactive} {...display}/>}</>;
  if (card.kind === "diagram") {
    if (card.composition) return card.band === "focus"
      ? <CompositionView key={card.id+"/"+card.contentVersion} scene={card.composition} selected={selectedRegion}
          storageKey={card.contentVersion ? "dyui.composition."+card.id+"/"+card.contentVersion : undefined} interactive={interactive}/>
      : <span className="heading" data-region="title">{card.composition.title}</span>;
    if(card.figure)return <GeneratedFigure nodeId={card.id} figure={card.figure} focus={card.band==="focus"}
      interactive={interactive} selected={selectedRegion}/>;
    if (card.stage) {
      const subject=card.stage.actors[0];
      if (subjectOnly(card.stage)) {
        return <span className="scene-subject">
          <span className="subject-mark" data-region={card.band==="focus"?"cue-0-subject":undefined} aria-hidden="true">{subject.glyph??Array.from(subject.label)[0]}</span>
          <span className="heading" data-region="title">{subject.label}</span>
          <span className={card.band==="focus"?"paragraph":"subject-summary"} data-region={card.band==="focus"?"cue-0":undefined}>{card.stage.cues[0].caption}</span>
        </span>;
      }
      const key=card.id+"/"+(card.contentVersion??card.stage.title);
      return card.band==="focus"
        ? <LiveStage key={key+"/"+interactive} stage={card.stage} interactive={interactive} selected={selectedRegion}
            review={display?.review}/>
        : <span className="heading" data-region="title">{card.stage.title}</span>;
    }
    if (card.mermaid) return <TechnicalDiagram key={card.mermaid.code} diagram={card.mermaid}
      focus={card.band==="focus"} interactive={interactive} selected={selectedRegion}/>;
    if (card.story) return <StoryVisual story={card.story} focus={card.band==="focus"} selected={selectedRegion} interactive={interactive}/>;
    const focus = card.band === "focus";
    return <>
      <span className="source"><i/>{card.source} · Flow · {card.steps.length} steps</span>
      <span className="flow" role={focus ? "list" : undefined} aria-label={focus ? "Flow steps" : undefined}>
        {regionsFor(card, card.band).map((step, i) =>
          <span key={step.id} role={focus ? "listitem" : undefined} className="flow-row">
            {focus && <span aria-hidden="true" className="flow-index">{i + 1}</span>}
            <span data-region={step.id} aria-current={step.id === selectedRegion || undefined} className="flow-label" role={interactive ? "button" : undefined}
              tabIndex={interactive ? 0 : undefined} onKeyDown={e => {
                if (interactive && e.key === " ") { e.preventDefault(); e.currentTarget.click(); }
              }}>{step.text}</span>
          </span>)}
      </span>
    </>;
  }
  return <>
    <span className="source"><i/>{card.source}</span>
    {regionsFor(card, card.band).map(p => p.role === "heading"
      ? <span key={p.id} data-region={p.id} aria-current={p.id === selectedRegion || undefined} className="heading" role="heading" aria-level={"level" in p && typeof p.level==="number" ? p.level : undefined}>{p.text}</span>
      : <span key={p.id} data-region={p.id} aria-current={p.id === selectedRegion || undefined} className="paragraph">{p.text}</span>)}
  </>;
}

const face = (card: Card) => card.band === "focus" ? (card.compact ? "focus compact" : "focus") : "summary";

export function SceneField({ cinema, onReady, onArrange, target, selection, onSelect, onGround, onCommit, onRestored, onPreview, onHistory, onInterrupt }: {
  cinema:CinemaHost;
  onInterrupt: () => void;
  onReady: (display?:Target["restoreDisplay"], revision?:number)=>void;
  onArrange?: (node: string, action: "compare" | "bearing", degrees?: number) => void;
  selection?: Pick<RegionContext,"nodeId"|"regionId"|"contentVersion"> | null;
  target?: Target; onSelect: (id: string) => void; onCommit: (release: Release) => void;
  onGround: (context: RegionContext | undefined) => void;
  onRestored: () => void; onPreview: () => void;
  onHistory: (revision: number | null | undefined) => void;
}) {
  const layer = useRef<HTMLDivElement>(null);
  const samples = useRef<Sample<Card>[]>([]);
  const frameId = useRef(0);
  const witnessed = useRef<Plan | undefined>(undefined);
  const request = useRef(0);
  const reported = useRef<Promise<void>>(Promise.resolve());
  const serial = useRef(0);
  const [blocked, setBlocked] = useState(false);
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const recover = useRef<(generation:number)=>void>(()=>{});
  const consumedRelease = useRef<Target["live"]>(undefined);
  const restoreSource=useRef<string|undefined>(undefined);
  const [plan, setPlan] = useState<Plan>();
  const [settled, setSettled] = useState(0);
  const stop = useRef<(() => void) | undefined>(undefined);

  useLayoutEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    let retry:number|undefined;
    function retarget(){ present(0); }
    function present(attempt:number) {
      clearTimeout(retry);
      onReady();
      stop.current?.();
      setSettled(0);
      const generation = ++serial.current;
      // A native focus/size event can invalidate the presentation between
      // approval and paint. Re-read only this durable head. A new target or
      // view always cancels the retry, including on navigation to history.
      recover.current=failed=>{
        if(failed!==serial.current || generation!==failed || document.hidden)return;
        const el=layer.current!;
        el.inert=true;
        if(attempt>=2 || !target?.restoreDisplay || target.historyPosition!==undefined){
          el.dataset.phase="blocked";
          setBlocked(true);
          return;
        }
        el.dataset.phase="verifying";
        retry=window.setTimeout(()=>{
          if(generation===serial.current && !document.hidden)present(attempt+1);
        },attempt===0?100:350);
      };
      if (!target || document.hidden) {
        layer.current!.dataset.phase = "held";
        layer.current!.inert = true;
        return;
      }
      setBlocked(false);
      // A new dock changes the measured exclusion before the first frame
      // settles. Dropping the same plan here would remove the dock, trigger
      // another resize and restart verification indefinitely. Leave that
      // frame inert during reflow. Clear it on every change of source.
      const source=target.restoreDisplay?JSON.stringify([target.stamp.viewEpoch,
        target.live?.revision??target.stamp.baseRev,target.focusId,target.historyPosition]):undefined;
      const sameSource=source!==undefined && source===restoreSource.current;
      restoreSource.current=source;
      if (target.live && target.live !== consumedRelease.current && target.live.plan.sourceFrame === frameId.current &&
        target.live.plan.reducedMotion === query.matches) {
        consumedRelease.current = target.live;
        setPlan({ ...target.live.plan, viewport: target.viewport, revision: target.live.revision, generation });
        return;
      }
      if (target.restoreDisplay) {
        const display = { ...target.restoreDisplay, reducedMotion: query.matches };
        const historyPosition = target.historyPosition;
        if (historyPosition !== undefined) {
          onHistory(undefined);
          witnessed.current = undefined;
          layer.current!.inert = true;
          layer.current!.dataset.phase = "verifying";
          if(!sameSource)setPlan(undefined);
          // Order the frozen read after interrupting the old live frame. A return
          // to the head must also wait for any in-flight historical read.
          reported.current = reported.current.then(async () => {
            if (generation !== serial.current) return;
            const { plan, position, revision, head } = await invoke<{
              plan: Timeline; position: number; revision: number; head: number;
            }>("scene_history_plan", { display, head: target.stamp.baseRev, position: historyPosition });
            if (generation !== serial.current) return;
            if (position !== historyPosition || head !== target.stamp.baseRev ||
                !Number.isSafeInteger(revision) || revision < position || revision >= head ||
                plan.mode !== "restore" || plan.sourceFrame !== 0 || plan.stamp.baseRev !== revision ||
                plan.stamp.viewEpoch !== display.epoch || plan.stamp.displayGeneration !== display.generation ||
                plan.reducedMotion !== display.reducedMotion || !plan.tracks.some(t => t.verb !== "contract" && t.item.band === "focus")) {
              throw new Error("Stale history");
            }
            onHistory(revision);
            setPlan({ ...plan, viewport: display, generation });
          }).catch(() => {
            if (generation !== serial.current) return;
            onHistory(null);
            setBlocked(true);
          });
          return;
        }
        const revision = target.live?.revision ?? target.stamp.baseRev;
        const prior = witnessed.current;
        // A frozen version must disappear before the live controls return,
        // even if the new verification fails or takes a long time.
        if (!prior) {
          if(!sameSource)setPlan(undefined);
          samples.current = [];
        }
        const witness = prior ? { stamp: prior.stamp, frameId: frameId.current } : undefined;
        const el = layer.current!;
        el.inert = true;
        el.dataset.phase = "verifying";
        const delivery = new Channel<Release>(({ plan, revision }) => {
          const last = witnessed.current;
          if (!last || last.generation !== serial.current || document.hidden ||
            plan.mode !== "live" || plan.stamp.sessionId !== last.stamp.sessionId ||
            plan.stamp.baseRev !== last.revision || revision <= plan.stamp.baseRev ||
            plan.stamp.viewEpoch !== display.epoch || plan.stamp.displayGeneration !== display.generation ||
            plan.sourceFrame !== frameId.current || plan.reducedMotion !== query.matches ||
            plan.stamp.layoutGeneration <= last.stamp.layoutGeneration) return;
          witnessed.current = undefined;
          onCommit({ plan, revision });
        });
        // A resize can supersede a pending restore. Only order this read
        // behind frame reports, never behind the superseded read itself.
        void reported.current.then(async () => {
          if (generation !== serial.current) return;
          const approved = await invoke<Timeline>("scene_restore_plan", { display, revision, delivery, focusId: target.focusId, witness });
          if (generation !== serial.current) return;
          const { stamp } = approved;
          if (approved.mode !== "restore" || (approved.sourceFrame !== 0 && approved.sourceFrame !== witness?.frameId) || stamp.baseRev !== revision ||
              stamp.displayGeneration !== display.generation || stamp.viewEpoch !== display.epoch ||
              approved.reducedMotion !== display.reducedMotion || !approved.tracks.some(t => t.verb !== "contract" &&
                t.item.id === target.focusId && t.item.band === "focus")) {
            throw new Error("Stale release");
          }
          setPlan({ ...approved, viewport: display, revision, generation });
        }).catch(() => {
          recover.current(generation);
        });
        return;
      }
      const mode = !frameId.current && target.next.some(n => n.source === "Saved") ? "restore" :
        samples.current.length && samples.current.some(s => s.item.band === "focus" &&
          s.item.id === target.stamp.candidateId) ? "reconcile" : "live";
      setPlan({ ...compile({ ...target, mode, sourceFrame: frameId.current, rendered: samples.current,
        reducedMotion: query.matches }), viewport: target.viewport, generation });
    }
    retarget();
    if (target?.restoreDisplay) window.addEventListener("focus", retarget);
    query.addEventListener("change", retarget);
    document.addEventListener("visibilitychange", retarget);
    return () => {
      clearTimeout(retry);
      onReady();
      serial.current++;
      window.removeEventListener("focus", retarget);
      query.removeEventListener("change", retarget);
      document.removeEventListener("visibilitychange", retarget);
      stop.current?.();
    };
  }, [target, restoreAttempt]);

  useLayoutEffect(() => {
    if (!plan || plan.generation !== serial.current) return;
    const el = layer.current!;
    const { generation, stamp, sourceFrame, tracks, mode } = plan;
    el.inert = true;
    el.dataset.phase = "ready";
    el.dataset.generation = String(generation);
    function report(phase: string) {
      if (plan?.revision === undefined) return;
      const ack = { phase, stamp, revision: plan.revision, frameId: frameId.current };
      const accepted = reported.current.then(() => invoke<boolean>("scene_presentation", { ack })).catch(() => false);
      reported.current = accepted.then(ok => {
        if (phase !== "settled" || generation !== serial.current) return;
        if (ok) {
          witnessed.current=plan;
          setSettled(generation);
          onReady(target?.historyPosition===undefined ? target?.restoreDisplay : undefined,plan.revision);
          onRestored();
        }
        else recover.current(generation);
      });
    }
    const cancel = play(el, tracks, plan.reducedMotion, next => {
      samples.current = next;
      frameId.current++;
    }, phase => {
      if (serial.current !== generation) return;
      if (phase==="started" && plan.revision!==undefined && target?.historyPosition===undefined)el.inert=false;
      if (phase === "settled") {
        samples.current = samples.current.filter((_,i) => tracks[i].verb !== "contract");
        if (plan.revision === undefined) setSettled(generation);
        el.inert = false;
      }
      el.dataset.phase = phase;
      report(phase);
      el.dispatchEvent(new CustomEvent("dyui:presentation", { bubbles: true,
        detail: { phase, generation, viewport: { w: plan.viewport.w, h: plan.viewport.h }, stamp, sourceFrame, frameId: frameId.current, mode } }));
    });
    stop.current = () => {
      cancel();
      report("interrupted");
      stop.current = undefined;
    };
  }, [plan]);

  const done = settled === plan?.generation;
  const frozen=target?.historyPosition!==undefined;
  const playback=useMemo(()=>{
    if(!plan || (frozen && !cinema.review))return timeline([]);
    const visible=plan.tracks.filter(t=>t.verb!=="contract" && t.item.band==="focus").map(t=>t.item);
    const channels=visible.flatMap(card=>card.kind==="diagram" && card.stage && !subjectOnly(card.stage)?
      [{id:card.id,stage:card.stage,contentVersion:card.contentVersion,storageKey:card.contentVersion?"dyui.stage."+card.id+"/"+card.contentVersion:undefined}]:[]);
    channels.sort((a,b)=>a.id.localeCompare(b.id));
    const titles=plan.mechanism?.objects.slice().sort((a,b)=>a.start-b.start).flatMap(t=>{
      const item=visible.find(v=>v.id===t.id);
      return item?.kind==="diagram" && item.figure?[item.figure.title]:[];
    });
    return timeline(channels,plan.reducedMotion?undefined:plan.mechanism,titles?.join(". "));
  },[plan,frozen,!!cinema.review]);
  const [hover, setHover] = useState<string>();
  const dragging = useRef<{ x: number; y: number; moved: boolean } | undefined>(undefined);
  const hovered = done && plan?.tracks.find(track => track.item.id === hover)?.item;
  // Extend a single committed painting behind the shell. Its measured
  // interaction rectangle and the controller's exclusions stay authoritative.
  const visibleCards=plan?.tracks.filter(t=>t.verb!=="contract").map(t=>t.item);
  const solo=visibleCards?.length===1?visibleCards[0]:undefined;
  const paper=solo?.band==="focus" && solo.kind==="diagram" && solo.stage?.studio?.background;
  async function inspect(card: Card, element: HTMLElement, eventTarget: EventTarget | null,
    modality: "pointer" | "keyboard", select = false) {
    if (target?.historyPosition !== undefined || !plan || plan.generation !== serial.current || layer.current?.inert || document.hidden) return;
    const ticket = ++request.current;
    const hit = readHit(card.id, element, eventTarget, modality);
    if (!hit) { onGround(undefined); return; }
    const input = { ...hit, stamp: plan.stamp, frameId: frameId.current, revision: plan.revision ?? plan.stamp.baseRev };
    let result: RegionContext | undefined;
    if (plan.revision !== undefined) {
      const motionSample=!done && samples.current.find(sample=>sample.item.id===card.id);
      if(!done && (!motionSample || motionSample.pose.opacity<0.5 ||
        (motionSample.back && (card.band==="focus"?motionSample.pose.contentMorph:1-motionSample.pose.contentMorph)<0.5)))return;
      if(motionSample){
        const item=motionSample.item;
        const ack={phase:"hit_frame",stamp:plan.stamp,revision:plan.revision,frameId:input.frameId,
          nodeId:item.id,contentVersion:item.contentVersion,band:item.band};
        const accepted=reported.current.then(()=>invoke<boolean>("scene_presentation",{ack})).catch(()=>false);
        reported.current=accepted.then(()=>{});
        if(!await accepted)return;
      }
      // Clearing the previous reference here can resize the composer and
      // invalidate this witnessed frame while native grounding is in flight.
      onInterrupt();
      await reported.current;
      if (ticket !== request.current || plan.generation !== serial.current) return;
      result = await invoke<RegionContext | undefined>("scene_ground", { hit: input }).catch(() => undefined);
    } else {
      const regions = regionsFor(card, card.band);
      const p = hit.regionId ? regions.find(p => p.id === hit.regionId) : regions[0];
      if (p) {
        const text = hit.selection ? p.text.slice(hit.selection.start, hit.selection.end) : p.text;
        result = { ...input, band: card.band, contentVersion: [plan.stamp.viewEpoch, plan.generation, card.id].join("/"),
          excerpt: Array.from(text).slice(0,160).join(""), scope: "preview" };
      }
    }
    if (ticket !== request.current || plan.generation !== serial.current || document.hidden) return;
    onGround(result);
    if (result && (select || !done) && hit.modality !== "text") onSelect(card.id);
  }
  return <>
    {paper && <div className="scene-paper" aria-hidden="true" style={{backgroundColor:paper}}/>}
    {blocked && <div role="alert" className="restore-alert">Saved scene could not be verified for this window.
      <button type="button" onClick={() => setRestoreAttempt(n => n + 1)}>Retry saved view</button>
      {target?.historyPosition === undefined && <button type="button" onClick={onPreview}>Continue with local notes</button>}
    </div>}
    {hovered && hovered.kind!=="portal" && <svg className="scene-links" aria-hidden="true">
      {plan?.tracks.filter(t => t.verb !== "contract" && hovered.neighbours?.includes(t.item.id)).map(({ item }) =>
        <line key={item.id} x1={hovered.rect.x + hovered.rect.w/2} y1={hovered.rect.y + hovered.rect.h/2}
          x2={item.rect.x + item.rect.w/2} y2={item.rect.y + item.rect.h/2}/>)}
    </svg>}
    <StageGroup plan={playback} host={cinema} ready={done && !blocked} onCaption={(id,index)=>{
      const card=plan?.tracks.find(t=>t.item.id===id && t.verb!=="contract")?.item;
      const node=[...(layer.current?.querySelectorAll<HTMLElement>("article")??[])].find(el=>el.dataset.object===id);
      const caption=node?.querySelector('[data-region="cue-'+index+'"]');
      if(card && node && caption)void inspect(card,node,caption,"keyboard");
    }}><MechanismPlayer plan={plan?.mechanism} ready={done}
      reduced={!!plan?.reducedMotion} history={frozen && !cinema.review}>
    <svg className="threads" aria-hidden="true">
      {plan?.tracks.map(({item,verb})=>item.kind==="portal" && item.causeOf && verb!=="contract" &&
        plan.tracks.some(t=>t.item.id===item.causeOf && t.item.kind==="portal" && t.verb!=="contract") &&
        <g key={item.id} data-child={item.id} data-parent={item.causeOf}><path/><circle r="3.5"/></g>)}
    </svg>
    <div className="motion-layer" ref={layer}>
    {plan?.tracks.map(({item, back, verb, from, to}) => {
      const exiting = verb === "contract";
      const selectedRegion = selection && item.id === selection.nodeId && item.contentVersion === selection.contentVersion
        ? selection.regionId : undefined;
      if (done && exiting) return null;
      const other: Card = back ??
        { ...item, band: item.band === "focus" ? "field" : "focus" };
      return <div className="moving" key={item.id} data-verb={verb}
        onPointerEnter={() => setHover(item.id)} onPointerLeave={() => setHover(undefined)}
        style={{ width: item.rect.w, height: item.rect.h }}>
        {exiting ? <div className={"ghost " + face(item)} aria-hidden="true" inert>{body(item)}</div> :
          item.band === "focus" ? <article data-object={item.id} data-kind={item.kind} className={"node " + face(item)} tabIndex={0}
            onPointerUp={e => {
              if (window.getSelection()?.isCollapsed === false) void inspect(item, e.currentTarget, e.target, "pointer");
            }}
            onClick={e => {
              if (window.getSelection()?.isCollapsed !== false) void inspect(item, e.currentTarget, e.target, e.detail === 0 ? "keyboard" : "pointer");
            }}
            onKeyUp={e => { if ((e.target as HTMLElement).closest("button")) return; if (e.key === "Enter" || (e.shiftKey && e.key.startsWith("Arrow"))) void inspect(item, e.currentTarget, e.target, "keyboard"); }}
            aria-label={regionsFor(item,item.band)[0]?.text.slice(0,80)}>{body(item, !frozen, selectedRegion,{view:plan!.stamp.viewEpoch,revision:plan!.revision ?? plan!.stamp.baseRev,review:!!cinema.review})}</article> :
            <button type="button" data-kind={item.kind} className="node related summary" disabled={target?.historyPosition !== undefined}
              onPointerDown={e => {
                dragging.current = undefined;
                if (!onArrange || !item.anchor || !done || e.button !== 0) return;
                dragging.current = { x: e.clientX, y: e.clientY, moved: false };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerUp={e => {
                const drag = dragging.current;
                if (!drag || !item.anchor || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
                drag.moved = true;
                const radians = Math.atan2(e.clientY - item.anchor.y, e.clientX - item.anchor.x);
                onArrange?.(item.id, "bearing", (Math.round(radians * 180 / Math.PI) + 360) % 360);
              }}
              onPointerCancel={() => { dragging.current = undefined; }}
              onClick={e => {
                if (dragging.current?.moved && e.detail) { dragging.current = undefined; return; }
                if (e.ctrlKey && onArrange) { onArrange(item.id, "compare"); return; }
                void inspect(item, e.currentTarget, e.target, e.detail === 0 ? "keyboard" : "pointer", true);
              }}>{body(item)}</button>}
        {!done && (from.contentMorph !== Number(item.band === "focus") || to.contentMorph !== from.contentMorph) &&
          <div className={"ghost " + face(other)} aria-hidden="true" inert>{body(other)}</div>}
      </div>;
    })}
    </div></MechanismPlayer></StageGroup>
  </>;
}
