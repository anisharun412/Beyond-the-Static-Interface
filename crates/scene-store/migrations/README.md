# Scene database migrations

[001_initial.sql](001_initial.sql) contains the DDL from [LLD-A v0.6.2 §3.8](https://app.eraser.io/workspace/ncoLajErR8brRVhHGzaI). `SceneStore::open` configures WAL, FULL synchronization, foreign keys and recursive triggers on each writer connection. It installs the schema, the DyUI application ID and `user_version=1` in one transaction on an empty profile.

[002_conversations.sql](002_conversations.sql) adds per-chat drafts, composer modes and ordered messages linked to scene revisions. Opening a fresh database installs all available migrations together. Opening a recognized version 1 profile upgrades it to version 2 in a single transaction without rewriting scene events or receipts.

Keep released migrations unchanged. Add a numbered migration and upgrade tests for each later version. The writer refuses unversioned nonempty databases and unknown versions. Never reset a profile to bypass that check.

[003_playback.sql](003_playback.sql) stores one held explanation per chat. A composite foreign key ties its position to an existing committed beat. Scene event bytes and receipts retain their original hashes. Completed and unfinished turns are distinguished by their durable assistant response.

[004_playback_selection.sql](004_playback_selection.sql) adds the witnessed region to a held beat. Older cursors open at the same object and beat. The stored selection lets the desktop identify the region when replaying that version of the object. A new interaction goes through the current presentation verifier. [SQLite ADD COLUMN](https://www.sqlite.org/lang_altertable.html#alter_table_add_column)

Run `cargo test --locked -p dyui-scene-store` from the repository root. Tests use disposable local files. The restart test exits a child process after commit and retries from a new connection. It does not simulate power loss.

[005_csv_origin.sql](005_csv_origin.sql) records the source filename and first import time for each chat and CSV snapshot. The native writer commits origin, original bytes, event references and receipt in one transaction. A historical lookup verifies the attachment and content hashes and requires a reference visible at the requested revision.

[006_projects.sql](006_projects.sql) adds optional chat membership and a project-level request grant. Existing chats remain unassigned. Creating a project and moving the active chat are atomic. Newly created projects start offline.

[007_background.sql](007_background.sql) indexes questions by session and creation time. A partial unique index permits only one running question per session. Completion and cancellation match the original session, task ID and running state. Recovery marks abandoned work interrupted.

[008_familiarity.sql](008_familiarity.sql) indexes the existing pattern table by last witnessed time. A unique delivery records exposure once alongside the decayed count. Neither historical browsing nor a retry increments it.

[009_work_draft.sql](009_work_draft.sql) adds a separate Work draft to each session. Existing drafts, messages, project memberships and event hashes remain unchanged. The host limits the draft to 4,096 UTF-16 units. A schema 8 executable cannot open a schema 9 profile.

[010_explorations.sql](010_explorations.sql) links each new child session to a specific parent event and stores a separate return position at the current revision. Existing event chains remain unchanged. Back up the SQLite profile before upgrading. A schema 9 executable cannot open a schema 10 profile. For rollback, retain the newer profile and restore a matching pre-upgrade backup separately.
