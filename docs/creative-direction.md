# Creative direction and reference retrieval

## Coordinated direction in 0.26.1

See [visual research and installed results](visual-research-architecture.md) for automatic source selection, the shared plan and the limits of relationship checks. Explicit manual research is still available. Automatic research requires a supported DeepSeek route and a one-time decision for the displayed public phrase.

## Local image review in 0.25

During a live Studio proposal, the host asks the renderer for an offscreen check before committing the verified plan. The WebView renders the actual Studio SVG for each non-text cue endpoint at 480 × 240. The renderer removes text. For measured scenes with an explicit finish and art marks it also removes readouts and plots. With an RGB channel difference of at least 16 from the paper, the minimum visible area is 80 pixels for these measured drawings and eight for other drawings.

For a measured mark with stable geometry and an RGB channel change of at least 18, the renderer repeats the shot with its previous color. This holds the camera, occluders and surrounding shapes fixed. A difference of at least five channel levels must survive in twelve pixels across the changed marks. The comparison catches a fully hidden color change even when a plot advances. A visible change in one mark can mask another missing change. The check excludes text and does not establish that a viewer will recognize an object or understand its motion.

Only a short verdict returns to the host. The native side binds a rejection to an existing operation and cue, then returns fixed correction text through the existing retry path. Up to three Studio proposals per turn can enter this review. If image decoding is unavailable, structural checks still apply. The local check sends no image to a provider. Existing optional remote Groq review remains a separate path.

## Decision for 0.24

Extend the drawing language first. Keep search optional and scoped to Work. The 0.23.3 coil and busbar used the same cooling law. They exposed generic captions and unnecessary background shapes, but comparing those two shots cannot establish whether the system generalizes.

The director now receives different visual priorities for a path through an optical interface, a concentration boundary, an amplitude envelope and a clocked state change. These hints only apply where the visual brief is used. The model still chooses shapes and relationships. An explicit material finish controls how those shapes are painted. The measured view can omit its trace without losing shading. Cutaway and machined spatial scenes can use the same rendering path.

A repeated part can use `repeat: [4, 22, -3]`. This includes the original and creates three translations. Lines move both endpoints. Paths move every control point. Rectangles and discs retain their dimensions. The controller expands a maximum of ten copies before enforcing the layer, mark and geometry limits. Each copy has a separate region and the same signal. This allows original gratings, perforations, nested structures and arrays without storing a complete instrument in a catalog.

The material critic checks the exposure of each changing surface at cues and at 25%, 50% and 75% of the interpolated transition. Its half-resolution paint model accounts for overlaps and camera movement. The minimum is six sampled pixels or 0.8% of the illustration, whichever is larger. Multiple marks on the same signal share the requirement. A shrinking pulse can disappear. This threshold is provisional and can reject a legitimately tiny feature. The Edge regression separately rasterizes actual SVGs and checks texture, color change and rewind. Neither test establishes object recognition or explanation quality.

## Options and implementation order

1. **Improve the evidence used by the director.** Before drawing, identify the subject, its distinctive features, the causal change, a fixed reference and the most revealing viewpoint. Have the critic compare these against visible regions at beginning, action and consequence. Keep a compact evidence record with cue IDs and observed failures. Reuse the accepted simulation during repair.
2. **Build a local library of operations.** Add procedural arrays along curves, clipping for true sections, varying line weights and reusable joint geometry. Use named inputs, bounds, anchors, selectable regions, signal channels and a content hash. Test each operation on two unrelated mechanisms. The separation of marks from encodings in [Vega-Lite](https://vega.github.io/vega-lite/docs/spec.html) is a useful precedent for binding computed values to visual properties.
3. **Test retrieval on unfamiliar subjects.** Add an explicit Work action to search a public technical question with user approval. Show the exact query and allow it to be edited. Exclude project files, previous messages and credentials. Start with two queries and three sources per investigation. Prefer primary manuals and standards, capture the URL and version, and mark conflicts. Anthropic documents [domain filtering and request limits](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool). Check the actual provider capability separately. For a model without search support, use an independently approved search connector in Work or accept user-supplied sources.
4. **Pass approved observations into Chat.** Extend the existing Work handoff to carry bounded, quoted observations, source IDs, allowed geometry references and an expiration policy. Treat retrieved text as data. Never execute fetched scripts, styles, SVG documents or installation instructions. Keep Chat functional offline and keep saved scenes replayable without another lookup.
5. **Evaluate external assets at build time.** A [shadcn registry](https://ui.shadcn.com/docs/registry) distributes code, which belongs in development review. Consider [Lucide](https://lucide.dev/license) for familiar controls after license review. For reusable silhouettes, review the source license and required attribution, convert only permitted geometry into the local drawing format, check it with the same budgets, and pin the result by version and hash. Use a component only where its semantics match. Keep the director free to draw an original shape.
6. **Test a separate image reviewer.** With explicit consent and a compatible model, provide three cropped scene frames and the short visual objective. Exclude the desktop, chats, local file names and settings. Ask for a missing feature, a contradictory change or an occlusion with its cue and region. Permit one bounded revision and preserve verified readouts on failure.

## Experiment before release hardening

Freeze prompts and model version. Compare the existing director, the expanded local language, the same language with approved references, and the same setup with a frame reviewer. Use unseen problems in optics, embedded systems, mechanics and algorithms. Include requests for text only and deliberately missing facts. Randomize the order for independent reviewers.

For each run, record first accepted scene time, requests, reported tokens, fraction accepted on first proposal, fallback reason, visible state changes and recovery after interruption. Have reviewers identify the object without its title, predict the next state and cite the feature supporting that prediction. Separate correctness from style. Keep a retrieval or asset feature only if identification or prediction improves without losing numerical correctness, stable selection or replay. Measure latency and cost alongside quality.

[Work reference search and manual handoff](work-to-scene.md) are available. Remote component ingestion, automatic fact checking and a separate semantic image reviewer for Studio remain experimental proposals. Chat receives approved text and has no browsing permission.
