# Verified cache walkthroughs · Step 31

## Try it

Start a fresh Auto chat with the saved DeepSeek Chat Completions connection. Ask “How does a two-line direct mapped cache starting empty handle block numbers 0, 1, 2, 1? Track cumulative hits and misses.” No visual keyword is required.

The first cue shows an empty cache. Advance one access at a time. On cue 4, block 2 replaces block 0. Select line 0, close the app normally and reopen it. The paused review should show that replacement in both views. Choose **Inspect scene** to resume live inspection. The final access to block 1 is a hit.

| Cue | Request | Line 0 | Line 1 | Result | Hits | Misses |
| --- | --- | --- | --- | --- | ---: | ---: |
| 1 | — | empty | empty | start | 0 | 0 |
| 2 | 0 | 0 | empty | fill | 0 | 1 |
| 3 | 1 | 0 | 1 | fill | 0 | 2 |
| 4 | 2 | 2 | 1 | evict 0 | 0 | 3 |
| 5 | 1 | 2 | 1 | hit | 1 | 3 |

## What the agent controls

The [controller](../services/scene-controller/src/simulation/cache.ts) recognizes a limited set of explicit English questions about one initially empty direct-mapped cache with 1–6 lines and 1–7 decimal block numbers from 0 through 9999. The DeepSeek adapter can request a single design with a packet outline, path curvature, background, hit and miss colors and a choice of stacked columns or trails. Low-contrast colors and degenerate contours have local fallbacks.

The [simulator](../packages/simulation/src/direct-cache.ts) computes each destination as the remainder of the block number divided by the line count. Only a matching resident counts as a hit. Each miss overwrites its destination. The controller independently looks backward for the last access to each line and checks the compiled labels, outcomes and totals. The drawing checks and normal scene commit still apply. The mapping and history use two locally designed layouts with one shared timeline. The model cannot change the input sequence or supply the readings.

The specialized route excludes text-only requests, byte addresses, warm starts, writes and cache policy comparisons. Unrecognized prompts use ordinary generation. No equivalent correctness guarantee has been established for those prompts. The recognizer is a bounded grammar and can miss paraphrases. Flexible scene tools remain available outside this route.

## Regression checks

Run `npm run check`, `npm run test:scene-ui` and `npm run test:stage-pair` from the repository root. [Cache tests](../tests/cache.test.mjs) cover input boundaries, mismatched readings, malformed tool arguments, receipt matching and replay. [Timeline tests](../tests/narration.test.mjs) cover the paused cue, mismatched versions and missing tracks.

## Installed Windows checks

In 0.13.0, two fresh Auto chats used the saved DeepSeek V4.1 Flash Free connection. Each prompt produced two linked views with one HTTP 200 response, zero retries and zero recorded rejections. The table reports runner elapsed time, including work outside the HTTP request. Each row is one observation.

| Empty cache | Blocks | Final lines | Hits / misses | Input / output tokens | Elapsed |
| --- | --- | --- | --- | --- | ---: |
| Two lines | 0, 1, 2, 1 | 2, 1 | 1 / 3 | 1018 / 391 | 10.400 s |
| Three lines | 3, 0, 3, 3, 2 | 3, empty, 2 | 1 / 4 | 1007 / 913 | 15.432 s |

The installed WebView checks read the slot values and cumulative counts at each cue and selected the replacement by keyboard. Restart exposed a discrepancy in 0.13.0. The held selection described cue 4 while review displayed cue 1. Live inspection still recovered cue 4. Version 0.13.1 resolves a paused review selection against node identity, content version and cue bounds without overwriting the separate live checkpoint.

After upgrading to 0.13.1, the saved three-line example reopened on cue 4 in both views. **Inspect scene** preserved that cue. During replay of the replacement, the two views stayed on the same cue across 366 animation-frame samples. The packet moved through 137 distinct horizontal positions over 284 CSS pixels. This measures one transition on this machine. It does not measure frame rate or comprehension.

A fresh Auto chat on 0.13.1 used the question above with “Use a dark violet background and a trail chart for the history.” The installed app displayed the violet background and two cumulative trails and retained all five expected states. The single HTTP 200 call used 1,021 input and 471 output tokens, with zero retries or rejections. The runner took 18.970 s including 9.783 s for the provider request.

The installer check matched the executable after accounting for the NSIS bundle marker and verified 21 packaged controller files. The final SQLite audit preserved all 106 original session heads and drafts, 328 messages and 99 event hashes. Both integrity and foreign key checks passed. Three new synthetic chats remained in history. No other provider or general improvement in visual quality was evaluated by these trials.

## Local release checks

The 0.13.1 x64 NSIS installer used zlib compression. Its SHA-256 was `510FF6831EFADEF0264EFE385CBAFFD80CC8F0036C3FA9F984B2DC0A67C663B1`.

- `npm run check` passed TypeScript, 200 tests and the production web build. An earlier run during native compilation failed one component evaluation. The underlying evaluator reports the same error for evaluation failures and timeouts. All 10 isolated model tests and the subsequent serial check passed with the existing 100 ms deadline. The initial failure remains unexplained.
- The Chromium scene smoke test passed. The paired stage test reported zero collisions and zero drift over 69 sampled frames in its crossing fixture.
- `cargo +stable test --locked -p dyui-scene-store -- --include-ignored` passed all 22 tests including the Node controller round trip.
- `cargo +stable test --locked -p dyui-desktop -- --test-threads=1` passed 53 tests with zero failures. The two opt-in provider tests were ignored by default. The live trials above exercised the installed executable separately.
