# P1b trusted scene controller

Create one `SceneController` per authenticated session. It serializes agent requests, looks up retries before checking an open turn, prepares a private candidate and publishes it after verifying a durable receipt. A lost reply can be recovered by reading complete committed ranges. The agent cannot supply timestamps, generation stamps or authored events.

The native broker checks the bundled Node executable, controller module and prose module against the build checksums before launch. On Windows it passes Node an equivalent drive-letter path when the extended path can be shortened safely. Node's file-read permission names the controller entry file. Private stdin and stdout carry UTF-8 JSON with a four-byte big-endian length and a 2 MiB limit. [Native launcher](../../apps/desktop/src-tauri/src/transport.rs)

### Recovering a disconnected controller

| Where the disconnect occurs | What the host does |
| --- | --- |
| Before SQLite commits | Revokes the turn and clears its presentation witnesses. The failed submission creates no note. |
| After SQLite commits but before the controller acknowledges | Looks up the session, turn and batch, checks the request hash, and returns the original receipt. The note is already durable. |
| During a projection or verified restore | Starts a checksum-verified controller, checks its catalog and replays complete receipt ranges through the durable revision. The interrupted read can retry once. |

After recovery the renderer requests a fresh presentation. The old frame cannot authorize a new foreground turn. The native regression tests stop the real controller on either side of the commit. [Broker](../../apps/desktop/src-tauri/src/host.rs) · [Recovery tests](../../apps/desktop/src-tauri/src/tests.rs)

Run `cargo test --locked -p dyui-desktop` on Windows x64 after `npm ci`. The build uses the Node binary pinned in the root lockfile. When updating Node, verify the official Windows x64 checksum, update [build.mjs](build.mjs) and replace [the Node notices](NODE-LICENSE.txt) with the matching release.

## Foreground admission

Only the native scheduler API can open a foreground turn. The controller verifies the proposed prose content against the installed catalog, solves layout with the measured composer exclusion and compiles motion from the last settled source. It checks coverage, causal order, budget and body contrast. This first implementation rejects unsupported modes, capacity loss and over-budget plans. At most 24 prose cards are supported per foreground scene. Read-only restore may show a subset or a single scrollable article.

The private response binds the normalized operation hash, session, candidate, revisions, view, component, theme and timeline. The broker recomputes the binding before calling the SQLite writer. A window invalidation fences stale work even while the broker waits for Node. A pending receipt records durable acceptance. The host sends the timeline through the restored view's channel after validating the commit reply. Exact retries return the stored receipt without repeating delivery.

Only matching started and settled frames advance the presentation counters. The Windows composer's **Create scene note** action requests a single prose proposal. Rust supplies the registered component and scene identity, then submits the operation through this controller. **Ask Claude** returns text to the composer. Run the native tests for the private submission path and `npm run test:scene-ui` for the simulated WebView channel.

Design reference: LLD-A §§2–3; LLD-C §§1–2.
