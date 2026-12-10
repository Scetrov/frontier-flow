# 1. Handoff: Frontier Flow Cycle 8 exploration

**Updated 2026-12-10 · Explore mode (`feat/cycle-8`).** The research, static gallery, and technical spike results live on `feat/cycle-8` (branched from `main` at `2d5f66d`; local edits uncommitted). There is no active OpenSpec change and no application implementation yet. Read this file and open [the HTML gallery](index.html) locally before proposing changes. [Composition notes](README.md) detail all seven player-first compositions against `evefrontier/world-contracts` `main` (`v1.1.26`).

## 1.1. Goal and scope

The operator expects World Contracts v1 to roll out to **Stillness on December 15** and wants the migration to land on **Frontier Flow’s `dev` branch first** (using `feat/cycle-8` for exploration in the meantime). Treat the date and rollout branch as operator-provided context, not independent verification of the deployed revision.

Drop legacy turret authoring and execution; keep legacy saved graphs readable and exportable without making them executable in v1. Design Cycle 8 around **player-built, player-runnable programmable mechanics** that justify a visual Move + PTB builder—not basic in-game actions or CCP/admin operations.

### The bright line: zero `AdminACL` writes

In `world-contracts` `main` (`contracts/core/sources/services/admin_service.move`), both `Admin` (`admin_requirement`) and `Sponsor` (`sponsor_requirement`) check CCP’s shared `AdminACL`. Because Frontier Flow is a tool **for players by players**, neither `Admin`-gated nor `Sponsor`-gated operations are valid write targets:

- **Excluded write targets:** `entity::new`, component `install`/`uninstall`, `dock`/`undock`, `inventory::deposit_fuel_item` / `grid_fuel::deposit_fuel`, `game_item_to_chain_inventory` / `chain_item_to_game_inventory`, `killmail::create_killmail`, `access::release`/`recall`/`abandon`, and `creation::layout::*`.
- **Valid player write targets (player wallet + `AccessCap` / `ManifestCap` / `Coin<EVE>` only):** custom third-party Move `Requirement` packages, `entity::enable_action`/`disable_action`, `access::set_rule<P>`/`set_open`/`attach_manifest`, `manifest::*`, `inventory::{withdraw,deposit,withdraw_batch,deposit_batch}` (with normal in-game docking), `currency::EVE`, `metadata::edit`, and power controls (`set_power_grid`, `set_desired_state`, `set_priority`, `set_generator`, `set_fuel_bay`).
- **Valid public reads inside Move handlers & terminals:** `character::identity::{tribe_id,owner}`, `inventory::balance_of`, `killmail::record::*`, `power_grid::projected_*`, `variant::value_u64`, `core::manifest::contains`, and `sui::clock::Clock`.

## 1.2. Candidate player-first examples (v1 `main`)

| # | Example | Proves | Custom Move? | Needs docking? |
| --- | --- | --- | --- | --- |
| 1 | EVE Vending Machine & Buyback | Custom `PayEve`/`PayoutEve` `Requirement` + `Inventory` + `Coin<EVE>` vault | Yes | Yes |
| 2 | Stock-Aware Dynamic Pricing Vendor | Shared constant fan-out + live `inventory::balance_of` pricing math inside Move | Yes | Yes |
| 3 | Tribe-Tiered Ration Dispenser | `character::identity::tribe_id` + `Tribe List` + `Clock` per-character cooldowns | Yes | Yes |
| 4 | Killmail Bounty Board / Trophy Vault | Trustless verification of shared `Killmail` objects + anti-double-claim table | Yes | Only for item trophy |
| 5 | Multi-Material Kit Bundler | Multi-input/multi-output ordered `enable_action` recipes + optional `Variant` purity check | Optional | Yes |
| 6 | Rentable Station Billboard | Paid `Clock`-window lease / auction gating `metadata::edit_requirement` | Yes | **No** |
| 7 | Pay-to-Power & Emergency Load-Shedding | ADR 0007 `access::set_rule<OperateModule>` combining `Coin<EVE>` and `projected_fuel` + `Manifest` | Yes | **No** |

Notice that **#4 (EVE-payout bounty)**, **#6 (Rentable Billboard)**, and **#7 (Pay-to-Power / Load-Shedding)** work **without requiring a docked ship**, making them ideal for early end-to-end Stillness/testnet verification alongside docked inventory flows.

## 1.3. Design principles to carry forward

- **True node-based low-code with typed sockets:** Do not collapse flows into static form cards. Constants (`Item Type` outputting `type_id` + `variant_id`, `Number`, `EVE Amount`, `Tribe List`, `Manifest`, `Address`, `Duration`) must be nodes with typed output sockets (`Value`, `Entity`, `Signal`, `Vector`, matching [`docs/DESIGN-SYSTEM.md`](../DESIGN-SYSTEM.md)) that can fan out to multiple extractors, math/logic nodes, and `Requirement` sinks.
- **Custom Move `Requirement` compilation is first-class:** `core::requirement::from_config<T>` and `core::request::take_next<T>` allow Frontier Flow’s existing Move compiler pipeline ([`src/compiler/`](../../src/compiler/)) to compile player graphs into real third-party Sui Move packages that plug directly into `entity::enable_action` and `access::set_rule<P>`. Simple multi-item recipes without custom logic can skip Move publishing and emit only the setup PTB.
- **Two-artifact publish (On-chain + Hybrid External Walrus Execution):** Every deployed flow needs a way for *other players* to execute it outside Frontier Flow. Agreed hybrid target:
  1. **Stamped single-file HTML export** (self-hostable anywhere and Walrus Sites ready) embedding the deployed config, wallet adapter, and PTB builder.
  2. **Walrus manifest blob + shared runner option**, reusing the `@mysten/walrus` (`2.0.1`) integration already in [`src/utils/walrusGraphClient.ts`](../../src/utils/walrusGraphClient.ts) and [`src/utils/walrusGraphConfig.ts`](../../src/utils/walrusGraphConfig.ts), with optional `metadata::edit` linking into the Creation’s `metadata::Metadata.url`.
- **Generic `Coin<T>` payment support:** Default to `currency::EVE::EVE` when `currency` is deployed on the target environment, and allow `sui::sui::SUI` (or custom coin types) so payment flows work on environments where `currency` is not yet deployed (e.g. `deployments/test/world.json`).
- **Preserve legacy graph readability:** Legacy turret definitions and [`src/compiler/emitter.ts`](../../src/compiler/emitter.ts) / [`src/hooks/useDeployment.ts`](../../src/hooks/useDeployment.ts) are turret-specific. Legacy import currently rejects unknown node types in [`src/utils/graphDocument.ts`](../../src/utils/graphDocument.ts); keep legacy saved graphs readable/exportable during migration.

## 1.4. Upstream findings & technical spikes verified (2026-12-10)

- **Active release line:** `main` is at [`v1.1.26`](https://github.com/evefrontier/world-contracts/releases/tag/v1.1.26) (`74c63c4`, released 2026-12-09). PR [`#367`](https://github.com/evefrontier/world-contracts/pull/367) landed, configuring `live` to run on Sui testnet (`4c78adac`) with MVR `appCap` entries recorded for `ptu`, `uat`, and `live`. `dev` and `test` have full `world.json` manifests deployed; note that `currency` (`EVE`) is deployed on `dev` (`0xf1a8...e4416`) but not yet present in `deployments/test/world.json`.
- **Third-party `Requirement` extensibility:** Verified in `contracts/core/sources/{requirement,request,entity,access,policy}.move`. `policy::is_reserved_requirement` only reserves `core::access` and `core::manifest` requirements; `entity::enable_action` and `access::set_rule<P>` accept any third-party `Requirement` type with no admin or sponsor check.
- **ADR 0007 access control (`#336`, `v1.1.22`+):** `inventory::{deposit,withdraw}`, `power_grid::set_power_grid`, `grid_load::{set_desired_state,set_priority}`, `grid_generator::set_generator*`, and `grid_fuel::set_fuel_bay` resolve permissions (`CargoIn`, `CargoOut`, `SwitchGrid`, `OperateModule`, `OperateGenerator`, `OperateFuelBay`) via `access::verify_owner` or `access::resolve`. Action-scoped rules (`set_rule<CargoOut>(entity, some("action"), [])`) let an owner expose one specific shop/bounty action without opening general inventory access.
- **Spike 1 — `@evefrontier/world-sdk@1.1.25` in `rolldown-vite v7.3.1` (verified 2026-12-10):**
  - **Unpatched import crashes in browsers at module load:** `vite build` succeeds with 4 externalization warnings (`node:fs`, `node:path`, `node:url`), masking a fatal runtime crash—`dist/config/presets.js` executes `join(dirname(fileURLToPath(import.meta.url)), '../presets')` at top level and `package.json` omits `"sideEffects": false`, causing `TypeError: ...fileURLToPath is not a function` on load.
  - **All PTB builders under `dist/packages/*` are 100% browser-safe:** Every `node:*` import is confined to `dist/config/{presets,load}.js`.
  - **Fix verified:** A ~10-line Vite `resolveId`/`load` plugin stubbing `./config/presets.js` and `./config/load.js` when imported from `@evefrontier/world-sdk` produces a 0-warning browser bundle (`117.17 kB` min / `35.25 kB` gzip including `@mysten/sui/transactions`) that executes cleanly in a Node-less VM sandbox.
- **Spike 2 — Compiling v1 custom Move `Requirement` packages with `@zktx.io/sui-move-builder@0.5.1` (verified 2026-12-10):**
  - **Works cleanly in WASM with zero patches to `world-contracts`:** `@zktx.io/sui-move-builder@0.5.1` (installed in Frontier Flow, latest on npm) ships Sui Move `1.71.1`, natively supporting `edition = "2024"` and `std::internal::Permit<T>` / `internal::permit<T>()`.
  - **Two end-to-end Move packages compiled to deployable bytecode:**
    1. `player_shop::vending` (`core`, `currency`, `character`, `killmail`, `inventory`, `variant`, `power`, `creation` against `dev` addresses) → **1 bytecode module**, exact `dev` dependency addresses.
    2. `player_policy::grid_billboard` (`core`, `metadata`, `power`, `creation`, `variant` + `sui::sui::SUI` against `test` addresses) → **1 bytecode module**, exact `test` dependency addresses.
  - **Multi-env targeting mechanism verified:** Stripping `Published.toml` from the bundled `contracts/<pkg>/` dependency snapshots and injecting `[addresses] <pkg> = "<publishedAt>"` from the selected `world.json` targets any environment (`dev`, `test`, `live`, `local`) cleanly without any source patches or legacy bytecode module filtering.

## 1.5. Resume in this order

1. **Choose the v1 launch subset of the 7 examples:** Confirm which examples define the first acceptance milestone (recommended: **#1 EVE/SUI Vending & Buyback**, **#4 Killmail Bounty**, **#6 Rentable Billboard**—covering docked inventory, public killmails, and zero-docking metadata).
2. **Verify live Stillness environment (Dec 15 rollout):** Confirm the Stillness `world.json` mapping (`live` on testnet per `#367`, whether `currency` is deployed there), real `AccessCap` custody (direct wallet vs parked on `Character` needing `borrow_access`/`return_access`), and actual in-game `enable_admin_action` names so owner action names never collide.
3. **Commit `docs/cycle-8` & draft OpenSpec proposal:** Define the v1 typed-socket node palette, Move `Requirement` compiler/emitter (migrating [`src/compiler/deployGradeCompiler.ts`](../../src/compiler/deployGradeCompiler.ts) from monolithic `contracts/world` to multi-package `contracts/<pkg>`), Vite-stubbed `@evefrontier/world-sdk` PTB builders, and the hybrid Walrus external terminal publisher (stamped single-file HTML + Walrus manifest blob).
