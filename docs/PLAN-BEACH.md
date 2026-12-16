# Low Water | Beach below Castle Square

16 Dec weekly follow-up. Complete the beacon trade to unlock one swap each Monday at 00:00 UTC. Odd craving weeks offer a Buoy lamp for a shell and cork float. Even weeks offer a Rope stool for two driftwood and two floats. The rotation uses guaranteed tide finds and repeatable furniture because the cap is already permanent and fishing bottles are rare. Workshop recipes remain available. A single replaceable beach:weekly marker in the existing discovery map records the latest claim. The Town Map shows Weekly swap until the trade succeeds. An expired trade refreshes without charging. This replaces the earlier weekly proposal below.

16 Dec second release. Look for a bottle at the end of the pier, then walk to the gold star beside the striped tower. Nella can swap a shell and driftwood for one Beacon in a Bottle. The first tide has enough materials for the light or the Shell chime, plus the Boot planter. A missed swap keeps the clue. The tower stays lit. A completed swap opens a direct trip home. The lamp can sit on a table and switches on and off by touch. This is a fixed solo story. No real storm is required.

16 Dec playable first release. Town Map and the south arch lead to a solo coast with a pier and Nella. Travel remains on Town Map. Four spots stay available for the full twenty minutes so nobody arrives during a forced wait. A boot, float, shell and driftwood guarantee a first trade. Existing discovery markers track claims. Four furniture offers use existing items. The sailor cap costs two floats and two driftwood. All swaps are currency free. Weather, rare finds, a daily limit and a separate switch remain proposals.

Original design proposal, 15 Dec 2026. Tuning below describes the longer plan.

## A walk to the dock

Follow the south road past the city wall. The dock splits a shallow crescent of sand.
A white wink over a dark wet outline marks each find, still readable with motion reduced.
Tap one or use the nearest action. Walk into reach, stoop once, show the bag icon and name.
Leave the hotbar alone. The sea stays out of bounds. No tool, fishing cast or holding to repeat.

On the dry side of the pier, beachcomber Nella hangs a new request on a coil of rope each Monday.
On a quiet tide she can still swap finds from fishing. Her board shows the next wash in minutes.
Take a bottle boat back to the tavern. Tap its sail to hear the tune Nella hums at the pier.

- Keep the south arch's Travel action in shared/src/square.ts. Add a Beach choice there
  when open. Label it “Low water · 4 min left” or “Next wash in 7 min” from the same
  tide clock. After the last pickup show the next wash. Never roll loot from Travel.
  Return north to clear cobbles inside the arch, outside its trigger.
- Use the existing south path and dock in client/src/three/square/ringPlan.ts
  (x 30, z 50.6) as landmarks. Cut to a small solo scene with its own walk grid.
  Leave square presence normally. No new public room or competing for finds.
- Propose a beach row in shared/data/staging.json after lake (220) and before workshop (300),
  at 260 renown, level 1. Card title “Low water”. Copy “Things wash up by the dock.”
  How “Take the south arch on Castle Square, choose Beach and tap a sparkle.”
- Wire STAGE_IDS and used evidence in shared/src/staging.ts. A successful visit counts,
  owning a fished shell does not. Keep old unstaged saves open and respect guide quiet time.
  Gate the card, choice and action together. No new HUD button or tutorial interrupt.

## Tide rules

One personal set per save. Pass time, sky inputs and seeded rolls into pure shared rules.
Use floor(nowMs / 1,200,000) as tide id. The first ten minutes are active, then ten quiet.
At 12:08 the noon wash has two minutes left. At 12:10 the sand is clear until 12:20.
Recompute on entry, resume and boundaries. Never simulate missed tides or queue offline loot.

1. At first active view derive the sky at tide start using shared/src/realm/sky.ts,
   local hour and day supplied by the game clock. Ignore URL previews. Freeze the result.
   Use rain amount >= 0.8 as storm for this feature only, pending calibration.
   The current Weather union has no storm. Drizzle and snow use the base count.
2. Roll 3 or 4 equally, add 1 for rain OR 2 for storm, add 1 at 18:00–21:59 local,
   clamp to 6. Thus a clear day averages 3.5 and a storm evening always has 6.
3. Shuffle validated wet-sand anchors without replacement. Space by two cells or more,
   keep off the return path, pier and NPC, and guarantee a reachable dry neighbour.
   Require at least six compatible anchors in the map test. Never refill a claimed slot.
4. Pre-roll one ThingId per spot. Keep loot out of the view until pickup. Recheck tide,
   unclaimed slot, stage, scene, reach and expiry at arrival. A stale tap says
   “The tide got there first.” A failed ledger change leaves the spot and counters alone.
5. Soft cap per UTC day. First 12 claims use the full table. From the 13th, give one
   common item only, including remaining spots in the current wash. Nella says
   “Mostly cork and old boots now.” Keep the same sparkles and trades available.
   Bound high-value rolls to 12/day. Common stacks can still grow, so test their sinks.

Weights out of 100, independent of fishing. Read ids from shared/data/fish.json unchanged.

| ThingId | First 12 | Later |
| --- | ---: | ---: |
| cork_float | 32 | 70 |
| old_boot | 18 | 30 |
| driftwood | 20 | 0 |
| shell | 10 | 0 |
| glass_bottle | 7 | 0 |
| rusty_key | 6 | 0 |
| message_bottle | 5 | 0 |
| seaglass_heart | 1 | 0 |
| pearl | 1 | 0 |

No crown, fish records, catch XP or fishing quest progress. At 12 full rolls expect
1.2 shells and 0.12 hearts per day. Keep the heart optional. Preserve Fishers Rest
recipes including shell_lamp, fishing_net and fish_tank and their existing ingredients.

## Nella's counter

One panel with owned/needed amounts. Show the result and exact cost before confirming.
Use 44 px controls, “coins” for gems and separate offers for each payment method.
All rows yield one item. The lamp and net reuse existing furniture ids and appeal.

| Result | Hand over | Use |
| --- | --- | --- |
| shell_lamp | 2 shell + 3 cork_float | Light on a tavern table |
| fishing_net | 2 driftwood + 2 cork_float + 1 rusty_key | Net decor |
| dock_rope | 3 cork_float + 1 old_boot + 1 driftwood OR 60 gems | Coiled wall rope |
| sailor_cap | 1 glass_bottle + 4 cork_float OR 120 gems | Wardrobe hat |
| sailor_smock | 2 rusty_key + 3 driftwood | Wardrobe top |
| bottle_sloop | 1 message_bottle + 1 glass_bottle + 2 driftwood | Playable boat |
| dusk_sloop | 1 seaglass_heart + 1 message_bottle | Glowing sail variant |

Both sloops play an original eight-bar shanty, “Haul Home the Moon”, on tap.
Use the Bard's Corner playback path, one voice at a time, respect mute and stop on exit.
Tie playback to furniture ownership. No song wallet or permanent unlock.

Weekly request rotates by Monday 00:00 UTC week index, matching cravings.
Alternate “Mend the mooring” (2 driftwood + 2 cork_float for a sailor_cap) and
“Light the pier” (1 shell + 1 glass_bottle for a shell_lamp). Show reset time.
Once per save per week. Recheck the displayed week on submit, refresh stale panels
without charging. No streak, missed-week backlog, commission rewards or gem payout.

## Proposed contracts and approval boundary

| Location | Shape and lifetime |
| --- | --- |
| shared/data/beach.json | weights by ThingId, offers {id, cost, result}, weekly offer ids. Cost is a positive material map OR positive gems. Result is furniture or clothing id. |
| shared/src/config/beach.ts | BEACH_ENABLED default false, period, life, max spots, daily threshold and weather cutoffs |
| shared/src/beach.ts | Tide {id, slots[0..6]}. Slot {anchorId, fullId, commonId, taken}. Seed by save seed, tide and slot with separate roll streams. |
| shared/src/gameState.ts | Proposed BeachState {visited, seed, tide?, utcDay, claims, lastWeek?}. Keep only the latest tide. No new Player field. |
| shared/src/api.ts | Proposed getBeachStatus() for read-only Travel timing from clock and saved claims, enterBeach(), getBeach(), collectBeach(tideId, slotIndex), redeemBeach(offerId, displayedWeek?), leaveBeach(). View exposes positions, ids, times and offers. |
| client/src/api/beachApi.ts | LocalGameAPI adapter supplies clock, seed and movement context. Accept ids only. Resolve costs and awards in shared rules. |

Stop before adding GameAPI methods or persisted state until owner approval. A GameState
change requires a manager-coordinated SAVE_VERSION bump, migration in shared/src/save.ts,
old-save tests and server-first rollout. Until approved, limit prototypes to fixtures.
Do not store progress in device prefs or infer it from the trimmed ledger.

Persist the rolled tide before revealing it. Advance day and week only forward.
Reject older tide ids on clock rollback. Save claim bit, daily count and inventory together.
Use one ledger.ts applyChange per transaction with signed materials, negative gems for
a purchase, addFurniture or addClothing. Commit weekly stamp only on success.
The local clock cannot prevent deliberate save restores. Revisit authority before trading.

BEACH_ENABLED off closes entry, stops all beach actions and returns visitors safely
to the square. Keep earned items usable and saved claims intact across toggles.
No server flag, server data access or new network messages in this proposal.

## Phone and economy gates

- Dynamically import client/src/three/outdoors/beach3d.ts and its panel on entry.
  Reuse coast colours and dock silhouette. Release the square scene first, never draw
  both. On import failure restore Travel. Cancel late loads after leaving.
- Bake sand, boards and rocks by material. Use one Points batch for up to six glints,
  one NPC and no extra shadow lights. Dispose owned buffers, listeners and timers on exit.
  Load tune audio on play. Keep beach assets out of initial preload and precache.
- Target <=20k triangles and <=30 calls for beach scenery including Nella and glints.
  Verify full frame <=90k triangles and <=120 calls including actors and shadows.
  Square gets zero new meshes. Preserve squareTris.test.ts limits below.

| Square geometry | Triangles | Calls |
| --- | ---: | ---: |
| Whole town, either season | 114,000 | 160 |
| Phone at play zoom, plain / winter | 45,000 / 48,000 | 63 |
| Phone at widest zoom | 60,000 | 82 |

- Compare npm run simulate on the same baseline and seeds before and after each slice,
  flag off and on. Require identical output including source shares, pack timing and
  loop checks. No simulator edits or relaxed thresholds. Keep balance.test.ts green.
- No positive gem or gold delta, buyback, cash, packs or new commission inputs.
  Keep new clothes out of packs and decor out of the catalog. Set new decor appeal to zero.
  Audit Book milestones, existing lamp/net appeal, crafting and salvage separately.
  Simulate stays a baseline check. Also trace 72 storm tides (432 claims maximum)
  through downstream recipes, gifts and rewards. Verify no trade can use only post-cap finds. Block launch on any repeatable money loop.

## Build order and acceptance

Estimates are one developer's active days, excluding approval and release waits.

| Slice | Files beyond the contracts above | Tests before moving on | Days |
| --- | --- | --- | ---: |
| 1. Tide fixtures | shared/src/beach.test.ts, config.ts | Fake clock at 0, 599999, 600000 and 1200000 ms, sky combinations, unique reachable anchors, fixed rolls, 12/13 and midnight | 1 |
| 2. Trades | shared/src/beachTrades.ts and adjacent Vitest tests, ledger.ts, types.ts | Validate ids and weights, insufficient funds, duplicate taps, stale Monday, clothing copies, no payout, kill switch | 1 |
| 3. Approved persistence and API | save.test.ts, client/src/api/localGameAPI.ts and adapter tests | Migrate, save/reload mid-tide, resume after days, rollback, refusal leaves state unchanged, weekly replay | 1–2 |
| 4. Entry and cove | staging.json, staging.test.ts, three/square/, outdoors/, core/ Travel wiring | 259/260 renown, old saves, guide silence, Travel countdown after last find, south exit preserved, return path, expired walk, reconnect, failed import | 2 |
| 5. Counter and art | shared/data/furniture.json, clothing.json, three/models/, fx/, audio/ | Placement, hat/top fit, icons, one tune, mute, purchase confirmation, weekly reset | 2–3 |
| 6. Release checks | e2e/beach.spec.ts, squareTris.test.ts, balance.test.ts | npm run check and simulation diff. Inspect 360×780, 412×915 and desktop. Ten round trips on a phone, stable retained resources after warm-up | 1 |

## Owner decisions before implementation

1. Open a solo cove at 260 renown via south-arch Travel, or fold it into Town park's 220 unlock?
2. Approve 12 full rolls per UTC day, common-only thereafter, and heavy rain as storm?
3. Approve the barter table, two optional coin prices and rotating weekly discounts?
4. Authorize the proposed GameState migration and GameAPI additions for a coordinated release?
