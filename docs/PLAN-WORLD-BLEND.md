# PLAN WORLD BLEND: what is block world, what stays a room, how they join (planner, 2 Dec 2026)

Owner, 2 Dec: "We must look at the block world: must everything become a block world, or does it stand apart?"
Sources: PLAN-ONE-WORLD, PLAN-BLOCKS-CUBIC, PLAN-REALM-B1, REVIEW-WHOLE-GAME (C1, C2, C5, C6), RESEARCH-CUBIC-CASTLES + RESEARCH-DEEP-CUBIC-CASTLES (G1-G8, DC11-DC18), OWNER-DECISIONS (Q18, Q48, Q52-55, Q84-88 decided YES), NOTES "REALM S1-S3", "ONE WORLD TRIAL", "START BEHIND YOUR BAR", "MINE CAVES 3-4".
Status: PROPOSAL (written by the manager from the planner's report; the planner had no write tool). Numbers marked PROPOSAL are starting points for the owner. Newer owner answers win over this file.

## 1. THE ANSWER
Not everything becomes block world. Three kinds of place, each doing what it does best:
| Kind | Places | Why |
|---|---|---|
| BLOCK WORLD (outside) | your LAND (the realm): the farm, trees, later a small pond, the front of your tavern, the shaft house | Free building, digging, planting: Growtopia + Cubic Castles. One block system with no limit of 3 |
| FURNITURE ROOMS (inside) | TAVERN with its kitchen, CELLAR, HOTEL SUITE | Serving, seats, guest paths and the bar rules are tuned on the cell grid (Travellers Rest heart). Blocks fight furniture (PLAN-BLOCKS-CUBIC 1.3) |
| RUNS (trips) | MINE cave floors + CRYPT (later one descent, C6); the LAKESIDE until the pond fishes | Own generator, deterministic step(), loot and HUD. Q55: the mine is NOT whole blocks |

Recommendation per place:
- Land: block world. Yes, this is the realm (B1).
- Farm: moves onto the land (Q88). The farm room retires at promote (P).
- Lake: the lakeside stays a trip for now. A small pond by the tavern (W6) fishes with the same rules, and the lakeside retires only when the owner says so (owner question O1).
- Mine + crypt: stay runs. Their entrance is a SHAFT HOUSE that stands on your land (W7). C6 joins them into one descent later.
- Tavern, cellar, hotel suite: stay furniture rooms. Their blocks go back to the bag (Q88). The suite is reached by the tavern's suite door as today (later "upstairs", REVIEW C5).

HOW THEY JOIN: no single coordinate space. Rooms keep their 32 px cell grid; the land keeps its voxel grid (x, z ground, y up). They are joined by ANCHORED DOOR PAIRS: each door exists in both places, and walking through it is a short fade (about 0.3 s) into the other scene, with the avatar on the matching spot and facing away from the door.
- The tavern's back door (`tavern_to_garden`) leads to the DOORSTEP on the land. The tavern's door on the land leads back to that back door.
- A fixed TAVERN FRONT stands on the land around the doorstep. It is a protected footprint you cannot punch or build into, but you can build around it. So the tavern really "stands on your land".
- Cellar door and suite door: inside the tavern, as today. The shaft house door on the land opens the mine (with the lift picker); a second sign there opens the crypt, until C6.
- The Worlds panel shrinks to "Travel": runs, the lakeside, and later visits. The realm and farm cards go.
Why not one open world: the fps risk on phones, a full rewrite of the room rules (guests, bar, kitchen) and of the runs, and months of work. The door pairs give the feeling of one world for about 1% of that work (REVIEW C5).

THE FIRST HOUR (player view, PROPOSAL):
- 0:00 You stand behind your own shabby bar (Q85, start=bar). A thirsty traveller comes in; first pour about 16 s.
- 2:00 Four guests paid: the card "Your first night", then "Lock up". Daylight. A note under the door: "The land behind the tavern is yours."
- 2:30 The guide points at the back door. You walk out onto your doorstep. The tavern front is behind you; ahead are bare grass, dirt and stone, a small lava pool, and a ready 3 x 3 plot. The guide: punch a block.
- 3-15 Punch dirt, a seed drops, place blocks, plant your 2 turnip seeds on the plot (grass or dirt counts as soil). A fence or a path if you like.
- 15-30 Back inside: brew root ale while the turnips grow. Serve. Out again: harvest, splice your first seed pair.
- 30-60 Level 2: the cellar door. Level 3: the shaft house on your land glows, and the first cave trip uses the lift. The lakeside trip is on the Travel card (fishing).

## 2. WHAT EXISTS TODAY (2 Dec, SAVE 53)
- Rules: shared/src/realm/ (grid, terrain gen 1 with golden hash, codec, walk, reach, target, place, punch, plants, drops, state, api). Since SAVE 52 every save has a realm. Terrain pays 0 gems (config/realm.ts REALM_TERRAIN_GEMS); REALM_PLANT_CAP 120; REALM_FLAT_RADIUS 5. Gate shared/src/balanceRealm.ts realmStartYield (24 x 24 dug out = about 55 min, 0 gems).
- 3D: client/src/three/realm/ (mesher, chunks with the cut-away tube, camera, walker, plants, drops, HUD Action + Jump, input, realm3d). Measured: 14-22 draw calls, chunk rebuild about 1 ms.
- ONE WORLD TRIAL: client/src/three/game/oneWorld.ts (worldModeOf, doorOpensRealm), client/src/three/realm/realmPortal.ts (portalCell, portalStep), places3d.ts (opensRealm, enterRealm, backToTavern). Flag `three.html?world=one` or Settings > Debug (device key ph3d:world-mode).
  - What it does: the tavern's `tavern_to_garden` door fades into the realm; a 1 x 2 oak door stands 2 cells from the spawn, and walking into it leads back to the tavern's back door; start-bar "See my land" enters the realm.
  - What it leaves alone: the hotel door, the cellar door, the farm card on Worlds, room blocks. No SAVE change.
- START BAR trial: shared/src/startBar.ts, client/src/three/game/startBar3d.ts (`?start=bar`), first-evening chip, card and note.
- Rooms: shared/src/innDoors.ts + shared/data/innDoors.json (six inn doors). Room blocks (shared/src/blocks.ts, BLOCK_STACK_MAX 3) and plants in hotel, tavern and farm (config/farm.ts PLANTS_ROOM_CAP farm 80, hotel 16, shop 8). 3D room blocks: client/src/three/game/blockPlay3d.ts.
- Runs: mine caves ON (config/mine.ts MINE_CAVES_ENABLED); lift SAVE 53 (Player.mineDeepest); crypt run; entries on the Worlds cards (client/src/three/game/runs3d.ts).
- Guide: shared/data/guideV2.json. The land steps (punch, pickup_place, first_seed, plant_dirt, the splice steps, build_tavern, home, land) are `available: false`.
- Online: server/src/roomView.ts VISITABLE_KINDS = ['hotel'] (owner 19 Nov: hotel, garden, public spaces; never the tavern). The trade window is debug only (client/src/three/game/trade3d.ts, shared/src/trade.ts).

GAPS:
1. The tavern does not stand on the land: the door floats next to the spawn, and the spawn is not the doorstep.
2. The farm room is still a second plant place with its own rules.
3. Room blocks still live in the tavern and hotel (Q88 says out).
4. No water kind and no pond on the land.
5. No shaft house: mine and crypt are only on the Worlds cards.
6. The Worlds panel still lists realm and farm.
7. Land steps are hidden in the guide; no land buying.
8. The realm borrows the farm music; Jump is a hop in place (G1).
9. The realm cannot be visited.

## 3. RULES PER PLACE (PROPOSAL)
| Place | Place / break | Plants | Drops and gems | Items, trade | Visitors |
|---|---|---|---|---|---|
| Land | Any block in the window, y up to 24, dig down to y 1. Never bedrock, lava, the tavern front, the shaft house or the pond rim (new 'protected' problem) | Any seed on a solid top; food seeds on dirt, grass or rich soil; cap 120 | Terrain and placed blocks: items, 0 gems; crop harvest gems as the farm today (0.30); drops fly in (REALM_DROP_LEVELS 2) | Bag-wide; drop parties only in your own land (PLAN-TRADE) | Read-only, closed by default (Q48); never take, never build |
| Tavern + kitchen | Furniture only; NO blocks (refusal "Blocks go on your land") | No plants (pots later as furniture) | Guests, tips (gems/coins, Q87) | Furniture from bag/catalog | NOT visitable (owner 19 Nov); visitors see only the front on the land, its door says "Closed to visitors" |
| Cellar | Racks and casks only | No | Aging as today | As today | No |
| Hotel suite | Furniture only; no blocks | No | None (no job yet; upstairs later) | As today | Yes, as today (VISITABLE_KINDS hotel) |
| Mine / crypt runs | Run rules (ore nodes, loot) | No | As today (cave share gate CAVE_ORE_BAND) | Bag banked on exit | No |
| Lakeside trip | Not buildable | No | Fish, wood as today | As today | No |

Visiting, reconciled: the owner's 19 Nov list was hotel + garden + public spaces. The old garden was the farm room, which now becomes the land, so the land takes the GARDEN slot ('realm' in VISITABLE_KINDS, server read-only view, PLAN-ONLINE-3D D). The tavern stays private.

## 4. SLICES (one at a time, in order; each passes `npm run check`; S = under a day, M = a few days)
W1 TAVERN PLOT RULE (S, shared/). Pure `tavernPlot(realm)`: a fixed footprint of 9 x 5 columns (PROPOSAL) just north of the window centre, inside REALM_FLAT_RADIUS; doorstep = the centre cell; shaft house plot 3 x 3 (PROPOSAL) 7 cells south-east; pond plot 4 x 4 (PROPOSAL) west, away from the lava pool. realmPlaceProblem / hitRealmBlock answer 'protected' there; findSpawn = the doorstep. No SAVE bump: computed, not stored. Blocks a trial player placed inside the footprint stay until P (then go to the bag). Tests: plots inside the window for every seed, never on lava, refusals.
W2 TAVERN FRONT ON THE LAND (M, three/ + art). Replace the floating portal with a timber-and-stone front mesh on the plot (warm medieval, original; not blocks); a lit door at the doorstep; walking in = backToTavern; tavern_to_garden arrives on the doorstep facing away. Cut-away tube also fades the front. Art: one PixelLab or hand-made facade texture pass (L-ART). Tests: oneWorld.test door pair; e2e out and in at 360 x 780.
W3 TRAVEL PANEL IN ONE-WORLD (S, three/). With world=one: no realm card, no farm card after W5; the panel title becomes "Travel" (runs, lakeside). Flag off = unchanged.
W4 NO BLOCKS IN ROOMS, RULE ONLY (S, shared/ + three/). Config ROOM_BLOCKS_ENABLED (true; one-world mode passes false): blocks and block seeds in rooms answer 'not_here' with the toast "Blocks go on your land" and a tap that opens the doorstep. No SAVE bump (existing room blocks stay until P). Tests: refusal only when off.
W5 FARM ON THE LAND, RULE + MIGRATION CODE (M, shared/; the migration is SHIPPED IN P). Pure `farmToRealm(state)`: a dirt patch sized to the plants (up to 9 x 9, PROPOSAL) east of the doorstep; every farm plant is copied with its timers; soil cells become dirt; farm blocks and room blocks go to the bag; plants on room blocks give their seed back plus the harvest if ripe. Farm upgrade gems (200 / 600) are refunded (ledger 'refund') (owner question O2). GATES: plants after the move stay under REALM_PLANT_CAP 120 (80 + 16 + 8 = 104 fits); 0 gems from block refunds; refund total under 800 per save. Tests on fresh, mid and late saves.
W6 POND BY THE TAVERN (S-M, shared/ + three/). A realm-only 'water' kind placed by the pond plot rule (not the generator, so gen 1 and its golden hash stay). Not walkable; fishing on a pond edge uses the lake rules (shared fish table, same catch rate). GATE: fish per hour no higher than the lakeside's. The lakeside stays a trip.
W7 SHAFT HOUSE (S-M, three/ + art). A protected hut on its plot. Walk in = mine askEnter with the lift picker (locked text before level 3, as the card today); a second sign opens the crypt (key as today). guide mine_found / crypt_entered sent from there. The Worlds cards keep a run entry as a backup.
W8 GUIDE "YOUR LAND" CHAPTER (S, data + three/). After the first evening: land_entered (new event), then re-enable punch, pickup_place, first_seed and plant_dirt (target = the 3 x 3 plot, turnip). Splice steps only where 3D can really do them (GUIDE V2 AVAILABILITY rule). build_tavern is DELETED (the tavern already stands); home waits for upstairs; mine_found points at the shaft house. Update guideSenders.test and guideV2.test.
W9 LAND FEEL (S each, three/). Realm sound bed and footsteps (DC18), slow day light outside only (Q95), real jump (DC11) if the tester asks for it.
P PROMOTE ONE-WORLD TO DEFAULT (M, after a TESTER PASS). Checklist: fresh, mid and late saves on 360 x 780 and 1280 x 800; doors both ways 20 times; no stuck avatar; fps and draw calls in the realm and the tavern; the first-hour timings of section 1; 0 console errors. Then ONE revertable commit:
- world mode default 'one' and start=bar default (if the owner picked it after Q85);
- SAVE 54 = room blocks out (W4 + W5 bag part);
- SAVE 55 = farm to land (W5); backup before migrating;
- tests 53 -> 55; CLAUDE.md 5 BLOCKS rewritten (blocks only on the land); NEWS; server redeploy for the new SAVE.
Owner plays it first.
After P (not before):
- W10 land buying + plot preview (DC17; prices PROPOSAL 500 / 1,500 / 4,000 / 10,000 gems; gate);
- W11 delete farm-room and room-block code paths and /voxel.html;
- W12 realm visits read-only (server, PLAN-ONLINE-3D D, owner word);
- W13 C6 one descent;
- W14 retire the lakeside if the owner says so (O1).

## 5. TUTORIAL AND ECONOMY
- Tutorial: the Q85 bar start is the opening (tavern first), and the land is the first reward. The land chapter (W8) brings back the hidden Growtopia steps on real blocks. The old 0-100 path (PLAN-ONE-WORLD 3) loses "build the tavern front" (13) and gains "walk out the back door". The thirsty-traveller bonus stays on pour. Gifts stay at about 100 gems in total.
- ECON-1 kept; Q87 shows the money word as "coins", same numbers. START keeps today's 100 gems and bag. This replaces Q19's "0 gems, empty bag", because Q85's start already gives a poor tavern (owner question O4).
- Gem sources unchanged:
  - Terrain and placed blocks pay 0 gems (K2), so the realmStartYield gate holds.
  - Crop harvest gems are the same on the land as on the farm, so mixed-hour gems (466 / 570 / 785) stay.
  - Pond fish are capped at the lakeside rate.
- Room-block refunds pay items, not gems. Farm upgrade refunds are one-off gems under 800 (ledger 'refund', outside the per-hour gates).
- New sink: land strips (W10, after P). firstHour target unchanged (the tavern earns from minute 0). firstPackMaxMin 45 kept.
- Trading stays off until the server owns items. Land drops are never traded from the floor (PLAN-TRADE 2).

## 6. OWNER QUESTIONS (recommended answer first)
O1. Lake: keep the lakeside as a trip and add a small pond by your tavern that also fishes; retire the lakeside only later? YES.
O2. Farm upgrades you paid for (200 / 600): gems back when the farm moves onto your land? YES (simple and fair).
O3. Your tavern's inside stays closed to visitors; visitors see your land and the front of your tavern only? YES, for now.
O4. A new game keeps 100 gems and the small start bag (the bar start), instead of 0 and empty? YES.
O5. The tavern front on your land is fixed (build around it, not into it); its look can be decorated later? YES.
O6. The hotel suite stays behind the tavern's suite door (later "upstairs" with guest rooms)? YES.
O7. Promote one-world to the default only after the tester pass and your own 10 minutes with it? YES.

Outdated by this plan (marked): Q19 "0 gems and an empty bag" (Q85 bar start replaces it); Q53 "keep room blocks for now" (Q88 replaces it); the "Build your tavern" step of PLAN-ONE-WORLD (the tavern already stands on the land).
