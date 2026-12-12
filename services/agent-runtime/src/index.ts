/** The broker owns this one-shot handoff. P3 can acknowledge it before tools are enabled. */
export function acknowledgeHandoff(input: unknown) {
  if (!object(input) || input.version !== 1 || input.type !== "open" ||
      typeof input.turn !== "string" || !/^[0-9A-HJKMNP-TV-Z]{26}$/.test(input.turn) ||
      !Number.isSafeInteger(input.revision) || Number(input.revision) < 0 ||
      !Array.isArray(input.nodes) || input.nodes.length > 24 ||
      !input.nodes.every(node => object(node) && typeof node.id === "string" &&
        typeof node.kind === "string" && typeof node.excerpt === "string" &&
        [...node.excerpt].length <= 160) ||
      !Array.isArray(input.tools) || input.tools.length !== 0) {
    throw new Error("Invalid agent handoff");
  }
  const scope = input.scope;
  if (scope !== null && (!object(scope) || typeof scope.nodeId !== "string" ||
      typeof scope.excerpt !== "string" || [...scope.excerpt].length > 160 ||
      typeof scope.contentVersion !== "string" || scope.revision !== input.revision)) {
    throw new Error("Invalid scoped context");
  }
  return { version: 1, type: "received", turn: input.turn, revision: input.revision,
    nodeCount: input.nodes.length, scopedNode: scope?.nodeId ?? null };
}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
