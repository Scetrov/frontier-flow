import type { FlowEdge, FlowNode } from "../types/nodes";
import {
  getV1WorldManifest,
  resolveDefaultCoinType,
  type V1PackageName,
  type V1WorldManifestBundle,
  type V1WorldTargetId,
} from "../data/v1WorldManifests";
import type { V1FlowKind } from "../data/v1ExampleFlows";
import { V1_CUSTOM_REQUIREMENT_NODE_TYPES, isV1Graph } from "../data/v1NodeDefinitions";
import { createsCycle } from "../utils/socketTypes";

export type V1AccessPermissionName =
  | "CargoIn"
  | "CargoOut"
  | "OperateModule"
  | "SwitchGrid"
  | "OperateGenerator"
  | "OperateFuelBay";

export type V1RequirementSpec =
  | {
      readonly kind: "builtin-withdraw";
      readonly nodeId: string;
      readonly componentId: number;
      readonly typeId: number;
      readonly variantId: number;
      readonly minQuantity: number;
      readonly maxQuantity: number;
      readonly itemLabel: string;
    }
  | {
      readonly kind: "builtin-deposit";
      readonly nodeId: string;
      readonly componentId: number;
      readonly typeId: number;
      readonly variantId: number;
      readonly minQuantity: number;
      readonly maxQuantity: number;
      readonly itemLabel: string;
    }
  | {
      readonly kind: "builtin-metadata-edit";
      readonly nodeId: string;
    }
  | {
      readonly kind: "custom-pay-coin";
      readonly nodeId: string;
      readonly priceRaw: number;
      readonly recipient: string;
    }
  | {
      readonly kind: "custom-payout-coin";
      readonly nodeId: string;
      readonly payoutRaw: number;
    }
  | {
      readonly kind: "custom-dynamic-price";
      readonly nodeId: string;
      readonly componentId: number;
      readonly typeId: number;
      readonly variantId: number;
      readonly basePriceRaw: number;
      readonly targetStock: number;
      readonly recipient: string;
    }
  | {
      readonly kind: "custom-tribe-quota";
      readonly nodeId: string;
      readonly ownTribes: readonly number[];
      readonly allyTribes: readonly number[];
      readonly hostileTribes: readonly number[];
      readonly ownPriceRaw: number;
      readonly allyPriceRaw: number;
      readonly publicPriceRaw: number;
      readonly cooldownMs: number;
      readonly recipient: string;
    }
  | {
      readonly kind: "custom-killmail-bounty";
      readonly nodeId: string;
      readonly victimId: number;
      readonly systemId: number;
      readonly minTs: number;
      readonly lossType: "any" | "ship" | "structure";
      readonly payoutRaw: number;
    }
  | {
      readonly kind: "custom-variant-purity";
      readonly nodeId: string;
      readonly propertyId: number;
      readonly minPurity: number;
    }
  | {
      readonly kind: "custom-rent-billboard";
      readonly nodeId: string;
      readonly minRentRaw: number;
      readonly durationMs: number;
      readonly buyoutBps: number;
      readonly recipient: string;
    }
  | {
      readonly kind: "custom-pay-or-emergency";
      readonly nodeId: string;
      readonly entityId: string;
      readonly floorKg: number;
      readonly manifestId: string;
      readonly feeRaw: number;
      readonly recipient: string;
    };

export type V1SinkPlan =
  | {
      readonly kind: "expose-action";
      readonly nodeId: string;
      readonly actionName: string;
      readonly openCargoIn: boolean;
      readonly openCargoOut: boolean;
      readonly terminalTitle: string;
    }
  | {
      readonly kind: "set-access-rule";
      readonly nodeId: string;
      readonly permission: V1AccessPermissionName;
      readonly actionScope: string | null;
      readonly terminalTitle: string;
    };

export interface V1FlowDiagnostic {
  readonly nodeId: string | null;
  readonly severity: "error" | "warning";
  readonly message: string;
}

export interface V1EmittedFlowPlan {
  readonly ok: boolean;
  readonly flowKind: V1FlowKind;
  readonly packageName: string;
  readonly moduleName: string;
  readonly moduleFileName: string;
  readonly targetId: V1WorldTargetId;
  readonly coinType: string;
  readonly movePublishRequired: boolean;
  readonly moveSource: string;
  readonly dependencies: readonly V1PackageName[];
  readonly sink: V1SinkPlan | null;
  readonly requirements: readonly V1RequirementSpec[];
  readonly sharedObjectsToInit: readonly ("BuybackVault" | "QuotaLedger" | "BountyVault" | "BillboardLease")[];
  readonly requiresDocking: boolean;
  readonly diagnostics: readonly V1FlowDiagnostic[];
}

export interface EmitV1FlowRequest {
  readonly nodes: readonly FlowNode[];
  readonly edges: readonly FlowEdge[];
  readonly moduleName?: string;
  readonly targetId?: V1WorldTargetId;
  readonly manifestOverride?: V1WorldManifestBundle;
}

const VALID_MOVE_IDENT = /^[a-z][a-z0-9_]*$/;
const VALID_ACTION_NAME = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;
const VALID_SUI_ADDRESS = /^0x[0-9a-fA-F]{1,64}$/;
const VALID_PERMISSIONS = new Set<V1AccessPermissionName>([
  "CargoIn",
  "CargoOut",
  "OperateModule",
  "SwitchGrid",
  "OperateGenerator",
  "OperateFuelBay",
]);

function sanitizeMoveIdent(raw: string | undefined, fallback: string): string {
  const cleaned = (raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+/, "")
    .replace(/_+$/, "");
  if (cleaned.length > 0 && VALID_MOVE_IDENT.test(cleaned)) {
    return cleaned;
  }
  return fallback;
}

function sanitizeActionName(raw: unknown): string {
  if (typeof raw === "string" && VALID_ACTION_NAME.test(raw.trim())) {
    return raw.trim();
  }
  return "custom_action";
}

function readSafeUint(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return fallback;
  }
  return Math.trunc(value);
}

function readSafeAddress(value: unknown, fallback = "0x0000000000000000000000000000000000000000000000000000000000000001"): string {
  if (typeof value === "string" && VALID_SUI_ADDRESS.test(value.trim())) {
    return value.trim();
  }
  return fallback;
}

function readTribeIds(value: unknown): readonly number[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter((entry): entry is number => typeof entry === "number" && Number.isFinite(entry) && entry >= 0)
    .map((entry) => Math.trunc(entry));
}

function findIncomingNode(
  nodesById: ReadonlyMap<string, FlowNode>,
  edges: readonly FlowEdge[],
  targetNodeId: string,
  targetHandle: string,
): { readonly node: FlowNode; readonly sourceHandle: string } | null {
  const edge = edges.find((candidate) => candidate.target === targetNodeId && candidate.targetHandle === targetHandle);
  if (edge === undefined) {
    return null;
  }
  const sourceNode = nodesById.get(edge.source);
  if (sourceNode === undefined) {
    return null;
  }
  return { node: sourceNode, sourceHandle: edge.sourceHandle ?? "" };
}

function resolveNumericInput(
  nodesById: ReadonlyMap<string, FlowNode>,
  edges: readonly FlowEdge[],
  nodeId: string,
  handleId: string,
  fallback: number,
): number {
  const upstream = findIncomingNode(nodesById, edges, nodeId, handleId);
  if (upstream === null) {
    return fallback;
  }
  const fields = upstream.node.data.fields;
  switch (upstream.node.type) {
    case "itemTypeConstant":
      return upstream.sourceHandle === "variant_id"
        ? readSafeUint(fields.variantId, fallback)
        : readSafeUint(fields.typeId, fallback);
    case "numberConstant":
      return readSafeUint(fields.value, fallback);
    case "coinAmountConstant":
      return readSafeUint(fields.amountRaw, fallback);
    case "durationConstant":
      return readSafeUint(fields.durationMs, fallback);
    case "inventorySlotRef":
      return readSafeUint(fields.componentId, fallback);
    default:
      return fallback;
  }
}

function resolveAddressInput(
  nodesById: ReadonlyMap<string, FlowNode>,
  edges: readonly FlowEdge[],
  nodeId: string,
  handleId: string,
): string {
  const upstream = findIncomingNode(nodesById, edges, nodeId, handleId);
  if (upstream === null) {
    return readSafeAddress(undefined);
  }
  const fields = upstream.node.data.fields;
  if (upstream.node.type === "addressConstant") {
    return readSafeAddress(fields.address);
  }
  if (upstream.node.type === "entityRef") {
    return readSafeAddress(fields.entityId);
  }
  if (upstream.node.type === "manifestRef") {
    return readSafeAddress(fields.manifestId);
  }
  return readSafeAddress(undefined);
}

function resolveItemLabel(
  nodesById: ReadonlyMap<string, FlowNode>,
  edges: readonly FlowEdge[],
  nodeId: string,
): string {
  const upstream = findIncomingNode(nodesById, edges, nodeId, "type_id");
  if (upstream !== null && typeof upstream.node.data.fields.label === "string") {
    return upstream.node.data.fields.label;
  }
  return "Item";
}

function inferFlowKind(sink: V1SinkPlan, reqs: readonly V1RequirementSpec[]): V1FlowKind {
  if (sink.kind === "set-access-rule" || reqs.some((r) => r.kind === "custom-pay-or-emergency")) {
    return "pay-to-power";
  }
  if (reqs.some((r) => r.kind === "custom-rent-billboard" || r.kind === "builtin-metadata-edit")) {
    return "rentable-billboard";
  }
  if (reqs.some((r) => r.kind === "custom-killmail-bounty")) {
    return "killmail-bounty";
  }
  if (reqs.some((r) => r.kind === "custom-tribe-quota")) {
    return "tribe-rations";
  }
  if (reqs.some((r) => r.kind === "custom-dynamic-price")) {
    return "dynamic-pricing";
  }
  const cargoCount = reqs.filter((r) => r.kind === "builtin-deposit" || r.kind === "builtin-withdraw").length;
  if (cargoCount >= 2 || reqs.some((r) => r.kind === "custom-variant-purity")) {
    return "kit-bundler";
  }
  return "vending-buyback";
}

function buildMoveModuleSource(
  packageName: string,
  moduleName: string,
  reqs: readonly V1RequirementSpec[],
): { readonly source: string; readonly deps: readonly V1PackageName[] } {
  const deps = new Set<V1PackageName>(["core"]);
  const uses: string[] = [
    "use core::{request::Request, requirement::{Self, Requirement}};",
    "use std::internal;",
    "use sui::bcs;",
  ];
  const needsEntity = reqs.some(
    (r) => r.kind === "custom-dynamic-price" || r.kind === "custom-tribe-quota" || r.kind === "custom-pay-or-emergency",
  );
  const needsCoin = reqs.some(
    (r) =>
      r.kind === "custom-pay-coin"
      || r.kind === "custom-payout-coin"
      || r.kind === "custom-dynamic-price"
      || r.kind === "custom-tribe-quota"
      || r.kind === "custom-killmail-bounty"
      || r.kind === "custom-rent-billboard"
      || r.kind === "custom-pay-or-emergency",
  );
  const needsBalance = reqs.some((r) => r.kind === "custom-payout-coin" || r.kind === "custom-killmail-bounty");
  const needsClock = reqs.some(
    (r) => r.kind === "custom-tribe-quota" || r.kind === "custom-rent-billboard" || r.kind === "custom-pay-or-emergency",
  );
  const needsTable = reqs.some((r) => r.kind === "custom-tribe-quota" || r.kind === "custom-killmail-bounty");

  if (needsEntity) {
    uses.push("use core::entity::Entity;");
  }
  if (needsCoin) {
    uses.push("use sui::coin::{Self, Coin};");
  }
  if (needsBalance) {
    uses.push("use sui::balance::{Self, Balance};");
  }
  if (needsClock) {
    uses.push("use sui::clock::Clock;");
  }
  if (needsTable) {
    uses.push("use sui::table::{Self, Table};");
  }

  const hasDynamic = reqs.some((r) => r.kind === "custom-dynamic-price");
  const hasTribe = reqs.some((r) => r.kind === "custom-tribe-quota");
  const hasKillmail = reqs.some((r) => r.kind === "custom-killmail-bounty");
  const hasPurity = reqs.some((r) => r.kind === "custom-variant-purity");
  const hasPower = reqs.some((r) => r.kind === "custom-pay-or-emergency");

  if (hasDynamic) {
    deps.add("inventory");
    deps.add("variant");
    uses.push("use inventory::inventory;");
    uses.push("use std::string::String;");
    uses.push("use variant::variant;");
  }
  if (hasTribe || hasPower) {
    deps.add("character");
    uses.push("use character::identity;");
  }
  if (hasKillmail) {
    deps.add("killmail");
    uses.push("use killmail::record::Killmail;");
  }
  if (hasPurity) {
    deps.add("variant");
    uses.push("use variant::variant::{Self as item_variant, Variant};");
  }
  if (hasPower) {
    deps.add("power");
    uses.push("use core::manifest::Manifest;");
    uses.push("use power::power_grid;");
  }

  const blocks: string[] = [
    `module ${packageName}::${moduleName};`,
    "",
    ...uses,
    "",
    "#[error(code = 1)]",
    'const EInsufficientPayment: vector<u8> = b"Payment below required amount";',
    "#[error(code = 2)]",
    'const ESlippageExceeded: vector<u8> = b"Computed price exceeded buyer slippage cap";',
    "#[error(code = 3)]",
    'const EHostileTribe: vector<u8> = b"Caller tribe is blocked";',
    "#[error(code = 4)]",
    'const ECooldownActive: vector<u8> = b"Ration cooldown window is still active";',
    "#[error(code = 5)]",
    'const ECharacterOwnerMismatch: vector<u8> = b"Sender does not own the supplied Character";',
    "#[error(code = 6)]",
    'const EKillmailMismatch: vector<u8> = b"Killmail does not match bounty criteria";',
    "#[error(code = 7)]",
    'const EAlreadyClaimed: vector<u8> = b"Killmail bounty has already been claimed";',
    "#[error(code = 8)]",
    'const EPurityTooLow: vector<u8> = b"Item variant property is below minimum threshold";',
    "#[error(code = 9)]",
    'const EManifestMismatch: vector<u8> = b"Supplied Manifest does not match policy rule";',
    "#[error(code = 10)]",
    'const EInsufficientVaultBalance: vector<u8> = b"Vault balance is too low to pay out";',
    "",
  ];

  const emittedKinds = new Set<string>();

  for (const req of reqs) {
    if (emittedKinds.has(req.kind)) {
      continue;
    }
    emittedKinds.add(req.kind);

    if (req.kind === "custom-pay-coin") {
      blocks.push(
        `// @ff-node:${req.nodeId}`,
        "public struct PayCoin<phantom T> has drop {",
        "    price: u64,",
        "    recipient: address,",
        "}",
        "",
        "public fun pay_coin_requirement<T>(price: u64, recipient: address): Requirement {",
        "    requirement::from_config(option::none(), PayCoin<T> { price, recipient })",
        "}",
        "",
        "public fun satisfy_pay_coin<T>(req: &mut Request, mut payment: Coin<T>, ctx: &mut TxContext) {",
        "    let (r, frame) = req.take_next<PayCoin<T>>(internal::permit<PayCoin<T>>());",
        "    let mut reader = bcs::new(r.data());",
        "    let price = reader.peel_u64();",
        "    let recipient = reader.peel_address();",
        "    assert!(payment.value() >= price, EInsufficientPayment);",
        "    let paid = coin::split(&mut payment, price, ctx);",
        "    transfer::public_transfer(paid, recipient);",
        "    transfer::public_transfer(payment, ctx.sender());",
        "    frame.destroy_empty_frame();",
        "}",
        "",
      );
    } else if (req.kind === "custom-payout-coin") {
      blocks.push(
        `// @ff-node:${req.nodeId}`,
        "public struct PayoutCoin<phantom T> has drop {",
        "    payout: u64,",
        "}",
        "",
        "public struct BuybackVault<phantom T> has key {",
        "    id: UID,",
        "    owner: address,",
        "    balance: Balance<T>,",
        "}",
        "",
        "public fun create_buyback_vault<T>(ctx: &mut TxContext) {",
        "    transfer::share_object(BuybackVault<T> {",
        "        id: object::new(ctx),",
        "        owner: ctx.sender(),",
        "        balance: balance::zero<T>(),",
        "    });",
        "}",
        "",
        "public fun fund_buyback_vault<T>(vault: &mut BuybackVault<T>, funds: Coin<T>) {",
        "    vault.balance.join(funds.into_balance());",
        "}",
        "",
        "public fun payout_coin_requirement<T>(payout: u64): Requirement {",
        "    requirement::from_config(option::none(), PayoutCoin<T> { payout })",
        "}",
        "",
        "public fun satisfy_payout_coin<T>(vault: &mut BuybackVault<T>, req: &mut Request, ctx: &mut TxContext) {",
        "    let (r, frame) = req.take_next<PayoutCoin<T>>(internal::permit<PayoutCoin<T>>());",
        "    let mut reader = bcs::new(r.data());",
        "    let payout = reader.peel_u64();",
        "    assert!(vault.balance.value() >= payout, EInsufficientVaultBalance);",
        "    let out = coin::from_balance(vault.balance.split(payout), ctx);",
        "    transfer::public_transfer(out, ctx.sender());",
        "    frame.destroy_empty_frame();",
        "}",
        "",
      );
    } else if (req.kind === "custom-dynamic-price") {
      blocks.push(
        `// @ff-node:${req.nodeId}`,
        "public struct DynamicPriceCoin<phantom T> has drop {",
        "    component_id: u64,",
        "    type_id: u64,",
        "    variant_id: u64,",
        "    base_price: u64,",
        "    target_stock: u64,",
        "    recipient: address,",
        "}",
        "",
        "public fun dynamic_price_requirement<T>(",
        "    component_id: u64,",
        "    type_id: u64,",
        "    variant_id: u64,",
        "    base_price: u64,",
        "    target_stock: u64,",
        "    recipient: address,",
        "): Requirement {",
        "    requirement::from_config(option::none(), DynamicPriceCoin<T> {",
        "        component_id, type_id, variant_id, base_price, target_stock, recipient,",
        "    })",
        "}",
        "",
        "public fun satisfy_dynamic_price<T>(",
        "    entity: &Entity,",
        "    req: &mut Request,",
        "    tenant: String,",
        "    quantity: u64,",
        "    max_coin_paid: u64,",
        "    mut payment: Coin<T>,",
        "    ctx: &mut TxContext,",
        ") {",
        "    let (r, frame) = req.take_next<DynamicPriceCoin<T>>(internal::permit<DynamicPriceCoin<T>>());",
        "    let mut reader = bcs::new(r.data());",
        "    let component_id = reader.peel_u64();",
        "    let type_id = reader.peel_u64();",
        "    let variant_id = reader.peel_u64();",
        "    let base_price = reader.peel_u64();",
        "    let target_stock = reader.peel_u64();",
        "    let recipient = reader.peel_address();",
        "    let key = variant::new_key(tenant, type_id, variant_id);",
        "    let stock = inventory::balance_of(entity, component_id, key);",
        "    let denom = if (stock > 0) { stock } else { 1 };",
        "    let unit_price = (((base_price as u128) * (target_stock as u128)) / (denom as u128)) as u64;",
        "    let total_price = unit_price * quantity;",
        "    assert!(total_price <= max_coin_paid, ESlippageExceeded);",
        "    assert!(payment.value() >= total_price, EInsufficientPayment);",
        "    let paid = coin::split(&mut payment, total_price, ctx);",
        "    transfer::public_transfer(paid, recipient);",
        "    transfer::public_transfer(payment, ctx.sender());",
        "    frame.destroy_empty_frame();",
        "}",
        "",
      );
    } else if (req.kind === "custom-tribe-quota") {
      blocks.push(
        `// @ff-node:${req.nodeId}`,
        "public struct TribeQuotaOrPay<phantom T> has drop {",
        "    own_tribes: vector<u32>,",
        "    ally_tribes: vector<u32>,",
        "    hostile_tribes: vector<u32>,",
        "    own_price: u64,",
        "    ally_price: u64,",
        "    public_price: u64,",
        "    cooldown_ms: u64,",
        "    recipient: address,",
        "}",
        "",
        "public struct QuotaLedger has key {",
        "    id: UID,",
        "    owner: address,",
        "    last_claim_ms: Table<ID, u64>,",
        "}",
        "",
        "public fun create_quota_ledger(ctx: &mut TxContext) {",
        "    transfer::share_object(QuotaLedger {",
        "        id: object::new(ctx),",
        "        owner: ctx.sender(),",
        "        last_claim_ms: table::new<ID, u64>(ctx),",
        "    });",
        "}",
        "",
        "public fun tribe_quota_requirement<T>(",
        "    own_tribes: vector<u32>,",
        "    ally_tribes: vector<u32>,",
        "    hostile_tribes: vector<u32>,",
        "    own_price: u64,",
        "    ally_price: u64,",
        "    public_price: u64,",
        "    cooldown_ms: u64,",
        "    recipient: address,",
        "): Requirement {",
        "    requirement::from_config(option::none(), TribeQuotaOrPay<T> {",
        "        own_tribes, ally_tribes, hostile_tribes, own_price, ally_price, public_price, cooldown_ms, recipient,",
        "    })",
        "}",
        "",
        "public fun satisfy_tribe_quota_or_pay<T>(",
        "    character: &Entity,",
        "    ledger: &mut QuotaLedger,",
        "    req: &mut Request,",
        "    mut payment: Coin<T>,",
        "    clock: &Clock,",
        "    ctx: &mut TxContext,",
        ") {",
        "    let (r, frame) = req.take_next<TribeQuotaOrPay<T>>(internal::permit<TribeQuotaOrPay<T>>());",
        "    let mut reader = bcs::new(r.data());",
        "    let own_tribes = reader.peel_vec_u32();",
        "    let ally_tribes = reader.peel_vec_u32();",
        "    let hostile_tribes = reader.peel_vec_u32();",
        "    let own_price = reader.peel_u64();",
        "    let ally_price = reader.peel_u64();",
        "    let public_price = reader.peel_u64();",
        "    let cooldown_ms = reader.peel_u64();",
        "    let recipient = reader.peel_address();",
        "    assert!(identity::owner(character) == ctx.sender(), ECharacterOwnerMismatch);",
        "    let tribe = identity::tribe_id(character);",
        "    assert!(!hostile_tribes.contains(&tribe), EHostileTribe);",
        "    let price = if (own_tribes.contains(&tribe)) {",
        "        let char_id = object::id(character);",
        "        let now = clock.timestamp_ms();",
        "        if (ledger.last_claim_ms.contains(char_id)) {",
        "            let last = *ledger.last_claim_ms.borrow(char_id);",
        "            assert!(now >= last + cooldown_ms, ECooldownActive);",
        "            *ledger.last_claim_ms.borrow_mut(char_id) = now;",
        "        } else {",
        "            ledger.last_claim_ms.add(char_id, now);",
        "        };",
        "        own_price",
        "    } else if (ally_tribes.contains(&tribe)) {",
        "        ally_price",
        "    } else {",
        "        public_price",
        "    };",
        "    if (price > 0) {",
        "        assert!(payment.value() >= price, EInsufficientPayment);",
        "        let paid = coin::split(&mut payment, price, ctx);",
        "        transfer::public_transfer(paid, recipient);",
        "    };",
        "    transfer::public_transfer(payment, ctx.sender());",
        "    frame.destroy_empty_frame();",
        "}",
        "",
      );
    } else if (req.kind === "custom-killmail-bounty") {
      blocks.push(
        `// @ff-node:${req.nodeId}`,
        "public struct VerifyKillmailBounty<phantom T> has drop {",
        "    victim_id: u64,",
        "    system_id: u64,",
        "    min_ts: u64,",
        "    loss_type_filter: u8,",
        "    payout: u64,",
        "}",
        "",
        "public struct BountyVault<phantom T> has key {",
        "    id: UID,",
        "    owner: address,",
        "    balance: Balance<T>,",
        "    claimed: Table<ID, bool>,",
        "}",
        "",
        "public fun create_bounty_vault<T>(ctx: &mut TxContext) {",
        "    transfer::share_object(BountyVault<T> {",
        "        id: object::new(ctx),",
        "        owner: ctx.sender(),",
        "        balance: balance::zero<T>(),",
        "        claimed: table::new<ID, bool>(ctx),",
        "    });",
        "}",
        "",
        "public fun fund_bounty_vault<T>(vault: &mut BountyVault<T>, funds: Coin<T>) {",
        "    vault.balance.join(funds.into_balance());",
        "}",
        "",
        "public fun killmail_bounty_requirement<T>(",
        "    victim_id: u64,",
        "    system_id: u64,",
        "    min_ts: u64,",
        "    loss_type_filter: u8,",
        "    payout: u64,",
        "): Requirement {",
        "    requirement::from_config(option::none(), VerifyKillmailBounty<T> {",
        "        victim_id, system_id, min_ts, loss_type_filter, payout,",
        "    })",
        "}",
        "",
        "public fun satisfy_killmail_bounty<T>(",
        "    km: &Killmail,",
        "    vault: &mut BountyVault<T>,",
        "    req: &mut Request,",
        "    ctx: &mut TxContext,",
        ") {",
        "    let (r, frame) = req.take_next<VerifyKillmailBounty<T>>(internal::permit<VerifyKillmailBounty<T>>());",
        "    let mut reader = bcs::new(r.data());",
        "    let victim_id = reader.peel_u64();",
        "    let system_id = reader.peel_u64();",
        "    let min_ts = reader.peel_u64();",
        "    let loss_type_filter = reader.peel_u8();",
        "    let payout = reader.peel_u64();",
        "    if (victim_id > 0) {",
        "        assert!(km.victim_id().id() == victim_id, EKillmailMismatch);",
        "    };",
        "    if (system_id > 0) {",
        "        assert!(km.solar_system_id().id() == system_id, EKillmailMismatch);",
        "    };",
        "    assert!(km.kill_timestamp() >= min_ts, EKillmailMismatch);",
        "    if (loss_type_filter == 1) {",
        "        assert!(km.is_ship_loss(), EKillmailMismatch);",
        "    } else if (loss_type_filter == 2) {",
        "        assert!(km.is_structure_loss(), EKillmailMismatch);",
        "    };",
        "    let km_id = km.id();",
        "    assert!(!vault.claimed.contains(km_id), EAlreadyClaimed);",
        "    vault.claimed.add(km_id, true);",
        "    assert!(vault.balance.value() >= payout, EInsufficientVaultBalance);",
        "    let reward = coin::from_balance(vault.balance.split(payout), ctx);",
        "    transfer::public_transfer(reward, ctx.sender());",
        "    frame.destroy_empty_frame();",
        "}",
        "",
      );
    } else if (req.kind === "custom-variant-purity") {
      blocks.push(
        `// @ff-node:${req.nodeId}`,
        "public struct VariantMinProperty has drop {",
        "    property_id: u32,",
        "    min_value: u64,",
        "}",
        "",
        "public fun variant_purity_requirement(property_id: u32, min_value: u64): Requirement {",
        "    requirement::from_config(option::none(), VariantMinProperty { property_id, min_value })",
        "}",
        "",
        "public fun satisfy_variant_purity(v: &Variant, req: &mut Request) {",
        "    let (r, frame) = req.take_next<VariantMinProperty>(internal::permit<VariantMinProperty>());",
        "    let mut reader = bcs::new(r.data());",
        "    let property_id = reader.peel_u32();",
        "    let min_value = reader.peel_u64();",
        "    let prop_opt = item_variant::value_u64(v, property_id);",
        "    assert!(prop_opt.is_some(), EPurityTooLow);",
        "    assert!(*prop_opt.borrow() >= min_value, EPurityTooLow);",
        "    frame.destroy_empty_frame();",
        "}",
        "",
      );
    } else if (req.kind === "custom-rent-billboard") {
      blocks.push(
        `// @ff-node:${req.nodeId}`,
        "public struct RentBillboard<phantom T> has drop {",
        "    min_rent: u64,",
        "    duration_ms: u64,",
        "    buyout_bps: u64,",
        "    recipient: address,",
        "}",
        "",
        "public struct BillboardLease has key {",
        "    id: UID,",
        "    owner: address,",
        "    current_holder: address,",
        "    current_bid: u64,",
        "    expires_ms: u64,",
        "}",
        "",
        "public fun create_billboard_lease(ctx: &mut TxContext) {",
        "    transfer::share_object(BillboardLease {",
        "        id: object::new(ctx),",
        "        owner: ctx.sender(),",
        "        current_holder: ctx.sender(),",
        "        current_bid: 0,",
        "        expires_ms: 0,",
        "    });",
        "}",
        "",
        "public fun rent_billboard_requirement<T>(",
        "    min_rent: u64,",
        "    duration_ms: u64,",
        "    buyout_bps: u64,",
        "    recipient: address,",
        "): Requirement {",
        "    requirement::from_config(option::none(), RentBillboard<T> {",
        "        min_rent, duration_ms, buyout_bps, recipient,",
        "    })",
        "}",
        "",
        "public fun satisfy_rent_billboard<T>(",
        "    lease: &mut BillboardLease,",
        "    req: &mut Request,",
        "    mut payment: Coin<T>,",
        "    clock: &Clock,",
        "    ctx: &mut TxContext,",
        ") {",
        "    let (r, frame) = req.take_next<RentBillboard<T>>(internal::permit<RentBillboard<T>>());",
        "    let mut reader = bcs::new(r.data());",
        "    let min_rent = reader.peel_u64();",
        "    let duration_ms = reader.peel_u64();",
        "    let buyout_bps = reader.peel_u64();",
        "    let recipient = reader.peel_address();",
        "    let now = clock.timestamp_ms();",
        "    let required = if (now >= lease.expires_ms || lease.current_bid == 0) {",
        "        min_rent",
        "    } else {",
        "        let bumped = (((lease.current_bid as u128) * (buyout_bps as u128)) / 10_000) as u64;",
        "        if (bumped > min_rent) { bumped } else { min_rent }",
        "    };",
        "    assert!(payment.value() >= required, EInsufficientPayment);",
        "    let paid_val = payment.value();",
        "    let paid = coin::split(&mut payment, paid_val, ctx);",
        "    transfer::public_transfer(paid, recipient);",
        "    transfer::public_transfer(payment, ctx.sender());",
        "    lease.current_holder = ctx.sender();",
        "    lease.current_bid = paid_val;",
        "    lease.expires_ms = now + duration_ms;",
        "    frame.destroy_empty_frame();",
        "}",
        "",
      );
    } else if (req.kind === "custom-pay-or-emergency") {
      blocks.push(
        `// @ff-node:${req.nodeId}`,
        "public struct PayOrEmergencyFuel<phantom T> has drop {",
        "    floor_kg: u64,",
        "    fee: u64,",
        "    recipient: address,",
        "    manifest_id: ID,",
        "}",
        "",
        "public fun pay_or_emergency_requirement<T>(",
        "    floor_kg: u64,",
        "    fee: u64,",
        "    recipient: address,",
        "    manifest_id: ID,",
        "): Requirement {",
        "    requirement::from_config(option::none(), PayOrEmergencyFuel<T> {",
        "        floor_kg, fee, recipient, manifest_id,",
        "    })",
        "}",
        "",
        "public fun satisfy_pay_or_emergency<T>(",
        "    entity: &Entity,",
        "    manifest: &Manifest,",
        "    character: &Entity,",
        "    req: &mut Request,",
        "    mut payment: Coin<T>,",
        "    clock: &Clock,",
        "    ctx: &mut TxContext,",
        ") {",
        "    let (r, frame) = req.take_next<PayOrEmergencyFuel<T>>(internal::permit<PayOrEmergencyFuel<T>>());",
        "    let mut reader = bcs::new(r.data());",
        "    let floor_kg = reader.peel_u64();",
        "    let fee = reader.peel_u64();",
        "    let recipient = reader.peel_address();",
        "    let manifest_id = object::id_from_bytes(reader.peel_vec_u8());",
        "    assert!(object::id(manifest) == manifest_id, EManifestMismatch);",
        "    let fuel = power_grid::projected_fuel(entity, clock);",
        "    let is_officer = identity::owner(character) == ctx.sender() && manifest.contains(object::id(character));",
        "    let emergency = fuel < floor_kg && is_officer;",
        "    if (!emergency) {",
        "        assert!(payment.value() >= fee, EInsufficientPayment);",
        "        let paid = coin::split(&mut payment, fee, ctx);",
        "        transfer::public_transfer(paid, recipient);",
        "    };",
        "    transfer::public_transfer(payment, ctx.sender());",
        "    frame.destroy_empty_frame();",
        "}",
        "",
      );
    }
  }

  return { source: blocks.join("\n"), deps: [...deps] };
}

/**
 * Deterministically validates a Cycle 8 v1 typed-socket graph and emits both
 * its Move `edition = "2024"` Requirement package (when custom requirements are
 * wired) and its structured setup/terminal plan.
 */
export function emitV1FlowPlan(request: EmitV1FlowRequest): V1EmittedFlowPlan {
  const targetId = request.targetId ?? "testnet:dev";
  const bundle = request.manifestOverride ?? getV1WorldManifest(targetId);
  const coinType = resolveDefaultCoinType(bundle);
  const moduleName = sanitizeMoveIdent(request.moduleName, "frontier_v1_flow");
  const packageName = `ff_${moduleName}`;
  const diagnostics: V1FlowDiagnostic[] = [];

  if (!isV1Graph(request.nodes)) {
    diagnostics.push({
      nodeId: null,
      severity: "error",
      message: "Graph contains no Cycle 8 v1 nodes. Legacy turret graphs are read-only in v1.",
    });
  }

  for (const edge of request.edges) {
    const others = request.edges.filter((e) => e.id !== edge.id);
    if (createsCycle({ source: edge.source, target: edge.target }, others)) {
      diagnostics.push({
        nodeId: edge.target,
        severity: "error",
        message: "Graph contains a cycle; v1 dataflow graphs must be acyclic.",
      });
      break;
    }
  }

  const nodesById = new Map(request.nodes.map((n) => [n.id, n]));
  const sinkNodes = request.nodes.filter((n) => n.type === "exposeActionSink" || n.type === "setAccessRuleSink");

  if (sinkNodes.length === 0) {
    diagnostics.push({
      nodeId: null,
      severity: "error",
      message: "Connect at least one Requirement node to an Expose Action or Set Access Rule sink.",
    });
  } else if (sinkNodes.length > 1) {
    diagnostics.push({
      nodeId: sinkNodes[1].id,
      severity: "error",
      message: "One graph must target a single Expose Action or Set Access Rule sink.",
    });
  }

  if (diagnostics.some((d) => d.severity === "error")) {
    return {
      ok: false,
      flowKind: "vending-buyback",
      packageName,
      moduleName,
      moduleFileName: `${moduleName}.move`,
      targetId,
      coinType,
      movePublishRequired: false,
      moveSource: "",
      dependencies: ["core"],
      sink: null,
      requirements: [],
      sharedObjectsToInit: [],
      requiresDocking: false,
      diagnostics,
    };
  }

  const sinkNode = sinkNodes[0];
  const sinkFields = sinkNode.data.fields;
  const sink: V1SinkPlan = sinkNode.type === "exposeActionSink"
    ? {
        kind: "expose-action",
        nodeId: sinkNode.id,
        actionName: sanitizeActionName(sinkFields.actionName),
        openCargoIn: sinkFields.openCargoIn === true,
        openCargoOut: sinkFields.openCargoOut === true,
        terminalTitle: typeof sinkFields.terminalTitle === "string" && sinkFields.terminalTitle.trim().length > 0
          ? sinkFields.terminalTitle.trim()
          : "Station Terminal",
      }
    : {
        kind: "set-access-rule",
        nodeId: sinkNode.id,
        permission: VALID_PERMISSIONS.has(sinkFields.permission as V1AccessPermissionName)
          ? (sinkFields.permission as V1AccessPermissionName)
          : "OperateModule",
        actionScope: typeof sinkFields.actionScope === "string" && sinkFields.actionScope.trim().length > 0
          ? sanitizeActionName(sinkFields.actionScope)
          : null,
        terminalTitle: typeof sinkFields.terminalTitle === "string" && sinkFields.terminalTitle.trim().length > 0
          ? sinkFields.terminalTitle.trim()
          : "Power Control Terminal",
      };

  const reqSlots = sink.kind === "expose-action" ? ["req_1", "req_2", "req_3", "req_4", "req_5"] : ["req_1", "req_2"];
  const requirements: V1RequirementSpec[] = [];
  const sharedObjectsToInit = new Set<"BuybackVault" | "QuotaLedger" | "BountyVault" | "BillboardLease">();

  for (const slot of reqSlots) {
    const incoming = findIncomingNode(nodesById, request.edges, sinkNode.id, slot);
    if (incoming === null) {
      continue;
    }

    const reqNode = incoming.node;
    const fields = reqNode.data.fields;

    switch (reqNode.type) {
      case "withdrawRequirement": {
        const minQuantity = resolveNumericInput(nodesById, request.edges, reqNode.id, "min_qty", 1);
        const maxQuantity = resolveNumericInput(nodesById, request.edges, reqNode.id, "max_qty", minQuantity);
        requirements.push({
          kind: "builtin-withdraw",
          nodeId: reqNode.id,
          componentId: resolveNumericInput(nodesById, request.edges, reqNode.id, "component_id", 81),
          typeId: resolveNumericInput(nodesById, request.edges, reqNode.id, "type_id", 0),
          variantId: resolveNumericInput(nodesById, request.edges, reqNode.id, "variant_id", 0),
          minQuantity,
          maxQuantity: Math.max(minQuantity, maxQuantity),
          itemLabel: resolveItemLabel(nodesById, request.edges, reqNode.id),
        });
        break;
      }
      case "depositRequirement": {
        const minQuantity = resolveNumericInput(nodesById, request.edges, reqNode.id, "min_qty", 1);
        const maxQuantity = resolveNumericInput(nodesById, request.edges, reqNode.id, "max_qty", minQuantity);
        requirements.push({
          kind: "builtin-deposit",
          nodeId: reqNode.id,
          componentId: resolveNumericInput(nodesById, request.edges, reqNode.id, "component_id", 81),
          typeId: resolveNumericInput(nodesById, request.edges, reqNode.id, "type_id", 0),
          variantId: resolveNumericInput(nodesById, request.edges, reqNode.id, "variant_id", 0),
          minQuantity,
          maxQuantity: Math.max(minQuantity, maxQuantity),
          itemLabel: resolveItemLabel(nodesById, request.edges, reqNode.id),
        });
        break;
      }
      case "metadataEditRequirement": {
        requirements.push({ kind: "builtin-metadata-edit", nodeId: reqNode.id });
        break;
      }
      case "requireCoinPayment": {
        requirements.push({
          kind: "custom-pay-coin",
          nodeId: reqNode.id,
          priceRaw: resolveNumericInput(nodesById, request.edges, reqNode.id, "price", 1_000_000_000),
          recipient: resolveAddressInput(nodesById, request.edges, reqNode.id, "recipient"),
        });
        break;
      }
      case "payoutCoinFromVault": {
        sharedObjectsToInit.add("BuybackVault");
        requirements.push({
          kind: "custom-payout-coin",
          nodeId: reqNode.id,
          payoutRaw: resolveNumericInput(nodesById, request.edges, reqNode.id, "payout", 1_000_000_000),
        });
        break;
      }
      case "requireDynamicCoinPrice": {
        const curveEdge = findIncomingNode(nodesById, request.edges, reqNode.id, "unit_price");
        const curveNode = curveEdge?.node;
        const stockEdge = curveNode ? findIncomingNode(nodesById, request.edges, curveNode.id, "stock") : null;
        const stockNode = stockEdge?.node;
        requirements.push({
          kind: "custom-dynamic-price",
          nodeId: reqNode.id,
          componentId: stockNode ? resolveNumericInput(nodesById, request.edges, stockNode.id, "component_id", 81) : 81,
          typeId: stockNode ? resolveNumericInput(nodesById, request.edges, stockNode.id, "type_id", 88834) : 88834,
          variantId: stockNode ? resolveNumericInput(nodesById, request.edges, stockNode.id, "variant_id", 0) : 0,
          basePriceRaw: curveNode ? resolveNumericInput(nodesById, request.edges, curveNode.id, "base_price", 2_000_000_000) : 2_000_000_000,
          targetStock: curveNode ? resolveNumericInput(nodesById, request.edges, curveNode.id, "target_stock", 500) : 500,
          recipient: resolveAddressInput(nodesById, request.edges, reqNode.id, "recipient"),
        });
        break;
      }
      case "tribeQuotaOrPay": {
        sharedObjectsToInit.add("QuotaLedger");
        const routerEdge = findIncomingNode(nodesById, request.edges, reqNode.id, "allow")
          ?? findIncomingNode(nodesById, request.edges, reqNode.id, "price");
        const routerNode = routerEdge?.node;
        const ownNode = routerNode ? findIncomingNode(nodesById, request.edges, routerNode.id, "own_tribes")?.node : undefined;
        const allyNode = routerNode ? findIncomingNode(nodesById, request.edges, routerNode.id, "ally_tribes")?.node : undefined;
        const hostileNode = routerNode ? findIncomingNode(nodesById, request.edges, routerNode.id, "hostile_tribes")?.node : undefined;
        requirements.push({
          kind: "custom-tribe-quota",
          nodeId: reqNode.id,
          ownTribes: readTribeIds(ownNode?.data.fields.tribeIds),
          allyTribes: readTribeIds(allyNode?.data.fields.tribeIds),
          hostileTribes: readTribeIds(hostileNode?.data.fields.tribeIds),
          ownPriceRaw: readSafeUint(routerNode?.data.fields.ownPriceRaw, 0),
          allyPriceRaw: readSafeUint(routerNode?.data.fields.allyPriceRaw, 2_000_000_000),
          publicPriceRaw: readSafeUint(routerNode?.data.fields.publicPriceRaw, 10_000_000_000),
          cooldownMs: resolveNumericInput(nodesById, request.edges, reqNode.id, "cooldown_ms", 86_400_000),
          recipient: resolveAddressInput(nodesById, request.edges, reqNode.id, "recipient"),
        });
        break;
      }
      case "verifyKillmailBounty": {
        sharedObjectsToInit.add("BountyVault");
        const matcherNode = findIncomingNode(nodesById, request.edges, reqNode.id, "matches")?.node;
        const rawLoss = matcherNode?.data.fields.lossType;
        const lossType: "any" | "ship" | "structure" = rawLoss === "ship" || rawLoss === "structure" ? rawLoss : "any";
        requirements.push({
          kind: "custom-killmail-bounty",
          nodeId: reqNode.id,
          victimId: matcherNode ? resolveNumericInput(nodesById, request.edges, matcherNode.id, "victim_id", 0) : 0,
          systemId: matcherNode ? resolveNumericInput(nodesById, request.edges, matcherNode.id, "system_id", 0) : 0,
          minTs: matcherNode ? resolveNumericInput(nodesById, request.edges, matcherNode.id, "min_ts", 0) : 0,
          lossType,
          payoutRaw: resolveNumericInput(nodesById, request.edges, reqNode.id, "payout", 500_000_000_000),
        });
        break;
      }
      case "checkVariantPurity": {
        requirements.push({
          kind: "custom-variant-purity",
          nodeId: reqNode.id,
          propertyId: readSafeUint(fields.propertyId, 4),
          minPurity: resolveNumericInput(nodesById, request.edges, reqNode.id, "min_purity", 80),
        });
        break;
      }
      case "rentBillboardGate": {
        sharedObjectsToInit.add("BillboardLease");
        requirements.push({
          kind: "custom-rent-billboard",
          nodeId: reqNode.id,
          minRentRaw: resolveNumericInput(nodesById, request.edges, reqNode.id, "min_rent", 25_000_000_000),
          durationMs: resolveNumericInput(nodesById, request.edges, reqNode.id, "duration_ms", 86_400_000),
          buyoutBps: Math.max(10_000, readSafeUint(fields.buyoutBps, 12_000)),
          recipient: resolveAddressInput(nodesById, request.edges, reqNode.id, "recipient"),
        });
        break;
      }
      case "payOrEmergencyPolicyGate": {
        const fuelNode = findIncomingNode(nodesById, request.edges, reqNode.id, "low_fuel")?.node;
        const memberNode = findIncomingNode(nodesById, request.edges, reqNode.id, "is_officer")?.node;
        requirements.push({
          kind: "custom-pay-or-emergency",
          nodeId: reqNode.id,
          entityId: fuelNode ? resolveAddressInput(nodesById, request.edges, fuelNode.id, "entity") : readSafeAddress(undefined),
          floorKg: fuelNode ? resolveNumericInput(nodesById, request.edges, fuelNode.id, "floor_kg", 50_000_000_000) : 50_000_000_000,
          manifestId: memberNode ? resolveAddressInput(nodesById, request.edges, memberNode.id, "manifest") : readSafeAddress(undefined),
          feeRaw: resolveNumericInput(nodesById, request.edges, reqNode.id, "fee", 5_000_000_000),
          recipient: resolveAddressInput(nodesById, request.edges, reqNode.id, "recipient"),
        });
        break;
      }
      default: {
        diagnostics.push({
          nodeId: reqNode.id,
          severity: "error",
          message: `Unsupported requirement node type "${String(reqNode.type)}" connected to sink.`,
        });
      }
    }
  }

  if (requirements.length === 0) {
    diagnostics.push({
      nodeId: sinkNode.id,
      severity: "error",
      message: "Connect at least one Requirement node to the sink before compiling.",
    });
  }

  const movePublishRequired = request.nodes.some(
    (node) => typeof node.type === "string" && V1_CUSTOM_REQUIREMENT_NODE_TYPES.has(node.type),
  ) && requirements.some((req) => req.kind.startsWith("custom-"));

  const requiresDocking = requirements.some((req) => req.kind === "builtin-withdraw" || req.kind === "builtin-deposit");
  const flowKind = inferFlowKind(sink, requirements);

  if (diagnostics.some((d) => d.severity === "error")) {
    return {
      ok: false,
      flowKind,
      packageName,
      moduleName,
      moduleFileName: `${moduleName}.move`,
      targetId,
      coinType,
      movePublishRequired,
      moveSource: "",
      dependencies: ["core"],
      sink,
      requirements,
      sharedObjectsToInit: [...sharedObjectsToInit],
      requiresDocking,
      diagnostics,
    };
  }

  if (!movePublishRequired) {
    return {
      ok: true,
      flowKind,
      packageName,
      moduleName,
      moduleFileName: `${moduleName}.move`,
      targetId,
      coinType,
      movePublishRequired: false,
      moveSource: "",
      dependencies: ["core", "inventory"],
      sink,
      requirements,
      sharedObjectsToInit: [],
      requiresDocking,
      diagnostics,
    };
  }

  const { source, deps } = buildMoveModuleSource(packageName, moduleName, requirements);
  return {
    ok: true,
    flowKind,
    packageName,
    moduleName,
    moduleFileName: `${moduleName}.move`,
    targetId,
    coinType,
    movePublishRequired: true,
    moveSource: source,
    dependencies: deps,
    sink,
    requirements,
    sharedObjectsToInit: [...sharedObjectsToInit],
    requiresDocking,
    diagnostics,
  };
}
