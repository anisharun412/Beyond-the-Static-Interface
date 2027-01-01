# Work analysis and the Living Scene director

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

## What to measure next

Compare a direct question against an inspected, user-reviewed Work brief on unseen projects. Run the same prompt with delegation enabled and disabled. Record prompt and model version, total requests, verified state transitions, first meaningful motion, cue alignment, identity after selection, fallback cause and time to resume. Score whether the learner can predict the next state. Keep project excerpts and secrets out of published fixtures.

The next architectural step is a versioned, user-approved evidence object. It should identify specific source revisions, observations and assumptions, invalidate stale evidence, and let the director bind claims to verified samples. Add a visual reviewer that can inspect rendered frames on supported providers. Keep project tools outside the display process.
