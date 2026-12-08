# P1b trusted scene controller

Create one `BackgroundController` per authenticated session. It serializes agent requests, looks up retries before checking an open turn, prepares a private candidate and publishes it after verifying a durable receipt. A lost reply can be recovered by reading complete committed ranges. The agent cannot supply timestamps, generation stamps or authored events.

The [native broker](../../apps/desktop/src-tauri/src/host.rs) starts the bundled [controller process](sidecar.mjs) with private stdin and stdout pipes. Messages use a four-byte big-endian length followed by UTF-8 JSON, capped at 2 MiB. The broker checks retries before dispatch, supplies turn and generation stamps, and checks the event hashes inside the SQLite transaction. The controller publishes a candidate only after validating the returned receipt. A protocol failure invalidates the channel. Restart the desktop app to restore the last durable state.

Run `cargo test --locked -p dyui-desktop` on Windows x64 after `npm ci`. The build uses the Node binary pinned in the root lockfile. When updating Node, verify the official Windows x64 checksum, update [build.mjs](build.mjs) and replace [the Node notices](NODE-LICENSE.txt) with the matching release.

No WebView commands expose the broker. A future scheduler must open background turns. Foreground admission, user and system operations, proposals and the agent runtime remain unwired.

Design reference: LLD-A §§2–3; LLD-C §§1–2.
