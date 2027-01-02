# P1 • Capability planning and cross-format relationships

Continue with the [P2 handoff](semantic-scene-p2.md) on `codex/interruption-study-p2`. P1 was developed on `codex/capability-planning-p1` from P0 commit `d10ef3e`. Check the current branch, working tree and history before changing anything. Read the [research record](design/LIVING-SCENE-RECORD.md) §§1–3, 5 and 8, the [P0 foundation](semantic-scene-p0.md) and [ADR 001](design/ADR-001-interactive-explanations.md). The research outcome is a person's ability to follow the same objects through an interruption and predict the next state. A successful render or replay only verifies part of that experience.

## Local commits and boundaries

- `3a784ad` adds capability matching, review of the compiled result, the transfer tool and scoped edits across four formats.
- `35950cd` adds actor hit timing, native validation, Edge coverage and opt-in live trials.
- Keep the pre-existing README, IMPLEMENTATION_PLAN, visual research report and IEEE article directories separate. No remote push, installer, migration or installed profile change was requested. The native trials used debug builds with reduced debug information and temporary databases.

## Planner

[planVisual](../services/scene-controller/src/capability-plan.ts) is shared by [delegation](../services/scene-controller/delegation.mjs), [provider tool selection](../services/scene-controller/chat-completions.mjs) and the [Windows admission path](../services/scene-controller/windows-turn.mjs). It derives required capabilities, checks supported counts and matches a renderer. The local planning copy normalizes presentation counts. The raw question stays in the user message and quantities such as 4 V remain available to computation. The existing system, cache, algorithm and numerical routes keep their own validators. The shortcut still requires an eligible fresh turn with no selection, prior scene or attached evidence.

- A sliding contact on a straight rail requires a bound sweep. A linear voltage divider additionally requires wiring. Only the latter gets the compact four-shot slider tool. The reviewer checks the signed travel or wiring as applicable. A supported axial stroke requires material coupling and an explicit series request requires two spans. For an unambiguous single-span shortening or extension the first working ratio must agree with the request.
- A transfer diagram can ask to keep participants visible without specifying a subject-specific device. [compileRoutes](../services/scene-controller/src/route-plan.ts) accepts two to twelve actors and one to twelve cues, one directed edge per cue. It checks names, identifiers, declared counts, endpoints and the catalog contract. Captions are derived from labels. The host owns timing and layout.
- Presentation counts outside supported ranges or incompatible capabilities leave the specialized path. The general agent can still respond. Recognition uses English cues and existing subject detectors. It cannot establish that an arbitrary drawing or a valid route has the intended real-world meaning. The live parcel test checks the requested endpoints separately.

## Selection and updates

[relationships.ts](../services/scene-controller/src/relationships.ts) projects a selected graph with stable part IDs, typed edges, a selected ID and available actions. The broker keeps the source recording, applies a small `edit_relationship` update to the selected node at the expected revision, validates the result, and sends native format props for admission. Only the original scene contracts are stored. Replay needs no model or new catalog hash.

| Format | Selection evidence | Supported changes |
| --- | --- | --- |
| Studio | Painted mark, cue, fractional progress and entrance clock | Existing P0 attachment, framing, material, slide and wiring actions on compatible semantic scenes |
| Performance | Actor, cue, visible cast, state values and sampled transfer progress | Reverse or redirect one outgoing transfer, or focus the selected actor |
| Cinema | Actor in resolved rows, including inherited rows, and sampled transfer progress | Same actor actions, preserving authored layers, camera, route cargo and groups |
| Composition | Visible leaf, view and displayed value | Mount under an earlier row or stack, detach or change the earlier part that controls entry timing. These edits apply across views |

The hit path runs through [LiveStage](../apps/desktop/src/LiveStage.tsx), [readHit](../apps/desktop/src/proseInput.ts), [native grounding](../apps/desktop/src-tauri/src/presentation.rs) and [agent scope](../apps/desktop/src-tauri/src/host.rs). Actor timing uses the same cue scheduler as rendering. Missing historical progress remains unknown. A route change edits the selected cue as a whole. It does not splice the trajectory at the sampled time. When more than one outgoing edge matches, specify its existing destination and group. Directional captions are regenerated for the edited cue, so custom narration there can be lost. Changes preserve the other cues and do not resimulate downstream states. Inspect state-dependent diagrams for causal consistency after editing. Free artwork, legacy Stage, figures, execution traces and arbitrary cross-format conversion remain outside these new edits.

## Reproducible live checks

Use a synthetic question and disposable database only with permission to exercise the saved connection. Build the Windows bridge first so it matches the bundled controller and agent. Keep secrets and user history out of tests, output and commits.

```powershell
cargo rustc --locked -p dyui-desktop --bin dyui-desktop -- -C debuginfo=0
cargo test --locked -p dyui-desktop live_deepseek_p1 -- --ignored --nocapture --test-threads=1
```

[Native test source](../apps/desktop/src-tauri/src/tests.rs) contains both prompts and exact assertions. The final serial run passed both scenarios using the saved DeepSeek connection.

| Synthetic turn | Creation | Selected edit | Second reopen |
| --- | ---: | ---: | --- |
| Parcel from depot to sorter to shop, 2 cues, all three actors visible | 8.83 s | 46.14 s | Reversed the first transfer. Same node, cast and untouched second cue |
| Potentiometer with a sliding wiper, 4 shots, move from right to left | 74.40 s | 65.69 s | Same node at revision 2, right terminal high and both fractions 0.50227 from the left |

Each turn submitted to the host once. Timings exclude restart and are not provider retry counts. A prior parcel run also passed at 12.12 s and 49.31 s. The test rejects out-of-range actor progress, injects 43% of cue one for the parcel and 40% of cue three for the slider. The slider happened to be near the midpoint. Offline tests cover other positions. The native trial supplies the hit directly and the separate Edge test exercises DOM extraction.

## Offline verification

Run the pinned Node binary with `npm test`, `npm run typecheck`, `npm run build` and `npm run test:performance`. On Windows use the host for Work paths, Edge and native AppContainer tests. See [capability and relationship regressions](../tests/capability-plan.test.mjs) and [Studio regressions](../tests/semantic-scene.test.mjs).

- All 535 offline JavaScript tests passed in two serial batches with the standard pinned Node settings. Run `node --experimental-strip-types --test --test-concurrency=1 tests/model.test.mjs tests/simulation.test.mjs tests/studio.test.mjs` for the 47 guest-heavy cases and the other 20 files in the package test script for the remaining 488. No application deadlines were changed.
- A clean single `npm test` run remains unverified. An initial Studio setup timeout prevented the file from loading. Subsequent runs completed 534/535 and 533/535 with intermittent guest evaluation errors in simulation and model tests. A diagnostic run with eager WebAssembly compilation instead reported an unsettled top-level await during Studio setup. The root cause is unresolved. Keep the 100 ms guest execution limit in place while investigating.
- Edge passed on rerun, including the actor hit, Studio keyboard and pointer hits, and 130 simulation frames. An earlier run hit the guest evaluation limit. All 12 reported layouts had zero out-of-bounds or overlapping targets on the passing run.
- Six targeted offline native tests passed with `cargo test --locked -p dyui-desktop -- --test-threads=1 composition_validates authored_motion_recovers semantic_stage cinematic_art a_moving_selection illustrated_story_recovers`. The complete native suite was not rerun for P1.
- TypeScript and the production build passed. Vite reported large chunks and ignored module directives in dependencies.

## Next research milestone

Keep Step 34 open. P2 should compare panel replacement, retained instant changes and retained choreography on matched content. Start with synchronized versions of a physical mechanism and a simulated CI trace. Keep recorded workflow evidence distinct from hypothetical changes. Hold out subject names, paraphrases and combinations of constraints. Record first-attempt validity, repairs, time to meaningful motion, identity retention, next-state prediction and tracking after interruption. Test participants separately from renderer checks. P3 training decisions depend on isolating model errors from renderer, timing and admission failures.
