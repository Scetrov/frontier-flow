import { useCallback, useMemo, useState } from "react";
import { Transaction } from "@mysten/sui/transactions";
import { toBase64 } from "@mysten/sui/utils";
import { compileV1MovePackage } from "../compiler/v1MoveCompiler";
import { emitV1FlowPlan, type V1EmittedFlowPlan } from "../compiler/v1Emitter";
import {
  createV1SuiClient,
  getV1WorldManifest,
  type V1WorldManifestBundle,
  type V1WorldTargetId,
} from "../data/v1WorldManifests";
import {
  checkV1SetupPreconditions,
  inspectV1Entity,
  type V1EntityInspectionResult,
  type V1SetupPreconditionResult,
} from "../deployment/v1EntityInspector";
import { buildV1MetadataUrlPtb, buildV1OwnerSetupPtb } from "../deployment/v1SetupPtb";
import type { FlowEdge, FlowNode } from "../types/nodes";
import { executeSignedGrpcTransaction } from "../utils/suiTransactionExecution";
import type { FrontierDAppKit } from "../utils/suiWalletKit";

export interface V1WalletSessionLike {
  readonly account: { readonly address: string; readonly chains: readonly string[] } | null;
  readonly isConnected: boolean;
  readonly kit: Pick<FrontierDAppKit, "signTransaction">;
}

export type V1StepStatus = "idle" | "skipped-zero-move" | "compiling" | "signing" | "succeeded" | "error";

export interface UseV1DeploymentOptions {
  readonly nodes: readonly FlowNode[];
  readonly edges: readonly FlowEdge[];
  readonly initialTargetId?: V1WorldTargetId;
  readonly walletSession: V1WalletSessionLike | null;
  readonly compilePackage?: typeof compileV1MovePackage;
  readonly inspectEntity?: typeof inspectV1Entity;
  readonly executeSigned?: typeof executeSignedGrpcTransaction;
}

export interface V1DeploymentController {
  readonly targetId: V1WorldTargetId;
  readonly setTargetId: (targetId: V1WorldTargetId) => void;
  readonly manifestBundle: V1WorldManifestBundle;
  readonly plan: V1EmittedFlowPlan;
  readonly entityId: string;
  readonly setEntityId: (value: string) => void;
  readonly characterId: string;
  readonly setCharacterId: (value: string) => void;
  readonly characterCapId: string;
  readonly setCharacterCapId: (value: string) => void;
  readonly publishedPackageId: string;
  readonly setPublishedPackageId: (value: string) => void;
  readonly inspection: V1EntityInspectionResult | null;
  readonly preconditions: V1SetupPreconditionResult | null;
  readonly isInspecting: boolean;
  readonly step1Status: V1StepStatus;
  readonly step2Status: Exclude<V1StepStatus, "skipped-zero-move" | "compiling">;
  readonly publishDigest: string | null;
  readonly setupDigest: string | null;
  readonly metadataDigest: string | null;
  readonly statusMessage: string | null;
  readonly errorMessage: string | null;
  readonly canPublishMove: boolean;
  readonly canExecuteSetup: boolean;
  readonly inspectCreation: () => Promise<V1EntityInspectionResult | null>;
  readonly publishMovePackage: () => Promise<string | null>;
  readonly executeSetupPtb: () => Promise<string | null>;
  readonly linkMetadataUrl: (input: {
    readonly name: string;
    readonly description: string;
    readonly url: string;
    readonly metadataActionName?: string;
  }) => Promise<string | null>;
}

const DEFAULT_ENTITY_ID = "0x00000000000000000000000000000000000000000000000000000000000000aa";
const VALID_OBJECT_ID = /^0x[0-9a-f]{1,64}$/i;

function resolveWalletNetwork(bundle: V1WorldManifestBundle): "localnet" | "testnet" {
  return bundle.env === "local" ? "localnet" : "testnet";
}

async function signAndExecuteV1Transaction(input: {
  readonly bundle: V1WorldManifestBundle;
  readonly transaction: Transaction;
  readonly walletSession: V1WalletSessionLike;
  readonly executeSigned: typeof executeSignedGrpcTransaction;
}) {
  const account = input.walletSession.account;
  if (!input.walletSession.isConnected || account === null) {
    throw new Error("Connect a Sui wallet before signing v1 transactions.");
  }

  const network = resolveWalletNetwork(input.bundle);
  if (!account.chains.includes(`sui:${network}`)) {
    throw new Error(`Connected wallet account does not support sui:${network}.`);
  }

  const client = createV1SuiClient(input.bundle);
  input.transaction.setSenderIfNotSet(account.address);

  const builtBytes = await input.transaction.build({ client });
  const txJson = await input.transaction.toJSON({ client });
  const signed = await input.walletSession.kit.signTransaction({
    transaction: txJson,
    account: account as Parameters<FrontierDAppKit["signTransaction"]>[0]["account"],
    network,
  });

  if (signed.bytes !== toBase64(builtBytes)) {
    throw new Error("The wallet modified the reviewed v1 transaction payload. Submission aborted.");
  }

  return input.executeSigned(
    client,
    signed.bytes,
    signed.signature,
  );
}

/**
 * Orchestrates the Cycle 8 World Contracts v1 two-step owner deployment flow:
 * Pre-flight Creation inspection -> Step 1: Publish Move 2024 package (skipped
 * for Flow #5 Zero-Move fast path) -> Step 2: Sign owner setup PTB -> optional
 * `metadata::Metadata.url` linking.
 */
export function useV1Deployment(options: UseV1DeploymentOptions): V1DeploymentController {
  const {
    nodes,
    edges,
    initialTargetId = "testnet:dev",
    walletSession,
    compilePackage = compileV1MovePackage,
    inspectEntity = inspectV1Entity,
    executeSigned = executeSignedGrpcTransaction,
  } = options;

  const [targetId, setTargetIdState] = useState<V1WorldTargetId>(initialTargetId);
  const [entityId, setEntityId] = useState(DEFAULT_ENTITY_ID);
  const [characterId, setCharacterId] = useState("");
  const [characterCapId, setCharacterCapId] = useState("");
  const [publishedPackageId, setPublishedPackageId] = useState("");
  const [inspection, setInspection] = useState<V1EntityInspectionResult | null>(null);
  const [isInspecting, setIsInspecting] = useState(false);
  const [step1StatusState, setStep1StatusState] = useState<V1StepStatus>("idle");
  const [step2Status, setStep2Status] = useState<Exclude<V1StepStatus, "skipped-zero-move" | "compiling">>("idle");
  const [publishDigest, setPublishDigest] = useState<string | null>(null);
  const [setupDigest, setSetupDigest] = useState<string | null>(null);
  const [metadataDigest, setMetadataDigest] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const manifestBundle = getV1WorldManifest(targetId);
  const plan = useMemo(() => emitV1FlowPlan({ nodes, edges, targetId }), [nodes, edges, targetId]);
  const preconditions = useMemo(
    () => (inspection === null ? null : checkV1SetupPreconditions(plan, inspection)),
    [inspection, plan],
  );
  const step1Status: V1StepStatus = !plan.movePublishRequired ? "skipped-zero-move" : step1StatusState;
  const walletReady = walletSession !== null && walletSession.isConnected && walletSession.account !== null;

  const setTargetId = useCallback((nextTargetId: V1WorldTargetId) => {
    setTargetIdState(nextTargetId);
    setInspection(null);
    setStep1StatusState("idle");
    setStep2Status("idle");
    setPublishDigest(null);
    setSetupDigest(null);
    setMetadataDigest(null);
    setErrorMessage(null);
    setStatusMessage(null);
  }, []);

  const canPublishMove = manifestBundle.deployed && plan.ok && plan.movePublishRequired && walletReady;
  const canExecuteSetup =
    manifestBundle.deployed
    && plan.ok
    && walletReady
    && preconditions?.ok === true
    && (!plan.movePublishRequired || VALID_OBJECT_ID.test(publishedPackageId.trim()));

  const inspectCreation = useCallback(async (): Promise<V1EntityInspectionResult | null> => {
    setErrorMessage(null);
    if (!manifestBundle.deployed) {
      setErrorMessage(manifestBundle.undeployedReason ?? `Target "${targetId}" is not deployed.`);
      return null;
    }
    if (!VALID_OBJECT_ID.test(entityId.trim())) {
      setErrorMessage("Enter a valid Creation Entity ID (0x...) before inspecting.");
      return null;
    }

    const ownerAddress = walletSession?.account?.address ?? "0x0";
    const knownCharacter = VALID_OBJECT_ID.test(characterId.trim()) && VALID_OBJECT_ID.test(characterCapId.trim())
      ? { characterId: characterId.trim(), characterCapId: characterCapId.trim() }
      : undefined;

    setIsInspecting(true);
    setStatusMessage(`Inspecting Creation ${entityId.trim()} on ${manifestBundle.label}...`);
    try {
      const client = createV1SuiClient(manifestBundle);
      const result = await inspectEntity(client, entityId.trim(), ownerAddress, knownCharacter);
      setInspection(result);
      const checked = checkV1SetupPreconditions(plan, result);
      if (!checked.ok) {
        setErrorMessage(checked.blockers[0] ?? "Pre-flight checks failed.");
        setStatusMessage(null);
      } else {
        setStatusMessage(
          `Creation ready (${result.custody.kind === "character-parked" ? "AccessCap parked on Character — PTB will borrow & return" : "AccessCap in wallet"}).`,
        );
      }
      return result;
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : String(error));
      setStatusMessage(null);
      return null;
    } finally {
      setIsInspecting(false);
    }
  }, [characterCapId, characterId, entityId, inspectEntity, manifestBundle, plan, targetId, walletSession]);

  const publishMovePackage = useCallback(async (): Promise<string | null> => {
    setErrorMessage(null);
    if (!manifestBundle.deployed) {
      setErrorMessage(manifestBundle.undeployedReason ?? `Target "${targetId}" is not deployed.`);
      return null;
    }
    if (!plan.ok) {
      setErrorMessage(plan.diagnostics[0]?.message ?? "Flow graph has validation errors.");
      return null;
    }
    if (!plan.movePublishRequired) {
      setStatusMessage("Step 1 skipped: Zero-Move fast path requires no Move publish.");
      return null;
    }
    if (walletSession === null || !walletSession.isConnected || walletSession.account === null) {
      setErrorMessage("Connect a Sui wallet before publishing the Move 2024 package.");
      return null;
    }

    try {
      setStep1StatusState("compiling");
      setStatusMessage(`Compiling Move 2024 package "${plan.moduleName}" against ${manifestBundle.label}...`);
      const compiled = await compilePackage({
        packageName: plan.moduleName,
        moduleFileName: `${plan.moduleName}.move`,
        moveSource: plan.moveSource,
        targetId,
        dependencies: plan.dependencies,
      });

      if (!compiled.ok) {
        setStep1StatusState("error");
        setErrorMessage(compiled.error);
        setStatusMessage(null);
        return null;
      }

      setStep1StatusState("signing");
      setStatusMessage("Approve the Move package publish transaction in your Sui wallet...");

      const tx = new Transaction();
      const [upgradeCap] = tx.publish({
        modules: compiled.modules.map((mod) => Array.from(mod)),
        dependencies: [...compiled.dependencies],
      });
      tx.transferObjects([upgradeCap], walletSession.account.address);

      const execution = await signAndExecuteV1Transaction({
        bundle: manifestBundle,
        transaction: tx,
        walletSession,
        executeSigned,
      });

      if (execution.packageId === undefined || execution.packageId.length === 0) {
        throw new Error(`Publish transaction ${execution.digest} succeeded but no package ID was extracted.`);
      }

      setPublishedPackageId(execution.packageId);
      setPublishDigest(execution.digest);
      setStep1StatusState("succeeded");
      setStatusMessage(`Step 1 complete: published ${execution.packageId} (digest ${execution.digest}).`);
      return execution.packageId;
    } catch (error) {
      setStep1StatusState("error");
      setErrorMessage(error instanceof Error ? error.message : String(error));
      setStatusMessage(null);
      return null;
    }
  }, [compilePackage, executeSigned, manifestBundle, plan, targetId, walletSession]);

  const executeSetupPtb = useCallback(async (): Promise<string | null> => {
    setErrorMessage(null);
    if (!manifestBundle.deployed) {
      setErrorMessage(manifestBundle.undeployedReason ?? `Target "${targetId}" is not deployed.`);
      return null;
    }
    if (walletSession === null || !walletSession.isConnected || walletSession.account === null) {
      setErrorMessage("Connect a Sui wallet before signing the owner setup PTB.");
      return null;
    }
    if (inspection === null || inspection.custody.kind === "missing") {
      setErrorMessage("Inspect the Creation first so AccessCap custody and AdminActionsKey checks pass.");
      return null;
    }
    const checked = checkV1SetupPreconditions(plan, inspection);
    if (!checked.ok) {
      setErrorMessage(checked.blockers.join(" "));
      return null;
    }

    try {
      setStep2Status("signing");
      setStatusMessage("Approve the owner setup PTB (enable_action / set_rule) in your Sui wallet...");
      const tx = buildV1OwnerSetupPtb({
        plan,
        entityId: entityId.trim(),
        custody: inspection.custody,
        publishedPackageId: plan.movePublishRequired ? publishedPackageId.trim() : undefined,
      });

      const execution = await signAndExecuteV1Transaction({
        bundle: manifestBundle,
        transaction: tx,
        walletSession,
        executeSigned,
      });

      setSetupDigest(execution.digest);
      setStep2Status("succeeded");
      setStatusMessage(`Step 2 complete: owner setup PTB confirmed (digest ${execution.digest}).`);
      return execution.digest;
    } catch (error) {
      setStep2Status("error");
      setErrorMessage(error instanceof Error ? error.message : String(error));
      setStatusMessage(null);
      return null;
    }
  }, [entityId, executeSigned, inspection, manifestBundle, plan, publishedPackageId, targetId, walletSession]);

  const linkMetadataUrl = useCallback(async (input: {
    readonly name: string;
    readonly description: string;
    readonly url: string;
    readonly metadataActionName?: string;
  }): Promise<string | null> => {
    setErrorMessage(null);
    if (!manifestBundle.deployed) {
      setErrorMessage(manifestBundle.undeployedReason ?? `Target "${targetId}" is not deployed.`);
      return null;
    }
    if (walletSession === null || !walletSession.isConnected || walletSession.account === null) {
      setErrorMessage("Connect a Sui wallet before updating Creation metadata.url.");
      return null;
    }
    if (inspection === null || inspection.custody.kind === "missing") {
      setErrorMessage("Inspect the Creation first before updating metadata.url.");
      return null;
    }

    try {
      setStatusMessage("Approve the metadata::edit transaction to link the terminal URL...");
      const tx = buildV1MetadataUrlPtb({
        targetId,
        entityId: entityId.trim(),
        metadataActionName: input.metadataActionName ?? "edit_metadata",
        name: input.name,
        description: input.description,
        url: input.url,
        custody: inspection.custody,
      });

      const execution = await signAndExecuteV1Transaction({
        bundle: manifestBundle,
        transaction: tx,
        walletSession,
        executeSigned,
      });

      setMetadataDigest(execution.digest);
      setStatusMessage(`Linked terminal URL on-chain (digest ${execution.digest}).`);
      return execution.digest;
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : String(error));
      setStatusMessage(null);
      return null;
    }
  }, [entityId, executeSigned, inspection, manifestBundle, targetId, walletSession]);

  return {
    targetId,
    setTargetId,
    manifestBundle,
    plan,
    entityId,
    setEntityId,
    characterId,
    setCharacterId,
    characterCapId,
    setCharacterCapId,
    publishedPackageId,
    setPublishedPackageId,
    inspection,
    preconditions,
    isInspecting,
    step1Status,
    step2Status,
    publishDigest,
    setupDigest,
    metadataDigest,
    statusMessage,
    errorMessage,
    canPublishMove,
    canExecuteSetup,
    inspectCreation,
    publishMovePackage,
    executeSetupPtb,
    linkMetadataUrl,
  };
}
