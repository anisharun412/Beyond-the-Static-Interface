# DyUI 0.2.4 engineering report

## Starting state and scope

The starting branch contained the Step 19 Windows shell and Step 20 CSV parser and snapshot storage. Agent turns already used a private controller and the Claude Agent SDK. The previous installer had no end-to-end measured-data interface, routed model settings to Anthropic only and had no project or task controls. The supplied Living Scene record and [updated repository record](design/LIVING-SCENE-RECORD.md) were the available research sources. The checkout contained no separate research.md.

This is a development milestone. The [checklist](../IMPLEMENTATION_PLAN.md) distinguishes implemented features from unverified behavior, deployment work and later research requirements.

## Implemented paths

| Area | Principal files | Result |
| --- | --- | --- |
| Data | [CsvVisual](../apps/desktop/src/CsvVisual.tsx), [data plane](../packages/data-plane/src/index.ts), [host](../apps/desktop/src-tauri/src/host.rs) | Import a CSV, move between pages, change measure, select a value, refresh in place, reopen previous values. Invalid files leave no partial event. |
| Model routing | [Settings](../apps/desktop/src/ClaudeSettings.tsx), [native configuration](../apps/desktop/src-tauri/src/provider_config.rs), [adapter](../services/scene-controller/chat-completions.mjs) | Namespaced model IDs, endpoint-bound credentials, adapters for two protocols, single sequential function calls and bounded error categories. |
| Spatial recovery | [Scene objects](../apps/desktop/src/SceneObjects.tsx), [controller gate](../services/scene-controller/src/gate.ts) | User-only arrangement operations and verified presentation. Search reaches off-screen objects in the same chat. |
| Projects and tasks | [Chat controls](../apps/desktop/src/ChatControls.tsx), [background questions](../crates/scene-store/src/questions.rs), [migrations](../crates/scene-store/migrations/README.md) | Project opt-in, inheritance, task state and cancellation. Results stay with the originating chat. |
| Simulation | [Workflow parser](../apps/desktop/src-tauri/src/workflow.rs) | Read-only simulated replay of exported Actions job steps. The selected outcome exposes run, commit and step identifiers. |
| Extensibility and pacing | [Author tool](../tools/component-author/README.md), [guest](../workers/component-guest/README.md), [narration](../apps/desktop/src/narration.ts), [exposure accounting](../crates/scene-store/src/familiarity.rs) | Offline content-addressed registration, on-device playback speech and provisional live motion compression. |

The Windows stack remains Tauri, Rust, SQLite, TypeScript, React, Vite and the pinned Node and SDK runtimes. The controller now declares its workspace dependency on the existing CSV data plane. QuickJS Emscripten 0.32.0 and its lockfile dependencies support offline guest evaluation. The author tool reuses Zod and canonicalize. No hosted backend or additional desktop WebView capability was introduced.

## Run and reproduce

Use Windows x64 with the [prerequisites and configuration](../README.md). In PowerShell at the repository root, run the following commands for development.

```powershell
npm ci
npm run check
npm run desktop:dev
```

For packaging, stop the dev server and run `npm run desktop:build`. See [testing and deployment](testing-and-deployment.md) for the native suites, release bridge checks, installed-app scenarios and rollback procedure. The local release package used the NSIS zlib compression option. The default build uses Tauri's default compression. The unsigned local artifact is `target/release/bundle/nsis/DyUI_0.2.4_x64-setup.exe`. Its SHA-256 is `9A07F91A64AB548662503315D0E27DB0E226719632DA03172F11B3B4224EEA83`.

## Evidence and limitations

- A clean, isolated lockfile install added 165 packages. TypeScript, 66 workspace tests, the Vite production build and headless Edge passed. The component CLI registered a milestone and rendered both levels. The speech tests use controlled voice events.
- Native verification exercised 26 Windows desktop tests and 18 store tests including the Node controller round trip. The ordered acknowledgement test verified that duplicate settlement did not inflate familiarity. The copied fixture retained every earlier event hash. Integrity checks found no foreign-key errors in the sampled profiles.
- The installed Windows debug executable was exercised through WebView2 with disposable profiles. Checks covered offline saves, two chats, history, keyboard and pointer interruption, provider settings, signed bars, duplicate labels, refresh, malformed data, project permission, background results and cancellation, simulated job replay, pinning and recovery. Playwright supplied files to the WebView chooser.
- Two installed fixture runs failed on different requests before tracing was enabled. One failure left the second chat at revision zero and retained the earlier three events. Three subsequent traced runs completed both concepts and the follow-up. A subsequent run during packaging rejected admission to the second chat before any SDK call. The desktop requires a focused window and a measured display. The installed harness now checks focus and readiness before pressing Enter. A final serial installed run then passed the two prompts, in-place update, chat recovery, model settings, CSV refresh and historical restart. The original failures were intermittent and their root cause remains unconfirmed. No test automatically resubmits a failed turn.
- The installed CSV evidence test asked the SDK to read a bar from the second of two identically labelled rows. The exact signed value and row survived the selection tool exchange. After refreshing, both snapshot IDs matched the corresponding event payloads in SQLite and the historical view showed the original number.
- The optimized executable passed eight SDK tests including a namespaced Chat Completions tool call, rejected authentication with a single upstream request, selection evidence and cancellation. The debug SDK suite also passed eight tests before the final single-attempt assertion. The optimized refusal test completed in 7.5 seconds on this run, including process initialization.
- Provider tests use deterministic fixtures or loopback HTTP. They exercise the real SDK and CLI, with no live model access or billing. Namespaced model availability, real speech, physical accessibility, DPI changes and human comprehension require separate verification. The release executable's bridge and installed debug WebView are different test surfaces.
- No publisher certificate was used. A clean release-account desktop smoke test, trusted desktop guest loading, live Git evidence, external actions, connector-specific permissions, native voice input and the broader requirements in the checklist remain open.
