# P0 • Persistent semantic scenes

Continue with the [P1 handoff](semantic-scene-p1.md) on `codex/capability-planning-p1`. This document records the P0 milestone on `codex/semantic-scene-p0`. Base commit `4746ec2`. See [research record](design/LIVING-SCENE-RECORD.md) §§1–3, 5.2a, 5.7, 5.9, 5.13 and 8. Keep the user's existing documentation and article drafts separate. Never record connection secrets.

## Goal

After interrupting a visual, a person should be able to ask about the precise state they saw, change one relationship, and reopen the result without model generation. Keep the original compiled recording and identities. Reuse the revision checks, admission, offscreen review and event store.

## Implementation sequence

1. Version the Studio contract. Persist stable part identities, relationships, cue bindings and a validated source plan with the recording. Preserve old Studio recordings.
2. Bind pointer and keyboard selection to the rendered cue and fractional time. Validate the witness and derive state deterministically for the scoped agent.
3. Compile edits against the selected graph. Check direction and explicit wiring against the request. Exercise both travel directions, opposite polarities, attachment and follow-up edits.
4. Verify restart and historical playback, run focused and regression checks, and exercise the saved DeepSeek connection with synthetic input and a disposable database. Record outcomes and limits here.

## Implementation handoff

- `a0345dc` registers Studio v3, stores the normalized graph and records fractional time on interactive marks. The old bundled v1 and v2 hashes are explicitly recognized. New fields are forbidden on those recordings.
- `8572a1a` adds scoped relationship updates, deterministic sampling and the live Windows restart test. `879bdb5` adds graph-loss, path-exchange and attachment regressions.
- Work on this branch is local. The original 0.32.1 documentation changes in README, IMPLEMENTATION_PLAN and the visual research report predate the branch. The IEEE folders are unrelated. No installer or remote push is part of this milestone.

### Try it

In a new Auto chat using the configured DeepSeek connection, ask “How does a slide potentiometer work? Show a cutaway and a close-up. The left end is at higher potential. Move the wiper to the left.” Pause during the third shot. Click the wiper, then ask “Where is it right now? Give the position and output as percentages.” Keep the selection or select the wiper again. Ask “Swap the end connections on this slider. Keep the wiper exactly at the selected position. Update the existing animation.” Select the wiper in the updated scene and ask it to slide left or right. Inspect the saved revisions.

The slider assumes a linear track and negligible load. Output is a fraction of the terminal voltage span above the low end. The contact position is sampled from the rendered paths in rail coordinates. On a wiring change the next recording holds that position, subject to the existing 0.01 drawing-unit coordinate precision. The wiring explanation and output update together. Changes are committed as a new version of the same node. The player can replay the new shot sequence from its opening.

### Implementation map

1. [Semantic schema](../packages/catalog/src/semantic.ts) holds stable part IDs, roles, paths, shot relationships, optional coupled spans and electrical assumptions. [Studio](../packages/catalog/src/studio.ts) checks mark bindings, graph references and cycles. [The controller](../services/scene-controller/src/index.ts) recompiles new graph-bearing submissions and compares canonical results before committing. Offline replay uses the stored frames. A future schema or renderer change must preserve old hashes and playback.
2. [Storyboard](../services/scene-controller/src/simulation/storyboard.ts) saves resolved plan data before transient expansion. [Sweep](../services/scene-controller/src/simulation/sweep.ts) translates the entire attached group from a captured origin. Explicit leftward requests and specified high terminals override incompatible compact defaults.
3. [StudioView](../apps/desktop/src/AuthoredView.tsx) stamps progress and entrance time on painted elements. [The hit reader](../apps/desktop/src/proseInput.ts) takes the numbers synchronously. [Native grounding](../apps/desktop/src-tauri/src/presentation.rs) checks revision, presentation frame, cue, part membership and numeric bounds. It trusts the desktop renderer for subframe timing. It does not independently measure the WebView clock.
4. [The broker](../services/scene-controller/windows-turn.mjs) projects the selected pose, part IDs and relevant relationships. [The edit compiler](../services/scene-controller/src/semantic-edit.ts) samples the same interpolation as the player, accepts a narrow patch and recompiles the complete proposal through existing validation and receipt handling. The model gets no authority to choose an arbitrary revision or submit new executable code through this operation.

| Action | Selected target | Change |
|---|---|---|
| `swapEnds`, `setHighEnd` | Wiper, handle, rail or terminals of the compact slider | Reverse wiring or select a high terminal while holding the captured position |
| `slide` | Same slider parts | Travel left or right from the selected position |
| `mount` | A movable detail in an ordinary storyboard | Change or clear a rigid parent binding |
| `frameWith` | Focus of a shot | Set or clear a second framing subject |
| `response` | Coupled material | Adjust the illustrative transverse response in [0, 1] |

### Limits and next work

Graph coverage applies to compatible new Studio storyboards including the compact slider and axial assemblies. Other scene formats, historic recordings, custom compression frames, special pointer/encoder projections, speaker pair fits and printer-specific rendering retain their prior representations. Some compiled drawings cannot fit a normalized plan under the existing schema or byte limits. Only graph-bearing scenes support these edits. Free drawings can expose a sampled mark without granting a physical interpretation. A valid part selection is required. The new patch does not implement arbitrary rewiring, a physical simulator, simultaneous side-by-side versions, workflow branching or unrestricted natural-language interpretation. Explicit constraint checks are strongest for the compact slider. Do not claim universal P0 coverage.

The next demonstration should use two synchronized versions and a selected follow-up, then repeat the exercise on a simulated CI trace. Preserve a clear distinction between the recorded workflow and a hypothetical branch. See [ADR 001](design/ADR-001-interactive-explanations.md).

## Verification record

The saved DeepSeek connection was exercised in a Windows native test with synthetic prompts and a disposable database. The first attempt created the scene but the scoped follow-up stopped locally before a provider request. After freeing disk space from generated debug artifacts and rebuilding the local bridge, the complete test passed.

- Creation took 44.71 s with one submission to the host. The prompt explicitly required leftward travel and the left end high.
- The test closed the host, reopened the recording, grounded the wiper at 40% of the third cue and asked to swap the end connections in place. The update took 54.92 s with one submission to the host.
- A second reopen recovered the same node at revision 2. The right end was high. The start and destination fractions were identical, 0.50227 from the left. The input sample was injected into the native hit path. The Edge test separately exercised real DOM hit extraction. These measurements are per turn, excluding restart. Host submission counts do not count provider retries.
- The automated tests exercise multiple off-center fractions. The live trial happened to be close to the midpoint, where the effect of swapping ends is small. This is a regression test, not a recognition or learning study.
- Edge verified keyboard and moving-pointer samples and 130 simulation frames on the passing run. One earlier Edge run during compilation reported two out-of-bounds targets in the separate cinema push shot. Monitor that timing-sensitive check.
- The full offline JavaScript suite passed 526/526 on the host. The sandbox run passed 503/526, with failures in the temporary Work projects and time-limited guest cases. The serial Windows desktop suite passed 60/60 offline tests and skipped three opt-in provider tests. The new live semantic test passed separately as described above. The two other opt-in provider tests were not run.
- TypeScript and the production frontend build passed. A native debug executable with reduced debug information was built for the bridge. No packaging or installed-profile migration was performed.

For the live test, build the desktop first, then use `cargo test --locked -p dyui-desktop live_deepseek_semantic_scene -- --ignored --nocapture` only when provider use is authorized. Use `npm test`, `npm run typecheck`, `npm run build`, `npm run test:performance` and `cargo test --locked -p dyui-desktop -- --test-threads=1` for offline checks. Prefer the workspace's pinned Node binary. On Windows the native host tests need AppContainer support.

## Subsequent research

The [P1 handoff](semantic-scene-p1.md) records capability planning, constraints, targeted review and cross-format edits. P2 covers held-out subjects and a counterbalanced study of continuity after interruption. Compare panel replacement, retained instant changes and retained choreography using identical content. Measure next-state prediction, tracking, latency to meaningful motion, retries and failures. P3 considers training only after isolating model errors from runtime limits. Keep release hardening separate.

The review found that the compact tool forced a rightward slide, a numeral could change routing, region text was identical at different poses, and exchanging the handle and wiper paths passed the catalog's identity test. These are regression targets. A geometry pass alone cannot show comprehension.
