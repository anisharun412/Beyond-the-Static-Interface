# Engineering explanations in Living Scene

Step 31 adds a [verified direct-mapped cache route](cache-walkthroughs.md). The earlier cache failures documented below are historical observations. General vector models and other cache policies still require separate verification.

## Writing an executable visual model in 0.9.0

Ask a new Auto chat about a process with specific input values, an initial state and a time interval or sequence of events. Look for **Model** and an answer beginning with **Illustrative model**. If you see only an illustration, its labels may have been drawn directly. A computed model should state assumptions you can check.

The agent can supply the following program for a part cooling in a room. This example uses a discrete half-life assumption. It requires no registration of a cooling component.

```json
{
  "title": "Cooling part",
  "assumption": "The excess above room temperature halves every minute.",
  "initial": {"T":90, "room":20},
  "next": {"T":"room+(T-room)/2"},
  "derive": {"gap":"T-room"},
  "checks": ["T>=room", "gap<=70"],
  "signals": [{"key":"T","label":"Part","unit":"°C"}],
  "steps": ["Start at {T} °C", "One minute {T} °C", "Two minutes {T} °C", "Three minutes {T} °C"],
  "art": [
    ["rect","probe",70,18,30,148,"#25425f",14],
    ["rect","column",80,"155-gap*1.8",10,"gap*1.8","#fd9953",4],
    ["circle","bulb",85,150,15,"#ff9944"],
    ["circle","core",300,95,"12+gap/2","#fe834d"]
  ],
  "paired": true
}
```

Check the sequence 90, 55, 37.5 and 28.75 °C. The marker size and column height change with the temperature difference. The companion shows the same readings through the selected cue. Inspect the [fixtures](../tests/model-fixtures.mjs) for a circuit using multiple ticks per cue and a cache using vector updates.

### Computation

- Define up to 32 state and derived names combined. Each name begins with a letter and uses up to 20 ASCII letters, digits or underscores. Initialize numbers or fixed vectors of 1–32 numbers. Updates preserve shape.
- Tick zero is the first cue. Every update reads the previous snapshot including its tick and derived values. All destinations change together. Derived names are then recomputed in order. Each of 1–8 checks must evaluate to 1, including on the initial snapshot. Use tolerances for floating-point comparisons.
- Supply 2–8 captions with scalar substitutions in braces. Each interval may advance 1–12 ticks. The interpreter evaluates intermediate ticks even if no caption is displayed. Numeric expressions have at most 96 tokens and 320 characters. Values must be finite with magnitude at most 10¹⁵. Readouts use six significant digits. No user source code is executed.
- Use arithmetic, comparisons, conditional expressions, logical operators, trigonometry, powers, logarithms, vector indexing, sum, len, find, set and swap. Vector indices start at zero. The [expression interpreter](../packages/simulation/src/expressions.ts) defines the full language.

### Art and playback

Choose one primary artwork form. Keep essential subject shapes inside the canvas. Stable shape IDs make selection and interpolation possible.

- **art** accepts up to 32 arrays for rectangles, circles, lines and paths. Use numeric constants or expressions in numeric positions. Colors, IDs and path data stay literal. Leave the lower 66 pixels of the 480 × 240 canvas for automatic labels. Geometry is sampled at cue boundaries and rounded to hundredths of a pixel. In-between motion is illustrative.
- **layout** accepts an isolated drawing body, with the current state available as `state`. Call `bind(key,x,y)` once per declared signal. Use `bar(key,x,y,w,h,color)` for a scaled meter or `drive(id,key,dx,dy,angle)` for a shape driven by the signal's normalized samples. The compiler interpolates between tick samples for these tracks. Bind a signal to only one drive per shape. Avoid literal text.
- Provide 1–6 scalar signals with distinct labels. Optional bounds must contain every tick. The companion can be an automatic signal history or an independently designed `companionLayout`. If artwork fails, a single view can fall back to history. Paired fallback shows current gauges and history together. Malformed provider arguments can trigger one compact retry. Neither path admits a model whose checks fail.
- Use `{variable}` for measurements, percentages and ratios. If a caption contains a likely literal measurement, a decimal figure or a common fraction claim, the interpreter substitutes the computed readings for that cue. This heuristic may replace correct prose and cannot detect every false statement. Integer identifiers such as block numbers can still appear in prose.

The rules verify declared equations, signal values and scene consistency. They cannot prove the agent selected the right physical law, correctly modeled an algorithm, or described each step faithfully. For an unfamiliar system, check the assumptions, inputs and a few hand-calculated values before relying on the explanation.

### Windows verification for 0.9.0

The release executable ran in a separate Windows application profile using the saved DeepSeek V4.1 Flash Free connection. Auto mode received three fresh questions. The production build used the normal application identifier. SHA-256 comparisons matched all 35 web and controller resource files across the two builds. The installer was built but was not run against the user's regular profile.

| Question | Observed behavior on the final build |
|---|---|
| An ideal 5 V step through 1 kΩ into 1000 µF | DeepSeek supplied a new circuit drawing. At 0, 1, 2 and 3 seconds both views matched 5 × (1 − exp(−t)) V, 5 × exp(−t) mA and 100 × (1 − exp(−t)) percent to six significant digits. |
| A 90 °C part in a 20 °C room with a one-minute half-life for the difference | The app used the standard gauges and history. Both matched the expected temperature and excess temperature at all four cues. The final reading was 28.75 °C. |
| Two empty direct-mapped cache lines and block references 0, 1, 2, 1 | Model generation exhausted the repair attempts and returned text. Earlier attempts also produced malformed arguments. The deterministic fixture computes one hit and three misses. Live cache generation remains unreliable. |

For both successful sessions, the harness selected a mark, observed pause and subsequent motion, sought both views together, switched chats and checked the saved titles, captions, paused state and last cue after a fresh process launch. These checks establish two working examples. They do not establish a general success rate.

## Choosing a representation

Use Auto in a connected chat. Try “How does a CPU cache miss work?” for an original illustration or “Dry run Two Sum on [3, 2, 4] for target 6” for a concrete trace. The model chooses the representation. Use the stage controls to pause or seek. Select a part before asking about the current step.

| Need | Content operation | What is persisted |
| --- | --- | --- |
| Checked state changes and kinematics | `simulate_system` | Computed frames, readouts, captions and motion samples |
| New artwork and moving marks | `author_scene` | Checked drawings, captions and optional motion samples |
| Algorithm dry run | `spawn_trace` | Inputs and algorithm kind or an illustrative walkthrough |
| Responsive controls | `spawn_composition` | Groups, parts and alternate views |

The drawing body receives the zero-based step i, step count n, and rect, circle, line, text, path and motion helpers. The guest samples a motion function at 13 times per cue. A drawing has 2–8 steps of up to 80 marks on a 480 by 240 local canvas. The compiler matches stable IDs and interpolates compatible shapes, colors and paths. The display pauses on selection. Matching labels to the correct real-world entities remains a separate concern.

The isolated worker limits evaluation to a 4 MiB heap, a 128 KiB stack and a 100 ms interrupt budget with at most 16 KiB of output. The model cannot install a renderer in the WebView. The broker can reposition labels near small marks before commit. Contrast checks use estimated local backgrounds. Neither check guarantees legibility during every motion.

## Agent-designed simulations in 0.8.0

The `simulate_system` program accepts optional `layout`, `companionLayout` and `background` fields. A layout is the body of a drawing function for a 480 × 240 local canvas. The worker evaluates it for each cue with `i`, `n`, a fresh copy of `state`, the shape helpers, `plot`, `motion` and `groupMotion`. A companion has its own drawing program and shares the cue clock. Leaving a layout out selects the corresponding standard view. A custom companion implies pairing and conflicts with explicit `paired:false`.

Use `bind(key,x,y,size=14,color)` to place centered labels. Every required key must appear exactly once per cue. The controller supplies the text, values and item identities. It rejects guest text and attempts to animate the controller's labels directly.

| Simulation | Main bindings | Custom companion bindings | Normalized signals |
| --- | --- | --- | --- |
| Stack or queue | size, result and slot0 through slotN for all positions including empty slots, N = state.span − 1 | size | size and free with explicit capacity |
| TCP | interval, next, flight, free | flight, free | flight, free |
| UART | tx, bit0 through bit9 including start and stop | tx, sent | sent |
| Slider–crank | rig(x,y,scale) | angle, travel | travel |
| Two-link arm | rig(x,y,scale) | shoulder, elbow | progress |

The layout can put a slot anywhere. Slot #1 is the first insertion position in a stack or the front of a queue. Each value keeps its insertion ID as it moves. Use `bar(key,x,y,width,height,color)` for a horizontal meter. Use `drive(id,key,dx,dy,degrees=0)` to translate and rotate an existing shape from its zero reading. The crank and arm use sampled physical trajectories. For discrete events only the pointer interpolates. The bound text reports the cue result.

The physical output must have an attached part. Capture `const p=rig(x,y,scale)` once per cue. Center a rectangle or circle at `p.x,p.y` with a stable identifier, then call `follow(id,'slider')` for the crank or `follow(id,'load')` for the arm. A crank also requires a shape centered at `p.shaftX,p.shaftY` attached to the rotating crank. The engine handles the motion from these rest positions. An attached or driven shape cannot also have a guest track. Decorative artwork can move independently.

```js
const p = rig(115, 120, 1);
circle("wheel", p.shaftX, p.shaftY, p.radius + 8, "#254961");
follow("wheel", "crank");
rect("piston", p.x-22, p.y-33, 44, 66, "#cf7823", 5);
follow("piston", "slider");
circle("indicator", 60, 204, 6, "#f98751");
drive("indicator", "travel", 360, 0);
bind("angle", 120, 30);
bind("travel", 360, 30);
```

For example, this layout arranges a three-slot queue along a shallow arch. Pair it with `kind:"queue"`, `capacity:3` and `operations:["enqueue A","enqueue B","dequeue"]`.

```js
bind("size", 80, 30);
bind("result", 375, 30);
for (let j = 0; j < state.span; j++) {
  const x = 90 + 150*j;
  const y = j === 1 ? 96 : 140;
  circle("bay"+j, x, y, 34, state.items[j] ? "#168674" : "#293854");
  bind("slot"+j, x, y+6, 17);
}
bar("size", 30, 205, 420, 14, "#168674");
```

The guest limits each layout source to 8,192 characters and output to 16 KiB. A resolved view must fit 24 KiB and the whole beat 28 KiB. Motion review samples the drawing and does not prove collision freedom at every instant. The checks cover named state, generated labels and supported geometry. They cannot prove the meaning of arbitrary decorative paths, guarantee that the model selected the intended example or infer physics for a new system.

### Windows verification for 0.8.0

The final release test used an isolated application identifier and the saved DeepSeek V4.1 Flash Free connection. Two synthetic questions ran in Auto. The first asked how a rotating crank drives a slider in a steam pump. The agent authored the flywheel, piston and surrounding machine. The piston and its rod line shared the slider transform. The computed graph and readout reached 100% travel at 180° and 0% at 360°. Selecting the moving pin paused both views with a stable position and angle. Playback resumed on the shared clock.

The second prompt was “Explain a stack. Push 4, push 9, then pop. What remains and why?” It produced a custom visual without a request to draw. The last step showed a returned 9, a remaining 4 and size 1. Both chats restored the same titles, captions and paused final cue after restart. The installer and test build had identical hashes for the 35 compared web and controller files. Testing used the executable with the isolated identifier and left the regular installation alone.

During development, alternate arcade and industrial layouts returned 7 and retained 2 for identical operations. A queue preserved B and C after returning A. TCP used the standard view and displayed 200 bytes in flight and 800 available after ACK 1100. Earlier trials exposed malformed tool arguments, an unattached piston, a misplaced wheel and an exhausted layout repair loop. The corresponding regressions exercise compact retry, mount checks and fallback to a revalidated standard simulation. These trials establish specific behaviors, not a model success rate. A decorative pin or housing can still be misleading even when the bound mechanism is correct.

## Executable simulations in 0.7.0

Choose Auto and describe the initial values and actions. The model can select a simulation, set the accent color, choose a light paper or dark midnight theme and request a paired view. The simulation computes the results locally. Only supported inputs take this route. A generic authored diagram can illustrate a different system, but its numerical claims have no such guarantee.

| Program | Inputs and assumptions | Example |
| --- | --- | --- |
| Stack | Starts empty. Accepts push, pop and peek. Values use up to six letters, digits, underscores or hyphens. | Push 2, push 7, pop. The returned 7 leaves the original 2 in place. |
| Queue | Starts empty. Accepts enqueue, dequeue and peek. The oldest element leaves first. | Enqueue A, enqueue B and dequeue in a four-slot queue. One item remains, with three slots available. |
| TCP | One fixed-width send window, one transmission, one cumulative ACK. No sequence-number wrap or retransmission. | Start at 1000, send 300 bytes and acknowledge 1300. The 1000-byte window becomes [1300, 2300). |
| UART | One byte, eight data bits, no parity, one stop bit. Idle is high. | Transmit 0x41. D0 and D6 are high. The signal cursor follows horizontal levels and vertical transitions. |
| Slider–crank | One revolution of an ideal in-line crank. Rod length is two to five times the crank radius. | Show the slider and displacement curve. At half a revolution it has traveled the full stroke. |
| Two-link arm | A planar interpolation of two joint angles, with a rigidly attached payload. Shoulder 0–120°, relative elbow −90–60°. | Show the robot arm and its joint timing. Both joints follow one normalized easing curve. |

Collection examples accept one to seven operations. An optional capacity of one to eight slots makes overflow explicit. An empty removal or full insertion counts as an attempt and leaves membership unchanged. Equal values retain separate insertion identities. Arm and crank illustrations model geometry, without loads, contact dynamics or motor torque. The normalized charts follow explanation progress. Narration and pauses can lengthen wall-clock playback.

The general scene tool accepts one create operation with `content.type` equal to `simulate_system`. Its `program` field contains only the inputs. For example, `{"kind":"stack","operations":["push 2","push 7","pop"],"paired":true}` creates a stack and a size readout. The first-turn DeepSeek shorthand accepts these fields directly. A rejected result produces feedback within the existing repair budget. The broker checks common explicit English operands against the prompt. It cannot resolve every paraphrase, confirm that an arbitrary example matches user intent or certify a free-form drawing. The generated simulation captions are currently English.

### Verification

- The state tests compare 26,244 individual stack and queue transitions against a separate insertion log. They reconstruct all 256 possible UART bytes, test invalid acknowledgments and check linkage geometry and synchronized plot samples.
- The semantic regression test injects a wrong result into each of the six simulations. Each must be rejected. A packaged loopback test sends a fabricated stack size, corrects the request and checks that only the computed pair reaches the host.
- Edge checked selectable marks and browser text bounds for 48 frames at 560 × 520 with reduced motion. A separate shared-stage crossing test checks moving positions and drift. These samples cannot establish collision freedom for every path and every window size.
- In an isolated Windows release build, DeepSeek V4.1 Flash Free chose the simulation route for all six synthetic questions above. The tests observed the submitted prompt clear, selection pause, motion and a shared seek. The stack turn distinguished three operations from one remaining item. The slider and arm each produced a synchronized second view. These are individual engineering trials, not a general success rate.
- All six synthetic chats reopened with their titles, captions and paused final steps intact. The original moving-pin check exposed an 11-pixel layout shift when the reference appeared. With a fixed-height selection hint the crank pin held the same position and angle throughout the pause, and both views resumed together. A further DeepSeek trial on this build attempted to add A, B and C to a two-slot queue. Inserting C was blocked, then removing A left B and one free slot.
- The local run passed 145 offline tests, 13 packaged agent tests and 51 native tests. The two optional live native test cases stayed disabled. Live checks used the release executable with a separate Tauri identifier. The paper regression script still rejected all 293 identifier exchanges and recorded no mismatches in 707 reorder checks.

## Linked views and identity in 0.6.1

For a smooth curve, `plot('wave', t=>[30+420*t,120-70*Math.cos(t*2*Math.PI)], '#ffc', 2)` samples 33 points and produces a selectable path. Use explicit steps for discontinuous signals. The guest rounds coordinates to three decimal places. A plotted point outside the drawing causes a rejection.

For two related perspectives the DeepSeek first-turn tool accepts an optional `companion` drawing. The general scene tool can create two drawings with a causal link. Each program runs in a separate guest. Both drawings must have the same step count and their combined operations must fit 28 KiB. A rejected drawing blocks the entire beat. A confirmed pair shares playback controls and the longer cue sets the pace.

Use `groupMotion(['rim','spoke'],240,120,t=>[0,0,90*t])` to rotate two marks around one pivot. Each mark can also have a local motion. A part may belong to at most one group per step. Both use position offsets, rotation in degrees, scale and opacity. Selection continues to identify the individual part.

Keep IDs attached to labels as objects move. Use `readout('fifo',240,40,'Occupancy',i,'#fff')` when a reading changes. A readout shows its fixed role with its value. The validator detects cyclic exchanges of ordinary label text across IDs, including after an absence. It cannot infer the meaning of arbitrary replacements, identical labels or unlabeled geometry.

Before committing a new drawing the controller samples intermediate poses, including the entrance transition. It estimates label bounds and checks moving rectangles, circles, labels and lines against the canvas. This is a sampled check. It excludes arbitrary path outlines, departing marks and stroke thickness. Passing it does not establish pixel-level separation or factual accuracy.

## Reproduction

Run `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build`, `npm.cmd run test:performance` and `npm.cmd run test:composition`. The browser checks require Edge. On Windows, run `cargo +stable test --locked -p dyui-desktop -- --test-threads=1` for persistence and grounding. Avoid simultaneous native builds sharing generated resources.

The optional live test uses the configured DeepSeek connection and may consume quota. Build with `cargo +stable build --locked -p dyui-desktop`, then run `cargo +stable test --locked -p dyui-desktop live_deepseek_studio -- --ignored --nocapture`. Set DYUI_TEST_ROTOR to 1 for the encoder instead of the CPU cache. Set DYUI_TEST_STUDIO_OUTPUT to a new file path to save only the generated drawing. A model can choose another format or reject the request. This check specifically expects a procedural drawing.

The [research supplement](../Research-Article/evidence/README.md) explains how to repeat the order, label exchange and algorithm checks offline. Human comprehension and preference have yet to be evaluated.

## 0.6.1 verification notes

The prompt “Explain LIFO using a stack. Push 2, then push 7, then pop. What value remains and why?” produced animated drawings in Auto without a visual request. A first run generated four steps in one provider response after 41.6 seconds from submission. With the panel repair in place, the final run generated five steps in one response after 45.3 seconds. The scene settled at 46.4 seconds. Both answers removed 7 and retained 2. Keyboard selection, pause, motion on playback and seeking were observed. These are synthetic checks, not a latency benchmark. Neither successful turn triggered the failed-follow-up recovery branch.

Type checking and 135 offline tests passed. Edge exercised label stacking above a pointer, grouped and child transforms, keyboard selection, reduced motion and paired controls. With a persistent WebView profile the two queue views reopened paused at the selected second step.

The numeric stack also reopened paused on step two. Visual inspection of the pop state revealed a displaced value below its rectangle. The repair pass now keeps a static label inside a sufficiently large panel when its anchor is already inside. A regression test checks the fitted bounds and repeats the repair to confirm it is stable. Previously saved snapshots retain their original geometry.

The final five-step run also reopened at step two. Its last frame put the 2 inside its block, and the caption correctly said one element remained. A separate label said “count 3”. Three operations took place but only one element remained, so the unlabeled distinction is misleading. The identity check cannot validate arbitrary numeric claims. A future stack trace should derive membership, element count and operation count from a single checked state.

The offline test uses the two original retained drawings. The archived paper data stays fixed. Both original scenes passed before and after the change.

| Check | Archived validator | 0.6.1 |
| --- | ---: | ---: |
| Cache label exchanges rejected | 0 / 253 | 253 / 253 |
| Encoder label exchanges rejected | 0 / 40 | 40 / 40 |
| Duplicate IDs rejected | 293 / 293 | 293 / 293 |
| Mismatches after reordering | 0 / 707 | 0 / 707 |

The same offline run checked 41,309 small algorithm inputs and 349,686 frames. It found no incorrect simulator results, missing line regions or duplicate regions. These are regression tests on known inputs and generated faults. They do not measure the correctness of free-form model output.

The Windows suite passed 50 tests with two optional provider tests ignored. A subsequent targeted native run passed `linked_drawings_commit_together_and_recover_their_part_ids`. It rejects an invalid second view without writing the first, then commits the corrected pair and verifies both references after reopening. Run `npm.cmd run test:stage-pair` for the shared playback, isolation and crossing checks in Edge.

The release executable used an isolated application identifier and synthetic chats with the saved DeepSeek V4.1 Flash Free connection. The queue prompt asked for four slots and a separate size meter, initially empty, then A and B. The model generated two four-step views. Both animated, paused on selection, advanced together and recovered the same captions and titles on restart. Model responses can vary across runs.

During development a TCP example used inconsistent range endpoints. A UART request failed to connect and a FIFO attempt encountered temporary provider unavailability. The crank and slider and the robot arm examples reached the repair limit and fell back to text. In particular, a crank retry still failed after the plotting helper was added. The reviewer cannot establish physical or mathematical correctness. These observations should stay in the evaluation log alongside the successful trials.

In a TCP retry the written response correctly advanced [1000, 2000) to [1300, 2300), but the drawing did not pass layout validation. An unprompted visual for a push A, push B, pop example correctly left A in the stack and animated all four steps. The subsequent provider exchange failed. A new recovery path can use the confirmed captions for a complete first drawing or pair if a later response has an unsupported format. It explicitly identifies the failed follow-up. Rejected, partial, canceled and mismatched saves are ineligible. The offline test covers caption eligibility. A new provider call cannot guarantee reproduction of the same transport error.
