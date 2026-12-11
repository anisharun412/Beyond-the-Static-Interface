# Component catalog

The bundled seed contains prose, flow diagrams and the default theme. Each component has a distinct compiled digest, strict props, Focus and Field sizes and addressable regions. Prose exposes paragraphs. Flow exposes each step in Focus and the first and last step in Field, retaining the original indices. Region ranges use UTF-16 offsets within the displayed content. The renderer uses DOM hit targets after reflow.

The component identity includes the compiled module digest. Increment the component version whenever the definition or compiled bytes change. SQLite rejects conflicting versions and retains the previous definition. The seed exposes no dynamic registration, generated code or portals.

Design reference: LLD-C §3.
