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

## What to measure next

Compare a direct question against an inspected, user-reviewed Work brief on unseen projects. Run the same prompt with delegation enabled and disabled. Record prompt and model version, total requests, verified state transitions, first meaningful motion, cue alignment, identity after selection, fallback cause and time to resume. Score whether the learner can predict the next state. Keep project excerpts and secrets out of published fixtures.

The next architectural step is a versioned, user-approved evidence object. It should identify specific source revisions, observations and assumptions, invalidate stale evidence, and let the director bind claims to verified samples. Add a visual reviewer that can inspect rendered frames on supported providers. Keep project tools outside the display process.
