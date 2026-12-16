# A keeper's island

16 December 2026. Owner direction for PocketBarrel. Use the [roadmap](ROADMAP.md) for the open work and this plan for what each place contributes to a play session.

## What connects the places

The tavern is the dependable way to earn. A customer sits, orders and pays for a drink or meal. The player chooses how to spend those earnings. Building, combat and fishing can all be enjoyed on their own. Keep the same bag, clothing, tools and wallet across places.

| Place | Reason to visit | What goes home | First thing to try |
| --- | --- | --- | --- |
| Tavern, kitchen and cellar | Serve a shift, cook a dish, brew or age a drink | Spendable earnings and an inn that reflects the owner | Carry two orders around the tables and reach the stove without moving a chair |
| Your land | Roam and shape the terrain, grow ingredients and build from scratch | Harvests, seeds, a permanent personal build | Cut a stream into a bank and build a bridge. Close the stream with a dam |
| Town Park and island water | Fish at a bank with an optional dish as bait | A catch for supper or display | Catch a fish, hold it in the bag and follow a real recipe home |
| Castle Square and South Beach | Meet players, buy supplies, search the shore | Coastal decorations, a wearable cap and building materials from town | Spend a boot and float at Nella's counter. Bring a shell chime home |
| Mine | Find ore, decide how far to go and leave with it | Metal for tools and fittings | Bring two ores to the forge and inspect the next piece |
| Crypt | Fight, dodge, explore chests and make it back | Distinctive loot and keepsakes | Bring a find home and see what was kept at the exit |
| Hotel | Arrange a room and visit a host | A place to show completed sets and invite a friend | Visit a furnished room and return to the same floor |

## First route to ship together

1. Serve the first guest in a furnished hall. Leave the counter with an open route to both the brewhouse and kitchen. Keep an existing handmade room intact.
2. Enter Your land from the garden door or the travel pin. The island has grass, water, flowers, trees and rocks. The owner chooses where buildings belong. Keep the underlying island seed and every player edit.
3. Dig out a bank. Water travels down first and then across open cells, up to five steps. Plug a channel, leave, reopen and check that the source and build persist. A stream cannot multiply bucket water. The flow is a visual result of the terrain. Only source water supports fishing and collection in this release.
4. Return with Tavern from anywhere on land. The inn door is useful even if the player has excavated the original arrival spot. Keep separate Travel destinations for the mine and crypt.
5. Check on a phone that the bag can select a block or seed, a double tap holds a tool, a long press explains it and an empty stack disappears. The route should remain playable without a second player.

## Playable routes through letter 30

The stove names the regular requesting a dish. The serving hatch can put it on the menu at the current price. A staged plate of Grilled perch went to a naturally arriving customer for 24 gems once. An empty hook at an island pond also passed through catch, cooking, service and payment in one 360 px browser run with a seeded cast and automated reeling. In Workshop, forge three copper ore for a fee of two gems. Under Carpentry combine the bar with one glass and one coal. Choose Lantern block for the island or Deep lamp for the room. Island placement, reload, recovery and touch Undo passed at 360 px. The catalog and bag share Bridge and Cabin filters. Lay three full blocks between banks with the stream just below the deck. The 360 px bridge test left running water under three deck blocks.

## Building a cabin

Under Catalog, Blocks, Cabin, pick Roof tiles. Hold the stack in the bag to plan an even gable, counting overhang in both dimensions. A four by four roof needs sixteen pieces. Build the end walls and a one-block work step on either side first. Lay the two outer rows with the high edges facing inward. Move one level up and one block inward for each next row. Tap the top of a slope to copy its direction. Break a new slope to move it. Old flat pieces keep their original break rules.

The cabin and pavilion passed a staged walk, camera cutaway and reload. The next building check combines a player-built cabin, lantern and stream crossing after rejoining. Check controller movement along the eaves and place the last piece from both sides on a phone.

## Next playable releases

The entries below expand existing roadmap IDs. Each row describes a visible result and the check that should decide whether it ships.

| Order | Work | Player action and result | Acceptance |
| --- | --- | --- | --- |
| 1 | FH-B, D16, BV1 | Build a cabin with matching roof slopes, corner joins and a bridge over a stream | Rotate and reclaim each piece, follow the roof cutaway, restore the same construction after reconnecting |
| 2 | MI-12, GA6, KITCHEN | Fish at home or in town, then turn one catch into a house special requested by a guest | Empty hook works, spent bait disappears, one plate pays once using the existing menu price |
| 3 | D12, MI-14 | Select a seam in the mine, bring ore to the forge and fit a copper Lantern block to the cabin | Show required ore before spending, deduct once, recover the lamp when rebuilding |
| 4 | D17, D23, MI-10 | Win a crypt encounter and display a distinctive trophy or wearable variant back home | A loss explains retained loot. Equipping or moving the reward never grants a second copy |
| 5 | BEACH, D21, D24 | Follow a storm bottle to the lighthouse and earn an original nautical furnishing for a seaside dining room | Show exact costs at Nella, allow a solo route, handle a tide change and a full bag |
| 6 | O5, F8, O9 | Invite a visitor to see the inn, hotel and a read-only island view with the owner's outfit and latest blocks | Two accounts see identical builds. Visitors cannot edit. Disconnect, private door and a server with older IDs fail safely |
| 7 | Midwinter, Big Catch, EC1 | Host a seasonal supper after a fishing event, then offer a spare decoration through the existing exchange plan | Solo event works across rollover. A transfer requires server ownership checks, inventory capacity and exactly one settlement |

## Next work after the roof

- MI-12 and KITCHEN. Repeat with manual reeling in Town Park, then bring the catch to the stove with one turnip. Check one plate, one guest and one payment. Count tips separately.
- D17 and D23. Trace the first Bone King defeat through the existing Knight helm unlock. Show only a newly granted wearable on the result screen, including after a later defeat in the same run. Check a repeat clear and an owner who already has the helm. Point to the Skull trophy recipe when the matching materials are in the bag.
- BEACH. Prototype a storm bottle clue for the lighthouse. The tower is offshore, so put the target on dry sand and show where to return to Nella. Try a miniature beacon in glass as a table light. Preserve a clue across a tide change and a failed trade. Check the first tide against the existing beach rewards before choosing a price.

## Decisions to preserve

- First-day income stays understandable. Compare the same simulation against the previous commit. Review added reward sources separately because the baseline omits beach barter, room layouts and streams.
- Keep existing saves and server compatibility. Use ordinary chunk differences for terrain. Do not silently remove player construction. Retain the old land types and the current bedrock, height and map boundaries.
- When staffing a release, assign the shared rule, visible world and phone route separately. The integrator checks their combined state once, resolves regressions at the source, then publishes a verified batch to the site. Refill a free slot with the next independent task from the same route.
