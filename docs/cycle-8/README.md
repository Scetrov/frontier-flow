# Cycle 8 composition gallery

[Open the styled HTML compositions](index.html) directly in a browser from a local checkout. No build or dev server is needed.

These notes accompany **non-functional canvas sketches**, not importable graphs or a list of committed features. Names, quantities, entities and wallet roles are illustrative. The sketches use the [World Contracts `dev` revision reviewed for Cycle 8](https://github.com/evefrontier/world-contracts/tree/531328fd1e199f777df18171816509164bbae738); actual Stillness actions, access and sponsorship still need verification.

| Composition | What it illustrates | Visible canvas blocks |
| --- | --- | ---: |
| [Move cargo](#1-move-cargo) | Compose an ordinary inventory operation without a node per chain call | 2 |
| [Offer and use a barter](#2-offer-and-use-a-barter) | An owner configures an action that a different player can run | 1 to configure, 3 to run |
| [Refuel and recover](#3-refuel-and-recover) | Connect Inventory and Fuel, then make a separate power decision | 1 to inspect, 2 to refuel, 1 to restart |

**Read** shows on-chain state. **Apply action** registers a named action on an owned entity. **Run transaction** performs an operation the target already allows. Applying an action does not run it; running it does not publish a Move package.

## 1. Move cargo

**Player goal:** Move 20 units of a specific plate variant from a ship hold into my outpost inventory. My ship is already docked at the outpost in-game.

```text
┌─ Withdraw cargo ───────────────┐             ┌─ Deposit cargo ────────────┐
│ Source: my ship / Cargo hold   │             │ Destination: my outpost    │
│ Item: plate / standard         ├── Item ────►│ Inventory: Supplies        │
│ Amount: 20 units               │             │ Use the incoming cargo     │
└────────────────────────────────┘             └────────────────────────────┘
```

**Before signing:** “Move 20 standard plates from Cargo hold to Supplies in one transaction.” The review shows the actual entities, their required actions and access, and any known blocker such as missing docking, unavailable capacity, or an unpowered inventory. A wallet can own both entities without being able to skip docking or the inventory's requirements.

**After confirmation:** Cargo hold shows 20 fewer plates and Supplies shows 20 more. If the deposit fails, the withdrawal does not go through either. The `Item` wire represents cargo, not execution order alone: it cannot be used twice, and this recipe is incomplete until it has a destination.

**What stays off the canvas:** Opening and completing the requests, and borrowing and returning an owner capability if it is held by the player's character. Those details belong in the transaction review when relevant, not in the palette. See [inventory ownership via a character](https://github.com/evefrontier/world-contracts/blob/531328fd1e199f777df18171816509164bbae738/sdk/world-sdk/src/__integration__/inventory-owner-via-character.test.ts).

## 2. Offer and use a barter

**Station owner's goal:** Offer one standard lens in exchange for exactly one unit of a specific fuel item. I want visiting pilots to use it without borrowing my owner capability.

```text
APPLY ACTION                            Entity: Trading post
┌─ Configure action: fuel-for-lens ─────────────────────────┐
│ Access: public, subject to the cargo requirements below   │
│ 1. Accept exactly 1 fuel item of the selected variant     │
│ 2. Release exactly 1 standard lens                        │
└───────────────────────────────────────────────────────────┘
```

The owner sees an ordered list of requirements, with item type, variant, and exact quantity on each row. The review says **this creates a public offer**; it does not move any stock. It should flag names already reserved by a game-admin action: an owner action with the same name would be shadowed.

**Visiting pilot's goal:** Use the offer with fuel from my docked ship and take the lens back into my hold.

```text
RUN TRANSACTION
[Withdraw 1 fuel from my hold] ── fuel Item ──► [Use fuel-for-lens at post]
                                                        │ lens Item
                                                        ▼
                                               [Deposit into my hold]
```

**Before signing:** “Give 1 of the listed fuel variant; receive 1 standard lens into Cargo hold.” The pilot has access to their own hold, not the station's stock. The station grants only the exchange described by the action. The game must already have recorded docking; there's no player-side **Set docked** node.

**After confirmation:** Both inventories reflect the exchange. A wrong variant, wrong quantity, undocked ship or failed final deposit must not leave either party with a partial trade. This example is based on the [upstream dev inventory swap test](https://github.com/evefrontier/world-contracts/blob/531328fd1e199f777df18171816509164bbae738/sdk/world-sdk/src/__integration__/inventory-swap.test.ts).

**Node-sizing check:** Offer **Use barter** as an editable recipe for those three blocks. Do not ask the pilot to build the station's requirements again, or use a separate node for each field on the owner's card.

## 3. Refuel and recover

**Outpost owner's goal:** Get my outpost running again after it ran out of fuel. My docked supply ship has the matching fuel variant and a powered inventory of its own. This avoids relying on the outpost's inventory while its grid is tripped.

```text
READ
[Inspect power grid: outpost]  →  Grid tripped; Main bay empty

RUN TRANSACTION A
[Withdraw fuel from supply ship] ── fuel Item ──► [Load Main bay]
                                                Owner access + approved sponsor

READ AFTER CONFIRMATION
[Inspect power grid: outpost]  →  Main bay refuelled; grid still tripped

RUN TRANSACTION B (explicit choice)
[Power on outpost grid]        →  Recheck the grid and module power state
```

**Before signing:** The refuel review shows the selected inventory and bay, the docking relationship, the fuel variant and amount, owner access, and the sponsorship requirement. If Frontier Flow cannot obtain an approved sponsor, it can still show the grid state but should not offer a refuel transaction the user cannot finish. The **Power on** step is available only if the target exposes the operation and the owner can satisfy it.

**After confirmation:** Confirm the cargo decrease and fuel added to the intended bay. Keep that separate from the projected fuel remaining, which changes with consumption. Adding fuel does not wake a tripped grid on its own. Recheck whether modules actually regain power after restarting. The supply-ship sketch combines two upstream examples; the refuel test itself uses inventory on the same entity. See the upstream [inventory-to-fuel test](https://github.com/evefrontier/world-contracts/blob/531328fd1e199f777df18171816509164bbae738/sdk/world-sdk/src/__integration__/inventory-fuel-item.test.ts) and [grid trip and recovery test](https://github.com/evefrontier/world-contracts/blob/531328fd1e199f777df18171816509164bbae738/sdk/world-sdk/src/__integration__/power-burn.test.ts).

**Node-sizing check:** Fuel type, amount, and bay are fields. Inspecting fuel is a read, not an unattended trigger. Keep the operator's restart decision visible rather than hiding it inside **Refuel**.

## What to look for in these sketches

- Can you tell what will happen and which inventory or bay will change without knowing Move or reading a transaction trace?
- Is it obvious which steps are reads, which change the world, and where the game or a sponsor has to cooperate?
- Can a player edit a recipe by changing a few fields, while still being able to see how the cargo moves?
- On Stillness, can an ordinary owner and a visiting pilot complete these flows with their existing entities and wallets, without admin credentials or test fixtures?
