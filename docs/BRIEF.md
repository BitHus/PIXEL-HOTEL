# BRIEF (the full text)

OWNER DECISIONS 30 Nov 2026 (newest, win over older text below; list in CLAUDE.md top): five-game combination, blocky rounded characters, moving split from acting, multiplying basic seeds, livelier tavern next, all items tradeable once server-owned (replaces "no trading in v1"; real money never buys gems or packs), self-adjusting basic seeds pack price, same for all.

The full project brief, sections 1 to 14, with every number and flow. CLAUDE.md holds the short
form that every session reads; this file is the long form. Read the section you need. Fixed
decisions: do not change them unless the owner says so, and when a decision changes, change it
here and in CLAUDE.md.

1. WHAT WE ARE BUILDING
A browser game with these parts:
- Hotel: top-down pixel-art rooms in the style of Travellers Rest (you look down at the room
  with a slight front angle, you see the top and front of things). Players walk around as an
  avatar, chat in bubbles, and build per cell on a 32 px grid (step BG1, owner's decision 15 Nov;
  wall items stay free along the back wall).
- Dungeon: a random real-time dungeon where clicking fast is the game. Loot comes from
  chests. Enemies are the danger: they give xp (the player levels up) and rarely a special
  drop.
- Tavern (step 9t; the shop room): guests sit, order drinks and dishes from the menu, the player serves them and taps their
  coins. Since step S1 nobody buys loot at a stall: the stall table, shelves and display case are plain decor. A brewing barrel and
  a stove make the drinks and dishes. Gold comes from guests and dungeon run gold and buys furniture in the catalog.
- Farm (section 10b, steps 9b, BG6): a free-form outdoor room where the player plants seeds on soil,
  harvests by punching, and grows the crops that the tavern's stove cooks into food (heals or buffs in the dungeon, step K1).
- Mine (section 10c, step 9c): a short click-to-mine trip for ore. Ore is smelted into bars
  at the forge, and bars upgrade weapons, armor and the pickaxe.
- Lakeside (section 10d, step 9f): an outdoor place with a lake: chop trees for wood and fish
  in the lake. Fish are food for the tavern's menu and the stove; bars also make an axe and fishing rods.
The loop: dungeon (loot) -> tavern (gold) -> furniture; farm (food) -> stronger dungeon runs;
mine (ore) -> better gear -> deeper dungeon runs.
Every player starts with two small, basic rooms: a hotel room and a tavern. They serve guests in the tavern for gold, and use the gold to buy furniture for the hotel room or the tavern, and to
upgrade the rooms.
Name: PocketBarrel (renamed from the working title Pixel Hotel, 17 Nov 2026; ids, save keys and the repo name keep the old name).
Original names, art and assets only. Never copy Habbo, Travellers Rest or any other game.

2. STACK (do not change)
- TypeScript everywhere. npm workspaces: client/, server/, shared/.
- client: Vite + PixiJS (current stable version) for the game view. Plain HTML/CSS overlay
  for the UI.
- server (added in step 10): Node.js + ws (WebSockets) + better-sqlite3 + bcryptjs.
- tests: Vitest. Every pure rule in shared/ gets tests.
- Free and open-source libraries only.
- Target: browser first, playable on desktop and on a phone. The game is built and tested in
  the browser. A Windows desktop app comes later. Keep the UI usable by touch and keep client
  code free of desktop-only APIs. Saves go through one small storage interface, so where they
  are stored can change later.

3. ARCHITECTURE RULE
- All game rules live in shared/ as pure functions on plain data. No rendering, no network,
  and no Date.now or Math.random inside rules: time and rng are passed in.
- The client talks only to the GameAPI interface (shared/api.ts). Steps 2 to 9 use
  LocalGameAPI, which runs the shared rules inside the browser and saves to localStorage.
  Step 10 adds RemoteGameAPI, which sends the same actions to the server. The server is
  authoritative: the client only sends requests.
- Rendering code (client/src/render) never contains game rules.

4. WORLD AND SCREEN MATH
- Top-down view with a slight front angle. World coordinates are pixels: x to the right, y
  down. 1 world pixel = 1 art pixel. There is no isometric math.
- screenToWorld(p) = p / zoom + camera, worldToScreen(p) = (p - camera) * zoom. Camera
  position is in world pixels. Zoom is free: any number from 0.5 to 4 (ZOOM_MIN, ZOOM_MAX),
  set by pinch or the mouse wheel, like in most games. Zooming stays smooth
  while the gesture is active. When the gesture ends, the zoom eases over 0.15 s
  (ZOOM_SETTLE_MS) to the nearest zoom where zoom * window.devicePixelRatio is a whole
  number (so one art pixel always covers a whole number of real screen pixels: whole zooms
  on a normal monitor, steps of 1/3 on a phone with ratio 3), or to the overview zoom if
  that is closer, and the camera snaps to whole device pixels. The canvas renders at the
  full devicePixelRatio. The default (overview) zoom is the
  largest one where the whole room fits on screen, and at least 0.5. If the room does not
  fit at zoom 0.5, the camera follows the avatar and the player can pan. CAM-LOCK v2 (owner 19 Nov): in play mode the camera is ALWAYS locked on the avatar (exactly centred; NO edge clamp: also at walls and corners, dark backdrop beyond the room); a drag never pans; the More menu's Look around toggle lets a one-finger drag pan (clamped to the room, no drag walks); walking or turning it off eases back (CAMERA_FOLLOW_EASE_MS). The Settings camera option is gone. First view: until the first walk the furniture cluster is centred in the free area above the hotbar and left of the button column (firstViewCamera).
- Camera intro: when a room opens, the camera starts at the overview zoom, waits 0.6 s
  (INTRO_WAIT_MS), then zooms in smoothly over 0.8 s (INTRO_ZOOM_MS) to the settled zoom
  (the zooms above where zoom * devicePixelRatio is whole) nearest to 3 real pixels per art
  pixel (INTRO_DEVICE_PX_PER_ART_PX), ending centered on the avatar. A tap, a drag, a pinch or
  the wheel during the intro skips it (the camera stays where it is).
- BUILD GRID (step BG1): rooms are cell maps of BUILD_CELL = 32 px. Floor furniture, floor
  paint and navigation use it (sections 5, 6, 7); wall items stay free. The grid is drawn faintly
  only while placing furniture or painting floors (a Settings toggle, pref cellGrid). Avatars
  still move in pixels between cell centres. The dungeon keeps its own grids (32 px blocks,
  16 px nav cells; section 10).
- Pixel-perfect: no texture smoothing, and sprites are drawn at whole world pixels. At a zoom
  that is not a whole number some art pixels are 1 screen px wider than others, and below
  zoom 1 some art pixels are skipped; that is accepted (owner's choice, step 2).
- Draw order: see section 7.

5. ROOMS
- CHANGED 18 Nov, LATE (owner; supersedes the previous 'walled area' item): the KITCHEN IS AN ATTACHED ANNEX OF THE TAVERN (owner 18 Nov, replaces the walled ring and the kitchen room; shared/src/kitchen.ts + room.ts roomAnnex, roomShapes.json `kitchen`, SAVE 39, open and bigger in SAVE 40): it is ALWAYS there from the start, part of the tavern's own floor: the tavern floor is a main rectangle plus an annex rectangle added below its bottom edge (room.ts adds it; same room id and map, no loading, no room switch: you just walk in; it grows with the room level and moves down with the main floor). OPEN KITCHEN (owner 18 Nov, late: 'the kitchen is too small, the door is just a picture, skip that'): NO partition wall, NO doorway, NO gate and no door art; the annex is plain tavern floor with a fixed stone floor (style kitchen_tiles, KITCHEN_FLOOR_STYLE, never painted over) that you walk into from the tavern along its whole top edge. It is about 2x the old size (square tavern 7 x 5 / 9 x 6 / 11 x 6 cells, other shapes in roomShapes.json; the annex stays one cell clear of the main door zone). Staff only for guests (npcGrid, tavernSeats); you may build and walk in all of it. The start stove and barrel stand inside, close to the bar and table (COMPACT START: in the square tavern the bar with its register and tap stand, the table with 3 stools, the stove and the barrel all stand within 9 x 7 cells right above the annex, so the opening camera sees them together; spots in roomShapes.json shopStart). Stove, barrels, prep tables, pantry, sink and hatch work anywhere in the tavern, the prep bonus needs the annex (prep table next to a stove, both inside it). There is NO wall ring of blocks any more. Migration 39 -> 40 (SAVE 40) refreshes an old tavern's saved size to the bigger annex (the old annex lies inside the new one, pieces keep their cells; anything off the floor goes to the nearest free cell or the bag). The CELLAR stays a separate room (OA-7, CEL-2..5, docs/PLAN-CELLAR.md): reached by the tavern's back-wall doorway tavern_to_cellar (while it is not built the door explains and offers the build confirm: player level 2, 300 gold); Player.cellarRoomId, 8 x 5 / 10 x 5 / 10 x 7 cells, built from the Room panel or that door at player level 2 for 300 gold (ledger 'build', one free keg rack), upgrades 400 / 900, keg racks per level 2 / 3 / 3 (canPlace; 3 at level 3 keeps the best-kitchen guest share under the cap). RESERVE tier: a third ripening tier (x5 value, tip x1.5; after 720 / 1440 / 2880 / 5760 min by rank) only from a cellar of level 2 or more; level 1 cellars and tavern racks stop at vintage; TASTE_RESERVE_CHANCE 0.1. Tavern appeal counts the cellar's pieces. The new-game flow has no tavern shape step (character, hotel shape, intro); createNewPlayer always uses the fixed shape; a NewPlayerChoice shopShape is ignored. The round table type stays in the data only as a retired id (not in the catalog or the Book); migration 38 -> 39 turns every round table (items, hotbar, bag) into the square 'table', riders slide onto its row.
- CHANGED 19 Nov (owner: 'how do you cook on 1 block'): the STOVE is a 2 x 1 cell range (64 x 32), SAVE 41 widens old stoves (docs/NOTES.md Stove 2 x 1).
- CHANGED 18 Nov (owner; supersedes the kitchen-room parts of the next paragraph; CLAUDE.md section 5 is the short form): the KITCHEN IS NOT A ROOM. It is a walled area inside the tavern: the kitchen zone of shared/data/roomShapes.json is the inside, a one-cell plank wall (shared/src/kitchenWall.ts) surrounds it wherever there is floor, with one doorway cell (south middle first); guests never enter; no room switch, no kitchen door, no Player.kitchenRoomId, no 'kitchen' room kind, no kitchen shape. The start stove and barrel stand inside it; the wall blocks walking and placing; the long tavern shape's zone moved to x 8 and its cellar door to column 5, the counters of the long, L, plus, wide-hall shapes moved 1 cell (so the ring never covers the bar). Cellar racks per level are 2 / 3 / 3. Save 37 dissolves an old kitchen room (items into the inside, the wall ring cleared, blocks back to the bag). Tutorial: no kitchen step.
- KITCHEN AND CELLAR (OA-7, CEL-1..5; every number is the plan's PROPOSAL, used with the owner's OK; docs/PLAN-CELLAR.md): kinds 'kitchen' and 'cellar', same Room record, shapes kitchen_room 6x5 / 8x5 / 8x7 and
  cellar_room 8x5 / 10x5 / 10x7 cells, reached only by a doorway in the back wall of the tavern (innDoors.json) and back; guests never enter. Kitchen: free, in a new game with the start stove and
  barrel (Player.kitchenRoomId); upgrades ROOM_UPGRADE_COST 300 / 800; the whole room is the kitchen zone. Barrels, stoves, prep tables, pantry, sink and hatch work in the tavern and the kitchen
  (workRooms.ts kitchenRoomIds). Cellar: Room panel > Build the cellar at player level 2 (CELLAR_UNLOCK_LEVEL), 300 gold (CELLAR_BUILD_COST, ledger 'build'), one free keg rack, upgrades 400 / 900
  (CELLAR_UPGRADE_COST), racks 2 / 4 / 6 per level (CELLAR_RACK_MAX_BY_LEVEL, canPlace). Ripening tiers fresh / aged 1.6x (after 30 min) / vintage 3x (180) / reserve 5x, tip 1.5x (720 min common; rare
  1440, ultra rare 2880, legendary 5760), reserve only in a cellar of level 2 or more (RESERVE_MIN_CELLAR_LEVEL); TASTE_RESERVE_CHANCE 0.1. Tavern appeal counts the pieces of both rooms. Save 36 migrates old saves
  (kitchen with the machines moved in, a free cellar for owned keg racks). Open: balance test CEL 3 (about 59% guest share vs the 55% cap with a full level 3 cellar), CEL-6 ripe dots, CEL-8 art.
- A room is { id, kind: 'hotel' | 'shop' | 'farm' | 'lakeside' ('kitchen' | 'cellar' since CEL-1), level, shape, w, h (the floor's bounding box in px),
  floorStyle, wallStyle }. Its floor is a union of rectangles (step 7b), from its shape and
  level. Shapes are data in shared/data/roomShapes.json: { id, name, kind: 'hotel'|'shop'|'both',
  levels: [ { rects: [{x, y, w, h}], door: {x} } x3 ] } (plus shopStart: where a new shop's
  counter and stall_table stand). Each level's floor fully contains the previous level's floor,
  so upgrades never cut off furniture. Shapes: square (the old rectangle; 'square' for the hotel,
  'square_shop' for the shop), long (narrow and long), l_shape, plus (a cross) and wide_hall
  (wide and shallow), each with 3 levels, all about the same area at level 1. The data is in whole CELLS (the old
  16 px numbers were rounded up to cells; each level still contains the previous one; the door
  is at a cell boundary).
- Walls: every floor edge that faces up gets the back wall band (WALL_BAND = 2 cells = 64 px) above it;
  all other outside edges get the thin 16 px border. Inner corners are drawn cleanly. The
  floor is a seamless repeating texture, not a tile map.
- The door is a 2-cell (64 px) wide opening in the border under a bottom edge, at the x from the
  shape data. The DOOR ZONE is the 2 x 2 cells of floor just inside it. Nothing can be
  placed on the door zone. Avatars enter and leave through it, walking up from the bottom of
  the screen.
- The player picks one shape for the hotel when a new game starts; the tavern is ONE fixed shape (square_shop plus its kitchen annex, 18 Nov). Later
  a shape change could be a paid option; not now.
- Floors and walls are unlockables. Every room starts with the 'bare' floor and the 'bare'
  wall: plain, dull and a bit boring on purpose, so the first things you earn feel like
  yours. Styles are data in shared/data/styles.json: { id, kind: 'floor'|'wall', name,
  baseValue, inCatalog, appeal }. Buying (or crafting) a style unlocks it forever, and the
  player can then apply any unlocked style to any of their rooms for free, as often as they
  like. Styles: floors bare, wood_planks (baseValue 10), stone_tiles (15), red_carpet (20);
  walls bare, plaster (8), wood_panels (12), brick (15). All of those are in the catalog
  (price = baseValue * 3). Dungeon-only styles are crafted (section 10): crypt_flagstones
  (floor) and bone_wall (wall).
- Sizes: per shape and level in roomShapes.json. The squares keep the old sizes: hotel level 1
  is 576x384, level 2 is 704x480, level 3 is 832x576; shop level 1 is 576x320, level 2 is
  704x384, level 3 is 832x448.
- Every new player gets two basic rooms: a hotel room (level 1) and a shop room (level 1).
  The hotel room starts completely empty. The tavern (kind 'shop') starts with the bar (the counter), a stall_table,
  a square table with 3 stools (the round table is retired), an idle brewing barrel and a stove (inside the kitchen zone), at fixed positions from the shape's data (since G2 the third stool stands at the round table;
  S3 had it as a bar stool in front of the bar; no stall table), and, since T1, a register and a tap stand standing ON the bar with the 7 root ale loaded on the first tap.
- The bar (CHANGED 19 Nov, owner: the MODULAR BAR, SAVE 42, supersedes the single 3-cell counter): the bar is built from one-cell 'bar' pieces (surface, FurnitureType.autotile 'bar') that join their neighbours like walls (shared/src/modularBar.ts barTiles: straight, end or corner art). Every piece is served from behind: the staff spot behind each piece must stay reachable from the door (servedFromBehind, canPlace / behindAllReachable). The register and tap stands sit on any piece; bar guests stand in front of any piece. Extra pieces are cheap in the catalog. Pieces move, rotate and pick up freely, but the last piece of a tavern is never picked up (canRemoveBarPiece). Old counter / counter_ext became bar pieces in migration 41 -> 42. Start bar: 6 pieces (long shape 3), register at the first piece, tap stand in the middle, bar stools in front, the dining table at least 2 free rows from the bar front.
- CHANGED 19 Nov (owner: kitchen ABOVE): the KITCHEN ANNEX now sits ABOVE the tavern floor, behind the bar and the back wall (roomShapes.json kitchen, Room.annexAbove, SAVE 42; the old annex below is kitchenBelow, only for saves before 42). Everything else in the open-kitchen paragraph above (open, staff only, stone floor, prep bonus) stays.
- Room upgrade (costs gold): the room switches to the next level of its shape. Every item
  keeps its position. The door moves to the new level's door, and any item standing in the new
  door zone goes back to the inventory (blocks there go back to the bag too). Costs are in config.
- THE BLOCK REALM (B1 S2, 1 Dec, SAVE 52; docs/PLAN-REALM-B1.md, NOTES REALM S2): GameState.realm (RealmState) = the player's own seeded 3D block land: gen, seed, size (24 at the start), an append-only palette, a diff per 16 x 16 chunk vs the seeded base (absent = untouched), plants keyed by their host block "x,y,z", cracks (heal after BLOCK_HEAL_MS), ground drops with a level (life DROP_LIFE_MS, cap ROOM_DROP_CAP, banked like room drops) and the spawn (null until the first entry). Place: a bag block into an open cell (air or lava) next to a solid block, up to y 24, not where the avatar stands, not on a stair, within REALM_REACH (side 3, up 2, down 2; Long arms widens the side); ledger 'block_place'. Punch: hardness hits at the room cooldown (QUICK BREAK = ceil(hardness / 2), a setting), y 0, bedrock and lava never break, a planted host waits; the last hit rolls BLOCK_DROPS of the block it breaks as (terrain dirt and grass = dirt, terrain stone = stone), NO gems (terrain REALM_TERRAIN_GEMS 0 in B1, placed blocks K2); ledger 'block_break'; terrain broken and put back is stored as a placed block. Plants: on a solid non-stair host with air above; food crops need dirt, grass or rich soil; at most REALM_PLANT_CAP 120; growth, splicing and the harvest are the farm's rules (ledger 'plant' / 'splice' / 'harvest'). Balance gate realmStartYield: the whole start land dug out pays at most one hour of mixed play in gems (now 0; about 55 min of punching, about 11,300 baseValue of blocks and seeds). A new game still starts in the tavern; the realm is entered from Worlds (S3).
- BLOCKS (step BG5, owner's decisions): every buildable room (hotel, shop/tavern, farm; the
  lakeside stays unbuildable) has a foreground layer Room.blocks: a STACK of 1 to BLOCK_STACK_MAX (3, ST1) blocks per cell, bottom first
  ("col,row" -> [{ id, hits, hitAt }, ...]); a block is placed on top (refused 'stack_full' at the max), a punch breaks only the top block, a plant needs a single
  bottom block ('stacked'), a stack blocks walking like one block for guests and the door/counter/seat refusals (SAVE 32); the PLAYER walks stacks as heights (ST3, NAV_STEP_MAX 1 level). STAIRS (STYLE 7, shared/src/stairs.ts, no SAVE bump): blocks.json shape 'stairs' (oak_stairs, plank_stairs; common, catalog) is one cell with two steps rising toward BlockCell.facing (0 north, 1 east, 2 south, 3 west; placed rising away from the avatar, GameAPI.placeBlock facing, rotateBlock; tapping a stair with stairs selected turns it); its walk level is n - 0.5 and its edges meet neighbours at n (facing side), n - 1 (back), n - 0.5 (sides), a step needs touching edges within 1 level, never diagonal; nothing goes on top (problem 'stairs'); it breaks and drops like any block. Block types are data (shared/data/blocks.json: id, name,
  hardness = hits to break, rank, baseValue, inCatalog, drops, seedId (`<id>_seed`, BG6), placeIn,
  icon); 10 starter blocks (dirt, clay, thatch, glass, planks, lantern block, stone, brick, mossy
  stone, cinder block), hardness 1 to 8. Blocks are items: they stack in Player.materials (group
  'block'), sit in the bag and the hotbar, are found in the Book (Blocks tab) and may stand on
  shop slots. A block may never stand on the door zone, outside the floor, on a cell with floor
  furniture, on a plant, on the cell of an avatar standing still, or on
  a cell that would shut the door off from the middle of the room or the shopkeeper's spot behind
  the counter (refused: 'door_blocked', 'counter_blocked'). Blocks block walking (roomBlockers);
  the grids are rebuilt and walkers and customers re-path. Only the room's owner places or breaks.
  Reach: BLOCK_REACH = 3 cells from the avatar (centre to centre); farther, the GameAPI answers
  with a walk to a spot near the cell and the client asks again on arrival. Punching: one hit
  per tap (or held: HOLD TO REPEAT, see section 6 INPUT), cooldown BLOCK_HIT_COOLDOWN_MS = 250; a block takes `hardness` hits; a half-broken
  block heals after BLOCK_HEAL_MS = 6000 without a hit; cracks are drawn per stage (rendering
  only). A broken block drops itself back to the bag (always), its seed (BLOCK_SEED_CHANCE, if it
  has a seedId), its extra drops (blocks.json drops) and sometimes gems (gemDrop('block', rank),
  config GEMS; gems in every room). Gains go through the gains list and ledger.applyChange
  ('block_place', 'block_break'). The Catalog sells dirt, planks, stone and glass (Blocks tab,
  baseValue * 3, 1 or a pack of BLOCK_PACK); the rest comes from punching and later splicing.
  Input: see CLAUDE.md INPUT (play mode places and punches; Build mode moves furniture).
- ROOM DROPS (owner 30 Nov, SAVE 46; shared/src/roomDrops.ts, docs/RESEARCH-DROPS-RARITY.md ideas 1, 6, 8, NOTES ROOM DROPS): in hotel,
  tavern and farm a broken block or a harvested plant POPS its items out as ground drops (Room.drops: the OB-8 drop of drops.ts plus
  by 'break' | 'player', from = the ledger reason, at, ownerPickupAt; ids from GameState.nextUid) at the cell's middle. They fly into
  the bag when the avatar is within DROP_MAGNET_PX after DROP_PICKUP_DELAY_MS (GameAPI stepRoomDrops, about every SHOP_TICK_MS); a full
  bag (no free materials slot for a new kind, bagSlotsOf) leaves them lying ("Bag full"). The player may DROP a bag material at the feet
  (GameAPI dropItem, bag Drop button with an amount stepper; a ranked item or more than DROP_CONFIRM_OVER asks again); the dropper cannot
  take it back before DROP_OWNER_DELAY_MS = 3 s; items with the data flag noDrop never drop (none yet). Every drop lives DROP_LIFE_MS =
  120 s, then goes back to the bag of its maker (any room, also offline: time passed in; never deleted). At most ROOM_DROP_CAP = 40 per
  room; more merge into the nearest pile of the same item and maker, a break with no such pile goes straight to the bag. Gems are not
  drops. Kill switch ROOM_DROPS_ENABLED. LEDGER: the break keeps its own entry (reason block_break / harvest / splice, the gems, no
  materials), so quests count the break once; each drop enters the bag in ONE 'pickup' entry (the Book counts it there); a player drop
  leaves in a 'drop' entry (in the same change that makes it) and comes back as 'pickup' with notFound (no Book count).
  HOLD TO REPEAT (BG5b): pressing and holding on a block, a grown plant, a mine rock or a tree
  repeats the hit at that thing's cooldown (250 / 250 / 400 / 400 ms), first hit on press, until it
  breaks, the press ends, or the avatar is out of reach (it walks closer and goes on). A press that
  moves 8 px is a pan; two fingers never hit. Holding still 300 ms with a block selected places blocks;
  dragging then places a line (one per cell, HOLD_PLACE_MS = 150, only cells in reach, same rules). Not for the
  dungeon fight (one hit per tap, no auto-attack) and not for fishing.
- GEMS (BG5 started it, BG3b + BG4b finished it: sources chest, kill, mimic, boss, rock, chop, fish, harvest, block, quest, Book,
  all in config GEMS with gemDrop(source, rank, rng); in the dungeon and mine they are floor piles picked up by
  walking close (GEM_PICKUP_REACH) or by tapping; kept on Leave, half lost on death in the crypt (like gold),
  all kept in the mine): Player.wallet.gems (integer), ledger gemsDelta, shown in
  the info panel next to gold; never traded or sold. K2 (30 Nov): a block broken in a room now pays NO gems (the next sentence is the old BG9 table, kept for the data). BALANCED IN BG9: blocks give few gems (common break 5% x 1 to 2, rare
  10% x 2 to 4, ultra rare 15% x 4 to 8, config BLOCK_DROPS), the seed ratio of every NON-basic block seed is under 0.85 (basic terrain multiplies, K2), so
  place-and-punch cannot make gems or seeds for free; the cheapest gold to gems way (catalog blocks) costs about 32 gold per gem.
  Mixed play gives about 55 gems/h (new player), 70 (level 3), 100 (level 8) and no source is over 40% (NOTES BG9; K2 30 Nov: 419 / 497 / 675 gems in ECON-1 units, no source over 50%).
- Room ids are integers.

6. MOVEMENT
- Click the floor: the avatar walks there. Click an item with seats: it walks to the
  nearest free side of the item it can reach and sits or lies (step 5b).
- Navigation (step BG1) uses the build grid: cells of NAV_CELL = BUILD_CELL = 32 px, rebuilt when
  furniture changes. A cell is blocked if any part of it is outside the floor or a footprint of
  an item with blocks = true touches it. There is no avatar radius (AVATAR_RADIUS is gone):
  blockers are whole cells, so a gap of ONE free cell is walkable. Avatars still walk in pixels
  between cell centres at the same speed. A* with 8
  directions and no corner cutting finds a cell path. Then the path is smoothed: a waypoint
  is removed when a straight line between its neighbours does not touch a blocked cell. The
  result is a list of world points, so avatars walk in straight lines, not in grid zigzags.
- If the clicked point is blocked, walk to the nearest free cell. If nothing free is
  reachable, do nothing.
- Speed: 128 px per second in the hotel and the shop (HOTEL_WALK_SPEED), the same in every
  direction. Avatars never block each other. The facing is the dominant axis of the current
  movement: down, up, left or right.
- Paths are computed by the rules in shared/ and handled as lists of points. Clients animate
  them locally.
- MISCLICK-PROOF INTERACTION (owner 19 Nov; same text as the CLAUDE.md INPUT rule): taps keep the
  tap forgiveness (shared/src/tapPick.ts) and add PRIORITY when things overlap (INTERACT_PRIORITY:
  ready/urgent 3 = a guest with an order, a ready stove or barrel, the taps while a pour waits;
  machines 2; seats 1; other 0; a real hit still beats a near miss, an urgent hit beats the exact
  sprite under it). PC: hover shows the pick (corner brackets, pointer cursor, action tag); E (or
  Space when no pour waits) uses the nearest usable thing within INTERACT_REACH_PX (80) of the
  avatar or the Tab / Shift+Tab highlighted one; E held pours. Phone (OFF since OB-1 21 Nov, config CONTEXT_BUTTON_ENABLED = false): a round CONTEXT BUTTON above
  the hotbar shows the nearest thing's action (Pour (hold), Serve, Collect, Cook, Brew, Taps, Menu,
  Sit, Use, Kegs) and one press does it. Touch: a press highlights its target; sliding off cancels;
  a short slide (under INTERACT_SLIDE_TAP_MS 600) released on it still uses it. A 150 ms confirm
  ring after every pick; a walk tap shows a fading ring on the goal cell. Settings 'Big tap
  targets' (default on for touch): 40 px finger radius, 56 px box (TAP_BIG_PX).

7. FURNITURE
FurnitureType: { id, name, category, theme, placeIn: 'hotel'|'shop'|'both', slots (shelves:
how many items it holds, else 0), appeal (shop decoration value, else 0), w, d (footprint on
the floor in px), height (px, for drawing only), blocks (blocks walking), sittable, surface
(true if small items can stand on top), onSurface (true if it can stand on a surface), wall
(hangs on the back wall), facings: ('down'|'right'|'up'|'left')[], standPoint: { dx, dy }
(where a customer stands, relative to the item's anchor, default 0, 24), baseValue, rank:
'common'|'rare'|'ultra_rare'|'legendary' (step 9e, see RANKS below), inCatalog: boolean, art: { boxes: [{ dx, dy, w, h,
color }] } or { sprite: string } }
FurnitureItem: { uid, typeId, ownerId, roomId (null = in inventory), x, y, facing, onItemUid
(null, or the uid of the surface item it stands on) }
- (x, y) is the anchor: the bottom center of the footprint, in world px. The footprint
  rectangle runs from (x - fw/2, y - fd) to (x + fw/2, y). fw and fd are w and d when the
  facing is down or up, and d and w when it is left or right.
- Placement is per cell (step BG1): a floor item's w and d are whole cells (type.w and type.d
  are multiples of 32); its footprint stands on cells and the ghost snaps to the nearest cell
  footprint. The anchor (x, y) is still the bottom centre of the footprint; the anchor CELL is
  the bottom-centre cell (even widths: the left of the two centre cells). Rotation swaps w and
  d and keeps the anchor cell. A placement is valid if: the footprint is fully on floor cells;
  it does not overlap the footprint of another item with blocks = true (items with blocks =
  false, like rugs and floor decor, are the background layer: they overlap anything and are
  drawn under everything); it does not overlap the 2 x 2 cell door zone; and the door can still
  reach the middle of the room. A WALL item stays free (owner, 15 Nov): it slides along a back
  wall band at any x, 4 px snap (SNAP; Shift = whole px), its anchor y is the band's foot (its
  art is drawn upward from there); not on the door. An onSurface item sits on a cell of a
  surface item, one level only, and moves and returns together with the item under it. FS1: pieces flagged freeOnSurface (small decor) stand at any point on the top, 4 px snap, Shift none.
- Floors are painted per cell (BG1): Room.floorCells maps "col,row" to a floor style id; every
  other cell has Room.floorStyle. Pick an unlocked floor in the Room panel and tap Paint cells:
  tap a cell or drag a rectangle (free; the unlocked-forever rules stay). Wall styles stay one
  per room. The shop's appeal uses the floor style on most cells.
- Save migration 13 -> 14: every placed floor item moves to the nearest valid cell footprint,
  wall items stay, what no longer fits goes back to the bag, and a notice says how many.
- Draw order: floor, rugs, back wall, then ONE list of items and avatars sorted by y (the
  bottom of the footprint, or the avatar's feet), then x, then uid. An item on a surface is
  drawn right after the item under it.
- Rotation cycles through the type's facings. A left facing is the right sprite mirrored.
- Placeholder boxes: every box is drawn as a front face (w by h, darker) with a top face (w
  by d, lighter) above it, offset by dx and dy from the anchor.
- RANKS (owner's decision, step 9e): every item, material, crop, food, ore, gem and furniture
  type has one of four ranks: common, rare, ultra_rare, legendary (they replace common /
  uncommon / rare / epic). Each rank has a colour (config RANK_COLORS, palette indices:
  grey-brown, blue, purple, gold) used as the slot border and the name colour everywhere an item
  is shown; ultra_rare and legendary drops sparkle.
- Catalog: home items and shop items. Catalog price = baseValue * 3 gold. Items with
  inCatalog = false only come from the dungeon. An item can only be placed in a room that
  matches its placeIn. Step 4 builds 12 home items. Shop items arrive in step 7.

8. AVATARS (U1, owner go 16 Nov; same text as CLAUDE.md section 8)
- 3D NO HAIR, NO BROWS (owner 3 Dec late, ROADMAP L11 = FIXLIST O22 option C, "jolly style"): the 3D blocky/doll characters (player, NPCs, guests, crowd) draw no hair and no eyebrows. Hair ids (clothing.json slot hair, role tonsure) and hair colours stay valid in AvatarLook, saves and npc/role data (no SAVE bump) and draw nothing; the 3D character maker has no Hair tab and a random look keeps the hair fields. Hats stay and sit on the bare head (flower crown and circlet hug it). The brow bones stay in the rig without geometry. The ear symmetry test stays. The frozen 2D game is unchanged.
- Layers (U1, owner go 16 Nov): body (head, hands, skin), shoes, legs (bottoms), torso (top with sleeves), outer (cloak, tabard, apron, belt; optional), hair (back and front), face, hat, held item. Body layers are frame strips; head layers (hair, face, hat) are one picture per facing placed by a per-frame head offset (shared/data/avatarRig.json). Each recolourable layer uses key colours that are swapped for a ramp of the chosen colour (shared/data/ramps.json); hats keep fixed colours.
- Proportions (option B of docs/art-sheets/avatar-proportions.png, chosen 16 Nov by the manager; the owner can veto at the style lock after A24): cosy three-head figure on a 32x64 canvas, feet at the bottom centre: about 54 px tall (head 17 px, shoulders 14 px wide) with the hat zone above it (nothing above 64). Down, up, right drawn, left mirrored. Stand = one walk frame; walk = 4 frames chosen by distance walked; sit = 1 frame per facing; eating, wave and cheer add 2 frames each later; face moods are single frames.
- Look: medieval (docs/ART-STYLE.md MEDIEVAL DIRECTION): tunics, jerkins, aprons, hoods, cloaks, tabards, boots, belts. Endesga 32 only; a 1 px dark warm outline is added by code around the composed figure; light top-left. The box avatar (client/src/render/avatarParts.ts) is the FALLBACK until every layer exists and is retired when the owner signs the new avatar off.
- Clothing (step 7b) is data in shared/data/clothing.json: { id, slot: 'hair'|'top'|'bottoms',
  name, free }. Free at the start: hair short, long, ponytail, buzz; tops t_shirt, long_sleeve,
  vest (over a shirt); bottoms trousers, shorts, skirt. Items with free = false exist but stay
  hidden until unlocked later (catalog or dungeon; Player.unlockedClothing). Colours: short
  lists of palette indices per slot (config LOOK_COLORS). The styles only change the boxes for
  hair, top and bottoms; the body keeps the approved proportions (the old look is short hair,
  long sleeves and trousers, drawn exactly as before).
- Avatar: { id, name, look: { skin, hair (colour), hairStyle, top, shirt (top colour),
  bottoms, legs (bottoms colour), shoes }, roomId, x, y (the feet, in px), facing, state }
- Character creation (step 7b): once, at the very start of a new game, a full-screen panel
  shows the avatar large in the middle, turning slowly (down, right, up, left), with pickers for
  skin tone, hair style and colour, top and colour, bottoms and colour, shoes colour, and a
  display name (max 16 characters: letters, digits, spaces; no real names asked). ONBOARD-1: no tavern-name question; the tavern is named "<Name>'s Tavern"
  (saved in player.innName, shown as is; old 'The Inn' shows as 'Your Tavern'); texts say tavern, never inn. The first-steps
  guide is data (3D: shared/data/guideV2.json; the old 2D guide: shared/data/guide.json, docs/GUIDE-UPDATE.md) with an animated pointer on the exact thing to tap, Settings > Replay. The Avatar
  panel uses the same pickers later, with the same free/unlocked rule.
- The new-game intro (after character creation, once): pick the hotel shape, then the shop
  shape, from cards with a small top-down preview. Then the camera shows the empty shop at the
  overview zoom; after a short pause the counter pops in ("boing": scale 0, 1.2, 0.9, 1 in about
  0.5 s, with a small dust puff), then the stall_table. The avatar walks in through the door,
  coins fly from the till to the gold counter one by one while the number counts up from 0 to
  100, then the first hint appears. A tap anywhere skips the intro. A save that already has a
  player skips all of this.

9. ECONOMY (starting values, all kept in shared/config.ts)
- DISPLAY WORD (owner Q87, 1 Dec): the everyday money (internal `gems`) is shown to players as "coins" in the 3D game, same numbers, no save change. The claw has no token wallet: 3 free tries a day plus extra free tries from night cards, commissions and renown ranks (saved field `tokens` = bonus tries, cap CLAW_TOKEN_CAP).
- CHANGED 30 Nov (owner, ECON-1, docs/PLAN-3D-ECONOMY.md BALANCE PROPOSAL 1; wins over every "gold" below): GEMS are the everyday money. Guests, tips, crypt run coins, quests, Book rewards pay gems (same amounts as the old gold); every old gem drop is x4 (one multiplier GEM_DROP_MULT in shared/src/gems.ts); every everyday price (catalog, styles, rooms, upgrades, cellar, potions, keys, fees, forge, hats, seeds, respec) is the same number in gems; a new player starts with START_GEMS 100; packs cost x8 (320 / 240 / 600 / 1800). GOLD (Player.wallet.gold, starts 0) is the rare TRADE money: bought in the store only, 1 gold = GOLD_PRICE_GEMS 50 gems, one way (shared/src/goldBuy.ts, ledger 'buy_gold'), OFF (GOLD_BUY_ENABLED false) until the server owns the wallet; the HUD shows gold only once there is some. SAVE 45: gems = old gold + 4 x old gems, gold = 0. Mixed hour 466 / 570 / 785 gems (new / level 3 / level 8). Internal field names (run.bag.gold, Mess.coins, baseValue) keep their names; they bank as gems.
- One currency: gold (integer). Every loot and furniture type has a baseValue (gold).
- A new player is created by one shared function, createNewPlayer. They get: level 1 with 0
  xp; 100 gold; only the bare floor and bare wall unlocked, used in both rooms; 4 wood and 2
  cloth; an empty hotel room; a shop room (section 5) with a counter, a register and a tap stand on it (T1) and one
  a square table with three stools (step S3, G2; the round table is retired 18 Nov) already placed at their fixed positions. No furniture in the inventory.
- The loop: serve guests in the tavern -> gold -> buy furniture for the hotel room or the tavern, or upgrade a room. Loot, ore,
  fish and crops are for USE (cook, brew, craft, build, plant, splice); surplus goes to the trader (step S2, below).
- Stall table, shelf and display case (step S1) are decor only: no slots, no prices, no selling. Goods that sat on slots in an old
  save went back to the bag (ledger reason 'shop_closed'; save version 22). Old saves keep their stall table as decor; a NEW game has a third stool at the round table instead (S3, G2).
- CHANGED 18 Nov (owner): THE TRADER IS GONE (supersedes THE TRADER below, SELL_RATES, SELL_CONFIRM_QTY, SPARE_SELL, the bag's sell hint, the quest d_sell, GameAPI.getSellRows / sell / sellSpare). Gold comes ONLY from tavern guests (drinks, dishes, tips) and dungeon run gold: a mixed hour is about 245 / 275 / 375 gold at a new game / level 3 / level 8, guests about 77%, dungeon about 23% (BALANCE_TARGETS: each 15% to 85%, best-kitchen guest cap 85%). The first 30 minutes (about 220) and the first hour (about 460) are unchanged. Nothing else is sold; crops, seeds, fish, ore, bars, wood and spare clothes stay in the bag until player trading exists.
- GOLD AND GEM BALANCE (step S3): gold comes from three sources, each 10% to 50% of a mixed hour (balance.ts, tests in balance.test.ts):
  tavern guests, dungeon run gold (after the keys) and the trader. A mixed hour is about 375 / 480 / 630 gold at a new game / level 3 / level 8.
  A new game earns about 220 gold at the tavern in its first 30 minutes and 460 in its first hour (7 mugs of root ale per 8-minute brew, the
  early dish roasted turnip on the menu, 3 seats); the first dungeon run adds a few dozen. Selling never beats using: crops pay least, a harvest
  sold pays no more than its seed cost, splice results and their seeds sell for no more than the gold of their starter seeds.
- TAVERN GEM TIP (step S3): a guest who did not have to call for the order sometimes leaves a gem with the coins. Chance GEMS.tavern 5% times
  TAVERN_GEM_CHANCE_MULT by the rank of the order (common 1, rare 2.5, ultra rare 5, legendary 10; aged and vintage drinks use the high ranks in
  K2). It lies on the table spot next to the coins (Mess.gems, save version 23); one tap takes both; a popup shows gold and gem.
- THE TRADER (step S2): the bar's panel has a third tab, Sell. It lists what the player owns and does not need: materials, blocks,
  seeds, crops, fish, ore, bars, spare clothes and furniture that is not placed. Each row shows the icon, the count, the gold for one
  piece and two buttons, Sell 1 and Sell all. The price is baseValue * the rate of its group (step S3, config SELL_RATES: crops 0.1, seeds 0.2, wood and loot 0.12, blocks 0.3, fish and things 0.5, bars 0.5, ore 0.85, splice results 0.03; at least 1 gold); a spare piece of
  clothing keeps SPARE_SELL (0.06). Food and drinks (menu, lunch box), worn gear, placed furniture and the counter are never listed.
  NEVER AUTOMATIC: nothing sells unless the player taps. Selling more than 5 pieces at once (SELL_CONFIRM_QTY), any ultra_rare or
  legendary thing, or something in the hotbar asks first. One ledger entry per tap (reason 'sell'), a gold popup above the head,
  and no Book find. When the bag fills (24 sellable stacks) a toast says "Sell what you do not need at the bar".
  Closed loops (shared/src/balance.ts, tests in balance.test.ts): the ingredients of a dish or brew sold pay less than the dish or the
  mugs; a catalog block bought and sold back loses gold; a pack's contents sold back are worth less than its gems at the gold-per-gem
  floor (30); a splice result sold back is worth less than its seeds plus the cell-minutes at the best crop rate (SG2: strict, tested over every pair of the general rule and every special recipe; gems per cell-minute of a splice chain stay under SPLICE_GEM_CAP times the best plain harvest; the plant cap earns at most 25% of a mixed hour).
- TAVERN NIGHT (K1 slice 3, owner 30 Nov Q3, SAVE 48; shared/src/tavernNight.ts, config/tavernDeep.ts): the player rings the bell (Ring the bell in the
  register's Menu panel, or holds the OPEN sign; a short tap still opens or closes). Refused while SHUT, with nothing orderable, while a night runs, or while the
  bell rests (NIGHT_REST_MS 20 min from the start). For NIGHT_MS (6 min) guests come NIGHT_ARRIVAL_MULT (2) times as often (GUEST_MAX stays); in the last
  NIGHT_LAST_ROUND_MS (1 min) no new groups come and a seated guest who finishes orders once more with NIGHT_SECOND_ORDER_CHANCE 0.5 (real stock, normal
  price). The clock runs only while the player is in the tavern; leaving, the SHUT sign or an offline catch-up end it early. A NIGHT CARD shows guests
  served, gems (tips and house bonus apart), perfect pours and the best seat, counted at collectCoins so it equals the night's ledger. NO extra money, no reward.
  K1 slice 4 adds the night's renown to the card.
- RENOWN LADDER (K1 slice 4, owner 30 Nov Q4, SAVE 49; shared/src/renown.ts, ranks in shared/data/renown.json, config/tavernDeep.ts): the tavern has its own
  rank. Every guest served (table deliverOrder or bar handOver) gives RENOWN_BASE 10 + the menu-variety bonus (0..3, uncapped) + RENOWN_PER_SEAT_TIER 2 x the
  seat tier (Plain 0, Cosy 1, Lovely 2) + RENOWN_PERFECT 2 for a perfect pour (GuestOrder.renown holds the bonus, set in makeOrder). Never lost, nothing while away.
  Ranks: 1 Known door 150 (commission board), 2 Warm stop 600 (cravings chalkboard), 3 Busy house 1,500 (guest limit 9, gift
  Regulars' tally board), 4 Talked about 3,500 (gift Swinging tavern sign; notable guest later), 5 Famed table 7,000 (guest limit 10, gift Copper showpiece
  still), 6 Landmark 12,000 (gift Gilded landmark cask; guest rooms later). guestMaxOf(bonuses, rankSeats) adds the rank seats after the skills (skills can make 12).
  A reached rank waits until collected (claimRank: the gift, a normal inCatalog false furniture item, once through applyChange, ledger 'renown'); NO gems, no gold.
  The bar's Menu panel shows the rank and bar (tap = the Renown panel: the next 3 unlocks); a rank-up toast has Collect. SAVE 49 backfill: 10 x past 'tavern'
  entries (live + quests.folded.tavern.n), at most 600.
- COMMISSION BOARD (K1 slice 5, owner 30 Nov Q10, SAVE 50; shared/src/commissions.ts, config/tavernDeep.ts): from renown rank 1 (COMMISSION_FROM_RANK) a board
  beside the tavern guest door (fixed 3D scenery, no build cell; also the Menu tile Board) holds COMMISSION_SLOTS 3 requests: 1 to COMMISSION_QTY_MAX 2 of a plain
  base drink or fixed dish made only from common plain crops (rare plain crops from COMMISSION_RARE_FROM_LEVEL 5; no splice-only crop, no fish). No deadline.
  Hand in / Hand in all take the things from the BAG (never taps or hatch) and pay ceil(baseValue x qty x COMMISSION_PAY_MULT 1.2) gems (ledger reason
  commission) + COMMISSION_RENOWN_PER_ITEM 8 renown per item. A filled slot gets a new request the NEXT day (day key from questBoard dayInfo, local day; the
  latest day seen counts, so a clock moved back never refills early). At most COMMISSION_HANDINS_PER_DAY 3 hand-ins a day and a DAY CAP of gems by player level
  (COMMISSION_DAY_CAP 12 at 1-2, 25 at 3-7, 30 from 8): every request is rolled to fit the cap, never underpays; a hand-in over what is left of today waits.
  The caps were SET BY THE TEST (owner: test it): balance.ts commissionWorstShare puts the whole day cap inside one mixed hour as guest money; the approved
  20 / 50 / 70 gave 50.6 / 51.7 / 52.2% with the best house bonus (gate 50%). OWNER OPEN: these caps, or count commissions as their own wallet source.
- TAVERN CLAW (F1, owner 1 Dec Q49-50 + 60-63, SAVE 51; shared/src/claw.ts, shared/data/clawPrizes.json, furniture in shared/data/furniture/claw.json, config/claw.ts;
  numbers from docs/RESEARCH-FUN-MINIGAMES.md, to try): a 'claw_cabinet' (2 x 1 cells, placeIn shop, in the catalog for 120 gems, appeal 6; tap = the close-up panel).
  The case is CLAW_CASE_W 5 x CLAW_CASE_D 3 cells with the chute in the front-left corner (CLAW_CHUTE, radius 0.5). Each local day (questBoard dayInfo; the latest
  day seen counts) a VISIBLE pile is laid out from a seed of the day key + player id (rng ONLY for the layout): CLAW_PILE_MIX 3 common, 2 rare, 1 ultra rare, at
  least 0.8 apart, clear of the chute; the SPECIAL pile adds 1 legendary once CLAW_SPECIAL_AFTER_FINDS 8 different claw prizes are in the Book. F1b SKILL TRY (owner 4 Dec "much too easy";
  shared/src/clawMotion.ts): a try = THREE TIMED PRESSES on a moving claw: it runs sideways at CLAW_SWEEP_X 3.0 cells/s (STOP), then in depth at CLAW_SWEEP_Z 2.2
  (STOP), then its head swings front-back (CLAW_SWING_A 0.35 cells, CLAW_SWING_MS 1000, slow decay 6000 ms, starts at full lag: DROP when it hangs straight); each
  stage stops by itself after CLAW_STAGE_MAX_MS 9000. The client sends the three press times (ClawInput); clawLanding replays them into the landing point and the
  pure clawGrab decides: within a prize's prong REACH (CLAW_REACH_R 0.55 / 0.5 / 0.45 / 0.42 by rank) GRIP = 1 - distance / reach (x CLAW_BLOCK_GRIP 0.6 with a
  neighbour within CLAW_BLOCK_R 0.35, + CLAW_HELP_GRIP 0.08 after CLAW_HELP_AFTER 2 misses on it); grip >= the prize's WEIGHT (CLAW_HOLD 0.55 / 0.65 / 0.74 / 0.8)
  = it holds (won); lower = it SLIPS on the way up and slides CLAW_NUDGE 0.25 toward the chute (in the chute = won); a prong edge within 1.4 x the reach only
  nudges; else nothing. Both rings (reach + win) and the grip meter are shown: no weak claw, no payout rate. Skill gate (claw.test.ts): a 70 ms timing spread wins
  about 36%, 15 ms about 98%, random presses about 5% (OWNER OPEN, all numbers).
  Tries: CLAW_FREE_PER_DAY 3 free a day, then 1 TAVERN TOKEN each. Tokens are earned only: 1 per night card where a guest paid (tavernNight.ts), 1 per commission
  handed in, 1 per renown rank collected; cap CLAW_TOKEN_CAP 20, no expiry; never bought, never gems, gold, money or ads. Prizes: 16 original cute decor pieces
  (plush, mini mugs, pennants, stickers, toy blocks, toy knight and castle), inCatalog false, noDrop (bound until owner Q60), into the bag through applyChange
  (ledger reason 'claw'), Book source 'Tavern claw'. Kill switch CLAW_ENABLED. Guests playing the claw for show: not built yet.
- OWNER DECISIONS 3 Dec 2026 (docs/OWNER-DECISIONS.md L8-L12):
  (a) NO MULTI-BLOCK TOOLS: every tool hits ONE block per hit; a better tool needs fewer hits, never a wider area (shared/src/config/sweep.ts SWEEP_ENABLED false, HOE_ENABLED false; the wide hoe is retired).
  (b) EVENT TICKETS are a plain bag ITEM: no wallet, no visible earn cap. The limit is the event shop's stock + price, a hidden kill switch and a gate test; never bought with money.
  (c) Buying moves toward a CASTLE SQUARE with NPC stalls (docs/PLAN-CASTLE-SQUARE.md, flag off, ?square=1; the in-menu Shop keeps packs).
  (d) Quill update letters never arrive before their date (shared/src/updateLetter.ts).
  (e) Built, display/advice only, no SAVE bump (NOTES HOUSE CHEER + PACKED HOUSE, AISLE CHECK, BOOK COUNTS + FIELD NOTES, TAVERN CALENDAR WALL): house cheer gauge, packed house marks (10 xp each, no money), aisle check, Book counts and stamps, tavern calendar wall and weekly round-up.
- WEEKLY CRAVINGS (K1 slice 6, owner 30 Nov Q11, no save; shared/src/cravings.ts): each week (Monday 00:00 UTC, weekIndexOf) guests crave one drink and one dish:
  a pure seeded rotation (hash as questBoard) where each full cycle uses every item of the pool once (pool: base drinks without a tier and fixed dishes made only
  from non-splice crops; no item two weeks running). The chalkboard on the bar Menu tab shows this week and the next two (CRAVING_WEEKS_SHOWN 3; no countdown).
  From renown rank 2 (CRAVING_FROM_RANK): a craved sale (ripened forms count for their base drink) pays CRAVING_BONUS 15% of the price more, rounded, at least 1,
  OUTSIDE the house-bonus cap (GuestOrder.craved, inside coins), and with CRAVING_WANT_CHANCE 0.3 a guest looks at the craved offers first (rng only when one
  is on the menu; if none suits them, the whole menu). balance.ts: a third of sales craved (CRAVING_SALE_SHARE_ASSUMED); guests 48 / 47 / 47% of the wallet.
- Tavern appeal: every decoration has an appeal number. tavernAppeal = min(100, sum of the appeal of placed items, decor too, copies of one
  type counting half of the one before (K1, 30 Nov; was at most 3 times), plus the appeal of the floor style and wall style (bare gives 0, the others give 4 each)).
  It sets the guest rate: a guest group every 45 s * 100 / (100 + appeal) (step 9t, unchanged).
- Guests (step 9t, texts and looks from step 9d): each guest gets a random look from the free clothing and LOOK_COLORS (seeded by
  its id) and a kind: 'hurried' (walks 20% faster), 'browser', 'chatty' (talks more). They walk 72 px/s (each up to 10% faster or
  slower); the strip behind the bar is staff only. Speech bubbles use short original lines from shared/data/npcLines.json by moment
  (the price reactions cheap / fair / high / too high with the face, "What a lovely tavern!", table talk, toasts, order_wait,
  unhappy, thanks, no_seat, no_menu). At least 6 lines per moment, at most 40 characters, never the same line twice in a row per
  moment; a chance per moment (config TALK_CHANCE; chatty more, hurried less). Bubbles follow the reading-pace rule.
- NO PRICE SETTING (owner 13 Dec, OWNER-DECISIONS L21; wins over the price lines below): every drink and dish sells at its default price (its baseValue); there is no price stepper, no price hint and no GameAPI path that changes a price (setMenuEntry takes only on/off); an old save's custom price is ignored (MenuEntry.price is always the default; no SAVE bump); the dear / cheap menu remarks are gone. Choosing WHAT is on the menu stays.
- Price feedback (this is how the player learns the menu prices): a guest has a tolerance in [0.8, 1.4] and orders when the price
  is at most baseValue * tolerance. Bought at price <= 0.7 * baseValue * tolerance: big smile (too cheap). Bought at a higher
  price: smile (fair). Refused at price <= 1.15 * baseValue * tolerance: shrug (a bit high). Refused above that: frown (too
  high). The Menu panel shows the last prices guests paid.
- ONLY THE SMALL THINGS ARE AUTOMATIC (owner 17 Nov): gold comes in when the player serves a guest; the guest's coins, gem tip and empty mug are then collected by themselves when the guest leaves (same ledger reason, fx and popups still play, old piles in saves stay tappable). Pouring, serving, selling and buying stay manual. The Map button and the Map's Tavern
  card show the orders waiting and the coin piles. Offline catch-up only fills seats (at most 8 hours, at most 3 open orders).
- Gold sinks: catalog (baseValue * 3), room upgrades (level 2: 300 gold, level 3: 800 gold,
  for each room), dungeon gear and potions (section 10), dungeon key 10 gold, seeds and farm
  upgrades (section 10b), smelting fees (section 10c).
- Gem sink (step BG8, prices BG9): packs are bought with gems (config PACKS; the contents are shared/data/packs.json). Packs in
  v1: Random Blocks (5 blocks, 40 gems), Basic Seeds (5 seeds, 30; now the Block Seeds Pack, block seeds only, MOVED-GEMSINK), Common Clothes (3 pieces, 75) and Rare Clothes (3 pieces,
  225). Targets (config BALANCE_TARGETS): the first pack within 45 minutes of a new game (about 25), a Common Clothes Pack
  about an hour and a Rare Clothes Pack about 3.5 hours (K2: was 3) of mixed play at level 3. A
  roll picks a rank first (RANK_WEIGHTS times the pack's multiplier, as for loot), then an item of that rank in the
  pool (blocks.json; crop and block seeds; clothing.json pieces that are hidden until unlocked, each with a rank).
  The first copy of a piece of clothing unlocks it forever; every further copy is a spare (Player.clothingSpares,
  shown as "Spare x2"), which sells for gold (baseValue * config SPARE_SELL = 0.06, so a spare is always worth far less than a pack piece costs) until trading exists. Blocks and seeds
  stack as always. Pack finds count in the Book like everything else. The Packs tab of the Catalog shows, per
  pack: the price in gems, how many things it gives, every possible item with its rank odds in percent and, for
  clothes, how many pieces are still missing. Every buy asks first. Opening plays a short pop, then the items
  float above the head and land in the bag; a new piece says "New!" with a Wear it button.
- No trading between players in v1.
- Every change to gold, gems or items goes through one function and is written to a ledger (ROOM DROPS: reasons 'pickup' and 'drop', section 5).
- THE TAVERN (owner's decision, step 9t; parts A, B, K1 and C are done): the shop room is a tavern (internal kind 'shop'
  and the room id stay; the counter is the bar). BAR GUESTS (TF; OFF since 19 Nov, owner: config BAR_GUESTS_ENABLED = false; when on:) about 30% of single guests stand at a spot in front of the bar instead of sitting (drinks only, 60 s patience, drink 6-10 s on the spot, coins and mug ON THE BAR, a +5% speed tip when handed over within 20 s); you pour as usual and tap the guest or its chip (or Serve all) to hand the mug over from the staff side; the orders strip chips show a bar or table badge, a pouring state and Grab all / Serve all. GUESTS come alone, as a pair or as three, sit on
  free seats at a table, order one drink or dish from the menu, and wait for the player to bring
  it from the bar (taps queue up, at most 3). They eat 20 to 40 s, leave coins and an empty mug or
  plate on the table and walk out; the coins, tip and dish are collected automatically (17 Nov; old piles stay tappable) 
  (nothing is collected automatically; a table spot with coins or a dish takes no new guest). A
  guest who waits about 90 s leaves unhappy without paying. The menu price rule is the shop's
  (tolerance, the four faces); too high = something cheaper or nothing. Drinks are brewed in a
  brewing barrel from crops in real time. (Step S1 removed the market corner and its customers; the stall table, shelves and cases are decor.) Away rule: at most 3 guests sit with an open
  order and they do not walk off. Part C: tap a brewing barrel (the avatar walks next to it) = the Brewing panel (a card per recipe in drinks.json with inputs and what you own,
  time, mugs, value; one brew per barrel; more barrels = more at once; a ready brew is collected by the tap); tap the bar = the Menu panel (tabs Serve and Menu: On/Off,
  the price as information (fixed at the baseValue, L21: no price setting), stock; out of stock = off the menu; an empty menu says how to fill it).
  Tavern texts say Tavern; old saves get one intro toast (introSeen), new games a short line. Details: STEP 9t and 9t C in the notes.
  STEP T1 (the bar with taps, the register and the kitchen; NOTES T1): tap the REGISTER on the bar = the bar's panel (Serve / Menu / Sell) and collected coins fly into it; tap a TAP STAND = the
  Taps panel (2 taps per stand, each holds one brewed drink, at most 12 mugs; Load from the bag by a number or Fill, Unload gives them back; ledger reason 'tap'). A drink is on the menu only while
  a tap holds it (the Menu tab shows the tap levels and a hint to load a tap). 3e FOOD STASH (owner 19 Nov, SAVE 44): a DISH is on the menu only while the FOOD STASH holds a plate: the serving hatch (furniture serving_hatch, stash true; a new game has one in the kitchen annex, old saves get one) has STASH_SLOTS 4 slots of up to STASH_CAP 6 plates of ONE dish; tap it = the Food stash panel (slots on top, cooked dishes in the bag below; ONE CLICK moves a dish each way, no stepper; ledger 'stash'); the stove still cooks into the bag; an open order only reserves a plate, serving fetches it at the hatch; a dish loaded with no menu choice goes on. REFILL LOOP: taps and stash run down per serve; a slot with REFILL_LOW_AT 2 or fewer is low, one that ran dry remembers its item (TavernState.lastLoaded); 'Tap N is empty' / 'Food stash slot N is empty' toasts; Refill all (taps and stash) tops up from the bag. Migration 43 -> 44: an open dish order gives its plate back, the dishes ON the menu move from the bag into the new hatch, other dishes stay in the bag (lunch box). Serving a drink: the avatar walks behind the bar to the taps and waits; the player holds anywhere on the room (OB-1 21 Nov: the whole screen is the pour press, like fishing; a stray tap away from the stand under POUR_AWAY_TAP_MS 180 pours nothing; mouse, touch, Space/Enter/E) and the mug fills (POUR_FULL_MS 1000, was 1400, owner to confirm; ONE gauge, the world one; a rising glug sound, foam past full);
  releasing between POUR_PERFECT_RANGE 0.85 and 1.15 is a perfect pour (a tip of POUR_TIP_RATE 10% of the price in the guest's coins); under or over only misses the tip. The tap drops by one at the release; then the player taps the guest (or its order bubble) and the avatar carries the mug to the table (a clink; not automatic any more, G2; save version 29 adds holding.perfect). An empty tap says "Tap is empty" and the order stays open. Old saves (v23 to v24) get a
  register and a tap stand on the bar (or in the bag, with a toast); the drinks in their bag stay there until loaded.

10. DUNGEON
- Real-time and click-driven in the same top-down view: clicking fast is the game. A run is
  advanced by one pure function, step(run, inputs, dtMs, rng), in fixed 100 ms ticks, so it
  is deterministic and the server can run the same code later. There are no turns.
- Player inputs: click the floor to walk there. Click an enemy to walk next to it and
  attack: each click is one hit, with a 350 ms attack cooldown (clicks during the cooldown
  are ignored, and there is no auto-attack). Drink a potion with a button or the Q key.
  Walking into the exit pauses the run until the player chooses.
- Floor: the dungeon is built from 32x32 px blocks (a block is floor or wall), 40x40 blocks
  per floor, 5 to 8 rooms of 4 to 8 blocks, corridors 1 block wide (some 2), from an integer seed
  (same seed = same floor). A run = 3 floors. Floor 3 has a boss. Each floor has an exit
  (one block).
- LAYOUT (DG1, owner 16 Nov): rooms are templates (rectangle, cross, L, cut-corner, pillared hall, alcove hall, ring, arena; data in shared/data/dungeonRooms.json) of 4 to 8 blocks on a jittered 3x3 grid of zones, joined door to door by corridors of at most DUNGEON_CORRIDOR_MAX (5) blocks, with at least one loop when there are 4 or more rooms. Every floor has side nooks, 1 to 2 dead-end secrets, a vault nook, one landmark and set pieces (dungeonThemes.json); a BEAT (enemy, chest, prop or landmark) lies within PACE_GAP_BLOCKS (7) blocks of every point of the main route. Chest counts, enemy counts, loot tables and the 100 ms tick are unchanged. The mine keeps its old layout. "Rooms" means main rooms (nooks, secrets and vaults do not count). Code: shared/src/dungeon/layout.ts, rooms.ts, themes.ts, pacing.ts.
- Theme in v1: Crypt.
- DUNGEON_ROUND in config switches the size of the dungeon. Round 1:
  MAX_FLOORS = 1, 3 to 4 rooms, only slimes, no mimics, no boss, xp and levels on. Round 2:
  everything in this section (3 floors, 5 to 8 rooms, all enemies, mimics, the boss). Both
  rounds are implemented, and I switch between them in config after playtesting round 1. The setting now is round 2.
- Player: 30 hp, attack 4-6, defense 0, moves 80 px per second (2.5 blocks per second) in
  every direction. Enemies: slime (hp 8, hit 2-3, attack every 1600 ms, moves 40 px per
  second), skeleton (hp 12, hit 3-5, attack every 1200 ms, moves 64 px per second), bat (hp
  6, hit 2-4, attack every 900 ms, moves 92 px per second but half of its moves are in a
  random direction), boss Bone King (hp 60, hit 5-8, attack every 1500 ms, moves 54 px per
  second). All speeds are in config.
- Enemies chase the player if within 192 px (6 blocks), using the navigation code of
  section 6 on the dungeon blocks (16 px cells, DUNGEON_NAV_CELL, no avatar radius), otherwise
  they idle. When within 40 px (ATTACK_REACH) of
  the player, an enemy starts an attack with a wind-up (it flashes) whose length is PER ENEMY
  (config ENEMIES windupMs; Q9 tell tiers 1 Dec, OWNER OPEN: slime 900, skeleton 650 (a mimic
  too), bat 450, Bone King 900 ms, were 700 / 550 / 450 / 650; the Parry skill adds its ms; the
  hit lands on the first 100 ms tick at or after the wind-up, so 650 lands at 700; the windup
  event carries ms). If the player is more than 48 px away at the end of the wind-up, the attack
  misses, and a hit landing inside a dodge roll's safe window is 'dodged'. Then it waits for its
  attack cooldown. Moving away at the right moment, or rolling, is how a player dodges.
- FIGHT CONTROLS (owner Q9-Q11, 1 Dec; shared/src/dungeon/combat.ts; the crypt and the dig mine):
  DODGE (input 'dodge' with an optional direction; button or Space / Shift): a straight roll of
  DODGE_DIST_PX 48 over DODGE_ROLL_MS 250 (exact run times, spread over the ticks it overlaps,
  stops at walls), no enemy hit lands for DODGE_SAFE_MS 250 from its start, the next roll
  DODGE_COOLDOWN_MS 800 after the start; no walking or hitting during it; without a direction
  it goes along the walk, else away from the nearest (winding-up) enemy, else down. ATTACK BUTTON
  (input 'attack' { id?, hold? } and 'attack_release'; button or F): the given enemy, else the
  nearest within ATTACK_AUTO_REACH 56 px (none = event no_target), then the click_enemy rule
  (step in to 40 px, one hit if the cooldown is ready); HOLD repeats at the exact weapon cooldown
  until release, a walk or dig, or the target's death. All numbers OWNER OPEN. No jump button.
- Loot goes into a run bag with 12 slots. Each different furniture item takes 1 slot,
  materials stack up to 10 per slot, gold and potions take no slot. A full bag means leaving
  something behind. GROUND DROPS (OB-8, 21 Nov): dig-mine ore and crypt enemy drops land on the
  ground (shared/src/drops.ts) and fly to the avatar inside DROP_MAGNET_PX (64; gold and gems 80)
  after DROP_PICKUP_DELAY_MS (350), both OWNER OPEN; a drop the full bag refuses stays on the
  ground; Leave and Go deeper sweep every drop into the bag (what does not fit is left behind),
  death in the crypt loses them, 0 hp in the mine counts them like the bag. Chests, gold and gem
  piles are unchanged.
- Every floor has an exit. At the exit the player chooses: Go deeper (the bag stays at risk)
  or Leave (the bag is banked and the run ends). In round 1 there is no deeper floor, so the
  exit only offers Leave. Killing the boss on floor 3 banks the bag. Dying loses all items
  in the bag and half the gold found in this run. Gold already in the wallet is never lost.
- A run costs 10 gold (the dungeon key). If the player has less than 10 gold the run is
  free, so nobody gets stuck.
- Going down the stairs heals 30% of max hp.
- Gear stays forever. (Until step 9c it was bought with gold in the Blacksmith panel: iron_sword
  150 gold, leather_armor 120 gold. Now see section 10c: the iron sword is 7-9.) Health
  potion: 20 gold, heals 15 hp instantly, 1 second cooldown between potions, carry max 3.
  From step 9c the forge (section 10c) takes over weapons and armor: the iron_sword and
  leather_armor are no longer sold for gold but made from bars. Potions stay for sale.
- From step 9b the player can also bring food from the farm (section 10b).
- Each room except the spawn room has 0 to 2 enemies. (The balance check was made with
  tile-based movement, so the simulation in step 8 must be run again.) Enemy hp on floor n
  is multiplied by (1 + 0.25 * (n - 1)), rounded up; not the Bone King's, which always has 60
  hp (owner's decision after step 8, config BOSS_HP_FLOOR_SCALING = false). Each floor has 3 to 5 wooden chests and
  a 40% chance of one banded chest. Surviving is the job: enemies are the danger, chests are
  the reward.
- Loot tables are data in shared/data/loot.json: { id, rolls, drops: [{ item, min, max,
  weight }] }. Rolls use an rng that is passed in.
- DROPS BY RANK (owner's decision, step 9e): every drop row in a loot table has a rank. A roll
  first picks a rank (config RANK_WEIGHTS: common 75%, rare 20%, ultra_rare 4.5%, legendary
  0.5%, times the table's rankMultiplier: banded chests, mimics and bosses shift the odds up),
  then one of the table's drops of that rank by weight. A rank a table does not have falls to
  the next lower one.
- Loot: wooden chests roll 2 drops each (mostly gold, then materials; rare: a bigger pile of
  gold or a crystal; ultra rare: a crypt furniture item, 5%). A banded chest (id golden_chest, shown as "Banded chest") rolls 3 drops with
  better odds (more crystal, about 11% crypt furniture). 1 in 8 wooden chests is a mimic: it looks like a normal chest, but when walked
  onto it turns into a skeleton, and when it dies it drops a banded chest's loot. The boss
  floor always ends with a banded chest next to the exit, and the Bone King also drops 1 to
  2 throne_piece. Each kill gives xp (slime 3, bat 4,
  skeleton 5, mimic 8, Bone King 40) and has a 10% chance (RARE_DROP_CHANCE) of one drop from
  the enemy's own table (step 9e; the Bone King always drops): one new material per rank.
  Slime: slime gel, sticky core, royal jelly, slime crown. Bat: bat wing, echo fang, moon
  membrane, night pearl. Skeleton: bone dust, rusty buckle, grave ring, ancient skull. Mimic:
  chest hinge, mimic tongue, gilded lock, greedy heart. Bone King: royal bone, king's seal,
  crown shard, king's heart. They sell in the shop, and each enemy has a trophy recipe: slime
  jar, bat wing fan, skull trophy, toothy chest, king's banner.
- THE BOOK (owner's decision, step 9e): a collection book of everything the player ever found
  (tabs Materials, Furniture, Food and crops, Enemies). Never seen = a grey silhouette and
  "???". Filling 25 / 50 / 75 / 100% of a tab gives gold (and later a hat, step 9g).
- ADDED 4 Dec (LW13 BOOK OF THE LAND, behind ?life=1, NOTES LW13): a LAND tab lists the 7 landmarks, 5 lantern glimmers and 3 daily find kinds (COUNTED, facts from the save, 15 entries) and 4 critters + 4 weathers as SIGHTINGS (this device only, never counted). It is not a BookTab: no part of the whole-book percent or the skill points. Its 25 / 50 / 75 / 100% steps pay NOTHING yet (milestones; OWNER OPEN: 30 / 80 / 160 / 350 gems proposed, shared/data/bookLand.json). No SAVE bump (Player.seen 'find:<kind>').
- CHANGED 18 Nov (owner, MG-2): the level cap is 12; the total xp for levels 9 to 12 is 620 / 830 / 1090 / 1400 (hp and attack rules unchanged). MG-1 skill points: shared/src/skills.ts, data shared/data/skills.json (32 nodes), 1 point per level from 2 plus 1 per Book reward taken (max 4), derived, respec 3 free then 100 gold, GameAPI getSkills / buySkill / respecSkills; no UI or rule reads the stats yet (docs/PLAN-MINIGAMES.md).
- CHANGED 19 Nov (manager accepted docs/PLAN-SKILLTREE.md, numbers [OWNER] proposals; SK-1 + SK-2, SAVE 43): the level cap is 30 (levels.json; 1 to 12 unchanged, then 1740, 2120, 2540, 3010, 3530, 4110, 4750, 5460, 6250, 7130, 8110, 9200, 10410, 11750, 13240, 14890, 16720, 18750); after level 12 a level gives only +1 max hp and no attack. Xp comes from every loop (shared/data/xp.json: order 2 (+1 perfect), brew 4, dish 1, harvest 1/3/8/20, first splice 15, fish 2/5/12/30, tree 2, ore 1, rare block 10, mine exit 5, floor exit 5, new Book entry 2, quest/achievement 10, blocks 0). The skill tree is v2: one graph of 92 nodes (hub, 7 branches tavern/kitchen/farm/fishing/mining/dungeon/home, rings 1..5, keystone pairs, capstones at level 20, 7 bridges), PoE-style buy rule (linked + ring gate [0,3,7,10,14] on the inner rings + level + choice + live), points 1 per level from 2 + Book (max 4) + 1 per 5 achievements (max 5) = 38, undo free, leaf unlearn 10 gold x ring, respec free reset (SAVE 43) then 3 free then 25 gold x level; only nodes whose stat a rule reads are live (shared/src/skillRules.ts HOOKED_STATS); GameAPI adds unlearnSkill.
- XP and levels: levels 1 to 8, thresholds in shared/data/levels.json (total xp for level 2
  to 8: 15, 40, 80, 140, 220, 320, 450). Every level gives +3 max hp, and every even level
  gives +1 attack (added to both ends of the damage range). Xp counts the moment an enemy
  dies and is kept even if the player dies later, so a failed run is never wasted. Only the
  bag and half the run gold are lost on death. Level up shows a short flash and full heal.
- Materials (they exist from step 5): bone (4 gold), cloth (6), crystal (15), wood (3), plus
  throne_piece (10, boss only). Crypt furniture is not in the catalog. It is crafted from
  materials (recipes in shared/data/recipes.json): bone_chair (6 bone + 2 wood, baseValue
  20), skull_lamp (5 bone + 1 crystal, baseValue 25), coffin_table (12 bone + 4 wood + 2
  cloth, baseValue 40), wall_torch (3 wood + 1 crystal, baseValue 15), bone_throne (5
  throne_piece, baseValue 120). Two recipes make a style instead of an item:
  crypt_flagstones (a floor, 8 bone + 2 crystal) and bone_wall (a wall, 10 bone + 4 cloth).
  They unlock that style forever and are not in the catalog. Crafting costs more than the
  item sells for, so crafted pieces are for showing off. The one exception is bone_throne (5
  throne_piece are worth 50 gold, the throne 120): it is the boss reward (owner's decision
  after step 8).

10b. FARM (step 9b)
- A third place next to the hotel and the shop: an outdoor plot. Same top-down renderer and
  rules as a room (kind 'farm'), with a grass floor, a fence or hedge in place of the back
  wall, and the door at the bottom. Sizes: level 1 576x384, level 2 704x480, level 3 832x576
  (upgrade 200 / 600 gold). The farm is unlocked from the start.
- BG6 CHANGED THE FARM (owner's request): it is free-form. The fixed plots are gone; the only fixed thing
  is the cooking pot (K1: removed, nothing is fixed in the farm now). SOIL is a floor style ('soil', styles.json, free): a new farm has a 6 x 2 patch
  (config FARM_START_SOIL); Room > Paint soil paints soil, painting grass over it removes it (a cell with a
  plant stays soil). Decorations, paths and fences (blocks) go anywhere else.
- SEEDS: every block (blocks.json seedId `<block>_seed`) and every crop (crops.json seed) has a seed item
  with a seed icon in its colours; they stack in the bag and the hotbar. Basic crop seeds are sold in the
  Catalog (Seeds tab, gold); block seeds drop from broken blocks (BLOCK_SEED_CHANCE), harvests (SEED_BACK_CHANCE)
  and splicing (BG7). The glowcap spore still only drops in the dungeon.
- PLANTING (SG4): any seed that does not grow a food crop may also go on a BLOCK cell (the block stays, the plant sits on its top face; hotel, tavern and farm); food crops need soil or a block with soilHost (dirt, rich soil); a block with a plant cannot be punched; PLANTS_ROOM_CAP: farm 80, hotel 16, tavern 8.
- PLANTING: select a seed in the hotbar and tap a free soil cell of a farm room within BLOCK_REACH cells (farther:
  the avatar walks closer first; holding still 300 ms and dragging plants a line). One plant per cell. A plant
  blocks its cell like a small block (nav grids rebuilt, never on the door zone, furniture, an avatar
  standing still, nor where it would shut the door off). Plants are Room.plants { seed, plantedAt, readyAt }.
- GROWTH: 3 stages in real time, also while the game is closed (times passed in, no Date.now in shared/): sprout
  (first half), small plant, full plant. Grow time by RANK of what grows (config SEED_GROW_MS): common 2 min,
  rare 20 min, ultra_rare 3 h, legendary 12 h. No watering. A full plant waits until punched, no rotting.
- HARVEST: punch the full plant (one hit, cooldown BLOCK_HIT_COOLDOWN_MS 250, hold to repeat): SEED_YIELD blocks
  or crops by rank (common 2-4, rare 2-3, ultra_rare 1-2, legendary 1), SEED_BACK_CHANCE (30%) for the seed (K2, 30 Nov: the ten BASIC TERRAIN blocks, blocks.json `basic` = dirt, clay, stone, sandstone, rich soil, planks, brick, thatch, hay bale, wicker, give BASIC_SEED_GUARANTEED 1 + BASIC_SEED_EXTRA_CHANCE 10% instead, so they multiply: 1.1 per harvest, at most 1.5 over the whole lineage), and
  gemDrop('harvest', rank) gems (GEMS.harvest 30%; crops, drinks, furniture and clothes only: a block-seed harvest and every block broken in a room pay NO gems; mine and crypt drops are unchanged). The plant goes, the cell is free again; its items pop out as ROOM DROPS (section 5). Punching an unripe plant does nothing
  (a shake and "ready in n min"), so a tap never destroys it. All results go through the gains list and ledger
  (reasons 'plant', 'harvest'). Pure functions: plantSeed, growthStage, harvestPlant, hitPlant (shared/src/farm.ts).
- SPLICING (BG7): select a seed and tap a planted, unripe, not yet spliced cell: the second seed is used up and
  the cell grows the NEW seed of the pair (SG1, the GENERAL RULE shared/src/spliceRule.ts: a pure hash of the sorted pair key picks the result by category and rank from the pools, rank = the higher input, one up in 1 of SPLICE_UP_ONE_IN pairs, at most SPLICE_RANK_CAP; the hand-authored SPECIAL recipes shared/data/splice.json { a, b, result }, a + b = b + a, about 40
  recipes, win; chains of 2 to 3 steps, a result is never lower in rank than the lower input). The clock restarts:
  readyAt = now + max(grow time of both, SEED_GROW_MS by rank) + SPLICE_BONUS_MS (config, 1 min). No random
  failure: a pair not in the table, and a seed with itself, answer "nothing happens" and take nothing. A ripe
  spliced plant is harvested by punching: exactly the result seed (no seed back), a SPLICE_BONUS_CHANCE (25%)
  chance of one block or crop of either seed, gemDrop 'splice' (result rank). Splice seeds (spliceSeeds.json) grow
  a drink or good, a furniture item (to the inventory) or a clothing piece (unlocked forever; a repeat harvest
  gives the seed back). The Book's Splice tab: found recipes "[a] + [b] = [result]", the rest "???" with one
  ingredient shown once that seed has been seen; a recipe is found when its result is first harvested
  (Player.splicesFound); 25 / 50 / 75 / 100 % pay gold and gems (bookRewards.json). Quest hint 6 teaches it.
- Crops (shared/data/crops.json): turnip (seed 4 gold, worth 10), potato (seed 6, worth 16), carrot (seed 8,
  worth 22), pumpkin (seed 15, rare, worth 50), glowcap mushroom (no seed for sale; 1 glowcap spore drops from 5%
  of dungeon chests; ultra_rare, worth 40). crops.json growMinutes is LEGACY (only the save migration uses it).
- MIGRATION (save 15 -> 16): each old plot became a soil cell (snapped to the cell grid), each planted crop a plant
  with the same crop, planting time and time left; crops and seeds in the bag are unchanged (same ids); GameState.farm
  is gone; a toast explains the new farm once.
- Cooking (CHANGED IN K1, owner 15 Nov): there is no cooking pot in the farm any more. You cook on a STOVE in the tavern:
  furniture 'stove' (1 cell, 32 x 32, a warm light, placeIn 'shop', rank common, baseValue 40 so 120 gold in the catalog; a
  new game starts with one on its start spot next to the bar, shared/data/roomShapes.json shopStart.stove). A stove cooks ONE
  batch at a time: 1 to STOVE_BATCH_MAX (4) dishes of one recipe; the time is per batch (food.json cookMs, default config
  COOK_MS by rank: common 1 min, rare 3 min, ultra_rare and legendary 5 min; roasted turnip 20 s, potato stew 1 min, grilled
  perch 30 s, carrot soup and carp stew 2 min, pumpkin pie 3 min, glowcap broth 4 min, eel pie 5 min). The crops of every
  dish leave the bag when the batch starts (ledger 'cook'); the batch cooks in real time, also while the game is closed
  (TavernState.cooks { stoveUid, food, qty, readyAt }, time passed in); a tap on the stove collects the dishes (ledger 'cook',
  a gains list for the popup). Nothing is collected automatically; no burnt-food rule; a stove that is gone gives the
  crops of its batch back; a stove picked up into the bag keeps its batch. More stoves cook batches in parallel. A tap on a
  stove in play mode: the avatar walks next to it (STOVE_REACH_PX), then a ready batch is collected, else the Cooking panel
  opens. THE KITCHEN (T1): a staff-only KITCHEN ZONE (shared/data/roomShapes.json `kitchen`, a cell rectangle per tavern shape and level; level 1 a small corner right of the bar around the stove, levels 2 and 3 grow it)
  keeps guests out (npcGrid and tavernSeats); the owner may build in it. Kitchen furniture (placeIn 'shop', catalog): prep_table (surface, 2 x 1 cells), pantry (shelf with crop colours), sink,
  serving_hatch (decor that marks the pass). Each prep_table inside the zone and sharing an edge with a stove inside the zone adds +1 dish per batch (config PREP_BONUS, at most +2; fixed when the
  batch starts; a stove outside the zone works without it). Dishes feed the lunch box (effects unchanged), the tavern menu (guests order them). Old saves
  (migration 20 -> 21) get one stove in the tavern on its start spot (else in the bag) and a toast. Recipes (shared/data/food.json): roasted turnip (1
  turnip; heals 8 hp), potato stew (2 potato + 1 turnip; heals 15 hp), carrot soup (2 carrot
  + 1 potato; +1 attack for the rest of the run), pumpkin pie (1 pumpkin + 1 carrot; +10 max
  hp for the run), glowcap broth (1 glowcap + 1 potato; attack cooldown 350 -> 300 ms for the
  run).
- In the dungeon: the player takes up to 3 food items in a lunch box (separate from the 3
  potions). A food button eats the next item. Healing food has the same 1 s cooldown as
  potions; each buff kind works once per run. Food in the lunch box is lost on death, like
  the bag.
- Crops and food are also goods for the shop (category 'food' for the customers).

10c. MINE (step 9c; MG-3 replaced the rock visit with the DIG MINE, see docs/NOTES.md MG-3)
- CAVE FLOORS (current since MINE CAVES slice 3, 2 Dec; docs/PLAN-MINE-CAVES.md): every depth is a 40 x 40 floor of open caves joined by 2-wide tunnels, a bedrock rim, rock and ore NODES standing on the floor (the dig rules below apply to them), the ladder down hidden under one rock (glint + HUD arrow after 4 nodes on depth 1, 10 deeper, 3 min, or all enemies dead). Ore share of the nodes 0.27 + 0.02 per depth (max 0.47): a focused hour gives the old dig mine's ore +-15% (caveSim gate in balance.test). Xp: ore 1 each, rare block 10, the ladder (exit) 5, 1 per 5 plain rocks. An old dig visit in a save ends on load with everything banked.
- DIG MINE (before 2 Dec): a 48 x 64 block cave from a seed with 4 to 7 open pockets, the spawn at the top and the exit at least 40 blocks away; every other block is solid (stone with a dirt band, ore veins
  by weights per depth, 0 to 2 rare blocks from depth 2 at least 6 blocks off the cheapest route, bedrock border). Tap or hold on a block to dig it (pickaxe cooldown 400 ms, hits per kind in
  shared/data/mineBlocks.json; a broken block drops its ore; stone, dirt and clay only now and then and never into a full bag). No lantern timer. Leave any time; at the exit Deeper goes to depth 10 at most.
  Cave-in tiles (tell 700 ms, 4 damage if you still stand there), slimes and bats in pockets, none within 5 blocks of the spawn. 0 hp = carried out, half the ore lost.
- (The text below is the old rock mine, kept for the record.)
- A fourth place, unlocked at player level 3 (a hint tells the player when it opens). Built
  from the dungeon code: 32 px blocks, the same step() style in fixed 100 ms ticks, a new
  small layout from a seed every visit (2 to 3 rooms). Cooler, rocky look; lanterns as the
  warm accent.
- A visit is free and lasts as long as the lantern burns: 4 minutes (config), shown as a bar.
  When it runs out the player walks out with everything. Leaving early is always allowed.
- Rocks instead of chests: copper rocks (3 hits), iron rocks (5 hits), mithril rocks (8 hits,
  only from mine visit 5 on, or a deeper second room later). Mining: tap a rock to walk next
  to it and swing; each tap is one hit with a 400 ms pickaxe cooldown, so tapping fast is
  the game here too. A broken rock drops 1 to 2 ore; 5% chance of a gem (sells for 60).
- Pickaxe tiers: basic pickaxe (start; mines copper and iron), steel pickaxe (forge: 5 iron
  bars + 2 copper bars; mines mithril, each hit counts double).
- A few weak enemies (slimes and bats, 0 to 1 per room) keep it tense. If hp reaches 0, the
  player is carried out and loses half the ore of this visit; nothing else is lost.
- Forge (the Blacksmith panel gets a Forge tab): smelt 3 ore into 1 bar (copper bar, iron
  bar, mithril bar) for a small fee (2 / 4 / 8 gold).
- Weapons (attack range): starting sword 4-6; copper sword 5-7 (4 copper bars); iron sword
  7-9 (5 iron bars + the copper sword); mithril sword 9-12 (5 mithril bars + the iron sword).
- Armor (damage taken per hit, minimum 1): leather armor -1 (3 copper bars); iron armor -2
  (5 iron bars + leather); mithril armor -3 (5 mithril bars + iron armor).
- Each upgrade replaces the previous piece. Gear stays forever. All numbers in
  shared/data/forge.json and config. Ore, bars and gems are shop goods (category
  'materials').
- After step 9c the dungeon simulation is run again with the gear tiers and food, and the
  survival targets per tier are checked.

10d. LAKESIDE (step 9f)
- A fifth place on the Map, open from the start: an outdoor room (kind 'lakeside', 576x384, one
  level) with grass and a hedge like the farm, an organic POND (A3, 19 Nov: a vertex grid of terrain levels grass / sand / shallow / deep,
  config LAKE_LEVELS, drawn with corner-mask tiles; water cells block walking, shore cells do not) of about a fifth of it, a
  5-cell wooden pier (walkable) reaching into it, 8 trees and some bushes. Daylight (no shade, no light pools). Not
  buildable in v1 (no furniture, no upgrade, no styles).
- WOODCUTTING: tap a tree: the avatar walks next to it and swings; each tap is one swing, with a
  400 ms axe cooldown (tapping is the game; taps during the cooldown are ignored). A tree falls
  after 5 hits and gives 2 to 3 wood plus, by a rolled rank (RANK_WEIGHTS): resin (rare), amber
  (ultra_rare), golden acorn (legendary). A stump is left; the tree grows back after 5 minutes of
  real time (time passed in, also while the game is closed). Wood stays a dungeon drop too. Axe
  tiers at the forge: basic axe (start), steel axe (5 iron bars + 2 copper bars; each hit counts
  double).
- FISH RECORDS (owner 30 Nov, SAVE 47): Player.fishRecords[fish] = best { cm, g, at }, set when a catch is banked (bankCatchResult: 'first' catch vs 'record'); shown on the catch card and in the Book ('Best: 45 cm, 1.5 kg'); display only, never changes a payout. PICKUP FILTER: device setting 'Pick up: Everything / Rare and better'; with Rare and better the magnet skips common room drops (walking onto them still takes them).
- FISHING: tap the water (from the shore or the pier): the avatar walks to the NEAREST cast spot BY PATH
  LENGTH (shore or pier; A3: path + CAST_AIM_WEIGHT x the distance to the tap, never round the pond) and casts toward the tap. The bobber floats 2 to 8 s (rng), then dips with a "!" for 700 ms (shorter for rarer
  fish): tap in time to hook. BOBBER DIP (J10, 21 Nov): at the bite the bobber goes UNDER the water for that window (ring, sound,
  phone buzz); tap while it is under = hooked; a tap or press while it still floats (nibbles too) = 'early': the line comes up,
  nothing lost, the next cast waits FISH_EARLY_LOCK_MS (800 ms), so fast tapping never hooks; after it comes up = 'missed'. THE REEL (owner's change after the first playtest, like Stardew
  Valley and Pixel Worlds): a bar with a fish swimming back and forth and a green catch box.
  HOLD (the button, the bar or Space) pushes the box to the right, a tap kicks it, and it falls
  back to the left by itself. While the fish is inside the box the catch bar fills; outside it
  drains. Full = caught, empty = it escapes. Rank sets the strength: a common fish is slow and
  forgiving, a legendary one swims fast, in bursts, pauses and sudden jinks (never one tempo), and drains the bar faster; with the basic rod a legendary is near impossible, a better rod and the fishing skills make it fair. Missing
  loses nothing. All timing is in one pure function, step(session, inputs, dtMs, rng), in 50 ms
  ticks (shared/src/fishing.ts).
- RODS (forge): basic rod (start), copper-reel rod (4 copper bars), mithril rod (4 mithril bars,
  after the copper-reel rod). A better rod makes the catch box wider and lets it fall slower, and
  shifts the rank odds toward rare, ultra rare and legendary catches.
- CATCHES (shared/data/fish.json): 12 fish (5 common, 4 rare, 2 ultra_rare, 1 legendary) and 6
  fished-up things: old boot and driftwood (common), shell and glass bottle (rare), pearl
  (ultra_rare), sunken crown (legendary). Fish have a size in cm; the Book keeps the biggest.
- Fish are shop goods (category 'food'); three more recipes at the stove use them: grilled
  perch (heals 12), carp stew (+1 attack), eel pie (+10 max hp).
- LAKE FURNITURE (crafted, not in the catalog, theme 'lake', category 'lake_furniture'): fish
  tank (stands on a surface, a fish swims in it), mounted fish and fishing net (wall), shell lamp
  (a light), driftwood bench (2 seats), anchor, pearl chandelier (a light), the sunken throne (needs
  the sunken crown), and a lake floor (lake_pebbles) and wall (reed_wall).
- The Book has a Fish tab (fish and fished-up things, grey until caught), and the trees' drops
  are under Materials.

11. NETWORK (step 10 onward)
- WebSocket, JSON messages { t: string, ... }.
- Client to server: auth, enter_room, walk, chat, place_item, move_item, pickup_item,
  set_price, shelf_put, shelf_take, buy_catalog, dungeon_start, dungeon_input, report, mute.
- Server to client: room_state, avatar_joined, avatar_left, avatar_path, chat, item_added,
  item_moved, item_removed, wallet, inventory, shop_update, dungeon_state, error.
- The server validates everything: ownership, coordinates, ranges, text length (chat max 120
  characters), rate limit (10 messages per second per connection).
- Movement: the server sends the full path once. Clients animate it.
- HTTP: POST /api/register, POST /api/login, GET /api/catalog.
- Database (SQLite): users, wallets, furniture_items, rooms, shops, shop_slots,
  dungeon_runs, reports, bans, ledger.

12. ART
- View: top-down with a slight front angle. Every object shows its top and its front. No
  isometric angle, no heavy perspective.
- Look: a cozy medieval tavern, like the mood reference in docs/mood.png. Warm wood browns,
  orange candlelight, deep red and green accents, many small props (candles, barrels, mugs,
  banners, antlers, plants), dark warm outlines instead of pure black. The hotel and the
  shop use these warm colours. The crypt dungeon is the opposite: cool and dark (blue,
  purple, grey) with a few warm lights like torches, so it feels like another place.
  Original art only: the mood reference is never something to copy or trace.
- Scale: like the classic hotel games, so characters and furniture have room for detail.
  Avatars are slim with normal proportions, not chibi.
- The full style sheet (outline, light, color rules, sizes) is in docs/STYLE.md, created in
  step 6. Placeholder art follows its sizes now.
- Palette: Endesga 32 (32 colors, by Endesga) from Lospec,
  lospec.com/palette-list/endesga-32. The hex list lives in shared/palette.ts and nowhere
  else, so switching to a bigger warm palette (for example Resurrect 64) later means
  changing one file. If you cannot download the list, ask me to paste it. Final sprites use
  only the palette.
- ITEM ICONS (step BG2): every item (materials, ore, bars, crops, seeds, food, drinks, fish and
  fished-up things, gear and forge pieces, clothing, furniture) has icon: { shape, colors[] } in
  its data file: a shape from the fixed ICON_SHAPES list (shared/src/icons.ts) and 1 to 3 Endesga
  palette NAMES (PALETTE_NAMES in shared/palette.ts; no hex in data). One function drawIcon
  (client/src/render/drawIcon.ts, pure pixels in iconPixels.ts) draws it on a 32x32 square: flat
  fills, light from the top-left, 1 px dark warm outline; the rank only adds a frame in RANK_COLORS.
  Within one group no two items share shape + colours (tested). These are rough placeholders: real
  pixel art replaces the drawing per item in phase 4.
- Light comes from the top-left: top faces lightest, left faces medium, right faces darkest.
  1 px dark outline. No anti-aliasing.
- Sizes (px): avatar 32x64. Chair 32x48, table 64x56, sofa 80x56, bed 64x80, bookshelf
  56x80, lamp 24x48, plant 32x48, rug 80x56, barrel 40x48, crate 40x40, bench 64x40, desk
  64x56. Chests 48x40. (Since BG1 the FOOTPRINTS are whole cells; these are art sizes.) The
  anchor of every sprite is the bottom center of its footprint.
  Floors are a seamless 64x64 texture. The wall band is 64 px tall and repeats sideways.
  Dungeon blocks are 32x32. Icons for loot and materials are 32x32.
- Until real sprites exist, art is drawn in code from boxes. Placeholder shading may compute
  its own shades.
- Sprite sheets: PNG + JSON (frame name -> x, y, w, h, anchor). Nearest-neighbour scaling
  only.
- UI: HTML/CSS over the canvas. Free open-license pixel font, hosted locally. The screen
  layout (info panel top-left, icon buttons on the right edge, hotbar bottom-center, debug
  tools in Settings), the frame style and the interaction patterns are in
  docs/UI-REFERENCE.md. Read it before any step that adds or changes UI, and put new buttons
  and panels where it says.

13. SAFETY AND PRIVACY
- Accounts need only a username and a password. No email, real name or birthday.
- GUEST-FIRST (L8, built behind a flag, OFF; docs/PLAN-GUEST-ACCOUNTS.md): a nameless guest save per device on the server (13+ line first, OWNER OPEN), no public name / sharing / visits / chat / trade until the upgrade to username + password (same account, nothing lost), a one-time recovery code stored only as a hash, guests removed after 60 days without play (PB_GUEST_INACTIVE_DAYS).
- Chat: word filter, report button, per-player mute, rate limits. Room owners can set a room
  to private.
- No private messages and no friend requests in v1. Chat is public inside the room you are
  in.
- No email is stored, so there is no password reset by email. An admin can set a new
  password.
- The game is for ages 13 and up. The register screen has a checkbox 'I am 13 or older' and
  collects no other age data. Rules differ by country, so check them before launch.
- No real-money purchases. Loot comes only from play. The one random thing that costs something is a pack
  (section 9, BG8), allowed only under these FAIRNESS RULES (owner's decision): (1) gems are earned in play
  only, never bought with money; (2) the contents and the rank odds are shown on the pack card before
  buying; (3) duplicates are allowed: extra copies are spares, sellable for gold (and later tradable); (4) no
  timers, limited-time offers, daily limits or streaks that push buying. Anything else random that costs
  something needs the owner's yes.
- Online is open to everyone since 7 Dec (owner: no invite word, no tester gate).

14. WORKING RULES FOR YOU (the AI)
- Do one step at a time. Do not build things from later steps.
- Keep files small and named by purpose. Constants go in shared/config.ts, not in code.
- Before you finish a step: run the type check and the tests, then tell me how to run the
  game and what to try by hand.
- If a request conflicts with this brief, tell me and ask. Do not silently change the brief.
- If I paste an error, find the cause first, then fix it. Do not rewrite unrelated code.
- Before coding a step, write a short plan (the files you will touch and the order) in at
  most 8 lines. Write the tests for the rules first or together with them. Before you say a
  step is done, run the full test suite and the type check.
- Before writing a system yourself (hit testing, sprite sheet loading, a ticker, path
  helpers), check whether PixiJS or another library we already use does it. If it does, use
  it and tell me.
- At the end of each step, update the CURRENT STATE in CLAUDE.md (at most 15 lines) and any
  rule that changed (in CLAUDE.md and docs/BRIEF.md), and put new files, conventions and
  measurements in docs/NOTES.md under the right heading. Keep CLAUDE.md under 250 lines. Out of
  date notes confuse later sessions.
- The order of work is docs/ROADMAP.md. Step prompts are in docs/NEXT-STEPS.md. Details of
  earlier steps are in docs/NOTES.md: read the part you need, not the whole file. After each
  step, tick it in docs/ROADMAP.md.
- Do not generate art with any tool unless I ask for it in that step.
- I work with Claude Code on my phone or on my PC. The repo is on GitHub and every push to
  main is deployed by GitHub Pages (https://bithus.github.io/pixel-hotel/), so I can test the
  game on my phone through that link. Commit and push at the end of every step.


15. THE BLOCK WORLD (PLANNED, owner's decision 15 Nov; full design docs/BLOCKS-PLAN.md)
BG1 to BG3 A and BG5 are built (sections 4, 5, 9 above); the rest is not. When a BG step builds a part, it moves that part into the sections above and
changes them (4, 5, 6, 7, 9, 13). Until then sections 4 to 7 and 13 stay as written.
- Inspiration: Growtopia and Pixel Worlds (block grid, punching, seeds, splicing, gems, packs,
  locks and access, visit by name), next to Travellers Rest and Habbo. Never copy names or art.
- Building per cell: BUILD_CELL 32 px; rooms, floors, floor furniture and navigation on cells.
  Wall items (OA-10) are freely placeable anywhere on the back wall band, free in x and y (4 px snap, Shift = none); the stored y is the height.
- Hold to repeat: hold the mouse or a finger on a block, plant, rock or tree to keep hitting at
  its cooldown (not in the dungeon fight, not in fishing); in play mode dragging never pans (the camera is locked; Look around in More pans, build mode pans).
- Blocks: place and break by hits; drops, seeds, gems. Seeds grow in real time; two seeds splice
  into a new one (fixed table). Farming = plant and punch.
- Gems: second currency, dropped by everything, not tradable, never bought with real money.
  Gold stays the tavern money. Packs (random blocks, seeds, common clothes, rare clothes) cost gems;
  odds shown; clothes packs never repeat owned pieces.
- Items are coloured squares with a rough shape (drawn in code) until real art.
- Everything you gain floats above the avatar's head for about 1.2 s (icon + count, rank colour).
- Social (online, phase 6): room names and visit-by-name, a lobby, locks and access lists, signs,
  portals; friends, guilds and trading only later with new safety rules.
- Cooking happens in the TAVERN (owner, 15 Nov): a stove in the tavern cooks batches in real time from
  crops; dishes go on the menu, and in the lunch box. The garden has no pot. (Step K1, done.)
- Brewing and RIPENING (owner, 15 Nov): drinks brewed in the barrel can ripen in casks on a keg rack in real time:
  fresh -> aged -> vintage, worth more, ordered by taste guests; limited cask slots. (Step K2, after 9t C.)
- THE SHOP IS RETIRED (owner, 15 Nov): the shop is the tavern. No loot customers, no stall selling. Items are
  for use (cook, brew, craft, gear, build, plant, splice); surplus is sold by tapping at the trader (Sell tab on
  the bar, low rate). Gold comes from guests, dungeon run gold and the trader; gems from play and a small tavern tip.
  (Step S1 is done, NOTES S1; S2 the trader and S3 the rebalance follow.)
- THE BAR AND THE KITCHEN (owner, 15 Nov; step T1 is DONE, NOTES T1): the bar carries a REGISTER and TAP STANDS (2 taps each, 12 mugs per tap, loaded
  from the bag; drinks are served by pouring); the KITCHEN is a staff-only zone with prep tables that enlarge stove batches. K2 (ripening) puts casks on the taps next.


## MOVED FROM CLAUDE.md (3 Dec 2026): long paragraphs, verbatim original text
CLAUDE.md keeps a short form of each and points here as MOVED-<tag>.

### MOVED-CAMERA
- screenToWorld(p) = p / zoom + camera, worldToScreen(p) = (p - camera) * zoom. Zoom is free from
  0.5 to 4 (pinch, wheel), smooth during the gesture; after it, it eases (0.15 s) to the nearest
  zoom where zoom * devicePixelRatio is whole (or the overview zoom if closer) and the camera
  snaps to whole device px. The canvas renders at full devicePixelRatio. Overview zoom = the
  largest where the whole room fits (at least 0.5; else the camera follows the avatar). 3D FREE LOOK INDOORS (owner decision 4 Dec, wins over CAM-LOCK below in the 3D rooms: tavern, hotel, cellar, farm and every room on the same rig): TWO FINGERS pan the view by their midpoint (12 px dead zone, so a pure pinch or twist never pans; pinch zoom and twist keep working in the same gesture); PC: the middle button or SHIFT + left drag pans (Shift also pans over a waiting pour or a block; WASD / arrows walk, right-drag turns, Z / C turn: unchanged); the view centre is clamped to the room + PAN_MARGIN 2 units; the camera EASES back onto the avatar (critically damped, RECENTRE_SMOOTH_S 0.25 s, never a snap) when the player acts (a room tap: walk, use, sit, serve; a pour, punch or cast press; the stick), the avatar walked FREE_LOOK_WALK_U 0.5 units since the look began, FREE_LOOK_IDLE_MS 4 s pass without a pan (not under a dragging finger, not in build mode) or the compass is tapped; a room change or the first view ends it; the guide peek of a NEW target takes the view and ends the free look (client/src/three/core/freeLook.ts, cameraRig.ts). One finger: unchanged in 3D (it walks / acts; a quick one-finger drag on free floor already panned since 29 Nov, now with the same ease back). CAM-LOCK (v2, owner 19 Nov, was OA-13 / COD-1): in EVERY room in play mode (not build mode, not the dungeon, which steers by itself) the camera is ALWAYS LOCKED on the avatar: the avatar sits exactly in the middle every frame, and a one-finger drag NEVER pans (it steers the hold-walk or does nothing; there is NO free look by dragging). The only way to pan is the LOOK AROUND toggle (More menu, room-only, session state st.lookAround): while on, a one-finger drag pans (clamped to the room) and no drag walks; walking, a room change or tapping it again turns it off and the camera EASES back over CAMERA_FOLLOW_EASE_MS (never a jump). Build mode keeps panning. The Settings option Camera: Locked / Free look and the pref followCamera are gone (old values are ignored). NO edge clamp while locked (owner 18 Nov): the avatar stays exactly in the middle also at the walls and corners (dark backdrop shows beyond the room). FIRST VIEW (owner 19 Nov, phone): until the first walk the settled view after the intro keeps the room's furniture (bar, table, stove) centred in the FREE area (left of the button column, above the hotbar; shared/src/cameraFollow.ts firstViewCamera, the avatar stays on screen); shared/src/cameraFollow.ts lockTarget/followLock/playCameraLocked. GUIDE PEEK (R16, 19 Nov, owner to confirm): while the avatar STANDS STILL and the first-steps guide has a world target outside the free area, the camera eases just far enough to show it (avatar kept in view when both fit, else the target wins; shared/src/guideTrail.ts guidePeekCamera); the next walk eases back to the lock. Pinch and wheel zoom always work; the shown camera snaps to whole device px.
- Camera intro when a room opens: overview, wait 0.6 s, zoom in over 0.8 s to the settled zoom
  nearest 3 device px per art px, centered on the avatar. Any tap, drag, pinch or wheel skips it.

### MOVED-WALLS-STYLES
- Walls: every up-facing floor edge gets the back wall band (2 cells = 64 px); other outside edges
  a 16 px border. Door: a 2-cell opening under a bottom edge; the DOOR ZONE (2 x 2 cells) stays free.
- Floors and walls are unlockable styles (shared/data/styles.json). Rooms start 'bare'. A bought
  or crafted style is unlocked forever and applied to any own room for free. Price = baseValue * 3.
  Floors are painted per cell (Room.floorCells; one cell or a rectangle); wall styles stay per room.

### MOVED-NEWPLAYER
- New player: an empty level 1 hotel room and a level 1 TAVERN (internal kind 'shop') with the bar (the counter), a REGISTER and a TAP STAND standing on the bar (T1; the 7 root ale of a new game are loaded on the first tap), a square table (2 x 1 cells; the round table is retired, a blocky world) with 3 stools (left, right, front; old saves turn a round table into the square one, same uid), an idle brewing barrel and one stove (K1: you cook there, inside the kitchen annex); the early dish roasted turnip is on the menu.

### MOVED-MODULARBAR
- THE BAR IS MODULAR (owner 19 Nov, SAVE 42; shared/src/modularBar.ts, furniture 'bar' = ONE-cell SURFACE piece, autotile 'bar'): the bar is built from bar pieces that join their neighbours like walls (barTiles picks the straight, end or corner art; client/src/assets/sprites/furniture/bar_<tile>.png). Every piece is served from behind (its own staff cell: servedFromBehind, behindAllReachable: the staff spot behind EVERY piece must stay reachable from the door), the register and tap stands sit on any piece, bar guests stand in front of any piece. Extra pieces are in the catalog (cheap, 15 gold). Pieces move and pick up freely, but the LAST piece of a tavern never goes (canRemoveBarPiece). The old counter and counter_ext are retired (not in the catalog; migration 41 -> 42 turns them into bar pieces on the same cells, riders, bar guests and bar mess follow). START BAR (shopStart bar..bar_end, TAVERN_START_ITEMS; OB-2 21 Nov: in the annex's BOTTOM row, in line with the back wall; stove and barrel 2+ free cells from the tap stand; new games only): 6 pieces on the square tavern, L, plus and wide hall (the long shape's annex is only 4 cells wide: 3 pieces), register on the FIRST piece (checkout end), the tap stand in the middle, bar stools along the front, the table with a chair on all four sides at least 2 free rows from the bar front.

### MOVED-KITCHENANNEX
- KITCHEN APART (SAVE 56, owner option 2, docs/PLAN-KITCHEN-15DEC.md, NOTES KITCHEN APART): on square_shop the tavern is a brewhouse + a kitchen (back rooms, rows 0-4) behind a low wall row (2 gates + the serving pass), the hall below (shifted 6 cells) with a free-standing bar and the staff strip; roomAnnex = the staff zone over back rooms + wall row + strip; suite and cellar doors in the west wall. Old taverns keep their layout until 'Rearrange for me / Keep mine' (nothing lost). The open annex below stays for the other shapes.
- THE KITCHEN IS AN ATTACHED ANNEX OF THE TAVERN (owner 18 Nov, replaces the walled ring and the kitchen room; shared/src/kitchen.ts + room.ts roomAnnex, roomShapes.json `kitchen`, SAVE 39, open and bigger in SAVE 40): it is ALWAYS there from the start, part of the tavern's own floor: the tavern floor is a main rectangle plus an annex rectangle ABOVE its top edge, behind the bar and the back wall (KITCHEN ABOVE, owner 19 Nov, SAVE 42: room.ts adds it, Room.annexAbove, the main floor starts annex-h cells lower, the back wall and the cellar door are on the annex's top edge; same room id and map, no loading, no room switch: you just walk in; the annex keeps its height on every level, so an upgrade never moves the main floor). OPEN KITCHEN (owner 18 Nov, late: 'the kitchen is too small, the door is just a picture, skip that'): NO partition wall, NO doorway, NO gate and no door art; the annex is plain tavern floor with a fixed stone floor (style kitchen_tiles, KITCHEN_FLOOR_STYLE, never painted over) that you walk into from the tavern along its whole top edge. It is about 2x the old size (square tavern 7 x 5 / 9 x 6 / 11 x 6 cells, other shapes in roomShapes.json; the annex stays one cell clear of the main door zone). Staff only for guests (npcGrid, tavernSeats); you may build and walk in all of it. The start stove and barrel stand inside, close to the bar and table (COMPACT START: in the square tavern the bar with its register and tap stand, the table with 3 stools, the stove and the barrel all stand within 9 x 7 cells right above the annex, so the opening camera sees them together; spots in roomShapes.json shopStart). Stove, barrels, prep tables, pantry, sink and hatch work anywhere in the tavern, the prep bonus needs the annex (prep table next to a stove, both inside it). There is NO wall ring of blocks any more. Migration 39 -> 40 (SAVE 40) refreshes an old tavern's saved size to the bigger annex (the old annex lies inside the new one, pieces keep their cells; anything off the floor goes to the nearest free cell or the bag). The CELLAR stays a separate room (OA-7, CEL-2..5, docs/PLAN-CELLAR.md): reached by the tavern's back-wall doorway tavern_to_cellar (while it is not built the door explains and offers the build confirm: player level 2, 300 gold); Player.cellarRoomId, 8 x 5 / 10 x 5 / 10 x 7 cells, built from the Room panel or that door at player level 2 for 300 gold (ledger 'build', one free keg rack), upgrades 400 / 900, keg racks per level 2 / 3 / 3 (canPlace; 3 at level 3 keeps the best-kitchen guest share under the cap). RESERVE tier: a third ripening tier (x5 value, tip x1.5; after 720 / 1440 / 2880 / 5760 min by rank) only from a cellar of level 2 or more; level 1 cellars and tavern racks stop at vintage; TASTE_RESERVE_CHANCE 0.1. Tavern appeal counts the cellar's pieces.

### MOVED-KITCHENZONE
- KITCHEN ZONE (T1, now the ANNEX above): per tavern shape and level a cell rectangle (shared/data/roomShapes.json `kitchen`, OUTSIDE the main floor, open to the tavern; levels 2 and 3 grow it). Staff only like behind the bar: guests never walk or sit there (npcGrid, tavernSeats); the owner may build in it. Shown as a faint tint while placing and in the Room panel.

### MOVED-BLOCKS
- LR1 BREAKING AND PICKING UP (owner 9 Dec, docs/PLAN-LEGENDARY-SPLICE.md 8; replaces "room blocks pay no gems"): a block broken in a ROOM rolls
  each part on its own (blocks.ts blockDrops, config BLOCK_DROPS, real gem amounts): block back / seed / gem chance x pile = common 0.14 / 0.11 / 0.06 x 1,
  rare 0.14 / 0.08 / 0.08 x 2-4, ultra rare 0.07 / 0.06 / 0.10 x 6-10, legendary 0 / 0.10 / 0.33 x 20-30. Nothing at all is the usual result (common
  72%, rare 73%, ultra 79%, legendary 60%). Expected per break: gems 0.06 / 0.24 / 0.8 / 8.25; seeds per block punched until gone 0.13 / 0.09 / 0.065 / 0.10.
  A basic seed's whole loop = 1.48 seeds (gate 1.1..1.5), every other lineage dies out (ratio < 1); breaking is about 2-4% of the wallet hour (gate
  maxBreakGemShare 6%); GEMS.harvest 0.30 -> 0.25 (its raise only paid for the block gems taken away 30 Nov). The REALM keeps its old table
  (REALM_BLOCK_DROPS, terrain pays no gems). PICK UP (GameAPI pickUpBlock, build mode: a tap on a block): the TOP block of a cell goes back to the bag
  whole, ledger 'block_return', no seed, no gems, nothing else (place + pick up never makes anything). PRECIOUS blocks (ultra rare, legendary) have
  NO pick-up ('precious'): one clear question before placing ('Once placed you can only break it, and you will probably lose it'), never in a hold-line,
  and a punch needs a long press (PRECIOUS_HOLD_MS 700 before the first hit, the hit bar shows). One-time protection: a precious block placed before
  PRECIOUS_PICKUP_BEFORE_MS (10 Dec 2026 UTC) and never hit since keeps its pick-up (its BlockCell.hitAt, no save change).
- BLOCKS (BG5, ST1): Room.blocks = a foreground layer, a STACK of 1 to BLOCK_STACK_MAX (3, config) blocks per cell, bottom first (shared/data/blocks.json, items
  in the bag and hotbar). A block goes on top of the stack (cell problem 'stack_full' at the max); a punch hits and breaks only the TOP block; a plant needs a single
  bottom block ('stacked' otherwise). Never on the door zone, off the floor, on floor furniture, plants, or
  under an avatar standing still. For guests and these refusals a stack is a wall; the PLAYER walks stacks as heights (ST3: a step of at most 1 level; STAIRS shape, STYLE 7 shared/src/stairs.ts: a stair on top = n - 0.5, rises toward its facing 0-3, nothing on top, tap a stair with stairs = turn): a block that would shut the door
  off from the middle or the counter's staff spot is refused. In hotel, shop and farm only (owner).

### MOVED-REALM
- THE BLOCK REALM (B1 S2, SAVE 52, docs/PLAN-REALM-B1.md; shared/src/realm): GameState.realm = a seeded 3D land (terrain diff per chunk, plants by host "x,y,z", cracks, drops with a level, spawn). Rooms keep max 3; in the realm blocks go anywhere up to y 24 next to a solid block (placeIn ignored), y 0 / bedrock / lava never break, terrain pays NO gems (REALM_TERRAIN_GEMS 0, gate realmStartYield), breaks and harvests pop realm drops, food seeds need dirt/grass/rich soil, REALM_PLANT_CAP 120. GameAPI getRealm / enterRealm / leaveRealm / realmStand / realmWalk / realmPlace / realmHit / realmPlant / realmDropsStep (client/src/api/realmApi.ts). 3D (S3, NOTES REALM S3): Worlds card "My realm" (top) -> client/src/three/realm/realm3d.ts (own scene + camera, column chunk meshes, stick + Action + Jump, hotbar tool: fist punches, block places on the tapped face, seed plants; Settings Quick break); Worlds again leaves.

### MOVED-ROOMDROPS
- ROOM DROPS (owner 30 Nov, SAVE 46, shared/src/roomDrops.ts, NOTES ROOM DROPS): a broken block or harvested plant POPS its items on the floor (Room.drops, OB-8 drops.ts magnet); they fly into the bag near the avatar after DROP_PICKUP_DELAY_MS (bag full = they stay). Bag Drop button (GameAPI dropItem, stepper, a second ask for ranked or > DROP_CONFIRM_OVER): own drops wait DROP_OWNER_DELAY_MS 3 s. DROP_LIFE_MS 120 s, then back to the maker's bag (never deleted); ROOM_DROP_CAP 40 per room, more merge into the nearest same pile. Kill switch ROOM_DROPS_ENABLED; noDrop item flag (none yet).

### MOVED-FURNITURE
- Types: docs/BRIEF.md 7, shared/src/types.ts. (x, y) = the anchor, bottom center of the footprint.
- FLOOR items are whole cells (type w, d multiples of 32); the anchor CELL is the bottom-centre
  cell (even widths: the left of the two centre cells); rotation swaps w and d, keeps the anchor
  cell. Valid if: on floor cells, no overlap with another blocking item (rugs and floor decor
  overlap anything), not on the door zone, the door still reaches the middle. onSurface items sit
  on a cell of a surface item (one level): the bar and the prep table are surfaces; the register, tap stands, mugs and plates sit on them (T1). FS1 (owner 17 Nov): small decor with freeOnSurface (candles, small lamps, statuettes, pots) sits at ANY point on the top of a surface (4 px snap, Shift = none), not per cell; register and tap stands stay per cell. WALL items stay free (OA-10, owner 17 Nov): anywhere on a back wall band, free x AND y (like Habbo), the whole item inside the 64 px band,
  4 px snap (Shift = none), anchor y = the item bottom (stored in item.y; old items sit at the foot). Never over an Inn doorway or another wall item. Side walls: rooms have none (only a 16 px border), so none.

### MOVED-AV-CLOTHING
- Clothing is data (shared/data/clothing.json); an id never changes, only its display name and sprite. AvatarLook stays compatible (a later optional `outer`). NPCs (guests, staff, roles) use the same body and layers; roles are data (shared/data/npcRoles.json).
- WARDROBE (EI-R1, SAVE 55, owner 7 Dec L19, docs/PLAN-EVERYTHING-ITEM.md 2): EVERY piece of clothing but hair is a counted item. Player.wardrobe = copies per clothing id, the worn copy included (owned = count >= 1, spares = count - 1); it replaced Player.unlockedClothing + clothingSpares. Every gain or loss goes through ledger.ts applyChange (addClothing; removeClothing, null below 0); the deed hats (hats.ts grantEarnedHats, reason 'deed', a Book find without xp, earned ONCE per account) and a grown clothing piece (farm.ts harvest entry, only when none is held, else the seed comes back) too. A top, bottoms, hat or outer may be worn only with a copy (lookAllowed / selectableClothing take the owned ids; missing = STARTER_WARDROBE for the maker); an EMPTY top or bottoms = the bound linen UNDERCLOTHES (not an item, always allowed, nobody is ever naked). HAIR stays look data (free styles always selectable, owned hair ids keep their count, out of every pack). New players get one copy of the 13 start clothes (every free top and bottoms + the tunic) in the 'start' entry. Trades (trade.ts) may take every copy, the first one too, except the worn one (problem 'worn', "Take it off first"). Migration 54 -> 55: unlocked = 1 + spares, every start piece and whatever the look wears at least 1; nothing is lost.
- SLOTS, SETS AND THE TAILOR (EI-R2, 8 Dec, no SAVE bump): besides hair / top / bottoms / hat / outer there are four optional look slots: back, hand (left hand), face and shoes (AvatarLook back / hand / face / shoesStyle; shared clothing.ts SLOT_FIELD; empty = nothing drawn). OUTFIT SETS (shared/data/clothingSets.json, clothingSets.ts): 3 to 5 pieces across slots, one per slot; wearing every piece gives a LOOKS-ONLY extra (foot sparkle in the set colour, the set name on the card), never a stat or gems. THE TAILOR (Sela, The Loose Thread on the castle square, shared tailorStall.ts): sells clothes as counted wardrobe items through the ledger (reason 'catalog'): the starter pieces at TAILOR_STARTER_GEMS 5 and the clothing.json "tailor: true" pieces at baseValue x TAILOR_PRICE_MULT 3 (OWNER OPEN); the character maker GIVES only the picked top + bottoms (starterGrant), the other start pieces wait at the tailor. Clothes at the tailor open with the staged step 'tailor' (renown 185): a stall BUY is refused before that (staging.ts stallGoodOpen, the same gate as what the stalls show; claw / showcase furniture too).

### MOVED-AV-CREATE
- Character creation once at a new game (look pickers, display name max 16: letters, digits, spaces; ONBOARD-1: NO tavern-name question, the saved player.innName is derived as "<Name>'s Tavern", shown as such; player-facing text says "tavern", never "inn"), then the hotel shape (the tavern shape is fixed, 18 Nov), then the new-game intro in the shop (a tap skips it). The Avatar panel uses the same pickers.

### MOVED-MONEYRULE
- MONEY RULE (owner 30 Nov, ECON-1, SAVE 45; Q87 1 Dec: players READ the everyday money as "coins" in the 3D UI, same numbers, ids and fields stay `gems`; gold hidden until trading; the claw has no token wallet, extra free tries instead; wins over every "gold" in this section): GEMS = the everyday money (guests, tips, run coins, quests and every price below pay/charge gems, same numbers; gem drops x4 via GEM_DROP_MULT; packs x8; start 100 gems). GOLD (wallet.gold, starts 0) = rare trade money, bought only (1 gold = 50 gems, one way, shared/src/goldBuy.ts), OFF (GOLD_BUY_ENABLED false) until the server owns the wallet. docs/BRIEF.md 9, docs/PLAN-3D-ECONOMY.md.

### MOVED-TAVERN-GUESTS
- TAVERN (9t, done; S1 retired the loot shop): the shop room is the tavern (kind 'shop', same room id; the counter is the bar). BAR GUESTS (TF; OFF since 19 Nov, owner: config BAR_GUESTS_ENABLED = false; when on:) about 30% of single guests stand at a spot in front of the bar instead of sitting (drinks only, 60 s patience, drink 6-10 s on the spot, coins and mug ON THE BAR, a +5% speed tip when handed over within 20 s); you pour as usual and tap the guest or its chip (or Serve all) to hand the mug over from the staff side; the orders strip chips show a bar or table badge, a pouring state and Grab all / Serve all. GUESTS (alone,
  pairs, groups of 3 (OWN-4: the members of a group walk in ONE BY ONE, GUEST_GROUP_STAGGER_MS apart; the rate is unchanged), every 45 s * 100 / (100 + appeal), never more than seats) sit at a table, order from the MENU (tap the bar: Serve and
  Menu tabs; each drink or dish On/Off at its fixed default price (L21); price rule = tolerance + the four faces; out of stock = off), you tap the guest:
  the avatar carries the order from the bar (queue of 3), the guest eats 20 to 40 s and leaves coins + an empty mug that are COLLECTED
  AUTOMATICALLY (owner 17 Nov: same ledger reason, coin fx and popups still play; old piles in saves stay tappable; pouring, serving, buying stay manual; unserved after 90 s = unhappy). Drinks: BREWING BARREL (tap it: Brewing panel, one brew at a time, real time, tap to
  collect) and TAPS (T1, below). Dishes: the stove (K1). Away: at most 3 seated orders; offline catch-up only fills seats (looks back at most 8 h).

### MOVED-TAVERN-TAPS
- TRIAL BEHIND FLAG (owner YES 4 Dec, docs/PLAN-SERVING-LOOP-4DEC.md 5.1): ONE-TAP CARRY. With ?autocarry=1 (or Settings > Controls 'One-tap carry: on', device pref autoCarry, default OFF) the mug just poured for the guest you tapped is carried to that guest at once (2 taps + 1 hold become 1 tap + 1 hold). Client only (three/tavern/serveLoop.ts autoCarryTarget + the existing GameAPI.carryHeld): only while that guest still waits for it and no further pour is queued (a Grab all round still pours back to back, Serve all carries). Flag off = the rule below unchanged (tap the guest or chip to carry exactly one mug). PERFECT STREAK is LOOK ONLY (an 'x3' badge by the gauge; the tip stays POUR_TIP_RATE).
- THE BAR AND THE TAPS (T1, owner 15 Nov): the REGISTER (furniture 'register', onSurface, till) and TAP STANDS ('tap_stand', onSurface, TAP_SLOTS = 2 taps each; more stands
  in the catalog) stand ON the bar. OWN-4 (d): above a guest who wants something there is only a tiny marker (a dot in the drink's colour, or the tiny dish icon; always shown while they want it; no big bubble). Tap the register = the bar's panel (Serve / Menu); collected coins fly into it. Tap a stand = the Taps panel (ui/panelShell.ts): each tap
  shows its drink and mugs (max TAP_CAP = 12); Load moves mugs of ONE drink from the bag (a number or Fill; ledger 'tap'), Unload gives them back (TavernState.taps, shared/src/taps.ts).
  A DRINK is on the menu only while a tap holds at least one mug (menu stock = mugs on taps; an open order only reserves a mug). FOOD STASH (3e, owner 19 Nov, SAVE 44, shared/src/stash.ts + refill.ts): a DISH likewise only while the serving hatch (stash piece, STASH_SLOTS 4 x STASH_CAP 6 plates of one dish; one in every tavern) holds a plate; the stove cooks into the bag, the Food stash panel moves a dish ONE CLICK each way, serving fetches the plate at the hatch; taps and stash run down, low at REFILL_LOW_AT, 'Tap N is empty' toast, Refill all. SERVING a
  drink (G2, hands-on): the avatar walks to the taps (stage 'bar') and WAITS (stage 'pourwait', event 'pour_ready'); the player PRESSES AND HOLDS (OB-1, 21 Nov: ANYWHERE on the room, like fishing; a press away from the stand shorter than POUR_AWAY_TAP_MS pours nothing; it never walks or pans; mouse, touch, or Space/Enter/E held) and the mug fills (pourFill: POUR_FULL_MS = 1000 ms to full (was 1400, owner to confirm), a hold ends by itself at POUR_HOLD_CAP_MS; shared/src/pour.ts); the tap pressed is the one holding the ordered drink (one tap: a press anywhere on the stand; two: the nearest; another drink or empty: a toast, nothing poured; pickPourTap);
  releasing calls pourHeld(heldMs, pick): the tap drops by one, a release inside POUR_PERFECT_RANGE (0.85 to 1.15, the green window drawn at the mug) is a PERFECT pour = a tip of POUR_TIP_RATE (10%) of the price in the guest's coins (TrayMug.perfect); under or over only misses the tip, the drink is never lost. ONE POUR = ONE MUG, and the mug goes on the waiter's TRAY (COD-1: TavernState.tray, up to TRAY_MAX = 3 mugs or dishes, shared/src/tray.ts; the avatar holds a code-art tray). A mug is not tied to a guest: it goes to ANY guest whose open order is that item. While mugs are on the tray the guests who want one PULSE (guestsWaitingFor / guestsTrayCanServe), and tapping such a guest, its seat, its table, its order bubble or its chip in the ORDERS STRIP (top of the screen, the ONLY place for order details, one chip per open order: icon, patience bar, state waiting/queued/ready; ordersStrip()) calls carryHeld(guestId): exactly ONE mug walks to that table (not automatic; dishes stay automatic). After a pour the avatar stays at the taps while more pours are queued (queue max SERVE_QUEUE_MAX, never more pours than guests want that item). 'Put back' returns the tray to the bag (returnTray, ledger 'tap'). ONE pour gauge (OB-1): the world gauge next to the mug (render/pourFx.ts, green = the perfect window); the HTML pour bar (ui/pourBar.ts) is not mounted. An empty tap says "Tap is empty" and
  the order stays open. A stand that leaves the bar gives its mugs back. Old saves (version 24) get a register and a tap stand on the bar (else in the bag), drinks stay in the bag.

### MOVED-KITCHENEFFECT
- KITCHEN EFFECT (T1): each prep table (surface; kitchen pieces prep_table, pantry, sink, serving_hatch, placeIn 'shop') inside the kitchen zone and cell-adjacent to a stove inside it adds
  +1 dish per batch (PREP_BONUS max +2; fixed when the batch starts, the inputs stay those of the batch). A stove outside the zone works without the bonus. Taps, register and kitchen
  pieces count for tavern appeal like other decor (K1: extra copies of a type count half of the one before).

### MOVED-NOSELLING
- NO SELLING (S1 15 Nov, trader removed 18 Nov): window-shoppers, buyers, the till queue, prices on slots, the stall sales AND the trader (the bar's Sell tab,
  GameAPI.getSellRows / sell, SELL_RATES, spare-clothes sales) are gone. Stall table, shelf and display case are plain DECOR. GOLD sources are ONLY tavern guests
  (drinks, dishes, tips) and dungeon run gold. Crops, seeds, fish, ore, bars, wood, spare clothes and unused things stay in the bag (player trading comes later,
  docs/NOTES.md TODO); the bar's panel has Serve and Menu. The gold sinks (catalog, rooms, potions, keys, fees) stay.

### MOVED-GOLDBALANCE
- GOLD BALANCE (balance.ts, `npm run simulate`): a mixed hour is about 245 gold (new), 275 (level 3), 375 (level 8); tavern guests are about 77% and dungeon run gold
  about 23% of it (BALANCE_TARGETS: each source 15% to 85%; the best kitchen lifts guests to 77-80%, 85% is the cap, also with a full cellar of reserve 82%). A new game earns
  about 220 gold in its first 30 minutes and 460 in its first hour at the tavern (7 root ale per 8-minute brew, roasted turnip on the menu, 3 seats), plus a few dozen per first run.

### MOVED-GEMTIP
- TAVERN GEM TIP (S3): a guest who did not have to call out for the order sometimes leaves a gem with the coins (GEMS.tavern chance 5% x
  TAVERN_GEM_CHANCE_MULT by the rank of the order: rare 2.5, ultra rare 5, legendary 10). Mess.gems; one tap takes coins and gem; popup.

### MOVED-NIGHT
- TAVERN NIGHT (K1 slice 3, SAVE 48, shared/src/tavernNight.ts, owner Q3): ring the bell (register Menu panel, or HOLD the OPEN sign) = NIGHT_MS 6 min of x2 guest arrivals (GUEST_MAX stays), the last NIGHT_LAST_ROUND_MS 1 min no new groups and a finishing table guest orders once more (0.5), then a night card; NO extra money, no card reward; rest 20 min from the start; time runs only in the tavern, leaving / SHUT / offline catch-up end it early.

### MOVED-RENOWN
- RENOWN LADDER (K1 slice 4, SAVE 49, shared/src/renown.ts + data/renown.json, owner Q4): every guest served gives 10 + menu-variety bonus (0..3) + 2 x seat tier + 2 perfect pour; never lost. Ranks 150 Known door / 600 Warm stop / 1,500 Busy house (guest limit 9 + gift) / 3,500 Talked about (gift sign) / 7,000 Famed table (guest limit 10 + gift) / 12,000 Landmark (gift); gifts are real inCatalog-false furniture, collected once (ledger 'renown'); no gems or gold. Renown row + panel in the bar's Menu panel, rank-up toast with Collect.

### MOVED-COMMISSIONS
- COMMISSION BOARD (K1 slice 5, SAVE 50, shared/src/commissions.ts, owner Q10): from renown rank 1 a board by the tavern door (3D prop + Menu tile Board) holds 3 requests (1-2 of a plain-crop drink or dish; rare crops from level 5), no deadline; Hand in (all) takes them from the BAG only and pays ceil(value x qty x 1.2) gems (ledger commission) + 8 renown per item; a filled slot is rerolled the next day; at most 3 hand-ins a day and a DAY CAP 12 / 25 / 30 gems (level 1-2 / 3-7 / 8+; SET BY THE WALLET GATE: the approved 20 / 50 / 70 failed it, OWNER OPEN); a clock moved back never refills early.

### MOVED-CRAVINGS
- WEEKLY CRAVINGS (K1 slice 6, no save, shared/src/cravings.ts, owner Q11): one craved drink + one craved dish per week (Monday 00:00 UTC, a seeded rotation that uses every plain item once per cycle); the chalkboard on the bar Menu tab shows this week + the next two; from renown rank 2 a craved sale pays +15% of the price (round, min 1, outside the house-bonus cap; GuestOrder.craved) and 30% of guests want a craved thing first; a star marks craved menu rows and order chips.

### MOVED-CLAW
- TAVERN CLAW (F1, owner 1 Dec Q49-50 + 60-63, SAVE 51; shared/src/claw.ts, data clawPrizes.json + furniture/claw.json, config/claw.ts; NOTES TAVERN CLAW): the claw cabinet (2 x 1, shop, catalog 120 gems) shows a DAILY VISIBLE pile (seed = day + player; rng ONLY for layout: 3 common, 2 rare, 1 ultra rare; +1 legendary in the SPECIAL pile once 8 different claw prizes are in the Book). A try is pure skill: claw centre inside a prize's grip ring (0.55 / 0.45 / 0.35 / 0.28 cell) and no neighbour within 0.35 = a grab that always holds; near (1.5 x ring) or blocked = the prize slides 0.25 toward the chute (in the chute = won); 2 misses on a prize = ring +0.05 (shown). Tries: 3 free a day, then TAVERN TOKENS earned only (1 per night card with a paid guest, commission, renown rank; cap 20, no expiry), NEVER gems, gold or money. Prizes = 16 cute decor pieces (inCatalog false, noDrop/bound until owner Q60), ledger 'claw', Book source 'Tavern claw'. Kill switch CLAW_ENABLED.

### MOVED-HOUSEBONUS
- HOUSE BONUS (K1 slices 1+2, owner 30 Nov; shared/src/houseBonus.ts, seatComfort.ts, config/tavernDeep.ts): per sale + menu variety (+1 per family past 2 on the menu, max +3; aged tiers and free-slot variants count once) + seat comfort (decor within 3 cells: Cosy 8 = +1, Lovely 16 = +2; working pieces never count), together at most max(1, floor(price / 5)); added to the order's coins. Gold-share gates 85 -> 88%.

### MOVED-GEMSINK
- GEM SINK (BG8, numbers BG9): packs cost gems (config PACKS; shared/data/packs.json; pure openPack in shared/src/packs.ts):
  Random Blocks 320, Block Seeds 240 (5 rolls each; id basic_seeds; owner 9 Dec: BLOCK seeds only, the 8 common + 3 rare non-splice block seeds, odds still 88.2 / 11.8; food seeds come from the seed stall, chests and splicing), Common Clothes 600, Rare Clothes 1800 (3 rolls; code numbers, the old 40 / 30 / 75 / 225 were stale). Rank first (RANK_WEIGHTS times
  the pack's multiplier), then an item. EI-R1 (owner L19 Q6): hair and the tunic are out of the clothes pools (`pack: false`); Common Clothes rolls common 80 / rare 20 (multipliers 1 / 0.9375; was 88.2 / 11.8), Rare Clothes rare 70 / ultra rare 25 / legendary 5 (multipliers 3.5 / 50/9 / 10; was 80 / 18 / 2). Every copy is a wardrobe item (Player.wardrobe; extra copies show as spares) and stays in the bag (no selling since 18 Nov). GEM INCOME (BG9, config GEMS + BLOCK_DROPS, targets BALANCE_TARGETS): a mixed hour gives about 55 gems
  (new player), 70 (level 3), 100 (level 8); no source over 50% (K2, 30 Nov: blocks broken in a room and block-seed harvests pay NO gems, crop harvest gems 0.30; mixed hour now 419 / 497 / 675 gems, ECON-1 units); first pack about 25 min, Common Clothes about 1.1 h, Rare Clothes
  about 3.5 h at level 3. Closed loops: seed ratio of every NON-basic block seed under 0.85 (the ten basic terrain blocks, blocks.json `basic`, multiply: 1.1 harvest only, at most 1.5 lineage), gold per gem through catalog blocks at least 30,
  a pack sells for less than its price, playing a pack's contents gives back at most half its price. shared/src/balance.ts (maths)
  and balance.test.ts fail when a number reopens a loop; `npm run simulate` prints the tables (NOTES BG9).

### MOVED-TRADING
- Trading comes later, server-owned only (owner 30 Nov: all items tradeable; this replaces "no trading in v1"). Every change to gold, gems or items goes through ONE function (ledger.ts
  applyChange) and is written to the ledger. ROOM DROPS: a break keeps its own entry (gems, note; quests count it there) and its items enter the bag in ONE 'pickup' entry per drop (the Book counts there); a player drop leaves in a 'drop' entry and comes back as a 'pickup' with notFound.
- GIFTS (owner L20, 8 Dec; flag PB_GIFTS, DB migration 8; docs/NOTES.md L20 GIFTS): a player with a public name sends another ONE common thing a day (bag material or an unplaced furniture type; never gems, gold, clothes, *_ticket / *_token or noDrop things; no text) from the player card; it lands in the receiver's GIFT BOX, never in a room. Open = into the bag (ledger 'gift', once per server id), Send back = back to the giver's box (Take back), unopened 14 days = back to the giver; the receiver can switch gifts from others off; blocks and mutes also refuse. Box max 20. The server keeps every gift with a once-only send key and a claim -> ack; the bags stay client-owned until the server owns items (what a cheater can still do: NOTES).
- WATCH THE SQUARE (owner L20; flag PB_WATCH): no account, a guest or no public name = the square and the Grand Hotel entrance are watched read-only (figures without names, no chat, never seen, sends nothing, no player card); caps 40 watchers per server, 2 per IP, idle 15 min. The 'nobody else here yet' toast is gone; one in-place offer 'Pick a name so others can see you' once per device.

### MOVED-D-FIGHT
- Tap the floor = walk; tap an enemy = walk next to it and hit: one hit per tap, 350 ms cooldown,
  no auto-attack. Potion: button or Q. Food: button or E. FIGHT (owner Q9-Q11, 1 Dec; shared/src/dungeon/combat.ts, crypt + mine): ATTACK button / F = the nearest enemy within ATTACK_AUTO_REACH 56 px, HOLD repeats at the weapon cooldown until release or its death; DODGE / Space = a roll DODGE_DIST_PX 48 over 250 ms, no hit lands for 250 ms, cooldown 800 ms (OWNER OPEN); no jump.

### MOVED-D-FLOORS
- Floors: 40x40 blocks of 32 px from an integer seed. Theme v1: Crypt. LAYOUT (DG1, owner 16 Nov): rooms are templates (rectangle, cross, L, cut-corner, pillared hall, alcove hall, ring, arena; data in shared/data/dungeonRooms.json) of 4 to 8 blocks on a jittered 3x3 grid of zones, joined door to door by corridors of at most DUNGEON_CORRIDOR_MAX (5) blocks, with at least one loop when there are 4 or more rooms. Every floor has side nooks, 1 to 2 dead-end secrets, a vault nook, one landmark and set pieces (dungeonThemes.json); a BEAT (enemy, chest, prop or landmark) lies within PACE_GAP_BLOCKS (7) blocks of every point of the main route. DG-P (17 Nov): SOLID PROPS (data dungeonThemes.json solidProps: barrels, crates, shelves, statues, stands, braziers, sarcophagi, fountain) block walking and enemies on their one anchor block (DecorProp.solid, dungeonNavGrid), never on the main route or next to a door, and the floor stays one piece; other props (bones, rubble, webs, candles) stay walk-over decor. GATES (kind gate_arch + vault_arch): a passable upright arch on a door block with walls west and east, drawn in the depth-sorted list (lintel over the avatar going through), seeded hash, max 3 per floor. Chest counts, enemy counts, loot tables and the 100 ms tick are unchanged. The mine keeps its old layout. DUNGEON_ROUND in config:

### MOVED-D-ENEMIES
- Player 30 hp, attack 4-6, 80 px/s. Enemy stats are in config ENEMIES. Enemies chase within
  192 px, attack after a wind-up PER ENEMY (config ENEMIES windupMs, Q9 tiers 1 Dec OWNER OPEN: slime 900, skeleton and mimic 650, bat 450, Bone King 900 ms; Parry adds; ticks of 100 ms, so 650 lands at 700), and miss if the player is over 48 px away at its end.

### MOVED-D-RUN
- Run bag: 12 slots (materials stack to 10). At the exit: Go deeper or Leave (banks the bag). GROUND DROPS (OB-8, 21 Nov, shared/src/drops.ts): dig-mine ore and crypt kill drops pop out on the ground and fly into the avatar within DROP_MAGNET_PX after DROP_PICKUP_DELAY_MS (OWNER OPEN numbers); a full bag leaves the drop lying ("Bag full"); Leave and Go deeper sweep the floor into the bag, crypt death loses them; chests, gold and gem piles go in as before.
  Death loses the bag and half the run gold; wallet gold and xp are never lost. A run costs a 10
  gold key (free under 10 gold). Stairs heal 30%.

### MOVED-D-LOOT
- Loot tables are data (shared/data/loot.json). A roll picks a rank first (RANK_WEIGHTS 75 / 20 /
  4.5 / 0.5 %, times the table's rankMultiplier), then a drop of that rank. Each kill gives xp
  and a 10% chance of a drop from the enemy's own table.

### MOVED-D-LEVELS
- Levels 1 to 30 (SK-2, shared/data/levels.json; 1 to 12 unchanged: the xp for 9 to 12 is 620 / 830 / 1090 / 1400, then 13..30 up to 18750, steps +11%): up to 12 +3 max hp per level and +1 attack per even level, after 12 only +1 max hp per level (config LEVEL_STATS_FULL_UNTIL, HP_PER_LEVEL_LATE). XP FROM EVERY LOOP (shared/data/xp.json, shared/src/xp.ts xpFor / grantXp, called by the rule that finishes the thing): order handed over 2 (+1 perfect pour), brew collected 4, 1 per dish collected, harvest 1/3/8/20 by seed rank, first splice result 15, fish 2/5/12/30 by rank, tree felled 2, mine 1 per ore / 10 per rare block / 5 per exit, crypt kills as before + 5 per floor exit, a new Book entry 2 (ledger.ts, not for start/debug), a quest or achievement reward 10; blocks 0; xp is never lost (balanceXp.ts gates). SKILL TREE v2 (SK-1, docs/PLAN-SKILLTREE.md; shared/src/skills.ts, data shared/data/skills.json v2, GameAPI getSkills / buySkill / unlearnSkill / respecSkills; the rules read the bought stats only through shared/src/skillRules.ts): ONE linked graph of 92 nodes, a hub (hearth) and 7 branches (tavern, kitchen, farm, fishing, mining, dungeon, home) on rings 1..5, keystone choice pairs on ring 4 (one per pair), capstones on ring 5 (player level 20), 7 bridges on ring 3; a node is buyable when a linked node is owned, SKILL_RING_GATE [0,3,7,10,14] points are spent on the inner rings of its branch, the level gate holds and it is `live` (a rule reads its stat; others show Coming soon). Points are derived: 1 per level from 2 + 1 per Book reward (max 4) + 1 per 5 achievements (max 5) = 38 at most. Undo of a rank bought since the panel opened is free, unlearning a leaf costs 10 gold x ring, a full respec: the SAVE 43 free reset, 3 free, then 25 gold x level (ledger respec). No node multiplies a gold amount. Crypt
  furniture and styles are crafted (shared/data/recipes.json), never in the catalog.

### MOVED-FARM
- LR1 BLOCK SPLICES AND THE LEGENDARY ROAD (owner 9 Dec, docs/PLAN-LEGENDARY-SPLICE.md 8): a spliced plant whose new seed grows a BLOCK gives that
  block (SEED_YIELD of the result's rank, Bountiful too) and the new seed only by chance (LR1b: spliceBlockSeedChanceOf, SPLICE_BLOCK_SEED_CHANCE 0.4,
  Seed keeper up to SPLICE_BLOCK_SEED_MAX 0.8; plain harvests keep SEED_BACK_CHANCE 0.3), no gems (like every
  block-seed harvest); break the blocks for more seed chances. Drink, dish, crop, furniture and clothes splices keep giving the new seed (one). HarvestRoll
  gains resultQty. THE ROAD (shared/data/legendaryRoad.json, legendaryRoad.ts): glass (planks + stone), lantern block (clay + thatch), cinder (glass +
  lantern), amber (clay + glass), frost brick (glass + thatch); LR1b (owner 9 Dec, shorter road, four steps): SUNSTONE
  (cinder + amber), STARCORE (cinder + lantern), TIDESTONE (frost brick + glass) = ultra rare cores; HEARTHSTAR (Sunstone + Starcore) and MOONWELL
  (Tidestone + Starcore) = the two legendary BLOCKS (12 h splice). The 5 new seeds are `specialOnly` (only their own recipe; the general rule's pool
  skips them, no hashed pair moved). The Random Blocks Pack rolls them too (rankWeights legendary 0.4 = 0.2% a roll, about 1 pack in 100; the card
  says so). Book > Splice shows the road: the goals as '???', a step '?' until one parent was seen, then its clue, then name + pair. Simulated
  (`npm run simulate:legendary`, 400 runs, 80 farm cells): a keen player (plants 1.3 x the expected need) = Hearthstar about 210 splices, 550
  blocks broken, 310 basic seeds, about 1.8 h hands-on (Moonwell 160 / 420 / 245, 1.4 h); days from the first planting: 0.8 if harvested the moment
  it is ripe, 2.0 (Moonwell 1.2; 90%: 2.0) visiting 4 times a day, 3.0 (Moonwell 2.5; 90%: 3.0) twice a day. Planting only the expected need: about
  90 splices, 0.8 h hands-on, 2.0 / 3.0 days (90%: 2.2 / 4.5). The days are set by the chain (21 min + 3 h + 3 h + 12 h splices), not by luck.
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

### MOVED-COOKING
- COOKING (K1, owner 15 Nov) happens in the TAVERN, never in the farm: a STOVE (furniture 'stove', 2 x 1 cells (64 x 32), light, placeIn
  'shop', common, in the catalog; a new game starts with one a few cells from the bar, COD-1 f: bar, taps and kitchen are spaced apart in the starter tavern) cooks ONE batch at a time: 1 to STOVE_BATCH_MAX
  (4) dishes of one recipe (+ the T1 prep bonus up to +2 from prep tables in the kitchen zone next to it) (shared/data/food.json, cookMs per batch; config COOK_MS = the default by rank; turnip roast 20 s,
  stew 1 min, rarer up to 5 min; the first dish is ready within 30 s). Inputs go in (ledger 'cook'), the batch cooks in real
  time also while the game is closed (TavernState.cooks, time passed in), and the player TAPS the stove to collect (a popup).
  Nothing is collected by itself, no burnt food. More stoves = more batches in parallel. Tap a stove in play mode: the avatar
  walks next to it, then a ready batch is collected, else the Cooking panel opens. Dishes: the lunch box (up to 3 into the
  dungeon; lost on death), the tavern menu. Crops come from the bag.

### MOVED-MINE
- Opens at player level 3. CAVE FLOORS (owner 1 Dec, docs/PLAN-MINE-CAVES.md, ON since slice 3, MINE_CAVES_ENABLED): each depth = a 40 x 40 floor of open caves (caveGen.ts) with rock/ore NODES on it and the LADDER down under one rock (hint after N nodes or 3 min); xp 1 per 5 rocks; ore/h = the old dig mine +-15% (caveSim gate); an old dig run in a save is banked on load (retireDigRun, nothing lost). The rules below are shared:
  a dungeon-code visit (place 'mine', run.dig set) (old dig mine: 48 x 64, shared/src/dungeon/mineGen.ts, kinds in shared/data/mineBlocks.json: stone, dirt, clay, coal, copper, iron, mithril, crystal, gold vein, diamond, bedrock). Tap a block or hold:
  you walk next to it and dig (400 ms pickaxe cooldown, hits per kind; mithril needs the steel pickaxe). Find the EXIT (Deeper to depth 10, or Leave), cave-in tiles crack for 700 ms then
  hurt 4 if you still stand there, slimes and bats in the pockets; no timer; 0 hp = carried out, half the visit's ore lost. Skills: Lantern (light), Ore sense (rare glint), Careful step (cave-in damage).
  The old rock mine (rocks, lantern) stays in the code (newMineRun) but no entry point starts it.

### MOVED-FORGE
- Forge: 3 ore -> 1 bar for a fee; bars make swords (copper 5-7, iron 7-9, mithril 9-12), armor
  (-1 / -2 / -3 damage), the steel pickaxe, the steel axe and fishing rods
  (shared/data/forge.json). Each piece replaces the one before. Gold only buys potions.

### MOVED-LAKE
- Outdoor room (kind 'lakeside', one level, open from the start, not buildable): an organic pond (A3: vertex grid LAKE_LEVELS, corner-mask tiles, water cells block), a 5-cell pier, 8
  trees. Woodcutting: tap a tree, 5 hits, 400 ms cooldown, 2-3 wood plus a ranked drop; it grows
  back in 5 minutes of real time.
- TOWN PARK (L2e slice 1, 8 Dec, owner L20; docs/PLAN-TOWN-PARK.md): while TOWN_PARK_ENABLED (ON since 9 Dec; ?park=0 / ?park=1 per page; + the square on) the lakeside IS the town park: same room, rules and save (trees, fish records, bait). The castle square's WEST ROAD (stalls.json town.exits to: park) opens once the staged step 'lake' is open; stepping on it opens the park on its gravel path (townPark.ts parkArrival); the park's SOUTH GATE (the door cells, parkGateRect) walks back onto the square 3 cells in from the road. Both armed (arriving next to one never sends you back). Dressing look only, outside the walk area (client outdoors/parkPlan.ts + parkDress3d.ts). Names say Town park. S2 LOOK (9 Dec): 3 townsfolk stroll (in by the gate, pier / bench / grass spot / out again, pure parkLife.ts legs), sit on the benches, 4 ducks on the pond; the PLAYER taps a bench = walks to the floor cell in front and steps onto the seat (client only: the API keeps the floor cell; no nav or rule change). S2 online presence and S3 big catch not built.

### MOVED-FISHING
- Fishing (FISH RECORDS, 30 Nov: Player.fishRecords[fish] = best { cm, g, at }, set by bankCatchResult; first catch vs new record on the catch card, Book shows 'Best: 45 cm, 1.5 kg'; display only, never a payout): tap the water: walk to the nearest cast spot BY PATH (shore or pier, never round the pond; a press on water never hold-walks) and cast, tap while the bobber is UNDER the water (J10 bobber dip: a tap before the dip = 'early', the line comes up, nothing lost, the next cast waits FISH_EARLY_LOCK_MS; fast tapping never hooks), then THE REEL: hold to push the catch
  box right, it falls back left; keep the fish inside to fill the catch bar. Rank sets the
  difficulty; better rods help. All timing in one pure step function (50 ms ticks,
  shared/src/fishing.ts). Catches: shared/data/fish.json. Lake furniture is crafted.

### MOVED-ART-LOOK
- Every object shows its top and its front. Look: a cozy medieval tavern (docs/mood.png is a mood
  reference, never something to copy): warm wood browns, orange candlelight, deep red and green,
  many small props, dark warm outlines. The crypt is the opposite: cool and dark, few warm lights.

### MOVED-ART-SIZES
- Sprite sizes: docs/BRIEF.md 12 (avatar 32x64, floor texture 64x64, blocks and icons 32x32).
  Anchor = bottom center of the footprint. Art is code-drawn boxes (the fallback) or Aseprite PNGs per piece (docs/PLAN-SPRITES.md, docs/ART-STYLE.md).
  ITEM ICONS: every item has data icon { shape, colors } (palette NAMES); render/drawIcon.ts draws it.

### MOVED-SAFETY
- Chat: public in the room only, word filter, report button, per-player mute, rate limits. No
  private messages, no friend requests in v1. Room owners can set a room to private. No real-money
  purchases. No loot boxes in the usual sense; the ONE random thing you pay for is a PACK (BG8), and only
  under these FAIRNESS RULES: gems are earned in play only, never bought with money; the contents and
  the rank odds are shown on the pack card before buying; duplicates are allowed (extra copies are spares,
  kept in the bag); no timers, limited offers or daily tricks that push buying. Online is open to everyone since 7 Dec.

### MOVED-STATE-SAVES
- DUNGEON_ROUND is 2. SAVE_VERSION is 69 (69 Sevenfold, 68 jewel plinth, 67 jewel blocks, 66 splice tree S5: old-client guards, no shape change; 65 land wild finds; 57 to 64 mostly new ids (splice tree, furniture); 56 KITCHEN APART: Room.apartOffer on old square taverns, nothing moves until the player picks Rearrange / Keep mine (tavernLayout.ts); 55 WARDROBE: Player.wardrobe copies per clothing id replaces unlockedClothing + clothingSpares, start clothes at least 1, nothing lost; 54 FREE PLACEMENT: optional rot / wallSide / z; 53 MINE LIFT: Player.mineDeepest; 52 REALM: GameState.realm = newRealm(seed hash of player id + name), nothing changed, spawn null; 51 TAVERN CLAW: TavernState.claw { tokens 0, freeDay '', freeUsed 0, pile null }; 50 COMMISSIONS: TavernState.commissions [] + commissionDay; 49 RENOWN: TavernState.renown backfilled 10 x past tavern entries max 600, renownClaimed []; 48 TAVERN NIGHT: TavernState.nightRestUntil 0, optional night; 47 FISH RECORDS: optional Player.fishRecords, empty at first; 46 ROOM DROPS: Room.drops, empty for every room; 45 ECON-1: gems = old gold + 4 x old gems, gold = 0 (rare trade money), 44 the food stash: TavernState.stash + lastLoaded, a serving hatch per tavern, 43 the skill tree v2: Player.skills tree 2 + one free reset, 42 the kitchen is ABOVE the tavern + the modular bar replaces counter and counter_ext, 41 the stove is a 2 x 1 cell range (w 64), 40 the kitchen annex is open (no partition) and about twice as big, 39 the kitchen is an attached annex of the tavern + round table retired, 38 optional Player.skills + level cap 12, 37 the kitchen is a walled tavern area (the kitchen room is dissolved), 36 the cellar room, 35 room kinds kitchen and cellar, 34 ledger folds into quests.folded counters past 2500 entries, 33 quests.claimed for daily quests and achievements, 24 taps+register, 25 Inn name, 26 casks, 27 Inn doors, 28 usable pieces and the cat, 29 held mug perfect pour, 30 plants on blocks, 31 the waiter tray replaces holding, 32 stacked blocks: Room.blocks per cell is an array). LocalGameAPI only. The indoor lighting look is approved: keep it.

### MOVED-CONV-UI
- BAG 10 DEC (owner): the hotbar holds only what the player PUT there. A tap on a furniture piece, block or seed in the bag puts it on the hotbar and picks it (block / seed in the hand); a full bar replaces the picked slot, else the last slot (shared hotbarPutSlot), the replaced stack goes back to the bag. Nothing jumps onto the hotbar by itself (only the I2c first seed or block, once per device); a used-up or placed-out stack leaves its slot (bag.ts arrangeSlots). Take off: Off hotbar, or tap the slot in the drawer's hotbar row. INSPECT (item card) = finger hold ITEM_TIP_MS 450 with a rising fill (a scroll cancels) or mouse right-click; a one-time hint line in the drawer.
- UI LAYOUT: the room fills the screen; UI sits on top at the edges, never in solid bars; no frames on the permanent HUD (frameless outline text, round dark buttons). One
  panel style, Lantern Dark (.ui-panel, client/src/ui/lantern.css, docs/PLAN-UI-REWORK.md; the old .frame is gone); touch size at least 44 px;
  never set a font-family without var(--font). Info panel top-left; right edge = one column of
  icon buttons (Quest, Map, Catalog, Build, Dungeon, More); hotbar bottom-center with the Bag
  button at its right end; side panels built with ui/panelShell.ts, one open at a time, ending
  above the hotbar; toasts above the hotbar; debug tools only while Settings -> Debug is on. A new
  screen = a button in ui/sideButtons.ts plus a panel. Every buy asks first (ui/confirmBuy.ts). 3D HUD (three.html, PLAN-3D-UI 30 Nov; NOTES 3D CLEAN HUD): FREE ROTATION (owner 2 Dec, replaces the fixed-on-touch rule): the camera yaw turns FREELY on touch and PC in rooms, runs and the realm (tilt fixed): two-finger TWIST with a dead zone (works with the pinch zoom), NO turn buttons (owner 2 Dec): only a small COMPASS under the top bar at the right (tap = back to the first view; core/rotateControl3d.ts), PC right-drag and Z / C (held = spin; never with Ctrl / Cmd / Alt); Settings Controls 'Camera: Free / Snap to quarters' (default Free); ONE yaw for every camera, kept for the session (core/cameraPrefs.ts); one finger never turns (stick = move only; two thumbs landing together twist); STICK (2 Dec): no resting ring, it shows only under a dragging or holding thumb in the left zone, a quick tap there is a normal tap (serve, use, walk), Move with default Both in every orientation; top bar = player chip (head + xp ring, tap = Avatar) left, OPEN sign + gem pill (tap = Catalog) + Menu right; ONE menu popup of labelled tiles (core/gameMenu3d.ts, Settings inside); corner stack Worlds / Catalog / Build bottom-right and nothing else (emotes = a Menu tile + T); hotbar cells stay 44 px (under 389 px wide the 6th slot hides); icons by name in three/core/hudIcons.ts; free area in three/core/freeArea.ts. 3D DRAWERS (2.19, NOTES): the inventory slides UP from the hotbar (its peek: handle, finger swipe, Bag, I), the chat slides DOWN from a one-line peek under the top bar (Enter; local lines through core/chatBus.ts, the lobby hook).
  Texts stay at reading pace (shared/src/text.ts readingMs).

### MOVED-CONV-INPUT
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

## STAGED DISCOVERY (owner 8 Dec "fewer things but more fun"; rule shared/src/staging.ts)
A NEW save (createNewPlayer sets Player.staged = true; optional field, no SAVE bump) shows the tavern, the castle square, the hotel room / Grand Hotel and going online. Every other place and side feature (ladder shared/data/staging.json: land, commissions, lake, workshop, crypt, book, cellar, cravings, skills, mine, claw, showcase, bench, bardsBeat) opens when the tavern renown reaches its number (and the level for cellar 2, skills 2, mine 3), or at once when the save shows it was used; nothing ever closes again. A save without the field (every save made before 8 Dec) keeps everything open. The client shows ONE New card at a time (title, line, what to do first) never while an order waits (13 Dec: the first-steps guide holds cards back only until the first serve, then one per STAGE_CARD_GAP_MS); hidden things are only hidden from the Menu tiles and the Travel map. Kill switch STAGING_ENABLED, page switch ?stage=0 / ?stage=1. The 3D first-steps guide (guideV2.json) shows 9 steps: walk, turn the view, pour, brew, collect the brew, load the tap, cook, hang a wall piece, walk out to the castle square (the prices step is gone, L21); cut steps keep their data with movedTo = the New card that teaches them.

### MOVED-STATE-2D-17NOV
Historical: the CURRENT STATE lines of the 2D game as they stood in CLAUDE.md until 10 Dec 2026 (AU-10). Not current: step 10 (server) is live, the cat and regulars exist, pushing follows the later owner decisions.
- Done (17 Nov 2026): the game loops (hotel, tavern with taps/register/kitchen/casks, dungeon, farm, mine, lakeside), blocks and seeds, gems and packs, the One Inn doors (suite, tavern, garden),
  hats and emotes, usable furniture and the cat rules (cat not drawn yet), room stars, first-steps guide v3 (data shared/data/guide.json: it STARTS AT 0/N and only counts up; it opens with zoom (pinch or wheel), tap to walk and hold to walk, then the tavern steps; animated pointer, ready dots, one-time hint chip, replay in Settings), stacked blocks (max 3), planting on a block with a tap (SG4b), hands-on tap pouring (hold, perfect-window tip, tap the guest), hold/drag walking in
  the dungeon, 70+ furniture (5 medieval pieces added), the outdoors rework (crypt and lakeside art, fx module, light layer, lakeside life), the UI skin (client/src/ui/skin.css), 63+ redrawn icons.
- Art direction (owner): cozy MEDIEVAL pixel look like Travellers Rest, original only: docs/ART-STYLE.md, PIXEL-ART-GUIDE.md, ART-REDO.md, PLAN-CHARACTERS.md (cosy three-head avatar, layers in
  client/src/assets/sprites/avatar, rig data shared/data/avatarRig.json and ramps.json), PLAN-UI.md, PLAN-REWORK-OUTDOORS.md; research: RESEARCH-GAMES.md and RESEARCH-DEEP.md.
- In progress: C18 layered avatar renderer (box avatar stays as fallback), avatar sit frames and more clothes, UI round 4 (title screen, pour bar, icons), furniture and item icon rounds, tester run 2 fixes
  (docs/FIXLIST.md), SG3d/SG5/SG6, ST2 stack look. Owner decisions open: the avatar style lock, pushing is done only when the owner says so.
- Not done: step 10 (server, a placeholder), cat art, renown/regulars (tavern deep). The game has been run in a browser (Playwright e2e and tester runs); the avatar style lock is still the owner's.
