import type { FlowEdge, FlowNode, NodeFieldMap } from "../types/nodes";
import { getV1NodeDefinition, V1_DEFAULT_FIELDS_BY_NODE_TYPE } from "./v1NodeDefinitions";

export type V1FlowKind =
  | "vending-buyback"
  | "dynamic-pricing"
  | "tribe-rations"
  | "killmail-bounty"
  | "kit-bundler"
  | "rentable-billboard"
  | "pay-to-power";

export interface V1ExampleFlowTemplate {
  readonly id: string;
  readonly flowKind: V1FlowKind;
  readonly name: string;
  readonly shortLabel: string;
  readonly description: string;
  readonly requiresDocking: boolean;
  readonly defaultMovePublishRequired: boolean;
  readonly nodes: readonly FlowNode[];
  readonly edges: readonly FlowEdge[];
}

function v1Node(
  id: string,
  type: string,
  x: number,
  y: number,
  fields: NodeFieldMap = {},
): FlowNode {
  const def = getV1NodeDefinition(type);
  if (def === undefined) {
    throw new Error(`Unknown v1 node type: ${type}`);
  }

  return {
    id,
    type,
    position: { x, y },
    data: {
      type: def.type,
      label: typeof fields.label === "string" ? fields.label : def.label,
      description: def.description,
      color: def.color,
      category: def.category,
      sockets: def.sockets,
      fields: {
        ...(V1_DEFAULT_FIELDS_BY_NODE_TYPE[type] ?? {}),
        ...fields,
      },
    },
  };
}

function v1Edge(
  id: string,
  source: string,
  sourceHandle: string,
  target: string,
  targetHandle: string,
): FlowEdge {
  return { id, source, sourceHandle, target, targetHandle, animated: true };
}

const DEFAULT_TREASURY = "0x000000000000000000000000000000000000000000000000000000000000cafe";

export const V1_EXAMPLE_FLOWS: readonly V1ExampleFlowTemplate[] = [
  // 1. EVE Vending Machine & Buyback Station
  {
    id: "v1-vending-buyback",
    flowKind: "vending-buyback",
    name: "01 · EVE Vending & Buyback",
    shortLabel: "Vending & Buyback",
    description: "Sell Reinforced Plates for Coin<T> (EVE/SUI) from a docked outpost and optionally buy back ore from a shared vault.",
    requiresDocking: true,
    defaultMovePublishRequired: true,
    nodes: [
      v1Node("item_plate", "itemTypeConstant", 40, 40, { label: "Item: Plates", typeId: 88012, variantId: 0 }),
      v1Node("qty_plate", "numberConstant", 40, 170, { label: "Qty: 20", value: 20 }),
      v1Node("inv_slot", "inventorySlotRef", 40, 270, { label: "Outpost Cargo", componentId: 81 }),
      v1Node("price_eve", "coinAmountConstant", 40, 370, { label: "Price: 5 EVE", amountRaw: 5_000_000_000, displayAmount: 5, coinSymbol: "EVE" }),
      v1Node("treasury", "addressConstant", 40, 470, { label: "Owner Treasury", address: DEFAULT_TREASURY }),
      v1Node("req_pay", "requireCoinPayment", 340, 320, {}),
      v1Node("req_wd", "withdrawRequirement", 340, 80, {}),
      v1Node("sink_action", "exposeActionSink", 660, 200, {
        actionName: "buy_plates",
        openCargoIn: false,
        openCargoOut: true,
        terminalTitle: "Outpost Plate Market",
      }),
    ],
    edges: [
      v1Edge("e1", "item_plate", "type_id", "req_wd", "type_id"),
      v1Edge("e2", "item_plate", "variant_id", "req_wd", "variant_id"),
      v1Edge("e3", "qty_plate", "value", "req_wd", "min_qty"),
      v1Edge("e4", "qty_plate", "value", "req_wd", "max_qty"),
      v1Edge("e5", "inv_slot", "component_id", "req_wd", "component_id"),
      v1Edge("e6", "price_eve", "amount", "req_pay", "price"),
      v1Edge("e7", "treasury", "address", "req_pay", "recipient"),
      v1Edge("e8", "req_pay", "req", "sink_action", "req_1"),
      v1Edge("e9", "req_wd", "req", "sink_action", "req_2"),
    ],
  },

  // 2. Stock-Aware Dynamic Pricing Vendor
  {
    id: "v1-dynamic-pricing",
    flowKind: "dynamic-pricing",
    name: "02 · Dynamic Stock Pricing",
    shortLabel: "Dynamic Pricing",
    description: "One Item Type constant fans out to both inventory::balance_of and withdraw_requirement, scaling price automatically as stock drops.",
    requiresDocking: true,
    defaultMovePublishRequired: true,
    nodes: [
      v1Node("item_fuel", "itemTypeConstant", 30, 40, { label: "Item: Fuel", typeId: 88834, variantId: 0 }),
      v1Node("inv_slot", "inventorySlotRef", 30, 165, { label: "Fuel Cargo", componentId: 81 }),
      v1Node("base_price", "coinAmountConstant", 30, 265, { label: "Base: 2 EVE", amountRaw: 2_000_000_000, displayAmount: 2, coinSymbol: "EVE" }),
      v1Node("target_stock", "numberConstant", 30, 365, { label: "Target: 500", value: 500 }),
      v1Node("min_qty", "numberConstant", 30, 465, { label: "Min: 1", value: 1 }),
      v1Node("max_qty", "numberConstant", 30, 555, { label: "Max: 50", value: 50 }),
      v1Node("treasury", "addressConstant", 30, 645, { label: "Owner Treasury", address: DEFAULT_TREASURY }),
      v1Node("read_stock", "readStockBalance", 300, 60, {}),
      v1Node("curve", "scarcityCurveMath", 550, 140, {}),
      v1Node("req_dyn", "requireDynamicCoinPrice", 800, 180, {}),
      v1Node("req_wd", "withdrawRequirement", 550, 390, {}),
      v1Node("sink_action", "exposeActionSink", 1060, 270, {
        actionName: "buy_fuel_dynamic",
        openCargoIn: false,
        openCargoOut: true,
        terminalTitle: "Dynamic Fuel Depot",
      }),
    ],
    edges: [
      v1Edge("e1", "item_fuel", "type_id", "read_stock", "type_id"),
      v1Edge("e2", "item_fuel", "variant_id", "read_stock", "variant_id"),
      v1Edge("e3", "inv_slot", "component_id", "read_stock", "component_id"),
      v1Edge("e4", "item_fuel", "type_id", "req_wd", "type_id"),
      v1Edge("e5", "item_fuel", "variant_id", "req_wd", "variant_id"),
      v1Edge("e6", "inv_slot", "component_id", "req_wd", "component_id"),
      v1Edge("e7", "min_qty", "value", "req_wd", "min_qty"),
      v1Edge("e8", "max_qty", "value", "req_wd", "max_qty"),
      v1Edge("e9", "read_stock", "stock", "curve", "stock"),
      v1Edge("e10", "base_price", "amount", "curve", "base_price"),
      v1Edge("e11", "target_stock", "value", "curve", "target_stock"),
      v1Edge("e12", "curve", "unit_price", "req_dyn", "unit_price"),
      v1Edge("e13", "treasury", "address", "req_dyn", "recipient"),
      v1Edge("e14", "req_dyn", "req", "sink_action", "req_1"),
      v1Edge("e15", "req_wd", "req", "sink_action", "req_2"),
    ],
  },

  // 3. Tribe-Tiered Logistics / Ration Dispenser
  {
    id: "v1-tribe-rations",
    flowKind: "tribe-rations",
    name: "03 · Tribe-Tiered Rations",
    shortLabel: "Tribe Rations",
    description: "Free daily rations for own tribe (Clock cooldown per Character), discounted fee for allies, blocked hostiles, retail for neutrals.",
    requiresDocking: true,
    defaultMovePublishRequired: true,
    nodes: [
      v1Node("own_tribes", "tribeListConstant", 30, 40, { label: "Own Tribe", tribeIds: [98001] }),
      v1Node("ally_tribes", "tribeListConstant", 30, 140, { label: "Allied Tribes", tribeIds: [98014, 98022] }),
      v1Node("hostile_tribes", "tribeListConstant", 30, 240, { label: "Hostile Tribes", tribeIds: [99100] }),
      v1Node("cooldown", "durationConstant", 30, 340, { label: "Cooldown: 24h", durationMs: 86_400_000 }),
      v1Node("treasury", "addressConstant", 30, 440, { label: "Corp Treasury", address: DEFAULT_TREASURY }),
      v1Node("item_ammo", "itemTypeConstant", 30, 540, { label: "Item: Ammo", typeId: 77210, variantId: 0 }),
      v1Node("qty_ammo", "numberConstant", 30, 665, { label: "Qty: 10", value: 10 }),
      v1Node("inv_slot", "inventorySlotRef", 30, 760, { label: "Armory Slot", componentId: 81 }),
      v1Node("router", "tribeTierRouter", 310, 120, { ownPriceRaw: 0, allyPriceRaw: 2_000_000_000, publicPriceRaw: 10_000_000_000 }),
      v1Node("req_quota", "tribeQuotaOrPay", 600, 180, {}),
      v1Node("req_wd", "withdrawRequirement", 600, 500, {}),
      v1Node("sink_action", "exposeActionSink", 900, 320, {
        actionName: "claim_rations",
        openCargoIn: false,
        openCargoOut: true,
        terminalTitle: "Corp Ration Dispenser",
      }),
    ],
    edges: [
      v1Edge("e1", "own_tribes", "tribes", "router", "own_tribes"),
      v1Edge("e2", "ally_tribes", "tribes", "router", "ally_tribes"),
      v1Edge("e3", "hostile_tribes", "tribes", "router", "hostile_tribes"),
      v1Edge("e4", "router", "allow", "req_quota", "allow"),
      v1Edge("e5", "router", "price", "req_quota", "price"),
      v1Edge("e6", "cooldown", "duration_ms", "req_quota", "cooldown_ms"),
      v1Edge("e7", "treasury", "address", "req_quota", "recipient"),
      v1Edge("e8", "item_ammo", "type_id", "req_wd", "type_id"),
      v1Edge("e9", "item_ammo", "variant_id", "req_wd", "variant_id"),
      v1Edge("e10", "qty_ammo", "value", "req_wd", "min_qty"),
      v1Edge("e11", "qty_ammo", "value", "req_wd", "max_qty"),
      v1Edge("e12", "inv_slot", "component_id", "req_wd", "component_id"),
      v1Edge("e13", "req_quota", "req", "sink_action", "req_1"),
      v1Edge("e14", "req_wd", "req", "sink_action", "req_2"),
    ],
  },

  // 4. Killmail Bounty Board / Trophy Vault
  {
    id: "v1-killmail-bounty",
    flowKind: "killmail-bounty",
    name: "04 · Killmail Bounty Vault",
    shortLabel: "Killmail Bounty",
    description: "Verify an on-chain shared Killmail against victim/system/timestamp, mark claimed once, and release Coin<T> payout (no docking required for coin-only bounty).",
    requiresDocking: false,
    defaultMovePublishRequired: true,
    nodes: [
      v1Node("victim", "numberConstant", 40, 40, { label: "Victim ID", value: 404921 }),
      v1Node("system", "numberConstant", 40, 140, { label: "System ID", value: 3000412 }),
      v1Node("since", "numberConstant", 40, 240, { label: "Start TS", value: 1765300000 }),
      v1Node("payout", "coinAmountConstant", 40, 340, { label: "Bounty: 500 EVE", amountRaw: 500_000_000_000, displayAmount: 500, coinSymbol: "EVE" }),
      v1Node("matcher", "killmailMatcher", 330, 110, { lossType: "ship" }),
      v1Node("req_bounty", "verifyKillmailBounty", 620, 200, {}),
      v1Node("sink_action", "exposeActionSink", 910, 200, {
        actionName: "claim_bounty",
        openCargoIn: false,
        openCargoOut: false,
        terminalTitle: "Public Killmail Bounty Board",
      }),
    ],
    edges: [
      v1Edge("e1", "victim", "value", "matcher", "victim_id"),
      v1Edge("e2", "system", "value", "matcher", "system_id"),
      v1Edge("e3", "since", "value", "matcher", "min_ts"),
      v1Edge("e4", "matcher", "matches", "req_bounty", "matches"),
      v1Edge("e5", "payout", "amount", "req_bounty", "payout"),
      v1Edge("e6", "req_bounty", "req", "sink_action", "req_1"),
    ],
  },

  // 5. Multi-Material Kit Bundler / Crafting Exchange
  {
    id: "v1-kit-bundler",
    flowKind: "kit-bundler",
    name: "05 · Multi-Material Kit Bundler",
    shortLabel: "Kit Bundler",
    description: "Atomic multi-input to multi-output recipe exchange. Fixed-variant recipes compile on the zero-Move fast path; wire Check Variant Purity to enforce material quality.",
    requiresDocking: true,
    defaultMovePublishRequired: false,
    nodes: [
      v1Node("inv_slot", "inventorySlotRef", 30, 40, { label: "Workshop Cargo", componentId: 81 }),
      v1Node("in_ore", "itemTypeConstant", 30, 140, { label: "In 1: Iron Ore", typeId: 60101, variantId: 0 }),
      v1Node("qty_ore", "numberConstant", 30, 265, { label: "Qty: 50", value: 50 }),
      v1Node("in_carbon", "itemTypeConstant", 30, 365, { label: "In 2: Carbon", typeId: 60109, variantId: 0 }),
      v1Node("qty_carbon", "numberConstant", 30, 490, { label: "Qty: 20", value: 20 }),
      v1Node("out_plates", "itemTypeConstant", 30, 590, { label: "Out 1: Plates", typeId: 88012, variantId: 0 }),
      v1Node("qty_plates", "numberConstant", 30, 715, { label: "Qty: 10", value: 10 }),
      v1Node("out_lenses", "itemTypeConstant", 30, 815, { label: "Out 2: Lenses", typeId: 55, variantId: 0 }),
      v1Node("qty_lenses", "numberConstant", 30, 940, { label: "Qty: 2", value: 2 }),
      v1Node("dep_ore", "depositRequirement", 360, 120, {}),
      v1Node("dep_carbon", "depositRequirement", 360, 340, {}),
      v1Node("wd_plates", "withdrawRequirement", 360, 560, {}),
      v1Node("wd_lenses", "withdrawRequirement", 360, 780, {}),
      v1Node("sink_action", "exposeActionSink", 700, 420, {
        actionName: "craft_pvp_kit",
        openCargoIn: true,
        openCargoOut: true,
        terminalTitle: "PvP Kit Assembly Station",
      }),
    ],
    edges: [
      v1Edge("e1", "in_ore", "type_id", "dep_ore", "type_id"),
      v1Edge("e2", "in_ore", "variant_id", "dep_ore", "variant_id"),
      v1Edge("e3", "qty_ore", "value", "dep_ore", "min_qty"),
      v1Edge("e4", "qty_ore", "value", "dep_ore", "max_qty"),
      v1Edge("e5", "inv_slot", "component_id", "dep_ore", "component_id"),
      v1Edge("e6", "in_carbon", "type_id", "dep_carbon", "type_id"),
      v1Edge("e7", "in_carbon", "variant_id", "dep_carbon", "variant_id"),
      v1Edge("e8", "qty_carbon", "value", "dep_carbon", "min_qty"),
      v1Edge("e9", "qty_carbon", "value", "dep_carbon", "max_qty"),
      v1Edge("e10", "inv_slot", "component_id", "dep_carbon", "component_id"),
      v1Edge("e11", "out_plates", "type_id", "wd_plates", "type_id"),
      v1Edge("e12", "out_plates", "variant_id", "wd_plates", "variant_id"),
      v1Edge("e13", "qty_plates", "value", "wd_plates", "min_qty"),
      v1Edge("e14", "qty_plates", "value", "wd_plates", "max_qty"),
      v1Edge("e15", "inv_slot", "component_id", "wd_plates", "component_id"),
      v1Edge("e16", "out_lenses", "type_id", "wd_lenses", "type_id"),
      v1Edge("e17", "out_lenses", "variant_id", "wd_lenses", "variant_id"),
      v1Edge("e18", "qty_lenses", "value", "wd_lenses", "min_qty"),
      v1Edge("e19", "qty_lenses", "value", "wd_lenses", "max_qty"),
      v1Edge("e20", "inv_slot", "component_id", "wd_lenses", "component_id"),
      v1Edge("e21", "dep_ore", "req", "sink_action", "req_1"),
      v1Edge("e22", "dep_carbon", "req", "sink_action", "req_2"),
      v1Edge("e23", "wd_plates", "req", "sink_action", "req_3"),
      v1Edge("e24", "wd_lenses", "req", "sink_action", "req_4"),
    ],
  },

  // 6. Rentable & Auctionable Station Billboard
  {
    id: "v1-rentable-billboard",
    flowKind: "rentable-billboard",
    name: "06 · Rentable Station Billboard",
    shortLabel: "Rentable Billboard",
    description: "Lease or outbid a Creation's in-game name, description, and URL for 24h via metadata::edit_requirement. Zero docking required.",
    requiresDocking: false,
    defaultMovePublishRequired: true,
    nodes: [
      v1Node("min_rent", "coinAmountConstant", 40, 40, { label: "Min Rent: 25 EVE", amountRaw: 25_000_000_000, displayAmount: 25, coinSymbol: "EVE" }),
      v1Node("lease_win", "durationConstant", 40, 150, { label: "Lease: 24h", durationMs: 86_400_000 }),
      v1Node("treasury", "addressConstant", 40, 260, { label: "Owner Treasury", address: DEFAULT_TREASURY }),
      v1Node("req_rent", "rentBillboardGate", 350, 90, { buyoutBps: 12_000 }),
      v1Node("req_meta", "metadataEditRequirement", 350, 290, {}),
      v1Node("sink_action", "exposeActionSink", 680, 180, {
        actionName: "rent_billboard",
        openCargoIn: false,
        openCargoOut: false,
        terminalTitle: "Station Billboard Console",
      }),
    ],
    edges: [
      v1Edge("e1", "min_rent", "amount", "req_rent", "min_rent"),
      v1Edge("e2", "lease_win", "duration_ms", "req_rent", "duration_ms"),
      v1Edge("e3", "treasury", "address", "req_rent", "recipient"),
      v1Edge("e4", "req_rent", "req", "sink_action", "req_1"),
      v1Edge("e5", "req_meta", "req", "sink_action", "req_2"),
    ],
  },

  // 7. Pay-to-Power & Emergency Load-Shedding Policy
  {
    id: "v1-pay-to-power",
    flowKind: "pay-to-power",
    name: "07 · Pay-to-Power & Shedding",
    shortLabel: "Pay-to-Power",
    description: "ADR 0007 access::set_rule<OperateModule> letting officers shed loads when projected_fuel < floor OR visitors pay Coin<T> to activate modules.",
    requiresDocking: false,
    defaultMovePublishRequired: true,
    nodes: [
      v1Node("outpost", "entityRef", 30, 40, { label: "Outpost #14", entityId: "0x00000000000000000000000000000000000000000000000000000000000000aa" }),
      v1Node("fuel_floor", "numberConstant", 30, 140, { label: "Floor: 50 kg", value: 50_000_000_000 }),
      v1Node("officers", "manifestRef", 30, 240, { label: "Officers Manifest", manifestId: "0x00000000000000000000000000000000000000000000000000000000000000cc" }),
      v1Node("power_fee", "coinAmountConstant", 30, 340, { label: "Fee: 5 EVE", amountRaw: 5_000_000_000, displayAmount: 5, coinSymbol: "EVE" }),
      v1Node("treasury", "addressConstant", 30, 440, { label: "Owner Treasury", address: DEFAULT_TREASURY }),
      v1Node("low_fuel", "fuelBelowFloor", 320, 70, {}),
      v1Node("is_officer", "isManifestMember", 320, 230, {}),
      v1Node("req_policy", "payOrEmergencyPolicyGate", 610, 180, {}),
      v1Node("sink_policy", "setAccessRuleSink", 910, 180, {
        permission: "OperateModule",
        actionScope: "",
        terminalTitle: "Outpost Power Terminal",
      }),
    ],
    edges: [
      v1Edge("e1", "outpost", "entity", "low_fuel", "entity"),
      v1Edge("e2", "fuel_floor", "value", "low_fuel", "floor_kg"),
      v1Edge("e3", "officers", "manifest", "is_officer", "manifest"),
      v1Edge("e4", "low_fuel", "low_fuel", "req_policy", "low_fuel"),
      v1Edge("e5", "is_officer", "is_member", "req_policy", "is_officer"),
      v1Edge("e6", "power_fee", "amount", "req_policy", "fee"),
      v1Edge("e7", "treasury", "address", "req_policy", "recipient"),
      v1Edge("e8", "req_policy", "req", "sink_policy", "req_1"),
    ],
  },
];

export function getV1ExampleFlow(idOrKind: string): V1ExampleFlowTemplate | undefined {
  return V1_EXAMPLE_FLOWS.find((flow) => flow.id === idOrKind || flow.flowKind === idOrKind);
}
