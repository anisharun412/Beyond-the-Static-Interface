# DyUI · Dynamic UI with Agents

A Windows-first desktop workspace for Living Scene. The Tauri shell starts a private Node controller, initializes a local SQLite profile and restores committed background events. The React view still displays the shell.

## Start here

Install Node.js 24 LTS with npm. Open a terminal at the repository root (the folder containing this README).

```sh
npm ci
npm run check
npm run dev
```

Open http://127.0.0.1:1420 for the browser shell. In GitHub Codespaces, open forwarded port 1420 from the Ports tab. The dev container supports this web workflow.

## Run the Windows desktop shell

Install the [Tauri Windows prerequisites](https://v2.tauri.app/start/prerequisites/) including Rust with the MSVC toolchain, Microsoft C++ Build Tools with the Windows SDK, and the WebView2 runtime. After `npm ci`, run one of the following from the repository root.

| Command | Purpose |
| --- | --- |
| `npm run desktop:dev` | Start the native window and its own Vite dev server. Stop any running browser preview first to free port 1420. |
| `npm run desktop:build` | Compile the release shell and build the Windows NSIS installer. |
| `npm run check` | Type-check the workspace, check module boundaries and build the web shell. |
| `cargo test --locked -p dyui-desktop` | Exercise the packaged controller, catalog and profile recovery on Windows x64 with disposable databases. |

The Windows x64 build includes its own pinned Node runtime. Keep npm optional dependencies enabled. The desktop profile lives under the Tauri local app-data directory for `dev.dyui.desktop`. Browser preview does not open this profile.

Run `cargo test --locked -p dyui-scene-store` to exercise the native [SQLite writer and recovery tests](crates/scene-store/migrations/README.md) without launching the desktop shell. After `npm ci`, run `cargo test --locked -p dyui-scene-store -- --include-ignored` to also send a background beat from the TypeScript controller through SQLite and replay it in Node. The repository tracks both Cargo and npm lockfiles.

## Find your module

Read the [architecture and directory map](docs/architecture.md) first. The [design index](docs/design/README.md) connects it to the canonical research record and all three Eraser LLDs. Each reserved package has an entry point and a README describing its owner. The initial shell requires no API keys.

If you downloaded the ZIP, `dyui/` is the ready-to-open source tree. To get a working Git checkout with the original initial commit, run `git clone dyui.bundle dyui-work` from the directory containing the extracted bundle.
