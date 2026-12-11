# L5 choreography

The synchronous `compile` function plans one view-only scene beat. It takes a layout stamp, source frame number, sampled positions and velocities, target cards and a motion policy. It has no renderer, clock or storage dependencies.

Stable IDs take precedence. Remaining items with matching kind, content version, text and heading level pair in ID order. Each card receives one movement plan. Unchanged cards hold their pose. New cards materialize from a cause or centered anchor, focus changes advance or recede, replacements morph, layout changes regroup and departures contract. The compiler starts independent work together and places dependent entries 60% into their parent's movement. Restore groups all entries. An over-budget causal chain is flagged and retains its timing.

The desktop viewer runs these plans through Motion for React. During a content crossfade, the sample retains the outgoing text so a resize can continue the same blend. It saves a sample on each render, holds it during layout work and discards stale completions. Moving cards stay inert until settlement. The composer and navigation remain available. Reduced motion limits each transition to 120 ms and entry travel to four logical pixels.

The DOM event `dyui:presentation` carries a local generation, layout stamp, source and current frame IDs, mode and phase. A hidden or interrupted run cannot settle. The private controller also compiles a verified plan for foreground scene items. Local preview plans cannot authorize a commit. Durable familiarity, narrated multi-beat plans, explicit flow traces and swept-path verification remain outside this slice.

Run `npm run check` from the repository root, then `npm run test:scene-ui` for the Edge playback checks.

Design reference: LLD-B §1.
