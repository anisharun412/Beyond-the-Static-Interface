# Living Scene runtime

## Visual review and repair · 0.4.11

New `spawn_component` drawings enter the [figure critic](apps/desktop/src/figureCritic.ts) through the existing native preview channel before the beat is admitted. It validates the paths and graph, then renders a private 300 × 300 Canvas identity mask in the same hierarchical paint order as the SVG. Each pixel identifies the uppermost part. A second pass over a failing part alone estimates which layer covers it. This is a local geometry test. It does not send a screenshot, interpret the subject, or estimate human comprehension.

The critic and player share the same motion samples. It tests rest and eight subdivisions of each geometric track. A resting part needs 12 fully painted pixels. During motion, fewer than three pixels across consecutive samples spanning at least 100 ms signals sustained masking. These thresholds are provisional. The mask approximates opaque fills and strokes, omitting glow, dashed stroke gaps and text. Narrow targets, very brief crossings and semantic errors still need independent evaluation.

The repair moves a covering branch behind the obscured branch at their nearest common parent. A candidate must retain every parent and timing dependency and pass the entire check again. The WebView returns only index permutations. [Native admission](apps/desktop/src-tauri/src/diagram_check.rs) validates the whole batch, including the minimum number of layer moves, before reconstructing the beat from the original parts. Reordering can change palette assignment and legend order. IDs, paths, labels, details, timing and parentage travel together. Hashing and persistence use the accepted design. Older receipts and historical scenes bypass this check.

The initial proposal allows up to two local repair passes per drawing. Failed local alternatives never enter the scene. If a drawing still fails, a bounded diagnostic names its original drawing and part positions. The agent may resubmit the failed beat at most twice under the existing SDK limit. The host reduces the remaining local allowance by one per rejected submission. A successful receipt resets the allowance. These are bounded searches within each proposal and a separate cap on agent retries.

## Motion clearance · 0.4.10

The controller and local preview pass the layout solver's composer exclusion to the [signal router](packages/choreography/src/signals.ts). The router inflates every visible rectangle and tests straight segments between candidate corners and four docking points per drawing. Dijkstra's algorithm chooses a short visible path for the selected clearance. The margin includes the marker stroke. Narrow gaps get a smaller marker. Playback samples distance along the polyline over the existing 850 ms interval. If no candidate fits, the source and receiver highlight in sequence. Timing dependencies remain intact. Multiple simultaneous traces can still cross each other.

The [articulation compiler](packages/choreography/src/articulation.ts) derives each pivot from the bounds of the part's own path control points, before attaching children. A generated hub can carry an asymmetric blade. The agent controls the pivot through the hub geometry. The compiler bounds round strokes and Bézier control points, sweeps the children first, and propagates conservative envelopes through each ancestor. Translation and scale use their extrema. A full turn uses a disk and a swing uses a disk enclosing the short arc. A single viewBox covers the whole motion, so seeking does not change zoom. This may reserve unused space, especially for nested rotations. It protects the path geometry from clipping. Glow falloff and visibility behind other parts require separate evaluation.

Version 2 declarations, hashes and event records stay unchanged. Replaying a saved assembly recompiles its motion with the new pivot and framing rules. A previously off-center joint can therefore move differently after upgrade.

## Nested components and causal motion · 0.4.9

The [assembly schema](packages/catalog/src/assembly.ts) extends the drawing language while retaining the original figure module and its digest. The native host stores a version 2 design when a part declares parentage, a timing dependency or motion. The hash covers those declarations together with the named paths. A drawing can have up to 12 parts at four levels, all in the same local coordinate system. Children inherit group transforms. Selecting one returns its own ID and a breadcrumb such as “Hub › Blade” with its description.

Parentage and timing are independent. Both `parent` and `after` reference earlier part IDs within the same drawing. A child moves with its parent and can run its own motion simultaneously. An explicit `after` waits for a preceding track to finish. The agent chooses intent from spin, reverse, swing, pulse, press, lift, flow and glow. The [compiler](packages/choreography/src/mechanism.ts) determines durations and samples. Motion ends at the authored rest geometry.

Across drawings the existing `cause` in a create operation identifies the producer. The Groq drawing adapter converts `afterDrawing`, a one-based earlier drawing index, to the corresponding beat alias. The controller resolves the alias to a persistent node ID. The compiler schedules a signal between the two layout rectangles after the producer finishes. A receiver waits for arrival. Independent receivers may run in parallel. The signed plan includes these tracks separately from the outer placement budget. Playback starts once that placement settles. A missing or dormant producer is outside the visible timeline.

The [player](apps/desktop/src/MechanismPlayer.tsx) uses the field clock and saves an optional local checkpoint keyed by the visible participants and content versions. Choosing a moving part pauses the group. Repositioning the playhead does not change SQLite history. Reduced motion and historical inspection show the resting illustration with static relationship arrows. Checkpoints are local to the WebView profile. The preview checks the resting composition. It does not prove visibility at every angle of a generated rotation.

## Generated figures · 0.4.8

The agent can draw an object in a 100 × 100 local coordinate system. Each named part has an ID, a label, a path and a short description. The [figure contract](packages/catalog/src/figure.ts) allows 2–12 parts. Paths accept only absolute M, L, H, V, Q, C and Z commands with bounded coordinates. DyUI chooses colors and motion. Scripts, links, arbitrary SVG elements and layout coordinates are excluded.

The native host separates the drawing from its instance values. Each drawing is a versioned definition whose SHA-256 covers the ordered IDs, labels and paths. The catalog pins the renderer with a second hash. The event includes the definition and instance data, so replay requires no external file. A separate semantic content hash binds the whole instance. A changed description therefore invalidates old selections even if the path is unchanged.

- `spawn_component` creates one independent scene node per drawing. Use multiple create operations in a beat for related objects.
- `spawn_instance` takes a title, a source node ID from the current chat or an earlier `@alias` in the same beat, and description overrides by part ID. The host checks the source hash, rejects duplicate or unknown bindings and retains untouched values. Creation gives the instance a new node ID. Updating an existing node retains its ID.
- The [preflight check](apps/desktop/src/figureCheck.ts) samples the visible surface of the paths in paint order before committing. It rejects a path with fewer than four visible samples and supplies a bounded repair hint. The controller validates props and component hashes separately. This check does not judge subject accuracy.
- Focus shows the drawing and accessible controls. Field shows its title and thumbnail. Each path and its matching control carry the same region ID. A witnessed selection carries the node, region, frame, revision and content version into the next turn. Older one-off portals retain container-level selection.

Groq may supply several drawings in one function call. The adapter also groups compatible first-turn drawing calls into one transaction with a maximum of six drawings. It preserves the original call IDs for the provider and returns the actual shared transaction result to each. Other tools retain their sequential contract. No raw model code runs in the WebView. General guest-code registration and a cross-chat component library remain separate work.

## Topology on replay · 0.4.5

[Stage layout](apps/desktop/src/stageLayout.ts) uses the union of the transfers across cues to identify an unambiguous directed loop. A process with at least three actors, identical cue membership and exactly one successor per actor that returns through all participants can use a ring. The display derives a new layout without editing the saved program or its component reference. Completed transfers keep their arrows and remaining paths use dashed lines. Pairwise spacing reserves a slot for labels on at least one axis. Very dense or narrow scenes may scroll.

## Display recovery and shared playback · 0.4.4

The host still owns admission. An unfocused window, unavailable viewport, pending window generation, missing presentation and unsettled presentation each produce a distinct wait reason. For a committed revision the renderer can request one fresh native plan after a missing frame (2 seconds) or a stalled acknowledgement (12 seconds). Only the current request and displayed revision can initiate that redraw. The same beat waits up to 45 seconds. Changing chats or resizing revokes the old request. At revision zero an admitted empty view needs no prior object frame. No redraw submits a second model request.

The [field transport](apps/desktop/src/StageGroup.tsx) samples running, visible players together. A cue advances at the pace of the longest active duration. At the boundary every player waits for the selected on-device voice. History and inactive copies stay outside the transport. This coordinates playback across separate players. The compiler still derives route dependencies inside each program. It does not infer causal links between separate programs.

The [Groq adapter](services/scene-controller/groq-animation.mjs) can advertise a shorter animation tool on an initial visual turn. The provider supplies actors, states and cues. The adapter derives the revision from the native handoff, translates the result to one create operation and keeps the original call in memory for replay. The SDK sees the existing scene tool. Its repair budget, checks and transaction rules still apply. A continuation or text-only request cannot start this shortcut. Groq rejections use a bounded classification of the error body. Rejected generations are never executed or stored.

## Coordinated explanations · 0.4.2

The native broker accepts `spawn_performance` in the existing version 1 beat envelope. A separate component identity and digest protect replay of the older stage programs. The [schema and verifier](packages/catalog/src/performance.ts) bound actor count, cue count, visual parts, relations, labels and state targets. The controller validates before commit. The host returns the selected performance program on follow-up. The renderer binds selection to the cue, stable actor ID and content version. A state value is included in the region text.

The [compiler](packages/choreography/src/dependencies.ts) groups transfers by dependency depth or by explicit ordinal groups. A loop without groups follows the supplied order. Actor state, visual parts and route progress share one timeline within a performance. [Layout](apps/desktop/src/stageLayout.ts) fits the relation graph and keeps network lanes stable across inactive transfers. Independent scene objects retain the outer compiler. Distinct players share controls but do not share a speech clock.

The agent can combine up to four host-drawn parts in paint order per actor. A glyph such as `@cloud` references a host illustration. This is a bounded declarative program. It carries no script, style, coordinates or timing. An actor is one selectable unit. Use separate actors for individually selectable parts and separate subjects for independently pinnable objects. The off-path component authoring tool remains separate. Playback checkpoints are local to the view profile, object and content version. Older integer cue bookmarks still open. See [ADR 001](docs/design/ADR-001-interactive-explanations.md).

New synchronized comparisons must expose the complete cast together. Short cycles of three to six actors must list the entire cast in the same order at every cue. These authoring checks run at admission and give the agent a repair message. Replay uses the saved, validated program so previous recordings remain usable.

The [package map](docs/architecture.md) describes the monorepo. The [design record](docs/design/LIVING-SCENE-RECORD.md) defines the intended system. The sections below describe the earlier runtime that 0.4.2 extends. See [release gates](IMPLEMENTATION_PLAN.md) for incomplete capabilities.

## Interactive stages and evidence in 0.3.5

Each SceneField has its own [playback group](apps/desktop/src/StageGroup.tsx). Visible interactive stages share user pause, play, replay and cue selection. Each stage clamps the requested cue to its own range. Automatic progression still follows individual compiler durations and speech boundaries. A historical view or outgoing visual copy cannot join the group.

For each cue transition, the renderer checks the paths of actor rectangles including space for names. If two trajectories cross, the actors fade through the swap and stop accepting pointer input below half opacity. Clear paths still interpolate. After positioning, the renderer checks actual name and transfer badge bounds, reserves height for wrapped names, and moves obstructing badge text into the description. This deterministic check covers stage targets and labels. A separate perceptual review of meaning remains open.

New local data imports have host-generated correlation IDs beginning with `local-csv-` or `local-workflow-`. The store resolves the snapshot and its originating event within the requested session and revision. Only the system writer can classify an import this way. Grounding and playback use the native classification. Older snapshots retain compatibility with the legacy name and header convention. Historical hashes and the schema remain unchanged.

## Semantic subjects and timelines

The model can create a separate `spawn_subject` for each item that needs its own identity, causal parent, selection, salience and history. The host stores each as a registered single-actor stage. A shared `spawn_stage` contains named participants, visibility sets, focal actors, captions and directed transfers. The native broker rejects presentation fields and derives rows from cast order. It removes old presentation fields from selected stage context. Existing saved stages can still replay local artwork, shots and explicit durations. The vector portal remains a separate drawing surface with bounded local geometry and keyframes.

The event fold reconstructs the last content author, event number and wall time on spawn and update. Gestures preserve those fields. The objects panel reports this source. It identifies the writer of a change and makes no claim that generated statements are verified measurements. Logged gestures contribute up to four attention samples per object. The host separately retains the latest verified selection per object for up to 24 targets in the active session. These selections clear on a chat switch. History does not consume current selection samples.

The layout solver applies graph proximity and decaying attention to the secondary diagram and drawing panels. Previous positions bias their placement within available slots. The choreography compiler schedules transfer traces and caption dwell, and the renderer samples cue progress. Pause, seek and narration still use a local player. For conflicting outer tracks the compiler tests synchronized paths and passing lanes against other rectangles. When it cannot find a lane it fades out before repositioning. [Motion comparison](docs/motion-comparison.md) documents the limits.

## Written replies

The trusted Windows turn bridge permits the original beat and up to two corrections after host validation failures. Only a successful host receipt replenishes the allowance. After three consecutive rejections further submissions in that turn stay outside the native commit path, and the agent is asked to explain the limitation in text.

The [agent prompt](services/agent-runtime/src/prompt.ts) requests Markdown for substantial written replies and keeps JSON-only proposals separate. [Reply](apps/desktop/src/Reply.tsx) uses the Marked lexer and maps supported tokens to React elements. The WebView never receives a provider-controlled HTML fragment for insertion. URL destinations cannot trigger navigation or downloads. Only the explicit copy action writes a code snippet to the clipboard. The database retains the original text, and saved scene selection offsets still refer to the original component content.

## Desktop navigation and sessions

[Desktop](apps/desktop/src/Desktop.tsx) presents Chat, Work and the full-window scene. [ChatControls](apps/desktop/src/ChatControls.tsx) connects the sidebar and dialogs to the view-scoped native chat command. Sidebar visibility and the last surface for a session are local WebView preferences. The session, project grant, transcript, task records, drafts and scene events remain in SQLite. Switching flushes both draft queues and replaces the old React tree using the new view ID. The host rejects commands from stale views. The scene uses the original display coordinates when the sidebar is absent.

The foreground runner records the user message and clears a matching Chat draft in the same SQLite transaction. The composer consumes the prompt once on admission. It preserves edits during provider calls and offers **Edit prompt** after a failure when the composer is empty and the scene has not advanced.

The background runner snapshots read-only context on admission. The [store](crates/scene-store/src/questions.rs) inserts the task, assigns an initial title and clears a matching Work draft in one transaction. Failed admission leaves the draft available. Results require the matching session and running task, so completion after a switch cannot write into the newly opened chat. Task results are inspected in Work and do not automatically become prompts or scene edits. The runner must stay open. No remote execution service or unrestricted file access was added.

## Google AI Studio response handling

The [adapter](services/scene-controller/chat-completions.mjs) advertises a JSON string for the heterogeneous `ops` array on the Gemini endpoint. It restores the array before the SDK and controller validate the beat. The runner retains the original argument string and signature in memory for the duration of the turn. A receipt can replay them only when the tool name, local call ID and decoded arguments match the admitted call. The host receives a fixed error code for rejected replies. No provider response body is attached to the error.

## Live composition and playback

A visual turn may combine multiple scene operations. The [direction module](services/agent-runtime/src/visual-direction.ts) separates original drawings, live timelines, formal Mermaid source and small illustrated strips. Auto permits a conversational answer or verified beats. Explicit text requests use `scene_ask`, which grants no scene-writing tools.

The gateway normally caps each reply at 4,096 tokens with the authorized beat tool and 2,048 otherwise. Recognized Gemini thinking models default to Low with caps of 8,192 and 4,096 respectively. Smaller SDK requests reduce the base allowance. The native host passes a typed effort preference independently of the SDK. The trusted runner checks the [model and route](packages/protocol/src/chat.ts) before adding Anthropic `output_config.effort` or Chat Completions `reasoning_effort`. Groq keeps the base cap at all effort levels to avoid requesting extra tokens on rate-limited accounts. Explicit Medium and High on other supported Chat Completions routes reserve 4,096 and 8,192 extra tokens respectively, or 8,192 and 24,576 for Gemini 2.5, with an overall ceiling of 32,768. Worker fields cannot grant this allowance. The 32 KiB beat limit and call count stay unchanged.

`spawn_stage` carries a title, optional background, 1–32 actors and 1–24 cues. Rust supplies the registered component identity. The [catalog](packages/catalog/src/index.ts) and [stage validator](packages/catalog/src/stage.ts) check schema, 24 KiB total payload, paint, paths, unique identities, visible route endpoints and camera targets. Layer sets reuse the existing drawing validator. The content hash and cue-specific actor region travel with a selection. The selected stage is projected back to the agent for complete identity-preserving updates. Old component digests stay separate.

[Layout](apps/desktop/src/stageLayout.ts) converts relative groups to local positions and routes. The [player](apps/desktop/src/LiveStage.tsx) keeps labels at reading size, samples keyframes and animates transfers in causal order. A wide shot frames one layered actor in a local 160 × 100 coordinate system. Shot changes animate the SVG view box. The model supplies data only. No generated code, external art service, video file or additional network capability is required.

One native commit saves the complete timeline in the existing event log. The active cue number is a device-local playback preference in WebView storage keyed by object and content version. Scrubbing the timeline makes no SQLite commits. History is read-only and never overwrites that preference. Native beat replay and cue playback have separate clocks. The local voice can hold the cue boundary until speech completes.

## Trust and lifecycle

1. Tauri starts the Windows host and a packaged Node controller over private pipes. Rust validates resource hashes, owns the SQLite writer and selects the active chat. Only the main WebView may issue desktop commands. A fresh view epoch invalidates the previous display on a switch. Browser preview has no native store.
2. React renders a bounded projection and reports displayed frames. A pointer or keyboard reference includes a node, frame, component, content revision and region. Rust checks these against the released plan. Historical views are read-only. The model cannot operate Settings, change projects or issue user arrangement events.
3. A foreground prompt captures its provider, project permission, turn, base revision and permitted context at admission. P3 runs the Claude Agent SDK with an isolated transport. The privileged runner owns authentication. It reconstructs permitted messages and sequential tool exchanges, including the exact evidence or receipt returned by the broker. The remote model never selects its route. The SDK receives a [capability-specific system prompt](services/agent-runtime/src/prompt.ts). A text-only response to Send creates a transcript entry without advancing the scene revision. A focus change invalidates frame evidence and suspends visual writes until the window regains focus. Explicit cancellation, view replacement and chat changes still revoke the request. See [provider setup](services/agent-runtime/README.md).
4. A semantic beat references registered objects by identity. The controller validates operations, solves layout, compiles motion and binds a proof to the resulting plan and source view. Rust checks the binding before SQLite commits events and a receipt together. A retry returns that receipt. Release follows the commit. A subsequent beat waits for a witnessed frame. Committed beats survive cancellation.
5. Read-only background questions capture a snapshot and detach from the foreground display clock. Each result is conditional on a running task ID and its originating session. A late answer cannot overwrite cancellation. Switching chats leaves the task running. Exiting leaves unfinished questions marked interrupted at the next launch.

## Illustrated component

The SDK gets [visual direction](services/agent-runtime/src/visual-direction.ts) only for turns with the submit tool. The agent supplies a relation, title, labels, symbol names and optional short details through `spawn_story`. Rust checks sizes and counts. The catalog checks the exact component hash, approved vocabulary and semantic shape. The original flow identity remains available for old scenes. The protocol carries no model-supplied rendering code.

The solver can allocate additional space within the available budget. The choreography compiler schedules stage reveals as part of the parent track. The same playback owner drives illustration transforms and connector progress and waits for the last cue before acknowledging a settled frame. The WebView presents a title in Field and illustrated stages in Focus. Stage regions address UTF-16 ranges of the label and detail. A new agent request gets the current illustration content with its object ID so an update can keep other stages intact.

## Data and playback

| Entry point | Contract and invariant |
| --- | --- |
| `scene_chat` | A tagged action plus the current view. Chat search, membership, permissions, task inspection and object controls run in the native host. Import and arrangement additionally require a current revision and usable display. |
| `import_csv`, `csv_page` | CSV bytes come from a user-selected file. The controller parses bounded UTF-8. The writer associates the event, locator, hash, timestamp and source. Page reads check session, reference and revision before returning twelve rows, numeric column indices and full-series bounds. Refresh retains the object and changes the immutable snapshot. |
| `scene_ground` | Resolve cell or bar coordinates by position in that version. A duplicate label never identifies a row. Selected evidence is separate from a model's own explanation. |
| `import_workflow` | The host validates exported workflow job JSON, preserves ordered step numbers, outcome, commit, job and run IDs, and writes a normalized table. The input is user-supplied evidence. It does not authenticate ownership of a run or imply dependencies across parallel jobs. The replay has no write adapter. |
| `scene_background_question` | Up to 4,096 UTF-16 units per prompt, one running question per chat and three per process. The read-only path has no scene commit capability. The task list displays the latest 32 entries in that chat. |

Focus, comparison, pinning, bearing and dismissal persist as user events. The solver retains control of geometry. The working projection is capped at 24 cards. Recovery queries the larger session state. A compact layout can show only the primary item on a very small display.

The host snapshots up to 128 recent motion patterns before compilation. Signatures hash sorted kind and verb paths to causal parents. Only a settled, focused live delivery can increment a signature. A transaction deduplicates session and revision. Exposure decays with a provisional 30-day time constant, with four exposures per unit of compiler compression. Local replay narration waits for both the dwell timer and speech. It requests a local voice only. Neither the timing constants nor speech quality have been calibrated.

## Persistence and recovery

[Schema migrations](crates/scene-store/migrations/README.md) are forward-only. Events and receipts retain their original hashes. Credentials are separate from the SQLite profile. Treat local snapshots, project names, prompts, results and test screenshots as private. Never use a database rollback to resolve an unsupported schema. See [backup and deployment](docs/testing-and-deployment.md).

## Technical diagrams

The tool operation `spawn_diagram` carries a title and plain Mermaid source. The registered `mermaid` component has its own digest, distinct from flow and story. The host sends a bounded candidate through the turn channel to obtain a syntax and render check, without holding the scene lock. Only the matching pending token can resolve the check. The regular controller, admission and persistence checks still run before the beat can commit. Local edits require the current revision and a focused Mermaid target. The same narrow update permission is applied during event replay.

The browser uses an opaque sandbox frame for the bundled renderer with strict Mermaid settings and a separate content policy. Connections are disabled in the frame. The host page keeps its own restrictive style policy. The isolated engine returns an SVG image and measured label rectangles over a one-use channel. React uses the image as an image resource and creates input targets from the measured rectangles. It never inserts the returned SVG into the host DOM. Only unambiguous label mappings are actionable on the drawing. Each non-empty source line also has a stable region within its content version. Selected diagrams provide their source to the model for subsequent edits.

The layout solver reserves a primary diagram surface above the composer and packs additional panels beside or below it. This arrangement supports up to six unpinned panels without user bearings, subject to minimum sizes. Other cases use standard placement and capacity checks. For diagrams with measured node groups the renderer reveals those groups progressively, then displays the complete graph. Other diagrams use a progressive reveal. Motion follows the scene clock and reduced-motion preference. Saved history contains source and versioned identity, with layout computed again at display time.

## Original vector visuals

A create or update in a brokered beat may use `spawn_visual`. The host checks the envelope and the controller resolves the exact portal component version and module digest. The catalog validates a closed drawing language before commit. SQLite stores the original program as node props and the semantic content hash covers the entire drawing. Existing entries retain their own hashes. The browser paints approved primitives with explicit React attributes. It never inserts source markup.

Each drawing has a title (44 UTF-16 units), optional caption (96), and 1–32 layers, bounded to 8,192 serialized UTF-16 units. Each layer uses exactly one circle or path in a local 100 × 100 view, hex paint and optional stroke drawing. Frames encode local translation, rotation in degrees, scale percent and opacity percent. The final pose is always identity. A layer may wait up to 75 percent of its track. Selection returns the entire drawing and supplies its layers to the next scoped turn.

For up to six unpinned drawings without user bearings, layout compares candidate row counts above the composer, orders objects by relationships and gives focused drawings more space. Transparent drawings use their own minimum hit surfaces and the safe-area budget. Pins, bearings and mixed scenes use the standard solver. The choreography compiler schedules causal starts and budgets the internal animation on the same clock as layout transitions. Playback samples that clock for each layer and connection. Reduced motion omits the internal animation. Selection on a moving object uses the existing witnessed-frame path.
