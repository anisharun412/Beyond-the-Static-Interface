# Living Scene — canonical research record

Research project: **Dynamic UI with Agents**. Deliverable: publishable paper + animated prototype (prototype deferred).
Status as of 2026-11-30. Architecture v3.5 reconciles the LLD-A/B/C interfaces and high-level figure. D19 weighted multi-focus, D26 build-time component registration, D28 Focus/Field/Dormant and A1–A6 govern the design. The eight research claims and their baselines remain in §8. The implementation and participant studies remain deferred. Technology selections and validation targets are design decisions; their measured outcomes are pending.

> **This is a readable mirror.** Mark it up freely — write corrections inline, strike things out, add notes. I fold your edits back into the canonical record, which is what I actually work from.

**Maintenance rule:** the record is the single source of truth for the project. When anything is decided, changed, or corrected, edit it here rather than appending elsewhere. Corrections replace the wrong version in place; the Corrections log below records only what changed and why, so the body always reads as current truth.

---

## 1. The vision (admin's brief, condensed)

Overriding requirement, stated in caps: **everything shown as animation — should feel like a video.**

1. Load any data; render text in varied forms plus diagrams, modern style, animated.
2. Explain any concept or flow with visual accuracy, animated **with pace** so it can be followed.
3. User can interrogate a *specific* element via selection or mouse-pointer position.
4. Understand multi-step user executions; simulate workflows in the background and explain them (example: local git push → GitHub → GitHub Actions, plus repo analysis).
5. Locate exact components and their positions to move or add others; all movement animated.
6. Know what to shrink vs. show as main/center; shrunk or moved-aside things stay interactive and can be re-enlarged.
7. Every element is "linked in back" so the agent can modify, remove, or move it at will, retaining full component functionality.
8. Display anything with style, colour, animation, and accurate information.
9. Automatically arrange what it generates or already holds so things can be viewed correctly.

---

## 2. Thesis and gap

The field already has, separately: generation (Thesys C1, Vercel AI SDK, A2UI), a push protocol (AG-UI/CopilotKit), a retained addressable canvas (tldraw agent kit), agentic animation with renderer-in-the-loop (ManimAgent arXiv:2606.30296, Code2Video arXiv:2510.01174), LLM-constraints-plus-solver layout (Co-Layout arXiv:2511.12474, DisCo-Layout arXiv:2510.02178), animated-transition grammars and recommenders (Gemini — Kim & Heer, IEEE TVCG 27(2):485–494, 2021), per-degree-of-freedom conflict resolution in scheduled multimodal output (BEAT — Cassell/Vilhjálmsson/Bickmore, SIGGRAPH '01), forty years of focus+context theory (Furnas DOI), and GUI grounding (WinSpot, Molmo).

**LaySPA is not in that list.** arXiv:2509.16891 is RL/GRPO in which the model emits bounding-box coordinates directly with a `<think>` trace. It is the **baseline A1 argues against**, not prior art for a constraints-plus-solver layer. *(Corrected 2026-08-23 — it was misclassified here and in the deck.)*

**Nobody has fused them so that generated UI is a persistent, animated, agent-addressable scene that continuously re-choreographs itself and treats every pointer/selection as a first-class query. Everything existing is render-once and static-on-arrival.**

Atomic contribution sentence:
> A compiler that turns agent intent over a salience field into mandatory, content-paced motion on a persistent scene — such that the system has no representation for a static swap.

Confirmed sub-gap: no prior work found on **workflow simulation** (simulating CI/CD execution). Existing repo tooling (RepoAgent, arXiv:2402.16667 / EMNLP 2024 demo 2024.emnlp-demo.46) produces static structure graphs only. *(2026-08-23: "SeeRepo" struck — no such system could be found on verification. Do not carry the name forward.)*

---

## 3. Design axioms

Every structural choice in §5 is derivable from these. State them first in the paper.

- **A1** The agent never emits geometry. It emits intent. (LLMs are documented as unstable at coordinates.)
- **A2** The agent never emits a static swap. Every **witnessed** change is a compiled motion. *(Refined 2026-08-15: "witnessed" is load-bearing. Change that occurs while nobody is watching — app unfocused, §12.19 — is reconciled in one compiled motion on return, not replayed. Animating history the user did not see has no explanatory value and would punish them for looking away.)*
- **A3** The scene outlives the turn. State is event-sourced; a turn appends operations, never rebuilds.
- **A4** Nothing is destroyed, only demoted. Removal is a salience floor — this is what makes departed things recoverable. *Note precisely what it promises: that nothing leaves the **record**, not that nothing leaves the **screen** (§6.1, D28).*
- **A5** Structure is owned, not inferred. Because we hold the scene graph, grounding is a lookup, never a vision problem.
- **A6** The content plane is depth-free. Z-order is reserved for transients (tooltips, drag previews, in-flight morphs). No content node ever occludes another. *(Added 2026-08-12 — see §6. Note 2026-08-15: "drag ghost" renamed to "drag preview" to stop colliding with `state: ghost`, which now means an uncommitted proposal — §12.20.)*

---

## 4. Naming — SETTLED 2026-08-23

**Concept name: Living Scene.** Rejected: Salience-Field Interfaces · Deictic Generative UI · Choreographic Generative UI.

**Title: *"Beyond the Static Interface: An Agentic Framework for Persistent Generative UI with Semantic Layout, Motion, and Grounded Interaction."*** Settled by the Review-1 report, which adopts exactly this. It therefore also adopts the recommended two-part "Memorable Name: descriptive subtitle" pattern, keeping admin's original line as the subtitle. The binding constraint — **the title noun must match the paper's central named concept** — is satisfied: both name Living Scene.

**Naming decision, 2026-11-29.** Living Scene names the system. L2 is the Scene Store, which owns the append-only event log and semantic fold.

---

## 5. Architecture

### 5.1 Layer stack

**The current figure is living-scene-architecture.svg.** The render path, off-path agents and typed interfaces below describe the November 2026 revision. L2 owns semantic state, while the foreground presentation gate certifies a staged visual plan before its durable append and release.

```
render path — bottom-up, and L3 is not in it

L6  PRESENTATION & INTERACTION   Renderer (transform/opacity fast path) · Narration channel · Deixis Resolver · Capture
      ▲  Timeline — preemptible
L5  CHOREOGRAPHY COMPILER        Diff → Verbs → Pacing → Schedule → Budget → Emit
      ▲  Layout — id → rect
L4  SALIENCE SOLVER              Stage A semantic · Stage B physical · λ inertia · multi-focus anchors
      ▲  nodes · intent · pins · prevLayout
L2  SCENE STORE                  append-only op log · node graph + salience inputs · portal nodes
      ▲  DataRef — never inlined
L1  DATA & KNOWLEDGE PLANE       connectors · normalizers · process-model extractor ·
                                 Replayer (read-only, §5.8) · Trace→Scene mapper (§5.7)

beside the path, across an isolation boundary

L3  CHOREOGRAPHIC AGENT          Planner · Composer · Critic · projection ≤ 2k tokens
      writes  →  IntentOps into L2, and nothing else
      reads   ←  L2's projection, L6's ScopedContext
      cannot  ✗  L4, L5, the Renderer

off the interaction path, and not once per turn

L3′ COMPONENT AUTHOR             generates *component definitions* — code, not scene content
      writes  →  the component catalog: content-addressed, versioned, schema-declaring
      reads   ←  the catalog contract (§5.2a) — never the live scene
      cannot  ✗  L2, L4, L5, the Renderer, and the network at render time

L6 also writes into L2 — gesture ops, a restricted subset of the same vocabulary (§5.4)
```

Key asymmetry: the agent writes **only** into L2 and reads **only** L2's projection plus L6's ScopedContext. It has no path to the renderer. That isolation enforces A1 and A2 architecturally rather than by convention.

L6 also writes into L2, and that is deliberate rather than a leak: user gestures emit ops from a restricted subset of the same vocabulary (§5.4), so the event log stays a complete account of the scene. What L6 has no path to is the Actuator (§12.21) — commit is a gesture, never an op.

**L3′ authors registered definitions at build time.** L3 references those definitions by immutable ComponentRef. L6 owns measurement, sizes, tokens and rendering. The generated guest receives semantic props, immutable data, LOD and token names. Host-side size sweeps verify the same guest output across viewports.

**How the figure is built, so it can be defended and regenerated.** Four decisions carry it. *One:* the render path is drawn as a strata stack with the agent beside it and a shaded **isolation lane** between them, because the isolation is the architecture's load-bearing claim and an architecture diagram should show its claim rather than merely label it. *Two:* the two paths that **do not exist** — L3→L4 and L3→L5 — are drawn as dashed stubs stopped by a bar sitting on the lane's own spine, so the absence is visible and the lane is visibly doing the refusing. *Three:* the numbering gap is annotated (`L3 is not in this chain ▸`) rather than hidden, which turns the figure's oddest feature into its teaching moment. *Four:* the figure carries the **Intent Operation Set in full** inside the L3 box, because labelling the interesting edge `IntentOps` without saying what rides on it wastes the one edge a reviewer will look at hardest.

**Figure legend.** Hatching identifies adopted substrate. Solid outlines identify mechanisms discussed in §7. Claim strength is Strong, Moderate or Weak per facet. A box outline alone does not establish a novelty grade.

### 5.2 Node schema (L2)

`data` is a **reference, never inlined** — that is what lets a demoted node stay live and re-expandable instead of becoming a dead thumbnail, and what lets a `dormant` node be revived into the field showing *current* data rather than the snapshot it left with.

```
Node {
  id           : hash(canonical creation content, session, transaction, creation ordinal)
  semanticContentHash : versioned semantic fingerprint for L5 correspondence
  component    : ComponentRef {kind, componentId, version, hash}    → §5.2a
                 kind : chart | prose | diagram | code | media | container | portal
  props        : validated against the referenced component's declared prop schema
  data         : DataRef            → pointer into L1, not a copy
  salience     : s ∈ [0,1], computed by L4 from persisted semantic inputs
  state        : live | dormant (persisted); frozen view and proposal ghost are presentation states
  affordances  : [zoom, filter, expand, drill, edit, ...]
  constraints  : [Relation]          → near / below / inside / flows_to / aligns_with
  provenance   : {source, generatedBy, category, mode, confidence, derivedFrom[], t}
                 category : measured | derived | model-asserted   → §12.18
                 mode     : actual | simulated                    → §12.21
  lifecycle    : {createdAt, lastTouched, pinned, decayExempt}
}
```

**`type` became `component : ComponentRef` on 2026-09-02** *(see §10)*. The old field was a bare enum, which quietly asserted that every renderable thing in the system was one of seven built-in kinds — so the schema had no way to say *which* chart implementation, at which version, and no way to name a component that did not exist when the enum was written. `kind` keeps the coarse taxonomy the salience solver and the LOD tiers actually use; `componentId + version + hash` carry identity. The hash is not decoration: A3 makes the scene `fold(IntentOp[])`, so if an op references a component whose code has since changed, the fold no longer reproduces what the user saw and replay stops being replay. **Content-addressing the component is what makes A3 survive a mutable catalog** (§5.2a).

**State is what the band table in §6.1 renders, so the two must agree** *(fixed 2026-08-16 — they did not; see §10)*:

| State | Rendered | Data | Interactive | Band |
|---|---|---|---|---|
| `live` | yes | refreshing | yes | Focus, Field |
| `dormant` | no | not refreshing | via the hidden panel (§12.9) | Dormant |
| `frozen` | yes | pinned to a past fold | read-only | any, during time-scrub |
| `ghost` | yes, bare | none | selectable; commits nothing by itself | proposals (§12.20, §12.21) |

Two of these deserve a note. **`dormant` is where `destroy(id)` lands** — since `destroy` is a salience floor rather than a delete, the floor drives the node to `dormant`, and A4 recoverability is then literally the statement that dormant nodes are retrievable. **`frozen` is the time-scrub state**: when the log is folded to an earlier position (§6.1), every node displays history, so none of them may refresh or mutate. Without it, clicking a node while scrubbed would fork the log from the middle.

**`collapsed` was removed on 2026-09-02, the same day it was last strengthened** *(§10)*. It existed to name the state of a node rendered as a mote, and §6.1 no longer has a mote band for it to name — so it became dead vocabulary of exactly the kind `frozen` was before 2026-08-16 and `dim(id)` was when it was deleted. Nothing replaces it: a node that has left the field is `dormant`, and being **temporarily surfaced** in the recovery panel is a property of that UI moment, not a state of the node — a surfaced node is still `dormant`, which is why selecting one is a *revival* rather than a state change. The rule worth keeping, since this is not the first time: **a state that no band renders is not a state** — the same test that gave `frozen` a real home and that deleted `dim(id)`.

**`provenance` carries two fields the rest of the spec depends on** *(added 2026-08-16 — §12.18 and §12.21 both required them and the struct did not have them; see §10)*. `category` is the measured / derived / model-asserted distinction §12.18 renders as a visible marker, and it is not optional given requirement 8. `mode` is the actual / simulated flag §12.21 needs so that a Replayer trace can never be mistaken for something the Actuator really did — a node inherits `mode` from the trace that produced it. Of the two, `mode` is the load-bearing one: without it the entire consent story reduces to trusting a label nobody wrote.

Do not confuse `provenance.generatedBy` with the **op author tag** from §5.4. `generatedBy` says which component built this node; the author tag says who requested the change — `agent | user | system` — and lives on the op in the log, not on the node. Both are needed and they answer different questions.

Scene is not stored as a tree — it is `fold(IntentOp[])` over an append-only log. This buys undo, time-travel replay, provenance chains, and A4 recoverability in one decision.

**Portal nodes** resolve the safety-vs-addressability tension. A portal is sandboxed and opaque *inside*, still first-class *outside* — movable, resizable, salience-controlled, deixis-targetable at container level. Catalog components, by contrast, are addressable to their internals. What a portal's interior is, who writes it, and what it is allowed to reach is §5.2a.

### 5.2a Component authorship — who writes the interior (added 2026-09-02)

**The question the record had not answered.** §5.2 named seven node kinds and §5.3 gave the agent an op set with no appearance in it, and between the two there was a silent assumption: that every renderable thing already exists. admin put the objection plainly — design, colour, transitions, effects and network connections *cannot* come out of an enum, so something has to generate component code and hand it to the scene. That is right, and the record was wrong to leave it implicit. What follows is the correction. It changes who authors what; it does not weaken A1 or A2, and the reason it does not is the whole point of the section.

**This is a solved problem in the wild, and the three positions have names.** Checked by search on 2026-09-02, so it is graded rather than claimed:

- **Schema-native.** A host publishes a catalog; the model emits structured data validated against it and may use nothing else. **A2UI** does this with a catalog JSON Schema plus catalog negotiation, versioning, and two-phase validation — agent-side before send, client-side on receipt. **json-render** (Vercel Labs, Apache-2.0, released January 2026) does it with component and action catalogs declared as schemas, and renders one spec to React, Vue, Svelte, Solid, React Native, PDF, email, terminal, image and video timelines. Verifiable, auditable, cross-target; **capped by whoever maintains the catalog.**
- **HTML-native.** The model writes markup or code and the host renders it inside a sandbox. **CopilotKit's OpenGenerativeUI** streams agent HTML into a sandboxed iframe; **protoLabs' artifact plugin** renders HTML/SVG/Mermaid/React into an iframe with `allow-scripts` and deliberately *without* same-origin, and names Claude Artifacts and Open WebUI as the same isolation model. Maximum expressiveness; the protocol problem moves into compilers, bundlers and error recovery.
- **Component-native.** The model writes ordinary code but may only *import* from a curated registry, and a runtime enforces the boundary. **Macaron's UI4A** is the explicit statement of this position, along with its motivation: a schema's expressive ceiling caps the model's ceiling, and "one schema covers everything" converges on a bespoke frontend framework wearing a JSON costume. *(Vendor research write-up published by MindLab Research and **posted** 2026-07-18 — not peer-reviewed, and the date is a post date, not a venue date. §7 cites the same source without the date; the two sites are consistent because neither asserts a publication venue. Cite it as a design position and a taxonomy, which is what it is good for. Its 48-case gallery result — roughly 45% fewer output tokens than raw HTML — is worth reporting with its own source's caveat that the accompanying latency figures are preliminary and were not published with the artifact.)*

**So the record's own position was two of the three, with the interesting one missing.** Catalog nodes were schema-native. Portals were HTML-native. There was no component-native middle, which is exactly the gap admin walked into: the only way to get a bespoke visual was to give up addressability, salience-controlled internals, LOD tiers and critique all at once. That is too high a price for wanting a different chart.

**The corrected model has three authorship classes, and the distinction that matters is not code-versus-no-code. It is what the interior is allowed to own.**

| | Catalog node | Registered generated component | Portal |
|---|---|---|---|
| Interior authored by | a human, once | **L3′, as code, off the interaction path** | L3′ or L3, as code |
| Structure and data binding | declared | **declared by the generated component** | opaque |
| Appearance tokens | L6, from theme + salience + LOD | **L6, pushed in — the interior may not hardcode them** | its own |
| Motion | L5 only | **L5 only** | its own, inside its bounds |
| Salience-driven size | yes | yes | yes, at container level |
| LOD tiers (§12.8) | authored per tier | **must declare every tier** | container-level only |
| `subRegions` deixis (§12.13) | yes | **yes — it declares them** | container level only |
| Critic Tier 0/1 (§5.9) | yes | **yes** | Tier 2 raster only |
| Network | none — data via DataRef | **none — data via DataRef** | **none. See below** |
| A2 applies to its interior | yes | yes | **no — stated honestly, not hidden** |

**Two invariants survive, and they are the ones that were actually at risk.** *A1 — the agent never emits geometry.* Generated components declare structure, props and semantic encoding intent; they never receive or compute a screen rect, and they never receive `w`/`h` (§6.2's rule extends to them unchanged). *A2 — every witnessed change is a compiled motion.* **Motion has exactly one author, L5, and this is non-negotiable.** If a generated component could animate its own layout, there would be two authorities over time on screen, and a static swap would become expressible again by the simple route of a component swapping its own contents — which is the one thing the thesis claims the system cannot do. The prior art agrees on where the line goes: Remote DOM's whole design is that generated script describes UI and the *host* renders it with the host's component library, and the sandboxed-iframe systems push theme tokens *into* the sandbox rather than letting the interior choose them.

**Therefore, the rule.** The agent may author *component definitions*. It may not author *the appearance of a catalog node instance*, because §6.1 makes appearance a pure function of salience, LOD, kind and theme — the same reason `dim(id)` was deleted on 2026-08-16. Letting per-instance appearance in through a side door would undo that deletion and take three things with it: claim 3, because there would be nothing declarative left for Tier 0/1 to check; the motion-verb lexicon's semantics, because §12.7's guarantee that any motion means something requires one author of motion; and familiarity compression, because `φ(f)` keys on a pattern signature and freshly generated appearance has no stable signature to key on (§5.6a).

**No ambient network, and this is a safety property rather than a preference.** admin's phrasing included "http or other connections," which is worth taking seriously because it is where the design would have failed silently. A component interior that can open its own connection bypasses both §12.21's consent gate and §5.8's Replayer — and the Replayer is read-only *by construction*, which is a claim about the absence of a write path, not about intent. A portal quietly issuing a `POST` would falsify it. So: **interiors get no network capability at all.** Data reaches them only through L1 and the DataRef path, which is also what keeps `provenance.mode` truthful; anything with a side effect goes through the Actuator behind D25's press-and-hold. The prior art has already arrived here — protoLabs vendors every dependency so that its declared empty network capability is literally true rather than aspirational, and this system needs the same standard for the same reason.

**Replay determinism is the requirement nobody would have noticed until it broke.** A3 makes the scene a fold of the log. If a generated component's code is neither in the log nor content-addressed from it, then folding an old log against a newer catalog produces a scene the user never saw — and time-scrub, undo, session restore and the whole A4 recoverability story degrade quietly rather than failing loudly. Hence `ComponentRef{componentId, version, hash}` in §5.2, and hence the catalog must be **append-mostly**: a version may be superseded but not mutated in place. This is the same class of hazard as event sourcing's external-update problem (§5.8, D23) — a log that references something mutable outside itself — and it takes the same shape of remedy.

**Settled: D26 — a generated component is registered, not generated per turn** *(admin, 2026-09-02)*. The class table above assumed registration and that is now the decision. Per-turn generation would have broken four things at once: nothing is reusable, so cost is paid every time; LOD tiers cannot be authored per tier by a process that has one shot; `φ(f)` never fires, because no pattern signature ever repeats; and generation does not fit the 1–3 s slow loop (§5.10), let alone leave room for Tier 1. Registration instead makes a component cacheable, reviewable, diffable and content-addressable, and routes generated components through the *same* catalog contract as hand-built ones — which is the property that makes the §11 catalog cost finite. MCP-UI's `ui://` addressing exists for exactly this reason; its own docs describe the URI as the identifier for caching and routing.

**What ratification changes downstream, which is why this decision was blocking.** **L3′ is a build-time role**, not a per-turn one, so WBS 3.2 can commit a node schema in which `component` is always a reference to something that already exists, and WBS 3.4 never has to interleave code generation with the motion path. Registration also settles the shape of the catalog cost in §11: the seed set can be small because the catalog **grows after the prototype ships**, so what has to be right up front is the *contract* — prop schema, LOD tiers, `subRegions`, content-addressed identity — rather than the component count.

**The residual, unchanged by settling it:** the genuinely one-off visual with no reuse value still has no home except a portal, and registration inserts a step into something a user may reasonably expect to be immediate. Neither is a reason to reopen the decision; both are things the prototype should be watched for.

### 5.3 Intent Operation Set (L3 → L2 contract)

The agent's entire vocabulary. Geometry-free by construction.

```
structural   spawn(node, cause?) · destroy(id) · replace(id, node) · group(ids)
salience     promote(id, Δ) · demote(id, Δ) · focus(id, mode?) · blur(id | *) · pin(id)
relational   bind(a, b, relation) · unbind(a, b)
narrative    beat(ops[], dwell) · sequence(beats[]) · trace(path[])
data         attach(id, dataRef) · refresh(id)
framing      frame(ids)
deliberative propose(ops[], confidence, alternatives[])
```

`spawn` takes optional `cause` — the node that produced it — used later by the compiler to animate emergence *from* its causal origin. `destroy` is sugar for a salience floor (A4), not a delete. `frame(ids)` no longer means "move a camera" now that canvas ≡ display; it means *make this set collectively the focus*, redistributing salience so the whole set fits the focus band — the op family was renamed from `viewport` to `framing` on 2026-08-15 to stop implying a camera exists. The **narrative family is what distinguishes this from every existing GenUI op set**: the agent expresses pacing intent as data and the compiler turns it into time.

`dim(id)` was **removed on 2026-08-16.** It was the only op in the set that named an *appearance* rather than a semantic state, and §6.1 makes appearance a pure function of salience — so `dim` either duplicated `demote` or reached past the field to set looks directly, which is exactly what A1 forbids. Nothing referenced it.

### 5.4 Salience field (L4a)

Extends Furnas's DOI — originally single-focus and static — into a multi-focus, temporally-decaying, agent-drivable field:

```
s(x,t) = σ( w₁·A(x) + w₂·R(x,F_t) + w₃·U(x,t) + w₄·I(x,t) )
```

- `A(x)` a-priori importance: node kind, information density, pinned status
- `R(x,F_t)` relational proximity to current foci as **geodesic distance over the constraint graph**, not screen distance — this makes semantically related things travel together
- `U(x,t)` user attention: click, selection, hover dwell, scroll proximity
- `I(x,t)` agent intent injected by promote/demote/focus
- `σ` squash to [0,1]

`U` and `I` decay: `U(x,t) = U₀·e^(-(t-t₀)/τ)`. Decay does real work — the scene relaxes toward intrinsic importance when nobody drives it, and "the display leans toward what the user attends to" becomes emergent rather than a special feature. Pinned nodes set `decayExempt`.

**The focus set is explicit and plural.** `F_t` is a bounded set of foci, not a single node:

```
F_t = { (k, ω_k) }        |F_t| ≤ K_f,  derived from the display in §6.2 (→ 2–3)
ω_k = focus strength      normalized attention/intent weight of focus k
```

`focus(id)` makes `id` the **sole** focus, clearing the others. That is the default because it is what both of the two commonest callers mean: a plain click (D13) and the agent saying "this stage" (§5.7). `focus(id, add)` **adds** to `F_t`, evicting the weakest focus when the cap is exceeded — the deliberate, modifier-held gesture. `blur(id)` removes one focus; `blur(*)` clears the set, and is the op `esc` emits. A bounded cap is not a limitation to apologise for — more than about three simultaneous foci means no focus, and the geometry in §12.3 degenerates into an even scatter. *(Corrected 2026-08-16: `focus` was previously defined as additive-only, which contradicted D13 and §12.16. Eviction applies in `add` mode only.)*

**User gestures emit ops too, and they have to.** A3 makes the scene `fold(IntentOp[])`. If a click mutated `F_t` outside the log, the fold would stop reproducing what the user actually saw and time-scrub would silently diverge from history — so the interaction layer writes focus changes through the same op set the agent uses. It is restricted to the salience and framing families; it can never emit `spawn`, `destroy`, `replace` or `propose`. Each op is therefore tagged with its author — `agent | user | system` — and that tag pays for itself immediately in the critic: Tier 2 asks "is the focus node actually the topic," which is a meaningless question about a focus the user set by hand.

**Recency is a term in this field, not a z-axis.** New generations win the centre by carrying high salience, not by being on top.

### 5.5 Layout solver (L4b)

Two-stage, mirroring the semantic/physical split the 2025 layout literature converged on.

**Stage A — semantic.** Place the focus constellation, then assign gradient bands and satisfy relational constraints. Discrete, cheap, order-preserving. Thresholds are **quantiles, not constants**: the top-`K_band` by salience occupy the focus band, where `K_band` derives from the display (§6.2). The same field therefore yields a sensible arrangement on any panel. Focus placement is its own small solve — `|F_t| ≤ K_f ≤ 3`, so it costs nothing. Note `K_band` and `K_f` are different quantities (§6.2): the focus *band* can hold several nodes, only `K_f` of which are foci.

**Stage B — physical.** Constrained optimization over bounds:

```
min  Σ overlap + Σ violation + Σ |areaᵢ − â(sᵢ)| + μ·Σ‖pᵢ − p̂ᵢ‖ + λ·Σ‖pᵢ − pᵢ^prev‖
```

with target area `â(s) ∝ s^ζ` normalized to the canvas packing budget, a **hard floor at minimum legible size**, and `p̂ᵢ` the multi-focus anchor target from §12.3. The `μ` term is what makes the radial map an attractor rather than a constraint — it is allowed to lose to overlap and legibility.

The **λ inertia term against the previous layout is the most important line in this section.** Without it every salience update reshuffles the screen and reproduces the documented zoomable-UI disorientation failure. With it, layout is stable under small perturbations and reorganizes only when the semantic change warrants it. Layout stability should be an explicit evaluation metric since λ lets you defend it.

Solve incrementally: only the dirty subgraph plus one-hop neighbourhood.

### 5.6 Choreography compiler (L5) — the core contribution

Input `(Scene_old, Scene_new, Layout_old, Layout_new, beats)` → output a **preemptible** Timeline. Six stages:

**1. Diff & correspondence.** Match remaining compatible duplicate fingerprints in stable instance-ID order, one to one. Use explicit lineage for group/split transitions. A component-version hash alone cannot identify an instance.  Match by id first (exact), then by content hash — a content match means *morph*, not death-and-birth. Classify: entering / exiting / persisting / transforming / merging / splitting.

**2. Motion-verb assignment** from a **fixed lexicon**, so motion is semantically legible rather than decorative:

| Change | Verb | Reads as |
|---|---|---|
| enter (with cause) | `materialize` from cause's bounds | "this came from that" |
| enter (no cause) | `materialize` at its own anchor `p̂ᵢ` | "this is new" |
| promote | `advance` — FLIP inward toward its anchor, scale up, sharpen, gain surface | "attend here" |
| demote | `recede` — FLIP outward from its anchor, scale down, desaturate, shed surface | "still here, less relevant" |
| transform | `morph` — shared-element | "same thing, new form" |
| causal link | `trace` — edge draws along the flow, then fades (D9) | "this causes that" |
| exit — decay, dismissal or capacity | `contract` outward and off the canvas, no residue left behind | "gone from view, not gone from the record" |
| focus set changes | `regroup` — constellation shifts, all anchors move together | "the frame of reference moved" |

*On the exit row (2026-09-02, twice in one day):* it was originally one row saying `contract` **to a margin mote**, then split into decay-versus-dismissal when motes were made transient, and is now one row again because §6.1 gives every cause of exit the same destination. **One verb, one destination, one row** — and the reason to prefer that is not tidiness: a lexicon in which the same witnessed motion can mean two different fates is a lexicon the user cannot read, which is the whole point of the verbs being fixed. What `contract` never means is *parked*.

**3. Pacing derivation** — the content-derived claim, made concrete:

```
d = clamp( d_min,  φ(f) · [ α·log(1+ΔI) + β·√(dist/diag) + γ·dwell ],  d_max )
```

`ΔI` = information delta (text length, data cardinality, diagram complexity); `dist/diag` = FLIP travel **normalized by display diagonal**; `dwell` from the agent's `beat`. The **log and sqrt are deliberate** — information intake and motion perception are both sublinear, so linear scaling yields interminable animations on large changes. Floor for perceptibility, cap so nothing drags.

`φ(f) ∈ [φ_min, 1]` is the **familiarity compression factor** (§5.6a). A first encounter pays full pacing; a pattern seen repeatedly compresses toward `φ_min`. This is the term that answers the impatience problem *without* breaking A2 — repeat motion gets shorter, never absent.

**4. Scheduling — and conflict resolution.** Build a DAG with causal dependency edges (B cannot reveal before A if B derives from A). Parallelize independent tracks, serialize causal chains, insert dwell gaps at beat boundaries. **Conflicts are resolved per animated degree of freedom, and this is BEAT's mechanism rather than ours** (Cassell/Vilhjálmsson/Bickmore, SIGGRAPH '01, pp. 477–486): where two verbs contend for the same DOF on the same node, the lower-priority suggestion is deleted unless the two co-articulate, and two behaviours may never start on the same DOF at the same instant. *(Settled 2026-08-23: conflict resolution lives **here**. The compiler has **six** stages and there is no separate "coalescing" stage — any text referring to one is wrong and should read "the scheduling stage's per-DOF conflict resolution".)* **This is where "feels like a video" actually comes from — the causal spine becomes the edit rhythm.**

If narration is enabled (§12.22), **beat boundaries double as audio sync points** and per-beat duration becomes `max(visual_duration, estimated_speech_duration)`. Speech length is estimated from text and speaking rate here, then corrected when the synthesizer returns real timings — the schedule must tolerate that correction mid-flight, which the preemption machinery in step 6 already provides. Motion never waits on audio: visual beat *n* starts while beat *n*'s speech is still synthesizing.

**5. Budget enforcement.** If over the sequence budget, compress in strict order: raise parallelism → shorten non-critical tracks → collapse minor changes into one grouped motion. **Never compress the causal spine** — that is the explanatory content.

**6. Emission & preemption.** FLIP-encoded tracks (`from` rect, `to` rect, easing, delay, duration), compositor-only properties. The timeline is **preemptible**: on user input mid-animation tracks retarget from current interpolated position *and velocity* rather than snapping. Without velocity-preserving retargeting the system feels broken the first time someone clicks during a transition.

**Disclosure — FLIP is an assumed output encoding, not a neutral one** *(added 2026-09-02 after an audit found it stated as definitional in five places with no alternative named anywhere)*. The record uses "FLIP" throughout as if the timeline format followed from the architecture. It does not. FLIP is a **technique** rather than a product — measure first bounds, measure last bounds, animate the transform delta — so naming it does not commit the project to a stack, and §7 already grades it *Weak — engineering* and §9 already records that it has no peer-reviewed source. What the record has *not* said is why it is the right encoding here and what choosing it costs.

Why it is assumed: it is the only widely used encoding that expresses a transition as **a pair of measured rectangles plus a delta**, which is exactly what L5's Diff stage already produces, and it confines animation to compositor-only properties, which is what makes the 60 Hz loop and zero-idle-redraw claims affordable. Tier 0's teleport check is also defined against it.

What it costs, stated plainly: FLIP is **rectangle-shaped**. It handles position, scale and opacity well and handles **non-affine change badly** — a chart re-binding to different data, a path morphing, a text reflow. Those cases fall to `morph` and `trace`, which are *not* FLIP and are currently under-specified precisely because the FLIP framing made them look like edge cases. It also assumes a from-state that can be measured, which a `materialize` has no equivalent of. **If Spike B finds no runtime that retargets per-DOF mid-flight, the encoding has to become per-property tracks with independent retargeting rather than per-node rectangles**, and that is a change to this stage's output format, not to a library choice. Treat FLIP as the default with the burden of remaining defensible, not as settled.

### 5.6a Familiarity model (D5, settled 2026-08-15)

Keyed on a **pattern signature, not a node id** — otherwise nothing ever repeats, since every turn mints new ids. Signature = hash of (node kinds involved, verb multiset, causal shape). A git-push narration seen for the fifth time therefore matches its own prior runs even though every node in it is new.

```
exposure count  n(sig), with its own slow decay so unpracticed patterns re-expand
φ(f)           = φ_min + (1 − φ_min)·e^(−n/n₀)
```

Two bounds carry the weight. `φ_min ≈ 0.35` keeps compressed motion still perceptible — A2 forbids it reaching zero, because a zero-duration transition *is* the static swap the thesis claims the system cannot express. And compression applies to travel and cross-fades first, **dwell gaps on the causal spine last**, mirroring the budget order in step 5. `n₀` and `φ_min` join α, β, γ, λ, τ in the calibration study (§9).

The effective exposure decays exponentially with wall time since the last witnessed completion. Count each completed live beat once. Interrupted, hidden and manually stepped/scrubbed beats add zero. Snapshot exposure when compiling. The slow decay timescale is calibrated separately from n₀.

**Narration overrides compression.** With voice-out enabled, `φ(f)·d ≥ speech_duration` for that beat, or narration gets clipped mid-sentence. Under narration φ compresses the *gaps between* spoken beats, never the spoken beats themselves.

This is also a small independent contribution: prior work on agentic animation (ManimAgent, Code2Video) renders once for an audience that has never seen the output, so it has no reason to model repeat exposure. A *live* interface does.

### 5.7 Deixis resolver (L6)

Because we own the geometry (A5) this is a hit test, not an inference:

pointer/selection → spatial index (**e.g. an R-tree; any index supporting point-and-region queries over the settled layout will do — quadtree, BVH, or the renderer's own hit-test tree. Named as an example, not a commitment**) → candidates → descend to most specific node bearing a relevant affordance → fuse with linguistic reference (ordinals, kinds, "the second chart") → emit **ScopedContext** `{node, data slice, provenance chain, neighbours within k hops, salience}`.

ScopedContext is also the context-window strategy: it bounds what the agent reads to the relevant subtree.

**Pointing is bidirectional.** When the agent says "this stage" it emits `focus(id)`, rendered as a salience spike plus highlight.

**Reference ambiguity is not intent ambiguity.** This resolver settles *what you are pointing at*, fast and deterministically. It says nothing about *what you meant*, which is a separate problem handled before render by §12.20. Conflating the two was a gap in the earlier spec: a misread pointer costs milliseconds, a misread intent costs a whole generation.

Voice input strengthens this component rather than merely coexisting with it — spoken language is far more deictic than typed language, since people say "what's *this*" while pointing and rarely type it (§12.22).

### 5.8 Workflow simulation subsystem (L1)

Makes the git → GitHub → Actions scenario work. Distinct module:

connectors (git, CI config, filesystem, API traces) → **Process Model Extractor** builds a causal DAG of stages/artifacts/transitions → **Replayer** reconstructs and replays it, emitting a trace → **Trace→Scene mapper** turns each stage into a node and each transition into a `flows_to` binding → narrative planner walks the trace emitting `trace(path)` ops.

**Trust boundary — clarified 2026-08-15.** The earlier spec said this component "executes or replays," and that phrasing was hiding a serious ambiguity: replaying a past CI run and triggering a real one are utterly different acts with different consequences, and the spec had no consent step for the second.

They are now separate concepts:

| Component | Does | Side effects |
|---|---|---|
| **Replayer** | reconstructs and replays traces for visualization and inspection | **none, by construction** — read-only |
| **Actuator** | performs real-world actions (trigger a push, run a pipeline) | yes — gated by authorization and explicit confirmation (§12.21) |

The Replayer is **read-only by construction**, not by policy — it has no write path to any connector. Execution still exists in the system where it is genuinely wanted, but it is not the visualization layer's job, and nothing in the choreography path can reach it. This mirrors the L2/renderer isolation that enforces A1: the guarantee comes from what the component *cannot* do, not from what it promises not to do.

Consequence for the flagship demo: the git → GitHub → Actions walkthrough (§12.14) is a **replay**. It is no less impressive for that, and it is honest — the audience is watching a real trace, reconstructed, not a pipeline being fired to make a point.

Result: an explanation that choreographs itself. Salience rises along the causal path as narration proceeds; the active stage advances to its anchor; the rest recede but stay live; clicking any stage spikes salience and pulls it back for drill-down. **This is the piece with no real prior art.**

### 5.9 Critic loop

Escalating, cheapest-first, because latency is the constraint.

- **Gate 0 — pre-commit intent check (no render at all).** Before ops are committed, low-confidence or destructive intent is held back and surfaced as ghost alternatives for the user to pick (§12.20). This is the only stage that can ask a question, and it exists because the tiers below can only evaluate what has already been decided. **Gate 0 checks *what was meant*; Tier 2 checks *what was shown*.**
- **Tier 0 — deterministic (µs, no model):** overlap, out-of-bounds, sub-legible sizes, contrast, teleports (FLIP failures), budget overrun. Pure geometry; catches most defects.
- **Tier 1 — data integrity (ms, no model):** does rendered content match the DataRef? Guards against hallucinated numbers in charts.
- **Tier 2 — perceptual/semantic (VLM, ~1s):** does the frame read correctly? Is the focus node actually the topic — for a focus the *agent* chose, not one the user set by hand (§5.4)? Invoked only when Tier 0/1 pass but confidence is low.

**"Pre-display," not "pre-render" — the two are different acts** *(reconciled 2026-08-16; §12.18 said repairs happen "pre-render" while §5.11 said Tier 2 needs "a rendered frame," and the two sat next to each other unexplained)*.

Tier 2 inspects an **off-screen rasterization of the settled end state** — the layout solved, the timeline compiled, the final frame drawn into a buffer that was never composited to the display. Repairs then land before anything is presented. So every gate in this loop precedes *presentation*; only Tier 2 requires *rasterization*, and rasterizing is not showing. The chain is: ops → Gate 0 → solve → compile → Tier 0/1 on geometry and data → **off-screen frame → Tier 2** → repairs → release the timeline to the display.

Two consequences worth stating rather than leaving implicit. Tier 2 judges the **end state**, not mid-motion frames — a transition looks wrong in the middle by design, so grading intermediate frames would generate noise, and the motion-verb lexicon (§5.6) is what makes the middle legible instead. And the off-screen rasterization is a **real cost on the slow loop**, which is affordable only because Tier 2 is the rare path: it fires when Tier 0/1 pass and confidence is low, not on every turn.

Emits `RepairOp[]` into L2. Cap at two iterations.

### 5.10 Control loops and latency budget

**Three loops at different frequencies** — this is how responsiveness survives a slow model.

| Loop | Rate | Does | Budget |
|---|---|---|---|
| Fast | 60 Hz | render, attention decay, hover | 16.7 ms/frame |
| Medium | ~10 Hz | deixis, salience re-solve, local relayout, retarget | <50 ms |
| Slow | ~0.3 Hz | agent reasoning, critic | 1–3 s |

The pointer never waits on the model — hover, selection, and re-expansion resolve in the medium loop. Use **speculative layout**: begin solving on partial streamed ops so first motion starts before the turn ends. Targets: deixis <16 ms, salience re-solve <50 ms at ~200 nodes, compile <30 ms.

**Unfocused mode.** When the app loses focus the loops decouple rather than all stopping. The **fast loop halts entirely** — zero redraw, which native makes free (§11) — and the **medium loop halts** with it, since there is no pointer to serve. The **slow loop continues**: agents and workflows keep running, and their ops keep appending to the event log. Nothing is lost because L2 is the source of truth and it never needed a renderer to stay correct.

On refocus the renderer does **not** replay. It diffs last-witnessed state against current state and compiles that single diff, exactly as it would compile any other change — the reconciliation is just an unusually large diff, so §5.6 step 5's budget enforcement compresses it into grouped motion. This is where the A2 refinement earns its keep: without the word "witnessed," A2 would demand replaying every intermediate step the user missed.

### 5.11 Agent-facing projection (scalability)

Never hand the agent the raw graph. Tiered projection (adapting tldraw's approach to functional components):

- **Focus tier** — full node detail for the active subtree
- **Ambient tier** — id, type, qualitative region, salience, one-line summary
- **Peripheral tier** — clusters: count, region, dominant kind

Hold under **~2k tokens regardless of scene size**, plus — on the rare Tier-2 path only — an **off-screen rasterized frame** of the settled end state, never a frame that was shown to the user (§5.9). Scene complexity then grows without growing agent cost.

### 5.12 Sessions and persistence (added 2026-08-15)

A2 said the scene outlives the turn. This says **the scene outlives the process.**

Four terms, deliberately distinct, because conflating them was the source of a real specification gap:

| Term | Is | Lives in |
|---|---|---|
| **Current Field** | the rendered state right now | memory; a fold of the active session's log |
| **Active Chat** | the session being worked in | its own append-only event log |
| **Chat History** | every previous session, normal and available | on disk, one log each |
| **Archived Chats** | sessions the user explicitly removed from History | on disk, out of the default view |

The important discipline: **Chat History is not an archive.** Ordinary previous conversations are just history — reachable, searchable, unremarkable. *Archived* is reserved for what the user deliberately puts out of sight. Collapsing the two would make every past conversation feel discarded, and would also collide with the node-level Dormant band (§6.1).

The whole model falls out of A3 rather than being bolted on. A session **is** its event log; the Current Field is `fold(log)`. So a chat is persistent for free, resuming is a fold, switching chats is loading a different log, and time-scrub within a chat is folding to an earlier index. One representation, four features.

**Resume policy.** First-ever launch opens an empty field (§12.10). Every later launch restores the most recently active chat unless the user explicitly starts a new one. Archived chats never resume and never appear in the default view.

**Restore is one beat, not a replay.** Re-materialising a twelve-node field with full per-node narration on every launch would be intolerable by the third time. Restore is therefore a **single grouped compiled motion** — the field arrives as one gesture — and familiarity compression (§5.6a) applies at its strongest here, since your own workspace is the most-seen pattern you have. This is the first place the familiarity model pays for itself in something other than repeated explanations.

---

### 5.13 Admission, observation and replay contracts (v3.5)

During an interactive turn P1b prepares the semantic candidate and verifies its immutable data, geometry and timeline. P2 returns proposed tracks and display measurements. Only the trusted P1b verifier can certify the plan to the Rust writer. The writer checks the base revision and frozen generation and commits events, artifact references and the idempotent receipt atomically. Identity is (session, turn, batch); a matching request hash replays the receipt and changed bytes are rejected. L6 may start only the accepted generation. Background semantic commits advance on durable receipt while unfocused; refocus reconciles the accumulated diff once.

Committed, started and settled revisions have separate meanings. During motion the input frame identifies visible nodes, displayed content and subregion versions. An interrupted timeline has no completion acknowledgment. L3’s projection carries the pending range separately. With no retained frame on cold start, compile the grouped restore. Historical semantic values and identities are recoverable under the retention policy. Exact historical pixels are outside the contract.

Layout uses ζ for area, γ for dwell and ρ for radial falloff. Fit per-component legibility minima before allocating the remaining budget. Within each connected component compute temperature from finite focus-pair distances, use zero mean for fewer than two foci, floor T at 1e−6 and mask unreachable foci before normalization. With no reachable focus use the weighted focus centroid; with no foci use the safe-display center. Budget enforcement preserves causal onset offsets and dwell. Excess on a fully causal path is reported.

The three LLDs implement these engineering decisions. A §3.8 owns the physical SQLite schema. C §5 owns spike criteria and the experiment matrix. Research results, device timings and platform consent evidence require actual measurements.

### 5.14 Desktop implementation boundaries

The controlling session, candidate and view/layout/display generations travel together through L4, L5 and trusted verification. Visible user input identifies its sampled content version. Recheck the actual motion source at release; if it moved, capture and hold a valid pose and verify a reconciliation to the committed head without appending the semantic events twice. Data completion belongs to the exact binding and refresh request. Trusted Tier 1 checks each measured mark or label against the retained source and its host-side display binding.

A nonempty agent beat has a session/turn/batch retry key and a unique contiguous turn ordinal starting at one. The writer commits event range, artifact references and receipt together. Public historical views resolve to complete transaction boundaries. Initialize the bundled catalog, theme, profile and usable display capacity before accepting scene turns. Restore read-only playback paused and invalidate transient presentation proofs on desktop process or view restart. LLD-A/B/C v0.6 define the wire interfaces and failure outcomes. These rules support implementation of the existing research design; platform and participant evidence must be collected separately.

### 5.15 Agent runtime ownership

The TypeScript Claude Agent SDK owns one reasoning and tool loop per application turn, including conversational context, planning and provider retries. DyUI supplies the bounded semantic projection and ScopedContext, authorizes tools, controls turn cancellation, validates scene intent and owns durable receipts and presentation acknowledgments. Planner, Composer and advisory Critic are roles in the SDK run. A provider gateway relays authenticated traffic. A separate application broker routes SDK calls to the existing scene and data owners. On uncertain delivery, recover by the original application request identity. Rebuild scene context from committed state after restart. LLD-C §1 defines the handoff.

## 6. Depth and display-size behaviour

*(Added 2026-08-12 in response to admin's two questions. Both were genuine holes in the v1.0 spec.)*

### 6.1 Nothing stacks behind — A6

"New in front, old behind" is the **wrong** model and the architecture forbids it. Occlusion silently destroys addressability (you cannot click what is covered), violates A4's spirit (a covered node is functionally deleted), and recreates the overlapping-window mess that requirement 9 exists to escape.

Old content **recedes in the same plane**. There are no drawn zones and no furniture — only *bands in one continuous radial gradient*, emergent from the field and never framed:

| Band | Defined by | Appearance | State (§5.2) |
|---|---|---|---|
| **Focus** | highest salience | large, near its anchor, faint surface | `live` |
| **Field** | mid salience | smaller, further out, no surface — content floats bare | `live` |
| **Dormant** | below `minLegibleArea`, **or displaced past `K_band`, or dismissed, or decayed below the visibility threshold** | **not on the canvas at all**; recoverable through a temporary surfacing (§12.9) | `dormant` — retained in the log |

Thresholds are soft and continuous; there are no containers and no boundaries to cross. Click any node → salience spike → it advances toward its anchor while the incumbent recedes. **One rule covers the whole shrink/centre/re-expand requirement.**

**There are three bands, not four. A demoted node leaves the canvas; it does not shrink to a dot and sit there** *(settled by admin 2026-09-02 — see §10 for the two wrong versions this replaces)*. admin asked why a component would contract to a point and stay in the display, and the answer is that it should not. His ruling: **demoted nodes remain fully retained, addressable and recoverable, but they do not occupy permanent screen space.** They contract out of the active scene into `dormant`. When one is wanted, it is **temporarily surfaced** through the retrieval mechanism that already exists (§12.9), and selecting it brings it back into the field and toward focus by ordinary choreography. A4's promise — nothing is destroyed — is kept in the log, not on the canvas.

**Every cause of demotion now has the same destination**, which is what makes this simpler than what it replaces:

| Cause | Destination | Note |
|---|---|---|
| **Salience decay** — you stopped attending to it | `dormant` | `U₀·e^(−(t−t₀)/τ)` has no floor (§5.4), so this happens on its own, with no rule written for it |
| **Field capacity** — `K_band` exceeded, the display cannot hold this node legibly | `dormant` | A small display shows **fewer nodes at legible size**, never more dots |
| **Explicit dismissal** | `dormant` | D28, absorbing D27. Immediate, no residue — a leftover mark after the user has said "not this" reads as the system arguing |
| **`destroy(id)`** | `dormant` | Already a salience floor rather than a delete (§5.2); the floor simply lands here |

**Why this is right, and not merely what was asked for.** A margin dot is the worst of both options it sits between: it is too small to read, so it does not inform, and it is permanent, so it accumulates — and a band whose population never leaves is a second interface competing with the field for the same attention. Worse, it costs area that §12.5 spends deliberately on emptiness. The gradient does the work instead: a node's **departure is a compiled `contract`**, so it recedes and goes rather than winking out, and the continuity claim (A2, claim 1) is satisfied by the motion rather than by a residue left behind at the end of it.

**What this costs, stated plainly, because it is a real trade and not a free win.** The discontinuity does not disappear — it **moves**, from the visual gradient to the interaction cost. A one-click return becomes reveal, scan, select. That is fine for the long tail and it is *not* obviously fine for the node you were looking at ten seconds ago, which is the case a mote band was serving. Two consequences follow and both are now requirements rather than nice-to-haves:

- **§12.9's surfacing is load-bearing, not a fallback.** It must be fast, keyboard-reachable, and ordered by **salience × recency** rather than chronologically, because the thing you just lost must be first. It is the *only* path back for everything that leaves.
- **Small displays lean on it much harder.** `K_band` ≈ 3 on a laptop against ≈ 6 on a 4K panel, so on a laptop capacity pressure — not disinterest — is what sends mid-relevance content off-canvas. The recovery surface is therefore a laptop-quality problem, and its retrieval latency belongs in §4.1's instrumentation.

**Departure is animated, and that collides with "idle means zero redraw."** *(Found 2026-09-02; the collision survives the band's deletion unchanged, because decay still crosses a threshold with no user input.)* §11 says the scene "settles completely still" and §12.7 makes zero idle redraw a property; but a node aging out of the field is animated motion, with a redraw, during idle. Both cannot be true as written. The reconciliation is to stop treating idle as a state the scene *enters when input stops* and treat it as one the scene **reaches**:

- After the last interaction the scene keeps settling until every pending decay departure has played out, and **then** redraw stops. Zero idle redraw is a claim about the steady state, not about the instant after the last click.
- The wait is **bounded, not open-ended**, and by quantities that already exist: the pending set is at most the field population, each departure is one short `contract`, and `τ` (§5.4) bounds when the last one fires. The bound is measurable — **time from last input to zero redraw is the metric this claim should be instrumented against** (§4.1), not "does it idle at zero."
- Departures that fall close together are **one motion, not several**. This needs no new rule: §12.17 already requires motion the user did not ask for to be budgeted and compressed, and a batch of departures is exactly that.
- Under reduced motion the departure is a state change with no animation, so the question does not arise.

What must **not** be done is the tempting patch: freezing decay while idle. That would make a node's lifetime depend on whether anyone was interacting elsewhere, and it would restore by another route exactly the standing population this section just removed.

**Dormant is not a band you can see, and calling it one is a residue of the model it replaced.** It appears in the table above because a reader needs to know where a node goes, not because it occupies screen area. The visible gradient runs Focus → Field and then stops; Dormant is the log. This is worth stating because the earlier model put a visible fourth band at the margin, and every §12 walkthrough drew it as furniture — so the wrong reading is the one a builder will default to unless the document rules it out.

**On the divergence from the cited ancestry, since §7 depends on it.** Fisheye and DOI systems classically compress the periphery rather than clipping it: Furnas's whole point is that low-DOI items remain *visible* at reduced detail. Removing the mote band means low-salience items leave the display instead of compressing toward it, which is a **real departure from that lineage and not an improvement over it** — those systems were built for a dataset the user is navigating, where an off-screen item is genuinely lost. Here the item is in an addressable log with a retrieval surface, so the trade is available to us and was not available to them. State it that way: a **consequence of having a retained log**, not a better fisheye. The `â(s) ∝ s^ζ` area reallocation still stands on that ancestry and is unaffected; only the tail behaviour differs.

*Naming discipline (2026-08-15, revised 2026-09-02):* this band was originally called "Archive." Renamed to **Dormant** because "Archive" now means something specific and different in the session model (§5.12) — a chat the user has deliberately removed from view. Dormant is a *node* state within a live field; Archived is a *session* state. Keeping the words distinct matters because the two are reached through different affordances. *(The band count in the earlier version of this note is gone with the band itself; per §14, bands are enumerated in the table above rather than counted in prose.)*

History mechanism is **time-scrub, not z-order**: folding the event log to an earlier position replays a past scene state as a choreographed rewind. Every node is `frozen` while scrubbed (§5.2) — displayed, read-only, not refreshing — so a click cannot fork the log from the middle. Returning to the head of the log restores `live`.

**A6 refinement:** occlusion remains forbidden for *interactive content*. Translucent overlap is permitted only for non-target ambient layers — connective edges, flow traces, field cues — which are never primary click targets and therefore cannot make anything unreachable.

### 6.2 The display is the canvas

**Native desktop application, canvas coextensive with the display** (admin, 2026-08-12). Not a web canvas occupying part of a page. This collapses the earlier viewport descriptor and makes D1 a tautology — there is nothing to pan to.

```
Display {
  w, h            = full screen extent
  dpr / scale     = OS scale factor, resolved once
  aspect
  areaBudget      = w·h·packingFactor        (packingFactor ≈ 0.40–0.55, see §12.5)
  minLegibleArea  = f(scale, viewing distance, node kind)
  capacity K_band = ⌊areaBudget / minLegibleArea⌋ · discount
  focus cap K_f   = clamp( 2, ⌊K_band / 3⌋ + 1, 3 )
  topology        = f(aspect)                 (radial · wide-radial · vertical-radial)
  exclusion       = chatbox footprint + any revealed chrome
  motionBudget    = f(measured frame perf, reduced-motion preference)
}
```

Propagation down the stack:

- **Salience solver** — `areaBudget` normalizes `â(s)`; equal salience yields different absolute pixels on different displays.
- **Layout stage A** — a **field topology** is chosen by aspect before solving (not a visible archetype: it only biases how radius and angle are allocated). `K_band` ≈ 3 laptop, ≈ 6 on 4K.
- **Focus cap** — `K_f` is now actually derived here rather than merely asserted *(fixed 2026-08-16; §5.4 had called it "display-derived" while only `K_band` had a formula)*. Roughly **one focus per three legible slots**, floored at 2 so multi-focus is always available even on a laptop, capped at 3 per §5.4. That yields 2 foci on a laptop and 3 on a large panel, which is what D13 asserted by hand. **`K_band` and `K_f` are deliberately distinct quantities** — how many nodes can be legible at once, versus how many centres of attention the field may have — and the near-identical names were a standing invitation to conflate them.
- **Layout stage B** — `minLegibleArea` is a **hard** constraint; on a smaller display the solver cannot satisfy many nodes, and the lowest-salience ones are **displaced from the field to `dormant`** rather than shrunk below the floor. Principled degradation rather than uniform illegible shrinkage: a small display shows **fewer nodes at legible size**. *(Corrected 2026-09-02: this bullet used to say the violation contracted them "into motes." Under §6.1 there is no band below the field to contract into — capacity displacement leaves the canvas.)* **`minLegibleArea` is now the only legibility floor in the descriptor**, and it is the single quantity standing between "small display" and "unreadable display," so it carries the whole burden that was briefly split across two floors (§13).
- **Compiler** — travel normalized by display diagonal (§5.6 step 3), else identical logical motion feels sluggish on a large panel.
- **Resize is nearly extinct** as an event class. Surviving cases: monitor switch, DPI/scale change, display reconfiguration. In those cases λ inertia is **suspended** while **role assignment is preserved** — importance survives, placement is re-derived.

Consistency rule: **the agent is never given pixel dimensions.** It is told capacity abstractly ("three focus slots"). Handing it `w`/`h` invites geometry reasoning and breaks A1.

**Substrate note (tech-agnostic).** Native favours this architecture: a GPU-composited retained scene graph is the natural home for L2, and all the retained-mode prior art (PHIGS, WPF, SceneKit) is native. FLIP transfers unchanged because it is a technique, not a web API — measure old bounds, measure new bounds, animate the transform delta. Idle cost falls to zero redraw (§12.7). **Honest cost:** the browser would have supplied a mature charting/component ecosystem; native means the component catalog must be built or bound. Logged as an implementation risk in §11, not a blocker.

---

## 7. Novelty ladder

| Component | Prior art | What is new | Claim strength |
|---|---|---|---|
| Choreography compiler | **Gemini — a grammar *and* a recommender for animated transitions (Kim & Heer, IEEE TVCG 27(2):485–494, 2021, DOI 10.1109/TVCG.2020.3030360) — is the nearest prior art and occupies exactly this slot**; BEAT (SIGGRAPH '01) for per-DOF conflict resolution; Motion Canvas generators; FLIP | intent+diff → content-paced mandatory motion on a live retained *interactive* scene rather than a statistical graphic; pacing **derived from content** rather than recommended from a design space; and no representation for a static swap. Gemini's own stated limitation — low-level per-component timing is not expressible in its grammar — is the opening | **Strong — re-graded 2026-08-23 from "Strongest". It must now be argued against Gemini, not against Manim tooling** |
| Salience solver | Furnas DOI; Co-Layout, DisCo-Layout; multi-focus focus+context work — **lens techniques already support several simultaneous foci, and ViSizer already pairs multi-focus+context with grid deformation for area reallocation, which is close to `â(s) ∝ s^ζ`** | DOI as the agent's *sole* layout control surface; λ inertia term; quantile roles from the display; foci as an addressable set that **decays** | **Strong on the control-surface claim, Weak on multi-focus (re-graded down 2026-08-23 across ~8 verified systems)** |
| Living Scene graph | retained mode (PHIGS/WPF); **tldraw agent starter kit — the closest existing system to our substrate: screenshot + structured shape data + "information about clusters of shapes outside the agent's viewport", plus `schedule()`, `interrupt()` with mode transition, per-mode toolsets including a critique mode, and lints** | retained mode extended to *functional live* components, salience first-class, event-sourced. What tldraw does **not** do is compile motion — shapes pop in as actions stream. **That gap is the defensible claim, not the projection** | Moderate on the graph; **bounded agent projection re-graded down to Weak (2026-08-23) — tldraw already does bounded projection including off-viewport summarisation** |
| Component authorship — catalog / registered generated component / portal (§5.2a) | **All three positions are established and named** *(verified by search 2026-09-02)*: schema-native catalogs — **A2UI**, with catalog negotiation, versioning and two-phase validation; **json-render** (Vercel Labs, Apache-2.0, Jan 2026), one catalog to ten renderers. HTML-native sandboxes — **CopilotKit OpenGenerativeUI**; **protoLabs' artifact plugin**, `allow-scripts` without same-origin, self-described as the Claude Artifacts / Open WebUI isolation model. Component-native registries — **Macaron UI4A** *(vendor write-up, not peer-reviewed)*. **Remote DOM** already puts generated script on the describe-only side of the line and renders with the *host's* components; the iframe systems already push theme tokens inward rather than letting interiors choose them | the three classes are separated by **what the interior may own** rather than by whether code is involved, and the discriminator is **motion authority** — L5 is the sole author of motion for two of the three classes, which is what keeps a static swap inexpressible. Two requirements fall out that none of the cited systems has a reason to state, because none of them folds a log: a generated component must be **content-addressed** or A3's fold stops reproducing the scene, and an interior with **no network capability at all** is what makes the Replayer's by-construction read-only claim true rather than aspirational | **Weak on containment and on the three-way split — engineering, and already published.** Moderate at most on the two residuals, and they are consequences of putting generative UI inside an *event-sourced, motion-compiled* scene rather than properties of generative UI |
| Critic / renderer-in-the-loop | **ManimAgent (arXiv:2606.30296) — Storyboarder / Coder / Renderer / text-Reviewer / VLM-Reviewer / Visual-Reviser over a dual-channel Episodic Memory Bank (M+ reference examples, M− known pitfalls); Code2Video (arXiv:2510.01174) Planner-Coder-Critic** | application to a *live interactive* scene rather than offline video frames | Moderate — **application only** |
| Replay / execution trust boundary (D23) | event-sourcing's own external-update hazard and the gateway remedy; privilege separation; dry-run/plan-apply modes; human-in-the-loop tool-call confirmation | the boundary is **rendered**, not merely internal — `provenance.mode` makes simulated-vs-actual a visible property of the scene, and consent is an animation (D25) rather than a modal | **Weak on the mechanism, Moderate on the rendered boundary** |
| Narration channel (D24) | manim-voiceover-style offline TTS↔animation alignment; speech–gesture co-generation in embodied agents; barge-in in spoken dialogue systems; SSML marks | it is **live and preemptible**: interruption is reconciled against an in-flight timeline at beat boundaries, so neither channel truncates mid-unit | **Weak on synchronization, Moderate on live preemption** |
| Renderer | FLIP, Motion `layoutId`, View Transitions | compiler drives it instead of hand-authored animations | Weak — engineering, not contribution |

Render the Renderer box dashed/shaded in the architecture figure to pre-empt the "isn't this a mashup?" objection. *(Done 2026-08-16 — see the figure in §5.1; Renderer, Narration channel and Capture all render as hatched adopted substrate.)*

**Anticipated reviewer attack:** *"isn't this just tldraw + Motion + a DOI function?"* Defence: the **unit of agent output changes** — the agent outputs intent over a salience field, and the system has **no way to express a static swap**. That constraint *is* the thesis.

Novel vs. adopted, for the figure — **and the figure now exists** (§5.1), with two states only, taking the *conservative* side wherever this section splits a case, and saying so in its own legend:
- Novel — Intent Operation Set with narrative ops · salience field as sole layout control · λ inertia term · motion-verb lexicon · content-derived pacing · **familiarity compression keyed on pattern signature (§5.6a)** · scheduling on a causal DAG · scene-graph deixis · workflow-trace-to-choreography mapper · A6 depth-free plane · display-as-solver-input · **ghost-state pre-display intent clarification with an asymmetric trigger (§12.20)** · **affinity-weighted multi-focus anchors as the agent's control surface (§12.3, graded below)** · **provenance mode as a rendered channel — simulated vs actual visible in the scene, not just in the log (§12.18, §12.21, graded below)** · **consent expressed as an animation rather than an exception to it (D25, graded below)**
- Adopted — retained-mode graphs · FLIP / shared-element rendering · Furnas DOI · **multi-focus distortion from the focus+context literature (citations unverified — check)** · two-stage semantic/physical layout · renderer-in-the-loop critique · tiered agent projection · event sourcing for session persistence · **read-only replay behind a gateway, which is event sourcing's own documented remedy for its external-update hazard, not our idea (§5.8)** · **privilege separation and human-in-the-loop confirmation of side-effecting tool calls** · **narration↔motion alignment, which is established in both video-generation agents and embodied conversational agents (§12.22)** · **component authorship in all three of its published variants — schema-native catalogs, HTML-native sandboxes, component-native registries (§5.2a)** · **sandbox containment of a generated interior, including theme tokens pushed inward and describe-only generated script rendered by the host's own components**

Grading note on multi-focus: generalizing DOI to several simultaneous foci is **not** ours and is established in visualization. The narrower claim that may hold is that the foci are *agent-addressable* and the anchor derives from the same constraint graph that drives salience, so one signal does both jobs. Grade it Moderate at best, and verify the prior art before writing.

**Grading note on D23, the replay/execution boundary — the mechanism is textbook and we should say so first.** Event sourcing's literature already names the exact hazard: a log containing calls to external systems will re-fire them on replay, and the standard remedy is to route those calls through a gateway that can be stubbed during replay. D23 *is* that remedy. Privilege separation, dry-run/plan-then-apply modes, and human-in-the-loop confirmation of side-effecting agent tool calls all point the same way. Claiming this as a contribution would be the single most embarrassing overclaim available in the paper, because a reviewer with a systems background will recognise it in one sentence.

What survives is narrower and genuinely tied to *this* system: the boundary is **perceptually available**. `provenance.mode` renders, so a user can see that a pipeline is simulated without inspecting anything — in a medium whose whole premise is that state is visible, an invisible trust boundary would be the inconsistency. And the consent gate is a **filling ring rather than a modal**, which is the only confirmation pattern that does not make consent the one place where motion stops meaning something (D25). Both are design claims about integrating a known safety mechanism into a motion-first medium, not new safety mechanisms. Grade Moderate, and frame it as *"we show what a trust boundary looks like when the interface is animation"* rather than as a security contribution.

**Grading note on D24, the narration channel — the synchronization claim is dead on arrival.** Aligning speech to animation is thoroughly prior art on at least three independent fronts: tooling that inserts waits and mid-sentence bookmarks so animation tracks narration (manim-voiceover and the video-generation agents built on it); speech–gesture co-generation in embodied conversational agents, which has synchronized utterance to motion at phrase and prosodic boundaries for decades; and SSML marks plus speech-API boundary events, which are the plumbing for doing it. Barge-in is likewise ancient in spoken dialogue systems. Do not claim beat-boundary alignment.

Two residuals are defensible. First, ours is **live and preemptible**: offline alignment gets to plan the whole timeline before rendering, whereas here an interruption arrives mid-utterance against a timeline already playing, and both channels have to be cut at a boundary that leaves neither a truncated phrase nor a half-finished motion — which makes preemption granularity a *compiler* concern rather than a playback one. Second, the **reduced-motion inversion** (§9): the explanation is authored once as beat structure and emitted into whichever channel is available, so narration carries the semantic load when motion is suppressed. That is close to WCAG's equivalent-alternative principle and should be presented as an application of it, but the specific claim — one authored structure, two interchangeable output channels, chosen by accessibility setting — is a cleaner answer than the usual "provide a text description." Grade Moderate on preemption, Weak-to-Moderate on the inversion.

**Grading note on §5.2a component authorship — say "this is engineering" first, then say what is left.** The temptation here is real, because admin's objection uncovered a genuine hole in the record and it is easy to mistake *we had this wrong* for *nobody has this right*. Nobody has it wrong. The three-way split is a published taxonomy with named systems on every branch, sandboxed containment of generated UI is standard practice with a standard threat model, and the specific move of pushing theme tokens into a sandbox and having generated script render through the host's own components is Remote DOM's design, not ours. Claiming any of it would be the second most embarrassing overclaim available in the paper, after D23.

Two residuals survive, and both are the same shape: they are what happens when you put generative UI inside *this* system rather than inside a chat transcript. First, **motion authority as the thing that defines the classes.** The cited systems place their boundary at security and expressiveness; they have no reason to ask who owns time, because none of them compiles a timeline. Here the boundary has to fall where it does or A2 acquires a hole, and the argument that it must — two authorities over motion make a static swap expressible again — is worth one paragraph in the paper. Second, **content-addressed component identity as a replay-determinism requirement.** MCP-UI addresses UI resources by URI for caching; the same addressing is *load-bearing* here for a different reason, because a log that references mutable code no longer folds to what the user saw. Grade both **Moderate at most**, present them in the design section as consequences of A2 and A3, and do not list either as a contribution. The honest framing is the one §7 already uses for D23: *this is what a known mechanism has to look like when the interface is animation.*
**Verification status of this section, as of 2026-08-23 — the blanket "unverified" warning is retired and replaced per item.** All 18 reference lines were checked by search on 2026-08-22; the ledger is [[research_prior-art-verification]], and **only the identifiers in its cleared table may be cited verbatim**.

- **Verified and safe:** Furnas · Leung & Apperley · Sarkar & Brown (**1994**, CACM 37(12):73–83 — *not* 1992) · Kim & Heer *Gemini* · Heer & Robertson · Robertson et al. 2008 · Chevalier et al. 2014 · Tversky et al. 2002 · Jiang et al. 2026 · Cassell et al. *BEAT* · Code2Video · ManimAgent · WinClick/WinSpot · RepoAgent · Molmo (**first ten authors only, then "et al."**) · Saltzer & Schroeder · Provos et al. (**2003, 12th USENIX Security — the 2002 item is a WIP talk by Provos alone**) · retained mode · Motion Canvas · AG-UI · Thesys C1 · Fowler event sourcing · WCAG 2.2.2/2.3.3 · SSML `mark` · tldraw agent kit · Co-Layout and DisCo-Layout **as systems**.
- **Still unverified and must never be filled from memory:** the **Co-Layout and DisCo-Layout author lists**. Cite the systems by arXiv ID with the author list left as a placeholder.
- **Corrected here:** LaySPA was misclassified as prior art and is the baseline (§2) · "ManimAgent RITL" was a fabricated attribution · **two distinct 2026 papers are named ManimAgent** (arXiv:2606.30296 and arXiv:2604.18364), so every reference must carry its ID · "SeeRepo" does not exist and is struck.
- **Added and verified 2026-09-02, for §5.2a:** A2UI (catalog schema, negotiation, versioning, two-phase validation) · json-render, Vercel Labs, Apache-2.0, Jan 2026 · MCP-UI, including its `ui://` addressing and the Remote DOM variant · CopilotKit OpenGenerativeUI · protoLabs' artifact plugin · Macaron UI4A. **Every one of these is a software project or vendor documentation, not a peer-reviewed paper.** Cite them the way this section already cites the tldraw agent kit, AG-UI, Thesys C1 and FLIP — by name and by what they demonstrably do — and **never attach an invented DOI, arXiv ID or venue to any of them.** UI4A's token-reduction figure carries its own source's caveat and must not be repeated without it.
- **Has no peer-reviewed source, cite as engineering practice:** FLIP (Paul Lewis, aerotwist.com, 2015 — credit the *principle* to Heer & Robertson) · plan-then-apply (`terraform plan -out` / `apply tfplan`).
- **Needs a qualification to be citable:** Vercel AI SDK RSC — development is paused per Vercel's own docs.

---

## 8. Testable claims

*(Grown 2026-08-16 from three to eight. The original three had not changed since v1.0 while the architecture added four mechanisms, so the evaluation plan was lagging the thing it was meant to evaluate — a mechanism nobody proposes to measure is a mechanism a reviewer will read as decoration.)*

**Thesis claims — these are what the paper stands or falls on.**

1. **Continuity** — choreographed motion over a retained graph improves comprehension vs. render-once GenUI. Measures: task accuracy, recall, "I could follow it." Baseline: render-once panel swap.
2. **Grounding** — scene-graph deixis beats pixel-grounding on selection accuracy and latency *by construction*. Baseline: WinSpot-style click accuracy.
3. **Layout** — salience-field + solver yields more stable, less disorienting arrangements than direct-LLM coordinates. Measures: layout stability metric, disorientation survey. Baseline: LLM emitting coordinates directly.

**Mechanism claims — each defends one subsystem, and most are ablations of our own system rather than comparisons to anyone else's.**

4. **Familiarity compression pays for itself (§5.6a, D5).** Compressed repeat motion preserves comprehension while removing the impatience that uncompressed cinematic pacing accrues. Measures: comprehension at the *n*-th exposure against the first; irritation rating across repeats; total motion time per session. Baselines: uncompressed motion at `φ = 1`, **and instant cut at `φ = 0`** — the latter is forbidden by A2 but is the only way to learn whether motion still does work at high *n*. **Stated falsification condition:** if performance at `φ_min` matches `φ = 0`, then A2 survives at repeat only as a formality and D5 is wrong to keep a floor.
5. **The asymmetric clarification trigger dominates both extremes (§12.20, D15).** Two measures that trade against each other, and the claim is about the pair, not either alone: rate of unintended destructive change, and clarification rate as a proxy for needless interruption. Baselines: **no clarification** (render and rely on A4's recoverability) and **flat-threshold clarification on every op**. The claim is that asymmetry yields fewer accidents than the first and fewer interruptions than the second — a single-number improvement here would be meaningless.
6. **A regroup reads as reframing, not as the screen lurching (§12.3).** Measures: object-tracking accuracy across a focus-set change (can the user still find the node they were watching?), disorientation rating, layout-stability metric. Baselines: **sequential single-focus switching** (the pre-v3 behaviour) and **`λ = 0`**, which isolates whether inertia is what carries the coherence or whether the anchor model does it alone. Flagged in §9 as the most likely way the multi-focus model disappoints; this claim is where that gets settled rather than argued.
7. **Narration does not cost responsiveness (§12.22, §9).** Report **time-to-first-motion-frame and time-to-first-word separately** — collapsing them hides exactly the effect in question. Baselines: voice-out off (the D16 default), and a **naive blocking implementation** that waits for synthesis before starting motion, which is what shows whether §5.6 step 4's non-blocking rule is load-bearing or merely tidy. Secondary condition: reduced-motion plus narration versus reduced-motion alone, testing §9's claim that narration can carry the semantic load motion was carrying.
8. **The trust boundary is legible (§12.18, §12.21).** After watching a pipeline run, can users say whether it was simulated or real? Measure: forced-choice identification accuracy plus confidence. Baseline: the identical scene with `provenance.mode` **not** rendered. Cheap to run, and it is the only empirical support for the one D23 residual §7 grades as Moderate — an unmeasured novelty claim is a weak novelty claim, and this one is load-bearing for the whole consent story.

**Two ordering facts worth writing down.** The mechanism claims are mostly **ablations**, which is a strength — no external system implements these, so the honest comparison is against our own system with the mechanism removed, and that also pre-empts "compared to what?" Second, **calibration precedes evaluation**: every claim above depends on constants §14 lists as unmeasured, so a mis-set `φ_min`, `λ`, or `ε_conf` would fail its claim for reasons that have nothing to do with the mechanism. The calibration study (§9) is a prerequisite in sequence, not a parallel workstream.

---

## 9. Open risks

- **Compile latency under scene churn.** Many touched nodes → diff + solve + schedule may blow the frame budget. Mitigation: incremental solve, speculative compilation. Needs measurement; most likely place the system disappoints.
- **Pacing constants are empirical.** `α`, `β`, `γ` (pacing), and the geometry and familiarity constants alongside them, have no principled prior. Needs a calibration study — which may itself be a contribution. Full enumeration in §14.
- **Motion budget vs. impatience.** Cinematic pacing delights on first view and irritates by the fifth. **Now addressed rather than open** — the familiarity model in §5.6a compresses repeat choreography (D5). Residual risk: `n₀` and `φ_min` are unmeasured, and if `φ_min` is set too low, compressed motion stops explaining and A2 survives only as a formality. Fold into the calibration study.
- **Accessibility conflict.** `prefers-reduced-motion` genuinely contradicts A2. Accessibility wins: fallback is near-instant transition plus brief positional highlight — **and, where voice-out is enabled, narration carrying the explanation the motion was carrying** (§12.22). That is a designed fallback rather than a concession, and it is a better answer than the original. Name it in the paper rather than hiding it. Native also gives no accessibility tree for free (§11), so screen-reader exposure of the scene graph is deliberate work.
- **Narration latency.** Voice-out adds synthesis time to a pipeline that already has a slow loop. Mitigated by never blocking motion on audio (§5.6 step 4), but time-to-first-*word* is a new metric that could undercut the responsiveness story. Measure it.
- **Multi-focus solve cost and stability.** Focus placement is cheap (`K_f ≤ 3`), but a focus-set change moves every anchor at once (`regroup`), which is the largest routine relayout the system performs. λ inertia fights it by design; whether the result reads as coherent reframing or as the whole screen lurching is an empirical question, and it is the most likely way the multi-focus model disappoints.

---

## 10. Corrections log

- **2026-11-30 · agent runtime ownership.** Added §5.15 to assign one SDK reasoning loop and one application effect authority.
- **2026-11-30 · v3.5 implementation clarification.** Added §5.14 for the v0.6 LLD desktop handoffs, data truth, recovery and receipt order.
- **2026-11-29 · v3.5.** Synchronized the SVG, named L2 Scene Store and specified admission, observation, recovery, correspondence and finite layout behavior in §§4–5.13. Preserved the §8 research comparisons.

Records only what changed and why. The body above always reads as current truth.

- **2026-08-12 — Critic loop reclassified as prior art.** An earlier architecture diagram implied the renderer-in-the-loop critic was ours. It is published prior art (~~ManimAgent RITL~~ — **the "RITL" attribution was fabricated; corrected 2026-08-23 to ManimAgent arXiv:2606.30296, whose real loop is Storyboarder/Coder/Renderer/text-Reviewer/VLM-Reviewer/Visual-Reviser over a dual-channel Episodic Memory Bank** — and Code2Video arXiv:2510.01174 Planner-Coder-Critic). Only its application to a live interactive scene is new. §7 now grades it "application only."
- **2026-08-12 — A6 added.** v1.0 was silent on z-ordering. admin asked whether new generations stack in front of old ones. Answer is no; depth-free content plane is now an axiom with the zone model in §6.1.
- **2026-08-12 — Viewport promoted to solver input.** v1.0 treated display size implicitly. Now formalized: quantile role thresholds, archetype selection, hard legibility floor, λ suspension on resize, diagonal-normalized travel (§6.2). Also added the rule that the agent never sees pixel dimensions.
- **2026-08-12 — Pacing formula amended.** `β·√dist` became `β·√(dist/diag)` so motion duration is viewport-independent.
- **2026-08-12 — Chrome/content split added (§12.1).** A6 alone was insufficient: an input bar and scrubber must sit above content. Resolved by declaring them chrome — not salience-bearing, not agent-addressable — so A6 constrains only the content plane.
- **2026-08-12 — Transcript-as-node decision resolved.** Previously listed as open in §6.1. Now decided (D2): the transcript is a pinned content node, `decayExempt`, occupying a rail. Open item removed from §13.
- **2026-08-12 — No content shadows.** Drop shadows would imply stacking and undercut A6. Elevation is expressed as surface brightness plus border weight; shadows are chrome-only (§12.3).
- **2026-08-12 — `subRegions` gap identified.** Sub-node deixis (marquee onto chart marks / text spans / code lines / table cells) is not supported by the §5.2 node schema. Logged in §13 as a required schema extension, not yet applied.
- **2026-08-12 — Zones abolished; §6.1 and §12 rewritten.** admin: only a bottom-centre chatbox is permanently visible, everything else free space, hidden bars only, arrangement contextual "like Tony Stark's JARVIS." Stage / periphery rails / dock were drawn furniture and are gone. Replaced by a **continuous radial gradient** (focus → field → mote → archive) with no containers or frames. Consequence worth writing up: DOI's "distance from focus" stops being a metaphor mediated by rectangles and becomes **real screen distance**, so the layout is now spatially isomorphic to the theory (§12.3). *(The gradient as written here is superseded twice over — see 2026-09-02 below; the bands are now focus → field → dormant, and the last of those is off-canvas. The isomorphism argument is what survived.)*
- **2026-08-12 — D2 reversed.** Transcript-as-pinned-rail (decided earlier the same day) is withdrawn. History now lives in a hidden side panel consolidated with the archive, since both are retrieval over the same event log (§12.9).
- **2026-08-12 — Canvas ≡ display.** admin is building a **native desktop application, not a browser app**, with the canvas coextensive with the whole screen. Viewport descriptor collapsed to a Display descriptor (§6.2); "resize" nearly extinct as an event class; D1 became a tautology. Substrate note added: native favours the architecture (retained-mode prior art is all native; FLIP transfers as a technique; idle = zero redraw). Honest cost logged — no browser charting ecosystem, so the component catalog must be built or bound.
- **2026-08-12 — Emptiness promoted to a design principle.** `packingFactor` reinterpreted as an aesthetic budget (~40–55% utilisation) rather than an overflow guard, because **sparse space is what makes motion legible**; on a packed screen travel reads as noise and the choreography argument collapses (§12.5).
- **2026-08-12 — Surface presence added as a salience channel.** Free space makes it available: peripheral nodes render bare, and a faint surface materialises only as salience rises (§12.4, channel 3).
- **2026-08-12 — Connective edges kept against the grain of the visual answer.** admin chose restrained visuals over the hybrid option that bundled connective tissue. I read that choice as governing *register*, not whether relations render, since the §5.8 workflow scenario is unshowable without visible flow. Logged as D9 and explicitly flagged as the most likely of my defaults to be wrong.
- **2026-08-12 — A6 refined.** Occlusion stays forbidden for interactive content, but translucent overlap is permitted for non-target ambient layers (edges, flow traces, field cues), which cannot make anything unreachable.
- **2026-08-15 — D9 reversed: edges are transient.** I had kept permanent connective edges against the grain of admin's restrained-visual choice, and flagged it as the default most likely to be wrong. It was. admin ratified transient edges: relations draw while being asserted (`trace`, causal `spawn`, hover) and then fade; at rest no lines are drawn. The workflow scenario is unaffected, since narration is precisely when flow is asserted. Permanent relational structure moves to angular adjacency. Consequence worth writing up: §12.7's rule that any motion is meaningful now extends to marks — **any line on screen is an active claim.** (§12.2, §12.4, §5.6 verb table)
- **2026-08-15 — D4 revised: drag owns angle, salience owns radius.** The earlier soft-constraint-plus-pin default had a real flaw — a user drops a node and the solver drifts it, which reads as disobedience. Splitting the polar coordinates by owner removes the conflict entirely: the user fixes θ, the system keeps r. Requirement 9's auto-arrangement survives on the radial axis. (§12.3, §12.16)
- **2026-08-15 — D5 revised: familiarity compression added to the compiler.** "Steppable but not skippable" stands, but the §9 impatience risk is no longer left open. Pacing gains a familiarity factor `φ(f)`, keyed on a **pattern signature rather than node ids** so that repeated narrations of structurally identical content actually match. `φ_min > 0` is load-bearing: a zero-duration transition would be the static swap the thesis claims is inexpressible. New subsection §5.6a; also a small independent contribution, since render-once prior art has no reason to model repeat exposure.
- **2026-08-15 — D12 settled: one display.** The app claims a single display; no spanning, no per-monitor field. Chosen because a field has one focus constellation and bezels inside a gradient would break the distance-from-focus mapping. Monitor switch collapses into the existing §12.15 display-change event. Removed from §13.
- **2026-08-15 — Section-numbering fix.** §5.6a was first inserted between compiler steps 3 and 4, splitting the six-stage sequence. Moved to follow step 6.
- **2026-08-15 — Geometry made genuinely multi-focus (D19).** The spec had claimed a multi-focus salience field since §5.4 and then collapsed layout onto one centroid — the field was plural, the geometry was not, and nobody had noticed the contradiction. Fixed: `F_t` is an explicit bounded focus set, each focus has a position, and each node is placed at an **affinity-weighted barycentre** of the foci it relates to, with radius measured from that anchor. `|F_t| = 1` reduces exactly to the old spec, so this is a generalization rather than a rewrite. Emergent bonus: a node related to two foci places itself between them with no rule written for it. **Cost to the novelty story:** the earlier claim that layout was spatially isomorphic to Furnas's DOI is now weaker — distance is from an anchor, not from a focus — and multi-focus distortion is established prior art I have not yet verified. §7 regraded and flagged. Also added the `regroup` motion verb, `blur` op, and `K_f` cap.
- **2026-08-15 — Persistent session model added (D20).** The old §12.10 described a cold start and then said nothing about the second launch, which is indefensible for a system whose thesis is that the scene outlives the turn. Added §5.12: **Current Field → Active Chat → Chat History → Archived Chats**, with the most recent chat restored on launch. Falls straight out of A3 — a session *is* an event log, so persistence, resume, chat-switching and time-scrub are one representation. **Naming correction:** "Archive" previously meant two different things, so the §6.1 node band was renamed **Dormant** and Archive now means only what the user explicitly removes. Restore is one grouped motion under maximum familiarity compression (D17), not a per-node replay.
- **2026-08-15 — Unfocused behaviour specified, A2 refined (D21).** Background agents continue while the app is unfocused; rendering and the fast/medium loops suspend; refocus **reconciles to current state in one compiled motion without replaying intermediates.** This required refining A2 from "every visible change" to "every **witnessed** change" — otherwise the axiom would demand animating history the user never saw. The refinement is small and load-bearing, and it is the kind of thing a reviewer would have found.
- **2026-08-15 — Pre-display intent clarification added (D22).** *(Logged as "pre-render"; term corrected 2026-08-16 — see §5.9.)* Identified gap: the deixis resolver answered *what are you pointing at* but nothing answered *what do you mean*, and the critic only checked alignment after rendering. Added `propose(ops[], confidence, alternatives[])` and a clarification path rendered as **ghost nodes** — reusing `state: ghost`, which had been in the §5.2 schema since v1.0 and was never used. The trigger is deliberately **asymmetric** rather than a flat threshold: additive intent just renders because A4 makes it recoverable, destructive or field-rearranging intent must clarify first. Framed as Gate 0 of the critic: **Gate 0 checks what was meant, Tier 2 checks what was shown.**
- **2026-08-15 — Replay separated from execution (D23).** §5.8 previously said the component "executes or replays," which concealed a serious trust ambiguity — replaying a past CI run and firing a real one are different acts, and the spec had no consent step for the second. Now two components: the **Replayer** is read-only *by construction* with no write path to any connector, and a separate **Actuator** performs real actions behind explicit confirmation. Consent reuses the ghost-node mechanism, and the commit gesture is never a bare click, never keyboard-repeatable, and **not expressible in the op set at all** — the agent can propose an action but cannot commit one, mirroring the isolation that enforces A1. Provenance gains **simulated vs actual** so a replay can never be mistaken for a live run. The flagship §12.14 demo is now explicitly labelled a replay.
- **2026-08-15 — Voice added as two separate concerns (D24).** Voice-**in** is an input modality that enters the text pipeline unchanged and can be built late; the one non-obvious point is that it *strengthens* the deixis resolver, since speech is far more deictic than typing. Voice-**out** is a synchronized presentation channel and had to be designed now: beat boundaries become audio sync points, per-beat duration becomes `max(visual, speech)`, speech length is estimated then corrected mid-flight, motion never blocks on synthesis, and audio preempts at **phrase** granularity while visuals preempt per frame. Two interactions caught in the same pass: familiarity compression must not compress below speech duration, and narration gives the reduced-motion accessibility path a real answer instead of a concession.
- **2026-08-15 — Terminology collision cleared: "ghost".** A6 had reserved z-order for transients including "drag ghosts" while `state: ghost` now means an uncommitted proposal — two unrelated senses of one word, in a spec where the first is an explicit overlay and the second is depth-free content. The transient is now a **drag preview**; `ghost` means only *this has not happened yet*. Also pinned down that ghosts, being content nodes, obey A6: they take free space in the chatbox exclusion region and occlude nothing, which is what makes "no modal dialog, ever" affordable rather than merely aspirational.
- **2026-08-16 — Four internal contradictions found by admin and fixed.** All four were the same failure mode: a mechanism was defined in one section and *used* in another, and only the usage got updated. (i) **`focus(id)` semantics.** §5.4 defined it additive-with-eviction while §12.16 and D13 both had plain click setting a *sole* focus — clear-then-set, a different operation. D13 was already settled, so the op set was the thing out of step: `focus(id)` now means sole focus, `focus(id, add)` adds with eviction, `blur(*)` clears. Forced a genuinely useful consequence out into the open — **user gestures must emit ops**, because A3 makes the scene `fold(IntentOp[])` and a click that mutated `F_t` outside the log would make time-scrub diverge from what the user saw. Ops are now author-tagged `agent | user | system`, which also stops Tier 2 second-guessing a focus the user set by hand. (ii) **Ghost selection.** §12.16 had one row committing "that interpretation or action," citing §12.20 *and* §12.21, two rows above the rule "it is never a bare click." Split into three rows: selecting a clarification ghost commits, clicking an action ghost only focuses it, the confirm affordance fires it. (iii) **Node `state` enum vs band model.** §6.1 assigned Dormant the state "in event log," which was not one of the four enum values, and `frozen` appeared exactly once in 750 lines — dead vocabulary. Added `dormant` (where `destroy`'s salience floor lands, making A4 recoverability concrete) and gave `frozen` its real home: the **time-scrub state**, read-only so a click cannot fork the log from the middle — a case the spec had never answered despite time-scrub being first-class since v1.0. §5.2 now carries a state→band table so the two cannot drift again. (iv) **`dim(id)` removed.** The only op naming an appearance rather than a semantic state; since §6.1 makes appearance a pure function of salience it either duplicated `demote` or reached past the field to set looks directly, which A1 forbids. Nothing referenced it.
- **2026-08-16 — Notation collisions fixed and §14 added.** admin found four, all of which would have hit the calibration study rather than the prose. **`γ` was two independent constants** — the area exponent in `â(s) ∝ s^γ` and the dwell coefficient in the pacing formula — while §13 listed "α, β, γ (pacing)" as one unknown, so the study as scoped could not have separated them; the area exponent is now **`ζ`**. **`α` was likewise doubled** across the pacing coefficient and the per-node affinity `α_ik`; affinity is now **`η_ik`**. **`K` vs `K_f`:** §5.4 called `K_f` "display-derived (§6.2)" but §6.2 only ever derived band capacity, so the focus cap was grounded by assertion; capacity is renamed **`K_band`** and `K_f = clamp(2, ⌊K_band/3⌋+1, 3)` now actually derives the 2-on-laptop / 3-on-large-panel that D13 had asserted by hand. **`δ` → `ε_conf`**, since a threshold should not wear a delta symbol next to `Δ` and `ΔI`, which both genuinely mean "change in". Separately, **the affinity temperature was a budgeted constant with no formula** — §12.3 promised "a temperature on `α`" in prose and §13 listed it as an unmeasured parameter, but no equation existed anywhere; it is now `T = exp(−ḡ_F/g_T)`, which sharpens affinity toward winner-take-most as the foci separate, reduces to `T = 1` at `|F_t| = 1` (preserving the strict-generalization claim) and also at converging foci, so it only intervenes in the case that actually fails. **§14 Notation added** as the structural guard: every symbol in every formula now has exactly one row, so reuse becomes visibly wrong rather than silently wrong.
- **2026-08-16 — Four underspecifications closed, all found by admin in a third pass.** These were harder to see than the contradictions because each half read fine alone. (i) **The commit gesture was defined only negatively** — three rules said what it isn't and nothing said what it is, for the one interaction in the spec that gates real-world side effects. Now a **press-and-hold with a filling ring**, `t_hold ≈ 600 ms`, release cancels (D25). Chosen because it satisfies all three prohibitions *structurally* rather than by rule, and because the hold is itself an animation, so consent stays inside the system's grammar and A2 remains universal instead of acquiring its one exception. Rejected alternatives logged with reasons: drag-to-target collides with D4, a typed phrase routes consent through the agent's own channel, and arm-then-confirm is exactly the two-click pattern muscle memory defeats. (ii) **"No replay of what happened while you were away" (§12.17) vs. the append-only log (A3).** Reconciled by distinguishing *automatic* from *deliberate*: the away period stays fully in the log and remains foldable-to by manual scrub; what is forbidden is unrequested replay. Generalized into a stated rule — **motion the user did not ask for is budgeted and compressed; motion they asked for is not.** (iii) **D4's "hold the angle" never said relative to what**, which was harmless under one focus and ambiguous the moment `F_t` became plural. Settled: θ is a **screen-absolute bearing measured from the node's own anchor**, so a regroup translates a locked node with its anchor but never rotates it around it, and a locked node still rides its anchor when affinity changes because drag owns the angle and not the position. Cost named honestly: a locked node's angular-adjacency signal weakens under a large reframe, and screen stability was judged worth more. (iv) **"Pre-render" vs. Tier 2 needing "a rendered frame."** Rasterizing and compositing are different acts: Tier 2 inspects an **off-screen rasterization of the settled end state**, so every gate precedes *presentation* while only Tier 2 requires *rasterization*. Two consequences written down rather than left implicit — Tier 2 judges the end state and not mid-motion frames, since a transition looks wrong in the middle by design; and the off-screen raster is a real slow-loop cost, affordable only because Tier 2 is the rare path. Term corrected at all four sites.
- **2026-08-16 — Three completeness gaps closed, also admin's.** (i) **Provenance was load-bearing in prose and absent from the schema** — §12.18 required a measured/derived/model-asserted marker and §12.21 required simulated-vs-actual, while §5.2's `provenance` struct carried neither. Added `category` and `mode`. **This is structurally the same bug as the `subRegions` gap the log already caught once**, and worse for having gone unlogged, since it underwrites the entire consent and trust story. Worth naming the pattern: *a field required by two sections and defined by none.* (ii) **§7's novelty ladder had not been updated for D23 or D24.** Both now graded, and both graded *down*: the replay/execution boundary is event sourcing's own documented remedy for its own documented hazard, and narration↔motion alignment is prior art on three independent fronts. What survives is narrower and honest — that the trust boundary is *rendered* rather than merely internal, and that preemption at beat granularity is a compiler concern when the timeline is already playing. Also added a blanket warning that every attribution in §7 is from memory, including the ones deflating our own claims. (iii) **§8 had three claims, unchanged since v1.0, against four newer mechanisms.** Grown to eight, split into thesis claims and mechanism claims, each with a measure *and* a baseline. Two things fell out of doing it properly: most mechanism claims are **ablations of our own system**, which is a strength rather than a gap, and **calibration must precede evaluation**, because a mis-set constant would fail a claim for reasons unrelated to the mechanism it was meant to test. D5 also acquired an explicit falsification condition.

- **2026-08-16 — Layer stack redrawn; three record bugs fell out of drawing it.** admin asked for a properly designed L1–L6 figure because the ASCII "is not clearly depicted." Drawing it forced three fixes the prose had survived without. (i) **L3 was in the vertical chain and does not belong there.** The old ASCII stacked L3 between L4 and L2, which any reader would take to mean the render path flows *through* the agent — the exact opposite of the isolation claim stated two lines below it. The agent now sits **beside** the path in both the figure and the ASCII, and the numbering gap is annotated rather than hidden, because a reader who notices "why does it skip L3?" has already understood the architecture. (ii) **L1's contents were incomplete in a way that hid the strongest novel component.** §5.1 listed only connectors, normalizers and the process-model extractor, omitting both the **Replayer** — D23's entire subject — and the **Trace→Scene mapper**, which §5.7 calls the piece with no real prior art and §7 lists among the novel contributions. A component defined in §5.7 and §5.8 was missing from the layer that hosts it; the same define-vs-use failure as the rest of this log, one level up. (iii) **My own figure headline asserted a tally and got it wrong** — "five typed contracts" against seven labelled edges, one day after §14 logged that a count is the one claim a table cannot protect. Replaced with a structural statement instead of a number. The lesson survives a second demonstration: *prefer enumerating to counting, and treat any bare numeral in a heading as a defect until checked.* Two items the figure surfaced but did not resolve are now open in §13: §7 never grades portal nodes, and the figure's two-state legend deliberately renders `multi-focus anchors` as adopted where §7 splits the case.

- **2026-08-23 — Verification folded in; five claims re-graded down and one attribution deleted (closes WBS 2.4's reopening).** The 2026-08-22 citation pass (2.3) ran *after* novelty grading (2.4) and overturned enough to force 2.4 open again. Five claims came down: **multi-focus Moderate → Weak** (lens techniques already do several foci; ViSizer already reallocates area by importance, close to `â(s) ∝ s^ζ`; only *decaying, agent-declared* foci survive); **the compiler's nearest prior art is Gemini, not Manim tooling**, which moves it from Strongest to Strong and changes who the argument is with — its opening is Gemini's own stated inability to express low-level per-component timing; **the conflict-resolution stage is BEAT's, from 2001**, now credited inside §5.6 stage 4 rather than presented as ours; **bounded agent projection Moderate → Weak**, because the tldraw agent kit already ships screenshot + structured shapes + off-viewport cluster summaries + `schedule()`/`interrupt()`/critique mode — what it does not do is compile motion, and that is the claim that survives; and **Co-Layout is counter-evidence to the two-stage split**, claiming joint optimization beats two-stage pipelines, so the split must now be defended on interruptibility and motion-compilability rather than on layout quality. One attribution was **fabricated**: "ManimAgent RITL" — the real mechanism is Storyboarder/Coder/Renderer/dual-Reviewer/Visual-Reviser over an Episodic Memory Bank. "SeeRepo" does not exist. **LaySPA was on the wrong side of the argument entirely** — it emits coordinates directly, so it is A1's baseline, and citing it as prior art for a solver layer would have handed a reviewer the paper's own counterexample. Also hardened: A2 vs WCAG is **conjunctive** and lands at **2.2.2 Level A**, not 2.3.3 AAA, so reduced-motion wins outright; and the blanket "all attributions unverified" caveat in §7 is replaced by per-item status, because a blanket caveat is indistinguishable from not having checked. Lesson: **verification must precede grading**, which is the plan's own ordering and was inverted in practice.
- **2026-08-23 — §4 Naming closed.** The Review-1 report's title settles both the concept name (Living Scene) and the title pattern. One collision left open: Living Scene now names the system *and* layer L2; rename the layer.
- **2026-09-02 — Component authorship named; `type` became `ComponentRef`; L3′ added (§5.2a).** admin's objection: design, colour, transitions, effects and network connections cannot come out of an enum, so *something* must generate component code, and the record had misrepresented nodes as having only a shape or container type. The objection was correct and the hole was real — §5.2 listed seven kinds, §5.3 gave the agent no appearance vocabulary, and between them sat an unexamined assumption that every renderable thing already existed. Four things changed. (i) **Three authorship classes** replace the old catalog-or-portal binary: catalog node, **registered generated component**, portal — separated not by whether code is involved but by **what the interior may own**, with `motion` on the never-owned side for the first two. Search on the same day found the three-way split is a published taxonomy (schema-native / HTML-native / component-native) with named systems on every branch, so §7 grades it **Weak — engineering** and the anti-overclaim note says so before saying anything else. (ii) **`type : enum` became `component : ComponentRef{kind, componentId, version, hash}`.** The hash is load-bearing, not bookkeeping: A3 makes the scene a fold of the log, so an op referencing mutable component code no longer folds to what the user saw, and time-scrub, undo and restore would have degraded silently rather than failing. Same class of hazard as event sourcing's external-update problem, and the same shape of remedy. (iii) **A generating role, L3′, sits off the interaction path** with its own boundary, because authoring code and running per turn are different clocks and different trust levels; L3's op set only ever *references* a registered component by id, so "the agent writes only IntentOps" survives intact. (iv) **No ambient network in any interior** — admin's mention of "http or other connections" is what exposed this. An interior with its own connection bypasses both §12.21's consent gate and §5.8's Replayer, and the Replayer's read-only claim is a claim about the *absence of a write path*; a portal issuing a request would falsify it. Data reaches interiors only via DataRef; side effects only via the Actuator. What did **not** change, and had to not change: the agent still cannot author the appearance of a catalog-node *instance*, because §6.1 makes appearance a pure function of salience/LOD/kind/theme — admitting per-instance appearance would re-open the door `dim(id)` was deleted through, and would take claim 3, the motion-verb semantics and familiarity compression with it. One decision left open as **D26** (registered versus generated-per-turn), and one debt incurred: the architecture figure is now behind the text again.
- **2026-09-02 — The Mote band was described but never bounded in time; three demotion causes were conflated; pin was half-specified (§6.1, §6.2, §12.2, §12.8, §12.16).** admin asked why a component would shrink to a point and simply stay there, and answered his own question correctly — it should not. **The premise was wrong about the record's mechanics and the record was at fault for permitting the reading.** Salience decays with no floor, so a node that becomes a mote by decay keeps decaying and reaches `dormant` on its own; the mote band is the tail of a decay curve, not a resting state. That was implicit in §5.4 and contradicted by every §12 walkthrough, which drew motes as static furniture — and an implicit mechanism is one that gets built as furniture. Now stated. The fixes followed from separating causes that had all been called "demotion": **decay → mote then dormant** (the mote earns its space by being one click from the thing you were just looking at, and this is the *only* cause that produces a mote, which is what makes the band uniformly transient), **field capacity, `K_band` exceeded → `dormant` directly** (a dot that exists only because the screen is full *is* the crowding objection, and a display-displaced mote would have no decay clock on it — the standing dot farm again by another route), **mote capacity, `K_mote` exceeded → `dormant` directly** (D3, a bound that applies *inside* the band), and **explicit dismissal → `dormant` immediately, never a mote** (D27 — residue after "not this" reads as the system arguing). Two gaps closed alongside: **the mote band had no legibility floor** while the field band's was hard, so `minMoteArea` and `K_mote` were added to §6.2 and D3's bound became derived rather than asserted — and the knock-on is that §12.8's "dot + short label" makes a mote a *chip*, whose larger footprint the §12.2 sketch understates, which is itself part of why the band read as somewhere things accumulate. And **pin held radius but not area**, so a pinned node could hold its distance and shrink anyway — a small node next to the focus, the pin visibly half-working. Pin now **floors the LOD tier**, which is the honest reading of "don't change the size unless I want it": the user gets a legibility guarantee, not a geometry, so A1 is not breached from the user's side either. The band's survival is left **falsifiable rather than argued** — if a legible label costs so much margin that `K_mote` falls to one or two, Focus / Field / Dormant is the better model, and `minMoteArea` decides it.
- **2026-09-02 (same day, second pass) — the two changes above were audited and had propagated incompletely; one of them created a new contradiction.** Worth logging as its own entry rather than folding into the two above, because the failure mode is the interesting part: **a change written at its definition site does not reach the sections that merely *use* it**, which is the same failure §10 already records four times (§5.4/§12.16 `focus(id)`, `provenance` defined nowhere, the `state` enum versus the band model, and the notation collisions). Writing a section is not propagating it. What was found:
  - **The verb table in §5.6 still stated the old model as a rule**, not as an implication: `exit → contract to a margin mote, then dormant`, read as *"parked, retrievable."* "Parked" is the exact word §6.1 had just been written to kill, and the row routed *every* exit through a mote, contradicting both capacity rows and D27. Split into exit-by-decay and exit-by-dismissal-or-capacity.
  - **`K_band` and `K_mote` had been collapsed into one capacity row and tagged (D3)**, which governs only the `K_mote` bound. Two different limits, one row, one decision number. Now separate rows, and §6.1's cause table grew from three to four.
  - **§6.2 still said the layout violation "contracts the lowest-salience ones into motes"** and **§12.15 still said "motes expand back into legible field nodes"** on a larger display — both making capacity a producer of motes and treating the band as a standing population. Corrected to `dormant` in both places.
  - **A genuinely new contradiction, created by this day's own edit:** making motes transient means a mote departs **during idle, with no user input**, while §11 and §12.7 promise the scene "settles completely still" at zero redraw. Not a wording slip. Resolved in §6.1 by redefining idle as a state the scene **reaches** rather than one it enters when input stops — bounded by `K_mote` pending crossings and by `τ`, batched under §12.17's existing rule for unrequested motion, and now instrumented as *time from last input to zero redraw* rather than asserted. The tempting patch — freeze decay while idle — is rejected explicitly, because it would make a node's lifetime depend on activity elsewhere and would restore the parking space.
  - **Four count claims were wrong**, including one this day introduced: §13 said §14 "separates three kinds" and listed four while §14 now enumerates five, which is §14's own closing lesson being broken by the section that cites it; the opening status line said "three audits" over four subjects; §5.1 said "§7's five grades" when §7 has carried three labels since "Strongest" was retired; and §13 called the `R`/`R_max` clash "a third instance" when §10 logs five priors. All four are now enumerations. **The lesson is now demonstrated rather than merely stated:** every count in this document has been wrong at least once, and the ones written *by* the section that warns against counting were not exempt.
  - **Two WBS numbers were written wearing the § sigil** (`§3.2`, `§3.4`), which in this document means a record section — §3 is Design axioms and has no subsections. Both now read *WBS*.
  - **Two technologies were named as definitional with no alternative anywhere: FLIP and the R-tree.** Neither is a stack commitment, so neither breaks the tech-agnostic constraint, but both read as settled. FLIP now carries an explicit disclosure in §5.6 naming what it is good for, what it is bad at (**non-affine change** — `morph` and `trace` are not FLIP and are under-specified *because* the FLIP framing made them look like edge cases), and the condition under which the output format itself has to change. The spatial index is now "e.g.".
  - Six sections still called the node's kind its `type`. Cosmetic, and fixed, but it is the same propagation failure in its cheapest form.
- **2026-09-02 (same day, third pass) — admin abolished the Mote band and ratified D26. Four bands became three (D28); a whole band was specified, strengthened and deleted inside one day.** This entry is written at the length it is because the *sequence* is the lesson, not the outcome.

  **What admin ruled.** He asked why a component would contract to a point and stay in the display, said that was not what he meant, and — when the question was put back to him with three options — **authored a fourth**: demoted nodes stay fully retained, addressable and recoverable, but hold **no permanent screen space**; they contract out of the active scene into `dormant`, are **temporarily surfaced** through the existing retrieval mechanism when wanted, and return to the field by ordinary choreography. A4 is kept in the log rather than on the canvas.

  **Why it is right, and not merely accepted.** A margin dot is the worst of the two things it sits between: too small to read, and permanent, so it accumulates — a second interface competing with the field for the same attention, paid for out of the emptiness §12.5 spends deliberately. The continuity objection I had raised against deleting the band is answered by admin's own wording: nodes **contract out** rather than winking out, and `contract` is already in the verb lexicon, so departure stays compiled motion and A2 is untouched. The discontinuity does not vanish, it **moves** — from the visual gradient to the interaction cost — and that is the right trade, because the visual gradient is what A2 and claim 1 depend on and the interaction cost is what §12.9 can be built to absorb.

  **The two costs, recorded rather than buried.** §12.9 is now the *only* path back for everything that leaves, so its quality is load-bearing rather than a fallback: ordered by salience × recency, keyboard-reachable, latency instrumented, and tested on a laptop where `K_band` ≈ 3 means **capacity pressure rather than disinterest** is what sends mid-relevance content off-canvas. And the model **diverges from the fisheye/DOI ancestry §7 cites**, which compresses the periphery instead of clipping it. That divergence is defensible only because of something those systems did not have — a retained addressable log — so it must be presented as a consequence of the log, never as an improvement on fisheye.

  **What it cost inside the document, which is the part worth learning from.** `collapsed` left the state enum (dead vocabulary the moment its band went, exactly like `frozen` before it and `dim(id)` when it went); `minMoteArea`, `marginBudget` and `K_mote` left §6.2; the `K_mote` row left §14 and the K-family note went back to two members; the mote LOD tier left §12.8, so components declare two tiers and **pin-floors-the-LOD-tier keeps working unchanged**; the §12.2 sketch lost both `○ mote` glyphs and gained a node drawn mid-`contract`; §5.6's exit rows collapsed back into one; §12.16 lost "click a mote"; **D3 is void, D27 is absorbed, D28 is new.** And **the idle-versus-decay collision survived the deletion completely intact** — decay still crosses a threshold with no user input — so its resolution was re-anchored from mote→dormant onto field→dormant and rebound from `K_mote` onto the field population. A contradiction that outlives the mechanism it was found in was a contradiction about something more fundamental than that mechanism.

  **Three lessons, and the third is the uncomfortable one.** (i) **A measurement is not a way to avoid a decision.** §6.1 had left the band's survival to `minMoteArea`, calling it the one number that could delete a section of the spec — and it read as rigour. It was deferral: admin settled it by design in one message. A register row that exists to end an argument means the argument is unfinished. (ii) **Deriving a bound is not evidence that the bounded thing should exist.** D3 was *strengthened* that morning — its bound derived from `marginBudget / minMoteArea` instead of asserted — and voided that afternoon. Rigour applied to a mechanism cannot tell you whether to have the mechanism. (iii) **The propagation surface of a deletion is larger than that of an addition**, because an addition is cited by the sections that wanted it while a deletion must be chased through every section that merely mentioned it. The removal list above was assembled by grepping for four identifiers *before* editing anything, which is the only reason it is complete — and per the standing rule from the second pass, a grep of the use sites is part of the edit, not a check afterwards.

  **D26 is settled: register.** A generated component is content-addressed, versioned, and declares its prop schema, its LOD tiers and its `subRegions`, then is referenced by id like any catalog component. **This makes L3′ a build-time role and unblocks WBS 3.2 and 3.4**, both of which were waiting on it to commit a node schema and a component contract. It also preserves three mechanisms that per-turn generation would have broken: `φ(f)` can fire because a pattern signature can repeat, A3's fold stays reproducible, and generation is not forced into the 1–3 s slow loop with Tier 1 still to run. The figure debt narrows accordingly — the L3′ box is confirmed, so only the unratified L2 rename still stands between the figure and a single clean regeneration.

---

## 11. Substrate and implementation risks (native)


*(Added 2026-08-12 once the target became a native desktop app rather than a browser app. Kept tech-agnostic — no framework is chosen.)*

**Where native helps.** A GPU-composited retained scene graph is the natural home for L2, and every retained-mode ancestor (PHIGS, WPF, SceneKit) is native rather than web. FLIP transfers unchanged because it is a technique, not an API — measure old bounds, measure new bounds, animate the transform delta. Idle costs zero redraw **once the scene has settled** (§12.7, qualified 2026-09-02 — pending decay departures play out first, within a bound set by the field population and `τ`), which matters on a desktop in a way it never does in a tab. Full-screen ownership also means no competing window chrome, so §12.1's near-empty chrome inventory is actually achievable.

**Where native costs.**

- **Component catalog.** The browser would have supplied mature charting, table, code-highlighting, and media components. Native means each node kind in §5.2 must be built or bound. This is the single largest implementation cost and it is not research work. Strategy undecided (§13). **§5.2a changes the shape of this cost without removing it** *(2026-09-02)*: because a generated component is registered against the same catalog contract as a hand-built one, generation can extend the catalog after the prototype ships instead of the catalog having to be complete before it does. That converts an up-front blocker into an ongoing cost — which is the difference between "we must build twenty components" and "we must build the contract plus whatever §12.14's demo needs." It does not make the contract cheap; declaring three LOD tiers, `subRegions`, and a prop schema per component is the real work, and it is now paid once at the contract rather than once per component.
- **Text at multiple LODs.** §12.8 requires legible text across focus and field scales with cross-fading between them. Native text rendering at small sizes and mid-transform needs care that CSS would have handled. **The field tier is the binding case** — `minLegibleArea` (§6.2) is a hard constraint, and a node that cannot hold legible text at field size leaves the canvas rather than shrinking further (§6.1), so this is where the LOD stack either holds or the field capacity `K_band` collapses to a number too small to be an interface.
- **Portal nodes.** §5.2a's sandboxed open-ended interiors were easy in a browser (an iframe with `allow-scripts` and no same-origin, which is what the published systems all do). Native needs a different isolation story — an embedded surface, a subprocess, or dropping open-ended generation in favour of the catalog plus registered generated components only. **Two requirements are non-negotiable whichever way this goes** *(2026-09-02, §5.2a)*: the interior gets **no network capability**, and the isolation must be structural rather than policy, because the Replayer's read-only claim is a claim about the absence of a write path. A subprocess with its own socket would falsify it silently. Note also that the browser's easy answer was easy partly because iframes are *already* a same-origin-free sandbox; native has to build the equivalent, and "we ran it in a subprocess" is not the equivalent unless the subprocess is also network-denied.
- **Accessibility plumbing.** No DOM means no free accessibility tree. Screen-reader exposure of the scene graph has to be built deliberately — and given A2, the reduced-motion path in §9 is not optional.

None of these are blockers. All of them are the difference between a demo and a system, and they should be scoped honestly before the prototype starts.

---

## 12. UI specification — desktop behaviour

*(Rewritten 2026-08-12 after admin's no-persistent-chrome / JARVIS instruction. Numbered for correction by reference. Supersedes the zone-based v1 spec entirely.)*

**12.1 Chrome inventory — deliberately almost empty.** Only *one* element is permanently visible: the chatbox, bottom-centre. Everything else that is not a scene node is hidden until summoned.

| Chrome | Visibility | Contents |
|---|---|---|
| **Chatbox** | always, bottom-centre | input; agent state as a breathing glow in its rim |
| **Top edge bar** | hidden; edge-hover 350 ms or hotkey | window/system controls, settings, data-source connections, display selection |
| **Side panel** | hidden; edge-hover 350 ms or hotkey | Chat History · dormant nodes · Archived Chats (§12.9) |
| **Time-scrub** | hidden; hotkey | event-log position |
| Transients | as needed | tooltips, drag previews |

Discriminating rule unchanged: **if the agent can address it, it is content; if only the user drives it, it is chrome.** The agent cannot emit ops against chrome.

Two hard requirements on revealed chrome: it **overlays translucently** (field dims ~15%) and it **must not trigger a re-solve**. Rearranging the whole scene because a transient panel appeared would be churn for nothing.

The chatbox is chrome, but the solver treats its footprint as a **soft exclusion region**, so content never settles underneath it. Chrome that content politely avoids, rather than chrome that covers content.

**12.2 No zones — a continuous multi-focus field.** There is no stage, no rail, no dock, no frame, no container. Nodes are objects in open space. Structure comes from three things only: **distance from the anchor a node's relationships give it** (§12.3), size, and **angular adjacency**. Connective edges also exist but are **transient** (D9, §12.4) — at rest the field draws no lines at all.

The sketch below shows two active foci mid-narration, which is why an edge is visible:

```
┌────────────────────────────────────────────────────────────────┐
│                                                                │
│                                                                │
│      ╭──────────────╮                                          │
│      │              │              ╭────────────╮              │
│      │   focus  A   │              │  focus  B  │              │
│      │      ●       │              │      ●     │              │
│      ╰──────┬───────╯              ╰──────┬─────╯              │
│             │                             │                    │
│             ╰────── node S ───────────────╯                    │
│              (related to both — sits between them)             │
│   node C                                        node D  ⇢      │
│   (bare, low salience)                    (contracting out)    │
│                     ▸ ask or point…                            │
└────────────────────────────────────────────────────────────────┘
```

Node S is the property worth noticing: nothing placed it in the middle. It is related to both foci, so its affinity-weighted anchor lands between them.

**The margins are empty, and that is the point** *(sketch corrected 2026-09-02)*. Earlier versions of this sketch drew two `○ mote` glyphs out at the edges, and that drawing did real damage: it made the margin look like somewhere content lives, so every reader — including whoever would have built it — inferred a standing population of dots. §6.1 has no band there. Node D is drawn **mid-`contract`**, on its way off the canvas, which is the only thing that ever appears in the outer margin and only for the length of one motion. What remains at rest is emptiness, and §12.5 spends it deliberately.

The focus constellation as a whole is biased **above** geometric centre (≈0.44·h, D10) — partly because the chatbox occupies the lower edge, partly because gaze rests above centre.

**12.3 Salience → geometry, multi-focus (revised 2026-08-15).** The earlier spec claimed a multi-focus salience field and then collapsed geometry onto a single centroid — the field was plural, the layout was not. That inconsistency is now fixed: **every focus in `F_t` has its own position, and a node is placed relative to all foci it is related to.**

```
focus placement   c_k  mutually repelling, maximally separated within the display;
                       strongest ω_k nearest the D10 sweet spot;
                       the constellation is inertial — a new focus takes free
                       space rather than re-arranging the existing foci

node affinity     η_ik = exp( −g(i,k) / (σ_g · T) )
                       g = geodesic distance in the constraint graph — the same
                       quantity R(x,F_t) already uses in §5.4, not a new signal
                       σ_g = affinity length scale (how far relevance reaches)

affinity temp     T    = max(T_min, exp( −ḡ_F / g_T ))       ḡ_F = mean pairwise geodesic
                       separation of the foci in F_t;  ḡ_F = 0 when |F_t| = 1
                       g_T = affinity temperature scale

node anchor       p̂ᵢ  = Σ_k ω_k·η_ik·c_k / Σ_k ω_k·η_ik     affinity-weighted barycentre

node radius       rᵢ  = R_max · (1 − sᵢ)^ρ     measured from p̂ᵢ, not a global centre
node area         aᵢ  = â(sᵢ) ∝ sᵢ^ζ
node angle        θᵢ  from relational constraints — bound nodes adjacent in angle,
                       unrelated nodes spread; a user drag overrides and holds θ (D4)
                       θ is a screen-absolute bearing taken from p̂ᵢ — a regroup
                       translates a locked node with its anchor, never rotates it
```

Three properties make this worth the added complexity.

**It is a strict generalization, not a replacement.** At `|F_t| = 1` the barycentre *is* that single focus and every formula reduces exactly to the previous single-centroid spec. Nothing already written becomes wrong; it becomes the degenerate case.

**Shared relevance places itself.** A node strongly related to two foci lands *between* them, which is semantically correct — a shared dependency belongs to both — and no rule had to be written to produce it. Emergent placement out of a signal that already existed is the same move the salience field makes with attention decay.

**Honest failure mode, and the temperature that answers it.** The barycentre of two *distant* foci is a location where nothing really belongs: a node tied evenly to both sits far from each and reads as orphaned. The mitigation is the temperature `T` above, and it was previously named in prose without ever being written down *(fixed 2026-08-16 — it was a budgeted constant with no formula)*.

`T` shrinks as the foci separate, which divides the affinity exponent by a smaller number and therefore **sharpens the distribution toward winner-take-most.** So a node with evenly-split affinity resolves toward its stronger focus rather than drifting into the empty middle, and the more separated the foci are, the harder it resolves. Two boundary cases matter and both come out right: at `|F_t| = 1` we set `ḡ_F = 0`, so `T = 1` and the whole thing reduces to the plain exponential — which is what keeps the strict-generalization claim below true. And as foci converge, `T → 1` too, because a barycentre between two *nearby* foci is a perfectly sensible place to be and needs no sharpening. The temperature only intervenes in the case that actually fails. `g_T` is one more unmeasured constant (§9).

Radius and angle are **attractors, not hard constraints.** Radius, area, non-overlap, legibility floor and the packing budget are jointly over-constrained, so stage B trades them off. Being explicit about this is more honest than pretending the radial map is exact.

**D4 splits the two coordinates by owner (settled 2026-08-15).** Dragging a node sets its angle and keeps it there; radius stays salience-driven. The user decides *where around the field* a thing lives; the system decides *how prominent* it is. This is why drag no longer needs to feel disobedient — the axis you grabbed is the axis you keep — while requirement 9's automatic arrangement survives untouched on the radial axis. It also removes the D4 risk as originally written: there is no longer a case where the user drops a node and watches it wander off.

**θ is a screen-absolute bearing, measured from the node's own anchor** *(settled 2026-08-16; multi-focus made this ambiguous and neither §12.3 nor the D4 entry said which reading held)*. The locked quantity is the compass direction on the display — "up-left of its focus" — not an offset within a rotating local frame. Two consequences follow, and they are the whole point of choosing this reading:

- A **regroup translates a drag-locked node with its anchor but never spins it around it.** If `p̂ᵢ` moves because the focus set changed, the node rides along and keeps pointing up-left. The alternative reading — θ relative to a local frame that rotates with the constellation — would swing a node the user deliberately placed to the top-left down to the bottom-right without the user touching anything, which is the disobedience D4 exists to prevent.
- A drag-locked node **still rides its anchor if its affinity changes**, because drag owns the *angle*, not the *position*. Locking screen position outright would fight the packing budget and the legibility floor, and would let a stale user gesture strand a node on top of new content. The lock is one degree of freedom, deliberately.

The cost is honest and worth naming: under a large reframe, a locked node's *neighbours* change even though its bearing does not, so the angular-adjacency signal (§12.4) weakens for that node. Screen stability was judged the more valuable of the two, since the user asserted the bearing explicitly and the adjacency only ever encoded an inference.

**Where the theory now stands — restated more carefully.** Furnas's DOI is *importance minus distance from focus*. Abolishing zones (§10) made that distance literal screen distance rather than a metaphor mediated by rectangles, which was a real tightening. Going multi-focus keeps it literal but changes the referent: distance is now measured from an **affinity-weighted anchor** rather than from a single focus. That is a multi-focus generalization of DOI, not a direct realisation of it — weaker as a soundbite, truer as a claim. **Caution for the paper: multi-focus distortion is established in the focus+context literature and I have not verified specific citations. Check before claiming the generalization itself.** What is plausibly ours is narrower: the foci are the *agent's* addressable control surface, and the anchor derives from the same constraint graph that already drives salience.

**12.4 Salience visual encoding**, in order of strength:

1. **Area** — `â(s) ∝ s^ζ`
2. **Radius** — distance from its anchor (§12.3)
3. **Surface presence** — *new channel, enabled by free space.* Peripheral nodes are **content-only**: a chart or paragraph floating bare with no card behind it. A faint surface materialises only as salience rises. Fewer boxes, more open screen.
4. **Saturation** — desaturates outward toward the base tint
5. **Contrast / sharpness** — text and strokes soften as salience drops
6. **Border weight** — hairline at low salience, defined at focus

**No drop shadows on content** — shadows imply stacking and undercut A6. Elevation is surface brightness plus border. Shadows are chrome-only. Base palette low-chroma so colour carries *data* meaning.

**Connective edges are functional but transient — D9 settled 2026-08-15.** Relations render only *while being asserted*: during `trace` narration, during a `spawn` that carries a `cause`, and on hover of either endpoint. Then they fade out. At rest, no edges are drawn.

**This reverses my own default, and the reversal is the better answer.** I had argued edges must be permanent because the §5.8 workflow scenario is unshowable without visible flow. But a settled scene with every relation drawn is a node-graph diagram — precisely the wireframe register §12.6 rejects. Transient edges keep the workflow demo fully intact, since narration is exactly when flow is being asserted, and they extend §12.7's discipline from motion to marks: **any line on screen means something is being claimed right now.** Permanent relational structure is instead carried by angular adjacency (§12.3) — a weaker signal, but a continuous one that costs no ink.

**12.5 Emptiness is load-bearing.** Target ≈40–55% area utilisation. `packingFactor` stops being an overflow guard and becomes an aesthetic budget. This is not only about feeling spacious: **sparse space is what makes motion legible.** On a packed screen, travel reads as noise and the entire choreography argument collapses. State as a design principle, not a preference.

**12.6 Visual register — decided.** Behaviour only, restrained visuals (admin, 2026-08-12). Take JARVIS's arrange / move / dismiss / push-aside *behaviour*; reject the sci-fi costume. Entry stays `materialize` (scale + fade from cause bounds), **not** particle assembly. Rationale: reviewers must read the motion as the contribution, not the styling.

**12.7 Idle behaviour — decided.** Scene settles completely still except a slow breathing cue on the focus node (admin, 2026-08-12). Consequence on native: **idle means zero redraw**, so the app costs nothing when nothing is happening — a real advantage over a browser tab. Second consequence: because nothing else ever moves, **any motion the user sees is meaningful.** That protects the semantics of the motion-verb lexicon (§5.6).

*Qualified 2026-09-02 — "settles" is doing real work in that sentence.* Decay has no floor (§5.4), so a node can cross the visibility threshold and **contract off the canvas with no user input**; the scene is therefore not still the instant input stops, it is still once the last pending departure has played. Zero redraw is a property of the **settled** state, reached within a bound set by the field population and `τ`, not of the moment after the last click. The second consequence survives unharmed and is arguably strengthened: a departure the user did not trigger is still *meaningful* — it is the system saying "this has aged out" — which is exactly the guarantee this section exists to protect. Nothing here changes D8: the breathing cue remains the only motion in the settled state.

**12.8 LOD tiers and the content-pop problem.** Focus LOD = full content + affordances + surface. Field LOD = title, headline figure, simplified visual, bare (no surface). **There is no tier below Field** — a node the solver cannot place at or above `minLegibleArea` leaves the canvas for `dormant` rather than degrading into an unlabelled speck (§6.1). Critical: **LOD layers cross-fade during the FLIP**, both riding the same transform — the switch happens *inside* the motion. Without this every promotion has a visible hitch.

Two consequences worth stating, because both are contracts on other parts of the system. **Every component must declare a Focus tier and a Field tier**, including a generated one — that requirement is why §5.2a treats LOD authorship as part of the catalog contract rather than something the renderer can approximate by scaling down. And **the bottom of the stack is a departure, not a tier**: the cross-fade that would have gone Field → mote instead accompanies a `contract` off the canvas, so illegibility is never rendered — it is exited. *(Revised 2026-09-02: this section carried a third Mote tier — "dot + short label," with a residency limit and its own floor `minMoteArea`. §6.1 removed the band, so the tier went with it. `pin` still floors the LOD tier and the mechanism is unchanged; with two tiers, pinning simply guarantees Field or better, which is the legibility guarantee it was always meant to be.)*

**12.9 The hidden side panel — Chat History, and the only way back.** Holds **Chat History** (every previous session, listed and searchable), the current session's **Dormant nodes**, and a separate **Archived Chats** section. Selecting a dormant node revives it into the field with an `advance`. Selecting a previous chat switches sessions — the current field recedes and dissolves as one grouped motion, the loaded field materializes as another (§5.12). Reveal on edge-hover (350 ms dwell to avoid accidents) or hotkey; dismiss on pointer-leave, Esc, or click-through.

**This panel became load-bearing on 2026-09-02 and its requirements changed accordingly.** When §6.1 had a mote band, the panel was the long-tail fallback and its quality was a comfort question. Now it is the **only** path back for everything that leaves the canvas — decayed, dismissed, or displaced by capacity — so its cost is the cost of the whole three-band model. What that upgrades from preference to requirement: the Dormant list is ordered by **salience × recency, never chronologically**, because the node most likely wanted is the one just lost; it is **keyboard-reachable and type-to-filter**, not hover-only, since hover-only makes recovery a pointing task; and its **retrieval latency is instrumented** (§4.1) rather than assumed, on a laptop rather than a large panel, because `K_band` ≈ 3 there means capacity pressure — not disinterest — is what sends content here.

Note also what this section already got right and did not need changing: reveal-on-dwell with dismiss-on-leave *is* the "temporarily surfaced" mechanism §6.1 requires. The surfacing is a property of the UI moment, not a node state — a listed node is still `dormant` (§5.2), and selecting it is a revival.

Archiving a chat is an explicit user action and is the only way a session leaves History. Nothing is archived automatically — automatic archiving would reintroduce exactly the "did my work get thrown away?" anxiety that A4 exists to prevent.

**12.10 Cold start and resume.** **First-ever launch:** empty field, chatbox centred on screen rather than at the bottom edge. On first submission the chatbox itself travels down to its resting position as the first skeleton materializes above it. The app's very first interaction teaches the motion grammar.

**Every later launch:** the most recently active chat is restored — its field arrives as one grouped motion, heavily compressed by familiarity (§5.12). The chatbox is already at its resting position, because the app is no longer introducing itself. Starting fresh is an explicit action, not the default; the default assumption is that you are coming back to something.

This is the answer to a real hole in the earlier spec, which described a cold start and then said nothing about what happens the second time the app opens. A system whose central claim is *the scene outlives the turn* cannot be vague about whether the scene outlives the process.

**12.11 Walkthrough — data load.** t≈0.0 submit, chatbox rim → breathing pulse. t≈0.2 a **skeleton node** materializes above the chatbox and travels to its anchor (motion before content exists; latency reads as anticipation; no spinner ever replaces content). t≈0.6 partial ops stream, speculative layout has targets assigned, skeleton **morphs** into the summary node (same id → morph, not replace). t≈1.0 `spawn(chart, cause: summary)` materializes out of the summary's bounds with an edge drawn between them. t≈1.6 as more nodes arrive the earliest ones drift outward, shrink, and shed their surfaces. t≈2.4 settles; all motion stops except the focus node's breathing. ~2.4 s, three beats.

**12.12 Walkthrough — concept explanation.** Documentary cut: the topic **becomes a focus** and the constellation reforms around it (`regroup`), siblings drift outward, edges trace causal links and fade behind the narration, dwell gaps let each claim land. Because it is a **compiled timeline rather than imperative animation** it is steppable — space pauses, ←/→ step beats, and scene state is correct at every position because it is a fold of the event log. Falls out of the architecture; not a built feature.

**12.13 Walkthrough — pointing.** Hover → within 16 ms a hairline focus ring plus a faint tint on graph neighbours and their connecting edges (ambient grounding *before* committing to ask). Then the key beat: **the referenced node becomes a focus before the answer arrives**, so a misread reference surfaces in ~200 ms instead of after a wrong paragraph. The answer spawns bound `near` the target with an edge to it. Marquee-drag narrows scope to a data slice — requires nodes to expose **addressable sub-regions** (chart marks, text spans, code lines, table cells) as lightweight children. *Extension to §5.2: node schema needs a `subRegions` projection.*

**12.14 Walkthrough — git workflow simulation (flagship demo).** A **replay**, not an execution (§5.8). Process-model extractor spawns a node per pipeline step, bound `flows_to`; edges render the chain across open space as narration reaches them. `trace(path)` narration walks it: the active step advances and gains a surface, completed steps drift outward and go bare, edges draw as flow arrives and fade behind it. Every node carries the **simulated** provenance marker, so nothing on screen can be mistaken for a live run. Mid-narration click on any step → preemption: in-flight tracks retarget from current position *and velocity*, that step advances, its drill-down spawns, narration suspends (and audio cuts at the nearest phrase boundary if voice-out is on); space resumes from the stored beat index, not from the start. Demonstrates four axioms at once — everything animated, nothing occluded, everything addressable mid-motion, scene persists across interruption.

**12.15 Walkthrough — display change.** Rare now that canvas ≡ display (§6.2), and rarer still given D12: the app claims **one** display, so a second monitor produces no second field. Moving the window to another monitor *is* this event. On monitor switch or scale change: `areaBudget`, `K_band` and `K_f` recompute, λ inertia suspends, roles are preserved, and the whole field re-solves and animates into the new extent. Moving to a larger panel raises `K_band`, so **nodes that had been displaced from the field by capacity return to it as legible nodes** — the display grows and the interface gives you more, rather than just scaling type up. *(Corrected 2026-09-02: this said "motes expand back into legible field nodes," which treated motes as the standing population that capacity pressure fills. Under §6.1 capacity sends displaced nodes to `dormant`, so what a larger panel readmits is dormant nodes whose salience is still above the visibility threshold — the same behaviour, but from the right band. The bare `K` was also ambiguous under §14, and `K_mote` was removed from this list with the band.)*

**12.16 Interaction inventory.**

| Input | Effect | Loop |
|---|---|---|
| hover | salience nudge, focus ring, neighbour tint, edges to neighbours draw then fade (D9) | fast/medium |
| click a field node | `focus(id)` — becomes the **sole** focus; scopes next question | medium |
| modifier-click a node | `focus(id, add)` — adds a focus, up to K_f (D13) | medium |
| modifier-click a focus | `blur` — removes it from the focus set | medium |
| select a dormant node in the panel | revives it into the field with an `advance` (§12.9) | medium |
| dismiss a node | `contract` off the canvas, straight to `dormant` — **no residue** (D28, §6.1); retrievable via §12.9 | medium |
| marquee drag | sub-region scope (§12.13) | medium |
| drag a node | sets and **holds its angle**; radius stays salience-driven (D4) | medium |
| double-click | drill down; detail node spawned bound `near` | slow |
| type | agent turn, scoped to current selection if any | slow |
| speak (if voice-in) | same as type; enters the text pipeline unchanged (§12.22) | slow |
| select a clarification ghost | commits that interpretation (§12.20) | slow |
| click an action ghost | focuses it for inspection — **does not fire it** (§12.21) | medium |
| confirm affordance | **press-and-hold ≈600 ms**, ring fills, release aborts — fires a real-world action (D25, §12.21) | slow |
| `space` | pause / resume choreography | fast |
| `←` `→` | step beats | fast |
| `esc` | `blur(*)` — clear focus; field relaxes to intrinsic importance | medium |
| edge-hover top / side | reveal hidden chrome (no re-solve) | fast |
| hotkey + scrub | time-travel the event log, choreographed | medium |
| pin affordance | `decayExempt`; holds radius; **floors the LOD tier** (§12.8) | medium |

**Pin was underspecified, and the fix answers admin's "not if the user doesn't want" directly** *(2026-09-02)*. "Holds radius" was not enough, because radius and area are set by different things: radius is `rᵢ = R_max·(1−sᵢ)^ρ` while area is `â(s) ∝ s^ζ`. So a pinned node whose salience fell for some *other* reason — the field filled up, `A` and `R` shifted as the constraint graph changed — would hold its distance from the anchor and shrink anyway, producing a small node sitting close to the focus. That is incoherent as an image and reads as the pin half-working, which is worse than not having one. **Pin therefore guarantees an LOD tier floor as well**: a node pinned at focus tier stays at focus tier, and the system may move it and re-rank it but may not shrink it out of the tier the user chose. `decayExempt` already stops the clock; the tier floor is what stops everything else. This is the mechanism behind "the component should not change size unless the user wants it to" — the user does not get a size, which would be geometry and would break A1 from the other end, but they do get a **legibility guarantee**, which is what they actually wanted.

**With two LOD tiers the guarantee gets stronger, and that has a cost worth naming** *(2026-09-02, following D28)*. Since there is no tier below Field and the only thing below Field is departure, flooring a node at Field means **a pinned node cannot be displaced from the canvas by capacity pressure** — the pin now protects presence, not merely size. That is the right behaviour and it is what a user pinning something means. The cost is that **a pin permanently consumes one of `K_band`'s legible slots**, and `K_band` ≈ 3 on a laptop, so a user who pins three things has pinned the whole field and every new node arrives into a display with no room. The record does not resolve this: the candidate answers are a pin cap derived from `K_band` (the same shape as `K_f`), or letting pins displace *each other* oldest-first, or surfacing the cost visibly by showing the field as full. **Flagged, not decided** — it belongs with D13's family of display-derived caps and it needs `minLegibleArea` measured before a cap can be justified rather than guessed.

**12.17 Never seen.** No persistent bars. No spinner replacing content (skeletons morph). No layout jump. No overlapping interactive content. No containers or window frames around nodes. **The field never scrolls; individual nodes may scroll internally.** No panning — canvas ≡ display (D1). No blank screen on error. No motion at all when settled, except the focus node breathing. **No modal dialog, ever** — clarification and consent are ghost nodes in the field, not windows over it (§12.20, §12.21). **No persistent notification tray**; arrival markers decay (§12.19). **No *automatic* replay of what happened while you were away** — but the away period is fully retained and deliberately reachable; see below.

**On "no replay," precisely** *(reconciled 2026-08-16 — the earlier categorical phrasing read as foreclosing time-scrub, which would have contradicted A3)*. A3 makes the log append-only and complete, so **every intermediate state that occurred while you were away remains in the log and remains foldable-to.** Nothing is collapsed, discarded, or made unreachable. What §12.19 forbids is *unrequested* replay: on refocus the system reconciles in one compiled motion rather than spending your time re-enacting history you did not ask to see. Deliberate time-scrub (§12.9) walks that same history freely, at your pace, with every node `frozen` (§5.2).

The distinction generalizes into a rule the system already follows elsewhere: **motion the user did not ask for is budgeted and compressed; motion the user explicitly requested is not.** Reconciliation is the former, scrub is the latter. A2 is about *witnessed* change, and scrubbing is the act of choosing to witness.

**12.18 Trust and failure surfaces.** Tier 0/1 critic repairs happen **pre-display**, so defects are never seen; a repair count is exposed in the scrub timeline for debugging. *(Reworded 2026-08-16: this said "pre-render," which sat unreconciled beside §5.11's statement that Tier 2 needs "a rendered frame." Rasterizing off-screen and compositing to the display are different acts — see §5.9.)* Every node carries a **provenance marker** distinguishing measured / derived / model-asserted, **and simulated vs actual** — `provenance.category` and `provenance.mode` in §5.2, required here and in §12.21 — not optional given requirement 8, and the simulated/actual distinction is what keeps a replayed pipeline from being mistaken for a real one. Because state is persistent (A3), **agent failure never destroys the display**: the field stays intact and the error spawns as a low-salience node near the attempted work. Contrast render-once GenUI, where a failed generation blanks the panel.

**12.19 Unfocused and background execution (added 2026-08-15).** Work does not stop when you look away; only *showing* stops.

While the app is unfocused: agents and background workflows continue executing, results persist to the event log, and rendering and animation are fully suspended (§5.10). Nothing is animated to an empty room.

On regaining focus the field **reconciles to current state in one compiled motion** — it does not replay what happened while you were gone. What you see is a single coordinated settle from the state you last witnessed into the state that now exists. Large reconciliations get compressed by the standard budget rules rather than by a special case.

Attention indicators carry what changed, and they are deliberately modest:

| Signal | Where | Says |
|---|---|---|
| rim state | chatbox (D7) | work in progress / completed while away |
| OS-level badge | dock or taskbar | count of completed items, when unfocused |
| arrival marker | on reconciled nodes, brief | "this is what moved while you were gone" |

The arrival marker is the only new visual and it decays within a couple of seconds. The alternative — a persistent "3 updates" tray — would be exactly the persistent chrome D7 exists to forbid.

**Open question, not a decision:** whether a *completed long-running workflow* should be allowed to interrupt with a notification while unfocused, or wait silently for return. Logged as D14.

**12.20 Intent clarification before render (added 2026-08-15).** The deixis resolver answers *what are you pointing at* (§5.7). Nothing answered *what do you mean*, and the critic only checks alignment after rendering. That is a real gap: a misread pointer costs 200 ms, a misread intent costs a whole generation.

The mechanism reuses a schema field that was already present and unused — `state: ghost` in §5.2.

When the Planner's intent confidence is low it emits `propose(ops[], confidence, alternatives[])` instead of committing. The compiler renders each alternative as a **ghost node**: low salience, bare, no surface, positioned near the chatbox, carrying a one-line statement of the interpretation and nothing else. Ghosts are cheap by construction — a label, not a generation — so nothing expensive has been computed, let alone rendered.

Selecting a clarification ghost commits it: the others dissolve, the chosen one advances and its real generation proceeds. Typing instead supersedes all of them. Ignoring them lets them decay like any other low-salience node. (Selection commits *here* but not in §12.21, where the ghost carries a real-world action — see rule 1 there.)

Ghosts are content nodes, not overlays, so A6 binds them: they take free space in the chatbox exclusion region and never occlude anything. This is what makes the "no modal dialog, ever" rule affordable — the clarification has somewhere to live.

**The trigger rule is asymmetric, and that asymmetry is the principled part.** A flat confidence threshold is the wrong instrument, because the cost of being wrong is not symmetric:

- **Additive** low-confidence intent (spawn, explain, promote) just renders. A4 guarantees nothing is lost, and correcting by looking at a wrong answer is faster than confirming a right one.
- **Destructive or wholesale-rearranging** low-confidence intent (`destroy`, `replace`, dropping pinned content, re-framing the entire field) must clarify first.
- Top-two interpretations within `ε_conf` also clarifies, regardless of kind.

So the system asks precisely when asking is cheaper than being wrong, and otherwise gets on with it. The confidence margin `ε_conf` and the destructive-op list are defaults (D15). *(Renamed from `δ` on 2026-08-16 — it was a threshold living in a delta-family symbol alongside `Δ` and `ΔI`, which both genuinely mean "change in".)*

This composes with the critic rather than duplicating it: **§12.20 gates intent before render, Tier 2 checks perception after render.** Different questions, different costs, both needed.

**12.21 Real-world actions and consent (added 2026-08-15).** The workflow subsystem replays; it does not act (§5.8). When something genuinely acts on the outside world, it goes through the Actuator, and the Actuator is the only place in the system that requires consent.

A pending action spawns as a **ghost node** — the same mechanism as §12.20, which is the right kind of reuse: in both cases a ghost means *this has not happened yet.* It carries the action, its target, its expected effect, and an explicit commit affordance.

**The commit gesture is a press-and-hold (D25, settled 2026-08-16).** This was previously specified only by what it *wasn't*, which was indefensible for the one interaction in the system that gates real-world side effects.

Pressing on the ghost's confirm affordance starts a **ring filling over ≈600 ms**; the action fires on completion, and releasing early aborts with no effect. The expected effect stays legible throughout the fill, so the window where you can still change your mind is the same window in which you can read what you are about to do.

The choice is not arbitrary — press-and-hold is the gesture that satisfies all three constraints *structurally* rather than by rule:

1. **Not a bare click.** A plain click means focus everywhere else in the system. Clicking an action ghost therefore *focuses* it — you read the action, its target and its expected effect at full size — and firing it requires the hold. This is why §12.16 lists "select a clarification ghost" and "click an action ghost" as different rows: the first commits an interpretation, the second commits nothing at all.
2. **Not keyboard-repeatable.** A hold has a beginning, a duration and an end; there is no key to lean on through a queue of confirmations.
3. **Not agent-issuable.** The op set has no way to commit, and more than that, a continuous gesture with a duration is not the kind of thing an op *could* encode. `propose` is as far as the agent reaches. This is the same architectural isolation that enforces A1 — the agent cannot reach the renderer, and it cannot reach the Actuator either.

There is a fourth property that made this the natural choice rather than merely an adequate one: **the hold is itself an animation**, so consent is expressed in the system's own grammar instead of as an exception to it. Every other confirmation pattern available — a modal, a typed phrase, a second click — would have been the one place in the interface where motion stopped meaning something. A2 gets to stay universal.

Rejected alternatives, recorded because each fails for a specific reason worth remembering: **drag-to-target** collides with D4, which already gives drag the meaning "set and hold this node's angle"; **type-a-phrase** routes consent through the chatbox, which is the *agent's* channel, and reads as a CLI prompt inside a choreographed field; **arm-then-confirm** is two clicks in sequence, which is precisely the pattern muscle memory defeats.

**Simulated and actual runs must be visually distinguishable.** §12.18's provenance marker is joined by `provenance.mode` — **simulated vs actual** (§5.2). Without it a replayed pipeline and a real one look identical, and the user cannot tell whether anything happened. That is not a nicety; it is the difference between a safe demo and a misleading one.

**12.22 Voice (added 2026-08-15).** Two channels with very different architectural weight.

**Voice in — an input modality, nothing more.** Speech-to-text enters the existing text pipeline. No choreography semantics change. It can be added late with minimal impact.

There is one genuine synergy worth noting: spoken language is far more deictic than typed language. People say "what's *this*" while pointing and rarely type it. So voice-in makes the deixis resolver (§5.7) more valuable rather than merely compatible with it — pointing plus speaking is the interaction the resolver was built for, and it is a strong demo.

**Voice out — a synchronized presentation channel, and this one must be designed now.** If narration is enabled, the compiler can no longer derive timing from content alone:

- **Beats are the sync points.** Per-beat dwell becomes `max(visual_duration, speech_duration)`. Beat-level synchronization is sufficient; word-level is unnecessary. This is retroactive justification for the `beat` abstraction — it was introduced for pacing intent and turns out to be exactly the granularity narration needs.
- **Duration must be estimated before it is known.** Speech length is estimated from text and speaking rate at pacing time, then refined when the synthesizer returns real timings. The schedule therefore has to tolerate a duration correction mid-flight, which the preemption machinery in step 6 already supports.
- **Motion never blocks on audio.** Visual beat 1 starts while beat 1's audio is still synthesizing, or time-to-first-motion regresses and §12.11's "latency reads as anticipation" claim is lost.
- **Speaking is an explicit state**, surfaced in the chatbox rim alongside the other agent states (D7).
- **Audio is preemptible under the same model as visuals, at coarser granularity.** User input cuts narration at the nearest **phrase** boundary while visual tracks retarget per-frame from current position and velocity. Cutting audio mid-word sounds broken in a way that cutting motion mid-tween does not. Worth stating plainly rather than pretending the two channels preempt identically.

**Two interactions with existing features, both caught here rather than later:**

- **Familiarity compression cannot compress below speech.** §5.6a shortens repeat choreography, but with narration on, `φ(f)·d ≥ speech_duration` for that beat or narration gets clipped. Under narration φ compresses dwell *gaps*, not spoken beats.
- **Narration helps the accessibility conflict.** §9 admits `prefers-reduced-motion` contradicts A2. Voice-out partly resolves it: when motion is suppressed, narration can carry the explanation the motion was carrying. That is a better answer than the original "instant transition plus a positional highlight," and it should be stated in the paper as a designed fallback rather than a concession.

Voice-out is **opt-in** (D16). A system that starts talking on first launch is a system people disable.

**12.23 Decision register.**

*Settled by admin — treat as requirements, not defaults:*

- **D1** Canvas ≡ display; native desktop, full screen, no panning. Now a tautology rather than a choice.
- **D2** *(reversed from v1)* History lives in a **hidden side panel**, not a transcript rail. Consolidated with Chat History and dormant nodes (§12.9).
- **D4** *(revised 2026-08-15; frame settled 2026-08-16)* Drag sets and holds a node's **angle**; radius stays salience-driven (§12.3). θ is a **screen-absolute bearing measured from the node's own anchor** — a regroup translates a locked node with its anchor but never rotates it, and the node still rides its anchor when affinity changes, because drag owns the angle and not the position. Replaces the earlier soft-constraint-plus-pin default.
- **D5** *(revised 2026-08-15)* Motion is steppable, not skippable, **and adaptively compressed by familiarity** (§5.6a). Repeat content gets shorter motion, never no motion.
- **D6′** Visual register: behaviour only, restrained visuals. No glow, wireframe, or particle assembly.
- **D7** Chatbox is the sole permanent chrome, bottom-centre, with agent state in its rim.
- **D8** Idle: completely still except a breathing cue on the focus node.
- **D9** *(reversed 2026-08-15)* Connective edges are **transient** — drawn while a relation is asserted, then faded. At rest the field draws no lines (§12.4). This was the default I flagged as most likely wrong; it was.
- **D12** *(settled 2026-08-15)* The app claims **one display**. Multi-monitor is not spanned and there is no second field; moving to another monitor is the §12.15 display-change event. Rationale survives the multi-focus revision: the point is one *field* with one focus constellation, and bezels falling inside a continuous gradient would break the anchor mapping in §12.3.
- **D19** *(added 2026-08-15)* Geometry is **genuinely multi-focus**: multiple focus positions, per-node affinity-weighted anchors, radius measured from the anchor (§12.3). Replaces the single-centroid collapse.
- **D20** *(added 2026-08-15)* **Persistent sessions.** Current Field / Active Chat / Chat History / Archived Chats, with the most recent chat restored on launch and "Archive" reserved for explicit user removal (§5.12, §12.10).
- **D21** *(added 2026-08-15)* **Unfocused**: background work continues, rendering suspends, refocus reconciles in one motion without replaying intermediates (§12.19).
- **D22** *(added 2026-08-15; term corrected 2026-08-16)* **Pre-display intent clarification** via ghost alternatives, with an asymmetric trigger — additive intent renders, destructive intent must clarify (§12.20).
- **D23** *(added 2026-08-15)* **Replay and execution are separate components.** The Replayer is read-only by construction; real actions go through the Actuator behind explicit consent (§5.8, §12.21).
- **D24** *(added 2026-08-15)* **Voice-in** is a plain input modality; **voice-out** is a synchronized channel that the compiler must reconcile at beat boundaries (§12.22).
- **D25** *(added 2026-08-16)* **The commit affordance is a press-and-hold with a filling ring**, `t_hold ≈ 600 ms`, release before completion cancels with no side effect (§12.21). Chosen because it satisfies all three commit prohibitions structurally rather than by rule — it cannot fire from a bare click, cannot be keyboard-repeated, and cannot be the terminal step of a motion the agent authored — and because the hold is itself an animation, keeping consent inside the system's grammar so A2 stays universal.
- **D26** *(added and settled by admin 2026-09-02)* **A generated component is registered into the catalog** — content-addressed, versioned, declaring its prop schema, its LOD tiers and its `subRegions` — and is thereafter referenced by id like any catalog component, rather than generated fresh inside the turn (§5.2a). **This makes L3′ a build-time role, and it unblocks WBS 3.2 and 3.4**, which could not commit a node schema or a component contract while the question was open. It is also what keeps three other mechanisms working: `φ(f)` familiarity compression can fire because a pattern signature can repeat; A3's fold stays reproducible because component identity is stable; and generation does not have to fit inside the 1–3 s slow loop with Tier 1 still to run. *Residual cost, unchanged by ratification: the genuinely one-off visual has no home except a portal, and registration inserts a step into something a user may expect to be immediate.* Two hard requirements fall on the substrate either way — **interiors get no network capability**, and **isolation must be structural rather than policy** — so any embedding surface that can open a socket fails on a safety property, not a preference.
- **D28** *(added and settled by admin 2026-09-02)* **Three bands: Focus, Field, Dormant.** A demoted node contracts out of the active scene and leaves the canvas; it does not shrink to a persistent dot and stay in the display. Demoted nodes remain fully retained, addressable and recoverable, and are reached through a **temporary surfacing** (§12.9), from which selection returns them to the field by ordinary choreography. A4 is satisfied in the log rather than on screen. **Supersedes D3 and absorbs D27.** *Cost, stated in §6.1: the recovery panel becomes the only path back and therefore load-bearing, especially on a laptop where `K_band` ≈ 3; and the model diverges from the fisheye/DOI ancestry, which compresses the periphery rather than clipping it.*

*Still my defaults — open to override:*

- ~~**D3** Mote count bounded by `K_mote`; overflow goes `dormant`~~ — **VOID 2026-09-02, superseded by D28.** There is no mote band, so there is no population to bound and no overflow rule to write. Kept visible rather than deleted because D3 was cited in four sections and a reader meeting the number elsewhere needs to find it retired here. Note what happened to it: D3 was *strengthened* earlier the same day — its bound was derived from `marginBudget / minMoteArea` instead of asserted — and then voided a few hours later. **Deriving a bound is not evidence that the thing being bounded should exist**, which is the more useful lesson of the two.
- **D10** Focus constellation biased to ≈0.44·h rather than true centre.
- **D11** Hidden chrome reveals on 350 ms edge dwell. Tuning value, not a principle.
- **D13** `K_f ≈ 2–3` simultaneous foci; plain click emits `focus(id)` (sole), modifier-click emits `focus(id, add)`. *Risk: the modifier is discoverable only by accident. An alternative is that a second click always adds and Esc clears.*
- **D15** Clarification triggers on destructive intent or on top-two interpretations within `ε_conf`. *Risk: `ε_conf` is unmeasured, and the destructive-op list is a judgment call.*
- **D16** Voice-out is opt-in, off by default.
- **D17** Restore-on-launch is one grouped motion rather than per-node choreography. *Risk: a large field may still take too long; may need a hard cap independent of φ.*
- **D18** Archiving a chat is always explicit; nothing is auto-archived by age.
- **D26** — **moved to the settled list above 2026-09-02** *(admin ratified: register)*. Left as a pointer because §11 and §13 both cite D26 as blocking.
- **D27** — **absorbed into D28.** Dismissal still sends a node straight to `dormant` with no residue; that is no longer a separate decision because under D28 every cause of exit has the same destination, so the row it used to distinguish itself from does not exist. *Risk it carried, which survives and now applies to all exits: a mis-click removes the node from the display and recovery costs a panel reveal. A4 and §12.9 keep it recoverable, but recoverable is not the same as cheap.*

*Genuinely unspecified:*

- **D14** Whether a completed long-running workflow may raise an OS notification while the app is unfocused, or must wait silently for return. Depends on how intrusive the system is allowed to be, which is a product judgment more than an architectural one.

---

## 13. Deferred and unresolved

**Deferred — do not start without explicit go-ahead** (see [[research-collaboration]]):
- Write the research paper.
- Build the working animated prototype.

**Unresolved decisions:**
- System and L2 names settled in §4.
- Paper title recorded in §4.
- Override or ratify the remaining open defaults **D10, D11, D13, D15–D18** (§12.23). *(Shortened 2026-09-02: **D26 and D28 are now settled by admin** and moved to the settled list — D26 ratified as *register*, which makes L3′ a build-time role and unblocks **WBS 3.2 and 3.4**; D28 replaces the four-band model with Focus / Field / Dormant. **D3 is void** and **D27 is absorbed into D28**.)*
- Settle **D14** — may a completed background workflow raise an OS notification while unfocused?
- Add the `subRegions` projection to the node schema §5.2, required by sub-node deixis (§12.13). **§5.2a raised the cost of leaving this open** *(2026-09-02)*: the catalog contract now requires each component to declare its `subRegions`, so a contract written without the field bakes the gap into every component built against it, generated ones included. Still the oldest open item, and now the one with the widest blast radius.
- Decide the native component-catalog strategy (§6.2 substrate note) — build, bind, or embed. Largest non-research cost in the project (§11). **Re-shaped by §5.2a but not resolved by it** *(2026-09-02)*: "generate" is now a fourth option and a real one, and because generated components register against the same contract, the catalog can grow after the prototype ships. What must still be decided is the contract and the seed set. Note that choosing **fixed-catalog-only** would delete portals and moot D26 — these read as separate questions and are one decision.
- Calibrate the constants — the **twelve perceptual ones**, enumerated against §14 so none hides behind a shared letter. Pacing: `α` (information), `β` (travel), `γ` (dwell). Geometry: `ζ` (area exponent), `ρ` (radius falloff), `μ` (anchor attraction), `λ` (layout inertia). Multi-focus: `σ_g` (affinity length scale), `g_T` (affinity temperature scale). Attention: `τ` (decay). Familiarity: `n₀`, `φ_min`. **§14 holds the canonical inventory** and distinguishes these twelve from the other kinds of unmeasured number it enumerates there — `d_min`/`d_max` by inspection, `ε_conf` by a model-confidence study, `w₁…w₄` fitted jointly as a normalized set, `t_hold` validated against accidental-commit rate, the legibility floor below, and bare magnitudes in prose. **Read §14's enumeration rather than a count from here** *(fixed 2026-09-02: this sentence said "separates three kinds" and then listed four, while §14 now enumerates five and deliberately refuses to lead with a number — the closing lesson of §14 being broken by the section that cites it)*. Currently all asserted, none measured. *(Corrected 2026-08-16: this list previously read "α, β, γ (pacing)" while `γ` was simultaneously the area exponent, so the calibration study as scoped could not have distinguished two independent constants — and the affinity temperature was budgeted here with no formula anywhere.)*
- **Measure the legibility floor — `minLegibleArea` (§6.2).** *(Added 2026-09-02; narrowed the same day.)* It is written as a function rather than a constant, which is why it never appeared in the calibration list, and being a function is not the same as being known: it resolves to a number before `K_band` can be evaluated. It does **not** join the twelve — it is a descriptive identifier, §14-exempt, and §14's inventory covers symbols — but it belongs in the same study, and its method differs from the twelve: it is a legibility threshold read off a reading task at a fixed viewing distance, not a parameter fitted to preference data. **It now carries alone what was briefly split across two floors.** `minMoteArea` was added beside it and removed with the mote band a few hours later (D28), and that episode is worth keeping for what it shows about this list: it was described here as *the one quantity whose value decides whether the Mote band survives at all* — a measurement scheduled to decide a design question, which admin then decided by design instead. **A measurement is not a way to avoid making a decision**, and a register row that exists to settle an argument should be read as a sign the argument is unfinished. **The standing lesson repeats [[open-decision-queue]]'s: a quantity escapes the calibration register by not being written as a symbol** — first `0.44·h` and `350 ms` as bare prose numbers, then these as functions. Assume there are more and look for them by kind, not by appearance.

**Verification owed before writing:**
- **Multi-focus prior art.** Confirm what the focus+context literature already established about multiple simultaneous foci before claiming any part of §12.3 as new. Currently flagged in §7 as unverified. **One negative result is already in hand** *(2026-08-22)*: the degree-of-interest formulation is **single-focus**, so it may not be cited as multi-focus prior art in either direction — not to support the claim, and not to deflate it. This bullet is therefore still fully open, and it bounds how much of §12.3 may be claimed.
- ~~**Event-sourcing replay hazard and its gateway remedy (D23).**~~ **Discharged 2026-08-22** — the source carries the *External Updates* section, the Gateway and the `processor.isActive` flag, so the self-deflation stands on a real citation and is not conceding to a misremembered one. Kept visible rather than deleted, because "I deflated our own claim from memory" is the kind of item that should be seen to have been checked.
- **Narration↔motion alignment prior art (D24)** — **two of the three fronts named in §7 are discharged** *(2026-08-22)*: TTS-aligned tooling and speech–gesture co-generation in embodied conversational agents both verified. **Barge-in in spoken dialogue systems is still unverified, and it is the front that matters**, because live preemption at beat granularity is the whole residual claim — an unverified barge-in literature is the difference between a narrow contribution and a rediscovery.
- **`R` vs `R_max` — admin's call, not mine.** The relational salience term and the maximum radius share a letter, one more instance of the pattern §14 exists to prevent — §10 already logs `γ`, `α`, `K`, `δ` and the "Living Scene" system-versus-layer clash, so this is a recurring failure mode rather than a one-off *(the earlier text called it "a third instance," which was a count and was wrong; §14's own rule is to enumerate)*. I did not rename it unilaterally because `R` is load-bearing in §12.3's DOI-lineage argument, where the term's name tracks the literature. Flagged 2026-08-16, awaiting a decision.
- ~~**§7 never grades portal nodes.**~~ **Closed 2026-09-02.** §7 now carries a component-authorship row that grades all three classes — catalog node, registered generated component, portal — as *Weak on containment and on the three-way split, engineering, and already published*, with the two residuals named and capped at Moderate. Surfaced 2026-08-16 while encoding the figure's legend; the answer turned out to be that containment is standard practice and the verification pass found published systems on every branch. **The figure's conservative default was therefore right**, and no re-encoding is owed for this item — see the figure debt below for the ones that are.

**Offered, not yet taken up:**
- Formal contributions section built on the §7 claim ladder.
- **Architecture figure synchronized, 2026-11-29.** It names L2 Scene Store, includes the build-time L3′ registration lane, distinguishes dataflow from authoritative append and points to the per-facet grades in §7.
- Choreography compiler as pseudocode plus complexity analysis.
- Calibration study design for the constants enumerated in §14 — and it is now a **prerequisite rather than a parallel track**, since §8's claims each depend on constants that are still asserted (§8, closing note).

---

## 14. Notation

*(Added 2026-08-16 after admin found four notation collisions. This table exists so that reusing a symbol becomes visibly wrong instead of silently wrong — the same reason §5.2 now carries a state→band table. Every symbol appearing in any formula in this record must have exactly one row here. **Scope of the rule:** it governs single letters and letter-with-subscript symbols, which are the ones that can collide silently. Descriptive multi-word identifiers — `areaBudget`, `minLegibleArea`, `discount`, `packingFactor` — are exempt because they name themselves and cannot be quietly reused for something else.)*

**Field and salience (§5.4)**

| Symbol | Means | Kind |
|---|---|---|
| `s`, `sᵢ` | salience ∈ [0,1] | derived per node |
| `w₁…w₄` | weights on the four salience terms | constant |
| `A, R, U, I` | a-priori / relational / user-attention / agent-intent terms | derived |
| `σ(·)` | squash to [0,1] — a **function**, not the scale `σ_g` below | fixed |
| `U₀`, `t₀` | attention magnitude and timestamp at the triggering event | state |
| `τ` | attention decay time constant | **constant, to calibrate** |
| `F_t` | focus set at time *t* | state |
| `c_k` | screen position of focus *k* | derived |
| `ω_k` | focus strength of focus *k* | state |
| `Δ` | salience increment in `promote`/`demote` | op argument |

**Geometry (§5.5, §12.3)**

| Symbol | Means | Kind |
|---|---|---|
| `g(i,k)` | geodesic distance, node *i* to focus *k*, over the constraint graph | derived |
| `ḡ_F` | mean pairwise geodesic separation of the foci; 0 when \|F_t\| = 1 | derived |
| `η_ik` | affinity of node *i* to focus *k* | derived |
| `σ_g` | affinity length scale — how far relevance reaches | **constant, to calibrate** |
| `g_T` | affinity temperature scale | **constant, to calibrate** |
| `T` | affinity temperature; → 1 when foci converge, → 0 as they separate | derived |
| `p̂ᵢ` | anchor — affinity-weighted barycentre of the foci | derived |
| `pᵢ`, `pᵢ^prev` | solved position this frame, and the previous one | derived |
| `â(s)`, `aᵢ` | target area as a function of salience, and node *i*'s area | derived |
| `rᵢ`, `θᵢ` | node radius from `p̂ᵢ`, node angle | derived |
| `R_max` | maximum radius | display-derived |
| `ρ` | radius falloff exponent | **constant, to calibrate** |
| `ζ` | area exponent in `â(s) ∝ s^ζ` | **constant, to calibrate** |
| `μ` | anchor attraction weight in stage B | **constant, to calibrate** |
| `λ` | layout inertia weight against the previous layout | **constant, to calibrate** |

**Display (§6.2)**

| Symbol | Means | Kind |
|---|---|---|
| `K_band` | how many nodes can be legible in the focus band | display-derived |
| `K_f` | focus cap — how many centres of attention the field may have | display-derived from `K_band` |

**Pacing and familiarity (§5.6, §5.6a)**

| Symbol | Means | Kind |
|---|---|---|
| `d` | beat duration | derived |
| `d_min`, `d_max` | perceptibility floor and drag cap on `d` | **constant, to calibrate** |
| `ΔI` | information delta of the change | derived |
| `dist/diag` | FLIP travel normalized by display diagonal | derived |
| `α` | pacing coefficient on information | **constant, to calibrate** |
| `β` | pacing coefficient on travel | **constant, to calibrate** |
| `γ` | pacing coefficient on dwell | **constant, to calibrate** |
| `φ(f)` | familiarity compression factor ∈ [φ_min, 1] | derived |
| `n(sig)` | exposure count for a pattern signature | state |
| `n₀` | familiarity decay scale | **constant, to calibrate** |
| `φ_min` | compression floor ≈ 0.35 — A2 forbids 0 | **constant, to calibrate** |

**Deliberation (§12.20)**

| Symbol | Means | Kind |
|---|---|---|
| `ε_conf` | confidence margin below which the top two interpretations must be clarified | **constant, to calibrate** |

**Interaction (§12.16, §12.21)**

| Symbol | Means | Kind |
|---|---|---|
| `t_hold` | commit press-and-hold duration ≈ 600 ms; the ring fills over `t_hold` and release before completion cancels | **constant, asserted** |

Two conventions worth stating because both collisions came from breaking them. **Delta-family symbols mean "change in" and nothing else** — `Δ` a salience increment, `ΔI` an information delta; a *threshold* never takes a delta symbol, which is why D15's margin is `ε_conf`. And **`K`-family symbols are always subscripted**, because `K_band` and `K_f` are different quantities that happen to take similar values on a laptop, which is the most confusing possible coincidence. *(A third member, `K_mote`, was added on 2026-09-02 and removed the same day with the mote band it bounded — D28. The rule is unchanged and it is not weaker for having two members: the subscript is what let the family shrink without any use site becoming ambiguous, which is the case for the convention rather than an argument against it.)* A third follows from the same logic: **`σ` bare is the squash function, `σ_g` is a length scale** — related only by alphabet, so neither may ever appear unsubscripted where the other is in scope.

One clarification the exemption rule needs, prompted by the display family *(2026-09-02)*: **exemption from having a row here is not exemption from having a definition.** A descriptive identifier cannot silently collide, which is all the exemption claims; it can still be used in several sections and defined in none — the exact failure §10 recorded for `provenance` and §13 still records for `subRegions`. §6.2 is the single definition site for the display family, and anything named there must resolve to a number before the band caps can be evaluated.

Note the count, and note that I got it wrong once already — §14 asserted "fourteen" on the day it was written, which was neither §13's twelve nor the actual number, so the guard table drifted from itself within hours *(corrected 2026-08-16)*. Counted honestly there are **several distinct kinds of unmeasured number, not one list**, and the kinds are named rather than tallied here for the reason given at the end of this section *(the enumeration was reworked 2026-09-02 when the legibility floors were added, since a leading count is exactly what went wrong the first time)*:

- **Fifteen symbols marked *to calibrate*** — `τ`, `σ_g`, `g_T`, `ρ`, `ζ`, `μ`, `λ`, `d_min`, `d_max`, `α`, `β`, `γ`, `n₀`, `φ_min`, `ε_conf`. Of these, `d_min`/`d_max` can be set by inspection, and `ε_conf` needs a **model-confidence** study rather than a perceptual one, which is why §13 enumerates only the twelve perceptually interesting ones.
- **The four salience weights `w₁…w₄`** — a calibration target, but a different one: they are fitted **jointly as a normalized set**, since only their ratios matter. Counting them as four independent constants would overstate the search space.
- **`t_hold`** — a **deliberateness threshold, not a perceptual one**, so it is validated against accidental-commit rate rather than fitted to a preference curve, and its lower bound is a safety property rather than a comfort one.
- **The legibility floor, `minLegibleArea`** *(added 2026-09-02)* — unmeasured, and **not a constant and not on the row-bearing side of the exemption rule**, which is precisely how it stayed off every list until the band model forced the question (§13). It is a threshold read off a reading task, not a parameter fitted to preference. It was briefly one of a pair; `minMoteArea` went with the mote band (D28), and the floor that remains is the one that decides whether a small display is usable at all.
- **Bare magnitudes in prose** — `0.44·h` (D10) and `350 ms` (D11), which are unguarded by construction because §14's scope is symbols. Named here so the class is visible; they live in §12.23, not in any table.

The lesson is worth keeping: a **count** is the one thing a notation table cannot protect, because it is a claim *about* the table rather than a row in it. Prefer enumerating to counting.
