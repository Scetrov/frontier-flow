# Handoff: Frontier Flow Cycle 8 exploration

**For Antigravity · 2026-12-07 · Explore mode.** The research and static gallery are ready for review. There is no active OpenSpec change and no application implementation to resume. Read this file and open [the HTML gallery](index.html) locally before proposing changes. [Composition notes](README.md) explain the examples and link to upstream tests.

## Goal and scope

The operator expects World Contracts `dev` to roll out to **Stillness on December 15** and wants the migration to land on **Frontier Flow’s `dev` branch first**. Treat the date and rollout branch as operator-provided context, not independent verification of the deployed revision. Design around practical v1 capabilities rather than porting the old turret palette. Drop turret authoring and execution; the exploration recommendation is to keep legacy saved graphs readable and exportable without making them executable in v1.

Assess the design on three axes: **coverage** of practical player jobs, **completeness** on Stillness with real player wallets, and **node granularity** that keeps useful compositions short. The proposed first acceptance set is:

| Flow | What it proves |
| --- | --- |
| Move cargo | An owner can transfer an item between eligible inventories, including real in-game ownership and docking arrangements. Failure rolls back both sides. |
| Offer and use a barter | An owner can register a named action with exact item variants and quantities, and a second, docked player can execute it atomically. Invalid items, quantities or docking leave stock unchanged. |
| Refuel and recover | An owner can use inventory cargo to refuel via the supported sponsor path, see the result, and deliberately restart a tripped grid if the target allows it. |

These are recommendations, not approved release criteria. They cover a useful Inventory and Fuel release, not all v1 functionality. Fitting/layout, payments, metadata, and other capabilities can follow concrete player use cases. Game-admin operations, arbitrary custom Move, and unattended automation are separate concerns.

## Design to carry forward

- **Read / Apply action / Run transaction** are distinct. A named entity action registers ordered requirements; execution satisfies them in a Sui programmable transaction. These examples do not require publishing a new Move package.
- **One block per player intent.** Use fields for entities, variants, quantities, and bays; put ordered rules in one configuration card. Show `Item` connections where cargo actually flows. Keep request handling and capability borrow/return out of the palette but visible in transaction review. Reject duplicated or unconsumed items in these recipes.
- **Reuse the editor, storage/sharing, wallet, and review patterns.** The old emitter and deployment hook are explicitly turret-oriented: see [`src/compiler/emitter.ts`](../../src/compiler/emitter.ts) and [`src/hooks/useDeployment.ts`](../../src/hooks/useDeployment.ts). Legacy graph import currently rejects unknown node types in [`src/utils/graphDocument.ts`](../../src/utils/graphDocument.ts); deleting turret definitions alone would break imports.

## Upstream findings that affect the plan

- [World Contracts `dev` at `531328f`](https://github.com/evefrontier/world-contracts/tree/531328fd1e199f777df18171816509164bbae738) is the snapshot reviewed for these mockups. It is **not** equivalent to GitHub release `v1.1.24`. At the reviewed `dev` revision, loading a fuel item requires an owner `AccessCap` and an `AdminACL`-approved gas sponsor, not the later `Refuel` policy API. Docking is recorded by the game/admin, not set by a player. A storage-unit cap may be parked on a character and need borrowing and returning in the same transaction.
- The [Cycle 8 builder scaffold](https://github.com/evefrontier/builder-scaffold/tree/cycle-8) labels itself WIP. Its gate and storage examples still use the old `world::` model. Use it as context for builder intent, not as the v1 ABI or proof that gates exist on the target.
- The reviewed upstream SDK declares `@mysten/sui` v2 while Frontier Flow uses v3, and its public entry exports config loaders that use `node:fs`. Check the browser build and transaction helpers for the exact target revision before adopting the SDK or choosing an alternative. Do not use npm `latest` as an ABI proxy.
- The refuel mockup intentionally uses a powered, docked supply ship: a tripped outpost can lose access to its own powered inventory. Upstream’s inventory-to-fuel test used same-entity inventory on localnet. The docked-ship recovery shown in the mockup combines upstream behaviors and is **not** a tested Stillness flow.

## Resume in this order

1. **Preserve and review the mockups.** At handoff, `main` was at `2d5f66d` and the gallery files were untracked; no code changed, no commits or pushes were made, and `origin/dev` was not present when checked. Do not assume Antigravity has the local files if starting in a different checkout. Chromium verified the HTML/CSS/logo and navigation at 1440, 768, 390, and 320 px with no horizontal overflow. No application tests or on-chain transactions ran.
2. **Confirm rollout and access.** Obtain the exact Stillness deployment revision and verified package/shared-object references. Confirm exposed actions, real owner-cap arrangements, the docking path, and whether Frontier Flow can obtain approved sponsorship. A self-deployed testnet using admin fixtures proves transaction mechanics, not player access on Stillness.
3. **Propose before implementing.** Once the operator confirms the acceptance flows, create an OpenSpec proposal. Clarify whether to create Frontier Flow `dev` if still absent. Leave writes gated until each supported flow works with real player wallets on Stillness. Read-only is a safe fallback when access is blocked, not completion of the write flow.
