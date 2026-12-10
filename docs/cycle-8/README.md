# 1. Cycle 8 composition gallery

[Open the styled HTML compositions](index.html) directly in a browser from a local checkout. No build or dev server is needed.

These notes accompany **non-functional visual design previews**, not importable graphs or committed release features. All seven compositions target the active **`evefrontier/world-contracts` `main` (`v1.1.25`)** codebase and follow three core requirements:

1. **Player-owned & player-executable:** Every composition runs end-to-end with ordinary player wallets, owned `AccessCap`s, `ManifestCap`s, `Coin<EVE>`, and player-published Move packages while reading public on-chain world state (`Killmail`, `Character` `Identity`, `Inventory` balances, `PowerGrid` views, `Variant` properties, and in-game docking).
2. **True node-based low-code with typed sockets:** Constants (`Item Type` outputting `type_id` and `variant_id`, `Number`, `EVE Amount`, `Tribe List`, `Manifest`, `Address`, `Duration`) are first-class nodes with typed output sockets that wire into logic/extractor nodes and into `Requirement`, `Action`, and `Policy` sink nodes, matching [`docs/DESIGN-SYSTEM.md`](../DESIGN-SYSTEM.md).
3. **Executable outside Frontier Flow:** Each composition emits both on-chain artifacts (Move `Requirement` package + owner setup PTB) and a **player-facing static terminal** deployable to **Walrus Sites** (or downloadable standalone HTML, reusing the `@mysten/walrus` client already in [`src/utils/walrusGraphClient.ts`](../../src/utils/walrusGraphClient.ts)) and linkable from the Creation’s on-chain `metadata::Metadata.url`.

## 1.1. Socket types

Socket colours inherit directly from [`docs/DESIGN-SYSTEM.md`](../DESIGN-SYSTEM.md):

| Socket type | Token | Move / graph role |
| --- | --- | --- |
| `Value` | `--socket-value` (`#1abc9c`) | `u64` numbers, `type_id`, `variant_id`, quantities, `Coin<EVE>` prices, timestamps, cooldowns |
| `Entity` | `--socket-entity` (`#54a0ff`) | Entities (`Creation`, `Character`), `Killmail`, `Manifest`, `Vault`, addresses |
| `Signal` | `--socket-signal` (`#fafae5`) | Boolean gates, condition pass/fail, eligibility checks |
| `Vector` | `--socket-vector` (`#9b59b6`) | Ordered `Requirement` pipelines, `Tribe List`, `Item` bundles |

## 1.2. Composition index

| # | Composition | Custom Move `Requirement`? | Docked ship required? | Key v1 `main` primitives |
| --- | --- | --- | --- | --- |
| 1 | [EVE Vending Machine & Buyback](#21-eve-vending-machine--buyback-station) | Yes (`PayEve`, `PayoutEve`) | Yes (cargo transfer) | `currency::EVE`, `inventory::{deposit,withdraw}`, `entity::enable_action`, `access::set_rule` |
| 2 | [Stock-Aware Dynamic Pricing Vendor](#22-stock-aware-dynamic-pricing-vendor) | Yes (`DynamicPriceEve`) | Yes (cargo transfer) | `inventory::balance_of`, `currency::EVE`, `inventory::withdraw` |
| 3 | [Tribe-Tiered Ration Dispenser](#23-tribe-tiered-logistics--ration-dispenser) | Yes (`TribeQuotaOrPay`) | Yes (cargo transfer) | `character::identity::{tribe_id,owner}`, `sui::clock::Clock`, `inventory::withdraw` |
| 4 | [Killmail Bounty Board / Trophy Vault](#24-killmail-bounty-board--trophy-vault) | Yes (`VerifyKillmailBounty`) | Only for item trophy (no for EVE) | `killmail::record::*`, `currency::EVE` or `inventory::withdraw` |
| 5 | [Multi-Material Kit Bundler](#25-multi-material-kit-bundler--crafting-exchange) | Optional (`VariantMinProperty` + fee) | Yes (cargo transfer) | Ordered `inventory::{deposit,withdraw}_requirement`, `variant::value_u64` |
| 6 | [Rentable Station Billboard](#26-rentable--auctionable-station-billboard) | Yes (`RentBillboard`) | **No** (any wallet anywhere) | `metadata::edit_requirement`, `metadata::edit`, `currency::EVE`, `sui::clock::Clock` |
| 7 | [Pay-to-Power & Emergency Load-Shedding](#27-pay-to-power--emergency-load-shedding-policy) | Yes (`PayOrEmergencyFuel`) | **No** (remote grid control) | `access::set_rule<OperateModule>`, `power_grid::projected_fuel`, `grid_load::set_desired_state`, `core::manifest` |

---

# 2. Compositions

## 2.1. EVE Vending Machine & Buyback Station

**Player goal:** Run an automated outpost storefront that sells plates for `Coin<EVE>` and buys back raw ore from visiting pilots out of a funded `Coin<EVE>` vault—no clumsy 1-for-1 barter and no owner intervention per trade.

```text
[Item Type: Plate]── type_id, variant_id ──┐
[Qty: 20 units]───── quantity ─────────────┼──► [Withdraw Requirement] ── req ──┐
[Inventory: Outpost] component_id ─────────┘                                    │
                                                                                ├──► [Expose Action]
[EVE Price: 5 EVE]── price ────────────────┐                                    │      "buy_plates"
[Owner Treasury]──── recipient ────────────┴──► [Require EVE Payment] ── req ──┘      + CargoOut rule []
```

*(The companion `"sell_ore"` buyback lane wires `Item Type: Ore` + `Min/Max Qty` into `[Deposit Requirement]`, followed by `[Payout EVE from Vault]` funded by the owner.)*

- **Compiles & deploys:** Generates a Move package defining `PayEve` and `PayoutEve` requirements (using `core::requirement::from_config` and `core::request::take_next`) plus a shared `BuybackVault` holding `Balance<EVE>`. The owner setup PTB calls `entity::enable_action` for `"buy_plates"` and `"sell_ore"`, and `access::set_rule<CargoOut>` / `access::set_rule<CargoIn>` scoped to those action names with empty rules `[]` so general station cargo stays locked.
- **External execution (Walrus terminal):** Publishes a static storefront page to Walrus Sites and sets `metadata::Metadata.url` on the outpost. Visiting pilots see live stock (`inventory::balance_of`) and two buttons: **Buy 20 Plates (5 EVE)** and **Sell Ore (0.4 EVE/unit)**. One wallet signature runs `entity::interact` → `pay_eve` → `inventory::withdraw` → `access::resolve` → `grid_load::assert_online` → `inventory::deposit` (into docked ship) → `entity::complete_request`.

## 2.2. Stock-Aware Dynamic Pricing Vendor

**Player goal:** Operate a remote frontier supply depot whose price rises automatically when stock runs low and drops when restocked, without manually reconfiguring the station.

```text
[Item Type: Fuel]───┬── type_id, variant_id ──► [Read Stock Balance] ── stock ─┐
                    │                           (inventory::balance_of)        │
                    │                                                          ├──► [Scarcity Curve Math] ── unit_price ─┐
[Base Price: 2 EVE]─┼──────────────────────────────────────────────────────────┤    base * target / max(stock, 1)           │
[Target Stock: 500]─┼──────────────────────────────────────────────────────────┘                                            │
[Owner Treasury]────┼───────────────────────────────────────────────────────────────────────────────────────────────────────┤
                    │                                                                                                       ▼
                    └── type_id, variant_id ──► [Withdraw Requirement] ── req ──┐                                 [Require Dynamic EVE]
[Qty: 1..50]─────────── min/max qty ──────────┘                                 ├──► [Expose Action: "buy_fuel_dynamic"] ◄── req ──┘
```

- **Compiles & deploys:** Notice the single `Item Type: Fuel` constant node fans out to **both** `[Read Stock Balance]` and `[Withdraw Requirement]`—a core advantage of socketed constants. The generated Move handler `DynamicPriceEve` calls `inventory::balance_of(entity, component_id, variant_key)` live inside the transaction, asserts the paid `Coin<EVE>` meets the computed curve price, and forwards payment to the owner’s treasury.
- **External execution (Walrus terminal):** Displays the live price curve, current stock level, and an amount slider (`1–50`). Before signing, the terminal quotes the exact EVE cost and includes a slippage cap (`max_eve_paid`) in the PTB call so a front-running purchase cannot overcharge the buyer.

## 2.3. Tribe-Tiered Logistics / Ration Dispenser

**Player goal:** Supply corp/tribe pilots with free daily rations (ammo/plates/fuel) up to a per-character cooldown, give allied tribes a discount, block hostile tribes, and charge neutrals full retail.

```text
[Tribe List: Own]──── own_tribes ──┐
[Tribe List: Allies]─ ally_tribes ─┼──► [Tribe Tier Router] ── price (u64) ──┐
[Tribe List: Hostile] blocked ─────┤      (character::identity::tribe_id     │
[Prices: 0 / 2 / 10]─ tier_prices ─┘       & owner == ctx.sender())          │
                                                                             ├──► [Tribe Quota / Pay Req] ── req ──┐
[Cooldown: 24h]────── window_ms ─────────────────────────────────────────────┘      (Table<ID, last_claim_ms>      │
                                                                                     + Clock)                      ├──► [Expose Action]
[Item Type: Plates]── type_id, variant_id ──► [Withdraw Requirement] ─────────────────────────────────────── req ──┘      "claim_rations"
[Qty: 10 units]────── quantity ─────────────┘
```

- **Compiles & deploys:** Generates a Move package holding a shared `QuotaLedger` (`Table<ID, u64>` keyed by `Character` entity ID). The handler verifies the caller owns the supplied `Character` (`character::identity::owner(&character) == ctx.sender()`), reads `character::identity::tribe_id(&character)`, checks `Clock::timestamp_ms` against the cooldown window for free tribe claims, rejects listed hostile tribes, or collects the allied/neutral `Coin<EVE>` fee.
- **External execution (Walrus terminal):** Connects the pilot’s wallet, detects their `Character` entity and tribe, displays their exact tier (**Tribe Free — Ready** / **Cooldown 04h 12m** / **Ally 2 EVE** / **Public 10 EVE**), and runs the atomic withdraw-to-ship PTB.

## 2.4. Killmail Bounty Board / Trophy Vault

**Player goal:** Post a trustless bounty on a rival pilot, hostile structure loss, or contested solar system so any hunter who delivers a verified on-chain `Killmail` claims `Coin<EVE>` (or a trophy item from station stock) automatically.

```text
[Target Victim ID]─── victim_id ────┐
[Solar System ID]──── system_id ────┼──► [Killmail Matcher] ── matches (Signal) ──┐
[Loss Type: Ship]──── loss_type ────┤      (killmail::record::*)                   │
[Start Timestamp]──── min_time_ms ──┘                                              ├──► [Verify Killmail Req] ── req ──┐
[Bounty Vault: 500]── payout_eve ──────────────────────────────────────────────────┘      (marks killmail_id             │
                                                                                           claimed in Table)             ├──► [Expose Action]
[Item Type: Trophy]── type_id, variant_id ──► [Withdraw Requirement (optional)] ────────────────────────────────── req ──┘      "claim_bounty"
```

- **Compiles & deploys:** CCP’s backend creates shared `killmail::record::Killmail` objects; players read them permissionlessly. The compiled Move handler checks `victim_id`, `solar_system_id`, `loss_type`, and `kill_timestamp >= min_time_ms`, ensures `killmail::record::id(&killmail)` is not already in `ClaimedKillmails: Table<ID, bool>`, and either pays `Coin<EVE>` directly from the bounty vault (no docking required!) or chains an optional `inventory::withdraw_requirement` for a docked trophy pickup.
- **External execution (Walrus terminal):** Public bounty board page listing active targets, remaining EVE pool, and already-claimed killmails. A hunter pastes or selects their `Killmail` object ID from their wallet/indexer feed and clicks **Claim Bounty** to settle atomically.

## 2.5. Multi-Material Kit Bundler / Crafting Exchange

**Player goal:** Exchange a full recipe of multiple input materials (plus an optional crafting fee and minimum `Variant` purity check) for a pre-packed multi-item kit in one atomic transaction.

```text
[Item Type: Ore]───── type_id, variant_id ─┐
[Qty: 50]──────────── quantity ────────────┼──► [Deposit Req #1] ────── req ──┐
[Min Purity: 80]───── threshold ───────────┴──► [Variant Property Req] ─ req ─┤
                                                                              │
[Item Type: Carbon]── type_id, variant_id ─┐                                  ├──► [Expose Action]
[Qty: 20]──────────── quantity ────────────┴──► [Deposit Req #2] ────── req ──┤      "craft_pvp_kit"
                                                                              │      (ordered vector)
[Item Type: Plates]── type_id, variant_id ─┐                                  │
[Qty: 10]──────────── quantity ────────────┴──► [Withdraw Req #1] ───── req ──┤
[Item Type: Lenses]── type_id, variant_id ─┐                                  │
[Qty: 2]───────────── quantity ────────────┴──► [Withdraw Req #2] ───── req ──┘
```

- **Compiles & deploys:** For fixed variants and zero fee, **no Move package is required**—the graph compiles straight into an owner setup PTB calling `entity::enable_action` with the ordered `vector<Requirement>` plus action-scoped `CargoIn`/`CargoOut` rules. Adding the optional `[Variant Property Req]` (checking `variant::value_u64(&variant, property_id) >= min_purity`) or a `Coin<EVE>` service fee automatically adds a tiny Move `Requirement` module.
- **External execution (Walrus terminal):** Shows a recipe checklist against the pilot’s docked ship cargo ("50/50 Ore ✓ · 20/20 Carbon ✓ → Receive 10 Plates + 2 Lenses") and executes the entire multi-withdraw / station-interact / multi-deposit swap in one atomic PTB.

## 2.6. Rentable / Auctionable Station Billboard

**Player goal:** Monetize a high-traffic outpost’s public identity by letting any pilot pay `Coin<EVE>` to set the Creation’s in-game `name`, `description`, and `url` for a fixed rental window (or outbid the current holder).

```text
[Min Rent: 25 EVE]─── min_price ───┐
[Rent Window: 24h]─── duration_ms ─┼──► [Rent Billboard Req] ── req ──┐
[Owner Treasury]───── recipient ───┘      (checks Clock >= expires_ms │
                                           or bid >= current * 1.2)   ├──► [Expose Action]
                                                                      │      "rent_billboard"
[Metadata Slot]────── component_id ──► [Metadata Edit Req] ──── req ──┘
                                         (metadata::edit_requirement)
```

- **Compiles & deploys:** `metadata::edit` has **no docking requirement**—it only requires `metadata::edit_requirement()`. The generated Move handler `RentBillboard` tracks `expires_ms` and `current_bid` in a shared object, enforces either lease expiry or a minimum buyout bump via `Clock`, transfers `Coin<EVE>` to the owner, and lets the next requirement (`metadata::edit`) update `name`, `description`, and `url` in the same PTB.
- **External execution (Walrus terminal):** Works from any browser wallet anywhere in the galaxy (no docking needed). Shows the current billboard text, time remaining on the lease, minimum buyout price, and three text inputs (`Name`, `Description`, `URL`) wired directly into the PTB.

## 2.7. Pay-to-Power & Emergency Load-Shedding Policy

**Player goal:** Delegate outpost power controls safely using ADR 0007 `access::set_rule<OperateModule>` / `SwitchGrid`—either letting allies pay `Coin<EVE>` to spin up a module on demand, or letting tribe officers shed non-essential loads automatically if fuel drops below an emergency threshold.

```text
[Outpost PowerGrid]── entity ──► [Projected Fuel] ── fuel_kg ──┐
                                 (projected_fuel)              ├──► [Less Than (<)] ── low_fuel (Signal) ──┐
[Fuel Floor: 50 kg]── threshold ───────────────────────────────┘                                           │
                                                                                                           ├──► [OR Gate] ──► [Gate Policy Req]
[Manifest: Officers]─ manifest_id ─► [Is Manifest Member] ───────────────────────────── is_officer ────────┤                    │
[Pay-to-Power: 5 EVE] price ───────► [Require EVE Payment] ──────────────────────────── paid ──────────────┘                    ▼
                                                                                                                  [Set Access Rule]
                                                                                                                  permission: OperateModule
```

- **Compiles & deploys:** Instead of `enable_action`, this flow targets **`access::set_rule<OperateModule>`** (and/or `SwitchGrid` / `OperateGenerator`) directly on the Entity’s ADR 0007 `Policy`. Whenever a non-owner calls `grid_load::set_desired_state` or `power_grid::set_power_grid`, `access::resolve` enqueues the owner’s custom Move `Requirement`, which passes if **either** the caller pays `Coin<EVE>` **or** (`power_grid::projected_fuel(entity, clock) < floor` **and** `manifest::contains(manifest, character_id)`). Note: refuelling itself (`deposit_fuel_item`) remains sponsor-gated and is intentionally excluded; this flow manages live grid/module state without any sponsor.
- **External execution (Walrus terminal):** Live outpost power dashboard showing projected fuel (`power_grid::projected_snapshot`), current module draw/grants, and one-click **Spin Up Module (5 EVE)** or **Emergency Shed Load (Officer — Active when fuel < 50 kg)** actions.

---

# 3. Publishing & Executing Outside Frontier Flow (Walrus)

In `world-contracts` v1, deploying a Move package and running `enable_action` / `set_rule` only prepares the Creation on-chain. Visiting pilots still need a way to sign the interaction PTB without opening Frontier Flow’s visual editor.

Frontier Flow already includes `@mysten/walrus` (`2.0.1`) in [`src/utils/walrusGraphClient.ts`](../../src/utils/walrusGraphClient.ts) and [`src/utils/walrusGraphConfig.ts`](../../src/utils/walrusGraphConfig.ts). That gives two complementary external-execution paths:

1. **Stamped Standalone Static Page (Walrus Sites / Self-Hosted HTML):** Frontier Flow stamps a pre-built static HTML/JS terminal template with the deployed flow’s config (`packageId`, `entityId`, `actionName`, socket constants, PTB recipe, wallet adapter). The builder can download `index.html` immediately or publish it as a **Walrus Site** paid from their Sui wallet.
2. **Universal Runner + Walrus Manifest Blob (lightweight path):** Publish only a compact JSON action manifest blob via `writeBlobFlow` (reusing the existing Walrus upload relay) and link to a shared static runner (`https://<runner>.wal.app/#<blobId>`).
3. **In-game discovery via `metadata::Metadata.url`:** After publishing the terminal, the owner setup flow optionally calls `metadata::edit` to write the Walrus URL straight onto the Creation’s on-chain metadata so visiting players can jump from the structure to its storefront/terminal.
