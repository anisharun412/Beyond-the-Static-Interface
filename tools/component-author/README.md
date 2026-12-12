# Offline component registration

Use Node 24 and the locked workspace install. From the repository root, register a definition into a new directory, then render that exact version with both levels of detail.

```powershell
npm run component -- register tools/component-author/milestone.json tools/component-author/props.json target/catalog
npm run component -- render target/catalog/milestone.1.json tools/component-author/props.json field
npm run component -- render target/catalog/milestone.1.json tools/component-author/props.json focus
```

A definition declares string props, ordered region IDs, minimum dimensions per band and a pure synchronous guest function. Field regions must be a subset of Focus regions. The [WASM runner](../../workers/component-guest/README.md) receives only the props and band. Allowed results are bounded text descriptions with heading, paragraph or step roles. Styles, markup fields and undeclared regions fail validation. Render hashes the canonical definition before execution. Registration repeats both renders on the supplied example and refuses to overwrite an existing ID and version. Increment the version when changing source.

Keep trusted artifact hashes separately. A content hash detects a change against a known reference and does not authenticate a publisher. This is build-time tooling. Registering a file does not enable a runtime extension, add a Tauri capability or expose a tool to the model.
