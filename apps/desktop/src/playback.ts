import { sampleLayer } from "@ls/catalog";
import { animate, frame, motionValue } from "motion/react";
import type { AnimationPlaybackControls } from "motion/react";
import type { Pose, Sample, Track, Velocity } from "@ls/choreography";
import type { SceneItem } from "@ls/presentation";
import type { Band, Rect } from "@ls/protocol";

export type Card = SceneItem & { band: Band; rect: Rect; compact?: boolean; contentVersion?: string };

export function play(layer: HTMLElement, tracks: Track<Card>[], reduced: boolean,
  painted: (samples: Sample<Card>[]) => void, notify: (phase: "started" | "settled") => void) {
  let active = true;
  let finished = false;
  const controls: AnimationPlaybackControls[] = [];
  const rows = tracks.map((t, i) => {
    const el = layer.children[i] as HTMLElement;
    const face = el.firstElementChild as HTMLElement;
    const back = el.children[1] as HTMLElement | undefined;
    const reveals = Array.from(face.querySelectorAll<HTMLElement>("[data-stage]")).map((stage,index)=>{
      const cue = !reduced && t.reveal?.[index];
      const value = motionValue(cue ? 0 : 1);
      return {stage, cue, value};
    });
    const ink = Array.from(face.querySelectorAll<SVGGElement>("g[data-ink]"));
    const parts = t.item.kind === "diagram" ? t.item.composition?.parts : undefined;
    const interior = Array.from(face.querySelectorAll<HTMLElement>("[data-part]")).map(element => {
      const part = parts?.find(p => p.id === element.dataset.part);
      const track = t.composition?.find(p => p.id === element.dataset.part);
      const layers = Array.from(element.querySelectorAll<SVGGElement>("[data-layer]"));
      return {element, part, track, layers};
    });
    const progress = motionValue(!reduced && t.drawingMs ? 0 : 1);
    const keys = Object.keys(t.from) as (keyof Pose)[];
    const channels = keys.map(key => ({ key, value: motionValue(t.from[key]) }));
    function draw() {
      const pose = { ...t.from };
      const velocity: Velocity = {};
      for (const {key, value} of channels) {
        pose[key] = value.get();
        velocity[key] = value.getVelocity();
      }
      for (const {stage,value} of reveals) {
        stage.style.setProperty("--reveal",String(value.get()));
      }
      for (const {element,part,track,layers} of interior) {
        if (!part) continue;
        const u = track ? Math.max(0,Math.min(1,(progress.get()-track.start)/(track.end-track.start))) : 1;
        element.style.setProperty("--arrival",String(u));
        part.layers?.forEach((l,i)=>{
          const g = layers[i];
          if (!g) return;
          const [x,y,a,s,o] = sampleLayer(l.frames ?? [],u);
          g.setAttribute("transform", `translate(${50+x} ${50+y}) rotate(${a}) scale(${s/100}) translate(-50 -50)`);
          g.setAttribute("opacity",String(o/100));
          if (l.draw) g.setAttribute("stroke-dashoffset",String(1-u));
        });
      }
      if (t.item.kind==="diagram" && t.item.figure) {
        face.style.setProperty("--figure-progress",String(progress.get()));
      }
      if (t.item.kind==="diagram" && t.item.mermaid) {
        face.style.setProperty("--diagram-reveal",String(progress.get()));
        face.querySelector(".tech-image")?.toggleAttribute("data-arriving",progress.get()<.75);
      }
      if (t.item.kind==="portal") t.item.visual.layers.forEach((layer,i)=>{
        const el=ink[i];
        if (!el) return;
        const delay=(layer.delay ?? 0)/100;
        const p=Math.max(0,(progress.get()-delay)/(1-delay));
        const [x,y,a,s,o]=sampleLayer(layer.frames ?? [],p);
        el.setAttribute("transform",`translate(${50+x} ${50+y}) rotate(${a}) scale(${s/100}) translate(-50 -50)`);
        el.setAttribute("opacity",String(o/100*(layer.delay && !layer.frames ? Math.min(1,p*6) : 1)));
        el.setAttribute("stroke-dashoffset",String(layer.draw ? 1-p : 0));
      });
      const r = t.item.rect;
      el.style.transform = 'translate(' + pose.x + 'px,' + pose.y + 'px) scale(' +
        Math.max(.001, pose.w / r.w) + ',' + Math.max(.001, pose.h / r.h) + ')';
      el.style.opacity = String(pose.opacity);
      el.style.pointerEvents = pose.opacity < .5 ? "none" : "";
      const mix = t.item.band === "focus" ? pose.contentMorph : 1 - pose.contentMorph;
      face.style.opacity = String(back ? mix : 1);
      if (back) back.style.opacity = String(1 - mix);
      return { item: t.item, pose, velocity, ...(back && mix < 1 && t.back && { back: t.back }) };
    }
    return { t, channels, reveals, progress, draw };
  });
  const threads = Array.from(layer.previousElementSibling?.querySelectorAll<SVGGElement>("g[data-child]") ?? []);
  const indices = new Map(rows.map(({t},i)=>[t.item.id,i]));
  function paint() {
    if (!active || finished) return;
    const samples=rows.map(row=>row.draw());
    for (const edge of threads) {
      const child=indices.get(edge.dataset.child!)!, parent=indices.get(edge.dataset.parent!)!;
      const a=samples[parent].pose,b=samples[child].pose;
      const ax=a.x+a.w*.5, ay=a.y+a.h*.42;
      const dx=b.x+b.w*.5-ax,dy=b.y+b.h*.42-ay;
      // Clip the connector below the entire caption on vertical layouts.
      const clearance=(r:Pose,direction:number)=>Math.min(
        r.w*.4/Math.max(1,Math.abs(dx)),
        (direction>0 ? r.h*.58+4 : r.h*.42+4)/Math.max(1,Math.abs(dy)));
      const start=clearance(a,dy), end=1-clearance(b,-dy);
      edge.setAttribute("opacity",String(end<=start ? 0 : Math.min(a.opacity,b.opacity)));
      const p=start+(end-start)*rows[child].progress.get();
      edge.firstElementChild!.setAttribute("d",`M${ax+start*dx} ${ay+start*dy} L${ax+p*dx} ${ay+p*dy}`);
      edge.lastElementChild!.setAttribute("cx",String(ax+p*dx));
      edge.lastElementChild!.setAttribute("cy",String(ay+p*dy));
    }
    painted(samples);
  }
  paint();
  const release = requestAnimationFrame(() => {
    if (!active || document.hidden) return;
    notify("started");
    for (const { t, channels, reveals, progress } of rows) {
      if (t.drawingMs && !reduced) {
        progress.on("change",()=>frame.render(paint));
        controls.push(animate(progress,1,{delay:t.start/1000,duration:t.drawingMs/1000,ease:"linear"}));
      }
      for (const {cue,value} of reveals) {
        if (!cue) continue;
        value.on("change", () => frame.render(paint));
        controls.push(animate(value,1,{ delay:(t.start+cue.start)/1000, duration:cue.duration/1000, ease:"easeOut" }));
      }
      for (const { key, value } of channels) {
        const pulse = key === "opacity" && t.pulse;
        const path=t.route?.map(p=>p[key]);
        if (t.from[key] === t.to[key] && !pulse && !path?.some(v=>v!==t.from[key])) continue;
        const geometry = key !== "opacity" && key !== "contentMorph";
        const timing = { delay: t.start / 1000, duration: t.duration / 1000 };
        value.on("change", () => frame.render(paint));
        controls.push(path && (geometry || key==="opacity" && !pulse)
          ? animate(value,path,{...timing,ease:"easeInOut"})
          : geometry && !reduced
          ? animate(value, t.to[key], { ...timing, type: "spring", bounce: 0, velocity: t.velocity[key] ?? 0 })
          : animate(value, pulse ? [t.from[key], .78, t.to[key]] : t.to[key], { ...timing, ease: "easeOut" }));
      }
    }
    void Promise.all(controls).then(() => {
      if (!active || document.hidden) return;
      paint();
      finished = true;
      notify("settled");
    });
  });
  return () => {
    active = false;
    cancelAnimationFrame(release);
    for (const control of controls) control.stop();
    for (const row of rows) row.progress.destroy();
    for (const row of rows) for (const { value } of [...row.channels,...row.reveals]) value.destroy();
  };
}
