# L4 layout

Call `solve` with logical bounds, exclusions, realized focus strengths, measured component minima and a graph. The solver computes attention and intent decay from the supplied active time. It combines all reachable focus positions using stabilized log weights, then tries WebCola separation and free edges. A bounded second pass retries at minimum sizes. Only the caller can turn a proposed eviction into a semantic event.

The provisional constants follow LLD-A §4.10. Prose and flow diagrams use a neutral prior of 0.5 and separate minimum sizes. Area and radius use provisional exponents of 1.25 and 1.2. Affinity and temperature use one and three hops respectively. For a foreground commit, the scene controller verifies bounds, minimum sizes and composer exclusion before the native host accepts the plan. Run `node --experimental-strip-types --test tests/layout.test.mjs` to check the layout invariants.

Design reference: LLD-A §4.
