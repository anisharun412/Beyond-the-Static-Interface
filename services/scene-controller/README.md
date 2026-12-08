# P1b trusted scene controller

Create one `SceneController` per authenticated session. It serializes agent requests, looks up retries before checking an open turn, prepares a private candidate and publishes it after verifying a durable receipt. A lost reply can be recovered by reading complete committed ranges. The agent cannot supply timestamps, generation stamps or authored events.

The [native broker](../../apps/desktop/src-tauri/src/host.rs) starts the bundled [controller process](sidecar.mjs) with private stdin and stdout pipes. Messages use a four-byte big-endian length followed by UTF-8 JSON, capped at 2 MiB. The broker checks retries before dispatch, supplies turn and generation stamps, and checks the event hashes inside the SQLite transaction. The controller publishes a candidate only after validating the returned receipt. A protocol failure invalidates the channel. Restart the desktop app to restore the last durable state.

Run `cargo test --locked -p dyui-desktop` on Windows x64 after `npm ci`. The build uses the Node binary pinned in the root lockfile. When updating Node, verify the official Windows x64 checksum, update [build.mjs](build.mjs) and replace [the Node notices](NODE-LICENSE.txt) with the matching release.

## Foreground admission

Only the native scheduler API can open a foreground turn. The controller verifies the proposed prose content against the installed catalog, solves layout with the measured composer exclusion and compiles motion from the last settled source. It checks coverage, causal order, budget and body contrast. This first implementation rejects unsupported modes, capacity loss and over-budget plans. At most 24 prose cards are supported per foreground scene. Read-only restore may show a subset or a single scrollable article.

The private response binds the normalized operation hash, session, candidate, revisions, view, component, theme and timeline. The broker recomputes the binding before calling the SQLite writer. A window invalidation fences stale work even while the broker waits for Node. A pending receipt records durable acceptance. The host sends the timeline through the restored view's channel after validating the commit reply. Exact retries return the stored receipt without repeating delivery.

Only matching started and settled frames advance the volatile presentation counters. A lost delivery, interruption or restart requires a new verified source. The controller never interprets prose as verified measured data. There is no agent scheduler, general data verifier or renderer write command. Run the native tests for the private submission path and `npm run test:scene-ui` for the simulated WebView channel.

Design reference: LLD-A §§2–3; LLD-C §§1–2.
