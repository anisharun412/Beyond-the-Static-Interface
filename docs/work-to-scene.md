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

## What to measure next

Compare a direct question against an inspected, user-reviewed Work brief on unseen projects. Run the same prompt with delegation enabled and disabled. Record prompt and model version, total requests, verified state transitions, first meaningful motion, cue alignment, identity after selection, fallback cause and time to resume. Score whether the learner can predict the next state. Keep project excerpts and secrets out of published fixtures.

The next architectural step is a versioned, user-approved evidence object. It should identify specific source revisions, observations and assumptions, invalidate stale evidence, and let the director bind claims to verified samples. Add a visual reviewer that can inspect rendered frames on supported providers. Keep project tools outside the display process.
