## 1. Foundation: v1 Target Bundles, SDK Stub & Multi-Package Compiler

- [x] 1.1 Add `@evefrontier/world-sdk@1.1.25` to `package.json` and add the Vite `resolveId`/`load` browser-stub plugin for `dist/config/{presets,load}.js` in `vite.config.ts`; add a build test asserting zero `node:*` externalization warnings and no top-level `fileURLToPath` call in `dist/`.
- [x] 1.2 Extend `PackageReferenceBundle` / `WorldManifestBundle` types and checked-in target configs (`src/data/deploymentTargets.ts`, `src/data/maintainedWorldPackageReferences.ts`, `src/data/packageReferences.ts`) for `world-contracts` v1 `world.json` manifests (`testnet:dev`, `testnet:test`, placeholder-gated `testnet:stillness`, and `local`), including `hasEveCurrency` detection.
- [x] 1.3 Update `scripts/fetch-world-contracts.ts` and `scripts/check-world-package-references.ts` to snapshot all 10 sibling `contracts/<pkg>/` directories at `v1.1.26` (excluding `tests/` and `Published.toml`) and validate atomic v1 `world.json` manifests.
- [x] 1.4 Migrate `src/compiler/moveCompiler.ts` and `src/compiler/deployGradeCompiler.ts` to resolve multi-package `contracts/<pkg>/` dependencies by injecting `[addresses] <pkg> = "<publishedAt>"` from the selected `WorldManifestBundle`, removing legacy `contracts/world` character-transfer patches and bytecode module filtering.
- [x] 1.5 Add unit and real-WASM integration tests compiling sample `edition = "2024"` custom Move `Requirement` packages against both `testnet:dev` (with `currency::EVE`) and `testnet:test` (with `sui::sui::SUI`).

## 2. Typed-Socket v1 Node Palette & Legacy Turret Compatibility

- [x] 2.1 Extend `SocketType` (`src/types/nodes.ts`) and `socketCompatibility` / `socketColorByType` (`src/utils/socketTypes.ts`) for v1 domain types (`typeId`, `variantId`, `coinAmount`, `durationMs`, `componentId`, `entity`, `address`, `manifest`, `vault`, `killmail`, `requirement`, `tribeList`, `itemBundle`) mapped to `--socket-value`, `--socket-entity`, `--socket-signal`, and `--socket-vector`.
- [x] 2.2 Define the v1 node catalog (`src/data/node-definitions.ts`, `src/data/nodeFieldCatalog.ts`) covering all constant/reference, reader/logic, custom/built-in requirement, and sink (`exposeActionSink`, `setAccessRuleSink`) nodes needed across all 7 flows.
- [x] 2.3 Add compile-ready built-in templates for all 7 Cycle 8 flows in `src/data/exampleContracts.ts` (matching `docs/cycle-8/README.md`).
- [x] 2.4 Update `src/utils/graphDocument.ts`, `src/utils/contractStorage.ts`, and `src/components/CanvasWorkspace.tsx` so legacy v0 turret graphs open in read-only inspection/export mode (`legacyReadOnly: true`) with a clear migration banner instead of failing import, and hide turret-only Authorize/Simulate navigation in `src/components/Header.tsx` / `src/App.tsx` (retaining legacy v0 components in place and noting this in `AGENTS.md`).

## 3. Deterministic Move Requirement Codegen & Zero-Move Fast Path

- [x] 3.1 Replace legacy turret emitter (`src/compiler/emitter.ts`, `src/compiler/generators/`) with v1 IR validation and deterministic Move `edition = "2024"` codegen supporting custom `Requirement` structs, `Permit<T>`, BCS config decoding, sanitised literals, and generic `Coin<T>` parameterisation.
- [x] 3.2 Implement code generators for Flows #1–#4:
  - Flow #1: `PayCoin<T>` + `PayoutCoin<T>` + shared `BuybackVault<T>`.
  - Flow #2: `DynamicPriceCoin<T>` reading `inventory::balance_of` with `max_coin_paid` slippage cap.
  - Flow #3: `TribeQuotaOrPay<T>` reading `character::identity::{tribe_id,owner}` + shared `QuotaLedger` (`Table<ID, u64>`) + `Clock`.
  - Flow #4: `VerifyKillmailBounty<T>` reading `killmail::record::*` + `ClaimedKillmails` (`Table<ID, bool>`) + optional trophy withdraw.
- [x] 3.3 Implement code generators for Flows #5–#7:
  - Flow #5: Zero-Move fast path (`movePublishRequired: false`) for fixed-variant multi-input/multi-output recipes, plus optional `VariantMinProperty` (`variant::value_u64`) and `PayCoin<T>` custom Move emission.
  - Flow #6: `RentBillboard<T>` + shared `BillboardLease` (`Clock` expiry / buyout bump) chaining into `metadata::edit_requirement()`.
  - Flow #7: `PayOrEmergencyFuel<T>` reading `power_grid::projected_fuel` + `manifest::contains` for ADR 0007 `access::set_rule<OperateModule|SwitchGrid>`.
- [x] 3.4 Add unit tests and real-WASM compilation tests covering all 7 templates (both happy paths and invalid/cyclic/disconnected graphs).

## 4. Owner Deployment Pipeline & v1 Setup PTBs

- [x] 4.1 Implement v1 on-chain inspection helpers (`src/deployment/v1EntityInspector.ts`) using Sui gRPC + `@evefrontier/world-sdk` to detect Creation `AccessCap` custody (wallet vs. parked on `Character`), existing `AdminActionsKey` names (shadowing guard), installed `Inventory`/`Metadata`/`PowerGrid` components, and docking state.
- [x] 4.2 Implement owner setup PTB builders (`src/deployment/v1SetupPtb.ts`) wrapping `entity::borrow_access`/`return_access` when needed, calling `entity::enable_action`, setting action-scoped `access::set_rule<CargoIn|CargoOut>(..., [])` or global ADR 0007 `access::set_rule<P>`, initializing shared vaults/ledgers, and optionally calling `metadata::edit` to link `metadata.url`.
- [x] 4.3 Add `src/hooks/useV1Deployment.ts` and update deployment review UI (`V1FlowStudioPanel.tsx` / `DeployWorkflowView.tsx`, keeping legacy v0 components intact) to orchestrate the two-step owner deploy (Pre-flight Creation inspection; Step 1: publish Move package if `movePublishRequired`; Step 2: sign setup PTB; optional `metadata::edit` URL link) with clear pre-flight review and fail-closed target gating.

## 5. Hybrid External Walrus Terminal (All 7 Flows)

- [x] 5.1 Define and validate the versioned JSON `TerminalManifest` schema (`src/terminal/manifest.ts`) covering all 7 `flowKind`s with strict object ID, Move identifier, numeric, and `https://` URL validation.
- [x] 5.2 Build the lightweight standalone terminal runner (`src/terminal/runner/`) using `@mysten/wallet-standard`, `@mysten/sui`, and browser-stubbed `@evefrontier/world-sdk` with XSS-safe DOM rendering (`textContent`), live on-chain state readers, pre-flight docking/power checks, and atomic visitor PTB builders for all 7 flows.
- [x] 5.3 Add a Vite build target emitting `public/terminal-template.html` and implement the HTML stamper (`src/terminal/htmlStamper.ts`) with safe JSON script escaping (`</script>`) for single-file download / Walrus Sites deployment.
- [x] 5.4 Wire the Walrus manifest blob publisher (`src/terminal/walrusTerminalPublisher.ts`) reusing `createWalrusGraphClient` (`@mysten/walrus` `writeBlobFlow`), runner `#walrus=<blobId>` loading, and one-click `metadata::Metadata.url` linking in the Post-Deploy panel.

## 6. Verification & End-to-End Validation

- [x] 6.1 Run `pre-commit run --all-files` (`osv-scanner`, `build`, `lint`, `typecheck`, `audit`, `unit tests`) and confirm 100% pass.
- [x] 6.2 Run `bun run test:real-wasm` against all 7 Cycle 8 flow templates to verify deterministic Move 2024 bytecode compilation.
- [x] 6.3 Add Playwright E2E tests covering authoring, legacy turret read-only import, stamped single-file HTML terminal rendering/validation for all 7 flows, and zero-XSS regression checks.
