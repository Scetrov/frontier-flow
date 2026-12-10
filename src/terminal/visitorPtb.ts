import {
  completeRequest,
  deposit,
  editMetadata,
  interact,
  setDesiredState,
  setPowerGrid,
  verifyOwner,
  withdraw,
  type WorldConfig,
} from "@evefrontier/world-sdk";
import { Transaction, type TransactionObjectArgument } from "@mysten/sui/transactions";
import type { TerminalManifest } from "./manifest";

export interface VisitorExecutionInputs {
  readonly senderAddress: string;
  readonly paymentCoinId?: string;
  readonly dockedShipId?: string;
  readonly dockedShipCapId?: string;
  readonly dockedShipDepositAction?: string;
  readonly dockedShipWithdrawAction?: string;
  readonly characterId?: string;
  readonly killmailId?: string;
  readonly variantObjectId?: string;
  readonly quantity?: number;
  readonly maxCoinPaidRaw?: bigint;
  readonly billboardName?: string;
  readonly billboardDescription?: string;
  readonly billboardUrl?: string;
  readonly powerModuleId?: number;
  readonly powerDesiredOnline?: boolean;
  readonly manifestObjectId?: string;
}

const VALID_OBJECT_ID = /^0x[0-9a-fA-F]{1,64}$/;
const VALID_HTTPS_URL = /^https:\/\/[^\s]+$/i;

function manifestToWorldConfig(manifest: TerminalManifest): WorldConfig {
  const packageOverrides: Record<string, string> = {};
  const packageOriginalIds: Record<string, string> = {};
  for (const [name, pkg] of Object.entries(manifest.target.packages)) {
    packageOverrides[name] = pkg.publishedAt;
    packageOriginalIds[name] = pkg.originalId;
  }

  return {
    env: manifest.target.env,
    chainId: manifest.target.chainId,
    sharedObjects: manifest.target.sharedObjects,
    packageOverrides,
    packageOriginalIds,
  };
}

function requireObjectId(value: string | undefined, label: string): string {
  if (value === undefined || !VALID_OBJECT_ID.test(value.trim())) {
    throw new Error(`Valid ${label} object ID is required.`);
  }
  return value.trim();
}

/**
 * Builds the atomic visitor PTB for any of the seven Cycle 8 flows using
 * `@evefrontier/world-sdk` and the validated `TerminalManifest`.
 */
export function buildVisitorExecutionPtb(
  manifest: TerminalManifest,
  inputs: VisitorExecutionInputs,
): Transaction {
  const config = manifestToWorldConfig(manifest);
  const tx = new Transaction();
  tx.setSenderIfNotSet(inputs.senderAddress);

  const station = tx.object(manifest.deployment.entityId);
  const { sink, requirements, packageId, moduleName, coinType, tenant, sharedObjects } = manifest.deployment;
  const customTarget = packageId !== null && packageId.length > 0 ? `${packageId}::${moduleName}` : null;

  // Flow #7: ADR 0007 Policy rule on power grid / module control
  if (sink.kind === "set-access-rule") {
    const policyReq = requirements.find((r) => r.kind === "custom-pay-or-emergency");
    if (policyReq === undefined || customTarget === null) {
      throw new Error("Policy terminal requires a published PayOrEmergencyFuel requirement.");
    }

    const actionName = sink.permission === "SwitchGrid" ? "set_power_grid" : "set_desired_state";
    const req = interact(tx, config, station, actionName);
    if (sink.permission === "SwitchGrid") {
      setPowerGrid(tx, config, station, req, { accessBy: "policy" }, inputs.powerDesiredOnline ?? false);
    } else {
      setDesiredState(
        tx,
        config,
        station,
        req,
        { accessBy: "policy" },
        BigInt(inputs.powerModuleId ?? 1),
        inputs.powerDesiredOnline ?? false,
      );
    }

    const payment = inputs.paymentCoinId !== undefined && inputs.paymentCoinId.length > 0
      ? tx.object(requireObjectId(inputs.paymentCoinId, "payment coin"))
      : tx.splitCoins(tx.gas, [tx.pure.u64(BigInt(policyReq.feeRaw))])[0];

    tx.moveCall({
      target: `${customTarget}::satisfy_pay_or_emergency`,
      typeArguments: [coinType],
      arguments: [
        station,
        tx.object(requireObjectId(inputs.manifestObjectId ?? policyReq.manifestId, "Manifest")),
        tx.object(requireObjectId(inputs.characterId, "Character")),
        req,
        payment,
        tx.object.clock(),
      ],
    });
    completeRequest(tx, config, station, req);
    return tx;
  }

  // Docked-ship pre-withdrawal for any deposit_requirement steps (Flows #1 buyback, #5 kit bundler)
  const depositSpecs = requirements.filter((r) => r.kind === "builtin-deposit");
  const withdrawSpecs = requirements.filter((r) => r.kind === "builtin-withdraw");
  const needsShip = depositSpecs.length > 0 || withdrawSpecs.length > 0;
  const ship = needsShip ? tx.object(requireObjectId(inputs.dockedShipId, "docked ship")) : null;
  const shipCap = needsShip ? tx.object(requireObjectId(inputs.dockedShipCapId, "docked ship AccessCap")) : null;

  const withdrawnFromShip: TransactionObjectArgument[] = [];
  if (ship !== null && shipCap !== null && depositSpecs.length > 0) {
    const shipWithdrawReq = interact(tx, config, ship, inputs.dockedShipWithdrawAction ?? "withdraw");
    verifyOwner(tx, config, ship, shipWithdrawReq, shipCap);
    for (const depSpec of depositSpecs) {
      const item = withdraw(
        tx,
        config,
        ship,
        shipWithdrawReq,
        shipCap,
        {
          key: { tenant, typeId: BigInt(depSpec.typeId), variantId: BigInt(depSpec.variantId) },
          quantity: BigInt(depSpec.minQuantity),
        },
      );
      withdrawnFromShip.push(item);
    }
    completeRequest(tx, config, ship, shipWithdrawReq);
  }

  // Main station interaction satisfying every Requirement in declared order
  const stationReq = interact(tx, config, station, sink.actionName);
  const withdrawnFromStation: TransactionObjectArgument[] = [];
  let depositCursor = 0;

  for (const spec of requirements) {
    switch (spec.kind) {
      case "builtin-deposit": {
        const item = withdrawnFromShip[depositCursor];
        depositCursor += 1;
        deposit(tx, config, station, stationReq, { accessBy: "policy" }, item);
        break;
      }
      case "builtin-withdraw": {
        const qty = Math.max(spec.minQuantity, Math.min(spec.maxQuantity, inputs.quantity ?? spec.minQuantity));
        const item = withdraw(tx, config, station, stationReq, { accessBy: "policy" }, {
          key: { tenant, typeId: BigInt(spec.typeId), variantId: BigInt(spec.variantId) },
          quantity: BigInt(qty),
        });
        withdrawnFromStation.push(item);
        break;
      }
      case "builtin-metadata-edit": {
        const nextUrl = (inputs.billboardUrl ?? "").trim();
        if (nextUrl.length > 0 && !VALID_HTTPS_URL.test(nextUrl)) {
          throw new Error("Billboard URL must start with https://.");
        }
        editMetadata(tx, config, station, stationReq, {
          name: (inputs.billboardName ?? "").trim() || manifest.display.stationName,
          description: (inputs.billboardDescription ?? "").trim(),
          url: nextUrl,
        });
        break;
      }
      case "custom-pay-coin": {
        if (customTarget === null) throw new Error("Missing published packageId.");
        const payment = inputs.paymentCoinId !== undefined && inputs.paymentCoinId.length > 0
          ? tx.object(requireObjectId(inputs.paymentCoinId, "payment coin"))
          : tx.splitCoins(tx.gas, [tx.pure.u64(BigInt(spec.priceRaw))])[0];
        tx.moveCall({
          target: `${customTarget}::satisfy_pay_coin`,
          typeArguments: [coinType],
          arguments: [stationReq, payment],
        });
        break;
      }
      case "custom-payout-coin": {
        if (customTarget === null) throw new Error("Missing published packageId.");
        const vaultId = requireObjectId(sharedObjects.BuybackVault, "BuybackVault");
        tx.moveCall({
          target: `${customTarget}::satisfy_payout_coin`,
          typeArguments: [coinType],
          arguments: [tx.object(vaultId), stationReq],
        });
        break;
      }
      case "custom-dynamic-price": {
        if (customTarget === null) throw new Error("Missing published packageId.");
        const qty = Math.max(1, inputs.quantity ?? 1);
        const maxPaid = inputs.maxCoinPaidRaw ?? BigInt(spec.basePriceRaw) * BigInt(qty) * 4n;
        const payment = inputs.paymentCoinId !== undefined && inputs.paymentCoinId.length > 0
          ? tx.object(requireObjectId(inputs.paymentCoinId, "payment coin"))
          : tx.splitCoins(tx.gas, [tx.pure.u64(maxPaid)])[0];
        tx.moveCall({
          target: `${customTarget}::satisfy_dynamic_price`,
          typeArguments: [coinType],
          arguments: [
            station,
            stationReq,
            tx.pure.string(tenant),
            tx.pure.u64(BigInt(qty)),
            tx.pure.u64(maxPaid),
            payment,
          ],
        });
        break;
      }
      case "custom-tribe-quota": {
        if (customTarget === null) throw new Error("Missing published packageId.");
        const ledgerId = requireObjectId(sharedObjects.QuotaLedger, "QuotaLedger");
        const payment = inputs.paymentCoinId !== undefined && inputs.paymentCoinId.length > 0
          ? tx.object(requireObjectId(inputs.paymentCoinId, "payment coin"))
          : tx.splitCoins(tx.gas, [tx.pure.u64(BigInt(spec.publicPriceRaw))])[0];
        tx.moveCall({
          target: `${customTarget}::satisfy_tribe_quota_or_pay`,
          typeArguments: [coinType],
          arguments: [
            tx.object(requireObjectId(inputs.characterId, "Character")),
            tx.object(ledgerId),
            stationReq,
            payment,
            tx.object.clock(),
          ],
        });
        break;
      }
      case "custom-killmail-bounty": {
        if (customTarget === null) throw new Error("Missing published packageId.");
        const vaultId = requireObjectId(sharedObjects.BountyVault, "BountyVault");
        tx.moveCall({
          target: `${customTarget}::satisfy_killmail_bounty`,
          typeArguments: [coinType],
          arguments: [
            tx.object(requireObjectId(inputs.killmailId, "Killmail")),
            tx.object(vaultId),
            stationReq,
          ],
        });
        break;
      }
      case "custom-variant-purity": {
        if (customTarget === null) throw new Error("Missing published packageId.");
        tx.moveCall({
          target: `${customTarget}::satisfy_variant_purity`,
          arguments: [
            tx.object(requireObjectId(inputs.variantObjectId, "Variant")),
            stationReq,
          ],
        });
        break;
      }
      case "custom-rent-billboard": {
        if (customTarget === null) throw new Error("Missing published packageId.");
        const leaseId = requireObjectId(sharedObjects.BillboardLease, "BillboardLease");
        const bidAmount = inputs.maxCoinPaidRaw ?? BigInt(spec.minRentRaw);
        const payment = inputs.paymentCoinId !== undefined && inputs.paymentCoinId.length > 0
          ? tx.object(requireObjectId(inputs.paymentCoinId, "payment coin"))
          : tx.splitCoins(tx.gas, [tx.pure.u64(bidAmount)])[0];
        tx.moveCall({
          target: `${customTarget}::satisfy_rent_billboard`,
          typeArguments: [coinType],
          arguments: [tx.object(leaseId), stationReq, payment, tx.object.clock()],
        });
        break;
      }
      case "custom-pay-or-emergency": {
        throw new Error("PayOrEmergencyFuel belongs on a Set Access Rule policy sink.");
      }
    }
  }

  completeRequest(tx, config, station, stationReq);

  // Deposit all items withdrawn from station into the visitor's docked ship
  if (ship !== null && shipCap !== null && withdrawnFromStation.length > 0) {
    const shipDepositReq = interact(tx, config, ship, inputs.dockedShipDepositAction ?? "deposit");
    verifyOwner(tx, config, ship, shipDepositReq, shipCap);
    for (const item of withdrawnFromStation) {
      deposit(tx, config, ship, shipDepositReq, shipCap, item);
    }
    completeRequest(tx, config, ship, shipDepositReq);
  }

  return tx;
}
