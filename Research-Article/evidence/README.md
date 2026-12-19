# Reproducing the Living Scene experiments

For the original paper tables use the archived `reproduce.mjs`. The working repository includes a subsequent 0.6.1 fix. On these same two retained drawings the current validator rejects all 293 label exchanges that passed the archived validator. Keep this regression result separate from the original experiment.

The two input files contain model-generated drawings from separate synthetic engineering questions. The scripts require no API key. They never call a model, open a user profile or send any content externally. Reproduction from snapshots measures the downstream behavior of the supplied implementation. It cannot establish the rate at which a model would generate suitable drawings.

## Running the supplement

Extract the evidence ZIP. From its root, use Node.js 22.19.0 or a compatible newer version. The standalone script bundles the evaluated application functions with Zod 4.6.7. No dependency installation is necessary.

```sh
node reproduce.mjs
```

Compare its JSON output to results.json. The source version is evaluate.mjs. In the repository checkout, use `node --experimental-strip-types Research-Article/evidence/evaluate.mjs` after installing the project dependencies. The archive also includes the four evaluated source modules under source/ for inspection. The bundle uses the exact implementation at packaging time. The source path in the repo tracks subsequent revisions.

## Inputs

- studio-live.json came from “How does a CPU cache miss work? Walk me through the journey of a cache line from main memory to the CPU.”
- rotor-live.json came from “Explain how a quadrature rotary encoder determines direction. Animate a rotating slotted disk and two offset sensors, then show how the signal order tells us which way it turned.”

The live Windows broker checks used temporary databases and the configured DeepSeek connection. The provider revision, sampling seed and model checkpoint were not pinned. These are two retained successful examples. Technical values inside them are model output, not measurements. No participant records are included.

## How to read the results

- Table I uses shared, indexMatches, rotatedMatches and checks. Each comparison uses the incoming layers after excluding departing marks. The preceding draw list is cyclically shifted by one position. The current draw list stays fixed. Errors count unequal incoming layers across 101 samples of each transition. An assertion additionally checks each final frame.
- Table II uses swaps and duplicatesRejected. Exchange rejections equal swaps minus accepted. Every eligible pair has two variants. Counts describe artificial faults, not naturally observed mistakes.
- Table III uses cases, frames and wrong. Missing active-line regions and duplicate-region cases are separate checks. Only arrays of length one through five using values from −2 through 2 were enumerated. See the manuscript for target choices.
- The separate Windows checks reported in Section V are authored_motion_recovers_and_grounds_a_selected_mark and execution_trace_replays_and_grounds_the_exact_iteration in apps/desktop/src-tauri/src/tests.rs. They require the full Windows repository. The portable supplement does not run these native tests.

Keep the original results with the draft. For future studies retain model configuration, unsuccessful attempts, latency and the exact source revision. Obtain appropriate institutional review before recruitment. Avoid publishing names, personal chats, credentials or raw participant logs.
