# Following a change • P2 pilot protocol

For human evaluation, begin with the [researcher field guide](pilot/field-guide.md), [consent template](pilot/consent-form.docx), [participant instructions](pilot/participant-instructions.docx) and [blank assignment sheet](pilot/allocation-template.csv). The [handoff](semantic-scene-human-pilot.md) records the verification and remaining decisions.

## Question

After an interruption, can a viewer predict a hypothetical route's next state and find the actor they were tracking? The primary comparison is retained motion versus retained instant change. The comparison with a replaced panel also changes spatial stability, so it cannot isolate animation alone.

This is a pilot instrument. Synthetic trials verify behavior and scoring. They provide no human evidence of comprehension. Keep this dataset separate from model-generation trials and do not use responses for training.

## Run locally

1. From the repository root use `npm run pilot`. Open `target/interruption-pilot.html` in a browser. Both that file and the researcher page `target/pilot-results.html` are self-contained. The build embeds six invented route pairs validated by DyUI and a trace interval from its cue compiler. No provider, user profile or server is needed during a session.
2. Before recruiting, establish the consent, access and retention procedure appropriate to the study. Use a fresh window per participant, keep zoom and screen size consistent and explain that the paths are fictional. Keep the full pair and response buttons visible. Check whether the participant prefers reduced motion. Avoid giving answers, showing the test script or rehearsing the six items.
3. Assign an unused sequence from a shuffled block of 0–35. To run smaller blocks, randomize the order of six consecutive slots starting at a multiple of six, then rotate the starting task in the next block. The participant selects that sequence and opts in. Slots are assignments, not participant IDs.
4. The participant studies each routing rule, starts the trial and follows the token in B. At the interruption, they read the follow-up and resume. After the paths diverge they predict B's next destination, select the actor B was approaching at interruption and rate ease from 1 to 5. All six memory questions come after the final trial. No answer feedback is shown during the session.
5. The participant can withdraw and clear at any point. Closing or refreshing loses unexported work. A completed session can be exported to one local JSON file. Preserve its original filename for withdrawal. Repeated downloads use the same random receipt until the page is cleared. Clearing the page does not delete previously exported files. Keep consent records separate and exclude response files from Git. File timestamps and timings may be identifying in small samples.
6. Open `target/pilot-results.html` and choose all eligible original exports at once. Review the standard, sensitivity and reduced-motion tabs separately. For a terminal report run `npm run --silent pilot:score -- "path/to/session-a.json" "path/to/session-b.json"` with explicit paths. The output is descriptive JSON. The scorer checks the protocol, schedule, response choices, completion and timing ranges and rejects identical records. It cannot authenticate a person or detect every repeat submission. Use one export per session. Do not pool scripted exports with participant files.

## Manipulation and timing

Every allocation contains each task once and each condition twice. The three-condition order is one of six permutations, repeated in the second half. Six task rotations crossed with those six orders give 36 allocations. This balances condition by task and serial position over a full block. It does not balance all possible sequences or remove practice effects.

Both versions share the cast, initial layout and first handoff. A common 2,800 ms cue stops at 55% of cue time, independently of how far the token has travelled. The follow-up hides the pair, requests attention to B and waits for the viewer. Playback resumes from that point. The second handoff uses a common 2,800 ms decision interval and matched endpoint captions.

| Condition | Change when the paths diverge |
| --- | --- |
| Replace | Recreate the panels, rotate the positions by one slot and present the endpoint immediately |
| Instant | Retain the panels and positions and present the endpoint immediately |
| Motion | Retain the panels and positions and trace the token to the endpoint |

The pilot uses a controlled two-panel diagram so the experimental manipulation does not depend on model output, viewport layout heuristics or network latency. Only the first two handoffs are shown. The third is the prediction target. The rating and delayed recall follow without showing the answer. The full product view and pilot share the route contract. They have different rendering and control surfaces. This is a test of the representation under controlled conditions. A full desktop field study remains separate.

## Measures and analysis

- **Primary** — prediction correctness. Select one of two endpoints using the rule learned before the interruption. Score against B's third destination. Report each participant's mean per condition and the mean of within-participant differences.
- **Secondary** — identity tracking from six actors, delayed recall of B's second destination from two options, response times, and self-rated ease. Chance under uniform guessing is 1/6 for tracking and 1/2 for prediction and recall. Tracking is a post-return selection task. It does not measure pointer accuracy during motion.
- **Timing** — milliseconds from question display to answer, interruption duration, decision exposure, and recall delay from tracking response to recall presentation. First motion is the first sampled nonzero transfer in the animated decision interval, not a measured monitor refresh or model latency. Instantaneous or suppressed motion has no motion onset. Durations include scheduling delays. Recall intervals vary by task and respondent.
- **Quality checks** — examine assignment counts and response distributions. Reduced-motion sessions are separate because the motion arm shows the endpoint. A visibility loss or manual pause flags the trial in `hidden`. Report the standard group and the sensitivity analysis excluding sessions with extra interruptions. Do not silently discard slow or incorrect responses. Nulls indicate no observations. No inference, significance test, effect-size threshold or sample-size claim is built in.

Use pilot observations to check for ceiling effects, ambiguity and timing variance before choosing the sample size and preregistering a confirmatory study. For the next iteration, separate remounting from rearrangement and add unrelated mechanisms, longer recall delays and live pointer tracking.
