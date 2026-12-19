# Living Scene architecture audit

**DyUI 0.3.3 · 14 December 2026 · commit `c64fde2`**

## Assessment

DyUI is a working, partially aligned implementation. It preserves the central idea that a conversation can change a retained scene, and it can explain a process through a selectable animation. The strongest research claim, that every witnessed change follows from geometry-free intent through one salience solver and one motion compiler, is too strong for this build.

The practical difference is easiest to see in a three-stage eclipse. The app can store a single stage object with three cues. It can identify the Moon in cue two and resume at cue three. The Moon is an actor inside that object. It does not automatically have its own scene-level salience, pin, history or independent life after the stage is dismissed. The model can also create several independent scene objects. Which representation it chooses determines what the user can subsequently manipulate.

### Basis and scope

I compared the supplied Review 1 report (abstract, §§2.2–2.3, Table 2.2 and Chapter 3), the Review 1 presentation (especially slides 6–18 and 41–47) and the standalone architecture SVG. Figure 1 in the report and slide 11 show the same six-layer boundary as the SVG. The [repository record](design/LIVING-SCENE-RECORD.md), especially §§5.2a, 5.13–5.15 and 12, and the local Living Scene SRS and HLD clarify the later implementation decisions. The SVG is a logical view. Its six layers need not map to six processes.

The review documents describe a proposal. The statement on slide 18 that nothing had been implemented was a scope statement for that review. It is outdated as a description of 0.3.3. The proposed experimental outcomes remain hypotheses.

## The six design axioms

| Axiom | Finding | Consequence |
|---|---|---|
| A1. The agent emits intent, never geometry | **Contradicted inside a registered diagram.** The host rejects arbitrary outer placement, but a stage accepts row arrangements, local paths, camera coordinates and zoom. | A model cannot position native windows or scene panels directly. It can specify the composition inside a stage. |
| A2. Every witnessed change is compiled | **Partial, with a direct exception outside portals.** L5 compiles outer tracks. A live stage runs its own clock and accepts explicit cue durations. Workflow replay has a separate timer. | Motion exists, but L5 cannot guarantee timing, preemption and familiarity across all three clocks. This does not imply every change is a static swap. |
| A3. The scene outlives the turn | **Strong for semantic state.** The scene folds versioned events. Chat messages, drafts and playback are also persisted, with stage cue position stored locally in the WebView. | A scene survives restart. Its event log alone does not reproduce every UI preference or the exact cue. |
| A4. Removal preserves recoverability | **Partial.** Dismiss and recover are real operations. Ordinary demotion changes intent. An omitted live node can appear in the dormant list without a recorded change of state. | Recovery works, but automatic decay, capacity displacement and explicit dismissal have different semantics. |
| A5. Grounding uses owned structure | **Strong within supported regions.** Frame, node, revision, content version and region are checked. CSV adds snapshot, row and column. | A bar, a stage actor or a text range can be referenced. Arbitrary artwork does not expose every subshape. |
| A6. Interactive content never occludes other content | **Violated by a sampled transition.** The gate accepts valid endpoints whose animated rectangles overlap. | Final packing checks alone cannot establish non-occlusion during a focus swap. |

## What the implementation actually does

### L1. Data, replay and real actions

The [CSV importer](../packages/data-plane/src/index.ts) and [native host](../apps/desktop/src-tauri/src/host.rs#L846) keep measured rows in versioned snapshots. A scene item carries a name and DataRef. Authored prose and diagram definitions are component properties. They are not evidence of raw CSV rows being copied into the scene.

The [workflow importer](../apps/desktop/src-tauri/src/workflow.rs) converts exported GitHub Actions job JSON into a bounded table. It does not discover a repository, retrieve CI artifacts or infer verified dependencies across jobs. The [replay UI](../apps/desktop/src/CsvVisual.tsx#L20) recognizes a simulated name prefix and a fixed header set. The [selection path](../apps/desktop/src-tauri/src/host.rs#L1137) does the same. This is narrower than a typed, per-node record of source, generator, category, mode, confidence, derivation and time.

The [Actuator](../services/actuator/README.md) is disabled. There is no production external-action grant or 600 ms confirmation ring to demonstrate. This is a missing capability, not evidence that replay performs real actions. Keep external writes disabled until the independent consent and execution path exists.

### L2. Scene, history and identity

[Core folding](../packages/core/src/index.ts#L41), [the writer](../crates/scene-store/src/writer.rs) and [the verifier](../services/scene-controller/src/gate.ts#L24) implement stable identity, atomic receipts, revision checks, replay and display validation. The controller prepares the candidate before the writer commits it. This elaborates the SVG consistently with record §5.13.

The [node model](../packages/core/src/index.ts#L5) persists live and dormant states. Historical reads provide frozen behavior without a separate frozen node value. There is no general ghost proposal state. The [object list](../services/scene-controller/sidecar.mjs#L93) ranks using intent and event recency, not the full computed salience field. [History](../apps/desktop/src/HistoryBar.tsx#L24) supports read-only inspection and return to the present. I found no general command that undoes the current scene edit. Scene history, chat history and cue seeking serve different purposes.

### L3. The agent and its boundary

The [SDK turn](../services/agent-runtime/src/turn.ts#L23) exposes scoped selection and beat submission when authorized. The agent has no direct layout, renderer or credential tool. Planner, Composer and advisory Critic can share one SDK run under §5.15. Separate model processes are not required.

The [host mapping](../apps/desktop/src-tauri/src/host.rs#L1722) accepts create, update, focus, demote, relate and trace. Beat order and a creation cause convey some narrative intent. [User gestures](../packages/core/src/validation.ts#L62) include pin, compare, bearing, dismissal and recovery. Local import and refresh are separate. The seven-family vocabulary in slide 12 is not fully exposed to the model. Group, unbind, framing and deliberative proposals lack general equivalents. Keep sensitive operations user-owned.

The [projection](../apps/desktop/src-tauri/src/host.rs#L1000) bounds excerpts and includes up to eight recent messages. The [controller](../services/scene-controller/sidecar.mjs#L104) prioritizes up to 24 live nodes. Complete stories and selected drawing, stage or Mermaid properties may also travel. These limits do not enforce the SVG's roughly 2,000-token projection ceiling. A [stage alone](../packages/catalog/src/stage.ts#L18) can occupy 24 KiB. Provider output limits are a different budget.

The [stage instructions](../services/agent-runtime/src/visual-direction.ts#L7) explicitly invite shot coordinates, paths, colors and seconds. [The catalog](../packages/catalog/src/index.ts#L110) accepts them. The SRS allows portal interiors to own appearance and motion (AC-05, FR-13). The live stage is registered as a **diagram**, so the portal exception does not cover it. The [guest runtime](../workers/component-guest/src/index.ts) also exists, but its general registration and trust path is not integrated into desktop composition. No arbitrary model-generated JavaScript is needed for today's visuals.

### L4. Salience and layout

The [solver](../packages/layout/src/index.ts#L8) implements graph proximity, separate exponential decay terms, pin floors and multi-focus anchors. The standard path derives [capacity](../packages/layout/src/geometry.ts#L17) from display area and limits focus to three. The [production gate](../services/scene-controller/src/gate.ts#L60) nevertheless supplies a constant prior of 0.5 and an empty touch list. Clicking can change focus. It does not populate the continuous attention history described on slide 13.

The [general placement algorithm](../packages/layout/src/index.ts#L255) blends 80% target position and 20% previous center before fitting. This supplies inertia but differs from the proposed tunable joint optimization. [Specialized diagram and drawing layouts](../packages/layout/src/index.ts#L86) can return early. Their packing rules do not apply the same previous-position cost. A scene with a large central panel and smaller supporting panels is therefore a predictable outcome even when the model changes emphasis.

### L5. Choreography

The [compiler](../packages/choreography/src/compile.ts#L86) matches identity and content, carries velocity, derives duration from text change and travel, and schedules parent-linked entries. [Familiarity](../services/scene-controller/src/gate.ts#L102) uses a structural signature and recorded exposure. Those are implemented research mechanisms.

The compiler has six transition verbs and hold. Trace is stored as a link and there are component-specific visual transfers. It is not a seventh general compiler track. The scheduler follows a creation parent rather than every dependency in an arbitrary narrative graph. [Sequence budgets](../packages/choreography/src/compile.ts#L174) flag excess duration and the [gate](../services/scene-controller/src/gate.ts#L133) rejects over-budget candidates. This is consistent with reporting an irreducible causal overrun. It does not implement the entire ordered degradation policy of FR-28 or measure per-frame GPU time.

### L6. Presentation, interaction and desktop changes

[Witness validation](../apps/desktop/src-tauri/src/presentation.rs#L113) and [selection capture](../apps/desktop/src/SceneField.tsx#L254) support structured grounding without screenshot inference. The implementation uses component regions, browser events and native checks. I found no general R-tree covering every subregion. The [player](../apps/desktop/src/LiveStage.tsx#L55) combines SVG updates, local cue timing and optional speech. [Playback](../apps/desktop/src/playback.ts#L43) also writes SVG attributes. The whole renderer cannot accurately be described as compositor-only.

Reduced motion shortens outer tracks and inhibits automatic stage playback. Local narration is optional. This is not a demonstrated equivalent spoken rendition for every beat. The [native arrangement guard](../apps/desktop/src-tauri/src/host.rs#L610) rejects arrangement requests during an active turn. Immediate hover or selection feedback does not prove that every recovery and layout action stays available during reasoning.

The [Chat and Work shell](../apps/desktop/src/Desktop.tsx#L81) follows the later desktop-agent request. A persistent collapsible sidebar, transcript, project controls, model and effort selectors differ from the composer-only shell in SRS FR-37–38. The dedicated Scene surface preserves most of the canvas-first experience. Chat, Work and the additional model routes are product extensions. Work results are stored separately and do not automatically reconcile background visual changes into a scene. Avoid reversing these choices merely to match an older UI drawing.

## Checks and evidence

I ran the following on the audited checkout. No model calls or changes to a user profile were needed for this audit.

| Check | Result | What it establishes |
|---|---|---|
| `npm.cmd test` | 85 passed | Scene, layout, choreography, catalog, agent, data, guest, narration and repository checks. |
| `cargo +stable test --locked -p dyui-scene-store` | 20 passed, one integration test gated | Storage, rollback, identity, profile upgrade and recovery behavior. |
| `cargo +stable test --locked -p dyui-scene-store controller_round_trip -- --ignored` | One passed | The separately gated controller round trip ran successfully. |
| Stage catalog probe | Accepted two local camera shots and 3 s / 15 s durations. Rejected a top-level x coordinate. | The geometry restriction is real at the outer boundary and weaker inside the registered stage. |
| Three-item diagram layout probe | Changing one field item's intent from 200 to 1,000 raised its computed salience from 0.321 to 0.552. Every rectangle stayed identical. | In the specialized layout, salience can be calculated without influencing placement. This observation does not apply to all layouts. |
| Verified focus switch | Both plans accepted. The two fully opaque tracks overlapped during a sample at 100 ms. | Rectangles can cross in transit. This was a numerical sample of the animation configuration, not an installed-app screenshot or a measurement of obscured text. |

For the focus test, a 1,440 × 900 display contained a registered stage and two prose nodes. Focus moved from the stage to a prose node. The stage moved right over 450 ms and the text moved left over 550 ms. At 100 ms their rounded rectangles were (608, 18, 638, 482) and (503, 18, 694, 521), in x, y, width, height order. The intersection was about 589 × 482 pixels. The verifier checked the destinations and track coverage but did not reject this crossing.

The **previous installed-app test** supplied separate evidence. A High-effort eclipse question produced a saved three-cue animation. The provider rate-limited its final text call. The scene reopened at cue three. A Medium-effort factual prompt and a Low-effort explicit text-only instruction produced written answers. This illustrates recovery after a partial turn. It does not establish provider reliability. The [prompt](../services/agent-runtime/src/prompt.ts#L17) itself mentions an eclipse, so that example is a weak test of generalization.

## Priorities for the next review

1. **Define the unit of agency.** Use individual L2 nodes for objects that need independent pinning, emphasis, movement and history. Keep illustration freedom inside a declared portal, or convert registered stage cues into semantic beats that L4 and L5 resolve. If retaining the hybrid, revise the absolute claims in the abstract, slides 7, 12, 42–43 and the SVG. Show the separate internal player and its limits.
2. **Enforce non-occlusion during motion.** Add the focus-switch case below as a regression. Check swept bounds or sampled paths before release. Route or sequence conflicts while keeping both targets selectable. Verify the result on the installed app, including narrow windows and reduced motion.
3. **Connect the salience inputs.** Record meaningful attention events on the active clock, supply differentiated priors, and apply a documented stability policy to special layouts. Compare displacement, legibility and recoverability with inertia enabled and disabled. Test recovery during an in-flight turn.
4. **Complete the compiler and quality gates.** Make trace a visible scheduled operation. Implement noncritical budget reduction, account for cue clocks, enforce a measured projection budget and add selective settled-frame critique. The [current prompt](../services/agent-runtime/src/prompt.ts#L20) asks for at most two corrections. An instruction alone cannot guarantee a bounded perceptual repair loop.
5. **Represent evidence explicitly.** Store typed source, mode and derivation metadata for all relevant nodes. Test real input snapshots separately from hypothetical workflows. Add verified causal links before claiming automated Git-to-CI explanations. Maintain read-only replay and keep real actions disabled until grants, cancellation, audit and idempotency are tested.
6. **Publish evidence separately from targets.** Measure frame time, pointer-to-feedback, relayout, first motion and first word on named hardware. Test unseen topics, interruption, screen readers and spoken fallback. Compare against static replacement and fixed-duration motion. Report comprehension and grounding accuracy separately. No controlled user study, calibration result or 60 Hz / 50 ms / 1–3 s guarantee follows from the passing suites.

### Suggested description for a current demonstration

> DyUI is a Windows prototype of Living Scene. It stores versioned scene objects, accepts constrained agent updates, computes outer layout and compiles scene transitions. Users can point to supported regions, revisit earlier saves and resume interactive explanations. Rich stages also use a local animation player with model-specified cues. Full attention-driven layout, universally non-overlapping motion, complete provenance and controlled evaluation remain open.

### Reproducing the focus-switch probe

Run the following JavaScript through `node --experimental-strip-types --input-type=module` on standard input from the repository root after installing dependencies. It uses a synthetic state and the production catalog, verifier and Motion spring. It does not start the desktop application or write to SQLite.

```js
import {createCatalog} from '@ls/catalog';
const cat=await createCatalog(...[...'abcdefa'].map(c=>c.repeat(64)));
const stage={title:'Zoom',actors:[{id:'sun',label:'Sun',layers:[{path:'M10 10L70 10L70 80Z',fill:'#ffe500'}]}],cues:[{caption:'Start',rows:[['sun']],shot:[80,50,1],seconds:3},{caption:'Zoom',rows:[['sun']],shot:[40,30,3],seconds:15}]};
console.log('stage kind',cat.stageRef.kind,'local camera and timing accepted',cat.accepts(cat.stageRef,stage),'absolute outer x accepted',cat.accepts(cat.stageRef,{...stage,x:55}));
import {verifyPlan} from './services/scene-controller/src/gate.ts';
import {emptyScene,sha256} from '@ls/core';
import {spring} from 'motion';
const ids=['1','2','3'].map(c=>c.repeat(64));
const state={...emptyScene('audit'),rev:3,focusId:ids[0]};
for (const [i,id] of ids.entries()){
  const component=i===0?cat.stageRef:cat.refFor('prose');
  const props=i===0?stage:{text:'Explanation '+i};
  state.nodes.set(id,{id,component,kind:component.kind,props,semanticContentHash:await sha256({component,props}),
    bornSeq:i+1,lastSeq:i+1,contentRev:1,state:'live',pinned:false,touches:[],intentQ:i?0:1000,intentAtMs:0});
}
const display={w:1440,h:900,boxW:700,boxH:140,bottom:30,generation:1,epoch:'audit',reducedMotion:false};
const first=await verifyPlan(state,cat,{display,sourceFrame:0,rendered:[]},'first',1,3,'a'.repeat(64),true);
const rendered=first.plan.tracks.map(t=>({item:t.item,pose:t.to,velocity:{}}));
state.focusId=ids[1];state.rev++;state.nodes.get(ids[1]).intentQ=1000;
const {plan}=await verifyPlan(state,cat,{display,sourceFrame:1,rendered},'next',2,3,'b'.repeat(64));
for (const t of plan.tracks){
 const sample=Object.fromEntries(['x','y','w','h'].map(k=>[k,t.from[k]===t.to[k]?t.to[k]:Math.round(spring({keyframes:[t.from[k],t.to[k]],duration:t.duration,bounce:0,velocity:0}).next(100-t.start).value)]));
 console.log(t.item.kind, t.verb, sample, t.from.opacity, t.to.opacity);
}
```
