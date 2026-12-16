# Running a full inn | 16 December 2026

**Start at the cellar stairs.** A keeper has four aged mugs downstairs, one fresh mug on the bar and a thirsty regular. Can they predict which drink will fit, decide what to serve now and get back to the right table? This is a useful first test because it exercises two rooms and a real choice without adding a recipe or changing a price.

This follows the [15 December study](STUDY-TRAVELLERS-REST-15DEC.md). That study covered guide targets, shopping trips, dry taps and quest credit. Here the question is what happens when two jobs compete for the same goods, place or person. The sections below attach experiments to the [existing roadmap](ROADMAP.md). Only the cited game rules and current code are evidence. The PocketBarrel experiments and pass conditions are proposals.

## How to read the comparison

The dated links lead to Isolated Games' Steam announcements. I checked the release text through the corresponding patch archives where Steam returned only the heading. A fix documents a case the developer addressed in that build. It cannot tell us how often players encountered it. I did not play Travellers Rest for this study.

**Released and proposed features need separate treatment.** The [8 September 2026 patch](https://steamcommunity.com/games/1139980/announcements/detail/667249691758430413) already changed the arrival of VIP guests and the price checks for fashionable dishes. The [10 December outlook](https://steamcommunity.com/games/1139980/announcements/detail/714545736599995452) lists further VIP and bard systems, new farm structures and wider seasonal seed sales as possibilities under investigation. Those lines establish no release date or final rules. PocketBarrel can test an evening of music with its own bell today.

## KITCHEN and T14-2 | Give the cellar a decision

[Drinks & Staff, September 2023](https://steamcommunity.com/games/1139980/announcements/detail/6583755500549185297) introduced five stages of drink ageing alongside separate serving storage. [The Pledge Banquet, September 2025](https://steamcommunity.com/games/1139980/announcements/detail/546745424093904921) added visual aids to ageing barrels. The [11 August 2026 patch](https://steamcommunity.com/games/1139980/announcements/detail/701024152480384733) corrected ingredient displays that showed an unusable drink tier. A clear timer still leaves a second question. Where can I use this batch?

PocketBarrel's [casks](../shared/src/casks.ts) mature while the game is closed. A level 1 cellar reaches Vintage and level 2 can reach Reserve. Collection fixes the tier the player takes home. The [rack panel](../client/src/ui/caskPanel.ts) shows a tier and time. The [collection message](../client/src/three/tavern/casks3d.ts) sends every batch to the taps. [Tap capacity](../shared/src/taps.ts) depends on the exact drink ID, so a partially full fresh tap cannot receive its aged counterpart.

**Try a destination preview.** Put one line beside Collect on the selected cask. For four aged mugs, show “Tap 2 fits 3 · 1 stays in bag” or “Both taps hold other drinks”. When several taps could take the same batch, prefer a matching partial tap, then a free one. State what would remain after filling that one. Calculate the preview for the would-be collection. Calling loadRoom against the current bag alone would miss mugs still in the cask. The keeper can collect anyway, leave the batch to mature or make space upstairs. Collection still goes to the bag.

**Play check.** Put one fresh Root ale on tap 1, leave three spaces for Aged root ale on tap 2 and zero aged mugs in the bag. Check the preview just before and just after the tier changes. Collect twice rapidly, then load upstairs. Verify one cask collection, three mugs transferred, one left over and the original fresh mug untouched. Repeat with both taps occupied by other drinks, a skill that changes capacity, a level 1 rack at its ceiling and a reload while downstairs. The preview spends nothing. If the stock changes upstairs, the current tap rules win.

## T14-2 and D15 | Let a meal explain why two guests belong together

The [Recipes and Farming update](https://steamcommunity.com/games/1139980/announcements/detail/3901868807295979345) put pickling on a rack and made recipe choices follow reputation progress. The [City & Story update](https://steamcommunity.com/games/1139980/announcements/detail/4335361195137423037) added drinks made by mixing beverages at another station. Both make ingredients useful across jobs. A later [August 2026 review adjustment](https://steamcommunity.com/games/1139980/announcements/detail/667247789110986193) counted different drinks on the menu when judging variety. In a small inn, the useful decision is which combination the current stock can actually support.

One [Root ale batch](../shared/data/drinks.json) takes two turnips and one potato. One [Roasted turnip](../shared/data/food.json) takes another turnip. With two turnips left, either recipe works alone. A keeper looking at two green recipe buttons could reasonably assume both jobs fit.

**Try a shared ingredient count on the known pairing.** Only when both sides need making, show “Both need 3 turnips · have 2” on the existing chalkboard entry. Recalculate after a brew starts. If ale is already available for service, show just the remaining dish requirement. Skip unknown combinations. The [pairing board](../client/src/three/tavern/pairingBoard.ts) sees menu stock and switches today. Pass in bag counts and pending batches from the same tavern snapshot when opening the board. Keep the existing loading hint when the bag already holds the finished item. Use the smallest useful batch for the comparison.

**Play check.** Start with two turnips and a potato, then add a third turnip. Start the two jobs in each order. Compare actual deductions, including a stove beside a prep table. Try a ready batch still waiting on a station, which should suggest collection before asking for crops. A player should be able to predict the shopping list without opening the second station.

There is a second distinction at the table. [Hob Wicket](../shared/data/regulars.json) loves Root ale and likes Roasted turnip. [Regular selection](../shared/src/regulars.ts) normally picks a solo arrival. [Pairing credit](../shared/src/pairings.ts) needs a different guest in the same group already eating the partner item. Two orders on nearby tables do not qualify.

**Try a shared toast at the table.** When pairing credit actually fires, have the two diners briefly raise a mug and fork toward one another. Keep the existing renown award. A solo Hob can react to his favourite through his existing line. Test both serving orders, strangers at adjacent seats, two parties reusing one table and the first diner leaving just before the second handover. Only a credited pair gets the shared gesture. Reduced motion can hold the final pose briefly.

## KITCHEN service test and F-TR5 | Decide who owns the next delivery

In [Drinks & Staff](https://steamcommunity.com/games/1139980/announcements/detail/6583755500549185297), employees could take assigned tasks and breaks, guests could order drinks at tables and the housekeeper could handle room service. [Patch 0.6.1.6](https://steamcommunity.com/games/1139980/announcements/detail/3720593210573294787) corrected workers lingering through quick opening and closing. The [30 October 2026 patch](https://steamcommunity.com/games/1139980/announcements/detail/714542561332561887) fixed the drink actually shown in a seated customer's hand. The two failure points are deciding when a job ends and showing what reached the customer.

**Rehearse with two people sharing one phone.** One person chooses orders and pours. The other takes the device for a single delivery, using the existing Next pointer. Give two tables the same dish, put one plate in the hatch and add an urgent drink order. Ask the second person to point to their guest before touching anything. Record the first tap, any verbal correction and whether they can give the device back with the next job clear. Repeat with a vase and a turned table. Use [the existing order selection](../client/src/three/tavern/tavernPanels.ts) and [carry models](../client/src/three/tavern/carryModels3d.ts) as the baseline.

**Only if handoff is unclear**, try a small plate tucked under the chosen guest's existing card while someone is carrying it. Bind it to the accepted guest and item. A change in urgency must not move that plate to another guest. Clear it on cancellation or leaving. Check that the plate on the table matches the guest who received it, even when the next tray item is a different dish.

For a later runner prototype, race manual delivery against the helper, block the last tile, close and reopen the inn and cancel while the runner is walking. Trace one plate across hatch, carried stock, returned stock and delivery. A cancelled job leaves one recoverable plate. A successful one produces one serving and at most one payment. Treat an unresolved transfer as a stop condition for automation. No salary system, unattended shifts or new save fields are needed for the rehearsal.

## Tavern shell slice 5, TW-NPC and O5 | Let the doorway explain the room

The [2023 guest room changes](https://steamcommunity.com/games/1139980/announcements/detail/6583755500549185297) separated check-in from the bar, allowed longer stays and gave residents a reason to leave their rooms in the morning. [Patch 0.7.1.9](https://steamcommunity.com/games/1139980/announcements/detail/546737172113264167) addressed room icons getting out of sync for online visitors and people walking through newly placed pet furniture.

PocketBarrel's [Grand Hotel](../shared/src/grandHotel.ts) builds public landings from data. A personal suite visit has separate access checks. A local diner appearing to walk into a player's private suite would promise access the visit system cannot grant.

**Try a departing guest as a signpost.** When an existing diner leaves past a visible suite sign, let them glance toward the sign and continue out of the hall. A player tapping the sign gets the existing destination name. Keep the cellar entrance visually distinct with the rack emblem. Reuse the exit route, with no second arrival, guest payment or fake room occupancy.

**Play check.** Ask a new keeper which door leads to their room and which to a keg rack. Repeat after rotating the camera, adding a tall decoration and entering a level 3 hall at dusk. Hide the gesture when the sign is occluded. With a second account, close the host's door while a visitor has the old list open. The sign cannot bypass permission checks or leave an old room available. Keep the guest gesture local until that separate visit test passes.

## MI-14 and D19 | Give crafting a place in the shift

The [16 April 2026 crafting patch](https://steamcommunity.com/games/1139980/announcements/detail/783204795939815639) returned fuel on workstation pickup and corrected a room restriction for a crafting table. A piece has to survive rearrangement as well as being worth making.

**Try a last-table encore.** Craft the existing [Applause bell](../shared/data/recipesBardsCorner.json) from two copper bars and one plank. Put it beside the guests' supper. After the last served table settles, the keeper can tap the bell to end the tune with that table's response. Reuse the existing cheer and bell sound. Keep it optional and audible only in the room. No travelling musician is required.

**Play check.** Craft one bell, move it between two occupied tables, pick it up, place it again and ring it as one group leaves. Verify the input cost once and one recoverable furnishing. Avoid ringing through a meal tap. Empty seats stay quiet. With sound muted, diners' gestures should convey the result. Compare low graphics and reduced motion at 360 px.

## Midwinter | Finish a supper across closing time

The [October 2026 Halloween announcement](https://steamcommunity.com/games/1139980/announcements/detail/713416027239615093) linked a night visitor to a recipe and let players retain acquired seasonal recipes and items. [Six days later](https://steamcommunity.com/games/1139980/announcements/detail/714542561332560235), the developers made the required produce available from shops throughout the year. Keeping a recipe and being able to make it are separate promises.

**Try a winter table with everyday food.** The [warmth tags](../shared/data/riddleTags.json) already classify Roasted turnip as warm and Root ale as cold. Let a player inspect the two orders during the event and see which one can advance the existing warm serving task. When time runs out, keep the same supper available at the normal price. Remove the seasonal cue. [Midwinter rules](../shared/src/events/midwinter.ts) check the warm handover at delivery, gate seasonal brewing at start and allow a completed award to be claimed later.

**Play check.** With one warm serve left, prepare both items before closing. In one run deliver the dish just before the cutoff and claim after reloading. In another, carry the dish across the cutoff and deliver after it. Compare the ordinary bill, warm counter and ticket record separately. A drink sold in the same shift must never stand in for the warm dish. Repeat with a seasonal brew already running and verify what happens to that batch before describing its availability to players.

## What to measure first

Run the cellar and shared-turnip cases on a 360 × 640 browser, then on a physical phone with a returning save. Keep the same stock and room layout for both versions. Ask what will fit, what will remain and where the guest is sitting before the player taps. Record wrong destinations and quantities separately from missed touches. A correct prediction followed by a missed tap calls for a layout fix. A wrong prediction with a clean tap calls for clearer information. Keep the existing [island acceptance route](PLAN-KEEPERS-ISLAND.md) as the end-to-end check.
