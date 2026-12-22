# ARCHIVE, HISTORY ONLY: CLAUDE.md until 22 Dec 2026
Not rules any more: CLAUDE.md in the repo root wins. Useful for numbers, flows and the 2D game. The text below the line is word for word the old file.

---

## PC handoff · 21 December 2026

The active player-facing game is the Three.js 3D game (`client/src/three`, served at `/`). The last published client is `4d003d1a` (`8548991ed65effe6`), server `81a021ac`, SAVE 69. The active area is the tavern; keep its Goal running until the roadmap and playable checks show it is complete. Fishing, mining, crypt, blocks, items and clothing follow in that order. The integrated local meal fix passes touch and desktop, including the board's centre, top and handle. Early pillar gates are locally 10/20/30/40 renown; mine also needs level 3. Full checks and a real-browser unlock route are pending; nothing is live.

At startup, read `AGENTS.md`, `docs/team/STUDIO.md` (“Resume here”), `docs/STATUS.md`, the top of `docs/NEWS.md`, and the active tavern section in `docs/ROADMAP.md`. Check the live Goal and Git refs before editing. The Game vault is `%USERPROFILE%\VST-Studio\Obsidian\Game`; read `START.md`, `Team.md`, then `Overdracht.md`, and use `Werkbank.base` for the source and proof route. Validate links/search with `node tools/out/check-game.cjs` and `node tools/out/game-search-test.cjs`. Keep local, published and live evidence distinct. The longer brief below contains historical entries; follow current status and dated owner decisions where older snapshots differ.

PROJECT BRIEF (short form)
PC 18:00 (owner 3 Dec): start with docs/team/PC-HANDOVER-3DEC.md (auto deploy secrets, deploy, real-phone look, deeper research).
PINNED (owner 3 Dec, PC TODO, keep on top until done): AUTO DEPLOY to pocketbarrel.com is PREPARED (.github/workflows/deploy-pocketbarrel.yml) but inert: the owner adds 3 GitHub secrets on the PC (docs/OPS.md AUTO DEPLOY, 5 min). Until then pocketbarrel.com lags main: deploy from the PC with tools/deploy.sh. Remove this line when the first workflow run is green.
CLOUD SESSIONS (claude.ai/code, phone): read docs/team/CLOUD-START.md first: work on a cloud/ branch, never push to main, never deploy.

OWNER DECISION 29 Nov 2026: THE GAME GOES 3D (Three.js; docs/PLAN-3D.md). The 2D game is frozen; the 3D game replaces it completely when finished. Sections 1, 2, 4, 5, 7, 8 and 12 below describe the LIVE 2D game; for 3D work docs/PLAN-3D.md wins. The shared/ rules architecture (section 3) stays.

OWNER DECISIONS 30 Nov 2026 (newest, win over older lines): the game combines Travellers Rest, Growtopia, Pixel Worlds, Cubic Castles and Habbo (patterns only, original art; docs/ROADMAP.md COMBO ROADMAP). Characters simple, blocky, rounded edges. Moving is separate from acting (joystick / WASD, docs/PLAN-CONTROLS-MOBS.md). Basic block seeds multiply; a block-seed harvest pays no gems, but a block BROKEN in a room rolls gems (LR1, owner 9 Dec, below). The livelier tavern (K1) is built; for what is next read the top of docs/STATUS.md and docs/FIXLIST.md (owner 10 Dec: the first hour first). Player-driven economy: ALL items tradeable, pack contents too, once the server owns items; real money never buys gems or packs. The basic seeds pack price adjusts to the economy, the same for everyone.

OWNER DECISIONS 7 Dec 2026 (docs/OWNER-DECISIONS.md L18-L19): EVERYTHING IS AN ITEM, clothes included (docs/PLAN-EVERYTHING-ITEM.md, approved; built so far: clothes and hats as counted items, SAVE 55, new clothing slots and sets; open: gear, scrolls, salvage, wardrobe panel); rare things must LOOK rare; one or two legendary blocks (built 9 Dec: Hearthstar, Moonwell).

OWNER DECISIONS 3 Dec 2026 (docs/OWNER-DECISIONS.md L8-L12, details docs/BRIEF.md 9): NO MULTI-BLOCK TOOLS (tools hit ONE block, better tools need fewer hits; SWEEP_ENABLED and HOE_ENABLED false, wide hoe retired); EVENT TICKETS are a plain bag item (no wallet, no visible earn cap; limit = event shop stock + price + hidden kill switch + gate test); buying moves to the CASTLE SQUARE with NPC stalls (docs/PLAN-CASTLE-SQUARE.md; LIVE 3 Dec late for every save, ?square=0 turns it off; it grows into a big town map, ROADMAP L2b, OWNER-DECISIONS L13); Quill update letters never arrive before their date; house cheer, packed house, aisle check, Book counts and the tavern calendar exist (NOTES).

Fixed decisions. Do not change them unless I say so. Short form; the full text of each section
(every number, flow, data shape) is docs/BRIEF.md, same numbers: read it before working on a topic.

1. WHAT WE ARE BUILDING
A browser game. Parts:
- Hotel: top-down pixel-art rooms in the style of Travellers Rest (slight front angle: you see the
  top and front of things). Walk as an avatar, chat in bubbles, build per cell (32 px build grid;
  wall items stay free along the back wall).
- Dungeon: random, real-time, clicking fast is the game. Chests give loot; enemies are the danger.
- Tavern (the shop room, step 9t; S1: nobody buys loot at a stall any more; T1: a real bar and kitchen): guests sit, order drinks and dishes from your menu, you
  serve them (their coins come in by themselves). The bar carries a REGISTER and TAP STANDS (drinks are poured from taps); a staff-only KITCHEN corner has the stove and prep tables. Brewing barrel (crops -> mugs, loaded on taps) and stove (crops -> dishes). Gold comes from guests and dungeon run
  gold and buys furniture in the catalog (18 Nov: the TRADER is gone, nothing is sold for gold). Items are for USE: cook, brew, craft, build, plant.
- Farm (10b): grow crops in real time. The tavern kitchen (K1): a stove cooks them into food that heals or buffs.
- Mine (10c): click-to-mine trips for ore; ore -> bars at the forge -> weapons, armor, tools.
- Lakeside (10d): chop trees for wood, fish in the pond.
The loop: dungeon (loot) -> tavern (gold) -> furniture; farm (food) -> stronger runs; mine (ore) ->
better gear -> deeper runs. Every player starts with two small basic rooms (hotel room, shop).
Name: PocketBarrel (renamed from the working title Pixel Hotel, 17 Nov; ids, save keys and repo name keep the old name).
Original names, art and assets only. Never copy Habbo, Travellers Rest or any other game.

2. STACK (do not change)
- TypeScript everywhere. npm workspaces: client/, server/, shared/.
- client: Vite + PixiJS (current stable) for the game view, plain HTML/CSS overlay for the UI.
  server (step 10): Node.js + ws + better-sqlite3 + bcryptjs.
- Tests: Vitest; every pure rule in shared/ gets tests. Free and open-source libraries only.
- Browser first, desktop and phone (touch-usable UI, no desktop-only APIs); a Windows app later.
  Saves go through one small storage interface.

3. ARCHITECTURE RULE
- All game rules live in shared/ as pure functions on plain data. No rendering, no network, no
  Date.now or Math.random inside rules: time and rng are passed in.
- The client talks only to the GameAPI interface (shared/api.ts). Until step 10: LocalGameAPI
  (shared rules in the browser, saves to localStorage). Step 10 adds RemoteGameAPI; the server is
  authoritative, the client only sends requests.
- Rendering code (client/src/render) never contains game rules.
- ONLINE STAGING (owner OK 17 Nov, docs/PLAN-ONLINE.md): solo play stays client-side (LocalGameAPI) until P5; the server holds accounts, cloud saves, live presence and visits. ONLINE IS LIVE (owner 7 Dec late, wins over "flags default off"): the pocketbarrel.com build has cloud save + online (tools/deploy.sh sets VITE_CLOUD_SAVE=1 + VITE_SERVER_URL; VITE_ONLINE=0 = client kill switch; the repo default and GitHub Pages stay solo). A signed-in ACCOUNT with a public name is ALWAYS shared in the castle square and the Grand Hotel entrance (no toggle) and, while the server has PB_PARK, the town park (NOTES L2e TOWN PARK S2 ONLINE); player rooms are visited by public name and lockable (door Open / Closed); tavern and the rest not online; not signed in = solo exactly as before, one Menu tile 'Go online'; guests stay off; chat only while the server has PB_CHAT on (NOTES ONLINE LIVE). WATCH (owner L20, server flag PB_WATCH): no account / a guest / no public name may SEE the others in the square and the Grand Hotel entrance read-only (no names, no chat, invisible, sends nothing, no card; own caps), one in-place 'Pick a name so others can see you' once per device (NOTES L20 WATCH). NEWCOMERS VISIBLE (owner 17 Dec, wins over 'invisible'; server flag PB_NEWCOMERS on top of PB_WATCH, default off): such a watcher also sends its look and is SEEN in those places (park too) as a nameless figure labelled 'Newcomer' that walks and sits; still no name, no chat, no card, no gifts, not in the doors list, own caps apart from account players (NOTES NEWCOMERS VISIBLE).

4. WORLD AND SCREEN MATH
- World coordinates are pixels, x right, y down, 1 world px = 1 art px. No isometric math.
- Zoom 0.5 to 4 (pinch, wheel), eases 0.15 s to whole device px; screenToWorld(p) = p / zoom + camera. CAM-LOCK v2: in play mode (not build, not dungeon) the camera is ALWAYS on the avatar, no edge clamp, a drag never pans; only LOOK AROUND (More menu, st.lookAround) pans. 3D FREE LOOK INDOORS (owner 4 Dec, wins over CAM-LOCK in 3D rooms): TWO FINGERS pan by their midpoint (with pinch zoom and twist), PC middle drag or SHIFT + left drag; clamped to the room + 2 units; it eases back onto the avatar (0.25 s) on an action (tap, walk, sit, serve, pour, punch), the avatar walking 0.5 units, 4 s without a pan, or a compass tap; a guide peek of a NEW target overrides it (client/src/three/core/freeLook.ts). FIRST VIEW centres the furniture in the free area until the first walk; GUIDE PEEK shows an off-screen guide target while standing still (shared/src/cameraFollow.ts, guideTrail.ts).
- Camera intro on room open: overview, wait 0.6 s, zoom in over 0.8 s to the zoom nearest 3 device px per art px; any tap, drag, pinch or wheel skips it. (full: docs/BRIEF.md MOVED-CAMERA)
- BUILD GRID (BG1): rooms are cell maps of BUILD_CELL = 32 px (config); the nav grid is the build
  grid (the dungeon keeps its own). Faint while placing or painting (Settings toggle).
- Pixel-perfect: no texture smoothing, sprites at whole world pixels.

5. ROOMS
- Room { id (integer), kind: 'hotel'|'shop'|'farm'|'lakeside'|'kitchen'|'cellar', level, shape, w, h, floorStyle,
  wallStyle }. The floor is a union of rectangles from shared/data/roomShapes.json (shape + level
  1..3; each level contains the previous one; data in whole CELLS). Shapes: square / square_shop, long,
  l_shape, plus, wide_hall. The player picks one for the hotel at the start; the TAVERN is ONE fixed shape (square_shop plus its kitchen annex, owner 18 Nov), nobody picks it.
- Walls: up-facing floor edges get the back wall band (2 cells = 64 px), other edges a 16 px border; Door = 2-cell opening, DOOR ZONE (2 x 2 cells) stays free.
- Floors and walls are unlockable styles (styles.json, price baseValue * 3, rooms start 'bare', unlocked forever, floors painted per cell via Room.floorCells, walls per room). (full: docs/BRIEF.md MOVED-WALLS-STYLES)
- New player: an empty level 1 hotel room + a level 1 TAVERN (internal kind 'shop') with bar, register, tap stand (7 root ale loaded), square table (2 x 1) with 3 stools, brewing barrel, one stove; roasted turnip on the menu. (full: docs/BRIEF.md MOVED-NEWPLAYER)
- THE BAR IS MODULAR (SAVE 42, shared/src/modularBar.ts): 'bar' = ONE-cell surface pieces that autotile; every piece is served from behind (staff spot reachable from the door); register and taps sit on any piece; the LAST piece never goes (canRemoveBarPiece); start bar = 6 pieces (3 on the long shape). (full: docs/BRIEF.md MOVED-MODULARBAR)
- KITCHEN APART (SAVE 56, owner option 2, PLAN-KITCHEN-15DEC; room.ts roomApart, roomShapes.json `apart`): the square tavern has a BREWHOUSE and a KITCHEN as back rooms behind a low wall row (2 gates + the serving pass), the hall below with a free bar; suite and cellar doors in the WEST wall; old taverns choose 'Rearrange for me / Keep mine' (tavernLayout.ts, nothing lost). Other tavern shapes: THE KITCHEN IS AN OPEN ANNEX ABOVE the tavern (SAVE 39/40/42; room.ts roomAnnex, roomShapes.json `kitchen`): same room, no wall, no door, fixed stone floor kitchen_tiles, staff only for guests, you build and walk in it; the prep bonus needs the annex. The CELLAR is a separate room (player level 2, 300 gold; keg racks 2/3/3; RESERVE tier only at cellar level 2+). (full: docs/BRIEF.md MOVED-KITCHENANNEX)
- KITCHEN ZONE (T1): the annex rectangle per tavern shape and level, outside the main floor, staff only (npcGrid, tavernSeats), shown as a faint tint while placing. (full: docs/BRIEF.md MOVED-KITCHENZONE)
- Room upgrade (gold): next level of the shape; items stay; items in the new door zone go back
  to the inventory.
- BLOCKS (BG5, ST1): Room.blocks = a STACK of 1 to BLOCK_STACK_MAX (3) blocks per cell, bottom first; a block goes on top, a punch breaks only the TOP block, a plant needs a single bottom block. Never on the door zone, off the floor, on furniture or plants, or under a standing avatar; a block that shuts the door off from the middle or the staff spot is refused. Guests treat a stack as a wall; the PLAYER walks stacks as heights (step of at most 1, stairs shape). Hotel, shop and farm only. LR1 BREAK TABLE (owner 9 Dec, config BLOCK_DROPS): a room break rolls block back / seed / gems each on its own, nothing or gems most often, never a guarantee (common 14 / 11 / 6% x 1 gem, rare 14 / 8 / 8% x 2-4, ultra rare 7 / 6 / 10% x 6-10, legendary 0 / 10 / 33% x 20-30); the realm keeps its old table (REALM_BLOCK_DROPS, no gems). PICK UP: in build mode a tap on a common or rare block puts it back in the bag whole (no reward); PRECIOUS blocks (ultra rare, legendary) have no pick-up, ask once before placing, and break only by a long press (PRECIOUS_HOLD_MS); a precious block placed before 10 Dec 2026 and never hit keeps its pick-up. (full: docs/BRIEF.md MOVED-BLOCKS)
- THE BLOCK REALM (B1, SAVE 52, shared/src/realm, docs/PLAN-REALM-B1.md): GameState.realm = a seeded 3D land; blocks anywhere up to y 24 next to a solid block, y 0 / bedrock / lava never break, terrain pays NO gems, REALM_PLANT_CAP 120; GameAPI getRealm / enterRealm / leaveRealm / realm*; 3D in client/src/three/realm/realm3d.ts. (full: docs/BRIEF.md MOVED-REALM)
- ROOM DROPS (SAVE 46, shared/src/roomDrops.ts): a broken block or harvested plant POPS items on the floor (Room.drops); they fly into the bag after DROP_PICKUP_DELAY_MS; own drops wait DROP_OWNER_DELAY_MS 3 s; DROP_LIFE_MS 120 s then back to the maker's bag; ROOM_DROP_CAP 40; kill switch ROOM_DROPS_ENABLED. (full: docs/BRIEF.md MOVED-ROOMDROPS)

6. MOVEMENT
- Tap the floor: walk there. Tap an item with seats: walk to its nearest reachable free side and
  sit or lie. A blocked target = the nearest free cell; nothing reachable = do nothing.
- Navigation: the nav grid is the build grid (NAV_CELL = BUILD_CELL 32 px); a cell with furniture
  on it is blocked, no avatar radius (a 1-cell gap is walkable). A* with 8 directions, no corner
  cutting, then smoothed to straight lines. Paths are lists of world points from shared/.
- Speed 128 px/s in rooms. Avatars never block each other (tavern guests keep a small gap and do not walk into each other, shared/src/guestSpacing.ts, 13 Dec). Facing = dominant movement axis.

7. FURNITURE
- Types: docs/BRIEF.md 7, shared/src/types.ts. (x, y) = anchor, bottom centre of the footprint. FLOOR items are whole cells (w, d multiples of 32), valid on floor cells, no overlap with blockers, not on the door zone, the door still reaches the middle. onSurface items sit on a surface piece (bar, prep table); freeOnSurface decor sits at any point (4 px snap). WALL items are free along the back wall band (64 px, 4 px snap), never over a doorway or another wall item. (full: docs/BRIEF.md MOVED-FURNITURE)
- Draw order: floor, rugs, back wall, then ONE list of items and avatars sorted by y, x, uid; an
  item on a surface right after the item under it.
- Rotation cycles the type's facings; left = right mirrored. Placeholder art = boxes.
- RANKS: everything has one of common, rare, ultra_rare, legendary, with a colour (RANK_COLORS)
  on the slot border and name; ultra_rare and legendary drops sparkle.
- Catalog price = baseValue * 3. inCatalog = false items come from the dungeon or crafting only.
  An item can only be placed in a room that matches its placeIn.

8. AVATARS
- Layers (U1): body, shoes, legs, torso, outer, hair, face, hat, held item; head layers are one picture per facing placed by avatarRig.json offsets; recolour via ramps.json key colours. (full: docs/BRIEF.md (already there))
- Proportions: cosy three-head figure on a 32x64 canvas, feet bottom centre, about 54 px tall, nothing above 64; down, up, right drawn, left mirrored; walk = 4 frames, sit = 1 per facing. (full: docs/BRIEF.md (already there))
- Look: medieval (docs/ART-STYLE.md), Endesga 32 only, 1 px dark warm outline added by code, light top-left; the box avatar (avatarParts.ts) is the FALLBACK until the new avatar is signed off. (full: docs/BRIEF.md (already there))
- Clothing is data (clothing.json); an id never changes; NPCs use the same body and layers, roles in npcRoles.json. WARDROBE (EI-R1, SAVE 55, shared/src/wardrobe.ts): every piece but hair is a counted ITEM in Player.wardrobe (copies per id, the worn one included; spares = count - 1), every gain or loss through the ledger (addClothing / removeClothing); a top, bottoms, hat or outer is worn only with a copy; an empty top or bottoms = the bound linen UNDERCLOTHES (never naked); hair stays look data (free styles always). (full: docs/BRIEF.md MOVED-AV-CLOTHING)
- 3D NO HAIR, NO BROWS (owner 3 Dec late, ROADMAP L11): 3D characters draw no hair and no eyebrows; hair ids and colours stay in looks, saves and role data but draw nothing; the maker has no Hair tab; hats sit on the bare head.
- Character creation once at a new game: look pickers, display name max 16 (letters, digits, spaces), no tavern-name question (innName = "<Name>'s Tavern"), say "tavern" never "inn"; then hotel shape, then the intro. (full: docs/BRIEF.md MOVED-AV-CREATE)

9. ECONOMY (all numbers in shared/config.ts)
- MONEY RULE (ECON-1, SAVE 45): GEMS = everyday money (shown as "coins" in 3D; ids and fields stay `gems`); GOLD = rare trade money, bought only (1 gold = 50 gems), OFF (GOLD_BUY_ENABLED false) until the server owns the wallet; wins over every "gold" below. (full: docs/BRIEF.md MOVED-MONEYRULE)
- Everything has a baseValue. New player (createNewPlayer): level
  1, 100 gems, bare styles, 4 wood and 2 cloth (plus 2 turnip and 1 potato for the first brew, ledger reason start), one wardrobe copy of each of the 13 start clothes (every free top and bottoms + the tunic, STARTER_WARDROBE, same entry), no furniture in the inventory.
- TAVERN (9t, S1): NO PRICE SETTING (owner 13 Dec, L21): every drink and dish sells at its default price (baseValue), nothing sets a price; the menu choice is only on / off. The shop room is the tavern; guests (alone, pairs, groups of 3, every 45 s * 100 / (100 + appeal), never more than seats) order from the MENU (drinks need a tap with a mug, dishes a plate in the serving hatch), you tap the guest and the avatar carries the order; coins and mugs are collected AUTOMATICALLY; unserved after 90 s = unhappy (CR7: never before the player has served 3, firstGuests.ts; a NEW player starts inside the tavern, squareStart.ts); brewing barrel for drinks, stove for dishes; away: at most 3 seated orders, offline catch-up looks back 8 h. BAR_GUESTS_ENABLED false. (full: docs/BRIEF.md MOVED-TAVERN-GUESTS)
- THE BAR AND THE TAPS (T1, G2, COD-1): register and TAP STANDS (TAP_SLOTS 2, TAP_CAP 12) stand on the bar; SERVING = walk to the taps, PRESS AND HOLD anywhere (POUR_FULL_MS 1000, perfect window 0.85 to 1.15 = tip POUR_TIP_RATE 10%), ONE pour = ONE mug on the TRAY (TRAY_MAX 3), tap the guest or its chip in the ORDERS STRIP to carry exactly one mug (TRIAL BEHIND FLAG, owner 4 Dec: ONE-TAP CARRY, ?autocarry=1 or Settings 'One-tap carry', default off: the mug just poured for the guest you tapped is carried at once by the same carry action, only while no further pour is queued; client only); empty tap = 'Tap is empty', the order stays open; food stash STASH_SLOTS 4 x STASH_CAP 6 (SAVE 44). (full: docs/BRIEF.md MOVED-TAVERN-TAPS)
- KITCHEN EFFECT (T1): a prep table next to a stove, both in the annex, adds +1 dish per batch (PREP_BONUS max +2, fixed at batch start); a stove outside the annex works without it. Kitchen pieces and taps count for appeal (extra copies of a type count half of the one before). (full: docs/BRIEF.md MOVED-KITCHENEFFECT)
- NO SELLING (S1, trader gone 18 Nov): gold sources are ONLY tavern guests and dungeon run gold; crops, seeds, fish, ore, bars, wood, spare clothes stay in the bag until player trading; gold sinks stay (catalog, rooms, potions, keys, fees). (full: docs/BRIEF.md MOVED-NOSELLING)
- GOLD BALANCE (balance.ts, `npm run simulate`): mixed hour about 245 gold (new), 275 (level 3), 375 (level 8); tavern guests about 77%, dungeon about 23% (BALANCE_TARGETS: each source 15% to 85%); new game about 220 gold in 30 min, 460 in the first hour. (full: docs/BRIEF.md MOVED-GOLDBALANCE)
- TAVERN GEM TIP (S3): a guest who did not call out sometimes leaves a gem (chance 5% x TAVERN_GEM_CHANCE_MULT: rare 2.5, ultra rare 5, legendary 10). (full: docs/BRIEF.md MOVED-GEMTIP)
- TAVERN NIGHT (SAVE 48, tavernNight.ts): ring the bell = NIGHT_MS 6 min of x2 guest arrivals, last minute no new groups, no extra money; rest 20 min. (full: docs/BRIEF.md MOVED-NIGHT)
- RENOWN LADDER (SAVE 49, renown.ts + renown.json): every guest served gives 10 + bonuses; ranks 150 / 600 / 1,500 / 3,500 / 7,000 / 12,000, gifts are inCatalog-false furniture; no gems or gold. (full: docs/BRIEF.md MOVED-RENOWN)
- COMMISSION BOARD (SAVE 50, commissions.ts): from rank 1, 3 requests, Hand in from the BAG pays ceil(value x qty x 1.2) gems + 8 renown per item, at most 3 hand-ins a day, DAY CAP 12 / 25 / 30 gems (OWNER OPEN). (full: docs/BRIEF.md MOVED-COMMISSIONS)
- WEEKLY CRAVINGS (cravings.ts, no save): one craved drink + dish per week (Monday 00:00 UTC); from rank 2 a craved sale pays +15%; 30% of guests want a craved thing first. (full: docs/BRIEF.md MOVED-CRAVINGS)
- TAVERN CLAW (F1, SAVE 51, claw.ts, CLAW_ENABLED): daily visible pile, skill-only tries, 3 free a day then TAVERN TOKENS earned only (cap 20), NEVER gems, gold or money; prizes are 16 cute decor pieces (inCatalog false). (full: docs/BRIEF.md MOVED-CLAW)
- tavernAppeal = min(100, appeal of placed items, decor too (K1 30 Nov: copies of a type count full, half, quarter ...; rounded down) + floor and wall style). It sets the guest rate.
- HOUSE BONUS (K1 slices 1+2; houseBonus.ts, seatComfort.ts): per sale + menu variety (max +3) + seat comfort (+1 / +2), together at most max(1, floor(price / 5)); gold-share gates 85 -> 88%. (full: docs/BRIEF.md MOVED-HOUSEBONUS)
- Guests walk 72 px/s (+-10%), at most GUEST_MAX, talk lines from shared/data/npcLines.json; behind the bar is staff only.
- Gold sinks: catalog, room upgrades (300 / 800; farm 200 / 600), potions, key (10), basic crop seeds (block and rare seeds only drop), fees.
- GEM SINK (BG8, BG9): packs cost gems (config PACKS, packs.json, openPack): Random Blocks 320 (legendary 0.2% a roll = about 1 pack in 100, shown on the card), Block Seeds 240 (5 rolls; id basic_seeds; BLOCK seeds only, owner 9 Dec: food seeds come from the seed stall, chests and splicing), Common Clothes 600, Rare Clothes 1800 (3 rolls); rank first, then item; clothes packs (EI-R1, owner L19) hold no hair and no tunic, odds Common 80 / 20, Rare 70 / 25 / 5; every copy is a wardrobe item (duplicates = spares). GEM INCOME mixed hour about 419 / 497 / 675 gems (new / level 3 / level 8; room breaks at most 6% of the wallet hour, GEMS.harvest 0.25), no source over 50%; closed loops guarded by balance.ts + balance.test.ts (`npm run simulate`). (full: docs/BRIEF.md MOVED-GEMSINK)
- GIFTS (owner L20, server flag PB_GIFTS, DB migration 8): from the player card ONE common thing a day from your own bag (never gems, gold, clothes, tickets, tokens or bound things; no text) goes to the other player's GIFT BOX (never into their room); they Open it (into the bag) or Send it back (back to the giver); they can switch gifts off. The server records each gift with a once-only claim; the save side goes through the ledger ('gift'). Client-owned bags = a cheater can still create one common thing a day (NOTES L20 GIFTS).
- Trading comes later, server-owned only (all items tradeable). Every change to gold, gems or items goes through ONE function (ledger.ts applyChange) and is written to the ledger; room drops: a break has its own entry, items enter the bag in ONE 'pickup' entry per drop. (full: docs/BRIEF.md MOVED-TRADING)

10. DUNGEON
- Real-time, click-driven, same top-down view. One pure function step(run, inputs, dtMs, rng) in
  fixed 100 ms ticks (deterministic; the server runs it later). No turns.
- Tap the floor = walk; tap an enemy = walk next to it and hit (one hit per tap, 350 ms cooldown). Potion Q, food E. FIGHT: ATTACK / F = nearest enemy within ATTACK_AUTO_REACH 56 px, hold repeats; DODGE / Space = roll 48 px over 250 ms, cooldown 800 ms (OWNER OPEN). (full: docs/BRIEF.md MOVED-D-FIGHT)
- Floors: 40x40 blocks of 32 px from an integer seed, Theme v1 Crypt, rooms from dungeonRooms.json templates joined by corridors of at most 5 blocks, a BEAT within 7 blocks of every main-route point, solid props block walking, gates are passable arches (details in BRIEF). (full: docs/BRIEF.md MOVED-D-FLOORS)
  round 1 = 1 floor, 3-4 rooms, slimes only; round 2 (the setting now) = 3 floors, 5-8 rooms, all
  enemies, mimics, the Bone King. Both are implemented. "Rooms" means main rooms (nooks, secrets and vaults do not count).
- Player 30 hp, attack 4-6, 80 px/s. Enemy stats in config ENEMIES; enemies chase within 192 px, wind-up per enemy (slime 900, skeleton and mimic 650, bat 450, Bone King 900 ms, OWNER OPEN), miss if the player is over 48 px away. (full: docs/BRIEF.md MOVED-D-ENEMIES)
- Run bag: 12 slots (materials stack to 10); at the exit Go deeper or Leave (banks the bag); ground drops fly to the avatar within DROP_MAGNET_PX (OB-8). Death loses the bag and half the run gold; wallet gold and xp never. A run costs a 10 gold key (free under 10 gold). Stairs heal 30%. (full: docs/BRIEF.md MOVED-D-RUN)
- Loot tables are data (loot.json); a roll picks a rank first (RANK_WEIGHTS 75 / 20 / 4.5 / 0.5 %), then a drop; each kill gives xp and a 10% drop chance. (full: docs/BRIEF.md MOVED-D-LOOT)
- Levels 1 to 30 (levels.json; up to 12 +3 max hp per level and +1 attack per even level, then +1 hp). XP comes from every loop (xp.json, xp.ts, never lost). SKILL TREE v2 (skills.ts, skills.json): 92 nodes, hub + 7 branches, points derived (38 at most); no node multiplies a gold amount. Crypt furniture and styles are crafted (recipes.json), never in the catalog. (full: docs/BRIEF.md MOVED-D-LEVELS)
- THE BOOK: everything ever found (grey "???" until seen); 25 / 50 / 75 / 100% of a tab gives gold.

10b. FARM
- Farm (kind 'farm', 3 levels, free-form since BG6): SOIL = painted floor cells (food crops only); every other seed goes on a BLOCK cell; PLANTS_ROOM_CAP farm 80, hotel 16, tavern 8. Select a seed and tap a cell in BLOCK_REACH: 3 growth stages in real time (SEED_GROW_MS: common 2 min, rare 20 min, ultra_rare 3 h, legendary 12 h), also while closed. Harvest = PUNCH the full plant, items pop as ROOM DROPS, SEED_YIELD 1 to 4, basic block seeds multiply, block-seed harvests pay no gems.
- SPLICING (BG7): with a seed selected, tap a young plant; 2 seeds in, 1 out by shared/src/spliceRule.ts (pure hash) and the SPECIAL recipes in splice.json; the same seed twice, legendary or noSplice = nothing happens. LR1 (owner 9 Dec): a BLOCK splice harvest gives the new BLOCKS (SEED_YIELD) and its seed only by chance (SPLICE_BLOCK_SEED_CHANCE 0.4), no gems; drink / dish / furniture / clothes splices still give the seed. THE LEGENDARY ROAD: Hearthstar and Moonwell blocks four steps up (cores Sunstone, Starcore, Tidestone; recipes kept out of the general rule, specialOnly), Book Splice tab 'Legendary road' (legendaryRoad.ts); one legendary takes a keen player about 2 days at 4 visits a day, 3 at 2, about 1.5-2 h hands-on (`npm run simulate:legendary`). (full: docs/BRIEF.md MOVED-FARM)
- COOKING (K1) happens in the TAVERN: a STOVE (2 x 1, shop) cooks ONE batch at a time, 1 to STOVE_BATCH_MAX 4 dishes of one recipe (+ prep bonus), real time also while closed (TavernState.cooks), TAP the stove to collect, no burnt food; dishes go to the lunch box (up to 3 into the dungeon) or the menu. (full: docs/BRIEF.md MOVED-COOKING)

10c. MINE
- Mine opens at player level 3. CAVE FLOORS (docs/PLAN-MINE-CAVES.md, MINE_CAVES_ENABLED): each depth = a 40 x 40 floor of open caves with rock/ore nodes and a ladder down; the old dig mine (48 x 64, mineGen.ts, mineBlocks.json) stays in the code; dig 400 ms pickaxe cooldown, mithril needs the steel pickaxe, cave-in hurts 4, 0 hp = carried out and half the ore lost; Deeper to depth 10. (full: docs/BRIEF.md MOVED-MINE)
- Forge: 3 ore -> 1 bar for a fee; bars make swords (copper 5-7, iron 7-9, mithril 9-12), armor (-1 / -2 / -3 damage), steel pickaxe, steel axe, fishing rods (forge.json); each piece replaces the one before. (full: docs/BRIEF.md MOVED-FORGE)

10d. LAKESIDE
- Lakeside (kind 'lakeside', one level, not buildable): organic pond (LAKE_LEVELS), 5-cell pier, 8 trees; woodcutting 5 hits, 400 ms cooldown, 2-3 wood, regrows in 5 min real time. TOWN PARK (L2e S1 + S2 look, TOWN_PARK_ENABLED ON 9 Dec, ?park=0 = off): the lakeside IS the park, same room/rules/save; reached on foot by the castle square's WEST ROAD (open once staged step 'lake' is open), its south gate walks back (shared/src/townPark.ts); townsfolk stroll and sit, ducks swim, the player sits on the benches (look only, client outdoors/parkLife*.ts). (full: docs/BRIEF.md MOVED-LAKE)
- Fishing: tap the water, walk to the nearest cast spot BY PATH, cast, tap while the bobber is UNDER the water (a tap before the dip = 'early'), then THE REEL (hold to push the catch box right); one pure step function (50 ms ticks, shared/src/fishing.ts), catches in fish.json, Player.fishRecords is display only. (full: docs/BRIEF.md MOVED-FISHING)

11. NETWORK (step 10 onward)
- WebSocket, JSON messages { t: string, ... }; HTTP for register, login, catalog; SQLite (lists:
  docs/BRIEF.md 11). The server validates everything (ownership, coordinates, ranges, chat max
  120 characters, 10 messages per second) and sends a full path once; clients animate it.

12. ART
- Every object shows its top and its front. Look: cozy medieval tavern (docs/mood.png never to copy), warm woods, orange candlelight; the crypt is cool and dark. (full: docs/BRIEF.md MOVED-ART-LOOK)
- Palette: Endesga 32; the hex list lives only in shared/palette.ts. Light from the top-left. 1 px
  dark outline. No anti-aliasing. Nearest-neighbour scaling only.
- Sprite sizes: docs/BRIEF.md 12 (avatar 32x64, floor texture 64x64, blocks and icons 32x32), anchor = bottom centre, art is code-drawn boxes or Aseprite PNGs (docs/PLAN-SPRITES.md); ITEM ICONS = data icon { shape, colors } drawn by render/drawIcon.ts. (full: docs/BRIEF.md MOVED-ART-SIZES)
- UI: HTML/CSS over the canvas, local open-license pixel font. Layout, frame style and patterns
  are in docs/UI-REFERENCE.md: read it before any step that adds or changes UI.

13. SAFETY AND PRIVACY
- Accounts: username and password only. No email, real name or birthday (so no password reset by
  email; an admin can set a new one). A signed-in player can DELETE the own account in the game (password again; server data goes, the device save stays). Ages 13 and up: one checkbox, no other age data. GUEST-FIRST (L8, built behind a flag, OFF; docs/PLAN-GUEST-ACCOUNTS.md): a player may start as a nameless guest whose save is kept on the server for that device (13+ line first, OWNER OPEN), no social reach until the upgrade to username + password, a one-time recovery code, removed after 60 days without play.
- Chat: public in the room only, word filter, report button, per-player mute, rate limits; no private messages, no friend requests in v1, rooms can be private. No real-money purchases; the ONE random paid thing is a PACK under the FAIRNESS RULES (gems earned in play only, contents and odds shown before buying, duplicates are spares, no timers or limited offers). Online is open to everyone since 7 Dec (owner: no invite word, no tester gate). (full: docs/BRIEF.md MOVED-SAFETY)

14. WORKING RULES FOR YOU (the AI)
- STAGED DISCOVERY (owner 8 Dec, shared/src/staging.ts unlocked(state), ladder shared/data/staging.json): a NEW save (Player.staged true, optional field, no SAVE bump) shows tavern + square + hotel + online; every other place and side feature opens by tavern renown (+ level) or when already used, one New card at a time; a save without the field keeps everything; ?stage=0 = all open. The 3D guide (guideV2.json) has 9 shown steps (walk, TURN THE VIEW (13 Dec: device words, ticks at about 30 degrees, gives way when a guest waits / away / after 20 s; old runs past the walk skip it), pour, brew, collect the brew, load the tap, cook, decorate, square; the prices step is gone, L21); cut steps carry movedTo. A new place or side feature gets a ladder entry. (full: docs/NOTES.md STAGED DISCOVERY)
- CALM PHONE SCREEN (owner 20 Dec): the phone play screen was too busy; show things only when they matter, one text at a time.
- TEAM AND SHIPPING: at most 4 agents (owner 19 Dec); ship ready green batches bundled (owner 20 Dec).
- TUTORIAL (owner 4 Dec): a batch that changes the first minutes (buttons, first guest, camera, map, tavern or farm start) updates its guide step in the same batch (shared/data/guideV2.json; guide.json is the old 2D guide); never leave the guide pointing at something that moved (ROADMAP F9).
- NEWS: at the start read the top of docs/NEWS.md; at the end of every batch add a 1 to 3 line entry on top (format in the file).
- Do one step at a time. Do not build things from later steps. Keep files small and named by
  purpose. Constants go in shared/config.ts, not in code.
- The order of work is docs/ROADMAP.md. Step prompts are in docs/NEXT-STEPS.md. Details of
  earlier steps are in docs/NOTES.md: read the part you need, not the whole file. After each
  step, tick it in docs/ROADMAP.md.
- If a request conflicts with this brief, tell me and ask. Do not silently change the brief. If I
  paste an error, find the cause first, then fix it. Do not rewrite unrelated code.
- Before coding a step, write a short plan (files and order) in at most 8 lines. Write the tests
  for the rules first or together with them. Before you say a step is done: run the full test
  suite and the type check, then tell me how to run the game and what to try by hand.
- Before writing a system yourself (hit testing, sprite sheets, a ticker, path helpers), check
  whether PixiJS or another library we already use does it. If so, use it and tell me.
- At the end of each step: update CURRENT STATE below (at most 15 lines) and any rule that
  changed (here and in docs/BRIEF.md); put new files, conventions and measurements in
  docs/NOTES.md under the right heading. Keep this file short (about 250 lines is a guideline, not a hard cap: do not cut useful rules to reach it; move long detail verbatim to docs/BRIEF.md).
- Art tools: the Aseprite plugin (owner 15 Nov) AND PixelLab MCP (owner 18 Nov, docs/PLAN-PIXELLAB-ART.md: budget 1000 generations for 18 Nov (owner), then ask; original designs only, never copy Habbo or any game; reference style = art-src/pixellab/refs/couch.png + statue.png); no other art generation unless I ask.
- I work with Claude Code on my phone or PC. Every push to main is deployed by GitHub Pages
  (https://bithus.github.io/PIXEL-HOTEL/). Commit and push at the end of every step.

CURRENT STATE (at most 15 lines; updated by the AI at the end of each step; checked against the code 20 Dec 2026). Newest: top of docs/STATUS.md (live build, flags, open points) and docs/NEWS.md; work list: docs/FIXLIST.md + docs/ROADMAP.md.
- 17 DEC (Codex + team, wins over older lines): the KEEPER'S ISLAND is one game (free building on Your land, docs/PLAN-KEEPERS-ISLAND.md); SOUTH BEACH lies south of the square; the kitchen is OPEN again (no low wall); the guest cap follows the level (skillRules.ts guestBaseForLevel: 2 at level 1 up to 8); calm tavern night (mixed round, night goals, rematch off); SAVE 57 = old-client guard (new ids need a SAVE bump, saveIds.ts). Newest wishes: top of docs/ROADMAP.md.
- THE GAME IS THE 3D ONE (Three.js, client/three.html + client/src/three). The build serves it as index.html (the frozen PixiJS 2D game = team-2d.html); the dev server has 2D at / and 3D at /three.html.
- In it: tavern (taps, kitchen, cellar, regulars, claw), castle square with stalls and town, great hall, Grand Hotel, town park / lakeside fishing, the land (block realm, farming, splicing), mine, crypt (DUNGEON_ROUND 2: 3 floors, boss), wardrobe, trophies, staged discovery.
- ONLINE IS LIVE (step 10 built: server/ = Node + ws + SQLite): accounts, cloud save, presence, room visits, chat, gifts. Live server flags per STATUS 9 and 17 Dec: PB_WS PB_PRESENCE PB_CHAT PB_WATCH PB_GIFTS PB_DOORS PB_PARK PB_NEWCOMERS. Solo rules still run in the browser (LocalGameAPI); there is no RemoteGameAPI.
- CARNIVAL ON since 18 Dec (small version: always open, five booths + prize tent, staged step at renown 650; NOTES L2c); giant crops and new mobs ON. Built but OFF in config: big catch, trade, gold buying, guest accounts, watering / quality, surveyor, land plate trial (?plate=1).
- LIVE 20 Dec = 0ddeab0f (SAVE 68): jewel blocks + plinth, splice tree S1-S5, maps, bigger beach, intro + frog. NEXT bundle round4/20dec (SAVE 69, not live): mine puzzle pocket, Sevenfold + dowsing lantern, stall signs.
- SAVE_VERSION is 69. A NEW block, furniture, seed or tree id needs a bump (old-client guard, shared/src/saveIds.test.ts); the server refuses a lower-version upload over a newer one. History: shared/src/save.ts, docs/BRIEF.md MOVED-STATE-SAVES. A SAVE bump deploys the server first (tools/deploy.sh).
- OPEN (STATUS 9 Dec): contact e-mail (privacy page, Play), Play account + testers, own land S3-S6, owner phone test.
- URL words (?square=0, ?park=0, ?stage=0, ?e2e and the other trial words) work only on the dev server and local hosts since 14 Dec; public hosts keep just ?hour, ?weather, ?quality, ?stats (NOTES URL WORDS).
- The indoor lighting look is approved: keep it. The old 2D state lines: docs/BRIEF.md MOVED-STATE-2D-17NOV.

FILE MAP (one line per folder; file-by-file lists are in docs/NOTES.md)
- Root: npm scripts dev, build, test, typecheck, e2e (Playwright smoke, e2e/), simulate, simulate:dungeon. Vite base stays './'.
- shared/src: all rules (pure), config.ts (re-exports config/*.ts: the constants by topic; tavern numbers stay in config.ts), types.ts, api.ts (GameAPI), spliceRule.ts + seedCategory.ts (general splice rule),
  palette.ts, save.ts (migrations); shared/src/dungeon: run, step, generate (crypt -> layout.ts; mine -> legacyLayout.ts), layout, rooms, themes, pacing, layoutCommon, loot, bank.
- shared/data: JSON data (furniture, materials, styles, roomShapes, clothing, loot, levels, gear,
  forge, recipes, crops, food, fish, npcLines, bookRewards, splice, spliceSeeds, spliceRules).
- client/src/three (THE 3D GAME; main.ts = only wiring): core/ (stage, camera, input, HUD, menu, drawers, boot), game/ (guide, inventory, catalog, lake and block play), room/, build/, blocks/, tavern/,
  hotel/, castle/, square/, outdoors/ (farm, lake, park), realm/ (the land), mine/, crypt/, mobs/, carnival/, people/ + cat/ (characters), charMaker/, models/, fx/ (charm icons), thumbs/, online/,
  audio/, title/, photo/, ui/. Besides: client/src/api and ui (below) serve 3D too; pwa/ (install, service worker); voxel/ (voxel.html prototype).
- client/src (the frozen 2D game): main.ts (only wiring: start() runs the parts in game/ in order), game/ (one part per area:
  core, avatarWalk, roomItems, uiShell, cameraSetup, placing, shopPanels, craftPanels, placeLife, tavernLife,
  hotbarBag, settingsPanels, dungeonMode, roomFlow, blockInput, pointerInput, gameLoop; ctx.ts = shared state
  `st`, late-bound functions `late`, and the types), api/ (localGameAPI.ts = the class; walkApi, roomsApi, catalogApi,
  blocksFarmApi, dungeonApi, lakesideApi, packsApi, progressApi, tavernApi, savesApi = one area each; apiShared.ts;
  storage, prefs), render/ (room, items, avatars, atmosphere), input/ (camera control, intro), ui/ (HTML panels,
  ui.css), build/ (placer), dungeon/, farm/, lakeside/, audio/, debug/, fonts/, assets/.
- tools/: simulate-economy.ts, simulate-dungeon.ts. docs/: BRIEF, NOTES, ROADMAP, NEXT-STEPS,
  UI-REFERENCE. Tests are *.test.ts next to the code. Imports use the .ts extension.

CONVENTIONS EVERY SESSION NEEDS (full text and the reasons: docs/NOTES.md)
- UI LAYOUT: the room fills the screen, UI at the edges, one panel style Lantern Dark (.ui-panel, lantern.css), touch size at least 44 px, never a font-family without var(--font); right edge = one icon column, hotbar bottom-centre, side panels via ui/panelShell.ts, one open at a time; every buy asks first (ui/confirmBuy.ts); a new screen = a button in ui/sideButtons.ts plus a panel. 3D HUD (three.html): HUD OWNER RULES: NO turn buttons (only a small COMPASS, tap = first view), NO stick ring (it shows only under a dragging thumb), NO light button, NO magnifier, minimal right column (corner stack Worlds / Catalog / Build); free camera yaw by two-finger twist, PC right-drag, Z / C; top bar = player chip left, OPEN sign + gem pill + Menu right; ONE Menu popup (core/gameMenu3d.ts); inventory slides UP, chat slides DOWN; hotbar cells 44 px. BAG 10 DEC: the hotbar holds only what the player PUT there (tap in the bag = onto the hotbar + picked; full bar = replaces the picked slot, else the last; a used-up stack leaves its slot; nothing jumps in by itself but the I2c first seed); INSPECT = finger hold 450 ms / right-click = item card (NOTES BAG 10 DEC). Texts at reading pace (shared/src/text.ts readingMs). (full: docs/BRIEF.md MOVED-CONV-UI)
- INPUT: a press is a TAP only if it moved under 8 px and lasted under 300 ms. TAP FORGIVENESS (tapPick.ts): a tap that hits nothing uses the nearest usable thing within 20 px (mouse) / 28 px (finger); a real hit always wins; build mode is exact. MISCLICK-PROOF (interact.ts): overlapping hits go by PRIORITY (urgent first); E / Space uses the nearest usable thing. 3D STICK: 'Move with: Joystick / Tap / Both'; a finger in the left zone only moves; WASD / arrows on PC. TWO THUMBS trial (?controls=thumbs, docs/PLAN-PHONE-CONTROLS-RUNS.md, NOTES TWO THUMBS T2-T8): on touch in runs and the realm a floor tap never walks (a ping), enemies / blocks act at the press in reach, never auto-walk; Settings 'Move with: Thumbs / Tap only' + 'Left-handed'. PUNCH TOGGLE (OB-4) REMOVED in 3D (owner 17 Dec): what is in the hand decides; an empty hotbar slot = the fist (taps and holds break blocks and harvest), a held tool double-taps in and out, a held seed / block places first (2D keeps its toggle, shared/src/punchMode.ts).
  PLAY MODE: block selected + tap on free cell places it, tap on a block punches it, other taps walk, sit or use; farther than BLOCK_REACH the avatar walks closer. HOLD TO REPEAT: a press on a block, plant, rock or tree keeps hitting at its cooldown (blocks 250 ms, rock and tree 400 ms); not for fishing; two fingers never hit. HOLD TO WALK (OA-1, hold.ts): a press on free floor walks to the pointer and follows it. DUNGEON: hits stay ONE per tap, a hold or drag steers the walk. BUILD MODE (B; furniture only): taps never walk, drag moves an item, tap selects (Rotate, Pick up); PAINT MODE: tap = one cell, drag = rectangle; one finger pans only in build / paint; Escape closes a panel, then placing, then build mode. (full: docs/BRIEF.md MOVED-CONV-INPUT)
- GAME API: the client changes nothing itself; every action goes through GameAPI and the client
  draws what comes back (null = refused). LocalGameAPI also runs the shop clock (stepShop every
  100 ms) and the dungeon run.
- SAVING: LocalGameAPI writes the whole GameState after every change to localStorage as
  { version, savedAt, state }, plus one automatic backup (written only after the game STARTED:
  api.confirmStarted; NOTES SAFE LOAD). When the GameState shape changes: bump SAVE_VERSION (now 62; also for every new block, furniture, seed or tree id) and add MIGRATIONS[old] in shared/src/save.ts, with a test. Device
  settings (sound, lighting, grid) live in prefs, not in the GameState.
- NAVIGATION: shared/src/nav.ts; cells are BUILD_CELL (32 px); a cell is free only if all of it is
  on the floor and no blocker touches it. Use roomBlockers(room, items) for room grids. Guests
  use npcGrid (shared/src/npcNav.ts; staff zone blocked). The dungeon has its own grid
  (16 px cells, no radius). When blockers change, the grid is rebuilt and walkers re-path.
- Camera state is unsnapped and clamped; drawing and hit testing use snapCamera(camera, dpr). In
  main.ts use syncItems (not itemViews.sync alone), so lights and shadows follow.
