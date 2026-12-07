# P1b trusted scene controller

Create one `BackgroundController` per authenticated session. It serializes agent requests, looks up retries before checking an open turn, prepares a private candidate and publishes it after verifying a durable receipt. A lost reply can be recovered by reading complete committed ranges. The agent cannot supply timestamps, generation stamps or authored events.

The host and writer interfaces require trusted adapters. The host must check turn ownership, readiness and background status, then recheck the locked generation at commit. The writer must compare canonical request hashes on lookup and atomically retain referenced components. The integration test supplies these adapters only for its fixture. Foreground admission, user and system operations, proposals and the desktop transport remain unwired.

Design reference: LLD-A §§2–3; LLD-C §§1–2.
