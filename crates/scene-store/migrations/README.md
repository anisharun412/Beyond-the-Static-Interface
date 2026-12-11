# Scene database migrations

[001_initial.sql](001_initial.sql) contains the DDL from [LLD-A v0.6.2 §3.8](https://app.eraser.io/workspace/ncoLajErR8brRVhHGzaI). `SceneStore::open` configures WAL, FULL synchronization, foreign keys and recursive triggers on each writer connection. It installs the schema, the DyUI application ID and `user_version=1` in one transaction on an empty profile.

[002_conversations.sql](002_conversations.sql) adds per-chat drafts, composer modes and ordered messages linked to scene revisions. Opening a fresh database installs both migrations together. Opening a recognized version 1 profile upgrades it to version 2 in a single transaction without rewriting scene events or receipts.

Keep released migrations unchanged. Add a numbered migration and upgrade tests for each later version. The writer refuses unversioned nonempty databases and unknown versions. Never reset a profile to bypass that check.

Run `cargo test --locked -p dyui-scene-store` from the repository root. Tests use disposable local files. The restart test exits a child process after commit and retries from a new connection. It does not simulate power loss.
