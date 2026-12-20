# Step 33 · How to compare generated explanations

## What changed after Step 32

The 0.14.1 cooling run recovered the computed values but rejected the specialist proposal. In 0.15.0, separate counters distinguished transport, response, truncation, tool, argument, parts, motion, format and validation failures. The installed retry failed while decoding parts. We did not save provider output, so the exact malformed field is unknown.

Version 0.15.1 introduced a bounded drawing string. Version 0.15.2 adds a shorter way to bind a fill to a signal and separates optional static details from the complete moving object. For example, the following binds the liquid level to a verified signal named T.

```text
rect tube 152 20 24 124 #287aa2 8
level liquid 160 23 8 120 #f95435 T
circle bulb 164 145 12 #f95435
```

The specialist chooses the composition, geometry, colors, paths, motion channels and companions. The controller checks shape fields, assigns each target from its own declaration, looks up the actual signal and evaluates the motion across observed states. Off-canvas or static art, duplicate IDs, invalid signals and conflicting motion fail closed. The original typed and tuple proposals remain readable. There is still at most one specialist request per eligible turn, with a 2,048 completion token budget and a 30 second deadline. The opening remains provisional.

The level is a **relative indicator over the observed range**. The smallest observation keeps a visible fill of up to four pixels. The tallest fills the supplied height. The numeric labels and history retain the actual units. A `level` declaration cannot supply extra samples. For a translating shape, the specialist supplies the channel, key and two limits. The app derives all intermediate readings. A second validation pass includes optional details. Settings and the evaluation summary indicate when only the primary drawing was accepted. Invalid primary art still triggers the verified fallback.

## Run the comparison

Use an authorized Windows test account with the release installed, Node and the repository dependencies available, DyUI closed and a saved DeepSeek Chat Completions connection. Run on a trusted machine. The runner temporarily enables a localhost WebView debugging port. It uses separate WebView storage **and the current DyUI database**. Each live trial sends a fixed synthetic question, may consume quota, creates or reuses a blank chat and leaves that chat in history. The driver checks for a blank Auto chat and a DeepSeek model before sending. Keep the app in the foreground.

```powershell
node tools/evaluation/src/installed.mjs --live graph original
node tools/evaluation/src/installed.mjs --live graph director
node tools/evaluation/src/installed.mjs --live graph delegated
```

Repeat with `cooling` for the moving thermometer task. The exact questions are in [score.mjs](../tools/evaluation/src/score.mjs). Rotate order across repetitions. Keep the model, provider, effort, viewport, app build and machine fixed. Record exceptions. These are three conditions of **one current binary**.

| Condition | Enabled path |
| --- | --- |
| original | General scene tool route with compact routing, opening and delegation disabled |
| director | Compact routing and eligible local opening, no specialist |
| delegated | Normal adaptive policy, including the option to skip the specialist |

A process setting only affects fresh eligible turns. The driver checks the variant echoed by the native metrics channel. Missing confirmation is recorded as unconfirmed. Startup or blank-chat failures before Send exit with a diagnostic and produce no timed trial. Record those separately. A trial after Send writes a new JSON file under `target/trials`. A nonzero exit during inspection needs review even if a scene arrived. Optional `DYUI_CAPTURE_SCENE=1` stores a local field screenshot under target, outside the study record.

## Score and interpret

Collect the trial objects for one version and model in a JSON object with a `trials` array. Include every timed attempt. Reproduce the [0.15.0 pilot](trials-0.15.0.json) offline with the following command.

```powershell
npm.cmd run evaluation -- docs/trials-0.15.0.json
```

- Times start at Send, excluding launch and chat preparation. The first visible opening and first scene are polled at roughly 140 ms intervals. End-to-end elapsed time includes a settling delay of about 1.1 seconds, excluding cue inspection. First commit comes from the worker's separate clock. A missing opening has no latency sample.
- A delivered scene requires a confirmed commit and a displayed node. Failures, text answers and interrupted trials remain in the denominator for delivery. The sum of reported usage across attempts, including failed ones, is divided by delivered scenes. Unknown usage or zero deliveries gives no estimate. Optional `usdPerMillion` requires verified numeric `input` and `output` rates. No dollar inference is made from a model name.
- Graph scoring checks observed output prefixes, non-regression, consistency of a nonempty queue with the next vertex and the final empty queue with A,B,C emitted. It does not establish the quality of the explanation. Cooling compares the four temperature and difference pairs against (90,70), (55,35), (37.5,17.5) and (28.75,8.75). Unrecognized readings are unscored. Custom motion requires a matching artwork ID with a changed SVG bounding box across cues. This proxy cannot detect all motion or establish that the artwork explains the right mechanism.
- For a consenting participant, show the scene without revealing the mode, then run `node tools/evaluation/src/quiz.mjs target/trials/<id>.json`. Each task has two short transfer questions. Append the returned score object to the study's optional `assessments` array once per completed assessment. Do not save participant names or typed responses. A blank response withdraws the assessment. Counterbalance the tasks and avoid repeating the same quiz for one person. Automated correctness is reported separately from human comprehension.

## Installed pilot results

These are individual engineering checks using the saved DeepSeek V4.1 Flash Free connection. No human assessments or verified price schedule were supplied. Samples are too small to rank the approaches.

| 0.15.0 task | Route | First opening | Scene | Calls | Input + output tokens | Observed outcome |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Graph | Director | — | 29.47 s | 1 | 1,704 + 2,892 | Six cues passed |
| Graph | Delegated | 50.73 s | 61.33 s | 3 | 4,707 + 3,700 | Staging accepted, six cues passed |
| Graph | General | — | 52.69 s | 3 | 24,593 + 2,856 | Six cues passed |
| Cooling | Delegated | 38.56 s | 55.99 s | 2 | 2,828 + 4,739 | All readings passed, parts rejected, no custom motion |

The [0.15.1 retry records](trials-0.15.1.json) show why a successful scene is insufficient evidence of a successful drawing. Both installed runs produced all eight correct values. The first rejected motion and the second rejected parts. Neither produced custom motion. Openings appeared at 24.88 and 25.62 seconds. Final scenes appeared at 42.13 and 40.94 seconds. The two trials averaged 7,087.5 tokens per delivered scene.

In a temporary native test profile, an end-to-end question did not invoke the visual specialist. Two isolated specialist attempts with a fixed verified model failed validation and motion decoding respectively. A structural trace showed extra numeric arguments after motion ranges and a design with 17 shapes. After introducing the shorter level declaration and separating decoration, the isolated check passed. These development probes are excluded from the installed comparison. The temporary code was removed before packaging.

### Installed 0.15.2

The [cooling trial records](trials-0.15.2.json) use the same question for each mode. The first delegated scene had eight custom shapes. The thermometer fill heights were 116, 52, 20 and 4 drawing units, with its base fixed at 136. A second rectangle moved horizontally through 176, 216, 236 and 246. Both changes followed the halving intervals. The graph and the drawing showed the final readings of 28.75 °C and an 8.75 °C difference. The geometric check does not show whether a viewer understands the second rectangle.

| Cooling route | First opening | Scene | Calls | Input + output tokens | Observed outcome |
| --- | ---: | ---: | ---: | ---: | --- |
| Delegated | 51.77 s | 66.23 s | 3 | 3,856 + 8,685 | Full artwork accepted, two moving shapes, eight correct values |
| Director | — | 43.94 s | 2 | 20,010 + 5,323 | Eight correct values, no custom geometry detected |
| General | — | — | 4 | 38,496 + 4,944 | Text after 67.88 s, no committed scene |
| Delegated repeat | 30.98 s | 46.88 s | 3 | 4,266 + 3,396 | Validation fallback, eight correct values, no custom motion |

Delegation thus delivered two scenes at 10,101.5 tokens per scene, but only one showed verified custom motion. The general route's token count remains visible even though cost per successful scene is undefined. The validation category on the repeat does not identify the exact field. It would be incorrect to attribute it to a particular coordinate or signal.

### Installed 0.15.3

The controller can now repair a small overrun by repositioning the complete trajectory. A test moved the mechanism up eight units to keep the moving circle inside the illustration. Its fill heights, track offsets and numerical readings were preserved. Oversized travel, an impossible placement and an unknown signal were rejected. The new `fitted` flag distinguishes successful repairs from first-pass acceptance. A `signal` rejection means an undeclared key. A `geometry` rejection covers invalid motion binding or a failed frame check after decoding.

The [two installed runs](trials-0.15.3.json) delivered all four temperature and gap pairs in both scenes. Run one showed an opening at 26.72 seconds and a scene at 37.19 seconds. Nine custom shapes appeared. Two fills changed through 88, 40, 16, 4 and 18, 10, 6, 4 drawing units respectively. Run two showed the opening at 43.05 seconds and the scene at 61.00 seconds. Its art failed geometry validation. The verified fallback preserved the readings. Average usage was 7,202 tokens per delivered scene.

Only one of these two trials produced custom motion. Neither reported a successful automatic fit. The fit is verified in tests, and its effect on live acceptance remains unmeasured. Keep the rejection gate. Before adjusting the policy again, distinguish motion binding, frame bounds and layout review in a larger sample with multiple independent tasks. Do not infer a cause for a particular rejection from a category alone.

### Verification

The local 0.15.2 x64 installer used uncompressed NSIS packaging to shorten local iteration. SHA-256 was `505D337E72F6A33EB7A21AD088274B466F9A7D7836EE3FDAEDAEBCD3F5DC1432`. Before each upgrade we backed up the SQLite profile. After the last upgrade the executable matched apart from the expected NSIS bundle marker and all 21 controller resources matched. The pre-install snapshot retained 123 session heads and drafts, 375 messages and 129 event hashes.

On 0.15.2, `npm.cmd run check` passed type checking, 211 tests and the web build with a bundle size warning. The native bounded-opening and metrics validation tests passed, with 54 other native tests filtered out. During 0.15.1, the browser opening, paired-stage and scene smoke checks passed. The paired-stage check reported zero crossings in 37 frames. These checks do not replace Windows CI, a participant study or repeated independent model evaluations.

The 0.15.3 x64 NSIS installer SHA-256 was `F1E38F02BD7A83505DAD0DA75F5EC470601676F42B6BA2B131FDDC6F9369C3AE`. It used the same local compression setting. The installed executable and all 21 controller files matched the release. All 127 prior session heads and drafts, 386 messages and 135 event hashes survived this upgrade. Type checking, 212 tests, the web build and the same two targeted native tests passed.

After 12 installed trials across the four versions, SQLite integrity and foreign keys passed. All 117 pre-pilot session heads and drafts, 357 messages and 117 event hashes were preserved. The test chats remain in the profile, with the last cooling trial active.

On the final 0.15.3 sources, `npm.cmd run test:opening`, `npm.cmd run test:stage-pair` and `npm.cmd run test:scene-ui` passed. The paired fixture recorded 73 frames, zero collisions and zero drift.
