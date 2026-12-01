# P3 agent runtime

Adapter for one TypeScript Claude Agent SDK run per application turn. Planner, composer and critic live inside that run. Receive a bounded semantic view and ScopedContext, and request authorized tools through the broker.

Design reference: LLD-C §1.
