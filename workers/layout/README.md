# W1 layout worker

The worker runs a bounded full solve. `createSolver` keeps one in-flight request and replaces an older pending request with the newest. Only matching revision, view and generation stamps can publish. Disposing the client terminates the worker. A superseded solve finishes without publishing.

Design reference: LLD-A §§2, 4.
