# RESEARCH: Travellers Rest, third pass, what is still worth taking (researcher, 1 Dec 2026)

Adds to RESEARCH-TRAVELLERS-REST-CUBIC.md (section 1), RESEARCH-FIVE-GAPS-A/B, COMBO-COVERAGE and PLAN-BUILD-ORDER. Patterns only; names, numbers and art are ours. Every number under BUILD is a PROPOSAL (owner open).

## 0. Sources and honesty
- NETWORK LIMIT: this session could only run web SEARCH (snippet summaries). Every page fetch (travellersrest.wiki.gg, fandom, steamcommunity, gameplay.tips, commonsensegamer.com) failed with "host not allowed". So the wiki numbers below are [prior] = taken from docs/RESEARCH-TRAVELLERS-REST-CUBIC.md, which read them earlier; I did NOT re-read them. To re-check, allow travellersrest.wiki.gg and steamcommunity.com in the session network settings.
- [search] = a search-result summary this session (weak). [memory] = only remembered, unverified.
- New, from search this session:
  - Rowdy guests give an audio cue (a squeak) heard on the whole map; guides say calm or kick them fast, another says a short wait costs little reputation. Steam thread (2022): hired staff are "timid", no bouncer option then. [search] https://steamcommunity.com/app/1139980/discussions/0/3191368254809460243
  - Tavern vision (key V) shows dirty spots and angry customers; tip: fewer tables = less to clean. [search] same thread + https://commonsensegamer.com/travellers-rest-game-guide-tips-tricks-for-all-players/
  - The July 2024 "city update" added a new intro and tutorial, a skill tree and a new area; a fishing update existed. [search] https://gamedeveloper.com/press-release/travellers-rest-city-update
  - Planned: magic and spells, arcane drinks and dishes, arcane decor, a social progression system. [search] https://rpggamers.com/news/studio-reveals-planned-content-for-travellers-rest
  - A patch note says "we're calling it 1.0" (bestiary kill counts, shop restock times, artisan orders). One review calls Sep 2025 the full release; I could NOT confirm a date, and the earlier doc found it still Early Access in Nov 2026. Treat the release state as UNKNOWN. [search] https://steamdb.info/patchnotes/
  - Reviews: aggregators say about 88% positive (17,178 or 8,535 reviews, they disagree). Likes: tavern management, variety of dishes and activities, art, relaxing mood. Dislikes: slow progression, repetitive loop, bugs, thin NPC depth, "not much content once the tavern runs". [search] https://vaporlens.app/app/1139980/travellers_rest
- Not found at all: staff wage numbers, staff training (I found no training system; do not assume one), 2025-26 update lists, Reddit threads.

## 1. FINDINGS BY TOPIC, compared with us (code checked 1 Dec)
### 1.1 Serving flow and why it is satisfying
- Fact [prior]: guests sit, order, you serve from taps/kitchen; the open sign, "last call" before closing, and a result. The clock pauses while you use an object, not while guests wait.
- Fun comes from a RHYTHM of small wins (order, pour, hand over) plus visible pressure that builds then releases. Players call the late game a chore once the loop repeats [search].
- Us: pour.ts, tray.ts, tavernNight.ts (bell, last round, card) cover this well. GAP: when seats are full, arrivals "stand a moment and leave" (guests.ts header: never more guests than seats). There is NO visible line, so demand beyond your seats is invisible and adding a table has no felt payoff. -> D-TR1.
### 1.2 Staff
- Fact [prior]: from reputation 6, a board of 5 candidates per role (bartender, waiter, bouncer, housekeeper) refreshed twice a week; each has 1-3 good perks and ALWAYS one bad perk; points raise or cut a perk (wage moves with it); hourly wages while open; unpaid staff stay home; tasks can be switched off; random breaks. Players also asked for gatherer staff [prior].
- [search] contradicts "bouncer" for older versions (2022: no bouncer). Role list may have changed; unverified.
- Us: no staff rules (grep hire, wage: nothing). C10 HIRED HANDS is planned (fetch only, gems per task). The TR trait idea (every hand has a quirk) is the part worth keeping and is not specced. -> D-TR10.
### 1.3 Guest types, moods, rowdy
- Fact [prior]: ROWDY guest = angry icon, a disturbance, time near one costs reputation; VIP doubles reputation, announced a day ahead. A rolling satisfaction bar raises occupancy and prices.
- Us: C6 plans a loud singer and a notable guest. The ROLLING satisfaction feeling (the house as a whole is happy) is NOT built: houseBonus.ts is per sale only. -> D-TR2.
### 1.4 Reputation, levels, unlock pacing
- Fact [prior]: levels to 55; unlocks stagger (orders 4, staff 6, rentals 7-8, trends 8, VIP 9, cheesery 10); one skill point per level; dining and crafting tile allowances grow.
- Us: renown.ts has 6 ranks with gifts; commissions rank 1, cravings rank 2. Pacing is fine; the gap is FEW unlock beats after rank 3 (ranks 4-6 only give a sign, a limit, a gift). The picks attach to ranks 2-6 (D-TR1 at 2, D-TR6 and D-TR7 at 3, D-TR8 at 4, D-TR10 at 5).
### 1.5 Crafting chains, ageing, recipes
- Fact [prior]: malt + yeast + hops (+ extra) NAME the drink; ageing stages give +10/+20/+30% [CORRECTED 3 Dec, see R3]; cooking has stations (oven, prep table, press, grinder, preserves, cheesery), modifier slots, quality 1-3; recipes unlock at an altar with FRAGMENTS from levelling; one negative review says customisation was removed [prior, unverified].
- Us: casks.ts ageing is deeper; slotRecipes.json has 4 templates x family members (names like "Roast {x}"). C4 PRESS AND MILL planned. GAPS: recipes are NOT discovered (all templates open); no player-named signature item. -> D-TR5, D-TR6.
### 1.6 Cleaning, temperature, light, decor
- Fact [prior]: tables dirty with use, wipe by holding E; floor stains need a mop; enchanted broom auto-cleans; complaint that 8 brooms cannot keep up in a 50-guest tavern. Light: tables need light after 19:00; candles burn out after 3 days and holders refill them. Temperature: 5 levels, fireplace +2, fuel kindling 1 / firewood 5 / coal 20; over 20 min of a bad state costs reputation, recovery ~1.5 h. Comfort: one number, copies half.
- Us (grep: no dirty, stain, mop, temperature, rowdy): decor comfort is SPATIAL (seatComfort.ts, 3 cells), better than TR's one number. Light and cleaning have no rule; C11 plans hearth and weather as mood. Cleaning is what players dislike when it is a PENALTY; light is what makes layout a puzzle. We take light (D-TR3) and a positive-only wipe (D-TR4), never a mop chore.
### 1.7 Rentals
- Fact [prior]: rooms of 6+ tiles with bed, table, chair, light; guests offer a price, a haggle mini-game (3 tries), room service, clean before the next guest. Us: COMBO rank 16 (L, later). Not repeated here.
### 1.8 Seasons, calendar, events
- Fact [prior]: 4 seasons of 28 days; winter crops worth 2x; weekly trends shown 2 weeks ahead on a calendar; VIP red mark on the calendar; Halloween cauldron drink.
- Us: cravings shown ahead (cravings.ts), no calendar view, no season code (grep season: nothing). 2.12 Midwinter is a single dated event. -> D-TR7, D-TR8.
### 1.9 What players love and hate ([search]/[prior])
- LOVE: a cosy tavern you shape, many dishes, systems that connect. HATE: grind, repetitive gathering, "identity crisis" (drifting from tavern into farm, mine, magic), thin NPCs, cleaning at scale.
- Rule for us: each pick makes the TAVERN the reason, and none is a chore with a penalty.

## 2. BUILD FOR POCKETBARREL (D-TR1 .. D-TR10)
Common rules: no timers that punish, nothing expires, no gambling, gems only (ECON-1), each pick has a kill switch constant (new group in shared/src/config/tavernDeep.ts), numbers owner open. Save impact "none" = derived from existing data or optional fields without a SAVE bump.

### D-TR1 WAITING BENCH AND DOOR LINE (S-M)
- Player: when every seat is taken, a few travellers form a short line by the door or sit on a bench there; you see your demand, a longer line makes you want another table; they leave happy when a seat frees up.
- Rules: new shared/src/doorLine.ts (pure): `lineCap(benchSeats)`, `joinLine(guests, free, rng)`, `lineTip(waitMs)`. Cap = 2 + 2 per bench piece (max 6); patience 60 s (+20 s per bench); a seated line guest pays a flat +1 gem tip if waited under 30 s (no penalty if longer; they simply leave). Does not raise GUEST_MAX or the arrival rate (guests.ts keeps "never more than seats"); it only uses arrivals that today are dropped. Furniture `waiting_bench` (2 seats, placeIn shop, inCatalog). Gate: balanceTavernDeep.test.ts, gems/hour with a full line inside the house-bonus cap.
- 3D/UI: client/src/three/tavern/guests3d.ts (stand spots by the door), a bench model. Tests: doorLine.test.ts (cap, patience, order), tavern.test.ts (arrival with no seat joins).
- Save: session state; none. Feeds tavern: direct. Order: rank 2, after 2.7. Lane L-S then L-3D, 1 model L-ART.

### D-TR2 HOUSE CHEER, a rolling mood gauge (S-M)
- Player: a small lantern gauge fills as the last guests leave happy (fast, perfect pours, nice seats, a night); a full gauge = a warm glow, slightly more guests and a small tip band; empty never hurts, it rests at neutral.
- Rules: shared/src/houseCheer.ts: `cheerOf(last 12 leaves as 0|1|2)`; value 0..100, floor 30 (never below); effect only upward: arrival interval up to 7% shorter, +1 gem per 4 sales above 80. Inputs from guests.ts leave events (served within patience = 2, unhappy = 0, plain = 1). Gate: balanceTavernDeep (house bonus cap stays, tavern share under 85%).
- 3D/UI: gauge beside the renown row in the bar's Menu panel, a glow on the OPEN sign (three/tavern/night3d.ts, renown3d.ts). Tests: houseCheer.test.ts (floor, cap, ring buffer).
- Save: optional TavernState.cheer array, backfill [], no bump. Feeds: direct. Order: with 2.7 (the night card "why" lines read the same events). L-S then L-3D.

### D-TR3 DUSK LIGHT AND WICKS (M)
- Player: in the evening a table with a lit candle or lamp within 3 cells feels cosier; unlit tables are plain (no penalty). Candles burn down over open time and you relight with one tap, using a wick (cheap craft from wool); lanterns burn oil later (C4).
- Rules: extend shared/src/seatComfort.ts with a `lit` term: +1 comfort per seat with a lit light within 3 cells, only inside the existing house-bonus cap (houseBonus.ts max floor(price/5)). New shared/src/wicks.ts: `burnLeft`, `relight(state, uid)` through ledger (item `wick`, cost 1). Burn 6 h of tavern-open time; time runs only while open. Gate: seatComfort tests + balanceTavernDeep.
- 3D/UI: lights exist in three/ lighting; add an unlit candle state, a relight tap, a flame tag in serviceTags3d.ts. Tests: wicks.test.ts, seatComfort.test.ts additions.
- Save: optional `litUntil` on light items, backfill = lit; no bump. Feeds: comfort, decor with a purpose. Order: after D-TR9. L-S then L-3D, small L-ART.

### D-TR4 WIPE-DOWN, positive-only (S)
- Player: after a guest leaves, a few crumbs and a ring stay on the table; a quick hold at the table (0.4 s) wipes it and the next guest there gets a fresh-table bonus. Skipped tables are NOT penalised and never pile up (1 mark per table, no stains, no mop).
- Rules: shared/src/tableTidy.ts: `tidyMark`, `wipe`; bonus +1 gem on the next sale at that table (cap 1 per 20 s per table). Walking past with a tray also wipes it, so a busy night is never a chore. Gate: gems/hour inside the house-bonus cap.
- 3D/UI: crumb decal in livingTables3d.ts, hold input near the table (not the anywhere-hold of pouring). Tests: tableTidy.test.ts.
- Save: none (session marks). Feeds: a calm hands-on beat between pours. Order: wave 3, after D-TR1. L-S then L-3D.

### D-TR5 RECIPE PAGES (M)
- Player: new dish and brew templates are not all open at once. You find PAGES: a guest who loved a dish leaves a fragment, a commission or craving week hands one; 3 fragments of a template unlock it forever (our own flavour of TR's recipe fragments: pages in a recipe book).
- Rules: shared/src/recipePages.ts + shared/data/recipePages.json (`{template, fragments:3, source}`); `grantFragment`, `templateOpen`. slotRecipes.ts keeps 2 templates open at the start (root_roast, root_pot). Ledger reason 'page'. Gate: balance.ts (no dish more than one level of value ahead of what the player can make), balanceTavernDeep.
- 3D/UI: recipe book panel (reuse the Book + itemCard.ts), a fragment pop on the night card. Tests: recipePages.test.ts, slotRecipes.test.ts unlock path.
- Save: Player.pages optional; migration backfills every template already usable as open (no one loses a recipe), SAVE bump, test. Feeds: menu variety bonus. Order: after 2.13 and the C8 decision (does C8 give pages?). L-S.

### D-TR6 HOUSE SIGNATURE (S-M)
- Player: pick one dish or brew from your menu and name it from a word list ("Barrel-Hearth Stew"); the chalkboard and guests call it by name, and a few guests ask for it by name.
- Rules: shared/src/signature.ts + shared/data/signature.json (2 lists of 24 words); `setSignature(state, itemId, parts)`, one slot; +1 gem per sale of it (inside the cap) and +2 renown per sale to a guest who asked for it. Words only from the list (no free text: chat safety, brief 13). Gate: houseBonus cap.
- 3D/UI: picker in the Menu panel (ui/panelShell.ts), name on the menu row and chalkboard (beside commissions3d.ts). Tests: signature.test.ts.
- Save: optional TavernState.signature; no bump. Feeds: menu and renown. Order: renown rank 3 beat. L-S then L-3D.

### D-TR7 TAVERN CALENDAR WALL (S-M)
- Player: a wall board shows the next 2 weeks: weekly cravings (already computed), dated festival days, the rest time of your night bell, and "a traveller arrives" marks once C6 ships. Read-only, one tap from the menu.
- Rules: shared/src/tavernCalendar.ts: `calendarDays(atMs, n)` merging cravingBoard() and a festival `events` array in shared/data. Pure, no state.
- 3D/UI: wall piece `calendar_board` (decor, tap = panel) plus an entry in core/gameMenu3d.ts. Tests: tavernCalendar.test.ts (Monday 00:00 UTC week edge matches cravings.ts).
- Save: none. Feeds: plan the menu ahead. Order: with 2.12 / 3.11 (festivals fill it). L-S then L-3D.

### D-TR8 SEASONS LITE (M)
- Player: 4 seasons by calendar month (UTC): the tavern palette and window view shift, and a "season dish" slot joins the weekly cravings with its own pool (stew in winter, fruit in summer). Nothing expires; every item stays forever.
- Rules: shared/src/season.ts `seasonOf(atMs)`; cravings.ts gets `seasonCraving(week)`; shared/data/seasons.json (pool per season). No season-crop yield bonus (it would push players back to a clock). Gate: balanceTavernDeep (craving share unchanged).
- 3D/UI: tint table in the lighting module, window decor per season. Tests: season.test.ts (month edges), cravings.test.ts.
- Save: none. Feeds: menu rotation. Order: after D-TR7. Owner question 1. L-S then L-3D.

### D-TR9 LANTERN EYE, the needs view (S-M)
- Player: one button dims the room and puts a glowing mark on what needs you: empty tap, low hatch, a guest nearly out of patience, unlit table (D-TR3), crumb table (D-TR4), a station an open commission or craving wants. Our look for TR's tavern vision.
- Rules: shared/src/needsView.ts `needs(state, atMs): Need[]` (kind, uid, priority); pure, reads taps.ts, stash.ts, guests.ts, commissions.ts, cravings.ts. No new data.
- 3D/UI: reuse three/tavern/serviceTags3d.ts and edgeChips3d.ts; toggle in the corner stack. Tests: needsView.test.ts.
- Save: none. Feeds: direct (the phone overview of a busy night). Order: first; can start at once. L-S then L-3D.

### D-TR10 HAND TRAITS, spec for C10 (M)
- Player: hiring a hand (C10) shows 3 candidates a week; each has 1-2 good traits and ONE funny quirk ("hums off-key", "always the left tap first"); quirks cost a few seconds, never money or items. Releasing a hand is free.
- Rules: shared/data/hands.json `{id, good, quirk, wagePerTask}`; `hireBoard(week, rng)` (same for everyone like cravings), `hire(state, id)`. Fetch-only jobs as in C10 (refill taps and hatch from the bag; never pour or hand over). Wage in gems from C10. Gate: C10's balance gate; a hand never lifts the gem rate above the cap.
- 3D/UI: blocky staff figure (three/people/blocky), a notice board piece. Tests: hands.test.ts (board deterministic per week, a quirk never cuts payout).
- Save: Player.hands optional, no bump. Feeds: yes. Order: with C10, rank 5. Owner question 2. L-S then L-3D.

## 3. ORDER (suggested)
1 D-TR9 Lantern Eye; 2 D-TR1 Waiting bench; 3 D-TR2 House cheer; 4 D-TR7 Calendar wall; 5 D-TR4 Wipe-down; 6 D-TR3 Dusk light; 7 D-TR6 Signature; 8 D-TR5 Recipe pages (SAVE bump, after C8); 9 D-TR8 Seasons lite (owner); 10 D-TR10 Hand traits (with C10).

## 4. NOT PICKED (why)
- Mop, floor stains, rowdy PENALTY, temperature that costs reputation: cleaning is called a chore at scale [prior]; our brief wants positive-only.
- Closing penalty without last call: our night already has a last round with no loss.
- Guest rooms and haggle: COMBO rank 16 (L).
- Weekly trends price +20%: cravings.ts does the same idea.
- Gatherer staff: would drain the gather loops that feed the tavern; park.

## 5. OWNER QUESTIONS (max 3)
1. Seasons (D-TR8): four seasons by real calendar month, visual plus one extra craving only: yes or no?
2. Hired hands (D-TR10 with C10): ok that a hand has a funny quirk (a few seconds slower, never costs money) and hiring is free to undo?
3. Recipe pages (D-TR5): should most dish templates start LOCKED behind pages (needs a SAVE bump), or stay all open?

## ROUND 2 DEC (researcher, 2 Dec 2026)

### R2.0 Sources and honesty
- REAL PAGES WERE NOT REACHABLE. WebFetch failed (DNS "not allowed") for travellersrest.fandom.com, gameplay.tips and store.steampowered.com; the earlier rounds already found wiki.gg, steamcommunity, steamdb, pcgamer and others blocked. docs/research-shots/travellers-rest/ does not exist (only a README under research-shots), so there were no pictures to view. PC: allow travellersrest.wiki.gg, travellersrest.fandom.com, store.steampowered.com, steamcommunity.com, steamdb.info, gameplay.tips, reddit.com for a real pass; then re-check the [S] marks below.
- Done instead: 8 searches (snippets only). Marks: [S] = search snippet (weak), [prior] = in earlier docs. Sources: https://steamcommunity.com/app/1139980/discussions/0/592886359937543439 , https://gamepretty.com/travellers-rest-basic-starter-guide/ , https://gameplay.tips/guides/travellers-rest-quick-guide-to-vips-and-satisfaction.html , https://hyper3d.ai/blog/how-to-optimize-your-tavern-layout-for-maximum-efficiency-in-travellers-rest (a generic AI-blog, low trust), https://pcgamer.com/games/life-sim/this-long-running-cozy-tavern-life-sim-on-steam-just-added-online-multiplayer-so-now-you-can-design-and-run-a-medieval-pub-with-your-pals , https://steamdb.info/patchnotes/ (ids 18832600, 18565684, 20033993 surfaced, not readable).
- CORRECTION: a "Decorator's Delight" update with quest banners that give buffs belongs to the game Ale & Tale Tavern, NOT Travellers Rest (searched; no TR match). Do not file it as TR.
- Nothing new could be confirmed for: 1.0 release date, staff wage numbers, Reddit threads. Treat as unknown.

### R2.1 New findings (all [S] unless marked)
- Gameplay: guides tell new players to hire ONE waiter or bartender first, keep decor spend low early, put one candle at every table; fewer tables stay cleaner; staff get overwhelmed past 10-20 tables though one player reports 60 guests and 8 rooms fine. Rooms pull housekeeping away from the bar, where most money is made. Expanding opens at reputation 10 and guides say to leave aisle room for "drunken flailing" (guests wander/stumble).
- Economy: reputation ties guest count to reputation + tavern level (fixed cap); reputation is called hard to earn late. Repeated decor gives falling comfort (same as our "half, quarter" rule; no change).
- UI: Encyclopedia pages (pets, digging), bestiary with kill counts (1.0 notes), skill tree with reset, the parrot egg living in the hotbar; a city map.
- Art/animation: fish double as decor items; hanging cupboards, wall clocks, a wall-painting system; fog and dark nights as event mood.
- Events: Halloween reuses the year before on purpose (cheap, stated choice); Christmas pays event TICKETS for event orders [prior in media doc].
- Social: local co-op since 2021 (2 players, drop in and out), online beta Feb 2025 up to 4; PC Gamer frames it as "run a pub with your pals". Role split between players is NOT documented in what I could read.
- Players' pain: late loop turns into gathering; "not much content once the tavern runs"; thin NPCs [prior + S].

### R2.2 Gaps vs our game (checked by grep in docs, 2 Dec)
- Book has found/not found, not a COUNT page per creature or dish (grep bestiary: only TR docs). Fish records exist (Player.fishRecords) but are shown only on the catch card and Book.
- Seats: stool, chair, bench-like only; no booth. Build mode checks the door and bar reach, not guest aisles (grep aisle: no rule).
- No long chase after renown rank 6: ranks give gifts then stop. TR's "not much content once it runs" is the same hole.
- No co-op in the tavern; online plan has visits only.
- Our ECON gathers (mine, lake, realm) are checked for gems/hour, but nothing proves each material has a TAVERN use, which is TR's "identity crisis".

### R2.3 What we copy as a PATTERN
- Counts and records as a quiet collection layer (bestiary kill counts, catches as decor): display only, never a payout.
- Seating variety (booth, table, stool) so group size matters.
- Aisle space as a layout skill (leave room), shown as advice.
- Co-op serving as a friendly split of hands.
- Reuse of an event's content next year as a cheap, honest event policy (already in E-EV; reinforced).

### R2.4 What we do differently
- No wage, no staff stress, no cleaning chore; a friend hand is free and moves no gems or items.
- Nothing expires, nothing is a penalty; aisle check only advises.
- Long-term goals are decor projects, not reputation grind; no gem payout (ECON-1), no gambling, no timers that push.
- Own names: "Book pages", "catch plaque", "house projects", "booth".

### R2.5 NEW PICKS (all numbers PROPOSALS, owner open; kill switch constant per pick in shared/src/config/tavernDeep.ts)
- D-TR11 BOOK COUNTS: each Book entry (mob, fish, dish, drink) gets a small count (killed, caught, served) and a best-of line; at 10/50/250 a tiny cosmetic stamp. Display only, no gems. S. L-S (book counters from ledger, optional Player.counts, no bump with backfill 0) then L-3D (Book panel).
- D-TR12 CATCH PLAQUE: mount your record catch (fishRecords) as a wall decor piece showing name, cm and kg; one plaque per species, stays when swapped. S-M. L-S (furniture with data ref) + L-3D + 1 model L-ART.
- D-TR13 BOOTH SEAT: a 2x2 piece with 4 seats facing a table, groups of 3-4 sit together, its own cushions count for seat comfort. M. L-S (seats, tavernSeats) then L-3D, 1 model.
- D-TR14 AISLE CHECK: in build mode a soft tint on cells where guest paths to seats narrow to 1 cell near 3+ seats; advice only, never refuses a placement. S-M. L-S (aisleCheck.ts on npcGrid) then L-3D tint. No save.
- D-TR15 PACKED HOUSE MARKS: achievements for the whole room (N guests seated at once, a night with no unhappy leave); positive only, quest-xp reward like others. S. L-S (quests/achievements data).
- D-TR16 HOUSE PROJECTS: after rank 6, 3-step decor goals ("Hearth Hall": a fireplace, 6 lights, 4 rugs placed at once in the tavern) with a gift piece and renown; each project reads placed items only, no items consumed, no timer. M. L-S (houseProjects.ts + data) then L-3D board. Optional TavernState.projects, no bump. Owner Q.
- D-TR17 FRIEND HAND (wave 5, online-gated): an owner can invite a visitor who may carry trays and refill taps/hatch from the OWNER's bag stocks; visitor gets a cosmetic helper stamp, nothing else; owner can end it. M-L. After O4 visit by name. Owner Q (safety: no item or gem moves to the visitor).
- D-TR18 TAVERN SINK AUDIT: a rule and test: every gathered material and every crop has at least one tavern, craft or decor use (list in a data file); new loops must add a row. S. L-S test only. Answers the "identity crisis" complaint.

### R2.6 Owner questions (max 2)
1. House projects (D-TR16): decor goals after rank 6, gift piece + renown, no gems: yes or no?
2. Friend hand (D-TR17): a friend may serve in your tavern from your stocks, no rewards moved: yes or no?

## R3 REFERENCE NUMBERS read 3 Dec (PC; travellersrest.wiki.gg; REFERENCE only)
- AGEING CORRECTION: the Brewing page lists stages Normal (base value, 1 day), Young (+10%, 1 day), Reserve (+20%, 1 day), Grand Reserve (+30%, 2 days); five days in total; unaged drinks cannot be served [s: https://travellersrest.wiki.gg/wiki/Brewing]. The earlier "1/2/5 days" wording was wrong.
- BREW TIMES: fermentation tank 3 h (lager, amber ale, pilsner) to 4 h (porter, stout); brewing barrel 40 min (cider, wines, mead, sake), champagne 12 h; distillery 40 min; cocktail table 40 min; one boss drink 5 h. Sell prices roughly 2s 30b to 6s 33b (silver/bronze), top 8s 77b.
- FISHING: 31 fish + 14 shellfish species; rods 75 silver, 1g 75s (after catching 8 fish types), 3g 15s; tackle table 2g 50s; lure 4s 50b; a fish trap catches 2 items (3 with a perk) [s: https://travellersrest.wiki.gg/wiki/Fishing].
- FARMING: crops need water every 3 days (+1 when it rains); most crops plant only in their season, and last-season crops die on day 1 of a new season unless they also fit; trees fruit only in season [s: https://travellersrest.wiki.gg/wiki/Farming]. Crop grow times are not on that page.
- DECOR: stool 15 silver, bed 1g 50s, misc decor 1s 20b to 2g 50s (RESEARCH-ITEMS).
- Our comparison: crops dying on absence is exactly what we must not copy (no loss on absence).
- Still unverified: crop grow times, quality tiers, barrel size, guest numbers.
- R5 CROP DAYS read 3 Dec (crops page, first 100k chars) [s: https://travellersrest.wiki.gg/wiki/Crops]: days to harvest: green veg 3-4 (peas, green bean, spring onion 3; broccoli, cauliflower, sugar cane 6; leek 8), roots 3-6 (carrot 3, onion/garlic/beet 4, potato 5, pumpkin 6, tomato 3 then 3 again), grains 3-5 (rice, barley 3; wheat, corn 4; rye 5), berries 4-5 then 3-4 reharvest, tree sprouts 14-28 days to first fruit then 3-5 per reharvest (apple 14 / 3, lemon 14 / 3, banana 20 / 5, almond 28 / 4). Each crop grows in 1-3 seasons; some seasons give "Extra Harvest". So a typical crop is 3-6 days with reharvest vein. Ours: common 2 min .. legendary 12 h real time; the ratio 1:2 (fast crop vs slow) is similar, trees as slow reharvest = idea R5-3. Quality tiers, fertilizer, and event dates were NOT on the Farming/Crops/Events pages (Farming gave only: water every 3 days, rain +1; Events 404 or empty; Quality 404): still unverified.

## R6 (4 Dec, PC researcher): quality tiers, fertilizer, events, Decor tail; REFERENCE only
Method note: travellersrest.wiki.gg/api.php?action=query&list=search works (guessed /wiki/Quality, /wiki/Fertilizer 404). Real titles: Cooking (quality), Arcane Fertilizer, Seasons, Halloween, Christmas, Amos, Decor.
- QUALITY [s: https://travellersrest.wiki.gg/wiki/Cooking]: dishes 1-3 stars (blue gems on the icon); 1-star = base price, 2-star = +15%, 3-star unreleased. Quality comes ONLY from the CRAFTING STATION TIER (basic station = 1 star, "Advanced" version = 2 star): oven start / advanced at level 17; aging rack 5 / 18; preserves table 5 / 20; cheesery 10 (1 star only); prep table, press, grinder 1 star only. Not stated: ingredient quality has no effect. So star quality = a station upgrade, not luck.
- FERTILIZER [s: https://travellersrest.wiki.gg/wiki/Arcane_Fertilizer]: only an "Arcane Fertilizer" (item 2264, v0.7.6, sold by Mold at Roots & Runes) that makes tilled soil fit for 8 magic seeds; no yield or time effect; stub. Normal crops need no fertilizer. Season-limited seeds: Mold sells what can grow in the current season.
- SEASONS [s: https://travellersrest.wiki.gg/wiki/Seasons]: 28 days per season, 112 days a year; summer most fruit, autumn most vegetables, most winter crops worth x2.
- EVENTS: Halloween runs on REAL dates, 24 Oct to 7 Nov (2024; earlier years 20 Oct-6 Nov, 27 Oct-5 Nov), NOT held in 2025; ghost mixologist Gass Dubois: mixology questline, new recipes, event decor for coins; Trick NPC sells costumes that last until sleep; foraged event mushroom; 2022 = 19 new items, 14 tavern costumes, 3 quests, 3 recipes; a toggle switches normal and Halloween look [s: https://travellersrest.wiki.gg/wiki/Halloween]. Christmas: "usually late December and early January", unlocks ~10 dishes (stuffed turkey, yule log, roast pig, ...) [s: https://travellersrest.wiki.gg/wiki/Christmas, search snippets]. Easter/Valentine not found.
- TOWN SHOP: Amos the tavern keeper sells stations and yeast: oven, press, keg, empty jar, wine/lager/distilling yeast; cheesery only at reputation level 10 (so a shop that gates stations by tavern rank) [s: https://travellersrest.wiki.gg/wiki/Amos, search snippets].
- DECOR tail (last 5k chars of /wiki/Decor): Halloween decor priced 1G 8S to 7G 20S with comfort 2-10 (summoning circle 10, skeleton 8, dark plant 6, ghostly flame 4, skull 4, gravestone 3, chains 3, pile of viscera 2), some pieces with NO comfort (pillory, coffin, grave, gnome, rune stone) = pure show decor; no decor-score or tavern-rating rule on the page. Price vs comfort is NOT linear (1G 8S jack-o-lantern comfort 2 vs 2G 25S circle comfort 10): comfort-per-coin sweet spots exist.
- OUR READ: (1) STAR QUALITY BY STATION TIER, +15% not x2, fits our hand-made rule (no luck, no fertilizer): "Advanced stove/tap" gives a 2-star dish, level gated. (2) a real-calendar seasonal event with a toggle and a missed year shows the cost of fixed dates: our rule "Quill letters never before their date" fits; events as one-time-stuff, not FOMO. (3) event decor = coins + a questline, comfort values on some, none on others: copy for our tavern calendar items. (4) crops die on absence: do NOT copy.
- Still unverified: 3-star rules, market (no Market/Bazaar page exists), other event dates, ingredient-quality effects.
