# Architecture

## Studio compatibility · 0.24.2

The 0.24.0 development build added an optional finish to the Studio schema without incrementing its component version. SQLite rejected the duplicate component ID and version with a new hash. Studio v2 now registers separately. The catalog resolves v1 only with the original Windows definition hash and rejects any v2 finish on those props. Existing events retain their hashes. Legacy renderings continue to infer shading from the trend axis. An explicit finish takes precedence for new recordings.

The 0.24.1 native host still rejected finish-bearing submissions. The 0.24.2 Rust host admits the four finish names and forwards the optional field to the controller. The native recovery test checks that an unknown finish leaves revision zero and a valid finish survives commit, restart and selection.

Treat the bundled verifier digest and schema as part of component identity. Check registration on a copied profile, reopen historical props and exercise the installed host whenever either changes. A fresh profile and browser rendering tests alone missed this failure.

See [creative direction](creative-direction.md) for the sampling thresholds, tests and proposed Work research boundary.

## Decision · Composition and verification of measured scenes

Accepted for 0.23.0. A reaction to one reading could conceal a frozen ending, and a camera push could look like a physical change. A fixed right-hand set of readings also took space away from wide illustrations.

The director can propose anchors and shot targets. The controller fits readings around the swept bounds, scoring unused space, scale and room toward the chosen feature. A safe authored placement wins. If a material scene cannot be framed, the checked illustration remains available. A failed primary illustration can use the existing specialist repair budget. Verified readings remain the last fallback.

The controller inspects the world before applying camera motion and repeats the inspection after composition. It compares changes in illumination and translation with adjacent executed values, including the full simulation range between cues. Pulse checks cover direction and holds. Opaque paint samples estimate visibility at cues and transition midpoints. SVG finishes are local to the renderer. Their color stops follow the interpolated paint on the same clock and retain the same selectable region. The generated trend axis distinguishes new measured compositions from older recordings without changing the Studio schema.

The alternatives were a provider review on every frame or material-specific components in the catalog. The local checks avoid extra requests and preserve existing scene identities. Their limits are explicit. They cannot interpret arbitrary narration or verify the final shaded pixels. A separate review of installed output remains necessary. Revisit the use of a trend axis as the rendering cue if standalone material styling needs to be versioned independently.

See the [0.2.4 runtime and trust boundaries](../ARCHITECTURE.md) for data, project permissions, provider routing and background questions. Earlier milestones below describe the evolution of the design.

DyUI is one Windows desktop product in a modular monorepo. Pure TypeScript packages hold the algorithms. Desktop processes and workers host those packages according to who may read, propose, verify, commit or act. Keep IPC adapters at the edges so domain tests can run without a window or provider account.

| Owner | Repository path | Implementation responsibility |
| --- | --- | --- |
| Native host P1a | `apps/desktop/src-tauri/` | Tauri bootstrap, IPC authorization, process admission, receipt reconciliation and verified presentation release |
| Native storage | `crates/scene-store/` | Single SQLite WAL writer, migrations, artifact references and atomic idempotent receipts |
| Trusted controller P1b | `services/scene-controller/` | Application turn and cancellation, bounded projection, broker, prepare/verify/commit coordination |
| Agent P3 | `services/agent-runtime/` | Claude Agent SDK reasoning and tool loop, SDK child lifecycle and scoped tool client |
| Scene and transport | `packages/core/`, `packages/protocol/` | Deterministic fold, domain validation and shared wire shapes |
| Data L1 | `packages/data-plane/` | Read-only connectors, versioned evidence and workflow replay |
| Layout L4 / W1 | `packages/layout/`, `workers/layout/` | Pure solver and its Web Worker transport |
| Choreography L5 | `packages/choreography/` | Stage and compile the timeline |
| Desktop UI P2 / L6 | `apps/desktop/src/`, `packages/presentation/` | WebView, proposed measurements, rendering, current-frame input and playback acknowledgments |
| Catalog, guest W2, author L3′ | `packages/catalog/`, `workers/component-guest/`, `tools/component-author/` | Versioned definitions, isolated evaluation, and build-time component registration |
| External effects P4 | `services/actuator/` | Independently authorized external writes with native consent |
| Engineering checks | `tests/`, `.github/workflows/`, `.devcontainer/` | Import boundaries, shell build and contributor setup |

## One foreground interaction

1. The WebView identifies a paragraph, diagram step or text range. Rust checks it against the settled frame and includes the verified excerpt in the foreground handoff. The private controller supplies the bounded scene projection.
2. The SDK can read the attached selection through the turn broker. Ask Claude returns a text answer. Create with Claude returns one text or flow proposal to Rust, which binds it to the current turn and revision and supplies the registered component.
3. The controller solves the layout from the measured viewport and composer bounds, compiles the tracks and verifies the candidate. Rust rechecks the binding and generation, then atomically appends the events, references and receipt.
4. P2 rechecks the visible motion source, releases the accepted generation and reports started and settled separately. Interrupted motion has no settled acknowledgment. A retry with the original identity reconciles against the stored receipt.

The render path continues independently of the model. Unfocused sessions advance on durable receipts and reconcile on refocus. Full contracts and failure paths live in the [design references](design/README.md).

## Wiring order

Step 11 implements the first foreground scene mutation from the SDK. **Create scene note** requests a single prose proposal in the final SDK response. Rust binds it to the active question and converts it into a single registered `spawn` through the existing controller, admission fence and receipt path. The WebView supplies the prompt and witnessed display. It receives the committed revision and node ID and can recover a missed delivery through verified restore. **Ask Claude** remains a read-only operation.

Step 12 handles a controller disconnect at the commit boundary. Rust revokes the turn, clears the old presentation witnesses and checks SQLite for the receipt matching the submitted request hash. A matching receipt establishes that the note was saved. On the next projection or restore, the host starts the checksum-verified controller, checks the catalog against the original session catalog, and replays complete receipt ranges up to the durable revision. An interrupted read can retry once. The renderer requests a fresh verified presentation before accepting input on the recovered scene.

If the user switches to the local preview after a failed restore, the renderer offers another projection read once the preview is empty. This path accepts the same durable revision and preserves the draft. It never resubmits a beat.

Step 13 adds read-only history for the active session. Entering history clears live presentation witnesses, pending input and delivery. The historical plan has no live channel, frame acknowledgments or grounding authority. Returning to the head requires a fresh verified restore.

Step 14 adds direct timeline navigation. During startup replay, Rust records the end revision of each verified receipt in memory. A new commit appends its revision once, even if the acknowledgment is lost. The projection exposes `saveCount`, including the current save. The main window sends `scene_history_plan` the expected live head, a one-based position strictly below that count and the measured display. Only Rust resolves the position to a revision. For saves ending at revisions 1, 3 and 5, positions 1 and 2 select revisions 1 and 3. **Back to latest** restores revision 5.

The renderer combines rapid slider changes and ignores superseded results. The host permits one timeline request at a time. It releases the host lock during controller startup and pipe exchanges, checks the active generation when reading each receipt, and verifies the result against the requested display, revision and catalog. A stale window, changed head or active turn disqualifies the read.

The host keeps one isolated reader for the selected save. Resizing reuses its state and obtains a fresh layout proof. Changing saves starts a separate verified controller and replays the requested prefix, so large histories still take longer to open. A live restore or new commit releases the cached reader. No schema migration or persisted snapshot is required.

Step 15 introduced `scene_save_note` for direct offline entry. The WebView supplies text, the expected revision, the measured display and an optional witnessed reference. The broker verifies the foreground scene and constructs one registered prose spawn under a system admission. The text is supplied by the user. The system owns the operation because the gesture channel cannot issue arbitrary spawns. P3 and the provider gateway are absent from the save path.

The controller and native writer bind the same author into the event hash. The normal admission fence, receipt, lost-response recovery, projection and history apply. The schema already supports system events. On crowded displays the local action can focus one scrollable article while the projection keeps the most recent 24 notes available for navigation. The agent path still requires full coverage. Older saves remain accessible through history.

Step 16 replaces the earlier save and creation commands with `scene_save_content` and `scene_create_content`. They accept a single local content proposal or an explicit agent request respectively. Rust maps `spawn_prose` and `spawn_flow` to immutable component references by ID. The controller resolves each exact reference and validates its props before layout. Proof version 2 binds the entire catalog hash. New system events use the alias `item`. Historical `note` events keep their original bytes and remain replayable. See [SRS coverage and gaps](living-scene-alignment.md).

The debug-only installed test selects a separate profile by a random 32-digit hexadecimal ID. Settings uses a separate session credential for that ID, ignores environment credentials and blocks live provider turns. The test launches the installed executable with a child-specific WebView2 data directory and a temporary local debugging port. It checks that the isolated SQLite file exists before typing. Release builds ignore the test profile selector.

Keep external writes disabled until the independent native consent tests pass.

The [native host](../apps/desktop/src-tauri/src/host.rs) starts a separate, checksum-verified Node process over private pipes. It installs the [prose and flow catalog with the default theme](../packages/catalog/src/index.ts) in one transaction and restores complete receipt ranges in the controller. SQL and file paths stay in Rust. The single-instance plugin focuses the existing window on a second launch.

The [background controller](../services/scene-controller/src/index.ts) validates spawn and promote operations. The broker serializes these requests and supplies the admission guard to the [native writer](../crates/scene-store/src/lib.rs). Returning to focus or losing the usable viewport closes the turn. Exact retries can still recover a stored receipt. The explicit foreground creation action submits one broker-built beat. Background scheduling remains private.

The main WebView reads the most recent 24 live nodes with `scene_projection`. At cold start it sends the measured viewport and expected revision to `scene_restore_plan`. The host asks the private controller to verify a read-only restore, then returns the timeline and retains the delivery channel. The renderer reports started, settled and interrupted frames through `scene_presentation`. For input on a committed presentation, `scene_ground` validates the frame, node and region against the approved plan. The broker extracts the excerpt from the verified region text using UTF-16 offsets and closes the previous scheduler turn on accepted input. Preview replies keep their reference in memory. Navigation and selection currently apply to settled cards. The desktop **Save note** action commits locally. Browser previews and samples stay in memory. **Ask Claude** submits an explicit read-only question when provider credentials and a model are configured.

The [layout worker](../workers/layout/src/index.ts) proposes geometry in logical pixels. It combines salience and multi-focus anchors with WebCola separation, then checks bounds, legibility, margins and the composer exclusion. Infeasible windows fall back to a single reading view. The current viewer selects one focus at a time. It never commits evictions or inferred focus changes.

The [choreography compiler](../packages/choreography/README.md) plans a single preview beat from the sampled scene items and a matching layout. The [Motion adapter](../apps/desktop/src/playback.ts) owns transforms and opacity. The viewer holds its last frame when a solve is pending, cancels superseded runs and emits local started and settled events. The DOM events have no native authority. Only a matching native delivery receives frame acknowledgments.

The [scene gate](../services/scene-controller/src/gate.ts) computes a layout and timeline from trusted candidate state. The [broker](../apps/desktop/src-tauri/src/host.rs) checks their binding, the current turn and the window generation before committing. It releases a live plan only after SQLite and the Node replica agree on the receipt. The next foreground beat requires a matching settled source. Navigation between saved items, resizing and resuming a saved view request a new verified plan at the durable revision. The host can reuse the last settled poses when the renderer supplies the matching frame, plan stamp and view epoch. Other restores start from an empty presentation. Step 7 resolves input against the newly settled plan and excludes departed cards. A SQLite commit holds the window generation lock through COMMIT so a concurrent window change is ordered before or after the transaction.

The private scheduler API opens a [P3 worker](../services/agent-runtime/README.md) in a Windows AppContainer for a bounded, tool-free handoff. The broker checks the child token before sending scene data and requires an acknowledgement of the turn and committed revision. An explicitly requested foreground question runs the pinned Claude Agent SDK and its CLI in a fresh AppContainer. When the user attaches a committed reference, Rust resolves the witnessed paragraph or text range and grants a read of up to 4,096 characters. The trusted coordinator supplies this snapshot on demand to the SDK's selection tool. The provider gateway owns authentication and validates the Messages request, including any selection tool exchange. Window changes or cancellation revoke the turn. Automatic scheduling and general-purpose scene editing remain future work.

Current scene admission covers registered prose and ordered flow diagrams on the default theme. Measured data, repair proposals, perceptual checks, general swept-path verification, signed distribution and read-only recovery for corrupted profiles remain future work.
