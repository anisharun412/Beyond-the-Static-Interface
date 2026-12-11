# P3 agent runtime

On Windows x64, **Ask Claude** returns text in the composer. **Create scene note** requests a prose proposal for the native broker to validate and save. Both actions use the current foreground view, its durable revision, up to 24 node excerpts and an optional verified reference. You can open DyUI and use the local preview before configuring a provider.

## Running a turn

Installed builds bundle the SDK and Windows CLI. **Save note** and history work without an account. To enable Claude, choose **Set up Claude** and open **Windows Credentials** in Credential Manager. Add a generic credential using the address `DyUI/Anthropic`, your Messages API model ID as the user name and your Anthropic API key as the password. Choose **Check setup** in DyUI. This checks local configuration only. To disconnect, remove that entry and check again.

Developers can also supply both `DYUI_ANTHROPIC_API_KEY` and `DYUI_AGENT_MODEL` in the launch environment. A complete pair takes precedence. The native host reads one pair at a time and supplies it to the trusted provider runner. The WebView receives only the configuration source. The app never asks for a Claude subscription password.

Type a question on an empty or saved scene and choose **Ask Claude**. A live question sends the message and bounded scene context to Anthropic and uses the configured account. **Cancel request** closes the active turn. Clearing a reference also requests cancellation. Information already sent to the provider stays with that request.

Choose **Create scene note** to save a generated prose card. The SDK returns one `spawn_prose` proposal. Rust verifies the active turn and revision, supplies the registered component and identity, and links the note to the referenced node when present. The scene controller validates the candidate layout and the SQLite writer records the event and receipt before display. A malformed proposal or infeasible layout leaves the draft available to revise. Ordinary questions return text to the composer.

If the controller stops while saving a note, the desktop host checks the exact request against SQLite. When the receipt confirms the save, **Show saved note** retries loading its scene if necessary. **Retry saved view** retries presentation verification. Both actions use saved data and can run without another provider call.

## Process and gateway ownership

The trusted provider runner owns the credential. It forwards validated text requests for the configured model to the Anthropic Messages endpoint over HTTPS. A fresh Windows AppContainer hosts the SDK worker and official CLI. The native bridge launches both executables suspended and checks each token before execution. Each process has its own single-process job. The worker checks host-loopback isolation before receiving scene data, then binds an ephemeral package-local HTTP listener. The CLI receives a turn-specific bearer ticket. The worker and broker exchange bounded messages over private pipes. Closing the turn aborts the upstream request and releases both process jobs.

When either SDK action has a committed reference attached, its selection tool can read up to 4,096 Unicode characters from that reference. Selecting a paragraph makes its visible text available. Highlighting a range limits the read to that range. Clear the reference to ask using just the ordinary scene excerpts.

Rust resolves the reference against the settled frame and gives the trusted coordinator a snapshot for that question. The initial prompt contains the usual 160-character excerpts. The SDK registers one in-process MCP tool, `mcp__scene__read_selection`, for a referenced question. The tool takes no arguments. The coordinator releases the snapshot on the private turn pipe and the gateway checks the tool result against that snapshot before forwarding it. A scoped question allows one tool exchange followed by an answer. An unscoped question has no tools. Both modes disable built-in tools, session persistence and project settings. The UI accepts a text answer for the admitted turn and revision.

## Verification

Run `npm run check` for the workspace, `cargo +stable test --locked -p dyui-desktop` for the Windows boundary and native admission checks, then `cargo +stable build --locked -p dyui-desktop` and `node --test tests/agent-windows.test.mjs` for the real SDK and CLI. The Windows tests use synthetic scenes and an in-memory provider fixture. They cover an unscoped answer, an answer requiring evidence absent from the prompt, a prose proposal from an explicit creation request, and cancellation during provider I/O.

[Anthropic TypeScript SDK reference](https://code.claude.com/docs/en/agent-sdk/typescript) · [Anthropic Messages API](https://platform.claude.com/docs/en/api/messages/create) · [Microsoft AppContainer launch guide](https://learn.microsoft.com/en-us/windows/win32/secauthz/implementing-an-appcontainer)
