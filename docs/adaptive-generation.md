# Adaptive generation · Step 32

The [Step 33 follow-up](visual-evaluation.md) covers the specialist failures below and the installed comparisons after changing its drawing contract.

In a fresh Auto chat with a DeepSeek Chat Completions model, ask “An empty three-line direct mapped cache receives blocks 3, 0, 3, 3, 2. Track cumulative hits and misses.”

1. The opening shows the three empty lines. Advance to the second opening cue and select **Line 0 · Block 3**.
2. Wait for **Scene ready**. The inspected line should stay selected. Choose **Continue to scene**.
3. The first request has filled line 0. The next request, block 0, displaces block 3. Step back to compare. The last request fills line 2. Expect one hit and four misses.
4. Repeat without touching the preview. The transition should happen at a reading boundary. If the next scene takes longer, the opening holds its last checked readings. With reduced motion, continue explicitly.

## What can start early

| Opening | Source of the readings | Concurrent work |
| --- | --- | --- |
| Recognized cold direct-mapped cache | Independently checked simulation of the supplied block sequence | The first DeepSeek request designs the artwork |
| Eligible numeric illustration | Computed signal labels from the validated standard view | A specialist proposes a drawing and its motion |
| Eligible Director walkthrough | Actor states from the compiled explanation plan | A staging specialist decorates those actors |

The [broker](../services/scene-controller/opening.mjs) publishes at most two initial readings, leaving at least one cue in the final scene. The cache opening can precede the first provider call. The other routes need a valid initial model or plan first. They overlap only the remaining work. No extra model call is made for a preview. Ordinary replies, text-only mode, existing scenes and resumed or selection-scoped turns use the existing paths.

These checks establish consistency with the input or computed model. They cannot independently prove the assumptions of an arbitrary model or the factual accuracy of every generated explanation.

## Display, interruption and recovery

The [native host](../apps/desktop/src-tauri/src/opening.rs) validates a single bounded, text-only event on the admitted request's progress channel. The [opening player](../apps/desktop/src/OpeningPlayer.tsx) displays it in Chat. It has no scene authority. Inspecting a reading pauses the preview locally. Persistent selection, follow-ups, narration and history use the committed scene.

The preview does not wait on a speech engine or keep a provider connection open after completion. A matching receipt can wait locally while the user inspects a reading. A fast reply leaves the current caption time to finish. A slow reply leaves the final available step on screen. A failed turn can leave an explicitly unsaved opening for inspection. Cancelling clears it. The full scene is saved through normal admission even if the preview is paused. On restart only the durable scene and its normal checkpoints can be recovered.

[Playback](../apps/desktop/src/cinematicTimeline.ts) checks the title, cue captions, reading identities and values against a single committed track. A changed prefix starts at the beginning. Explicit replay positions and saved checkpoints take priority. The full timeline remains seekable. The preview is a short lead-in to a complete commit. It does not stream unvalidated token fragments or save speculative events.

## Verification

Run `npm run check`, `npm run test:opening`, `npm run test:scene-ui` and `npm run test:stage-pair` on Windows with Edge. Run `cargo +stable test --locked -p dyui-desktop -- --test-threads=1` for the native suite. The browser test delays readiness through both cues, inspects an earlier reading, delivers a late receipt, then tests an early result, reduced motion and failure. The specialist test uses a deferred response and invalid art to exercise the checked fallback.

## Installed trials

The following observations used the saved DeepSeek V4.1 Flash Free connection in fresh Auto chats on Windows. Timings are measured from pressing Send in the automated WebView check. They include local startup and scheduling. “Ready” means the Continue button appeared for an inspected preview. For unattended playback the test measured the appearance of the actual scene. Each row is one trial, so these are functional checks and do not establish a speedup.

| 0.14.0 question | First preview | Result | Observation |
| --- | ---: | ---: | --- |
| Three-line cache, 3, 0, 3, 3, 2 | 1.98 s | Ready at 14.90 s | Selected line 0 held for a further 2.3 s. Both tracks continued at cue 3. All six snapshots matched. |
| Two-line cache, 0, 1, 2, 1 | 8.28 s | Scene at 32.16 s | Automatic continuation at cue 3. Five snapshots matched, including the final hit. |
| Kahn's algorithm, A → B → C | 27.72 s | Ready at 31.64 s | The staging proposal was accepted. Both tracks continued at cue 2. All six cues played, ending with an empty queue and order A, B, C. |
| Cooling, first attempt | 43.88 s | No commit | The host reported lost focus. The turn timed out and left no scene events. |
| Cooling, foreground retry | 37.87 s | Ready at 55.76 s | One model rejection preceded a usable model. The specialist failed the format check. The standard views continued at cue 2 and showed 90, 55, 37.5 and 28.75 °C. The custom-art acceptance assertion failed. |

In 0.14.1 a trip through Work pauses and retains the opening. The drawing specialist receives the actual signal names in its tool schema and example instead of a fixed temperature identifier. The rejected provider payload was not retained. Its exact formatting problem is unknown.

### Installed 0.14.1

- The initial three-line cache attempt was rejected before message admission with “The scene changed.” The database contained the draft and no new message or event. Reopening that draft and retrying in the foreground succeeded. The cause of the first rejection remains unconfirmed.
- The three-line cache preview appeared at 2.27 s. Switching to Work and back retained the selected block and the readings. The result was ready at 20.79 s. Both views continued at cue 3. All six snapshots, backward seeking and keyboard selection passed. One HTTP 200 request used 1,009 input and 435 output tokens.
- Cooling showed the model at 30.98 s and the final result at 54.44 s. The two tracks advanced to cue 2. All four temperatures and gaps matched. Three HTTP 200 calls used 4,591 input and 3,216 output tokens in total. One model proposal was rejected. The specialist again fell back on format, so the additional test requiring a custom moving thermometer failed. The schema change alone has not demonstrated higher artwork acceptance.
- The 0.14.1 x64 NSIS installer SHA-256 was `99048DCA3F44839C6A38918C3636AEF294AACE82FAA5D165A8BE21BA0A51461C`. Local release builds used zlib compression. The executable and all 21 bundled controller files matched. Both upgrades used SQLite backups. The final audit found all 109 pre-Step 32 session heads and drafts, 337 messages and 105 event hashes unchanged. Integrity and foreign key checks passed. The synthetic chats were retained.
- TypeScript, all 202 repository tests, the web build and the opening browser regression passed on 0.14.1. The broader scene smoke test and paired-stage test passed during the 0.14.0 cycle. Six targeted native tests passed, including the opening validator, foreground policy, switching, linked drawings, sequential beats and metrics. The remaining 50 native tests were filtered out.
