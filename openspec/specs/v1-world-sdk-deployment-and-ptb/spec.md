# v1-world-sdk-deployment-and-ptb Specification

## Purpose
TBD - created by archiving change world-contracts-v1-player-flows. Update Purpose after archive.
## Requirements
### Requirement: Browser-safe @evefrontier/world-sdk bundling
Frontier Flow MUST adopt `@evefrontier/world-sdk` for v1 PTB construction while ensuring browser builds never execute its Node-only `dist/config/presets.js` or `dist/config/load.js` modules. Vite configuration MUST stub those Node-only config modules at build time so production bundles emit zero Node-externalization warnings and never throw on module load in browsers.

#### Scenario: Building the client bundle with world-sdk imported
- **WHEN** `bun run build` bundles client code importing PTB builders from `@evefrontier/world-sdk`
- **THEN** the build completes with zero `node:fs`/`node:path`/`node:url` externalization warnings and no top-level `fileURLToPath` call in the emitted assets

### Requirement: Owner setup PTB handles AccessCap custody and action shadowing
When deploying a v1 flow to an owned Creation, Frontier Flow MUST inspect the target `Entity` on-chain before requesting a wallet signature to: (1) detect whether the Creation's `AccessCap` is held directly by the wallet or parked on a `Character` entity and wrap setup calls in `entity::borrow_access` / `entity::return_access` when parked; (2) check `AdminActionsKey` and block deployment with a clear error if the chosen owner action name would be shadowed by an existing admin action; and (3) emit `entity::enable_action` plus action-scoped `access::set_rule<CargoIn|CargoOut>(entity, some(actionName), [])` (for public cargo actions) or `access::set_rule<P>` (for ADR 0007 policy flows like Flow #7).

#### Scenario: Owner action collides with an admin action name
- **WHEN** a player attempts to deploy an `exposeActionSink` whose name matches an existing entry in the target Creation's `AdminActionsKey`
- **THEN** pre-flight validation blocks signing and explains that the admin action would shadow the owner action

#### Scenario: Creation AccessCap is parked on a Character entity
- **WHEN** the target Creation's `AccessCap` is object-owned by the player's `Character` entity rather than directly owned by the wallet address
- **THEN** the owner setup PTB automatically borrows the `AccessCap` via `entity::borrow_access`, runs `enable_action`/`set_rule`, and returns it via `entity::return_access` in the same transaction

#### Scenario: Optional metadata.url update after terminal publish
- **WHEN** the Creation has a `Metadata` component and the owner enables "Link terminal URL on Creation"
- **THEN** Frontier Flow constructs a `metadata::edit` PTB preserving existing `name` and `description` while setting `url` to the published Walrus or hosted terminal URL

