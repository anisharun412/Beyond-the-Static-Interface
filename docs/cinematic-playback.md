# Cinematic playback and workspace · Steps 26–27

## The conversation drawer

In a live desktop scene, **Conversation** or `Ctrl+Shift+C` opens a transcript overlay. It uses the current session's existing message pages. The latest reply can appear while the native read catches up. Closing the drawer returns focus to its toggle. The input, draft and selected reference stay in the workspace.

The drawer chooses a side using the selected region's bounds. At widths up to 800 pixels it uses space above or below the selection, including an actor's label. It can cover other content or part of an unusually large selection. Focus the input on narrow screens, press Escape or click back into the scene to dismiss it. Opening the drawer leaves the layout and timeline intact. Use Pause to hold an exact frame while reading.

The player and input share one measured exclusion. Response options open over the workspace. A successful text reply opens the drawer, while generation errors stay beside the input. Saved history and beat review retain their separate navigation.

## Installed Windows verification · 0.9.2

The Windows x64 NSIS installer upgraded 0.6.0 to 0.9.2 after a SQLite backup. The executable matched the release binary except for Tauri's three-byte NSIS bundle marker. All 21 controller files matched by SHA-256. Post-test SQLite integrity passed, and every original session ID, draft, message and event hash was present.

The installed executable used the normal native profile and saved DeepSeek connection with a separate WebView data directory shared by the test and restart. A new chat in Auto mode received the RC question below with an “RC timing” prefix. One turn on `deepseek-v4.1-flash:free` took 45.2 seconds across three HTTP 200 responses, with one model rejection and one retry. The result used the standard simulation layout. This run does not demonstrate a custom circuit illustration.

- Both timed views shared one dock. Four cue readouts matched the ideal RC solution within 0.00001 V and 0.00001 mA. The 3 s values were 4.75106 V and 0.248935 mA.
- Opening the drawer preserved both stage rectangles. The user prompt and one assistant response appeared. Escape, the keyboard shortcut, draft preservation, model identification and Auto mode passed.
- At 1.5×, selecting a moving region paused both views at the same sample. The test observed two local speech start events. It did not assess audible quality. Replay produced no new turn report. Reopening the chat restored both views paused on cue four.
- The isolated Windows fixture also exercised a scoped update, read-only history, restart and local examples. Browser tests separately checked selection and label clearance at 390 and 1280 pixels.

## Try it

Open **Commands → Follow a live payment** for an offline example. With a configured provider in **Chat → Auto**, try the engineering question below.

> How does a 1 kOhm resistor charge a 1000 microfarad capacitor from zero under a 5 V step? Use the exponential solution at 0, 1, 2 and 3 seconds. Show voltage and current with a synchronized history.

The circuit and history can be separate interactive objects. Use the player above the composer to control them together.

| Control | Effect |
| --- | --- |
| Play or Space with the scene focused | Continue a paused motion from the held sample. If positioned at the end of a cue, play that cue from its start. |
| Previous, next, arrows or timeline segment | Inspect a settled cue without generating anything. A shorter track holds its last state. |
| Replay | Start the local timeline over. |
| Voice and speed | Use a local voice and adjust playback from 0.5× to 2×. Changing rate while speaking restarts the current line. |
| Select a mark or caption | Pause the group. A live selection references the original object and cue. The reference remains in the composer until cleared or replaced. |
| Review beats | Move between committed changes to the scene. Within a timed beat, use the shared player. |
| Continue generating | Request more work on an interrupted, unfinished turn. Requires a configured provider. |

With reduced motion enabled, timed stages start paused and show settled poses. Keyboard commands leave text editing, field controls and button activation alone. Leaving the scene or hiding the window stops narration. A missing local voice leaves the caption available. The speed selector requests a [speech rate](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisUtterance/rate) from an eligible [on-device voice](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisVoice/localService). Voice quality and supported rates depend on the Windows installation.

## Timing, ownership and recovery

While playing, the renderer checkpoints every 750 ms and on exit. Pausing or seeking while paused saves the position immediately. Moving a mechanism slider to its beginning saves zero.

A **beat** is an admitted scene change with a database receipt. A **cue** is a local step inside its performance. Replay issues no agent tools. A historical inspection exposes no live controls. Beat review uses a temporary cursor and does not overwrite the live checkpoint.

1. [SceneField](../apps/desktop/src/SceneField.tsx) extracts the focused timed stages and the compiler's mechanism from the approved plan. Ghosts and thumbnails cannot add duplicate speech or controls. The composer measures the dock as part of the layout exclusion. While resizing an unchanged source, the existing plan stays inert during verification. Removing the dock on each intermediate render used to cause an endless resize cycle.
2. [The timeline](../apps/desktop/src/cinematicTimeline.ts) groups cues by ordinal, uses the longest compiled duration, allows extra reading time for distinct captions and preserves the mechanism's relative timing. A repeated numeric readout and its timestamped equivalent are read once. Divergent measurements stay separate.
3. [StageGroup](../apps/desktop/src/StageGroup.tsx) samples one position for all views after presentation settles. Each stage samples its choreography at that fraction. A figure mechanism receives the corresponding elapsed fraction across the whole sequence. Only the dock requests local speech. The next cue waits for motion and speech to finish. A late callback from cancelled speech cannot advance a new cue.
4. Live checkpoint keys use stable object identities and content versions. Legacy per-object positions are read when there is no grouped position. The longest track takes precedence, with identity as the tie breaker. Changes in group membership can select a different checkpoint. From 0.10.0, [linked explorations](nested-explorations.md) can recover a matching sample from SQLite. Other scenes use WebView storage and lose their local playback position if that storage is cleared.

The shared player covers live stages, authored simulations, traces, cameras and compiled figure mechanisms. Static compositions keep their user-selected views. The read-only workflow evidence viewer retains its own simulation stepper. Plain saved beats use a text dwell and optional local speech when there are no timed tracks. A figure-only mechanism uses its visible titles for voice. Rich narration scripts and semantic alignment across independently generated beats belong to the director milestone.

## Windows verification

The first isolated live run reached DeepSeek twice, including one adapter retry. The runner recorded a receipt, but the dock repeatedly changed the exclusion before settlement. The proposed model also labeled 0.005 A as 0.005 mA and supplied six cues for four requested times. A regression test now forces the dock to mount before a 100 ms restore finishes. The broker independently checks [explicit single RC charging traces](../services/scene-controller/src/simulation/rc-reference.ts) against the supplied R, C, step voltage and sample times. It uses a tolerance of 0.01% of full scale. A failure enters the existing bounded repair path. This check is scoped to recognized prompt forms, with no claim of general unit analysis.

On the corrected isolated release, the saved DeepSeek V4.1 Flash Free connection returned one successful HTTP request, 12,041 input tokens, 3,459 output tokens and a receipt at 28,102 ms in the runner. These are observations from one run. The model authored the circuit and DyUI drew the second history view. All four cues matched the expected exponential decay with a one-second time constant.

| Time (s) | Vc (V) | I (mA) |
| ---: | ---: | ---: |
| 0 | 0 | 5 |
| 1 | 3.1606 | 1.8394 |
| 2 | 4.32332 | 0.676676 |
| 3 | 4.75106 | 0.248935 |

The test selected a voltage mark during motion. Both tracks reported the same paused fraction, approximately 0.32717. Playback continued at 1.5× and crossed the next cue with speech enabled. WebView2 exposed five local voices and emitted start events before and after interruption. The test did not assess audible quality. Seeking and replay produced no new generation report or pending request. Reopening the test chat after closing the executable restored both views paused on cue four.

## Repeatable offline checks

Run from the repository root on Windows with the [development prerequisites](../README.md) installed.

```powershell
npm.cmd run check
npm.cmd run test:scene-ui
npm.cmd run test:live
npm.cmd run test:stage-pair
npm.cmd run test:mechanism
npm.cmd run test:performance
npm.cmd run test:figures
npm.cmd run test:composition
```

The browser checks cover keyboard focus, paused positions, reduced motion, mixed durations, interrupted speech, a delayed voice, figure transfers, saved layout convergence, narrow geometry and 130 simulation frames. Local providers and browser fixtures validate playback independently of model variability. They do not establish a general model success rate.

For the Windows test harness, build a separate debug application identifier. These commands create disposable profiles and use the offline fixture provider.

```powershell
New-Item -ItemType Directory -Force target | Out-Null
'{"identifier":"dev.dyui.desktop.smoke"}' | Set-Content -Encoding ascii target/cinema-smoke.json
npm.cmd run desktop:build -- --debug --no-bundle --config ../../target/cinema-smoke.json
node tests/installed-windows.mjs --isolated-build --interrupt
node tests/installed-windows.mjs --isolated-build --living
```

Both Windows fixture runs passed. The interruption test reopened a paused turn after restart. **Continue generating** produced the second receipt under the original turn ID. The second test verified actor selection, a scoped update, frozen history, restart at the fourth cue and two local examples.

The live test used a separate release executable with its own app identifier and the existing native connection. The 0.9.1 Windows x64 installer built with the normal app identity and zlib compression. All 14 web build files and 21 controller resources matched the tested release by SHA-256. The installer itself was not run over the existing installation. No database migration is required.
