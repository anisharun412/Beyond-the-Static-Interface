# DyUI agent communication and measurement

This is the Step 25 design record. [Step 30](adaptive-delegation.md) implements the serial DeepSeek pilot and extends the original contracts with a staging role.

Step 25 keeps one active reasoning loop. The current Windows build can measure the cost of attempting a scene before we decide whether to spend part of that budget on another agent. This document records the deeper architecture review and the proposed pilot. Only the foundation described below is implemented.

## What to inspect today

Open **Settings → Models → Last request details** after a completed foreground request. The report stays in memory. It contains elapsed time in the Node runner, time to the first successful scene receipt when present, provider calls, reported tokens, transport retries and proposal rejections. Each call shows its duration and HTTP status. An HTTP 200 can still contain a rejected model.

The WebView also exposes the last report to local tests through `performance.getEntriesByName("dyui:turn").at(-1)?.detail`. The request text, model name, endpoint, key, image, scene contents and provider errors are excluded. The native host checks the report before forwarding it. Reports are separate from chat history, playback and the agent's view of the scene. A native cancellation or process crash can prevent the final report. Treat it as incomplete.

A transport retry happens inside one logical SDK request. Examples include a compact retry after malformed tool arguments and a retry following a rate limit. A rejected proposal can lead to a separate SDK request. Its cost counts again and the rejection appears under simulation, drawing or host. A rejection does not imply that the next attempt succeeded. The first commit timer ends at the durable receipt. First displayed motion, speech and total interaction latency need separate measurements.

## Findings from the current code

| Boundary | Current behavior | Consequence |
| --- | --- | --- |
| [SDK turn](../services/agent-runtime/src/turn.ts) | The installed SDK is pinned to 0.3.337. Built-in tools are disabled. Only admitted scene tools are exposed. | Enabling Agent alone would change tool access and the model's request shape. |
| [Worker ingress](../services/agent-runtime/ingress.mjs) and [worker](../services/agent-runtime/sdk-worker.mjs) | One outstanding provider request per turn. | A second simultaneous model request can be rejected. |
| [Provider gateway](../services/scene-controller/provider-gateway.mjs) | Tool declarations and exchanges must match native selection evidence and scene receipts. | SDK delegation requires explicit tool and result validation. |
| [Chat adapter](../services/scene-controller/chat-completions.mjs) | DeepSeek shortcuts depend on the initial revision and a single scene tool. Parallel tool calling is disabled. | Preserve the existing director request. Registering another tool indiscriminately can disable the working path. |
| [Turn broker](../services/scene-controller/windows-turn.mjs) | A matching simulation receipt may finish the turn immediately. A third rejected proposal stops further repairs. | Capture usage at the actual HTTP boundary. Waiting for a final SDK result would miss completed work. |

[Anthropic's SDK documentation](https://code.claude.com/docs/en/agent-sdk/subagents) describes delegation through Agent, background completion, custom subagents and forks. A named specialist with an explicit, limited prompt fits this application. A general-purpose agent or a fork can inherit broader context than the job requires. The [Living Scene record, sections 5.13–5.15](design/LIVING-SCENE-RECORD.md) assigns reasoning to the SDK and commit authority to the native host. Keep those responsibilities separate.

## Proposed execution model

A director holds the learning objective, storyboard, identities, narration and current question. It can answer directly. It selects a specialist when one bounded task would benefit from a separate context. One specialist per turn is the starting experiment. The user's nested explorations are independent of SDK subagent nesting.

| Task | Send | Receive | Conditions |
| --- | --- | --- | --- |
| Simple question | Current question and relevant context | Plain text | No specialist. Honor text-only requests. |
| Simulation repair | Bounded objective, selected region if applicable and a concise diagnostic | Numeric program with invariants and named signals | Recompute every state. Require the requested outputs and check the actual inputs. |
| Original artwork | Bounded objective and verified visible states | Shape data driven by expressions | Verify identity, geometry, readability and state bindings. |
| Narration | Approved cue text and local voice settings | Spoken cue and caption | No separate model call for speech. Keep captions when a local voice is unavailable. |

The [version 1 contract](../services/scene-controller/src/turn-policy.ts) checks session, exploration, turn, request ID, revision and role on a reply. Each envelope is limited to 16 KiB. These validators are tested in isolation. No specialist is launched by this release. The first contract covers numeric models and declarative art. Rich procedural drawings remain available on the existing isolated authoring path.

The broker must construct jobs from admitted context. A matching ID is a correlation check, never proof of authority. A reply can propose data only. Reject any unexpected fields or cross-branch result. Retire each request ID after acceptance or cancellation. Before a commit, recheck the active request, source revision, selection version and display generation. Reuse the existing idempotent receipt protocol and render only after the controller approves the candidate.

### Worked example

For an empty two-line cache and block sequence 0, 1, 2, 1, the director requests a trace. The expected accesses are miss, miss, miss, hit. The final counts are one hit and three misses. If an equation names an undeclared variable, the broker can return the failed check and a short state description to the simulation specialist. The visual task must never invent a missing trace. When the model passes, a standard display can show line contents and counters while a later visual step is prepared.

The director should preserve the relationship between block number, cache line and cue. A selected line stays identifiable through a replacement. On a follow-up about SRAM, pause the original explanation and start a separate exploration. Keep its siblings out of the prompt. Pass the selected evidence, relevant ancestor summaries and current objective. Never carry all sibling transcripts or use a worker conversation as a durable database.

### Parallel execution and late work

1. Overlap playback of an approved cue with preparation of the next cue. The existing single provider lane is sufficient to test this.
2. Run only independent work together. The visual style proposal and local model verification may overlap. A drawing that encodes a particular value must wait for that verified state.
3. Keep one writer. Buffer candidates by exploration and causal predecessor. Reject stale or duplicated replies. If an illustration misses its deadline, use the verified fallback and keep the inspected frame stable. Hold narration if there is no valid visual.
4. On interruption, stop speech and freeze the witnessed sample. Cancel outstanding work for the suspended branch. A late receipt can be reconciled only with its original branch. Resume from retained data without a provider call.
5. Consider two simultaneous model requests only after implementing independent request identities, scoped cancellation, bounded queueing and per-request responses in the worker and gateway. Test reversed completion, timeout, one failed job and navigation during commit. No parallel network path is enabled today.

## Provider compatibility

The [adapter policy](../services/scene-controller/src/turn-policy.ts) checks the configured protocol, known endpoint and model pattern. It makes no network probes. It describes locally available features. A compatible URL alone does not establish which tools the remote model can use.

| Route | Working path to protect | Pilot requirement |
| --- | --- | --- |
| Anthropic Messages | Restricted SDK turn over the private gateway | Verify native Agent with explicit role allowlists, no general-purpose or fork access, authenticated routing and cancellation in the packaged worker. |
| DeepSeek through Chat Completions | Direct visual tool on eligible first turns and standard beat protocol | Test a serial role-specific request on the same connection. Preserve the single-tool shortcut. |
| Groq | Existing visual shortcuts, bounded backoff and opt-in image review | Count every physical attempt and keep existing review consent. |
| Gemini compatibility endpoint | Existing signed exchanges, token limits and error handling | Test signed continuations and output exhaustion before allowing any new role. |
| Other compatible endpoints | Existing restricted text and tool paths | Keep unverified features off until tested against that route. |

No credential, tool permission, provider or model selection transfers to a specialist through a job. A capability failure must leave the existing director path available. Never retry an uncertain write as a new operation.

## Accounting and budgets

The [meter](../services/scene-controller/turn-meter.mjs) sits in the trusted runner. It charges each HTTP attempt, including internal retries and optional visual review. The current policy permits at most 12 generation attempts for a scene or four for a plain turn, plus at most three eligible review calls on a scene. Calls are serial. The existing worker timeouts remain 165 seconds for visual turns and 90 seconds otherwise. The outer coordinator has a 180-second timeout. Closing the native pipe aborts pending provider I/O.

The initial **output reservation** limits are 98,304 tokens per scene turn and 32,768 per ordinary turn. These are safety ceilings for the whole turn, not generation targets. Existing per-call limits still apply. Reserve the requested maximum before sending. Return the unused portion only when output usage is known. A missing count can therefore make a later attempt unavailable. No input billing cap or currency estimate is implied.

- [Chat Completions](https://platform.openai.com/docs/api-reference/chat/object) reports prompt and completion totals. Do not add cached or reasoning subtotals a second time.
- [Anthropic streaming](https://platform.claude.com/docs/en/build-with-claude/streaming) supplies cumulative deltas. Count the last completed output and separate cache creation and read input once. Missing or invalid data stays unavailable in Settings. The SDK compatibility envelope uses numeric placeholders where required.
- For future native delegation, reconcile wire counts against [SDK modelUsage](https://code.claude.com/docs/en/agent-sdk/cost-tracking). Result usage can omit specialist work. Do not add wire and SDK totals together. For resumed sessions, subtract the previous cumulative baseline.
- A future specialist must spend from the same allowance. Treat a fixed split across roles as an experimental variant. First measure real usage, including failed attempts, then reserve enough for a final correction. Avoid an additional planning call solely to decide whether to delegate.

## Evaluation and release gates

### Step 25 baseline

The Node suite passed 174 tests. The Windows packaged bridge suite passed 14 tests with local providers, including a failed model followed by a corrected submission and a three-request Messages stream. The Rust report validation test, production web build and Edge scene smoke test passed. The debug WebView2 check used a disposable profile and the offline greeting fixture. Settings showed zero provider requests, unavailable usage, and 33,265 ms elapsed in the runner on that run. This includes local worker and SDK activity and cleanup. It is neither a release latency estimate nor a measurement of any one startup stage.

Before adding processes, measure cold and warm starts separately in release configuration. Time worker readiness, CLI startup, first gateway request, upstream completion, first durable receipt, display start and teardown. Compare repeated trials on named hardware. Only consider a reusable worker if it can rotate the gateway ticket and clear all request state between turns. Do not weaken the current Windows confinement to reduce startup time.

### Comparison design

The [engineering cases](../tests/engineering-cases.mjs) contain six synthetic questions and independent reference readings. They never enter live prompts as answers. Only three existing executable fixtures currently feed the automated reference comparison. The other cases extend coverage to a different cache size, bounded storage and binary search. Match units and label meanings before scoring visible values. A local fixture does not establish live model reliability.

Compare the current director, a director with local checks and a director with one optional specialist under equal total budgets. Use the same provider and model, trial order balanced across variants, fresh chats and repeated questions. Record failed and cancelled trials separately. Track correct final values, first useful movement, speech synchronization, first-pass acceptance, repair causes, normalized token use, successful return from interruption and user comprehension. Report missing usage and actual sample sizes. Accept a new route only when it preserves correctness and isolation, and improves a measured outcome at acceptable latency and cost. No speedup or quality increase has been established.

Before enabling delegation, cover permission denial, malformed specialist output, duplicate completion, revoked selection, canceled requests, unavailable speech, exhausted budgets, provider refusal, restart and private data redaction. Test a fresh Windows installation and a copied prior profile. Keep credentials outside logs and source control.
