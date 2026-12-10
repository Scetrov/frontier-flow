## Context

Technical spikes verified on 2026-12-10 against `evefrontier/world-contracts` `v1.1.26` and Frontier Flow’s existing toolchain (`rolldown-vite v7.3.1`, `@mysten/sui@3.0.1`, `@mysten/walrus@2.0.1`, `@zktx.io/sui-move-builder@0.5.1`) established four architectural facts:

1. **Third-party Move `Requirement` handlers are first-class in v1:** `core::requirement::from_config<T>` and `core::request::take_next<T>` allow any player-published Move package to plug custom requirements into `entity::enable_action` and ADR 0007 `access::set_rule<P>` without `Admin` or `Sponsor` authority.
2. **Existing WASM Move compiler handles v1 out of the box:** `@zktx.io/sui-move-builder@0.5.1` ships Sui Move `1.71.1`, natively compiling `edition = "2024"`, `std::internal::Permit<T>`, and all 10 `world-contracts` sibling packages (`contracts/<pkg>/`). Stripping `Published.toml` and injecting `[addresses] <pkg> = "<publishedAt>"` from the target `world.json` produces clean 1-module deployable bytecode with exact target dependency addresses—removing legacy `world` source patches and bytecode filtering.
3. **`@evefrontier/world-sdk@1.1.25` needs a small Vite stub for browsers:** All PTB helpers under `dist/packages/*` are browser-safe, but `dist/config/presets.js` executes `fileURLToPath(import.meta.url)` at module top level and `package.json` omits `"sideEffects": false`, crashing browsers on import unless `./config/presets.js` and `./config/load.js` are stubbed in Vite (`117.17 kB` min / `35.25 kB` gzip including `@mysten/sui/transactions`).
4. **Currency availability varies across environments:** `deployments/dev/world.json` includes `currency` (`EVE`), while `deployments/test/world.json` does not yet deploy `currency`.

## Goals / Non-Goals

**Goals:**
- Support full authoring, validation, deterministic Move compilation, owner setup PTB deployment, and external Walrus terminal execution for all **7 Cycle 8 player flows**.
- Preserve Frontier Flow’s Blender-style typed-socket low-code canvas (`Signal`, `Entity`, `Value`, `Vector`) so constants (`Item Type`, `Quantity`, `Coin Amount`, `Tribe List`, `Manifest`, `Address`, `Duration`) are wired reusable nodes rather than static form cards.
- Keep saved legacy v0 turret graphs readable and exportable without breaking graph import.
- Reuse existing Frontier Flow subsystems (`@xyflow/react`, `@zktx.io/sui-move-builder`, `@mysten/dapp-kit-react`, `@mysten/sui`, `@mysten/walrus`).

**Non-Goals:**
- Writing to any `AdminACL` (`Admin` or `Sponsor`) contract function.
- Supporting legacy smart-turret compilation, deployment, authorization, or simulation in v1.
- Building an in-browser JS bundler for per-flow custom React apps (we stamp a pre-built static HTML template with validated JSON config instead).

## Decisions

### 1. Typed-Socket Palette Built on the Existing 4 Core Move Socket Colours

Extend `SocketType` in `src/types/nodes.ts` and `socketCompatibility` in `src/utils/socketTypes.ts` with v1 domain types mapped onto the existing CSS tokens (`--socket-value`, `--socket-entity`, `--socket-signal`, `--socket-vector`):

- **`Value` (`--socket-value`):** `number`, `string`, `typeId`, `variantId`, `coinAmount`, `durationMs`, `componentId` (`typeId`, `variantId`, `coinAmount`, `durationMs`, `componentId` remain compatible with `number` where arithmetic/comparison nodes operate on `u64`).
- **`Entity` (`--socket-entity`):** `entity`, `address`, `manifest`, `vault`, `killmail`.
- **`Signal` (`--socket-signal`):** `boolean`.
- **`Vector` (`--socket-vector`):** `requirement`, `tribeList`, `itemBundle`.

Every constant node exposes explicit typed output handles (e.g., `itemTypeConstant` outputs `type_id` and `variant_id`) so one constant can fan out to multiple readers and requirements (as in Flow #2, where `Item Type` feeds both `Read Stock Balance` and `Withdraw Requirement`).

### 2. Two-Track Codegen: Custom Move `Requirement` Package vs. Zero-Move Setup PTB

The compiler inspects the graph’s upstream nodes feeding `exposeActionSink` or `setAccessRuleSink`:

- **Custom Move track (Flows #1–#4, #6–#7, and #5 when purity/fee nodes are wired):** Emits a single deterministic `edition = "2024"` Move module defining one typed `Requirement` struct + `Permit<T>` per custom requirement node, BCS-deserialising its config in `satisfy_*`, creating any required shared state (`BuybackVault<T>`, `QuotaLedger`, `ClaimedKillmails`, `BillboardLease`) in an `init` / `create_*` setup call, and reading public v1 views (`inventory::balance_of`, `character::identity::{tribe_id,owner}`, `killmail::record::*`, `variant::value_u64`, `power_grid::projected_fuel`, `manifest::contains`, `metadata::*`).
- **Zero-Move track (Flow #5 fixed-variant recipes):** When every wired requirement is a built-in v1 requirement (`depositRequirement`, `withdrawRequirement`, `metadataEditRequirement`), the pipeline marks `movePublishRequired: false` and emits only the owner setup PTB (`entity::enable_action` + action-scoped `access::set_rule`) and visitor `TerminalManifest`.
- **Generic `Coin<T>` parameterisation:** Payment requirement modules (`PayCoin<T>`, `PayoutCoin<T>`, `DynamicPriceCoin<T>`, `TribeQuotaOrPay<T>`, `VerifyKillmailBounty<T>`, `RentBillboard<T>`, `PayOrEmergencyFuel<T>`) are generic over `phantom T` (or concrete `T` bound at deploy/setup time), defaulting to `currency::EVE::EVE` when `currency` exists in the target `world.json` and offering `sui::sui::SUI` otherwise. Using generic `Coin<T>` means the exact same Move module works on `dev`, `test`, `live`, and `local`!

### 3. Multi-Package `world-contracts` v1 Compilation Pipeline

Replace the single-package `contracts/world` dependency model in `src/compiler/deployGradeCompiler.ts` and `src/compiler/worldShim.ts` with a multi-package v1 dependency resolver:

- Fetch/bundle the 10 sibling `contracts/<pkg>/` directories (`core`, `character`, `metadata`, `creation`, `variant`, `power`, `inventory`, `generic_module`, `killmail`, and optional `currency`) from a pinned `world-contracts` source revision (starting at `v1.1.26`).
- Exclude `tests/`, `Move.lock`, `build/`, and `Published.toml`; inject `[addresses]\n<pkg> = "<publishedAt>"` for each package from the selected `WorldManifestBundle` (`world.json`).
- Keep authoring-time fast compilation using a local bundled v1 source snapshot (same VFS fetcher proven in Spike 2, ~1–2s in WASM), so authoring-time and deploy-grade compilation use the **exact same Move source and ABI** with zero shim drift.

### 4. Browser-Safe `@evefrontier/world-sdk` via Vite Stub Plugin

Add `@evefrontier/world-sdk` pinned to a verified version (`1.1.25`+) plus a dedicated Vite plugin in `vite.config.ts` that intercepts `./config/presets.js` and `./config/load.js` when imported by `@evefrontier/world-sdk` and returns browser-safe stub exports. Frontier Flow supplies explicit `WorldConfig` objects from its checked-in `world.json` bundles (never reading the filesystem).

Owner setup PTBs built with `@evefrontier/world-sdk`:
- Inspect the target `Entity` on-chain before signing to detect:
  1. Whether the owner’s `AccessCap` is held directly by the wallet or parked on a `Character` entity (wrapping setup calls in `entity::borrow_access` / `entity::return_access` when parked).
  2. Whether `AdminActionsKey` already defines the chosen action name (blocking deployment before signing so an owner action is never silently shadowed).
  3. Action-scoped ADR 0007 rules (`setRule(..., 'CargoOut' | 'CargoIn', actionName, [])`) for public vending/buyback/ration/bounty/kit actions so general entity inventory remains private.

### 5. Hybrid External Execution: Stamped Single-File HTML + Walrus Manifest Blob

Define a strict, versioned, JSON-only `TerminalManifest` (schema version `1`) containing only declarative data (zero executable code strings):
- `target` (`env`, `chainId`, `rpcUrl`, `packages`, `sharedObjects`)
- `deployment` (`packageId` nullable for zero-Move, `moduleName`, `sharedObjectIds`, `entityId`, `actionName` or `policyPermission`, `coinType`)
- `flowKind` (discriminated union across the 7 flow recipes) and `parameters` (typed constants: `typeId`, `variantId`, `quantity`, `price`, `basePrice`, `targetStock`, `tribes`, `cooldownMs`, `bountyCriteria`, `recipeInputs`, `recipeOutputs`, `billboardTerms`, `fuelFloorKg`, `manifestId`)
- `display` (`title`, `summary`, `stationName`)

Two export/publish channels consume the exact same `TerminalManifest`:
1. **Stamped Single-File HTML Export (Walrus Sites / Self-Hosted):** A pre-built minimal Vite/Rolldown static runner bundle (wallet-standard + `@mysten/sui` + browser-stubbed `@evefrontier/world-sdk`, built once at Frontier Flow build time into `public/terminal-template.html`) has the JSON-escaped `TerminalManifest` stamped into a `<script type="application/json" id="ff-terminal-manifest">` tag (`</script>` escaped). Players download `index.html` to host anywhere or publish directly to Walrus Sites via `site-builder`.
2. **Walrus Manifest Blob + Shared Runner Route:** Publishes the raw `TerminalManifest` JSON via `createWalrusGraphClient().createPublishFlow(...)` (`@mysten/walrus` `writeBlobFlow`), producing a compact Walrus `blobId` and shareable URL (`<runnerOrigin>/terminal.html#walrus=<blobId>`).
3. **Optional On-Chain Discovery (`metadata::Metadata.url`):** After export or Walrus publish, the owner can sign a single `metadata::edit` PTB (when the Creation has a `Metadata` component and edit action) writing the terminal URL directly onto the Creation’s on-chain metadata.

### 6. Security & Supply-Chain Controls

- **Zero code injection in terminals:** `TerminalManifest` is pure validated JSON parsed with strict schema checks; the terminal renderer constructs all DOM text via `textContent` / React text nodes (never `innerHTML`) and validates all Sui object IDs, Move identifiers, `u64` bounds, and `https://` URLs before constructing any PTB.
- **Slippage & pre-flight protection:** Dynamic-pricing terminals (#2) always compute and pass `max_coin_paid` in the Move call; docked-inventory terminals (#1–#3, #5, #4 trophy) verify in-game docking and online inventory power state before prompting wallet signature.
- **Legacy graph isolation:** `src/utils/graphDocument.ts` detects legacy turret node types, marks the imported contract `legacyReadOnly: true`, preserves all nodes/edges for inspection and YAML/Walrus re-export, and disables v1 compilation/deployment with a clear banner.

## Risks / Trade-offs

- **All 7 flows in one OpenSpec change is substantial:** Mitigated by structuring `tasks.md` into clean vertical slices (1. Foundation: SDK stub + `world.json` bundles + v1 compiler; 2. Typed-socket palette + legacy preservation; 3. Move codegen + PTB builders for Flows #1–#7; 4. Hybrid Walrus terminal + `metadata.url`; 5. Verification & E2E). Each slice leaves the build green and independently testable.
- **Pre-built `terminal-template.html` adds a secondary Vite build step:** Mitigated by keeping the runner lightweight (plain TypeScript + `@mysten/wallet-standard` + `@mysten/sui` + browser-stubbed `@evefrontier/world-sdk`, no React/Tailwind overhead) so it builds in <200ms and stays compact for single-file download and Walrus hosting.
- **Upstream `live` (`Stillness`) deployment timing:** Until `deployments/live/world.json` publishes live package IDs, `testnet:dev` and `testnet:test` serve as verified live testnet targets; `testnet:stillness` stays write-gated until its atomic `world.json` bundle is populated and verified.
