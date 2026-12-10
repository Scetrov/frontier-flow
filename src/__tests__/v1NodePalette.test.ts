import { describe, expect, it } from "vitest";
import { V1_EXAMPLE_FLOWS } from "../data/v1ExampleFlows";
import { V1_NODE_DEFINITIONS, isLegacyTurretGraph, isV1Graph } from "../data/v1NodeDefinitions";
import { isValidFlowConnection, getSocketColor } from "../utils/socketTypes";
import { createNamedFlowContract } from "../utils/contractStorage";
import { createPortableGraphDocument, parsePortableGraphDocument } from "../utils/graphDocument";
import { serializeGraphYaml } from "../utils/graphYaml";
import { createFlowNodeData, getNodeDefinition } from "../data/node-definitions";
import type { FlowNode } from "../types/nodes";

describe("v1 typed-socket node palette and legacy compatibility", () => {
  it("validates every edge in all seven Cycle 8 starter flows", () => {
    expect(V1_EXAMPLE_FLOWS).toHaveLength(7);

    for (const template of V1_EXAMPLE_FLOWS) {
      expect(isV1Graph(template.nodes)).toBe(true);
      expect(isLegacyTurretGraph(template.nodes)).toBe(false);

      for (const edge of template.edges) {
        const priorEdges = template.edges.filter((candidate) => candidate.id !== edge.id);
        const valid = isValidFlowConnection(
          {
            source: edge.source,
            target: edge.target,
            sourceHandle: edge.sourceHandle ?? null,
            targetHandle: edge.targetHandle ?? null,
          },
          template.nodes,
          priorEdges,
        );
        expect(valid, `Invalid edge ${edge.id} in ${template.id}`).toBe(true);
      }
    }
  });

  it("rejects incompatible socket connections (e.g. tribeList -> typeId)", () => {
    const template = V1_EXAMPLE_FLOWS[2];
    const invalid = isValidFlowConnection(
      {
        source: "own_tribes",
        sourceHandle: "tribes",
        target: "req_wd",
        targetHandle: "type_id",
      },
      template.nodes,
      template.edges,
    );

    expect(invalid).toBe(false);
  });

  it("maps every v1 socket type to one of the four Design System colours", () => {
    const allowed = new Set([
      "var(--socket-value)",
      "var(--socket-entity)",
      "var(--socket-signal)",
      "var(--socket-vector)",
      "var(--socket-any)",
    ]);

    for (const def of V1_NODE_DEFINITIONS) {
      for (const socket of def.sockets) {
        expect(allowed.has(getSocketColor(socket.type))).toBe(true);
      }
    }
  });

  it("round-trips all seven v1 flows through portable YAML without losing constant fields", () => {
    for (const template of V1_EXAMPLE_FLOWS) {
      const contract = createNamedFlowContract(template.name, template.nodes, template.edges, {
        description: template.description,
      });
      const doc = createPortableGraphDocument({
        contract,
        appVersion: "0.14.0-cycle8",
        source: { channel: "yaml-export" },
      });
      const { content: yaml } = serializeGraphYaml({ document: doc });
      const parsed = parsePortableGraphDocument({ rawContent: yaml, sourceLabel: `${template.id}.yaml` });

      expect(parsed.legacyReadOnly).toBeUndefined();
      expect(parsed.importedContract.nodes).toHaveLength(template.nodes.length);
      expect(parsed.importedContract.edges).toHaveLength(template.edges.length);
      expect(parsed.importedContract.nodes[0].data.fields).toEqual(template.nodes[0].data.fields);
    }
  });

  it("opens legacy v0 turret graphs in read-only mode instead of failing import", () => {
    const triggerDef = getNodeDefinition("enteredAttacked");
    const queueDef = getNodeDefinition("addToQueue");
    if (triggerDef === undefined || queueDef === undefined) {
      throw new Error("Missing legacy node definitions");
    }

    const legacyNodes: FlowNode[] = [
      { id: "n1", type: "enteredAttacked", position: { x: 0, y: 0 }, data: createFlowNodeData(triggerDef) },
      { id: "n2", type: "addToQueue", position: { x: 240, y: 0 }, data: createFlowNodeData(queueDef) },
    ];
    const legacyEdges = [{ id: "e1", source: "n1", sourceHandle: "priority", target: "n2", targetHandle: "priority_in" }];
    const legacyContract = createNamedFlowContract("Legacy Turret", legacyNodes, legacyEdges);
    const { content: yaml } = serializeGraphYaml({
      document: createPortableGraphDocument({
        contract: legacyContract,
        appVersion: "0.13.6",
        source: { channel: "yaml-export" },
      }),
    });

    const parsed = parsePortableGraphDocument({ rawContent: yaml, sourceLabel: "legacy.yaml" });
    expect(parsed.legacyReadOnly).toBe(true);
    expect(parsed.importedContract.legacyReadOnly).toBe(true);
    expect(parsed.legacyNotice).toContain("read-only");
    expect(parsed.importedContract.nodes).toHaveLength(2);
  });
});
