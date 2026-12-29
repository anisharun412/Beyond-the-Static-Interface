# Step 33 · How to compare generated explanations

### Inspecting a saved storyboard locally

From the repository root, run `node --experimental-strip-types tests/review-story.mjs target/scene.json` with a single exported Studio object. Additional file arguments are accepted. This command needs Edge and the repository development dependencies. It does not read the profile or call a model. The output directory under `target` contains one label-hidden screenshot at two thirds of each cue. Treat these files as private. Hiding labels does not remove identifying artwork.

The console reports the visible moving parts across 49 samples per cue. Translation spans use each part's local group coordinates. Rotation sums the absolute rendered angle changes. Zoom or pan of the camera group does not contribute to the local span. Shape changes, fades, occlusion and motion embedded in a singleton camera transform require manual review. Equal spans alone do not prove that two parts stay attached. Inspect the time samples and the actual drawing before attributing success to the director.

## Installed Windows 0.15.110 · assemblies and repair

The [trial records](trials-0.15.110.json) come from new Auto chats on the installed executable using the saved DeepSeek V4.1 Flash Free connection. The delegation setting allowed specialists. The recorded runs used the direct route. The two repaired designs below are known subjects with a compact fallback. They test recovery and cannot establish transfer to unfamiliar objects.

| Trial | Time to scene or text | Calls | Observed result |
|---|---:|---:|---|
| Compass | 46.40 s | 2 | Path rejected, compact repair played three cues |
| Printer | 39.41 s | 2 | Contact rejected, compact repair played three cues |
| Optical stage | 47.06 s | 3 | Text after contact and two composition rejections |
| LVDT | 69.91 s | 3 | Text after illustration and two contact rejections |
| LVDT repeat | 48.16 s | 2 | Four cues after one composition rejection |
| Optical stage repeat | 79.05 s | 3 | Four cues after contact and composition rejections |

Four of six trials played a scene. Zero succeeded on their first provider call. Each repeat was a new chat on the same build after a text result. This selection of repeats does not estimate a general success rate. All 15 provider requests returned HTTP 200. The categories identify local rejections, without retaining the raw provider responses.

In the LVDT repeat the probe and core each travelled 21.79 units horizontally. The stationary winding looks like a featureless block. The scene does not distinguish the secondary windings or show the changing output. In the optical repeat all four mounted parts shared the same stored displacement, from zero to four and then to eight. The gap narrowed continuously from 14 to 10 to 6 drawing units. The detached guide pillar and pointed objective weaken the illustration. The captions describe motion but do not explain how focus is determined. All four saved scene replies matched their ordered captions.

In Edge replay the needle and its red tip each accumulated 106° of angular travel in the close-up. The fixed bearing and twelve ticks stayed still. The scale lacks cardinal letters, and the narration omits the magnetic field that explains the alignment. A correct motion track alone cannot verify a causal explanation.

The armature and pin shared a 30-unit stroke. Across the saved impact samples the gap went from 16.5 to zero, held at zero for three samples and reopened to 30. The round mark began appearing on the second contact sample. Voice startup was reported at 509 ms. The saved assistant messages matched the ordered captions on both scenes. The label-hidden printer view makes the strike visible, but the coil looks like a rectangular outline. This inspection is not a recognition study or a measurement of word-level synchronization.

TypeScript, 428 tests, film playback and the Windows x64 release build passed. The scene UI check timed out waiting for the deferred question fixture on its first run and passed unchanged on rerun. The added LVDT question uses qualitative scoring. The 20 evaluation tests passed separately. Installer SHA-256 was `3AD18918B62593B0C831315A4D06A16E42638B41DF55FBAE18A7720607DFC9C3`. After the in-place upgrade from 0.15.109, the installed executable matched with the NSIS marker accounted for, all 21 controller files matched, and the original session heads and drafts (546), messages (1547) and event hashes (543) were intact.

## Installed Windows 0.15.109 · reference roles

The [three live trials](trials-0.15.109.json) produced one optical scene in 45.93 s after two calls. Four mounted parts shared the vertical stroke. The last shot held 22 units below rest with a 10-unit gap to the specimen. The section still repeated the descent because only the final caption named the target. The compass received three identity rejections. The printer received two composition rejections and one contact rejection. Both returned text. The records identify categories, not the raw rejected drawings.

## Installed Windows 0.15.108 · two compass failures

All [four DeepSeek trials](trials-0.15.108.json) are retained, including the failed repeat. The optical explanation appeared in 45.10 s after two calls. The collar and cell moved together and the nearest measured specimen gap was 8.01 drawing units. The model split the approach into a section and a close shot, repeating the descent and returning to rest. This result did not demonstrate a held focus position.

The printer appeared in 39.95 s after one call. Its round dot appeared only after contact, and the pin and armature shared a 31-unit translation. The narration called the armature a lever on a pivot and implied the pin started against the ribbon. The geometry instead showed an initial gap and linear travel. Both compass attempts fell back to text after three calls each, ending in motion rejections. The bounded records do not identify the precise rejected geometry. These failures motivated separating reference and pointer roles and adding explicit, still opening shots to the authoring guidance.

## Installed Windows 0.15.107 · movement audit

The [three Auto trials](trials-0.15.107.json) used the saved DeepSeek V4.1 Flash Free connection without specialists. All reached four cues. The results below include a separate Edge replay with labels hidden and 49 samples per cue.

| Prompt | Calls | Time to scene | Observations |
| --- | ---: | ---: | --- |
| Optical inspection stage | 3 | 80.53 s | Two shots moved the lens cell, objective, collar and bridge vertically by 21.99 units while the specimen stayed still. The lens overlapped the specimen. |
| Magnetic compass | 2 | 48.30 s | The needle and north and south details rotated together through 360 degrees. The scale stayed fixed but appeared elliptical and lacked readable ticks. This is a rotation example, not a heading measurement. |
| Dot matrix printer | 2 | 41.73 s | The pin and armature moved together. The ink mark was round. Voice start took 502 ms during replay. The spring moved as a rigid block. |

For the optical trial the saved contours already overlapped by 2 drawing units at rest. Peak overlap was 23.99 units. Running the 0.15.108 travel planner on the same contours and two captions produced a starting gap of 14.25 and a final gap of 6.25 before subtracting stroke allowances. This is a local regression check, separate from a fresh provider response. Existing saved scenes retain their original geometry.

## Installed Windows 0.15.106 · supported impact

The [saved DeepSeek trial](trials-0.15.106.json) used the same printer prompt in a new Auto chat. The first proposal failed schema validation. The second produced eight parts in three shots after 41.00 s. The player visited all three shots and recorded a 438 ms voice start on replay. Only the close shot had measured component motion.

In the saved front view, pin-to-ribbon clearance went from 8.48 drawing units to zero, held through samples 7–9 of 12 and returned to 8.48. The ribbon-to-paper gap rounded to zero throughout. The dot was invisible through sample 7, half visible at sample 8 and opaque at sample 9. The end frame showed a rectangular mark and the armature remained stationary even though the cutaway narration described it driving the pin. The first caption also suggested carriage motion that was absent. These remain visual and semantic limitations.

TypeScript, 421 tests, the film and scene browser checks and the Windows release build passed in sequence. Earlier concurrent builds of 0.15.104 and 0.15.105 coincided with guest evaluation timeouts. Both suites passed on rerun without changing deadlines. The Windows metrics test also passed. A full Windows release audit is still pending.

All three installers were checked against the packaged executable and 21 controller files. The final comparison against the pre-0.15.104 backup retained all 531 original session ids with their heads and drafts, 1,506 messages and 532 event hashes. Database integrity and foreign keys passed. Five synthetic chats were added, with the last trial active. The original sessions remain available. The 0.15.106 installer SHA-256 is `F675DF9EF4B1D1EF0D5098199BADC4681769BC0E66A77A04E51CF2A8440EFB31`.

## Installed Windows 0.15.105 · print pin retest

The [printer trial](trials-0.15.105.json) reached a scene in 37.46 s on one call. The player visited five cues and the first voice start took 362 ms during replay. In the saved close shot the gap started at 8 drawing units, reached zero at samples 7–9 and returned to 8. The printed mark stayed hidden until the subsequent profile. The ribbon ended at x=388 and the paper started at x=410, leaving a second gap. The profile showed a moving armature and pin with the ribbon hidden. This exposed the need for a named support and framing the effect during the strike.

## Installed Windows 0.15.104 · camera tracking and impact

The [three Auto trials](trials-0.15.104.json) used DeepSeek V4.1 Flash Free. No specialist ran. Each played five cues. Times run from submission to the visible scene.

| Prompt | Calls | Seconds | Observation |
| --- | ---: | ---: | --- |
| Eccentric cam | 1 | 27.09 | Voice start measured at 477 ms during playback. The disk remained against the follower. |
| Reciprocating saw | 2 | 38.03 | One schema rejection. The blade, clamp and rod moved together. |
| Dot matrix printer | 3 | 56.80 | Two contact rejections. The accepted scene showed the dot too soon and overshot the ribbon outside the close shot. |

In a separate Edge replay of the two saved rotary scenes, each passed 97 contact and attachment samples. Their measured strokes were 24 and 64 drawing units respectively. Playback success alone missed the printer defect. In the saved tracks, the pin had a gap of 3 units and moved by 14.2 units during adjacent shots. The housing had also taken on an unrelated iris shape. This motivated the linked stroke, delayed effect and leaf checks in 0.15.105. The trial also illustrates a remaining narration risk. An unsupported pin-row count in the introduction passed review.

## Installed Windows 0.15.103 · rotary and optical retest

The [four Auto trials](trials-0.15.103.json) used the saved DeepSeek V4.1 Flash Free connection. All four routed through the director without a specialist. These are repeated development prompts. They measure delivery on these examples only.

| Fresh chat | Provider calls | Time to visible scene | Observed result |
| --- | ---: | ---: | --- |
| Scotch yoke | 1 | 30.48 s | Five cues, sliding pin, blade seated on the rod |
| Eccentric cam | 3 | No scene | Three path rejections, text after 46.34 s |
| Optical encoder | 1 | 46.98 s | Four cues, fixed sensor and attached index |
| Eccentric cam, fresh retry | 2 | 55.77 s | One schema rejection, then five cues and a spoken replay start |

The installed player passed pause, seek and resume checks on all three delivered scenes. Their saved assistant messages matched the captions. At all five stops on each mechanical scene the rendered contact and both rod joints passed the SVG fill probes. The yoke moved 48 scene units horizontally while the pin slid vertically. The cam lifted the follower by 24 units while the tangent point moved sideways.

For a separate Edge replay, the local test substituted the three saved Studio records for the fixtures in [film-ui](../tests/film-ui.mjs). Across 97 positions per mechanism, both the contact probe and the attachment probe passed every time. Displacing the shoe or working head broke the corresponding check. Across 181 samples of the encoder close-up the fixed reader saw 20 transitions through ten illustrative slots. The index radius and reader position stayed within 0.04 units of their starting values.

The cam showed a solid stepped housing and the yoke used open linework. Both still use the same five-cue framing. The blade looks stylized and the cam narration assumes a return spring that is outside the drawing. This geometric check cannot establish force closure, real-world clearances or unaided recognition. Rejected artwork is excluded from telemetry, so the specific cause of the first cam failure is unresolved.

Type checking, all 416 Node tests, Edge film checks, Chromium scene smoke and the Windows release build passed. The installer used local NSIS zlib compression. The installed binary matched after accounting for Tauri's bundle marker and all 21 controller files matched. Both upgrades preserved the active session before testing. After seven synthetic chats across both builds, the original 524 session heads and drafts, 1,488 messages and 528 event hashes matched the pre-upgrade backup. SQLite integrity and foreign key checks passed. The native Rust suite was not rerun.

## Installed Windows 0.15.102 · first rotary trials

All three [installed trials](trials-0.15.102.json) ran as fresh Auto chats through the saved DeepSeek V4.1 Flash Free connection. Both new rotary questions exhausted three attempts with two schema rejections and a path rejection. Neither produced a scene. The provider returned HTTP 200 each time. The trial record contains rejection categories, so the exact rejected values remain unknown. The next version describes material colors explicitly and requests small polygons as coordinate pairs.

The optical encoder produced a scene after two calls (61.45 s). Playback visited all four cues. Manual inspection failed the result. The close-up was edge-on, there was no distinct index, and the last rotation included the fixed sensor. The saved reply agreed with the captions but contradicted the motion. The follow-up test exercises this incorrect grouping and requires the sensor to stay outside it.

## Installed Windows 0.15.101 · final contact and motion retest

Three fresh Auto chats used the saved DeepSeek V4.1 Flash Free connection. The [trial records](trials-0.15.101.json) show 14,894 input tokens, 10,049 output tokens and seven successful HTTP requests. All turns followed the direct director path without specialist delegation. Playback visited every cue. Pause, seek and resume passed, and each saved assistant reply matched its caption sequence. Only the speaker was tested with local speech enabled. Voice startup measures the start event, with no judgment of pronunciation or synchronization by a listener.

| Subject | First scene | Calls | Inspection |
|---|---:|---:|---|
| Speaker | 36.01 s | 1 | Four cues. Voice started in 433 ms. The winding, cone and dust cap had identical horizontal displacement at all 13 motion samples in each of the last two shots. The controller fitted the connecting strip. A separately authored former is covered by a regression test. |
| Iris | 71.82 s | 4 | Five cues after two composition rejections and one tool argument retry. Seven blade seams were visible. The opening had 35 distinct areas and never increased over 61 samples from 40% through the end of the close-up. |
| Gasket | 36.55 s | 2 | Four cues after a schema repair. Both rendered contacts and the compression check passed. Thickness fell from 45 to 33.3 drawing units and held. The minimum clearance at each face was zero at all 201 sampled positions on the saved paths. |

The same three prompts used eight, six, five and seven calls respectively on 0.15.98 through 0.15.101. First-call deliveries were zero, one, one and one. These are repeated development examples. The results do not demonstrate reliable first-call delivery on unfamiliar subjects. The speaker remains a schematic, with a stationary pole drawn behind the moving strip. The iris uses interpolated leaves. Neither is a verified physical model. Recognition without labels and explanations of previously unseen devices still require independent evaluation before release.

The final release build produced the Windows x64 NSIS installer with SHA-256 `EFDD448AE000BB81A908768C7EAB33B6F8E6E7A2B72B96D780549D63F2B7CC13`. Each upgrade checked the installed application and 21 controller files against the build. After nine synthetic chats the database retained all 515 original session IDs with their heads and drafts, 1,461 original messages and 519 original event hashes. Integrity and foreign key checks passed. The final gasket chat was left active.

The first full test run during compilation hit three component execution budget failures. Running `npm test` after packaging passed all 411 tests with unchanged budgets. Type checking, film and Chromium scene checks passed. Native Rust tests were not rerun during this change.

## Installed Windows 0.15.100 · motion and recognition

The [second set of trials](trials-0.15.100.json) used five calls for the same three questions. The speaker took one call (46.69 s to first scene) and voice started in 498 ms. The iris needed a composition repair (48.60 s) and the gasket needed a path repair (56.49 s). Playback and pause, seek and resume passed for all three. All three stored answers matched the captions. Generation times here include local load from other work and should not be treated as benchmark timings.

The speaker close-up now included the authored former, cone, winding and dust cap. Those four parts moved horizontally together. In the final shot the coil and cone moved vertically and the other two stopped. The presence of an authored former had disabled the shared-axis rule. The follow-up regression includes both this case and an automatically fitted former.

Seven iris seams were visible after the paint order change. Across 61 samples of the latter part of the close-up the central opening decreased monotonically with 35 distinct areas. The provider called the blade assembly “Iris housing”. The subsequent fix uses the blade geometry to disambiguate the label. The gasket again passed independent contact checks in the installed app, with zero residual over 201 samples on the saved paths and thickness decreasing from 45 to 33.3 drawing units.

## Installed Windows 0.15.99 · fitting the flexible layer

The same three prompts in new Auto chats used DeepSeek V4.1 Flash Free via the direct director. The [trial records](trials-0.15.99.json) show six provider calls. Each explanation visited all four cues, passed pause, seek and resume, and stored a reply identical to its captions. Only the gasket passed on the first call.

| Subject | First scene | Calls | Inspection |
|---|---:|---:|---|
| Gasket | 43.27 s | 1 | Both rigid faces hatched. The gasket thinned and held its final shape. Local speech started in 270 ms. |
| Loudspeaker | 85.84 s | 3 | Rejected path and composition. The accepted cone and coil shared displacement, but a gap remained, the coil was cropped, and the vibration axis changed between shots. |
| Iris | 40.38 s | 2 | Rejected composition. The hole narrowed, but fill obscured the seven individual seams. The lever remained static while the caption implied motion. |

In the 0.15.98 illustration the upper support penetrated by 9.79 drawing units and the lower support missed by 45. Fitting the original curved outlines reduced the largest absolute residual to 0.00436 over 201 evenly spaced interpolation samples. A separate Chromium test samples 25 positions and detects an intentional 45-unit displacement.

For the fresh 0.15.99 gasket the installed WebView independently measured both opposing surfaces at all four settled cues within 0.35 units. Recomputing the two minimum clearances on the saved contours at 201 samples returned zero throughout the change from 45 to 33.3 units of thickness. The support rims touch the gasket. The middle is recessed. This illustrates contact and compression, with no measurement of contact area, stress or leak rate.

The upgrade retained the active chat, 515 original session IDs with their heads and drafts, 1,461 message rows and 519 event hashes. SQLite integrity and foreign keys passed. The [recorded defects](explanation-director.md) informed the follow-up build.

## Installed Windows 0.15.98 · changing projections

Three fresh Auto chats used the saved DeepSeek V4.1 Flash Free connection. The [trial records](trials-0.15.98.json) show eight provider calls, 20,960 input tokens and 10,757 output tokens. Each turn used the direct director route with no specialist. None passed on the first proposal. All three ultimately displayed one illustration, visited all four cues during replay and passed pause, seek and resume. The saved replies matched the captions. No broad reliability claim follows from these three trials.

| Subject | First scene | Calls | Peak zoom | Observed result |
|---|---:|---:|---:|---|
| Iris | 66.95 s | 3 | 1.61× | Front, side profile, closing action and outcome. Seven leaves remained visible in the close-up. Local voice started in 425 ms. |
| Gasket | 71.96 s | 3 | 1.25× | Section exposed two internal parts. The gasket changed shape. Contact with both faces failed inspection. |
| Loudspeaker | 47.15 s | 2 | 2.64× | Section exposed three parts. Cone and coil moved on the horizontal axis during the close-up and profile. |

Replaying the saved iris data separately with the shared sampler produced 35 distinct opening areas over 61 samples from 40% to 100% of the close-up. The seven inner vertices enclosed a nonincreasing area. The opening fraction was absent from the spoken script. This measures drawing geometry only.

In the gasket close-up the rubber ended at y = 123 and the opposing flange started at y = 168 in illustration coordinates. A shared translation and the camera cannot close this gap. The claim of contact was incorrect. The general storyboard path needs contour constraints between named supports before it can certify such a claim. The gasket example is unsuitable as evidence of engineering accuracy.

The iris probe exited with a cleanup warning after recording successful playback. It counted one extra temporary worker directory while the Windows suite was active. A subsequent directory check found zero, as did both isolated runs. The first warning cannot be attributed to a particular process from the count alone.

Verification included TypeScript checking, 406 automated checks, the film and Chromium scene tests, and the Windows desktop suite with 57 passes and two opt-in live tests ignored. The live results above came from the installed executable. The NSIS executable and 21 controller files matched the build. Across the three upgrades, all 505 original session IDs, heads and drafts, 1,434 original messages and 510 event hashes remained present. SQLite integrity and foreign keys passed. Ten additional test sessions remain, including the unconfirmed start on 0.15.97.

## Installed Windows 0.15.97 · material and mechanism review

The [installed runs](trials-0.15.97.json) include an unconfirmed start. One gasket request stopped with the native wait-for-settlement message before provider telemetry became available. A fresh attempt completed. The following timings cover the three completed runs only.

| Question | First scene | Calls | Evidence from the installed app |
|---|---:|---:|---|
| Loudspeaker | 51.16 s | 3 | Seven solid parts. Coil, cone and cap translations matched at all 13 samples in each of three moving shots. Local speech began in 414 ms. |
| Camera iris | 46.26 s | 2 | A separate side profile preceded a 2.48× close-up. Seven leaf contours formed the aperture. |
| Gasket | 38.90 s | 1 | A section exposed one part. The gasket changed geometry in the close-up. The flange tracks only changed opacity despite the caption saying the flanges moved. |

All three replays visited four cues and the saved captions matched their chat replies. The iris caption exposed the internal opening fraction 0.22. A dissolve between the side profile and the narrowed aperture obscured the closing action. The next iteration separates the return to the front projection from the change of shape. A path formatting difference can also affect earlier within-shot motion counts, so future runs compare normalized path tokens.

## Installed Windows 0.15.96 · first storyboard trials

The [three Auto trials](trials-0.15.96.json) used the saved DeepSeek V4.1 Flash Free connection. Each produced a four-shot illustration and matching saved captions. The loudspeaker took one call, the iris and gasket two each. Time to first scene was 39.69 s, 54.32 s and 66.67 s respectively. All twelve shots were observed playing. Local speech started in 463 ms on the speaker trial.

Frame review found hollow contours when the author supplied stroke widths. The speaker's last shot rotated the cone during a description of reciprocating motion. The iris drawing used nested ovals where the caption described blades. The gasket caption incorrectly attributed tightening a bolt to fluid pressure. A matching transcript does not establish factual accuracy. These observations motivated the next rendering and motion changes.

The installed probe measures camera samples in the parent transform and counts local motion by comparing path geometry and child transforms within a cue. Reveals count previously transparent parts that become visible in a section. A redraw can include a different projection. From 0.15.97, a separate count excludes profile shots. These checks establish changes in the SVG. They cannot prove zero occlusion, mechanical accuracy or comprehension.

## Installed Windows 0.15.95 · targeted retest

All [three Auto trials](trials-0.15.95.json) used the saved DeepSeek V4.1 Flash Free connection. The direct route used five requests with 13,244 reported input tokens and 6,012 output tokens. Each scene had three proposed scenery layers and one live view. In each first replay cue the shared camera, signal travel in world coordinates and independent part movement were detected. Playback passed pause, seek and resume. Ten transfers matched their displayed captions, and the saved replies matched their step text.

| Question | First scene | Calls | Installed observation |
|---|---:|---:|---|
| Motor speed feedback | 65.40 s | 2 | Malformed arguments required a retry. Both motor and encoder rotated during the torque transfer. Local speech began in 322 ms. |
| Knock sensor | 34.55 s | 1 | The piezoelectric disc moved under impact and the explanation connected flexure to charge separation. |
| Guitar pedal | 70.68 s | 2 | An identity retry preceded a successful clipping view and a moving speaker cone. |

The motor trial used a torque payload. It demonstrates simultaneous movement, not a measurement of phase locking. A deterministic shaft test verifies equal angular samples for an explicit direct drive. The guitar narration imprecisely suggested that the pickup itself was shaken. The relevant motion is the vibrating string changing magnetic flux through the pickup coil. Counting correct endpoints does not validate this explanation. Repeated device layouts, weak subject recognition, first-call errors and long waits remain open before Step 34.

The three builds combined added 13 synthetic chats and used 23 requests. Comparing with the backup before 0.15.93 found all 492 original session heads and drafts, 1,395 messages and 497 event hashes unchanged. SQLite integrity and foreign keys passed. Tests left the final synthetic chat selected. The last installer and 21 controller files were checked against the local build. TypeScript, 401 automated tests, the Chromium film suite and scene smoke test passed. This was a targeted upgrade test, without a fresh Windows image or new Rust test run.

## Installed Windows 0.15.94 · focal mechanisms

The [matched repeat](trials-0.15.94.json) produced five playable scenes in nine calls. All five showed camera movement and local detail in the first cue, with three vector setting layers each. All 16 delivery captions matched the rendered transfers and the five saved answers matched their steps. The motor took 25.42 seconds on one call. Guitar took 43.22 seconds with an illustration retry, knock sensing 38.36 seconds with a causality retry, mesh 42.16 seconds with a path retry and microphone 42.21 seconds with a motion retry. The provider reported 26,268 input and 13,659 output tokens. Local speech started in 232 ms for motor feedback.

The enlarged motor and piezo disc were visible on opposite sides of their respective canvases. The pedal view showed a custom pickup, pedal and amplifier and explained clipping. Sampling and quantization were distinguished. The MCU caption explained correcting the error. First-call acceptance fell from three of five to one of five even though total calls stayed at nine. A single trial per prompt cannot establish a trend.

Track inspection exposed two misses that a general motion score would conceal. The encoder flashed while its caption mentioned a moving disc. The piezoelectric disc stayed still while another device moved. These were retained in the measurements and reproduced in the next revision.

## Installed Windows 0.15.93 · first camera trials

All [five fresh Auto questions](trials-0.15.93.json) produced playable scenes in nine requests. The motor, guitar and microphone examples took one call each. The knock sensor needed two path repairs. Mesh routing retried for malformed arguments and a motion field. The five scenes showed three scenery layers each. The first replay cue of each showed a common moving transform on all actor bases and the active lane, separate from the moving signal and local parts. All 18 transfers matched the displayed captions. Local speech started in 137 ms on the motor scene.

The guitar drawing substituted a microphone for a pickup. The motor scene labelled its microcontroller MCU and ended with a revised output without explaining the comparison. The settings often consisted of wavy bands behind equal-size outlined shapes. This prompted the narrower construction suggestions, explicit pickup check, shared controller vocabulary and focal composition in 0.15.94.

## Installed Windows 0.15.92 · direction and first-call acceptance

The [five Auto trials](trials-0.15.92.json) used DeepSeek V4.1 Flash Free through the installed app. All used the direct path with no specialist request. The run consumed eight calls with 18,149 reported input tokens and 10,934 output tokens.

| Task | First scene | Calls | Retry reason | Observed behavior |
|---|---:|---:|---|---|
| Speed feedback | 29.57 s | 2 | Payload | Rotor and encoder turned together. The final caption explained the speed error and drive correction. |
| Parking sensor | 33.22 s | 1 | None | Transmit and echo markers illustrated the interval. The device chain began at the receiver and ended at the display. |
| Microphone | 15.33 s | 1 | None | The diaphragm moved and the trace showed discrete levels. The preamp symbol pointed against the signal direction. |
| Weather | 19.37 s | 2 | Payload | Two probes fed a common processor. The explanation connected vapor pressure to saturation without inventing readings. |
| Mesh outage | 33.09 s | 2 | Schema | The signal took a detour. Much of the device motion remained symbolic. |

All 16 visible transfers matched their captions. Saved step text matched all five replies. All five showed internal motion, paused, sought and resumed with a single view and a viewport-sized background. Local narration started in 376 ms on the motor scene. This check measures startup, not word-level synchronization. Each example retained a moving transfer marker. No camera motion was detected. The similar line art, shared device layout and reversed amplifier symbol remain reasons to test recognizability and direction separately from route matching. The illustrative traces are locally calculated and are not sampled physical measurements.

Across 0.15.88–0.15.92 the same five prompts took 41 calls for 25 scenes. First-call counts were 2, 4, 2, 1 and 2 respectively. With one observation per prompt and build, there is no established gain in first-call reliability. Keep Step 34 pending. Next compare different compositions of the same unseen mechanism, score object silhouettes without labels and check each working part against the direction and timing of the event it represents.

The release build, type check, 394 JavaScript tests and Chromium scene and film checks passed. After installation, the executable matched the expected NSIS marker adjustment and all 21 controller files matched the release. The original 467 session heads and drafts, 1,320 messages and 472 event hashes survived the five upgrades. SQLite integrity and foreign keys passed. The five batches added 25 test conversations and left the final trial active.

## Installed Windows 0.15.91 · qualitative measurements

The [five trials](trials-0.15.91.json) used nine calls. Only mesh routing succeeded on the first attempt. The remaining trials each retried once for actor fields, a path, an outline or tool arguments. First scenes took 29.66–54.19 seconds. All 17 handoffs matched their captions. In the weather example the unsupported numeric values were gone. Speech started in 386 ms on that trial.

Manual review caught a sentence attributing quantization to sampling. The speed controller also counted pulses without explaining how to correct the drive. Both are covered in 0.15.92. The trial files retain categories and counts, so they cannot identify every malformed field or establish how often local presentation normalization would have prevented a retry.

## Installed Windows 0.15.90 · checking the destination

All [five trials](trials-0.15.90.json) delivered a scene in eight calls. Two succeeded on the first call. The other three required one repair each for a payload, actor fields or illustration. All 17 displayed transfers matched their caption routes. The microphone was recognizable as a capsule in the screenshot. Its sampling illustration and the echo timing view both appeared. The ultrasonic question now ended at Display and explained the round trip. Local speech started in 364 ms on that question.

The weather scene included three unsolicited readings. The question supplied no values. Treat this as a content failure even though its graph and playback passed. The 0.15.91 regression uses those exact values and checks that unsupported measurements are absent from the final readouts and narration.

## Installed Windows 0.15.89 · signal views

The [second set of five trials](trials-0.15.89.json) produced five scenes in six calls. Only the weather question needed repair, for an outline. The microphone question produced a full-width animated signal with a quantized overlay. The trace is a calculated illustration. The caption explained sampling and quantization. The full-screen background checks passed and all 19 rendered transfers matched their corresponding captions. Local speech started in 434 ms on the microphone task.

**The parking-sensor answer failed the destination check during manual review.** The final measurement went back to the timer. The controller had verified the internal graph, but had missed the phrase “on a display.” An unsolicited carrier frequency and the absence of a round-trip explanation also weakened this response. Both this scene and the earlier imperfect one are retained in the trial counts. A route match establishes only that the rendering agrees with the proposed explanation.

Version 0.15.90 adds a check for an explicitly requested final readout, removes leading unsolicited frequency qualifiers in the ultrasonic distance case, and supports an initial reflected leg in the timing view. The new regression fixture rejects delivery to the wrong terminal device while preserving legitimate returns.

## Installed Windows 0.15.88 · independent motion

The [five installed trials](trials-0.15.88.json) used fresh Auto chats with the saved DeepSeek V4.1 Flash Free connection. The agent chose one view each time. A single Studio background matched the viewport in all five checks. The waveform and echo comparison views in 0.15.89 were added after this run.

| Prompt | First scene | Calls | Rejections |
|---|---:|---:|---|
| Motor feedback | 31.02 s | 1 | None |
| Audio digitization | 51.50 s | 3 | Two transfer fields |
| Dew point | 41.60 s | 2 | Path |
| Ultrasonic parking sensor | 45.27 s | 3 | Actor fields and identity |
| Mesh outage | 19.77 s | 1 | None |

All 19 handoffs matched the visible endpoints and payloads. The five players passed pause, seek and resume checks. The internal motion sample detected changes in the first cue of every scene. The motor example began local narration in 581 ms. The detector now includes driven layers and opacity changes. The articulated count refers to distinct objects with animated detail in a cue. Older versions counted only named moving parts.

Inspecting the stored tracks showed coordinated rotation of the motor and encoder, displacement of the microphone diaphragm, and intensity changes in the microcontroller. The temperature and humidity example now mentioned vapor pressure. However, the motor and microphone examples used similar framing, the echo explanation omitted why round-trip time must be halved, and its comparator claimed to exclude all false echoes. The next revision added signal studies, narrowed absolute claims and allowed slightly longer labels and effects. The recorded error categories cannot establish that length caused the two transfer rejections.

## Installed Windows 0.15.87 · feedback and repair

The new prompt asks for a control action, a physical change, a measurement and its return to the same controller. The verifier checks named roles and ordering where recognized. A missing optional fill flag now defaults to a stroke. Filled subpaths must each close. Settings distinguishes motion, outline and path failures, and the repair instructions no longer suggest a field removed from the live schema.

The [three targeted retests](trials-0.15.87.json) used the same installed Auto chat workflow and saved DeepSeek V4.1 Flash Free connection. All three delivered, one on the first call. These were selected for diagnosis. The other five questions were last tested on 0.15.86.

| Question | First scene | Calls | Extra layers | Observed result |
|---|---:|---:|---:|---|
| Motor feedback | 52.33 s | 2 | 6 | One outline rejection. The controller drove the motor through a driver. Shaft rotation reached the encoder and its reading returned to the controller. |
| Dew point | 37.98 s | 1 | 6 | Temperature and relative humidity arrived separately before the estimate reached the display. |
| Backup router | 41.38 s | 2 | 8 | One causal rejection. The packet detoured through the main and backup routers. The unavailable direct link stayed down. |

The three scenes contained 10 handoffs and 20 extra illustration layers. All 10 route sentences matched rendered endpoints and payloads. Stored assistant replies matched each scene's ordered steps. Playback checks passed, including pause, seek, resume and motion of both the payload and a component detail. The motor scene started a local spoken replay in 534 ms. This measures startup only.

The motor capture showed a readable loop. The motor and encoder remain abstract without their labels. The agent described an edge count per tick without establishing which component performs the counting. The dew point result still omits the calculation. These are qualitative explanations. No participant study or independent physics evaluation was performed. First-call reliability, semantic detail and object recognition remain Step 33 work.

The Windows x64 NSIS installer used zlib compression. SHA-256 was `66A8C4CCF4310FA41C82B28062E348E51AC9A7ABE3F57B28A163A783DD842B29`. Installed bytes matched the release with the expected NSIS bundle marker. All 21 packaged controller files matched. Read-only comparisons before and after the upgrade checked 464 session heads and drafts, 1,311 messages and 469 event hashes. The active session was restored. SQLite integrity and foreign-key checks passed.

Across all three builds, 18 new test chats used 40 provider calls. At the end, all 449 original session heads and drafts, 1,271 messages and 459 event hashes from the 0.15.84 backup were still present. The test chats remain in local history with the last trial selected. No API key, raw tool arguments or private conversations appear in the trial files.

TypeScript, 386 automated JavaScript tests, the Edge scene smoke test and the film check with 43 route samples passed. The release build passed with a Vite bundle size warning. After disk space became available the native suite completed with 56 passed and zero failures. Its two opt-in live tests stayed ignored by default. The installed trials above exercised the saved provider separately.

Reproduce the offline checks on Windows from the repository root with the installed project dependencies.

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run test:scene-ui
npm.cmd run test:film
cargo +stable test --locked -p dyui-desktop -- --test-threads=1
node tools/evaluation/src/score.mjs docs/trials-0.15.87.json
```

## Installed Windows 0.15.85 and 0.15.86 · diagnosing failed proposals

Fresh Auto chats used the saved DeepSeek V4.1 Flash Free connection. Each row is one prompt on an installed build. A first-call success requires a scene after just one provider call. A text fallback counts as a missed scene. Retry counts include provider calls that returned HTTP 200 with unusable arguments. A rejected drawing triggers another proposal within the existing budget. The recordings distinguish these cases.

The [first seven trials](trials-0.15.85.json) requested explicit dependencies and operations from the model. Only the mesh, impact and subscriber questions produced scenes. None succeeded on the first call. There were 21 calls and 16 drawing rejections. Two automatic retries were attributed to unreadable arguments. Weather, servo, digitization and pedal ended in text.

In [0.15.86](trials-0.15.86.json) the compiler resolved dependencies itself. Six of the same seven prompts yielded scenes, four on the first call. Including a backup routing question, the total was seven scenes in eight trials, 14 calls and six drawing rejections. These are small sequential samples. Model variation, server load and concurrent changes to drawing size recovery prevent attribution to a single change.

| 0.15.86 question | First scene | Calls | Extra layers | Result |
|---|---:|---:|---:|---|
| Dew point | 39.30 s | 2 | 9 | Two sensors fed one processor before it sent the result to the display. One payload rejection. |
| Motor feedback | — | 3 | — | Text after two illustration errors and one causal rejection. |
| Mesh outage | 33.63 s | 1 | 7 | Two working relays. Local speech started in 308 ms. |
| Guitar pedal | 34.87 s | 1 | 7 | Pickup, pedal, amplifier and speaker. |
| Audio storage | 32.68 s | 1 | 8 | ADC, sample buffer and memory. |
| Piezoelectric impact | 35.57 s | 1 | 10 | Charge, voltage and an interrupt edge. |
| Publisher and subscribers | 50.18 s | 2 | 3 | One automatic argument retry. Both subscribers received a copy. |
| Backup router | 44.50 s | 3 | 6 | Illustration and causal rejections preceded a working detour. |

All seven delivered scenes passed the pause, seek, resume and moving-payload checks. All 21 route sentences matched the displayed paths and payloads. All seven stored replies matched their ordered Studio steps in read-only SQLite checks. The five single deliveries passed continuity. The subscriber scene had a moving part but no motion was detected in the initial detail sample. Layer counts measure extra path marks shared across frames. They cannot establish recognizability or aesthetic quality.

In the weather capture the two incoming lanes were clear, but the title called the processor a mixer and the captions did not explain the dew point calculation. The mesh payload changed its wording on the final hop. Agreement between a saved caption and the rendered scene cannot establish scientific accuracy or equivalent meaning across paraphrases.

## Installed Windows 0.15.84 · delivery, branching and playback

The [six live trials](trials-0.15.84.json) used DeepSeek V4.1 Flash Free in fresh Auto chats. All six scenes played and passed seek, pause, resume and payload-motion checks. All 18 route sentences matched their painted paths and payloads. A read-only SQLite comparison found exact agreement between all six assistant replies and their ordered Studio steps. All five one-way paths passed the independent continuity check. The subscriber example was reviewed as a branch.

| Prompt | First scene | Requests | Matched hops | Saved explanation |
|---|---:|---:|---:|---|
| Mesh outage | 29.81 s | 1 | 3/3 | One alert reached the gateway via two relays. The failed link stayed down. |
| Backup router | 46.82 s | 2 | 2/2 | Client through backup router to server. No restoration claim. |
| Distortion pedal | 31.18 s | 1 | 3/3 | The signal went through the pedal and amplifier and stopped at the speaker. |
| Piezoelectric sensor | 49.83 s | 2 | 3/3 | Charge pulse, front-end voltage and interrupt request. |
| Audio digitization | 34.39 s | 2 | 4/4 | Pressure reached a capsule, voltage reached the preamp and samples reached memory. One schema repair. |
| Message broker | 32.13 s | 1 | 3/3 | One publication and one event copy per subscriber. |

All nine requests returned HTTP 200. Three of six scenes used a single request. The backup router and piezo trials recorded two requests each without a drawing or model rejection. Their retry cause is unconfirmed. Median first scene was 33.26 s across six questions. On the original four questions it was 39.00 s with two single-request scenes, compared with 42.02 s and one on 0.15.81. One run per prompt cannot establish a general improvement in reliability. The two additional prompts also bring the six-prompt single-request total to the same three observed in 0.15.82.

Local speech started in 373 ms on the mesh trial. The first-cue probe observed independent part movement in the mesh, pedal and piezo scenes. It samples only 850 ms and cannot assess later details. The pedal drawing had an identifiable loudspeaker but a generic square for the amplifier. These tests cover specific language patterns and mechanical playback. They do not establish overall conceptual accuracy, acoustic synchronization or unaided recognition.

TypeScript, 377 repository tests and the Edge playback check with 43 route samples passed. The optimized Windows release built with NSIS zlib compression. Vite reported ignored module directives and a large chunk warning. The Rust suite was not rerun. The installed binary matched after accounting for the NSIS marker, and all 21 controller files matched. Installer SHA-256 was `4D65C2CC291FE7D5B80764932C5C86FB7BB1E1E9C3716EB1C333EB0719871F43`.

All upgrades preserved the active chat at installation. Across builds 0.15.82–0.15.84, 19 test chats were added and the final active chat was the broker trial. Original heads and drafts for 430 sessions, 1,216 messages and 441 event hashes were unchanged. SQLite integrity and foreign keys passed. The tests used the installed application and saved connection. No credentials or raw profile contents appear in the trial files.

## Causal delivery and signal meaning · 0.15.82–0.15.83

The [0.15.82 trials](trials-0.15.82.json) repeated the original four questions and added audio digitization and a two-subscriber broker. All six generated scenes. All 21 route captions matched the visible source, payload and destination. The five one-way scenes passed an additional continuity check. It measures endpoints on the settled SVG at each cue and requires a single continuous sequence without revisits. The broker deliberately branches and is excluded from that metric.

For the original four questions, two of four generated scenes used one request. Median first scene was 33.08 s. The mesh alert reached the gateway once, and the guitar path ended at the speaker. The guitar scene required three calls. The recorded categories were composition and contact, which cannot distinguish every internal cause.

Reading the saved steps revealed that only one subscriber received an event copy. The audio example sent a pressure wave to an electronic preamp and introduced unsupported sampling parameters. A third scene described charge in millivolts. All three passed geometry checks, motivating the additional payload checks in 0.15.83. The six assistant answers exactly matched their persisted scene steps.

The [0.15.83 record](trials-0.15.83.json) contains seven attempts. The first broker trial ended after 74.38 s with status 0, meaning no HTTP response was recorded. A separate manual retry succeeded with a copy for each subscriber. Four of seven attempts produced a scene with one request, including that retry. The six completed scenes had 16 matched transfers and exactly matching saved answers. The audio example carried voltage and the piezo example carried charge. The mesh explanation still claimed link restoration in an optional effect. The next version derives outage narration from the failed-link constraint.

To reproduce a single trial, close DyUI with its provider configured and run `node tools/evaluation/src/installed.mjs --live subscribers delegated`. This sends a synthetic prompt using the saved connection and creates a chat. Use `mesh`, `failover`, `pedal`, `impact` or `digitize` for the other prompts. The offline command `node tools/evaluation/src/score.mjs docs/trials-0.15.82.json` checks the recorded data without making requests.

## Windows transfer trials · 0.15.79–0.15.81

Each run used the installed app with the saved DeepSeek V4.1 Flash Free connection. These are synthetic engineering questions in fresh Auto chats, with no explicit request for animation. The [baseline](trials-0.15.79.json) still launched the SDK worker because Windows also set the legacy note flag. The [corrected build](trials-0.15.80.json) used the bounded transfer tool. On the same four questions the median time from Send to the visible provider-contact status fell from 9.71 s to 1.87 s. Median first scene time went from 45.39 s to 33.84 s. Both builds needed repairs on the pedal example. On 0.15.80 those were classified as schema and contact. The 13 displayed route sentences matched the 13 painted transfers, but both network examples used a very similar diagonal arrangement. This motivated the placement changes in 0.15.81.

The contact measurement includes app work before the UI reports a provider request. It cannot isolate Windows launch time or measure the first byte on the wire. Each build used one trial per question, in sequence. Provider latency, caches, model output and retries vary. The startup change applies only to fresh, unselected, supported DeepSeek transfer questions.

The playback check compares the active SVG path endpoints with component centers, the landed payload with the destination, and the route sentence with the displayed names and payload. It checks movement after resume. The separate internal movement probe compares a child transform over 850 ms in the first cue, so a later arrival can fall outside its window. A voice check measures local speech start and visible playback progress. These checks cannot establish the engineering truth of the whole explanation, the accuracy of every optional effect or perceptual speech synchronization.

### Installed 0.15.81 results

The [four final runs](trials-0.15.81.json) all passed seeking, pause, resume and visible payload travel. A read-only comparison of the four new assistant messages with the corresponding SQLite event payloads also found exact agreement with all 13 ordered steps. Voice started in 409 ms in the mesh trial. No voice timing was collected for the other three.

| Question | Provider status | First scene | HTTP requests | Matched routes | Observation |
|---|---:|---:|---:|---:|---|
| Mesh outage | 2.59 s | 31.44 s | 1 | 4/4 | Two vertically separated relays. No failed hop. A route probe followed an initial delivery and the second delivery lacked a clear motivation. |
| Backup router | 2.25 s | 58.70 s | 2 | 2/2 | Client to backup router to server. No drawing rejection recorded. The first-cue probe did not detect internal motion. |
| Piezoelectric sensor | 2.26 s | 44.15 s | 2 | 3/3 | One schema repair. Impact, piezo disc, threshold trigger and interrupt. |
| Guitar pedal | 2.40 s | 39.90 s | 2 | 4/4 | One schema repair. An extra acoustic feedback leg from the speaker to the guitar was animated and narrated, although the question ended at the speaker. |

Median provider status was 2.33 s and median first scene was 42.02 s. All seven requests returned HTTP 200. Only one scene used a single request, down from three in 0.15.80. These runs support an improvement in time to provider contact. They do not demonstrate an improvement in first-request reliability. The relay and router compositions diverged, but the sensor silhouette was ambiguous without its label. Next, validate the requested endpoint and causal purpose of each transfer before spending further calls on visual refinement.

TypeScript, all 371 repository tests and the Edge playback check (42 route samples) passed. The Tauri release used NSIS zlib compression. Vite warned about ignored module directives and a 734 kB JavaScript chunk. The full Rust suite was not rerun. Installed files matched the release after accounting for the NSIS marker, including all 21 controller files. Installer SHA-256 was `66394DA228DC4D64430CA9E548745E764811AF3106FAF7F9EA9E010956B6B560`.

The three upgrades preserved the active chat at installation. Across the 12 live tests the profile grew from 418 to 430 sessions. All original session heads and drafts, 1,180 messages and 429 event hashes remained present. SQLite integrity and foreign keys passed. The final active chat is the pedal test. Reproduce a single trial with `node tools/evaluation/src/installed.mjs --live impact delegated` in a closed, configured Windows installation. This makes real provider requests and creates a chat.

## Explicit outages · installed Windows 0.15.78

The [three final trials](trials-0.15.78.json) used the saved DeepSeek V4.1 Flash Free connection, one fresh Auto chat per question, with no explicit request for visuals. All three produced a three-cue scene with four components. Seeking, pausing, resuming and visible payload movement passed. All five requests returned HTTP 200.

| Question | First scene | Calls | Review |
|---|---:|---:|---|
| Mesh outage | 47.4 s | 1 | The sensor reached the gateway through two mesh nodes. No direct hop. The final caption still described a return command without showing it. |
| Backup router | 60.9 s | 3 | The final leg ran through the backup router to the server. No direct client–server hop. One schema rejection. |
| Guitar pedal | 45.2 s | 1 | The repeat passed without repair. |

Across versions 0.15.75–0.15.78, all 19 development trials rendered an animation and 15 used one call. These trials repeat prompts across different builds. They are unsuitable for estimating general reliability or comprehension. The final build used three focused questions. The other four topics were last exercised on 0.15.77. Timings vary considerably. The latest three trials took 10.0–11.8 s to show provider contact, before the answer arrived.

The final release passed TypeScript, 366 repository tests and Edge playback. The Windows release built with a large JavaScript chunk warning. The full native Rust suite was not rerun. The installed binary matched after allowing for the NSIS marker and all 21 controller files matched. Installer SHA-256 was `7046EE99AB400F953F0944438D5BBF844429E34633C0E8ADC17703993B2E7B4C`.

The first upgrade backup, taken after the two baseline trials, retained all 399 session IDs, heads and drafts, 1,123 messages and 410 event hashes. The final profile had 418 sessions, 1,180 messages and 429 events. SQLite integrity and foreign key checks passed. The 21 trial chats remain in history, with the guitar trial selected. The 0.15.74 rollback installer and pre-upgrade database backups remain available. Intermediate installers from this run were removed to fit the builds on disk.

To repeat a live trial on Windows, close DyUI with a saved DeepSeek connection and run `node tools/evaluation/src/installed.mjs --live mesh delegated`. This sends the synthetic question to the provider and creates a chat. For offline inspection, run `node tools/evaluation/src/score.mjs docs/trials-0.15.78.json`.

## Transfer layouts · 0.15.77

The [six repeat trials](trials-0.15.77.json) showed animation and verified playback for every question. Five took one call. Median time to first scene was 39.6 s, up from 35.8 s on 0.15.76. One observation per build and topic cannot establish a speedup. The response time includes agent startup, provider time, verification and display.

| Question | First scene | Calls | Observation |
|---|---:|---:|---|
| Motor feedback | 44.1 s | 1 | Visible cycle through the controller, driver, motor and encoder. |
| Guitar pedal | 70.4 s | 3 | A descending chain from pickup to speaker. One recorded schema rejection. The record does not identify the cause of the other extra call. |
| Message broker | 37.2 s | 1 | Dark stencil rendering with separate delivery paths and an acknowledgment. |
| Audio sampling | 40.6 s | 1 | Three cues and four components. |
| Mesh outage | 38.6 s | 1 | **Semantic failure**. The final acknowledgment traveled over the unavailable direct link. |
| CDN miss | 34.1 s | 1 | Four cues, three components and no icon repair. |

The first visible scene in the broker case was only 0.4 s earlier than on 0.15.74 despite using a single call instead of three. The paired broker and CDN prompts used a combined 2,024 input tokens in this run. The UI reported provider contact around 9.1–10.3 seconds after sending the question. These six scenes were reruns of development cases. Count first-call rendering separately from semantic correctness. The old mesh trial in history will still replay its original invalid route.

## First branch revision · 0.15.76

The [six Auto trials](trials-0.15.76.json) all played and showed payload movement. CDN, broker, mesh, guitar, motor control and audio sampling took 31.8, 26.9, 39.3, 37.0, 54.3 and 34.6 seconds respectively to appear. Motor control used two calls, with no recorded drawing rejection. The other five used one each. The broker used separate branches. Mesh and guitar were first tried on this version.

Final-frame review exposed a shared etched appearance and repeated diamond arrangements. The mesh caption mentioned an acknowledgment absent from the visible sequence. Motor control showed a correction but omitted the physical coupling between motor and encoder. Neither playback nor a connected graph certifies completeness. This run led to the topology and feedback checks in 0.15.77.

## New engineering questions · 0.15.74 and 0.15.75

On [0.15.74](trials-0.15.74-signals.json), the CDN miss returned text after four calls and 40.9 s. Broker fan-out became visible after 37.6 s and three calls. These are two additional baseline questions, separate from the earlier mechanical trials.

On [0.15.75](trials-0.15.75.json), all four new questions showed animated transfers. The CDN miss took 44.2 s and two calls after an invalid path. Broker fan-out, encoder feedback and audio sampling took 38.7, 33.4 and 38.3 s to appear, each with one call. The two matched prompts used 4,989 input tokens combined, down from 85,086. The fall in provider usage did not deliver faster first display in that comparison.

All four passed seek, pause and resume. The replay probe measures the same payload before and after resume in SVG coordinates. It does not establish that every leg reached the correct destination. The original camera probe counted a local emphasis transform on the first actor as camera motion. The exported 0.15.75 records correct that derived flag to false for these fixed-view films. Raw trial files remain unchanged. Inspection of the broker image also exposed two crossing delivery paths. That motivated a branch layout regression test.

## Installed Windows verification · 0.15.74

The [final run](trials-0.15.74.json) used the saved DeepSeek V4.1 Flash Free connection in Auto. Each question started in a new chat. All four produced interactive four-cue scenes with verified playback and camera changes. Two succeeded on the first call. All seven measured provider requests returned HTTP 200. The local worker, storage and admission errors from earlier builds did not recur in this run.

| Question | Time to answer | Calls | What was verified |
|---|---:|---:|---|
| XY plotter | 40.7 s | 1 | Three actors, two travel guides and a pen that followed the intersection through the return. |
| Surface gauge | 40.6 s | 2 | One schema rejection. The rounded shaft stayed connected, touched the slope and kept its label clear at all four stops. |
| Spring detent | 55.7 s | 3 | Two contact rejections. The pin remained connected and changed seats. Narration started in 233 ms. Playback advanced, paused and resumed. |
| Optical interrupter | 38.3 s | 1 | Four actors. The solid obstruction, transmitted line and aperture light agreed across all four stops. |

Across 0.15.69 through 0.15.74, the six records contain 25 trials including one separate retry. There were 21 scenes, two text fallbacks and two unconfirmed outcomes. Ten scenes used one call. There were 45 confirmed calls plus unknown accounting for two trials. Each run used the same four problems for diagnosis. These are development observations across changing builds. They cannot establish reliability on new subjects, user preference or a causal improvement from any particular change. The drawings show variation in materials, shapes, palettes and camera focus but share a diagrammatic presentation.

The final revision passed 357 repository tests, TypeScript checking, Edge playback and six focused native tests. The full native suite was not run. The release build reported a large JavaScript chunk warning. The installed executable matched the release after accounting for the NSIS marker and all 21 controller resources matched. The installer SHA-256 was `47A17FBBA3A209DCCAC2B44D1614F3B79C0DC3C688275B301F6270F0BA349BE8`.

The original 372 session IDs, heads and drafts, 1,050 chat messages and 388 event hashes were present unchanged after the tests. SQLite integrity and foreign-key checks passed. Testing left 25 additional chats and the final trial selected. The 0.15.73 installer remains available for rollback. Older synthetic scenes retain the geometry they originally committed.

## Save races and a preflight failure · 0.15.73

The [installed run](trials-0.15.73.json) produced two visual responses. The optical scene took one call and 42.5 s. The detent took two calls and 49.1 s. Both played, and the detent passed the independent shaft and seat checks. Narration started in 165 ms. Its third caption implied support from the top of the rail during a visible gap. The gauge fell back to text in 59.6 s after three contact rejections and four calls. The plotter stopped during view settlement after 3.0 s. No provider phase was observed for that trial and its call count is unknown. The storage error from 0.15.72 did not recur in this series. Installer SHA-256 was `83297C7171FFD12AD7D95FD2B9565A0F45394160E8EA774C1D372A4CA9AA4CA3`.

## Shaft continuity and save diagnostics · 0.15.72

The [installed series](trials-0.15.72.json) includes four initial questions and one separately recorded gauge retry. Initial first-call success was 2/4. The detent took 47.2 s on one call. Its visible pin stayed connected during the lift, contact and seat checks passed, and narration started in 281 ms. The interrupter took 50.2 s on one call and passed both light checks. The plotter took 61.1 s on three calls and passed the intersection test after two contact rejections.

The first gauge request reached the provider but ended with the native store error after 50.2 s. It did not yield validated metrics or a scene. Its provider call count is unknown. A new gauge attempt took 48.2 s on one call and passed shaft continuity, rounded contact and label clearance. The original database and foreign keys passed inspection. The generic store error covered multiple causes, including authorization and integrity checks. It did not establish disk failure or corruption.

The installed executable and all 21 controller files matched. The installer SHA-256 was `6737DAFF27C2D2AC9695D30D5F4199039611AECD184CE4F4CA2D7BDFD8DD114F`.

## Engraved surfaces and detached tips · 0.15.71

All [four installed prompts](trials-0.15.71.json) produced interactive four-cue scenes. None succeeded in a single call. All nine requests returned HTTP 200. The gauge needed two contact repairs and passed rounded contact and label clearance after 69.3 s. The plotter passed the intersection check after one contact rejection in 54.7 s. The optical interrupter passed beam and aperture timing after one schema rejection in 50.8 s.

The spring detent needed two calls and 49.1 s. Speech started in 241 ms. The individual contact and seat checks passed, but the screenshot showed a detached nose. In the saved synthetic scene the shaft ended at y = 110.28 and the top of the nose was at y = 117.80. The 7.52-unit gap makes this a visual defect even though playback succeeded. This prompted a separate shaft continuity check. The installer SHA-256 was `88229FFD073D4C4112F39FB68D6C1E77315F6C68DCB7FD3630332CCF9F51EF0D`.

## Contact visibility · 0.15.70

The [second installed series](trials-0.15.70.json) repeated the four questions on the same connection. All nine HTTP requests returned 200. The first scene succeeded without repair only for the optical interrupter. No worker error appeared. The contrast check passed on three synthetic backgrounds. The live detent had a clearly visible light pin against a dark ground. Its rounded end was large relative to the stem. The different generated geometry and background prevent attributing the visible improvement to the color adjustment alone.

| Question | Time to answer | Calls | Result |
|---|---:|---:|---|
| Optical interrupter | 44.2 s | 1 | Four cues with matching obstruction, beam and receiver visibility. |
| Spring detent | 49.0 s | 2 | One contact rejection. Seating and rounded contact passed. Speech started in 304 ms. |
| XY plotter | 47.7 s | 2 | One contact rejection. The intersection check passed. |
| Surface gauge | 62.3 s | 4 | Text fallback after one contact and two contour rejections. Visual delivery failed. |

The installed executable and all 21 controller files matched the release. The 0.15.70 installer SHA-256 was `395D65149C81E37321E9B8B91B5D5FC5E22D9A69BB4CEDB40411E15D7434887F`. The test suite ran concurrently with compilation. 353 of 354 tests passed. The QuickJS guest reported an evaluation or budget failure during the paired-history mutation test. The next standalone run passed without a deadline change. The under-load cause remains unconfirmed.

## Worker diagnostics and optical holds · 0.15.69

The [four installed trials](trials-0.15.69.json) used the saved DeepSeek V4.1 Flash Free connection in Auto. Each produced four cues with a moving camera and verified playback. Three succeeded in a single provider call. All seven recorded requests returned HTTP 200. None of these four runs reproduced the unconfirmed worker failure. The earlier diagnostic record cannot identify its root cause.

| Question | Time to answer | Calls | Installed observations |
|---|---:|---:|---|
| Optical interrupter | 41.3 s | 1 | The occlusion probe, downstream line and light at the receiver agreed across all four stops. Four bodies used 12 distinct inks. |
| Spring detent | 44.1 s | 1 | The pin changed seats and passed the rounded contact check. Speech started in 498 ms. The pale pin was difficult to see against the cream ground in the third cue. |
| XY plotter | 46.9 s | 1 | The pen tracked the intersection and returned diagonally. The plan view used contrasting navy and brown guides. |
| Surface gauge | 83.7 s | 4 | Two contact rejections preceded a working scene. Rounded contact and probe label clearance passed. |

The ink count measures the minimum number of distinct SVG fill and stroke colors on actor paths across paused cues. It excludes the background and annotations. It cannot establish readability or visual preference. Three scenes shared a warm, pale background. A follow-up build addresses the contrast problem. The optical regression test reproduces one failure mode. No provider body from the earlier failed trials was available to prove that those rejections had the same cause.

All 353 repository tests, type checking, 16 focused evaluation tests, Edge playback and two native tests for the worker reader and turn metrics passed. The release executable and all 21 controller files matched after installation, accounting for the NSIS marker. The upgrade preserved the 372 previous sessions, 1,050 messages and 388 event hashes. The 0.15.69 installer SHA-256 was `9E0253E80423B6FC08A996F9C280BBBDDC605251513CCC347E3CB86E9100C459`.

## Ordered motion and spoken replay · 0.15.68

The [six installed trials](trials-0.15.68.json) used the saved DeepSeek V4.1 Flash Free connection in Auto. Three produced four-cue scenes, one fell back to text and two ended with a local model process error before the turn metrics arrived. The four metered trials made ten HTTP requests with status 200. The unconfirmed trials have unknown call counts. No metered scene succeeded on the first request.

| Prompt | Time and HTTP calls | Review |
| --- | --- | --- |
| XY plotter | 55.1 s, 2 calls | One contact rejection. The intersection and return check passed. Saved captions described rest, rightward travel, downward travel and the diagonal return in order. The three labels were separate at cue three. |
| Surface gauge | 48.8 s, 2 calls | One circle rejection. The same rounded probe stayed on the rising plate and the probe label cleared filled geometry in all four cues. The orange trace and vertical indicator showed displacement. The caption avoided a false endpoint. |
| Spring detent | 49.6 s unconfirmed, then 58.6 s and 2 calls | The retry repaired contact and passed both seat and rounded-contact checks. Local narration started after 445 ms. Motion advanced during speech, paused and resumed. Voice was switched back off. |
| Optical interrupter | 41.6 s unconfirmed, then 66.7 s and 4 calls | Three composition rejections and a text fallback. This failed visual delivery. No speech measurement was possible for this subject. |

On the three repeated questions, first-call success was 1/3 in 0.15.65, 0/3 in 0.15.66, 1/3 in 0.15.67 and 0/3 confirmed on the initial runs in 0.15.68. A separate retry was required to recover the detent on the last build. No consistent first-call improvement has been demonstrated. The scenes still share a schematic appearance. The checks do not establish aesthetic preference or spoken audio quality.

Type checking, 351 repository tests, Edge playback checks and the Windows release build passed. The focused Rust metrics test passed in this series. The full native suite was not rerun. The installed executable matched after the NSIS marker change, and all 21 controller resources matched. The x64 installer SHA-256 was `C36A060F48FBF5C7C4013BBE7E64B937B837C8FF2AE6CDF6A86DF36903EE5177`.

All three upgrades restored the active session before testing. After the twelve trials, the database passed integrity and foreign key checks. The original 360 session heads and drafts, 1,020 messages and 380 event hashes were unchanged. The 12 new test chats remain in the profile.

## Guide attachment and curves · 0.15.67

All [three installed trials](trials-0.15.67.json) played through four cues with six HTTP requests. One succeeded on the first request. No trial proves that the model used a particular path command.

| Prompt | Time and HTTP calls | Review |
| --- | --- | --- |
| Surface gauge | 54.1 s, 2 calls | One circle rejection. The same rounded probe rose in contact with the plate and its label cleared the filled artwork at every sampled cue. The final caption described a higher position without claiming full travel. |
| XY plotter | 48.3 s, 3 calls | One schema and one contact rejection. The head passed the ordered intersection check and the floating runner did not recur. The third caption narrated rightward motion during the downward stroke. The last combined the second motion with the return and claimed the path was retraced. |
| Spring detent | 35.9 s, 1 call | The rounded end lifted, cleared the rail and seated at the second recess. |

Type checking, all 350 tests, the Edge film suite and the release build passed. The installed executable and 21 controller files matched. The installer SHA-256 was `3D950047468A764B8825733439D3A098D8F0CC0D24AF1DFB92A4BCD548E6D1D8`. Version 0.15.68 includes a regression for the delayed plotter captions and a reversed-axis case.

## Rectangle and motion review · 0.15.66

The [three installed DeepSeek trials](trials-0.15.66.json) took nine HTTP requests, all with status 200. None delivered on the first call. The separate rectangle categories did not recur. This does not identify the exact bad input in 0.15.65.

| Prompt | Time and HTTP calls | Review |
| --- | --- | --- |
| XY plotter | 41.8 s, 2 calls | A schema retry produced four playable cues. The pen stayed at the intersection and returned correctly. A separate runner floated away from its guide. Visual review failed. |
| Surface gauge | 87.5 s, 4 calls | One schema rejection and two path rejections, then text. The redacted record cannot identify the path syntax. |
| Spring detent | 49.0 s, 3 calls | One schema and one contour rejection. The rounded end cleared the rail and engaged both seats. |

Type checking, 348 repository tests, the Edge film suite, the native turn-metrics test and release build passed. The new Edge fixture checked moving label clearance at 75 positions. The executable and all 21 controller files matched. The installer SHA-256 was `71A1126D8A7BFF9A438E5B9E29D1421CA7830BBAD9B9E8F5D620FD19333919EC`.

## Simplified translation instructions · 0.15.65

The [installed trials](trials-0.15.65.json) used the saved DeepSeek V4.1 Flash Free connection. All seven requests returned HTTP 200. Two of three prompts produced a playable scene, the same count as 0.15.64. First-call delivery changed from zero to one in three. These are repeated regression prompts with one run per version, too few to estimate general reliability or judge artistic preference.

| Prompt | Time and HTTP calls | Review |
| --- | --- | --- |
| Spring detent | 37.0 s, 1 call | Four cues played. The rounded pin cleared the rail and seated in two distinct recesses. The duplicate seat labels were gone. |
| Surface gauge | 57.9 s, 2 calls | One schema rejection. The rounded probe rose along the same support across all four cues. Its label still overlaps the plate. The final caption says it reached the right end, but the drawing stops short. |
| Plotter | 72.7 s, 4 calls | Three rectangle rejections followed by a text response. This failed visual delivery. The previous version produced a working scene after two repairs. |

The `rect` category combines schema errors on a rectangle with empty or out-of-bounds geometry. The redacted trial cannot distinguish those causes. Refine the diagnostic before changing the fitting tolerance. Check final positions and moving labels independently of surface contact. The WebView checks sample cue poses. Continuous contact is a separate compiler check for supported rigid motion.

Type checking, all 346 repository tests, the Edge film suite and the Windows release build passed. The installed binary matched after accounting for the NSIS marker, and all 21 controller resources matched. The x64 installer SHA-256 was `136D0B25EC2B36532FEC52374D3ED0819487EA242F557138C0CB901E008BB1E1`. This round did not rerun the Rust suite or evaluate spoken audio.

The active session was restored on each upgrade before testing. After the nine live trials, comparison against all three pre-upgrade backups found no changes to the original 351 session records checked, 995 messages or 373 event hashes. Foreign keys passed. The profile now has 360 sessions with the plotter trial active.

## Straight faces and seat identity · 0.15.64

The [three regression trials](trials-0.15.64.json) used nine HTTP requests. None succeeded on the first call. All returned HTTP 200, which covers transport only.

| Prompt | Time and HTTP calls | Review |
| --- | --- | --- |
| Surface gauge | 66.6 s, 2 calls | Repaired contact. The round end rose with the same support at every measured cue. The path followed the slope. The probe label overlapped the plate. |
| Detent | 92.9 s, 4 calls | Three schema rejections, then text. This failed visual delivery. The recorded category alone does not establish which field failed. |
| Plotter | 46.6 s, 3 calls | Schema and contact rejections, then successful playback, ordered crossing and return. |

All 345 tests passed. The installed binary and 21 controller resources matched. The uncompressed x64 installer had SHA-256 `082F49A2AAE424FE20100535D71709AB4991D42AB05C592FB365453574F9A564`. The next version simplified provider-facing choices and retained controller-side rejection of invalid shapes.

## Shape and contact regression · 0.15.63

All three [installed DeepSeek trials](trials-0.15.63.json) produced playable four-cue scenes. Only the gauge completed on the first provider request. The browser also replayed the exact pointed-tip case from 0.15.62. Its tip failed the new independent roundness test while still contacting the stock. This distinguishes profile correctness from contact.

| Prompt | Time and HTTP calls | Review |
| --- | --- | --- |
| Detent | 51.9 s, 3 calls | Two rectangle rejections. Both seats and the rounded end passed. A separately drawn seat A label appeared under the destination while the caption said B. The stroke-only mount left the spring off-center. |
| Surface gauge | 37.1 s, 1 call | Failed the rising contact check. The horizontal strip in a hollow support did not show a rising contact surface. The moving indicator did not establish the claimed probe displacement. |
| Plotter | 51.8 s, 2 calls | One schema rejection. The pen passed the four-position intersection, ordering and return test. |

The installed build matched the compiled binary after the NSIS marker change and all 21 controller resources matched. The 343 repository tests, type check and Edge film suite passed. The uncompressed x64 installer had SHA-256 `A821B35737905035CFAFC189FEBFDD665B27C8D1062D7308162A4F98A1001488`. The two discrepancies above led to 0.15.64.

## Contour engagement and identity · 0.15.62

Four synthetic prompts went through the installed Windows executable using DeepSeek V4.1 Flash Free. [Recorded trials](trials-0.15.62.json) retain the original measurements. All ten provider requests returned HTTP 200. Three of four submissions produced playable four-cue scenes. No new temporary worker directories remained after exit.

| Trial | Time and calls | Result |
| --- | --- | --- |
| Detent 1 | 80.9 s, 3 calls | Repaired contact and contour issues. Playback succeeded. The first probe reported false because the pin had two named layers and no positional layer zero. Replaying this exact saved drawing in Edge with the corrected probe passed all four contact states. |
| Plotter 1 | 74.6 s, 4 calls | Three rejected drawings, one identity and two contact failures. The app delivered text. This failed the visual task. |
| Plotter 2 | 38.7 s, 1 call | Playback, right then down travel, intersection and shared return passed. The pen extends beyond the illustrated backing at the bottom of travel. The intersection check does not evaluate work area containment. |
| Detent 2 | 57.3 s, 2 calls | One schema repair. The installed probe confirmed two different seats on one rail with the same pin, clearance in the two middle poses and contact at both ends. The caption described a rounded tip while the silhouette looked pointed. |

The corrected probe groups named and positional layers by actor. It samples 384 intervals per filled contour, transforms points into the rail coordinate system and tests the rail fill slightly above and below the sampled perimeter. The four observations on the first saved pin were engagement at seat 0, clearance over seat 0, clearance over seat 1 and engagement at seat 1. Unlike the compiler’s continuous directional check, these independent observations apply only to cue poses. Diagnostic actor and path counts from older probes can omit named layers. The trials use known prompts and cannot measure generalization, comprehension or artistic preference.

TypeScript, all 339 repository tests with zero skips, the Edge film suite, production web build and Windows release build passed. Vite reported bundle-size and ignored directive warnings. The browser regression includes a named two-layer pin and the original 75 crossing samples. Native Rust tests, Windows CI and audible narration were not run for this build.

The uncompressed x64 NSIS installer had SHA-256 `B116D42A0D99D23D366E8DFF1344A166535F4CA8BB34C110A8F439A2BBFD8DA9`. The executable matched after the NSIS marker change and all 21 controller resources matched. A backup preceded the upgrade. Integrity and foreign key checks passed after testing. All 346 previous session heads and drafts, 983 messages and 370 event hashes remained intact. Four test chats remain and the final detent chat is active.

## Painted intersections and seating · 0.15.61

The [two installed trials](trials-0.15.61.json) used DeepSeek V4.1 Flash Free via the saved connection. Both produced four playable cues and left zero new worker directories on exit. The questions were repeats, so these results measure regression behavior only.

| Question | Delivery | Result |
| --- | --- | --- |
| Plotter | 131.1 s, three HTTP 200 responses, one contact rejection | The primary painted shapes passed the unchanged intersection, order and return test. The pen stayed centered on both bars at the four cues. The vertical bar still appears separated from the lower track. The test does not measure that attachment. |
| Spring detent | 49.6 s, one HTTP 200 response | Both spring endpoints and playback passed. **Failed mechanical review.** The tip was initially over a recess. At the last cue the tip penetrated a flat rail section while the caption claimed that the next notch had engaged. The pin label also touched the rail outline. |

Rejecting a visible air gap cannot certify seating. The next test should track separate recesses in the rail’s local coordinates, verify clearance during approach and reject penetration or engagement of the wrong recess. It should include a second mechanism with a different orientation. The existing test for the crossing measures primary bounds at cues. The browser fixture separately covers 75 intermediate positions of a nested attachment.

The x64 NSIS installer used zlib and had SHA-256 `2A81D9C234A5E5B6251BF869DB434DB7FA64F65D45F35C58B47E31AD914B0BED`. The installed executable matched after accounting for its NSIS marker, and all 21 controller files matched. SQLite integrity and foreign keys passed. All original 335 session heads and drafts, 956 messages and 364 event hashes survived the four upgrades. The eleven synthetic chats remain with the final detent chat active.

Type checking, 123 targeted tests, the web and Windows release builds and the Edge film test passed. Vite reported chunk-size and module directive warnings. With packaging in progress, four guest-related tests failed. Two subsequent full runs passed 333 of 334 tests with an intermittent QuickJS evaluation error in paired simulation replay. All 19 simulation tests passed in isolation. The sandbox execution limit remained 100 ms. Neither the native Rust test suite nor a narration listening check was run for this build.

All 334 tests then passed in a diagnostic run with Node’s `--no-wasm-tier-up` flag. The final standard `npm.cmd test` also passed 334 of 334 with zero skips in 42.8 s. No test thresholds or guest runtime settings were changed. The earlier failures remain an unresolved timing risk. Avoid concurrent packaging when assessing this issue.

## Translation and visible contact · 0.15.60

The [four installed runs](trials-0.15.60.json) used the saved DeepSeek V4.1 Flash Free connection. Three produced four playable cues. Each visual had an observed physical discrepancy.

| Question | Delivery | Visual review |
| --- | --- | --- |
| Plotter | 41.4 s, one call | Moved right and then down. The pen body was offset. The strict intersection test failed. A claimed trace was missing. |
| Detent | 98.3 s, four calls | Text after three rejected drawing attempts. |
| Plotter repeat | 63.2 s, two calls | Playback passed. The primary pen shape was about 6.4 world units above the horizontal guide center at rest. The same intersection test failed. |
| Detent repeat | 47.4 s, two calls | Playback and spring endpoint checks passed. The pin remained above the rail despite a claim of engagement in the next notch. |

The follow-up checks target these visible failures. Subsequent runs use the same questions for regression testing. No user study or generalization estimate follows from these examples.

## Ordered movement and generation failures · 0.15.59

Both [installed regression trials](trials-0.15.59.json) returned text. The plotter took 81.5 seconds with two outline rejections and a contact rejection. The detent took 111.3 seconds with schema, motion and validation rejections. Each used four HTTP requests, all with status 200. Both failed to deliver a visual. No new worker directories remained. The recorded categories cannot establish the exact offending fields. These results motivated a simpler provider schema for straight-line motion.

## Independent guides and semantic review · 0.15.58

The [first three installed submissions](trials-0.15.58.json) covered two new questions with DeepSeek V4.1 Flash Free. Neither subject had a dedicated drawing or a mechanism-specific route. All three normal exits left zero new worker directories.

| Question | Delivery | Evidence |
| --- | --- | --- |
| Crossed-bar plotter | Unconfirmed | A provider response was observed. The native host then reported a local process failure before returning metrics. The call count and root cause are unknown. |
| Spring detent | Text after 140.4 s | Five HTTP 200 responses. The drawing attempts were rejected for circle, motion and contact issues. The text response did not fulfill the visual task. |
| Plotter repeat | Four cues after 53.8 s | Two calls, one contact rejection. Playback passed and the pen stayed at the crossing, but both guides moved simultaneously. They ended in the far corner despite a request to return. The trajectory check failed. |

The plotter check compares primary painted path bounds in world coordinates, independent of camera movement. It requires one tall and one wide guide, a third body centered at their intersection, successive right and down strokes, then a return to the same starting position. It uses a tolerance of 0.4 world units and assumes four cues. Other valid designs may require different checks. These failures motivated order validation and clearer guidance about links, motion fields and spring endpoints.

## Optical interruption regression · 0.15.57

The [installed DeepSeek trial](trials-0.15.57.json) produced a four-cue visual in 47.2 seconds from one submission. Both provider requests returned HTTP 200. The first proposal failed schema validation. The repaired scene used four actors and two travel guides. Playback passed. At each settled cue the installed test probed painted geometry just downstream of the incident line and checked the opacity of the transmitted line. The path was clear, blocked, blocked and clear again. Screenshots confirmed that the incident line stopped at the tab, then extended to the receiver after retraction. The moving tab lacked its own label. The small direction marks during the hold could be clearer.

This question failed in 0.15.56 and now has explicit authoring support. This is one regression result. A broader claim about novel prompts or first-call reliability would require independent trials. The model's token totals in the record cover both attempts. No voice or listening test was performed.

The final Windows x64 installer had SHA-256 `7D5626F771981FE81D7C9D3735B974257954BAF8162FB3E7E1EDFFE8A1AF22A8`. The executable and 21 controller files matched the release after accounting for the NSIS marker. TypeScript checking, all 323 repository tests and the Edge film test passed. Edge sampled 75 positions for the new beam fixture. The full native Rust suite was not repeated. The previous valve and hopper live runs were on 0.15.56.

SQLite integrity and foreign keys passed across the five upgrades. The final profile retained the original 315 session IDs with their revisions and drafts, 900 messages and 347 event hashes. Testing added 20 chats and left the newest trial active. No new worker directory remained after the final test exited.

## Label clearance and camera bounds · 0.15.56

The Windows x64 release installer had SHA-256 `B7C950CAF901850CBAC74B17EA7A2CBD46354DB792E194EBFC065EBEDB027F7C`. The installed program matched the release with the expected NSIS bundle marker. All 21 controller files matched. The upgrade restored the active session before testing. The saved connection was DeepSeek V4.1 Flash Free.

| Prompt | Seconds to scene | Calls | Observations from playback and the open cue |
| --- | ---: | ---: | --- |
| Spring check valve | 81.0 | 3 | Four cues, visible open flow and two attached spring endpoints. The spring was clear of text. The poppet label was absent. An arrow crossed hatched material and the narrated exit bore was unclear. |
| Sliding gate under a hopper | 57.3 | 3 | Four cues and the gate cycle passed. All four particles were in frame with labels clear. A hatch line extended outside the bin. |

The valve required schema and outline repairs. The hopper required rectangle and contact repairs. Both playback checks passed from a single submission each. Neither succeeded on the first provider call. The installed checks cover settled cues. Edge also sampled 75 positions each for the valve and gate fixtures, checking label clearance, particle visibility, timing and attachments. The separate drive checks covered 375 positions.

A third [installed trial](trials-0.15.56.json) introduced a slotted optical interrupter without a dedicated route. Two calls yielded a three-cue illustration in 50.4 seconds. Reopening it and stepping through the saved cues exposed a semantic failure. The tab stayed below the sensors and the labels changed from light to dark and back without a visible beam. The first caption also placed the carriage on the wrong side. The trial passed playback and failed visual explanation.

## Installed route and motion checks · 0.15.55

The [three installed trials](trials-0.15.55.json) used DeepSeek V4.1 Flash Free. Each completed four playable cues from a single user submission. The six HTTP requests all returned 200. The two retries on the hopper and one on the first valve were for contact errors. No new worker directories remained after the three normal exits.

| Prompt | Seconds to scene | Calls | Visual checks |
| --- | ---: | ---: | --- |
| Spring check valve | 72.2 | 2 | Open flow marker visible. Two painted endpoints and spring cycle passed. |
| Valve repeat | 44.2 | 1 | Same checks passed on the first call. |
| Grain hopper | 107.4 | 3 | Gate cycle passed. One travel guide appeared. |

The open valve marker was visible in both trials after being absent in both 0.15.54 trials. Reviewing the screenshots exposed a separate problem. Both poppet labels sat over the spring, and the hopper label crossed the falling grain. Some hatch lines also extended past the hopper. This motivated the label and camera changes in 0.15.56. A visible arrow alone cannot establish a connected passage through the painted housing.

## Gravity discharge and valve visibility · 0.15.54

The [six installed trials](trials-0.15.54.json) include a second check valve attempt. All five initial questions produced four playable cues from one submission. Three used one HTTP request. The hopper and gripper needed one schema correction each. All six normal exits left zero new worker directories.

| Prompt | Seconds to scene | Calls | Visual checks |
| --- | ---: | ---: | --- |
| Grain hopper | 53.4 | 2 | The blade cleared the discharge center and a stream appeared during the hold. The artwork included disconnected detail strokes. |
| Spring check valve | 45.7 | 1 | Both spring endpoints stayed attached. The flow indicator was absent. |
| Press | 47.5 | 1 | The rod stayed seated and the contact cycle passed with one direction guide. |
| Gripper | 36.8 | 2 | Both jaws reached the workpiece. Two direction guides were rendered. |
| Solenoid | 46.5 | 1 | Rod travel, compression and spring return passed. One guide was rendered. |
| Valve repeat | 49.5 | 1 | Spring checks passed. The indicator was absent again. |

The installed hopper measurement checks the discharge center against the blade's first painted path at settled cues. A separate Edge fixture samples the moving handle attachment, clearance and stream over 75 positions. Those checks do not establish a leakproof seal across the entire mouth. The valve failures prompted reserving space for explanatory motion before placing labels in 0.15.55.

## First spatial composition trials · 0.15.53

The [seven installed submissions](trials-0.15.53.json) used the saved DeepSeek V4.1 Flash Free connection in fresh Auto chats. The first five submissions covered five topics. The press and gripper each produced a four-cue scene in one call. The solenoid required a schema correction and two calls. Each passed the travel checks. The press image had a newly shaped housing, separate sheet and die labels and a downward guide. The gripper showed two inward guides. Both used similar pale backgrounds.

The initial hopper submission stopped after provider activity with no verified metrics. A second submission returned text after three schema rejections. The first valve submission also returned text after three contact rejections. Its repeat took one call and showed the flow indicator only while open. The spring remained attached. The artwork did not establish the outlet mentioned in the caption. The trial records retain error categories without prompt bodies, so these results cannot identify the exact malformed fields.

This prompted the narrower valve and sliding outlet contracts in 0.15.54. The hopper is now a regression case. The first test was on a previously untested question and failed to deliver a visual. Repeating the prompt after adapting the contract cannot demonstrate generalization.

## Installed regression results · 0.15.52

The [four trial records](trials-0.15.52.json) cover the installed x64 release using the saved DeepSeek V4.1 Flash Free model. Each trial launched a new process, opened a fresh chat in Auto, submitted one question, sought to each cue and closed the app. No prompt requested a diagram. The release produced four playable scenes with four cues each. Three took one provider request, compared with one of four on 0.15.49. All five HTTP responses returned 200. This small regression set was used during development and cannot estimate success on unseen prompts.

| Prompt | Calls | Time to scene | Observed result |
| --- | ---: | ---: | --- |
| Return solenoid | 1 | 26.5 s | The rod stayed seated and both ends of the spring touched painted parts through compression and return. |
| Spring check valve | 2 | 58.3 s | The first drawing failed validation. A second response produced an attached spring and moving poppet. The water marker alone does not prove unobstructed flow. |
| Hydraulic press | 1 | 46.2 s | The platen met the sheet with the die beneath it. The caption described the hold correctly, but the agent labeled the die “Die and sheet” alongside the separate sheet label. |
| Pneumatic gripper | 1 | 39.8 s | Both rods stayed connected while the jaws approached, held and released the workpiece. |

The press and gripper share a pale background, chamfered housings and similar linework. The solenoid used a dark background with bright windings. The valve used a layered cutaway. The variation in the compact drive scenes is largely surface detail and palette. Their layout is constrained by the selected mechanism. The checks cover geometry and selected English caption conflicts. They do not score full semantic correctness, spoken narration, fluid dynamics or artistic quality. The qualitative trials leave the correctness field null.

The shutdown check found zero new worker directories after each of the four runs. Before this fix, a successful 0.15.51 solenoid run left one. The installer SHA-256 was `23B158B225865BD54602860CDDC46F1EBF25B331EBFAA09CA7570BBD1C9E88DA`. Verification compared the installed executable with the release binary allowing only the NSIS bundle marker, then checked hashes for all 21 controller files. The original 301 session identifiers with revision and draft, 862 messages and 335 event hashes from 0.15.48 were all present after all trials. Integrity and foreign key checks passed. The new trials added chats and changed which chat was active.

### Verification commands

The controller and renderer passed `npm.cmd run typecheck`, `npm.cmd test` (314 tests) and `npm.cmd run test:film` on the 0.15.51 code shared with 0.15.52. Earlier 0.15.49 runs twice hit the QuickJS guest time limit under load. An isolated repeat passed all 311 tests without changing the limit. The final change was in native runtime teardown and the installed test harness.

The 0.15.52 installer used `npm.cmd run desktop:build -- --config ../../target/local3332.json`. The local override selects zlib compression for NSIS and has no other settings. The Windows release suite ran with `cargo +stable test --release --locked -p dyui-desktop --jobs 1 -- --test-threads=1`. It passed 54 tests with zero failures. The suite ignored its two opt-in DeepSeek tests. Live coverage came from the installed app, using `node tools/evaluation/src/installed.mjs --live solenoid delegated` and the same command for checkvalve, press and gripper. Each live run uses the configured account and creates a chat.

## Check valve and separate press sheet · 0.15.51

In [six fresh Auto submissions](trials-0.15.51.json), the saved DeepSeek connection returned four scenes. Each of those four required a single HTTP request. The two local errors are included in the denominator. A 200 status means the request received a successful HTTP response. It says nothing about the quality of the drawing.

| Prompt | Submissions | Requests per submission | Time to scene | Review |
| --- | ---: | --- | ---: | --- |
| Spring check valve | 1 | 1 | 53.7 s | Both spring ends touched filled artwork and the spring compressed and returned. The plate and casing still made the water path hard to follow. |
| Hydraulic press | 1 | 1 | 43.0 s | The platen reached the sheet and held it against the die. The hold caption described clamping. |
| Pneumatic gripper | 1 | 1 | 50.3 s | Both rods remained seated. The opposing jaws met the workpiece together. |
| Return solenoid | 3 | 0, 0, 1 | 34.9 s on the third submission | The two startup failures took 6.0 and 5.7 seconds. The third attempt passed both the shaft and spring checks. |

The check valve was unfamiliar to 0.15.49. Its failure informed the attachment contract in 0.15.51, so this repeat is a regression check. Separately, a controlled Edge fixture sampled a spring and inset sliding face 25 times per transition. Across all 75 samples the ends met the slider and backing within 0.35 screen pixels. The slider returned to its seat. These results do not establish correctness for arbitrary free-form drawings.

On Windows, both zero-call failures coincided with less than 0.5 GB free. The next request succeeded after freeing space. On closing that successful run, the harness detected a new temporary runtime directory and returned a failing exit code. The native cause of the two zero-call failures was not captured. The check for new folders runs only after the app closes and does not modify temporary data.

## Sliding drive and first-call evaluation · 0.15.49

| Installed prompt | Calls | Time to scene | Visible result |
| --- | ---: | ---: | --- |
| Hydraulic press | 1 | 34.3 s | Rod stayed inside the cylinder. The tool reached the composite load, but the inset sheet looked disconnected. |
| Pneumatic gripper | 2 | 52.4 s | Both rods stayed seated. Both jaws closed and reopened. |
| Return solenoid | 2 | 53.6 s | Shaft and spring stayed attached through a compression and return cycle. |
| Spring check valve | 3 | 91.9 s | Played after contact and outline rejections. The striped spring had a gap to the poppet and no joint. |

All four submissions produced four playable cues. Only the press took one provider call. The three compact drive scenes had no artwork rejections. The press and gripper used pale paper and the solenoid used dark paper. Section lines obscured some authored details. Visual review also caught a caption describing the flat sheet conforming to the die. These failures motivated the separate contact surface, caption check and lighter section treatment in 0.15.50.


The new Edge checks sample each of three transitions at 25 positions for five configurations. The 375 samples cover a downward press, horizontal and vertical grippers, and horizontal and vertical solenoids. In every sample the rear of the rod stayed inside the housing and its other end met the carriage. The probe checks both cylinder axes for a paired gripper. It reads rendered solid paths in screen space after camera transforms. Normalizing the gap by housing length removes changes from zoom.

The [installed trials](trials-0.15.49.json) use the saved DeepSeek V4.1 Flash Free connection in fresh Auto chats. The first three prompts reuse failed or incomplete cases from the last version. The check valve is a new prompt on the general authoring path. The installed measurements inspect settled cues. Intermediate contact is tested separately using controlled fixtures in Edge. A valid sliding drive has four cues with an opening, approach, hold and return. Pressure and force are outside the simulation.

## Linked motion · 0.15.48

The Windows installation matched the release executable after Tauri's NSIS marker change. All 21 controller files matched. The upgrade retained the active chat, 296 session heads and drafts, 848 messages and 331 event hashes. SQLite integrity and foreign keys passed. Installer SHA-256 `8A630E121F19DEC18BF06A8F8E0A880B252849A2291E0E31E4E5134F34F01FB0`.

An Edge fixture closes two independently drawn jaws on an inset workpiece and carries a detail on the left jaw. At 75 sampled positions across closing, holding and reopening, the opposing gaps stayed equal within 0.05 world units. The jaws maintained contact through the hold and the dependent offset stayed within 0.05 of 12 units after compensating for the camera. The first test used an incorrect starting offset for the inset artwork. Correcting the fixture left the tolerances unchanged. The existing incline and airflow checks passed as well.

TypeScript and 310 repository tests passed. A component guest hit its time limit during concurrent browser testing. The isolated suite passed with the original 100 ms guest budget. The x64 release compiled successfully. The full Rust test suite was not run for this controller change.

The [installed trials](trials-0.15.48.json) use fresh Auto chats and the same DeepSeek V4.1 Flash Free connection. The gripper is now a development case. The hydraulic press was introduced after the controller changes and uses general authoring. This is a qualitative pilot. The elapsed time runs from Send to the scene or to the unsuccessful outcome. A scene receipt and working playback do not establish contact or caption accuracy.

| Prompt | Calls | Seconds | Observation |
|---|---:|---:|---|
| Gripper | 3 | 80.9 | Two contact rejections, then a six-actor scene. The open and held frames show both pads approaching the workpiece. The drive linkage remains visually unclear. |
| Solenoid 1 | 4 | 92.4 | Three contact rejections and a text fallback. |
| Hydraulic press | 2 | 63.6 | One validation rejection, then a three-actor scene. At hold the ram is visibly separated from the cylinder. The pressure claim has no measured basis. |
| Wedge | 1 | 51.2 | Four cues with roundness, guide alignment, travel and tangent contact verified. The inspected third caption describes the incline without assuming lubrication. |
| Solenoid 2 | 2 | 82.9 | One contact rejection, then five actors. Both spring ends met filled geometry at all four cues. Compression and return passed. The bore plate appears detached and the spring overlaps the shaft visually. |

Three of four initial submissions delivered scenes. Only the wedge needed a single provider call. Four of five total submissions reached playable scenes, including the separate solenoid retry. All attempts together used twelve provider calls. Session history retained the five test chats, leaving the final solenoid active. Original rows matched the backup after the tests. The pilot does not establish a general success rate. Voice playback was off for these checks.

## Caption repair and live retest · 0.15.47

The Windows x64 build installed over 0.15.46. The executable and 21 controller files matched. All 289 session heads and drafts, 836 messages and 329 event hashes survived the upgrade. The installer SHA-256 is `D5B3A0CA3AC594DDF419910F9D8592D2C3F73BE4F61867345790C9048ED3AEF5`.

The regression test reproduces the two contradictory descriptions below and an incorrect airflow direction. It checks that the accurate closing caption remains intact. The installed retest uses fresh submissions with the same saved model. The [trial records](trials-0.15.47.json) retain each attempt. Times below measure Send to scene, or elapsed time to an unsuccessful outcome.

| Prompt and submission | Calls | Seconds | Observation |
|---|---:|---:|---|
| Damper 1 | Unknown | 36.3 | No verified turn metrics. A generic failure appeared. |
| Gripper | 4 | 101.7 | Text fallback. Two schema rejections followed by an outline rejection. |
| Solenoid 1 | Unknown | 3.5 | The app asked for the view to settle. The WebView reported a settled frame when inspected after the failure. |
| Damper 2 | Unknown | 48.9 | The local model process failed to finish. No verified turn metrics. |
| Solenoid 2 | 4 | 81.6 | Text fallback. One schema rejection and two contact rejections. |
| Damper 3 | 2 | 78.0 | Four playable cues. The first two captions matched the visible vertical seal and upper hinge. The bearing, upright label and stream clearance passed. |
| Wedge | 2 | 57.2 | One schema rejection, then four playable cues with the roller round and tangent inside the guide. The caption mentioned a wet surface without supporting evidence. |

Two of seven submissions produced playable scenes. Of the four first submissions only the wedge produced a scene and it required two calls. Two submissions fell back to text and three lacked verified turn metrics. The sample is too small to estimate an overall success rate. Across both builds the tests added twelve chats. After testing, all original records still matched both backups, integrity and foreign key checks passed, and the final wedge chat was active.

The successful damper scene uses a different surface treatment but a similar palette and camera composition. Its captions are consistent with the first two poses. The live evidence cannot distinguish correct model wording from a local repair. The regression test exercises the repair directly.

This build passed TypeScript, 306 repository tests and the Edge playback suite. The native metrics test ran on 0.15.46. The subsequent changes concerned the controller and application version. The full native suite was not repeated.

## Installed comparison · 0.15.46

The Windows x64 installer upgraded 0.15.45 in place. The executable matched the release output after accounting for Tauri's NSIS marker. All 21 controller files matched by hash. The profile retained its active chat, 284 original session heads and drafts, 826 messages and 326 event hashes. SQLite integrity and foreign key checks passed.

Installer SHA-256 `5CFC1FDBB23D559FA0D0E095CAC7D243D47AAE6445781ABC6988BB4D40902B1A`.

### What the checks cover

The [WebView measurements](../tools/evaluation/src/contact-probe.mjs) use the rendered SVG after the camera and component transforms. The wedge check measures the radius against the perpendicular distance to the finite slope, checks roundness and compares both sides of the stem with the guide. The damper check measures the pivot, blade tip and two stream marks against the walls. A successful cycle requires a closed blade at each end and a crossing while open.

The automated Edge fixtures sample 25 times on each of three transitions in each direction. All 150 incline samples and 150 passage samples passed. These samples exercise interpolation on controlled inputs. Installed checks inspect the settled cues of each generated explanation. They cannot establish general collision avoidance or physical accuracy for arbitrary artwork.

### Live results

Each submission uses a fresh chat in Auto with DeepSeek V4.1 Flash Free. Calls include internal retries. Time starts at Send. The gripper question was added after the application was built to check general drawing without a dedicated mechanism. The other four questions repeat earlier trials. These qualitative trials leave the correctness score unset.

| Prompt | Calls | Time to scene | Observation |
|---|---:|---:|---|
| Wedge | 1 | 38.0 s | Seven actors. The round roller stayed tangent at all four cues and the stem moved inside the guide. The cap detail was very small. |
| Damper | 1 | 46.3 s | The clearance cycle, pivot and moving label passed. The first caption said horizontal while the blade was vertical. The next caption placed the hinge on the wrong wall. |
| Gripper | Unknown | — | No verified turn metrics after 78.9 s. No playable result. |
| Solenoid | Unknown | — | A notice asked for the view to settle after 3.8 s. Provider delivery was unconfirmed. |
| Conveyor | 1 | 56.0 s | Four grounded cues, tracked upright label and aligned bearing. A second package was not verified. |

The [five records](trials-0.15.46.json) give three verified single-call scenes. The two unconfirmed submissions count against first-submission success. No drawing rejection was recorded for the three successes. The wedge and damper now use constrained motion, so their improved call counts cannot establish an improvement for free layouts. Both drawings still favor dark backgrounds and warm moving parts.

## Installed comparison · 0.15.45

The [eight trial records](trials-0.15.45.json) cover six initial submissions and two fresh resubmissions. All six questions eventually produced playable scenes. One initial submission produced a verified scene in one call. The initial solenoid call count remains unknown.

The 0.15.44 installation failed resource verification before a prompt was sent. A concurrent debug build had replaced the staged provider during release packaging. The 0.15.45 installer restored the expected executable and all 21 controller files. Verification found all 276 pre-upgrade sessions, 806 messages and 320 event hashes unchanged before the new live tests.

The first three prompts repeat the questions that exposed issues on 0.15.43. The fourth, a wedge actuator, was introduced after the implementation was built. It uses general scene authoring. All trials use fresh Auto chats with DeepSeek V4.1 Flash Free. Time to scene starts at Send. The script checks settled cues. A successful playback check does not prove contact throughout motion.

| Prompt | Calls | Time to scene | Observation |
|---|---:|---:|---|
| Open belt | 2 | 57.41 s | Both labels cleared the belt at all four cues. The belt wrapped both pulleys, with aligned axes and the expected angular ratio. No drawing rejection was recorded. |
| Solenoid | Unknown | No confirmed scene | A notice appeared without a verified turn record after 2.85 s. The cause and whether the provider was contacted are unknown. |
| Conveyor | 2 | 68.10 s | One contour rejection. The package stayed grounded for four cues. The third cue showed a connected post, raised arm and matching caption. The second waiting package was absent. |
| Wedge actuator | 3 | 72.64 s | A schema rejection and a motion rejection preceded five cues with a ram, wedge, follower and deck. The roller looked elliptical at full stroke. A distinct guide was missing and the drawing does not establish continuous contact. |
| Solenoid resubmission | 3 | 87.87 s | One motion and one contact rejection. The spring visibly joined the fixed seat to the flange. Its span shortened and returned in drawing coordinates. The shaft already extended through the coil in the rest cue, so the drawing is ambiguous about entry into the coil. |
| Friction wheels | 1 | 23.97 s | The rims touched throughout four inspected cues. Bearing alignment and the signed angular ratio passed. |
| Damper | 4 | Text only | One contact rejection followed by two outline rejections. The response fell back to text after 80.04 s. |
| Damper resubmission | 4 | 79.39 s | Two rejections, for contour and validation. The bearing aligned. The moving label check failed. Cue three showed an unlabeled flap and a detached air arrow instead of flow through a passage. |

The label check samples 257 points along the belt at every settled cue and accounts for its stroke width. The spring check compares pin separation in local drawing units to remove camera zoom. It requires two painted endpoints, at least three cues, shortening, and recovery of the original span. Neither check evaluates the quality of narration.

Across the same five questions as 0.15.43, three initial submissions on 0.15.45 produced scenes. Only the friction wheels did so in one confirmed call, compared with three of five on the earlier build. Adding the new wedge prompt gives four scenes in six initial submissions. Resubmissions are excluded from these counts. These results do not establish better first-call reliability. The presence of outline errors in two families warrants more specific diagnostics before relaxing geometry checks.

The Windows installer SHA-256 is `F9913B15562C80A452F5B97E4F7C39BF310B818DE5D341A9E252085DF4203AF9`. The final local checks passed 301 repository tests, TypeScript, Edge film and scene smoke tests, and 54 native tests. Two native opt-in live cases were ignored. The installed Auto trials above exercised the saved connection separately. The first web smoke run failed to reload during the production build and passed against the completed files. The packaged provider admission test passed and hashes agreed across debug, release, staging and installation.

## Installed comparison · 0.15.43

The [five recorded trials](trials-0.15.43.json) used fresh Auto chats on Windows with DeepSeek V4.1 Flash Free. All five produced scenes and passed playback checks. Three used one provider call. The belt, friction, solenoid and damper questions were new to the installed comparison. The conveyor repeated an earlier prompt. Some of the questions also appear in development tests, which limits what we can infer about unfamiliar prompts.

| Prompt | Calls | Time to scene | Observation |
|---|---:|---:|---|
| Open belt | 1 | 40.15 s | A small driver below a large output. Both wraps and the angular ratio passed. The top belt span crossed the motor label. |
| Friction wheels | 1 | 38.19 s | The rims touched, the axes stayed aligned and rotation reversed with the expected radius ratio. |
| Solenoid | 3 | 58.24 s | Motion and contour rejections preceded the scene. Both ends of the rod touched paint, yet the separate spring graphic had a free end. The narrated stop was missing. |
| Damper | 1 | 42.66 s | A pivoting assembly, three actors, an aligned bearing and an upright tracked label. |
| Conveyor | 4 | 75.35 s | Two contour rejections. The package stayed on the belt at four cues. The support hung above the bed and the caption described a visibly raised gate as down. |

The comparison separates successful rendering from physical correctness. The previous version had one single-call scene in four initial submissions on different questions. The sample sizes and different prompt mix preclude a direct rate comparison. The two drive examples use a rigid no-slip model. The belt is a stationary outline with rotating pulleys. No measurements of belt stretch, torque or slip are implied.

## Installed comparison · 0.15.42

The [six trial records](trials-0.15.42.json) cover four fresh Auto prompts and two separate resubmissions using the saved DeepSeek V4.1 Flash Free connection. Two of the four initial submissions produced a scene. Only the impeller did so in one provider call. Each resubmission produced a scene in one call. These few observations cannot establish an improvement in the general first-attempt success rate.

| Submission | Calls | Time to scene | Installed observation |
|---|---:|---:|---|
| Blower | Unknown | No confirmed scene | No verified metrics after 49.99 s. The driver subsequently changed to require continuous inactivity before ending a turn with no visible result. The precise cause remains unknown. |
| Impeller | 1 | 38.63 s | Four blades, a visible moving marker and a growing trail. The casing and outlet contained the sampled trail. |
| Conveyor | 3 | No scene | The run recorded one drawing rejection and ended in an error after 116.40 s. There was no commit. |
| Drawbridge | 2 | 48.01 s | One drawing rejection. The third cue showed a raised road deck and a sailboat on channel water. The caption used the same names. |
| Blower resubmission | 1 | 40.16 s | Six curved blades. The marker reached the painted outlet. The route stayed within the sampled fills. |
| Conveyor resubmission | 1 | 43.01 s | The package cleared the arm in the inspected third cue. The caption and label both named the package. The support looked fragmented and there was only one package. |

All four completed scenes passed keyboard cue stepping, replay, pause, resume, final seek and bearing alignment. Both crossings showed upright moving labels and contact in all four settled cues. Both outlets contained the final marker, whose minimum measured dimension was 28 CSS pixels. The rendered trail endpoint matched the marker at each cue. The driver sampled 201 points along each final trail against the SVG fills. The separate Edge fixture sampled the moving marker at 99 times. These checks do not establish continuous fluid physics, contact with each moving blade or comprehension. Both generated flow scenes used a similar composition with a right-hand outlet. The pale impeller trail could use more contrast. The conveyor caption retained mixed capitalization from the labels.

The Windows x64 installer SHA-256 was `983B34E047FA8D757F8EAB5DDBD2AEFF001440CE6AF53F05CFA24C22A5BC8A8B`. The installed executable matched after accounting for the NSIS marker and all 21 controller files matched. TypeScript, all 293 repository tests, Edge film checks, Chromium smoke checks and the Windows release build passed. Vite reported a large chunk. Native Rust tests, CI and local voice timing were not rerun. No provider secrets or conversation bodies are included in the trial records.

All 256 original session heads and drafts, 754 messages and 305 event hashes from before 0.15.40 remained unchanged after all three builds. SQLite integrity and foreign keys passed. The 15 synthetic trials added 15 sessions, 37 messages and 10 events. The final test chat remained active.

## Relative discharge and crossing clearance · 0.15.41

The [five installed trials](trials-0.15.41.json) include the unconfirmed impeller turn and its separate retry. Each of the three successful scenes passed cue navigation, replay, pause, resume, final seek and pivot alignment. A geometry check alone cannot determine whether the explanation is faithful.

| Prompt | Calls | Time to scene | Observation |
|---|---:|---:|---|
| Impeller | Unknown | No scene | No verified turn metrics. The app displayed a notice after approximately 3.75 s. |
| Conveyor | 2 | 53.60 s | One drawing rejection. All four cues passed ground contact and the label stayed upright. There was a gap in the painted bearing support. The caption said the rectangular package rolls. |
| Blower | 4 | No scene | Three rejected drawings. The app returned text after 100.57 s. The generated explanation reported a problem identifying the outlet and tracer. The exact rejection reason was unavailable. |
| Drawbridge | 3 | 69.72 s | One drawing rejection. Hull contact passed at all four cues and the deck label tracked upright. The water surface was called a quay-road. |
| Impeller retry | 1 | 43.50 s | The marker reached the outlet. Minimum marker dimension was 28 CSS pixels. Its trail passed all 201 sampled positions and tracked the marker at each cue. |

Two local reproductions showed that the controller mistook the eye and the rotor rim for additional stationary actors. This demonstrates a failure mode, without identifying which of the three live blower drawings encountered it. Installer SHA-256 was `B55AB0B51F84D872F02E8D2EFCAB59AB8D4F837610F16102CED01B522E365A3C`. The installed executable and all 21 controller files matched. Of 291 repository tests, 289 passed in the initial run. Both failing tests passed on a 14-test guest and model rerun with the original limits. Both browser suites passed.

## Role and trajectory checks · 0.15.40

The [installed trials](trials-0.15.40.json) used fresh Auto chats and DeepSeek V4.1 Flash Free. None produced a scene on the first call. Three produced scenes after repair. All three passed cue stepping, replay, pause, resume, final seek and bearing alignment.

| Scene | Calls | Time to scene | Observation |
|---|---:|---:|---|
| Conveyor | 2 | 55.43 s | The third caption and label both named a package. All four cues passed belt contact and the arm label moved upright. The gate appeared to close early. |
| Drawbridge | 2 | 79.67 s | The raised deck label tracked upright. All four cues passed hull contact. The caption said the sailboat rolls. |
| Impeller | 5 | No scene | The app returned text after three rejected drawings. The turn lasted 114.56 s. |
| Blower | 3 | 87.94 s | The marker reached the outlet. The trail passed 201 rendered fill samples and the end tracked the marker at each cue. The path doubled back and the hub obscured much of the rotor. |

These observations informed the next revision. The current diagnostic counts cannot identify the exact cause of each rejected drawing. The installed 0.15.40 executable and 21 controller files matched the local package. Installer SHA-256 was `6DEB5DB7CF4E5CB98C7FE848A22CF9C64AC45DABB1827ACCDBACBC786EA24151`. Type checking, Edge film and Chromium scene checks passed. Three repository checks failed while packaging was running. The standalone rerun passed all 288 tests with the same guest execution limits.

## Crossing and outlet reruns · 0.15.39

The [four final installed trials](trials-0.15.39.json) used the same synthetic Auto prompts and saved DeepSeek V4.1 Flash Free model as 0.15.38. All four produced interactive scenes. The conveyor and impeller succeeded in one call each. The other two required one rejected drawing and one further call each. These individual observations do not establish a general success rate.

| Scene | Time to scene | Cues | Installed observation |
|---|---:|---:|---|
| Drawbridge | 54.68 s | 4 | Hull contact passed at all four cues. The raised deck lacked a moving label. |
| Blower | 56.28 s | 5 | The air marker reached the outlet. The smallest measured marker dimension across cues was 17 CSS pixels. |
| Conveyor | 40.35 s | 4 | The package touched the belt at all four cues. The arm label moved upright. The third caption called the parcel a cart. Only one parcel was depicted. |
| Impeller | 39.54 s | 4 | The water marker reached the outlet and measured at least 17 CSS pixels. The last caption repeated the description of exiting. |

All four passed keyboard cue stepping, replay, pause, resume, final seek and bearing alignment. The four qualitative examples have no numerical correctness score. The endpoint check does not establish a continuous path through a duct. Captions were inspected in the rendered scenes. Audio timing was not measured in this series. The new blower and conveyor questions exercise two existing mechanism families. Human comprehension and broader visual generalization remain open.

The installed 0.15.39 x64 build matched the executable after accounting for the installer marker and all 21 controller files. Installer SHA-256 was `3B2D5BB1E3E38AEE68096D5D2D68ABD6F67154B2ADB485C6FD5584C41605C9DB`. Type checking, web and Windows release builds, all 285 repository tests, the Edge film suite and Chromium scene smoke test passed. Vite reported a large bundle chunk. The native Rust test suite and Windows CI were not run for these two builds.

Both upgrades retained the active chat before trials. SQLite integrity and foreign keys passed after all eight attempts. The initial 248 session heads and drafts, 734 chat messages and 299 event hashes matched the backup. The eight test chats remain in history, with the last impeller chat active.

## First contact and arrival trials · 0.15.38

The [four installed runs](trials-0.15.38.json) used the saved DeepSeek V4.1 Flash Free connection in fresh Auto chats. The first two prompts repeated known failures. The conveyor and blower were new questions, each using a mechanism family already under test.

| Prompt | Outcome | Observed limitation |
|---|---|---|
| Impeller | Two calls, 49.79 s to the scene. The final marker center was inside the painted outlet. | The marker was difficult to distinguish from the outlet. |
| Drawbridge | Five calls, three rejected drawings and a text response. | No usable scene. The exact rejected fields were not retained. |
| Conveyor stop | Two calls, 45.99 s to the scene. The package touched the belt at all four cues. | The rotating arm passed into the belt. The upright moving label check failed. |
| Centrifugal blower | No verified turn metrics. | Neither generation nor the request count could be confirmed. |

The two delivered scenes passed stepping, replay, pause, resume, seek and bearing checks. The installer SHA-256 was `AA04EBF501A86D3B02CCCAAAD44C1F6BFE62047507C48DBAD672868285DD3FA3`. All 284 repository tests and both browser suites passed. The installation retained the active chat, 248 session heads and drafts, 734 messages and 299 event hashes. The executable and 21 controller files matched.

The installed test measures contact independently of the compiler. It samples the lowest filled rider path in screen space and uses SVG fill tests on both sides of the boundary with a tolerance of 0.25 CSS pixels. A grounded cue means at least one such contact. The outlet check projects the first filled tracer path's bounding box center into the outlet's local coordinates. These checks use the compiler's surface and rider names and the requested tracer and outlet identifiers. An absent measurement gives no confirmation. The independent Edge test also samples the curved rider at 25 positions during motion.

## Visibility and tracking · 0.15.37

The [three final installed runs](trials-0.15.37.json) used the same free DeepSeek connection and Auto setting. Each took one request and produced four cues, with no rejected proposals. On the previous build the same three questions took six requests in total. This is one observation per question per version, with changing provider latency and generated content. It does not establish the probability of first-call success.

| Prompt | Time to scene | Observed in the installed app |
|---|---:|---|
| Parking gate | 37.62 s | The car remained visible above the road. The arm label moved with the raised arm and stayed upright. The local speech start event arrived in 301 ms. |
| Impeller | 43.26 s | Six visible blades turned around the bearing. The last caption continued to the outlet while the marker ended near the upper rim. |
| Drawbridge | 39.11 s | The deck label moved upright. The sailboat passed the raised deck, with a visible gap between the hull and waterline. |

All three passed stepping, replay, pause, resume, final seek and bearing alignment. The two hinge trials also passed the installed label check. This requires a displacement greater than five drawing units between distinct arm angles after removing camera motion. The Edge fixture independently samples the rendered label and painted arm at 25 points, checks upright orientation and verifies travelling geometry at the middle of the cue. No numerical correctness score applies to these qualitative trials. Mechanical realism and the timing of each spoken word remain unverified.

The 0.15.37 x64 installer SHA-256 was `B19A9B1531B7E6F68B75F1D4516EB968902529AEF60A4DB65118F1BB40E138AE`. Type checking, production packaging, 282 repository tests, the Edge film suite and Chromium scene smoke test passed. Vite warned about a large chunk. The native Rust suite and Windows CI were not rerun. The executable and all 21 controller files matched after installation, accounting for the installer marker. Both upgrades retained the active chat before tests. SQLite integrity and foreign keys passed after all seven trials. The original 241 session heads and drafts, 713 messages and 291 event hashes remained intact. Seven trial chats remain in history with the last drawbridge chat active.

## Movement and local speech · 0.15.36

The [four installed trials](trials-0.15.36.json) used Auto with the saved DeepSeek V4.1 Flash Free connection. All four passed the playback check. The hinge and wheel bearings stayed aligned. The timing below measures from sending the question until the scene appeared. It excludes the playback inspection.

| Prompt | Calls | Rejected drawings | Time to scene | Review |
|---|---:|---:|---:|---|
| Parking gate | 2 | 1 | 74.55 s | A lane covered the vehicle and the label stayed low. The local voice started in 348 ms on replay. |
| Impeller | 1 | 0 | 41.45 s | The marker reached the blade tip at cue three. Only one blade was visible. |
| Drawbridge | 3 | 2 | 52.55 s | The raised deck had an upright label. The boat appeared above the waterline. |
| Lift | 2 | 1 | 59.81 s | The visual specialist failed at the parts stage. Both standard views gave the correct four height and remaining distance pairs. |

The x64 installer SHA-256 was `F393236462B80684777CBDDC0E5DC673471E3541A1DB93C5FC389B0C59485A04`. All 281 repository tests passed. The first speech browser test used the previous scene's locator. It passed after correcting that selector. The installed app and 21 controller files matched the build. The upgrade preserved the active session, 241 session heads and drafts, 713 messages and 291 event hashes.

For an opt-in local speech check, set `$env:DYUI_VERIFY_SPEECH='1'` before running `node tools/evaluation/src/installed.mjs --live gate delegated` on Windows. The runner can speak part of the first cue and create a chat. It records time to the local speech start event, waits for visible progress while speaking, pauses and turns voice off. An unavailable voice records null. The browser fixture controls word events and cancellation. Neither check assesses pronunciation or human-perceived synchronization.

## Playing a newly committed scene

The installed driver distinguishes completion of the display animation from availability of the verified cue controls. It steps through each cue by keyboard. The extended check replays the final cue sequence, pauses to sample the held progress, resumes until progress changes and seeks back to the last cue. A recorded `playbackVerified` means the installed controls passed this sequence. Results before this check have no such field.

For the gate and impeller prompts, each moving hub is compared with its stationary bearing in screen space to a tolerance of 0.25 CSS pixels at each settled cue. The driver counts angle changes separately from path deformation. The camera can move without earning credit for a mechanical rotation. Neither prompt has a numerical correctness score.

### First installed trials · 0.15.32

The [four trial records](trials-0.15.32.json) include one unconfirmed gate attempt and one impeller response that returned text after three drawing rejections and four calls. Neither yielded a verified visual. The lift and encoder each produced a scene on the first request. Their initial presentations took 36.36 and 44.64 seconds respectively. Both allowed immediate inspection of all four cues. Both pairs of readings and histories matched. Both cable attachments touched the painted lift surfaces. The encoder had three labelled components and four connected ports.

The installed x64 build had SHA-256 `4879CCFD3F97F6FA916CEDF61D6E5BE537242B6634204C0E9274CC931D5A92E6` for its installer. All 274 automated tests passed. Edge tests covered delayed and rejected acknowledgements, bounded recovery, manual retry, keyboard cue navigation, cable contact and the bearing of a five-blade wheel.

### Fixed-axis authoring · 0.15.33

Of [three live generations](trials-0.15.33.json), the impeller yielded a five-actor scene in two requests after a drawing rejection. Initial display took 49.15 seconds. The six-blade wheel rotated around its bearing. All four cues, replay, pause, resume and final seek passed. The eye illustration was offset from the actual axis and a large water marker covered part of the wheel. The gate returned text after three drawing rejections. The lift needed four requests. It returned two standard views after an artwork rejection. Playback passed and both sets of readings were correct.

All 275 tests and both Edge suites passed. The installer SHA-256 was `881AD14189C2EFDA2BA70C03837F0E223C8690FE7983424525A640C01C2A6BCB`. A subsequent deterministic gate case showed how a valid raised arm could place the computed camera pivot outside the canvas. The original provider bodies were not retained, so this does not establish which constraint rejected the live gate.

### Camera fit and mounting · 0.15.34

In [four installed attempts](trials-0.15.34.json), all three delivered scenes passed the playback sequence. The impeller took one request and 38.95 seconds to display. Its inlet lined up with the pivot. The rotor had five repeated paths, but inspecting the saved coordinates showed they duplicated a concentric disc. Only one blade was visible. The illustrated outlet was disconnected. This trial failed visual review despite the motion check passing. The gate returned text after three drawing rejections. The lift returned correct paired charts after a geometry rejection. The encoder delivered a custom scene on the first request with correct readings and histories. The installer SHA-256 was `73F60556A2248C7681F822E0B6F33110208D1B6E3B9BF91C9DEBB087F684AC6F`. The 277 tests and both Edge suites passed.

### Shared hinges and blade repetition · 0.15.35

Both [installed trials](trials-0.15.35.json) used DeepSeek V4.1 Flash Free in fresh Auto chats. Both scenes appeared without reopening. Each required three provider calls including two rejected drawing proposals. The numbers below are individual observations.

| Prompt | Time to scene | Rendered observations | Visual review |
|---|---|---|---|
| Hinged parking barrier | 50.23 s | Three actors, a fixed bearing, a turning arm, four changing paths and four cues | The arm clears the vehicle. The car silhouette is rudimentary. The arm label remains near the lowered position during the raised cue. |
| Centrifugal impeller | 50.53 s | Five actors, one fixed bearing, four visible blades, two changing paths and four cues | The smaller water marker leaves the blades visible. The inlet overlaps some of the wheel. At cue three the marker is still near the blades while the caption describes the casing wall. |

Both passed keyboard stepping, replay, pause, resume, final seek and bearing alignment. Neither is a validated physical simulation. The earlier raw records include failed and unconfirmed attempts. Across 0.15.32–0.15.35, 9 of 13 attempts delivered scenes, 3 returned text and 1 was unconfirmed. All nine delivered scenes could be inspected without a restart. The seven scenes on 0.15.33 and later also passed the extended playback check. This is a small, iterative sample on one Windows machine.

The final x64 installer SHA-256 was `5E4D02BFC216588D9A46BA3526AEE6374BB16EBFAC6A5436401B29233024EF62`. Type checking, the production Windows build, all 278 tests and the Edge film and scene suites passed. The installed executable and 21 controller resources matched the build after allowing for the NSIS marker. The native Rust suite was not rerun in this series. SQLite integrity and foreign keys passed. All 228 original session heads and drafts, 680 messages and 280 event hashes were preserved. Thirteen test chats remain in the profile with the last impeller scene active.

## What changed after Step 32

The 0.14.1 cooling run recovered the computed values but rejected the specialist proposal. In 0.15.0, separate counters distinguished transport, response, truncation, tool, argument, parts, motion, format and validation failures. The installed retry failed while decoding parts. We did not save provider output, so the exact malformed field is unknown.

Version 0.15.1 introduced a bounded drawing string. Version 0.15.2 adds a shorter way to bind a fill to a signal and separates optional static details from the complete moving object. For example, the following binds the liquid level to a verified signal named T.

```text
rect tube 152 20 24 124 #287aa2 8
level liquid 160 23 8 120 #f95435 T
circle bulb 164 145 12 #f95435
```

The specialist chooses the composition, geometry, colors, paths, motion channels and companions. The controller checks shape fields, assigns each target from its own declaration, looks up the actual signal and evaluates the motion across observed states. Off-canvas or static art, duplicate IDs, invalid signals and conflicting motion fail closed. The original typed and tuple proposals remain readable. There is still at most one specialist request per eligible turn, with a 2,048 completion token budget and a 30 second deadline. The opening remains provisional.

The level is a **relative indicator over the observed range**. The smallest observation keeps a visible fill of up to four pixels. The tallest fills the supplied height. The numeric labels and history retain the actual units. A `level` declaration cannot supply extra samples. For a translating shape, the specialist supplies the channel, key and two limits. The app derives all intermediate readings. A second validation pass includes optional details. Settings and the evaluation summary indicate when only the primary drawing was accepted. Invalid primary art still triggers the verified fallback.

## Run the comparison

Use an authorized Windows test account with the release installed, Node and the repository dependencies available, DyUI closed and a saved DeepSeek Chat Completions connection. Run on a trusted machine. The runner temporarily enables a localhost WebView debugging port. It uses separate WebView storage **and the current DyUI database**. Each live trial sends a fixed synthetic question, may consume quota, creates or reuses a blank chat and leaves that chat in history. The driver checks for a blank Auto chat and a DeepSeek model before sending. Keep the app in the foreground.

```powershell
node tools/evaluation/src/installed.mjs --live graph original
node tools/evaluation/src/installed.mjs --live graph director
node tools/evaluation/src/installed.mjs --live graph delegated
```

Repeat with `cooling` for the moving thermometer, `cart` for constant velocity on a 12 m rail or `transfer` for conservation of volume. The transfer question asks for a history without requesting artwork or animation. It checks the ordered pairs (10, 1), (8, 3), (6, 5) and (4, 7) in liters in each view. The exact questions are in [score.mjs](../tools/evaluation/src/score.mjs). Rotate order across repetitions. Keep the model, provider, effort, viewport, app build and machine fixed. Record exceptions. These are three conditions of **one current binary**.

| Condition | Enabled path |
| --- | --- |
| original | General scene tool route with compact routing, opening and delegation disabled |
| director | Compact routing and eligible local opening, no specialist |
| delegated | Normal adaptive policy, including the option to skip the specialist |

A process setting only affects fresh eligible turns. The driver checks the variant echoed by the native metrics channel. Missing confirmation is recorded as unconfirmed. Startup or blank-chat failures before Send exit with a diagnostic and produce no timed trial. Record those separately. A trial after Send writes a new JSON file under `target/trials`. A nonzero exit during inspection needs review even if a scene arrived. Optional `DYUI_CAPTURE_SCENE=1` stores a local field screenshot under target, outside the study record.

## Score and interpret

Collect the trial objects for one version and model in a JSON object with a `trials` array. Include every timed attempt. Reproduce the [0.15.0 pilot](trials-0.15.0.json) offline with the following command.

```powershell
npm.cmd run evaluation -- docs/trials-0.15.0.json
```

- Times start at Send, excluding launch and chat preparation. The first visible opening and first scene are polled at roughly 140 ms intervals. End-to-end elapsed time includes a settling delay of about 1.1 seconds, excluding cue inspection. First commit comes from the worker's separate clock. A missing opening has no latency sample.
- A delivered scene requires a confirmed commit and a displayed node. Failures, text answers and interrupted trials remain in the denominator for delivery. The sum of reported usage across attempts, including failed ones, is divided by delivered scenes. Unknown usage or zero deliveries gives no estimate. Optional `usdPerMillion` requires verified numeric `input` and `output` rates. No dollar inference is made from a model name.
- Graph scoring checks observed output prefixes, non-regression, consistency of a nonempty queue with the next vertex and the final empty queue with A,B,C emitted. It does not establish the quality of the explanation. Cooling compares the four temperature and difference pairs against (90,70), (55,35), (37.5,17.5) and (28.75,8.75). Unrecognized readings are unscored. Custom motion requires a matching artwork ID with a changed SVG bounding box across cues. This proxy cannot detect all motion or establish that the artwork explains the right mechanism.
- For a consenting participant, show the scene without revealing the mode, then run `node tools/evaluation/src/quiz.mjs target/trials/<id>.json`. Each task has two short transfer questions. Append the returned score object to the study's optional `assessments` array once per completed assessment. Do not save participant names or typed responses. A blank response withdraws the assessment. Counterbalance the tasks and avoid repeating the same quiz for one person. Automated correctness is reported separately from human comprehension.

## Stronger visual checks from 0.15.4

Read the instrument and history separately at every cue. The cart reference pairs are (0,12), (4,8), (8,4) and (12,0) in meters. An incorrect readable value fails the check. Missing or ambiguous labels leave it unscored. The first 0.15.4 cooling trial included both part and room temperature, which the evaluator confused. The corrected evaluator ignores explicitly labeled ambient temperature for the part reading. The first result remains unscored.

Track each SVG mark by ID. Count changing boxes as moving. Give trajectory credit when at least one dimension or position changes by one drawing unit or more and follows the normalized reference sequence within 0.05 units across all four cues. The test accepts reversed travel. It cannot prove physical direction, artistic quality, semantic relevance or visible motion when a shape is covered. Inspect the actual scene too. Older trial files lack these trajectory counts. Do not interpret missing measurements as zero motion.

Record first-choice artwork, alternate artwork and standard fallback separately. Alternate artwork comes from the same specialist response. The broker checks it independently and reports the first design's failure under `recoveredFrom`. Optional detail rejection and rigid repositioning have their own flags. The specialist still has a single request with the original time and token limits.

## Installed pilot results

These are individual engineering checks using the saved DeepSeek V4.1 Flash Free connection. No human assessments or verified price schedule were supplied. Samples are too small to rank the approaches.

| 0.15.0 task | Route | First opening | Scene | Calls | Input + output tokens | Observed outcome |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Graph | Director | — | 29.47 s | 1 | 1,704 + 2,892 | Six cues passed |
| Graph | Delegated | 50.73 s | 61.33 s | 3 | 4,707 + 3,700 | Staging accepted, six cues passed |
| Graph | General | — | 52.69 s | 3 | 24,593 + 2,856 | Six cues passed |
| Cooling | Delegated | 38.56 s | 55.99 s | 2 | 2,828 + 4,739 | All readings passed, parts rejected, no custom motion |

The [0.15.1 retry records](trials-0.15.1.json) show why a successful scene is insufficient evidence of a successful drawing. Both installed runs produced all eight correct values. The first rejected motion and the second rejected parts. Neither produced custom motion. Openings appeared at 24.88 and 25.62 seconds. Final scenes appeared at 42.13 and 40.94 seconds. The two trials averaged 7,087.5 tokens per delivered scene.

In a temporary native test profile, an end-to-end question did not invoke the visual specialist. Two isolated specialist attempts with a fixed verified model failed validation and motion decoding respectively. A structural trace showed extra numeric arguments after motion ranges and a design with 17 shapes. After introducing the shorter level declaration and separating decoration, the isolated check passed. These development probes are excluded from the installed comparison. The temporary code was removed before packaging.

### Installed 0.15.2

The [cooling trial records](trials-0.15.2.json) use the same question for each mode. The first delegated scene had eight custom shapes. The thermometer fill heights were 116, 52, 20 and 4 drawing units, with its base fixed at 136. A second rectangle moved horizontally through 176, 216, 236 and 246. Both changes followed the halving intervals. The graph and the drawing showed the final readings of 28.75 °C and an 8.75 °C difference. The geometric check does not show whether a viewer understands the second rectangle.

| Cooling route | First opening | Scene | Calls | Input + output tokens | Observed outcome |
| --- | ---: | ---: | ---: | ---: | --- |
| Delegated | 51.77 s | 66.23 s | 3 | 3,856 + 8,685 | Full artwork accepted, two moving shapes, eight correct values |
| Director | — | 43.94 s | 2 | 20,010 + 5,323 | Eight correct values, no custom geometry detected |
| General | — | — | 4 | 38,496 + 4,944 | Text after 67.88 s, no committed scene |
| Delegated repeat | 30.98 s | 46.88 s | 3 | 4,266 + 3,396 | Validation fallback, eight correct values, no custom motion |

Delegation thus delivered two scenes at 10,101.5 tokens per scene, but only one showed verified custom motion. The general route's token count remains visible even though cost per successful scene is undefined. The validation category on the repeat does not identify the exact field. It would be incorrect to attribute it to a particular coordinate or signal.

### Installed 0.15.3

The controller can now repair a small overrun by repositioning the complete trajectory. A test moved the mechanism up eight units to keep the moving circle inside the illustration. Its fill heights, track offsets and numerical readings were preserved. Oversized travel, an impossible placement and an unknown signal were rejected. The new `fitted` flag distinguishes successful repairs from first-pass acceptance. A `signal` rejection means an undeclared key. A `geometry` rejection covers invalid motion binding or a failed frame check after decoding.

The [two installed runs](trials-0.15.3.json) delivered all four temperature and gap pairs in both scenes. Run one showed an opening at 26.72 seconds and a scene at 37.19 seconds. Nine custom shapes appeared. Two fills changed through 88, 40, 16, 4 and 18, 10, 6, 4 drawing units respectively. Run two showed the opening at 43.05 seconds and the scene at 61.00 seconds. Its art failed geometry validation. The verified fallback preserved the readings. Average usage was 7,202 tokens per delivered scene.

Only one of these two trials produced custom motion. Neither reported a successful automatic fit. The fit is verified in tests, and its effect on live acceptance remains unmeasured. Keep the rejection gate. Before adjusting the policy again, distinguish motion binding, frame bounds and layout review in a larger sample with multiple independent tasks. Do not infer a cause for a particular rejection from a category alone.

### Installed 0.15.4

The [four installed trials](trials-0.15.4.json) ran in the order cooling fallback, cart fallback, cooling fallback and cart acceptance. All four delivered scenes. Three could be scored and had correct readings on both views. The three rejected proposals failed during part decoding. Separate temporary native probes accepted artwork on fixed verified samples. A complete temporary-profile turn did not record an accepted visual proposal. Development probes are excluded from the installed counts.

The accepted cart had 19 shapes. Six changed in step with the readings, but several pieces ended up bunched together. The previous instruction let independent shapes target the same absolute limits, so their different offsets could disappear. This led to a shared displacement for the complete moving assembly. The two cooling trials and first cart trial do not count as successful custom motion.

### Installed 0.15.5

The specialist gets a shorter set of instructions for translating machinery. A drawing such as `shift x 280 0; rect deck 45 70 85 28 #3288CA; circle a 60 101 10 #FFD057; circle b 115 101 10 #FFD057` uses the observed signal named x to translate every part by up to 280 units. The agent chooses the shape, dimensions, palette and displacement. The backdrop stays still. This operation applies to a complete drawing of rectangles, lines and circles. Paths can appear in the backdrop. Combining a shift with a second motion inside the same assembly is rejected.

The [0.15.5 trials](trials-0.15.5.json) delivered motion four times. Both carts kept their wheels and body apart. Seven marks in each cart followed the expected sequence. The first cart touched the right edge. The first cooling design had three matching marks, but the labels displayed a literal `{tick}` and the evaluator did not recognize “Temp”. That trial remains numerically unscored. The second cooling design recovered from a part decoding error using the alternate. Its two moving shapes followed the expected sequence. That recovery is a simpler depiction than the first choice.

### Installed 0.15.6

Signal roles stay fixed through playback. A trailing time placeholder such as `Temp at {tick} min` becomes `Temp` before duplicate-name checks. Unresolved variables in other signal names or units are rejected. Captions can still use computed placeholders. Earlier committed scenes keep their original content.

[Three trials](trials-0.15.6.json) delivered correct readings in both views. The cart fell back after an argument error. In the first cooling trial a rejected drawing was replaced by a single pulsing mark. It tracked the signal correctly but failed to depict the thermometer. The second cooling trial displayed 23 shapes with four matching moving marks. This difference is why the numerical score alone cannot establish visual quality.

### Installed 0.15.7

Compact drawings now need at least two rendered marks. A lone pulse cannot pass on its own. The specialist receives more specific guidance for an independent alternate illustration, with a connected bulb for a requested thermometer and a moving body and wheels for a cart. The mark minimum is a basic safeguard. Two marks can still make a poor illustration.

The visual tool parser first tries strict JSON. If that fails it can escape raw tabs and line breaks in quoted strings, then parses the entire document again. Incomplete documents and trailing content remain errors. The earlier argument failure is recorded by category only. Its exact cause is unknown.

[All three trials](trials-0.15.7.json) produced custom motion with correct readings at every cue in both views. The first cooling scene kept 14 marks, four moving. The cart moved all nine parts together after fitting. The second cooling scene recovered from a parts rejection with an 11-mark alternate, two moving. Each moving mark followed the expected normalized progression. The first cooling and cart trials dropped optional scenery. Inspection of the cart showed a recognizable vehicle but no rail, which the numerical checks did not penalize.

### Installed 0.15.8

The specialist is asked to draw the most important fixed reference first in the optional scenery. If the complete backdrop fails, the broker checks that first shape separately with the subject. It retains the reference only when it passes normal validation and preserves the previously accepted foreground exactly at every cue. This is one bounded local check with no extra provider request. A missing or invalid first reference can still leave the subject without scenery.

In the [installed cart trial](trials-0.15.8.json), the vehicle, fixed rails and position markers were all visible. All nine moving parts out of 19 total marks followed the expected trajectory. Both views reported the four correct pairs. The full background passed directly. The isolated reference recovery path is covered by a regression test with an intentionally invalid decoration. The difference between two generated scenes cannot be attributed to any single change.

Three cooling runs kept both views correct at each cue. The first rejected the visual parts. The second spent the specialist request on simulation repair, which failed validation. The main turn still delivered the correct computed scene. The third produced 11 custom marks. The two moving marks tracked the readings, though the requested thermometer was difficult to recognize. These are distinct failure modes. A numeric match should not be interpreted as a human assessment.

In total, two of the three visual specialist attempts produced accepted artwork. Two of four delivered scenes had custom motion. The evaluator now stores the actual specialist role. For the first three trials on this build the role was transcribed from the corresponding console output. The fourth trial recorded it directly. Earlier versions without recorded roles remain unclassified. This pilot used two explicit animation prompts on the saved DeepSeek connection. It does not measure spontaneous visual selection or general artwork reliability.

### Installed 0.15.9

The [three installed runs](trials-0.15.9.json) exposed two important limits. The transfer question triggered original artwork without an explicit request for animation. Both views were numerically correct. The drawing nearly emptied Tank A at four liters because it scaled each fill over its own observed range. The cart's alternate drawing and readings passed the motion and value checks. Cooling used an alternate illustration and showed 89.7 °C after one minute despite the stated halving rule requiring 55 °C. This run is retained as a failed numerical trial. Do not reuse it as a worked solution.

### Installed 0.15.10

The controller now checks this class of explicit halving rule before offering a preview or committing artwork. Comparable volume fills use a shared scale starting at zero. The new transfer metric counts distinct expected volume profiles matched by a stable shape's height ratios and fixed bottom edge. Matching normalized deltas alone cannot detect a false empty tank. The test does not identify the intended object, prove orientation from labels, or infer physical tank capacity.

[All three installed trials](trials-0.15.10.json) delivered both views with correct readings. The cooling alternate showed the correct sequence of 90, 55, 37.5 and 28.75 °C, though the small illustration clustered at the left edge. The cart had 20 shapes and seven matching moving marks. The pump fell back to the standard simulation on a parts rejection. This run provided no evidence for the new fill check.

### Installed 0.15.11

The compact adapter accepts comma-separated fields, command capitalization and a hex color swapped with an unambiguous signal key. IDs and signal keys remain case sensitive. These changes cover tested variations. The previous parts error itself cannot be reconstructed from the redacted trials. Narrow, isolated alternates can be recentered over the complete motion envelope.

The [three installed runs](trials-0.15.11.json) all displayed correct values. One used a custom alternate. Both pump fills passed the absolute height check with a fixed baseline. The cooling and cart trials reported parts failures and displayed the standard computation. The primary and reserve shared the same command syntax.

### Installed 0.15.12

The new alternate uses a typed list of objects and local identifiers. The primary remains a compact command string. The two paths share numerical validation and rendering. A reserve lets the specialist avoid repeating a syntax error without another network request. A malformed response envelope, invalid signal or failure of both designs can still prevent artwork.

[Three installed trials](trials-0.15.12.json) used the saved DeepSeek V4.1 Flash Free connection in fresh Auto chats. The model produced a visual explanation for the pump question without explicit illustration instructions. All three delivered both views and the expected readings at four cues. Every primary artwork failed part decoding. The diagnostics omit provider payloads, so the exact fields responsible are unknown.

| Prompt | First opening | Full scene | Artwork and review |
| --- | ---: | ---: | --- |
| Cart | 20.59 s | 38.79 s | Standard computed view after a parts failure. No moving vehicle appeared. |
| Cooling | 22.48 s | 40.56 s | Alternate with 12 marks and two matching trajectories. Recognizable thermometer, simple metal block. |
| Transfer | 23.19 s | 40.33 s | Alternate with 15 marks, two matching trajectories and two proportional fills. The pipe and pump remain stationary. |

These three trials cannot establish a change in acceptance rate. The current fallback keeps the math usable, but primary decoding and visual variety remain open. For future analysis, differentiate grammar, numeric bounds, identifiers and missing motion using content-free categories. Continue to report reserve usage separately.

### Diagnosing the positional decoder

Two isolated native DeepSeek probes reproduced the old parts error. The cart sent signal suffixes on static line and circle commands. The cooling scene added a signal and two numbers to several rectangles and omitted an instrument ID. The parser expected fixed positional fields and rejected both primaries. The probe inspected command kinds and field classes without recording response bodies. It was removed before packaging. Historical logs do not establish that every older rejection had this cause.

### Installed 0.15.13

The [three trials](trials-0.15.13.json) all displayed one stage with correct readings and matching signal endpoint trajectories. All used alternates and the camera stayed fixed. Cart and cooling reported invalid primary field combinations. These observations led to the separate parent and child projections and shot fallback in 0.15.14.

### Installed 0.15.14

An integrated trial has one visible set of numeric readouts. The harness scores those against the reference, then separately measures the positions of the rendered sample markers. It checks the time spacing, direction and normalized changes across cues. It never counts the same labels as two views. Camera changes are measured on the containing SVG transform. The moving-mark counts measure the local geometry before that transform so a camera pan cannot pass for simulation movement. Neither motion nor acceptance establishes teaching quality.

The [six installed trials](trials-0.15.14.json) cover two runs per task. All six displayed correct values at the four cues. The cart used simulation repair once and rejected a drawing on bounds once. Cooling rejected arguments and then parts. Both tank transfers accepted primary artwork with a changing camera. In the first, an opaque panel hid most of the fill and the director omitted the requested plot. The second showed both traces, but the tank shapes changed brightness instead of showing proportional heights. These are visual failures even though the labels passed.

The uncompressed x64 NSIS installer SHA-256 was `71033BC17A369BAACFE203DF8EFD2EFF85F1097FDE803D985EF4E19A87DB6F1C`. The installed binary matched after accounting for the installer marker and all 21 controller files matched. Type checking, the web and native builds, 240 repository tests, seven targeted native tests and the film browser test passed. All 162 prior session heads and drafts, 491 messages and 202 event hashes remained intact after the trials. SQLite integrity and foreign keys passed.

### Installed 0.15.15

The first pass on transfer in 0.15.14 showed why measuring bounding boxes alone is insufficient. From 0.15.15, the harness also samples a three-by-three grid on each rendered tank rectangle after the camera transform. A proportional fill counts toward `selectableProfiles` only if its own element receives at least five of the nine pointer hits at **every** paused cue. This test can detect a large opaque obstruction. It does not check contrast, physical plumbing, motion between cues or whether the explanation teaches the intended idea.

The [four installed runs](trials-0.15.15.json) used the saved DeepSeek V4.1 Flash Free connection in fresh Auto chats. The cooling repeat was added because the first attempt spent its single specialist call on simulation repair. Both attempts are included. The transfer question asked for volume history without requesting artwork.

| Task | Seconds to scene | Result at four cues | Moving marks matching the reference trajectory |
|---|---:|---|---:|
| Tank transfer | 38.6 | Primary, both proportional fills selectable | 3 of 3 |
| Cooling | 41.1 | Simulation repair failed validation, standard two-view recovery | 0 |
| Rail cart | 53.1 | Primary | 7 of 7 |
| Cooling repeat | 46.7 | Primary | 14 of 14 |

Every run displayed the expected readings at all four cues. All three calls to the visual specialist used the primary drawing without alternate recovery. Each of these scenes used one stage, changed camera transform and matched both plotted endpoint trajectories. This is three primary results in four attempts. It is a small, adaptive sample on familiar questions. It does not estimate the likelihood of success on new subjects.

Final-frame inspection still showed a gap between the cart wheels and rail, and a diagonal transfer marker guide that did not follow the bent pipe. Local binding checks cannot establish physical contact or path continuity across independently authored objects. These cases motivate contact and route constraints before expanding the release claim.

The uncompressed Windows x64 NSIS installer SHA-256 was `F93635185B99B4E4B460241471AF82082A7FF6795B6088F60AE386BE0626F825`. The installed executable matched after accounting for the NSIS marker and all 21 controller files matched. Type checking, 242 repository tests, the web and native builds, the Edge film check and seven targeted native tests passed. The other 49 native tests were filtered out. Vite warned about the main chunk size. Windows CI and a participant study were not run.

After installation the active chat matched the backup. After testing, all 168 pre-upgrade session heads and drafts, 509 messages and 212 event hashes remained unchanged. SQLite integrity and foreign keys passed. The four new chats remain in history with the cooling repeat active. The original pre-0.15.13 backup also matched all 159 session heads and drafts, 482 messages and 199 event hashes.

### Installed 0.15.16

In the [three installed trials](trials-0.15.16.json) the director could propose a film with its numerical model. A successful joint proposal records a real HTTP call and no separate artist. A missing or invalid design can still invoke the specialist once. The delegated mode now measures this adaptive policy. Its calls must be distinguished from the earlier policy, which always requested art separately.

The cart arrived in one call at 31.7 s. Two moving circles touched the rail at every paused cue. The transfer used two calls and delivered the correct computed charts at 58.7 s, but the artist failed binding validation. Cooling returned text after four calls in 55.6 s and had no scene to score. All three attempts are retained. This motivated a separate computation path for clearly specified laws.

From this version the harness measures the position of a child relative to its parent, excluding the shared camera. For the cart, `rollingContacts` counts moving circles touching the top of the first mark in the rail layer within 0.05 drawing units at every paused cue. For transfer, `routedMarkers` counts moving pointers inside the SVG stroke of their own pipe at all paused cues. A zero count can mean the required marks were missing. The deterministic route test also samples intermediate points on forward and reverse trips. The browser test checks the drawn stroke during playback.

### Installed 0.15.17

The [three trials](trials-0.15.17.json) all displayed correct values. Transfer showed a verified opening in 2.2 s and a single stage in 34.3 s with one provider request. The marker stayed on the pipe and both liquid profiles were selectable. Screenshot inspection found that the fills extended outside the vessel walls. The label outline also picked up the colour of a shape that the camera had moved elsewhere. Cooling opened in 2.1 s and recovered the standard charts after an artwork transport failure. Cart took 58.0 s with a specialist repair. Both wheels touched the rail. The camera stayed fixed.

### Installed 0.15.18

Each of the [three final trials](trials-0.15.18.json) used one DeepSeek V4.1 Flash Free call in a fresh Auto chat. Each displayed one stage with a changing camera. The readings and the two plotted endpoints matched at all four cues. The opening time measures the first provisional readings. The scene time measures the saved scene appearing, including the wait for the provider.

| Question | Opening | Scene | Physical or visual check |
|---|---:|---:|---|
| Tank transfer | 2.28 s | 36.05 s | Two proportional, selectable fills stayed within their own wells. One tracer stayed on its bent pipe. |
| Cooling | 2.72 s | 43.42 s | The full drawing was rejected. The independent thermometer and histories survived locally, without the surrounding illustration. |
| Rail cart | 2.65 s | 41.97 s | Both wheels touched the rail at each paused cue. Five moving marks matched the position trajectory. |

The new `containedProfiles` count checks the edges of a proportional fill against the corresponding well at every cue. A bent pipe changes direction, so only two of the three moving transfer marks met the older single-axis linear motion test. The separate pipe test checks the marker against its actual stroke. The tests do not model liquid dynamics, wheel rotation or general collision physics.

For the same three questions, the first 0.15.15 attempts took 38.58, 41.13 and 53.08 s respectively. The initial cooling attempt then delivered a standard chart. The later 0.15.15 cooling repeat took 46.69 s. There were nine calls across the first three 0.15.15 attempts and three on 0.15.18. The current version computes these three narrowly specified laws locally. The provider still designs the artwork. Cooling and cart on 0.15.18 overlapped a native test run. One sample per task, variable provider latency and differing system load do not establish a general speedup. Cooling still needs better recovery of its authored subject.

The Windows x64 NSIS installer SHA-256 was `93105570A311BC7B7657A92F5CC629306BF18BAEBC68CB6951BABD27E8AB8EB0`. The installed executable and 21 resources matched the build accounting for the NSIS marker. Type checking, 249 repository tests, the web and native builds and the Edge camera and route check passed. Edge collected 47 route samples. Five native tests first failed at AppContainer setup under restricted permissions. All seven targeted tests passed with normal Windows profile access, with 49 filtered out. Windows CI and the full native suite remain unverified. The web build warned about the main bundle size.

SQLite integrity and foreign keys passed. The original 172 session heads and drafts, 521 messages and 217 event hashes from before 0.15.16 remained unchanged after all nine live trials. The trial chats are retained, with the final cart chat active.

### Independent layer recovery · 0.15.19

The [three installed trials](trials-0.15.19.json) used fresh Auto chats on DeepSeek V4.1 Flash Free. The two new questions ask for histories without requesting pictures or animation. Neither uses a local model recognizer. To repeat, run `node tools/evaluation/src/installed.mjs --live rotary delegated` or substitute `optics` or `cooling` on Windows with the app closed. These commands send live prompts and leave new chats in the active profile.

| Task | Calls | First readings | Scene | Result |
|---|---:|---:|---:|---|
| Cooling | 1 | 2.60 s | 42.09 s | Original drawing rejected. Repaired film retained three authored layers and a thermometer. |
| Optical attenuation | 4 | 51.84 s | 70.62 s | Specialist accepted. Four authored layers, five changing marks. |
| Rotary indexing | 3 | 48.79 s | 70.06 s | Specialist schema rejection. Two standard views, no custom movement. |

The display showed the correct pairs of readings at all four cues for each task. Both integrated films also matched the plotted histories. The cooling event retained `art-part_0` and `art-part_1` alongside the chamber, provider-drawn history and instrument. The silhouette was abstract and the extra history duplicated evidence. The optical picture had a visible gap between the source line and filter. Numerical agreement alone does not establish physical continuity, visual clarity or comprehension.

`artLayers` counts distinct layer prefixes in first-cue artwork IDs, excluding numbered gauge layers and the synthesized conduit. `rotatingMarks` compares child transform angles after removing the camera. `angleMatched` checks for a mark following 0, 60, 120 and 180 degrees on the rotary problem. This measures the transform from the drawn pose. It does not identify which mechanical object the viewer perceived. The count of changing bounding boxes does not measure color changes.

The 0.15.19 installer SHA-256 was `150394A5F40DE3618677EE8271A06837CE41911758349378A2CA6006ED6E0FDB`. Type checking, 253 repository tests, the Windows release build and the Edge playback test passed. The browser checked the axle after seeking, the camera, playback pause and text clearance at two widths. It sampled 43 positions on the pipe.

### Angular recovery · 0.15.20

The [repeat trials](trials-0.15.20.json) include the failures. The updated specialist receives signal units and can submit a separate angular silhouette. The first rotary run ended in a text explanation after five calls and 73.36 s. Its proposed simulation failed validation. The text contained the expected pairs but is excluded from scene correctness. The same prompt on the second run used four calls. First readings appeared at 46.80 s. The film arrived at 63.61 s. The simplified illustration kept just the rotating polygon and hub. The joint camera stayed still. The independent child transform matched 0°, 60°, 120° and 180° and the readings and plots matched all four cues. The scene still lacked stationary machine context.

Cooling used one call. Initial readings appeared at 2.54 s and the integrated film at 41.18 s. Despite one drawing rejection it preserved the two part IDs, a room, a heat indicator and a gap marker alongside the thermometer. Four marks moved with the expected sample progression. The readings and plots matched all cues. This confirms recovery of complete authored objects on this example. It does not demonstrate reliable first-attempt generation across topics.

Optics used four calls. Readings appeared at 50.63 s and the scene at 71.10 s. The simplified specialist drawing retained five layers and two moving marks. Both readings and traces matched through the four cues. The beam still had a visible gap at the filter. This test measured transferred power values only. A separate check for continuous beam geometry is needed.

Across these four 0.15.20 trials, three yielded an authored film. The four-cue sample checks passed on all three. Each used local simplification or repair. These are small engineering probes with one saved connection. They do not establish a general success rate or a measured gain in creativity.

The 0.15.20 x64 installer SHA-256 was `BF6540E33DF0D715E80336F25B38B161469A1E9CE2C55C07DE1E570E284B4BCC`. Type checking, 254 repository tests and the release build passed. Both upgrades verified the installed executable against the release output allowing for the NSIS marker and matched all 21 controller resources. The web bundler reported a main chunk larger than 500 kB.

The Edge film test passed with 37 route samples, keyboard seeking, pause during motion, axle position and narrow-window clearance. Seven targeted native tests passed for opening admission, saved mark selection, camera recovery, composition validation, linked identities, focus and resize, and metrics filtering. The other 49 native tests were filtered out. GitHub Actions was not run.

SQLite integrity and foreign keys passed after the seven trials. All original 181 session heads and drafts, 547 messages and 227 event hashes were unchanged. The trial chats remain in history with the final optics chat active.

### Component contact and sampling · 0.15.21

The [five installed trials](trials-0.15.21.json) used DeepSeek V4.1 Flash Free in fresh Auto chats. The supply and rotation equations were computed locally for these fully specified prompts. Those runs evaluate provider artwork and execution of the supported laws. The battery example uses provider-authored equations.

| Question | Calls | First readings | Saved scene | Observation |
|---|---:|---:|---:|---|
| Optics first run | 2 | 2.72 s | 29.13 s | Scene saved. Inspection stopped and the readings are unscored. |
| Rotary table | 2 | 2.28 s | 58.32 s | The angular samples matched and the hub aligned with the scale at all four cues. |
| Battery | 2 | 41.73 s | 63.01 s | Both views showed the final remaining and delivered values of 24 Wh. An extra charge fraction made the original evaluator return no score. The fill wrongly appeared almost empty. |
| Cooling | 1 | 2.59 s | 44.86 s | Readings and plots matched. A rejected illustration left only an instrument. |
| Optics repeat | 1 | 2.40 s | 28.46 s | Both beams met all four painted ports at every cue. Thickness, readings and plots matched. |

The inspector now waits for each selected cue to pause before measuring. It converts the beam endpoints into the outline's local coordinates and checks SVG stroke membership. The rotary test checks the hub center against the scale in its own coordinate system. These tests cover the sampled poses. The beam and body share a camera transform. The original image from the battery test in 0.15.21 can still show the misleading level when reopened because historical scenes replay their saved geometry.

The 0.15.21 Windows installer SHA-256 was `68BE812D4EEDD32FC29578E1B4D655446C4042F88E8321C10E2C33964B45FFE5`. Type checking, 258 tests and the release build passed.

### Repeating the installed tests · 0.15.22

All [five live trials](trials-0.15.22.json) used the saved DeepSeek V4.1 Flash Free connection in separate Auto chats. Both readings matched the reference at every cue in every trial. Four runs produced custom illustrations with matching history plots. Only the battery prompt asked DeepSeek to author the equations. The first readings for the other three came from locally executed laws. Call counts include repairs and specialists.

| Question | Calls | First readings | Saved scene | Result |
|---|---:|---:|---:|---|
| Battery first run | 4 | 52.08 s | 72.09 s | Specialist schema failure. Two standard views retained correct values. |
| Cooling | 1 | 2.03 s | 38.34 s | Local repair retained the named subject and gauge. The face had four different brightness levels. |
| Optics | 1 | 2.03 s | 14.60 s | All four ports touched, output thickness tracked transmission, and the camera moved. |
| Rotary table | 1 | 2.05 s | 35.64 s | Axle and fixed scale aligned, the camera moved, and all four angles matched. |
| Battery repeat | 3 | 42.78 s | 63.46 s | Specialist illustration accepted. A bottom-anchored mark followed the full 48, 40, 32 and 24 Wh sequence, ending at half its initial height. |

The battery check measures proportional geometry. The overlapping green details in the final frame could make the level hard to interpret. Optical colors differed across the filter, which can suggest a wavelength change. The simulation only covers power. Static form recognition, physical accuracy of all decoration, narrative quality and human comprehension are unmeasured. No general speedup can be inferred from single runs on a hosted model.

The x64 installer SHA-256 was `73AE73D95794A346BF463561FD3E2A0680281FB9E1296920C0D761BC2EFACBE0`. Both installations matched the executable apart from the expected bundle marker and all 21 controller files. Type checking, the release build, 260 repository tests and the Edge film check passed. Edge sampled 39 route positions and checked keyboard seeking, pause, camera motion, axle position and narrow-window clearance. Vite warned that the main chunk exceeded 500 kB.

Seven targeted Windows tests passed, covering opening data, persisted selection, camera recovery, composition replay, linked object identity, resize and metrics. The remaining 49 desktop tests were filtered out. GitHub Actions was not run.

SQLite integrity and foreign keys passed. The original 188 session heads and drafts, 567 messages and 234 event hashes were unchanged after ten trials across the two installations. The ten trial chats remain in the profile, with the last battery trial active.

### General-purpose component interiors · 0.15.23

The [three installed runs](trials-0.15.23.json) used DeepSeek V4.1 Flash Free in new Auto chats. The network buffer and field recorder battery had no local equation recognizer. The optics prompt retained the existing local calculation. The trial recorder now distinguishes model and artwork rejections. It measures named bodies and samples rectangle corners, edge midpoints and centers against rendered SVG silhouettes in their own coordinate system. Optical color comparison uses computed stroke colors so equivalent short and long RGB spellings agree.

| Task | Calls | Model rejections | Saved scene | Observation |
|---|---:|---:|---:|---|
| Network buffer | 4 | 3 | None | Text after 56.06 s. No view to score. The exact rejected fields were not retained. |
| Battery | 4 | 2 | 41.27 s | The specialist supplied two named components. The discharge profile, interior checks, readings and plots passed. |
| Optics | 1 | 0 | 22.77 s | Four contacts passed. Both beams kept the same color and thickness followed transmitted power. |

The Windows installer SHA-256 was `E7EEA38CD7A69AA8F7AED696FB178BDC8A8CE0EB82042B14BC35F04A5052AA24`. Type checking, 264 repository tests, Edge playback and the release build passed. The initial color test compared equivalent RGB strings literally. After correcting the comparison the suite passed.

### Sampled scalar authoring · 0.15.24

The [four installed runs](trials-0.15.24.json) used the saved DeepSeek V4.1 Flash Free connection and fresh Auto chats. Each run displayed the expected pair of readings at all four cues. All three custom scenes also matched the plotted histories. One provider call means the trial recorded a single physical request, including any specialist and retry traffic.

| Question | Calls | Model rejections | First readings | Saved scene | Result |
|---|---:|---:|---:|---:|---|
| Network buffer | 4 | 2 | 47.59 s | 55.34 s | Specialist argument rejection. Two standard views with correct packet counts. |
| Field recorder battery | 1 | 0 | 23.36 s | 27.87 s | Named battery and recorder. The battery ended half full at 24 Wh. The insets stayed inside the outlines. |
| Optical attenuation | 1 | 0 | 2.06 s | 19.89 s | All four contacts, constant beam color and varying thickness passed. This example used the local attenuation law. |
| Network buffer repeat | 4 | 1 | 41.86 s | 50.58 s | Specialist accepted. Two named components and three moving marks. The insets passed containment. Final readings were 11 remaining and 15 sent. |

The battery and network buffer both used provider-authored equations. No local rule supplied their results. The battery improved from four calls in the earlier trial to one in this trial. The two buffer trials still required model corrections. The trial count is too small to estimate a general first-attempt success rate. The rejection counters exclude private provider content, so the exact rejected expressions are unknown.

To repeat, close DyUI first and run `node tools/evaluation/src/installed.mjs --live buffer delegated` on Windows. Substitute `battery` or `optics` for the other trials. Each invocation uses the saved connection, consumes live API requests and leaves a new chat in the active profile.

The Windows x64 installer SHA-256 was `F0CDC11E41C0FC88AEDFB11F05243A1C4B8708617BE40C4A6438DAA0AA2D4716`. Both upgrades matched the installed executable after accounting for the NSIS marker and verified all 21 controller files. Type checking, 264 repository tests, the release build, and Edge film playback passed. Edge recorded 38 route samples. The production web build retained its warning about a main chunk above 500 kB.

The seven targeted native tests passed for the opening preview, selected mark recovery, camera replay, composition validation, linked identities, focus after resize, and metrics filtering. The remaining 49 native tests were filtered out. Windows CI was not run.

SQLite integrity and foreign keys passed against both snapshots. All original 198 session heads and drafts, 597 messages and 246 event hashes were unchanged. Seven live trial chats remain in history, with the last buffer chat active.

### Authored placement · 0.15.25

The [four installed runs](trials-0.15.25.json) used DeepSeek V4.1 Flash Free in new Auto chats. Each produced a single animated scene with camera movement. The inspector checked each line or pipe endpoint against its neighbour's rendered stroke after seeking to each cue. Sloped links have more than two world units of vertical displacement.

| Prompt | Requests | Scene visible | Evidence |
|---|---:|---:|---|
| Buffer | 1 | 33.99 s | Three named bodies and four contacts. The final screenshot showed 11 packets left and 15 sent. The scorer missed “Packets Left”. The original record remains unscored. |
| Video encoder | 1 | 38.61 s | Three bodies, two sloped links and four contacts. All readings and trace shapes matched, but the relative scales were misleading. |
| Battery | 2 | 56.63 s | The visual specialist recovered the rejected drawing. Both connections, the level profile and all values passed. |
| Optics | 1 | 26.41 s | Four contact points, straight axis, shared beam color, thickness, readings and traces passed. The controller supplied the equations. |

There were no model rejections to diagnose in these runs. A fixture forced a reserved key and a failed invariant through the rejection path. Native tests rejected unknown strings and counts exceeding the number of failed submissions. The first buffer trial does not explain what went wrong in 0.15.24.

The x64 NSIS installer SHA-256 was `D870F795472077BCE91B017049EF2992667400F90FA70EE85465D00070A3EF0D`. Type checking, 267 repository tests, the Windows build, seven targeted native tests and the Edge playback check passed. Edge sampled 41 positions on the test route.

### Comparable plots · 0.15.26

Both [installed tests](trials-0.15.26.json) produced integrated scenes. Plot displacement per unit matched across both histories. The test compares changes in vertical position per unit at different baselines. It checks the direction and sample sequence separately.

| Prompt | Requests | Scene visible | Outcome |
|---|---:|---:|---|
| Video encoder | 4 | 64.16 s | Caption and field rejections preceded a successful visual specialist request. One sloping link and four contacts. The central processor had an identifying stroke. The output used a pulse, so the paired level comparison was tested separately in a fixture. |
| Network buffer | 1 | 44.15 s | All eight counts and both histories passed. Three named objects, two sloped links, four contacts and three changing marks. |

The 0.15.26 x64 installer SHA-256 was `956833047C5DF3895F18D6879B76B0CD4038D682AABC78E35FA047FA51CBBEB8`. Type checking, 268 repository tests, Windows packaging, seven targeted native tests and the Edge playback check passed. Edge sampled 42 positions on the test route. These runs do not isolate model variance from the effect of the changes.

### Caption recovery · 0.15.27

The [two installed trials](trials-0.15.27.json) used the saved DeepSeek V4.1 Flash Free connection in fresh Auto chats. Both generated a custom scene on the first request with zero counted model or artwork rejections. Both had three named objects, four attached endpoints, a moving camera, contained insets and horizontal links. No specialist was called. Each trial's readouts and both plotted histories passed at all four cues, including the shared vertical scale check.

| Prompt | Scene visible | Readings at 0, 1, 2 and 3 seconds |
|---|---:|---|
| Video encoder | 33.67 s | Remaining input and encoded output in MB were (96, 0), (80, 4), (64, 8), (48, 12). |
| Network buffer | 39.08 s | Remaining and sent packet counts were (20, 0), (17, 5), (14, 10), (11, 15). |

The fixture forced missing captions, wrong counts, structured entries and invalid placeholders. The live records do not establish whether caption recovery ran. Two successful trials cannot establish a first-attempt success rate or a speed improvement. To repeat on Windows, close the app and run `node tools/evaluation/src/installed.mjs --live encoder delegated` or substitute `buffer`. This sends a synthetic prompt and adds a chat.

The 0.15.27 x64 installer SHA-256 was `6C6E73B2CFC52A3B7DB7FA64870CC242B8D18303650A5F74230CA017B28A3508`. Type checking, 268 repository tests, Windows packaging, Edge film playback with 42 route samples and seven targeted desktop tests passed. Vite warned about chunk size. The other 49 desktop tests and Windows CI were not run. Each installation verified the executable apart from its NSIS marker and all 21 controller resources. The two intermediate installers were removed to recover disk space.

SQLite integrity and foreign keys passed. All original 205 session heads and drafts, 617 messages and 253 event hashes remained unchanged across the three upgrades. Eight test chats remain in history. The last buffer trial became active. Earlier saved scenes keep their original geometry and scale.

### First spatial trials · 0.15.28

The [installed DeepSeek runs](trials-0.15.28.json) revealed two important visual defects. A five-actor warehouse lift returned all four pairs of readings and correct histories after one request. Both pins followed the cable endpoints, yet the hook started above a detached pallet and the pallet finished above the hoist. A five-actor electromagnetic relay changed four paths in one request. The contact plates stayed apart when the narration claimed closure. Neither illustration should be used as a verified explanation. The encoder used two requests and returned two standard views after an artwork rejection. Its numerical readings passed.

The 0.15.28 installer SHA-256 was `E7E9B617E3E0431513496FF4F2BB8A010A42D2B72CC56760B8ACEC4E97943DA4`. Two component evaluation tests exceeded their budgets during a concurrent Rust build. All 270 tests passed when run alone with unchanged limits. The intermediate installer was removed to free space after the upgrade. The original trial records and historical scenes remain.

### Suspended loads and switching contacts · 0.15.29

The [five installed trials](trials-0.15.29.json) include one relay, two lifts and two encoders. The relay took two requests and 78.54 seconds to display. Six authored actors and six changing paths shared a camera. The measured tips were separate, separate, together, together and separate across the five cues. This agreed with the narration. Review also found sparse labelling and a sliding armature. A hinged arm would need a rotational constraint. There is no numerical accuracy score for this qualitative trial.

Both lift runs used standard charts after the artwork failed geometry checks. They required three and four requests respectively. All four pairs of readings were correct in both. The first encoder run took two requests and gave correct charts after an invalid visual proposal. The other took four requests and committed a fallback, but the harness stopped while seeking the first cue. Its readings and custom motion remain unscored.

All 271 automated tests and the Edge film check passed. The 0.15.29 installer SHA-256 was `6CBD50AF39C3DBC539B4A2720B1DD62F0C657707FA6C1A4C2A7C4B5EF1BF02BA`.

### Compact suspension artwork · 0.15.30

The [three installed trials](trials-0.15.30.json) used the saved DeepSeek connection in Auto. The lift took two requests, including a successful visual repair, and appeared in 61.95 seconds. All four reading pairs and both histories passed. Four actors shared one space and six paths changed. The cable shortened correctly but its upper pin visibly floated below an inset beam. Pin and line agreement alone missed that gap. This prompted a separate surface check. The relay took three requests and appeared after 94.58 seconds. It opened, closed, held and released. The encoder stopped before the variant could be verified. There is no provider outcome or accuracy claim for that trial.

All 273 automated tests, the Edge film check and seven targeted Windows host tests passed. The 0.15.30 installer SHA-256 was `DBC3CCC4ACEF25C00FB77F72670F815AA4DE0B52A06781B910690F2758B0D714`.

### Cable contact with painted surfaces · 0.15.31

The [installed records](trials-0.15.31.json) preserve the original results before replay. All four attempts used fresh chats and Auto with the saved DeepSeek V4.1 Flash Free connection selected. The first lift returned standard charts after a parts rejection. Seeking the first cue timed out. The first encoder attempt stopped before the provider variant could be verified. The second lift produced spatial artwork after a repair in two requests, with the scene visible after 58.23 seconds. The window had focus, the cue control was enabled and an alert was present when playback failed to settle on cue zero. The cause remains unresolved. The second encoder appeared in 28.72 seconds with one request. It added an input-consumed series that made the old evaluation parser treat two labels as remaining input.

We reopened each successful generation via Recents in the installed app and sought all four cues by keyboard. These are separate observations of the same saved work, with no new model requests. The original trial scores remain unchanged.

| Saved scene | Observed readings in cue order | Rendered evidence |
|---|---|---|
| Lift, height and remaining distance in m | (0,6), (2,4), (4,2), (6,0) | Both histories matched. Four actors, seven changing paths, changing camera. Both pins coincided with the cable ends and both ends contacted the painted paths at every cue. The drop decreased and remained positive. |
| Encoder, raw input and encoded output in MB | (96,0), (80,4), (64,8), (48,12) | Both histories matched on a common scale. Three named bodies, two sloped links and four contacts. The additional input-consumed series was excluded from the pair by label. |

The x64 installer SHA-256 was `7B4C369184B593E0CA9C6032D211F05C7B3C7816816F6F9C618B305EA4D892BF`. Type checking, the release build, 273 tests and the extended Edge film check passed. The latter uses a curved support and inset load at narrow width. The executable matched apart from the NSIS marker and all 21 controller files matched. The seven native tests above ran on 0.15.30. This series did not run the full Windows suite.

SQLite integrity and foreign keys passed. The original 213 session heads and drafts, 641 messages and 261 event hashes remained intact. The four upgrades and trials left 15 more sessions. The last lift replay became active. Earlier scenes retain the geometry with which they were committed. This sample does not establish first-attempt reliability, general visual comprehension or continuous collision freedom.

### Verification

The local 0.15.2 x64 installer used uncompressed NSIS packaging to shorten local iteration. SHA-256 was `505D337E72F6A33EB7A21AD088274B466F9A7D7836EE3FDAEDAEBCD3F5DC1432`. Before each upgrade we backed up the SQLite profile. After the last upgrade the executable matched apart from the expected NSIS bundle marker and all 21 controller resources matched. The pre-install snapshot retained 123 session heads and drafts, 375 messages and 129 event hashes.

On 0.15.2, `npm.cmd run check` passed type checking, 211 tests and the web build with a bundle size warning. The native bounded-opening and metrics validation tests passed, with 54 other native tests filtered out. During 0.15.1, the browser opening, paired-stage and scene smoke checks passed. The paired-stage check reported zero crossings in 37 frames. These checks do not replace Windows CI, a participant study or repeated independent model evaluations.

The 0.15.3 x64 NSIS installer SHA-256 was `F1E38F02BD7A83505DAD0DA75F5EC470601676F42B6BA2B131FDDC6F9369C3AE`. It used the same local compression setting. The installed executable and all 21 controller files matched the release. All 127 prior session heads and drafts, 386 messages and 135 event hashes survived this upgrade. Type checking, 212 tests, the web build and the same two targeted native tests passed.

After 12 installed trials across the four versions, SQLite integrity and foreign keys passed. All 117 pre-pilot session heads and drafts, 357 messages and 117 event hashes were preserved. The test chats remain in the profile, with the last cooling trial active.

On the final 0.15.3 sources, `npm.cmd run test:opening`, `npm.cmd run test:stage-pair` and `npm.cmd run test:scene-ui` passed. The paired fixture recorded 73 frames, zero collisions and zero drift.

The 0.15.5 installer SHA-256 was `6474D5A3AB13E827BB0D85673712982BCAC1D1D7AF5B47A2C398F22724863A55`. Local x64 NSIS packaging used compression disabled. The installed executable matched the release after accounting for the NSIS marker. All 21 controller resources matched. On the final sources, `npm.cmd run check` passed type checking, 219 tests and the web build. Vite warned about the main bundle size. Opening, paired-stage and scene browser checks passed. The paired fixture measured 73 frames with zero collisions and zero drift. Five native tests passed for opening admission, metrics, authored motion selection, linked drawings and cinematic recovery. The other 51 native tests were filtered out.

The 0.15.6 x64 installer SHA-256 was `8AFB3803B782C89A93209D4B4A6AA6B9F5E722173859B851487AE723DED6C013`. The same executable and resource checks passed. The pre-install comparison preserved 137 session heads and drafts, 416 messages and 155 event hashes. Type checking, all 220 repository tests, the web build and the same five native checks passed. The full native suite, Windows CI and the human evaluation remain outstanding.

The 0.15.7 x64 installer SHA-256 was `C26FDFCBB8101B4DBD6941EFDABAB0A4425555A4199B4BFCC10113D7D5AC7A1D`. The same executable and resource checks passed. The pre-install comparison preserved 140 session heads and drafts, 425 messages and 161 event hashes. The repository check passed with 222 tests. The three browser checks passed, as did the 21 default scene-store tests and the separate controller round trip.

The 0.15.7 desktop suite passed 54 tests with two opt-in live tests ignored. Live trials here ran separately through the installed application.

The 0.15.8 x64 NSIS installer SHA-256 was `062B04099C83821C38AA0D32B9CF970CC8404232270533CF1D0946FE1968B400`. This local build used uncompressed packaging. The executable and 21 controller files matched after accounting for the NSIS marker. The active session, 143 session heads and drafts, 434 messages and 167 event hashes survived installation. Type checking, 223 repository tests and the web build passed with a bundle size warning. Five targeted desktop tests passed, with 51 filtered out. The opening, paired stage, scene, figure and mechanism browser checks passed. The paired stage fixture recorded 73 frames with zero collisions and zero drift. Windows CI and human evaluation remain open.

After the evaluator update, the final repository check passed all 224 tests, type checking and web build. SQLite integrity and foreign keys passed after the 18 trials across 0.15.4 through 0.15.8. The original 129 session heads and drafts, 392 messages and 139 event hashes remained intact. The test chats remain in the profile with the last cooling run active.

The 0.15.9 and 0.15.10 installed builds passed 229 and 231 repository tests respectively. The initial 0.15.10 packaging attempt failed while another build refreshed the web assets. Running packaging separately succeeded. Avoid running `npm.cmd run check` concurrently with `npm.cmd run desktop:build` because both write to the same web output.

The 0.15.11 x64 installer SHA-256 was `E864C5343643E6BA3720C7F1692802452C9F2D6B8F1DBB551001B536FC49F5D7`. Local NSIS packaging used compression disabled. The installed executable matched after accounting for the NSIS marker and all 21 controller resources matched. Type checking, the web and native builds, 232 repository tests and seven targeted native desktop tests passed. The latter covered opening admission, motion grounding, linked drawings, camera recovery, composition, resize and metrics. The other 49 native tests were filtered out. Opening, paired stage and mechanism browser checks passed. The paired fixture recorded 74 frames with zero collisions and zero drift. This measurement applies only to that fixture.

The 0.15.12 x64 NSIS installer SHA-256 was `06D48A72BCF000A434F709C7772EE222CFFD3AB63BD9DC21A6A37D4C6D7DC59C`. The executable and 21 controller resources matched the local build after accounting for the NSIS marker. All 156 session heads and drafts, 473 messages and 193 event hashes survived this upgrade. Type checking, the web and native builds, 233 repository tests and the same seven targeted desktop tests passed. The full native suite and Windows CI have not run on this release.

After 12 trials across 0.15.9 through 0.15.12, SQLite integrity and foreign keys passed. All original 147 session heads and drafts, 446 messages and 175 event hashes remained unchanged. The test chats remain, with the transfer trial active. The failed 0.15.9 cooling example in history is a record of a defect.
