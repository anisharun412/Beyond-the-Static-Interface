# Nested visual explorations · 0.10.0

In 0.11.0, a linked scene also remembers a newly grounded detail or an explicit reference removal without requiring another branch visit. This preserves the playback sample at the same revision. The branch's original context occupies one of the eight recent-message slots when the window fills.

## Using the bottom dock

**Explore** is available for a saved scene outside history or beat review. A click opens a separate child chat. A selected mark provides the topic, otherwise DyUI uses the focused object. Type the follow-up in the child. Enter in the parent retains the existing behavior for edits and ordinary conversation. Local previews must be saved first.

- **←** returns one level. The ancestor buttons jump directly to a higher level.
- **Branches** lists direct children. To visit a sibling, return to the shared parent first.
- Each child is a real chat. It can be reopened, renamed and archived in Chat. Restore an archived level from Chat history before navigating back to it.
- A child starts with an excerpt of the parent topic and detail in its transcript. The excerpt may accompany the next question sent to a configured provider. Creating or reopening a child sends no question by itself.
- The bottom dock is hidden in Work, frozen history and beat review. Leave review to explore the current scene. The original draft stays in the original session.

## Ownership and recovery

The host validates the active view, revision, focus and selected reference. It starts a fresh controller or verifies the destination event chain before changing the active session. The new session inherits the source project. A single SQLite transaction changes session statuses, writes the outgoing position and, on creation, records a child edge and context message. The edge retains the parent revision. Child events cannot update parent objects. A fresh view ID invalidates commands from the previous display.

The parent retains its own mutable head. A later intentional edit in the parent advances that head. Returning then opens its current revision, and the earlier revision remains in History. A saved reference can be reused only within its original session at the same revision. The historical anchor in the child's transcript is descriptive and confers no mutable access.

For linked scenes the shared player stores its timeline key, cue and progress in SQLite when paused and periodically during playback. Navigation captures the current sample with the outgoing position. Restoration requires matching timeline identity and valid bounds. Reduced motion shows a settled pose. Starting playback again is deliberate. Voice remains opt-in. The legacy local checkpoint is still available for unrelated scenes.

## Verification procedure

Use a separate identifier for the debug harness. Never direct the fixture at the production database.

```powershell
cargo +stable test --locked -p dyui-scene-store -- --include-ignored
cargo +stable test --locked -p dyui-desktop nested_explorations
npm.cmd run check
npm.cmd run test:scene-ui
New-Item -ItemType Directory -Force target | Out-Null
'{"identifier":"dev.dyui.desktop.smoke"}' | Set-Content -Encoding ascii target/explore-smoke.json
npm.cmd run desktop:build -- --debug --no-bundle --config ../../target/explore-smoke.json
node tests/installed-windows.mjs --isolated-build --explore
```

The Windows fixture creates three local notes across three chats, checks drafts after relaunch, jumps to the root, reopens both children and adds an independent sibling. The native tests check rejection of a forged selection and writes from an obsolete display. Run live prompts separately with an authorized provider.

## Verification results

The Windows x64 release upgraded 0.9.2 to 0.10.0. A pre-upgrade SQLite backup was retained. The installed executable matched the build with Tauri's NSIS marker applied. All 21 controller resources matched by SHA-256.

- The 178 JavaScript tests and all 22 scene-store tests passed, including the controller round trip. The targeted native exploration test passed. The full desktop Rust suite was not rerun.
- The browser workspace test passed at 390 and 1280 pixels. The paired stage test reported no collisions or drift in 56 sampled frames. The mechanism test passed 49 hinge positions. The isolated Windows fixture passed the CPU → Cache → SRAM procedure above.
- In Auto mode, the first live DeepSeek cache request failed after 53.5 seconds with malformed tool data. The app displayed the error and did not commit a scene. A simpler question in the same chat succeeded in 69.3 seconds. It produced a three-cue stage plot, a weak representation of a cache miss.
- Selecting the second caption and opening Explore created a child. A question about an SRAM read produced a model and signal view with five shared cues in 99.3 seconds. A third level held a draft only. This verifies branching and display behavior. The model's circuit assumptions and teaching quality were not independently validated.
- A fresh WebView directory reopened the third level from the migrated database. A jump to the root restored its selected caption, paused second cue and draft. Reopening the child and grandchild recovered their drafts. A second return to the root gave the same result. No prompt was sent during this restart test.
