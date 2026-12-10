import type { FlowNode, NodeDefinition, NodeFieldMap } from "../types/nodes";

export const V1_NODE_DEFINITIONS: readonly NodeDefinition[] = [
  // === 1. Constants & References ===
  {
    type: "itemTypeConstant",
    label: "Item Type",
    description: "Emit reusable type_id and variant_id constants that can fan out to stock readers and cargo requirements.",
    color: "var(--socket-value)",
    category: "static-data",
    sockets: [
      { id: "type_id", type: "typeId", position: "right", direction: "output", label: "type_id" },
      { id: "variant_id", type: "variantId", position: "right", direction: "output", label: "variant_id" },
    ],
  },
  {
    type: "numberConstant",
    label: "Number Constant",
    description: "Emit a reusable unsigned integer constant (quantity, stock target, ID, timestamp, or threshold).",
    color: "var(--socket-value)",
    category: "static-data",
    sockets: [
      { id: "value", type: "number", position: "right", direction: "output", label: "value" },
    ],
  },
  {
    type: "coinAmountConstant",
    label: "Coin Amount",
    description: "Emit a coin amount in base units (defaults to EVE when deployed, or SUI fallback).",
    color: "var(--socket-value)",
    category: "static-data",
    sockets: [
      { id: "amount", type: "coinAmount", position: "right", direction: "output", label: "amount" },
    ],
  },
  {
    type: "addressConstant",
    label: "Treasury Address",
    description: "Emit a recipient Sui address constant for payments and leases.",
    color: "var(--socket-entity)",
    category: "static-data",
    sockets: [
      { id: "address", type: "address", position: "right", direction: "output", label: "address" },
    ],
  },
  {
    type: "durationConstant",
    label: "Duration / Cooldown",
    description: "Emit a duration in milliseconds for cooldown windows and lease periods.",
    color: "var(--socket-value)",
    category: "static-data",
    sockets: [
      { id: "duration_ms", type: "durationMs", position: "right", direction: "output", label: "duration_ms" },
    ],
  },
  {
    type: "entityRef",
    label: "Entity Ref",
    description: "Reference a Creation or Character entity by object ID.",
    color: "var(--socket-entity)",
    category: "static-data",
    sockets: [
      { id: "entity", type: "entity", position: "right", direction: "output", label: "entity" },
    ],
  },
  {
    type: "inventorySlotRef",
    label: "Inventory Slot",
    description: "Emit the u64 component_id of an installed Inventory module.",
    color: "var(--socket-value)",
    category: "static-data",
    sockets: [
      { id: "component_id", type: "componentId", position: "right", direction: "output", label: "component_id" },
    ],
  },
  {
    type: "manifestRef",
    label: "Manifest Ref",
    description: "Reference a player-created ADR 0007 Manifest shared object.",
    color: "var(--socket-entity)",
    category: "static-data",
    sockets: [
      { id: "manifest", type: "manifest", position: "right", direction: "output", label: "manifest" },
    ],
  },
  {
    type: "tribeListConstant",
    label: "Tribe List",
    description: "Emit a vector of tribe IDs for own/allied/hostile tier routing.",
    color: "var(--socket-vector)",
    category: "static-data",
    sockets: [
      { id: "tribes", type: "tribeList", position: "right", direction: "output", label: "tribes" },
    ],
  },

  // === 2. On-Chain Readers & Logic ===
  {
    type: "readStockBalance",
    label: "Read Stock Balance",
    description: "Read live stack balance via inventory::balance_of inside a Move handler.",
    color: "var(--socket-entity)",
    category: "data-extractor",
    sockets: [
      { id: "type_id", type: "typeId", position: "left", direction: "input", label: "type_id" },
      { id: "variant_id", type: "variantId", position: "left", direction: "input", label: "variant_id" },
      { id: "component_id", type: "componentId", position: "left", direction: "input", label: "component_id" },
      { id: "stock", type: "number", position: "right", direction: "output", label: "stock" },
    ],
  },
  {
    type: "scarcityCurveMath",
    label: "Scarcity Curve Math",
    description: "Compute dynamic unit price = base_price * target_stock / max(stock, 1).",
    color: "var(--socket-entity)",
    category: "logic-gate",
    sockets: [
      { id: "stock", type: "number", position: "left", direction: "input", label: "stock" },
      { id: "base_price", type: "coinAmount", position: "left", direction: "input", label: "base_price" },
      { id: "target_stock", type: "number", position: "left", direction: "input", label: "target_stock" },
      { id: "unit_price", type: "coinAmount", position: "right", direction: "output", label: "unit_price" },
    ],
  },
  {
    type: "tribeTierRouter",
    label: "Tribe Tier Router",
    description: "Verify character::identity::owner == sender and route own/ally/hostile/public tiers.",
    color: "var(--socket-entity)",
    category: "logic-gate",
    sockets: [
      { id: "own_tribes", type: "tribeList", position: "left", direction: "input", label: "own_tribes" },
      { id: "ally_tribes", type: "tribeList", position: "left", direction: "input", label: "ally_tribes" },
      { id: "hostile_tribes", type: "tribeList", position: "left", direction: "input", label: "hostile_tribes" },
      { id: "allow", type: "boolean", position: "right", direction: "output", label: "allow" },
      { id: "price", type: "coinAmount", position: "right", direction: "output", label: "price" },
    ],
  },
  {
    type: "killmailMatcher",
    label: "Killmail Matcher",
    description: "Match a shared killmail::record::Killmail against victim, solar system, loss type, and start timestamp.",
    color: "var(--socket-entity)",
    category: "data-extractor",
    sockets: [
      { id: "victim_id", type: "number", position: "left", direction: "input", label: "victim_id" },
      { id: "system_id", type: "number", position: "left", direction: "input", label: "system_id" },
      { id: "min_ts", type: "number", position: "left", direction: "input", label: "min_ts" },
      { id: "matches", type: "boolean", position: "right", direction: "output", label: "matches" },
    ],
  },
  {
    type: "fuelBelowFloor",
    label: "Fuel Below Floor",
    description: "Read power_grid::projected_fuel(entity, clock) and emit true when below threshold.",
    color: "var(--socket-entity)",
    category: "data-extractor",
    sockets: [
      { id: "entity", type: "entity", position: "left", direction: "input", label: "entity" },
      { id: "floor_kg", type: "number", position: "left", direction: "input", label: "floor_kg" },
      { id: "low_fuel", type: "boolean", position: "right", direction: "output", label: "low_fuel" },
    ],
  },
  {
    type: "isManifestMember",
    label: "Is Manifest Member",
    description: "Check whether the caller's Character ID is listed on the referenced Manifest.",
    color: "var(--socket-entity)",
    category: "data-extractor",
    sockets: [
      { id: "manifest", type: "manifest", position: "left", direction: "input", label: "manifest" },
      { id: "is_member", type: "boolean", position: "right", direction: "output", label: "is_member" },
    ],
  },

  // === 3. Custom & Built-in v1 Requirement Builders ===
  {
    type: "requireCoinPayment",
    label: "Require Coin Payment",
    description: "Custom Move Requirement collecting Coin<T> (EVE or SUI) and forwarding to recipient.",
    color: "var(--brand-orange)",
    category: "requirement",
    sockets: [
      { id: "price", type: "coinAmount", position: "left", direction: "input", label: "price" },
      { id: "recipient", type: "address", position: "left", direction: "input", label: "recipient" },
      { id: "req", type: "requirement", position: "right", direction: "output", label: "req" },
    ],
  },
  {
    type: "payoutCoinFromVault",
    label: "Payout Coin from Vault",
    description: "Custom Move Requirement paying Coin<T> from an owner-funded shared BuybackVault.",
    color: "var(--brand-orange)",
    category: "requirement",
    sockets: [
      { id: "payout", type: "coinAmount", position: "left", direction: "input", label: "payout" },
      { id: "req", type: "requirement", position: "right", direction: "output", label: "req" },
    ],
  },
  {
    type: "requireDynamicCoinPrice",
    label: "Require Dynamic Coin",
    description: "Custom Move Requirement computing live scarcity price from inventory::balance_of with slippage cap.",
    color: "var(--brand-orange)",
    category: "requirement",
    sockets: [
      { id: "unit_price", type: "coinAmount", position: "left", direction: "input", label: "unit_price" },
      { id: "recipient", type: "address", position: "left", direction: "input", label: "recipient" },
      { id: "req", type: "requirement", position: "right", direction: "output", label: "req" },
    ],
  },
  {
    type: "tribeQuotaOrPay",
    label: "Tribe Quota / Pay Gate",
    description: "Custom Move Requirement enforcing per-character Clock cooldowns for own tribe and Coin<T> for allies/public.",
    color: "var(--brand-orange)",
    category: "requirement",
    sockets: [
      { id: "allow", type: "boolean", position: "left", direction: "input", label: "allow" },
      { id: "price", type: "coinAmount", position: "left", direction: "input", label: "price" },
      { id: "cooldown_ms", type: "durationMs", position: "left", direction: "input", label: "cooldown_ms" },
      { id: "recipient", type: "address", position: "left", direction: "input", label: "recipient" },
      { id: "req", type: "requirement", position: "right", direction: "output", label: "req" },
    ],
  },
  {
    type: "verifyKillmailBounty",
    label: "Verify Killmail Bounty",
    description: "Custom Move Requirement checking Killmail criteria, preventing double claims, and paying from BountyVault.",
    color: "var(--brand-orange)",
    category: "requirement",
    sockets: [
      { id: "matches", type: "boolean", position: "left", direction: "input", label: "matches" },
      { id: "payout", type: "coinAmount", position: "left", direction: "input", label: "payout" },
      { id: "req", type: "requirement", position: "right", direction: "output", label: "req" },
    ],
  },
  {
    type: "checkVariantPurity",
    label: "Check Variant Purity",
    description: "Custom Move Requirement asserting variant::value_u64(variant, property_id) >= min_purity.",
    color: "var(--brand-orange)",
    category: "requirement",
    sockets: [
      { id: "min_purity", type: "number", position: "left", direction: "input", label: "min_purity" },
      { id: "req", type: "requirement", position: "right", direction: "output", label: "req" },
    ],
  },
  {
    type: "rentBillboardGate",
    label: "Rent / Outbid Gate",
    description: "Custom Move Requirement enforcing lease expiry or buyout bump via Clock and transferring Coin<T>.",
    color: "var(--brand-orange)",
    category: "requirement",
    sockets: [
      { id: "min_rent", type: "coinAmount", position: "left", direction: "input", label: "min_rent" },
      { id: "duration_ms", type: "durationMs", position: "left", direction: "input", label: "duration_ms" },
      { id: "recipient", type: "address", position: "left", direction: "input", label: "recipient" },
      { id: "req", type: "requirement", position: "right", direction: "output", label: "req" },
    ],
  },
  {
    type: "payOrEmergencyPolicyGate",
    label: "Pay OR Emergency Gate",
    description: "Custom Move Policy Requirement passing when (low_fuel AND officer) OR Coin<T> fee is paid.",
    color: "var(--brand-orange)",
    category: "requirement",
    sockets: [
      { id: "low_fuel", type: "boolean", position: "left", direction: "input", label: "low_fuel" },
      { id: "is_officer", type: "boolean", position: "left", direction: "input", label: "is_officer" },
      { id: "fee", type: "coinAmount", position: "left", direction: "input", label: "fee" },
      { id: "recipient", type: "address", position: "left", direction: "input", label: "recipient" },
      { id: "req", type: "requirement", position: "right", direction: "output", label: "req" },
    ],
  },
  {
    type: "withdrawRequirement",
    label: "Withdraw Requirement",
    description: "Built-in v1 inventory::withdraw_requirement releasing exact item type, variant, and quantity bounds.",
    color: "var(--brand-orange)",
    category: "requirement",
    sockets: [
      { id: "type_id", type: "typeId", position: "left", direction: "input", label: "type_id" },
      { id: "variant_id", type: "variantId", position: "left", direction: "input", label: "variant_id" },
      { id: "min_qty", type: "number", position: "left", direction: "input", label: "min_qty" },
      { id: "max_qty", type: "number", position: "left", direction: "input", label: "max_qty" },
      { id: "component_id", type: "componentId", position: "left", direction: "input", label: "component_id" },
      { id: "req", type: "requirement", position: "right", direction: "output", label: "req" },
    ],
  },
  {
    type: "depositRequirement",
    label: "Deposit Requirement",
    description: "Built-in v1 inventory::deposit_requirement accepting exact item type, variant, and quantity bounds.",
    color: "var(--brand-orange)",
    category: "requirement",
    sockets: [
      { id: "type_id", type: "typeId", position: "left", direction: "input", label: "type_id" },
      { id: "variant_id", type: "variantId", position: "left", direction: "input", label: "variant_id" },
      { id: "min_qty", type: "number", position: "left", direction: "input", label: "min_qty" },
      { id: "max_qty", type: "number", position: "left", direction: "input", label: "max_qty" },
      { id: "component_id", type: "componentId", position: "left", direction: "input", label: "component_id" },
      { id: "req", type: "requirement", position: "right", direction: "output", label: "req" },
    ],
  },
  {
    type: "metadataEditRequirement",
    label: "Metadata Edit Req",
    description: "Built-in v1 metadata::edit_requirement allowing name, description, and url update.",
    color: "var(--brand-orange)",
    category: "requirement",
    sockets: [
      { id: "req", type: "requirement", position: "right", direction: "output", label: "req" },
    ],
  },

  // === 4. Action & Policy Sinks ===
  {
    type: "exposeActionSink",
    label: "Expose Action",
    description: "Register an ordered vector<Requirement> on an owned Creation via entity::enable_action.",
    color: "var(--socket-vector)",
    category: "sink",
    sockets: [
      { id: "req_1", type: "requirement", position: "left", direction: "input", label: "1 · req" },
      { id: "req_2", type: "requirement", position: "left", direction: "input", label: "2 · req" },
      { id: "req_3", type: "requirement", position: "left", direction: "input", label: "3 · req" },
      { id: "req_4", type: "requirement", position: "left", direction: "input", label: "4 · req" },
      { id: "req_5", type: "requirement", position: "left", direction: "input", label: "5 · req" },
    ],
  },
  {
    type: "setAccessRuleSink",
    label: "Set Access Rule",
    description: "Attach a custom Move Requirement to an ADR 0007 Entity permission via access::set_rule<P>.",
    color: "var(--socket-vector)",
    category: "sink",
    sockets: [
      { id: "req_1", type: "requirement", position: "left", direction: "input", label: "1 · rule" },
      { id: "req_2", type: "requirement", position: "left", direction: "input", label: "2 · rule" },
    ],
  },
];

export const V1_DEFAULT_FIELDS_BY_NODE_TYPE: Readonly<Partial<Record<string, NodeFieldMap>>> = {
  itemTypeConstant: { label: "Item", typeId: 88012, variantId: 0 },
  numberConstant: { label: "Quantity", value: 1 },
  coinAmountConstant: { label: "Price", amountRaw: 5_000_000_000, displayAmount: 5, coinSymbol: "EVE" },
  addressConstant: { label: "Owner Treasury", address: "0x0000000000000000000000000000000000000000000000000000000000000001" },
  durationConstant: { label: "24 Hours", durationMs: 86_400_000 },
  entityRef: { label: "Outpost", entityId: "0x00000000000000000000000000000000000000000000000000000000000000aa" },
  inventorySlotRef: { label: "Main Inventory", componentId: 81 },
  manifestRef: { label: "Officers Manifest", manifestId: "0x00000000000000000000000000000000000000000000000000000000000000cc" },
  tribeListConstant: { label: "Tribes", tribeIds: [98001] },
  tribeTierRouter: { ownPriceRaw: 0, allyPriceRaw: 2_000_000_000, publicPriceRaw: 10_000_000_000 },
  killmailMatcher: { lossType: "any" },
  checkVariantPurity: { propertyId: 4 },
  rentBillboardGate: { buyoutBps: 12_000 },
  exposeActionSink: { actionName: "custom_action", openCargoIn: false, openCargoOut: true, terminalTitle: "Station Terminal" },
  setAccessRuleSink: { permission: "OperateModule", actionScope: "", terminalTitle: "Power Control Terminal" },
};

const V1_NODE_TYPE_SET = new Set(V1_NODE_DEFINITIONS.map((def) => def.type));

export const V1_CUSTOM_REQUIREMENT_NODE_TYPES = new Set([
  "requireCoinPayment",
  "payoutCoinFromVault",
  "requireDynamicCoinPrice",
  "tribeQuotaOrPay",
  "verifyKillmailBounty",
  "checkVariantPurity",
  "rentBillboardGate",
  "payOrEmergencyPolicyGate",
]);

export function isV1NodeType(type: string): boolean {
  return V1_NODE_TYPE_SET.has(type);
}

export function getV1NodeDefinition(type: string): NodeDefinition | undefined {
  return V1_NODE_DEFINITIONS.find((def) => def.type === type);
}

export function isV1Graph(nodes: readonly Pick<FlowNode, "type">[]): boolean {
  return nodes.some((node) => typeof node.type === "string" && isV1NodeType(node.type));
}

export function isLegacyTurretGraph(nodes: readonly Pick<FlowNode, "type">[]): boolean {
  return nodes.length > 0 && !isV1Graph(nodes);
}
