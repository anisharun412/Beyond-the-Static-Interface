# Living Scene runtime

See the [visual research architecture review](docs/visual-research-architecture.md) for the Work and Chat paths, measurements and limitations. On eligible DeepSeek turns, [local routing](apps/desktop/src/visualResearch.ts) looks for paired engineering references. When more evidence is needed, approval permits a public phrase lookup through the native Work command. [Research](services/scene-controller/visual-research.mjs) consumes a separate slot before the director. It returns a typed plan without file, tool or commit authority. The director and visual specialist can share this plan while the simulation works from the original problem.

As of 0.28, the [Windows turn handler](services/scene-controller/windows-turn.mjs) can submit eligible independent pump and transmission proposals through the same bounded broker as single-turn transfer scenes. The compiler accepts authored shot targets and a finish. For volute cutaways the provider chooses the housing and outlet palette while the compiler solves their shared profile. Earlier full-outline proposals remain valid. Length-limited mechanism replies get one compact retry within the existing budget. The displayed response still depends on an acknowledged scene commit.

The [offscreen reviewer](apps/desktop/src/reviewFrame.ts) compares rendered frames with and without selected features. The native host accepts only fixed diagnostics tied to an existing operation and cue. Review cannot grant new tools, bypass admission or trigger a second commit.

## Measured artwork

The [director and specialist broker](services/scene-controller/delegation.mjs) routes eligible sampled material changes through the [material study compiler](services/scene-controller/src/simulation/material-study.ts). The first response combines the executable state model and its illustration. State validation precedes illustration review. A local critic examines executed frames and sends fixed correction guidance to the visual specialist when needed. The specialist receives the question, verified samples and moving keys, with no project access or write authority. It shares the existing cancellation signal and request budget.

The [turn meter](services/scene-controller/turn-meter.mjs) records a bounded sequence of artwork decisions. The Windows host checks the event vocabulary and maximum length before displaying it. These diagnostics distinguish verified readings without artwork from a composed illustration. See [live evidence and limits](docs/work-to-scene.md).

## Claude Agent SDK and project access · 0.20.3

[The Work to Chat handoff](docs/work-to-scene.md) copies a user-reviewed brief into the Chat composer. Tool capabilities, folder grants, file contents outside the excerpt, approval handles and Work sessions stay in Work.

The interactive terminal uses the native Windows pseudoconsole API, an isolated environment block and a kill-on-close job. Rust verifies the view, project, folder token and active session. xterm.js renders terminal bytes locally and sends bounded input and size changes through the foreground channel. The agent cannot attach to that session. A separate reviewed command mode retains per-command confirmation.

CodeMirror owns only the editable draft. The broker computes change ranges independently and accepts only indexes from those offered for this approval. It reconstructs the selected file versions before validation and checkpointing. The local Git action re-reads status, refs, index and comparison after confirmation. It rejects stale reviews and never runs a push. Concurrent external changes can still race between the final check and the Git process. Avoid other Git writers during approval.

Git review uses the independent reader. The controller parses NUL-delimited status records and resolves each requested comparison against a fresh status list. It runs Git with explicit repository and working tree paths, literal pathspecs, disabled external diff tools and no optional locks. There is no agent tool for the interactive terminal or Git panel.

The editor and the Work agent's `edit_files` tool share a broker operation. The editor supplies complete draft baselines. The model supplies one unique replacement per existing file. Both produce a bounded list of complete before and after versions for a single approval. The broker rechecks all baselines, writes each file and confirms one checkpoint. On failure it attempts reverse-order rollback and reports incomplete recovery. Existing single-file checkpoints remain readable. A crash between filesystem operations can leave a partial group. Check unconfirmed entries and Git before resuming.

Both terminal modes occupy the foreground Work channel. A local PowerShell process starts in the selected folder with an explicit environment and no model credentials from DyUI. Reviewed mode consumes one user response per command. Output and the next prompt go to the local inspector. Stopping requests process-tree termination. This is a user-controlled shell with Windows account privileges.

The Work inspector uses the existing native folder grant. Rust admits a single independent reader alongside a foreground run and checks the current folder token and project again before returning its result. The reader starts the verified Work broker without a model key or approval channel. File inspection shares the project path and text checks. Change details use session-bound checkpoint row IDs. Only the selected checkpoint is sent to the inspector.

Work SQLite adds three tables on first open. `work_task` stores local checklist entries, `work_plan` stores the latest complete agent plan, and `specialist_event` keeps a bounded log by session. Specialist activity comes from SDK lifecycle and tool hooks. The Windows bridge limits attached identity fields and tool names. The UI correlates activity by turn and agent, without storing specialist transcripts or private reasoning in the activity log.

Chat uses the scene gateway. Work uses a separate native command and a verified project runner. Each starts a fresh AppContainer for the TypeScript SDK and CLI. The native host owns the selected directory and checks project permission. Only the trusted Work runner resolves file paths, issues approval requests, performs approved actions and stores scoped SDK transcripts. Work cannot submit scene beats. Chat cannot invoke the project tools. The [Work guide](docs/claude-agent-sdk.md) documents the APIs, operational boundaries and remaining coverage.

The Work command captures the user's project, model override, extension names and optional collector endpoint. Its private control channel binds changes to the active turn ID. The broker resolves model IDs against the same saved endpoint. A new adapter receives the next upstream request without changing the isolated worker's gateway ticket or the session scope. Local Markdown extensions are reconstructed inside that worker. Project manifests cannot introduce script hooks or new network routes.

The broker handles MCP authorization, loopback callbacks, per-run tokens and transport approval. Trace export is independently approved and receives only span timings, status and numeric counters. Credentials, chat text, tool arguments and workspace paths are excluded from the trace schema. Terminating a task destroys the in-memory authorization state.

The connection check uses a separate Work action with no provider key, SDK query or session creation. It returns a bounded tool name list. During a run, resource identifiers are passed to the chosen MCP server only. Read results must match the approved URI. The model router captures each attempt's requested model and acknowledges a pending change on a successful response. Overlapping older requests cannot overwrite the active selection. Matching response model IDs and provider aliases are reported separately.

## Specialist contract and evaluation · Step 33

### Rotary contact and attached surfaces · 0.15.102–0.15.103

The director can attach existing parts to a rotating focus with `together`. The storyboard compiler partitions the scene into the turning assembly and stationary observers. It composes the camera with a rotation around the focus center. A passenger shares the pivot, so a marking on a disc follows the disc through a turn. A swept-radius bound limits magnification. Studio still stores at most one group and one local track per mark per cue. New drawings use existing primitives and old scenes keep their saved transforms.

The [rotary slider](services/scene-controller/src/simulation/rotary-slide.ts) implements two constrained projections for qualitative mechanism questions. A crank pin moves in a vertical slot, or an eccentric circular cam moves against a flat follower. Each quarter turn has 13 samples. The normal coordinate is shared by the journal, shoe, rod and output tool. Interpolation preserves the normal displacement between samples. Tangential displacement is free. The sampled circular path is polygonal between knots, and the disk outline is a cubic approximation. This model assumes contact, a return load for the cam, ideal guides and negligible clearance. It does not compute forces, wear, friction, or separation at speed.

The agent chooses the housing, working end, rotor detail, finish, colors, stroke, camera emphasis and application. The compiler measures the working contour on the attachment axis and seats it on the rod. A malformed mounting face is rejected before commit. The mechanism owns its motion-specific captions. The generic storyboard remains available for other subjects, and the direct tool still routes numerical, roller and comparison requests outside this projection.

After the first installed trial, the rotary tool switched its three art fields to bounded arrays of coordinate pairs. Existing local vector paths remain readable. A separate storyboard repair recognizes a request for a slotted encoder close-up. It reuses the proposed disc and detector IDs, reprojects them with an illustrative ten-slot rim and carries the index around the shaft. The artist supplies the earlier views. The close-up isolates the working surfaces and keeps the optical reader stationary. Slot count is illustrative, with no calibration or electrical pulse simulation.

### Two-sided compression · 0.15.99

For qualifying flat joints the direct mechanism tool requests three original filled contours, optional face details, material colors, labels and two explanatory sentences. The [compression solver](services/scene-controller/src/simulation/compression.ts) owns the visible seating and squeezing motion. This keeps numerical simulations, rotary couplings and other specialized mechanisms on their existing routes. The four displayed states compile into ordinary Studio frames and preserve their region identifiers.

The solver works in drawing coordinates after path normalization. It projects subdivided edges onto the tangent to the contact plane, compares only overlapping intervals and finds signed clearance along the normal. It recenters the flexible layer, translates both rigid supports to the layer and fits them again at several candidate thicknesses. It rejects intersecting supports, unsupported open or degenerate contours, missing overlaps, excessive geometry and out-of-frame repairs.

Tangential coordinates remain fixed. For each overlapping pair of line segments the gap varies linearly in the common interpolation parameter. The minimum across all pairs is concave. The two endpoints bound penetration, and the midpoint residual bounds interior separation with a rounding allowance. This argument applies to the subdivided drawing and the common tween, with no independent rigid movement superimposed. Curved paths use bounded subdivision. Neither material stress nor leakage is computed.

The author describes the assembly and its purpose. The controller narrates contact and compression from the solved geometry and screens a limited set of unsupported claims. The renderer draws hatching inside the same paths. The optional evaluation probe independently samples actual SVG paths after removing the shared camera and records only outcome flags.

### Cold window admission · 0.15.98

For a new unscoped question, the Windows host can stage the private runtime before admission. If staging was needed it releases the host lock once, allowing queued window events to invalidate the previous display. It checks the original view, permissions and settlement again before calling the admission function. No request or durable message is retried. Scoped questions and continuations retain their original witness requirements.

### One subject across multiple shots · 0.15.96

For eligible fresh qualitative questions the [storyboard compiler](services/scene-controller/src/simulation/storyboard.ts) accepts a single bounded proposal via the existing direct mechanism tool. A persistent part has an identity, a role, a label, paint and a contour in a shared illustration. A shot refers to that identity and supplies a caption, viewpoint and optional action. The tool schema contains no scripts or screen coordinates. Numeric simulations and specialized contact checks keep their existing routes.

The compiler emits ordinary Studio frames. A group track pans and magnifies the world. Part tracks change opacity, position, rotation and scale in that world. The frame stores any changed contour so seeking can reconstruct the result directly. A profile uses separately drawn paths and leaves the primary geometry intact. The player clips magnified artwork beneath a fixed label strip. Dimmed casing layers yield pointer and keyboard selection to exposed parts. No new database schema, native command, playback clock or voice queue is required.

### World artwork and camera ownership · 0.15.93–0.15.94

The transfer director describes scenery and a per-beat camera intention. The controller parses bounded vector data, lays out the active mechanism and compiles the camera into existing Studio group tracks. A signal already has a group for position and orientation, so its local transform is composed with the camera at the same 13 samples. The renderer interpolates these saved numbers alongside independent layer tracks. The sampler and evidence overlays are outside the moving group. Pause, reduced motion, selection and restore continue through the original player.

The new [director contract](docs/explanation-director.md) is scoped to qualitative engineering transfers. The numerical solver and mechanical contact routes retain their separate contracts. No change to persisted schema, database migrations, renderer privileges or dependencies is required.

### Cosmetic repair at the provider boundary · 0.15.92

For a qualitative transfer, the controller normalizes decimal percentage centers, hex ink notation and construction name casing. An open filled layer becomes linework along the same points. Closing it automatically could invent a surface. The original proposal stays intact. The strict scene parser checks the normalized copy, including unknown keys, actor identity, input order, path geometry and bounds. This pass cannot infer an absent device, replace arbitrary paths or recover invalid JSON.

### Measurements on the qualitative route · 0.15.91

The [transfer caption module](services/scene-controller/src/simulation/transfer-caption.ts) detects common numeric readings in proposed replies when the prompt contains no digits. A readable noun can survive removal of a standalone magnitude and unit. A bare value or a residual ambiguous expression triggers repair. Unsupported readings in optional effects are omitted and readings in primary actor labels or titles block admission. Structural and dimension checks run first. The final caption and rendered payload are compiled together. This guard is intentionally narrow. It does not recognize all units, spelled-out numbers or claims involving user-supplied numeric inputs. Numerical simulation retains its own verifier.

### One continuous Studio surface · 0.15.88

For a solo Studio object the desktop extends the validated paper color across the full workspace behind the controls. The controls remain in the host. The solver still reserves their measured bounds. Multi-object layouts retain their separate hit areas. The SVG uses the existing 480 × 240 logical coordinates, with uniform scaling. A different aspect ratio can leave open space at the sides.

The [director guide](docs/explanation-director.md) documents the new authoring choices. Part poses and layer drives compile to the existing 13-point Studio tracks with stable region IDs and one clock. A child rotates about its local center before the parent inspection transform. Short profile names are expanded in the controller. No provider code executes in the WebView. Existing saved scenes play their original tracks. There is no new storage schema, model call or dependency.

### State dependencies, illustrations and retries · 0.15.85–0.15.87

The [transfer-state verifier](services/scene-controller/src/simulation/transfer-state.ts) runs on the retained ordered graph before layout. It is shared by qualitative transfer scenes. The agent may give a payload a short `state` identifier such as `temperature`. In 0.15.86 the model supplies the ordered edges. The compiler connects the latest value per sender and identifies forwarding and merges. A component with no input can start independently if it is a source in the graph. The first sender can initiate a feedback loop. The internal API supports explicit one-based dependency indices in `uses` and an `operation`. The live tool omits both fields after the 0.15.85 trials showed repeated invalid references.

The verifier rejects repeated dependencies, stale references, future inputs and inputs delivered to a different component. Forwarding requires a single input and preserves known state and dimension. Conversion changes an explicitly supplied state identity. Combining needs at least two distinct current inputs. A limited vocabulary recognizes common electrical and mechanical quantities and units. Feedback checks trace actual causal paths. A sensor on a separate input branch cannot close the controller's loop. Roles are identified from actor names and IDs. One input per sender is retained, so independent simultaneous channels from the same sender require separate actors.

In 0.15.87 a feedback question that names a recognized controller or sensor requires that role in the diagram. If the diagram includes a recognized controlled process such as a pump or motor, the path from control to measurement must pass through one such process. A loop can start at the sensor. The verifier checks order relative to the controller in that case. This is role-level matching. It cannot identify every device or distinguish two equally plausible devices in the same role.

State and operation annotations are optional for compatibility. This verifier checks internal consistency of what is declared. It cannot prove the physics of an arbitrary conversion, check all natural-language claims or derive a missing equation. The numerical simulation path and its validation are unchanged. Validated plans compile to ordinary Studio frames and tracks. No migration or new code execution capability is required.

An actor can include up to three original `layers` in the same local coordinate system as its icon and moving part. All contribute to the fit. Closed paths marked solid receive a fill. Layer marks have stable actor-relative IDs and follow the actor transform. Each moving part retains its own motion. Extra layers are part of the parent scene, so they cannot be independently persisted or moved between chats.

The Studio size limit is 24 KiB. If a candidate exceeds the limit, the compiler removes generated trails first, then optional wave decoration if needed. It checks size again and rejects a scene that still exceeds the limit. This keeps authored detail intact without expanding the storage contract.

The chat adapter passes retry causes as local accounting metadata. The meter records only allowlisted values on a repeated generation within a single request. The native host rejects unknown categories, first-attempt attribution and retry metadata on specialists or reviews. Settings distinguishes these retries from proposal rejections, where validation initiated another logical request. The latter can include drawing, actor, transfer, causality, payload, placement or final preflight failures. Recorded categories contain no API keys, model arguments, raw errors or prompt text.

### Causal transfer order · 0.15.82–0.15.84

The director and compiler share [transfer intent](services/scene-controller/src/simulation/transfer-intent.ts). The director requests the shortest sufficient explanation and the local compiler checks the order. Every sender after the first must have received an input. A recognized one-way destination requires a continuous chain without revisits. For explicit outages, the full proposal must respect both unavailable directions before any trimming. The compiler retains the complete prefix through first delivery, removes unused trailing actors, remaps indices and checks connectivity again. It never builds a shortcut between nonadjacent transfers. Broken chains and missing destinations yield specific repair hints.

The stopping rule uses English phrases and explicit endpoint names. Branches, retries, feedback and return journeys can legitimately revisit an actor. The rule treats those requests separately. A connected route cannot establish the physics, payload meaning or completeness of an explanation. Independent simultaneous sources are outside this single-origin model. The Studio format still needs at least two beats.

Optional decoration and effect fields may arrive as null. The decoder treats these as absent while validating required paths, bounds, identities and unknown keys. Completed and future lanes have distinct weights. Two fading marks follow delayed samples on the same curve as the moving signal. Both disappear at the paused endpoints.

In 0.15.83 a simple publish/subscribe question naming two to four subscribers in words triggers a separate delivery check. The broker needs an incoming event and each named subscriber needs one outgoing event from that broker. A binding alone is insufficient. Questions explicitly about filtering, retries or missing recipients can have different completion conditions. The check recognizes terms in labels and payloads. It cannot prove two messages carry the same data.

The compiler also rejects several known physical inconsistencies, including a pressure wave sent from a microphone to an electronic preamp and charge described in millivolts. It suppresses common unsupported numeric measurements in optional effects. These are narrow checks on qualitative descriptions. Numeric simulation and general dimensional analysis are separate concerns.

In 0.15.84 a recognized persistent outage suppresses optional effects on all of its transfers. For a one-way detour, the compiler states that the direct link is down and confirms arrival on the alternate route. An explicit recovery falls outside that rule. The saved Studio steps remain the sole source of captions, speech text and the completed chat answer.

### Transfer startup and narration · 0.15.79–0.15.81

The [Windows turn handler](services/scene-controller/windows-turn.mjs) uses a direct path only for fresh, unselected qualitative transfer questions on the supported DeepSeek adapter. The native host still verifies and starts the provider process. For this one declarative tool, the gateway builds the bounded request itself and skips launching the additional SDK bridge, AppContainer and CLI. It accepts only a single transfer proposal. It cannot execute provider code. Other requests retain the isolated worker, including general agent turns, selected evidence, continuations and existing scenes.

The gateway keeps effort settings, metering, cancellation, the 180-second deadline and the three-proposal limit. It supplies real rejection receipts on repair. It returns the saved captions only after the receipt matches the committed node, ordinal and revision. A missing receipt never triggers a second commit.

In 0.15.79 the Windows host sent both `createNote` and `sceneTurn` for visual questions, which left the optimization inactive. In 0.15.80 the handler checks for the `submitBeat` function supplied for scene turns. The legacy note flag alone cannot authorize a write.

The [transfer caption compiler](services/scene-controller/src/simulation/transfer-caption.ts) uses the resolved path endpoints and visible payload to write the English route sentence. The optional local effect is dropped when it appears to describe another handoff or an unrelated component. This vocabulary check is heuristic. It cannot verify arbitrary natural-language claims. Existing journal entries keep their original captions.

The free finish fits an agent-drawn silhouette and an optional internal detail together. The detail can translate and turn at departure or arrival. The layout search tries signed curvature preferences against actor and label clearance before trying alternate bends. The timeline, displayed captions, voice input to the speech engine and saved answer all consume the same ordered steps. The template for the route sentence currently uses English.

In 0.15.81 the [signal layout search](services/scene-controller/src/simulation/signal-film.ts) tries up to nine placements derived from the agent's coordinates before resorting to a graph layout. Per axis, it can keep the authored values, stretch their range or evenly space distinct values in the same order. It tries the least total squared movement first. The same spacing, label, path and crossing checks apply. A wholly coincident proposal still needs a fallback. Individual contours and moving details belong to the saved Studio object.

### Directed transfers · 0.15.75–0.15.78

In an empty, unselected conversation on the compatible direct tool path, a qualitative question about the movement of data, signals or control can use [signal-film.ts](services/scene-controller/src/simulation/signal-film.ts). The provider receives one small `direct_mechanism` tool. The proposed plan has a paper color, two to six actors with individual line drawings, and two to six narrated transfers. A transfer names its source, target, payload and medium. The same turn meter, gateway, cancellation, repair budget and native admission checks apply. Explicit numeric, code, text-only and Mermaid requests retain their own routes.

1. Normalize references and reject missing, self-directed, ambiguous or disconnected transfers. Normalize local line drawings with the same bounded path parser used by mechanical illustrations.
2. Try the proposed arrangement, then alternatives based on branch depth, perimeter and staggered positions. Sample the routes to prefer fewer intersections between unrelated transfers. Check candidate quadratic paths against unrelated actors, labels and margins. A reverse transfer can use the opposite bend. Keep the same positions and mark identities through every cue.
3. Sample the chosen path for both the moving payload and its heading. Time the sender and receiver emphasis to departure and arrival. Pass the Studio size, motion and label checks before submitting a single scene object. Historical replay consumes the recorded marks and tracks.

Version 0.15.76 sends only the current question as user content on the initial, context-free transfer request. Repairs still carry the tool history. The artist can choose etched corners, a solid stencil or soft color behind each drawing. The icon fitter accepts bounded strokes outside the nominal square, fits the entire control hull, then emits numerical paths. This extra tolerance applies only to icons. Contact geometry keeps its original coordinate limits.

Version 0.15.77 distinguishes one-way chains, branches and directed cycles. For a short chain it can stagger components in transfer order. A longer chain can fold onto a second row. When the agent omits a finish, the compiler considers the medium, fan-out and presence of a cycle. Wave and bit marks are symbolic. Their frequencies, amplitudes and patterns have no numerical interpretation. Explicit feedback-control requests need a directed cycle. That structural check cannot establish that a cycle includes the correct sensor, plant and controller.

Version 0.15.78 recognizes two English forms of an explicit outage, such as “X loses its direct link to Y” and “the link between X and Y goes down”. The director requests those single-word endpoint IDs. The verifier checks the direct edges in both directions before calculating reachability, so an indirect route remains legal. The rule does not model changing availability, one-way failures or arbitrary natural language.

The [research record](docs/design/LIVING-SCENE-RECORD.md) assigns geometry to the system in A1. Here the agent can propose local drawing coordinates and preferred positions to support original art. The compiler owns the final placement and travel. Components are selectable regions within one Studio object. They do not yet have independent graph lifetimes or salience. Sampling does not prove continuous clearance, and a connected graph alone cannot verify the engineering claims in a caption.

### Admission and repeated markings · 0.15.74

Before opening a new unselected question, the desktop releases its host lock while a window event, restoration or display acknowledgement is pending. It checks the originating view again after each wait, for at most two seconds. This wait precedes the user-message write and provider request. Selections and continuations keep their original witness requirements. The translation compiler preserves short numeric suffixes on overlong feature names so repeated markings remain distinguishable. It still rejects duplicate identifiers.

### Native display races · 0.15.73

The window callback invalidates the view clock before taking the host lock. If the native writer refuses admission while that clock change is pending, the transaction has rolled back. The foreground submission loop releases the lock and uses the existing bounded display wait. It retries the same candidate locally only through normal turn, revision, focus and view checks. A cancelled or replaced question cannot commit. A successful receipt, a different storage error or an admission refusal with a current clock never takes this path. Storage errors map to fixed explanations that omit SQL, private data and provider payloads.

### Rounded tools · 0.15.72

The [tip profile check](services/scene-controller/src/simulation/tip-profile.ts) can join a separate rounded nose to a rectangular shaft. When the nose crosses the tool axis twice and the axis lies inside the shaft, the compiler extends the shaft into the rear 30% of the nose. It rejects a gap larger than a quarter of the actor length and rechecks the profile after fitting. Other outlines need separate handling. A [WebView probe](tools/evaluation/src/contact-probe.mjs) samples 97 points between 2% and 98% of the upright tool's height at each paused pose. The result concerns the axis of these upright tools. It does not establish connectivity of arbitrary silhouettes, hollow parts or rotating assemblies.

### Contact complexity · 0.15.71

The [surface solver](services/scene-controller/src/simulation/contour-contact.ts) still limits an encounter to 48,000 segment pairs. For a larger input, each body can discard segments strictly behind one of its first 16 filled segments over their complete projected interval. The two lines have affine heights. Strict dominance at both endpoints proves dominance between them, and translation preserves that ordering. The solver only reduces its temporary collision representation. It preserves all painted layers, including inlays, and rejects cases still over budget. Regression tests check a detailed engraved plate, an exposed protrusion and an over-budget pair.

### Visible contact surfaces · 0.15.70

For a single contact pair in a qualitative scene, the controller identifies the exposed layer at the end of the tool. It checks the main fill and that layer against the paper. When the contrast ratio falls below 3 to 1, the [color adjustment](services/scene-controller/src/simulation/visual-critic.ts) mixes the material toward black or white in bounded steps. It makes one decision for every cue. Previously saved artwork keeps its original colors. This check cannot guarantee contrast over every overlapping actor or decoration.

### Worker delivery and composition · 0.15.69

The native [question reader](apps/desktop/src-tauri/src/agent_question.rs) places each complete JSON line or its read error on the same bounded channel. It still requires a newline within 65,536 bytes. Shutdown cannot overwrite the first delivered failure with a trailing read error. The host distinguishes transport, verification and storage failures without displaying provider payloads. Invalid optional accounting emits only a rejection marker. A trial without validated metrics remains unconfirmed. The normal gates for the turn, revision, answer, scene and receipt still apply.

The [optical solver](services/scene-controller/src/simulation/sight-line.ts) derives beam transmission and receiver highlights from the same 13 opacity samples per cue. During the blocked hold it can recast an English crossing verb as a continuing state. The camera follows the blocker and receiver unless the author chooses shots. The [intersection solver](services/scene-controller/src/simulation/scene-relations.ts) can extend a long, fully painted guide at its ends by up to 10% total to fit a short overrun. The correction is constant across frames. The original trajectory, attachment checks and subsequent validation remain in force.

### Ordered crossing narration · 0.15.68

The [translation controller](services/scene-controller/src/simulation/travel-order.ts) checks explicit two-axis moves followed by a simultaneous return. After solving both guides it compares English direction phrases with the stroke currently on screen. It can correct a one-cue delay, a conflicting direction or an assertion that the diagonal return retraces the two legs. It retains compatible narration. The text check is heuristic and does not cover arbitrary languages or infer every possible paraphrase.

For an explicitly ordered return, the decoder can expand a valid pair of driver centers into the four-cue sequence. For an explicitly rounded contact on a straight grade, it can inset a circle centered on the bottom edge by its physical radius. Both changes precede the usual checks for direction, attachment and contact.

### Curved silhouettes and guide details · 0.15.67

The [arc decoder](services/scene-controller/src/simulation/arc.ts) converts local SVG A/a segments to ordinary cubic paths using the [SVG 2 endpoint conversion](https://www.w3.org/TR/SVG2/implnote.html#ArcImplementationNotes). Curve segments span at most a quarter turn each. The same local bounds and expanded path budget apply. This is a cubic approximation. It accepts a bounded subset of SVG arc parameters, with explicit flags and separate numbers.

For a requested crossing the provider authors two guides and a follower, with an optional fourth actor. The prompt puts runner details on the follower. When decoding a rigid detail attached to a guide, the controller can reseat a detached detail on the guide's transverse centerline. It preserves the station along the guide and lets the ordinary attachment solver carry descendants. Large or out-of-span offsets fail validation. This checks the projected primary shapes, without inferring mechanical intent from an arbitrary illustration.

### Local paint, movement and narration · 0.15.66

[Rectangle decoding](services/scene-controller/src/simulation/rectangle.ts) accepts four local coordinates as numbers, decimal or percentage strings, or a complete named rectangle. An array always means left, top, width and height. The parser rejects extra fields and ambiguous sizes. A corner radius creates a closed quadratic outline. The existing four-unit edge allowance still applies to ordinary layers. Empty extents, invalid tuple structure and overflow have distinct redacted diagnostic codes. Older trial files can still contain `rect`.

The layout pass checks moving labels against moving actor boxes on each shared interpolation interval using the existing swept overlap solver. It reserves room for other captions, joints and moving indicators. A label can fit inside a hollow frame or a declared containment region. Contact surfaces remain obstacles. Crowded layouts can still lose an optional label if all candidates fail.

[Straight-grade review](services/scene-controller/src/simulation/straight-face.ts) checks selected English endpoint, full-span and direction statements after solving motion. Corrected sentences feed the shared caption and speech sequence. A vertical dimension line follows the same point on the follower from its initial height when there is space. This comparison conveys displacement without inventing units. Numeric geometry, ambiguous language, compound mechanisms and general speech alignment remain separate problems.

### Translation tool contract · 0.15.65

To reduce redundant choices, the provider sees one paint object per layer. The decoder independently enforces exactly one shape. For supported ordered crossings it receives two axis bindings. For a supported straight grade it receives a single top-face binding with four zero gaps. Indexed spring requests require a fixed mount id. The general mechanism tool retains the broader relationship vocabulary.

The translation decoder accepts three- or six-digit hexadecimal colors without a leading hash. For descriptive feature names of 7–32 ASCII identifier characters it removes underscores and hyphens and takes the first six characters. Two sibling names sharing that key fail validation. Prefer short, stable, distinct keys. The spring decoder can resolve an omitted mount reference to an independent actor explicitly named `mount`. It never invents a missing support.

### Reconciling shape, motion and captions · 0.15.64

A flat support and decorative strip passed a contact test for a question about a rising face. For explicit qualitative English requests for continuous contact on a straight upper surface rising or falling to one side, the [face compiler](services/scene-controller/src/simulation/straight-face.ts) now requires one contact pair and a fixed support. It uses an authored straight upper edge with the requested sign when available. Otherwise it constructs an illustrative slope within the support envelope, maps decoration into the remaining material and checks the sign of the actual displacement. Short or misplaced left-to-right and right-to-left strokes are fitted within the available working span. This construction does not assign a measured angle. The route excludes numeric, curved and explicitly level requests. The first closed outline on a single working pair is treated as solid, preventing an inlay from becoming the only load-bearing part.

For a two-seat indexed slide, the author supplies the stock, tip and optional mount. The controller owns the cuts and their highlights. It removes independent redundant seat badges, converts common A/B references into consistent ordinal descriptions and corrects a supported class of claims that imply contact during the clearance hold. Other natural-language contradictions can still pass. The specialized schema limits the number of actors. The general translation route remains available for other motions.

### Shape and continuous surface following · 0.15.63

The controller accepts a normal clearance per cue in the existing `surface` constraint. For example, a probe travelling across the upper face of a sloping surface can use

```json
{"kind":"surface","actor":"probe","target":"plate","side":"top","gaps":[0,0,0,0]}
```

The authored centers supply tangential travel. The [attachment solver](services/scene-controller/src/simulation/scene-relations.ts) resolves both tangential dependencies and the target normal position before fitting the probe. Other attachments can follow the resulting motion. Contradictory bindings, cycles, missing support or a nonzero gap on a required touch cue fail validation. Gaps use world units along the declared axis. Their normal component replaces any proposed motion on that axis.

With zero gaps at consecutive cues the [contour solver](services/scene-controller/src/simulation/contour-contact.ts) also verifies intervening contact. For each edge pair it partitions travel at projected endpoint exchanges. On each interval the slope difference fixes which end of the overlap gives the smallest separation. The solver unions the intervals with a gap within tolerance, rejecting any uncovered portion. The existing swept penetration check still applies. A list of touch cues without gaps retains its endpoint semantics. A nonzero gap at either end enforces the requested distances at those cues, without prescribing the full intervening distance.

For a single supported contact or indexing pair, the [tip critic](services/scene-controller/src/simulation/tip-profile.ts) recognizes explicit English descriptions of a rounded working end. It estimates the front of all filled layers in physical coordinates. It checks the rise on both sides of the apex at two distances, distinguishing approximately quadratic curvature from a point or flat. On failure it retracts the layers along the normal, adds a circular end using the working layer’s color, rechecks the silhouette and fits it against the support. Invalid or overly complex tips require another proposal. The checks are approximate and do not infer arbitrary shape semantics or verify a specified radius.

In the indexed translation tool the author now gives a fixed `mount` id for a spring. The compiler generates the joint and its attachment points. The decoder still accepts the older explicit joint form. A translation scene can name a rigid actor in `rig.trail` to progressively reveal its center path. The compiler defaults to the follower on an ordered crossing and uses its painted anchor. The path has the same command topology at every cue, including seek and return. A trail represents movement and implies no material was deposited.

### Directional contact and local features · 0.15.62

An author can declare a rigid part approaching a specific face, for example

```json
{"kind":"surface","actor":"tip","target":"stock","side":"top","touch":[1,4]}
```

This entry in `rig.constraints` requires contact at the named one-based cues and forbids penetration throughout the sequence. It permits extra contact at other cues. The [contour check](services/scene-controller/src/simulation/contour-contact.ts) compares filled edges along the face normal wherever their tangent intervals overlap. It evaluates both cue endpoints and times when projected segment endpoints exchange order. Under common rigid translation the separation between those extrema is piecewise linear. The tolerance is 0.025 world units before display fitting. Curves use the existing 64 subdivisions. Decorative strokes are excluded and the budget is 48,000 segment pairs per query. This directional test is conservative for interlocking solids, holes and shapes passing around the back of a surface. It does not cover rotation or deforming material.

An original layer can carry a `feature` key starting with a letter and containing at most six ASCII letters or digits. Keys must be unique per actor. Its compiled mark is `art-<actor>_f-<feature>`, shared by the renderer, cue-scoped selection and replay. Retaining both names preserves identity when the layer order changes. Unnamed layers retain positional ids. There is no matching of renamed features across independent generation turns.

For a two-seat slide, `rig.indexing` takes `actor`, `target`, `side`, optional `pitch` (25–55 percent of stock length, default 40) and optional `reverse`. The [compiler](services/scene-controller/src/simulation/indexed-motion.ts) cuts two V profiles into rectangular stock, fits decoration below the cuts and uses the filled tip perimeter to determine seating depth. It controls both bodies’ trajectories, even if centers were supplied. The sequence establishes the first seat, lifts clear, advances one pitch and engages the other seat. Both selectable lip marks retain their stock-local indices through reversal. The camera alternates wide views with tip details. A single optional return spring uses a fixed support. This is a kinematic explanation with no force or spring-rate calculation. Automatic routing recognizes a narrow set of English requests about a sliding mechanism and the next notch, recess or groove.

### Painted anchors and engagement · 0.15.61

For the ordered two-axis request below, an explicit follower “at the intersection” or “on the crossing” requires two alignments to distinct guides. The solver centers the first painted outline of each participating body, overriding local anchor percentages and offsets for that pair. It checks that the crossing stays within each guide’s primary span. Child bindings inherit the corrected trajectory. The span check assumes continuous guides. Holes and internal gaps require further tests.

The scene critic also checks for a visible gap at the first and last cues of selected English requests for seating and re-engagement. It infers the pair only for two rigid movers translating along perpendicular axes. This check works without actor labels. It cannot establish that a particular notch was reached, prove continuous contact or rule out interpenetration. The drawing remains agent-authored.

### Translation authoring · 0.15.60

For supported straight-line requests the provider sees one driver representation, four absolute world centers. The schema also exposes independent guides, rigid following, joints and original layered paths, rectangles and circles. The same controller decodes and checks the result. This reduces conflicting movement fields while retaining the general tool for compound mechanisms. Routing uses English wording and can misclassify requests. The provider schema is a generation aid. Native admission still validates the compiled scene.

### Requested motion order · 0.15.59

The [timing pass](services/scene-controller/src/simulation/travel-order.ts) recognizes a narrow English request for two successive cardinal directions on different axes followed by an explicit return of both. It retains the authored travel extents and applies a shared four-cue clock to rigid drivers before resolving attachments. A second pass checks that the resulting actors move on the requested axes and return to their starting positions. Missing or opposing travel, rotation and resizing require repair. The pass is specific to this form of motion instruction, independent of the name or shape of the mechanism. A final caption without a return reference is replaced with a description of the return.

### Shared spatial relationships and review · 0.15.58

The free mechanism tool accepts up to 18 entries in `rig.constraints`. Existing scenes keep their original marks and tracks. The [solver](services/scene-controller/src/simulation/scene-relations.ts) runs during generation before fitting the scene to the display. It works in world units and uses a dependency graph per axis. A child may follow different horizontal and vertical guides. A single-axis attachment leaves the other coordinate where it was drawn. Each axis has one owner. Missing references, cyclic dependencies, a second owner, resizing and rotations on constrained bodies fail validation.

For example, a moving head can stay at the intersection of two guides and inside the work area.

```json
[
  {"kind":"align","actor":"head","target":"column","axis":"x"},
  {"kind":"align","actor":"head","target":"row","axis":"y"},
  {"kind":"inside","actor":"head","target":"area","margin":4}
]
```

An alignment places `self` percent of the child at `at` percent of the parent, with optional signed `offsets` per cue. Both percentages default to 50. The solver compiles follow, pinTo and dock into the same graph. Docking chooses painted support points. An optional `avoid` rule reserves clearance between two world boxes. Each coordinate follows the same interpolation parameter, so intersecting the four intervals of overlap detects a crossing between cues. Touching at exactly the requested margin is allowed. Containment follows from the endpoint inequalities. These are explicit box constraints for rigid translations. Overlap remains possible for unbound pairs such as a slider drawn over its guide.

The [critic](services/scene-controller/src/simulation/scene-criticism.ts) checks unambiguous English movement, hold, relative position, shared translation and contact claims about uniquely labeled rigid actors. For contact it looks for a separating gap across 16 projections of filled contours. A gap contradicts contact. An inconclusive test cannot prove that two arbitrary shapes touch. Up to four findings identify cues and actors for the existing bounded repair loop. The plain Studio preflight also rejects selected movement claims when only labels, colors or a shared camera changed. Historical replay uses saved results.

### Line of sight · 0.15.57

[The visibility constraint](services/scene-controller/src/simulation/sight-line.ts) handles a translating opaque stop between two fixed endpoints. The agent specifies four role references in `rig.sight`, the artwork, initial boxes, narration and optional shots. The controller chooses the dominant endpoint axis, aligns the facing painted ports and moves the stop and its carrier together. The incident segment ends at the leading edge. The second segment fades over one track interval on the clear side of the crossing. Both parts use cue progress, including when seeking.

The controller requires a solid rectangular first layer on the blocker. It rejects missing or duplicate roles, a gap too narrow for travel and an overlapping support. It can replace simple conflicting direction and polarity claims. The first implementation covers one insertion, hold and retraction. Reflection, diffraction, rotational encoders, multiple simultaneous obstructions and circuit polarity are outside this check.

### Labels and moving parts · 0.15.56

The compiler takes the union of each link's fitted endpoint positions across cues. A six-unit margin covers spring deflection, stroke and end caps. Labels reserve their entire sweep against these bounds and the falling stream. A wide body can carry a label near either corner when the center is busy. The bounds are conservative for diagonal links, so a label may be omitted even if some whitespace remains.

The camera fits the translated circles along flow tracks as well as the static artwork. This matters for free particles. A drop can travel below the last solid in the scene. Moving a label used to change the zoom enough to crop that motion and invalidate the scene.

### Reserving space for the explanation · 0.15.55

The valve flow indicator previously competed with already placed labels. If both candidate paths crossed a label, the scene could play without the indicator. The compiler now reserves three padded segments of the open route before fitting labels. The reservation uses fitted scene coordinates, so a camera scale changes both together. The route can still be omitted if the geometry cannot fit it or the drawing exceeds the Studio budget. Labels without a safe position may be omitted. A valid scene alone does not imply that an indicator was visible.

### Sliding outlets · 0.15.54

For a gravity-fed sliding gate, the agent authors the fixed bin and moving blade as independent actors, chooses the opening direction and can pin additional parts to either body. The controller aligns the midpoint of the widest outer bottom face with the blade's upper face. It moves the blade to clear the discharge center, holds the opening and returns to the same closed position. Four staggered markers accelerate downward during the hold. Their positions are qualitative. This does not establish clearance from unrelated decoration, full sealing width or a physical flow rate.

The spring check valve and gravity outlet have narrower tool schemas than the general scene. A valve requires a docked slider and a spring. The valve guide no longer instructs the model to pin a stationary support to another part. The general tool still permits arbitrary authored paths, local point attachments and independently moving objects. The controller replaces unsupported valve outlet claims with a description of the opening.

### Spatial composition and motion cues · 0.15.53

The free mechanism tool accepts a local attachment such as `pinTo: {target: "carrier", at: [75, 50], self: [50, 50]}`. The [relationship solver](services/scene-controller/src/simulation/relationships.ts) maps both anchors from 0–100 coordinates into the parent and child rectangles. It subtracts the child's anchor offset from the solved parent point on each cue. Shared interpolation preserves the alignment between cues. This binds a point on a box. Use `dock` for contact with filled artwork. Cycles, absent targets, competing motion and non-rigid hosts are rejected.

An optional drive profile describes four to seven cross-section widths, from the back of the housing to the shaft. The compiler mirrors the contour across the bore and turns it along the drive axis. The opposite housing reverses its axial coordinates. All widths are 44–100 percent, and the smallest section must fit the shaft with clearance. Detail layers fit inside the narrowest section. This keeps the end faces usable by the existing contact solver.

The [motion checks](services/scene-controller/src/simulation/motion-story.ts) run after layout. They compare explicit English movement claims about a uniquely named rigid actor with successive fitted centers. They avoid correcting ambiguous names, rotations and multi-axis motion. Direction guides use the same coordinates and persist by mark identity. The compiler checks swept artwork and label bounds before reserving space beside a straight stroke. It can omit guides in crowded scenes. A hold collapses the arrow to a tick.

In an eligible check valve, a separate animated indicator bends halfway across the fitted gap. It turns past the sliding face and stops ahead of the backing. The corners fall exactly on motion track samples. The stream and marker appear only during the held-open cue. The route is schematic. It does not model a fluid or establish that every freehand casing has open ports. If annotations make the candidate exceed Studio limits, the controller retries composition without them before discarding authored details.

### Windows admission runtime · 0.15.52

The native host caches an isolated Node runtime for turn admission while the viewport is available. A non-usable viewport, including main window destruction, releases the cache before Tauri exits. This lets the temporary directory and AppContainer profile owners run their destructors. The next handoff stages a fresh verified copy. This change retains the checksums, image locks, ACLs and process isolation. It does not scan for or delete files left by past versions or a forced process termination.

### Spring and stop · 0.15.51

An [attachment rule](services/scene-controller/src/simulation/relationships.ts) connects an independently drawn slider, stop and spring support. The first use is a spring-loaded check valve. The agent chooses the shapes, span through placement, direction of travel and opening distance. The controller requires a spring joint from slider to support, with a separate stationary seat. It solves the support location along the chosen axis. For lift *d* and installed spring span *L*, the spring length is *L − d*. By construction the two translations cancel and the support stays fixed. The control points of the zigzag follow the two surfaces. This works even for a contact face inset from an actor's box.

The check valve sequence is closed, open, held open, closed. The rule requires a four-cue gap sequence with equal positive lift in the middle, and rejects missing or contradictory attachments. It replaces selected contradictory English captions. It cannot certify a watertight seal, a clear flow path through arbitrary artwork or the pressure required to open a valve. Other mechanisms, including hinged valves, retain their own authoring paths.

### Checking sliding drives · 0.15.50

The [linear drive compiler](services/scene-controller/src/simulation/linear-drive.ts) provides a compact tool contract for a downward press, a paired pneumatic gripper and a spring-return solenoid. It expands into the same actor graph used for free-form scenes. A request for a particular linkage, such as a rack and pinion, bypasses this shortcut. The direct mechanism decoder still accepts the original rig contract.

The model chooses colors, finish, surface details, proportions and captions. The host chooses a supported topology from the question and derives the stroke, attachment faces and timing. A paired gripper illustrates one possible two-cylinder design. This sacrifices some layout freedom to keep the full stroke connected. Authored details are inset so that a decorative stripe cannot change the contact position. Dark paper remains available, and qualitative illustrations can now keep light paper. Measured simulations keep their prior background rules.

For a stroke of length T, the gap from the housing to the moving head ranges from 18 to 18 + T world units. The rod extends 14 units into the housing at maximum separation. At minimum separation the insertion depth is 14 + T, less than the housing length of 36 + T. The rod follows the moving head. Linear interpolation under the shared camera preserves the connection. This geometric model provides no pressure or force estimate.

The four cues start at rest, actuate, hold and return. The compiler replaces individual captions containing selected contradictory English movement claims, unsupported pressure values or named transmission parts missing from the drawing. These rules cover a limited vocabulary. They do not verify arbitrary prose or supply an engineering simulation.

The press in 0.15.49 treated the sheet as decoration on the die. Measuring contact with the enclosing shape could miss a visible gap to that decoration. In 0.15.50 the rigid sheet has its own filled face, centered on the die. The platen docks to the sheet. The probe checks both interfaces and the captions describe clamping and release. The model cannot calculate how a material bends.

### Relationships in free layouts · 0.15.48

The direct mechanism tool describes each part with one required shape and a color. The controller accepts a small set of equivalent tagged representations, including a path in `d`, an unstroked fill and an explicit line with a positive width. Unknown fields and competing shapes still fail. Measured simulations use their existing numeric bindings.

Two optional actor fields can drive rigid translations in agent-authored illustrations.

| Field | Meaning |
|---|---|
| `"follow":"carriage"` | Preserve the child's initial world offset from the carriage's first solved pose. |
| `"dock":{"target":"block","side":"left","gaps":[36,0,0,36]}` | Place the actor to the left of the block. Close the gap, maintain contact for one transition, then reopen. |

The controller resolves parent dependencies before children while retaining paint order. A dock uses the opposing extrema of the filled outlines, ignoring transparent margins and stroke-only layers. A long edge contributes its midpoint. The same ports locate a spring joining these two actors. Both bodies share the cue interpolation clock, so a constant gap remains constant under translation. Curves use the existing bounded contour sampling. This approximation cannot certify arbitrary curved surfaces or collisions with unrelated objects.

Cycles, missing hosts, incompatible motion drivers and changing attachment shapes fail before commit. The opposed-jaw check requires a stationary target and a shared contact pose. On English prompts, specific conflicting claims about jaw closure and ramp direction are repaired from the pose sequence. The check does not infer force, pressure or friction.

### Contact and proportion · 0.15.46–0.15.47

The 0.15.47 passage compiler checks English captions for specific conflicts with the solved pose, hinge position and direction of airflow before the drawing enters playback. A conflicting cue takes its description from the solved motion. Other cues retain their original wording. A request for a bottom-hinged flap can use the general hinge authoring path. The check covers a limited set of phrases and cannot certify arbitrary prose or narration in other languages.

For qualitative illustrations, a circle's radius is a percentage of its host's shorter dimension. Its center uses the original two local coordinates. The compiler compensates for the host aspect ratio, including at each cue of a resize. For a resizing disk with a joint, it chooses the attachment layer at the initial pose and projects onto that layer again at each cue. A morph remains an explicit shape change. Measured simulations retain their strict path contract.

An absolute path point up to two local units beyond an edge can be fitted to that edge. Rectangles and circles can move up to four local units along either axis to retain their size. The decoder rejects larger excursions, ambiguous outlines and degenerate rectangles. A hatch uses a local rectangle, two to nine strokes, and a signed slant. These strokes share the host transform. They are excluded from structural fills. Repair feedback can identify a part within the compiled actor sequence. Metrics store bounded categories and omit the artwork and diagnostic text.

The incline solver takes a run, rise, direction, radius and progress sequence. It locates the roller center one radius along the normal to the sloped face. The abscissa of the center stays fixed. Travel changes the height and the contact position on the finite segment. Both translations depend linearly on the same progress, so synchronized interpolation keeps the normal distance constant. Bézier approximation, coordinate rounding and pixel sampling introduce small tolerances. The agent chooses proportions, colors, captions, trim and cap artwork. The controller supplies the slope, vertical guide and bed.

For an edge-hinged passage, the compiler locates the bearing at the upper wall and uses a rounded flap with a reach equal to the opening. It holds the flap at the requested opening angle during transit. The two stream marks move through the opening only during that hold. This illustrates timing and clearance without estimating velocity, pressure or turbulence. Other mechanisms can still use free layouts. Neither specialized solver establishes arbitrary collision detection.

### Checking connections across a cycle · 0.15.44

A taut open belt surrounds the convex hull of the two pulley disks. The label placer looks for an axis that separates each text box from both disks with stroke clearance. Sixteen candidate directions make this conservative. If clearance cannot be proven the placer tries another side or shifts the label. A tight layout can still lose an optional label.

For a linear solenoid with a compression return spring, the agent draws the stationary and translating parts in a shared coordinate system and specifies two local anchors. The controller constructs the spring, checks for two filled hosts with exactly one translating, checks shortening at an intermediate cue and checks recovery of the starting offset. The projection of the offset onto the original spring axis must stay positive with clearance. Linear interpolation between accepted poses preserves this bound. This cannot prove the seat is the correct physical part or that the spring clears every other object.

Crossings now offer the provider a choice of one rectangle, circle or path per layer. The local decoder still checks shape extents. For a conveyor the post can extend to the bed behind the package. The same rule would obstruct the open water beneath a drawbridge, so that case stays separate. A narrow caption correction compares explicit arm pose words with the vertical component of a right-facing arm. Arbitrary narration still needs review.

### Connected mechanisms and motion transfer · 0.15.43

The free-layout tool accepts the same local rectangles, circles and paths as fixed-axis cutaways. It expands them into checked Studio outlines. An unambiguous translation with an end box can omit progress values. The compiler spaces the poses evenly over the cues. Holds, reversals and morph-only changes need explicit progress values. A separate schema still applies to measured simulations.

For rigid translating joints, the compiler projects a declared anchor in transparent space onto the nearest filled contour and stores the result in local coordinates. The same point follows the body on every frame. Morphing, suspension and switch-contact surfaces retain their own rules. When distinct filled bands leave an empty vertical gap on the centreline of a fixed hinge support, a brace bridges that gap behind the artwork. A single compound path keeps its own cutouts. This check cannot establish connectivity for arbitrary off-axis assemblies.

The two-shaft contract splits responsibilities between the agent and controller. The agent authors the faces, names, rim colors, radii, orientation, captions and driver angles. The controller positions the centres, fits face details within the rims, adds index marks and derives the second rotation. For an ideal open belt, the output angle equals the input angle times the ratio of input radius to output radius. Two wheels in external rolling contact use the negative of this ratio. The belt connects the two external common tangents using cubic arcs. Both rotating groups share a clock and a common camera. Supported examples assume no slip, rigid circular rims and a fixed shaft separation. The connecting belt is an outline. It has no material-point animation or tension model. Crossed belts, idlers, gears and slip require other constraints.

The controller maps a rejected mechanism to one of nine diagnostic categories. The turn meter retains at most three. Rust rejects unknown values or more categories than actual drawing rejections. The trial report stores the categories without raw model output, keys or error strings. A category identifies a failure class. It does not determine whether a later repair was semantically correct.

### Named features and visible bearings · 0.15.42

For the relative discharge contract, an explicit arrival at the eye or intake in the opening cue addresses the inlet paint. A rotor rim claim in cue three addresses a boundary of the assembly. The compiler derives the point where the declared rotor radius intersects the outlet centreline and verifies the marker radius there before camera fitting. The check uses the assembly's nominal radius. Individual blade silhouettes may stop short of that radius. A mistimed arrival or an unknown target still fails. The free-layout contract retains its existing actor lookup rules.

For a hinged post, an attachment point can be inside the actor box while falling in a transparent margin. The controller now draws a short fixed bracket behind the post to connect a separated bearing to the closest filled contour. This visual connection requires a filled support. It does not establish mechanical strength or validate all contacts.

### Shared motion constraints · 0.15.41

An explicit request to follow flow through a centrifugal outlet can use a four-cue contract. The agent supplies the paint for the casing, blade, inlet and duct, blade count and angles, outlet orientation and dimensions, and tracer color. The compiler derives the common centre, relative scale and four positions. This limits layout variation for this class of cutaway. The existing free-layout format remains available to other mechanisms. Both formats go through the same paint, arrival and composition checks when the flow roles are present.

At a crossing, the controller divides each cue interval into angular slices. It bounds rider travel in each slice using the two smoothstep endpoints. It then expands the horizontal range by the maximum arc displacement from the midpoint pose plus padding. Clipping the arm edges to this range gives a conservative clearance estimate. The controller lifts the pivot and its support together by the largest required correction. A rider box can leave excess clearance around an irregular silhouette. This check covers the moving arm and one rider. It does not ensure the stop actually blocks a second rider, or check the fixed post against the rider.

### Component names and flow paths · 0.15.40

The director can reference the four crossing roles as `[arm]`, `[rider]`, `[support]` and `[surface]`. The controller expands these against validated component names before it creates the captions used by playback and narration. It rejects unknown role tokens. A limited English correction applies to a single package when the prompt and other labels give no indication of a separate carrier. The controller also accepts complete tagged rectangle or circle fields and two horizontal endpoints for a four-cue open, hold and close cycle. Extra keys and competing shapes still fail validation.

For a fixed-axis outlet arrival, `constrainFlow` recognizes the contract of a stationary filled `casing`, a stationary filled `outlet` and a centred circular `tracer`. It projects contour crossings onto each straight travel segment, computes nonzero winding intervals per fill and merges their coverage. Each Bézier uses 64 subdivisions. Smoothstep changes the rate of travel along the same line. Both marker and trail share one camera and matching point interpolation. The check covers the centre of the marker, with finite contour precision. It cannot establish wall clearance for a finite body, a valid velocity field or occlusion by an unrelated layer.

The compiler may pull an overshooting intermediate point inward or move a penultimate point to an overlapping mouth. It preserves the start, the painted destination and recognized tip or hub claims. An unresolvable gap returns a repair reason. The visible trail only extends up to the current time. The renderer can seek backwards without maintaining a frame buffer. Camera tracking limits detail offsets to 36 scene units per axis on hinged films.

### Painted contact and arrival checks · 0.15.38–0.15.39

The director still supplies the silhouettes, proportions, motion, camera targets and narration. The fixed-axis compiler applies geometric constraints to the prepared actors before fitting the camera. No new persistence format, network request or executable guest code is required.

- A hinged scene can mark a stationary surrounding as `surface` and one traveller as `rider`. For unambiguous English surface labels, the compiler can infer this pair. It looks for a long, horizontal top edge of a filled contour. It finds the rider's lowest filled point by subdividing curves, removes the vertical gap at every cue and extends the surface horizontally if necessary, up to 2.5 times the original width. A common baseline preserves contact through smooth horizontal interpolation. Unsupported geometry requests a revised drawing. Other surroundings paint behind the contact pair.
- A fixed-axis travel cue can name an arrival. The controller recognizes a small set of English outlet expressions and explicit claims such as “The particle enters the hopper.” It can resolve the latter against the id or label of a unique stationary actor. A scanline through each filled path provides a painted interior point for the destination and the traveller. The compiler translates the traveller to align those points. It asks for a revised proposal on ambiguous targets, a missing required outlet arrival, or a recognized compound rim and outlet arrival.
- These are limited checks. They do not infer arbitrary language, solve fluid dynamics, prove unobstructed flow, or model general collision response. The surface constraint assumes one horizontal support. A stroke-only surface, a slope, a moving platform or multiple riders needs a different contact model. The existing measured suspension solver still binds the cable to the computed load position.

The 0.15.39 authoring contract for crossings has four named objects. The director defines the support and arm, supplies a surface height and colors, and draws a rider with a size and horizontal center per cue. The compiler supplies the supporting strip and solves the vertical position from the rider's artwork. The earlier role-based input remains valid. If the arm's swept box would cross the surface, the compiler lifts the assembly and its support together. It preserves the hinge location relative to the post but cannot guarantee the post's foot meets the ground.

Named, centered circular tracers with one filled part can receive a minimum radius of four fitted units. A light and dark outline around small markers separates them from the destination. This is a position cue. Measured data and complex painted actors do not receive this adjustment.

### Coupled motion and speech · 0.15.36–0.15.37

The fixed-axis compiler accepts absolute or relative local contours and expands them into bounded absolute coordinates. It normalizes redundant shape tags and omitted paint fields before strict validation. It rejects conflicting outlines and out-of-bounds points. A travelling actor can supply world centers or one local `stops` target per caption. The compiler resolves mounts first and rotates each referenced point through the destination actor's cue angle. Unknown references, cycles through other travellers and mixed routes fail validation. These positions are endpoints. They do not specify a fluid trajectory.

The compiler checks paint order on repeated blades, adjusts contrast against a filled backing disc, limits a large solid concentric front mount and paints circular tracers above their destinations. A single elongated arm can carry an upright caption. The compiler checks both sides at three positions along the arm, sampling the angle and nearby moving boxes 13 times per cue. It includes the caption's swept extent when fitting the camera. If no candidate fits, the existing fixed label layout can still run. If the moving annotation prevents compilation, the compiler can remove that annotation and recheck the rest of the scene.

The player and preflight share the same drawing clock. In frames with the fixed-axis pin, path interpolation spans the cue after the initial reveal. With voice enabled, speech startup gates progress. On-device voice discovery has a 1.5 s deadline and a queued utterance has 3 s to start. Word events can adjust the nominal rate between 0.65 and 1.65 times the chosen speed. The next cue waits for motion and speech. The current word offset survives a pause in the mounted player, while a seek clears it. Voice failure releases the clock and preserves captions. No audio or word offsets are added to SQLite.

In 0.15.37 hinged scenes paint stationary scenery before travelling surroundings, retaining original identities and relative order within each set. The support and rotating arm still paint above them. A crowded caption can follow the far end of the arm. The fitted camera includes its extra travel. The installed evaluation checks the text transform relative to the stationary pin at each settled cue, so a camera move alone earns no credit.

### Verified playback and fixed axes · 0.15.32–0.15.35

The motion layer can finish painting before the native host accepts its settled frame. The host checks the revision, stamp, frame sequence and window generation. A native focus or resize event can invalidate that generation. The cinematic controls now wait for acceptance. On a failed current restore or a negative settlement acknowledgement the renderer requests up to two fresh plans for the same saved revision, after 100 and 350 ms. Navigation, a changed target and visibility changes invalidate pending retries. Historical reads keep their separate verification path. A persistent failure exposes a retry button below the workspace controls. Recovery does not resubmit a turn or write a scene.

In a qualitative mechanism the director can author an actor's local pivot and a sequence of clockwise angles. Each angle describes the whole assembly at a cue. The compiler rotates all its layers together and optionally repeats the first path around its axis. This lets the agent draw an original blade once. An assembly may have up to eight radial instances. Up to three actors can rotate independently. The compiler rejects simultaneous sliding, scaling, morphs and conflicting joints on that actor.

The compiler reserves the swept disc and emits one group track per assembly per cue. It combines local rotation with the camera translation and zoom at thirteen samples. Applying the camera scale to the pivot offset keeps the moving hub over its stationary bearing. Playback, keyboard seeks, grounding and restoration reuse the existing Studio representation. These angles describe qualitative motion. There is no inference of forces, gear ratios or fluid pressure.

For eligible qualitative rotation questions, 0.15.33 uses a smaller set of fields with the same compiler. A layer can supply a local circle or original path. One actor can rotate while a separate actor follows a sequence of world-space centers. Positions are interpolated between cues. A centered layer can represent a moving parcel, marker or object. The compiler checks the number and bounds of positions. It cannot infer whether that path follows the actual fluid or avoids every solid. Schema errors return field paths and bounded repair hints.

Version 0.15.34 adds local rectangles and explicit mounting points. An authored mount aligns a point on a stationary support with the axis of another actor. For a partial turn, the compiler bounds the arc of each corner using both endpoints and intervening cardinal directions. The first pass fits the sweep inside Studio coordinates before camera placement. A second pass reserves its projected footprint. Repeated blades and full rotations retain the disc bound. A moving actor made entirely of circles next to a single repeated rotor is treated as a tracer. Its maximum dimension is limited to 15% of the rotor's smaller dimension, with a five-unit minimum for the limit. That heuristic is intended for qualitative flow markers and can undersize other circular objects.

Version 0.15.35 lets an author describe a single hinge using a support box, the point on the support, the arm dimensions and a corresponding pivot on the arm. The compiler computes the arm position. Either piece can have its own layered artwork. Other actors can travel through the scene. For a rotor, radial repetition skips leading concentric circles and copies the first nonconcentric part. Repetition with only concentric circles is rejected. Multiple independent hinges still require the general format.

### Spatial mechanisms · 0.15.28–0.15.31

The [spatial compiler](services/scene-controller/src/simulation/spatial-film.ts) accepts two to seven actors. Each has its own local drawing, world rectangle, optional destination and an immutable identifier. Fill paths, strokes and matching contour pairs use absolute M, L, Q, C and Z commands in local 0–100 coordinates. The compiler parses the coordinates, checks morph correspondence and projects each part into its actor's box at every cue. Only inert Studio marks and camera samples reach the journal. No WebView API or database migration was needed.

In fresh eligible DeepSeek Auto chats the director can use two contracts.

- A measured film binds movement to a changing signal. The controller projects the minimum and maximum displayed observations onto the two authored poses. This is relative travel within the observed interval. A history stays outside the camera. The usual model validation, same-turn matching and one-specialist limit still apply.
- A qualitative explanation can supply a progress fraction per cue for each moving actor. For instance, an arm can move first and a second part respond later. There is no invented numerical trace. The broker validates the sequence before submitting one atomic Studio scene.

Joints refer to actor ids and local anchor coordinates. Their endpoints and pins share the actor interpolation and group camera. Authored anchors express design intent. Contact with a real material, rigidity, gear engagement and force balance require further evidence. A joint may telescope. The compiler fits the swept drawing into view, tries label positions with reserved space and can omit labels that do not fit. It tries a side column for evidence beside tall mechanisms. Shots can follow an actor or establish a wide view. The bounds and identity checks cannot certify physical accuracy or catch all occlusions in layered artwork.

Version 0.15.29 adds two optional relationships. A suspension joins the lower center of a stationary support to the upper center of a rigid load. The compiler aligns the axes, reserves a gap and replaces redundant connections to the load. A switching contact joins two authored tips on designated cues and returns the moving actor to its original box on open cues. Springs interpolate between the same local attachment points. These contracts model relative position. They do not calculate tension, angular motion, elasticity or circuit continuity. The prompt router requests them for supported descriptions of cable lifts and normally open switches. Other systems can use the same geometry.

Version 0.15.30 asks the author of a measured suspension for support and load artwork, optional scenery and the height key. The compiler derives the upper stop from the support and load dimensions, then lowers this description into the same actor format. A signal labelled as remaining distance is ineligible. The controller still relies on the agent to name and identify the physical quantity correctly. Encoding and compression alone no longer force an actor layout. They can use a connected transfer, a drawing or a spatial rig.

Version 0.15.31 intersects the vertical suspension axis with each actor's contours to locate the bottom of the support and top of the load. Filled subpaths close implicitly. Curves are approximated by 64 segments per curve. This assumes a rigid and centrally suspended assembly. An axis that misses the artwork causes a rejection. The browser test independently checks each endpoint against the rendered path fill or stroke, allowing 0.1 drawing units for rounding. Authored decorative strokes can still be mistaken for structural edges.

### Caption recovery · 0.15.27

The compact interface still asks for one caption per cue. On a regular clock specified in the question, the controller can now replace a missing or malformed sequence, including an incorrect number of captions, with the requested times and up to two computed readings per cue. It discards the entire faulty caption sequence to avoid assigning a statement to the wrong moment. This preserves the submitted artwork and equations. The original interpreter and scene checks still govern acceptance. This recovery cannot fix inaccurate but well-formed prose or infer a missing equation.

### Comparable quantities and face details · 0.15.26

In an integrated assembly, plotted histories for zero-based signals with identical nonempty units share their largest upper bound. Their levels use the same fraction of each available well. This lets two differently sized components show quantities on a comparable scale. Volume and energy bindings retain their existing physical scale rules. Case matters for units such as MB and Mb. Signed or unitless series do not opt into this common plot scale. The interpreter still computes the raw measurements.

The agent can also add a single identifying stroke of two to twelve local points to a face without a meter. The compiler maps the stroke into a rectangle inside the polygon. Invalid decoration and strokes that cannot fit are omitted. A measured interior always takes precedence.

### Stage projection and diagnostics · 0.15.25

For connected illustrations, the director can set a preferred center for each object in stage percentages. The compiler reserves horizontal space for the outlines and labels in causal order. It intersects the center line between neighbours with each polygon, using the two facing outermost crossings for the link and its endpoint marks. A steep ray that would miss an outline or touch a caption triggers successively flatter projections. A tracer follows that same segment in the camera group. The optical contract still requires a common axis. These are connections between stationary components with moving interiors. Free drawings retain their own coordinates.

Sample conversion accepts redundant timing fields only when they describe the supplied interval and one update per cue. It treats an empty unit as dimensionless. A malformed compact call becomes a bounded error tag at the worker boundary and receives a field-specific rejection. The adapter retains the original call for provider replay. The meter can send up to three category names through a native allowlist, each backed by a counted rejection. The evaluation record contains no equation strings or raw validation messages. Categories inferred from interpreter messages are diagnostic hints and can change when those messages change.

### General composition and review · 0.15.23–0.15.24

On eligible sampled scalar turns, the first DeepSeek request groups each reading's key, label, unit, start value and next expression in one quantity. The controller takes the sample interval from the question and reserves `dt`. It compiles these records into the usual simultaneous model updates. The interpreter evaluates the expressions and assertions. The schema rejects duplicate or reserved keys and mismatched cue counts. This path does not infer the equations from the topic. The full model interface remains available for corrections and more complex programs. A correction that echoes a previous film cannot attach that artwork to the new equations.

The general film contract requests one representation per proposal, either free layers or a chain of two to four named objects. An object can bind a level, a moving pointer, a pulse or a light to a changing signal. A link can carry a tracer along the line between two silhouette ports. The agent chooses geometry, colors, role and motion. The compiler distributes spare width according to the authored dimensions, selects an interior rectangle and keeps the labels and moving parts together through camera changes. Optical attenuation preserves a common beam color and encodes power as stroke thickness.

The deterministic critic rejects crossed outlines and checks the center and edges of candidate interiors against the polygon. It searches smaller or offset regions before giving up. It substitutes contrasting ink for low-contrast trim. For rectangular measurements it samples nine points per cue for coverage by later untracked rectangles and circles, accounting for a thermometer bulb. It checks competing fills at twelve positions per interval. A failed candidate can enter the existing bounded layer repair or specialist path. Those checks do not cover every possible path occlusion or prove continuous collision freedom, factual accuracy or human recognition.

### Connected silhouettes and stable references · 0.15.21

The general director can supply `film.chain` for straight paths through two to four fixed components. It chooses the bodies, labels, ordered local polygon vertices, dimensions, palette and one link per gap. The compiler fits silhouettes into separate horizontal slots. It intersects the painted boundaries with the shared axis and connects the facing intersections. It rejects flat shapes, missing ports and ambiguous link counts. A common camera carries the labels, bodies and links. Numeric evidence stays fixed. A requested wide shot stays wide. A missing shot can follow the changing layer between opening and closing views. The camera uses a smooth quintic transition.

For the supported reflection-free attenuation law, input power stays constant and output thickness in scene units is 0.5 plus 6.5 times the transmitted fraction. The half-unit floor keeps the axis visible. The numerical labels remain authoritative. In rotating scenes the agent-defined contour and hub share a center with a stationary scale. The reference belongs to the mandatory assembly so scenery repair preserves it.

The controller can execute two additional narrow classes of English requests before artwork generation. One describes constant clockwise motion in degrees up to a stated limit. The other gives power in W or mW, transmission halving every second and no reflection. Both require a uniformly spaced history starting at zero with the complementary reading requested. Unrecognized dynamics go to the model. For recognized schedules in seconds, minutes or hours the general director receives the requested cue count and interval. Constraining the cue count in the schema still leaves the equations to be checked.

### Instrumented subjects and energy fills · 0.15.22

For the structured cooling illustration the provider supplies a named object and a thermometer footprint separately from scenery. The compiler fits a two-tone polygon on the wider side of the gauge, binds the face brightness to temperature and keeps both shapes in the required layer set. The specialist can also submit this format. Earlier instrument-only proposals still decode. A displayed name and changing face are useful automated checks. Neither guarantees a person will recognize the object.

A nonnegative Wh or joule fill uses a zero baseline and the largest declared or inferred maximum among signals sharing the exact unit. Each fill retains its own available height. A 48 Wh reading followed by 24 Wh now draws a half-height level when the shared maximum is 48 Wh. A 0.01-unit hairline preserves identity at zero. The scale represents the modeled range. It cannot infer a missing rated capacity.

### Independent repair and angular motion · 0.15.19

The controller validates the complete proposal first. A standalone film can mark independent layers with `optional: true`. For a separate instrument list, scenery defaults to optional and the computed instruments remain mandatory. Each layer has a unique ID. The compiler checks the graph of `dependsOn` and `restsOn` references, including transitive dependencies. Missing or duplicate identities prevent subset recovery. If a remaining required layer would lose its support, the subset is ineligible.

After excluding malformed optional layers and unavailable signal references, the repair pass considers removing up to two more optional layers for combined geometry or budget failures. It tries at most 16 subsets in descending layer count. It preserves order and IDs and runs the ordinary execution, binding, movement and bounds checks again. The caller can still fall back to a validated instrument set, alternate design or computed views. No repair attempt spends another provider call locally. The rejection counter records a failed original even if the reduced version succeeds.

A `spin` part is an absolute M/L/Z path in a stationary layer. The provider draws the zero pose around the center of its bounding box and names a changing angular signal. The compiler converts degrees or radians to clockwise degrees, samples the executed state at 13 positions per cue and reserves the swept disc inside both the stage and camera. The ordinary Studio track limits apply. Angular velocity needs integration in the model before binding. There is no implicit conversion from speed to angle. The first version supports polygonal rotors, with curves still available on ordinary paths.

In 0.15.20 an eligible rotary question can also carry a separate `rotation` object. The agent supplies 3–16 local vertices, a screen position, a radius, two colors and the angle key. The compiler centers the bounding box, scales the outline uniformly into the requested radius and produces a spin path plus a selectable hub. This contract has no predetermined blade, pointer or machine silhouette. The outline may survive an invalid background. A degenerate contour, a missing angular binding or an unsafe footprint cannot bypass validation. The specialist receives signal units together with the verified samples and labels. Requests explicitly naming counterclockwise motion are excluded from this shortcut.

### Contact, routed movement and joint authoring

For explicit, uniformly sampled cooling and closed liquid transfers in minutes, or constant rightward motion on a track in metres and seconds, the controller can construct and execute a model before asking the director to draw it. The interpreter checks every step and the ordinary scene validator still runs. Only verified readings can seed the provisional opening. The provider gets the physical variable names and the drawing tool. It cannot replace the equations in that response. Recognition is restricted to the supported English wording, units and initial conditions. Unrecognized requests retain the general numerical model path.

In 0.15.18, instruments for these recognized tank and thermometer examples use a separate list of signal names, footprints and colours. The drawing tool emits each container, well and level from one footprint. If optional scenery fails validation, the controller tries the instrument list independently, records the rejection and rechecks the resulting scene. A malformed or ambiguous instrument set cannot authorize a partial recovery. A label outside the camera uses the actual stage background for contrast.

On an eligible fresh numerical turn, the director can return equations and a film in the same tool response. The provider adapter removes the film before the numerical worker sees the program. A turn-local reference holds the proposed film for one matching program only. After the controller executes the model, it checks the same bounded proposal, bindings, visual geometry and history as it checks for the artist. A missing or unusable drawing can consume the existing specialist allowance. A successful director film records no specialist attempt. The worker still has no direct provider access.

The `restsOn` property names a stationary support layer whose first mark is a horizontal line or rectangular surface. The compiler aligns the bottom of the assembly with its upper edge, including stroke width. A small correction moves the entire assembly. Both endpoints must fit on the support. A common camera transform preserves contact. For wheeled horizontal rail examples the compiler checks for two bottom contacts. This contract does not simulate forces, traction, suspension or inclined rails.

A `flow` part uses one open polyline with one to twelve straight segments. Its pointer follows the rendered centerline. The compiler maps signal values to distance, allocates a track knot to each crossed bend and interpolates only within one segment at a time. Endpoints follow verified samples. The nearest available knot approximates the time of an intermediate bend. Pausing, seeking and replay use the existing recorded tracks. For a pair of side-by-side stationary volumes in matching units, the receiving signal drives the pointer and the compiler anchors the conduit to the facing edges. These checks do not prove general physical correctness.

### Earlier visual contracts

Version 0.15.15 separates ordinary geometry, instrument boxes and paths in the tool schema. The decoder can normalize a trailing comma after a complete JSON value. It still rejects truncation, extra documents and missing fields. For a requested history the broker can supply an omitted plot flag. For straight geometry the fitting pass considers the union of parent travel and child motion before trying a single translation of up to 24 units per axis. It never shifts the evidence labels.

Tank explanations with multiple changing volumes in recognized units require one computed fill per volume. The binding compiler shares the maximum and the shortest available fill height within each unit. In a layered design, a fixed opaque rectangle covering more than half a fill at any cue moves behind that fill for every cue. This is a rectangular overlap check. It cannot establish visibility behind arbitrary paths or moving obstructions.

Version 0.15.14 applies parent displacement after computing the child's own motion. The controller projects the full set of points, including path controls, from the original geometry at each sample. Static shapes can use a signal for brightness. The binding remains checked against the actual offered signal list. If an alternate lacks the nominated shot target, the compiler follows marks whose geometry or paint changed at that cue. An explicit wide shot stays wide. The broker still spends at most one specialist request per turn.

In 0.15.13 the primary tool describes ordered layers in a 480 × 174 world. Each layer supplies geometry, paint and an optional translation driven by a computed signal. Parts can be shapes, absolute vector paths, fills, instruments or moving markers. The compiler assigns stable mark IDs using the layer ID and the local part index. Signal names, coordinates and paths have separate validated fields. The adapter still understands prior compact input. The first failed numerical proposal can return to the director through the existing repair budget. This preserves the single specialist call for illustration when the director fixes the model.

The film compiler works on a copy of the checked drawing. It reserves stable evidence positions, finds an empty rectangle, and measures the bounding envelope over every cue, including the control hull of allowed Bézier paths. The director can nominate one layer per shot or request a wide view. The compiler limits zoom and panning to keep the full scene visible and writes sampled group transforms into the existing Studio tracks. Camera samples continue from the previous cue. Every shape retains an interactive region. Values and plots stay outside camera transforms. Playback, history and reduced motion consume the same committed data. No provider-generated program executes in the WebView.

An eligible film combines up to three signals and their histories into one Studio object. Each layer is independently addressable through its part regions within that object. Explicit separate-view requests and unsuitable density, geometry or size retain the original checked scene. The catalog schema and saved event format are unchanged.

In 0.15.12 the specialist supplies a primary drawing string and a separate alternate array of two to eight objects. The alternate has deliberately fewer forms. It uses top-left boxes, hex paint and optional signal-driven motion. A rect or inscribed disc can move by a displacement. A column or thermometer takes a signal. The broker generates local IDs, validates every field, lowers these objects into the same bounded primitive compiler and checks the completed scene. A bad alternate does not invalidate an accepted primary. Legacy string alternates still work. Both designs share one response and one token budget.

In 0.15.11 a compact alternate lying wholly near one lateral edge can be translated as a unit. The broker measures the full motion envelope, preserves the displacement and relative positions, and checks the result again. This adjustment uses the existing `fitted` flag. It excludes paths and companion offsets whose complete bounds cannot be proven. A primary composition retains its authored placement.

The 0.15.10 controller checks an explicitly stated cooling rule independently before the preview and before submission. It recognizes a Celsius initial temperature and ambient, an explicit halving interval and an ordered list of minutes starting at zero. Other thermal laws need their own verification. For volume fills in liters, milliliters or cubic meters the broker shares a zero baseline and maximum across bound signals of the same unit. It keeps a 0.01 drawing-unit hairline at zero to preserve selectable shape identity. The scale describes amounts relative to that maximum. It conveys no claim about physical capacity. Other fill bindings retain their existing scale.

The model title stays constant from preview to artwork. Companion views carry the same step caption so the cinematic timeline speaks it once. Distinct evidence remains available in the readouts and the plotted samples.

Starting in 0.15.9, the DeepSeek delegation path also considers temporal questions about a numerical model that ask how or why the system changes. The fresh-turn, provider, text-only, scope and budget restrictions still apply. The main computation and any repair take priority. A repair can use the single specialist request, in which case no artwork specialist runs.

The tool asks for a separate alternate and allows dark paper specified as six hex digits. The adapter also accepts complete declaration lists and legacy envelopes. It checks optional fields independently and rejects undeclared keys. A shift group can close with `end` before starting another group. Each group uses one source and displacement, subject to a combined limit of 12 bound coordinates. For a requested thermometer the compact instrument expands to a stem, bulb, scale and bottom-anchored column. Where the temperature signal can be identified, a compact drawing must bind a fill to it. Like other fills, the scale spans observed values.

The controller derives a layout hint from computed readouts and committed mark geometry. A horizontal excursion of at least 144 drawing units over the complete sequence gets a wider subject area. For two linked focused views the layout solver reserves legible space for a companion history, considers stacking on portrait displays and validates the result against the composer and other exclusions. Generic packing remains available when the pair cannot fit. The persisted drawing schema is unchanged. Reopened views can acquire the new layout without rewriting events.

The visual specialist receives a bounded objective, signal keys and verified frames. Its single tool takes a string of vector primitives. Each motion suffix applies to its own shape. The broker decodes finite coordinates into strict typed parts, resolves IDs and signal keys, compiles bindings and materializes all frames. Existing validation and display admission still apply. A bad proposal preserves the checked numerical model. Only an enumerated failure category crosses the metrics boundary.

The `level` primitive compiles to a rectangle and a bottom-anchored binding over the observed range. Optional decorations get a separate validation pass. The controller can keep a validated primary drawing and report `simplified` when that pass fails.

In 0.15.5, only signals that change between displayed cues are offered for motion. The specialist can combine free geometry with a column, a variable-radius pulse, a traveling marker or a vector with linked tip and shaft. A leading `shift key dx dy` moves a complete assembly from its pose at the smallest reading. The compiler applies the same displacement to every coordinate, including both ends of each line. It rejects conflicting motion. The existing limits of 32 shapes and 12 bound channels apply after expansion.

The broker checks the primary drawing alone first. Static detail goes behind it and must leave the primary marks identical at every cue. The specialist can also return an independent, simpler drawing in the same call. If the main design fails, the alternate must pass the same identity, signal, motion, bounds and scene checks. The turn meter records the rejection category for a recovered design. Failure of both preserves the verified model. No provider payload or drawing text enters these diagnostics.

Compact motion requires at least two rendered marks. The first optional static shape is an independent reference. If all scenery together fails, the broker retries just that reference with the complete foreground and verifies the same frame invariant. It never extracts a partial moving assembly. A simplified result may therefore contain one reference or none.

If a compact mechanism fails validation, the broker can translate the whole assembly to fit. It considers both extrema of each supported translation and the full fill envelope. It shifts shape origins, line endpoints and absolute motion limits together, up to 24 units per axis. No scale, ID or observation changes. Paths, expressions and companion motion are excluded from this repair. The adjusted proposal must pass the original checks and is marked `fitted` only on success.

For [controlled comparisons](docs/visual-evaluation.md), the native host forwards one allowlisted process setting over the private turn pipe. Eligible fresh turns can disable delegation or both compact routing and delegation. The runner reports the effective variant. The external test driver verifies it against the requested condition, samples the displayed cues and keeps trial data separate from scene persistence.

## Adaptive generation · Step 32

The provider runner can publish one short opening from a checked simulation or compiled lesson while generation continues. The native host validates bounded reading data on the turn's progress channel. A provisional reading has no node ID, scene revision or tool privileges. The Chat player can hold a reading across a successful commit. When released, the timeline advances past the matching prefix only if its captions and readings match the committed track. Saved positions take precedence. [Protocol and recovery](docs/adaptive-generation.md).

## Bounded cache authoring · Step 31

The [cache compiler](services/scene-controller/src/simulation/cache.ts) extracts one explicit cold direct-mapped example from the original question. On the DeepSeek first-turn route the agent supplies art direction. The [simulator](packages/simulation/src/direct-cache.ts) supplies the readings. An independent backward scan verifies the rendered slot labels, outcomes and totals. The controller lowers the pair into ordinary linked Studio nodes before the existing presentation, validation and receipt checks. No new executable guest, renderer, database schema or native privilege is required.

## Turn accounting and specialist boundaries · Steps 25 and 30

The trusted provider runner owns one [meter](services/scene-controller/turn-meter.mjs) for generation, adapter retries and eligible visual review. The SDK sees the normalized response for its own call. Only the runner sees every physical attempt. The native host validates a separate, content-free report before sending it to Settings. This does not change scene receipts or grant any new agent tool.

The [specialist contracts](services/scene-controller/src/turn-policy.ts) bind proposals to a specific session, exploration, turn, revision, request and role. The [broker](services/scene-controller/delegation.mjs) runs at most one optional specialist on the existing DeepSeek Chat Completions connection. It supplies a separate, limited context and one data-return function. Only the Director can propose the resulting beat to the native host. [Step 30](docs/adaptive-delegation.md) covers eligibility, accounting and cancellation. The [architecture review](docs/agent-runtime-foundation.md) explains why concurrent provider calls and native SDK delegation remain disabled.

## Executable visual programs · 0.9.0

1. The agent may propose a single `simulate_model` create operation through the beat protocol. The DeepSeek first-turn adapter can offer a shorter tool call. Dedicated algorithms and the six domain engines retain their existing paths.
2. The [model interpreter](packages/simulation/src/model.ts) validates a closed schema and compiles bounded arithmetic expressions. Each tick reads a single prior snapshot, advances all destinations together, evaluates derived quantities in declaration order and checks the new state. Tick zero also has derived values and checks. The computation has no file, network, random or clock operations.
3. The [controller](services/scene-controller/src/simulation/model.ts) executes the equations independently. For declarative art it evaluates numeric channels with the same expression interpreter. For procedural layouts the worker provides copies of visible states to the existing QuickJS guest. Both paths validate geometry and binding requests, prefix art identities, write the readings and compile motion samples. Guest code cannot provide the numerical readout text. It can still draw misleading geometry. The critic checks structural and visual properties within its sampling limits.
4. A rejected layout can be replaced by a local signal history on a later attempt. Failed math always blocks that proposal. A matching commit receipt gates the answer. Only ordinary Studio snapshots cross into presentation and scene replay. No database migration or executable code is needed on restore.

This separates mathematical evaluation from creative rendering. The equations, assumptions, invariant choices, units and descriptive prose originate with the model. Evaluation checks consistency with the supplied rules. External validation of the rules against the question or real-world observations remains a separate task.

## Executable state and visual verification · 0.8.0

The model describes an experiment using bounded inputs. The provider runner interprets `simulate_system` inside an admitted visual turn. The [shared simulation package](packages/simulation/src/index.ts) validates the input and evaluates local collection operations, byte arithmetic, bit order or kinematic equations. Both the agent worker and controller depend on this pure package. DeepSeek also has a first-turn shorthand that maps to this same operation.

The worker passes each optional layout body and a JSON projection of the cue states to a [fresh QuickJS guest](services/agent-runtime/src/author.ts). The guest proposes artwork, animations and named binding locations. The provider runner recomputes the states from the original program and [resolves these bindings](services/scene-controller/src/simulation/bindings.ts). It rejects arbitrary text, isolates artwork identifiers, checks coverage, assigns insertion identities, verifies readout locations and validates meter proportions. For mechanisms the [projection](services/scene-controller/src/simulation/projection.ts) uses a single scale factor and a fixed origin. It checks joint positions and angles at 13 samples per cue. Attached art can travel with a rigid body. Other shapes can move or rotate in proportion to a normalized reading.

Malformed or truncated DeepSeek simulation arguments may trigger one fresh, input-only request within the turn deadline. The adapter discards the malformed arguments. After a rejected beat, a subsequent valid simulation program with an invalid layout can recover locally. The controller removes only the layout instructions, rechecks the inputs against the prompt and runs the standard simulation through the normal commit path. The assistant identifies standard layouts in the answer. There is no new persistence format or model permission.

The [compiler](services/scene-controller/src/simulation/index.ts) translates the state into ordinary Studio snapshots, preserving per-item identities and sampling related parts on a shared timeline. An [independent pass over the output](services/scene-controller/src/simulation/verify.ts) recomputes expected bindings from the input and checks the marks and tracks. It shares the state functions with the compiler, so separate tests check the underlying mathematics and transition rules. Structural validation and sampled motion review still apply. A failed candidate enters the existing repair loop.

The host receives one or two ordinary creation operations. A linked companion references the primary in the same transaction. The broker uses the computed captions as the response only after checking the revision, beat ordinal and distinct object references in the host receipt. Layout, storage and replay continue to use the existing scene protocol. No SQLite migration is required. The journal preserves rendered evidence. Reopening a scene neither re-executes the program nor contacts the provider. The original simulation input is not retained as a separately editable program.

## Generated component interiors · 0.6.1

An authored beat can bind two independent drawings with a causal reference. The worker samples each program separately. The broker reports validation failures per drawing and passes one complete operation batch to the host. The direct provider response can finish from captions only after the expected revision and distinct references come back. Explicit comparisons and pins retain priority over the paired focus suggestion.

Stable identities follow ordinary text across steps, gaps and revisions. A readout carries an immutable visible role and a mutable value. The controller samples local motion before applying group motion about its pivot. These samples drive rejection of label collisions and primitive clipping, subject to the [review limits](docs/engineering-scenes.md). Replays use the committed marks and motion samples and never invoke the authoring program.

The [authoring contract](docs/engineering-scenes.md) implements the research record's §5.2a distinction between registering a renderer and authoring what it shows. The visual agent proposes an isolated drawing program. The worker samples it in QuickJS/Wasm. The broker admits bounded data, then Rust and the controller verify and commit the scene. Only validated snapshots and numeric motion tracks travel to the display. The stage samples the choreography clock and exposes stable per-step part references.

The controller still owns outer geometry and commit authority. Generated coordinates are local to the artboard. Several scene objects can share the display. A single drawing has selectable marks within one object. Responsive controls use [interactive compositions](docs/interactive-compositions.md). Exact supported dry runs derive frames locally from a structured program. These contracts remain separately versioned to preserve replay.

## Single-scene generation · 0.5.2

For a new revision-zero chat on a DeepSeek model through the general Chat Completions adapter, the broker can additionally advertise `direct_scene`. The only other tool must be the admitted beat tool. Selection, continuation, Groq and Gemini use their established paths. The optional shortcut uses the catalog's JSON Schema and wraps a single response in a create operation. On rejection the provider sees the original call ID and arguments and a bounded correction. The catalog checks the complete candidate again at commit.

If the first DeepSeek `direct_scene` call has malformed JSON, the adapter can discard it and ask once for a fresh generation. The retry carries the original admitted request and fixed guidance. No broken JSON is logged, replayed or executed. The turn deadline and cancellation signal still apply. A second parse failure surfaces a tool-data error. This transport retry precedes native admission.

A matching first-beat receipt with the expected revision and node permits the turn to finish with the model's captions. Other scene operations use the ordinary SDK loop. An invalid call cannot trigger the shortcut or bypass the two-repair allowance. The [guide](packages/catalog/src/cinemaGuide.ts) exposes field paths and predefined hints without returning private input or parser messages.

## Cinematic scenes · 0.5.0

The existing beat tool admits `spawn_cinema` as a content type. The native broker supplies the registered identity. A [separate catalog module](packages/catalog/src/cinema.ts) verifies each drawing and cue under a dedicated digest. Older stage and performance identities are unchanged. The same controller preflight, SQLite transaction, revision checks and selection grants apply. A selected cinema node projects its full program for identity-preserving edits.

- A program contains a title, background, optional scenery, 1–12 actors and 1–12 cues. Validation caps the resolved stage at 24 KiB. Local layers use absolute paths or circles, literal hex paint and optional numeric poses. No script, markup, remote assets, viewport pixels or model-selected timing enter the player.
- Actors have stable IDs and independent drawings. Relative rows persist until changed. A route can carry custom artwork between two visible participants. A change replaces the target drawing as the last incoming transfer arrives. The replacement persists across seeking and replay. Regions identify the cue and actor within one saved node. Separate nodes still use create operations and causal links.
- The [camera compiler](packages/choreography/src/camera.ts) fits the cast and labels to the solved stage. Wide and pull end at unit scale. Push moves toward a focus. Track follows the centroid of transfer paths. Scenery moves at a fraction of the camera speed. Layer motion, delivery, changes and lens share the pauseable cue clock. Reduced motion settles the cue at unit scale.
- The private rasterizer uses the same final artwork and framing. Remote review remains restricted to the configured, opted-in Groq route. Structural checks do not assess artistic quality.

## Ordered explanations and stage artwork · 0.4.21

The [Groq adapter](services/scene-controller/chat-completions.mjs) recognizes a narrow English request for a closed transfer or cycle in a new scene. This path requires an admitted scene tool without a selection or continuation, revision zero, and GPT-OSS 120B, GPT-OSS 20B or Qwen 3.8 27B on the saved Groq endpoint. Recognized written-format preferences and custom drawings keep their existing paths. A [required tool call](https://console.groq.com/docs/api-reference) uses a shorter task-specific system instruction and a single ordered list. Each participant names the transfer to its successor and supplies a caption. A repeated intermediary reuses the original actor in a network layout. The shorthand handles short loops, not arbitrary branching.

The [compiler](services/scene-controller/groq-animation.mjs) validates 2–6 steps, bounded captions and icon hints. It assigns IDs by label, drops unsupported icon hints and derives one focus, full cast and one edge per cue including the return edge. Self transfers are invalid. The resulting ordinary performance goes through the SDK, host, immutable catalog, review and commit checks. A one-use in-memory copy must exactly match the submitted operation and a successful first receipt. Only then can the controller finish with the agent's original captions, saving the extra request for a closing sentence. A rejected or substituted proposal cannot trigger that shortcut. The graph ensures continuity. Semantic truth still depends on the generator and the reviewer.

After an explicit Groq tool rejection on a fresh GPT-OSS loop, one new request may use [strict structured output](https://console.groq.com/docs/structured-outputs) without tools. The adapter discards the provider's failed arguments. The replacement goes through the same compiler and native review. A network error, rate limit or invalid key cannot trigger this fallback.

For stage direction objections the vision model must identify an existing directed edge. An unverifiable objection is inconclusive. A verified objection is reduced to a numeric transfer index for the repair message. Free-form reviewer instructions never enter the agent prompt.

[Stage design](apps/desktop/src/stageDesign.ts) chooses a treatment from saved structure, subject and actor labels. [Stage art](apps/desktop/src/StageArt.tsx) uses locally authored SVG, measured dimensions and the existing playback clock. The live view and private review share placement, backdrops and artwork. A small water loop has a dedicated layout with the surface below the clouds. Unsupported dimensions or casts retain standard layout. A theme changes presentation on replay without rewriting the saved events. The artwork is illustrative and carries no measured quantities.

## Semantic and perceptual review · 0.4.15

After deterministic preflight, an opted-in foreground Groq turn can request a review of a new or updated `spawn_component`, `spawn_performance` or `spawn_stage`. Auto mode uses complexity as a provisional uncertainty signal. Multiple operations, four or more parts, moving drawings, three or more actors or multiple cues qualify. The policy is local to the selected model. The current implementation is limited to Groq's exact Chat Completions endpoint.

1. The native host asks the controller to prepare the batch with the ordinary layout, motion, content and proof checks. It rolls the preview back and retains the stamp and proof on the submission stack. No receipt, presentation or SQLite event is published. Preparing twice consumes two controller admissions when the reviewed candidate succeeds.
2. The [projection](apps/desktop/src-tauri/src/visual_review.rs) filters visible proposal objects. The [renderer](apps/desktop/src/reviewFrame.ts) draws a detached PNG up to 1200 × 900 using verified rectangles, part paths, joint framing, stage artwork, labels, transfer paths and the final cue. This is a schematic reconstruction. It omits unrelated objects and controls and approximates typography and spacing. It does not capture the desktop.
3. The native mutex is free during image preparation and inference. A one-use token binds the frame reply to the main WebView. The [provider adapter](services/scene-controller/vision-review.mjs) uses the existing Groq connection and a separate tool-free request to `qwen/qwen3.8-27b`. It limits image size, context size, response size and elapsed time. Prompt and labels are untrusted content. Arbitrary reviewer prose never becomes an instruction or a scene operation.
4. Only a recognized issue naming a proposed operation with self-reported confidence of at least 0.85 can request revision. The host maps the category to fixed feedback for the generating agent. The existing two-repair limit applies. A turn allows at most three remote reviews. Timeouts, rate limits and invalid responses fall back to deterministic checks with a notice. The confidence threshold is provisional.
5. After a nonblocking verdict, the host checks the current turn, cancellation, display and source frame, prepares again with the original IDs and timestamp, and requires the same proof before writing. A mismatch cannot authorize a substitute. Stored receipts, restoration and offline playback require no vision call.

The reviewer receives a selection flag without the selected text. When a turn has user-selected scope, the adapter downgrades subject objections to inconclusive so a model cannot redirect the user's chosen focus. Other issues still apply.

In Auto, Groq GPT-OSS 120B sometimes skipped the visual entirely on brief closed-transfer questions. For a narrow English pattern in a fresh scene, the adapter now uses [Groq tool choice](https://console.groq.com/docs/api-reference) to require a first tool call. The model selects the representation. The hint needs the scene tool alone, no previous beat and no recognized written-format preference. Other prompts keep ordinary model choice. A successful first-beat shortcut now carries an explicit success reminder after that tool leaves the available set. The original receipt remains intact.

After a local rejection or a remote review, refused generation requests can wait for a [Groq rate limit](https://console.groq.com/docs/rate-limits) to expire. Only HTTP 429 with a numeric Retry-After of at most 45 seconds qualifies. Two waits totaling at most 75 seconds are allowed per turn, including a two-second margin per wait. They use the original cancellation signal and deadline. They never repeat the review or submit the scene again. Other errors and longer waits retain the usual failure path.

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
