# P3 agent runtime

Step 8 implements the initial P3 process handoff on Windows x64. When a trusted scheduler opens a turn, the native broker sends the current revision, up to 24 semantic node summaries and the most recent valid grounded selection for a foreground turn. Each excerpt is limited to 160 Unicode code points. The worker reads one envelope, acknowledges the turn and exits. The broker checks the acknowledgement and window generation before admitting the turn.

The host stages a digest-verified Node executable in a disposable directory. A fresh Windows AppContainer profile receives read and execute access there. The host launches Node suspended, checks its package SID and empty capability set, then resumes it. Only the two private pipe handles enter the child. A single-process job terminates the worker on timeout or host exit. The worker's compiled module is embedded in the host. The host constructs its environment from the Windows system path and the disposable profile paths. Normal shutdown removes the runtime copy and profile.

Run `cargo +stable test --locked -p dyui-desktop` for the native process checks and `npm test` for the handoff contract. The desktop composer still runs locally. The provider gateway, SDK reasoning loop and broker tool grants are later milestones.

LLD-C §1 defines the agent handoff. The launcher uses Microsoft's documented process attributes and job lifetime rules. [Launch an AppContainer](https://learn.microsoft.com/en-us/windows/win32/secauthz/implementing-an-appcontainer) · [Windows job objects](https://learn.microsoft.com/en-us/windows/win32/procthread/job-objects)
