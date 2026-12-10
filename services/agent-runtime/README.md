# P3 agent runtime

On Windows x64, **Ask Claude** starts one text-only SDK turn. The trusted scene broker admits the current foreground view and supplies the durable revision, up to 24 node excerpts and an optional grounded reference. The answer appears in the composer. Adding a local note remains a separate action.

## Running a turn

Install the workspace dependencies with `npm ci`. The lockfile supplies the official SDK and Windows CLI. In the environment that starts DyUI, set `DYUI_ANTHROPIC_API_KEY` to an Anthropic API credential and `DYUI_AGENT_MODEL` to a Messages API model ID available to that account. Start the desktop app, type a question on an empty or saved scene and choose **Ask Claude**. A live question sends the message and bounded scene context to Anthropic and uses the configured account. **Cancel question** closes the turn. Changes to the witnessed view also revoke admission.

## Process and gateway ownership

The trusted provider runner owns the credential. It forwards validated text requests for the configured model to the Anthropic Messages endpoint over HTTPS. A fresh Windows AppContainer hosts the SDK worker and official CLI. The native bridge launches both executables suspended and checks each token before execution. Each process has its own single-process job. The worker checks host-loopback isolation before receiving scene data, then binds an ephemeral package-local HTTP listener. The CLI receives a turn-specific bearer ticket. The worker and broker exchange bounded messages over private pipes. Closing the turn aborts the upstream request and releases both process jobs.

The SDK receives an empty tool list and one application prompt. Session persistence and project settings are disabled. The UI only accepts a text answer for the admitted turn and revision. The source and lockfile pin the SDK. The native build records digests for the staged CLI, JavaScript modules and Node runtime.

## Verification

Run `npm run check` for the workspace, `cargo +stable test --locked -p dyui-desktop` for the Windows boundary and native admission checks, then `cargo +stable build --locked -p dyui-desktop` and `node --test tests/agent-windows.test.mjs` for the real SDK and CLI. The Windows tests use synthetic scenes and an in-memory provider fixture. They cover the answer path and cancellation during provider I/O and require no provider credentials.

[Anthropic TypeScript SDK reference](https://code.claude.com/docs/en/agent-sdk/typescript) · [Anthropic Messages API](https://platform.claude.com/docs/en/api/messages/create) · [Microsoft AppContainer launch guide](https://learn.microsoft.com/en-us/windows/win32/secauthz/implementing-an-appcontainer)
