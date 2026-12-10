# external-walrus-terminal Specification

## Purpose
TBD - created by archiving change world-contracts-v1-player-flows. Update Purpose after archive.
## Requirements
### Requirement: Declarative TerminalManifest schema for external execution
Frontier Flow MUST emit a versioned, strictly validated JSON `TerminalManifest` (version `1`) for every deployed v1 flow describing target network/package IDs, deployment object IDs, `flowKind` (one of the 7 Cycle 8 flows), typed socket constant values, coin type, and display metadata. `TerminalManifest` MUST NOT contain executable code strings, and all Sui object IDs, Move identifiers, numeric bounds, and URLs MUST be validated before use.

#### Scenario: Malformed manifest fails closed
- **WHEN** the standalone terminal loads a `TerminalManifest` with an invalid Sui object ID, non-`https://` URL, or unknown `flowKind`
- **THEN** the terminal refuses to construct any transaction and renders a sanitised validation error

### Requirement: Hybrid external publishing via stamped HTML export and Walrus blob
Frontier Flow MUST provide two external publishing paths from the same `TerminalManifest`:
1. **Stamped single-file HTML export:** Stamps the JSON-escaped `TerminalManifest` into a pre-built static HTML/JS terminal template (wallet-standard + `@mysten/sui` + browser-stubbed `@evefrontier/world-sdk`) so the owner can download a self-contained `index.html` for any static host or Walrus Sites (`site-builder`).
2. **Walrus manifest blob + shared static runner:** Publishes the `TerminalManifest` JSON to Walrus via `@mysten/walrus` (`writeBlobFlow` in `src/utils/walrusGraphClient.ts`) and produces a shareable runner URL (`#walrus=<blobId>`) suitable for `metadata::Metadata.url`.

#### Scenario: Exporting a standalone HTML terminal
- **WHEN** a player clicks "Download Standalone Terminal (HTML)" after deploying any of the 7 flows
- **THEN** Frontier Flow outputs a single self-contained `index.html` with the escaped manifest embedded that works when opened or deployed to Walrus Sites with zero runtime dependency on Frontier Flow's editor

#### Scenario: Publishing a manifest blob to Walrus
- **WHEN** a player clicks "Publish Terminal to Walrus" and signs the Walrus storage flow
- **THEN** Frontier Flow uploads the `TerminalManifest` JSON via `writeBlobFlow`, displays the resulting `blobId` and shared runner URL, and offers to write that URL to the Creation's `metadata::Metadata.url`

### Requirement: All seven flow terminals render live state and assemble atomic visitor PTBs
The standalone terminal MUST support live on-chain inspection and atomic visitor PTB signing for all 7 flows without requiring Frontier Flow:
- **#1 Vending & Buyback:** Live stock (`inventory::balance_of`) and buy/sell buttons.
- **#2 Dynamic Pricing:** Live curve quote + buyer-selected quantity + enforced `max_coin_paid` slippage cap.
- **#3 Tribe Rations:** Auto-detected connected `Character` tribe, active tier price or remaining cooldown timer.
- **#4 Killmail Bounty:** Active bounty criteria, remaining vault balance, `Killmail` selector/input, and claim status.
- **#5 Kit Bundler:** Docked ship cargo checklist against all recipe inputs and one-click atomic multi-item exchange.
- **#6 Rentable Billboard:** Current `metadata::{name,description,url}`, remaining lease window, minimum buyout price, and sanitised text inputs (no docking required).
- **#7 Pay-to-Power & Emergency Shedding:** Live `power_grid::projected_snapshot` (fuel vs. emergency floor, module draw/grants) and officer-override / paid-activation controls (no docking required).

All untrusted on-chain strings (entity names, descriptions, URLs, display labels) MUST be rendered via safe text APIs (`textContent`), never `innerHTML`.

#### Scenario: Dynamic pricing protects buyer from front-running
- **WHEN** a visiting pilot initiates a purchase on a Flow #2 terminal
- **THEN** the terminal passes the quoted `max_coin_paid` slippage bound into the Move `satisfy_*` call so the transaction aborts if stock dropped before confirmation

#### Scenario: Undocked visitor on an inventory flow
- **WHEN** a visiting pilot opens a docked-inventory terminal (#1, #2, #3, #5, or #4 item trophy) without an in-game docked ship recorded on the target Creation
- **THEN** the terminal surfaces a clear pre-flight blocker explaining that the pilot must dock in-game first and keeps the execute button disabled

