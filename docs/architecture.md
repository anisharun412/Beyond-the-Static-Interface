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

The [background controller](../services/scene-controller/src/index.ts) validates additive spawn and promote requests through [Scene Core](../packages/core/src/index.ts). A test sends the prepared events to the [native scene store](../crates/scene-store/src/lib.rs), checks the SQLite receipt and replays the persisted rows. An exact retry returns the stored receipt before checking the current head or turn. For fresh writes the host must hold an `AdmissionFence` through commit. Only tests currently supply this guard.

Next, implement trusted host adapters and the bundled catalog. The host must authenticate the caller, serialize writes per profile and verify the candidate against the locked turn and generations. Keep the database path and SQL private to the host. The desktop shell still opens no database.
