# Testing and deploying the Windows app

## Verify the provider before a live test

The controller files staged under `apps/desktop/src-tauri/gen/controller` must match the resource hashes compiled into the installed Rust host. Version 0.15.44 failed this check locally when a debug build rewrote the staged provider during release packaging. Discard that package. From 0.15.45, both profiles emit identical provider bytes for a given revision. The native host admits offline requests only on debug builds with a disposable profile. It clears inherited variables and transmits its decision on the private pipe. The runner rejects inconsistent flags and refuses fixture requests carrying a key or provider route.

Use one source revision throughout a build. Finish the production web build before starting the preview tests. Run the Windows native tests and release packaging sequentially. The Windows workflow checks that the debug, release and staged provider hashes agree. After installation, check every controller file against the release directory before opening a live chat.

```powershell
$source = (Resolve-Path 'target/release/controller').Path
foreach ($file in Get-ChildItem -LiteralPath $source -File -Recurse) {
  $dest = Join-Path "$env:LOCALAPPDATA\DyUI\controller" $file.FullName.Substring($source.Length + 1)
  if ((Get-FileHash -LiteralPath $file.FullName).Hash -ne (Get-FileHash -LiteralPath $dest -ErrorAction Stop).Hash) {
    throw "Installed file mismatch: $($file.Name)"
  }
}
```

## Step 25 · Request diagnostics

Run `npm.cmd run check` before `npm.cmd run test:scene-ui`. The latter serves the production web build. The [turn tests](../tests/turn-meter.test.mjs) exercise cumulative streaming usage, missing counts, compact retries, cancellation, request limits, private fields, stale specialist results and evaluation traces.

On Windows, run `cargo +stable test --locked -p dyui-desktop turn_metrics`, then `cargo +stable build --locked -p dyui-desktop` and `node --test tests/agent-windows.test.mjs`. Wait for the suite to finish before rebuilding the executable. The packaged provider fixtures use a disposable key and no live account.

To verify the complete local display path without installing or changing a saved connection, run the following in PowerShell from the repository root.

```powershell
'{"identifier":"dev.dyui.desktop.smoke"}' | Set-Content -Encoding ascii target/step25-smoke.json
npm.cmd run desktop:build -- --debug --no-bundle --config ../../target/step25-smoke.json
node tests/installed-windows.mjs --isolated-build --turn-metrics
```

The debug-only fixture makes zero HTTP requests. Confirm that Settings shows unavailable token counts. This test cannot establish live usage, latency or provider support for subagents.

## Executable models · 0.9.0

Use the same build and test commands below. The [model tests](../tests/model.test.mjs) include an analytical voltage reference, a vector cache trace and a thermal model. The browser suite checks actual text bounds and selectable region counts at each visible cue. The packaged worker suite uses a loopback provider fixture to reject a failing intermediate state and then accept a corrected visual pair.

For a live check, use a fresh chat for each prompt and keep the response format on Auto. Ask about a 5 V step through 1 kΩ and 1000 µF, a direct-mapped cache with two empty lines and references 0, 1, 2, 1, or the [cooling example](engineering-scenes.md). Check the following separately.

- Look for a Model title and computed readouts with region IDs containing `-v-`. Custom artwork has `-art-` IDs. A single computed history is a valid fallback but does not demonstrate original artwork.
- Check the capacitor at three seconds against 5 × (1 − exp(−3)) V and 5 × exp(−3) mA. The cache should end with one hit and three misses. The cooling example should end at 28.75 °C.
- Select a reading, pause, resume, seek and switch chats. Restart the same isolated build, compare the saved cue titles and verify playback stays paused at the saved step. Never use a live provider response as the independent reference for the calculation.

The packaged checks do not require or access a live provider key. The optional live test uses the connection saved by the desktop app.

For the 0.9.0 verification, TypeScript checking and 165 Node tests passed. The 14 packaged bridge tests passed with local fixtures. Ten targeted native tests passed with 43 filtered out. The full native suite remains a separate release gate. The Edge checks covered the scene, playback, interactive compositions, paired controls, figures, mechanisms and performance, including 130 simulation frames. See [the live results](engineering-scenes.md#windows-verification-for-090) for the provider limitations.

## Simulation checks · 0.8.0

After upgrading a local checkout, refresh workspace links with `npm.cmd install --ignore-scripts` if `@ls/simulation` is missing. The [layout fixtures](../tests/bound-layouts.mjs) run through the real QuickJS guest in the simulation and browser tests. Check that replay returns equal snapshots and that corruption of labels, meters and physical samples fails before save. The packaged worker test also requires an agent-authored shape after a rejected count. A generic illustration passing the Studio checks does not establish that it used state bindings.

To distinguish a custom layout in an isolated WebView test, inspect the rendered Studio region IDs. Guest artwork uses `cue-N-art-` followed by the mark identifier. Bound readouts have their own roles. Compare two prompts with the same action sequence and different design briefs. Confirm the same values, differing shapes, selection pause, synchronized seek and restored cue. Never export credentials or an existing user conversation into test fixtures.

From the repository root run `npm.cmd ci` on a fresh checkout, then `npm.cmd run check`. For just the executable examples use `node --experimental-strip-types --test tests/simulation.test.mjs`. This suite runs locally using the project dependencies. It never reads saved credentials. Run `npm.cmd run test:performance`, `npm.cmd run test:composition` and `npm.cmd run test:stage-pair` with Microsoft Edge installed. Run `cargo +stable test --locked -p dyui-desktop -- --test-threads=1` before the installer build.

For live verification, use a separate Tauri application identifier and a synthetic chat. A production build can still use the native saved connection and consume quota. Verify the model shown in Settings before sending a prompt. Use the examples in the [engineering guide](engineering-scenes.md) and record actual marks, responses, failures and the reopened position. Keep keys, user profiles and diagnostic logs outside source control.

The agent bridge suite uses only local fixtures. Wait until the release build has finished packaging before running the following in PowerShell from the repository root. On Windows an active bridge process can prevent Tauri from restoring the executable after NSIS packaging.

```powershell
$env:DYUI_TEST_RELEASE = "1"
node --experimental-strip-types --test tests/agent-windows.test.mjs
Remove-Item Env:DYUI_TEST_RELEASE
```

## Engineering scenes · 0.6.0

Follow the [offline and optional live checks](engineering-scenes.md). Run the native tests before packaging. The release and test builds both publish resource hashes in the generated controller directory. Build the Windows installer with `npm.cmd run desktop:build`. A local NSIS compression override can be passed with `-- --config ../../target/local049.json` when that file contains `{"bundle":{"windows":{"nsis":{"compression":"zlib"}}}}`. The installer includes the guest engine in the SDK worker. No remote script loader or WebView CSP exception is required.

## Cinematic scenes · 0.5.2

Run `npm.cmd run typecheck`, `npm.cmd test` and `npm.cmd run build`. Once the web build finishes, run `npm.cmd run test:performance`. The Edge fixture renders an original spark and lamp, tracks a small particle, pauses the camera on selection, verifies the receiving lamp changes color, then checks reduced motion and narrow layout. Images and measurements are written under `target/performance`. The fixture is independent of live model quality.

Run `cargo +stable test --locked -p dyui-desktop -- --test-threads=1` before `npm.cmd run desktop:build`. Finish one before starting the other. Native tests and packaging use the same generated controller directory, and both check the hashes of their own build. A release build during native tests caused six resource failures in the first run. All 47 passed on a separate 0.5.0 rerun. Four directly affected native tests passed again on 0.5.1.

For a live check with an authorized connection, start an empty Auto chat. Ask how a bee carries pollen between flowers, then use a separate fresh chat for a lighthouse guiding a boat in fog. Check that the subject is actually drawn, that the camera moves with the action, and that clicking an actor holds the frame. Seek to the end and back, reopen the chat and verify the recorded drawing. Never infer generation success from an HTTP response alone.

### Installed results · 15 December 2026

The 0.5.2 x64 NSIS package built with the local zlib override. SHA-256 was `8E92ED7CCEE721758F07BE610479E14FB92249C8214C1604DB18EA4F63EBE5BA`. The installed version and all 18 controller resources matched before the separate native test run. TypeScript and 116 repository tests passed. All seven Edge suites passed. The performance suite found zero overlap or out-of-bounds targets across 12 sampled layouts. The four targeted Windows tests passed on 0.5.2. Vite retained its production chunk size warning.

The saved DeepSeek V4.1 Flash Free connection generated both scenes in Auto without an explicit visual request. The lighthouse had 16 actor shapes and eight scenery layers. A bee attempt failed with malformed tool JSON. A fresh chat with the same prompt produced 32 actor shapes and nine scenery layers. Each successful scene used wide, push and track, with three different settled camera transforms. Selection held playback and Play advanced it. Sampled labels and targets were inside the board and separate. Reopening each scene reproduced its title, cue captions and scenery paths. The successful requests reached first presentation in about 57 and 33 seconds respectively. These observations do not imply guaranteed generation, immediate streaming or physically precise animation.

The test harness used isolated WebView data with the installed native profile. The pre-upgrade SQLite backup verified all 81 original session IDs, heads and drafts, 258 messages and 69 event hashes after testing. The seven synthetic test chats were archived and the original active chat restored.

## Motion and semantic planning

### Installed check · 0.4.21

All six Edge suites passed on the final source tree. The performance suite found zero measured target or label overlaps and zero out-of-bounds targets across nine layouts, including the external sunlight case. These checks cover sampled states and do not certify every possible frame or prompt.

The Windows x64 NSIS package was built with the local zlib compression override. Its SHA-256 was `96321DDE6D1079BD9BA4CD54DAAA41C67D427D0BAEF138A6C39B9851AF37CE00`. The installed version and all 17 controller files matched. TypeScript and 111 repository tests passed. Five targeted native tests ran during this upgrade. The production build retained Vite's large-chunk warning.

With the saved DeepSeek V4.1 Flash Free connection, a fresh question about the Sun driving the water cycle produced a five-cue animation, tool result and written answer. Cloud selection paused playback and Play advanced to the next cue. The earlier saved DeepSeek scene also reopened with one Sun and the cloud above the ocean. Both retained one event each. DeepSeek used local checks only. The saved Groq connection was exercised in earlier builds of this upgrade.

Both database snapshots passed SQLite checks. Comparing the latest snapshot against the final profile preserved all 79 previous session IDs with their heads and drafts, 252 messages and 67 event hashes. The 10 synthetic chats from the upgrade were archived and the most recent pre-install active session restored. The checks did not record API keys.

Run `npm run typecheck`, `npm test` and `npm run test:performance`. The Edge suite writes examples under `target/performance`. It covers a legacy zero-progress startup record, actor visibility, pausing, resuming, reduced motion, preview size and measured collisions. Compare the live and review PNGs. A layout pass measures target rectangles and labels, not the instructional quality of the scene. To run the focused Windows tests use `cargo +stable test --locked -p dyui-desktop -- --test-threads=1 vision_preview cycle successive_sdk`.

For an authorized installed test use a new chat with Auto and a supported Groq model. Ask how water travels from the sea into clouds and returns. A passing test requires a visible running explanation, Cloud selection, a later cue after resuming and exactly one accepted save. Check the transcript for a reply derived from that save. Repeat with an unrelated loop to check the choice of artwork. A model success or review verdict alone is insufficient.

## Semantic and perceptual review

Use `npm run test:performance` to render the settled circuit and cycle previews under `target/performance`. Compare them with the visible fixtures. Check arrow direction, labels, the two failed lamps and the lit parallel lamp. The native review command accepts one reply token per frame. Test aborting a turn during review or during the cancellable Groq wait. A stale or cancelled result must never produce a new scene event.

Run `npm test` for model isolation, endpoint and verdict checks. Run `npm run test:figures` in Edge to generate `target/figures/review-lamp.png` and `target/figures/review-fan.png`. The test modifies page content and verifies identical output bytes. Use `cargo +stable test --locked -p dyui-desktop -- --test-threads=1 vision_preview diagram_check repaired_layer nested_parts generated_figure` for native preview rollback, substitution, repair and restart checks.

For an authorized live check, choose a fresh chat, enable visual review in Models and submit a synthetic illustration. Inspect the `dyui:vision` performance marks and the actual saved geometry. Check that a rejected draft produced no event. A correct result on the first try demonstrates a successful review only when a review verdict was actually observed. Treat rate limits, uncertain results and unsupported providers separately. Restore the prior review preference after testing.

### Windows release check · 0.4.15

Built with `npm run desktop:build -- --config ../../target/local049.json`. The optional local config selected zlib NSIS compression only. The x64 installer SHA-256 was `F16616E220AA276D41704356151DC4FE916256BA80189DFC30FB5C8FAB6C6F61`. Installed version and hashes of 17 controller resources matched. The final JavaScript suite passed 109 tests. The six Edge suites for figures, scene UI, mechanisms, performance, stage pairs and live stages passed. TypeScript checking and all 46 Windows desktop tests passed during this upgrade before the last provider adapter changes. An initial guest execution timeout under compiler load cleared on rerun with no change to the budget.

The SQLite comparison preserved all original drafts, session heads, statuses, 189 messages and 52 event hashes across 57 sessions. The ten new synthetic chats were archived and the prior active session restored. The [alignment review](living-scene-alignment.md) records both successful and rate-limited live runs.

## Visual review

Run `npm run test:figures` to check a hidden status lamp, a rotating tip behind a shield, transient contact, duplicate shapes, timing dependencies, cancellation, multi-drawing rejection and the repair limit. Run `npm run test:mechanism` for selection and playback. Finish the web build before starting `npm run test:scene-ui`, which reloads the built assets.

On Windows run `cargo +stable test --locked -p dyui-desktop -- --test-threads=1 diagram_check repaired_layer nested_parts generated_figure`. This includes rejection of invalid permutations, one saved revision on duplicate delivery, and reconstruction of the repaired design hash after restart.

In an authorized live test, check the `dyui:visual-review` performance mark. Its detail records the drawing count and maximum local passes used. A zero means no correction was necessary. A `dyui:visual-rejection` mark records an unsuccessful check. These marks contain no drawing content or credentials. Check the actual saved order and verify pointer selection at the previously hidden pose before reporting a repair.

## Nested components

The choreography tests in `npm test` check the moving marker's full bounds against the composer and a third object, narrow gaps and an impassable wall. In `npm run test:mechanism`, inspect `target/motion/clearance.png` for a signal passing above a sensor. The test also measures the moving arm at 49 playhead positions and checks the highlight fallback when the corridor closes.

Run `npm run test:mechanism` for the deterministic switch and fan test in Edge. It checks a three-level tree, concurrent parent and child motion, a delayed indicator, a cross-object transfer, transformed hit testing, pause, resume, replay and static historical and reduced-motion views. It writes the transfer screenshot to `target/motion/transfer.png`. Run `cargo +stable test --locked -p dyui-desktop nested_parts` on Windows for the native save, reopen and selection test.

For an authorized live check, ask for two separate animated illustrations with a clear cause and effect. Verify the saved node IDs, parent links and transfer, then select a moving child. A diagram with arrows alone does not pass this check. Keep provider credentials and user profiles out of fixtures.

## Generated figures

Run `npm run test:figures` with Edge installed. The test exercises the catalog, overlap masking, invalid paths, pointer and keyboard selection, inactive controls and a narrow viewport. Inspect `target/figures/keyboard.png`. Run `cargo +stable test --locked -p dyui-desktop generated_figure` on Windows to exercise native admission, replay, a witnessed reference and reuse after restart.

For an authorized live check use a blank chat and a synthetic object. Verify that its illustrated paths and keyboard controls select matching regions. Ask about the part without naming it. Inspect the response for the name and function of the selected part. In another chat request two independent illustrations. Verify separate identities and a complete receipt, then switch focus and inspect the second drawing. Neither test belongs in automatic CI with real credentials.

## Coordinated playback and display recovery

Run `npm run check`, `npm run test:stage-pair`, `npm run test:performance`, `npm run test:live` and `npm run test:scene-ui`. The paired test runs two unequal timelines with a read-only copy. It checks frame progress, the speech boundary with a simulated local voice, selection, narrow labels and reduced motion. It cannot verify physical audio or a particular installed voice.

Run `cargo +stable test --locked -p dyui-desktop -- --test-threads=1` on Windows. Let it finish before running `npm run desktop:build`. Debug and release builds place different resources in the same controller folder. Check that the packaged files match the installed resources before rebuilding in another profile.

With explicit authorization for live use, ask “How does the water cycle move water from the sea through the atmosphere and back?” in an empty Auto chat. Check for an actual saved beat, a complete assistant message, visible actors, an ordered return path, pause on selection and a working Play button. Inspect the staged view and saved transcript independently. A synthetic fixture or a provider response alone cannot satisfy this check. To test lost focus, switch away during an admitted question and return to the same chat. A saved scene needs a fresh verified display before accepting a new write. The redraw must never trigger a second model request. Keep provider rejection bodies, raw credentials and real conversations out of test artifacts.

## Formatted replies

After building the isolated executable described below, run `node tests/installed-windows.mjs --isolated-build --markdown`. This scenario checks the Chat transcript, history dialog and Work result with the same Markdown fixture. It exercises code copying with a test clipboard, literal HTML, inert images and links, restart and a 390-pixel viewport. The separate `--shell-scenes` and `--desktop` scenarios check scene switching and session recovery. No live credentials are required.

## Chat and Work

Use `node tests/installed-windows.mjs --isolated-build --chat-auto` after the isolated build below. It checks repeated New Chat and Ctrl+N against SQLite, a greeting, an explicit text-only selection, a natural-language opt-out, and a visual answer followed by chat recovery. The offline transport checks High effort on the eclipse request and returns HTTP 429 after the first saved beat of a separate request. Check that the saved scene remains accessible after dismissing the error.

For the live Auto check, use an authorized connection and a blank chat per question. Record the provider, model, effort, visible output and saved events. Ask about a transfer, a comparison, a quick fact and a mechanism with an explicit text-only instruction. Avoid visual keywords in the first three questions. Check that the transfer has ordered cues and that comparison alternatives can be inspected independently. Count a committed beat without a final response as partial. A single question can make multiple billed requests. Space trials to respect provider limits and keep live calls out of CI.

Build an isolated desktop with `npm run desktop:build -- --debug --no-bundle --config ../../tests/tauri.smoke.json`. From the repository root run `node tests/installed-windows.mjs --isolated-build --desktop` on an interactive Windows desktop. The test uses an offline transport, the actual native host and a disposable SQLite profile. Leave the labelled test window in focus. Repeat with `--tasks`, `--project-replay`, `--scene-turns` and with no scenario flag for cancellation, project grants, scene updates and offline chat recovery. Run these scenarios sequentially. Production releases ignore the debug profile selector and must never receive the synthetic UI inputs.

Use `--shell-scenes` to exercise the transition from a sample back to Chat, then from a saved scene into Work and back. The same scenario renames a chat and checks that moving it into a new project prevents another background request until explicitly enabled.

Before upgrading a real profile, exit DyUI and take a consistent backup of the database in `%LOCALAPPDATA%\dev.dyui.desktop`. Use the SQLite backup API or preserve the entire closed directory, including any WAL. Keep the backup private. Open the upgraded application and verify session recovery. If reverting to 0.2.12, preserve the newer data first and restore only the pre-upgrade database to the older build.

## Testing Google AI Studio

Run `npm test` for signed sequential exchanges and `cargo test --locked -p dyui-desktop provider_config` for endpoint normalization. The Windows SDK suite includes `node --test --test-name-pattern=Gemini tests/agent-windows.test.mjs` with an offline fetch fixture. Run `node tests/installed-windows.mjs --gemini-settings` with the debug install closed to check preset persistence and credential isolation. If the normal app must remain open, build a separate application identity with `npm run desktop:build -- --debug --no-bundle --config ../../tests/tauri.smoke.json` and run `node tests/installed-windows.mjs --isolated-build --gemini-settings` from the repository root. This exercises the uninstalled debug binary. It requires the separate test database before entering any data.

For release verification in PowerShell, set `$env:DYUI_TEST_INSTALLED="1"`, run `node --test --test-name-pattern=Gemini tests/agent-windows.test.mjs`, then run `Remove-Item Env:DYUI_TEST_INSTALLED`. The first fixture supplies a signed call with a `stop` finish and string-encoded operations. It checks the decoded stage, ordered receipt and original signed arguments. The second checks that a malformed function call reaches the host as `gemini_tool` without private response text. These tests use the installed executable in bridge mode and replace network transport with synthetic data. Testing a real model and its quota requires separate authorization.

For 0.2.12 the Gemini fixture checks the actual serialized request for `gemini-3.8-flash`, including low reasoning effort, 8,192 tokens with the scene tool and 4,096 without it. It simulates exhaustion for the previous request shape. A third test forces a length finish inside a tool argument and rejects any attempt to submit that beat. This verifies request policy and failure handling. It cannot measure live model consumption.

## Testing live explanations

Run `npm run check` then `npm run test:live` in a Windows checkout with Edge. The browser tests exercise a moving payment route, actor selection, pause, stepping, replay, reduced motion, narrow layouts and a panoramic eclipse. Preview screenshots go to `target/scene-preview`. The ordinary catalog suite checks malformed data and compatibility with prior identities.

With the matching **debug** installation closed, use `node tests/installed-windows.mjs --living`. Keep the app focused. The test uses a disposable profile and a synthetic upstream, submits an illustrated garden through the SDK, selects Roots by keyboard, updates the same object, inspects history, restarts, checks the restored cue and opens both temporary examples. It does not measure provider creativity. For a separate authorized model evaluation, use previously unseen subjects, check identity and route accuracy, then request the same topic as Mermaid and a free-form drawing.

## Testing Mermaid diagrams

Run `npm run check`, then `npm run test:diagrams` with Edge installed. The test exercises local previews, malformed and disallowed input, animation, keyboard-accessible controls, source and label grounding, and side-by-side and narrow layouts. Screenshots are written under `target/scene-preview`.

For the installed debug executable use `node tests/installed-windows.mjs --diagrams` on Windows with the normal app closed. The test uses a disposable profile and a synthetic SDK provider, submits a flowchart and ER model in one turn, selects a label, requests a scoped update, inspects history, restarts, edits the source locally, adds an architecture diagram and checks persistence. No provider key is required.

## Testing original animated drawings

With the matching debug installation closed, run `node tests/installed-windows.mjs --freeform` from Windows. The test uses the real SDK and controller with a synthetic provider in a disposable profile. Keep the test window in front. The harness activates its own Windows process before attaching to WebView2 because tab activation by itself can leave the native host unfocused. The host blocks visual commits while out of focus.

The first response creates three independent drawings in one beat. The test immediately sends a follow-up on the selected blue star, verifies a golden replacement and inspects the original through History. After reopening, the held beat still shows the selected blue star. **Back to current scene** must recover the gold version and both links. Run `--stories` separately for the compact cycle and its stage-level selection.

The release SDK loopback checks exercise the packaged provider bridge with fixture credentials. They do not measure live model quality or exercise WebView2. For a live review, use a new chat with an authorized model and a subject outside the illustrated vocabulary. Check factual accuracy and watch for missing labels, illegible colors, unnecessary repetition and excessive motion.

## Reproduce the checks

Use Windows x64 with Node 24, npm, stable Rust MSVC, the Windows SDK, Visual C++ Build Tools, WebView2 and Edge. The installed upgrade test additionally needs Python with SQLite. Run from the repository root. The native build embeds controller resources and verifies the optional pinned Windows runtime. Keep optional dependencies enabled.

```powershell
npm ci
npm run check
npm run test:scene-ui
npm run test:live
npm run test:stage-pair
npm run test:performance
npm run test:diagrams
node --experimental-strip-types tests/evaluate-motion.mjs
cargo fmt --all -- --check
cargo +stable test --locked -p dyui-scene-store
cargo +stable test --locked -p dyui-scene-store controller_round_trip -- --ignored
cargo +stable test --locked -p dyui-desktop -- --test-threads=1
cargo build --locked -p dyui-desktop
node --test tests/agent-windows.test.mjs
```

The workspace suite covers contracts, deterministic replay, layouts, motion, data, gateway validation, speech event handling and isolated component descriptions. The speech harness controls browser events, so it cannot confirm audible playback. The native tests use temporary databases, Credential Manager entries, resource integrity checks and restricted workers. The SDK suite runs the packaged CLI with offline responses and a loopback test service. Do not use production keys in these tests. See [component registration](../tools/component-author/README.md) for a manual CLI check.

Run the native host tests serially, as in Windows CI. Concurrent cold starts of private Node runtimes can exhaust the launch deadline. The JavaScript test command also schedules test files serially to avoid competing with the 100 ms guest evaluation deadline. Neither change extends a runtime deadline.

For the alignment checks, use a separate application identifier and disposable profiles. Run each scenario to completion before launching the next. The first uses a deterministic provider to check selection, updates, history and restart. The second exercises object management and verifies that the content event still points to the original note after pinning and restarting. The remaining scenarios check import provenance, selection, refresh and historical values.

```powershell
npm run desktop:build -- --debug --no-bundle --config ../../tests/tauri.smoke.json
node tests/installed-windows.mjs --isolated-build --living
node tests/installed-windows.mjs --isolated-build --objects
node tests/installed-windows.mjs --isolated-build --data-origin
node tests/installed-windows.mjs --isolated-build --csv
```

After a release build, repeat the packaged SDK checks against the optimized binary. This starts the executable in bridge mode without loading the desktop profile.

```powershell
$env:DYUI_TEST_RELEASE = '1'
node --test tests/agent-windows.test.mjs
Remove-Item Env:DYUI_TEST_RELEASE
```

After installing the release, verify the same bridge in its per-user installation directory. This check uses the installed executable, Node runtime and controller files. It sends the fixture requests to the loopback test server and does not open the normal desktop profile.

```powershell
$env:DYUI_TEST_INSTALLED = '1'
try {
  node --test --test-name-pattern="Send hi|named model" tests/agent-windows.test.mjs
} finally {
  Remove-Item Env:DYUI_TEST_INSTALLED
}
```

## Installed smoke tests

Build with `npm run desktop:build -- --debug`. Close DyUI after saving any preview text. Run the generated NSIS setup in `target/debug/bundle/nsis`, using the default per-user location. Run scenarios one at a time. Running SDK tests during packaging can lock files on Windows.

```powershell
node tests/installed-windows.mjs
node tests/installed-windows.mjs --csv
node tests/installed-windows.mjs --csv-evidence
node tests/installed-windows.mjs --provider-settings
node tests/installed-windows.mjs --greeting
node tests/installed-windows.mjs --stories
node tests/installed-windows.mjs --freeform
node tests/installed-windows.mjs --objects
node tests/installed-windows.mjs --scene-turns
node tests/installed-windows.mjs --redirect
node tests/installed-windows.mjs --keyboard-redirect
node tests/installed-windows.mjs --project-replay
node tests/installed-windows.mjs --tasks
node tests/installed-windows.mjs --rapid-commands
```

The illustrated example check exercises a cycle through the packaged SDK, selects a stage by keyboard, restarts and selects another by pointer. The browser suite covers all three relations. Set `DYUI_SCREENSHOTS=1` for captures in `target/scene-preview`.

The greeting check sends `hi` in prompt mode, verifies the cleared draft and absence of scene objects, and checks both transcript entries after restart. The packaged loopback check verifies the outbound model, system prompt, message, and request/response phases. Neither test needs a live connection. For a separate authorized live check, start an empty chat with no private context. A greeting can finish in one exchange. Requesting one two-step flow normally requires another exchange after the tool receipt. Check the provider's usage independently.

For an intermittent offline SDK problem, set `$env:DYUI_TEST_TRACE='1'` before running the installed fixture. Clear it with `Remove-Item Env:DYUI_TEST_TRACE` afterward. The diagnostic stream reports worker lifecycle, elapsed time and stale-turn status. It is restricted to offline test profiles. The test harness itself prints fixture text, so use synthetic inputs.

Only debug builds support the disposable profile flag. The harness launches the installed executable, waits for a new isolated database, then drives WebView2 with Playwright. It cannot validate a native file dialog with physical input, screen reader behavior, audio quality or real billing. Screenshots are written to `target/installed-test`. Disposable databases and WebView folders remain in the profile's test-profiles directory. Never point the harness at a real profile.

For an upgrade test, first run `node tests/installed-windows.mjs --seed-upgrade` on the previous debug installation. Keep the generated fixture manifest and its database. Upgrade to the new debug build and run `node tests/installed-windows.mjs --check-upgrade`. It uses the SQLite backup API and compares every source event hash after reading both revisions. Keep both installers for investigation.

## Distribution and rollback

1. Freeze the source revision and lockfiles. Build on Windows x64 with `npm ci` and the checks above. Close every SDK test and installed app before packaging. Avoid simultaneous debug and release builds because the controller staging directory is shared.
2. Run `npm run desktop:build`. Inspect `target/release/bundle/nsis`. Use `Get-FileHash -Algorithm SHA256` and `Get-AuthenticodeSignature` on the installer. Sign with the publisher's approved certificate before public distribution. Never distribute a debug build as a production release.
3. Before upgrading, close the application and preserve the entire `%LOCALAPPDATA%\dev.dyui.desktop` directory including any SQLite WAL and SHM files. Store that copy privately. Credentials are separate in Windows Credential Manager. Do not export them into a database backup.
4. Test the release in an isolated Windows account. Check startup, offline saves, restart and history. With explicit authorization, use a dedicated provider key and synthetic data to check a pipeline, an eclipse and an ambiguous follow-up. Verify the correct region and data revision. Cancel, switch chats and check late responses. Review high contrast, screen reader labels, local speech, multiple displays and reduced motion.
5. On failure, stop the app and retain the new profile for diagnosis. An older binary may reject the newer schema. Restore a matching backup and installer together in a separate recovery location. Never downgrade by editing user_version or deleting events. Do not discard newer work.
