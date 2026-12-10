import {
  borrowAccess,
  completeRequest,
  depositRequirement,
  editMetadata,
  editRequirement,
  enableAction,
  interact,
  returnAccess,
  setRule,
  verifyOwner,
  withdrawRequirement,
} from "@evefrontier/world-sdk";
import { Transaction, type TransactionObjectArgument } from "@mysten/sui/transactions";
import {
  getV1WorldManifest,
  toBrowserWorldConfig,
  type V1WorldManifestBundle,
} from "../data/v1WorldManifests";
import type { V1EmittedFlowPlan, V1RequirementSpec } from "../compiler/v1Emitter";
import type { V1AccessCapCustody } from "./v1EntityInspector";

export interface BuildV1OwnerSetupPtbRequest {
  readonly plan: V1EmittedFlowPlan;
  readonly entityId: string;
  readonly custody: Exclude<V1AccessCapCustody, { readonly kind: "missing" }>;
  readonly publishedPackageId?: string;
  readonly initSharedObjects?: boolean;
  readonly manifestOverride?: V1WorldManifestBundle;
}

export interface BuildV1MetadataUrlPtbRequest {
  readonly targetId: V1EmittedFlowPlan["targetId"];
  readonly entityId: string;
  readonly metadataActionName: string;
  readonly name: string;
  readonly description: string;
  readonly url: string;
  readonly custody: Exclude<V1AccessCapCustody, { readonly kind: "missing" }>;
  readonly requiresOwnerVerification?: boolean;
  readonly manifestOverride?: V1WorldManifestBundle;
}

const VALID_HTTPS_URL = /^https:\/\/[^\s]+$/i;

function buildRequirementArgument(
  tx: Transaction,
  bundle: V1WorldManifestBundle,
  plan: V1EmittedFlowPlan,
  spec: V1RequirementSpec,
  publishedPackageId?: string,
): TransactionObjectArgument {
  const config = toBrowserWorldConfig(bundle);

  switch (spec.kind) {
    case "builtin-withdraw":
      return withdrawRequirement(tx, config, BigInt(spec.componentId), {
        typeId: BigInt(spec.typeId),
        variantId: BigInt(spec.variantId),
        minQuantity: BigInt(spec.minQuantity),
        maxQuantity: BigInt(spec.maxQuantity),
      });
    case "builtin-deposit":
      return depositRequirement(tx, config, BigInt(spec.componentId), {
        typeId: BigInt(spec.typeId),
        variantId: BigInt(spec.variantId),
        minQuantity: BigInt(spec.minQuantity),
        maxQuantity: BigInt(spec.maxQuantity),
      });
    case "builtin-metadata-edit":
      return editRequirement(tx, config);
    default: {
      if (publishedPackageId === undefined || publishedPackageId.trim().length === 0) {
        throw new Error(`Published custom Move package ID is required for requirement "${spec.kind}".`);
      }

      const targetBase = `${publishedPackageId}::${plan.moduleName}`;
      switch (spec.kind) {
        case "custom-pay-coin":
          return tx.moveCall({
            target: `${targetBase}::pay_coin_requirement`,
            typeArguments: [plan.coinType],
            arguments: [tx.pure.u64(BigInt(spec.priceRaw)), tx.pure.address(spec.recipient)],
          });
        case "custom-payout-coin":
          return tx.moveCall({
            target: `${targetBase}::payout_coin_requirement`,
            typeArguments: [plan.coinType],
            arguments: [tx.pure.u64(BigInt(spec.payoutRaw))],
          });
        case "custom-dynamic-price":
          return tx.moveCall({
            target: `${targetBase}::dynamic_price_requirement`,
            typeArguments: [plan.coinType],
            arguments: [
              tx.pure.u64(BigInt(spec.componentId)),
              tx.pure.u64(BigInt(spec.typeId)),
              tx.pure.u64(BigInt(spec.variantId)),
              tx.pure.u64(BigInt(spec.basePriceRaw)),
              tx.pure.u64(BigInt(spec.targetStock)),
              tx.pure.address(spec.recipient),
            ],
          });
        case "custom-tribe-quota":
          return tx.moveCall({
            target: `${targetBase}::tribe_quota_requirement`,
            typeArguments: [plan.coinType],
            arguments: [
              tx.pure.vector("u32", [...spec.ownTribes]),
              tx.pure.vector("u32", [...spec.allyTribes]),
              tx.pure.vector("u32", [...spec.hostileTribes]),
              tx.pure.u64(BigInt(spec.ownPriceRaw)),
              tx.pure.u64(BigInt(spec.allyPriceRaw)),
              tx.pure.u64(BigInt(spec.publicPriceRaw)),
              tx.pure.u64(BigInt(spec.cooldownMs)),
              tx.pure.address(spec.recipient),
            ],
          });
        case "custom-killmail-bounty": {
          const lossFilter = spec.lossType === "ship" ? 1 : spec.lossType === "structure" ? 2 : 0;
          return tx.moveCall({
            target: `${targetBase}::killmail_bounty_requirement`,
            typeArguments: [plan.coinType],
            arguments: [
              tx.pure.u64(BigInt(spec.victimId)),
              tx.pure.u64(BigInt(spec.systemId)),
              tx.pure.u64(BigInt(spec.minTs)),
              tx.pure.u8(lossFilter),
              tx.pure.u64(BigInt(spec.payoutRaw)),
            ],
          });
        }
        case "custom-variant-purity":
          return tx.moveCall({
            target: `${targetBase}::variant_purity_requirement`,
            arguments: [tx.pure.u32(spec.propertyId), tx.pure.u64(BigInt(spec.minPurity))],
          });
        case "custom-rent-billboard":
          return tx.moveCall({
            target: `${targetBase}::rent_billboard_requirement`,
            typeArguments: [plan.coinType],
            arguments: [
              tx.pure.u64(BigInt(spec.minRentRaw)),
              tx.pure.u64(BigInt(spec.durationMs)),
              tx.pure.u64(BigInt(spec.buyoutBps)),
              tx.pure.address(spec.recipient),
            ],
          });
        case "custom-pay-or-emergency":
          return tx.moveCall({
            target: `${targetBase}::pay_or_emergency_requirement`,
            typeArguments: [plan.coinType],
            arguments: [
              tx.pure.u64(BigInt(spec.floorKg)),
              tx.pure.u64(BigInt(spec.feeRaw)),
              tx.pure.address(spec.recipient),
              tx.pure.id(spec.manifestId),
            ],
          });
      }
    }
  }
}

/**
 * Builds the owner setup PTB that registers the flow's custom/built-in
 * requirements via `entity::enable_action` or ADR 0007 `access::set_rule<P>`,
 * handling parked `AccessCap` borrow/return and shared vault/ledger creation.
 */
export function buildV1OwnerSetupPtb(request: BuildV1OwnerSetupPtbRequest): Transaction {
  const { plan } = request;
  if (!plan.ok || plan.sink === null) {
    throw new Error("Cannot build owner setup PTB for an invalid v1 flow plan.");
  }

  const bundle = request.manifestOverride ?? getV1WorldManifest(plan.targetId);
  const config = toBrowserWorldConfig(bundle);
  const tx = new Transaction();
  const entity = tx.object(request.entityId);

  let cap: TransactionObjectArgument;
  let parkedBorrow: { readonly character: TransactionObjectArgument; readonly receipt: TransactionObjectArgument } | null = null;

  if (request.custody.kind === "character-parked") {
    const character = tx.object(request.custody.characterId);
    const [borrowedCap, receipt] = borrowAccess(
      tx,
      config,
      character,
      tx.object(request.custody.characterCapId),
      {
        objectId: request.custody.accessCapId,
        version: request.custody.accessCapVersion,
        digest: request.custody.accessCapDigest,
      },
    );
    cap = borrowedCap;
    parkedBorrow = { character, receipt };
  } else {
    cap = tx.object(request.custody.accessCapId);
  }

  if (request.initSharedObjects !== false && plan.movePublishRequired && request.publishedPackageId !== undefined && request.publishedPackageId.length > 0) {
    const targetBase = `${request.publishedPackageId}::${plan.moduleName}`;
    for (const sharedKind of plan.sharedObjectsToInit) {
      switch (sharedKind) {
        case "BuybackVault":
          tx.moveCall({ target: `${targetBase}::create_buyback_vault`, typeArguments: [plan.coinType], arguments: [] });
          break;
        case "QuotaLedger":
          tx.moveCall({ target: `${targetBase}::create_quota_ledger`, arguments: [] });
          break;
        case "BountyVault":
          tx.moveCall({ target: `${targetBase}::create_bounty_vault`, typeArguments: [plan.coinType], arguments: [] });
          break;
        case "BillboardLease":
          tx.moveCall({ target: `${targetBase}::create_billboard_lease`, arguments: [] });
          break;
      }
    }
  }

  const reqArgs = plan.requirements.map((spec) =>
    buildRequirementArgument(tx, bundle, plan, spec, request.publishedPackageId),
  );

  if (plan.sink.kind === "expose-action") {
    enableAction(tx, config, entity, plan.sink.actionName, reqArgs, cap);

    if (plan.sink.openCargoIn) {
      setRule(tx, config, entity, cap, "CargoIn", plan.sink.actionName, []);
    }
    if (plan.sink.openCargoOut) {
      setRule(tx, config, entity, cap, "CargoOut", plan.sink.actionName, []);
    }
  } else {
    setRule(tx, config, entity, cap, plan.sink.permission, plan.sink.actionScope, reqArgs);
  }

  if (parkedBorrow !== null) {
    returnAccess(tx, config, parkedBorrow.character, cap, parkedBorrow.receipt);
  }

  return tx;
}

/**
 * Builds an owner PTB updating `metadata::Metadata.url` on a Creation to point
 * visiting pilots at the published Walrus or self-hosted terminal URL.
 */
export function buildV1MetadataUrlPtb(request: BuildV1MetadataUrlPtbRequest): Transaction {
  if (!VALID_HTTPS_URL.test(request.url.trim())) {
    throw new Error("Terminal URL written to metadata::Metadata.url must be a valid https:// URL.");
  }

  const bundle = request.manifestOverride ?? getV1WorldManifest(request.targetId);
  const config = toBrowserWorldConfig(bundle);
  const tx = new Transaction();
  const entity = tx.object(request.entityId);

  let cap: TransactionObjectArgument;
  let parkedBorrow: { readonly character: TransactionObjectArgument; readonly receipt: TransactionObjectArgument } | null = null;

  if (request.custody.kind === "character-parked") {
    const character = tx.object(request.custody.characterId);
    const [borrowedCap, receipt] = borrowAccess(
      tx,
      config,
      character,
      tx.object(request.custody.characterCapId),
      {
        objectId: request.custody.accessCapId,
        version: request.custody.accessCapVersion,
        digest: request.custody.accessCapDigest,
      },
    );
    cap = borrowedCap;
    parkedBorrow = { character, receipt };
  } else {
    cap = tx.object(request.custody.accessCapId);
  }

  const req = interact(tx, config, entity, request.metadataActionName);
  if (request.requiresOwnerVerification !== false) {
    verifyOwner(tx, config, entity, req, cap);
  }
  editMetadata(tx, config, entity, req, {
    name: request.name,
    description: request.description,
    url: request.url.trim(),
  });
  completeRequest(tx, config, entity, req);

  if (parkedBorrow !== null) {
    returnAccess(tx, config, parkedBorrow.character, cap, parkedBorrow.receipt);
  }

  return tx;
}
