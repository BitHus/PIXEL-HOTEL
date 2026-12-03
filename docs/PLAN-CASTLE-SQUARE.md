# PLAN CASTLE SQUARE: buying moves to market stalls with NPC sellers (designer, 3 Dec 2026)

Owner, 3 Dec (L3, NL): "Uiteindelijk is het beter om alleen een shop voor bepaalde dingen te hebben, en een npc die zaden verkoopt in een marktje. We moeten uiteindelijk een kasteelplein hebben waar allemaal kraampjes staan, zoals Pixel Worlds en Travellers Rest dat doen." Added the same day: "Dan is de shop minder vol. Bijvoorbeeld alleen packs of andere dingen."
DECIDED by that (not a question): the in-menu Shop keeps ONLY packs (plus the few special rows named in 2.3); everything else is bought at a stall on the square.
Sources read: CLAUDE.md 9 + 13, STATUS NOW, PLAN-OVERWORLD (small hub, Travel map, Grand Hotel), PLAN-WORLD-GAMEPLAY, PLAN-3D-ECONOMY, PLAN-TRADE, ROADMAP ECONOMY (EC1-EC15) + 3.11 + 3.33, the catalog code (client/src/three/game/catalog3d.ts, client/src/ui/catalogPanel.ts, shared/src/economy.ts, farm.ts buySeeds, packs.ts, config/packs.ts), hotel data rooms (shared/data/hotelRooms.json), RESEARCH-DEEP-PIXEL-WORLDS + -TRAVELLERS-REST, HUD CUT (ROADMAP top C), scope rule Q86.
Status: BUILT AND LIVE (3 Dec late, flag ON for every save; growing into a big town, see docs/PLAN-TOWN-MAP.md). Original status: PROPOSAL. Names and numbers marked PROPOSAL are starting points. Patterns only: every name, seller, line, layout and number here is our own. No code yet.
Note: the task named shared/data/npcRoles.json; that file does not exist. Roles live in client/src/three/people/roles3d.ts; this plan adds seller roles there and seller data in shared/data/stalls.json.

## 0. IN ONE MINUTE
- A small walled market square under the castle: 8 stalls, each with its own seller, a well in the middle, a notice board, and the front door of the Grand Hotel. One Travel pin, one tap away.
- You walk up to a seller, tap, and get that stall's short list. Same prices as today, same confirm before every buy, same ledger. Nothing random, nothing timed, nothing limited.
- The menu Shop shrinks to Packs. The big catalog list goes away once every stall is open and the owner has seen it.
- What the tavern gets (fixed decision 2): the cooper's stall sells the bar, tap and kitchen pieces; the greengrocer tells you this week's cravings and sells those seeds; the notice board shows your commissions; sellers and market folk drink at your tavern (looks only).
- Slice 1 is small: the square scene + the seed stall + the carpenter, behind a flag, catalog untouched.

## 1. THE FEEL
### 1.1 The place
An outdoor courtyard, late-afternoon light, cobbles, the castle wall and one gate tower as the backdrop (a painted back plane + one wall mesh; you never go in). Warm awnings in deep red, green and ochre, crates, sacks, hanging lanterns, pigeons on the well. Small on purpose: you see half the stalls at once on a phone and cross it in 6 seconds.
LAYOUT (PROPOSAL 22 x 14 cells of 32 px, a fixed data room like the hotel lobby):
```
 castle wall . banner . [ GRAND HOTEL front door ] . banner . gate tower (decor)
 [SEEDS]   [CARPENTER]        NOTICE BOARD        [COOPER]   [MASON]
            bench        ( WELL = the meeting point )      bench
 [WEAVER]  [SMITH]                                [ODD SHELF] [PARCEL COUNTER]
 ------------------------- south arch = back to the Travel map -------------------------
```
You arrive at the south arch facing the well. The first view keeps the well and the two nearest stalls in the free area (same first-view rule as the tavern).

### 1.2 The stalls and their sellers (working names, the owner picks; all original)
| # | Stall (sign) | Seller | Sells | Today's source |
|---|---|---|---|---|
| 1 | The Seed Barrow (greengrocer) | Wenna | the 4 basic crop seeds, 5 per buy; a row that opens the Basic Seeds Pack card | Catalog > Seeds (buySeeds) |
| 2 | Plank & Peg (carpenter) | Odo | home, farm and lake-side furniture, tavern tables, seats and decor | Catalog > Home + Shop (buyCatalog) |
| 3 | Hoop & Stave (cooper, brewer's supplies) | Marthe | the WORKING tavern pieces: bar piece, tap stand, brewing barrel, keg rack, stove, prep table, pantry, sink, waiting bench | Catalog > Shop (buyCatalog) |
| 4 | Chip & Chisel (block mason) | Dunn | the 6 catalog blocks (10 per buy), floor and wall styles | Catalog > Blocks + Decor (buyBlocks, buyStyle) |
| 5 | The Loose Thread (weaver / tailor) | Sela | catalog hats; later cloth and dyes (CQ4) | Catalog > Clothes (buyHat) |
| 6 | The Square Anvil (smith) | Bram | opens the FORGE panel (smelt, gear, tools: same rules and fees); a "run supplies" shelf: health potion, crypt key | forge panel, buyGear |
| 7 | The Odd Shelf (curiosities) | Pim | a weekly shelf of 6 odd pieces picked from the other stalls' full lists; later the travelling peddler's 3 oddities (3.33, Q117) and the claw cabinet | new view, no new goods |
| 8 | The Parcel Counter (packs) | Tilly | the 4 packs, the same pack cards as the Shop (contents + odds shown before buying) | Catalog > Packs (openPack) |
Each stall = a counter with an awning, 6-10 goods models on show (the real 3D models of what it sells), a hanging sign with the family icon of its goods, and the seller standing behind it. A seller is a normal doll with a role outfit (apron, smith's leather, weaver's shawl) and never leaves the stall: no "closed" hours, no restock clock.

### 1.3 Talking to a seller
Tap a seller, a stall or its sign: the avatar walks to the front of the counter, the seller turns, says one line in a bubble (reading pace, text.ts readingMs) and the STALL PANEL opens (panelShell, Lantern Dark, one panel at a time):
- top: stall sign, seller portrait, the line of the day;
- FRONT TABLE: 6 big cards (this week's picks, 1.4);
- EVERYTHING: the stall's full list, same cards, sort + search inside the stall;
- every buy asks first (confirmBuy), then one GameAPI call. Furniture goes to the bag; the first furniture buy of a game still offers "place it now" (travels home into placing).
Lines (data, shared/data/squareLines.json; 6-10 per seller, PROPOSAL examples):
- Wenna: "Turnips never let a brewer down." / "Folk are asking for {craved drink} this week. You'll want {its crop}." (reads cravings.ts; from renown rank 2)
- Odo: "Sit on it before you buy it. Go on." / "A {renown rank name}, are you? Then you need more chairs."
- Marthe: "A tap that runs dry is a guest that walks." (shown when a tap is empty: reads refill.ts low state)
- Dunn: "Stone lasts. Paint only looks like it does."
- Sela: "A hat says who you are before you do."
- Bram: "Bring me three ore and a little patience."
- Pim: "No idea what it is. Lovely, though."
- Tilly: "It's all written on the card. Read it first, love."
Lines only ever INFORM (what is craved, what ran low, what a thing is for). A line never says "last chance", "today only", "hurry" or a price cut. One test enforces a banned-word list on the data.

### 1.4 Stock that feels alive, without pressure (CLAUDE.md 13)
What changes with the clock, all cosmetic or informative:
- DAY (local day index): which seller greets you first at the arch, each seller's line of the day, which 4-6 townsfolk browse and sit by the well, the pigeons, a cart that is sometimes parked by the gate.
- WEEK (Monday 00:00 UTC, the same seeded rotation style as cravings.ts): each stall's FRONT TABLE = 6 picks from its own full list; The Odd Shelf's 6 pieces. The panel shows THIS WEEK and NEXT WEEK, so nothing is a surprise and nothing is missed.
- PLAYER STATE: lines that read your renown rank, this week's cravings, an empty tap, your level.
HARD RULES (tests in section 5):
1. Everything a stall sells is ALWAYS in its Everything list. The front table and the Odd Shelf are only a spotlight.
2. No stock counts, no sold out, no restock timers, no countdowns, no closing hours.
3. No discounts, sales or bundles; a spotlighted item costs exactly its normal price.
4. Prices are the same for every player. The only price that moves is the Basic Seeds Pack (2.4), slowly and for everyone.
5. No daily login gift, streak or "visit the square today" reward. The square never pays gems or gold.
6. Real money is never taken anywhere on the square.

## 2. WHAT MOVES WHERE
### 2.1 From the catalog to the stalls (prices unchanged: baseValue x 3, seeds seedPrice, hats hatCatalogPrice)
| Catalog today | Goes to | Rule call (unchanged) |
|---|---|---|
| Seeds tab (4 basic crop seeds) | The Seed Barrow | buySeeds |
| Home tab (29 home pieces), farm + lake furniture, tavern tables / seats / decor | Plank & Peg | buyCatalog |
| Shop tab: working tavern pieces (explicit id list in stalls.json) | Hoop & Stave | buyCatalog |
| Blocks tab (6 catalog blocks) | Chip & Chisel | buyBlocks |
| Decor tab (floor + wall styles) | Chip & Chisel | buyStyle |
| Clothes tab (catalog hats) | The Loose Thread | buyHat |
| Health potion, crypt key | The Square Anvil shelf | buyGear / as today |
| Forge (smelt, weapons, armor, tools) | The Square Anvil opens the same Forge panel | as today |
| Claw cabinet (120) | The Odd Shelf (always in its Everything list) | buyCatalog |
| Packs tab | STAYS in the Shop; also opens from The Parcel Counter | openPack |
One test: every thing with inCatalog true (furniture, blocks, styles, hats, seeds with a seedPrice, shop gear) belongs to EXACTLY ONE stall; nothing is lost, nothing is sold twice.

### 2.2 What does not move
- Crafting, cooking, brewing, the forge rules: unchanged (the smith is only a second door to the Forge panel; the existing forge entry stays until the owner says otherwise).
- Room and land upgrades, cellar build: stay in the Room panel / at their doors.
- Dungeon-only, crafted, renown, claw-prize and splice pieces (inCatalog false): never at a stall.
- The run key bought at the crypt door and potions bought at the run start keep working (no trip to the square forced before a run).

### 2.3 What the in-menu SHOP keeps (owner 3 Dec: decided)
The right-column button and Menu tile keep the name SHOP and show:
1. PACKS: the 4 pack cards, unchanged (contents, rank odds, price, the "earned only" note).
2. FIND IT (the old search field): type a name, the row says which stall sells it and offers "Go to the square". It sells nothing.
3. Later, hidden until their flags: BUY GOLD (EC5, GOLD_BUY_ENABLED) and the gold exchange furniture row (EC6).
Nothing else. No furniture, seeds, blocks, hats or styles in the menu once the shrink (slice CS4) is on.
BUILD MODE: the pieces list (three/build/piecesList3d.ts) shows what you own, as today, plus one quiet link "More at the square". Whether pieces you bought before can be re-ordered from Build mode is owner question CQ1 (advice: yes).

### 2.4 The basic seeds price that follows the economy (owner 30 Nov, Q22, ROADMAP EC8)
- This is the BASIC SEEDS PACK price. Rule stays EC8: one price for everyone, set by the server from the economy, at most 5% a week, inside 170-340 gems. Until the server owns the wallet (EC1) it is the fixed 240.
- Where you see it: one PRICE LINE on the pack card ("This week 240. Last week 240."), the same card at The Seed Barrow, The Parcel Counter and the Shop. Wenna has a line for it ("Seed's a touch dearer this week. Good harvests everywhere.").
- The 4 loose crop seeds at the barrow keep their fixed seedPrice (they are the cheap floor; the brake works on the pack).
- No arrow that screams, no "buy before it rises". The line states last week and this week, nothing about the future.

### 2.5 Packs at a counter, odds shown (CLAUDE.md 13 kept word for word)
The Parcel Counter opens the SAME pack flow (client/src/ui/packOpening.ts): contents and rank odds on the card BEFORE buying, the confirm, gems earned in play only, duplicates become spares, no limited packs, no timers. On the counter the packs are shown as 4 parcels with their names; a small board on the stall says "Everything a parcel can hold is written on its card."

## 3. GETTING THERE, THE SCENE, CONTROLS, HUD
### 3.1 How you get there
- TRAVEL MAP (H1, built): a new pin CASTLE SQUARE. The Grand Hotel pin stays through slice CS1; in CS2 the hotel's front door stands on the square's back wall (walk in = the lobby, the lobby's front door walks out onto the square) and the hotel pin becomes a shortcut that still drops you in the lobby. This makes the square the hub PLAN-OVERWORLD asked for; the lobby stays the indoor meeting room.
- Rooms tab > Visit and the tavern's suite door keep jumping directly (no forced walk).
- FIRST VISIT: new players still start behind the bar (Q85). The guide's first-buy step sends them to the square only when the shrink is on (CS4): Travel opens, the pin pulses, Wenna and Marthe are the first two stops. Until then the old flow stays.
- Arrive and leave: the 0.3 s fade of the Travel map. The square is not buildable and nothing of yours lives there.

### 3.2 One 3D scene, phone budget
- A fixed DATA ROOM (new shared/data/square.json, same shape as hotelRooms.json: floor rectangle, items, wall items, hotel-style local types) drawn by the existing RoomView3d + an outdoor sky/light preset from three/outdoors/outdoorKit.ts. Not in the save.
- BUDGET (measured on the tavern 2 Dec: about 177k triangles / 201 draw calls on phone; the square must be clearly lighter): at most 120 draw calls and 90k triangles with all 8 stalls, 8 sellers and 6 townsfolk on screen (PROPOSAL; measured with ?stats and written in NOTES before each slice ships; one run on the owner's S24).
- How: each stall = ONE merged vertex-coloured mesh (counter + awning + crates, the tavernFront3d.ts pattern) + its goods as real furniture models capped at 8 per stall; one glow mesh for all lanterns; the castle wall + tower = one mesh + one back plane; cobbles = the room floor; 14 dolls at 2 material groups each; no real-time shadows beyond contact shadows; signs = one small canvas atlas. Pigeons and the cart = instanced or one mesh.
- Slice 1 has 2 real stalls and 6 covered "setting up" stalls (one shared cloth-covered mesh, instanced): the square never looks empty and costs almost nothing.

### 3.3 Controls
The same as every 3D room: stick / WASD moves, tap-walk per the Move setting, tap a seller / stall / sign = walk there and open its panel (interact priority and tap forgiveness as built; E on PC uses the nearest stall). Sit on the benches and the well rim. No punch, no placing, no hotbar use: the hotbar is hidden on the square, like in the lobby.

### 3.4 HUD rules (HUD CUT 2 Dec, memory hud-owner-rules-hard: nothing new on screen)
- NO new HUD button. The right column stays compass + Worlds (Travel) + Shop; Build is hidden here (nothing to build).
- Top bar unchanged (chip, coin pill, Menu). The OPEN sign is hidden off the tavern as today.
- Stall names are IN the world (hanging signs), not HUD labels. A seller's line is a world bubble.
- One panel at a time, ending above the bottom edge; touch targets 44 px; a tap outside closes it; Escape closes it.
- The coin pill tap opens the Shop (packs), as today.

## 4. LATER (not in the first slices)
### 4.1 Player stalls: LATER, needs server-owned items
= ROADMAP EC9 (5.11) + PLAN-TRADE slice 5, only after EC1 (server owns wallet + items) and EC7 (live trade window). On the square it becomes TRADERS' ROW: a second row of stalls reached through the east arch, each a listed player's stall (vending pattern, our own rules: quantity 0 = closed, 15 s warm-up after a price change, confirm with the item card, max per sale, a price board with recent medians, a market fee as a sink). Until then the east arch is a plain wall: no empty "coming soon" stalls. NPC stalls never buy from players (no selling to the game, S1).
### 4.2 Events on the square
- FESTIVAL FRAME (3.11, Q41): the square is where a festival is SEEN: bunting, a stage cart, a holiday visitor at the well, the stamp book lectern by the notice board. Tasks are done in your tavern and land; the square shows progress. Stamps never expire.
- MIDWINTER LIGHTS (decide by 8 Dec, Q41): lantern strings between the stalls, snow on the awnings, a brazier at the well, a Midwinter table at The Odd Shelf with pieces that are EARNED by festival tasks (not bought), the same for everyone, back every year (Q98).
- Small recurring colour, no reward: market day (more townsfolk on the first weekend of a month), a busker by the well, the peddler's cart (3.33) parked at The Odd Shelf twice a month with its 3 fixed oddities (local, gems, Q117).
- Online later (H-S1): the square can be a second shared copy like the lobby (25 per copy), same chat rules; not before moderation (O6, Q97).
- CS7 BUILT (4 Dec, coder D): festival dressing is DATA (shared/data/squareFestivals.json, one entry per season of seasons.json = the event calendar; dates, ?season= override and kill switch come from seasons.ts). Midwinter Lights: pine garlands with bulbs along the castle wall (broken at the hotel door) and every stall's canopy edge, a dressed pine in the long flower bed, a festival board over the well (its words = one more row of the stall sign atlas), snow caps on the wall walk, canopies, lamp heads, board roof and well ridge, falling snow (the realm's Points), one calm arrival toast per page. Cost: all baked into the square's static mesh = +0 calls; snow +1 (Effects Full, motion not reduced); about 2.5k tris (NOT measured). Not built from 4.2: stage cart, holiday visitor, stamp lectern, brazier, the Midwinter table at the Odd Shelf (earned pieces), a tap on the board opening the Midwinter card (needs a main.ts hook).

### 4.3 LIVE (owner 4 Dec "just put the square live") and PACKS-ONLY READINESS
LIVE AUDIT (coder D, 4 Dec; CASTLE_SQUARE_ENABLED true, SHOP_PACKS_ONLY false, no SAVE bump):
- New game: boot.ts makes the player (character maker) -> enters the tavern -> main.ts startsOnSquare('classic', on) -> askGoSquare -> places3d goSquare -> the square at the south arch. The 'bar' trial start keeps the bar. Tested: squareStart.test.ts (live flag, every guide step has a square target in both world modes, Worlds steps always name a pin, one-world never needs the realm pin).
- Guide: progress3d squareGuideTarget points tavern / land / lake steps at the Worlds button and pulses the needed pin (guidePin.ts). The tavern pin -> goPlace('shop'); the south arch opens the Travel map by itself.
- Existing saves: never moved (startsOnSquare(null) = false), the square is a data room (id -100, never in GameState.rooms), the GameState current room stays the real one while you are on it, so a reload opens where the save was. The Travel map lists the square for everyone (pin 'square').
- Nothing becomes unbuyable: square.test.ts proves every catalog thing (catalogTypes, seedsForSale, catalogBlocks, styles inCatalog, priced hats, gear, packs = the SAME lists the catalog panel draws) is sold by exactly one stall at the catalog price; with SHOP_PACKS_ONLY false the menu Shop still lists everything too.
- Stall soft cap: SQUARE_DAY_CAP 20 counted from the ledger, but SQUARE_DAY_CAP_ENABLED false (owner 3 Dec "no limits on buying"): nothing is capped today. Fixed lists 1..8 (SQUARE_FIXED_MAX) hold (stallsCs3.test.ts).
- Dev scripts (e2e/tools/*.mjs) that open a FRESH 3D save and expect the tavern first must add &square=0 (or walk back through the arch).
PACKS-ONLY READINESS: what each menu Shop tab moves to when the owner flips SHOP_PACKS_ONLY:
| Shop tab (catalogPanel.ts) | Sold at (stall, seller) |
|---|---|
| Home (home_furniture, suite_furniture, farm_furniture) | Plank & Peg (Odo), except pieces named by Hook & Kettle (Morwen, 8), The Tinker's Rack (Ned, 8), Bolt & Bobbin (Hessa, 6), The Odd Shelf (Pim: claw cabinet) |
| Tavern (shop_furniture) | Hoop & Stave (Marthe: the 11 working pieces: bar, taps, barrel, keg rack, stove, prep table ...) + Plank & Peg (tables, seats, decor) + the named pieces above |
| Decor (floor and wall styles) | Chip & Chisel (Dunn) |
| Blocks | Chip & Chisel (Dunn) |
| Seeds | The Seed Barrow (Wenna) |
| Hats | The Loose Thread (Sela) |
| Packs | The Parcel Counter (Tilly) AND the shrunken Shop (stays) |
| (not a Shop tab) health potion | The Square Anvil (Bram), plus Open the forge |
The Odd Shelf also shows 6 goods of the other stalls a week (a spotlight; they stay at their home stall). Still open before the flip: CQ1 re-order from Build mode (owner), CQ5 tester pass + the owner's own 10 minutes, the Find it / .stall-from / .pieces-more CSS (artist). The guide's spend_gems step needs no change (the coin pill opens Packs).

## 5. RULES, DATA, SAVE, API, TESTS, SLICES
### 5.1 Data (shared/data)
- stalls.json: `[{ id, sign, seller: { name, role, look }, cell: { c, r, facing }, sells: [{ kind: 'seeds' | 'furniture' | 'blocks' | 'styles' | 'hats' | 'gear' | 'packs', categories?: string[], ids?: string[] }], opens?: 'forge' | 'packs', slice: number }]`
- squareLines.json: `{ [stallId]: [{ text, when?: 'always' | 'craving' | 'tap_low' | 'renown' | 'first_visit' | 'price_moved' }] }` (placeholders {name} filled by a pure function).
- square.json: the room (w, h, items, wall items, benches, well, board, arch, hotel door), local decor types (no catalog, no Book, no appeal).
- Seller roles: 8 role outfits in three/people/roles3d.ts (existing clothing ids only in slice 1).

### 5.2 Pure rules (shared/src/square.ts + square.test.ts; no Date.now, no Math.random: week/day index and state passed in)
```ts
stallOfItem(kind, id): StallId | null            // the ONE stall that sells a thing
stallStock(stallId, state): StallRow[]           // { kind, id, name, price, rank, owned?, canAfford }
frontTable(stallId, weekIndex): string[]         // 6 ids, seeded rotation, every item returns within the cycle
oddShelf(weekIndex): string[]                    // 6 ids taken from other stalls' stock
sellerLine(stallId, ctx, dayIndex): string       // ctx = { cravings, tapLow, renownRank, firstVisit, priceMoved }
squareFolk(dayIndex): TownsfolkId[]              // who browses today (looks only)
squareView(state, at): SquareView                // everything the client draws
```
Buying uses the EXISTING rules and ledger reasons (catalog, seeds, hat, style, pack, gear), so quests, the Book, xp and every balance gate keep counting exactly as today. The ledger note gets " at <stallId>".

### 5.3 SAVE impact
- Slices CS1-CS5: NONE. The square is data, the rotation is derived from the clock, nothing about the square is stored. "First visit" is a pref or derived from the ledger note.
- Later, only if wanted: Midwinter stamps use the festival frame's own save field (3.11); player stalls live on the server (EC9).

### 5.4 GameAPI
- CS1: `getSquare(): Promise<SquareView>` (read-only) + `enterSquare()` / `leaveSquare()` if the place needs the same bookkeeping as the lobby (follow three/hotel; no state change). Buys = buySeeds, buyCatalog, buyBlocks, buyStyle, buyHat, buyGear, openPack as today.
- CS4 (prepares the server, P5): one wrapper `buyAtStall(stallId, kind, id, qty)` that refuses a thing the stall does not sell, then calls the same rule. The old calls stay for the tavern / crypt door flows.
- Config (shared/src/config/square.ts): CASTLE_SQUARE_ENABLED false, SHOP_PACKS_ONLY false, SQUARE_FRONT_TABLE 6, SQUARE_FOLK_MAX 6, SQUARE_DRAW_CALL_MAX 120.

### 5.5 Tests
- every inCatalog thing maps to exactly one stall; each stall's stock is non-empty; prices equal catalogPrice / blockPrice / stylePrice / seedPrice / hatCatalogPrice (no stall price table).
- frontTable: 6 distinct ids of that stall, deterministic per week, every item appears within one cycle, same for two different players.
- no-pressure gates: stalls.json and squareLines.json contain no stock, limit, expiry, discount or countdown fields; lines pass the banned-word list; squareView carries no end time.
- money gate: no ledger entry with a square note carries positive gems or gold (the square is a sink only); balance.test and balanceFaucets.test stay green untouched.
- SHOP_PACKS_ONLY: with the flag on the Shop view lists packs only and Find it resolves every catalog name to a stall.
- sellerLine: the craving line names this week's craved item and its crop; falls back to an 'always' line.
- three: squareScene builds under SQUARE_DRAW_CALL_MAX (headless ?stats script, like e2e/tools/realmshot.mjs).

### 5.6 SLICES (ids CS*; each shippable, each passes `npm run check`; flags default OFF until the owner has seen it)
- CS1 THE SQUARE + 2 STALLS: square.json room, outdoor light, castle backdrop, well, benches, south arch; The Seed Barrow + Plank & Peg with sellers, signs, stall panel (front table = first 6, no rotation yet), 6 covered stalls; Travel pin; shared/src/square.ts stallOfItem / stallStock + tests; getSquare. Flag CASTLE_SQUARE_ENABLED (URL ?square=1). The catalog stays complete. M. shared+three+art. No SAVE. Q no.
- CS2 SQUARE LIFE + THE HOTEL DOOR: seller lines (data, craving / tap-low / renown aware), 4-6 browsing townsfolk, weekly front table with "next week", notice board (cravings, commissions, house rules), Grand Hotel door on the square <-> lobby front door. S-M. shared+three. Q CQ2, CQ3.
- CS3 THE OTHER STOCK STALLS: Hoop & Stave, Chip & Chisel, The Loose Thread, The Square Anvil (Forge panel + run shelf), The Parcel Counter (pack flow). Art sheet + critic first. M. shared+three+art. Q no.
- CS4 SHOP SHRINK: SHOP_PACKS_ONLY: Shop = Packs + Find it; guide first-buy step goes through the square; Build list link (+ re-order if CQ1 = yes); buyAtStall. Turned on by default only after a tester pass and the owner's own 10 minutes. S-M. shared+three. Q CQ1, CQ5.
- CS5 THE ODD SHELF: weekly shelf of 6, hosts the peddler (3.33) and the claw cabinet. S. shared+three. Q117 (peddler prices only).
- CS6 PRICE LINE: the Basic Seeds Pack price line on its card and Wenna's line (display now, live numbers with EC8). S. shared+three. After EC8 for the moving price.
- CS7 SQUARE EVENTS: festival dressing hooks + Midwinter Lights look (3.11). M. three+art. Q41. DONE 4 Dec (4.2 last bullet; data squareFestivals.json).
- CS8 LATER: TRADERS' ROW = player stalls (EC9, after EC1 + EC7). L. server+shared+three.
Order: CS1 -> CS2 -> CS3 -> CS4 -> CS5; CS6 with EC8; CS7 with 3.11; CS8 in wave 5.
Scope rule (Q86): the square is ONE new system and it REPLACES the catalog list rather than adding a verb; it serves the tavern (supplies, cravings) and showing off (the hub). CS1-CS4 are one month's slot.
Risks: (1) buying a chair mid-build now needs a trip: see CQ1; (2) phone cost of an outdoor scene with 14 dolls: measured per slice, covered stalls are the fallback; (3) the guide's first buy: only rewired in CS4, behind the flag.

## 6. OWNER QUESTIONS (max 5; advice first)
CQ1. NL: Mag je in de bouwmodus een stuk dat je al eens bij een kraam kocht opnieuw bestellen ("de timmerman bezorgt"), zodat je niet voor elke stoel naar het plein hoeft? EN: Re-order pieces you bought before from Build mode? ADVIES: JA. Nieuwe dingen ontdek en koop je op het plein, herhalingen bestel je thuis; anders wordt bouwen op de telefoon traag.
CQ2. NL: Het plein is een kleine vaste buitenplek (ongeveer 22 x 14 vakjes), niemand bouwt er, en de voordeur van het Grand Hotel staat aan het plein? EN: Small fixed square, not buildable, the Grand Hotel door on it? ADVIES: JA.
CQ3. NL: Elke kraam legt per week 6 dingen vooraan (voor iedereen gelijk, je ziet ook volgende week), maar ALLES blijft altijd te koop voor de gewone prijs; geen korting, geen voorraad, geen klok? EN: Weekly spotlight only, everything always for sale at the normal price? ADVIES: JA.
CQ4. NL: Mogen kramen later ook nieuwe gewone spullen verkopen (stof bij de wever, een paar grondstoffen), of alleen wat nu in de catalogus staat? EN: New plain goods at stalls later? ADVIES: LATER, per ding via de simulatie; eerst alleen wat nu al te koop is, want gekochte grondstoffen kunnen het maken en verzamelen overslaan.
CQ5. NL: De winkel in het menu gaat pas voor iedereen naar "alleen packs" nadat een tester het plein gespeeld heeft en jij er zelf 10 minuten rondgelopen hebt? EN: Shop shrink default only after a tester pass and your own 10 minutes? ADVIES: JA (tot dan blijft de catalogus bereikbaar).
Working names (Castle Square, the 8 stall and seller names): the owner may rename any of them at any time; ids never change.
