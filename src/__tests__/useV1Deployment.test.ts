import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Transaction } from "@mysten/sui/transactions";
import { toBase64 } from "@mysten/sui/utils";
import { getV1ExampleFlow } from "../data/v1ExampleFlows";
import { useV1Deployment, type V1WalletSessionLike } from "../hooks/useV1Deployment";
import type { V1EntityInspectionResult } from "../deployment/v1EntityInspector";
import type { V1CompilePackageResult } from "../compiler/v1MoveCompiler";

const TEST_OWNER = "0x000000000000000000000000000000000000000000000000000000000000cafe";
const TEST_ENTITY = "0x00000000000000000000000000000000000000000000000000000000000000aa";
const TEST_CAP = "0x00000000000000000000000000000000000000000000000000000000000000bb";
const PUBLISHED_PKG = "0x000000000000000000000000000000000000000000000000000000000000beef";

function createWalletSession(builtBytes: Uint8Array): V1WalletSessionLike {
  return {
    account: { address: TEST_OWNER, chains: ["sui:testnet"] },
    isConnected: true,
    kit: {
      signTransaction: vi.fn(() => Promise.resolve({
        bytes: toBase64(builtBytes),
        signature: "mock-sig",
      })),
    },
  };
}

function createInspection(overrides: Partial<V1EntityInspectionResult> = {}): V1EntityInspectionResult {
  return {
    entityId: TEST_ENTITY,
    custody: { kind: "wallet", accessCapId: TEST_CAP },
    adminActionNames: [],
    ownerActionNames: [],
    dockedEntityIds: [],
    hasMetadataComponent: true,
    ...overrides,
  };
}

describe("useV1Deployment", () => {
  it("orchestrates pre-flight inspection, Step 1 Move publish, and Step 2 setup PTB for Flow #1", async () => {
    const vending = getV1ExampleFlow("vending-buyback");
    if (vending === undefined) throw new Error("Missing vending-buyback template");

    const builtBytes = new Uint8Array([1, 2, 3, 4]);
    const buildSpy = vi.spyOn(Transaction.prototype, "build").mockResolvedValue(builtBytes);
    const toJsonSpy = vi.spyOn(Transaction.prototype, "toJSON").mockResolvedValue('{"commands":[]}');

    const compilePackage = vi.fn((): Promise<V1CompilePackageResult> => Promise.resolve({
      ok: true,
      modules: [new Uint8Array([0xa1, 0x1c, 0xeb, 0x0b])],
      modulesBase64: ["oRzrCw=="],
      dependencies: ["0x1", "0x2"],
      digest: [1, 2, 3],
      targetId: "testnet:dev",
      sourceVersionTag: "v1.1.26",
      coinType: "0x2::sui::SUI",
    }));
    const inspectEntity = vi.fn(() => Promise.resolve(createInspection()));
    const executeSigned = vi.fn()
      .mockResolvedValueOnce({ digest: "digest-step-1", packageId: PUBLISHED_PKG })
      .mockResolvedValueOnce({ digest: "digest-step-2" });

    try {
      const walletSession = createWalletSession(builtBytes);
      const { result } = renderHook(() => useV1Deployment({
        nodes: vending.nodes,
        edges: vending.edges,
        walletSession,
        compilePackage,
        inspectEntity,
        executeSigned,
      }));

      expect(result.current.canPublishMove).toBe(true);
      expect(result.current.canExecuteSetup).toBe(false);

      await act(async () => {
        await result.current.inspectCreation();
      });
      expect(result.current.preconditions?.ok).toBe(true);

      await act(async () => {
        const pkgId = await result.current.publishMovePackage();
        expect(pkgId).toBe(PUBLISHED_PKG);
      });
      expect(result.current.step1Status).toBe("succeeded");
      expect(result.current.publishedPackageId).toBe(PUBLISHED_PKG);
      expect(result.current.publishDigest).toBe("digest-step-1");
      expect(result.current.canExecuteSetup).toBe(true);

      await act(async () => {
        const digest = await result.current.executeSetupPtb();
        expect(digest).toBe("digest-step-2");
      });
      expect(result.current.step2Status).toBe("succeeded");
      expect(result.current.setupDigest).toBe("digest-step-2");
      expect(executeSigned).toHaveBeenCalledTimes(2);
    } finally {
      buildSpy.mockRestore();
      toJsonSpy.mockRestore();
    }
  });

  it("skips Step 1 automatically for Flow #5 Zero-Move fast path and blocks on AdminActionsKey collision", async () => {
    const kit = getV1ExampleFlow("kit-bundler");
    if (kit === undefined) throw new Error("Missing kit-bundler template");

    const builtBytes = new Uint8Array([9, 8, 7]);
    const sinkNode = kit.nodes.find((node) => node.type === "exposeActionSink");
    const kitActionName = typeof sinkNode?.data.fields?.actionName === "string"
      ? sinkNode.data.fields.actionName
      : "craft_combat_kit";
    const inspectEntity = vi.fn()
      .mockResolvedValueOnce(createInspection({ adminActionNames: [kitActionName] }))
      .mockResolvedValueOnce(createInspection());

    const { result } = renderHook(() => useV1Deployment({
      nodes: kit.nodes,
      edges: kit.edges,
      walletSession: createWalletSession(builtBytes),
      inspectEntity,
    }));

    expect(result.current.step1Status).toBe("skipped-zero-move");
    expect(result.current.canPublishMove).toBe(false);

    await act(async () => {
      await result.current.inspectCreation();
    });
    expect(result.current.preconditions?.ok).toBe(false);
    expect(result.current.canExecuteSetup).toBe(false);

    await act(async () => {
      await result.current.inspectCreation();
    });
    expect(result.current.preconditions?.ok).toBe(true);
    expect(result.current.canExecuteSetup).toBe(true);
  });

  it("gates deployment fail-closed when placeholder-only testnet:stillness is selected", () => {
    const billboard = getV1ExampleFlow("rentable-billboard");
    if (billboard === undefined) throw new Error("Missing rentable-billboard template");

    const { result } = renderHook(() => useV1Deployment({
      nodes: billboard.nodes,
      edges: billboard.edges,
      initialTargetId: "testnet:stillness",
      walletSession: createWalletSession(new Uint8Array([1])),
    }));

    expect(result.current.manifestBundle.deployed).toBe(false);
    expect(result.current.canPublishMove).toBe(false);
    expect(result.current.canExecuteSetup).toBe(false);
  });
});
