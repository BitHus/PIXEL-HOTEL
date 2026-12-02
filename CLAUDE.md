PROJECT BRIEF (short form)
PC 18:00 (owner 3 Dec): start with docs/team/PC-HANDOVER-3DEC.md (auto deploy secrets, deploy, real-phone look, deeper research).
PINNED (owner 3 Dec, PC TODO, keep on top until done): AUTO DEPLOY to pocketbarrel.com is PREPARED (.github/workflows/deploy-pocketbarrel.yml) but inert: the owner adds 3 GitHub secrets on the PC (docs/OPS.md AUTO DEPLOY, 5 min). Until then pocketbarrel.com lags main: deploy from the PC with tools/deploy.sh. Remove this line when the first workflow run is green.
CLOUD SESSIONS (claude.ai/code, phone): read docs/team/CLOUD-START.md first: work on a cloud/ branch, never push to main, never deploy.

OWNER DECISION 29 Nov 2026: THE GAME GOES 3D (Three.js; docs/PLAN-3D.md). The 2D game is frozen; the 3D game replaces it completely when finished. Sections 1, 2, 4, 5, 7, 8 and 12 below describe the LIVE 2D game; for 3D work docs/PLAN-3D.md wins. The shared/ rules architecture (section 3) stays.

OWNER DECISIONS 30 Nov 2026 (newest, win over older lines): the game combines Travellers Rest, Growtopia, Pixel Worlds, Cubic Castles and Habbo (patterns only, original art; docs/ROADMAP.md COMBO ROADMAP). Characters simple, blocky, rounded edges. Moving is separate from acting (joystick / WASD, docs/PLAN-CONTROLS-MOBS.md). Basic block seeds multiply; grown/placed blocks pay no gems (not built). Next big step: the livelier tavern (K1). Player-driven economy: ALL items tradeable, pack contents too, once the server owns items; real money never buys gems or packs. The basic seeds pack price adjusts to the economy, the same for everyone.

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
- ONLINE STAGING (owner OK 17 Nov, docs/PLAN-ONLINE.md): solo play stays client-side (LocalGameAPI) until P5; until then the server (server/) only holds accounts and cloud saves (and later read-only visits), and the cloud client is behind a flag that defaults to off.

4. WORLD AND SCREEN MATH
- World coordinates are pixels, x right, y down, 1 world px = 1 art px. No isometric math.
- screenToWorld(p) = p / zoom + camera, worldToScreen(p) = (p - camera) * zoom. Zoom is free from
  0.5 to 4 (pinch, wheel), smooth during the gesture; after it, it eases (0.15 s) to the nearest
  zoom where zoom * devicePixelRatio is whole (or the overview zoom if closer) and the camera
  snaps to whole device px. The canvas renders at full devicePixelRatio. Overview zoom = the
  largest where the whole room fits (at least 0.5; else the camera follows the avatar). CAM-LOCK (v2, owner 19 Nov, was OA-13 / COD-1): in EVERY room in play mode (not build mode, not the dungeon, which steers by itself) the camera is ALWAYS LOCKED on the avatar: the avatar sits exactly in the middle every frame, and a one-finger drag NEVER pans (it steers the hold-walk or does nothing; there is NO free look by dragging). The only way to pan is the LOOK AROUND toggle (More menu, room-only, session state st.lookAround): while on, a one-finger drag pans (clamped to the room) and no drag walks; walking, a room change or tapping it again turns it off and the camera EASES back over CAMERA_FOLLOW_EASE_MS (never a jump). Build mode keeps panning. The Settings option Camera: Locked / Free look and the pref followCamera are gone (old values are ignored). NO edge clamp while locked (owner 18 Nov): the avatar stays exactly in the middle also at the walls and corners (dark backdrop shows beyond the room). FIRST VIEW (owner 19 Nov, phone): until the first walk the settled view after the intro keeps the room's furniture (bar, table, stove) centred in the FREE area (left of the button column, above the hotbar; shared/src/cameraFollow.ts firstViewCamera, the avatar stays on screen); shared/src/cameraFollow.ts lockTarget/followLock/playCameraLocked. GUIDE PEEK (R16, 19 Nov, owner to confirm): while the avatar STANDS STILL and the first-steps guide has a world target outside the free area, the camera eases just far enough to show it (avatar kept in view when both fit, else the target wins; shared/src/guideTrail.ts guidePeekCamera); the next walk eases back to the lock. Pinch and wheel zoom always work; the shown camera snaps to whole device px.
- Camera intro when a room opens: overview, wait 0.6 s, zoom in over 0.8 s to the settled zoom
  nearest 3 device px per art px, centered on the avatar. Any tap, drag, pinch or wheel skips it.
- BUILD GRID (BG1): rooms are cell maps of BUILD_CELL = 32 px (config); the nav grid is the build
  grid (the dungeon keeps its own). Faint while placing or painting (Settings toggle).
- Pixel-perfect: no texture smoothing, sprites at whole world pixels.

5. ROOMS
- Room { id (integer), kind: 'hotel'|'shop'|'farm'|'lakeside'|'kitchen'|'cellar', level, shape, w, h, floorStyle,
  wallStyle }. The floor is a union of rectangles from shared/data/roomShapes.json (shape + level
  1..3; each level contains the previous one; data in whole CELLS). Shapes: square / square_shop, long,
  l_shape, plus, wide_hall. The player picks one for the hotel at the start; the TAVERN is ONE fixed shape (square_shop plus its kitchen annex, owner 18 Nov), nobody picks it.
- Walls: every up-facing floor edge gets the back wall band (2 cells = 64 px); other outside edges
  a 16 px border. Door: a 2-cell opening under a bottom edge; the DOOR ZONE (2 x 2 cells) stays free.
- Floors and walls are unlockable styles (shared/data/styles.json). Rooms start 'bare'. A bought
  or crafted style is unlocked forever and applied to any own room for free. Price = baseValue * 3.
  Floors are painted per cell (Room.floorCells; one cell or a rectangle); wall styles stay per room.
- New player: an empty level 1 hotel room and a level 1 TAVERN (internal kind 'shop') with the bar (the counter), a REGISTER and a TAP STAND standing on the bar (T1; the 7 root ale of a new game are loaded on the first tap), a square table (2 x 1 cells; the round table is retired, a blocky world) with 3 stools (left, right, front; old saves turn a round table into the square one, same uid), an idle brewing barrel and one stove (K1: you cook there, inside the kitchen annex); the early dish roasted turnip is on the menu.
- THE BAR IS MODULAR (owner 19 Nov, SAVE 42; shared/src/modularBar.ts, furniture 'bar' = ONE-cell SURFACE piece, autotile 'bar'): the bar is built from bar pieces that join their neighbours like walls (barTiles picks the straight, end or corner art; client/src/assets/sprites/furniture/bar_<tile>.png). Every piece is served from behind (its own staff cell: servedFromBehind, behindAllReachable: the staff spot behind EVERY piece must stay reachable from the door), the register and tap stands sit on any piece, bar guests stand in front of any piece. Extra pieces are in the catalog (cheap, 15 gold). Pieces move and pick up freely, but the LAST piece of a tavern never goes (canRemoveBarPiece). The old counter and counter_ext are retired (not in the catalog; migration 41 -> 42 turns them into bar pieces on the same cells, riders, bar guests and bar mess follow). START BAR (shopStart bar..bar_end, TAVERN_START_ITEMS; OB-2 21 Nov: in the annex's BOTTOM row, in line with the back wall; stove and barrel 2+ free cells from the tap stand; new games only): 6 pieces on the square tavern, L, plus and wide hall (the long shape's annex is only 4 cells wide: 3 pieces), register on the FIRST piece (checkout end), the tap stand in the middle, bar stools along the front, the table with a chair on all four sides at least 2 free rows from the bar front.
- THE KITCHEN IS AN ATTACHED ANNEX OF THE TAVERN (owner 18 Nov, replaces the walled ring and the kitchen room; shared/src/kitchen.ts + room.ts roomAnnex, roomShapes.json `kitchen`, SAVE 39, open and bigger in SAVE 40): it is ALWAYS there from the start, part of the tavern's own floor: the tavern floor is a main rectangle plus an annex rectangle ABOVE its top edge, behind the bar and the back wall (KITCHEN ABOVE, owner 19 Nov, SAVE 42: room.ts adds it, Room.annexAbove, the main floor starts annex-h cells lower, the back wall and the cellar door are on the annex's top edge; same room id and map, no loading, no room switch: you just walk in; the annex keeps its height on every level, so an upgrade never moves the main floor). OPEN KITCHEN (owner 18 Nov, late: 'the kitchen is too small, the door is just a picture, skip that'): NO partition wall, NO doorway, NO gate and no door art; the annex is plain tavern floor with a fixed stone floor (style kitchen_tiles, KITCHEN_FLOOR_STYLE, never painted over) that you walk into from the tavern along its whole top edge. It is about 2x the old size (square tavern 7 x 5 / 9 x 6 / 11 x 6 cells, other shapes in roomShapes.json; the annex stays one cell clear of the main door zone). Staff only for guests (npcGrid, tavernSeats); you may build and walk in all of it. The start stove and barrel stand inside, close to the bar and table (COMPACT START: in the square tavern the bar with its register and tap stand, the table with 3 stools, the stove and the barrel all stand within 9 x 7 cells right above the annex, so the opening camera sees them together; spots in roomShapes.json shopStart). Stove, barrels, prep tables, pantry, sink and hatch work anywhere in the tavern, the prep bonus needs the annex (prep table next to a stove, both inside it). There is NO wall ring of blocks any more. Migration 39 -> 40 (SAVE 40) refreshes an old tavern's saved size to the bigger annex (the old annex lies inside the new one, pieces keep their cells; anything off the floor goes to the nearest free cell or the bag). The CELLAR stays a separate room (OA-7, CEL-2..5, docs/PLAN-CELLAR.md): reached by the tavern's back-wall doorway tavern_to_cellar (while it is not built the door explains and offers the build confirm: player level 2, 300 gold); Player.cellarRoomId, 8 x 5 / 10 x 5 / 10 x 7 cells, built from the Room panel or that door at player level 2 for 300 gold (ledger 'build', one free keg rack), upgrades 400 / 900, keg racks per level 2 / 3 / 3 (canPlace; 3 at level 3 keeps the best-kitchen guest share under the cap). RESERVE tier: a third ripening tier (x5 value, tip x1.5; after 720 / 1440 / 2880 / 5760 min by rank) only from a cellar of level 2 or more; level 1 cellars and tavern racks stop at vintage; TASTE_RESERVE_CHANCE 0.1. Tavern appeal counts the cellar's pieces.
- KITCHEN ZONE (T1, now the ANNEX above): per tavern shape and level a cell rectangle (shared/data/roomShapes.json `kitchen`, OUTSIDE the main floor, open to the tavern; levels 2 and 3 grow it). Staff only like behind the bar: guests never walk or sit there (npcGrid, tavernSeats); the owner may build in it. Shown as a faint tint while placing and in the Room panel.
- Room upgrade (gold): next level of the shape; items stay; items in the new door zone go back
  to the inventory.
- BLOCKS (BG5, ST1): Room.blocks = a foreground layer, a STACK of 1 to BLOCK_STACK_MAX (3, config) blocks per cell, bottom first (shared/data/blocks.json, items
  in the bag and hotbar). A block goes on top of the stack (cell problem 'stack_full' at the max); a punch hits and breaks only the TOP block; a plant needs a single
  bottom block ('stacked' otherwise). Never on the door zone, off the floor, on floor furniture, plants, or
  under an avatar standing still. For guests and these refusals a stack is a wall; the PLAYER walks stacks as heights (ST3: a step of at most 1 level; STAIRS shape, STYLE 7 shared/src/stairs.ts: a stair on top = n - 0.5, rises toward its facing 0-3, nothing on top, tap a stair with stairs = turn): a block that would shut the door
  off from the middle or the counter's staff spot is refused. In hotel, shop and farm only (owner).
- THE BLOCK REALM (B1 S2, SAVE 52, docs/PLAN-REALM-B1.md; shared/src/realm): GameState.realm = a seeded 3D land (terrain diff per chunk, plants by host "x,y,z", cracks, drops with a level, spawn). Rooms keep max 3; in the realm blocks go anywhere up to y 24 next to a solid block (placeIn ignored), y 0 / bedrock / lava never break, terrain pays NO gems (REALM_TERRAIN_GEMS 0, gate realmStartYield), breaks and harvests pop realm drops, food seeds need dirt/grass/rich soil, REALM_PLANT_CAP 120. GameAPI getRealm / enterRealm / leaveRealm / realmStand / realmWalk / realmPlace / realmHit / realmPlant / realmDropsStep (client/src/api/realmApi.ts). 3D (S3, NOTES REALM S3): Worlds card "My realm" (top) -> client/src/three/realm/realm3d.ts (own scene + camera, column chunk meshes, stick + Action + Jump, hotbar tool: fist punches, block places on the tapped face, seed plants; Settings Quick break); Worlds again leaves.
- ROOM DROPS (owner 30 Nov, SAVE 46, shared/src/roomDrops.ts, NOTES ROOM DROPS): a broken block or harvested plant POPS its items on the floor (Room.drops, OB-8 drops.ts magnet); they fly into the bag near the avatar after DROP_PICKUP_DELAY_MS (bag full = they stay). Bag Drop button (GameAPI dropItem, stepper, a second ask for ranked or > DROP_CONFIRM_OVER): own drops wait DROP_OWNER_DELAY_MS 3 s. DROP_LIFE_MS 120 s, then back to the maker's bag (never deleted); ROOM_DROP_CAP 40 per room, more merge into the nearest same pile. Kill switch ROOM_DROPS_ENABLED; noDrop item flag (none yet).

6. MOVEMENT
- Tap the floor: walk there. Tap an item with seats: walk to its nearest reachable free side and
  sit or lie. A blocked target = the nearest free cell; nothing reachable = do nothing.
- Navigation: the nav grid is the build grid (NAV_CELL = BUILD_CELL 32 px); a cell with furniture
  on it is blocked, no avatar radius (a 1-cell gap is walkable). A* with 8 directions, no corner
  cutting, then smoothed to straight lines. Paths are lists of world points from shared/.
- Speed 128 px/s in rooms. Avatars never block each other. Facing = dominant movement axis.

7. FURNITURE
- Types: docs/BRIEF.md 7, shared/src/types.ts. (x, y) = the anchor, bottom center of the footprint.
- FLOOR items are whole cells (type w, d multiples of 32); the anchor CELL is the bottom-centre
  cell (even widths: the left of the two centre cells); rotation swaps w and d, keeps the anchor
  cell. Valid if: on floor cells, no overlap with another blocking item (rugs and floor decor
  overlap anything), not on the door zone, the door still reaches the middle. onSurface items sit
  on a cell of a surface item (one level): the bar and the prep table are surfaces; the register, tap stands, mugs and plates sit on them (T1). FS1 (owner 17 Nov): small decor with freeOnSurface (candles, small lamps, statuettes, pots) sits at ANY point on the top of a surface (4 px snap, Shift = none), not per cell; register and tap stands stay per cell. WALL items stay free (OA-10, owner 17 Nov): anywhere on a back wall band, free x AND y (like Habbo), the whole item inside the 64 px band,
  4 px snap (Shift = none), anchor y = the item bottom (stored in item.y; old items sit at the foot). Never over an Inn doorway or another wall item. Side walls: rooms have none (only a 16 px border), so none.
- Draw order: floor, rugs, back wall, then ONE list of items and avatars sorted by y, x, uid; an
  item on a surface right after the item under it.
- Rotation cycles the type's facings; left = right mirrored. Placeholder art = boxes.
- RANKS: everything has one of common, rare, ultra_rare, legendary, with a colour (RANK_COLORS)
  on the slot border and name; ultra_rare and legendary drops sparkle.
- Catalog price = baseValue * 3. inCatalog = false items come from the dungeon or crafting only.
  An item can only be placed in a room that matches its placeIn.

8. AVATARS
- Layers (U1, owner go 16 Nov): body (head, hands, skin), shoes, legs (bottoms), torso (top with sleeves), outer (cloak, tabard, apron, belt; optional), hair (back and front), face, hat, held item. Body layers are frame strips; head layers (hair, face, hat) are one picture per facing placed by a per-frame head offset (shared/data/avatarRig.json). Each recolourable layer uses key colours that are swapped for a ramp of the chosen colour (shared/data/ramps.json); hats keep fixed colours.
- Proportions (option B of docs/art-sheets/avatar-proportions.png, chosen 16 Nov by the manager; the owner can veto at the style lock after A24): cosy three-head figure on a 32x64 canvas, feet at the bottom centre: about 54 px tall (head 17 px, shoulders 14 px wide) with the hat zone above it (nothing above 64). Down, up, right drawn, left mirrored. Stand = one walk frame; walk = 4 frames chosen by distance walked; sit = 1 frame per facing; eating, wave and cheer add 2 frames each later; face moods are single frames.
- Look: medieval (docs/ART-STYLE.md MEDIEVAL DIRECTION): tunics, jerkins, aprons, hoods, cloaks, tabards, boots, belts. Endesga 32 only; a 1 px dark warm outline is added by code around the composed figure; light top-left. The box avatar (client/src/render/avatarParts.ts) is the FALLBACK until every layer exists and is retired when the owner signs the new avatar off.
- Clothing is data (shared/data/clothing.json; free items, others hidden until unlocked); an id never changes, only its display name and sprite. AvatarLook stays compatible (a later optional `outer`). NPCs (guests, staff, roles) use the same body and layers; roles are data (shared/data/npcRoles.json).
- Character creation once at a new game (look pickers, display name max 16: letters, digits, spaces; ONBOARD-1: NO tavern-name question, the saved player.innName is derived as "<Name>'s Tavern", shown as such; player-facing text says "tavern", never "inn"), then the hotel shape (the tavern shape is fixed, 18 Nov), then the new-game intro in the shop (a tap skips it). The Avatar panel uses the same pickers.

9. ECONOMY (all numbers in shared/config.ts)
- MONEY RULE (owner 30 Nov, ECON-1, SAVE 45; Q87 1 Dec: players READ the everyday money as "coins" in the 3D UI, same numbers, ids and fields stay `gems`; gold hidden until trading; the claw has no token wallet, extra free tries instead; wins over every "gold" in this section): GEMS = the everyday money (guests, tips, run coins, quests and every price below pay/charge gems, same numbers; gem drops x4 via GEM_DROP_MULT; packs x8; start 100 gems). GOLD (wallet.gold, starts 0) = rare trade money, bought only (1 gold = 50 gems, one way, shared/src/goldBuy.ts), OFF (GOLD_BUY_ENABLED false) until the server owns the wallet. docs/BRIEF.md 9, docs/PLAN-3D-ECONOMY.md.
- Everything has a baseValue. New player (createNewPlayer): level
  1, 100 gems, bare styles, 4 wood and 2 cloth (plus 2 turnip and 1 potato for the first brew, ledger reason start), no furniture in the inventory.
- TAVERN (9t, done; S1 retired the loot shop): the shop room is the tavern (kind 'shop', same room id; the counter is the bar). BAR GUESTS (TF; OFF since 19 Nov, owner: config BAR_GUESTS_ENABLED = false; when on:) about 30% of single guests stand at a spot in front of the bar instead of sitting (drinks only, 60 s patience, drink 6-10 s on the spot, coins and mug ON THE BAR, a +5% speed tip when handed over within 20 s); you pour as usual and tap the guest or its chip (or Serve all) to hand the mug over from the staff side; the orders strip chips show a bar or table badge, a pouring state and Grab all / Serve all. GUESTS (alone,
  pairs, groups of 3 (OWN-4: the members of a group walk in ONE BY ONE, GUEST_GROUP_STAGGER_MS apart; the rate is unchanged), every 45 s * 100 / (100 + appeal), never more than seats) sit at a table, order from the MENU (tap the bar: Serve and
  Menu tabs; each drink or dish On/Off with a price stepper; price rule = tolerance + the four faces; out of stock = off), you tap the guest:
  the avatar carries the order from the bar (queue of 3), the guest eats 20 to 40 s and leaves coins + an empty mug that are COLLECTED
  AUTOMATICALLY (owner 17 Nov: same ledger reason, coin fx and popups still play; old piles in saves stay tappable; pouring, serving, buying stay manual; unserved after 90 s = unhappy). Drinks: BREWING BARREL (tap it: Brewing panel, one brew at a time, real time, tap to
  collect) and TAPS (T1, below). Dishes: the stove (K1). Away: at most 3 seated orders; offline catch-up only fills seats (looks back at most 8 h).
- THE BAR AND THE TAPS (T1, owner 15 Nov): the REGISTER (furniture 'register', onSurface, till) and TAP STANDS ('tap_stand', onSurface, TAP_SLOTS = 2 taps each; more stands
  in the catalog) stand ON the bar. OWN-4 (d): above a guest who wants something there is only a tiny marker (a dot in the drink's colour, or the tiny dish icon; always shown while they want it; no big bubble). Tap the register = the bar's panel (Serve / Menu); collected coins fly into it. Tap a stand = the Taps panel (ui/panelShell.ts): each tap
  shows its drink and mugs (max TAP_CAP = 12); Load moves mugs of ONE drink from the bag (a number or Fill; ledger 'tap'), Unload gives them back (TavernState.taps, shared/src/taps.ts).
  A DRINK is on the menu only while a tap holds at least one mug (menu stock = mugs on taps; an open order only reserves a mug). FOOD STASH (3e, owner 19 Nov, SAVE 44, shared/src/stash.ts + refill.ts): a DISH likewise only while the serving hatch (stash piece, STASH_SLOTS 4 x STASH_CAP 6 plates of one dish; one in every tavern) holds a plate; the stove cooks into the bag, the Food stash panel moves a dish ONE CLICK each way, serving fetches the plate at the hatch; taps and stash run down, low at REFILL_LOW_AT, 'Tap N is empty' toast, Refill all. SERVING a
  drink (G2, hands-on): the avatar walks to the taps (stage 'bar') and WAITS (stage 'pourwait', event 'pour_ready'); the player PRESSES AND HOLDS (OB-1, 21 Nov: ANYWHERE on the room, like fishing; a press away from the stand shorter than POUR_AWAY_TAP_MS pours nothing; it never walks or pans; mouse, touch, or Space/Enter/E held) and the mug fills (pourFill: POUR_FULL_MS = 1000 ms to full (was 1400, owner to confirm), a hold ends by itself at POUR_HOLD_CAP_MS; shared/src/pour.ts); the tap pressed is the one holding the ordered drink (one tap: a press anywhere on the stand; two: the nearest; another drink or empty: a toast, nothing poured; pickPourTap);
  releasing calls pourHeld(heldMs, pick): the tap drops by one, a release inside POUR_PERFECT_RANGE (0.85 to 1.15, the green window drawn at the mug) is a PERFECT pour = a tip of POUR_TIP_RATE (10%) of the price in the guest's coins (TrayMug.perfect); under or over only misses the tip, the drink is never lost. ONE POUR = ONE MUG, and the mug goes on the waiter's TRAY (COD-1: TavernState.tray, up to TRAY_MAX = 3 mugs or dishes, shared/src/tray.ts; the avatar holds a code-art tray). A mug is not tied to a guest: it goes to ANY guest whose open order is that item. While mugs are on the tray the guests who want one PULSE (guestsWaitingFor / guestsTrayCanServe), and tapping such a guest, its seat, its table, its order bubble or its chip in the ORDERS STRIP (top of the screen, the ONLY place for order details, one chip per open order: icon, patience bar, state waiting/queued/ready; ordersStrip()) calls carryHeld(guestId): exactly ONE mug walks to that table (not automatic; dishes stay automatic). After a pour the avatar stays at the taps while more pours are queued (queue max SERVE_QUEUE_MAX, never more pours than guests want that item). 'Put back' returns the tray to the bag (returnTray, ledger 'tap'). ONE pour gauge (OB-1): the world gauge next to the mug (render/pourFx.ts, green = the perfect window); the HTML pour bar (ui/pourBar.ts) is not mounted. An empty tap says "Tap is empty" and
  the order stays open. A stand that leaves the bar gives its mugs back. Old saves (version 24) get a register and a tap stand on the bar (else in the bag), drinks stay in the bag.
- KITCHEN EFFECT (T1): each prep table (surface; kitchen pieces prep_table, pantry, sink, serving_hatch, placeIn 'shop') inside the kitchen zone and cell-adjacent to a stove inside it adds
  +1 dish per batch (PREP_BONUS max +2; fixed when the batch starts, the inputs stay those of the batch). A stove outside the zone works without the bonus. Taps, register and kitchen
  pieces count for tavern appeal like other decor (K1: extra copies of a type count half of the one before).
- NO SELLING (S1 15 Nov, trader removed 18 Nov): window-shoppers, buyers, the till queue, prices on slots, the stall sales AND the trader (the bar's Sell tab,
  GameAPI.getSellRows / sell, SELL_RATES, spare-clothes sales) are gone. Stall table, shelf and display case are plain DECOR. GOLD sources are ONLY tavern guests
  (drinks, dishes, tips) and dungeon run gold. Crops, seeds, fish, ore, bars, wood, spare clothes and unused things stay in the bag (player trading comes later,
  docs/NOTES.md TODO); the bar's panel has Serve and Menu. The gold sinks (catalog, rooms, potions, keys, fees) stay.
- GOLD BALANCE (balance.ts, `npm run simulate`): a mixed hour is about 245 gold (new), 275 (level 3), 375 (level 8); tavern guests are about 77% and dungeon run gold
  about 23% of it (BALANCE_TARGETS: each source 15% to 85%; the best kitchen lifts guests to 77-80%, 85% is the cap, also with a full cellar of reserve 82%). A new game earns
  about 220 gold in its first 30 minutes and 460 in its first hour at the tavern (7 root ale per 8-minute brew, roasted turnip on the menu, 3 seats), plus a few dozen per first run.
- TAVERN GEM TIP (S3): a guest who did not have to call out for the order sometimes leaves a gem with the coins (GEMS.tavern chance 5% x
  TAVERN_GEM_CHANCE_MULT by the rank of the order: rare 2.5, ultra rare 5, legendary 10). Mess.gems; one tap takes coins and gem; popup.
- TAVERN NIGHT (K1 slice 3, SAVE 48, shared/src/tavernNight.ts, owner Q3): ring the bell (register Menu panel, or HOLD the OPEN sign) = NIGHT_MS 6 min of x2 guest arrivals (GUEST_MAX stays), the last NIGHT_LAST_ROUND_MS 1 min no new groups and a finishing table guest orders once more (0.5), then a night card; NO extra money, no card reward; rest 20 min from the start; time runs only in the tavern, leaving / SHUT / offline catch-up end it early.
- RENOWN LADDER (K1 slice 4, SAVE 49, shared/src/renown.ts + data/renown.json, owner Q4): every guest served gives 10 + menu-variety bonus (0..3) + 2 x seat tier + 2 perfect pour; never lost. Ranks 150 Known door / 600 Warm stop / 1,500 Busy house (guest limit 9 + gift) / 3,500 Talked about (gift sign) / 7,000 Famed table (guest limit 10 + gift) / 12,000 Landmark (gift); gifts are real inCatalog-false furniture, collected once (ledger 'renown'); no gems or gold. Renown row + panel in the bar's Menu panel, rank-up toast with Collect.
- COMMISSION BOARD (K1 slice 5, SAVE 50, shared/src/commissions.ts, owner Q10): from renown rank 1 a board by the tavern door (3D prop + Menu tile Board) holds 3 requests (1-2 of a plain-crop drink or dish; rare crops from level 5), no deadline; Hand in (all) takes them from the BAG only and pays ceil(value x qty x 1.2) gems (ledger commission) + 8 renown per item; a filled slot is rerolled the next day; at most 3 hand-ins a day and a DAY CAP 12 / 25 / 30 gems (level 1-2 / 3-7 / 8+; SET BY THE WALLET GATE: the approved 20 / 50 / 70 failed it, OWNER OPEN); a clock moved back never refills early.
- WEEKLY CRAVINGS (K1 slice 6, no save, shared/src/cravings.ts, owner Q11): one craved drink + one craved dish per week (Monday 00:00 UTC, a seeded rotation that uses every plain item once per cycle); the chalkboard on the bar Menu tab shows this week + the next two; from renown rank 2 a craved sale pays +15% of the price (round, min 1, outside the house-bonus cap; GuestOrder.craved) and 30% of guests want a craved thing first; a star marks craved menu rows and order chips.
- TAVERN CLAW (F1, owner 1 Dec Q49-50 + 60-63, SAVE 51; shared/src/claw.ts, data clawPrizes.json + furniture/claw.json, config/claw.ts; NOTES TAVERN CLAW): the claw cabinet (2 x 1, shop, catalog 120 gems) shows a DAILY VISIBLE pile (seed = day + player; rng ONLY for layout: 3 common, 2 rare, 1 ultra rare; +1 legendary in the SPECIAL pile once 8 different claw prizes are in the Book). A try is pure skill: claw centre inside a prize's grip ring (0.55 / 0.45 / 0.35 / 0.28 cell) and no neighbour within 0.35 = a grab that always holds; near (1.5 x ring) or blocked = the prize slides 0.25 toward the chute (in the chute = won); 2 misses on a prize = ring +0.05 (shown). Tries: 3 free a day, then TAVERN TOKENS earned only (1 per night card with a paid guest, commission, renown rank; cap 20, no expiry), NEVER gems, gold or money. Prizes = 16 cute decor pieces (inCatalog false, noDrop/bound until owner Q60), ledger 'claw', Book source 'Tavern claw'. Kill switch CLAW_ENABLED.
- tavernAppeal = min(100, appeal of placed items, decor too (K1 30 Nov: copies of a type count full, half, quarter ...; rounded down) + floor and wall style). It sets the guest rate.
- HOUSE BONUS (K1 slices 1+2, owner 30 Nov; shared/src/houseBonus.ts, seatComfort.ts, config/tavernDeep.ts): per sale + menu variety (+1 per family past 2 on the menu, max +3; aged tiers and free-slot variants count once) + seat comfort (decor within 3 cells: Cosy 8 = +1, Lovely 16 = +2; working pieces never count), together at most max(1, floor(price / 5)); added to the order's coins. Gold-share gates 85 -> 88%.
- Guests walk 72 px/s (+-10%), at most GUEST_MAX, talk lines from shared/data/npcLines.json; behind the bar is staff only.
- Gold sinks: catalog, room upgrades (300 / 800; farm 200 / 600), potions, key (10), basic crop seeds (block and rare seeds only drop), fees.
- GEM SINK (BG8, numbers BG9): packs cost gems (config PACKS; shared/data/packs.json; pure openPack in shared/src/packs.ts):
  Random Blocks 40, Basic Seeds 30 (5 rolls each), Common Clothes 75, Rare Clothes 225 (3 rolls). Rank first (RANK_WEIGHTS times
  the pack's multiplier), then an item. A clothes piece found again is a SPARE (Player.clothingSpares) and stays in the bag (no selling since 18 Nov). GEM INCOME (BG9, config GEMS + BLOCK_DROPS, targets BALANCE_TARGETS): a mixed hour gives about 55 gems
  (new player), 70 (level 3), 100 (level 8); no source over 50% (K2, 30 Nov: blocks broken in a room and block-seed harvests pay NO gems, crop harvest gems 0.30; mixed hour now 419 / 497 / 675 gems, ECON-1 units); first pack about 25 min, Common Clothes about 1.1 h, Rare Clothes
  about 3.5 h at level 3. Closed loops: seed ratio of every NON-basic block seed under 0.85 (the ten basic terrain blocks, blocks.json `basic`, multiply: 1.1 harvest only, at most 1.5 lineage), gold per gem through catalog blocks at least 30,
  a pack sells for less than its price, playing a pack's contents gives back at most half its price. shared/src/balance.ts (maths)
  and balance.test.ts fail when a number reopens a loop; `npm run simulate` prints the tables (NOTES BG9).
- Trading comes later, server-owned only (owner 30 Nov: all items tradeable; this replaces "no trading in v1"). Every change to gold, gems or items goes through ONE function (ledger.ts
  applyChange) and is written to the ledger. ROOM DROPS: a break keeps its own entry (gems, note; quests count it there) and its items enter the bag in ONE 'pickup' entry per drop (the Book counts there); a player drop leaves in a 'drop' entry and comes back as a 'pickup' with notFound.

10. DUNGEON
- Real-time, click-driven, same top-down view. One pure function step(run, inputs, dtMs, rng) in
  fixed 100 ms ticks (deterministic; the server runs it later). No turns.
- Tap the floor = walk; tap an enemy = walk next to it and hit: one hit per tap, 350 ms cooldown,
  no auto-attack. Potion: button or Q. Food: button or E. FIGHT (owner Q9-Q11, 1 Dec; shared/src/dungeon/combat.ts, crypt + mine): ATTACK button / F = the nearest enemy within ATTACK_AUTO_REACH 56 px, HOLD repeats at the weapon cooldown until release or its death; DODGE / Space = a roll DODGE_DIST_PX 48 over 250 ms, no hit lands for 250 ms, cooldown 800 ms (OWNER OPEN); no jump.
- Floors: 40x40 blocks of 32 px from an integer seed. Theme v1: Crypt. LAYOUT (DG1, owner 16 Nov): rooms are templates (rectangle, cross, L, cut-corner, pillared hall, alcove hall, ring, arena; data in shared/data/dungeonRooms.json) of 4 to 8 blocks on a jittered 3x3 grid of zones, joined door to door by corridors of at most DUNGEON_CORRIDOR_MAX (5) blocks, with at least one loop when there are 4 or more rooms. Every floor has side nooks, 1 to 2 dead-end secrets, a vault nook, one landmark and set pieces (dungeonThemes.json); a BEAT (enemy, chest, prop or landmark) lies within PACE_GAP_BLOCKS (7) blocks of every point of the main route. DG-P (17 Nov): SOLID PROPS (data dungeonThemes.json solidProps: barrels, crates, shelves, statues, stands, braziers, sarcophagi, fountain) block walking and enemies on their one anchor block (DecorProp.solid, dungeonNavGrid), never on the main route or next to a door, and the floor stays one piece; other props (bones, rubble, webs, candles) stay walk-over decor. GATES (kind gate_arch + vault_arch): a passable upright arch on a door block with walls west and east, drawn in the depth-sorted list (lintel over the avatar going through), seeded hash, max 3 per floor. Chest counts, enemy counts, loot tables and the 100 ms tick are unchanged. The mine keeps its old layout. DUNGEON_ROUND in config:
  round 1 (default) = 1 floor, 3-4 rooms, slimes only; round 2 = 3 floors, 5-8 rooms, all
  enemies, mimics, the Bone King. Both are implemented. "Rooms" means main rooms (nooks, secrets and vaults do not count).
- Player 30 hp, attack 4-6, 80 px/s. Enemy stats are in config ENEMIES. Enemies chase within
  192 px, attack after a wind-up PER ENEMY (config ENEMIES windupMs, Q9 tiers 1 Dec OWNER OPEN: slime 900, skeleton and mimic 650, bat 450, Bone King 900 ms; Parry adds; ticks of 100 ms, so 650 lands at 700), and miss if the player is over 48 px away at its end.
- Run bag: 12 slots (materials stack to 10). At the exit: Go deeper or Leave (banks the bag). GROUND DROPS (OB-8, 21 Nov, shared/src/drops.ts): dig-mine ore and crypt kill drops pop out on the ground and fly into the avatar within DROP_MAGNET_PX after DROP_PICKUP_DELAY_MS (OWNER OPEN numbers); a full bag leaves the drop lying ("Bag full"); Leave and Go deeper sweep the floor into the bag, crypt death loses them; chests, gold and gem piles go in as before.
  Death loses the bag and half the run gold; wallet gold and xp are never lost. A run costs a 10
  gold key (free under 10 gold). Stairs heal 30%.
- Loot tables are data (shared/data/loot.json). A roll picks a rank first (RANK_WEIGHTS 75 / 20 /
  4.5 / 0.5 %, times the table's rankMultiplier), then a drop of that rank. Each kill gives xp
  and a 10% chance of a drop from the enemy's own table.
- Levels 1 to 30 (SK-2, shared/data/levels.json; 1 to 12 unchanged: the xp for 9 to 12 is 620 / 830 / 1090 / 1400, then 13..30 up to 18750, steps +11%): up to 12 +3 max hp per level and +1 attack per even level, after 12 only +1 max hp per level (config LEVEL_STATS_FULL_UNTIL, HP_PER_LEVEL_LATE). XP FROM EVERY LOOP (shared/data/xp.json, shared/src/xp.ts xpFor / grantXp, called by the rule that finishes the thing): order handed over 2 (+1 perfect pour), brew collected 4, 1 per dish collected, harvest 1/3/8/20 by seed rank, first splice result 15, fish 2/5/12/30 by rank, tree felled 2, mine 1 per ore / 10 per rare block / 5 per exit, crypt kills as before + 5 per floor exit, a new Book entry 2 (ledger.ts, not for start/debug), a quest or achievement reward 10; blocks 0; xp is never lost (balanceXp.ts gates). SKILL TREE v2 (SK-1, docs/PLAN-SKILLTREE.md; shared/src/skills.ts, data shared/data/skills.json v2, GameAPI getSkills / buySkill / unlearnSkill / respecSkills; the rules read the bought stats only through shared/src/skillRules.ts): ONE linked graph of 92 nodes, a hub (hearth) and 7 branches (tavern, kitchen, farm, fishing, mining, dungeon, home) on rings 1..5, keystone choice pairs on ring 4 (one per pair), capstones on ring 5 (player level 20), 7 bridges on ring 3; a node is buyable when a linked node is owned, SKILL_RING_GATE [0,3,7,10,14] points are spent on the inner rings of its branch, the level gate holds and it is `live` (a rule reads its stat; others show Coming soon). Points are derived: 1 per level from 2 + 1 per Book reward (max 4) + 1 per 5 achievements (max 5) = 38 at most. Undo of a rank bought since the panel opened is free, unlearning a leaf costs 10 gold x ring, a full respec: the SAVE 43 free reset, 3 free, then 25 gold x level (ledger respec). No node multiplies a gold amount. Crypt
  furniture and styles are crafted (shared/data/recipes.json), never in the catalog.
- THE BOOK: everything ever found (grey "???" until seen); 25 / 50 / 75 / 100% of a tab gives gold.

10b. FARM
- Outdoor room (kind 'farm', 3 levels, open from the start), FREE-FORM since BG6: no fixed plots and, since K1, nothing
  fixed at all (the cooking pot is gone). SOIL = floor cells painted 'soil' (new farm: a 6 x 2 patch; the player paints
  or removes soil for free, Room > Paint soil). Soil is for FOOD crops: every other seed (block, ore, drink, furniture, clothing, style) is planted on any BLOCK cell
  (the block stays, the plant sits on its top face) in hotel, tavern and farm; food crop seeds need a soil cell or a block with soilHost (dirt, rich soil); PLANTS_ROOM_CAP
  limits plants per room (farm 80, hotel 16, tavern 8) (SG4). Every block and every crop has a SEED item (`<block>_seed`,
  crops.json seeds, icon = the seed shape in its colours). Select a seed, tap a soil cell or a block cell in reach (BLOCK_REACH):
  one plant per cell (a plant on soil blocks the cell like a small block; on a block it adds nothing; a block with a plant cannot be punched: a punch harvests a ripe plant, else it shakes). It grows in 3 stages (sprout, small, full) in real
  time, also while the game is closed (SEED_GROW_MS by rank: common 2 min, rare 20 min, ultra_rare 3 h,
  legendary 12 h; no watering, no rotting). Harvest = PUNCH the full plant (one hit, hold works): SEED_YIELD
  blocks or crops by rank (1 to 4), SEED_BACK_CHANCE for the seed (basic terrain blocks: BASIC_SEED_GUARANTEED 1 + BASIC_SEED_EXTRA_CHANCE 0.1 extra, they multiply), gemDrop 'harvest' (crops only: a block-seed harvest pays no gems); the items pop out as ROOM DROPS (section 5). An unripe plant only shakes
  and says when it is ready. Basic crop seeds are sold (gold); block seeds and rarer ones come from drops.
  SPLICING (BG7): with a seed selected, tap a young plant: the second seed goes in and the cell grows the pair's
  NEW seed (any seed with almost any other, SG1: the GENERAL RULE shared/src/spliceRule.ts, a pure hash of the sorted pair key into result pools by category and rank, plus the hand-authored
  SPECIAL recipes in shared/data/splice.json which win; order free, no random failure; the same seed twice, a legendary seed or a noSplice seed = "nothing happens", nothing taken; 2 seeds in, 1 out) for the longer grow time + SPLICE_BONUS_MS. Harvest gives the new seed (+ a small
  chance of a block or crop, gems 'splice'); results grow blocks, crops, drinks, furniture or clothes (ore and styles come with SG3).
  Paths and fences are blocks. Hold to repeat: see INPUT.
- COOKING (K1, owner 15 Nov) happens in the TAVERN, never in the farm: a STOVE (furniture 'stove', 2 x 1 cells (64 x 32), light, placeIn
  'shop', common, in the catalog; a new game starts with one a few cells from the bar, COD-1 f: bar, taps and kitchen are spaced apart in the starter tavern) cooks ONE batch at a time: 1 to STOVE_BATCH_MAX
  (4) dishes of one recipe (+ the T1 prep bonus up to +2 from prep tables in the kitchen zone next to it) (shared/data/food.json, cookMs per batch; config COOK_MS = the default by rank; turnip roast 20 s,
  stew 1 min, rarer up to 5 min; the first dish is ready within 30 s). Inputs go in (ledger 'cook'), the batch cooks in real
  time also while the game is closed (TavernState.cooks, time passed in), and the player TAPS the stove to collect (a popup).
  Nothing is collected by itself, no burnt food. More stoves = more batches in parallel. Tap a stove in play mode: the avatar
  walks next to it, then a ready batch is collected, else the Cooking panel opens. Dishes: the lunch box (up to 3 into the
  dungeon; lost on death), the tavern menu. Crops come from the bag.

10c. MINE
- Opens at player level 3. CAVE FLOORS (owner 1 Dec, docs/PLAN-MINE-CAVES.md, ON since slice 3, MINE_CAVES_ENABLED): each depth = a 40 x 40 floor of open caves (caveGen.ts) with rock/ore NODES on it and the LADDER down under one rock (hint after N nodes or 3 min); xp 1 per 5 rocks; ore/h = the old dig mine +-15% (caveSim gate); an old dig run in a save is banked on load (retireDigRun, nothing lost). The rules below are shared:
  a dungeon-code visit (place 'mine', run.dig set) (old dig mine: 48 x 64, shared/src/dungeon/mineGen.ts, kinds in shared/data/mineBlocks.json: stone, dirt, clay, coal, copper, iron, mithril, crystal, gold vein, diamond, bedrock). Tap a block or hold:
  you walk next to it and dig (400 ms pickaxe cooldown, hits per kind; mithril needs the steel pickaxe). Find the EXIT (Deeper to depth 10, or Leave), cave-in tiles crack for 700 ms then
  hurt 4 if you still stand there, slimes and bats in the pockets; no timer; 0 hp = carried out, half the visit's ore lost. Skills: Lantern (light), Ore sense (rare glint), Careful step (cave-in damage).
  The old rock mine (rocks, lantern) stays in the code (newMineRun) but no entry point starts it.
- Forge: 3 ore -> 1 bar for a fee; bars make swords (copper 5-7, iron 7-9, mithril 9-12), armor
  (-1 / -2 / -3 damage), the steel pickaxe, the steel axe and fishing rods
  (shared/data/forge.json). Each piece replaces the one before. Gold only buys potions.

10d. LAKESIDE
- Outdoor room (kind 'lakeside', one level, open from the start, not buildable): an organic pond (A3: vertex grid LAKE_LEVELS, corner-mask tiles, water cells block), a 5-cell pier, 8
  trees. Woodcutting: tap a tree, 5 hits, 400 ms cooldown, 2-3 wood plus a ranked drop; it grows
  back in 5 minutes of real time.
- Fishing (FISH RECORDS, 30 Nov: Player.fishRecords[fish] = best { cm, g, at }, set by bankCatchResult; first catch vs new record on the catch card, Book shows 'Best: 45 cm, 1.5 kg'; display only, never a payout): tap the water: walk to the nearest cast spot BY PATH (shore or pier, never round the pond; a press on water never hold-walks) and cast, tap while the bobber is UNDER the water (J10 bobber dip: a tap before the dip = 'early', the line comes up, nothing lost, the next cast waits FISH_EARLY_LOCK_MS; fast tapping never hooks), then THE REEL: hold to push the catch
  box right, it falls back left; keep the fish inside to fill the catch bar. Rank sets the
  difficulty; better rods help. All timing in one pure step function (50 ms ticks,
  shared/src/fishing.ts). Catches: shared/data/fish.json. Lake furniture is crafted.

11. NETWORK (step 10 onward)
- WebSocket, JSON messages { t: string, ... }; HTTP for register, login, catalog; SQLite (lists:
  docs/BRIEF.md 11). The server validates everything (ownership, coordinates, ranges, chat max
  120 characters, 10 messages per second) and sends a full path once; clients animate it.

12. ART
- Every object shows its top and its front. Look: a cozy medieval tavern (docs/mood.png is a mood
  reference, never something to copy): warm wood browns, orange candlelight, deep red and green,
  many small props, dark warm outlines. The crypt is the opposite: cool and dark, few warm lights.
- Palette: Endesga 32; the hex list lives only in shared/palette.ts. Light from the top-left. 1 px
  dark outline. No anti-aliasing. Nearest-neighbour scaling only.
- Sprite sizes: docs/BRIEF.md 12 (avatar 32x64, floor texture 64x64, blocks and icons 32x32).
  Anchor = bottom center of the footprint. Art is code-drawn boxes (the fallback) or Aseprite PNGs per piece (docs/PLAN-SPRITES.md, docs/ART-STYLE.md).
  ITEM ICONS: every item has data icon { shape, colors } (palette NAMES); render/drawIcon.ts draws it.
- UI: HTML/CSS over the canvas, local open-license pixel font. Layout, frame style and patterns
  are in docs/UI-REFERENCE.md: read it before any step that adds or changes UI.

13. SAFETY AND PRIVACY
- Accounts: username and password only. No email, real name or birthday (so no password reset by
  email; an admin can set a new one). Ages 13 and up: one checkbox, no other age data.
- Chat: public in the room only, word filter, report button, per-player mute, rate limits. No
  private messages, no friend requests in v1. Room owners can set a room to private. No real-money
  purchases. No loot boxes in the usual sense; the ONE random thing you pay for is a PACK (BG8), and only
  under these FAIRNESS RULES: gems are earned in play only, never bought with money; the contents and
  the rank odds are shown on the pack card before buying; duplicates are allowed (extra copies are spares,
  kept in the bag); no timers, limited offers or daily tricks that push buying. The first release is a small private test.

14. WORKING RULES FOR YOU (the AI)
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
  docs/NOTES.md under the right heading. Keep this file under 250 lines.
- Art tools: the Aseprite plugin (owner 15 Nov) AND PixelLab MCP (owner 18 Nov, docs/PLAN-PIXELLAB-ART.md: budget 1000 generations for 18 Nov (owner), then ask; original designs only, never copy Habbo or any game; reference style = art-src/pixellab/refs/couch.png + statue.png); no other art generation unless I ask.
- I work with Claude Code on my phone or PC. Every push to main is deployed by GitHub Pages
  (https://bithus.github.io/PIXEL-HOTEL/). Commit and push at the end of every step.

CURRENT STATE (at most 15 lines; updated by the AI at the end of each step; the live task list is docs/TEAM.md START HERE + docs/QUEUE.md)
- Done (17 Nov 2026): the game loops (hotel, tavern with taps/register/kitchen/casks, dungeon, farm, mine, lakeside), blocks and seeds, gems and packs, the One Inn doors (suite, tavern, garden),
  hats and emotes, usable furniture and the cat rules (cat not drawn yet), room stars, first-steps guide v3 (data shared/data/guide.json: it STARTS AT 0/N and only counts up; it opens with zoom (pinch or wheel), tap to walk and hold to walk, then the tavern steps; animated pointer, ready dots, one-time hint chip, replay in Settings), stacked blocks (max 3), planting on a block with a tap (SG4b), hands-on tap pouring (hold, perfect-window tip, tap the guest), hold/drag walking in
  the dungeon, 70+ furniture (5 medieval pieces added), the outdoors rework (crypt and lakeside art, fx module, light layer, lakeside life), the UI skin (client/src/ui/skin.css), 63+ redrawn icons.
- Art direction (owner): cozy MEDIEVAL pixel look like Travellers Rest, original only: docs/ART-STYLE.md, PIXEL-ART-GUIDE.md, ART-REDO.md, PLAN-CHARACTERS.md (cosy three-head avatar, layers in
  client/src/assets/sprites/avatar, rig data shared/data/avatarRig.json and ramps.json), PLAN-UI.md, PLAN-REWORK-OUTDOORS.md; research: RESEARCH-GAMES.md and RESEARCH-DEEP.md.
- In progress: C18 layered avatar renderer (box avatar stays as fallback), avatar sit frames and more clothes, UI round 4 (title screen, pour bar, icons), furniture and item icon rounds, tester run 2 fixes
  (docs/FIXLIST.md), SG3d/SG5/SG6, ST2 stack look. Owner decisions open: the avatar style lock, pushing is done only when the owner says so.
- Not done: step 10 (server, a placeholder), cat art, renown/regulars (tavern deep). The game has been run in a browser (Playwright e2e and tester runs); the avatar style lock is still the owner's.
- DUNGEON_ROUND is 1. SAVE_VERSION is 53 (53 MINE LIFT: Player.mineDeepest; 52 REALM: GameState.realm = newRealm(seed hash of player id + name), nothing changed, spawn null; 51 TAVERN CLAW: TavernState.claw { tokens 0, freeDay '', freeUsed 0, pile null }; 50 COMMISSIONS: TavernState.commissions [] + commissionDay; 49 RENOWN: TavernState.renown backfilled 10 x past tavern entries max 600, renownClaimed []; 48 TAVERN NIGHT: TavernState.nightRestUntil 0, optional night; 47 FISH RECORDS: optional Player.fishRecords, empty at first; 46 ROOM DROPS: Room.drops, empty for every room; 45 ECON-1: gems = old gold + 4 x old gems, gold = 0 (rare trade money), 44 the food stash: TavernState.stash + lastLoaded, a serving hatch per tavern, 43 the skill tree v2: Player.skills tree 2 + one free reset, 42 the kitchen is ABOVE the tavern + the modular bar replaces counter and counter_ext, 41 the stove is a 2 x 1 cell range (w 64), 40 the kitchen annex is open (no partition) and about twice as big, 39 the kitchen is an attached annex of the tavern + round table retired, 38 optional Player.skills + level cap 12, 37 the kitchen is a walled tavern area (the kitchen room is dissolved), 36 the cellar room, 35 room kinds kitchen and cellar, 34 ledger folds into quests.folded counters past 2500 entries, 33 quests.claimed for daily quests and achievements, 24 taps+register, 25 Inn name, 26 casks, 27 Inn doors, 28 usable pieces and the cat, 29 held mug perfect pour, 30 plants on blocks, 31 the waiter tray replaces holding, 32 stacked blocks: Room.blocks per cell is an array). LocalGameAPI only. The indoor lighting look is approved: keep it.

FILE MAP (one line per folder; file-by-file lists are in docs/NOTES.md)
- Root: npm scripts dev, build, test, typecheck, e2e (Playwright smoke, e2e/), simulate, simulate:dungeon. Vite base stays './'.
- shared/src: all rules (pure), config.ts (re-exports config/*.ts: the constants by topic; tavern numbers stay in config.ts), types.ts, api.ts (GameAPI), spliceRule.ts + seedCategory.ts (general splice rule),
  palette.ts, save.ts (migrations); shared/src/dungeon: run, step, generate (crypt -> layout.ts; mine -> legacyLayout.ts), layout, rooms, themes, pacing, layoutCommon, loot, bank.
- shared/data: JSON data (furniture, materials, styles, roomShapes, clothing, loot, levels, gear,
  forge, recipes, crops, food, fish, npcLines, bookRewards, splice, spliceSeeds, spliceRules).
- client/src: main.ts (only wiring: start() runs the parts in game/ in order), game/ (one part per area:
  core, avatarWalk, roomItems, uiShell, cameraSetup, placing, shopPanels, craftPanels, placeLife, tavernLife,
  hotbarBag, settingsPanels, dungeonMode, roomFlow, blockInput, pointerInput, gameLoop; ctx.ts = shared state
  `st`, late-bound functions `late`, and the types), api/ (localGameAPI.ts = the class; walkApi, roomsApi, catalogApi,
  blocksFarmApi, dungeonApi, lakesideApi, packsApi, progressApi, tavernApi, savesApi = one area each; apiShared.ts;
  storage, prefs), render/ (room, items, avatars, atmosphere), input/ (camera control, intro), ui/ (HTML panels,
  ui.css), build/ (placer), dungeon/, farm/, lakeside/, audio/, debug/, fonts/, assets/.
- tools/: simulate-economy.ts, simulate-dungeon.ts. docs/: BRIEF, NOTES, ROADMAP, NEXT-STEPS,
  UI-REFERENCE. Tests are *.test.ts next to the code. Imports use the .ts extension.

CONVENTIONS EVERY SESSION NEEDS (full text and the reasons: docs/NOTES.md)
- UI LAYOUT: the room fills the screen; UI sits on top at the edges, never in solid bars; no frames on the permanent HUD (frameless outline text, round dark buttons). One
  panel style, Lantern Dark (.ui-panel, client/src/ui/lantern.css, docs/PLAN-UI-REWORK.md; the old .frame is gone); touch size at least 44 px;
  never set a font-family without var(--font). Info panel top-left; right edge = one column of
  icon buttons (Quest, Map, Catalog, Build, Dungeon, More); hotbar bottom-center with the Bag
  button at its right end; side panels built with ui/panelShell.ts, one open at a time, ending
  above the hotbar; toasts above the hotbar; debug tools only while Settings -> Debug is on. A new
  screen = a button in ui/sideButtons.ts plus a panel. Every buy asks first (ui/confirmBuy.ts). 3D HUD (three.html, PLAN-3D-UI 30 Nov; NOTES 3D CLEAN HUD): FREE ROTATION (owner 2 Dec, replaces the fixed-on-touch rule): the camera yaw turns FREELY on touch and PC in rooms, runs and the realm (tilt fixed): two-finger TWIST with a dead zone (works with the pinch zoom), NO turn buttons (owner 2 Dec): only a small COMPASS under the top bar at the right (tap = back to the first view; core/rotateControl3d.ts), PC right-drag and Z / C (held = spin; never with Ctrl / Cmd / Alt); Settings Controls 'Camera: Free / Snap to quarters' (default Free); ONE yaw for every camera, kept for the session (core/cameraPrefs.ts); one finger never turns (stick = move only; two thumbs landing together twist); STICK (2 Dec): no resting ring, it shows only under a dragging or holding thumb in the left zone, a quick tap there is a normal tap (serve, use, walk), Move with default Both in every orientation; top bar = player chip (head + xp ring, tap = Avatar) left, OPEN sign + gem pill (tap = Catalog) + Menu right; ONE menu popup of labelled tiles (core/gameMenu3d.ts, Settings inside); corner stack Worlds / Catalog / Build bottom-right and nothing else (emotes = a Menu tile + T); hotbar cells stay 44 px (under 389 px wide the 6th slot hides); icons by name in three/core/hudIcons.ts; free area in three/core/freeArea.ts. 3D DRAWERS (2.19, NOTES): the inventory slides UP from the hotbar (its peek: handle, finger swipe, Bag, I), the chat slides DOWN from a one-line peek under the top bar (Enter; local lines through core/chatBus.ts, the lobby hook).
  Texts stay at reading pace (shared/src/text.ts readingMs).
- INPUT: TAP FORGIVENESS (18 Nov, shared/src/tapPick.ts, game/tapForgive.ts): a tap that hits nothing uses the NEAREST usable thing (guests, bar, register, taps, machines, casks, seats, usable decor; drawn sprite bounds) within 20 px (mouse) / 28 px (finger) and at least a 44 px touch box; a real hit always wins, a tap far from everything still walks, blocks keep exact cells, build mode is exact; plain toasts never swallow a tap. MISCLICK-PROOF (owner 19 Nov, shared/src/interact.ts, game/interactAssist.ts, ui/interactUi.ts): overlapping hits go by PRIORITY (ready/urgent: a guest with an order, a ready stove or barrel, the taps while a pour waits; then machines, seats, the rest; a real hit still beats a near miss; an urgent hit beats the exact sprite under it); a tap on a non-usable piece (plain table) also uses the nearest usable thing; PC hover shows the same pick (brackets .pk-hl + pointer cursor + action tag), E (or Space when no pour waits) uses the nearest usable thing within INTERACT_REACH_PX of the avatar or the Tab/Shift+Tab highlighted one (E held = pour); phone: the round CONTEXT BUTTON above the hotbar is OFF since OB-1 (21 Nov, config CONTEXT_BUTTON_ENABLED = false; serve = tap the guest or its chip); a press highlights its target, sliding off cancels, a short slide (under INTERACT_SLIDE_TAP_MS) released on it still uses it; a 150 ms confirm ring after a pick; a walk tap shows a ring on the goal cell that fades on arrival; Settings 'Big tap targets' (prefs.bigTaps, default on for touch): 40 px finger radius, 56 px box (TAP_BIG_PX). A press is a TAP only if it moved under 8 px and lasted under 300 ms; else a drag or
  long press, which never walks or punches. 3D STICK (1 Dec, NOTES 3D STICK IN ROOMS): in 3D rooms 'Move with: Joystick / Tap / Both' (auto: phone landscape Joystick, portrait and PC Both); a finger in the left stick zone only moves (never acts, never pinches), WASD / arrows move on PC; with Joystick a tap on empty floor never walks (taps on things walk-and-use). PUNCH TOGGLE (OB-4, 21 Nov): a pickaxe button at the hotbar's left end (st.punchMode, session, default on); off = chill: taps and holds never break blocks or plants (they walk or use), placing unchanged, the dungeon and mine always hit (shared/src/punchMode.ts). PLAY MODE: with a block selected in the hotbar a tap on
  a free cell places it; a tap on a block punches it (with a block selected and room on the stack, a tap STACKS it on top and a hold punches; seeds on a block plant); any other tap
  walks, sits, or uses a thing. Farther than BLOCK_REACH: the avatar walks closer first. HOLD TO
  REPEAT (BG5b): a press on a block, a plant, a mine rock or a tree hits at once and keeps hitting at that
  thing's cooldown (blocks 250 ms, rock and tree 400 ms) until it breaks, the press ends or the avatar is out of
  reach (it walks closer, then goes on); sliding the finger while holding never pans: it moves on to the next block, plant, rock or tree under it (also after one broke) without lifting; two fingers never hit. With a block
  selected, holding still 300 ms on free floor places blocks, dragging then makes a line (one per cell, in reach,
  the usual rules). NOT for fishing. Dungeon fight: hits stay ONE per tap (no hold-to-hit, no auto-attack); only mine rocks repeat. HOLD TO WALK (OA-1): a press on free floor (no item under it, no block selected, no panel, not build/paint) starts walking to the pointer AT ONCE, no wait, and follows it while the press lasts (re-paths when the pointer changes cell); a drag (moved 8 px) steers that walk (the camera is locked, 19 Nov; it pans only in Look around, where no drag walks) (shared/src/hold.ts earlyWalkNext); after 300 ms moving steers and never pans; a tap works as before. DUNGEON: the camera follows the avatar, so a hold OR a drag steers the walk toward the pointer (re-path per 16 px cell, shared/src/hold.ts steerCellChange; on an enemy it only walks, never hits; two fingers do nothing). Pure helper
  shared/src/hold.ts holdTick; the client only feeds pointer events. BUILD MODE (Build
  button or B; furniture only): taps never walk; a drag on an item moves it, a tap selects it (menu: Rotate, Pick
  up), a tap on a free spot moves the selected item there. PAINT MODE (Room > Paint cells): tap =
  one cell, drag = rectangle. In build and paint mode one finger pans; in play mode a drag never pans (Look around in More does); two fingers pinch-zoom, the wheel zooms. A tap on
  the room with a panel open only closes the panel. Escape closes a panel, then placing or
  painting, then build mode, then puts a selected block away.
- GAME API: the client changes nothing itself; every action goes through GameAPI and the client
  draws what comes back (null = refused). LocalGameAPI also runs the shop clock (stepShop every
  100 ms) and the dungeon run.
- SAVING: LocalGameAPI writes the whole GameState after every change to localStorage as
  { version, savedAt, state }, plus one automatic backup (written only after the game STARTED:
  api.confirmStarted; NOTES SAFE LOAD). When the GameState shape changes: bump SAVE_VERSION (now 53) and add MIGRATIONS[old] in shared/src/save.ts, with a test. Device
  settings (sound, lighting, grid) live in prefs, not in the GameState.
- NAVIGATION: shared/src/nav.ts; cells are BUILD_CELL (32 px); a cell is free only if all of it is
  on the floor and no blocker touches it. Use roomBlockers(room, items) for room grids. Guests
  use npcGrid (shared/src/npcNav.ts; staff zone blocked). The dungeon has its own grid
  (16 px cells, no radius). When blockers change, the grid is rebuilt and walkers re-path.
- Camera state is unsnapped and clamped; drawing and hit testing use snapCamera(camera, dpr). In
  main.ts use syncItems (not itemViews.sync alone), so lights and shadows follow.
