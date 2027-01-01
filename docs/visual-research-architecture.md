# Who should research a visual?

## Decision before Step 34

The user should be able to ask a single question in Chat. The director should decide what evidence is missing and request it. The user controls disclosure to external services. Finding sources, extracting visual facts and checking artwork belong to the system. Retain the 0.25.0 manual brief as an override for a reference the user already trusts.

## What runs today

| Stage | Actual route | Consequence |
| --- | --- | --- |
| Chat admission | [Composer](../apps/desktop/src/main.tsx) → [Rust command](../apps/desktop/src-tauri/src/main.rs) → [question](../apps/desktop/src-tauri/src/agent_question.rs) → [provider runner](../services/scene-controller/provider-runner.mjs) | Rust binds the window, project policy and session. The provider runs outside the WebView. |
| Agent turn | [Windows turn](../services/scene-controller/windows-turn.mjs) and [SDK configuration](../services/agent-runtime/src/turn.ts) | Chat has a scoped scene interface. The broader Work tool set requires a Work runtime. |
| Research | [Work agents](../services/agent-runtime/src/work.ts), [Work runner](../services/scene-controller/work-runner.mjs) and [lookup](../services/scene-controller/work-reference.mjs) | The Work researcher can list, read and search files and load skills. Its search is literal project search. The separate approved HTTPS fetch and the Wikipedia panel are different capabilities. Neither is a Chat research agent. |
| Direction | [Turn policy](../services/scene-controller/src/turn-policy.ts), [adapter](../services/scene-controller/chat-completions.mjs) and [director](../services/scene-controller/src/explanation-director.ts) | A DeepSeek first turn can take a shortcut through one specialized schema. The code walkthrough planner, measured artwork generator and mechanism routes have different inputs. An accepted inline illustration can finish the turn without a specialist. |
| Delegation | [Broker](../services/scene-controller/delegation.mjs) and [meter](../services/scene-controller/turn-meter.mjs) | An eligible fresh scene can call one remote specialist for staging, simulation or artwork. The requests are serial. A reference is appended to a user message and can reach the visual specialist. There is no research role, shared visual evidence record or reserved research request. |
| Validation | [Material review](../services/scene-controller/src/simulation/paint-review.ts), [sequence checks](../services/scene-controller/src/simulation/sequence-review.ts) and [rendered review](../apps/desktop/src/reviewFrame.ts) | Measured artwork can be visible and respond correctly to a signal while depicting the wrong object. The material classifier identifies rotors and emitters, with separate specialized checks elsewhere. Broad reference observations never become required spatial relations. |
| Display and recovery | [Host](../apps/desktop/src-tauri/src/host.rs), [controller](../services/scene-controller/src/index.ts), [layout](../packages/layout/src/index.ts), [choreography](../packages/choreography/src/index.ts), [store](../crates/scene-store/src/lib.rs) and [player](../apps/desktop/src/LiveStage.tsx) | A preview is private. The host verifies the plan before saving and releasing the presentation. Retain this boundary and the existing scoped selection, playback and history path. |

## Installed comparison

The Windows upgrade from 0.24.2 to 0.25.0 preserved all 598 session rows, 1,687 messages and 576 event hashes checked before testing. The installed binary and 23 controller files matched the build after accounting for the NSIS bundle marker. The two live tests used separate new chats, the saved DeepSeek V4.1 Flash Free connection and this question.

> How does a fluorescent optical fiber fade if its intensity starts at 80 units and drops by 25 percent each second? Show intensity at 0, 1, 2 and 3 seconds.

| Run | Calls | Input / output tokens | First saved scene | What happened |
| --- | ---: | ---: | ---: | --- |
| Work handoff with [Optical fiber revision 1392727132](https://en.wikipedia.org/w/index.php?oldid=1392727132) and an observation about a slender core inside cladding | 1 | 1,994 / 519 | 44.853 s | Inline director design accepted. A large hatched housing dominated the drawing. A line appeared detached from the subject. |
| Ordinary Chat without a reference | 3 | 4,683 / 6,209 | 76.845 s | Unreadable arguments triggered a retry. Invalid shape data led to an accepted visual specialist proposal. A long central core was clearer. Circles near the end lacked an explanation. |

Both showed 80, 60, 45 and 33.75 units. Both produced a four-cue pixel pass and allowed cue navigation. Neither result certifies subject identity. This single pair has different retry paths. It cannot isolate the effect of retrieval or establish a speed advantage.

## Proposed execution order

1. **Route the question.** Preserve single-call conversation and simple verified scenes. For an unfamiliar subject where shape, connectivity or sequence affects correctness, ask the planner for the subject, the causal event, a short public search phrase and two to four observable requirements. Use local definitions and approved existing evidence first. Decompose long explanations into consistent shots. Avoid running all roles for every turn.
2. **Broker public research.** Show the proposed public query and destination in Chat when external access is needed. Approval covers that query and turn. Reuse the native lookup service as a capability with no project or general browsing access. The system ranks relevant results, retains revision links and extracts supported relationships. Mark inference, uncertainty and conflicts. Declining or losing the connection keeps the local path available. Never send the full conversation, attachments, credentials or workspace to a search endpoint.
3. **Make the observations testable.** For a longitudinal fiber view the stable objects could be core and cladding. The core lies inside the cladding, extends along the same axis and carries the changing signal. These are obligations on named parts. Leave palette, composition and camera to the director. Derive these relationships for each question. Keep simulation quantities separate from retrieved material.
4. **Budget for correction.** Version the planner and research contracts, bind them to the current turn, revision and exploration, and meter all provider calls. Reserve time and tokens for one targeted repair separately from evidence gathering. Preserve the verified numerical program. Invalidate late results on cancellation or navigation. Initial experimental budget for complex explanations is one plan, one lookup, one directed composition and at most one specialist repair.
5. **Check the rendered result against the same facts.** Bind object IDs to layer IDs. Verify containment, adjacency and motion over the relevant shots using projected geometry and visible pixel masks. Report the failed relation, cue and affected part. Preserve unrelated layers during repair. Reserve optional remote image interpretation for ambiguous cases with explicit consent and a compatible endpoint. A visibility verdict alone cannot certify recognition.
6. **Evaluate independently.** Add held-out domains, misleading snippets, no-result and cancellation cases, a follow-up on a selected part and offline replay. Compare single-call, manual and automatic paths on the same prompts. Record blinded recognition, causal prediction, state accuracy, latency and usage. Track unsupported checks separately from passes. Do not enable automatic remote search by default based on one pair of runs.

## Acceptance scenario

Ask how a fiber's light intensity changes without specifying a source or a style. If an external lookup is needed, approve the proposed query once. The agent selects evidence and identifies the relevant interfaces. A bright disconnected line beside an opaque housing must fail even if the readings are correct. Repair should preserve the readings. Reopen the scene offline and inspect the same selected core and the source record without another search.
