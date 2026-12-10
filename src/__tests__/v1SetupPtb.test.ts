import { describe, expect, it } from "vitest";
import { V1_EXAMPLE_FLOWS, getV1ExampleFlow } from "../data/v1ExampleFlows";
import { emitV1FlowPlan } from "../compiler/v1Emitter";
import { createV1SuiClient, getV1WorldManifest } from "../data/v1WorldManifests";
import { checkV1SetupPreconditions, type V1EntityInspectionResult } from "../deployment/v1EntityInspector";
import { buildV1MetadataUrlPtb, buildV1OwnerSetupPtb } from "../deployment/v1SetupPtb";

const ENTITY_ID = "0x00000000000000000000000000000000000000000000000000000000000000aa";
const CAP_ID = "0x00000000000000000000000000000000000000000000000000000000000000bb";
const CHAR_ID = "0x00000000000000000000000000000000000000000000000000000000000000cc";
const CHAR_CAP_ID = "0x00000000000000000000000000000000000000000000000000000000000000dd";
const PKG_ID = "0x000000000000000000000000000000000000000000000000000000000000beef";

describe("v1 owner setup PTBs and entity preconditions", () => {
  it("builds valid owner setup PTBs for all seven Cycle 8 flows", async () => {
    const dev = getV1WorldManifest("testnet:dev");
    const client = createV1SuiClient(dev);

    for (const template of V1_EXAMPLE_FLOWS) {
      const plan = emitV1FlowPlan({
        nodes: template.nodes,
        edges: template.edges,
        moduleName: template.id.replace(/-/g, "_"),
        targetId: "testnet:dev",
      });
      const tx = buildV1OwnerSetupPtb({
        plan,
        entityId: ENTITY_ID,
        custody: { kind: "wallet", accessCapId: CAP_ID },
        publishedPackageId: plan.movePublishRequired ? PKG_ID : undefined,
      });
      const serialized = JSON.parse(await tx.toJSON({ client })) as { commands: unknown[] };
      expect(serialized.commands.length, `Expected PTB commands for ${template.id}`).toBeGreaterThan(2);
    }
  });

  it("wraps parked AccessCap setup in borrow_access and return_access", async () => {
    const dev = getV1WorldManifest("testnet:dev");
    const client = createV1SuiClient(dev);
    const vending = getV1ExampleFlow("vending-buyback");
    if (vending === undefined) throw new Error("Missing vending-buyback template");
    const plan = emitV1FlowPlan({ nodes: vending.nodes, edges: vending.edges, targetId: "testnet:dev" });

    const tx = buildV1OwnerSetupPtb({
      plan,
      entityId: ENTITY_ID,
      custody: {
        kind: "character-parked",
        accessCapId: CAP_ID,
        accessCapVersion: "42",
        accessCapDigest: "11111111111111111111111111111111",
        characterId: CHAR_ID,
        characterCapId: CHAR_CAP_ID,
      },
      publishedPackageId: PKG_ID,
    });

    const raw = await tx.toJSON({ client });
    expect(raw).toContain("borrow_access");
    expect(raw).toContain("return_access");
    expect(raw).toContain("enable_action");
    expect(raw).toContain("set_rule");
  });

  it("blocks setup when an owner action collides with an AdminActionsKey entry", () => {
    const vending = getV1ExampleFlow("vending-buyback");
    if (vending === undefined) throw new Error("Missing vending-buyback template");
    const plan = emitV1FlowPlan({ nodes: vending.nodes, edges: vending.edges, targetId: "testnet:dev" });
    const inspection: V1EntityInspectionResult = {
      entityId: ENTITY_ID,
      custody: { kind: "wallet", accessCapId: CAP_ID },
      adminActionNames: ["buy_plates", "withdraw"],
      ownerActionNames: [],
      dockedEntityIds: [],
      hasMetadataComponent: true,
    };

    const result = checkV1SetupPreconditions(plan, inspection);
    expect(result.ok).toBe(false);
    expect(result.blockers[0]).toContain("shadowed");
  });

  it("builds a metadata::edit PTB linking an https:// Walrus terminal URL and rejects non-https URLs", async () => {
    const dev = getV1WorldManifest("testnet:dev");
    const client = createV1SuiClient(dev);

    const tx = buildV1MetadataUrlPtb({
      targetId: "testnet:dev",
      entityId: ENTITY_ID,
      metadataActionName: "edit_metadata",
      name: "Outpost #14",
      description: "Automated Market",
      url: "https://outpost-market.wal.app",
      custody: { kind: "wallet", accessCapId: CAP_ID },
    });
    const raw = await tx.toJSON({ client });
    expect(raw).toContain('"module": "metadata"');
    expect(raw).toContain('"function": "edit"');
    expect(raw).toContain('"function": "verify_owner"');

    expect(() =>
      buildV1MetadataUrlPtb({
        targetId: "testnet:dev",
        entityId: ENTITY_ID,
        metadataActionName: "edit_metadata",
        name: "Outpost #14",
        description: "Automated Market",
        url: "javascript:alert(1)",
        custody: { kind: "wallet", accessCapId: CAP_ID },
      }),
    ).toThrow(/https:\/\//i);
  });
});
