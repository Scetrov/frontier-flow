import { mvrName, type SharedObjectRef, type WorldConfig } from "@evefrontier/world-sdk";
import { SuiGrpcClient } from "@mysten/sui/grpc";
import { normalizeSuiAddress } from "@mysten/sui/utils";

export type V1WorldEnv = WorldConfig["env"];

export type V1WorldTargetId = "testnet:dev" | "testnet:test" | "testnet:stillness" | "local";

export const V1_REQUIRED_PACKAGE_NAMES = [
  "core",
  "character",
  "metadata",
  "creation",
  "variant",
  "power",
  "inventory",
  "generic_module",
  "killmail",
] as const;

export const V1_ALL_PACKAGE_NAMES = [
  ...V1_REQUIRED_PACKAGE_NAMES,
  "currency",
] as const;

export type V1RequiredPackageName = (typeof V1_REQUIRED_PACKAGE_NAMES)[number];
export type V1PackageName = (typeof V1_ALL_PACKAGE_NAMES)[number];

export interface V1PublishedPackageRecord {
  readonly originalId: string;
  readonly publishedAt: string;
  readonly upgradeCap?: string;
  readonly version: number;
}

export interface V1SharedObjectRecord {
  readonly id: string;
  readonly initialSharedVersion: string;
  readonly type: string;
}

export interface V1WorldManifestBundle {
  readonly targetId: V1WorldTargetId;
  readonly env: V1WorldEnv;
  readonly label: string;
  readonly sourceVersionTag: string;
  readonly sourceCommit: string;
  readonly rpcUrl: string;
  readonly lastVerifiedOn: string;
  readonly deployed: boolean;
  readonly undeployedReason?: string;
  readonly chainId?: string;
  readonly hasEveCurrency: boolean;
  readonly packages: Partial<Record<V1PackageName, V1PublishedPackageRecord>>;
  readonly sharedObjects: Readonly<Record<string, V1SharedObjectRecord>>;
}

export interface V1ManifestValidationResult {
  readonly valid: boolean;
  readonly deployed: boolean;
  readonly hasEveCurrency: boolean;
  readonly errors: readonly string[];
}

export const V1_WORLD_CONTRACTS_VERSION = "v1.1.26";
export const V1_WORLD_CONTRACTS_COMMIT = "74c63c41cb7f86c900b8f344606e6644f4034770";
export const SUI_COIN_TYPE = "0x2::sui::SUI";
const TESTNET_RPC_URL = "https://fullnode.testnet.sui.io:443";
const SUI_OBJECT_ID_PATTERN = /^0x[0-9a-fA-F]{1,64}$/;

export const V1_WORLD_MANIFESTS: Readonly<Record<V1WorldTargetId, V1WorldManifestBundle>> = {
  "testnet:dev": {
    targetId: "testnet:dev",
    env: "dev",
    label: "Testnet (dev · EVE + v1)",
    sourceVersionTag: V1_WORLD_CONTRACTS_VERSION,
    sourceCommit: V1_WORLD_CONTRACTS_COMMIT,
    rpcUrl: TESTNET_RPC_URL,
    lastVerifiedOn: "2026-12-10",
    deployed: true,
    chainId: "4c78adac",
    hasEveCurrency: true,
    packages: {
      core: {
        originalId: "0xc498c6fe65c06e0bdfc82f077716cbe76298861e5db9ae5f631a6f68449fe4b2",
        publishedAt: "0xc498c6fe65c06e0bdfc82f077716cbe76298861e5db9ae5f631a6f68449fe4b2",
        version: 1,
      },
      character: {
        originalId: "0xba0e83665331f68919ee778213c02a6c4b83822bc3b2ab6ca8d9d6076e0949cd",
        publishedAt: "0xba0e83665331f68919ee778213c02a6c4b83822bc3b2ab6ca8d9d6076e0949cd",
        version: 1,
      },
      currency: {
        originalId: "0xf1a80370c3a125ab9cb4d97b70f560d36ed0171b8f05baccd7ce30216b8e4416",
        publishedAt: "0xf1a80370c3a125ab9cb4d97b70f560d36ed0171b8f05baccd7ce30216b8e4416",
        version: 1,
      },
      inventory: {
        originalId: "0xaad65ce9e9085c3674fd020c4d11af5d9c8af723078254503ae0aae7a67d5910",
        publishedAt: "0xaad65ce9e9085c3674fd020c4d11af5d9c8af723078254503ae0aae7a67d5910",
        version: 1,
      },
      metadata: {
        originalId: "0x5caf8d67894f190b2cfc7465dc944461131dcb422ea7ba6ed8f98e8df21a5b04",
        publishedAt: "0x5caf8d67894f190b2cfc7465dc944461131dcb422ea7ba6ed8f98e8df21a5b04",
        version: 1,
      },
      power: {
        originalId: "0x837d60d3ad5b212c82d2d81c6b665fdb0d17bd0beac87a4ec1293dac4ba0edac",
        publishedAt: "0x837d60d3ad5b212c82d2d81c6b665fdb0d17bd0beac87a4ec1293dac4ba0edac",
        version: 1,
      },
      generic_module: {
        originalId: "0xc32369733258dc9957894e305e8cb8eb3921687b71bba104d1a105252a9f8367",
        publishedAt: "0xc32369733258dc9957894e305e8cb8eb3921687b71bba104d1a105252a9f8367",
        version: 1,
      },
      creation: {
        originalId: "0x2d73468681fc61bd1f5f9ea8b2f9ddf481f42318dc5730cfd40201f119766644",
        publishedAt: "0x2d73468681fc61bd1f5f9ea8b2f9ddf481f42318dc5730cfd40201f119766644",
        version: 1,
      },
      killmail: {
        originalId: "0xb370b5bcd214a28e08b383fd06dd86fbd778e6e0c44e421474a2c10018f79175",
        publishedAt: "0xb370b5bcd214a28e08b383fd06dd86fbd778e6e0c44e421474a2c10018f79175",
        version: 1,
      },
      variant: {
        originalId: "0x948319a2abd4964e97b294f5bc833b9663369cb72b78ef0405f3c725a9ec5e5d",
        publishedAt: "0x948319a2abd4964e97b294f5bc833b9663369cb72b78ef0405f3c725a9ec5e5d",
        version: 1,
      },
    },
    sharedObjects: {
      objectRegistry: {
        id: "0xbb60cbf3318160f607f4828a6286fc0612f9a44cce02058701b507747d8ea60f",
        initialSharedVersion: "1",
        type: "0xc498c6fe65c06e0bdfc82f077716cbe76298861e5db9ae5f631a6f68449fe4b2::object_registry::ObjectRegistry",
      },
      adminAcl: {
        id: "0x9bf8d6b6a0c3b7d1340915ed015d6d57e074b1c1d383c235cf724f244f2c5345",
        initialSharedVersion: "1",
        type: "0xc498c6fe65c06e0bdfc82f077716cbe76298861e5db9ae5f631a6f68449fe4b2::admin_service::AdminACL",
      },
      eveCurrency: {
        id: "0x2a7e185223842c8a302c4443604cd0698cf4017269ab1043ccdba97dc1eeb848",
        initialSharedVersion: "78396487",
        type: "0x2::coin_registry::Currency<0xf1a80370c3a125ab9cb4d97b70f560d36ed0171b8f05baccd7ce30216b8e4416::EVE::EVE>",
      },
      variantRegistry: {
        id: "0x85f6d1108499065c6bb38a9433023740151110a3c495c4f58aa7c45c133c0552",
        initialSharedVersion: "1",
        type: "0x948319a2abd4964e97b294f5bc833b9663369cb72b78ef0405f3c725a9ec5e5d::variant::VariantRegistry",
      },
      killmailRegistry: {
        id: "0x5723a3eeecb2c82ed2e12918666eb66b04898cb401d70dc0ed1f88e7647f0b3b",
        initialSharedVersion: "1",
        type: "0xb370b5bcd214a28e08b383fd06dd86fbd778e6e0c44e421474a2c10018f79175::registry::KillmailRegistry",
      },
    },
  },
  "testnet:test": {
    targetId: "testnet:test",
    env: "test",
    label: "Testnet (test · SUI fallback)",
    sourceVersionTag: V1_WORLD_CONTRACTS_VERSION,
    sourceCommit: V1_WORLD_CONTRACTS_COMMIT,
    rpcUrl: TESTNET_RPC_URL,
    lastVerifiedOn: "2026-12-10",
    deployed: true,
    chainId: "4c78adac",
    hasEveCurrency: false,
    packages: {
      core: {
        originalId: "0x9eecd15db9ce2454810e05a83572723f8c574ac21bdb131bf93c576f3295628b",
        publishedAt: "0x9eecd15db9ce2454810e05a83572723f8c574ac21bdb131bf93c576f3295628b",
        version: 1,
      },
      character: {
        originalId: "0x4db697fa36f445011e80487c16ca4a9c41ce0ab88686890b58dd327c37fa1f03",
        publishedAt: "0x4db697fa36f445011e80487c16ca4a9c41ce0ab88686890b58dd327c37fa1f03",
        version: 1,
      },
      metadata: {
        originalId: "0x33f5c5dabc40cbf4922ce04cac55409e07a848b95024f85676ddffd0a3705b0a",
        publishedAt: "0x33f5c5dabc40cbf4922ce04cac55409e07a848b95024f85676ddffd0a3705b0a",
        version: 1,
      },
      creation: {
        originalId: "0x18c88f4ba95856fa31ace8debe9d1aeef4885c2af1ab23aee562d4c22bf54e82",
        publishedAt: "0x18c88f4ba95856fa31ace8debe9d1aeef4885c2af1ab23aee562d4c22bf54e82",
        version: 1,
      },
      variant: {
        originalId: "0x9f21c6665bcb166a092e281b6b05ec6e812e11cf6adf35a9d21f1a0e3ca23acf",
        publishedAt: "0x9f21c6665bcb166a092e281b6b05ec6e812e11cf6adf35a9d21f1a0e3ca23acf",
        version: 1,
      },
      power: {
        originalId: "0xf2a416345c133f50340fc8a65d4e9a30d71a9086d70aca9d20eca2b08235097c",
        publishedAt: "0xf2a416345c133f50340fc8a65d4e9a30d71a9086d70aca9d20eca2b08235097c",
        version: 1,
      },
      inventory: {
        originalId: "0x08552cc720603b92bbd8526c33aeb56f81c52440d6161a9a3503396e505d7f74",
        publishedAt: "0x08552cc720603b92bbd8526c33aeb56f81c52440d6161a9a3503396e505d7f74",
        version: 1,
      },
      generic_module: {
        originalId: "0x05e13db392205cf24d765650f1fd3c4d02a626d6b3ef9f091fecf117e8b1e251",
        publishedAt: "0x05e13db392205cf24d765650f1fd3c4d02a626d6b3ef9f091fecf117e8b1e251",
        version: 1,
      },
      killmail: {
        originalId: "0x2ddac97efb879e517c6c8c2d1f6665083930341e6dba83247ee83ce33fb5d0c0",
        publishedAt: "0x2ddac97efb879e517c6c8c2d1f6665083930341e6dba83247ee83ce33fb5d0c0",
        version: 1,
      },
    },
    sharedObjects: {
      objectRegistry: {
        id: "0x167246482878912a5254c4c258c1d3f9f3cc823e64527b2a67990c63f2d8b9e0",
        initialSharedVersion: "1",
        type: "0x9eecd15db9ce2454810e05a83572723f8c574ac21bdb131bf93c576f3295628b::object_registry::ObjectRegistry",
      },
      adminAcl: {
        id: "0xfb2d31af6559f391d345a5924c0cf54efbc8a3fac21c996643a23521bb581dd6",
        initialSharedVersion: "1",
        type: "0x9eecd15db9ce2454810e05a83572723f8c574ac21bdb131bf93c576f3295628b::admin_service::AdminACL",
      },
      variantRegistry: {
        id: "0x560c14dd2acb97336d2df7ffb46430c4aafbc53a162d2c0e83d41ce5d88db314",
        initialSharedVersion: "1",
        type: "0x9f21c6665bcb166a092e281b6b05ec6e812e11cf6adf35a9d21f1a0e3ca23acf::variant::VariantRegistry",
      },
      killmailRegistry: {
        id: "0x5bce0345dfd856246cc91c5d6c0eafc5fadcbe5495db6caa26e80740e09acbfa",
        initialSharedVersion: "1",
        type: "0x2ddac97efb879e517c6c8c2d1f6665083930341e6dba83247ee83ce33fb5d0c0::registry::KillmailRegistry",
      },
    },
  },
  "testnet:stillness": {
    targetId: "testnet:stillness",
    env: "live",
    label: "Stillness (live · awaiting rollout)",
    sourceVersionTag: V1_WORLD_CONTRACTS_VERSION,
    sourceCommit: V1_WORLD_CONTRACTS_COMMIT,
    rpcUrl: TESTNET_RPC_URL,
    lastVerifiedOn: "2026-12-10",
    deployed: false,
    undeployedReason: "deployments/live/world.json contains MVR AppCap placeholders only until the Stillness v1 rollout completes.",
    hasEveCurrency: false,
    packages: {},
    sharedObjects: {},
  },
  local: {
    targetId: "local",
    env: "local",
    label: "Localnet (v1)",
    sourceVersionTag: V1_WORLD_CONTRACTS_VERSION,
    sourceCommit: V1_WORLD_CONTRACTS_COMMIT,
    rpcUrl: "http://127.0.0.1:9000",
    lastVerifiedOn: "2026-12-10",
    deployed: false,
    undeployedReason: "Provide a local world.json manifest from a running localnet deployment before deploying.",
    hasEveCurrency: false,
    packages: {},
    sharedObjects: {},
  },
};

export function getV1WorldManifest(targetId: V1WorldTargetId): V1WorldManifestBundle {
  return V1_WORLD_MANIFESTS[targetId];
}

export function resolveDefaultCoinType(bundle: Pick<V1WorldManifestBundle, "hasEveCurrency" | "packages">): string {
  const currencyPkg = bundle.packages.currency;
  if (bundle.hasEveCurrency && currencyPkg !== undefined) {
    return `${normalizeSuiAddress(currencyPkg.originalId)}::EVE::EVE`;
  }

  return SUI_COIN_TYPE;
}

export function toBrowserWorldConfig(bundle: V1WorldManifestBundle): WorldConfig {
  if (!bundle.deployed || bundle.chainId === undefined) {
    throw new Error(bundle.undeployedReason ?? `Target ${bundle.targetId} is not deployed yet.`);
  }

  const packageOverrides: Record<string, string> = {};
  const packageOriginalIds: Record<string, string> = {};
  for (const [name, record] of Object.entries(bundle.packages)) {
    packageOverrides[name] = record.publishedAt;
    packageOriginalIds[name] = record.originalId;
  }

  const sharedObjects: Record<string, SharedObjectRef> = {};
  for (const [key, ref] of Object.entries(bundle.sharedObjects)) {
    sharedObjects[key] = {
      id: ref.id,
      initialSharedVersion: ref.initialSharedVersion,
      type: ref.type,
    };
  }

  return {
    env: bundle.env,
    chainId: bundle.chainId,
    sharedObjects,
    packageOverrides,
    packageOriginalIds,
  };
}

/**
 * Maps every deployed v1 MVR name (e.g. `@evefrontier/world-core-dev`) to its
 * checked-in `publishedAt` address so wallets and offline PTB builders resolve
 * Move calls deterministically without external MVR lookups.
 */
export function buildV1MvrPackageMap(bundle: V1WorldManifestBundle): Record<string, string> {
  const packages: Record<string, string> = {};
  for (const [pkg, record] of Object.entries(bundle.packages)) {
    packages[mvrName(bundle.env, pkg)] = record.publishedAt;
  }
  return packages;
}

/**
 * Creates a `SuiGrpcClient` pre-wired with deterministic MVR package overrides
 * for the given deployed v1 manifest bundle (using gRPC-web text format for browser compatibility).
 */
export function createV1SuiClient(bundle: V1WorldManifestBundle): SuiGrpcClient {
  if (!bundle.deployed) {
    throw new Error(bundle.undeployedReason ?? `Target ${bundle.targetId} is not deployed yet.`);
  }

  return new SuiGrpcClient({
    network: bundle.env === "local" ? "localnet" : "testnet",
    baseUrl: bundle.rpcUrl,
    format: "text",
    mvr: {
      overrides: {
        packages: buildV1MvrPackageMap(bundle),
      },
    },
  });
}

function isValidSuiObjectId(value: unknown): value is string {
  return typeof value === "string" && SUI_OBJECT_ID_PATTERN.test(value);
}

/**
 * Atomically validates a v1 world.json manifest bundle. Fails closed on partial
 * package sets, malformed object IDs, or cross-lineage shared object types.
 */
export function validateV1WorldManifest(bundle: V1WorldManifestBundle): V1ManifestValidationResult {
  const errors: string[] = [];
  const hasPackages = Object.keys(bundle.packages).length > 0;
  const hasSharedObjects = Object.keys(bundle.sharedObjects).length > 0;

  if (!bundle.deployed || (bundle.chainId === undefined && !hasPackages && !hasSharedObjects)) {
    return {
      valid: !bundle.deployed,
      deployed: false,
      hasEveCurrency: false,
      errors: bundle.deployed ? ["Manifest marked deployed without chainId, packages, or sharedObjects."] : [],
    };
  }

  if (typeof bundle.chainId !== "string" || bundle.chainId.trim().length === 0) {
    errors.push("Missing chainId on deployed v1 world manifest.");
  }

  for (const pkgName of V1_REQUIRED_PACKAGE_NAMES) {
    const pkg = bundle.packages[pkgName];
    if (pkg === undefined) {
      errors.push(`Missing required v1 package "${pkgName}".`);
      continue;
    }

    if (!isValidSuiObjectId(pkg.originalId) || !isValidSuiObjectId(pkg.publishedAt)) {
      errors.push(`Malformed package IDs for "${pkgName}".`);
    }
  }

  const coreOriginalId = bundle.packages.core?.originalId;
  const objectRegistry = bundle.sharedObjects.objectRegistry as V1SharedObjectRecord | undefined;
  if (objectRegistry === undefined) {
    errors.push('Missing required shared object "objectRegistry".');
  } else if (
    !isValidSuiObjectId(objectRegistry.id)
    || (coreOriginalId !== undefined && !objectRegistry.type.startsWith(`${coreOriginalId}::`))
  ) {
    errors.push("Shared object objectRegistry does not match core originalId lineage.");
  }

  const variantOriginalId = bundle.packages.variant?.originalId;
  const variantRegistry = bundle.sharedObjects.variantRegistry as V1SharedObjectRecord | undefined;
  if (variantRegistry === undefined) {
    errors.push('Missing required shared object "variantRegistry".');
  } else if (
    !isValidSuiObjectId(variantRegistry.id)
    || (variantOriginalId !== undefined && !variantRegistry.type.startsWith(`${variantOriginalId}::`))
  ) {
    errors.push("Shared object variantRegistry does not match variant originalId lineage.");
  }

  const killmailOriginalId = bundle.packages.killmail?.originalId;
  const killmailRegistry = bundle.sharedObjects.killmailRegistry as V1SharedObjectRecord | undefined;
  if (killmailRegistry === undefined) {
    errors.push('Missing required shared object "killmailRegistry".');
  } else if (
    !isValidSuiObjectId(killmailRegistry.id)
    || (killmailOriginalId !== undefined && !killmailRegistry.type.startsWith(`${killmailOriginalId}::`))
  ) {
    errors.push("Shared object killmailRegistry does not match killmail originalId lineage.");
  }

  const currencyPkg = bundle.packages.currency;
  const eveCurrency = bundle.sharedObjects.eveCurrency as V1SharedObjectRecord | undefined;
  const hasEveCurrency = currencyPkg !== undefined && eveCurrency !== undefined;
  if (currencyPkg !== undefined && (!isValidSuiObjectId(currencyPkg.originalId) || !isValidSuiObjectId(currencyPkg.publishedAt))) {
    errors.push('Malformed package IDs for optional "currency" package.');
  }
  if (hasEveCurrency && !eveCurrency.type.includes(`${currencyPkg.originalId}::EVE::EVE`)) {
    errors.push("Shared object eveCurrency does not match currency originalId lineage.");
  }
  if (bundle.hasEveCurrency !== hasEveCurrency) {
    errors.push(`hasEveCurrency flag (${String(bundle.hasEveCurrency)}) disagrees with manifest contents (${String(hasEveCurrency)}).`);
  }

  return {
    valid: errors.length === 0,
    deployed: errors.length === 0,
    hasEveCurrency,
    errors,
  };
}
