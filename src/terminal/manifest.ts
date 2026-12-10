import type { V1EmittedFlowPlan, V1RequirementSpec, V1SinkPlan } from "../compiler/v1Emitter";
import type { V1FlowKind } from "../data/v1ExampleFlows";
import {
  getV1WorldManifest,
  type V1PackageName,
  type V1PublishedPackageRecord,
  type V1SharedObjectRecord,
  type V1WorldEnv,
  type V1WorldManifestBundle,
  type V1WorldTargetId,
} from "../data/v1WorldManifests";

export interface TerminalManifest {
  readonly schemaVersion: 1;
  readonly kind: "frontier-flow-terminal";
  readonly generatedAt: string;
  readonly flowKind: V1FlowKind;
  readonly requiresDocking: boolean;
  readonly target: {
    readonly targetId: V1WorldTargetId;
    readonly env: V1WorldEnv;
    readonly chainId: string;
    readonly rpcUrl: string;
    readonly packages: Partial<Record<V1PackageName, V1PublishedPackageRecord>>;
    readonly sharedObjects: Readonly<Record<string, V1SharedObjectRecord>>;
  };
  readonly deployment: {
    readonly entityId: string;
    readonly tenant: string;
    readonly coinType: string;
    readonly movePublishRequired: boolean;
    readonly packageId: string | null;
    readonly moduleName: string;
    readonly sharedObjects: Readonly<Partial<Record<"BuybackVault" | "QuotaLedger" | "BountyVault" | "BillboardLease", string>>>;
    readonly sink: V1SinkPlan;
    readonly requirements: readonly V1RequirementSpec[];
  };
  readonly display: {
    readonly title: string;
    readonly summary: string;
    readonly stationName: string;
  };
}

export interface CreateTerminalManifestRequest {
  readonly plan: V1EmittedFlowPlan;
  readonly entityId: string;
  readonly tenant: string;
  readonly stationName?: string;
  readonly summary?: string;
  readonly publishedPackageId?: string | null;
  readonly sharedObjects?: Readonly<Partial<Record<"BuybackVault" | "QuotaLedger" | "BountyVault" | "BillboardLease", string>>>;
  readonly manifestOverride?: V1WorldManifestBundle;
}

export interface TerminalManifestValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
  readonly manifest: TerminalManifest | null;
}

const VALID_OBJECT_ID = /^0x[0-9a-fA-F]{1,64}$/;
const VALID_MOVE_IDENT = /^[a-z][a-z0-9_]*$/;
const VALID_HTTPS_OR_LOCAL_RPC = /^(https:\/\/[^\s]+|http:\/\/127\.0\.0\.1(?::\d+)?(?:\/[^\s]*)?)$/i;
const VALID_FLOW_KINDS = new Set<V1FlowKind>([
  "vending-buyback",
  "dynamic-pricing",
  "tribe-rations",
  "killmail-bounty",
  "kit-bundler",
  "rentable-billboard",
  "pay-to-power",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Builds a validated declarative `TerminalManifest` from a compiled v1 flow plan.
 */
export function createTerminalManifest(request: CreateTerminalManifestRequest): TerminalManifest {
  const { plan } = request;
  if (!plan.ok || plan.sink === null) {
    throw new Error("Cannot create TerminalManifest for an invalid v1 flow plan.");
  }

  const bundle = request.manifestOverride ?? getV1WorldManifest(plan.targetId);
  if (!bundle.deployed || bundle.chainId === undefined) {
    throw new Error(bundle.undeployedReason ?? `Target ${plan.targetId} is not deployed.`);
  }

  const manifest: TerminalManifest = {
    schemaVersion: 1,
    kind: "frontier-flow-terminal",
    generatedAt: new Date().toISOString(),
    flowKind: plan.flowKind,
    requiresDocking: plan.requiresDocking,
    target: {
      targetId: bundle.targetId,
      env: bundle.env,
      chainId: bundle.chainId,
      rpcUrl: bundle.rpcUrl,
      packages: bundle.packages,
      sharedObjects: bundle.sharedObjects,
    },
    deployment: {
      entityId: request.entityId.trim(),
      tenant: request.tenant.trim(),
      coinType: plan.coinType,
      movePublishRequired: plan.movePublishRequired,
      packageId: plan.movePublishRequired ? (request.publishedPackageId ?? null) : null,
      moduleName: plan.moduleName,
      sharedObjects: request.sharedObjects ?? {},
      sink: plan.sink,
      requirements: plan.requirements,
    },
    display: {
      title: plan.sink.terminalTitle,
      summary: request.summary !== undefined && request.summary.trim().length > 0 ? request.summary.trim() : `${plan.flowKind} terminal`,
      stationName: request.stationName !== undefined && request.stationName.trim().length > 0 ? request.stationName.trim() : "Creation",
    },
  };

  const validation = validateTerminalManifest(manifest);
  if (!validation.valid) {
    throw new Error(`Invalid TerminalManifest: ${validation.errors.join("; ")}`);
  }

  return manifest;
}

/**
 * Fail-closed validator for untrusted `TerminalManifest` JSON loaded from a
 * stamped HTML page or a Walrus blob.
 */
export function validateTerminalManifest(raw: unknown): TerminalManifestValidationResult {
  const errors: string[] = [];

  if (!isRecord(raw)) {
    return { valid: false, errors: ["Manifest root must be a JSON object."], manifest: null };
  }

  if (raw.schemaVersion !== 1 || raw.kind !== "frontier-flow-terminal") {
    errors.push("Unsupported TerminalManifest kind or schemaVersion.");
  }

  if (typeof raw.flowKind !== "string" || !VALID_FLOW_KINDS.has(raw.flowKind as V1FlowKind)) {
    errors.push(`Unknown flowKind "${String(raw.flowKind)}".`);
  }

  if (!isRecord(raw.target)) {
    errors.push("Missing target section.");
  } else {
    if (typeof raw.target.rpcUrl !== "string" || !VALID_HTTPS_OR_LOCAL_RPC.test(raw.target.rpcUrl)) {
      errors.push("Target rpcUrl must be an https:// (or local 127.0.0.1) endpoint.");
    }
    if (typeof raw.target.chainId !== "string" || raw.target.chainId.trim().length === 0) {
      errors.push("Missing target.chainId.");
    }
    if (!isRecord(raw.target.packages) || !isRecord(raw.target.packages.core)) {
      errors.push("Missing target.packages.core.");
    }
  }

  if (!isRecord(raw.deployment)) {
    errors.push("Missing deployment section.");
  } else {
    if (typeof raw.deployment.entityId !== "string" || !VALID_OBJECT_ID.test(raw.deployment.entityId)) {
      errors.push("Invalid deployment.entityId.");
    }
    if (typeof raw.deployment.moduleName !== "string" || !VALID_MOVE_IDENT.test(raw.deployment.moduleName)) {
      errors.push("Invalid deployment.moduleName.");
    }
    if (raw.deployment.movePublishRequired === true) {
      if (typeof raw.deployment.packageId !== "string" || !VALID_OBJECT_ID.test(raw.deployment.packageId)) {
        errors.push("Custom Move flows require a valid deployment.packageId.");
      }
    }
    if (!Array.isArray(raw.deployment.requirements) || raw.deployment.requirements.length === 0) {
      errors.push("deployment.requirements must be a non-empty array.");
    }
    if (!isRecord(raw.deployment.sink)) {
      errors.push("Missing deployment.sink.");
    }
  }

  if (!isRecord(raw.display) || typeof raw.display.title !== "string" || raw.display.title.trim().length === 0) {
    errors.push("Missing display.title.");
  }

  return {
    valid: errors.length === 0,
    errors,
    manifest: errors.length === 0 ? (raw as unknown as TerminalManifest) : null,
  };
}
