# Focus transitions in the 0.3.4 development build

The regression starts with a saved legacy stage in focus and two prose objects. It switches focus to the first prose object. Both layouts go through the production scene verifier. The three comparisons use the same starting and ending rectangles.

Run `node --experimental-strip-types tests/evaluate-motion.mjs` after `npm ci`. The script samples logical time at 60 intervals per second and includes both endpoints. A sample counts once if any visible rectangles overlap. Edge contact is allowed. The fixed baseline moves directly with ease-in-out over 500 ms. Instant replacement shows only the final frame.

| Viewport | Instant overlap | Fixed overlap | Compiled overlap | Compiled duration | Samples with hidden objects during compiled motion |
| --- | --- | --- | --- | --- | --- |
| 1440 × 900 | 0/1 | 23/31 | 0/34 | 550 ms | 0 |
| 1024 × 768 | 0/1 | 23/31 | 0/34 | 550 ms | 0 |
| 768 × 1024 | 0/1 | 22/31 | 0/34 | 540 ms | 0 |

The 1440 × 900 test also checks the continuous interval between every pair of synchronized keyframes. The compiler intersects the four time intervals during which the opposing rectangle edges would cross. A nonempty intersection means overlap. The test checks the stationary third object and verifies the reduced-motion variant.

The comparison covers outer geometry in a deterministic fixture. It does not measure rendered frame times, internal actor labels, interruption latency, legibility while shrinking, eye tracking, user comprehension or grounding accuracy. Instant replacement has no intermediate states. Other arrangements may require hiding a moving object briefly. A study comparing learning and recovery across conditions still requires actual participants and recorded outcomes.
