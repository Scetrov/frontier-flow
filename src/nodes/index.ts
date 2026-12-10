import type { NodeTypes } from "@xyflow/react";

import { nodeDefinitions, v1AuthorableNodeDefinitions } from "../data/node-definitions";

import { createNodeComponent, iconByNodeType } from "./createNode";

/**
 * Stable ReactFlow node registry generated from both legacy and Cycle 8 v1 definitions.
 */
export const flowNodeTypes: NodeTypes = Object.fromEntries(
  [...nodeDefinitions, ...v1AuthorableNodeDefinitions].map((definition) => [
    definition.type,
    createNodeComponent(iconByNodeType[definition.type]),
  ]),
);