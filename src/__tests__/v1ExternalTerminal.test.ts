import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { V1_EXAMPLE_FLOWS, getV1ExampleFlow } from "../data/v1ExampleFlows";
import { emitV1FlowPlan } from "../compiler/v1Emitter";
import { createV1SuiClient, getV1WorldManifest } from "../data/v1WorldManifests";
import { createTerminalManifest, validateTerminalManifest } from "../terminal/manifest";
import { buildVisitorExecutionPtb } from "../terminal/visitorPtb";
import {
  TERMINAL_MANIFEST_PLACEHOLDER,
  serializeManifestForHtmlScript,
  stampStandaloneTerminalHtml,
} from "../terminal/htmlStamper";
import { buildWalrusTerminalRunnerUrl, createWalrusTerminalPublisher } from "../terminal/walrusTerminalPublisher";
import type { WalrusGraphClient } from "../utils/walrusGraphClient";

const SENDER = "0x0000000000000000000000000000000000000000000000000000000000001111";
const ENTITY = "0x00000000000000000000000000000000000000000000000000000000000000aa";
const SHIP = "0x00000000000000000000000000000000000000000000000000000000000000b1";
const SHIP_CAP = "0x00000000000000000000000000000000000000000000000000000000000000b2";
const CHAR = "0x00000000000000000000000000000000000000000000000000000000000000c1";
const KM = "0x00000000000000000000000000000000000000000000000000000000000000d1";
const COIN = "0x00000000000000000000000000000000000000000000000000000000000000e1";
const PKG = "0x000000000000000000000000000000000000000000000000000000000000beef";
const SHARED = "0x000000000000000000000000000000000000000000000000000000000000f001";

describe("hybrid external Walrus terminal (all 7 Cycle 8 flows)", () => {
  it("builds valid TerminalManifests and atomic visitor PTBs for all seven flows", async () => {
    const dev = getV1WorldManifest("testnet:dev");
    const client = createV1SuiClient(dev);

    for (const template of V1_EXAMPLE_FLOWS) {
      const plan = emitV1FlowPlan({
        nodes: template.nodes,
        edges: template.edges,
        moduleName: template.id.replace(/-/g, "_"),
        targetId: "testnet:dev",
      });
      const manifest = createTerminalManifest({
        plan,
        entityId: ENTITY,
        tenant: "stillness",
        stationName: "Outpost #14",
        publishedPackageId: plan.movePublishRequired ? PKG : null,
        sharedObjects: {
          BuybackVault: SHARED,
          QuotaLedger: SHARED,
          BountyVault: SHARED,
          BillboardLease: SHARED,
        },
      });

      const tx = buildVisitorExecutionPtb(manifest, {
        senderAddress: SENDER,
        paymentCoinId: COIN,
        dockedShipId: SHIP,
        dockedShipCapId: SHIP_CAP,
        characterId: CHAR,
        killmailId: KM,
        quantity: 5,
        maxCoinPaidRaw: 80_000_000_000n,
        billboardName: "Alpha Hub",
        billboardDescription: "Open 24/7",
        billboardUrl: "https://alpha-hub.wal.app",
        powerModuleId: 81,
        powerDesiredOnline: false,
      });

      const raw = await tx.toJSON({ client });
      const parsed = JSON.parse(raw) as { commands: unknown[] };
      expect(parsed.commands.length, `Expected visitor PTB commands for ${template.id}`).toBeGreaterThan(2);
    }
  });

  it("rejects malformed TerminalManifest JSON fail-closed", () => {
    expect(validateTerminalManifest(null).valid).toBe(false);
    expect(
      validateTerminalManifest({
        schemaVersion: 1,
        kind: "frontier-flow-terminal",
        flowKind: "unknown-flow",
        target: { rpcUrl: "http://evil.example", chainId: "x", packages: {} },
        deployment: { entityId: "not-hex", moduleName: "Bad Module!", movePublishRequired: true, packageId: null, requirements: [], sink: null },
        display: { title: "" },
      }).valid,
    ).toBe(false);
  });

  it("stamps the pre-built terminal-template.html cleanly with XSS-safe JSON escaping and zero Node builtins", () => {
    const templateHtml = readFileSync(resolve(process.cwd(), "public", "terminal-template.html"), "utf8");
    expect(templateHtml).toContain(TERMINAL_MANIFEST_PLACEHOLDER);
    expect(templateHtml).not.toContain("fileURLToPath");

    const billboard = getV1ExampleFlow("rentable-billboard");
    if (billboard === undefined) throw new Error("Missing billboard template");
    const plan = emitV1FlowPlan({ nodes: billboard.nodes, edges: billboard.edges, targetId: "testnet:dev" });
    const manifest = createTerminalManifest({
      plan,
      entityId: ENTITY,
      tenant: "stillness",
      stationName: "</script><img src=x onerror=alert(1)>",
      publishedPackageId: PKG,
      sharedObjects: { BillboardLease: SHARED },
    });

    const escaped = serializeManifestForHtmlScript(manifest);
    expect(escaped).not.toContain("</script>");
    expect(escaped).toContain("\\u003c/script\\u003e");

    const stamped = stampStandaloneTerminalHtml(templateHtml, manifest);
    expect(stamped).not.toContain(TERMINAL_MANIFEST_PLACEHOLDER);
    expect(stamped).not.toContain("<img src=x");
  });

  it("publishes and reads TerminalManifest blobs via the Walrus client adapter", async () => {
    const stored = new Map<string, string>();
    const mockWalrusClient: WalrusGraphClient = {
      createPublishFlow: vi.fn((content: string) => {
        stored.set("blob-test-123456", content);
        return {} as ReturnType<WalrusGraphClient["createPublishFlow"]>;
      }),
      readGraphYaml: vi.fn((blobId: string) => Promise.resolve(stored.get(blobId) ?? "")),
    };

    const publisher = createWalrusTerminalPublisher(mockWalrusClient);
    const bounty = getV1ExampleFlow("killmail-bounty");
    if (bounty === undefined) throw new Error("Missing bounty template");
    const plan = emitV1FlowPlan({ nodes: bounty.nodes, edges: bounty.edges, targetId: "testnet:dev" });
    const manifest = createTerminalManifest({
      plan,
      entityId: ENTITY,
      tenant: "stillness",
      publishedPackageId: PKG,
      sharedObjects: { BountyVault: SHARED },
    });

    publisher.createPublishManifestFlow(manifest);
    const restored = await publisher.readManifestBlob("blob-test-123456");
    expect(restored.flowKind).toBe("killmail-bounty");

    const runnerUrl = buildWalrusTerminalRunnerUrl("https://runner.wal.app/", "blob-test-123456");
    expect(runnerUrl).toBe("https://runner.wal.app/terminal-template.html#walrus=blob-test-123456");
    expect(() => buildWalrusTerminalRunnerUrl("http://insecure.example", "blob-test-123456")).toThrow(/https:\/\//i);
  });
});
