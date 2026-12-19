# Adaptive delegation · Step 30

Step 31 extends the visual specialist with rigid companion translations. For x or y motion, the model can name attached circles, rectangles and lines. Their original offsets are preserved at every sampled reading. Conflicting channels and missing members are rejected. Specialist paths are restricted to absolute M, L, Q, C and Z commands with sufficient clearance from the signal labels. This restriction applies only to this specialist route.

## Decision boundary

The [trusted broker](../services/scene-controller/delegation.mjs) can ask one specialist to work in a separate conversation on the same saved DeepSeek Chat Completions connection. This is serial, role-specific delegation. The Claude SDK worker keeps its existing scene tools. The broker never enables native SDK Agent, sends credentials in a task, or gives the specialist a desktop or scene tool.

Eligibility requires a new unscoped visual turn at revision zero, an empty scene and conversation, no continuation, and a supported model route. The question must fit 512 characters. English intent checks skip greetings, text-only responses, dedicated simulation routes and explicit opt-outs such as **no delegation**. Existing chats and nested explorations stay on the normal Director path. Endpoint and model checks are local hints. Remote support is determined by the response to the attempted task. Other providers retain their previous behavior.

| Role | Trigger | Allowed contribution |
| --- | --- | --- |
| Scene staging | A validated algorithm walkthrough requests illustration or has at least three actors and five cues | Layout structure, a glyph and motion parts for each existing actor. IDs, labels, values, cue order, code and narration stay with the Director. |
| Visual design | A numerical question asks for animated time steps or paired history, and the Director has a valid computation with no custom drawing | Shape arrays bound to locally evaluated states. The host computes labels and values. The broker checks visible change and reruns the model, layout and drawing checks. |
| Simulation repair | An eligible numeric model fails evaluation even with styling removed | A corrected computation. The candidate must preserve initial state, signals and cue count, then pass local execution and applicable reference checks. It cannot supply JavaScript or artwork. |

## Motion bindings

For a numerical scene, the visual specialist receives sampled states and the signal names and labels. It chooses geometry and can bind a channel to the observed minimum and maximum of a named signal. For instance, a thermometer column with a fixed bottom can use `fillUp` with a height of 15 pixels at the minimum and 120 at the maximum. The [binding compiler](../services/scene-controller/src/simulation/motion-bindings.ts) turns those endpoints into expressions. The simulation interpreter computes the intervening heights. These are relative visual extents, not an absolute temperature scale. Numeric labels come directly from the model.

Unknown signals, duplicate channel assignments, stationary inputs and invalid geometry fail validation. The standard computed view remains available. Settings identifies the fallback category without including provider content.

## Authority, failure handling and cost

The broker binds the typed job to the native session, exploration, turn, revision, role and a fresh request ID. A branch has its own session ID. These identifiers stay local. The model receives only the task objective and role-specific fields. The broker matches one function response on the same request and validates the returned data under the local identity. The model cannot choose the endpoint, start another job, change the session or commit. The existing controller and native host validate the candidate again before saving.

The [meter](../services/scene-controller/turn-meter.mjs) allows one specialist attempt, at most 2,048 output tokens, with a 30-second timeout. It starts only before 110 seconds and leaves at least one generation attempt and 8,192 reserved output tokens for the Director. Missing usage retains the reservation. A specialist can increase latency and provider cost. No pricing estimate is inferred from a model name.

If staging or art fails, the original valid walkthrough or standard computed display remains available. A failed simulation repair returns to the normal bounded repair loop. Parent cancellation aborts the request and prevents submission. In **Settings → Models → Last request details**, “Proposal accepted” refers to the specialist result passing its local checks. The first saved scene time is independent evidence of a native commit.

Run `npm run check` for the broker, Director and meter regressions. On Windows also run `cargo +stable test --locked -p dyui-desktop -- turn_metrics nested_explorations execution_trace_replays successive_sdk_beats` and `npm run test:scene-ui`. The offline tests use synthetic responses to exercise rejection and cancellation without a key.

## Installed checks

All live trials used synthetic prompts through the installed Windows app with the saved DeepSeek V4.1 Flash Free connection. The figures below are observations from individual turns.

| Version and prompt | Provider calls | Result |
| --- | ---: | --- |
| 0.12.0 greeting | 1 | No specialist. The full visual context used 12,055 input tokens. |
| 0.12.0 Kahn graph | 2 | Staging accepted. Six synchronized cues ended in A, B, C with an empty ready queue. The specialist contributed 651 input and 345 output tokens. |
| 0.12.0 cooling | 3 | A rejected model required another generation. The visual proposal fell back to the standard simulation. |
| 0.12.1 greeting | 1 | No specialist. The compact greeting path used 448 input tokens. Settings agreed with the runner. |
| 0.12.1 cooling | 2 | Settings showed a validation fallback. Both views retained the correct temperatures of 90, 55, 37.5 and 28.75 °C. |
| 0.12.2 cooling | 3 | Motion bindings produced accepted artwork and correct readings. Inspection showed a fill below its track. The generated rectangle used y=101 and height=125, placing its bottom at 226 in the label area. |
| 0.12.3 cooling | 4 | Two model rejections preceded a computed result. The visual specialist's proposal failed validation. The synchronized standard views showed all four correct readings. The live test requiring custom art failed. |
| 0.12.3 piston | 3 | One generation retry and one accepted visual specialist. The four cues showed 0, 10, 20 and 30 mm. The saved piston face moved through x=90, 186.67, 283.33 and 380. The requested circular piston became a rectangular face and a separate circular tip. |

The two cooling fallbacks motivated local motion bindings. The native checks also exercised cancellation, branch isolation, replay and diagnostics. The simulation-repair specialist was tested with a controlled invalid equation in the offline suite. No general learning or performance advantage is established by these smoke tests.

The 0.12.3 regression reproduces the original tube and fill coordinates. The fill now ends at the tube base of 150 across all four frames. The broker checks for a unique enclosing track before repairing the base. Ambiguous overflowing fills are rejected. This check handles simple rectangles. It does not establish arbitrary SVG path clearance or perceptual quality. Existing saved events remain immutable.

On 0.12.3 the piston turn took 57.28 seconds including startup and retry. Settings reported 3,945 input tokens and 5,680 output tokens across all calls. The specialist accounted for 1,007 input and 521 output tokens. Visual fidelity and latency remain open evaluation criteria.

The 0.12.3 Windows installer SHA-256 was `74CBA81565BA1F0EC657D11D41DFA73B3AE14D3C4B50C979266BAB25C3C6D766`. The installed executable and 21 controller resources matched the build. All 98 original session heads and drafts, 306 messages and 87 event hashes matched the pre-upgrade backup. Eight new test chats were retained. Database integrity and foreign keys passed. The final web checks covered 193 tests, type checking, the production build and Chromium scene smoke testing. Four targeted Windows host tests ran during this step.
