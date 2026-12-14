# Living Scene motion checks

## Installed Windows releases · 14 December 2026

The installed app used the saved GPT-OSS 120B connection with Low reasoning effort. The prompts below summarize three synthetic requests. All requested a visual representation, so these results do not establish how often the model chooses a visual without guidance.

| Scenario | 0.3.4 | 0.3.5 |
| --- | --- | --- |
| Microscope, telescope and periscope as separate objects | Three subjects. A focus switch timed out during the first generation check. Both switches passed on reopen, with 0 overlaps in 218 frames. | The same saved objects survived the upgrade. Both switches passed, with 0 overlaps in 212 frames, including 86 moving frames. |
| Bee carrying pollen between flowers | Three live cues. On replay, actor rectangles overlapped in 8 of 642 actor frames. Including label boxes gave 20 affected frames. | The same saved replay had 0 overlaps in 702 actor frames. The transfer marker appeared in 386 frames. Clicking an actor paused playback, retained a selection and allowed resume. |
| Sundial, pendulum clock and atomic clock | Not run | Fresh live response created three independent subjects. Both switches passed. No overlaps in 335 frames, including 108 moving frames. |

The periscope's width changed from 381 to 1,020 CSS pixels in focus and to 397 when returned to its original secondary slot. The unselected microscope stayed at 381. The clock scene showed the same pattern with the pendulum clock and sundial. This checks a short-term attention effect in two layouts. The solver tests cover decay separately.

The installed probe sampled WebView rectangles on animation frames. It ignored outer opacity at or below 0.01, actor opacity at or below 0.05 and intersections no deeper than half a CSS pixel. The label check included actor boxes and visible actor names and transfer labels. It compared the same saved pollination content in both releases. The first generation check also observed eight overlapping actor frames before restarting the app. The two test databases used for isolated CSV checks were separate from these live chats.

The paired-stage browser regression reverses two participants and keeps a third read-only stage outside the control group. An initial probe saw 15 overlapping frames out of 58. The final run of `npm run test:stage-pair` saw 0 out of 73. When continuous motion would overlap, the renderer fades through a position change. This avoids visible intersection but briefly limits pointer access. Sample counts vary with scheduling. No frame-rate, universal clearance or comprehension claim follows.

## Deterministic 0.3.4 baseline

The regression starts with a saved legacy stage in focus and two prose objects. It switches focus to the first prose object. Both layouts go through the production scene verifier. The three comparisons use the same starting and ending rectangles.

Run `node --experimental-strip-types tests/evaluate-motion.mjs` after `npm ci`. The script samples logical time at 60 intervals per second and includes both endpoints. A sample counts once if any visible rectangles overlap. Edge contact is allowed. The fixed baseline moves directly with ease-in-out over 500 ms. Instant replacement shows only the final frame.

| Viewport | Instant overlap | Fixed overlap | Compiled overlap | Compiled duration | Samples with hidden objects during compiled motion |
| --- | --- | --- | --- | --- | --- |
| 1440 × 900 | 0/1 | 23/31 | 0/34 | 550 ms | 0 |
| 1024 × 768 | 0/1 | 23/31 | 0/34 | 550 ms | 0 |
| 768 × 1024 | 0/1 | 22/31 | 0/34 | 540 ms | 0 |

The 1440 × 900 test also checks the continuous interval between every pair of synchronized keyframes. The compiler intersects the four time intervals during which the opposing rectangle edges would cross. A nonempty intersection means overlap. The test checks the stationary third object and verifies the reduced-motion variant.

The comparison covers outer geometry in a deterministic fixture. It does not measure rendered frame times, internal actor labels, interruption latency, legibility while shrinking, eye tracking, user comprehension or grounding accuracy. Instant replacement has no intermediate states. Other arrangements may require hiding a moving object briefly. A study comparing learning and recovery across conditions still requires actual participants and recorded outcomes.
