# Explanation Director · 0.11.2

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
