# A place worth visiting | 16 December 2026

**A test for the keeper.** Make a guest room above a working inn. Choose a colour, bring a stone home, display a catch or an apron and serve a supper that belongs there. A visitor should be able to point to one thing they would like to make and find out how to start. Try this first with a second person holding the same phone. The existing online gates still apply.

This study follows [Cubic Castles](STUDY-CUBIC-CASTLES-15DEC.md) and [Habbo](STUDY-HABBO-15DEC.md). It focuses on materials, tools, ownership and reasons to come back. The evidence comes from developer help, game catalogues and community descriptions. These are design comparisons. We did not log into either game. The experiments below are PocketBarrel proposals unless a code path or test is identified. The other three games are in the [inn study](RESEARCH-INN-16DEC.md) and [seed study](RESEARCH-SEEDS-16DEC.md).

## 1. Find the material in the world

[Cubic Castles' mine guide](https://cubiccastles.fandom.com/wiki/Natural_Mines) describes different resources in different environments. Some ores recur in several places. The [official recipe catalogue](https://www.cubiccastles.com/recipe_html/recipes.html) puts finished furnishings alongside production equipment. A useful distinction for PocketBarrel is between a place to find a resource, a place to work it and somewhere to live with the result.

| Existing work | Player experiment | What would count as success |
| --- | --- | --- |
| BV1a, D16 | Find a pink outcrop on Your Land. Keep the surface seed and use the stone as the first corner of a foundation. Look below the outcrop. | Pick up, place, reload and recover the same block. Digging up a placed block can never renew the wild outcrop bonus. Inspect [the vein pass](../shared/src/realm/granite.ts) and [the drop rule](../shared/src/realm/punch.ts). |
| MI-12, BEACH | Build the dry end of a pier, catch dinner, then bring back a natural shell for a lamp. Ask a second player to identify the shoreline material without opening the shop. | A short walk and one use teach the source. Stop if the lamp is the only way to distinguish one pier from another. Preserve fishing without bait. |
| D11, BV1 | Give a keeper one piece of mine copper and the granite corner. Have them turn the copper into a lantern and light the corner. | The Forge and Carpentry each explain the next missing input. The building looks different at night. Removing the lantern returns it once. Mine currency and tavern income are unchanged. |
| D12, D17 | Use a recovered crypt trophy to mark a stair landing. Examine it before and after the next boss. | The visible record advances on a banked win. Losing a run never removes a mounted trophy or duplicates the item. |

**Terrain that belongs to someone.** The mine guide describes regeneration under specific conditions. A keeper expects a tunnel in their home to stay dug. Retain the saved edits on Your Land. In a separate mining run, repeatable resources can be available again on entry. Test with a cabin floor, a tunnel directly underneath, an unfinished swing, a dropped item and a planted tree. A new material should leave those columns alone.

## 2. Tools and workstations

The [Cubic Castles catalogue notes](https://cubiccastles.community.forum/cc-wiki/page?slug=official-item-and-block-notes) describe a workbench tool slot, extraction and linked doors. Each gives a physical object a second purpose. The [community farming guide](https://cubiccastles.community.forum/cc-wiki/page?slug=farming) describes placing soil, sowing and watering, then larger tools as a farm expands. A [perk overview](https://cubiccastles.community.forum/cc-wiki/page?slug=perks) documents choices at level-up. These observations suggest three separate tests.

1. **D21. Keep the chosen hand predictable.** Hold a bucket beside a planted bank, switch to planks, then equip the rod. Tap the same surface for each action. Try with a full bar and with the chosen slot hidden by rotation. The hand, first tap and action button should agree. A held stack that reaches zero must clear even after room travel. [Inventory](../client/src/three/game/inventory3d.ts) and [water input](../client/src/three/realm/realmInput3d.ts) are the join.
2. **T14-2. Show what a tool does before spending a crop.** From an ingredient in the kitchen, compare cooking now with holding the ingredient for a drink. If a pair of recipes needs three turnips and the keeper owns two, name that shortage once. Use existing recipe quantities. One turnip cannot be promised to both stations. See the [cellar and stove cases](RESEARCH-INN-16DEC.md).
3. **D25. Let an ordinary room reveal a surprise.** After a successful supper, try one tiny environmental change where the player already walks, such as a guest folding a paper bird near a lit window. It should be possible to miss it, finish the shift and see it later. No extra permanent task, no surprise deduction. Check reduced motion and a room with no free table space.

**Choice of destination.** A linked doorway is immediately understandable when both ends are visible. For O5 and the hotel shell, test a suite sign that carries the same room motif as its Reception entry. Let a player turn back before entry. Test the suite becoming private during the walk. The destination must still be checked on arrival and the visitor must have a way back.

## 3. What guests can learn from a room

[Habbo crafting](https://help.habbo.com/hc/en-us/articles/360011621639-Crafting) distinguishes known and secret recipes. [Habbo clothing](https://help.habbo.com/hc/en-us/articles/360011513100-Habbo-Couture-Sellable-clothing) illustrates an irreversible conversion from a room object to a wearable. [Cubic Castles' mannequin notes](https://cubiccastles.community.forum/cc-wiki/page?slug=official-item-and-block-notes) describe displaying clothes in a shop. [Habbo bots](https://help.habbo.com/hc/en-us/articles/360011620199-Bots) can take their outfit from a player. These are four different ideas. Treat reversibility and discovery separately.

| Roadmap | Smallest experiment | Failure to prevent |
| --- | --- | --- |
| RL1, 5.12 Recipe Room | Examine a friend's Mossy stone. Before personal discovery, tell the visitor which kinds of seeds to try. After discovery, show the player's own recorded pair. | A room visit cannot grant credit or expose a host's private discovery list. Switching the order of parents must not change the result. |
| D24, MI-10 | Put a tailor's stand next to the inn desk. Preview one saved outfit on the stand, including the apron and hat, with a clear action to remove the display. Start with a local preview using [wardrobe counts](../shared/src/wardrobe.ts). | Showing clothing cannot consume, grant or duplicate it. Changing clothes on the keeper leaves the displayed set legible. Test a lost spare and a missing component. |
| D15, F-TR5 | Let a served guest turn toward an actual mounted catch. Leave the keeper free to serve a second table. | Empty plaque, hidden wall, tall cabinet and reduced motion suppress the glance. Chairs and normal table tops should leave the view open. The [current glance test](../client/src/three/tavern/catchGlance.test.ts) covers the object checks. |
| D24, F8 | Reuse the colour of the keeper's apron on a temporary portrait beside the room listing. Show the real wearer after arrival. | Previewing an outfit without owning a missing piece cannot appear as public ownership. No inferred access rights from a hat or title. |

**First sketch for a solo room visit.** Ask someone to find the block, gesture and meal that tell the story of this inn. Give them one minute and no verbal instructions. Record what they point to first, the first incorrect tap, and whether they can walk to the table. Repeat with the same furniture packed together. Keep the floor legible before adding a fourth visual clue.

## 4. A visit, a shared build and a sale are separate decisions

[Habbo groups](https://help.habbo.com/hc/en-us/articles/360011512600-Groups) connect a home room to membership, colours, badges and roles. Contributors retain ownership of their furnishings. [Furniture support](https://help.habbo.com/hc/en-us/articles/360011512940-What-is-Furni) explains how room settings control building. [Room access options](https://help.habbo.com/hc/en-us/articles/221642468-What-tools-do-I-have-to-safely-surf-Habbo) also affect discoverability. This is a reason to test each right on its own.

| Step | What a player can try | Two-person failure case |
| --- | --- | --- |
| O5, S4 | View a suite and return to Reception. A later test permits looking inside a tavern. | Host closes access while visitor is at the door. Visitor cannot use a station, claim a bill or see private inventory. |
| O9, BW1 | Visit a finished pier from the public landing and walk to the opposite bank. | Owner removes a support or revokes access. Provide an exit and prevent editing a visitor's copy of the world. |
| 5.10 | Try a shared inn colour and a single contributed stool. Keep an ownership record distinct from room access. | Contributor leaves the club while the owner removes the stool. Return exactly one item to its owner. Requires agreed server ownership rules first. |
| EC7, EC9 | Examine a stack in a player's shop before choosing a quantity. A sold item becomes unavailable immediately. | A buyer changes quantity, a seller withdraws and another buyer tries to pay. Require fresh confirmation, the existing ledger and a single outcome. |

[Habbo's Marketplace guide](https://help.habbo.com/hc/en-us/articles/360011512540-The-Marketplace) describes unsold inventory and cancellation. Prototype the return trip before adding a stall. A keeper should be able to show a lamp indefinitely, take it down and know whether it is on display, in a listing or back in the bag. Avoid assigning two of those states at once. These scenarios remain subject to EC1, EC2, EC11 and EC13. No multiplayer switch is requested by this document.

## 5. A seasonal activity with an ordinary ending

[Habbo quests](https://help.habbo.com/hc/en-us/articles/13964419295378-Quests) group actions from different activities. Its [reward track introduction](https://help.habbo.com/hc/en-us/articles/36702906479762-Introduction-Reward-Track) describes room, appearance and visit goals. [Cubic Castles' special items](https://cubiccastles.community.forum/cc-wiki/page?slug=official-special-items) include environment stamps. In PocketBarrel, a change in the room can communicate that an occasion has begun.

**Proposed coastal evening, BEACH and MI-14.** Nella's shell decoration and a nearby chime catch a glint of light on a new tide. Test both a table lamp and a floor lamp. The keeper can play the chime manually as usual. The effect should happen at most once per tide even if the keeper moves the lamp or reloads. A visible effect carries the meaning with sound off. Reduced motion keeps a static glint. Skip the cue if the player is serving or away. No ticket, permanent timer or paid entry.

**Proposed winter supper, Midwinter and D28.** Use [the existing calendar](../shared/src/tavernCalendar.ts) to identify tonight's meal, prepare it and sit a regular by the lit window. Test claiming around the date change using [the live Midwinter rules](../shared/src/events/midwinter.ts). Distinguish an ordinary sale from a seasonal task and a ticket. The [general event frame](../shared/src/events/eventFrame.ts) is separately gated. Test one player alone before scheduling a public gathering. A future host may invite visitors after moderation and 5.3.

## 6. What to try next

Run the following checks on a small touch screen and repeat the risky interactions on a real phone. Mark a failure against the existing roadmap ID so the review survives a change of team.

1. **Build.** Find wild granite, replant a seed, cross dirt with stone, place the harvest, undo and rejoin. Count remaining items at every step. Take separate notes when the harvest has no bonus seed.
2. **Serve.** Put the final dish on a tray. Refill only its slot. Check the tray is still deliverable, the chosen guest pays once, the adjacent dish stays put and the menu price survives.
3. **Show.** Hang the catch, serve a regular, open the plaque near a barrel and remove it. Compare a crowded table with a clear line of sight.
4. **Return.** Visit the tide pair a second time before and after a tide boundary. Check the same local game with the sound muted, then with reduced motion.
5. **Connect later.** Leave shared room edits, hosting, voting and exchanges on the existing server roadmap. Each should have its own two-person test with a closed door, a disconnect and an inventory check before release.
