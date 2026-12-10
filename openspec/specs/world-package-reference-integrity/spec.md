# World Package Reference Integrity

## Purpose

Keep World package reference bundles coherent, verified, and read-only during runtime refresh and scheduled validation.
## Requirements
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

### Requirement: Maintained target references match verified deployments
The checked-in Stillness bundle MUST describe the replacement package with published and original ID `0x8b8a46ed766fa1358ce7c5c51f6a164b13d627a63e45343f69ed0ba0446c1aa1`, Object Registry `0xf6aed9361acc0d7021672b653ebe9dae45d88e11fecef01cc5434c8f60ae764f`, Server Address Registry `0xdb5f40fd5659e4f21d6b07ed3cedcd532a21a6054815a7b3fe3817631ed6dbd2`, source tag `v0.0.24`, and toolchain version `1.74.0`. The checked-in Utopia bundle MUST remain on its currently verified package lineage and source tag `v0.0.21` unless a later reviewed deployment change is verified atomically.

#### Scenario: Stillness references are loaded
- **WHEN** the application resolves the checked-in `testnet:stillness` target without an upstream drift observation
- **THEN** every package, registry, source, and toolchain field comes from the verified replacement bundle

#### Scenario: Utopia is re-verified without upstream change
- **WHEN** Utopia's upstream `published-at` and `original-id` still match the checked-in bundle
- **THEN** validation accepts its existing package lineage, registries, and `v0.0.21` source pin without replacing them with the newest repository tag

### Requirement: Source provenance matches deployed package identity
Each maintained remote target's `sourceVersionTag` MUST identify a repository revision whose target section contains the same `published-at` and `original-id` as the active bundle. The system MUST NOT select a source tag solely because it is the newest available tag.

#### Scenario: Matching historical source tag
- **WHEN** a historical tag contains publication metadata matching the active target and its deploy-cache snapshot is valid
- **THEN** source-provenance validation accepts that tag even when newer tags exist

#### Scenario: Newest tag has different source
- **WHEN** the newest repository tag does not represent the reviewed source provenance for the deployed package
- **THEN** the system retains the reviewed matching tag and does not silently advance the target

#### Scenario: Pinned tag identity mismatch
- **WHEN** a target's pinned tag contains `Published.toml` identity that differs from the checked-in bundle
- **THEN** validation fails with the target, tag, field, expected value, and actual value

### Requirement: Runtime manifest refresh cannot partially override a bundle
Runtime retrieval of upstream `Published.toml` MUST be observational and MUST NOT merge individual upstream fields into an active checked-in remote bundle. Legacy stored partial overrides MUST be ignored or removed. When an observed target identity differs from the checked-in identity, the system MUST expose stale-reference status and prevent deployment to that target until a complete verified bundle is released.

#### Scenario: Upstream identity matches
- **WHEN** runtime refresh observes package identity and toolchain metadata equal to the checked-in target
- **THEN** the target remains available and its active bundle remains entirely checked in

#### Scenario: Upstream identity drifts
- **WHEN** runtime refresh observes a different `published-at`, `original-id`, or toolchain version for a maintained target
- **THEN** the application marks that target stale, communicates that references require maintenance, and prevents deployment to it

#### Scenario: Runtime refresh is unavailable
- **WHEN** the upstream manifest cannot be retrieved or parsed
- **THEN** the application does not mutate the active bundle and preserves ordinary target readiness checks without claiming that freshness was verified

#### Scenario: Legacy browser override exists
- **WHEN** browser storage contains a version-2 or version-3 partial World package override
- **THEN** the application does not apply that override to any active package-reference bundle

### Requirement: Repository validation detects reference drift
The repository MUST provide one documented command that validates every maintained remote target against current upstream publication metadata, its pinned source tag, deploy-cache configuration and snapshot, and Sui testnet package and registry objects. The command MUST fail closed with actionable target-level diagnostics when data drifts, is malformed, is incomplete, or cannot be verified.

#### Scenario: All validation layers agree
- **WHEN** current manifest identity, source-tag identity, cache artifacts, package existence, registry types, and publication-created registry IDs all match the checked-in target
- **THEN** the command exits successfully and reports the verified upstream revision for that target

#### Scenario: Current manifest differs
- **WHEN** upstream `Published.toml` differs from a checked-in published ID, original ID, or toolchain version
- **THEN** the command exits unsuccessfully and identifies the target and each differing field

#### Scenario: Cache mapping is stale
- **WHEN** a target's deploy-cache mapping or checked-in snapshot does not correspond to its configured source tag
- **THEN** the command exits unsuccessfully and identifies the missing or mismatched cache artifact

#### Scenario: Registry object belongs to another lineage
- **WHEN** Sui testnet reports that a configured registry's Move type is not rooted at the target's `originalWorldPackageId`
- **THEN** the command exits unsuccessfully and reports the configured object, actual type, and expected type

#### Scenario: Replacement registry IDs differ
- **WHEN** the original package publication transaction created the expected registry types at IDs different from the checked-in registry IDs
- **THEN** the command exits unsuccessfully and reports the expected on-chain registry IDs

#### Scenario: Authoritative endpoint is unavailable
- **WHEN** a required GitHub or Sui testnet request remains unavailable after bounded retries
- **THEN** the command exits unsuccessfully and distinguishes an unverifiable endpoint from confirmed metadata drift

### Requirement: Publication manifest parsing fails closed
The system MUST parse the required Stillness and Utopia sections of the generated publication manifest into a typed metadata representation. It MUST reject absent sections, duplicate required keys, malformed package IDs, and sections that provide neither a valid `published-at` nor `original-id`.

#### Scenario: Replacement section is valid
- **WHEN** a target section contains equal valid `published-at` and `original-id` values plus a toolchain version
- **THEN** parsing returns a replacement-lineage metadata record

#### Scenario: Upgrade section is valid
- **WHEN** a target section contains distinct valid `published-at` and `original-id` values plus a toolchain version
- **THEN** parsing returns an upgrade-lineage metadata record preserving both identities

#### Scenario: Required key is duplicated
- **WHEN** a target section repeats a required identity key
- **THEN** parsing fails rather than choosing one value

#### Scenario: Target section is incomplete
- **WHEN** a required maintained target section is absent or has malformed identity metadata
- **THEN** parsing fails with a diagnostic identifying the target and invalid field

### Requirement: Scheduled integrity validation is read-only
The repository MUST run World package reference validation at least weekly and on manual dispatch. The workflow MUST use frozen dependencies, SHA-pinned third-party actions, bounded execution, concurrency control, and no repository write permission, and MUST NOT automatically modify package references in response to mutable upstream data. GitHub context and step outcome values rendered by a shell summary MUST be supplied as shell data and MUST NOT be interpolated into shell script source.

#### Scenario: Weekly references remain current
- **WHEN** the scheduled workflow finds every target coherent
- **THEN** it completes successfully and records a concise verification summary

#### Scenario: Weekly drift is detected
- **WHEN** the scheduled workflow detects drift or cannot verify an authoritative endpoint
- **THEN** it fails with remediation-oriented diagnostics and leaves repository contents unchanged

#### Scenario: Maintainer requests immediate validation
- **WHEN** a maintainer invokes the workflow manually
- **THEN** it performs the same validation and permission-constrained behavior as the scheduled run

#### Scenario: Summary context is rendered as data
- **WHEN** the workflow writes its verification summary from a valid Git ref containing shell metacharacters
- **THEN** the event name, ref, run identifier, and check outcome reach the shell only through environment bindings and quoted expansions, and no `run` script directly interpolates GitHub or step context

### Requirement: Maintainers have a complete update runbook
The project documentation MUST explain authority precedence, upgrade-versus-replacement classification, all atomic bundle fields, source-tag selection, on-chain registry discovery, deploy-cache regeneration, verification commands, real-WASM smoke testing, runtime drift behavior, rollback, and scheduled-workflow remediation. Contributor and deployment documentation MUST link to this runbook.

#### Scenario: Maintainer handles a replacement
- **WHEN** upstream changes a target's `original-id`
- **THEN** the runbook directs the maintainer to discover and verify new lineage-bound registries, select matching source provenance, regenerate cache artifacts, and update the whole bundle

#### Scenario: Maintainer handles an upgrade
- **WHEN** upstream changes `published-at` without changing `original-id`
- **THEN** the runbook directs the maintainer to preserve lineage identity while re-verifying registries, source provenance, toolchain metadata, and cache artifacts

#### Scenario: Maintainer rolls back an invalid update
- **WHEN** post-update verification fails
- **THEN** the runbook provides an atomic rollback procedure that keeps the affected target unavailable rather than restoring partial runtime overrides

