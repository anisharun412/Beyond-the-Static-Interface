# Architecture

DyUI is one Windows desktop product in a modular monorepo. Pure TypeScript packages hold the algorithms. Desktop processes and workers host those packages according to who may read, propose, verify, commit or act. Keep IPC adapters at the edges so domain tests can run without a window or provider account.

| Owner | Repository path | Implementation responsibility |
| --- | --- | --- |
| Native host P1a | `apps/desktop/src-tauri/` | Tauri bootstrap, IPC authorization, sidecar lifecycle, native confirmation and credentialed provider relay |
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

1. L6 grounds the user's input against the frame actually displayed. P1b supplies the agent with a bounded semantic projection and the resolved target context.
2. The SDK uses the tool broker to read evidence or submit a semantic beat. P1b checks authority, the base revision and the candidate. The agent addresses scene nodes and their operations.
3. W1 proposes geometry, L5 stages tracks, and P2 supplies measurements. P1b verifies the frozen plan. P1a checks the revision and generation and atomically appends the events, references and retry receipt.
4. P2 rechecks the visible motion source, releases the accepted generation and reports started and settled separately. Interrupted motion has no settled acknowledgment. A retry with the original identity reconciles against the stored receipt.

The render path continues independently of the model. Unfocused sessions advance on durable receipts and reconcile on refocus. Full contracts and failure paths live in the [design references](design/README.md).

## Wiring order

Start with the native schema, writer and receipt retry tests in LLD-A. Exercise a fixture beat through P1b and a local component across W1, L5 and L6. Ground one real click against a visible node. Then attach P3 to the same broker and verify the Windows process boundary before granting tools. Keep external writes disabled until the independent native consent tests pass.

The [native host](../apps/desktop/src-tauri/src/host.rs) starts a separate, checksum-verified Node process over private pipes. It installs the [prose catalog and default theme](../packages/catalog/src/index.ts) in one transaction and restores complete receipt ranges in the controller. SQL and file paths stay in Rust. The single-instance plugin focuses the existing window on a second launch.

The [background controller](../services/scene-controller/src/index.ts) validates spawn and promote operations. The broker serializes these requests and supplies the admission guard to the [native writer](../crates/scene-store/src/lib.rs). Returning to focus or losing the usable viewport closes the turn. Exact retries can still recover a stored receipt. No agent scheduler or renderer command currently submits turns.

The main WebView can invoke one argument-free app command, `scene_projection`. At startup it receives the most recent 24 live nodes from the active controller. The host checks the revision and response size. The renderer compares each registered identity to the locally built prose module and shows a placeholder for incompatible versions. Sample content and typed notes stay in the renderer. There is no native write path from the composer.

The [layout worker](../workers/layout/src/index.ts) proposes geometry in logical pixels. It combines salience and multi-focus anchors with WebCola separation, then checks bounds, legibility, margins and the composer exclusion. Infeasible windows fall back to a single reading view. The current viewer selects one focus at a time. It never commits evictions or inferred focus changes.

The [choreography compiler](../packages/choreography/README.md) plans a single preview beat from the sampled prose cards and a matching layout. The [Motion adapter](../apps/desktop/src/playback.ts) owns transforms and opacity. The viewer holds its last frame when a solve is pending, cancels superseded runs and emits local started and settled events. These events have no native authority.

Next, add trusted foreground verification and commit-bound presentation before enabling foreground writes. Windows isolation, signed distribution and read-only recovery for corrupted profiles still require separate verification.
