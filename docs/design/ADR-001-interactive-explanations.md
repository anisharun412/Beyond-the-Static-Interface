# ADR 001 · Choreograph explanations across the living scene

**Status** Accepted direction, partially implemented in 0.4.x. See [the alignment review](../living-scene-alignment.md).

**Date** 14 December 2026

**Baseline** Installed 0.3.7 and source revision `11c1241`

**Scope** Chat explanations, presentation and research evaluation. Keep Work and session controls unchanged.

## Recommendation

Extend the current semantic scene contract with a versioned explanation plan. Let the agent direct what changes, what the viewer should notice and which objects interact. Let DyUI choose geometry, theme, precise timing and hit targets. Make this environment testable with human-authored plans before comparing models. Defer weight training until there is evidence that the model is the limiting factor.

The research question is whether a persistent, interruptible explanation with coordinated changes helps people predict outcomes, track objects and resume after a question. Visual variety is useful when it helps a viewer understand the mechanism.

## What the current app can express

The [0.3.7 trials](../living-scene-alignment.md) established that the connected model can choose a visual without an explicit drawing request. They established neither visual quality nor conceptual accuracy.

| Finding in the implementation | Consequence |
| --- | --- |
| [Native stage input](../../apps/desktop/src-tauri/src/host.rs) accepts participant identity, label and glyph. Cues express visibility, focus, routes and captions. Rust orders the cast and chunks it into rows. | A cycle, branch and chain with the same visible cast receive the same arrangement. The model cannot request a shared axis or show a changing physical state through these fields. |
| [SceneField](../../apps/desktop/src/SceneField.tsx) reduces an independent subject to a mark and heading, with its explanation in Focus. | The alternatives are selectable, yet the distinguishing evidence disappears when they move to Field. |
| The [outer compiler](../../packages/choreography/src/compile.ts) can overlap independent tracks. [Cue timing](../../packages/choreography/src/cues.ts) serializes routes. [LiveStage](../../apps/desktop/src/LiveStage.tsx) picks a single current route. [StageGroup](../../apps/desktop/src/StageGroup.tsx) broadcasts commands. | Two independent paths inside a cue cannot carry a visible signal simultaneously. Separate players can drift because each advances on its own clock. |
| Vector portals can play custom artwork. The [component author](../../tools/component-author/src/index.ts) checks identity and detail levels but its output currently consists of textual regions. | The project lacks a general path from generated artwork to selectable, stateful parts that coordinate with other objects. |
| The [system prompt](../../services/agent-runtime/src/prompt.ts) and [examples](../../services/agent-runtime/src/visual-direction.ts) steer comparisons to separate subjects and mechanisms to a shared stage. | Auto routing improved, but the choices are too coarse for a comparison that also needs a synchronized demonstration. |

### Reproducible diagnostic

I ran this from the repository root with Node 22.19.0. This isolates the shared-stage functions, with the four-participant rows supplied by hand to match Rust. The independent variable is the set of routes. This bypasses the model, WebView, outer solver and persistence.

```powershell
node --experimental-strip-types --input-type=module -e '
import {compose,transfers} from "./apps/desktop/src/stageLayout.ts";
import {compileCue} from "./packages/choreography/src/cues.ts";
for(const [name,edges] of Object.entries({cycle:["ab","bc","cd","da"],pipeline:["ab","bc","cd"],forkJoin:["ab","ac","bd","cd"]})){
 const cue={rows:[["a","b","c"],["d"]],caption:"Watch the changes.",routes:edges.map(([from,to])=>({from,to}))};
 const board=compose(cue,960,540);
 const time=compileCue(cue);
 console.log(name,Object.fromEntries(board.points),time.traces.map(t=>[t.start,t.start+t.duration]),"routes:",transfers(cue,board).length);
}'
```

All three placed A, B, C and D at (160, 123), (480, 123), (800, 123) and (480, 393) on a 960 × 540 board. The cycle and fork/join scheduled the same four consecutive trace intervals. On the fork, A→B ended at 2,512.5 ms and A→C began at that instant. Their active intervals had zero overlap. Route paths themselves can differ. The result applies to the shared-stage path only.

For the new performance path see [the topology and concurrency tests](../../tests/performance.test.mjs). They supply a semantic structure in addition to the edges. Legacy cues intentionally retain their original interpretation.

## Proposed contract and ownership

Follow [research record §§5.2a, 5.6 and 5.9](LIVING-SCENE-RECORD.md) and SRS FR-10–11, FR-24–29 and FR-56.

1. **Agent and broker.** Extend the admitted beat protocol with a negotiated version. A small plan describes the teaching goal, stable node or part references, relationships, meaningful before/after states, dependencies, synchronized changes, cue boundaries, supporting evidence and concise captions. A quick factual reply still needs no tool. Submit the first useful group early. Request new components only when existing ones cannot express it. No extra provider call is required merely to choose a medium.
2. **Scene and identity.** Keep each independently useful object addressable, with a stable ID, revision and content hash. A selectable part gets a stable local ID and a witnessed state. Transient particles are decorative unless they represent something the user may query. Record the plan, component versions and provenance with the beat. Reuse the existing transaction and receipt checks. Support deterministic replay of older versions without rewriting saved events.
3. **Layout.** Derive arrangements from relations such as flow, containment, alignment, recurrence, comparison and branching. Score candidate layouts for relation fidelity, legibility, crossings, movement and continuity. Allow compositional combinations. A cycle can feed a comparison and a chart can follow the same object across steps. Respect pins and user focus. Preserve a short distinguishing value on comparison subjects in Field. When space is tight, split the explanation into linked views or give it a scrollable detail view.
4. **Choreography.** Keep the seven outer motion verbs. Compile internal changes of state and cross-node transfers onto one preemptible timebase per connected explanation. Calculate starts from dependencies and synchronization groups. Resolve conflicting writes to the same property. Derive dwell from change, travel, readability and familiarity. Permit a conceptual loop with bounded playback while rejecting cyclic scheduling dependencies. Keep selection and other user input responsive independently of the agent.
5. **Rendering.** Start with SVG and React for composable shapes, paths, masks, labels, shared scales and articulated parts. Reuse existing hit testing and scene transitions. Let registered components declare state channels, addressable regions, readable minimum sizes and Focus/Field representations. The host binds theme and samples animation. Illustrations may depict occlusion within their bounds, while independent content and controls remain unobscured. Supply keyboard targets, step controls and equivalent reduced-motion states.
6. **Generated components.** Extend the existing off-path authoring sandbox, using a reviewed drawing vocabulary and versioned artifacts with content hashes. Never execute provider-authored JavaScript in the privileged WebView. Keep portals available for unusual one-off art with explicit container-level selection. Return a useful simpler scene if a component fails validation.
7. **Critique and recovery.** Validate identities, authorized state changes, units, data references, schedules, bounds, label readability and swept collisions before release. Sample key moments for missing visual evidence, such as a failure with no visible consequence. Reserve optional vision review for unresolved cases using approved, isolated renders. Cap repairs at two and preserve earlier receipts. Store a checkpoint for the interrupted cue, progress and selection separately from the event log. A stale result must never replace the current chat or selection.

### Worked example

Prompt — *What happens to the other bulbs when one bulb burns out?* Assume simple parallel and series circuits with an ideal supply and bulbs that fail open.

| Moment | What the viewer sees | What the runtime must preserve |
| --- | --- | --- |
| Establish | Two circuit drawings form together. Each bulb has a separate hit target. A compact label identifies the topology. | Stable circuit, branch and bulb IDs. Compare the same quantity in both. |
| Change | The same bulb in each circuit opens on one cue. Its filament separates. | One synchronized intervention across both assemblies. |
| Consequence | Flow indicators stop in the broken series loop. The intact parallel branch continues, and its bulb stays lit. The two outcomes remain readable together. | Distinguish causal dependency from concurrency. Derive qualitative indicators from state. Never invent measured currents. |
| Interrupt | Select the lit bulb during motion and ask why. Its path is highlighted and an explanation appears beside it. Resume continues from the interruption. | Bind the question to the witnessed branch, state and progress. Preserve the original scene and restore the same checkpoint after reopening. |

A different prompt should change the explanatory technique. For a sorting algorithm, move stable records through partitions while the relevant line of code advances. For a monthly trend, retain a common baseline and reveal the contributing rows at the point of change. Neither example requires an illustrated circuit template.

## Options and costs

| Approach | Engineering cost | Runtime cost | Decision |
| --- | --- | --- | --- |
| Prompt examples and model switching alone | Low | Depends on model | Keep as a baseline. The stage still cannot express concurrency. |
| Arbitrary generated apps inside a portal | Moderate to high | Sandbox, rendering and review | Useful for isolated exceptional artwork. Reliable object-level interruption, provenance and replay become harder. |
| Semantic plans, shared compiler and registered generated components | Higher initial work | Mostly local rendering, selective review | Recommended. It keeps domain creativity compatible with the six axioms. |
| RLHF or preference tuning immediately | High | Training access, data and evaluation | Defer. Preferences cannot add missing runtime capabilities. |

## Implementation and experiment

- [ ] **First milestone.** Add a hand-authored circuit plan and a second unrelated plan with branching and concurrent actions. Run both through the same controller and compiler. Preserve old replay. Test a narrow window, interruption, keyboard selection, reduced motion, restart and editing by identity. Fail if the independent branches cannot run concurrently, if the effect is hidden outside Focus, or if the answer targets a different region after resuming.
- [ ] **Model trial.** Expose the same plan through the broker. Use held-out questions about mechanisms, comparisons, code, data and text-only controls. Freeze examples, budget and tool permissions. Run the current model and one alternative on matched prompts, with repeats and recorded failures. Score first-try validity, repairs, conceptual errors, useful medium choice, visual variety, time to first meaningful motion and cost per completed explanation. Switch only if a model improves results within the agreed latency and cost budget.
- [ ] **Separate causes.** Compare a human plan and a generated plan on the new renderer. A failed human plan identifies an environment defect. If only generated plans fail, inspect the prompt, tool contract and model. If both render correctly but viewers struggle, revise the explanation and pacing.
- [ ] **Learning and research.** Collect opt-in pairwise judgments on anonymized scenes with reasons such as wrong mechanism, confusing order, hard to follow or unnecessary motion. Prefer correctness and grounding over visual polish. Start with offline example selection and prompt revisions. Consider preference training only with a trainable model, consented data, a stable rubric and held-out evidence of improvement. Avoid optimizing for movement count or dwell time.
- [ ] **Study.** Counterbalance static, fixed-duration and adaptive presentations using matched content. Measure prediction accuracy, delayed recall, successful selection during movement, interruption recovery and time to first motion separately from visual preference. Use a pilot to set thresholds and power a later study. Do not treat a successful render as evidence of learning.

## Related work and limits

[Gemini, Kim and Heer](https://pubmed.ncbi.nlm.nih.gov/33079664/) describes sequencing and synchronization in statistical graphics. [Code2Video](https://arxiv.org/abs/2510.01174) separates planning, construction and visual critique for educational video. [Direct Preference Optimization](https://arxiv.org/abs/2305.18290) describes learning from preference pairs. These inform the design. None establishes that the proposed DyUI version improves learning or that the saved hosted model can be fine-tuned.
