# Work analysis and the Living Scene director

## Automatic lookup from Chat

On an empty scene, DyUI can match a short English technical question to [built-in notes](../apps/desktop/src/engineeringSources.ts) before sending it to a DeepSeek Chat Completions model. A pair of notes bypasses external search. With fewer notes DyUI can propose a public search phrase locally. Check for private terms before choosing **Allow this search**. The restricted worker receives only that phrase. DyUI ranks matching sources and filters obvious instructions. Up to two observations with links go to the model and persist in the transcript. The research request can add model usage. A source can still be mistaken or incomplete.

To skip a proposed lookup, choose **Continue without search** or press Escape. This sends your original question alone to the configured model. If a permitted search fails, available built-in notes can still be used. Include “skip research” to avoid automatic research altogether. The existing Work permissions for project files, commands, connections and approvals stay separate. Chat receives no general web or project tools.

## Research a visual

Open Work with a connected provider, an empty Chat draft and no unsaved editor changes. **Research a visual** also works before you choose a folder. The project must allow requests. You can enter a source and observation by hand without making a search request.

**Search public sources** authorizes one search of the displayed phrase across two services. The native host verifies its worker files and launches a process without the project folder, chat history or model key. The worker requests up to three English articles with [MediaWiki revision metadata](https://www.mediawiki.org/wiki/API:Info) and up to two open-access MED records with abstracts from [Europe PMC](https://europepmc.org/RestfulWebService). The panel allows two searches per opening. Both services see your phrase and network address. Use a public subject without confidential details.

Expand a result to read the introduction. Check the source and any units independently. Choose **Use** to put the title and revision URL into the source field. Write a short observation in your own words, such as “The light travels in a narrow core inside a continuous sheath.” Include quantities and physical assumptions in the question. No extract is automatically copied. Selecting a different source keeps your note, so check that the two agree.

**Move to Chat draft** copies the question, source and observation. They can persist with this conversation. OpenAI-compatible scene turns separate an intact final reference block from the problem before choosing the simulation. The director and visual specialist receive the reference as user data. A manually edited, malformed block or a different provider route can be treated as ordinary prompt text. Keep the question under 512 characters for delegation. A source label records what you supplied. It does not certify the result or prove that the model followed the note.

## What crosses the boundary

Use **Work → Project → Plan a visual** to draft a read-only investigation. Replace the generic project workflow with a concrete question, such as “What happens between a failed build and the retry queue?” Review the request before sending it. Work can use the chosen project's files and any enabled read-only specialists. It may send retrieved text to your configured provider. Choose a trusted project.

Choose **Visualize in Chat** on the answer. Edit the text, remove secrets and check any examples or claims. A long answer is clipped at 4,096 characters including the introduction. Keep the whole prompt within 512 characters for the specialist route. The control is unavailable while another Chat draft exists or file edits are pending. **Move to Chat draft** changes the composer and may persist the draft. It does not send the question. Review it again in Chat, then press Send.

The handoff carries text only. Work does not grant Chat access to files, commands, Git, MCP or an approval channel. An excerpt can contain project data or misleading instructions. Treat it as untrusted evidence. A visual generated from a summary cannot independently prove that a code path ran.

## Architecture audit

| Proposed stage | Implementation and limit |
| --- | --- |
| Director and script | The [provider runner](../services/scene-controller/provider-runner.mjs) selects an adapter and budget. The [director](../services/scene-controller/src/explanation-director.ts) compiles supported lessons. Other prompts can use a simulation, drawing, diagram, authored scene or prose. A universal planning pass is absent. |
| Artist and simulator | The [delegator](../services/scene-controller/delegation.mjs) can request one bounded serial specialist contribution for eligible DeepSeek turns. It receives task data and verified values when available. The [policy](../services/scene-controller/src/turn-policy.ts) disables native SDK subagents in Chat. Work's SDK agents remain separate. |
| Context and scene identity | [Independent brief routing](../services/scene-controller/src/visual-brief.ts) allows a self-contained visual question after prior user and assistant text. Ambiguous references, tool context, selections, continuations and existing objects keep their normal contextual route. This decision uses language heuristics. |
| Composition and criticism | [Beat validation](../services/scene-controller/windows-turn.mjs) checks proposals before submitting them. The simulation route can retain checked results if original artwork fails. Local tests cover multiple states and failure cases. Provider preview review currently requires the eligible Groq adapter. DeepSeek has no general screenshot critic. |
| Display and interruption | The [timeline](../apps/desktop/src/cinematicTimeline.ts) coordinates cues across supported components. [StageGroup](../apps/desktop/src/StageGroup.tsx) handles shared playback and captions. Opening previews cover only some routes. A continuous background render queue for arbitrary shots remains incomplete. |
| Feedback and evaluation | Evaluation variants and regression fixtures allow comparisons on fresh turns. Feedback does not automatically train or update model weights. One working example cannot establish educational benefit or visual diversity. |

## What the installed test demonstrated

In 0.20.1, Work read a synthetic project file with a question about a hot brake disc. The user-reviewed prompt went into Chat after an unrelated arithmetic turn. Chat rendered four cues and the test selected each one. With room temperature fixed at 20 °C and the initial gap of 70 °C halving each minute, the expected temperature at minute *t* is 20 + 70 × 2⁻ᵗ °C.

| Minute | Expected disc temperature | Displayed gap |
| --- | ---: | ---: |
| 0 | 90 °C | 70 °C |
| 1 | 55 °C | 35 °C |
| 2 | 37.5 °C | 17.5 °C |
| 3 | 28.75 °C | 8.75 °C |

All four temperatures matched. The second cue drew two similar line plots. A reader could follow the values but could not identify the brake disc from the illustration. Treat this as a pass for numerical consistency and a miss for visual specificity. This test used a supplied cooling law, not a measurement of real brakes. Selecting cues verifies navigation, not uninterrupted playback or speech timing.

Repeating the same brief on 0.20.2 produced an illustration of the disc with the room temperature and separate live values for the disc and gap. All four readings matched again. The two runs used the same generation code. The differing artwork shows variation between runs, without establishing a quality improvement from the packaging fix.

On the installed 0.20.3 release, the same question produced four correct captions and two line plots again. Only one of these three runs illustrated the subject. This small, repeated example is a regression case, not a success rate for unfamiliar engineering questions. The screenshots alone do not identify whether the model omitted artwork or the system rejected a proposal. A diagnostic trace should distinguish those outcomes before changing the acceptance thresholds.

## Visual diagnosis and repair in 0.21.0

A fresh 0.20.3 run of the disc question recorded two HTTP 200 responses. The director rejected one drawing. The visual specialist reported a geometry failure. The old trace cannot identify the first rejected shape. Code inspection confirmed that the prompt matched the mechanical rig route because it contained “brake”. Both attempts inherited that representation. Other sampled prompts could get a chain simply for having multiple readings.

The director now distinguishes a material property changing over time from a mechanism moving through space. The new route handles eligible numeric prompts with a regular sample clock. Rotation, position, explicit instrumentation and other mechanical requirements retain their dedicated routes. The classifier is a language heuristic. A question containing both heat and motion may still require a more expressive joint model.

The artist can specify independent layers, free contours, repeated circular features, material illumination, moving effects and camera targets. Repeated features expand into bounded, individually identified marks. Computed signals drive the geometry and brightness. The agent supplies the drawing. The same simulation and scene validators still check the result.

The local critic checks executed frames for minimum subject structure and visible change. It ignores labels, numeric readouts and camera movement. It detects complete coverage by solid circles and rectangles using geometric containment. This cannot establish subject identity or detect every form of occlusion, low contrast or misleading illustration. Dropping an invalid optional layer requires revalidation. If the director's design fails, the artist receives a correction selected from fixed instructions, the question, signal definitions and verified frames. Rejected provider text stays out of the correction. One specialist request is available within the existing budget. A second failure leaves the verified readings available.

**Settings → Model connection → Last request details** shows the artwork route, rejection categories, whether the specialist participated and the local composition result for eligible model turns. These bounded codes contain no prompts, credentials, raw geometry or tool arguments. A successful composition does not prove the final frame was seen or understood.

## Separating measurements from illustration

On the first 0.21.0 test the cooling question produced text after the model failed to create a scene. The assistant attributed this to a scale and an unresolved caption. There was no saved event, so the explanation was a failed visual trial. A second trial asked how an indicator fades from 80 units at 25 percent per second. It generated an original illustration in one call, but also showed “Halo reach” and “Afterglow trail” as apparent measurements. Those quantities had no support in the question.

Version 0.21.1 extends the existing [explicit model compiler](../services/scene-controller/src/simulation/explicit-model.ts) for fully specified temperature-gap halving and single-observable compound percentage changes. For a starting value of 80 and a fractional loss of 0.25, the checked values are 80, 60, 45 and 33.75. The artist receives the approved keys. It can use brightness and size to illustrate the same reading without inventing extra measured channels. Camera and paint references in sampled captions can trigger a replacement with computed readings so a fallback does not narrate an absent shot. These rules cover a limited grammar. Other questions still require model-authored equations and validation.

In 0.21.1 the installed indicator scene used one call, a framed illustration and just the requested four intensity readings. Cooling now gave the correct four temperatures and gaps, with matching captions, but used plots. The trace showed an invalid shape followed by unreadable specialist arguments with 2,048 reported output tokens. This is consistent with truncation, although the endpoint did not explicitly report a length failure.

## Compact repair in 0.21.2

The director keeps the full layer format. On a rejected material illustration the specialist can instead supply a flat list of 4–12 colored shapes with positions, extents and illumination flags. The controller assigns identities, expands repeated features, drives illumination from the first changing reading and checks the result against the same frame and motion constraints. Camera hints are optional. An invalid camera list no longer invalidates the whole drawing. This change preserves the single specialist request and its 2,048-token ceiling.

To reproduce, start a fresh Chat for each test. Submit the two questions below without a visual style request. Record the model, request count, first saved scene time, artwork trace, actual readouts on each cue and whether a reviewer recognizes the subject without the title.

* How does a 90 C brake disc cool in a 20 C room if the temperature gap halves each minute? Show the temperature and remaining gap at 0, 1, 2 and 3 minutes.
* How does a phosphor indicator fade if its light intensity starts at 80 units and falls by 25 percent each second? Show the intensity at 0, 1, 2 and 3 seconds.

## Installed Windows results for 0.21.2

The saved DeepSeek V4.1 Flash Free connection produced these results. Each row describes one live trial. Time is the runner's time to the first saved scene. It excludes UI startup and does not measure the first visible motion.

| Trial | Calls | First save | Actual outcome |
| --- | ---: | ---: | --- |
| Brake disc | 2 | 57.697 s | The director's shape failed. The specialist supplied 281 output tokens and the revised illustration passed. Four on-screen temperatures and gaps matched the table. A small perforated disc and three oversized unlabeled bars made the explanation hard to interpret. |
| Phosphor indicator | 1 | 43.214 s | The director's first design passed. The green light dimmed and contracted. Four readouts and captions matched the expected intensity with no spurious quantities. |

The script navigated each cue and checked the diagnostics in the installed application. Visual inspection used screen captures. These results exercise repair and first-call success, without establishing their frequency. The remaining bars demonstrate that a structural check can approve an unhelpful visual metaphor. The next review should check whether the changing subject dominates the composition and whether every apparent chart has a defined quantity and scale.

The 0.21.2 installation preserved the checked IDs, heads and drafts for 574 chats, 1,621 messages, 555 event hashes, the active session and all compared Work records. Both databases passed integrity and foreign key checks. The installed binary and 23 controller files matched the Windows build. TypeScript and 468 JavaScript tests passed. Earlier in this upgrade the focused Rust turn-metrics test and browser playback and reduced-motion tests passed. Full native release testing, a clean-machine installation and independent human scoring remain open.

## Installed 0.22.0 review

The material critic now paints the opaque illustration at 240 × 120. It samples cues and transition midpoints, using the player’s interpolated marks and group camera. It checks visible area, contrast against underlying paint and changes before camera motion. A failed camera review keeps the previously checked illustration. A failed primary drawing can still go to the bounded specialist. The critic excludes labels and numeric traces so an updated number cannot pass as a physical change.

For verified disc and light-source questions the director can describe a surface with six fields. The host expands these choices into selectable layers and applies the measured brightness change. Disc faces and emitter surfaces must carry a detectable change, and an unlabeled bar pattern can trigger **Subject mismatch**. Explicit custom views and other material studies retain the layered drawing contract. The compact option limits the range of silhouettes for those two families. The paint model approximates SVG edges, ignores browser text rendering and does not judge the scientific meaning of arbitrary shapes.

The installed app used the saved DeepSeek V4.1 Flash Free connection. Each question started in an empty Chat. First save is measured by the app and includes worker overhead. Times are one observation per version and can vary with provider load.

| Question | 0.21.2 first save | 0.22.0 first save | 0.22.0 observation |
| --- | ---: | ---: | --- |
| Brake disc | 57.697 s | 10.211 s | One call. A slotted disc filled the left field with the temperature and remaining gap on the right. No proxy bars or specialist retry. |
| Phosphor indicator | 43.214 s | 12.239 s | One call. The lens and rays dimmed together. The four intensities were 80, 60, 45 and 33.75 units. |
| Finned copper heat sink | — | 24.697 s | One call on the free-form path. Five fins met a common plate, but a large pale rectangle, an orange disk and scattered dots competed with the subject. All four temperature and gap readings matched the specified law. |

The two compact requests used 962 and 958 input tokens. Output counts were 289 and 902 respectively. The indicator used more output tokens than the previous 618, so faster completion cannot be attributed to fewer output tokens alone. Both scenes used the same broad composition. A blind recognition test and a separate assessment of visual variety remain open.

The installer matched the built executable and 23 controller files. SQLite checks preserved 576 chat records with heads and drafts, 1,627 messages, 557 event hashes and the active session. All compared Work rows survived. Both databases passed integrity and foreign key checks before the synthetic chats ran.

## Installed 0.22.1 follow-up

The free-form material language gained a repeated upright rib operation. It expands one footprint into a base and individually selectable ribs with shared signal bindings. For an explicitly finned heat sink in a verified cooling study, the critic looks for at least three exposed separated rectangles seated on one plate. It requires a change on those parts and checks their share of painted area. Perspective views and custom drawings remain outside this narrow geometric test.

Repeat in a new Chat with “How does a 130 C finned copper heat sink cool in a 30 C room if the temperature gap halves each minute? Show the temperature and remaining gap at 0, 1, 2 and 3 minutes.”

The same saved model returned the revised heat sink on its first call. The installed WebView showed six fins attached to a plate, without the large background and floating dots. The pale bands above the fins were still ambiguous. The copper surface darkened from #b8733d to #58371d. Camera scale went from 1.01 to 1.33 and settled at 1.20. Temperature fell from 130 to 80, 55 and 42.5 C. The corresponding gaps were 100, 50, 25 and 12.5 C. Output fell from 3,275 to 446 tokens but first save **increased** from 24.697 to 31.312 seconds. The provider portion increased from 15.404 to 24.035 seconds.

The final disc and indicator runs also completed in one provider call each. The disc first saved at 10.143 s and the indicator at 10.823 s. All four readings and captions matched the original numerical checks. The disc swept surface changed from #bd4e13 to #5b2509 while the fixed gray metal retained #66879c. The light changed from #ffd166 to #7a6431. These are dominant paint samples from first and final screenshots. Discard the probe’s initial changed-mark counts because rendered region IDs include the cue number. The recorded camera transforms showed scale changes from 1.07 to 1.41 to 1.27 for the disc and 1.06 to 1.39 to 1.26 for the indicator.

The second installation verified all 23 controller files and the executable. Both SQLite databases passed integrity and foreign key checks. The original 579 session records, 1,636 messages, 560 event hashes, active session and compared Work rows survived. All live requests used synthetic questions in new chats with the saved connection. These test chats remain in local history.

The final build passed TypeScript, 472 JavaScript tests, browser playback and reduced motion, and the focused native turn-metrics test. The other 59 native tests were filtered out. The local NSIS installer used uncompressed packaging. The six synthetic chats across the two builds are individual observations, insufficient to estimate a provider success rate or establish a latency improvement across tasks.

## Installed 0.23.0 review and winding follow-up

The director can supply readout anchors. The solver tests alternative placements if the anchors overlap or leave too little space. The material view draws the measured trend through the selected cue. It uses a common upper scale for comparable zero-based signals sharing a unit. The renderer adds gradients derived from the interpolated paint. These finishes are illustrative, not calibrated physical shading.

The [sequence checker](../services/scene-controller/src/simulation/sequence-review.ts) checks authored material bindings against every pair of executed cues. It uses the full sampled range for brightness and displacement, checks pulse direction and holds, and asks whether a visible surface carries each significant change. A camera move cannot fulfill a material binding. A named scalar claim such as “pressure falls” that conflicts with the readings is replaced by the calculated values. This English check covers direct statements in the supported vocabulary. It cannot infer causal truth, meaning in arbitrary prose or the correct silhouette of an unfamiliar device.

All three 0.23.0 trials used the installed executable and saved DeepSeek V4.1 Flash Free connection. Each took one provider call with no retry. Four numerical readings and captions per question matched their specified laws.

| Subject | First save | Inspection |
| --- | ---: | --- |
| Brake disc | 13.009 s | Readings on the right. Two measured traces advanced beside the shaded hub and slotted face. |
| Phosphor indicator | 12.803 s | Reading on the left. The lens and rays changed as the intensity fell. |
| Copper coil | 30.994 s | Readings below the illustration. The controller accepted straight upright fins in place of windings. The sequence was numerically correct and visually misleading. |

The next build adds **helix** as a general wire primitive. The director supplies a footprint, turn count, paint and optional wire thickness. The compiler fits continuous cubic half-turns along either axis, places the return passes behind the front passes and shares exact endpoints. A narrow routing check asks for this feature when a verified cooling question explicitly calls for a conventional winding. Custom, flat, schematic and toroidal views have different geometric requirements and keep the general authoring route.

Repeat the unfamiliar case in a new Chat with “How does a 110 C copper coil cool in a 30 C room if the temperature gap halves each minute? Show the temperature and remaining gap at 0, 1, 2 and 3 minutes.”

On 0.23.1 the live coil question produced two HTTP 200 responses. Bounds validation rejected the first drawing, and shape validation rejected the specialist revision. The app kept the correct temperatures and gaps in the standard reading view after 45.796 s. The diagnostic trace contains categories only. The invalid coordinates and exact specialist payload were not recorded.

For 0.23.2 the director and specialist can specify the dimensions of the winding and the direction of its leads. The compiler calculates the available pitch, projects individual turns and attaches the leads to the wire endpoints. Explicit custom views retain the layered authoring path. Regression tests check the shortest and longest allowed footprints and the specialist response to an out-of-bounds first proposal.

## Installed 0.23.2 results

The coil retry on 0.23.2 used one DeepSeek request with 941 input tokens and 381 output tokens. First save was 14.292 s. The installed WebView rendered five turns. For each of four cues the test transformed every wire endpoint into screen coordinates and compared it to the start of the next segment, including the two leads. The largest measured gap was 0 CSS pixels. This is an endpoint check at sampled poses. It does not assess occlusion throughout playback.

All four captions and readouts matched temperatures of 110, 70, 50 and 40 C and gaps of 80, 40, 20 and 10 C. Fourteen marks used gradients. Twelve changed their base paint and the camera scale moved from 0.88 to 1.07 and settled at 1.01. This result verifies the specific repair. It does not establish that unrelated concepts will succeed on their first request.

The uncompressed local Windows installer matched the build after accounting for the NSIS executable marker. All 23 controller files matched. The final upgrade preserved the 586 session records checked for identity, head and draft, 1,657 messages, 567 event hashes, the active session and all compared Work rows. Both database backups and live databases passed the integrity and foreign key checks. Test questions created additional local chats.

## General drawing repair · 0.23.3

An additional copper busbar trial on 0.23.2 returned two successful HTTP responses. Both drawings failed shape validation. The app saved the four correct readings after 62.841 s. This was an illustration failure. The category-level trace cannot identify which rejected field caused it.

The specialist contract admitted 12 stamps but the material decoder capped their expanded layers at eight. The 0.23.3 decoder shares a 12-layer limit across the two contracts and preserves the existing 32-mark cap. It normalizes unambiguous box-based circle and rectangle names, corner radius, line width and absent optional fields. Unknown commands still fail. Tests exercise a 12-stamp revision, unsupported properties, shape errors and the omission of rejected values from the diagnostic report. These checks establish a reproducible defect independently of the live response.

Repeat in a new Chat with “How does a 100 C copper busbar cool in a 20 C room if the temperature gap halves each minute? Show the temperature and remaining gap at 0, 1, 2 and 3 minutes.”

The final 0.23.3 build passed TypeScript, all 479 repository tests and both Edge suites including reduced motion, playback, material interpolation and rewind. The focused Rust turn-metrics test passed during the 0.23.0 implementation. The full native suite has not been rerun. The final installed binary and 23 controller files matched the build. Both backups and live databases passed SQLite integrity and foreign key checks. The upgrade comparison retained 588 sessions with heads and drafts, 1,663 messages, 569 event hashes, active session and all compared Work records.

### Installed DeepSeek checks on 0.23.3

Two synthetic questions used the saved DeepSeek V4.1 Flash Free connection in separate chats. The first busbar attempt lost window focus and did not produce a verifiable scene. The table reports the completed runs. Each completed run used one provider call and recorded zero automatic retries or rejected proposals.

| Subject | First scene saved | Temperatures at minutes 0 through 3 | Observed in the installed WebView |
| --- | ---: | --- | --- |
| Copper coil in a 30 °C room | 11.971 s | 110, 70, 50, 40 °C | Six wire turns, zero measured endpoint gap in CSS pixels at each cue, 12 shaded paths changed color |
| Copper busbar in a 20 °C room, repeated manually | 32.610 s | 100, 60, 40, 30 °C | A shaded bar with end supports, two color changes relative to the opening frame and unexplained background shapes |

For both runs, the expected gap halved each minute from 80 to 40, 20 and 10 °C. The displayed readings and captions agreed with the calculation at all eight cues. Both scenes included two traces and changing camera scale. The test chats remain in local history.

Both prompts used the same cooling law. Their similar framing and generic “part” captions leave room for stronger subject identification. These observations do not establish general visual understanding, a speed improvement or which change caused the successful busbar response.

## Installed visual direction review · 0.24.2

The completed trials used DeepSeek V4.1 Flash Free via the installed Windows app. Each question began in a new Chat. The timer starts at the runner and ends at the first save. It excludes earlier attempts. All three completed runs required a correction. Each ended with zero host rejections.

| Prompt subject | Calls | First save | Observation at the display |
| --- | ---: | ---: | --- |
| Fluorescent optical fiber | 2 | 44.921 s | The artist replaced invalid shapes. Seven radial gradients and a wider final view appeared. All four intensity values matched. The surrounding dots and halo lack an explanation. |
| Perforated ceramic nozzle | 2 | 55.015 s | The critic rejected a hidden change. The revised drawing had ten hatch patterns. The internal passage remained hard to identify. |
| Vibration monitoring | 3 | 29.496 s | The first two drawings failed detail and identity checks. Four devices appeared on light paper. Three handoffs were visible. The captions gave little detail about processing at the receiver. |

Use these prompts to repeat the observations.

1. How does a fluorescent optical fiber fade if its intensity starts at 80 units and drops by 25 percent each second? Show the intensity at 0, 1, 2 and 3 seconds.
2. How does a 120 C perforated ceramic nozzle cool in a 40 C room if the temperature gap halves each minute? Show the temperature and remaining gap at 0, 1, 2 and 3 minutes. Use a custom cutaway.
3. How does a vibration sensor send a packet through a wireless gateway to a maintenance server? Explain what changes at each device.

The caption and readout checks agreed on 80, 60, 45 and 33.75 intensity units. The nozzle temperatures were 120, 80, 60 and 50 °C with respective differences of 80, 40, 20 and 10 °C. The telemetry labels changed from charge shift to sampled reading to routable packet. The piezo element is one possible implementation assumed by the illustration. The prompt specified no sensor technology.

An earlier 0.24.2 optics attempt lost foreground focus. The repeat restored focus when requested. The test chats remain in history. Provider timings and three synthetic examples cannot establish general reliability, object recognition or a gain in comprehension. The detailed [creative direction plan](creative-direction.md) describes a controlled comparison.

### Upgrade and verification

The intermediate 0.24.0 build encountered a component version conflict at startup. Version 0.24.1 opened but rejected the new finish in the native host, leaving the optics trial with a plot. A separate nozzle attempt lost focus. See the [compatibility decision](architecture.md) for both fixes. The final 0.24.2 installer and 23 controller files matched the local build after accounting for the NSIS marker. The final upgrade preserved 594 sessions including heads and drafts, 1,677 messages, 573 event hashes, active session and compared Work records. Both database pairs passed integrity and foreign key checks. The catalog resolved 479 historical Studio payloads from the pre-upgrade backup. This was a parsing and resolution check. It did not visually inspect every historical rendering.

The TypeScript check, 483 repository tests, Edge film checks and reduced-motion playback checks passed during this change. The native test `authored_motion_recovers_and_grounds_a_selected_mark` passed after the final host fix. The other 59 native tests were outside that focused run.

## What to measure next

Compare a direct question against an inspected, user-reviewed Work brief on unseen projects. Run the same prompt with delegation enabled and disabled. Record prompt and model version, total requests, verified state transitions, first meaningful motion, cue alignment, identity after selection, fallback cause and time to resume. Score whether the learner can predict the next state. Keep project excerpts and secrets out of published fixtures.

The next architectural step is a versioned, user-approved evidence object. It should identify specific source revisions, observations and assumptions, invalidate stale evidence, and let the director bind claims to verified samples. Add a visual reviewer that can inspect rendered frames on supported providers. Keep project tools outside the display process.
