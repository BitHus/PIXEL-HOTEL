# Travellers Rest study | 15 December 2026

**PocketBarrel question**

Can a new keeper leave a running barrel, harvest the right crop and return to serve without losing their place?

Start with the barrel pointer. A second working station can make a correct instruction lead to the wrong object.
Use the [roadmap](ROADMAP.md) for scheduling. The five proposals below fit existing tasks and require no new progression system.

## Evidence and limits

[Isolated Games](https://www.isolatedgames.com/travellers-rest/) describes exploration as a way to bring useful things back to the tavern.
That is a design intention. It gives us a practical measure for a detour. Can the player use the find on their next order?

- **September 2025.** The [0.7.2 announcement](https://steamcommunity.com/games/1139980/announcements/detail/546742887822393708) and [full changelog mirrored by SteamDB](https://steamdb.info/patchnotes/19853606/) describe shorter starter tasks, directional cues, crop status, selectable quest tracking and a single action to fill multiple containers. The two links represent one source.
- **10 December 2026.** [The Stone Crown, 0.7.7.0](https://store.steampowered.com/news/app/1139980/view/714545736599995451) introduced travel between discovered points and a shortcut for putting matching goods into storage. The new taps also allow customization. Planned features at the end of the post are outside this comparison.
- **11 December.** [Patch 0.7.7.2.0](https://store.steampowered.com/news/app/1139980/view/713420470262695116) paired action prompts with a visible indication of what the player carries and fixed door input after a reload.
- **15 December.** [Patch 0.7.7.3.0](https://store.steampowered.com/news/app/1139980/view/713420470262696156) fixed an objective that could be lost by visiting characters in a different order. Test alternate routes before adding more instructions.

### What players reported

A [Steam player](https://steamcommunity.com/app/1139980/discussions/0/809100726410361245/) thought one night had made a barrel ready. A reply distinguished elapsed time from the required quality tier.
In a [separate Steam report](https://steamcommunity.com/app/1139980/discussions/1/800092645914452283/), players described missed tutorial credit after brewing, loading or reloading.
A [3 December discussion](https://www.reddit.com/r/TravellersRest/comments/1ybjb91/why_is_the_new_update_like_this/) includes returning players who missed running the tavern and found trips to vendors cumbersome. It predates The Stone Crown.
These are examples of confusion. The reports establish neither frequency nor cause, and I did not reproduce them.

### What PocketBarrel already has

The [earlier deep study](RESEARCH-DEEP-TRAVELLERS-REST.md) explored service rhythm and house cheer. The [media study](RESEARCH-MEDIA-TRAVELLERS-REST.md) proposed table dressing and a bigger tray.
Keep D15's folded map, D22's tray, the existing service cues and the [kitchen layout](PLAN-KITCHEN-15DEC.md). See the [existing play checks](COMBO-COVERAGE.md).
The following gaps come from code inspection. The tests are proposed checks, with no browser or phone results claimed.

## Five small changes in priority order

### 1. KITCHEN step 3 / OW-2 | Point at the batch the card describes | First

The brew clock in `shared/src/guideBrewWait.ts` uses the earliest finish. The stove phase in `three/game/guideFocus.ts` checks all batches.
Yet `three/game/highlight3d.ts` finds the first matching furniture type. If the second barrel finishes first, the player can open a busy barrel.
Carry the chosen batch's station UID through `progress3d.ts` to the existing pointer. Keep it stable on ties and let the hatch take over once a dish is in the bag.
**Check** two barrels and two stoves in reverse finish order. Collect, immediately start another batch, reload and verify the single pointer follows the next valid action.

### 2. FH-B / U16 | Match the harvest instruction to the marked plant | First

The guide names turnips. `three/realm/realm3d.ts` passes only positions and times to `guideMarkPlan.ts`, which prefers any ripe plant and otherwise the youngest.
Prefer the taught turnip among ripe plants. When none are ripe, mark the growing turnip with the existing calm glow and a short remaining time.
If only a different plant is ripe, use “Punch the marked plant to harvest”. Keep the existing general harvest event so a player who switched crops can continue.
**Check** a ripe potato beside a young turnip, two ripe crops, and a reload with no turnip. Verify one mark and one matching instruction, including after a splice.

### 3. T14-2 / FH-S P4 | Carry one seed errand across the square | Next

`three/tavern/kitchenText.ts` names the Seed Barrow. `three/square/townMap3d.ts` already walks to a selected stall. The player still has to connect those two views.
Let a keeper choose “Find seeds” on one short recipe. Retain the crop for this trip and give the existing stall label priority on the town map.
After purchase, replace that hint with the garden door on return. Clear it on cancellation or when stock suffices. An active guide target wins.
**Check** a 360 px map with crowded labels. Buy one seed, cancel on a second trip and try a splice-only crop. No hidden recipes, automatic purchase or extra HUD icon.

### 4. T14-2 / OW-2 | Show which empty taps can refill | Next

`shared/src/refill.ts` can refill a tap that remembers its last drink. `ui/tapsPanel.ts` hides the shortcut unless a currently loaded tap qualifies.
Use the same remembered-slot presentation as `ui/stashPanel.ts`. For an eligible dry tap show a dim mug and “Last pour · Root ale”. Keep manual loading available.
Use the existing inventory and slot memory in `three/tavern/tavernPanels.ts`. Leave transfer amounts and ordering to the shared rules.
**Check** load ale, serve the last mug, put ale in the bag and refill. Repeat after manually unloading. The second case must forget the drink. Two matching taps must never promise the same mug twice.

### 5. FH-S / EUI12 | Name the action that earns quest credit | Next

`shared/src/questBoard.ts` counts collected batches for goals measured as `made`. The current daily text in `shared/data/quests.json` asks the keeper to cook or brew.
Try “Collect 3 batches from the stove” for `d_cook3`. Apply the same verb to matching starter and event rows. Leave the existing quest meter and claim amounts intact.
**Check** start three dishes in one batch. The counter stays still when the timer ends and advances once on collection. Reload, then verify the same batch cannot count twice.

## Boundary and play pass

Reject a mandatory vendor tour. The square should solve a shortage when the player chooses it. Keep the starter brew playable before the trip.
Run the route at 360 and 412 px and on desktop, then separately on a real phone. Record wrong-station taps, abandoned trips and whether players can explain when credit arrives.
All client paths above are relative to `client/src/`. Source inspection cannot establish legibility, actual failure rates or whether these proposals reduce hesitation.
