# P2 • Synchronized alternatives and understanding after interruption

Continue with the [human pilot handoff](semantic-scene-human-pilot.md) on `codex/human-pilot-p2`. The engineering work below was completed on `codex/interruption-study-p2` from P1 commit `64cc525`. Check the actual branch, pending edits and Git history. Read the [original research record](design/LIVING-SCENE-RECORD.md) §§1–3, 5.6–5.9 and 8, [ADR 001](design/ADR-001-interactive-explanations.md), the [P1 handoff](semantic-scene-p1.md) and the [pilot protocol](interruption-pilot.md). The research question concerns a viewer's understanding of change across an interruption. Keep model generation, renderer behavior and human learning as separate outcomes.

## What is implemented

- `bbe1fc0` adds alternatives, alignment, shared slider readouts and opt-in native provider trials. [Capability planning](../services/scene-controller/src/capability-plan.ts) recognizes explicit paired routes and opposite wiring. The [compiler](../services/scene-controller/src/alternatives.ts) validates the pair before the [broker](../services/scene-controller/windows-turn.mjs) submits one beat with two distinct aliases. The second node refers to the first. A partial receipt cannot confirm the pair. The nodes keep their native component versions and independent selection scopes.
- [Admission](../services/scene-controller/src/gate.ts) retains both matching Performance actors in Focus for the linked pair, as long as explicit pins and comparisons permit it. The [timeline](../apps/desktop/src/cinematicTimeline.ts) retains one cue index and group progress. A single transfer per side uses the same departure and arrival fractions, even when the caption durations differ. The renderer records the remapped local time for exact grounding. Paired slider readouts and the broker both use [painted contact geometry](../packages/choreography/src/studio.ts). The readouts assume a linear track and negligible load. They show a fraction of the terminal voltage span.
- `cb7c60e` adds an offline, opt-in six-trial pilot, 36 counterbalanced allocations, local JSON export, validation and descriptive scoring. The [workspace builder](../tools/build-pilot.mjs) embeds frozen synthetic scenes and timing. The [pilot](../tools/evaluation/src/pilot.tsx) uses a controlled diagram and the [scorer](../tools/evaluation/src/score-pilot.mjs) keeps reduced-motion sessions separate. No participant was recruited. No responses were collected from people.

## Try it

In a fresh Auto chat on a build from this branch, ask “Compare two synchronized simulated CI workflow paths in 2 cues. Reference path: Commit to Build to Deploy. Alternative path: Commit to Build to Review. Keep every actor visible. Use these exact labels.”

Pause during cue two and select Build on B. Ask “Focus on the selected Build actor in this cue of the hypothetical version only. Keep the reference unchanged.” Both paths are illustrative simulations. Nothing runs in a repository or a CI service. An actual recorded workflow and a hypothetical descendant with preserved execution provenance remain future work.

For a mechanism, ask “Compare a linear potentiometer with reversed wiring side by side in 4 shots. In the reference the left terminal is positive. Move the wiper right. Show a cutaway and a close-up.” A and B use one authored design. The host derives the opposite polarity, recompiles the explanations and displays complementary output percentages.

For the human pilot, run `npm run pilot` and open `target/interruption-pilot.html`. See the [researcher field guide](pilot/field-guide.md) and [protocol](interruption-pilot.md) before collecting data. Use `target/pilot-results.html` for offline scoring and synthetic practice. Use `npm run pilot:score -- file1.json file2.json` with explicit local exports. Never commit individual response files.

## Saved DeepSeek trials

[Fixed prompt set](../tests/p2-prompts.json) and [native assertions](../apps/desktop/src-tauri/src/tests.rs) run on temporary databases. The fictional Jacquard archive and the damper jig were new combinations for this trial set. This is a small directed test, not a blind model benchmark or evidence that the provider has never encountered these subjects.

| Task | Provider calls | First commit | Turn time | Verified outcome |
| --- | ---: | ---: | ---: | --- |
| Simulated CI paths | 1 | 4.382 s | 10.82 s | Two paths with the same initial handoff and different final destinations |
| CI selection after restart | 1 | 41.018 s | 49.77 s | B's cue focus changed. A and all other fields survived another reopen |
| Fictional Jacquard archive | 1 | 3.186 s | 8.58 s | Three handoffs on each path, divergence at Card and convergence at Vault |
| Clavichord felt damper jig | 1 | 19.843 s | 25.30 s | Material coupling, shortening on shot two and return to rest on shot three |
| Reversed slider wiring | 2 | 29.901 s | 36.02 s | One local drawing rejection before success. Same parts and sweep, opposite high ends and output trends |

Each turn made one host submission. No transport retries or host rejections were reported. First commit is the controller metric. Turn time includes the native question call, excluding reopen. Neither measures first visible motion. The trials verified persisted data and injected native hits. They did not test the installed profile. The later readout change extracted the existing contact calculation into a shared helper. The independent browser fixture checks the displayed percentages. Do not present its screenshots as provider output.

When provider use is authorized, rebuild the bridge and run the opt-in tests serially.

```powershell
cargo rustc --locked -p dyui-desktop --bin dyui-desktop -- -C debuginfo=0
cargo test --locked -p dyui-desktop live_deepseek_p2 -- --ignored --nocapture --test-threads=1
```

## Verification and limits

- All 542 offline JavaScript tests passed across two invocations of the pinned Node runtime. The full run passed 527 cases but timed out during the Studio file's guest setup. All 15 Studio tests passed on their own. The 100 ms guest limit is unchanged. A single clean suite run remains unverified. Earlier runs caught missing-title handling in narration fixtures and an evaluation package import boundary. Both were corrected and passed on rerun.
- `npm run test:pilot` passed in headless Edge. It verifies phase alignment with unequal captions, exact local hit sampling, coupled pause, seek, narrow layout, checkpoint recovery, reduced motion and complementary slider readings. Its scripted session exercised withdrawal, six tasks, delayed recall, scoring and local export with zero HTTP requests. No synthetic response file is included in Git.
- `npm run test:performance` verified selectable marks and text bounds in 130 frames. All 12 layouts had zero observed out-of-bounds or overlapping targets. Commit `cb37d4a` changes the test to click the moving Cinema actor at its painted coordinates. Waiting for a stable bounding box had allowed the same actor to advance into the next cue twice.
- The final Windows debug bridge rebuilt successfully after extracting the common sampling helper. Five offline native checks passed with `cargo test --locked -p dyui-desktop -- --test-threads=1 linked_drawings authored_motion_recovers comparison_cannot_hide semantic_stage a_moving_selection`. The complete native suite was not run. The four provider trials ran before the final UI readout and helper extraction.
- TypeScript and the production frontend build passed. Vite reported dependency directives and large chunks. Use the workspace's pinned Node runtime on Windows. For native tests, Edge and temporary Work paths use the Windows host.

### Scope

The paired path tool handles 3–8 visible actors with 1–6 aligned handoffs per path, the same source, continuous directed edges and at least one different destination. Each side remains independently editable under P1 semantics. A later edit to one cue does not infer downstream changes. Review downstream consistency after edits. The mechanism comparison currently supports the four-shot linear slider. Other comparisons retain their existing paths. The paired tools operate on fresh eligible prompts. They do not branch arbitrary existing recordings.

This work is local. The pre-existing README, IMPLEMENTATION_PLAN, visual research report and IEEE article directories are separate. No installer, profile migration or remote push is included.

## Next work

Keep Step 34 open. Pilot the protocol with consenting participants before claiming a comprehension benefit. Report prediction, tracking, recall, response times, presentation flags and ease separately. The replacement arm changes positions and recreates the panels, so its contrast combines two effects. The retained instant versus retained motion comparison is the cleaner motion test. Use the pilot to refine tasks and estimate variance before a powered study. Add a real recorded workflow baseline with explicit provenance and a separate hypothetical branch. Defer P3 training decisions until errors in generation, admission, playback and comprehension can be distinguished.
