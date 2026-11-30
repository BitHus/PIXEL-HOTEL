# PLAN: NEXT SLICES (docs worker, 30 Nov 2026)

Five roadmap lines that were one line each, now one compact spec each. A coder can start from here.
EVERY ranked number is a PROPOSAL marked OWNER OPEN; the owner's answers go in docs/OWNER-DECISIONS.md (numbers in brackets below).
Rules for all: rules in shared/ (pure, time and rng passed in, tests first), UI in 3D only (client/src/three), 360x780 phone first, `npm run check` + `npm run simulate`, then BRIEF + NOTES + ROADMAP. Manager rule: each feature must give something to the tavern. SAVE_VERSION is 47 now ("next free" = the version that ships first; check shared/src/config/player.ts).
Order: 1 Night, 2 Renown, then in any order 3 Toy blocks, 4 Chests and drawers, 5 Riddle orders. Slices 1-2 need owner questions 3-4. The other K1 slices (menu breadth, seat comfort, commissions, cravings, free-slot recipes) stay in docs/PLAN-TAVERN-DEEP.md; build breadth and comfort first if question 1 is yes, because Night and Renown read the house bonus.

## 1. K1 TAVERN NIGHT (size M; full numbers in PLAN-TAVERN-DEEP slice 3)
Goal: give the loop a shape and a payoff moment: hold the OPEN sign (or "Ring the bell" in the register panel), a 6 minute rush, a last round, a night card.
Why the tavern gains: a busier room, music and warm light, a moment to show off the layout. No money reward on purpose (nobody feels forced).
Data: `TavernState.night?: {startedAt, leftMs, served, gems, tips, extra, perfect, bestSeat}`, `nightRestUntil: number`. Optional fields; one SAVE bump with `MIGRATIONS[n]`: no night, rest 0.
shared/: new `tavernNight.ts`: `startNight(state, at)` (refuses when closed, nothing orderable, or rest not over), `stepNight(state, dtMs, rng)`, `nightCard(state)`. `guests.ts` halves the arrival interval and, in the last minute, gives each finishing guest one second order (real stock, normal prices). Offline catch-up never runs a night; the clock runs only while the player is in the tavern. Constants in new `config/tavernDeep.ts`: NIGHT_MS 360000, NIGHT_LAST_ROUND_MS 60000, NIGHT_ARRIVAL_MULT 2, NIGHT_REST_MS 1200000, NIGHT_SECOND_ORDER_CHANCE 0.5 (all OWNER OPEN). API: `ringBell()` in shared/api.ts and client/src/api/tavernApi.ts. GUEST_MAX stays.
client/: time-left chip under the OPEN sign (three/core/hud3d.css), the card as one panelShell panel, a `night` event for three/tavern/tavernLife3d.ts (light warm-up, audio3d swell).
Tests: refusals, arrival rate x2, last round stops new groups, one repeat order, stock never below 0, early end by leaving or closing, save and reload mid-night, card totals equal the ledger, migration. Balance: `guestGoldPerHour` unchanged (model gain 0).
Slice order: (a) rules + tests, (b) API + save, (c) HUD chip + card, (d) light + sound.
Owner numbers needed: question 3 (6 min, x2, 20 min rest, no reward).

## 2. TAVERN RENOWN LADDER (size M-L; full table in PLAN-TAVERN-DEEP slice 4)
Goal: the tavern has its own rank that unlocks named things and more guests. Why: a long goal that lives in the tavern, not a side loop.
Data: `TavernState.renown: number`, `renownClaimed: number[]`; `shared/data/renown.json` (6 ranks: thresholds 150 / 600 / 1,500 / 3,500 / 7,000 / 12,000, names, unlocks, gift item id; all OWNER OPEN).
shared/: `renown.ts`: `renownFor(order)` = 10 + menu bonus + 2 x seat tier + 2 if perfect pour, awarded in `deliverOrder` and the bar hand-over; `rankOf(renown)`; `claimRank(state, rank)` gives the gift once through `applyChange` (ledger reason `renown`); `guestMaxOf` (skillRules.ts) adds rank seats. Never lost. Migration backfill: 10 x past `tavern` ledger entries (live plus `quests.folded.tavern.n`), max 600; gifts wait to be collected.
Gift items: normal furniture (`inCatalog false`, rank, baseValue, original art); ship with placeholder boxes, art follows from the PC artist.
client/: Renown tab in three/tavern/tavernPanels.ts (bar, rank name, next 3 unlocks; stacked on phone), rank-up toast with Collect.
Tests: formula, thresholds, claim once, guest limit with and without skills, backfill with folded entries, never goes down.
Slice order: (a) rules + data + migration, (b) panel + toast, (c) guest limit 9 and 10 with a 3D phone speed check at 12 guests, (d) gift art.
Owner numbers needed: question 4.

## 3. BLOCKS THAT DO THINGS (size M; ROADMAP K2, TC 17, Cubic Castles interactive blocks)
Goal: a first set of 4 toy blocks: SONG (a note when walked on; a chain plays a tune), SPRING (a small hop onto the next cell), BELL (tap: the longest-waiting guest looks up and walks to the bar queue spot), LANTERN (counts as light for appeal). NO dice, no chance, no money or items moved (Habbo safety, CLAUDE.md 13).
Why the tavern gains: the bell speeds service, lantern and song raise appeal and mood, builds worth visiting.
Data: `shared/data/blocks.json` gets optional `use: 'song'|'spring'|'bell'|'lantern'` and `appeal?`; per-cell state only for the song note: optional `Room.blockNotes?: Record<"x,y", number>` (0 to 7). Blocks are normal items (rank, baseValue, seed id by the splice rule, placeIn hotel/shop/farm). Optional fields need no SAVE bump.
shared/: new `blockUse.ts`: `blockUseAt(room, cell)`, `songChain(room, cell)` (connected song blocks, max 8 notes), `springHop(room, cell)` (target must be free floor, else nothing), `bellCall(state, rng)`; `appeal.ts` counts lantern and song blocks like decor (same halving as seat comfort when built). Rules never touch gems or items.
client/: three/game/blockUse3d.ts (step-on and tap triggers), 8 notes of one scale in audio3d, squash anim and light for lantern, Settings sound off switch.
Tests: chain order and cap, spring refuses a blocked or off-floor target, bell with no guests does nothing, appeal counted once, no ledger entry for any use, old save loads.
Slice order: (a) lantern + appeal, (b) bell, (c) song + chain, (d) spring. Art: 4 block icons and textures (PC artist).
Proposals (OWNER OPEN): chain cap 8, bell cooldown 5 s, spring hop 1 cell, lantern appeal 3.
Owner numbers needed: question 28.

## 4. STORAGE CHESTS AND SEED DRAWERS (size M; IT 4, RESEARCH-ITEMS #11 and #12; BEFORE item counts grow)
Goal: placed storage so the bag does not choke: Hoard Chest in 3 sizes, and a Seed Drawer (seeds only; plant straight from it when the avatar stands near).
Why the tavern gains: crops, drinks and spare goods sit beside stove and taps; taps and hatch stay the menu stock; guests never take from a chest.
Data: furniture ids `hoard_chest_s`, `hoard_chest_m`, `hoard_chest_l`, `seed_drawer` in furniture.json (placeIn hotel/shop/farm); `FurnitureItem.store?: Record<ItemId, number>`. New `config/storage.ts`: chest slots 12 / 24 / 48, drawer 16 seed kinds x 99 (OWNER OPEN). Ranks: common, common, rare. Only an EMPTY piece can be picked up; nothing is deleted.
shared/: new `storage.ts`: `depositToStore`, `withdrawFromStore`, `storeFree`, `canPickUp` (used by the placer rules); every move through `applyChange` (ledger reasons `store` / `unstore`), so server trading later sees one flow. The drawer accepts only seed ids. `plantFromDrawer(state, uid, cell, seedId)` = the normal plant rule + a withdraw in one change, reach BLOCK_REACH.
client/: tap a chest (walk first, reach check) opens a panelShell panel with two lists (bag / chest) and the stepper from the Drop button; the drawer lists seeds by category with a Plant button that arms the seed for the next tap; build mode picking up a filled chest toasts "Empty it first".
Tests: deposit and withdraw conserve counts, capacity edges, empty-only pick-up, drawer refuses non-seeds, plant from drawer uses one seed, ledger balances, old saves load without `store`, `balance.test.ts` untouched.
Slice order: (a) shared rules + tests, (b) chest panel, (c) drawer + plant, (d) art (placeholder boxes first; PC artist).
Owner numbers needed: question 29.

## 5. GP2 RIDDLE ORDERS (size S-M; RESEARCH-GAMEPLAY idea 1; after the K1 slices)
Goal: now and then a guest describes instead of naming ("warm, from the ground, not sweet"); you serve the matching item from your menu. Why the tavern gains: reading people, a reason for a broad menu (also feeds menu breadth), a tip and renown.
Data: new `shared/data/riddleTags.json`: tags per orderable id (temperature, source, taste, kind) and original clue sentences per tag. Optional `GuestOrder.riddle?: {clueIds: string[], answer: ItemId}`. No save field (guests are runtime state).
shared/: new `riddle.ts`: `canRiddle(offers)` (at least 3 on-menu things with different tag sets), `rollRiddle(offers, rng)` picks an answer and the fewest clues that leave it the ONLY match on the menu (never ambiguous or unsolvable), `answerRiddle(order, servedId)` returns `{hit, tipExtra}`. A miss is served at the normal price, nothing lost, no shorter patience. A hit pays a tip of RIDDLE_TIP_RATE of the price (+ renown bonus when slice 2 exists). Rolled in `chooseOrder` only if the chance passes and the guest is not a bar guest.
Numbers (OWNER OPEN): RIDDLE_CHANCE 0.125, RIDDLE_TIP_RATE 0.25, RIDDLE_MIN_OFFERS 3. Re-run `npm run simulate`: at 1 guest in 8 it adds under 2% guest coins; the tip counts in the 45% wallet gate.
client/: the marker above the guest shows "?" instead of the dish dot; the orders strip chip shows the clue (one line with ellipsis at 360 px, full text on tap); serving works as today (the tray carries any item; the guest answers on delivery).
Tests: a unique answer always exists, clue count minimal, ambiguous menus never riddled, hit and miss payouts, rng untouched when the chance fails, balance gates, strip text.
Slice order: (a) tags + rules + tests, (b) strip + marker, (c) balance run, (d) more clue sentences. Later the same tags can feed Pinned Wish and The Whole Round.
Owner numbers needed: question 30.
