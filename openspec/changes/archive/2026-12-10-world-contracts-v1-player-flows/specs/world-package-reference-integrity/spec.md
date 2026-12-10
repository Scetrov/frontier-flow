## MODIFIED Requirements

### Requirement: Remote World package references are atomic
The system MUST treat each maintained remote v1 target's `world.json` manifest—including `chainId`, every deployed v1 package (`core`, `character`, `metadata`, `creation`, `variant`, `power`, `inventory`, `generic_module`, `killmail`, and optional `currency`) with its `originalId`/`publishedAt`/`version`, all shared object references (`ObjectRegistry`, `VariantRegistry`, `KillmailRegistry`, `AdminACL`, and optional `EveCurrency`), `sourceVersionTag`, `toolchainVersion`, verification date, and checked-in dependency snapshot—as one atomic reference bundle. The system MUST NOT activate a bundle assembled from packages or shared objects belonging to different deployments or source revisions, and MUST keep undeployed environments (such as `live` before Stillness rollout) write-gated until a complete `world.json` bundle is verified.

#### Scenario: Complete v1 target manifest
- **WHEN** a maintained v1 target (`testnet:dev`, `testnet:test`, or `testnet:stillness` once deployed) provides a complete `world.json` bundle with matching source revision
- **THEN** the target activates atomically for compilation, PTB construction, and terminal export

#### Scenario: Placeholder-only target remains write-gated
- **WHEN** `deployments/live/world.json` contains only MVR `appCap` placeholders without `chainId`, `packages`, or `sharedObjects`
- **THEN** validation marks `testnet:stillness` as undeployed and keeps deployment writes gated while allowing authoring and testing against deployed `testnet:dev` or `testnet:test` targets

#### Scenario: Environment without currency package
- **WHEN** a deployed target manifest (such as `testnet:test`) omits `packages.currency` and `sharedObjects.EveCurrency`
- **THEN** validation accepts the bundle as valid with `hasEveCurrency: false`, and payment flows default to `sui::sui::SUI` instead of failing target resolution
