# v1-node-palette-and-legacy-compat Specification

## Purpose
TBD - created by archiving change world-contracts-v1-player-flows. Update Purpose after archive.
## Requirements
### Requirement: Typed-socket v1 node palette supports all seven player flows
The visual editor MUST provide a typed-socket v1 node palette covering constant/reference nodes (`itemTypeConstant` with separate `type_id` and `variant_id` output sockets, `numberConstant`, `coinAmountConstant`, `addressConstant`, `durationConstant`, `entityRef`, `inventorySlotRef`, `manifestRef`, `tribeListConstant`), reader/logic nodes (`readStockBalance`, `scarcityCurveMath`, `tribeTierRouter`, `killmailMatcher`, `fuelBelowFloor`, `isManifestMember`, `checkVariantPurity`, boolean `AND`/`OR`/`NOT`, and numeric comparison), requirement nodes (`requireCoinPayment`, `payoutCoinFromVault`, `requireDynamicCoinPrice`, `tribeQuotaOrPay`, `verifyKillmailBounty`, `rentBillboardGate`, `payOrEmergencyPolicyGate`, `withdrawRequirement`, `depositRequirement`, `metadataEditRequirement`), and sink nodes (`exposeActionSink`, `setAccessRuleSink`). All socket colours MUST map to the four core Design System tokens (`--socket-value`, `--socket-entity`, `--socket-signal`, `--socket-vector`) and enforce strict socket-type and acyclic connection validation.

#### Scenario: Constant fan-out across reader and requirement
- **WHEN** a player connects one `itemTypeConstant` node's `type_id` and `variant_id` output sockets to both a `readStockBalance` node and a `withdrawRequirement` node
- **THEN** both edges connect cleanly with `--socket-value` styling and changing the constant updates both downstream consumers during compilation

#### Scenario: Incompatible socket types are rejected
- **WHEN** a player attempts to connect a `tribeListConstant` (`tribeList`) output socket to a `withdrawRequirement` `type_id` input socket
- **THEN** `isValidFlowConnection` rejects the connection before an edge is created

### Requirement: Built-in starter templates cover all seven Cycle 8 flows
The application MUST ship valid, compile-ready starter graph templates for all seven Cycle 8 player flows: (1) EVE Vending & Buyback, (2) Stock-Aware Dynamic Pricing Vendor, (3) Tribe-Tiered Logistics & Ration Dispenser, (4) Killmail Bounty Board & Trophy Vault, (5) Multi-Material Kit Bundler & Crafting Exchange, (6) Rentable & Auctionable Station Billboard, and (7) Pay-to-Power & Emergency Load-Shedding Policy. None of the templates or palette nodes MAY emit writes to `core::admin_service::Admin` or `Sponsor`-gated operations.

#### Scenario: Loading any of the seven starter templates
- **WHEN** a player selects any of the seven Cycle 8 example flows from the template picker
- **THEN** the canvas loads a valid acyclic typed-socket graph that passes validation and compiles cleanly

### Requirement: Legacy v0 turret graphs remain readable and exportable
The graph importer and local storage loader MUST recognise saved v0 smart-turret graphs without throwing unknown-node errors. Legacy turret graphs MUST open in a clearly labelled read-only inspection mode where nodes and edges remain visible and exportable to YAML or Walrus, while v1 compilation and deployment remain disabled.

#### Scenario: Importing a legacy turret YAML graph
- **WHEN** a user imports a previously exported v0 turret graph containing legacy node types such as `enteredAttacked` or `addToQueue`
- **THEN** `parsePortableGraphDocument` succeeds with `legacyReadOnly: true`, displays a read-only banner explaining the v1 migration, allows YAML/Walrus export, and blocks v1 compilation and deployment

