import { Position, type Connection } from "@xyflow/react";

import type {
  FlowEdge,
  FlowNode,
  SocketDefinition,
  SocketPosition,
  SocketType,
} from "../types/nodes";

/**
 * Compatibility matrix for Frontier Flow socket types.
 */
export const socketCompatibility: Readonly<Record<SocketType, readonly SocketType[]>> = {
  rider: ["rider", "any"],
  tribe: ["tribe", "any"],
  standing: ["standing", "number", "any"],
  wallet: ["wallet", "address", "any"],
  priority: ["priority", "any"],
  target: ["target", "rider", "any"],
  boolean: ["boolean", "any"],
  number: ["number", "standing", "typeId", "variantId", "coinAmount", "durationMs", "componentId", "any"],
  string: ["string", "any"],
  typeId: ["typeId", "number", "any"],
  variantId: ["variantId", "number", "any"],
  coinAmount: ["coinAmount", "number", "any"],
  durationMs: ["durationMs", "number", "any"],
  componentId: ["componentId", "number", "any"],
  entity: ["entity", "any"],
  address: ["address", "wallet", "any"],
  manifest: ["manifest", "any"],
  vault: ["vault", "entity", "any"],
  killmail: ["killmail", "entity", "any"],
  requirement: ["requirement", "any"],
  tribeList: ["tribeList", "any"],
  itemBundle: ["itemBundle", "any"],
  any: [
    "rider",
    "tribe",
    "standing",
    "wallet",
    "priority",
    "target",
    "boolean",
    "number",
    "string",
    "typeId",
    "variantId",
    "coinAmount",
    "durationMs",
    "componentId",
    "entity",
    "address",
    "manifest",
    "vault",
    "killmail",
    "requirement",
    "tribeList",
    "itemBundle",
    "any",
  ],
};

const socketColorByType: Readonly<Record<SocketType, string>> = {
  rider: "var(--socket-entity)",
  tribe: "var(--socket-entity)",
  standing: "var(--socket-value)",
  wallet: "var(--socket-value)",
  priority: "var(--socket-vector)",
  target: "var(--socket-entity)",
  boolean: "var(--socket-signal)",
  number: "var(--socket-value)",
  string: "var(--socket-value)",
  typeId: "var(--socket-value)",
  variantId: "var(--socket-value)",
  coinAmount: "var(--socket-value)",
  durationMs: "var(--socket-value)",
  componentId: "var(--socket-value)",
  entity: "var(--socket-entity)",
  address: "var(--socket-entity)",
  manifest: "var(--socket-entity)",
  vault: "var(--socket-entity)",
  killmail: "var(--socket-entity)",
  requirement: "var(--socket-vector)",
  tribeList: "var(--socket-vector)",
  itemBundle: "var(--socket-vector)",
  any: "var(--socket-any)",
};

/**
 * Returns the CSS colour used for a socket type.
 */
export function getSocketColor(socketType: SocketType): string {
  return socketColorByType[socketType];
}

/**
 * Returns true when a source socket may connect to a target socket.
 */
export function canConnectSocketTypes(sourceType: SocketType, targetType: SocketType): boolean {
  return socketCompatibility[sourceType].includes(targetType);
}

/**
 * Maps a logical socket position to a ReactFlow handle position.
 */
export function getHandlePosition(position: SocketPosition): Position {
  switch (position) {
    case "left":
      return Position.Left;
    case "right":
      return Position.Right;
    case "top":
      return Position.Top;
    case "bottom":
      return Position.Bottom;
  }
}

/**
 * Locates a socket definition by handle id on a flow node.
 */
export function getSocketDefinition(
  node: Pick<FlowNode, "data"> | undefined,
  handleId: string | null | undefined,
): SocketDefinition | undefined {
  if (node === undefined || handleId === null || handleId === undefined) {
    return undefined;
  }

  return node.data.sockets.find((socket) => socket.id === handleId);
}

/**
 * Produces the stroke colour for an edge from a source handle.
 */
export function getEdgeColor(
  sourceNode: Pick<FlowNode, "data"> | undefined,
  sourceHandleId: string | null,
): string {
  const socket = getSocketDefinition(sourceNode, sourceHandleId);
  return socket === undefined ? "var(--socket-any)" : getSocketColor(socket.type);
}

/**
 * Produces an edge width based on the source socket type.
 */
export function getEdgeStrokeWidth(
  sourceNode: Pick<FlowNode, "data"> | undefined,
  sourceHandleId: string | null,
): number {
  const socket = getSocketDefinition(sourceNode, sourceHandleId);
  return socket?.type === "priority" || socket?.type === "requirement" ? 3 : 2;
}

/**
 * Rebuilds the runtime edge presentation from the current source-handle connection.
 */
export function deriveFlowEdgePresentation(
  edge: FlowEdge,
  nodesById: ReadonlyMap<string, FlowNode>,
): Pick<FlowEdge, "animated" | "style"> {
  const sourceNode = nodesById.get(edge.source);

  return {
    animated: edge.animated ?? true,
    style: {
      ...edge.style,
      stroke: getEdgeColor(sourceNode, edge.sourceHandle ?? null),
      strokeWidth: getEdgeStrokeWidth(sourceNode, edge.sourceHandle ?? null),
    },
  };
}

/**
 * Returns true when adding a connection would create a cycle.
 */
export function createsCycle(
  connection: Pick<Connection, "source" | "target">,
  edges: readonly FlowEdge[],
): boolean {
  if (connection.source === connection.target) {
    return true;
  }

  const visited = new Set<string>();
  const stack = [connection.target];

  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined || visited.has(current)) {
      continue;
    }

    if (current === connection.source) {
      return true;
    }

    visited.add(current);

    for (const edge of edges) {
      if (edge.source === current && !visited.has(edge.target)) {
        stack.push(edge.target);
      }
    }
  }

  return false;
}

/**
 * Validates a proposed connection against direction, type, and cycle rules.
 */
export function isValidFlowConnection(
  connection: Connection,
  nodes: readonly FlowNode[],
  edges: readonly FlowEdge[],
): boolean {
  if (connection.sourceHandle === null || connection.targetHandle === null) {
    return false;
  }

  if (connection.source === connection.target) {
    return false;
  }

  const sourceNode = nodes.find((node) => node.id === connection.source);
  const targetNode = nodes.find((node) => node.id === connection.target);
  const sourceSocket = getSocketDefinition(sourceNode, connection.sourceHandle);
  const targetSocket = getSocketDefinition(targetNode, connection.targetHandle);

  if (sourceSocket === undefined || targetSocket === undefined) {
    return false;
  }

  if (sourceSocket.direction !== "output" || targetSocket.direction !== "input") {
    return false;
  }

  if (!canConnectSocketTypes(sourceSocket.type, targetSocket.type)) {
    return false;
  }

  return !createsCycle(connection, edges);
}