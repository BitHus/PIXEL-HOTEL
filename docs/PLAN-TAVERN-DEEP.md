# PLAN: THE TAVERN COMES ALIVE (K1, 30 Nov 2026)

Owner said YES to K1, the next big step after K0 (dungeon and controls). **Every number here is a PROPOSAL (OWNER OPEN).**
Sources: ROADMAP "COMBO ROADMAP" K1, RESEARCH-TRAVELLERS-REST-CUBIC ideas 1-5 and 7-9. "Gems" = the everyday money (ECON-1).
Replaces the 16 Nov plan in this file for K1 (`git show 379f48b:docs/PLAN-TAVERN-DEEP.md`). Not carried over: its 10 gated ranks, tastes, regulars, staff, rooms, projects.

## 0. Read first: what really sets tavern income

- `balance.ts guestGoldPerHour` takes the smallest of guest arrivals, seat room and supply. **Supply (mugs + dishes) is the limit at every stage.** New: 152 guests/h arrive, seats hold 195, supply is 48. Level 3 sells 27.7/h, level 8 48.3/h.
- So in the model more appeal, more seats or a faster rush give **0 extra gems per hour**; only more pay per guest or more supply does. In real play a restocked player can run short of guests; the model does not measure that.
- Guests per mixed hour (`npm run simulate`): new 188 of 466, level 3 214 of 570, level 8 293 of 785. The gate is 45% of the wallet (`maxWalletSourceShare`).
- **+1 gem on every guest = about +19 / +10 / +14 gems per mixed hour** (new / L3 / L8): guest coins per mixed hour (185 / 211 / 289) divided by coins per sale (9.6 / 21.8 / 19.9).
- `config.ts` has `BAR_GUESTS_ENABLED = false` (commit 339f0cc, "bar guests off (owner)"); CLAUDE.md says true. The slices work either way.

### One shared "house bonus" (slices 1 and 2)
- New pure `shared/src/houseBonus.ts`, numbers in new `shared/src/config/tavernDeep.ts` (re-exported by `config.ts`).
- Per sale: `extra = min(menuBonus + seatBonus, max(1, floor(price * 0.2)))`, in whole gems. No percent rounding that gives 0 on a 9-gem ale.
- Added to `GuestOrder.coins` when the order is made, in both `stepTavern` and `catchUpTavern` (`guests.ts`). `price`, price faces and menu history stay unchanged. Optional `GuestOrder.extra {menu, seat}` is for the popup.
- Bonuses only add. Nothing is ever taken away (no dirt, dark or cold penalties).
- `balance.ts`: `guestGoldPerHour` gets a house bonus input; typical raw bonus assumed new 1, L3 3, L8 4. `firstHourGold` uses 0.

## Slice 1: Menu breadth bonus (size S)
**Player:** each different thing guests can order, beyond the first two, adds +1 gem per sale, at most +3. The Menu panel says "Variety: 4 things, +2 gems a guest (add 1 for +3)". The pay popup says "+24 gems (+2 menu)".
**Rules:** `menuBreadth(state)` counts distinct ids in `menuOffers` (`tavern.ts`: on and in stock) at order time, including the thing being ordered. `root_ale` and its aged, vintage and reserve forms count once.
**Numbers:** `MENU_BREADTH_FREE 2`, `MENU_BREADTH_PER 1`, `MENU_BREADTH_MAX 3`. A start tavern holds up to 6 (2 taps, 4 hatch slots).
**Effect:** a new player with ale and turnip gets 0; a third item gives about +16 to +19 gems/h (+3.5 to 4% wallet). L3 with 4 things (+2): about +14 to +20; +3: at most about +29. L8 +3: about +35 to +43. Lower ends include the fifth cap.
**UI (3D):** one line at the top of the Menu tab (`three/tavern/tavernPanels.ts`; one wrapping line at 360x780, same on PC); popup in `tavernFx3d.ts`.
**Save:** none (guests are runtime state; new fields optional).
**Tests:** `houseBonus.test.ts` (0 / 2 / 3 / 6 items, tiers count once, fifth cap, price 9 gives at most +1); a step test with fixed rng in both order paths; all gates in `balance.test.ts`.

## Slice 2: Seat comfort from nearby decor, copies count half (size M)
**Player:** each table seat is Plain, Cosy (+1 gem) or Lovely (+2). While you place decor, seat spots glow (dim, warm, gold) and update with the ghost piece. Tapping a seat in build mode says "Cosy: 9. Lovely at 16". Half the time a guest group takes the best free table that fits them.
**Rules:** new `seatComfort.ts`: `seatComfort(items, roomId, seat)` adds the appeal of pieces within 3 cells (a square, footprint edge to seat). Not counted: the seat, its table, and working pieces (bar, register, taps, stove, barrels, casks, kitchen pieces, hatch), so the start bar gives nothing free. Copies of one type, in uid order: full, half, quarter and so on; round down the total. Bar guests get no seat bonus. `pickSeats` (`tavern.ts`) takes optional comfort scores and uses rng for the choice only when scores differ.
**Appeal change:** `appeal.ts` uses the same halving instead of the 3-of-a-type cap (`SHOP_APPEAL_MAX 100` stays). The skill with `decorTypeCapPlus` becomes "one more copy counts in full" (new text in `skills.json`). Three 4-appeal lamps drop from 12 to 7, so some taverns show less appeal. Model income change: 0.
**Numbers:** `COMFORT_RADIUS_CELLS 3`, `COMFORT_COSY 8`, `COMFORT_LOVELY 16`, `COMFORT_GEMS [0,1,2]`, `COMFORT_PREFER_CHANCE 0.5`.
**Effect:** all seats Cosy: about +19 / +10 / +14 gems/h; all Lovely: at most double, less under the fifth cap (a 9-gem ale never gets more than +1 in total).
**Both bonuses:** typical +16 / +20 / +34; wallet 482 / 589 / 819; guest share 42.3 / 39.6 / 39.9%. Best case (new raw +5, L3 +5, L8 +5): wallet 490 / 598 / 825, share 43.3 / 40.5 / 40.2%. Under 45%.
**Method:** for each stage, average `min(raw, fifth cap)` over its price list (new: 9 and 14; later: plain base drinks and dishes), divide by the average price, multiply the guest coins; raw best case for new is capped by those prices. That list's average is above the model's sale price, so these are the low estimate. Counting whole gems per sale gives up to about +19 / +29 / +55 typical; with cravings, guest share still stays under 45%.
**Start layout and first hour:** every start seat must be Plain. Even +1 on every early sale takes the first hour from 462 to 510 gems (limit 500).
**Coin-share gate:** best kitchen at L3 rises 80.3 to 82.4% (limit 85); the tested L8 full-cellar case 82.6 to 84.3%. An untested extreme, L3 with a full reserve cellar, goes 84.5 to 86.1%. This old two-source check predates ECON-1 (question 3).
**UI (3D):** seat markers in `three/build/build3d.ts` with `grid3d.ts`; update when the ghost changes cell, one merged mesh for phone speed. Colour plus 1 or 2 pips (not colour alone). Phone reads it in the toast above the hotbar; PC also on hover.
**Save:** none (all derived).
**Tests:** radius edges, halving, excluded pieces, new game all Plain, seat preference with seeded rng, appeal examples, skill hook, `balance.test.ts` and `balanceCellar.test.ts`.

## Slice 3: Tavern night, last round, night card (size M)
**Player:** hold the OPEN sign (or "Ring the bell" in the register panel). A short sign tap still opens or closes. For 6 minutes guests come twice as often with warmer light and music. In the final minute: "Last round!", no new groups, and guests finishing in that minute may order once more. A card shows guests served, gems (tips and house bonus apart), perfect pours and best seat; slice 4 adds renown.
Not ringing costs nothing; no streak, no daily timer. Leaving the tavern or closing the sign ends the night early; the card still shows.
**Rules:** new `tavernNight.ts`: `startNight(state, at)`, `stepNight`, `nightCard`; `guests.ts` halves the interval and offers one second order per guest. A second order is a normal one: real stock, same price rules. Start needs the tavern open, something orderable and the rest time over. Offline catch-up never runs a night.
**Data:** `TavernState.night?: {startedAt, leftMs, served, gems, tips, extra, perfect, bestSeat}`, `nightRestUntil: number`. Time runs only while the player is there.
**Numbers:** `NIGHT_MS 360_000`, `NIGHT_LAST_ROUND_MS 60_000`, `NIGHT_ARRIVAL_MULT 2`, `NIGHT_REST_MS 1_200_000` (20 min from the start), second order chance 0.5, **no night coin bonus and no card reward**.
**Effect:** **0 gems/h in the model**: stock sells sooner, no more is made. For a stocked player it moves sales forward: a new player's 6 minutes could bring 30 guests (twice 152/h), but 3 seats hold about 20 and stock may hold fewer. Keep `GUEST_MAX`. With no rest limit the rush would be on forever.
**UI (3D):** time left under the OPEN sign (top bar, `three/core/hud3d.css`); a small corner chip on a 360 px phone; the card is one `panelShell` panel that fits 360x780. PC: same; a `night` event drives `three/tavern/tavernLife3d.ts` and the audio swell.
**API:** `ringBell()` in `shared/api.ts` and `client/src/api/tavernApi.ts`.
**Save:** 45 to 46 (`MIGRATIONS[45]`: no night, `nightRestUntil 0`).
**Tests:** refusals, arrival rate, last round, one repeat, stock never below 0, early end, saved and reloaded mid-night, card totals match the ledger, migration.

## Slice 4: Renown ladder (size M-L)
**Player:** the tavern has its own rank. Every guest you serve gives renown. Register panel tab "Renown": bar, rank name, **the next 3 unlocks**. Rank-up shows a toast with a "Collect" gift. Player level and skills are unchanged.
**Rules:** new `renown.ts`, data `shared/data/renown.json`. Awarded in `deliverOrder` and the bar hand-over: `10 + menu bonus (0..3) + 2 x seat tier (0..2) + 2 if perfect pour` (uncapped bonus values). Never lost; nothing gives it while away.
**Data:** `TavernState.renown: number`, `renownClaimed: number[]`. `guestMaxOf` (`skillRules.ts`) also adds the rank seats.

| Rank | Renown | Name | Unlocks (nothing you have today gets locked) |
|---|---|---|---|
| 1 | 150 | Known door | commission board (slice 5) |
| 2 | 600 | Warm stop | cravings chalkboard (slice 6) |
| 3 | 1,500 | Busy house | guest limit 9, gift item |
| 4 | 3,500 | Talked about | sign look item (notable guest later) |
| 5 | 7,000 | Famed table | guest limit 10, showpiece item |
| 6 | 12,000 | Landmark | showpiece item (guest rooms later) |

**Time:** about 12 to 16 renown a guest. A new player serving full time (48/h, about 12 each) reaches rank 1 in about 16 minutes. Mixed play serves 19 / 10 / 14.5 guests an hour, about 150 to 230 renown/h: rank 2 about 3 h, rank 3 about 8 h, rank 6 about 55 to 80 h.
**Effect:** **0 gems/h** (no gem rewards; extra guests do not raise supply). Skill seats can make the limit 12; check 3D phone speed at 12 first.
**Items:** every gift is a normal furniture item (`inCatalog false`, rank, `baseValue`, own art), tradeable later, added once through `applyChange` (reason `renown`). K5's item passport (origin, serial) should cover them from the first copy.
**UI (3D):** tab in `tavernPanels.ts`, thin bar under the title; unlocks stack on phone, three cards in a row on PC.
**Save:** next free (47). Backfill: `10 x` past `tavern` ledger entries (live plus `quests.folded.tavern.n`), at most 600; gifts wait to be collected.
**Tests:** formula, thresholds, claim once, guest limit with and without skills, backfill with folded entries, never goes down. Check all gift art is original.

## Slice 5: Commission board (size S-M, from rank 1) BUILT 1 Dec (SAVE 50; day caps 12 / 25 / 30 by the gate, NOTES)
**Player:** a board by the door with 3 requests, such as "2 root ale" or "1 potato stew". No expiry. "Hand in" takes them from the bag; "Hand in all" does every one you can fill. A filled slot gets a new request the next day. The stove and barrel panels pin wanted recipes.
**Rules:** new `commissions.ts`: `rollCommission(slot, level, rank, rng)` uses only things the player can make from plain crops; `fillCommission`; day key from `dayInfo` (`questBoard.ts`), passed in. Taps and hatch stock are not taken. Slice 7 adds "a dish made with fish".
**Data:** `TavernState.commissions: {slot, item, qty, gems, renown, filledDay?}[]`, `commissionDay {key, gems}`. Ledger reason `commission`. A clock moved back never refills early.
**Numbers:** 1 or 2 items; gems = item base value x 1.2; renown 8 per item; at most 3 hand-ins a day and a **day cap of gems by player level: 30 (1-2), 60 (3-7), 80 (8+)**. Requests are rolled to fit the cap and never underpay.
**Effect:** handed-in goods are not sold to guests, so if stock is the limit the gain is only the 20% extra: about 5 / 10 / 13 gems a day. If spare stock was lying in the bag, the worst case is the whole cap: 30 / 60 / 80 a day. In one mixed hour that day, with typical house bonus: L3 guest share (234+60)/(589+60) = 45.3%, L8 (327+80)/(819+80) = 45.3%, new (204+30)/(482+30) = 45.7%. **All slightly over 45% in the worst case.** Caps 20 / 50 / 70 stay under (about 44.6 / 44.4 / 44.7%), but a new player with best bonuses or cravings could still pass 45%. Model it in `balance.ts` as a daily source and set caps by the test; recommend **20 / 50 / 70**.
**UI (3D):** board prop beside the tavern door (tap or E) and a Menu tile; three stacked cards on phone with 44 px buttons, three across on PC.
**Save:** next free (48): empty board, rolled on first open. The prop is fixed scenery (it takes no build cell, cannot be lost).
**Tests:** only makeable requests, never underpays, day cap, refill rule, clock back, hand in all with short stock, worst-case balance gate, migration.

## Slice 6: Weekly cravings, shown ahead (size S-M, from rank 2) BUILT 1 Dec (weeks start Monday 00:00 UTC)
**Player:** a chalkboard shows this week and the next two: one craved drink and one craved dish. A craved sale pays more and guests ask for it somewhat more often. Every craving comes round again.
**Rules:** new `cravings.ts`: `cravings(weekIndex)`, a pure seeded rotation (hash as in `questBoard.ts`); week index from `dayInfo`, Monday start. Each full cycle uses every item of the pool once. Pool: plain base drinks and dishes only. Aged forms count for their base drink. In `chooseOrder`, if a craved item is offered, 30% of guests want it first (rng used only then). The price rule still applies.
**Numbers:** +15% of the price, rounded, **outside** the fifth cap (so it is still visible).
**Effect:** if craved items are about a third of sales at +15%, guest coins rise about 5%: +9 / +11 / +14 gems/h when kept stocked, otherwise 0. With typical house bonus: wallet 491 / 599 / 831, guest share 43.4 / 40.6 / 40.7%. With best house bonus: 499 / 609 / 839, share 44.3 / 41.5 / 41.3%. All within 15% of the approved 466 / 570 / 785. Common Clothes at L3: 1.00 h (now about 1.1); Rare: 3.0 h.
**UI (3D):** chalkboard card on the Menu tab, a star on craved menu rows and order chips; three rows on phone, three columns on PC. No countdown.
**Save:** none (worked out from the date).
**Tests:** same week same result, full rotation, New Year, only plain items, rng untouched when none is craved, bonus rounding, balance gate.

## Slice 7: Free-slot recipes (size M)
**Player:** some recipes have one open slot ("any root", "any fruit", "any fish"). You pick the crop or fish while cooking or brewing. The result has its own name, tinted icon and Book entry, so spliced crops reach the menu. First set: 2 root dishes, 1 fruit dish, 1 fish dish, 1 fruit drink.
**Rules and data:** families and templates in new `shared/data/slotRecipes.json`; `materials.ts` expands each pair to a **normal item** with a stable written id (for example `root_pot_beet`). Add them to the `FoodId` / `DrinkId` types in `types.ts`. So bag, hatch, taps, casks, Book, ledger and later trading work unchanged (drinks also get aged forms). `cooking.ts` and `brewing.ts` need no new state. Names and icons are original. One variant family counts once for menu breadth (no cheap +3 from three kinds of one pot).
**Numbers:** value = template base + floor(0.8 x (chosen crop or fish value - cheapest in the family)). Better ingredients pay more, but by less than their own extra value. Same batch size and time as a like-ranked recipe.
**Effect:** supply count is unchanged. Example: carrot (22) instead of turnip (10) = +9 a dish. The model's mixed dish rate is about 8 x 0.35 = 2.8/h at L3 and 9 x 0.3 = 2.7/h at L8, so +10 on every dish is only about +27/h, a ceiling that needs a farm feeding it. Expected +0 to +15. `balance.ts` must price every variant; if a gate fails, lower the template bases.
**UI (3D):** an ingredient chip row in the Cooking and Brewing panels (scrolls inside itself at 360 px, grid on PC) showing what you hold and the resulting name and value. The Book groups variants under the template.
**Save:** none, only new item ids. A removed id later would need a migration, so ids are permanent.
**Tests:** unique ids and names, every variant has value, rank, icon, effect and cook time; value formula; no variant beats the best fixed recipe per crop value without owner approval; every plain family reachable; balance gates over all plain variants; splice-only variants also in the loop tests.

## Order, sizes and checks
| # | Slice | Size | Save | Model gems/h (new / L3 / L8) |
|---|---|---|---|---|
| 1 | Menu breadth | S | none | 0 to about +19 / +29 / +43 |
| 2 | Seat comfort, copies half | M | none | with 1, typical +16 / +20 / +34 |
| 3 | Tavern night | M | 46 | 0 |
| 4 | Renown | M-L | 47 | 0 |
| 5 | Commissions | S-M | 48 | per day at most 20 / 50 / 70 |
| 6 | Cravings | S-M | none | about +9 / +11 / +14 |
| 7 | Free-slot recipes | M | none | 0 to +15 (estimate; recheck when built) |

- Slices 1 to 6 together do not reach the next stage's income. After slice 7, rerun all gates with everything on at once, since the shares above do not add commissions and free slots on top.
- Version numbers go to whatever ships first. The server still expects SAVE 43 (cloud off): update it before the cloud is turned on.
- Rules stay in `shared/`; UI is 3D only (2D is frozen, but shared rule changes reach it: check it does not break). Each slice: `npm run check`, `npm run simulate`, try at 360x780 and on PC, then update BRIEF, CLAUDE.md, NOTES and ROADMAP.
- Later, not in these slices: light and hearth bonuses, notable guest, guest rooms, staff.

## Questions for the owner (answer yes or no)
1. **Variety:** +1 gem per sale for each thing past two, at most +3? **Yes.** You feel it, and the new-player start is unchanged.
2. **Limit:** may variety and cosy seats together add at most one fifth of the price (always at least 1 gem)? **Yes.** It stops cheap drinks from paying far too much.
3. **Old safety check:** may we drop or raise to 88% the old rule "guests are at most 85% of guest plus dungeon money"? **Yes, raise to 88%.** The newer 45% rule still looks at all money. It only matters in a rare extreme.
4. **Seats:** should a Cosy seat pay +1 and a Lovely seat +2? **Yes.** Where you put decor starts to matter.
5. **Copies:** should every extra copy of a decor piece count half of the one before, even though some taverns will show a lower score? **Yes.** No hard wall, and mixing decor wins. It costs no income in our model.
6. **Night:** a 6-minute rush with twice the guests, a last minute for one more order, usable every 20 minutes? **Yes.**
7. **Night reward:** should the night give extra money? **No.** The fun is the rush and the card; nobody should feel forced to ring.
8. **Renown:** use the six ranks above (first after about 15 minutes of serving, last after 55 hours or more), with no money rewards? **Yes.**
9. **More guests:** may ranks 3 and 5 raise the guest limit from 8 to 10, if phones stay smooth? **Yes.** It makes a busier room, not more money.
10. **Commissions:** three requests with no deadline, paying 20% extra, capped per day at 20, 50 or 70 gems as you level? **Yes.** Test it, since this is closest to the safety limit.
11. **Cravings:** show three weeks at once and pay 15% extra on craved items? **Yes.** You can plan, and nothing is gone for good.
12. **Choose-your-ingredient recipes:** add five, where a better ingredient pays a bit more, open to everyone without a rank? **Yes.** It gives spliced crops a use.
13. **Gifts as items:** should rank gifts be real items that can be traded later? **Yes**, as you already decided for items. Each one should record where it came from.
