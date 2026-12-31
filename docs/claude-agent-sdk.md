# Claude Agent SDK in DyUI

DyUI 0.20.3 uses the bundled TypeScript Agent SDK and Windows CLI. The integration targets SDK 0.3.337, pinned by the workspace. [Anthropic's Agent SDK reference](https://code.claude.com/docs/en/agent-sdk/typescript) describes the library. This page describes the capabilities exposed by DyUI.

## Start with a disposable project

1. Open Settings and save the model and key. A Messages connection to Anthropic is the primary route. Compatible Chat Completions services must support function calling. A provider can reject the schemas or the tool sequence, particularly during delegation. Never paste a key into a prompt.
2. In Projects, allow model requests for the current project. Open **Work → Choose folder**. Pick a small trusted local folder without credentials or sensitive data. A folder grant allows reading text and sending excerpts to the configured model. The Windows picker is separate from the DyUI project name.
3. Leave **Read only** selected. Ask “Find where requests are validated and list the checks with file and line references.” Check the activity list and the answer. An optional specialist can inspect code or review the result. Extra model requests can increase latency and cost.
4. Choose **Ask before actions** to make edits, commands and network tools available. Ask “Change just the heading in README.md to Project notes.” Read the entire proposed file, then decline or allow it once. A stale edit fails if the file changed while waiting. **Undo last edit** checks the current contents before reverting one approved text operation. Reverting a newly created file removes it.
5. Select a prior agent session after choosing the same folder from the same chat and provider. **Fork and run** starts a separate transcript. Both branches work on the same disk files. Checkpoints belong to the branch that made the change. **Refresh** reloads local history. Switching away from Work requests cancellation. Check the disk after stopping a tool.

## Work workspace

**Project** opens the agent conversation. The folder name and session selector are at the top. The magnifying glass opens search and the adjacent menu manages the selected session. The composer stays at the bottom. Enter submits and Shift + Enter adds a line. During a run it accepts a direction. Previous answers, task updates and approval requests appear in the scrollable conversation. **Background** keeps the separate job queue and its draft. Switching between the tabs preserves the mounted workspace. Leaving Work stops an active foreground task.

### Project inspector

After choosing the folder, the project tools open beside the conversation. At narrow widths they use the conversation area. Close the panel to return. An approval request brings the conversation back automatically.

* **Git** reads the selected repository using Git for Windows under Program Files. Choose a root with a real `.git` directory. Linked worktrees, repository config includes, custom filters and worktree overrides are unsupported. Browse up to 300 comparisons per page. Filter the current page by path. Open any eligible path to compare HEAD with the index, the index with local files, or inspect a conflict or new file. The same path may appear twice. Rename sources and deletions appear in the comparison. Restricted paths, ignored files and edits inside submodules are excluded. Tracked patches stop at 120,000 characters. Refresh after external changes. Browsing is read-only. With **Ask before actions**, select one comparison and choose **Review stage** or **Review unstage**. Enter a subject of up to 160 characters and choose **Review commit** to inspect the entire index, author and branch. Each operation requires confirmation. The commit affects staged versions only. The panel never pushes. Use your usual Git client for special workflows such as signed commits, custom hooks, merges, binary or oversized changes. A commit requires user.name and user.email in local config or a plain user .gitconfig. Changes to paths or index during confirmation require a fresh review.
* **Editor** uses CodeMirror for syntax highlighting and inline comparisons. **Revert block** changes the draft only. During approval, uncheck a whole file or individual line blocks. The broker accepts only offered blocks, groups large comparisons into one block and saves a checkpoint for the selected versions. Unselected manual changes remain drafts. The editor holds up to eight UTF-8 drafts in memory. Choose **Files → Edit file** for an existing file or enter a relative path under an existing directory and press **New**. Use **Open file** to add another tab. Save before switching projects, sessions or leaving Work. Each version is limited to 16,000 characters and a group to 96,000 across both versions. Choose **Ask before actions → Review edits**. Inspect every path and comparison before allowing the batch. The agent can propose the same grouped review with `edit_files`. A stale file blocks the group. **Undo last edit** checks the whole group and restores it together. Interrupted writes can require manual recovery. Inspect **Changes** and **Git** before retrying.
* **Terminal** requires **Ask before actions**. Choose **Interactive → Authorize interactive PowerShell** for a local Windows pseudoconsole rendered by xterm.js. This single authorization covers direct input, pasted commands and interactive programs for up to ten minutes. Programs have your Windows account permissions. End the session to close the process group. For per-command approval choose **Reviewed commands**. Start a PowerShell session and choose **Review → Run command** for each input. Up and down recall recent commands. Variables and the working directory persist until the session ends. The shell has a limited search path, runs without a profile and supports noninteractive commands. In reviewed mode, full-screen applications and interactive input prompts are unsupported. Each reviewed command has a two-minute limit and output is capped at 128,000 characters. End the session before sending another agent request. Stopping attempts to terminate child processes. Commands can change files outside the project, access the network and start independent processes. These actions have no checkpoint. The terminal log stays in the app and is excluded from model context.

* **Files** shows the first 500 eligible entries per folder. Filter this listing by name, navigate up or refresh, and preview up to 64,000 characters of eligible UTF-8 files. **Add path to prompt** inserts only a quoted relative path. Opening a file does not contact the provider.
* **Changes** shows up to 100 saved edits for this session. Review the changed block and expand **Full comparison** for both complete versions. Separate changes within a file share a single block with intervening lines. These are historical checkpoints. Commands, outside changes and Git working tree status are outside this list. **Undo last edit** in the conversation checks the current contents before reverting. An unconfirmed checkpoint may be an interrupted write or an older rollback. Inspect the file before continuing.
* **Tasks** saves up to 64 checklist entries per agent session. After the first request, add, check, reopen or remove an item while idle. This list stays local. The latest agent plan appears separately and is replaced when the agent publishes a new plan. A saved in-progress item indicates the last published state. It does not restart a task.
* **Agents** shows the latest 100 specialist events with roles, status, time and project tool names. Enable specialists before requesting a review. The agent chooses whether to delegate. A finish event means the specialist stopped. Check the actual answer for the outcome. See [SDK hooks](https://code.claude.com/docs/en/agent-sdk/hooks).

Choose the same chat, project, provider, folder and agent session after restart to recover its checklist, latest plan and activity. Forks have their own task and edit histories.

### Change the model

The composer grows with your draft. Scroll up during a run to read earlier messages and select **Jump to latest** to follow progress again. When the agent publishes tasks, expand **Task plan** to inspect progress. **Run activity** shows the latest 40 events. A pending switch moves from queued to waiting, then the selected model changes on a successful response. **Provider confirmed** means the compatible API returned the exact requested model ID. A number identifies each distinct provider response ID in order of first appearance within this run. The same number for two requested models means the provider returned the same ID. Aliases and missing IDs cannot establish which model actually ran on the provider’s hardware. The model picker includes up to five recent successful choices while this folder remains open.

Use the model selector in the composer. Enter an ID available on the saved provider. During a run, choose **Switch on next request**. The in-flight response finishes on the current model, then the next upstream request, including specialist work or a repair, uses the new ID. If no further request occurs DyUI reports the missed switch. A new provider or endpoint must be configured separately in Settings.

The broker changes the upstream model while retaining the original SDK query and sandbox identity. This also supports compatible non-Anthropic models and keeps the session tied to the saved connection. It does not call the CLI streaming-only `setModel()` method. The selected model receives conversation history and approved tool results. No price estimate is shown for switched native runs. Switching is disabled under a native cost cap. A provider may reject an ID or an unsupported tool call.

### Plugins

In the composer, open **Agent settings**. Use **Project skill** for a single skill or **Local plugin** for a bundle. For example, use the value `sample` with this structure in the selected folder.

```text
.claude/plugins/sample/
  .claude-plugin/plugin.json
  skills/explain/SKILL.md
  commands/review.md
  agents/auditor.md
```

Use `{"name":"sample","version":"1.0.0"}` for the manifest. Each Markdown file contains the instructions for that contribution. Ask the agent to invoke `sample:review` or `sample:explain`. Enable **Specialists** for `sample-auditor`. The CLI receives a new local manifest and namespaced skills. Slash commands are mapped to skills. Agents receive read-only tools and four turns each. The host strips front matter, rejects inline shell expansion and never loads an arbitrary plugin directory into the CLI. Keep names lowercase, start with a letter, and use only letters, digits and hyphens. Use distinct contribution names. The bundle limit is 12 files, 12,000 characters per file and 36,000 serialized characters total. [Agent SDK plugin reference](https://code.claude.com/docs/en/agent-sdk/plugins).

### OAuth and OpenTelemetry

Choose **Ask before actions**, then **Agent settings**. Both connections are optional.

Use **Test connection** to list up to 40 tools from the first page, without creating a conversation or calling the model. Check the URL in the approval. The check runs separately and does not keep its credentials for a later run. The OAuth client checks the metadata issuer against the discovered authorization server, requires S256 and validates callback issuer parameters as described in the [MCP authorization specification](https://modelcontextprotocol.io/specification/latest/basic/authorization). A server advertising issuer responses must supply one.

During a run, you can also ask the agent to list remote resources or read a specific text resource. Each operation requires approval. A URI identifies content served by that MCP server. DyUI never opens it as a local path or sends a request to the URI itself. Binary resources and responses with mismatched identifiers are rejected. Approved text can enter the model context and Work transcript.

* For MCP enter a trusted HTTPS Streamable HTTP endpoint and select **Sign in with OAuth**. A public client ID is optional for servers supporting dynamic registration. Use a native public client supporting a loopback redirect to `http://127.0.0.1:<port>/callback`. Review the server, any additional authorization origin and requested scopes. Approve opening the sign-in page in the system browser. Each tool call still needs approval. The MCP SDK performs discovery and a PKCE code exchange. The host checks callback state and limits sign-in to 150 seconds. Access tokens are reused only within the current Work run. New runs require authorization. Public and manual bearer modes remain available. [MCP authorization specification](https://modelcontextprotocol.io/specification/latest/basic/authorization).
* For tracing enter the complete OTLP HTTP JSON endpoint, for example `http://127.0.0.1:4318/v1/traces`. Only HTTPS or local loopback HTTP endpoints are supported. Approve the export for this run. Declining continues without tracing. DyUI exports a Work span with child provider-request spans, timestamps, status and numeric counts. It omits content, paths, identities, model names and credentials. Export failures are separate from the saved answer. The collector must accept unauthenticated JSON POST requests. Forced process termination can prevent export. [OpenTelemetry protocol](https://opentelemetry.io/docs/specs/otlp/).

### Managing and redirecting Work

**Manage session** sets the title, optional tag and archive state. Select **Search sessions** to show matches in the session menu. Archived sessions can be read and restored. They must be restored before resuming or undoing an edit. Session titles and tags stay in the SQLite index outside the model's conversation. This replaces the SDK's directory-based session index because each worker starts in a fresh folder. Search returns up to 100 results, with active sessions first. The local search ignores ASCII case.

**Send update** accepts up to four updates of 800 characters each per run. The main agent receives the next update through [SDK hooks](https://code.claude.com/docs/en/agent-sdk/hooks). A pre-tool update denies the stale proposal. A post-tool update accompanies the tool result. A Stop hook can ask for one more answer if an update arrived during generation. Updates cannot change permissions, cancel an action already running or reverse an approved write. Use **Stop** for cancellation. A queued update can miss the final boundary. In that case DyUI offers it as a follow-up. Delivered updates are included in the saved prompt.

### Actions and permissions

* **Chat and Scene** run in a fresh AppContainer with the existing read-selection and validated scene-beat tools. They do not receive the Work capability or project folder. Chat uses the existing scene journal and history.
* **Work** uses a separate native command and provider process. A folder capability is tied to the active view and project. The host checks the model permission and selected view while the task runs. The Work process verifies the admissible project operation independently of the SDK's tool list.
* **File access** is limited to existing directories under the chosen root, with forward-slash relative names. The broker rejects parent traversal, drive paths, alternate streams, symlinks, hard-linked files and several common credential locations. It accepts UTF-8 text up to 256 KiB and edits files up to 16,000 characters. Search is literal and bounded. Filenames alone cannot identify all secrets. Do not choose a directory containing secrets or an untrusted directory subject to concurrent modification.
* **Agent-requested commands** run only after an explicit approval in Work. They use a separate Windows PowerShell process with no profile, a small environment and a 30-second limit. They cannot reuse your Terminal session. The approved command runs with your Windows user rights. It can access other directories, use the network and invoke other programs. Review the exact command including scripts it calls. Changes made by commands have no file checkpoint. A child process can outlive cancellation. Never approve a command you do not understand.
* **HTTPS** fetches use an approved address with no redirects or provider credentials. Network content is untrusted. Work can also use a user-entered [Streamable HTTP MCP endpoint](https://modelcontextprotocol.io/docs/sdk). The host requires separate approval to list tools or invoke one named tool with the displayed JSON arguments. Approving an invocation covers its connection handshake and that invocation. Remote side effects cannot be undone by DyUI. These permissions are separate from the configured provider connection.
* **MCP authentication** is optional. The approval dialog has a password field for a token issued by the exact HTTPS server displayed. DyUI uses the token for that operation only. It does not save the token or include it in model inputs. Responses containing the literal token are rejected. Only connect trusted servers because a malicious endpoint can disclose secrets in other forms. Leave the field empty for public servers.
* **Skills** can be read as project guidance. To mount a specific instruction file with the native Skill tool, enter a lowercase folder name such as `review` under Project skill. DyUI stages the text of `.claude/skills/review/SKILL.md` as an isolated local plugin with the name `dyui:review`. It strips front matter and rejects shell expansion. It does not import project settings, scripts, arbitrary plugin code or hooks. The agent can still read ordinary project files as data.
* **Saved model credentials** stay out of the WebView, CLI settings, project tools and PowerShell environment. Only the provider process receives the actual saved key. A short-lived local ticket connects the isolated CLI to the SDK gateway.

## Runtime and persistence

The native host admits one foreground project run at a time. A Work request uses the existing resource hashes, isolated Node worker and CLI. The SDK registers an in-process MCP server. The trusted provider process handles project I/O, transcript storage, approvals and provider translation. The renderer cannot turn a text preview into a scene operation. The streaming filter excludes tool input and thinking blocks.

The SDK receives named researcher and reviewer definitions when Specialists is enabled. A pre-tool hook prevents the specialists from using mutation tools. Post-tool and lifecycle hooks report activity. An in-process project tool publishes the task list because the packaged CLI can omit TodoWrite. Work caps generation at twelve SDK turns, four turns per specialist, up to three concurrent provider requests and 24 requests per run, with a ten-minute deadline that includes time waiting for approvals. The model chooses when to delegate. A request can complete without a specialist.

Native Anthropic runs expose effort, an optional SDK dollar limit and reported aggregate input, output and estimated cost. Cost controls are SDK estimates. The compatible provider route omits price estimates and shows token counts only when every successful request supplied usage. Chat Completions responses are buffered before the adapter emits SDK events. Native Messages supports incremental visible text. JSON report requests use an SDK schema for summary, findings and next steps.

The private local `work.sqlite3` database is separate from `scene.sqlite3`. Its tables hold session metadata, SDK transcript records including subagent subpaths, user-visible exchanges and before/after text checkpoints. It may contain prompts, excerpts, tool results and private source code in plaintext. Protect backups accordingly. No automatic cloud sync is provided. Resumption loads the selected session through the SDK SessionStore and stages the project transcript inside a fresh AppContainer. Work history shows up to 100 sessions and the last 30 exchanges. Large transcripts have a per-stream 750,000-byte resume limit. Start a new session when a transcript exceeds the limit.

The agent and specialists receive the project-relative path and status of the most recent edit checkpoint in the session, or in the parent on the first forked request. Applied and undone describe local actions. The agent must read the file again before reporting current contents. Older inactive checkpoints may represent an unconfirmed write or an undo. The disposable CLI directory has no bearing on which project file the broker resolves.

For Chat Completions the parent and specialists share one repair attempt per run for an empty answer, unsupported call sequence, invalid tool name or malformed arguments. Repair happens before the SDK receives a proposal. A retry counts against the 24-request limit. The repair path does not retry network failures or execute a tool twice. Provider error messages in the app use local categories.

Work asks compatible providers for one tool per response. A provider may still return several calls together. The adapter accepts up to six calls with distinct IDs for local reads and up to two read-only delegations. One task update may accompany either a read batch or a single action, which keeps its own approval. Parallel edits and commands remain blocked. Chat does not opt into this Work behavior.

## Verification

Run from the repository root on Windows x64 with Node 24, Rust stable, the MSVC build tools and Edge WebView2.

```powershell
npm ci
npm run check
npm run test:scene-ui
node tests/work-ui.mjs
node tests/work-oauth-browser.mjs
# Optional after installing the new build, in a fresh PowerShell session
$env:DYUI_TEST_INSTALLED_WORK = "1"
node tests/work-oauth-browser.mjs
cargo +stable build --locked -p dyui-desktop
node --test tests/agent-windows.test.mjs
node --test tests/work-windows.test.mjs
node --test tests/work-specialists.test.mjs
npm run desktop:dev
```

The OAuth browser check uses Edge and Git for Windows OpenSSL (override its executable with `OPENSSL`). It generates a disposable certificate and runs a local HTTPS authorization and MCP service. It does not install a root certificate. Build the Windows installer with `npm run desktop:build`. The automated SDK tests use a temporary project and local HTTP fixture with dummy credentials. The UI harness simulates the native channel. Neither is a real provider evaluation. Repeat approval, refusal, session recovery and cancellation manually on a disposable folder before production use.

To exercise the packaged resources and optimized executable directly after building, run the following in PowerShell. Run each suite separately because each test stages private CLI files and competes with concurrent builds for disk and CPU time.

```powershell
$env:DYUI_TEST_RELEASE = "1"
node --test tests/work-windows.test.mjs
node --test tests/work-specialists.test.mjs
Remove-Item Env:DYUI_TEST_RELEASE
```

The first suite checks that a file remains unchanged until approval, the edited file is visible on disk, and a new CLI process receives prior context. It forks the resumed session, invokes a staged skill, checks for the instruction text in the next model request and verifies that the fork has no inherited undo operation. The second suite exercises the project task list, a reviewer with a reduced tool set and a structured report. The post-tool hook retains the main agent's report while background completion events drain. DyUI checks the report against the same schema used for generation.

## Local verification record

### 0.20.3

See the [Work and Chat integration audit](work-to-scene.md) for user-reviewed transfer and specialist limits.

The revision passed 462 JavaScript tests on Windows after rerunning outside a redirected test workspace. TypeScript checks, the browser Work harness, the Chromium scene smoke test and the focused native ConPTY input test passed. The focused Rust run exercises one test. The full native release suite remains a separate gate.

The final in-place Windows upgrade from 0.20.2 to 0.20.3 preserved the checked IDs, heads and drafts for 568 sessions, 1,602 messages, 550 event hashes, the active session and all compared Work records. Both databases passed integrity and foreign key checks. The installed executable matched the release after accounting for the installer marker, and all 23 controller files matched. A clean install on a separate PC was outside this run.

Two installation-specific defects surfaced. A redirected parent prevented interactive PowerShell from reading the console. A separate document style policy blocked CodeMirror and xterm styles even when a test browser rendered the workspace correctly. PowerShell now binds to console handles. Vite and Tauri share one generated style nonce for the bundled page. The Work browser test loads the production policy, checks that unrelated inline styles remain blocked and inspects the editor layout and terminal styles.

For an installed regression check, use a disposable repository, with a different staged and working version of one file. Stage and unstage a second file, then approve a commit. Confirm the first file's working version survived. In **Interactive**, enter `$n=Read-Host 'Count'`, answer `11`, then enter `[int]$n * 13` and check for 143. End the shell. Edit two files, approve only one and verify both on disk. Undo the approved edit. Ask the agent to edit both files, inspect the preview, approve and undo the batch. Use the visual handoff described above to check that no request is sent until the user submits it in Chat.

The installed 0.20.3 test used DeepSeek V4.1 Flash Free with synthetic content. Chat answered 19 × 23 with 437 and cleared the input. Work staged and unstaged an extra file, committed a staged version and preserved its different working copy. Reviewed commands shared a variable and printed 42. Interactive input produced 143. The terminal loaded all three stylesheets and the editor displayed the inline change. A selective manual save changed only one file. The agent proposed two edits, and both reached disk after approval. Both undo operations restored the original contents. Work then read the cooling question from the project and transferred a reviewed draft. Chat generated four navigable cues. See the audit for the visual limitation. Two additional Windows release SDK tests used local endpoints for permissions, streaming, resume, fork and specialist review.

### 0.19.1

All 459 regression tests passed on the final isolated run. A concurrent release build coincided with a studio guest timeout on an earlier run. The guest limit stayed unchanged. The Work UI harness, scene smoke test, two Windows SDK integration suites, TypeScript and Rust checks also passed during this upgrade.

The Windows installation was upgraded from 0.18.1 through 0.19.0 to 0.19.1 with a SQLite backup at each step. The installed application matched the release binary after accounting for the NSIS marker, and all 23 bundled controller files matched. The second upgrade preserved the checked session IDs, heads, drafts, messages, event hashes and Work records. An additional blank session was active on launch. Exact active-session continuity across installation remains unverified.

Live checks used the saved DeepSeek V4.1 Flash Free connection and synthetic content. Chat returned 437 for 19 × 23 and cleared its composer after a foreground retry. The Work check ran separately after waiting for the native folder picker. It compared staged and unstaged versions of one file and previewed a new file. Two reviewed PowerShell commands shared a variable and printed 42 with clean output. The editor and then the agent each proposed a two-file batch. Each approval showed the expected paths and changes before any write. Both changes reached disk and each grouped undo restored both files. The other file's index and working copies remained distinct.

To repeat locally, choose a disposable repository containing two text files with the word AMBER once each. Make an unrelated staged change and edit that staged path again. Compare both versions in Git. Enable **Ask before actions**, edit both AMBER files in the editor, review, save and undo. Then ask Work to replace AMBER with GREEN in both files using one `edit_files` call. Review both comparisons, verify the saved contents outside DyUI, undo and check the unrelated staged change again.

### 0.18.1

All 454 regression tests, TypeScript, Rust checking, the narrow Work harness, Chromium scene smoke test and both optimized Windows Work suites passed. A first 0.18.0 live attempt stopped on an unsupported tool sequence before editing. The 0.18.1 regression fixture submits a task update and a reviewer invocation in one response. It checks that the actual SDK ran the requested specialist and returned the plan and lifecycle events. Separate tests reject conflicting actions and duplicate IDs.

The installer preserved 559 sessions, 1,577 chat messages, 547 event hashes, 12 Work sessions and 579 transcript records during the final upgrade. The installed application and 23 controller files passed verification. Using the saved DeepSeek Flash Free connection, Chat returned 377 for 13 × 29 and cleared its composer. Work previewed a synthetic file, inserted its path, delegated to a reviewer and proposed a one-word status change. The test compared both versions before approving that exact edit and checked the file on disk.

After restarting the installed executable, the test reopened the same chat, folder and agent session. A completed checklist item, four completed plan entries, the reviewer's start, read and finish events, and the saved comparison were present. Undo restored the original text on disk and changed the checkpoint status to Undone. The UI regression harness waits for the asynchronous checklist response before checking completion and removal.

### 0.17.2

Both optimized Windows CLI tests passed, covering an approved edit, streaming, resume, fork, model response IDs, plugin use, task updates, delegation and structured output. The NSIS upgrade preserved all 557 sessions, 1,573 messages, 547 event hashes, 10 Work sessions and 506 transcript rows present immediately before the final installation. SQLite integrity, foreign keys, the executable and 23 controller files were checked.

In the installed app, Chat answered 23 × 11 with 253 and cleared the input. Work declined a connection check, then started a synthetic project turn on `deepseek-v4.1-flash:free`. After the agent asked a question, Work switched to `deepseek-v4-flash:free` and continued the same task with the reply. Returned model IDs changed from local label 1 to label 2. The agent invoked the sample skill, read the test file and preserved both the reply and the file value. Chat retained its original model. Work recorded four provider calls, 9,182 input tokens and 407 output tokens. The local collector received five spans. Both model names were aliases according to the response comparison.

The regression suite passed 450 tests. TypeScript, the Work UI harness and Chromium scene smoke test passed. The UI harness checks pending edits, model changes, a retained draft during connection checks, task progress, session controls and narrow layout.

An isolated HTTPS service exercised the MCP SDK with dynamic registration, an Edge browser consent form, the actual loopback callback, PKCE exchange, issuer validation and separately approved tool discovery and invocation. The test injects the browser opener and uses generated credentials. A separate check starts the installed broker against the fixture with a temporary bearer token. It verifies a bounded result without a provider key or new session. These checks do not establish compatibility with a particular third-party identity service or exercise the Windows default browser handoff.

### 0.17.0

All 448 automated tests, TypeScript checks, the Work UI harness, the Chromium scene smoke test and the optimized Windows build passed locally. The native CLI fixture switched between two distinct model IDs during the same query and loaded both a standalone skill and a plugin command. The OAuth test used the installed MCP SDK, injected identity service responses and a real local HTTP callback. It exercised PKCE, invalid state rejection, refusal and token reuse. An external identity service and interactive browser consent were not tested.

The 0.16.3 to 0.17.0 installation retained 555 sessions, 1,569 Chat messages, 547 event hashes, 7 Work sessions and 428 transcript records. SQLite integrity, foreign keys and all 23 packaged controller files were checked.

The installed app used the saved DeepSeek Flash Free connection. Chat answered an arithmetic question and cleared the composer. Work ran the synthetic sample plugin and read a project file. Switching between the Project and Background tabs retained the conversation. The live check reselected the same model to stay within the saved connection. The local OTLP receiver collected one run span and three provider spans. The check verified that the trace omitted the known prompt markers, test filename, model identifier and local path.

### 0.16.3

The 0.16.3 release build and 445 automated tests passed locally. The Windows SDK fixture verified that the agent received skill text on a fork, a late direction triggered a new model request, and CLI environment reminders no longer disclosed changing worker roots in the projected conversation. The provider adapter normalizes the SDK environment reminder before sending model input. It leaves stored transcripts and tool results intact.

The live Windows checks used DeepSeek V4.1 Flash Free and synthetic content. The native folder picker, a project read, an approved text edit, undo, mid-run steering, session organization, restart and a structured reviewer fork were exercised. An earlier reviewer attempt failed at the provider. A later 0.16.2 attempt recovered from an unsupported call batch but attributed the file change to separate CLI directories. On 0.16.3 the reviewer read the restored value, recognized the shared project and returned a structured report. These are individual smoke tests. They do not establish provider reliability or guarantee factual accuracy.

For the 0.16.3 upgrade, the checks compared 554 sessions, 1,567 chat messages, 547 event hashes and 302 Work transcript records before and after installation. Existing Work session, exchange, label and checkpoint rows were retained. SQLite integrity and foreign key checks passed. MCP bearer authentication was tested against an injected transport with synthetic tokens only.

## Remaining coverage

The integration is a selected application surface of the [TypeScript SDK](https://code.claude.com/docs/en/agent-sdk/typescript). Arbitrary executable plugins, raw stdio servers, automatic project shell hooks, terminal passthrough, arbitrary file system access, native file rewind outside brokered edits, unrestricted streaming input, cloud credential backends and the full SDK administration API remain outside the implemented surface. Telemetry currently covers Work traces. OAuth does not persist credentials between runs. Verify specialist invocation, structured output, cost reporting and skills against each live model before relying on them.
