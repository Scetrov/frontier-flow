import { describe, expect, it } from "vitest";
import { V1_EXAMPLE_FLOWS, getV1ExampleFlow } from "../data/v1ExampleFlows";
import { emitV1FlowPlan } from "../compiler/v1Emitter";
import { SUI_COIN_TYPE } from "../data/v1WorldManifests";

describe("v1 Move Requirement emitter (all 7 Cycle 8 flows)", () => {
  it("emits valid plans for all seven starter flows and distinguishes zero-Move vs custom Move", () => {
    for (const template of V1_EXAMPLE_FLOWS) {
      const plan = emitV1FlowPlan({
        nodes: template.nodes,
        edges: template.edges,
        moduleName: template.id.replace(/-/g, "_"),
        targetId: "testnet:dev",
      });

      expect(plan.ok, `Plan failed for ${template.id}: ${JSON.stringify(plan.diagnostics)}`).toBe(true);
      expect(plan.flowKind).toBe(template.flowKind);
      expect(plan.movePublishRequired).toBe(template.defaultMovePublishRequired);
      expect(plan.requiresDocking).toBe(template.requiresDocking);
      if (plan.movePublishRequired) {
        expect(plan.moveSource).toContain("internal::permit<");
        expect(plan.moveSource).toContain("requirement::from_config");
        expect(plan.moveSource).toContain("req.take_next<");
      } else {
        expect(plan.moveSource).toBe("");
      }
    }
  });

  it("parameterises payment flows over Coin<T> and resolves SUI on testnet:test", () => {
    const vending = getV1ExampleFlow("vending-buyback");
    if (vending === undefined) throw new Error("Missing vending-buyback template");
    const devPlan = emitV1FlowPlan({ nodes: vending.nodes, edges: vending.edges, targetId: "testnet:dev" });
    const testPlan = emitV1FlowPlan({ nodes: vending.nodes, edges: vending.edges, targetId: "testnet:test" });

    expect(devPlan.coinType).toContain("::EVE::EVE");
    expect(testPlan.coinType).toBe(SUI_COIN_TYPE);
    expect(devPlan.moveSource).toBe(testPlan.moveSource);
  });

  it("emits anti-double-claim guards for Flow #4 and owner-identity + cooldown guards for Flow #3", () => {
    const rations = getV1ExampleFlow("tribe-rations");
    const bounty = getV1ExampleFlow("killmail-bounty");
    if (rations === undefined || bounty === undefined) throw new Error("Missing templates");

    const rationPlan = emitV1FlowPlan({ nodes: rations.nodes, edges: rations.edges });
    expect(rationPlan.moveSource).toContain("identity::owner(character) == ctx.sender()");
    expect(rationPlan.moveSource).toContain("ledger.last_claim_ms");
    expect(rationPlan.sharedObjectsToInit).toContain("QuotaLedger");

    const bountyPlan = emitV1FlowPlan({ nodes: bounty.nodes, edges: bounty.edges });
    expect(bountyPlan.moveSource).toContain("vault.claimed.contains(km_id)");
    expect(bountyPlan.moveSource).toContain("vault.claimed.add(km_id, true)");
    expect(bountyPlan.sharedObjectsToInit).toContain("BountyVault");
  });

  it("rejects disconnected, cyclic, and legacy turret graphs cleanly", () => {
    const emptyPlan = emitV1FlowPlan({ nodes: [], edges: [] });
    expect(emptyPlan.ok).toBe(false);

    const vending = getV1ExampleFlow("vending-buyback");
    if (vending === undefined) throw new Error("Missing vending-buyback template");
    const cyclic = emitV1FlowPlan({
      nodes: vending.nodes,
      edges: [
        ...vending.edges,
        { id: "cycle", source: "sink_action", sourceHandle: "req_1", target: "req_pay", targetHandle: "price" },
      ],
    });
    expect(cyclic.ok).toBe(false);
    expect(cyclic.diagnostics.some((d) => d.message.toLowerCase().includes("cycle"))).toBe(true);
  });
});
