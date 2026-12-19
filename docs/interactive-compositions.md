# Interactive compositions

## What changed

This guide covers the data-only `spawn_composition` contract. For computed readings, state-driven geometry and isolated procedural motion, see [executable visual models](engineering-scenes.md).

The catalog identifies versioned renderers. An earlier drawing could already contain original paths, but a subject, a film and a walkthrough each had a fixed presentation structure. The composition renderer lets the model decide the internal hierarchy, what information changes together, and how to illustrate those changes. A new subject needs no new renderer. Existing scene formats remain available.

This implements the React, SVG, Motion, Zod and reduced-motion choices in the stack workbook (Final Stack rows 7–10, 16–19, 27 and 30–31). The input is validated data. The model cannot supply JavaScript, HTML, CSS, network destinations or native commands. The renderer is registered once. Its version and digest travel with the saved node, and the scene log stores the description.

## Authoring

Use `spawn_composition` as the content of a create or update operation. For a change to an existing scene, select a part and update the same node with its full description. Keep part IDs stable.

```json
{
  "type": "spawn_composition",
  "title": "Studio preview",
  "views": ["Dry", "Wet"],
  "background": "#162330",
  "accent": "#66e2c1",
  "font": "mono",
  "parts": [
    {"id":"strip","kind":"row"},
    {"id":"tone","parent":"strip","kind":"value","text":["Direct","Echo"]},
    {"id":"send","parent":"strip","kind":"meter","text":"Effect","level":[0,85],"after":"tone"}
  ]
}
```

- Use rows and stacks to group earlier-defined parents with their children. Rows wrap as space runs out. A leaf is a heading, label, value, body, meter or art. Each has text, including a description for an illustration. Surfaces can use a line, tint or solid accent.
- Use a shared value or one entry per view for text and meter levels. View labels become keyboard-accessible buttons. The selected view index is a local preference per saved node version. Switching views does not append an agent edit.
- Artwork uses a local 100 × 100 square. A layer describes a path or circle. Use fill with optional fadeTo for gradients, or stroke with optional width and draw for line drawing. Each frame or pose is [horizontal offset, vertical offset, rotation in degrees, scale percent, opacity percent]. Frames describe entry motion ending at identity. Poses give the destinations for interactive views. See the [tide sample](../apps/desktop/src/tideSample.ts).
- The [schema and resolver](../packages/catalog/src/composition.ts) enforce a 24 KiB limit, up to 40 parts, 8 views, 32 layers per drawing and 80 layers total. Parent and after references must point backwards. A rejected composition can be repaired within the existing beat retry budget.

## Research boundary

The host owns outer layout, time and execution. The [choreography compiler](../packages/choreography/src/composition.ts) derives entrance durations from content and frame count, normalizes dependencies into a bounded track, and supplies local view transition settings. Reduced motion uses settled positions. A view change is a local interaction. Its animation does not enter the scene event log. A part is selectable within a node and cannot be pinned independently.

Local paths and poses are geometry, and the model can choose internal styling. Report this as a relaxation of a strict geometry-free agent contract inside illustrations. The host still controls screen rectangles. An experiment testing the stronger claim should separate these scenes from semantic-only generation.

## Verification and evaluation

Run `npm run check` then `npm run test:composition` on Windows with Edge. Run `cargo test -p dyui-desktop composition_validates` for commit, reopening and grounding. The opt-in live test uses a temporary database and the saved DeepSeek account. Build the matching bridge with `cargo build -p dyui-desktop`, then run `cargo test -p dyui-desktop live_deepseek_composition -- --ignored --nocapture`. This sends a synthetic prompt and may consume provider quota.

For a comparison study, use identical prompts and inputs across the previous release and this build. Include a physical system, a dashboard, a code walkthrough and a follow-up that changes one selected reading. Counterbalance trial order. Record first-attempt acceptance, repair count, time to first usable view, selection accuracy and whether the same scene ID survives an edit. Ask participants to identify what changed and why. Score correctness separately from visual preference. Repeat at narrow width and with reduced motion. The automated checks establish behavior. They do not measure comprehension or aesthetic preference.
