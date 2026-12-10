## Why

EVE Frontier’s `world-contracts` v1 (`main`, currently `v1.1.26`) replaces the legacy assembly-first smart-turret model with a modular Entity / Component / Action / Request / Requirement architecture (ADR 0002) and ADR 0007 access policies. Frontier Flow’s current palette, Move emitter, deployment pipeline, and simulation views are hardcoded to legacy smart turrets (`world::turret`), which cannot run on v1.

Because Frontier Flow is a player-owned tool with no `AdminACL` (`Admin` or `Sponsor`) authority, Cycle 8 must focus exclusively on **player-writable v1 mechanics** where visual node programming provides real value: player-authored third-party Move `Requirement` handlers (`core::requirement::from_config<T>` / `core::request::take_next<T>`) attached via `entity::enable_action` or `access::set_rule<P>`, paired with a way for other players to execute those flows outside Frontier Flow.

## What Changes

- **Replace the active turret authoring palette with a typed-socket v1 node palette** supporting all **7 Cycle 8 player flows** documented in `docs/cycle-8/README.md`:
  1. EVE/Coin Vending Machine & Buyback Station
  2. Stock-Aware Dynamic Pricing Vendor
  3. Tribe-Tiered Logistics & Ration Dispenser
  4. Killmail Bounty Board & Trophy Vault
  5. Multi-Material Kit Bundler & Crafting Exchange (zero-Move for fixed recipes; custom Move for `Variant` purity / fee)
  6. Rentable & Auctionable Station Billboard (`metadata::edit`, no docking required)
  7. Pay-to-Power & Emergency Load-Shedding Policy (ADR 0007 `access::set_rule<OperateModule>`, no docking required)
- **Preserve legacy v0 turret graphs in read-only mode** so existing saved/exported YAML and Walrus graphs remain openable and exportable without breaking `src/utils/graphDocument.ts`.
- **Upgrade the Move emitter and deploy-grade compiler** to emit `edition = "2024"` third-party `Requirement` packages (with generic `Coin<T>` defaulting to `currency::EVE::EVE` and falling back to `sui::sui::SUI` when `currency` is absent), skip Move compilation for zero-Move recipes, and resolve multi-package `world-contracts` v1 sibling dependencies (`contracts/<pkg>/`) against `world.json` manifests with `@zktx.io/sui-move-builder@0.5.1`.
- **Adopt `@evefrontier/world-sdk` for v1 PTB assembly** via a browser-safe Vite stub plugin for its Node-only `dist/config/{presets,load}.js` modules, adding owner setup PTBs (`enable_action`, `set_rule`, parked `AccessCap` borrow/return, admin-action name collision checks, optional `metadata::edit`) and multi-package `world.json` reference bundles.
- **Add hybrid external execution (outside Frontier Flow)** producing both a **stamped single-file HTML export** (self-hostable / Walrus Sites ready) and a **Walrus manifest blob + shared static runner** reusing `@mysten/walrus` in `src/utils/walrusGraphClient.ts`, optionally linked into the Creation’s on-chain `metadata::Metadata.url`.

## Capabilities

### New Capabilities

- `v1-node-palette-and-legacy-compat`: Typed-socket v1 constant, reader, logic, requirement, and sink nodes, built-in templates for all 7 player flows, and read-only legacy turret graph preservation.
- `v1-move-requirement-compiler`: Deterministic `edition = "2024"` Move `Requirement` package generation, zero-Move recipe bypass, generic `Coin<T>` handling, and multi-package `world-contracts` v1 WASM compilation.
- `v1-world-sdk-deployment-and-ptb`: Browser-safe `@evefrontier/world-sdk` integration, multi-package `world.json` target manifests, and owner setup PTB orchestration (including `AccessCap` custody and admin-action shadowing checks).
- `external-walrus-terminal`: Hybrid standalone player terminal generation (stamped single-file HTML export + Walrus manifest blob + shared static runner) covering all 7 flows and optional `metadata.url` linking.

### Modified Capabilities

- `world-package-reference-integrity`: Extend atomic target bundles from single legacy `world` package IDs to v1 multi-package `world.json` manifests (`core`, `character`, `metadata`, `creation`, `variant`, `power`, `inventory`, `generic_module`, `killmail`, and optional `currency`) plus v1 shared objects.

## Impact

- **Editor & Palette:** `src/types/nodes.ts`, `src/utils/socketTypes.ts`, `src/data/node-definitions.ts`, `src/data/nodeFieldCatalog.ts`, `src/data/exampleContracts.ts`, `src/utils/graphDocument.ts`.
- **Compiler:** `src/compiler/emitter.ts`, `src/compiler/generators/`, `src/compiler/moveCompiler.ts`, `src/compiler/deployGradeCompiler.ts`, `src/compiler/types.ts`, `src/compiler/worldShim.ts`.
- **Deployment & Targets:** `vite.config.ts`, `package.json`, `src/data/deploymentTargets.ts`, `src/data/packageReferences.ts`, `src/data/maintainedWorldPackageReferences.ts`, `src/hooks/useDeployment.ts`, `src/deployment/`.
- **External Execution & Walrus:** new `src/terminal/` (manifest schema, static HTML stamper, shared runner entry) reusing `src/utils/walrusGraphClient.ts`.
- **UI Navigation:** Retire turret-specific Authorize/Simulate tabs in `src/App.tsx` in favour of v1 Deploy (Move + Setup PTB) and Publish Terminal (HTML / Walrus / `metadata.url`).

## Risks

- **Stillness (`live`) rollout details:** `deployments/live/world.json` currently holds MVR `appCap` placeholders only until the Stillness rollout; whether `currency` (`EVE`) deploys on day 1 and which admin action names are pre-registered on live Creations must be verified against the live deployment before removing target write gates.
- **`AccessCap` custody variance:** Creations may hold `AccessCap` directly in a wallet or parked on a `Character` entity (`borrow_access`/`return_access`). Setup PTBs must detect custody from chain state before signing.
- **Docked-ship prerequisite for inventory flows (#1–#3, #5, optional #4 trophy):** `inventory::deposit` enforces `entity.assert_docked(item.source())`; external terminals must surface clear pre-flight status when no docked ship is detected.

## Non-Goals

- Any `AdminACL`-gated (`Admin` or `Sponsor`) write operation (`deposit_fuel_item`, `game_item_to_chain_inventory`, `chain_item_to_game_inventory`, `dock`/`undock`, `create_killmail`, `release`/`recall`/`abandon`, `layout::*`).
- Porting legacy smart-turret authoring, turret authorization, or turret simulation to v1.
- Unattended off-chain bots, cron relayers, or custodial wallets.
- Direct in-browser Walrus Sites multi-file site-object minting in phase 1 (the stamped single-file HTML export is Walrus Sites ready via `site-builder` or any static host, while one-click Walrus upload uses the existing `writeBlobFlow` manifest blob + shared runner).
