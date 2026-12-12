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
      const r = t.item.rect;
      el.style.transform = 'translate(' + pose.x + 'px,' + pose.y + 'px) scale(' +
        Math.max(.001, pose.w / r.w) + ',' + Math.max(.001, pose.h / r.h) + ')';
      el.style.opacity = String(pose.opacity);
      const mix = t.item.band === "focus" ? pose.contentMorph : 1 - pose.contentMorph;
      face.style.opacity = String(back ? mix : 1);
      if (back) back.style.opacity = String(1 - mix);
      return { item: t.item, pose, velocity, ...(back && mix < 1 && t.back && { back: t.back }) };
    }
    return { t, channels, reveals, draw };
  });
  function paint() {
    if (active && !finished) painted(rows.map(row => row.draw()));
  }
  paint();
  const release = requestAnimationFrame(() => {
    if (!active || document.hidden) return;
    notify("started");
    for (const { t, channels, reveals } of rows) {
      for (const {cue,value} of reveals) {
        if (!cue) continue;
        value.on("change", () => frame.render(paint));
        controls.push(animate(value,1,{ delay:(t.start+cue.start)/1000, duration:cue.duration/1000, ease:"easeOut" }));
      }
      for (const { key, value } of channels) {
        const pulse = key === "opacity" && t.pulse;
        if (t.from[key] === t.to[key] && !pulse) continue;
        const geometry = key !== "opacity" && key !== "contentMorph";
        const timing = { delay: t.start / 1000, duration: t.duration / 1000 };
        value.on("change", () => frame.render(paint));
        controls.push(geometry && !reduced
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
    for (const row of rows) for (const { value } of [...row.channels,...row.reveals]) value.destroy();
  };
}
