# Who should research a visual?

## Decision before Step 34

The user should be able to ask a single question in Chat. The director should decide what evidence is missing and request it. The user controls disclosure to external services. Finding sources, extracting visual facts and checking artwork belong to the system. Retain the 0.25.0 manual brief as an override for a reference the user already trusts.

## Spatial direction in 0.31

The director can describe one linear relationship using three existing part IDs and an axis. The fixed end stays in place. The material changes length. The moving end follows its surface. Any of the three can carry authored details through `mountedOn`. A gauge mark on the material stretches with the specimen, while a bolt on the grip travels without changing size. The artist supplies the paths, palette, part roles, shot sequence and captions. The controller owns contact fitting and motion.

Use `coupling` with `fixed`, `material`, `moving` and `axis` on a storyboard. A shot's `lengthRatio` is relative to the original length. Omit it to hold, or set it to 1 to return. The allowed interval of 0.5 to 1.6 is an illustration limit. These examples make no claim about stress, strength or physically achievable strain. Explicit anchored extension or compression questions can use a smaller schema. Specialized mechanisms retain their existing paths.

The controller measures contour clearance and seats the two interfaces within an 18-unit correction budget on the 480-unit stage. Each pose is computed from the seated rest state. The controller checks both interfaces at the requested ratios and halfway between them, rejects excess travel, and keeps the same path commands for interpolation. It supports one straight axis, either direction, with opposing faces. The checks do not cover arbitrary contact, collisions with unrelated scenery, bending combined with stretching, lateral contraction or nonlinear constitutive models.

The general storyboard accepts `frameWith` for a second subject, `camera: "push"` for a slow approach, `"follow"` for camera travel synchronized with a shape change, and `"reveal"` for a return to context. A follow shot interpolates to a frame fitted to the changed geometry using the player's existing story clock. The renderer replays saved tracks and does not generate new camera paths on seek.

### Verification

Run `node --experimental-strip-types --test tests/axial-span.test.mjs` to check both axes and directions, out-of-order seeks, independent detail motion, contact, caption contradictions and framing outside the coupled path. The director integration test in `tests/delegation.test.mjs` supplies a deterministic provider fixture. Live trials are reported separately.

### Installed 0.31.0 trials

Local verification passed TypeScript checking, the 517-test JavaScript suite, the film and mechanism browser suites and the Windows release build. This change used the existing native host. The Rust unit suites and remote Windows CI were not rerun for 0.31.0.

The Windows upgrade from 0.30.3 preserved the 632 prior session IDs, head revisions and drafts, 1,778 chat messages, 604 event hashes, active session and checked rows in eight Work tables. Both database integrity and foreign key checks passed. The executable matched the release after accounting for the NSIS marker. All 23 controller resources matched.

These synthetic questions went through the installed app's saved DeepSeek V4.1 Flash Free connection. Each generated five cues and three distinct camera endpoints. The measurements below use drawing units from SVG paths in the app. The replay check interpolated the recorded paths with the player and sampled both contact gaps and rigid end dimensions 21 times per cue. Each scene passed 105 samples at a tolerance of 0.04 drawing units. These are geometry checks, not measurements of physical equipment or a human recognition study.

| Question | Measured result | Limits |
|---|---|---|
| How does a bellows expansion joint work? Show the folds compress from a fixed end and extend again. Follow the sliding flange and then pull back. | The span changed from 127 to 91.44 to 78.74 and back to 127. Its reinforcing band narrowed from 9 to 5.58. The flange bolt stayed 8 units wide. | The stationary liner visibly projects past the sliding face during compression. Its clearance through the flange is unspecified. A beam-only probe timed out on the fourth cue. After correcting the probe all five cues were measured on restart without generation. Original timing and proposal count were unavailable. |
| How does a tensile test work? Show a vertical specimen stretching with a fixed jaw at the top. Follow the lower grip and show how the gauge marks separate before unloading within the elastic range. | The specimen length changed from 92 to 119.6 and back. Gauge spacing changed from 15 to 19.5 and back. The moving grip stayed 20 units tall. All five cues passed pixel review and reopened in reverse order without generation. | Public lookup returned no suitable match. Two proposals failed contact checks before the third saved at 46.348 s of runner time. The drawn marks extend beyond the specimen neck. The motion is exaggerated for visibility. |

This trial exercised two uses of the same binding. It does not establish first-attempt reliability. Contact validation covers the three declared bodies. Further work includes clearance for additional stationary parts, containment of paint on narrow surfaces and distinguishing art feedback from mechanical contact errors.

## Inspection and visual repair in 0.30

The director may request a closer look at an edge or the center of a stationary part. The camera approaches that detail over most of the cue. A moving assembly still uses its swept bounds. The controller compiles the camera into the saved Studio tracks, so replay needs no new inference. For flexible assemblies an optional consequence cue holds the loaded pose. The camera can move from the clamped end to the free tip, or from the port to the sensing gap. Unloading returns to the wide view.

The sensor authoring tool exposes the inlet color, bore and lip. The controller constructs two walls around an open center and seats them on the supports. Browser tests check three profiles by sampling the SVG fill along the center and at the shoulders. The controller also separates near-identical adjacent layer colors and discards thin, detached rectangular bars in the flexible study. General storyboards can outline a rectangular cover in a section or held detail view when its opaque bounds completely contain an interior subject. Perforated covers keep their original outline. Composited pixel review still runs afterward.

These checks target specific geometric failures. They do not prove that arbitrary flow paths are clear, that an assembly matches a real manufactured part or that a viewer can identify it without captions. The flexible study still constrains placement of the supports, active layers and electrode.

### Installed trial and correction

On 0.30.0 all three README prompts for flexible mechanisms saved their first drawing. The sensor showed an open inlet and the gap narrowed from 28 to 9.3 drawing units. The strip and beam exposed a different problem. Both described a widening gap that the model had no basis to claim. The cantilever had also acquired an unsolicited stop.

Version 0.30.1 drops the optional plate from the tool schema for prompts without a counterface. For a free cantilever, details that would add support within the span are removed. During a held close-up the controller can show the unloaded centerline as a dashed reference and replace unsupported gap language with the observed direction of displacement. This correction covers specific phrases, not every possible statement.

### 0.30.1 installed verification

The Windows installer retained the pre-upgrade session data, messages, event hashes and checked Work tables. The installed executable and 23 controller files matched the release output accounting for the NSIS marker. The following single trials used the three flexible study questions in the README and the saved DeepSeek V4.1 Flash Free connection. Timings are from runner start to first save and exclude public lookup and application startup.

| Subject | Calls | First save | Observations |
|---|---:|---:|---|
| Capacitive pressure sensor | 2 | 14.133 s | Open inlet, stationary electrode, fixed edges, midpoint gap reduced from 28 to 9.3 drawing units. |
| Bimetallic strip | 2 | 34.101 s | Seam remained aligned, tip moved from 109 to 131.44 and back. The close-up showed the unloaded reference line. |
| Cantilever beam | 1 | 21.242 s | Reference line, no unsolicited stop, tip returned to rest. Public lookup found no suitable match and the model proceeded without research evidence. |

Each used a single drawing attempt. The extra calls on the first two rows were research calls. Each produced five cues with four distinct camera endpoints. The sensor reopened and all five captions and focus regions were checked in reverse without another generation. Each test chat had one matching user prompt, an empty draft, the expected title and one scene event. The two source-bearing prompts retained their references in the transcript. These observations do not establish a general success rate. The strip and cantilever still share much of the same camera sequence.

### 0.30.2 sliding contact

On a new slide potentiometer question, 0.30.1 rejected two proposals and saved the third after 65.118 s. The caption described an increasing length while the corresponding band stayed fixed. The visual check had accepted a moving wiper without checking what the band represented.

A storyboard can now bind the contact to a stationary rectangular rail with `sweep`. The director chooses the contact, rail, color and destination fraction. The controller seats the moving group, checks travel limits, generates a span from the left end to the contact and holds the final pose for later shots. The camera includes both endpoints. A regression test compares the contact and highlighted endpoint at five positions and after the cut. The first implementation supports one horizontal slide. It illustrates distance and does not calculate voltage under load.

The 0.30.2 upgrade retained all 630 existing sessions, 1,773 messages and 603 event records, the active chat and the checked Work rows. The installed executable and 23 controller files matched the release after accounting for the installer marker.

### 0.30.3 authoring change

The first installed 0.30.2 test of the same question failed. Three successful HTTP responses yielded two component field errors and one illustration rejection. No drawing reached the screen. The public lookup had found no matching reference. A passing interpolation test had established what a valid drawing would do, but left the burden of describing every attachment and shot with the model.

For the slide potentiometer the director now provides the housing and handle contours, palette, finish, opening, higher-voltage end and travel fraction. The controller finds a flat edge on the handle, builds the contact and two track terminals, and derives the qualitative consequence for negligible load. Swapping the higher-voltage end reverses the narrated change. Tests cover both polarities, an invalid destination and a grip without a viable mounting edge. Other storyboards retain the general drawing and shot contract, including the optional sweep. The compact path limits this illustration to a rightward slide in a horizontal track.

The 0.30.3 installer preserved 631 sessions, 1,775 messages, 603 scene event records, the active session and all checked Work rows. The executable and 23 controller resources matched the release. Repeating the same prompt with the saved DeepSeek connection again found no matching public source. One illustration rejection was followed by a successful drawing at 16.674 s. Pixel review passed all four cues. The rendered contact center and highlighted endpoint coincided at x = 148.5 before travel and x = 307.32 after travel. The last close-up held that position. Three camera endpoints were distinct. After restart the installed app recovered the four captions and six selectable regions per cue in reverse order with no new generation.

These are individual trials with different provider responses. The time difference cannot establish a speedup or a first-attempt success rate. A live first-attempt failure remains on the slider. The final build passed type checking, 513 automated tests and the browser film test. The native review ran 60 desktop tests with two opt-in tests ignored, plus 23 scene-store tests. The desktop tests preceded the final controller-only adjustments and installer version bumps.

### Cross-component review

Chat waits for current focus and a settled viewport after preparing the references. The renderer sends the original draft separately from the enriched prompt. The host validates their association, records the source-bearing transcript and consumes only the matching draft in the same transaction. Newer typing survives. The Work editor guards navigation while files are dirty. File writes and undo keep a rollback path until SQLite confirms the checkpoint. This handles reported write failures. A process crash between the filesystem write and database confirmation still requires recovery testing.

The Work prompt limit uses the same UTF-16 length as the composer. File edits reject malformed Unicode before approval. Large preview deltas split without breaking a Unicode scalar at the native message boundary.

The review covered the agent pipeline, desktop integration and native persistence. It did not reproduce a suspected race between a Work view change and delivery of a completed result. That path still needs a controlled timing test.

## Subject visibility and flexible assemblies in 0.29

The director starts with a distinguishing contour, an attachment and a visible working detail. Each shot names a focus id and explains an observable change. The director can choose a finish across the whole sequence. Alloy adds reflective bands, luminous uses radial light, section hatches supporting solids in cross-section and flat uses unshaded fills. Existing storyboards without a finish retain their original treatment.

For a flexible strip, a shot can name a horizontal support at the left, right or both ends and a signed vertical deflection from rest. Each straight edge, including the closing edge, maps to a quadratic curve in a common coordinate system. Using the same curve commands at rest and under load keeps the shared boundary together through interpolation, rewind and replay. Geometry stays in ordinary Studio paths. There is no new stored program or database migration. This is qualitative motion for initially straight edges. It does not solve elasticity or infer which material expands more.

The local reviewer renders each named storyboard endpoint again with just the focused part removed. At least 16 pixels in the 480 by 240 composite must change by 24 or more in a color channel. A failure produces a cue-specific correction through the native review channel. This test catches obscured subjects. It cannot establish human recognition, scientific accuracy or visibility between sampled endpoints.

### What changed after the first installed trial

On 0.29.0 the bimetallic strip exhausted three drawing attempts. The pressure sensor passed raster review on attempt three but the saved diaphragm outline did not change during the explanation. The observation is based on the actual SVG paths. A visible component alone does not prove the claimed motion.

In 0.29.1, for questions about bending a layered strip, beam or diaphragm, the agent can describe the layers in order, the support, travel direction, surrounding artwork, optional opposing plate and causal captions. The controller constructs the seams, mount and plate, and verifies that the loaded clearance is smaller than the rest clearance and remains positive. This narrower tool deliberately constrains the mechanical geometry. The broader storyboard tool remains available for other illustrated mechanisms. Neither route establishes the independent truth of the selected materials or loads.

The 0.29.1 strip run saved on the first drawing call. The pressure sensor saved on the second. The measured gap fell from 32 to 9.56 drawing units. The second run found no public match, and its caption inferred proportionality without a calculation. Version 0.29.2 rejects explicit proportional and linear claims for this qualitative sensor study and adds a fixed substrate. It supplies two reviewed notes per subject without asking the user to search.

- The [Iowa demonstration](https://instructional-resources.physics.uiowa.edu/4a3010-expansion-contraction-demo-bimetal-strip) and [NYU demonstration](https://physics.nyu.edu/~physlab/Demos/updatedEquipment/thermodynamics/bimetal2.html) describe the laminated pair and thermal bending.
- [Bi et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC12234868/) describe the moving and stationary electrodes. The [normalized sensitivity study](https://www.mdpi.com/2072-666X/17/8/941) discusses how diaphragm sensitivity depends on geometry and pressure.

### Installed Windows results for 0.29.2

The NSIS upgrade retained the 619 pre-upgrade sessions, 1,745 messages and 594 event hashes as well as the checked Work records. The installed binary and 23 controller files matched the packaged build, accounting for the NSIS bundle marker. The following measurements came from the installed WebView and the saved DeepSeek V4.1 Flash Free connection using the two README prompts.

| Successful run | First save, runner time | Calls | Observed in the rendered paths |
|---|---:|---:|---|
| Brass and Invar strip | 31.236 s | 3 | The shared seam remained joined and the tip moved from 109 to 131.44 and back to 109. |
| Capacitive pressure sensor | 69.800 s | 3 | Both edges stayed fixed, the electrode was stationary and the midpoint gap fell from 32 to 9.56 drawing units. |

Both runs accepted a research proposal, rejected one drawing for scene fields and passed raster review on all four cues after correction. Two earlier strip checks were inconclusive due to a test wait timeout and a foreground admission block. The final strip session reopened and all four captions and focus regions were checked in reverse order without starting a generation. These timings are individual observations from successful runs. They exclude app startup and earlier attempts.

Both designs still use a similar shot sequence. The sensor inlet reads as a solid stem, and the verifier does not establish a continuous pressure passage. Before Step 34, test additional held-out mechanisms, improve the visibility of cavities, collect human recognition judgments without titles and isolate which schema fields most often need repair.

## Research decoding and rotating assemblies in 0.28

The researcher can return a tool argument object, a JSON string or a single JSON code fence. A small vocabulary maps spelling variants such as “cross-section” and “in contact” to existing directions. The 2,048-character bound, strict fields and distinct role names still apply. The broker separates invalid JSON from invalid plan fields. An explicit conflict suppresses the reference. A malformed plan falls back to ordinary direction without spending another request. Earlier traces did not record raw arguments, so the exact cause of the 0.27.1 fallback cannot be reconstructed.

For an eligible independent first turn, the existing Chat Completions broker now handles a single centrifugal discharge or two-wheel transmission in the same way it handles a direct animated transfer. This avoids SDK process startup. It retains the shared budget, cancellation, admission, raster review and matching receipt checks. Selected objects, continuations, existing scenes, ordinary conversation and Work remain outside this shortcut.

The director can specify four camera targets and choose a material finish. The compiler maps a rolling contact shot to the point between shaft centres determined by the radii. Open belts use a wide shot for the coupling. The camera follows a common transform across both wheels and the housing. Shot targets adjust framing within the safe field, so tight assemblies can have limited camera travel.

The local critic compares each pump cue and transition midpoint with a second rendering that omits the repeated vane copies. At 480 by 240 it requires eight high-contrast 3 by 3 interior windows per copy in aggregate. It also checks each wheel index separately at the opening pose. These are provisional thresholds. They do not certify every blade individually, every instant of motion or every type of illustration. The native host binds a fixed repair message to the operation and cue. The existing four-second image budget falls back to structural review if rendering is unavailable.

### Installed 0.28.2 verification

The saved DeepSeek V4.1 Flash Free connection accepted the paired research plan on the same open-belt prompt. It saved the first drawing at 23.011 s with two provider calls, 4,007 input tokens, 2,659 output tokens, zero retries and zero rejections. All four image checks passed. The framing scale moved from 1.00 to 0.84 and back to 1.00. At the final cue the input and output angles were 158° and 73.73°, consistent with the illustrated 35/75 radius ratio. Both labels were visible. After restart both source links, both index marks and the four saved captions were present with no new generation.

The upgrade compared the installed binary and 23 controller files, checked SQLite integrity and foreign keys and retained all 614 checked session records, 1,731 messages, 590 event hashes and the original rows in eight Work tables. TypeScript, 502 repository tests and the Work, film and mechanism browser suites passed. The film suite includes an occlusion that occurs only at the midpoint of a turn. Four focused Rust tests ran on 0.28.0. The full native suite and broad hardware evaluation remain open.

### Installed 0.28.1 follow-up

On the same provider, the pump saved at 24.122 s with two calls and no rejected drawings. The research plan was accepted. Its four captions and both citations survived restart without generation. The blade silhouettes were prominent, though their broad shape resembled a gear. The friction drive saved at 20.849 s with two calls and no rejected drawings. Its 135° input and −67.5° output agreed with the half-speed narration.

The open belt ran twice without a matched reference. Both attempts produced a viewable four-cue sequence, and both failed the research assertion. The first saved at 17.652 s after an outline repair. The second saved at 27.672 s without a repair. The worker returned a paper when run separately. The original UI combined lookup failures and irrelevant results, so the reason for those two misses is unknown. Version 0.28.2 distinguishes those messages and uses paired teaching notes from [PMEC](https://pmec.ac.in/wp-content/uploads/2025/04/Basic-Mechanical-Engineering-23ES1006.pdf#page=199) and [UPTTI](https://www.uptti.ac.in/classroom-content/data/belt%20rope%20chain%20drives.pdf) for the conventional open drive. A crossed-drive subject is outside this pair.

### Installed 0.28.0 run

The same synthetic pump and friction-drive questions used on 0.27.1 ran against the saved DeepSeek V4.1 Flash Free connection. An additional open-belt prompt requested a luminous drawing on dark paper and an input, wide, output sequence. All three research proposals were accepted. The local critic passed the four rendered cues for each scene.

| Question | First save | Model calls | Input / output tokens | Result |
| --- | ---: | ---: | ---: | --- |
| Centrifugal pump | 37.719 s | 4 | 15,602 / 5,620 | Two rejected scene proposals before acceptance |
| Friction drive | 35.710 s | 2 | 3,799 / 785 | First drawing accepted |
| Open belt drive | 43.749 s | 3 | 6,657 / 5,918 | Initial generation reached 4,096 tokens. One automatic retry |

The pump replay recovered the four captions, tracer and two source links without generation. The friction drive ended at 135° and −75.94° across the touching wheels. The open belt ended at 160° and 71.11° and changed scale from 1.39 to 1.17 and back to 1.39. Its input label did not fit. The pump used section hatching and the friction drive used metallic shading. These are individual observations. Provider latency and proposal quality varied, and the sample cannot establish an average speed improvement.

In 0.28.1 the volute tool asks directly for shell, well, channel and rim colors. The previous schema requested casing and duct paths even though the compiler only used their colors. The agent retains control over blade contours, inlet detail, palette, geometry choices, camera targets and captions. The pump trace only recorded a scene-field failure, so the redundant paths cannot be identified as the cause of either rejection.

## Engineering references and assembly review in 0.27

The local subject matcher can resolve two cited notes before any external lookup. The original pairs cover centrifugal pumps, optical fiber and gear examples. A centrifugal compressor has one local note. For approved lookups the worker searches two fixed origins concurrently and retains results from either if the other fails. Each response has an eight-second deadline and a 64 KiB limit. The selector prefers a local note, then a matching open article abstract, then a Wikipedia sentence. Source eligibility and title matching cannot establish scientific agreement.

The v2 block preserves one or two sources with separate observations. Older v1 drafts remain valid. The specialist compares the evidence and may flag a conflict. An explicit conflict removes the reference from direction. The mechanical critic checks uniquely named clockwise or counterclockwise claims against the change in shaft angle at that cue. A forward flow scene must retain the direction of rotation. The critic also rejects specific unsupported absolute pressure claims and reversed pressure-recovery explanations. These are bounded English rules. Ambiguous names, conditional claims and unfamiliar paraphrases may escape review.

For a conventional centrifugal pump the agent chooses the blade outline, palette, inlet, shaft angles and discharge side. The compiler constructs an expanding collector around the shaft and joins the outlet in the direction of rotation. It checks the path against the filled contours. A changing channel width in this teaching diagram illustrates area growth. The renderer does not solve fluid velocity, pressure or head.

Version 0.27.1 keeps noun phrases such as “friction drive” intact. In direct wheel and belt scenes the critic compares explicit faster-than or slower-than statements with the two angular changes over the same cue. A relative comparison with an earlier time is outside this check. In pump cutaways the compiler searches beyond the housing for the impeller label and connects it to the rim. Labels may still be dropped when the drawing cannot fit.

### Installed 0.27.1 observations

Both synthetic prompts ran on the installed Windows executable using DeepSeek V4.1 Flash Free. Each produced four selectable cues, four passing endpoint pixel checks, two HTTP 200 responses, zero automatic retries and zero rejected drawings. Times below measure the first saved scene on the runner clock. They exclude time in the search dialog.

| Subject | Research proposal | Input / output tokens | First save |
| --- | --- | --- | --- |
| Centrifugal pump | Accepted | 5,528 / 845 | 45.881 s |
| Friction drive | Director fallback at argument decoding | 3,879 / 748 | 51.708 s |

The pump showed the inlet, turning blades, a labeled impeller, a widening collector and tangential discharge. The final caption linked slowing flow to pressure recovery. No inlet pressure value was invented. The [DOE handbook](https://www.energy.gov/sites/default/files/2026-04/DOE-HDBK-1018-93_VOL1.pdf#page=104) and [KSB note](https://www.ksb.com/en-global/centrifugal-pump-lexicon/article/volute-casing-1117650) persisted with the question. Reopening restored all four captions and tracer regions without a new generation. The blade outlines were thin against the inner well despite passing visibility checks.

The 0.27.0 parser proposed “friction” for “friction drive”. The test stopped before approving the incomplete query. The corrected version proposed the full phrase. The output showed contacting wheels of different sizes and narrated slower, opposite rotation of the large wheel. The research tool returned unusable arguments. This run demonstrates fallback and does not count as successful specialist direction.

Installed Work returned three Wikipedia results and two Europe PMC records for “Optical fiber”. Closing the research dialog and returning to Chat left the empty draft intact. The 0.27.1 upgrade preserved all 605 session records checked, 1,704 messages and 581 event hashes plus the eight checked Work tables. Integrity and foreign-key checks passed. Automated coverage included 497 JavaScript tests, TypeScript checking, film and mechanism browser suites, plus Work UI and four targeted native tests during the 0.27 cycle.

Keep Step 34 open. Improve structured research diagnostics without recording raw responses, test blade contrast across the motion, and evaluate additional assemblies and unseen questions before generalizing from this sample.

## Implementation in 0.26

For a short, standalone DeepSeek engineering question on an empty scene, [Chat](../apps/desktop/src/main.tsx) can propose a topic using a local English phrase parser. It does not infer consent from a prompt. The displayed search phrase is the only query sent to Wikipedia after approval. The worker has no conversation, project directory or model key. If a title matches, [the selector](../apps/desktop/src/visualResearch.ts) favors exact titles and sentences describing structure or action, limits the excerpt length and drops several common instruction patterns. Retrieved material remains untrusted. A matching title is a relevance heuristic. It cannot establish the truth of an excerpt.

The approved revision and quotation are stored as a reference block alongside the question. The provider runner splits that block off before solver routing. [The research specialist](../services/scene-controller/visual-research.mjs) gets the question and reference with one structured return tool. It names a changing part and a reference part, describes their visible relation and proposes a viewpoint, action, revealing detail and consequence. Its plan is transient. The excerpt and the committed scene remain available for replay. An inferred feature is marked as inferred in the plan. Conflicting material is dropped when the specialist flags a conflict. If planning itself fails, the director can still use the short reference as untrusted data.

The research request runs only in the live turn with the same cancellation signal, endpoint and usage meter. It has a 25-second deadline, a 768-token output cap and no retry. The first provider slot can be research. A distinct slot remains available for one subsequent visual, staging or simulation specialist. Calls remain serial. The plan travels as user data, separate from the solver's numerical inputs. No subagent can commit a scene. Other providers and nonmatching questions retain their existing paths.

For eligible measured material illustrations, the director and repair artist must use the same active and anchor layer identities. Each cue and three intermediate fractions are checked with the existing 240 × 120 projected paint model. The active layer must visibly respond to a verified quantity. The critic checks exposure and opening proportions. Containment requires at least 90 percent of visible active pixels over the anchor stencil. Contact requires adjacent pixels. Separate objects must have low overlap and no shared edge. These are sampled 2D checks. They cannot establish physical contact in depth or identify a mislabeled object. The independent full-size SVG raster check still runs on Studio endpoints before commit. Other scene types use the direction as advice and their own existing validators.

### Installed trials

The 0.26.0 upgrade preserved all 600 existing sessions, 1,693 messages and 578 event hashes checked before the trial. The installed app automatically proposed “optical fiber” for the question below. After one approval it selected Wikipedia revision 1392727132. DeepSeek accepted the research plan. The critic rejected the first illustration for a subject mismatch. The artist repaired the illustration with reduced detail using the verified samples. Three provider calls used 4,954 input and 1,888 output tokens. First save took 60.496 seconds in the provider runner, excluding the approval and lookup. All four pixel checks passed. After restarting the installed app, navigating the four cues in a different order recovered each intensity and five active regions per cue with no new generation. The saved revision link was verified in SQLite. The image still includes unlabeled marks. These results do not establish improved human recognition.

An unrelated centrifugal pump question uncovered a separate routing defect. The research plan succeeded, but the generic rotating mechanism path rejected three drawings, ending in text. Version 0.26.1 recognizes implicit centrifugal discharge during normal operation, including descriptions of energy transfer. The agent draws the inlet, casing, wheel and outlet. The existing compiler owns the common axis, blade repetition, duct connection and tracer path. Exclusions include blocked outlets, reverse flow, axial flow and cavitation.

Retesting the identical question on installed 0.26.1 produced four navigable cues, two HTTP 200 responses, no rejected proposals and no retries. The research specialist and director used 5,139 input tokens and 889 output tokens in total. The first committed scene arrived at 20.636 seconds on the runner clock. Four endpoint image checks passed. The rotating blades, central entry and discharge path were visible. The schematic used a round housing and straight duct. It did not clearly show the expanding volute described by the narration, and the inlet pressure assumption was not supplied in the question. The sequence is an illustration, not a verified fluid simulation.

The final installer preserved the 602 session rows, 1,698 messages, 579 original event hashes and checked Work records present at upgrade. The executable and 23 controller files matched the build. Regression evidence includes 491 Node tests, TypeScript checking, four focused native tests and the Work, film and mechanism browser suites. The full native suite and broader release matrix remain pending.

## Baseline paths in 0.25

| Stage | Actual route | Consequence |
| --- | --- | --- |
| Chat admission | [Composer](../apps/desktop/src/main.tsx) → [Rust command](../apps/desktop/src-tauri/src/main.rs) → [question](../apps/desktop/src-tauri/src/agent_question.rs) → [provider runner](../services/scene-controller/provider-runner.mjs) | Rust binds the window, project policy and session. The provider runs outside the WebView. |
| Agent turn | [Windows turn](../services/scene-controller/windows-turn.mjs) and [SDK configuration](../services/agent-runtime/src/turn.ts) | Chat has a scoped scene interface. The broader Work tool set requires a Work runtime. |
| Research | [Work agents](../services/agent-runtime/src/work.ts), [Work runner](../services/scene-controller/work-runner.mjs) and [lookup](../services/scene-controller/work-reference.mjs) | The Work researcher can list, read and search files and load skills. Its search is literal project search. The separate approved HTTPS fetch and the Wikipedia panel are different capabilities. Neither is a Chat research agent. |
| Direction | [Turn policy](../services/scene-controller/src/turn-policy.ts), [adapter](../services/scene-controller/chat-completions.mjs) and [director](../services/scene-controller/src/explanation-director.ts) | A DeepSeek first turn can take a shortcut through one specialized schema. The code walkthrough planner, measured artwork generator and mechanism routes have different inputs. An accepted inline illustration can finish the turn without a specialist. |
| Delegation | [Broker](../services/scene-controller/delegation.mjs) and [meter](../services/scene-controller/turn-meter.mjs) | An eligible fresh scene can call one remote specialist for staging, simulation or artwork. The requests are serial. A reference is appended to a user message and can reach the visual specialist. There is no research role, shared visual evidence record or reserved research request. |
| Validation | [Material review](../services/scene-controller/src/simulation/paint-review.ts), [sequence checks](../services/scene-controller/src/simulation/sequence-review.ts) and [rendered review](../apps/desktop/src/reviewFrame.ts) | Measured artwork can be visible and respond correctly to a signal while depicting the wrong object. The material classifier identifies rotors and emitters, with separate specialized checks elsewhere. Broad reference observations never become required spatial relations. |
| Display and recovery | [Host](../apps/desktop/src-tauri/src/host.rs), [controller](../services/scene-controller/src/index.ts), [layout](../packages/layout/src/index.ts), [choreography](../packages/choreography/src/index.ts), [store](../crates/scene-store/src/lib.rs) and [player](../apps/desktop/src/LiveStage.tsx) | A preview is private. The host verifies the plan before saving and releasing the presentation. Retain this boundary and the existing scoped selection, playback and history path. |

## Installed comparison in 0.25

The Windows upgrade from 0.24.2 to 0.25.0 preserved all 598 session rows, 1,687 messages and 576 event hashes checked before testing. The installed binary and 23 controller files matched the build after accounting for the NSIS bundle marker. The two live tests used separate new chats, the saved DeepSeek V4.1 Flash Free connection and this question.

> How does a fluorescent optical fiber fade if its intensity starts at 80 units and drops by 25 percent each second? Show intensity at 0, 1, 2 and 3 seconds.

| Run | Calls | Input / output tokens | First saved scene | What happened |
| --- | ---: | ---: | ---: | --- |
| Work handoff with [Optical fiber revision 1392727132](https://en.wikipedia.org/w/index.php?oldid=1392727132) and an observation about a slender core inside cladding | 1 | 1,994 / 519 | 44.853 s | Inline director design accepted. A large hatched housing dominated the drawing. A line appeared detached from the subject. |
| Ordinary Chat without a reference | 3 | 4,683 / 6,209 | 76.845 s | Unreadable arguments triggered a retry. Invalid shape data led to an accepted visual specialist proposal. A long central core was clearer. Circles near the end lacked an explanation. |

Both showed 80, 60, 45 and 33.75 units. Both produced a four-cue pixel pass and allowed cue navigation. Neither result certifies subject identity. This single pair has different retry paths. It cannot isolate the effect of retrieval or establish a speed advantage.

## Original execution order and remaining acceptance goals

1. **Route the question.** Preserve single-call conversation and simple verified scenes. For an unfamiliar subject where shape, connectivity or sequence affects correctness, ask the planner for the subject, the causal event, a short public search phrase and two to four observable requirements. Use local definitions and approved existing evidence first. Decompose long explanations into consistent shots. Avoid running all roles for every turn.
2. **Broker public research.** Show the proposed public query and destination in Chat when external access is needed. Approval covers that query and turn. Reuse the native lookup service as a capability with no project or general browsing access. The system ranks relevant results, retains revision links and extracts supported relationships. Mark inference, uncertainty and conflicts. Declining or losing the connection keeps the local path available. Never send the full conversation, attachments, credentials or workspace to a search endpoint.
3. **Make the observations testable.** For a longitudinal fiber view the stable objects could be core and cladding. The core lies inside the cladding, extends along the same axis and carries the changing signal. These are obligations on named parts. Leave palette, composition and camera to the director. Derive these relationships for each question. Keep simulation quantities separate from retrieved material.
4. **Budget for correction.** Version the planner and research contracts, bind them to the current turn, revision and exploration, and meter all provider calls. Reserve time and tokens for one targeted repair separately from evidence gathering. Preserve the verified numerical program. Invalidate late results on cancellation or navigation. Initial experimental budget for complex explanations is one plan, one lookup, one directed composition and at most one specialist repair.
5. **Check the rendered result against the same facts.** Bind object IDs to layer IDs. Verify containment, adjacency and motion over the relevant shots using projected geometry and visible pixel masks. Report the failed relation, cue and affected part. Preserve unrelated layers during repair. Reserve optional remote image interpretation for ambiguous cases with explicit consent and a compatible endpoint. A visibility verdict alone cannot certify recognition.
6. **Evaluate independently.** Add held-out domains, misleading snippets, no-result and cancellation cases, a follow-up on a selected part and offline replay. Compare single-call, manual and automatic paths on the same prompts. Record blinded recognition, causal prediction, state accuracy, latency and usage. Track unsupported checks separately from passes. Do not enable automatic remote search by default based on one pair of runs.

## Acceptance scenario

Ask how a fiber's light intensity changes without specifying a source or a style. If an external lookup is needed, approve the proposed query once. The agent selects evidence and identifies the relevant interfaces. A bright disconnected line beside an opaque housing must fail even if the readings are correct. Repair should preserve the readings. Reopen the scene offline and inspect the same selected core and the source record without another search.
