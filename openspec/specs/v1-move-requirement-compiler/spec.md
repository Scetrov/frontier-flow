# v1-move-requirement-compiler Specification

## Purpose
TBD - created by archiving change world-contracts-v1-player-flows. Update Purpose after archive.
## Requirements
### Requirement: Deterministic Move 2024 codegen for custom v1 Requirements
When a valid v1 graph contains one or more custom requirement nodes feeding an `exposeActionSink` or `setAccessRuleSink`, the compiler MUST deterministically emit a Sui Move `edition = "2024"` package implementing each custom requirement struct with `core::requirement::from_config<T>`, `core::request::take_next<T>`, and `std::internal::permit<T>()`, plus any required shared state objects (`BuybackVault`, `QuotaLedger`, `ClaimedKillmails`, `BillboardLease`) and public `satisfy_*` handlers. All graph-supplied identifiers and literals MUST be sanitised against code injection before emission.

#### Scenario: Compiling a custom requirement flow
- **WHEN** a player compiles any of Flows #1, #2, #3, #4, #6, #7, or Flow #5 with a purity/fee requirement
- **THEN** the emitter produces deterministic Move `edition = "2024"` source, source map entries tied to node IDs, and valid WASM bytecode via `@zktx.io/sui-move-builder`

#### Scenario: Anti-double-claim and owner-identity guards are emitted
- **WHEN** Flow #3 (Tribe Rations) or Flow #4 (Killmail Bounty) is compiled
- **THEN** Flow #3 emits `character::identity::owner(&character) == ctx.sender()` and per-character `Clock` cooldown enforcement, and Flow #4 emits `Table<ID, bool>` killmail claim tracking preventing the same `Killmail` object from paying out twice

### Requirement: Generic Coin<T> parameterisation for payment flows
Payment-bearing custom Move requirement handlers MUST be parameterised over a coin type `T` rather than hardcoding a single coin package, defaulting to `currency::EVE::EVE` when the target `world.json` includes `currency` and permitting `sui::sui::SUI` (or another configured coin type) when `currency` is not deployed on the target environment.

#### Scenario: Compiling a payment flow against an environment without currency
- **WHEN** a player compiles Flow #1 (Vending) or Flow #6 (Billboard) targeting `testnet:test` where `currency` is absent from `world.json`
- **THEN** the compiler binds `sui::sui::SUI` cleanly and produces deployable bytecode with no missing-dependency error

### Requirement: Zero-Move fast path for pure built-in requirement recipes
When every requirement connected to an `exposeActionSink` or `setAccessRuleSink` is a built-in `world-contracts` v1 requirement (such as Flow #5 Multi-Material Kit Bundler with fixed variants and no custom purity/fee node), the pipeline MUST mark `movePublishRequired: false`, skip Move package compilation and package publication, and emit only the owner setup PTB plan and visitor `TerminalManifest`.

#### Scenario: Compiling a fixed-variant kit bundler without custom nodes
- **WHEN** a player wires two `depositRequirement` nodes and two `withdrawRequirement` nodes directly into `exposeActionSink`
- **THEN** the compilation succeeds with `movePublishRequired: false`, zero Move bytecode modules to publish, and a ready owner setup PTB plan

### Requirement: Multi-package world-contracts v1 WASM dependency compilation
Both authoring-time and deploy-grade compilation MUST compile player packages against the sibling `world-contracts` v1 packages (`contracts/<pkg>/` for `core`, `character`, `metadata`, `creation`, `variant`, `power`, `inventory`, `generic_module`, `killmail`, and optional `currency`) using `@zktx.io/sui-move-builder`. Dependency trees MUST strip `Published.toml` and inject `[addresses] <pkg> = "<publishedAt>"` from the active `WorldManifestBundle`, producing only the player's bytecode module(s) linked to the target environment's exact published dependency addresses.

#### Scenario: Targeting two different v1 environments
- **WHEN** the same player Move graph is compiled for `testnet:dev` and then for `testnet:test`
- **THEN** each build succeeds in WASM with 1 player bytecode module whose dependency list contains the respective environment's exact published package addresses

