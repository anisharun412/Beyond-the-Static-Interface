# Claude Agent SDK in DyUI

DyUI 0.16.0 uses the bundled TypeScript Agent SDK and Windows CLI. The integration targets SDK 0.3.337, pinned by the workspace. [Anthropic's Agent SDK reference](https://code.claude.com/docs/en/agent-sdk/typescript) describes the library. This page describes the capabilities exposed by DyUI.

## Start with a disposable project

1. Open Settings and save the model and key. A Messages connection to Anthropic is the primary route. Compatible Chat Completions services must support function calling. A provider can reject the schemas or the tool sequence, particularly during delegation. Never paste a key into a prompt.
2. In Projects, allow model requests for the current project. Open **Work → Choose folder**. Pick a small trusted local folder without credentials or sensitive data. A folder grant allows reading text and sending excerpts to the configured model. The Windows picker is separate from the DyUI project name.
3. Leave **Read only** selected. Ask “Find where requests are validated and list the checks with file and line references.” Check the activity list and the answer. An optional specialist can inspect code or review the result. Extra model requests can increase latency and cost.
4. Choose **Ask before actions** to make edits, commands and network tools available. Ask “Change just the heading in README.md to Project notes.” Read the entire proposed file, then decline or allow it once. A stale edit fails if the file changed while waiting. **Undo last edit** checks the current contents before reverting one approved text operation. Reverting a newly created file removes it.
5. Select a prior agent session after choosing the same folder from the same chat and provider. **Fork and run** starts a separate transcript. Both branches work on the same disk files. Checkpoints belong to the branch that made the change. **Refresh** reloads local history. Switching away from Work requests cancellation. Check the disk after stopping a tool.

### Actions and permissions

* **Chat and Scene** run in a fresh AppContainer with the existing read-selection and validated scene-beat tools. They do not receive the Work capability or project folder. Chat uses the existing scene journal and history.
* **Work** uses a separate native command and provider process. A folder capability is tied to the active view and project. The host checks the model permission and selected view while the task runs. The Work process verifies the admissible project operation independently of the SDK's tool list.
* **File access** is limited to existing directories under the chosen root, with forward-slash relative names. The broker rejects parent traversal, drive paths, alternate streams, symlinks, hard-linked files and several common credential locations. It accepts UTF-8 text up to 256 KiB and edits files up to 16,000 characters. Search is literal and bounded. Filenames alone cannot identify all secrets. Do not choose a directory containing secrets or an untrusted directory subject to concurrent modification.
* **Commands** run only after an explicit approval in Work. They use Windows PowerShell with no profile, a small environment and a 30-second limit. The approved command runs with your Windows user rights. It can access other directories, use the network and invoke other programs. Review the exact command including scripts it calls. Changes made by commands have no file checkpoint. A child process can outlive cancellation. Never approve a command you do not understand.
* **HTTPS** fetches use an approved address with no redirects or provider credentials. Network content is untrusted. Work can also use a user-entered [Streamable HTTP MCP endpoint](https://modelcontextprotocol.io/docs/sdk). This version supports public HTTPS servers without login. The host requires separate approval to list tools or invoke one named tool with the displayed JSON arguments. Approving an invocation covers its connection handshake and that invocation. Remote side effects cannot be undone by DyUI. These permissions are separate from the configured provider connection.
* **Skills** can be read as project guidance. To mount a specific instruction file with the native Skill tool, enter a lowercase folder name such as `review` under Project skill. DyUI stages the text of `.claude/skills/review/SKILL.md` as an isolated local plugin with the name `dyui:review`. It strips front matter and rejects shell expansion. It does not import project settings, scripts, arbitrary plugin code or hooks. The agent can still read ordinary project files as data.
* **Credentials** stay out of the WebView, CLI settings, project tools and PowerShell environment. Only the provider process receives the actual saved key. A short-lived local ticket connects the isolated CLI to the SDK gateway.

## Runtime and persistence

The native host admits one foreground project run at a time. A Work request uses the existing resource hashes, isolated Node worker and CLI. The SDK registers an in-process MCP server. The trusted provider process handles project I/O, transcript storage, approvals and provider translation. The renderer cannot turn a text preview into a scene operation. The streaming filter excludes tool input and thinking blocks.

The SDK receives named researcher and reviewer definitions when Specialists is enabled. A pre-tool hook prevents the specialists from using mutation tools. Post-tool and lifecycle hooks report activity. An in-process project tool publishes the task list because the packaged CLI can omit TodoWrite. Work caps generation at twelve SDK turns, four turns per specialist, up to three concurrent provider requests and 24 requests per run, with a ten-minute deadline that includes time waiting for approvals. The model chooses when to delegate. A request can complete without a specialist.

Native Anthropic runs expose effort, an optional SDK dollar limit and reported aggregate input, output and estimated cost. Cost controls are SDK estimates, not billing guarantees. The compatible provider route omits these price estimates. Chat Completions responses are buffered before the adapter emits SDK events. Native Messages supports incremental visible text. JSON report requests use an SDK schema for summary, findings and next steps.

The private local `work.sqlite3` database is separate from `scene.sqlite3`. Its tables hold session metadata, SDK transcript records including subagent subpaths, user-visible exchanges and before/after text checkpoints. It may contain prompts, excerpts, tool results and private source code in plaintext. Protect backups accordingly. No automatic cloud sync is provided. Resumption loads the selected session through the SDK SessionStore and stages the project transcript inside a fresh AppContainer. Work history shows up to 100 sessions and the last 30 exchanges. Large transcripts have a per-stream 750,000-byte resume limit. Start a new session when a transcript exceeds the limit.

## Verification

Run from the repository root on Windows x64 with Node 24, Rust stable, the MSVC build tools and Edge WebView2.

```powershell
npm ci
npm run check
npm run test:scene-ui
node tests/work-ui.mjs
cargo +stable build --locked -p dyui-desktop
node --test tests/agent-windows.test.mjs
node --test tests/work-windows.test.mjs
node --test tests/work-specialists.test.mjs
npm run desktop:dev
```

Build the Windows installer with `npm run desktop:build`. The automated SDK tests use a temporary project and local HTTP fixture with dummy credentials. The UI harness simulates the native channel. Neither is a real provider evaluation. Repeat approval, refusal, session recovery and cancellation manually on a disposable folder before production use.

To exercise the packaged resources and optimized executable directly after building, run the following in PowerShell. Run each suite separately because each test stages private CLI files and competes with concurrent builds for disk and CPU time.

```powershell
$env:DYUI_TEST_RELEASE = "1"
node --test tests/work-windows.test.mjs
node --test tests/work-specialists.test.mjs
Remove-Item Env:DYUI_TEST_RELEASE
```

The first suite checks that a file remains unchanged until approval, the edited file is visible on disk, and a new CLI process receives prior context. It forks the resumed session, invokes a staged skill, checks for the instruction text in the next model request and verifies that the fork has no inherited undo operation. The second suite exercises the project task list, a reviewer with a reduced tool set and a structured report. The post-tool hook retains the main agent's report while background completion events drain. DyUI checks the report against the same schema used for generation.

## Remaining coverage

For 0.16.0, TypeScript checking, all 440 JavaScript tests, the scene and Work UI checks, the Windows release build and both Work suites against the optimized executable passed locally. The Windows tests used a local provider fixture. The native folder picker, an installed upgrade and live model behavior remain unverified for this build.

The integration is a selected application surface of the [TypeScript SDK](https://code.claude.com/docs/en/agent-sdk/typescript). General plugin installation, authenticated remote MCP servers, raw stdio servers, automatic project shell hooks, terminal passthrough, arbitrary file system access, native file rewind outside brokered edits, OpenTelemetry export, live model switching within a run, multi-message injection during an active turn, cloud credential backends and the full SDK administration API are outside the implemented surface. The SDK and provider change independently. Verify specialist invocation, structured output, cost reporting and skills against each supported live model before relying on them.
