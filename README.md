# DyUI · Dynamic UI with Agents

## Visual explanations · 0.31.0

Try “How does a bellows expansion joint work? Show the folds compress from a fixed end and extend again. Follow the sliding flange and then pull back.” Pause on a working shot and compare the changing span with the rigid ends. The director can bring a pair of parts into view together, move in gradually or return to a wider view. The linear material model illustrates motion along one axis. It does not calculate stress or predict a real part’s safe travel. See [spatial direction](docs/visual-research-architecture.md#spatial-direction-in-031).

Try “How does a slide potentiometer work? Show a cutaway of its resistive track, then a close-up of the sliding wiper and explain how the output changes.” The highlighted length runs from the left end to the moving contact. Pause or seek to compare it with the final position. The highlight shows distance along the track. The output voltage also depends on the wiring, taper and load.

The director can hold a loaded shape for a closer look at its free end or working gap. A dashed line can mark the resting position during that close-up. Pressure sensors have a cut-through inlet. The controller can separate nearly identical layer colors and outline a solid cover that hides an interior detail. Try “How does a cantilever beam work? Show how a load bends the free tip and how the beam returns when unloaded.”

When Chat adds research to a question, it retains the source record in history and clears the matching original draft. Work protects unsaved editor contents during navigation. Save or discard those edits before switching workspaces.

Try “How does a bimetallic strip work? Show how the two bonded layers bend together when heated and straighten on cooling.” In illustrated explanations the director can keep a common seam through a bend, reveal an interior and select the surface treatment. Use the cue controls to inspect the resting and displaced shapes. These drawings illustrate motion qualitatively. They do not predict real displacement or stress.

For a membrane supported on both sides, try “How does a capacitive pressure sensor work? Show a cutaway and how the diaphragm flexes toward the stationary electrode.” Both examples have built-in references. Generation still requires the configured provider.

Start a new Chat with a DeepSeek model on a compatible Chat Completions endpoint. Try “How does a fluorescent optical fiber fade if its intensity starts at 80 units and drops by 25 percent each second? Show intensity at 0, 1, 2 and 3 seconds.”

Try “How does a centrifugal pump work?” to see the path from the eye of the impeller through a widening collector. DyUI checks the narrated direction of named shafts and flags unsupported inlet pressure claims in this type of illustration.

For a different shot sequence, try “How does a friction drive work? Start at the small driver, track the contact point and pull back to compare both wheels.” The director can choose each camera target and the surface treatment. The camera keeps the complete assembly in frame. Local image checks test whether blade silhouettes and wheel markers remain visible.

For recognized subjects such as optical fiber, centrifugal pumps and open belt drives, DyUI can send two built-in source notes to the model with your question. When external research is needed, review the proposed phrase. **Allow this search** sends that phrase to English Wikipedia and Europe PMC. **Continue without search** sends your question alone. In Settings, expand **Last request details** to see which roles ran and whether the artist repaired a rejected drawing.

Prefer a particular source? **Work → Research a visual** still lets you supply one. [What leaves the computer](docs/work-to-scene.md) · [Research and design checks](docs/visual-research-architecture.md)

The desktop now renders proposed Studio drawings offscreen to check visibility before saving. For measured illustrations it also tests whether a changing material is hidden by another layer. This local check works with DeepSeek and uses no additional image service.

Start in Chat. Try “How does a vibration sensor send a packet through a wireless gateway to a maintenance server?” For a measured material, try “How does a 120 C perforated ceramic nozzle cool in a 40 C room if the temperature gap halves each minute? Show the temperature and remaining gap at 0, 1, 2 and 3 minutes. Use a custom cutaway.”

New material illustrations can use flat color, hatched sections, metallic shading or luminous surfaces. The director can repeat an original contour and keep its parts selectable. See [creative direction and reference retrieval](docs/creative-direction.md) for the renderer checks, research options and limits. Avoid intermediate versions 0.24.0 and 0.24.1. They had issues opening Studio profiles or accepting new finishes.

Measured material scenes can show the history of each reading beside the illustration. Seek between cues to see how the surface changes. The trace stops at the selected sample. Add “Omit the trend lines” to keep the illustration without its trace. “No charts” requests a text-only answer in Chat. In **Last request details**, a **Sequence mismatch** means the proposed illustration failed a check against the simulated steps.

For a cooling brake disc, watch the swept surface dim around a fixed hub. For a fading indicator, follow the lens and compare the displayed readings. Brightness is a visual cue. Use the numbers for the measured change. Ask for a **custom cutaway** to use the full drawing tools instead of the compact surface controls.

In a new Chat, try “How does a phosphor indicator fade if its light intensity starts at 80 units and falls by 25 percent each second? Show the intensity at 0, 1, 2 and 3 seconds.” With a configured DeepSeek connection, use the timeline to inspect each reading. Under **Settings → Model connection → Last request details**, the artwork trace shows the director, correction and composition decisions for eligible simulation turns. A turn can retain the verified readings when illustration fails. [Architecture, tests and known limitations](docs/work-to-scene.md)

## Project agent · 0.20.3

Drag the divider or focus it and use the arrow keys to resize the project panel. **Editor** highlights code and displays additions and removed lines together. Use **Revert block** to discard a draft change. In the approval view select the files or individual changed blocks to apply. Unselected manual edits stay in your open drafts.

**Git** supports reviewed local staging, unstaging and commits. **Terminal** offers reviewed commands or a separately authorized interactive Windows PowerShell session. The interactive session executes input immediately with your Windows permissions.

To turn a project explanation into a visual, try **Plan a visual** in an empty Work session. Review and send the request. On the reply choose **Visualize in Chat**, edit the excerpt, then **Move to Chat draft**. Press Send in Chat when ready. Finish any file drafts and clear or save your existing Chat draft first. [How the handoff and visual director work](docs/work-to-scene.md)

Open **Work → Project → Choose folder** at a repository root. **Git** compares staged, unstaged, untracked and conflicted paths, including edits made outside DyUI. Click a path for its diff. **Refresh Git** reloads the working tree. Browsing leaves the index untouched.

Choose **Ask before actions** for either of these workflows.

* **Files → Edit file** opens a draft in **Editor**. Use **Open file** or **New** to add another file. **Review edits** previews the group before saving. Ask the agent for one grouped edit to use the same approval and undo flow.
* **Terminal → Reviewed commands → Start terminal** opens a local PowerShell session with approval per command. For direct keyboard input choose **Interactive → Authorize interactive PowerShell**. The authorization covers all input for up to ten minutes. End the session to resume agent work. Commands have your Windows account permissions and can affect other folders and the network.

See the [Work guide](docs/claude-agent-sdk.md) for Git prerequisites, edit limits and recovery.

After choosing a Work folder, open **Files** to browse project text and insert a relative path into your draft. **Changes** reviews the session's saved file edits. **Tasks** keeps your local checklist separate from the agent's published plan. **Agents** tracks delegated reviews and investigations. On narrow windows, close the inspector to return to the conversation.

Work shows a live task plan when the agent publishes one. Expand **Run activity** to inspect tools and model acknowledgements. Use **Agent settings → Test connection** to check a remote MCP server without a model request. The agent can list resources and read approved text resources on that server.

**Work → Project** now has a conversation, pinned composer and session selector. **Background** opens the job queue. Use the model picker to redirect the next request to another model on the saved connection. Open **Agent settings** for local plugins, specialists, structured reports, MCP OAuth and opt-in OpenTelemetry tracing.

Open **Work → Choose folder** to use the Claude Agent SDK in a local project. Start with **Read only**. To review proposed file changes, PowerShell commands and HTTPS requests, select **Ask before actions**. Commands run with your Windows user rights. Chat stays isolated from the selected folder. See the [Work guide](docs/claude-agent-sdk.md) for supported tools, skills, specialist agents, limits and session recovery.

Use **Manage session** to rename, tag or archive a Work session. Search by title or tag in the same chat, folder and provider. During generation, **Send update** redirects the main agent at the next tool or answer boundary. Use **Stop** to cancel the task.

## Moving assemblies · Step 33 · 0.15.110

In **Auto**, ask “How does a magnetic compass indicate heading? Show a cutaway and a close-up of the needle and its painted north tip rotating together over a fixed scale.” Pause on the close-up and compare the tip with the scale. The controller groups attached parts and checks supported motion claims against the animation. After a rejected drawing, this compass request and a single-pin dot matrix cutaway can use a simpler constrained design. [See the installed results and limitations](docs/visual-evaluation.md).

## Impact and return · Step 33 · 0.15.106

In a new **Auto** chat try “How does a dot matrix printer make a dot? Show a cutaway and a close-up of a single print pin striking the ink ribbon and returning.” Pause at the strike and follow the pin, ribbon and paper. The director can name the receiver, supporting surface and visible result. These are illustrative motions. The controller measures the drawn gaps and preserves part identity. It does not simulate ink transfer. See the [director guide](docs/explanation-director.md) and [installed trials](docs/visual-evaluation.md).

## Rotating and sliding assemblies · Step 33 · 0.15.103

In **Auto**, ask “How does a Scotch yoke turn a rotating crank pin into straight motion for a reciprocating saw?” Follow the pin inside the slot. Pause at either stroke reversal and compare the blade and the rod. For a different contact, ask “How does an eccentric circular cam lift a flat-faced follower?” These are illustrative mechanisms with ideal contact. See the [director guide](docs/explanation-director.md) and [test evidence](docs/visual-evaluation.md).

## Contact and compression · Step 33 · 0.15.99–0.15.101

In a fresh **Auto** chat try “How does a rubber gasket deform under pressure to stop a leak? Show its changing shape in cross-section.” Watch the support faces move inward, then pause and inspect the gasket. The example illustrates a clamped joint. It cannot predict sealing pressure. See the [director guide](docs/explanation-director.md) and [installed results](docs/visual-evaluation.md).

## Changing viewpoints · Step 33 · 0.15.98

Try a fresh **Auto** chat with “How does a loudspeaker turn electrical energy into sound? Show the inside in cross-section and a close-up of the vibrating cone.” Use the timeline to revisit the exterior, then select an exposed part to pause. For a change of shape, ask how a rubber gasket deforms under pressure. The [director guide](docs/explanation-director.md) describes the views and the limits of these illustrations.

## Cinematic composition · Step 33 · 0.15.95

Start a fresh **Auto** chat with a connected provider. Try “How does a piezoelectric sensor turn a knock into an interrupt that wakes a microcontroller?” or “How does an electric guitar signal travel through a distortion pedal to a loudspeaker?” The director can compose a setting, select a focal device and move the camera during a transfer. Pause to inspect a working part. Use the timeline to replay a step without another provider call. [Director guide](docs/explanation-director.md) · [Installed trials](docs/visual-evaluation.md)

## Working parts on one stage · Step 33 · 0.15.92

In a new Auto chat, try “How does a microphone signal become digital audio samples stored in memory?” Select a part to pause and explore it. A single Studio illustration extends its background to the edges of the app. The timeline and composer remain accessible. See [how the director works](docs/explanation-director.md) and [installed results](docs/visual-evaluation.md).

## Multiple inputs and feedback · Step 33 · 0.15.87

In a new **Auto** chat, try “How do signals from independent temperature and humidity sensors combine to produce a dew point estimate on a weather station display?” For a return path, try “How does a microcontroller use feedback from a wheel encoder to correct motor speed?”

Open **Settings → Last request details** to see provider calls, automatic retry causes and rejected proposals. An automatic retry repeats a provider request. A rejected scene can require a new proposal even if the provider returned HTTP 200. See [the validation rules](ARCHITECTURE.md) and [installed tests](docs/visual-evaluation.md).

## One-way explanations and branches · Step 33 · 0.15.84

In a fresh **Auto** chat, ask “How does an electric guitar signal travel through a distortion pedal to a loudspeaker?” Follow the moving signal. The bright lane is active, earlier lanes stay visible and future lanes are faint. Pause on a delivery to inspect the destination. Ask explicitly for feedback, alternate paths or a return trip to see those parts of a process.

For a branching example, ask “How does a message broker route one published event to two independent subscribers?” Inspect the delivery to each subscriber. This feature handles qualitative signal and network explanations. Its destination rules recognize a limited set of English phrases. See the [installed review](docs/visual-evaluation.md) for examples and limitations.

## Follow a transfer · Step 33 · 0.15.81

Start a fresh **Chat** in **Auto** with a compatible DeepSeek connection. Try “How does an alert travel through a mesh network if a sensor loses its direct link to the gateway?” Select a cue, follow the highlighted path, and enable **Voice** for local narration. The caption names the source, payload and destination. The same text is saved in chat. Older scenes retain their original wording.

The optimized path applies to supported fresh transfer questions. Follow-ups, selected content and general agent tasks continue through the SDK. See the [architecture](ARCHITECTURE.md) and [installed verification](docs/visual-evaluation.md).

## Following a signal · Step 33 · 0.15.78

With your model connected, open **New Chat**, leave the format on **Auto** and ask “How does a message broker route one published event to two independent subscribers?” Watch the highlighted path, pause on the branch you want to inspect, or select a drawing to ask a follow-up. The model can draw original symbols and choose the order of transfers. DyUI lays out the paths and animates the message. These are qualitative explanations. They do not execute the network or measure its performance. See [installed trials](docs/visual-evaluation.md) for coverage and limitations.

## Generating a scene · Step 33 · 0.15.74

Ask an engineering question in **Chat** with the response format set to **Auto**. During a window change, a new question can briefly wait for the view to settle before the app contacts the provider. For a visual explanation, use the bottom playback controls to pause, step through the sequence or enable local narration. [Installed results and limitations](docs/visual-evaluation.md) include the unsuccessful trials.

## Checking the moving pin · Step 33 · 0.15.72

For a newly generated detent, pause on the third cue. The rounded end should move with the shaft, clear of the rail. At the last cue it should settle in the other notch. The [test record](docs/visual-evaluation.md) distinguishes shaft continuity, seat contact and playback. Older scenes keep their original geometry.

## Reading a moving contact · Step 33 · 0.15.70

In **Auto**, try *“Explain how a spring-loaded detent holds a sliding rail in position. A rounded pin sits in a notch, lifts clear as the rail slides, and drops into the next notch. What does the spring do?”*

Pause while the pin is lifted. Its shaft and working end should stay visible against the background. This adjustment applies to newly generated scenes. History preserves the original appearance of each saved scene.

## An optical sensor in motion · Step 33 · 0.15.69

In **Auto**, ask *“How does a slotted optical interrupter detect the position of a moving carriage? Explain how a tab on the carriage blocks and then clears the beam between a fixed emitter and receiver.”*

Watch the receiver as the tab crosses the light path. Step through the blocked hold and retraction. The downstream line and the small light marks at the receiver should disappear together and return when the path clears. The compiler may omit decorative marks to fit a large scene. See the [installed evaluation](docs/visual-evaluation.md) for actual outcomes.

## Following two moving guides · Step 33 · 0.15.68

In **Auto**, try *“Explain the mechanism of a crossed-bar XY plotter. The pen head rides at the intersection of a sliding vertical bar and a sliding horizontal bar. Move the vertical bar right, then the horizontal bar down, then return both together. How does the pen follow?”*

Step through the four cues. Look for a horizontal stroke, a vertical stroke and a diagonal return. The [installed trials](docs/visual-evaluation.md) distinguish movement checks from caption review and first-request success. Model output varies between runs.

## A moving surface gauge · Step 33 · 0.15.65

In **Auto**, try *“Explain a mechanical surface gauge. A rounded probe slides from left to right, staying in contact with the straight upper surface of a fixed plate that rises towards the right. Why does the probe rise?”*

Step through the explanation and inspect the tip against the upper edge. The controller can now fit the probe to a moving or stationary surface, keep attached details together and reveal a movement path. See [the supported geometry](ARCHITECTURE.md) and [the actual installed runs](docs/visual-evaluation.md).

## Following contact through motion · Step 33 · 0.15.62

In **Auto**, ask *“Explain how a spring-loaded detent mechanism holds a sliding rail in position. A rounded pin sits in a notch, lifts clear as the rail slides, and drops into the next notch. What does the spring do?”*

Step through the explanation. Watch which groove is highlighted before and after the rail travels. Select a groove to ask a follow-up. See [how the controller checks contact](ARCHITECTURE.md) and the [installed results and limits](docs/visual-evaluation.md).

## Independent guides and motion review · Step 33 · 0.15.61

In **Auto**, try *“Explain the mechanism of a crossed-bar XY plotter. The pen head rides at the intersection of a sliding vertical bar and a sliding horizontal bar. Move the vertical bar right, then the horizontal bar down, then return both together. How does the pen follow?”*

Pause and step through the four cues. Check whether the pen follows the crossing, each guide waits for its turn, and both return to the start. The controller can align an object to two different moving parents, check clearance during travel and flag contradictory movement and contact claims. These checks have [specific limits](ARCHITECTURE.md). See the [installed test results](docs/visual-evaluation.md) for delivery failures and visual review.

## Spatial mechanisms · Step 33 · 0.15.57

In **Auto**, try *“How does a slotted optical interrupter detect the position of a moving carriage? Explain how a tab on the carriage blocks and then clears the beam between a fixed emitter and receiver.”* Watch the light path at the tab. Pause during the blocked hold and compare it to the last cue. The supported model uses one straight beam, a translating opaque part and a moving support.

Try *“How does a sliding gate control the discharge of grain from a hopper?”* Pause while the gate is open and step back to the start. In supported scenes the gate clears the discharge point before grain falls. The camera includes the falling particles. Labels avoid the stream and mechanical joints, and may be dropped where space is tight.

Try *“How does a spring-loaded check valve let water flow in one direction and stop it from flowing back?”* In a supported cutaway, pause on the open valve to see where the flow indicator turns around the poppet. Seek back to the closed position to compare it. In straight sliding mechanisms, a direction arrow can follow the stroke when the illustration has room. These cues illustrate motion without claiming a measured flow rate.

Try *“How does a hydraulic press lower its upper platen onto a sheet of metal, hold it against the fixed lower die, and then retract?”* Seek through the stroke and check the connection from the cylinder to the platen. Supported sliding drives can use light or dark backgrounds, linework, solid color or sectional hatching. The agent authors the surface details. The controller computes the connecting geometry.

In **Auto**, try *“How does a pneumatic parallel gripper close two opposing jaws around a workpiece and release it again?”* Pause at contact and step back to compare the clearances. The agent can now attach one part to another and specify a gap at each step. These are geometric constraints on original artwork. Generation can still fall back to text if the model proposes an invalid assembly. See the [installed evaluation](docs/visual-evaluation.md) for the results.

Ask *“How does a wedge actuator lift a guided follower?”* in **Auto**. Seek through the motion and look at the point where the round roller meets the slope. For a different mechanism try *“How does a hinged ventilation damper flap control air through a duct?”* Watch when the air moves through the opening and when the flap closes.

The agent can draw repeated section lines, grooves or windings as part of a moving object. Small local outline errors can be corrected before asking the model to try again. These are qualitative illustrations. The inclined contact model assumes a straight surface and a constrained follower. It does not predict load, friction or roller spin.

In a fresh **Auto** chat, ask *“How does an open belt drive transfer motion from a small motor pulley to a larger pulley mounted above and to the right?”* Watch the painted index marks as the shafts turn. Compare this with *“How do two touching friction wheels drive each other?”* In the ideal no-slip model the smaller wheel turns faster. External rolling contact reverses the direction. Pause or seek to compare the two wheels at the same point in the explanation.

Try *“How does a linear solenoid pull a plunger into a coil and let a return spring push it back when power is cut?”* The agent can author a free layout with simple primitives and custom paths. The controller attaches the spring to painted parts and checks for compression followed by a return to the starting position. This is a qualitative illustration. It does not calculate the electromagnetic force.

For a crossing, follow the same named object from the first caption through the return of the arm. DyUI checks the clearance between the moving arm and the traveller. In supported centrifugal cutaways, a thin blue trail follows the moving particle. Pause or seek to inspect where it passed through the housing. This is a geometric check of the illustrated route. It does not predict fluid behavior.

In a fresh **Auto** chat, try *“How does a hinged stop release one package on a conveyor belt?”* or *“How does a centrifugal blower rotor move air from its intake through the outlet?”* The director can attach a traveller to a horizontal surface and align a marker with the painted destination described by a cue. Check the [installed evaluation](docs/visual-evaluation.md) for measured results and limitations.

Try *“How does a hinged parking barrier admit a car and close again?”* in a fresh Auto chat. When the agent names the arm and there is room, its label travels with the arm and stays upright. Use **Voice off** to enable local narration. Playback waits for the voice to start and keeps the caption visible until both speech and movement finish. If the local voice fails, the scene continues with captions. With a voice that reports word positions, pausing and resuming repeats the last reported word.

Try *“How does a centrifugal impeller move water from the eye toward the outlet when the motor starts?”* in a new Auto chat. The director can draw a blade, repeat it around an axis and rotate the assembly while the camera moves. The generated composition varies by request. Use the cue buttons to inspect each stage.

Playback waits for Windows to confirm the displayed scene. A transient rejection triggers a fresh check of the same saved revision. If the message persists, use **Retry saved view** to recover the scene without another model request.

In a new Auto chat with DeepSeek, try *“How does an electromagnetic relay close a normally open circuit and then release it when power is removed?”* Use the timeline to inspect the sequence. The director can stage an illustrated mechanism, reshape parts, join moving objects and choose a different focus for each cue. These qualitative demonstrations are illustrations.

For a measured example, ask *“How does a warehouse lift raise a pallet using an overhead cable? It starts on the floor at 0 m, rises 2 m each second and stops at 6 m. Give the history of height and remaining distance in m at 0, 1, 2 and 3 seconds.”* The height should progress through 0, 2, 4 and 6 m. The controller evaluates the agent's equations. Check the physical assumptions before relying on the illustration.

## Cinematic model composition

Connected objects can now sit at different heights. A link meets the visible outline at each end, and a moving marker follows the same path. Try *“How does a video encoder process a recording over time? It starts with 96 MB of raw input and an empty output file. Each second it consumes 16 MB of raw input and writes 4 MB of encoded output. Give the history of remaining input and encoded output in MB at 0, 1, 2 and 3 seconds.”* At the last cue, check for 48 MB remaining and 12 MB written. The agent chooses the composition on each run.

Try a sampled process in a new **Auto** chat. For example, ask *“How does a network buffer change over time? It initially holds 20 packets. Each second 2 packets arrive and 5 packets are sent. Give the history of packets remaining and cumulative packets sent at 0, 1, 2 and 3 seconds.”* The expected final values are 11 remaining and 15 sent. This example uses provider-authored equations. Check the measurements as you step through the explanation.

The director can choose free layers or connected objects with internal levels, pulses and moving markers. Optional artwork may disappear during repair if it obscures a measurement. If the illustration fails review, the application can still show computed views. See the [installed evaluation](docs/visual-evaluation.md) for outcomes and limitations.

In a fresh DeepSeek chat in **Auto** mode, try *“How does an optical attenuator affect a laser beam? Starting at 80 mW, each second the filter halves the transmitted power. There is no reflection. Give the history of transmitted and absorbed power in mW at 0, 1, 2 and 3 seconds.”* Step through the scene with the arrow keys. The output beam should narrow as transmitted power falls. Each end attaches to the outline of a named component.

Try *“How does conservation of volume work when a pump transfers 2 liters per minute from tank A to tank B? Initially A holds 10 liters and B holds 1 liter. Give the volume history for Tank A and Tank B at 0, 1, 2 and 3 minutes.”* Use a new DeepSeek chat in **Auto** mode.

The director can place several moving objects, choose their layering and camera targets, and suggest where the measurements belong. It can submit a model and artwork together. A specialist can repair the illustration if necessary. When the scene fits, you can inspect the artwork and its signal traces on one stage. Select a part to pause, ask about it from the bottom dock, or use the arrow keys with the stage focused. Request *separate views* to keep the history in a second view.

For a motion example, ask *“Simulate a train on a 42 m track. Start at 2 m and travel right at constant velocity 5 m/s. Plot position and remaining distance at 0, 2 and 4 seconds.”* Watch the wheels and the track as you step through the cues. Fully specified rightward motion, cooling, closed-volume transfers, clockwise rotation and optical attenuation can show locally computed readings while the artist is working. This shortcut supports a limited set of English expressions and uniformly spaced samples. Other numerical questions still use the general model tool.

The director can also draw its own rotating outlines using an angular signal. Try *“How does a rotary indexing table turn a workpiece clockwise from 0 degrees toward a stop at 180 degrees? It advances 60 degrees per second. Give the history of angle and remaining angle in degrees at 0, 1, 2 and 3 seconds.”* The model chooses the visual treatment. Invalid optional layers can be discarded locally while preserving independent subjects and their measurements.

The current compiler integrates up to three signals. It keeps the earlier layout for dense scenes or unsafe placements. Settings shows whether a primary or alternate drawing was accepted. For tank transfers with recognized volume units, both levels must follow the computed volumes. If the artist omits one, DyUI checks its alternate and can fall back to the computed views. Run `npm.cmd run test:film` with Microsoft Edge installed for the single-stage browser check.

### Checking the animation against the model

Questions about change over time can trigger artwork automatically. Step through the explanation and compare the moving parts with the measured values. In separate views, the illustration and history still share one playback clock.

In a new DeepSeek Auto chat try *“Animate the cooling of a hot metal part over time with a moving thermometer and synchronized history. It starts at 90 C in a room at 20 C. Halve the temperature difference each minute. Show temperature and difference at 0, 1, 2 and 3 minutes.”*

DyUI checks the readings before the drawing specialist starts. If the artwork fails, you can still inspect the computed model. Settings shows a diagnostic category for the failed attempt. [Compare the installed runs and reproduce the measurements](docs/visual-evaluation.md).

For a different kind of movement, try *“Simulate and animate a motorized cart traveling horizontally along a 12 m rail with synchronized history. Start at 0 m and move right at constant velocity 4 m/s. Show Position and Remaining distance in meters at 0, 1, 2 and 3 seconds. Show the cart and its moving position marker.”* Use a fresh Auto chat. The artist can draw a complete assembly and move it together. Under **Settings → Last request details**, check whether it used the primary design, a separately checked alternate, or the standard calculated view.

## Adaptive generation · Step 32 · 0.14.1

Try the cache question below in a new DeepSeek Auto chat. You can now inspect the initial readings while the model designs the scene. Select a reading to hold it, then choose **Continue to scene** when the result is ready. Without an interruption, the scene opens at a reading boundary. Eligible engineering models and walkthroughs can also start during specialist work. See [examples, limits and checks](docs/adaptive-generation.md).

## Verified cache walkthroughs · Step 31

In a fresh Auto chat, try *“How does a two-line direct mapped cache starting empty handle block numbers 0, 1, 2, 1? Track cumulative hits and misses.”*

Watch the packet travel to the selected line. A miss fills an empty line or displaces the previous resident. A hit returns the packet. The second view records the access history. Step back to the third request and select line 0 to inspect the replacement. [Supported inputs and verification](docs/cache-walkthroughs.md).

## Adaptive delegation · Step 30

With a DeepSeek chat connection, start a new chat in **Auto**. Try *“Animate the cooling of a metal part over time with a moving thermometer and synchronized history. It starts at 90 C in a 20 C room. Halve the temperature difference each minute for three minutes.”*

The Director can use one extra provider request for scene staging, artwork or simulation repair. Open **Settings → Models → Last request details** to see which specialist ran, its outcome, elapsed time and reported tokens. Greetings and text-only requests stay on the ordinary path. Include **no delegation** in a prompt to skip specialists. [How delegation works](docs/adaptive-delegation.md).

## Explanation Director · Step 29

Start a new chat in **Auto** and ask *“Dry run Kahn’s algorithm on the graph A → B. Why is A ready first?”* With a compatible DeepSeek connection, DyUI requests a shared plan for the actors, pseudocode and narration. Step through the timeline to compare the current values with the highlighted line. Use **Explore** on a detail to ask a separate question.

The walkthrough is illustrative. DyUI checks references and keeps both views in sync. It does not run generated pseudocode. Existing specialized simulations still compute their own results. [Director design and verification](docs/explanation-director.md).

## Nested visual explorations · Step 28

Open a saved scene and select a detail. **Explore** opens a child chat with the topic and selected excerpt. Type your question there. **Send** in the original scene still updates that scene. Each level has its own conversation, draft and scene history.

Use the arrow in the bottom dock to return one level, choose a breadcrumb to jump back several levels or use **Branches** to reopen a child. Narrow displays let you scroll along the breadcrumb trail. The return position belongs to the unchanged saved scene. Press Play when you are ready to resume.

Try this offline with **Ctrl+K → Write a local note**. Save “CPU”, choose **Explore**, then save “Cache” in the new chat. Explore again and save “SRAM”. Reopen CPU and use Branches to revisit Cache and SRAM. [Storage, recovery and test procedure](docs/nested-explorations.md).

## Cinematic workspace · Step 27

Open a visual answer in **Scene**. The player sits above a compact input. Select an object to pause, then type a follow-up or use **Conversation** (`Ctrl+Shift+C`) to read the current chat alongside the scene. Press `Esc` to close the drawer. It shares the conversation and draft with **Chat**. On narrow displays, focusing the input closes the drawer.

Open **Response options** next to Send to change models, adjust supported reasoning effort or choose **Text only** for one question. A text reply opens the conversation. Visual replies leave the stage clear. **Chat** and **Work** remain available at the upper left. See the [workspace and playback guide](docs/cinematic-playback.md).

## Shared playback · Step 26

In a live explanation, use the single player above the composer. Select a cue to inspect it, press **Play** to watch it, or select a moving part to pause the whole scene. Use **Voice off** to turn on local narration. The speed menu applies to both motion and speech. When captions from paired views repeat the same measurements, the player reads them once. Select a caption to refer to its source.

**Play**, **Resume** and **Replay** work locally. **Continue generating** sends a new request for an unfinished explanation. The [playback guide](docs/cinematic-playback.md) covers keyboard controls, recovery and verification.

## Agent diagnostics · Step 25

After a foreground question, open **Settings → Models → Last request details** to see provider calls, request timing, token usage and rejected visual proposals. Incomplete usage appears as unavailable. The report is kept in memory. No provider key or chat text is included. See the [agent architecture review and measurement guide](docs/agent-runtime-foundation.md) for the pilot design and limits. Specialist execution remains disabled.

## Executable visual programs · 0.9.0

In **Chat → Auto**, ask “A 90 °C part cools in a 20 °C room. Each minute the temperature difference halves. What happens over three minutes? Show a custom gauge and a synchronized history.” Look for a **Model** stage, inspect its assumptions in the answer and step through the readings. The final temperature for those assumptions is 28.75 °C.

The agent can now define a new simulation with equations, vectors, conditional updates and original artwork. DyUI runs the equations locally and binds the results to readouts, gauges and moving shapes. A **Signals** stage can accompany the main view. The model's assumptions and equations still need human review. See the [programming guide](docs/engineering-scenes.md) for limits, examples and how to distinguish a simulation from an illustration.

## Agent-designed simulations · 0.8.0

In **Chat → Auto**, ask “How does a stack work? Push 2, push 7, then pop. Show the result in a retro arcade with a glowing curved row of storage pods.” Try the same steps in a new chat with an industrial lift. The artwork, placement and movement can change. The stack should always return 7 and retain 2. Select an object to pause or use the cue buttons to inspect a step.

For [six supported systems](docs/engineering-scenes.md#agent-designed-simulations-in-080), the model can create both views and anchor artwork to computed state. DyUI calculates values and captions locally. A standard simulation remains available when the model omits a custom layout or a drawing repeatedly fails validation. The agent can still illustrate other topics, where the numerical guarantees of these simulations do not apply.

## Executable explanations · 0.7.0

The standard stack display moves the original value into the return tray. It separates the three operations from the one remaining element. Click a part to pause, use the arrow keys to inspect another step, or reopen the saved scene later.

For a paired example, try “How does a rotating crank drive a slider? Show the displacement graph alongside it.” The two views share one playback clock. The [simulation guide](docs/engineering-scenes.md#executable-simulations-in-070) lists the supported inputs and checks for stacks, queues, TCP, UART, slider–cranks and planar arms. Other subjects can still use original artwork and existing visual tools. Model choice, input interpretation and availability depend on your provider.

## Engineering explanations · 0.6.1

Try “Explain a FIFO queue. Show the slots and a synchronized occupancy meter in separate views.” A connected agent can draw two linked views, move groups around a shared pivot and animate a part inside its group. Pause either view to inspect both. Generation depends on the provider. The application checks visual structure and motion but cannot guarantee the model's technical explanation.

Open a fresh **Auto** chat with a connected model. Try “How does a CPU cache miss work? Walk me through the journey of a cache line from main memory to the CPU.” The agent can now author an original animation with loops, equations, paths and per-part motion. Select a moving part to pause, ask a follow-up or choose a step to inspect. Use the arrow keys within the stage to move between steps. Ask for text only to skip visuals.

Try “Dry run Two Sum with [3, 2, 4] and target 6.” A local simulator can compute the active line, array positions, variables and map entries. Binary search and maximum subarray also have local simulators. General code walkthroughs are illustrations. The desktop never runs pasted application code.

The [engineering scene guide](docs/engineering-scenes.md) covers how drawings are generated, what can move, which details are checked and how to reproduce the live tests.

## Interactive scenes

Try **Ctrl+K → Explore the tides** for a local example. Switch between low, rising and high water. The coastline, reading and explanation change together. Select the reading to reference that specific view.

For a live test, open a fresh chat in **Auto** and ask “Design an interactive tide explorer UI. Let me switch between low and high tide, with an original animated coastal illustration and changing sample readings.” Try another subject, such as a music mixer with dry and wet settings. A generated interface can simulate a change on screen. It cannot operate hardware or other apps.

The model can compose a new hierarchy of text, artwork, meters and controls. The desktop validates the description, schedules its entrance and renders it with React, SVG and Motion. The [composition guide](docs/interactive-compositions.md) covers the contract, scope and evaluation steps.

## Original animated scenes in 0.5.2

Try “How does a bee carry pollen from one flower to another in a meadow?” in **Auto**. The agent can draw a setting, animate separate subjects, guide the camera and change an object as it receives something. Select a subject to pause at its current cue. Use Play to continue or select a cue to inspect the settled drawing. With reduced motion enabled, cue changes show their final frames with a fixed wide view.

The model chooses the format. Ask for an original animated scene with a tracking shot to request this mode explicitly. For a schematic network, formal diagram or short written answer, the earlier formats remain available. Artwork is validated vector data. Its quality and factual accuracy still depend on the model.

## Animated explanations in 0.4.21

In a fresh chat with **Auto** selected, try “How does water travel from the sea into clouds and return to the ocean?” Click a participant to pause, inspect its label and ask a follow-up. Use the playback controls to continue. Water, electrical and computing systems, space, natural cycles and general processes use different artwork and typography. Locally drawn scenery follows the same playback clock as the actors.

For short closed loops on supported Groq models, the agent writes the captions and ordered transfers in one call. The desktop can reuse those captions after the scene is committed. Optional Qwen review, corrections and a fallback after a refused tool call can use extra calls. Free Groq accounts still have request and token limits.

Other providers that support scene tools can use the same artwork and playback controls. DeepSeek uses the general agent loop and local validation. The extra Qwen review setting only appears for a saved Groq endpoint.

## Visual review in 0.4.15

With a saved Groq connection, open **Settings → Models → Visual review**. Choose **Review complex visuals** for animated or multi-part proposals or **Review all eligible visuals** for every supported proposal within the turn budget. The choice takes effect immediately for the current chat model on this device. **Local checks only** is the default.

The selected model still creates the scene. Groq's Qwen 3.8 27B reviews a private rendering of proposed drawings and stages against the prompt. It can flag an incorrect subject, an omission, reversed causality, misleading labels or poor legibility. A high-confidence finding sends the proposal back for correction before saving. Inconclusive and unavailable reviews are reported alongside the local result.

Enabling review sends the prompt, a PNG of the proposed visuals and their descriptive metadata to Groq. Up to three additional paid reviews can run per turn. Redraws also use the chat model. Review excludes existing chat history, the desktop, settings and unrelated scene objects. It does not run on history playback, local edits or text-only responses.

## Try an animated mechanism in 0.4.11

Before a new illustration appears, DyUI checks whether its parts are visible at rest and during movement. If a larger shape hides a smaller one, DyUI can change the drawing order locally. If that cannot fix the drawing, it asks the connected model to revise the rejected beat. A revision can use another provider request. The local check never uploads a screenshot.

In **Chat → Auto**, ask “Draw two separate animated cutaways. Press a switch, then send a signal that starts a fan. Nest the blades in a rotating hub and put a pulsing mark on one blade.” A connected model can draw both objects in one turn. The result depends on its choice of tools and relationships.

For the example tested with Groq at Medium effort, use “Draw two animated objects, a battery and a lamp, with short captions. Use illustrate_parts exactly once. The battery has a case and a glowing charge nested inside it. Send a signal from the battery to the lamp. The lamp has a shade and a pulsing light inside it. Put afterDrawing 1 on the lamp. Use simple closed polygon paths with no hidden parts.”

Select a moving part to pause. The reference includes its parent names. Use **Resume**, **Replay** or the illustration time slider to inspect the sequence. The slider changes the animation within the current scene. Use History to inspect older saves. With reduced motion enabled, the objects stay still.

For a hinge, ask for a rotating axle with an arm attached as a child. The arm turns around the axle and the view fits the whole sweep. Signals travel around other scene objects and the composer. When a passage is completely blocked, watch the highlight move from the sender to the receiver.

## Try selectable illustrations in 0.4.8

Open a fresh Chat in **Auto** with a model that supports tools. Try “Draw a labeled cutaway of a pocket flashlight. Make the barrel, battery, switch, reflector and lens separately selectable.” Select the lens on the drawing or use Tab and Enter on a part name. Check the selected reference in the composer, then ask “What does this part do?” The reference tells the agent which part you saw.

The model draws the shapes and writes the labels. DyUI checks the drawing, controls the reveal and saves it with the chat. You can reopen saved illustrations offline. Use **Scene objects** to return a different drawing to focus. Results vary by provider.

For two independent objects, try “Draw a house and a sailboat as two independent selectable illustrations. Submit both drawings in one call. Give the house walls, roof and door. Give the boat a hull, mast and sail. Use simple polygons. Keep each part description very short.” Choose the smaller drawing to focus it and reveal its part controls.

## Try a closed loop in 0.4.5

With a provider connected, leave **Chat** in **Auto** and ask “How does the water cycle move water from the sea through the atmosphere and back?” Select a moving participant to pause and choose **Play** to continue. When transfers form one complete loop across the same actors, DyUI can draw the return path even if the model describes the scene as a process. A branching network or an open path keeps its original layout. The exact answer and illustration depend on the model.

Independent players now advance together and wait for enabled local narration at cue boundaries. If a scene stalls while loading, return to the DyUI window. The host can request one redraw of a committed scene. A redraw incurs no model call.

## Try a coordinated explanation in 0.4.2

Press **Ctrl+K** and choose **Compare two circuits**. The arrows indicate active paths. Select a bulb to pause, use **Play** to continue, or jump to the second cue to see which branch survives. This local example works without a provider. With a connected model, leave Chat in **Auto** and ask “After I push a commit, how can lint and tests run at the same time before a build starts?” The model can combine illustrated actors, simultaneous transfers and changing states in one interactive explanation. Exact choices vary by model.

For a local comparison of the original player with the new one, run `npm run review:motion` and open `target/performance/review.html`. The optional feedback download stays on the device.

In 0.3.7, try “How does water get from a tree’s roots to its highest leaves?” in **Chat** with **Auto visuals** selected. DyUI asks the model to illustrate the mechanism as it explains. For a comparison, try “How do wind turbines and solar panels differ?” The model can create separately selectable objects. Open **Scene objects** to focus, pin, compare or recover one. Click a moving actor to pause, then press **Play** to resume. Visible interactive stages in one field share playback commands. See the [installed motion checks](docs/motion-comparison.md) for results and limits.

A Windows-first desktop workspace for Living Scene. The Tauri host starts a private Node controller and restores the active SQLite session. React displays a verified projection of up to 24 live objects, with priority for focus, comparison and pins. Search reaches the full scene. The browser preview works without a profile.

## Use the installed Windows app

Once DyUI saves a Chat message, the composer clears so you can type your next question. If the provider fails before saving a scene change, **Edit prompt** brings your question back when the composer is empty. If a visual was saved before a provider interruption, the notice confirms it. Dismiss the notice to keep exploring. When the service is available, ask for a text-only summary to avoid generating the scene again. The sidebar scrolls with the mouse wheel, trackpad or keyboard even though the scrollbar is hidden.

Open DyUI and type in the centered composer. Offline, Enter saves a local note. With a compatible chat model configured, Enter starts a visual explanation. The model can build related objects over successive beats and update an existing object by identity. Use **Commands** or **Ctrl+K** to choose **Write a local note**, **Create a local flow**, or the interactive blue-hour example. For a flow, enter `Build → Test → Deploy` and choose **Save flow**. Select the test step with the pointer or Tab and Enter before adding a related note.

Use the sidebar to switch between **Chat** and **Work**. On narrow windows, open it from the upper left. Choose **New chat** or press **Ctrl+N** to start a conversation. **Recents** shows drafts, projects and the latest task status. Select the title or the three dots beside a chat to rename or archive it. **Search chats** finds titles, project names, message text and task prompts, including archived conversations. Choose **Restore** to make an archived chat available again.

**Chat** starts in **Auto visuals** with a connected chat model. Send with Enter or the arrow. A greeting or simple fact can stay in the transcript. For a question like “How does an eclipse work?” the model is instructed to build a live explanation without waiting for a drawing request. The model decides when a visual helps. Select **Text only** for a guaranteed read-only reply to one message. Common requests like “no visuals” also use the read-only path. After a successful reply, the next prompt defaults to Auto.

**Reasoning effort** is remembered locally by model. Default keeps the existing provider behavior, including Low on supported Gemini models. Choose Low, Medium or High where supported. Higher settings can increase latency and usage. A fixed control means DyUI has no verified effort setting for the current endpoint and model. Work uses its own defaults.

**New chat** reuses a blank workspace in the same project. Empty, unnamed sessions stay out of Recents and Search. Saved scenes, named chats, messages, drafts and tasks are retained. Generated visuals open on the full display. Use **Chat** to return to the conversation and **Scene** to reopen the canvas. Within a scene, **History** becomes available after the second save. Choose **Back to latest** to resume writing. Use **Ctrl+,** for Settings and **F11** to leave or enter full screen.

**Work** runs a read-only question against the current chat’s saved context. Start a task and switch chats while it runs, or choose **New work session** for a separate chat in the same project. Chat and Work save separate drafts. The task list shows the latest 32 tasks in this chat. Completed results stay in their original session. Cancel a running task or retry an unsuccessful one from the current scene. Up to three tasks can run across chats, one per chat. Quitting the desktop app interrupts unfinished tasks.

### Reading a reply

Longer answers can use README-style Markdown, including headings, numbered steps, task lists, quotes, tables and code blocks. Choose **Copy code** to copy a snippet. For a written guide, use **Text only** and ask for the sections you need. Short answers can stay brief. The same formatting applies to assistant messages in chat history, Work results and the response below a scene. Original messages are preserved. HTML stays literal, images show their descriptions, and web addresses are readable text.

Version 0.3.0 upgrades the SQLite profile to schema 9. Back up the closed profile before downgrading or testing an older build. Older builds require a pre-upgrade copy.

The sample is temporary. Choose **Close sample** to return to the normal workspace before writing a note you want to keep. If verification fails and you choose the local preview, **Add to preview** only changes the preview. Look for **Save note** to confirm that you are in the persistent workspace.

In a generated scene, **Pause explanation** holds the current beat. You can also select a moving stage and ask about it. **Inspect scene** opens the current scene for a follow-up. Reopen the chat to see the held beat and its highlighted stage. **Continue generating** continues an unfinished explanation with the configured model. **Replay explanation** plays completed beats locally. With the scene focused, Space controls playback and the arrow keys step through cues in a timed scene or through saved beats elsewhere. The composer keeps its usual text-editing shortcuts.

## Work with your data

- Press **Ctrl+K → Import CSV**. Use UTF-8 with a header and up to 2,000 rows, 64 columns and 128 KiB. A fully numeric column enables a signed bar chart. Change **Measure** to compare another column. Select a cell or bar with a click or Tab and Enter. The composer shows the exact row and measure.
- With the dataset in focus, use **Commands → Refresh CSV** and pick the replacement. **History** shows the previous snapshot. The app retains imported data in the local database even after the original file changes.
- **Commands → Scene objects** finds earlier objects. Compare, pin, dismiss or bring one back by its label. Drag a Field item to set its bearing. Unpin an object if space runs out.
- Open **Projects** to create a project or move the current chat. New projects begin offline. Enable model requests explicitly before using a configured provider. New chats inherit the project. **Commands → Tasks** also opens background questions directly from the canvas.
- Use **Commands → Replay GitHub Actions JSON** with a saved [workflow job or list of jobs](https://docs.github.com/en/rest/actions/workflow-jobs) from one run. The simulation displays the supplied step outcomes and commit IDs. It cannot trigger a workflow. The JSON limit is 1 MiB and the normalized table must fit the CSV limits.
- In local explanation playback, turn **Narration** on to try an installed on-device voice. Availability depends on Windows and WebView2. Use **Win+H** in the composer for Windows voice typing.

## Start the browser preview

Install Node.js 24 LTS with npm. Open a terminal at the repository root (the folder containing this README).

```sh
npm ci
npm run check
npm run dev
```

Open http://127.0.0.1:1420 or use forwarded port 1420 in GitHub Codespaces. Choose **Try a sample scene** to explore three related notes. Select a related note or use the arrows to change focus. At small window sizes, use the arrows to read one note at a time.

Type a local note and press Enter to place it on the field. Shift+Enter adds a line break. Preview notes and focus changes live only in memory and disappear on reload. They never invoke an agent or write to the saved scene.

Click a paragraph, select text within one paragraph, or focus an article and press Enter to reference it. The composer shows the excerpt. Submit a local note to keep the reference with your reply, or use the clear-reference button to remove it. For a saved scene, the desktop host checks the target against the settled frame and its content version.

Try changing focus twice in quick succession or resizing the window while a note moves. The viewer keeps the previous frame visible while the worker solves the layout. Navigation stays available during motion. Turn on reduced motion in the operating system for short fades and near-instant focus changes.

## Live explanations in 0.2.9

Use **Ctrl+K → Follow a live payment** to see how requests and confirmations travel. **Watch a solar eclipse** instead uses a continuous illustration, moving foreground and close-up. Both examples work offline and are temporary. Close the sample to return to the chat.

For a connected chat, try “Give me a live free-form explanation of how a library routes an interlibrary loan. Show the route, then zoom into the handoff.” Another prompt to try is “Animate a cross-section of a volcano with original artwork. Move in on the vent, then pull back.” Request Mermaid explicitly for formal syntax. The model chooses its output and may need a correction.

- **Pause**, **Play**, the arrows and the segmented timeline control the explanation. With keyboard focus inside the visual, Left and Right step through cues. Space toggles play when the canvas has focus. Reduced motion starts paused and shows the completed geometry.
- Pick an object in a generated timeline with the pointer or Tab and Enter. The player stops and the composer references that object at that cue. Ask a follow-up like “Why is this part needed?” Clear the reference with the × button when you change subject.
- **Voice on** reads captions through a local system voice during playback. Captions remain visible without a voice. A paused cue resumes its motion and restarts its sentence.
- A generated timeline is one committed object. Its internal cues have separate selection targets. History shows a still of the earlier version. Returning to a saved version on this device restores the cue, without auto-playing it. Large compositions may scroll.

## Technical diagrams in 0.2.8

Press **Ctrl+K → Create a Mermaid diagram**. Pick an ER, architecture, workflow or sequence example. Paste plain Mermaid source to replace it. **Add to scene** becomes available when the local renderer verifies a preview. Select a diagram and use **Ctrl+K → Edit this diagram** to revise the same object. Both operations work offline. A local diagram save leaves your composer draft alone.

For a connected chat, try “Show a bookstore ER diagram with keys and cardinalities beside a separate sequence diagram of checkout. Use two Mermaid components.” Select an entity and ask “Add shipping to this diagram and keep the other view.” The **Source** view lets you select an exact line when a label occurs more than once. Use the zoom buttons and scroll for large diagrams. **Fit** returns to the full extent.

The application bundles Mermaid 12.4.1. It supports a bounded set of [Mermaid diagram types](https://mermaid.js.org/intro/) including labeled flowcharts, subgraphs, ER models, sequence, class, state, mind maps, timelines and [architecture diagrams](https://mermaid.js.org/syntax/architecture.html). Use plain source without Markdown fences, scripts, comments, custom styles, links, remote images or initialization directives. Each diagram is limited to 120 lines and 8,192 UTF-16 units. Use a second diagram for dense subsystems. Support for Mermaid syntax does not imply compatibility with proprietary Eraser or Lucid files.

## Original animated drawings in 0.2.7

Open **Ctrl+K → Explore light through a prism** to try three independent drawings offline. Select the prism or tab to it and press Enter. Its neighbors stay visible when space permits. Close the temporary example to return to your chat.

In a connected new chat, try “Show a seed germinating in three separate animated drawings. Draw the root growing down and the shoot reaching up.” Select one drawing and ask “Keep the shape but add fine root hairs.” A tool-capable model can draw original curves and animate their layers. It may still choose an existing diagram or text. Drawing quality depends on the model.

The selection covers one drawing, including its title and caption. The drawing language is deliberately limited to paths, circles, colors and transforms. DyUI controls the desktop layout, timing and input. It never executes model-supplied HTML or JavaScript. See [architecture](ARCHITECTURE.md) for limits.

## Compact illustrated explanations

Press **Ctrl+K → Explore animated diagrams** to try a water cycle, a build failure and an energy comparison offline. Navigate with the arrows. Select an illustration or focus a stage and press Enter. The sample is temporary. Close it before asking a live question.

In a connected chat, try “Show an illustrated four-stage water cycle in one beat.” Click the cloud and ask “Why does that stage happen? Update the same illustration.” Try “Compare solar panels and wind turbines” in a new chat. Sequences reveal stages in order. Cycles close the loop. Comparisons present both alternatives together. System reduced motion skips the stage animation.

The Groq model shortcuts in **Settings → Models** fill the model ID. Choose **Save settings** to apply it. The [visual evaluation](docs/living-scene-alignment.md) explains why GPT-OSS 120B is a good starting point for these prompts.

## Run the Windows desktop shell

For **Google AI Studio**, open **Ctrl+, → Models → Google AI Studio (Gemini)**. Choose a function-calling [Gemini model](https://ai.google.dev/gemini-api/docs/models) available in your project. Enter the [AI Studio API key](https://aistudio.google.com/apikey) in **Provider API key** and choose **Save settings**. The default model is editable. DyUI supplies [Google’s Chat Completions endpoint](https://ai.google.dev/gemini-api/docs/openai). A saved Google OpenAI base URL is recognized automatically. Do not paste keys into URLs. This preset is for the Gemini Developer API. Vertex AI has separate authentication.

Try a greeting and then a visual prompt such as “Show a seed growing into a plant.” A greeting checks the basic request. A visual checks tool calls and the return of scene receipts. Both use your provider account and may incur charges. A 404 usually means the model is unavailable. For a 400 check the API key, model ID and function calling support.

DyUI 0.2.12 gives supported Google AI Studio thinking models more room for diagrams and asks for low reasoning effort. You can keep your saved key. The higher per-request ceiling can increase usage on complex scenes. DyUI never retries a truncated reply automatically. If Gemini still reaches its limit, earlier saved stages remain available. Ask for the next stage from the current scene.

Press **Ctrl+, → Models** and choose the service hosting the ID. For example, select **Groq**, enter `openai/gpt-oss-120b` and a Groq key, and choose **Save settings**. A namespace identifies the model. The selected provider and key determine where the request goes. Verify availability and [tool support](https://console.groq.com/docs/tool-use/overview) with your provider. Custom connections take a complete Chat Completions or Anthropic Messages endpoint. Changing endpoints requires a new key. Settings saves locally without testing access.

Use **Send** for a short greeting or a visual prompt. A greeting can complete in the transcript without adding an object. For a visual test, try “Show evaporation and condensation as a two-step flow.” The composer reports agent startup, provider contact and response processing separately. An explanation can require multiple provider requests. Return to the window within 45 seconds if a visual update is waiting for focus.

Visual turns require a chat model with function calling. Whisper, Orpheus and Prompt Guard are specialized models. Their IDs can be saved but they cannot direct a scene. Requests may send prompts, recent conversation, scene excerpts and selected evidence to the configured endpoint and incur charges. Local editing and history work offline. [Configuration and offline checks](services/agent-runtime/README.md) · [Launch variables](.env.example)

Install the [Tauri Windows prerequisites](https://v2.tauri.app/start/prerequisites/) including Rust with the MSVC toolchain, Microsoft C++ Build Tools with the Windows SDK, and the WebView2 runtime. After `npm ci`, run one of the following from the repository root.

| Command | Purpose |
| --- | --- |
| `npm run desktop:dev` | Start the native window and its own Vite dev server. Stop any running browser preview first to free port 1420. |
| `npm run desktop:build` | Compile the release shell and build the Windows NSIS installer. |
| `npm run check` | Type-check the workspace, check module boundaries and build the web shell. |
| `npm run test:scene-ui` | After building, run the browser checks in installed Edge. Set `DYUI_BROWSER=chrome` to use Chrome or `DYUI_SCREENSHOTS=1` to capture previews in `target/scene-preview`. |
| `node tests/installed-windows.mjs` | Close DyUI first. Requires the matching 0.2.8 debug build in the default per-user folder. Exercises WebView2, offline saves, Settings, restart, disconnection, step selection, mixed scene history and draft retention using an isolated profile and a disposable key. |
| `node tests/installed-windows.mjs --greeting` | Send a greeting through the installed SDK with an offline provider and verify transcript recovery on restart. |
| `node tests/installed-windows.mjs --redirect` | Interrupt a two-beat explanation by selecting a stage. Ask a follow-up, restart, recover that stage and resume the original explanation. Uses the packaged SDK with an offline provider fixture. |
| `cargo test --locked -p dyui-desktop` | Exercise the packaged controller, catalog and profile recovery on Windows x64 with disposable databases. |

The Windows x64 build includes its own pinned Node runtime. Keep npm optional dependencies enabled. The desktop profile lives under the Tauri local app-data directory for `dev.dyui.desktop`. Browser preview does not open this profile.

### Installed app closes at startup

An earlier Step 12 installer could open a window and exit before displaying the composer. The packaged Node controller reported `ERR_ACCESS_DENIED` for its own `controller.mjs` when Tauri supplied an extended Windows path. Install the corrected build over the existing DyUI installation and start DyUI from the Start menu. Keep the existing app data. The startup repair uses the same profile and database schema.

### A note was saved but is missing from the view

If the composer displays **Scene saved**, choose **Show saved item** to load the committed scene. If verification fails, choose **Retry saved view**. Both actions read saved data without another Claude request. If you choose **Continue with local notes**, copy out any preview text you want to keep, then remove the local notes or close the sample. Choose **Return to saved scene** from the empty workspace. You can also use this button if the initial read fails. [Controller recovery](services/scene-controller/README.md)

## Browse saved versions on Windows

With at least two completed saves, open the saved scene and choose **History** or press **Ctrl+Shift+H**. DyUI opens the most recent past save. With multiple past saves, drag the slider or use **Earlier** and **Later**. When the slider has focus, the arrow keys move one save at a time. Home jumps to the oldest save and End jumps to the newest past save.

The timeline counts past saves only. A save may contain several events, so revision numbers can skip. DyUI fits each version to the current window. A historical view is read-only and cannot supply a reference to Claude.

Choose **Back to latest** or press Escape to return to the saved scene with your draft intact. The app clears the old selection and verifies the latest view before you can reference it again. History excludes unsaved local notes and sample scenes.

## Check recovery and playback

Run `cargo test --locked -p dyui-scene-store` to exercise the native [SQLite writer and recovery tests](crates/scene-store/migrations/README.md) without launching the desktop shell. After `npm ci`, run `cargo test --locked -p dyui-scene-store -- --include-ignored` to also send a background beat from the TypeScript controller through SQLite and replay it in Node. The repository tracks both Cargo and npm lockfiles.

## Find your module

Read the [architecture and directory map](docs/architecture.md) first. The [design index](docs/design/README.md) connects it to the canonical research record and all three Eraser LLDs. Each reserved package has an entry point and a README describing its owner. The initial shell requires no API keys.

The original skeleton ZIP and `dyui.bundle` contain the initial scaffold. The 0.2.4 development build adds measured data, model routes, spatial recovery, projects, background questions and simulated job replay. See [engineering report](docs/engineering-report-0.2.4.md), [implementation status](IMPLEMENTATION_PLAN.md), [runtime architecture](ARCHITECTURE.md), [component registration](tools/component-author/README.md) and [testing and deployment](docs/testing-and-deployment.md). See the [Living Scene alignment review](docs/living-scene-alignment.md) for coverage and remaining work.
