# Explanation Director

## Compact repair and target lookahead · 0.15.110

For a direct first-turn request, free-form design remains the first attempt. Two narrowly scoped cutaway requests support a second contract after a rejected tool call. These are a magnetic compass needle over a fixed scale and a dot matrix pin striking an ink ribbon. The agent supplies a case perimeter, material colors, width and captions. The controller builds a simpler illustration with named joints, marks and shot order, then applies the same schema, geometry and motion review before committing. This limits artistic variation on the repair attempt. It does not grant the model extra calls, execute provider code or modify old scenes. Profile, exploded, multi-instrument and unrelated requests remain outside this contract.

When two adjacent slides share an assembly and a travel axis, the first can now use the fixed target identified in the next close-up. This prevents a section from completing a separate round trip before continuing toward that target.

## Fixed-scale pointers and continuing approaches · 0.15.109

When a prompt identifies a pointer or needle over a fixed scale, the controller looks for one unambiguous pointer assembly. A painted end travels with its carrier. The scale and central bearing are independent references. The controller uses the center of the bearing, or the scale center when no bearing is present, for the pivot. The compass example uses a decaying angular swing that returns to the authored rest direction. The angle is illustrative and does not measure magnetic heading.

Compatible section and close slides can share the same approach when their parts and axis agree. The second shot can inherit the first target. Unrelated moves, a new view with different geometry, and later static shots do not carry a general mechanical state forward. Check the last pose against the caption separately.

## Non-contact travel · 0.15.108

For a close slide toward a stationary surface, set `stopBefore` to that part's id. Set the axis explicitly. The controller can also infer a target from a clear phrase such as “above the stationary specimen” when the name is unique. Use `meet` for intentional impact. These constraints are mutually exclusive.

The controller measures the nearest closed surface in the moving assembly, including passengers, with allowance for stroke width. It may shift the starting assembly by up to 24 drawing units to create room. Travel is capped at 22 units and reserves four units of separation. Compatible consecutive close slides share a trajectory across focus changes. A final approach holds unless a return is requested in the caption. These limits apply to a qualitative drawing. They do not establish a real focal length or certify clearance against undeclared objects.

## Persistent mounts and caption review · 0.15.107

For a rigid attachment, set the child part's `mountedOn` to its carrier id. Nested attachments share a root. A close shot can focus a detail and still rotate around the root. Linear motion includes the attached parts in the close framing. Use `together` for a temporary grouping. Use `meet` for a receiver. The compiler rejects cycles, missing parents, a fixed support moving with the group, or an impact effect that belongs to the moving group. An exploded view can separate the parts.

Use `roundFace` only for a solid circular feature. It fits a circle into the projected outline bounds. Supply any directional marks as separate mounted parts. For print impact, an identifiable translating armature follows the pin and a printed dot uses the impact axis. The controller leaves hinged or rotating armatures to the authored mechanism.

The storyboard critic examines the compiled tracks before the drawing is accepted. It looks for explicit English movement or stillness claims with unambiguous part names. It distinguishes camera transforms from part translation, rigid rotation and aperture contour changes. A mismatch identifies the cue and part numbers for repair. It cannot infer every paraphrase, check the intended physics of arbitrary machines or establish human recognition. The specialist rotary and compressed-joint routes retain their separate checks.

## Contact-directed shots · 0.15.104–0.15.106

In a free-form cutaway, the director can name a stationary receiver with `meet` on a close slide or press. For example, a print pin can approach an ink ribbon along x. Give the pin and ribbon separate ids and solid, closed contours with an initial gap. Put attachments in `together`. Exact part ids take priority. A unique normalized label can recover an id mismatch. Ambiguous labels go back for correction.

The compiler measures clearance on the painted contours after prior reshaping. The camera frames the receiver and the full travel of the assembly. In an isolated shot the working surface rests against the target from sample 7 through sample 9 of 12 and returns to its original pose at sample 12. The compiler rejects a blocked approach if a passenger would arrive first. This check covers the specified participants along one axis. Other artwork can still occlude them. Force, deformation and the transfer of material need their own models.

Starting with 0.15.105, adjacent section or close shots sliding the same part along the same axis can share a stroke. The lead shot covers 45% of the gap, the impact shot completes it, and the release shot starts at contact. The director may name a separate effect with `reveal`. The player keeps it hidden through contact and fades it in over the next two samples. The 45% split is illustrative timing. Contact uses the filled silhouette, so decorative strokes on the participating parts are removed. These decisions affect new generations only.

In 0.15.106, `backing` names a stationary support behind the receiver. For a print head, the pin meets the ink ribbon and the paper supports the ribbon. The controller seats the ribbon on the paper in the front drawing before measuring pin travel. It checks the residual separation and rejects adjustments larger than one tenth of the stage dimension. The close shot includes the support and the revealed effect. Separate profile drawings remain illustrative. They do not inherit front-view alignment.

For a cam or a slotted yoke, the contact camera follows the input point and the travel camera follows the output. A reciprocating saw has a selectable blade that shares the clamp and rod displacement. The controller accepts an extra layer of JSON encoding on a bounded vertex list and validates the decoded points before mounting. A rejection can identify the head, housing, engraving, mounting face, palette or direction settings. Only those codes reach the turn metrics.

## Rotating attachments and sliding contact · 0.15.102–0.15.103

For an optical encoder, draw the disc and its index mark as separate parts in one coordinate system. Put the disc in focus with `motion: "rotate"` and include the index ID in `together`. Keep the sensor outside that list. For a swinging part, use `swing` with the same attachment rule. Finish any exploded view or contour change before turning the assembly. The pivot is the center of the focused contour's control bounds. A large off-center attachment reduces the available magnification.

Use `finish: "linework"` for construction lines, transparent covers and inspection cutaways. A closed contour is traced back to its starting point so the renderer leaves the interior transparent. Solid parts retain their material fill. This choice is independent of the stroke color.

For a Scotch yoke or a circular eccentric cam with a flat follower, use separate local contours for the housing, working head and rotor detail. The compiler fits each to its mount. The working head must have solid material where the rod enters. The moving pin, slot, cam and flat face are constrained by the declared mechanism. An idealized stroke cannot demonstrate real clamping force, cutting performance or cam contact at arbitrary speeds.

Supply each rotary contour as 3–24 ordered coordinate pairs in its own 0–100 square. Keep the outer perimeter simple. The host closes it. The five material fields use hex colors. For an encoder close-up, identify the disc and the detector separately. The controller can add a missing index and switches to a face-on view to make the slot crossings visible. The illustrated slot count carries no measurement claim.

## Keeping a coupled assembly visible · 0.15.100–0.15.101

For a vibrating loudspeaker cutaway with a separate winding and diaphragm, keep both parts on the same centerline. For compatible closed contours the controller measures facing surfaces at the sides and middle of a short strip. It can extend the winding with an illustrative former to meet the cone. The close-up frames the pair. In 0.15.101 an existing former and dust cap share the same displacement along the dominant axis of the assembly. An authored former takes precedence over the generated strip. The repair skips reshaping and exploded sequences. It cannot establish suspension or magnetic field accuracy.

For the iris, make the opening and its direction explicit. The host can replace an inconsistent action or an unsupported lever description with the visible change in aperture. Focused fills are painted before their outlines to preserve shared blade edges.

## Making contact visible · 0.15.99

For a flat gasket or a compliant layer between opposing supports, draw each solid as one closed contour. The host aligns the parts, fits the thinner form, carries details with their parent, and keeps the compressed shape for the outcome. The diagram uses hatching for sectioned support material. Compression is illustrative. A drawing with contact at two points cannot establish a fluid-tight seal.

For other storyboard illustrations, part references can use unambiguous case variants. A duplicated attachment or self-reference is removed. Unknown references still require repair. The active subject is associated with its label for hover and keyboard inspection. Iris questions that explicitly ask for blades require a leaf assembly and a changing opening. A request about a vibrating speaker cone requires a separate cone or diaphragm. Eligible close-ups couple the coil with the cone. These checks use structural roles and language clues. A human recognition study remains necessary.

## Return from a side view · 0.15.98

When the previous shot is a profile, the player finds the most recent primary projection by part ID. It spends the first 42% of the shape transition returning to that projection. The remaining interval changes the visible geometry. Seeking directly to any sample uses the same calculation as playback and drawing review. A change in aperture size keeps the outer rim stationary. The narration filter removes trailing construction ratios in recognized opening phrases.

## Part motion and surfaces · 0.15.97

Closed storyboard contours have material shading and an optional edge. Nested contours cut openings. An open path remains a stroke. For round subjects the director can request a square coordinate system within the same stage. The profile uses its own widescreen projection.

For reciprocating or sliding parts the director can choose an axis and identify attached parts in `together`. Their displacements use the focal part's samples. A narrow caption check corrects spurious rotation for an explicitly vibrating subject. The check uses words in the caption and subject label and cannot verify arbitrary mechanical constraints.

For a variable aperture, a part can specify four to nine leaves and an envelope. The compiler draws a compound contour around an opening with a persistent rim. A shot can change the opening fraction from its initial 0.64. The leaves share one selection region. This construction illustrates changing clear area without computing real optical exposure or linkage geometry.

## Directing a changing illustration · 0.15.96

Use a fresh Auto chat to ask about a device's inner workings. The director can draw three to ten parts in a common illustration and select three to five shots. The opening establishes the exterior. The sequence must include a section or close-up and a later part action or change of form. The controller checks requested views and rejects unknown focal parts. A repair can use the validation error and submit a corrected proposal through the same bounded gateway.

| Shot | On screen |
|---|---|
| Wide | The exterior and visible features establish the starting shape. |
| Section | The casing fades, internal parts appear and the camera moves towards the subject. The controller requires overlap of at least one internal part's bounding box with a shell. |
| Close | The camera frames the selected detail at up to 3.6×. Other parts recede while the shot label stays fixed. |
| Exploded | The camera pulls back and parts separate around the center. Restoring the assembled view reverses their offsets. |
| Profile | The director supplies a second projection for at least two parts. Parts without alternate drawings disappear for this shot. |

Changing a part's primary outline carries that change into later shots. Compatible contours interpolate on the narration clock and incompatible outlines dissolve. A different viewpoint needs its own drawing. This is an illustrated cutaway technique. It does not derive a section plane from a solid model, predict deformation from material properties or prove that a second drawing has the same dimensions. Evaluation counts camera changes separately from local changes.

## Motion tied to a mechanism · 0.15.95

For an explicitly rotating shaft between a motor or wheel and an encoder, the controller can add a rotating index when only a blinking detector was drawn. The read head retains its independent timing. Gear, belt and slip questions are excluded from this inferred coupling. A piezoelectric pickup in an impact question can show a damped displacement of its substrate and an explanation of stress and charge. These are illustrative movements. Neither rotation speed nor displacement is measured. The detector checks known words and actor roles, so the rule does not cover every description of the same mechanism.

## Art direction on the direct transfer path · 0.15.93–0.15.94

The direct tool for qualitative engineering questions has its own [direction brief](../services/scene-controller/src/simulation/signal-film.ts). Changes to the general agent prompt alone cannot change this route. The director chooses the setting, local artwork, the focal actor and a camera instruction for each transfer in the same proposal. No extra planning call is required.

| Input | What the controller does |
|---|---|
| `scenery` | Accepts up to four original vector paths behind the actors. Coordinates span the whole illustration in percentages. Open paths stay linework. A motion of drift, rise or pulse can be limited to one numbered beat. |
| `subject` | Resolves a stable actor ID. On scenes of up to five actors, the layout solver tries to enlarge it on the requested side, routes the supporting cast around it and rejects placements without a clear lane. Measurement studies keep their instrument space. |
| `beats[].camera` | Accepts wide, follow, push and reveal. Each moving shot starts and ends at the shared establishing frame. A push targets the receiver, a follow shifts emphasis along the transfer and a reveal pulls back. |
| `actors[].icon` | Always permits original local contours. The live schema offers only drawing aids suggested by the question. Persisted drawings retain the paths that were admitted at creation. |

The [camera compiler](../services/scene-controller/src/simulation/signal-direction.ts) reserves the space used by captions and instruments. It fits a shared camera to all foreground actors and their labels, then composes the same transform into the signal track. A shot can remain wide when a move would be unsafe or would exceed the existing 24 KiB or track limit. A new scene can use original local geometry while global screen layout, validation and storage stay with the host.

Try “How does an electric guitar signal travel through a distortion pedal to a loudspeaker?” The graph shows one illustrative hard-clipping example when the chain identifies a distortion stage. An explicit bypass or soft clipping request does not enable that illustration. No audio recording is analyzed. The device diagram and example waveform share playback and seeking.

## Local explanation checks · 0.15.92

On a verified speed feedback loop, a direct encoder-to-controller transfer can explain how pulse rate informs speed correction when an effect omits the target. A caption attributing quantization to sampling gets a distinction between reading times and discrete levels. These are targeted language checks. They do not verify every claim in a generated explanation. The [architecture notes](../ARCHITECTURE.md) describe how provider drawing shorthand is handled before scene validation.

## Signal studies · 0.15.89

The [study compiler](../services/scene-controller/src/simulation/signal-study.ts) can use the upper part of one Studio canvas for an illustrative measurement. The lower part retains the ordered devices and their animated parts. Sampling derives the analog trace and discrete values from one local function. A second view of time delay within an echo explanation uses the distance relation for a reflected pulse. Neither view represents sensor data.

The controller uses these layouts for short linear chains with sufficient label clearance and recognized intent. An audio chain needs an identifiable intermediate converter. Version 0.15.90 also supports an initial outgoing pulse that returns to the same transducer. Other branches, returns and crowded chains keep their general layout. These two subject-specific aids supplement the director's free drawing tools. The director does not yet create arbitrary numerical instruments through this fast path.

## Engineering direction · Step 33 · 0.15.88

There are three instruction paths relevant to this change. The general agent receives [visual direction](../services/agent-runtime/src/visual-direction.ts). The algorithm director asks for changes to the objects being reasoned about and reserves transfers for values that move. On eligible fresh DeepSeek signal questions, the [compact director](../services/scene-controller/src/simulation/signal-film.ts) sends the subject-specific direction and tool schema directly. Changing only the general instructions would have left this third path untouched.

An author can stage a cutaway with just the current connection, keep a route visible with a symbolic waveform, or keep several instruments in view as an ensemble. The author selects the paper, accent colors, subject contours, positioning, bends, transformations and narration. The local solver can adjust placement to keep lanes and labels clear. The director asks for an explanation of each transformation. Two narrowly matched caption fallbacks cover analog sampling and rotary sensing when no usable effect arrives.

For original artwork, supply an absolute path as the icon, optional layers, and a moving part. Up to five local poses are interpolated between resting poses. Each entry is horizontal translation, vertical translation and rotation in degrees. A layer can have its own drive. For example, a curved shutter can translate and turn while a separate sensor lights up.

```json
{
  "id": "aperture", "label": "Optical gate", "x": 44, "y": 62,
  "color": "#c26321", "icon": "M8 15H92V85H8ZM24 30H76V70H24Z",
  "layers": [{"path": "M65 40V60", "color": "#148370", "drive": "blink"}],
  "part": {
    "path": "M35 20Q60 50 35 80", "color": "#954622",
    "poses": [[8, 0, 10], [16, -4, 20], [8, 0, 10]]
  }
}
```

Eleven optional [construction aids](../services/scene-controller/src/simulation/working-parts.ts) reduce repeated coordinate generation, including a microphone capsule added in 0.15.90. They expand into ordinary paths locally. Their default part and layers can be replaced by the agent. Custom geometry has the same selection and replay behavior. Motion is illustrative. A rotor turning once per cue gives no speed measurement.

## Algorithm director · 0.11.2

## What the user sees

A fresh Auto chat can turn an unfamiliar algorithm dry run into an actor view and a pseudocode view. Both use the same cue index, spoken line and variable values. Select a variable or caption to interrupt. **Explore** creates a separate conversation. The original can be resumed from its saved cue.

Try *Dry run Kahn's algorithm on the graph A → B. Why must A come first?* The ready set initially contains A. After removing the edge, B has no prerequisites and can enter the ready set.

## How the turn works

1. The [runtime prompt](../services/agent-runtime/src/prompt.ts) gives the agent responsibility for an objective, stable identities and causal narration. For eligible new DeepSeek algorithm explanations, the [chat adapter](../services/scene-controller/chat-completions.mjs) advertises a compact function instead of the full visual catalog. The adapter translates its response to the existing version 1 beat. The SDK still sees a single scene tool. Other visual providers can propose the same semantic operation through the normal beat interface.
2. The [Director compiler](../services/scene-controller/src/explanation-director.ts) validates a strict data plan with 2–6 actors, up to 16 pseudocode lines and 3–10 steps. Each step selects an actor and a line, supplies narration, changes named values and optionally transfers from another actor. The compiler carries unchanged state forward. Both views read one ordered snapshot. The renderer receives no model-authored executable code through this path.
3. [Turn admission](../services/scene-controller/windows-turn.mjs) limits this operation to a new visual scene. The plan must fit one bounded batch. A failed candidate uses the existing repair budget. One malformed or truncated shorthand response can be regenerated without quoting its contents. The adapter makes no separate planning request. Actual request count can still exceed one.
4. The native host commits the lesson and its causally linked trace together. Only a matching receipt for both identities releases the objective and numbered narration as the answer. The transcript stores the answer and the event log stores the two compiled views. There is no new database schema.
5. The [presentation gate](../services/scene-controller/src/gate.ts) keeps the two linked views in focus when feasible. It checks alias scope, creation order, cause, component types and matching captions. Explicit comparison takes precedence. Existing layout capacity and minimum-size checks remain in force. The shared timeline speaks duplicate captions once.

## Scope and verification

The [graph checker](../services/scene-controller/src/graph-check.ts) covers Kahn prompts with explicit arrows (`->` or `→`), up to eight short vertex IDs and a list that fits the state budget. It checks each ready queue and emitted prefix against the stated dependencies. A vertex cannot be in both lists. The order can only grow, a blocked vertex cannot be ready, and the last snapshot must exhaust unblocked work. This checks the supplied edges and two state lists. It does not infer isolated vertices, require one tie-breaking policy, prove intermediate in-degree labels or validate natural-language claims.

The plan guarantees consistent snapshots across views. It cannot prove generated pseudocode, arithmetic, or statements in the captions. Exact supported simulations retain their separate routes. The DeepSeek shortcut uses English intent patterns. It does not apply to text-only requests or later edits to a scene. Other provider paths and translations need independent live testing. Specialist delegation remains Step 30.

Run `node --experimental-strip-types --test tests/director.test.mjs` for the Director checks. Run `npm run check`, `npm run test:scene-ui` and `npm run test:stage-pair` for the wider web checks. Run `cargo +stable test --locked -p dyui-scene-store -- --include-ignored` for storage and `cargo +stable test --locked -p dyui-desktop -- nested_explorations a_moving_selection execution_trace_replays custom_drawings_are_atomic` on Windows for the relevant host checks.

For a manual installed check, verify the highlighted source line and visible actor state at each cue. Select a caption, enter a draft, explore and return. Confirm that the draft, paused position and selected reference return. Clear the reference and restart. Check that the cue and draft remain and that the reference stays cleared.

## Windows release check

On 0.11.1, a live Kahn explanation correctly emitted A, B, C but still displayed C in the ready queue. A regression test now reproduces this failure. Installed 0.11.2 received a fresh six-cue answer in Auto from DeepSeek V4.1 Flash Free. The app recorded one HTTP 200 response and 26.6 seconds for the turn. The two tracks advanced together. The final state showed `ready = []` and `order = [A,B,C]`. The drawer explained why B depended on A. This is one observation, not a latency benchmark. Long pseudocode lines can require horizontal scrolling.

After the installed tests, the original 94 session identifiers, heads and drafts matched the pre-upgrade copy, along with all 296 original messages and 81 event hashes. SQLite integrity and foreign keys passed. The local profile retained three synthetic algorithm chats and one exploration. The older incorrect example remains in history as **Order test**. The corrected run is **Order recheck**.

The 0.11.2 NSIS installer was compared with the local release executable (including the expected NSIS bundle marker) and 21 controller resources. Local installer SHA-256 was `C081A3F6A25B1B8CD1F0C9E5F6FD23F55BFABFC5CB56E7C63E10295D31C6B3EF`. Rebuilding may produce a different hash.

The web checks passed type checking, the production build and 184 tests. The Chromium scene smoke test passed. The paired stage crossing fixture recorded zero collisions in 73 sampled frames. The native checks covered 22 store tests and four selected Windows host tests. The full desktop suite was outside this run.

The first 0.11.0 run used the saved DeepSeek V4.1 Flash Free connection in Auto. The model answered a Boyer–Moore majority vote question on [2, 1, 2, 2] in a turn with two HTTP 200 responses. The stored balance after each item was 1, 0, 1, 2. The verification pass counted three occurrences of 2. The initial display reduced the actor view to a title because the layout rule for simultaneous focus covered only paired drawings.

Installed 0.11.1 reopened the original data with two live views. Seeking all ten cues kept both tracks at the same index. Selecting a caption, saving a draft, entering an exploration and returning recovered the selection and draft. Clearing the reference and restarting preserved the draft and both paused tracks at cue 2, with no reference. This exercise checked the on-screen narration and playback state. It did not evaluate audible voice quality.
