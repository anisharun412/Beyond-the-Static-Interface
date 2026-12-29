# P3 agent runtime

For **Work → Project agent**, see [Claude Agent SDK integration](../../docs/claude-agent-sdk.md). Work uses the same isolated launcher with its own tool allowlist and per-project session store. The scene and selection rules below apply to Chat and Scene.

On Windows x64, **Ask Claude** returns text in the composer. **Send** in prompt mode opens a scene-capable turn. The [system prompt](src/prompt.ts) directs the model to answer greetings and clarifications as text and use a brokered tool for successive changes to registered text and flow objects. Both actions use the current foreground view, its durable revision, up to 24 node excerpts and an optional verified reference. You can open DyUI and use the local preview before configuring a provider.

## Running a turn

Installed builds bundle the SDK and Windows CLI. **Save note**, **Save flow** and history work without an account. Open **Settings → Models** with **Ctrl+,** or the top edge. Select the service that owns the key and paste the exact model ID. Anthropic accepts Claude IDs. OpenAI and [Groq](https://console.groq.com/docs/openai) use Chat Completions. A custom service must speak either Chat Completions with bearer authentication or Anthropic Messages with x-api-key. Enter its full URL, including the request path. Use HTTPS, or HTTP on loopback for a local server. Redirects and URLs containing credentials, queries or fragments are rejected. Choose **Save settings**. **Configured** means the model and key are stored locally. Only a live request can confirm access to that model.

DyUI uses Windows Credential Manager behind the scenes and recognizes an existing `DyUI/Anthropic` entry. One route is active at a time. Leave the key field empty to change just the model on that same route, or paste a replacement key. **Disconnect → Remove key** removes the entry and keeps your notes and history.

Developers can also supply both `DYUI_ANTHROPIC_API_KEY` and `DYUI_AGENT_MODEL` in the launch environment. A complete pair takes precedence and makes Settings read-only. The native host supplies the pair to the trusted provider runner. Settings sends newly entered keys to the host and clears the field on success or dismissal. The host returns only the configuration source, model and optional route. The app never asks for a Claude subscription password.

Type a question on an empty or saved scene and choose **Ask Claude**. A live question sends the message and bounded scene context to the chosen endpoint and uses the configured account. **Cancel request** closes the active turn. Clearing a reference also requests cancellation. Information already sent to the provider stays with that request.

### Google AI Studio

The Gemini preset uses the [OpenAI-compatible API](https://ai.google.dev/gemini-api/docs/openai) at `https://generativelanguage.googleapis.com/v1beta/openai/chat/completions`. Native settings canonicalize recognized Google base URLs and matching generateContent URLs on read and save. The model field accepts the bare ID or a `models/` or `google/` prefix. No redirects, third-party hosts or query credentials are used to migrate a saved connection.

Gemini can require [thought signatures](https://ai.google.dev/gemini-api/docs/thought-signatures?generate-content=true#openai) when a function result is sent back. The runner retains the opaque signature and provider call ID per turn, linked to an internal tool ID. Only matching, broker-validated calls can replay this metadata. It never enters the scene database, worker or UI. Requests use `max_tokens` and compatible function schemas. The original validation rules remain authoritative. There is no automatic billable fallback.

Google's function schema uses a string for `submit_beat.ops` to avoid an [untyped object failure reported for Gemini Flash](https://discuss.ai.google.dev/t/gemini-3-8-flash-malformed-function-call-when-a-function-argument-is-an-untyped-object-repro-included/196355). The trusted adapter parses this field only on an advertised function call. It also accepts an already decoded array. A single call may end with `stop` or `tool_calls`. A truncated response, multiple calls or invalid JSON never becomes a partial scene change. Receipts use the original serialized arguments to preserve the signed exchange.

The broker uses a fixed internal CLI model alias for alternate routes. Only the trusted runner replaces it with the exact user-selected model. The Chat Completions adapter handles a single sequential function call per response, caps successful bodies at 1 MiB and translates results back into SDK events. It buffers a complete response before emitting events. Streaming token latency, provider billing and support for a particular model require separate live verification. [Speech recognition](https://console.groq.com/docs/speech-to-text) and [synthesis](https://console.groq.com/docs/text-to-speech) are different operations from scene generation.

The composer reports startup before a request leaves the computer. “Contacting the provider” means the trusted runner is attempting a request. “Provider responded” follows a successful upstream response. A visual turn can repeat these phases while it waits for tool receipts. Switching window focus preserves the question. Visual writes wait up to 45 seconds for a focused, usable view and fresh frame evidence when objects are present. Resizing or changing chats still invalidates the active request.

Foreground failures distinguish provider authorization, rate limits, availability, request format, connection and worker failure. The runner drops upstream error bodies. No automatic replay is performed by the desktop host. Completed scene beats remain committed if a later provider exchange fails.

The visual turn uses `mcp__scene__submit_beat`. Each call supplies the protocol version, ordinal, base revision and semantic operations. The broker binds the active chat and turn, resolves registered components and submits the candidate to the controller. The writer commits events and a receipt together. The next beat waits for the previous displayed frame to settle. Saved references retain the selected region, frame, component and content identity. Earlier successful beats remain available if a later request fails.

If the controller stops while saving a note, the desktop host checks the exact request against SQLite. When the receipt confirms the save, **Show saved item** retries loading its scene if necessary. **Retry saved view** retries presentation verification. Both actions use saved data and can run without another provider call.

## Process and gateway ownership

The trusted provider runner owns the credential. It forwards validated requests for the configured model to the selected Messages or Chat Completions endpoint. A fresh Windows AppContainer hosts the SDK worker and official CLI. The native bridge launches both executables suspended and checks each token before execution. Each process has its own single-process job. The worker checks host-loopback isolation before receiving scene data, then binds an ephemeral package-local HTTP listener. The CLI receives a turn-specific bearer ticket. The worker and broker exchange bounded messages over private pipes. Closing the turn aborts the upstream request and releases both process jobs.

When either SDK action has a committed reference attached, its selection tool can read up to 4,096 Unicode characters from that reference. Selecting a paragraph makes its visible text available. Highlighting a range limits the read to that range. Clear the reference to ask using just the ordinary scene excerpts.

Rust resolves the reference against the settled frame and gives the trusted coordinator a snapshot for that question. The initial prompt contains the usual 160-character excerpts. The SDK registers one in-process MCP tool, `mcp__scene__read_selection`, for a referenced question. The tool takes no arguments. The coordinator releases the snapshot on the private turn pipe and the gateway checks the tool result against that snapshot before forwarding it. A scoped question allows one tool exchange followed by an answer. An unscoped question has no tools. Visual turns also advertise submit_beat and may use both tools. All modes disable built-in tools, session persistence and project settings. The UI accepts a text answer for the admitted turn and revision.

## Verification

Run `npm run check` for the workspace, `cargo +stable test --locked -p dyui-desktop` for the Windows boundary and native admission checks, then `cargo +stable build --locked -p dyui-desktop` and `node --test tests/agent-windows.test.mjs` for the real SDK and CLI. The Windows tests use synthetic scenes and an in-memory provider fixture. They cover an unscoped answer, an answer requiring evidence absent from the prompt, prose and flow proposals from explicit creation requests, and cancellation during provider I/O.

[Anthropic TypeScript SDK reference](https://code.claude.com/docs/en/agent-sdk/typescript) · [Anthropic Messages API](https://platform.claude.com/docs/en/api/messages/create) · [Microsoft AppContainer launch guide](https://learn.microsoft.com/en-us/windows/win32/secauthz/implementing-an-appcontainer)
