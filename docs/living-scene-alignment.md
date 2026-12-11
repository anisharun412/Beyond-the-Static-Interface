# Living Scene alignment at Step 16

The desktop should turn a question or data into an explanation a person can inspect, interrupt and revisit. A useful test is to follow one thing across a change. Can the user still find it, select a meaningful part, ask about that part and recover the prior state?

This review uses the supplied **LIVING-SCENE-SRS.md** v0.1 §§4–8 and **LIVING-SCENE-RECORD.md** v3.4 §§1, 3, 5, 6 and 12. The repository also contains [v3.5](design/LIVING-SCENE-RECORD.md), which adds §§5.13–5.15 on admission, desktop boundaries and agent ownership. Step 16 retains those implementation constraints. The SRS distinguishes settled requirements from provisional targets and open decisions. The implementation below covers a subset. No performance or research outcome is inferred from passing functional tests.

## What changed

The previous build registered prose alone. Validation, the native proposal parser, layout minima, proof and renderer all assumed that one component. Adding a renderer alone would have left the other checks unable to admit, place or recover a diagram.

Version 0.2.0 registers a second independently hashed component. Try **Flow**, enter `Build → Test → Deploy`, then save. Select **Test**, add a related explanation, reopen the app and visit **History**. The diagram is illustrative. There is no trace ingestion, workflow execution or external action. A selected step scopes the next question. A saved follow-up currently records a link to the parent node, without persisting the selected step as an edge.

## Requirements and evidence

| SRS | Current coverage | Remaining work |
| --- | --- | --- |
| FR-01–04 · Data | Direct input and agent proposals carry inline props. | Introduce controlled DataRef bindings, origin, version, confidence and trace extraction before claiming measured data. |
| FR-05–08 · Lifecycle | [Core](../packages/core/src/index.ts) and [SQLite](../crates/scene-store/src) preserve IDs and event history. Past saves are read-only. | Complete dormant transitions, reactivation and frozen data snapshots. The latest 24 live items are a projection limit. |
| FR-09–14 · Components | [Catalog](../packages/catalog/src/index.ts) checks identity, strict props and Focus/Field detail. Host-approved text and flow interiors have named regions. | Generated component registration, portals, isolated evaluation, controlled data bindings and broader component coverage remain open. |
| FR-15–23 · Layout | [Solver](../packages/layout/README.md) supports weighted focus inputs, intent decay, exclusions and component-specific minima. The desktop selects one focus. | Wire multi-focus, attention history, drag bearings, pins, capacity handling and display selection into the desktop. |
| FR-24–31 · Motion | [Compiler](../packages/choreography/src/compile.ts) plans one beat with causal order, retargeting, motion budgets and detail blending. | Multi-beat pacing, familiarity, pause, step and full in-flight interaction are incomplete. |
| FR-32–36 · Interaction | [Renderer](../apps/desktop/src/SceneField.tsx) and [native checks](../apps/desktop/src-tauri/src/presentation.rs) bind visible text ranges and steps to settled frames and content hashes. | Add spatial/marquee resolution, richer scoped evidence, neighbor highlights and durable sub-region relationships. |
| FR-37–44 · Desktop | Centered composer, saved scene restoration, Settings and historical save navigation work. | Minimize persistent controls, implement activity rim, skeletons, summoned panels, search, archive, dormant recovery and continuous rewind. |
| FR-45–49 · Workflows | A flow diagram describes an order. No actuator is exposed. | Reconstruct and label simulated traces. Keep real actions separate and subject to explicit authorization. |
| FR-50–54 · Clarification and voice | Typed input and request cancellation exist. | Clarification choices, consent accessibility, speech grounding and synchronized narration remain open. |
| FR-55–58 · Quality | [Gate](../services/scene-controller/src/gate.ts) checks identity, content, layout, coverage, contrast and timing. Failed commits preserve drafts. | Verify data claims, implement repair and streamed loading, and test perceptual checks. |
| FR-59–61 · Background | Controller distinguishes background commits and foreground presentations. The renderer holds hidden views. | Complete presence reconciliation, progress indicators and background inspection. |
| FR-62–64 · Access | Reduced motion, keyboard controls and labelled steps are covered in part. | Run a native screen-reader review, high-contrast checks and keyboard recovery across the full scene. |

## Regression checks and next work

The [catalog tests](../tests/catalog.test.mjs) cover mismatched hashes, invalid props, repeated labels and distinct layout contracts. [Scene tests](../tests/scene.test.mjs) cover legacy local events and proof binding. [Native tests](../apps/desktop/src-tauri/src/tests.rs) exercise admission, recovery, grounded selection and history. [Browser checks](../tests/scene-ui.mjs) cover reflow and keyboard use. The [installed Windows test](../tests/installed-windows.mjs) uses a disposable profile to exercise three launches without contacting Claude.

These cover parts of AT-02, AT-04, AT-07, AT-13, AT-14 and AT-16. The broader scenarios remain open. NFR-01–14 require separate measurements and acceptance evidence, particularly for latency, stability, hardware scaling, data provenance and accessibility. Record workloads and percentiles before claiming timing targets.

For the next component, start with a concrete input and expected interaction. Identify the SRS requirements, define the content contract and provenance, then exercise mixed content across Focus, Field, selection, history and restart. Retain previous component identities. Keep geometry and motion in the host and compiler. Update this table with evidence and gaps at each step.

The next recommended example is a small dataset shared by a table and chart, with a selectable value tied to its source row and version. Resolve the initial supported input format and data contract first. Preserve offline text and flows throughout.
