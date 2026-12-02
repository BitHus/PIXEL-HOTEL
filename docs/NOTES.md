# NOTES


Details of earlier steps, moved out of CLAUDE.md (roadmap item 1.0). Grouped per topic: read the
part you need, not the whole file. The text is as it was written at the end of each step, so a
later part can overrule an earlier one (the order inside a topic is oldest first). The rules
themselves are in CLAUDE.md (short) and docs/BRIEF.md (the full brief). When a step adds files,
conventions or measurements, add them here under the right heading, not in CLAUDE.md.

Contents:
- History (the old CURRENT STATE and plan notes)
- Project setup and deploy
- File lists: shared/ (steps 1 to 5b)
- File lists: client/ (steps 1 to 5b)
- World, camera and screen
- Input rule and build mode (full text)
- Navigation
- Furniture and placing (steps 4, 4b)
- Sitting and lying (step 5b)
- Game API, saving and save migrations
- Inventory, chat and texts (step 5)
- UI: layout rule, UI polish, logo splash
- Shop, catalog, styles, hints (step 7)
- Room shapes, character creation, new-game intro (step 7b)
- Shop life (step 9d; REMOVED in S1: only the guests' look, talk and the staff zone live on, see S1)
- Fix list after 9d (nav, natural customers [removed in S1], staff only, chests)
- Dungeon logic (step 8)
- The dungeon in the game (step 9)
- Farm and cooking (step 9b)
- Mine and forge (step 9c)
- Ranks and the Book (step 9e)
- Lakeside: woodcutting and fishing (step 9f)
- Atmosphere: light, shadows, backdrop, dust, sound
- BG5: blocks and punching, gems core, gain popups (step BG5)

## History (the old CURRENT STATE and plan notes)

Steps 1 (project skeleton), 2 (room view), 3 (avatar and walking), 4 (furniture), 4b (placing
and the item menu), 5 (inventory, UI, chat, local saving, camera intro; the bag reworked to the
docs/UI-REFERENCE.md layout with parchment panels), 5b (sitting and lying; lying reworked after
5b: drawn inside the bed only), 7 (shop, gold and upgrades; serving at the counter added after
it), 7b (room shapes, character creation, the new-game intro), 8 (dungeon logic) and 9 (the
dungeon in the game: view, HUD, screens, crafting, the Blacksmith), 9b (farm and cooking) and 9c
(mine and forge) are done, and so is the UI polish step (after 9c, see UI POLISH). The atmosphere
step (lighting, shadows, backdrop, dust, sound; see ATMOSPHERE), the logo splash and step 9d (shop
life, see STEP 9d) are done too, and so are the fix list after 9d (see FIX LIST AFTER 9d), step 9e
(ranks and the Book, see STEP 9e) and step 9f (the lakeside, see STEP 9f). Step 6 (docs/STYLE.md) has not been done yet. Next (docs/NEXT-STEPS.md):
9g (livelier hotel), 9h (dungeon
types, with round 2), 9i (questline), then step 6 (art), then step 10.
- Plan after step 9 (owner's decision): playtest, then step 9b (farm, section 10b), step 9c
  (mine and forge, section 10c), then dungeon round 2, then step 6 (art), then step 10. The
  step prompts are in docs/NEXT-STEPS.md.

## Project setup and deploy

- package.json: npm workspaces (shared, client, server). Root scripts: dev (client Vite dev
  server), build (client), test (vitest run), typecheck (tsc in every workspace).
- tsconfig.base.json: strict, noUncheckedIndexedAccess, moduleResolution bundler, noEmit.
  Imports inside shared/ and client/ use the .ts extension (allowImportingTsExtensions).
- vitest.config.ts: tests are *.test.ts files next to the code (shared, client, server).
- .github/workflows/deploy.yml: the deploy. Every push to main: Node 22, npm ci, npm run build
  -w client, client/dist goes to GitHub Pages (https://bithus.github.io/pixel-hotel/; repo
  Settings -> Pages -> Source: GitHub Actions). The site lives under /pixel-hotel/, so the vite
  base stays './' (relative asset paths): never use absolute paths like '/assets/...'.
- netlify.toml: the old Netlify deploy (stopped: free plan credits used up). Kept for now.
- server/ (ONLINE P1 + read-only visits, stage A of docs/PLAN-ONLINE.md; run `npm run server`, ops in docs/OPS.md): src/index.ts (start,
  refuses an unsafe env via config.ts configProblems), config.ts (PB_* env only), db.ts (better-sqlite3, numbered MIGRATIONS: 1 accounts/sessions/
  saves/backups, 2 room_shares/visit_blocks/reports, 3 banned_until/ban_reason), http.ts (node:http router, CORS one origin, body caps, rate limits,
  30 s request / 10 s header timeouts, 500 sockets), accounts.ts (shared usernameProblem/passwordProblem, bcrypt, sha256 session tokens, max 10
  sessions per account, bans: right password + banned = 403 'banned', a wrong one never tells), saves.ts (readSave from shared, newest savedAt
  wins, backups), rooms.ts + roomView.ts (share codes, public board, RoomView without wallet/bag/ledger), admin.ts + adminCli.ts (set-password,
  ban, unban, delete-user). Tests: server.test.ts, visits.test.ts, admin.test.ts, hardening.test.ts (all :memory: SQLite, server on port 0).
  The `ws` dependency is not used yet (P2 ws hub ON-9: walk, chat).

## File lists: shared/ (steps 1 to 5b)

- shared/src: config.ts (all constants), types.ts (data types, incl. Point and Rect),
  room.ts (Room, RoomKind, createRoom, floorRect, wallBandRect, left/rightBorderRect,
  bottomBorderRects, doorRect, doorZoneRect, roomBoundsRect, rectInside, rectInsideFloor,
  rectsTouch, rectsOverlap), nav.ts (NavGrid, buildNavGrid, findPath, smoothPath,
  lineOfSight, segmentTouchesRect, inflateRect, cell helpers), minHeap.ts (A* open list),
  avatar.ts (Avatar, AvatarLook, AvatarState ('idle' | 'walk' | 'sit' | 'lie'), walkAvatar,
  facingFor, pathLength, slidePoint), view.ts (Camera, screenToWorld, worldToScreen, fitZoom, centerCamera,
  zoomAt, panBy, clampCamera, snapCamera, settleZoom, easeZoom, cameraCenter, cameraAt,
  introZoom, introCamera, containCamera), api.ts (GameAPI interface, RoomState, Inventory,
  PlaceAt, SitResult, ItemsResult), palette.ts (Endesga
  32 hex list, the only place it lives), furniture.ts (FURNITURE_TYPES, getFurnitureType,
  footprintSize, footprintRect, snapCoord, nextFacing, fitsRoomKind, ridersOf, itemBlockers,
  doorPoint, doorReachesMiddle, canPlace, snapToSurface, planPlacement, rotateQuarter,
  moveItem, pickUpItem, standPointFor (shop customers only)), seats.ts (step 5b: SeatSpot,
  hasSeats, seatSpots, headDirection, headPoint, approachPoints, freeSeatsByTap, approaches,
  bestApproach, approachPath,
  planSit, SitPlan, onSeat, standUpSpot), placing.ts (step 4b: PlacingSession,
  startNewPlacing, startMovePlacing, moveGhost, rotateGhost, planGhost, confirmPlacing (null =
  refused while invalid), cancelPlacing (exact restore), rotateInPlace (null = does not fit),
  footprintCenter), index.ts (re-exports).
  nav.ts also exports reachableCells and nearestFreeCell.
  Step 5: materials.ts (MATERIAL_TYPES, getMaterialType, isMaterialId), gameState.ts
  (GameState: player, look, rooms, items (ALL furniture; roomId null = inventory), hotbar,
  bag (BagLayout), currentRoomId, nextUid, ledger; ChatLine), ledger.ts (applyChange: the ONE function for gold,
  material and new-furniture changes; writes a LedgerEntry; null if something would go below
  0), newPlayer.ts (createNewPlayer(config, at), DEFAULT_NEW_PLAYER, styleKey, arrangeState),
  inventory.ts (inventoryItems, furnitureStacks (stacked by type, furniture.json order),
  countInInventory, nextInventoryUid, materialStacks), bag.ts (BagTab, SlotArea, SlotRef,
  BagLayout, SlotLayout, emptyBag, arrangeSlots / arrangeForInventory, canMoveBetween,
  moveSlot (move or swap), hotbarToBag, sortBag, stackBag),
  chat.ts (cleanChatText), save.ts (SaveFile, saveKey, toSaveText, readSave, MIGRATIONS,
  isGameState).
- shared/data/materials.json: wood 3, cloth 6, bone 4, crystal 15 (+ a placeholder icon color).
- shared/data/furniture.json: the 12 starter furniture types (step 4), all box placeholders.
  Import it as '@pixel-hotel/shared' (TypeScript source, no build step).
- Avatar types moved from types.ts to avatar.ts (still exported from the shared index).

## BG1: the cell grid (step BG1)

- DATA: shared/data/roomShapes.json is in CELLS (x, y, w, h; door.x is a cell boundary): the old
  px numbers were rounded up to whole cells, overlaps re-cut, so wide_hall level 1 is 26 x 8 cells
  (was 7.5 high), plus has 8-wide arms (was 6.5), long and L doors moved to a boundary. shopStart
  spots were re-placed with nearestValidPlacement. shared/data/furniture.json: floor types have
  w and d in whole cells (px, multiples of 32; rounded to nearest, at least 1): sofa 3x1,
  counter 3x1, stall_table 3x2, round_table 2x2, bed 2x3, long_table 4x1, small things 1x1; art
  boxes, seats and slotSpots were scaled to the new footprint (bed seat dy -48). Wall items are
  unchanged (px). The farm plots are 2 cells apart on cells (64, 128, ... ; level 3 row at y 192)
  and the pot is one cell; the lakeside's water, pier and tree anchors are on cells.
- RULES: furniture.ts (footprintCells, poseAtCell, topLeftCell, anchorCell, poseForAnchorCell,
  isOnGrid, snapToCells, nearestValidPlacement; canPlace needs isOnGrid for floor items; wall items
  skip it; riders snap to the cells of their surface), placing.ts (planGhost snaps floor items to
  cells, wall items keep snapCoord; rotateInPlace keeps the anchor cell and is refused, not
  shifted, when it does not fit), room.ts (levelRects, cellOf, cellRectOf, cellOnFloor,
  floorCellList, floorStyleAt, dominantFloorStyle, paintFloorCells, paintWholeFloor; Room.floorCells
  is optional), economy.ts (paintFloor; applyStyle floor clears the paint; upgrade uses overlap with
  the door zone), config (BUILD_CELL, DOOR_ZONE 64 x 64, NAV_CELL, CASHIER_BEHIND_PX, STAFF_ZONE_*).
  The door zone now only forbids OVERLAP (an item next to it is fine). doorPoint is the middle of the
  zone's bottom row. SNAP (4 px) is for wall items only.
- WALL ITEMS: they keep x free (4 px, Shift = whole px) and their anchor y is the band's foot,
  because their art is drawn upward from there (z 12 to 52 in a 64 px band): moving y inside the
  band would push the art off the wall. The owner's text said "any x and y inside the band"; this
  keeps the old behaviour and is flagged for the owner.
- MIGRATION 13 -> 14: shared/gridMigration.ts snapItemsToGrid: recomputes room sizes, floor items
  (counter first, then back to front) go to nearestValidPlacement (rings of up to 40 cells), wall
  items stay when canPlace holds (else the nearest band spot, else the bag), riders go to the
  nearest free cell of their surface (else the bag), what has no spot goes back to the bag.
  readSave reports returnedToBag; LocalGameAPI.open adds it to the "save was updated" notice.
- CLIENT: render/cellGrid.ts (faint grid, view.gridLayer), build/floorPaint.ts (the paint session
  and rectangle preview), ui/paintBar.ts (brush swatches, # grid toggle, Done), roomPanel "Paint
  cells", roomView draws painted cells as runs of tiling sprites, prefs.cellGrid + Settings "Build
  grid". main.ts: paint mode takes taps and one-finger drags before placing and build mode.
- TESTS: furniture.test.ts (footprints, rotation and anchor cell, validity, door zone, a path
  through a 1-cell gap, wall items free), nav.test.ts, seats.test.ts, placing.test.ts,
  room.test.ts (cells, paint), economy.test.ts (paintFloor), save.test.ts (13 -> 14),
  localGameAPI.test.ts (paintFloor).

## BG2: item icons (step BG2)

- DATA: every item has `icon: { shape, colors }` in its data file: materials.json (ore, bars, wood,
  cloth, drops), crops.json (`icon` for the crop, `seedIcon` for its seed), food.json, drinks.json,
  fish.json (fish and fished-up things), forge.json pieces, gear.json (the potion), clothing.json,
  furniture.json (inventory icon) and extraIcons.json (the dungeon key). `color` fields stay (the
  farm art and the old placeholders still read them); the icon is what items show.
- SHAPES: ICON_SHAPES in shared/src/icons.ts (type IconShape, isValidIcon, iconKey). It has the
  goods shapes (ore, bar, fish, leaf, mushroom, log, potion, bread, mug, gem, seed, block, cloth,
  bone, boot, key, ring, plate, bottle, shell, ...), gear and clothing (sword, armor, pickaxe, axe,
  rod, helmet, shirt, hat, trousers, skirt, hair) and furniture silhouettes (chair, table, lamp,
  shelf, bed, rug, plant, box, ...). seed, block and gem are there for BG4 to BG8: a new item picks
  an existing shape or adds one (to ICON_SHAPES and to DRAW in iconPixels.ts; a test fails if not).
- COLOURS: PALETTE_NAMES / PaletteName / paletteColor in shared/src/palette.ts (our own names for
  the 32 colours; `outline` = the dark warm one). colors[0] main, [1] accent, [2] third (missing
  ones follow the one before). No hex anywhere else.
- LOOKUP: shared/src/itemIcons.ts iconGroups() lists every icon by group (material, seed, crop,
  food, drink, fish, thing, furniture, clothing, gear, extra); shared/src/icons.test.ts checks every
  one is valid and that no two items of a group share shape + colours.
- DRAWING: client/src/render/iconPixels.ts iconPixels(icon, rank?) is pure: a 32x32 array of hex
  (null = empty). Each shape paints flat fills with a small Pen (rect, oval, poly, line); then ONE
  pass adds light from the top-left (lighter edge where the pixel above or left is empty, darker
  where below or right is) and the 1 px outline; a rank adds a 1 px frame in RANK_COLORS (the art
  keeps the outer ring free). client/src/render/drawIcon.ts drawIcon(shape, colors, rank?, size?)
  paints it on a canvas, iconDataUrl(icon, rank?) for <img> slots, iconTexture(icon, rank?, size?)
  for PixiJS (nearest), lootIcon(loot); all cached per (shape, colors, rank, size).
- USED BY: ui/itemIcon.ts (materialIconUrl, furnitureIconUrl, clothingIconUrl, gearIconUrl,
  potionIconUrl, keyIconUrl) for the bag, hotbar, run bag, catalog, seeds, shelf picker, Book,
  recipes, cooking, lunch box, the forge (every tier and bar now shows its icon) and the confirm
  dialog; render/slotGoods.ts for goods on stalls, shelves and in customers' hands (the 32 px icon
  sampled down to 12 px). The slot border already shows the rank, so HTML slots pass no rank.
- NOT DONE ON PURPOSE: chest and kill drops in the dungeon are still floating TEXT (BG3 makes them
  icon popups); no gems or blocks yet; styles keep their own previews (they are not items).
- PLACEHOLDER: the shapes are rough on purpose. Real pixel art replaces drawIcon per item in
  phase 4 (a sprite per item id wins over the shape); the data stays as the fallback.
- CHECK BY EYE: render all icons on one sheet (a vite-node script over iconGroups() + iconPixels()).

- ART PASS (furniture look): furnitureArt.ts `detail()` adds plank seams, a lit top edge, vertical boards, a
  foot line and a knot to every box, and a woven border plus fringe to flat things (rugs); the shape and
  outline do not change. iconPixels.ts: 21 furniture icons redrawn bigger (slatted chair, cushioned sofa,
  filled bookshelf, bed with pillows, patterned rug, potted plant, crate, barrel, throne, counter, tank...).
  Keep the outer 1 px ring free (a test checks it). ui.css .slot: wooden inner frame line, bottom shade,
  rank corner studs (::after). CHECK BY EYE: `npx tsx tools/art-sheet.ts out.ppm 2` (a contact sheet of
  every furniture icon and room sprite; tools/icon-sheet.ts does the same for the other shapes; convert the PPM to PNG).

## File lists: client/ (steps 1 to 5b)

- client/src/main.ts: Pixi app (resolution = devicePixelRatio, nearest scaling). Opens
  LocalGameAPI, enters the saved current room (openRoom: draw room, items, avatar in the door
  zone, camera intro), keeps the camera, wires the HTML UI. Taps call api.walk / api.sit; the
  ticker animates the returned path with walkAvatar. Refits the camera on window resize.
- client/src/api: localGameAPI.ts (LocalGameAPI implements GameAPI + LocalSaves (export,
  import, restore backup, new game); also debugSetBlockers), saveStorage.ts (SaveStorage
  interface, browserStorage (localStorage), memoryStorage (tests)). localGameAPI.test.ts covers
  new game, placing / pick up, rooms, save/load, export/import, damaged and old saves.
- client/src/render: roomView.ts (RoomView: world container with floorLayer, rugLayer (holds
  the `rugs` DepthLayer), debugLayer, wallLayer, objects, ghostLayer; call view.update() each
  frame), depthLayer.ts (DepthLayer: a y/x/uid-sorted list; uses Pixi zIndex sorting),
  depthOrder.ts (DepthKey with optional `sub`, compareDepth, itemDepthKey, avatarDepthKey,
  tested), furnitureArt.ts (boxesForFacing, surfaceHeight, drawFurniture, tested),
  furnitureSprite.ts (FurnitureSprite: one item's art at its anchor, lifted when on a
  surface), itemViews.ts (ItemViews: one sprite per placed item, sync(items, hidden), uidOf
  for hit testing, screenBounds(uid), shake(uid) + update(dtMs) for a refused rotate), bareStyles.ts (bare floor texture made in code, bare wall colors),
  colors.ts (shade/desaturate for placeholder art), cursorCross.ts (screen-space cross),
  avatarSprite.ts (AvatarSprite: box placeholder 32x64, down/up/right drawn, left = right
  mirrored, 1 px dark warm outline, 2 px bob every WALK_BOB_MS while walking; step 5b poses:
  sit (upper body lowered 14 px, bent legs; down/up/right, left mirrored) and lie (setLying:
  the lieArt.ts drawing, tied to the bed's anchor)), lieArt.ts (lyingRects: only the head and a
  little of the shoulders on the pillow, turned so the top of the head points to the pillow end,
  then the bed's own 'cover' boxes drawn over them, so the avatar looks tucked in; everything
  inside the bed's drawing in all 4 facings, tested), seating.ts (Seating: the seat goal, the
  SEAT_SLIDE_MS slide onto a sit seat (lying has no slide: the avatar is put on the seat at once
  and kept there), the pose and the lying drawing; stillThere / standUp).
  furnitureArt.ts also has drawFurniture(type, facing, role) and roleFloorRects (pillow, cover).
  RoomView has a debugLayer (above rugs, below the wall) for debug drawings.
- client/src/debug/blockers.ts: BlockersDebug (debug only, not a game feature): drawn
  rectangles that block navigation, a drag preview, and the faint blocked-cell overlay.
- client/src/input/cameraControl.ts: the input rule below (pan, zoom, tap, draw hook). Uses
  Pixi federated events on the stage.
- client/src/input/cameraIntro.ts: CameraIntro (the room intro; cancelled by onGestureStart).
- client/src/ui/debugLabel.ts: HTML label with world x, y and zoom (only while Debug is on).
- client/src/ui/blockersButton.ts: "Blockers (K)" toggle and "Clear" (left, only while Debug
  is on), plus the K key (B is Build).
- client/src/ui (step 5): ui.css (THE frame style and all UI CSS; the pixel fonts Pixelify Sans
  and Jersey 15 (digits), both SIL OFL, are hosted in client/src/fonts with their licenses),
  panelShell.ts and layoutVars.ts (UI polish step, see UI POLISH), dom.ts (el, textButton,
  iconButton, typing), pixelIcons.ts (pixel-map SVG icons: bag, avatar, chat, gear, coin,
  chair, wood, sort, stack, hammer), format.ts (shortNumber: 1.2k, tested),
  itemIcon.ts (inventory icons: a small version of the boxes / a material box; fitRects tested),
  press.ts (tap / long press / drag on HTML slots), panels.ts (one side panel open at a time;
  adds the ✗ close button),
  sideButtons.ts (right-edge column), buildMode.ts (play / build mode, Build button, screen-edge
  border, B and Escape), infoPanel.ts (gold, room name, Hotel / Shop), hotbar.ts,
  bagPanel.ts (the inventory panel of docs/UI-REFERENCE.md: icon tabs, hotbar row, 36-slot
  grid, Sort / Stack, gold strip; picking up and dropping stacks; slotRefOf), avatarPanel.ts,
  chatPanel.ts (log + input),
  chatBubbles.ts, settingsPanel.ts, toast.ts.
- client/src/build/placer.ts: Placer (one placing session + the ghost drawing; startNew takes
  an inventory item of the type (false if none), place() asks hooks.commit (the GameAPI),
  rotate, cancel, drag, screenBounds). client/src/ui/placeBar.ts: floating ✓ ↻ ✗ bar above the ghost (Enter,
  R, Escape). client/src/ui/itemMenu.ts: item menu (build mode: Move, Rotate, Pick up) + name card.
  client/src/ui/anchorAbove.ts: puts a floating element above a screen rect, inside the screen.

## World, camera and screen

- CAMERA INTRO (step 5): each time a room opens (also after a reload): overview, then the
  intro (section 4). It ends at containCamera(camera centered on the avatar), so the screen stays
  inside the room. Any press or wheel on the room cancels it (cameraControl onGestureStart).
- World: floor is (0,0)-(w,h). Wall band is y -64..0 over the floor width. Side borders run
  x -16..0 and w..w+16 from y -64 to h+16. Bottom border y h..h+16 with the door gap.
- The camera state is unsnapped and clamped with clampCamera (screen center stays inside
  roomBoundsRect). Drawing and hit testing use snapCamera(camera) (world offset on whole
  screen px). Keeping the state unsnapped stops zoom drift.
- Screen coordinates are CSS px. The canvas renders at the full devicePixelRatio
  (resolution = dpr, autoDensity), so app.screen stays in CSS px. main.ts re-sizes the
  renderer when the ratio changes (browser zoom, other monitor). snapCamera(cam, dpr) puts
  the world offset on whole device px.

## Input rule and build mode (full text)

- CHANGED IN BG5: PLAY MODE also places and punches blocks (see the BG5 section at the end). Build mode is for furniture only; everything below about play mode walking still holds for taps that are not on a block and not a block placement.

- INPUT RULE (touch and mouse):
  - A press is a TAP only if it moved less than TAP_MAX_MOVE_PX (8 screen px) and was held
    less than TAP_MAX_MS (300 ms). Anything else is a DRAG (or a LONG PRESS), and neither ever
    makes the avatar walk. What a tap does depends on the mode (client/src/ui/buildMode.ts):
  - PLAY MODE (the default): a tap on the floor, a rug or any item without seats walks
    there (the item is ignored; a blocked point walks to the nearest free cell). A tap on an
    item with seats walks to its nearest free side and sits or lies (step 5b; the item shakes if
    no seat can be reached). A long press does nothing. No item menu.
  - BUILD MODE: the Build button (hammer, right-edge column, right after Bag) or the B key
    toggles it; placing from the hotbar or the bag turns it on. Taps never walk. Building is
    fast (owner's decision after 9e; like other building games): a DRAG that starts on an item
    moves it (the ghost follows the finger; letting go puts it down, or back where it was with a
    shake when it does not fit); a drag on the floor pans. A tap or long press on an item
    selects it and opens its menu (Rotate, Pick up; no Move button); with an item selected a tap
    on a free spot moves it there at once (a shake when it does not fit), a tap on the item again
    lets it go. The
    Build button is highlighted and a thin warm border (.build-frame) runs around the screen
    edge. Build again, or Escape (when no panel is open and nothing is being placed), returns
    to play mode, closes the menu and cancels a placing session.
  - In both modes a tap on the room with a panel open only closes the panel.
  - Touch: one-finger drag pans. Two fingers pan and pinch-zoom freely (the point between
    the fingers stays fixed).
  - Mouse: left click taps, left-drag and right-drag pan. The wheel zooms freely around the
    cursor and glides to its target (WHEEL_ZOOM_SPEED, ZOOM_EASE_MS; cameraControl.update
    runs every frame).
  - ZOOM SETTLE: a gesture ends when the second finger lifts (pinch) or after
    WHEEL_GESTURE_END_MS (200 ms) without a wheel event. Then the zoom eases (ease-out,
    ZOOM_SETTLE_MS) to settleZoom(zoom, overview, dpr) around the gesture's focus point,
    and the camera state is snapped with snapCamera (setCamera(cam, snap = true)). The
    overview zoom stays a settle target even when zoom * dpr is not whole there. A new pinch
    or wheel cancels a running settle; a one-finger pan runs alongside it.
  - Blockers mode (debug, step 3; key K, button "Blockers (K)"): while it is on, a one-finger / left drag draws a blocking
    rectangle instead of panning (getDragMode() returns 'draw', drags go to onDraw). Two
    fingers and right-drag still pan/zoom. Taps still walk.
- Build mode came back as a play / build mode switch (a change to step 4b, made after step 5):
  see INPUT RULE. The old "Build (F)" toggle and item strip of step 4 are gone for good.
- cameraControl reports long presses as onPoint(start, 'longpress', target at press start).

## Navigation

- NAVIGATION (shared/nav.ts, rewritten in BG1): NAV_CELL = BUILD_CELL = 32 px, no avatar radius
  (AVATAR_RADIUS is gone; before BG1 it was 4 px with 8 px cells). A cell is blocked if ANY part of it
  is outside the floor or a blocker touches it. A gap of one free cell is walkable (tested at every
  row); a gap that is not a whole free cell never is. The biggest room is 34 x 18 cells at most.
  Customers: queue spots and the paying spot are cell centres (QUEUE_SPACING_PX = one cell); the
  staff zone is the cells behind the counter (STAFF_ZONE_DEPTH_PX one cell, side 0). The
  shopkeeper's spot is CASHIER_BEHIND_PX = half a cell behind the counter. Seat approach points are
  half a cell outside the footprint, level with the seat: a side whose neighbouring cell is blocked
  does not count. The rest of this paragraph is the pre-BG1 text and still holds for the dungeon and
  for how paths, line of sight and re-pathing work:
- NAVIGATION (shared/nav.ts): NAV_CELL 8 px, AVATAR_RADIUS 4 px (owner's decision after 9d; it
  was 16 and 12). A cell is blocked if ANY part of it is outside the floor or overlaps a blocker
  grown by AVATAR_RADIUS, so every point in a free cell is at least the radius away from every
  blocker. A gap between two items of 24 px or more is always walkable (it keeps 16 px, so a
  whole free cell at every 4 px alignment), 16 to 24 px depends on the alignment, under 16 px
  never (tested). The owner asked for a radius of about 6; with 8 px cells that would need 28 px
  for a gap, so it is 4. The avatar may overlap furniture edges a little. The biggest room is
  104 x 72 cells; a path takes a few ms (tested). The dungeon keeps its own cells
  (DUNGEON_NAV_CELL 16, no radius). Line of sight fails if the
  segment touches a blocked cell (edges count). findPath returns points starting with the
  avatar's position; the client walks path.slice(1). A free but unreachable target gives
  null; a blocked target walks to the nearest reachable free cell center. If the avatar
  stands on a blocked cell (a blocker drawn on it), it leaves via the nearest free cell.
- When blockers change, the grid is rebuilt and a walking avatar re-paths to its goal.
- Debug blockers (step 3) are sent to LocalGameAPI with debugSetBlockers (not saved, cleared
  when the room changes).

## Furniture and placing (steps 4, 4b)

- FURNITURE (step 4):
  - ArtBox is { dx, dy, w, d, z, h, color } for the 'down' facing: (dx, dy) is the box's
    front-left corner on the floor relative to the anchor (dy <= 0 goes back), w x d its floor
    size, z its height above the floor, h its front face height, color a palette INDEX (hex
    lives only in palette.ts). 'right' and 'up' turn the boxes on the floor, 'left' mirrors
    'right'. Boxes draw sorted by z, then back edge, then front edge. type.height is the
    tallest box extent (tested). Barrel, crate and bed are taller than the section 12 art
    sizes because their footprints are as deep as those sizes.
  - Riders: an onSurface item on a surface has onItemUid set and is drawn surfaceHeight px
    higher, right after the surface (depth key `sub`). moveItem moves and turns riders with
    the surface (riders that no longer fit go to the inventory); pickUpItem takes them along.
  - canPlace's `items` are the OTHER items (leave out the one being moved). Items on surfaces
    never block the floor. doorReachesMiddle: the free cell nearest the room middle must be
    reachable from the door point.
  - Nav blockers = debug rects + itemBlockers(items, roomId) (blocking items on the floor).
  - Placing (step 4b; faster after 9e): tapping a hotbar or bag slot starts a placing session
    for a NEW item (the ghost starts in the middle of the screen; build mode turns on). A tap on
    the room puts it there at once when it fits (else the ghost goes there, red); a one-finger /
    left drag anywhere moves the ghost by the drag distance and letting go places it when it
    fits (getDragMode returns 'draw'); ✓ / Enter also places, ↻ / R rotates, ✗ / Escape cancels
    (the item stays in the inventory). Moving a PLACED item: a drag that starts on it in build
    mode (cameraControl passes the press target to getDragMode; main.ts calls placer.startMove;
    the item and its riders are hidden while the ghost shows; no ✓ bar: Placer.moving), or a tap
    on a free spot while it is selected (api.moveItem directly). Two fingers and right-drag still
    pan/zoom. No hover-follow. After placing the session ends, and a moved item stays selected. Shift
    (held) turns the 4 px snap off. Items picked up go to the inventory (roomId null).
  - Item menu (build mode only, see INPUT RULE): a tap or long press (LONG_PRESS_MS, without
    moving) on a placed item opens its menu (Rotate, Pick up); a tap on another item opens that
    one's, a tap on the same item closes it, a tap on a free spot moves the item there. Sitting is play mode only (no Sit button). Rotate turns in place (rotateInPlace) or shakes the item when it does not fit. The menu and
    the place bar follow their target every frame.
  - Hit testing: cameraControl passes the Pixi event target to onPoint; item containers are
    eventMode 'static' and ItemViews.uidOf maps a target to an item. The cursor cross, the
    avatar and the ghost layer have eventMode 'none' so they never hide an item from a tap.
  - Sitting and lying: see SITTING AND LYING (step 5b) in the notes below.

## Sitting and lying (step 5b)

- SITTING AND LYING (step 5b): FurnitureType.seats = [{ dx, dy, pose: 'sit' | 'lie' }] for the
  'down' facing, relative to the anchor, turned with the item (seatSpots). For 'lie' (dx, dy) is
  the middle of the body; the head is LIE_HEAD_PX toward the pillow (headDirection: up for a
  'down' bed, left for 'right', down for 'up', right for 'left'); the drawing centers the head
  on the pillow box. Seats: chair 1, settle (sofa)
  2, bench 2, bed 1 lie. `sittable` stays in the data (true = has 'sit' seats; tested); code uses
  hasSeats. standPoint is only for shop customers now. ArtBox.role: 'pillow' marks the pillow
  (tests), 'cover' the blanket that is drawn again over the lying avatar's head and shoulders.
  - A tap (play mode) on an item with seats: api.sit(uid, tap). planSit takes the free seat
    nearest to the tap (taken = seat indices other avatars use; [] until step 10), then the
    approach point with the shortest real route (fix after 5b): for every approach point,
    approaches() runs findPath from the avatar, and route = pathLength of the smoothed path plus
    the slide from its end onto the seat (without the slide a side whose walk ends in a free cell
    nearer the avatar looked shorter and the avatar went the long way round). No straight-line
    distance and no preference for the front. bestApproach: routes within APPROACH_TIE_PX (8) of
    the shortest are equal, and then the one ending nearest the tap wins. Approach points: below,
    left, right and above the footprint, AVATAR_RADIUS outside it, level with the seat; the
    point's own cell is usually blocked, so one counts as reached when the walk ends within
    APPROACH_REACH_PX (16) of it. A side next to other furniture counts exactly when the gap has a
    free nav cell for the avatar (tested at every 4 px alignment; depending on alignment a gap
    needs 16 to 24 px). If that seat cannot be reached the next free seat is tried; nothing
    reachable = the item shakes.
  - On arrival the client slides the avatar onto a sit seat in SEAT_SLIDE_MS (150 ms, straight
    line, may cross the footprint) and shows the pose. Sitting faces the item's facing. Lying
    (fix after 5b): no slide and no separate blanket box; the avatar is drawn inside the bed only
    (lieArt.ts): bed frame, then the head on the pillow, then the bed's blanket on top. The
    GameAPI puts the avatar on the seat at once (it only tracks time for walking).
  - Depth: a sitting avatar sorts right after its seat (right before it when the seat faces
    up); a lying avatar always right after its bed, with the blanket inside the avatar sprite.
  - Tapping the floor stands up and walks (the path leaves via the nearest free cell). Out of
    bed (fix after 9e): LocalGameAPI.standingAvatar puts a lying avatar next to the bed at once
    (standUpSpot, leaning to the side it is going to) before the path is made; before, the walk
    started in the middle of the bed and the avatar was hidden behind the bed's drawing for about
    a second. The client jumps to the path's first point as usual (more than 8 px off). Moving or
    picking up the item: the avatar stands at standUpSpot (where it is if that cell is free, else
    the nearest free cell center); LocalGameAPI and main.ts both do this with the same rule.
  - The bone chair (crypt furniture) does not exist yet; give it one 'sit' seat when it is added.

## Game API, saving and save migrations

- GAME API (step 5): the client changes nothing itself. Walking, sitting, placing (only
  inventory items: placeItem), moving, rotating, picking up, the hotbar, the look and chat all
  go through GameAPI; item calls return the current room's items + the inventory furniture
  (null = refused). LocalGameAPI tracks the avatar by time (walkAvatar on the elapsed ms), so a
  new path starts where the avatar is by now; the client walks the path from where it shows the
  avatar (it only jumps when that is more than 8 px off).
- SAVING (step 5): LocalGameAPI writes the whole GameState after every change to localStorage
  key 'pixel-hotel.save.v<SAVE_VERSION>' as { version, savedAt, state } (the same text is the
  exported file). One automatic backup ('pixel-hotel.save.backup'): the save as it was when the
  game was opened, or before an import / restore / new game. On open: a damaged save loads the
  backup (the damaged text is kept under '<key>.damaged'); an older version is migrated with
  save.ts MIGRATIONS, or the game resets with a message (old save kept as the backup). When the
  GameState shape changes: bump SAVE_VERSION and add MIGRATIONS[old]. SAVE_VERSION is 2
  (MIGRATIONS[1] adds an empty bag layout; arrangeState fills it).
- SAVE_VERSION is 21 (K1): MIGRATIONS[20] adds TavernState.cooks [] and one stove in the tavern (or the bag). Versions 14 to 20: see the BG sections and K1 below. (Older notes follow.)
- SAVE_VERSION is 13: MIGRATIONS[12] (step 9t) adds GameState.tavern (introSeen false) and puts a
  round table, 2 bar stools and a brewing barrel with root ale ready in the bag (newPlayer.ts
  addTavern, ledger 'tavern_gift').
- (Before 13:) SAVE_VERSION 12: MIGRATIONS[11] (step 9f) adds a level 1 lakeside room (the next free room id)
  with 8 whole trees (GameState.lakeside), Player.lakesideRoomId and Player.biggest {}.
- (Before 12:) SAVE_VERSION 11: MIGRATIONS[10] (step 9e) adds Player.seen (everything owned now counts as
  seen, first seen at 0), bookOpenedAt 0, bookRewards [], and kills {} / met [] on a saved run.
- (Before 11:) SAVE_VERSION 10: MIGRATIONS[9] (fix list after 9d) gives the customers in the line the new
  fields (buys, plan, step, doing, followId, talk, holdMs) and drops looks / looksMax / decorLeft.
- (Before 10:) SAVE_VERSION 9: MIGRATIONS[8] (step 9d) adds ShopState.lastLines {} and keeps only the
  customers carrying an item (with the new Customer fields; the catch-up puts them on their spots).
- (Before 9:) SAVE_VERSION 8: MIGRATIONS[7] (step 9c) adds Player.mineVisits 0 and turns a saved run into
  a crypt run (place 'crypt', no rocks, no lantern, basic pickaxe). Gear ids are unchanged.
- (Before 8:) MIGRATIONS[6] (step 9b) adds a level 1 farm room (the next free room id) with
  empty plots, Player.farmRoomId, and gives a saved run's player food [], buffs [] and
  attackCooldownMs 350.
- (Before 7:) MIGRATIONS[5] adds run: null (no run in progress).
- (Before 6:) MIGRATIONS[4] gives old rooms the square shapes, the old look clothing
  ids (short, long_sleeve, trousers), unlockedClothing [] and playerCreated true.
- (Before 5:) MIGRATIONS[2] adds the empty shop, hintsDone 0 and the counter and
  stall_table (addShopStartItems); MIGRATIONS[3] moves a counter still on the old spot against the
  back wall (176, 40) to the new start spot (176, 88), so the player fits behind it.

## Gains: what a call gave (step BG3, part A: shared rules and the API)

- shared/src/gains.ts: Gain { itemId, count, rank }, GainList, gain(), mergeGains() (same item +
  rank add up; empty counts drop), gainsSince(before, after) (the ledger entries written between two
  states: materials and furniture that came IN; reasons dungeon_bank, lunch_box, shelf, tavern_order
  are not gains), gainsFromRunEvents(events) (the run's 'loot' events with their rolled rank, minus
  'left_behind'; gold is never a gain). Gold is not a gain anywhere (the wallet shows it).
- GameAPI: RunUpdate.gains (chest, kill drop, mimic, boss, rock/ore, gem), ChopUpdate.gains,
  FishUpdate.gains (the fish or fished-up thing), HarvestResult.gains, BuyResult.gains (catalog).
  craft, smelt, forge, cook, buyGear, buySeeds now return GainList | null (null = refused, an empty
  list = done but no item, e.g. a style recipe); forge and buyGear give the gear piece / potion id
  itself (gear is not in the ledger). Banking a run at the exit gives no gains (shown at the find).
- NOT DONE YET (BG3 part B): the popups above the head (queue helper, rendering, Settings
  "Popups"), claimBookReward and quest claims (gold only today, no items), packs (BG8), gems (BG4).

## Inventory, chat and texts (step 5)

- INVENTORY (step 5): the inventory is the player's furniture with roomId null plus
  player.materials (the counts). WHERE each stack sits is GameState.hotbar + GameState.bag
  (bag.ts): three slot areas, 'hotbar' (6), 'furniture' and 'materials' (BAG_SLOTS = 36 each).
  A slot holds a type id; every type the player has is in exactly ONE slot (hotbar or bag).
  arrangeState runs on every LocalGameAPI commit: gone types leave the bag, new ones go in the
  first free slot (a full tab grows by one slot, nothing is lost). A hotbar slot keeps its type
  when the last one is placed (dimmed), so Pick up puts it back there. The hotbar places the
  oldest inventory item of its type. Materials never go in the hotbar and cannot be placed.
  Bag panel: tap a furniture stack = place it (the panel closes). Move = drag (mouse), or
  long-press + drag (touch); a drop on a slot moves there (full slots swap), a drop elsewhere
  keeps it picked up until you tap a slot. A tap on a material picks it up, then tap a slot.
  The main hotbar takes drops too. Long-press a main hotbar slot: back to the bag. Sort =
  catalog order, packed; Stack = merge equal stacks and close the gaps (with one slot per type
  it only closes gaps). Player.unlockedStyles holds 'floor:<id>' / 'wall:<id>' (styleKey).
- CHAT (step 5): cleanChatText (one line, max 120 characters). Bubbles are HTML above the
  head, the newest lowest; they stay readingMs (at least CHAT_BUBBLE_MS), then fade over
  CHAT_BUBBLE_FADE_MS. The chat log
  (CHAT_LOG_MAX lines) is not saved and is cleared when you change rooms.
- TEXTS (after 7b): every text on screen stays at reading pace: shared/src/text.ts readingMs
  (at least TEXT_MIN_MS 4 s + TEXT_MS_PER_WORD 0.35 s per word), then fades over TEXT_FADE_MS.
  Toasts (toast.ts; a tap hides them) and chat bubbles use it. docs/UI-REFERENCE.md has the rule.

## UI: layout rule, UI polish, logo splash

- UI LAYOUT RULE (step 5). The room fills the whole screen; all UI sits on top of it at the
  edges, never in solid bars. Every frame, button, slot and panel uses the one frame style in
  client/src/ui/ui.css, as described in docs/UI-REFERENCE.md section 3 (reworked in the UI
  polish step, see UI POLISH below): a layered wooden frame around speckled parchment, darker
  inset sections, dense slots, raised buttons, dark name plates, dark brown text, square corners,
  pixel font, at least 44 px touch size, no default browser buttons. Places:
  - Top-left: the info panel, two short lines: coin + gold, then room name, level and a thin xp
    bar (hp and lantern bars under it in the dungeon and the mine).
  - Right edge: one column of square icon buttons: Quest, Map, Catalog, Build, Dungeon, then More
    (a small grid with labels: Workshop, Room, Avatar, Chat, Settings). The Bag button is not in
    the column (owner's decision after 9d): it sits at the right end of the hotbar, inside its
    frame, as tall as a slot (sideButtons.ts makes it, main.ts appends it to hotbar.el). From 900 px wide
    every button stands in the column. New screens add a button in sideButtons.ts (with a label
    = in the More grid) and a panel.
  - Panels: built with panelShell.ts; left of that column, always ending above the hotbar and
    scrolling inside; one at a time (panels.ts), each with a 36 px ✗ on its top-right corner. On
    a phone (<= 680 px) they start under the info panel and span the width (never half over the
    info panel). A tap on the room closes the open panel. Escape closes it. The bag is a bottom
    sheet above the hotbar on a phone.
  - Bottom center: the hotbar (6 slots of 44 px, icons only, a count on every stack, the last
    used slot is warm orange). Hidden while placing.
  - Floating bars (✓ ↻ ✗, the item menu) sit above their target (anchorAbove). Toasts appear
    just above the hotbar. Speech bubbles are cream with a dark outline and a small tail.
  - Debug things (x/y/zoom label, Blockers buttons) show on the left only while Settings ->
    Debug is on (off by default). Keys: I bag, B build mode, Enter chat, 1-6 hotbar, Escape
    closes (a panel first, then the placing session, then build mode), K blockers (debug).
- UI POLISH (owner's request after step 9c; docs/UI-REFERENCE.md sections 2 to 4 hold the rules):
  - Fonts: Pixelify Sans for letters; every digit comes from Jersey 15 (SIL OFL, client/src/fonts,
    license next to it) through the @font-face 'Pixel Digits' with unicode-range 0-9, first in
    --font. Never set a font-family without var(--font), or digits become unreadable again.
  - ui.css parts: .frame (9-slice SVG border image: outline, wood with a light top-left edge,
    corner nails, inner bevel; speckled parchment; 2 px hard shadow), .inset (darker section),
    .slot, .btn (pressed = 2 px down without shadow; .on stays pressed and is warm orange;
    disabled = flat and darker; .small = 36 px with a 44 px touch area), .plate (dark name plate),
    .divider (line with diamonds), .price-short (red). All colours are Endesga 32; the frame
    images are SVG data URIs in :root.
  - After the owner's example screenshots (general traits only, never copied, never in the repo):
    slots are light cream on a darker .tray (bag sections, hotbar, run bag); the bag's hotbar row
    is a dark wooden bar with a small diamond at each end; picker values sit on a light plate
    (.plate.light), dark plates are for names and titles; inactive tabs are darker wood.
  - ui/panelShell.ts: panelShell(parent, cls, title) -> { el, tabs, frame, title, body, strip }
    (tabs on the top edge, a title plate, the scrolling body, a slim strip below), tabBar (icon
    tabs; the open one is raised, orange and shows its name), iconBox, priceTag(price, gold).
    Every side panel uses it. ui/layoutVars.ts watchLayout keeps --info-h and --bar-h (hotbar or
    run bag height) on the UI root; ui.css places panels and toasts with them.
  - Catalog: cards (2 columns on a phone, 3 from 681 px): big icon, name, price; a tap opens
    "Buy this?". Too expensive = dimmed with a red price (the confirm panel shows it red, says
    "Not enough gold." and greys out Buy). A tag only when it cannot go in the current room
    ("Shop only", "Not here"), plus Floor / Wall and Owned for styles. Seeds: the confirm panel
    has Buy 1 and Buy 5 (confirmBuy `more`, answer 'more'). confirmBuy takes `gold` and `title`.
  - Bag: bagPanel.ts shownSlots = the rows up to the last filled slot plus one empty row (tested);
    no gold in the bag; Sort and Stack sit in the strip below the panel.
  - Icons: itemIcon.ts iconCanvasSize makes the icon canvas as big as the art, so icons fill
    their slot. New pixel icons: more, hair, shirt, trousers, shoe.
  - Look pickers: icon tabs; a style is a name plate ("Hair 2  Ponytail") between two small
    square arrow buttons; the Avatar panel shows the display name on a plate.
  - Panels pop in (scale 0.95 -> 1, 120 ms), off with prefers-reduced-motion.
  - Checked with a headless browser at 360 x 740 and 1280 x 800 (all panels, confirm panels,
    character creation, shop, farm, mine, dungeon).
- STEP 9t, PART A (the tavern: shared rules and tests only; the prompt is in docs/NEXT-STEPS.md):
  - Data: shared/data/drinks.json (root_ale, carrot_cider, pumpkin_stout, glowcap_tonic: inputs,
    minutes, mugs, baseValue per mug, tip (a share of the price; only the tonic), rank; values
    chosen by the AI, the owner may tune them). furniture.json: bar_stool (1 seat), round_table and
    long_table (surfaces), mug_shelf and menu_board (wall, appeal), keg_rack (appeal),
    brewing_barrel (FurnitureType.brews); all category 'shop_furniture', in the catalog.
    roomShapes.json shopStart gained round_table, stool_left, stool_right, brewing_barrel for every
    shop shape. npcLines.json gained no_seat, no_menu, table_talk, toast, drink_talk, order_wait,
    unhappy, thanks.
  - Types: DrinkId in MaterialId, MaterialGroup 'drink' (materials.ts DRINK_TYPES, getDrinkType,
    isDrinkId; shop category 'food'; the Book's Food tab, source "Brewed"), LedgerReason 'brew',
    'tavern_order', 'tavern', 'tavern_gift'. GameState.tavern (TavernState: menu, guests,
    nextGuestInMs, mess, brews, serveQueue, holding, history, lastLines, updatedAt, introSeen).
  - brewing.ts: Brew { barrelUid, drink, readyAt }, startBrew (the barrel must stand in the tavern
    and be empty; crops out, ledger 'brew'), brewReady / brewReadyInMs, collectBrew (mugs in),
    barrels, returnOrphanBrews (a barrel sold at the stall gives its crops back; a barrel in the
    bag keeps its brew; run it when items change).
  - tavern.ts: the menu (isServable = drinks and food; defaultMenuEntry: drinks on at baseValue,
    dishes off; setMenu, menuRows, menuOffers = on and in stock, chooseOrder (the price rule),
    coinsFor (price + tip), recordOrder). Seats (tavernSeats: a 'sit' seat with a table (a surface
    item or the bar) within GUEST_TABLE_NEAR_PX, never in the staff zone; each has a spot on the
    table; cached per items list; freeTavernSeats; pickSeats: a group together at one table when it
    fits, else spread). The player: requestServe (at most SERVE_QUEUE_MAX), pickUpOrder (at the
    bar: the next order into TavernState.holding), serveStops (behind the bar, then the table
    spot), cancelServe, collectCoins (ledger 'tavern'), clearDish, tavernCounts.
  - guests.ts: Guest (phases enter, to_seat, settle, order, eat, no_seat, no_menu, leave),
    stepTavern(state, world, dtMs, rng, at) -> { state, events } (TavernEvent: guests, say, order,
    refuse, sip, coins, unhappy, to_stall), deliverOrder (the guest starts eating), repathGuests,
    catchUpTavern (maths only), guestAvatar, rollGroupSize. TavernWorld.playerHere: the patience
    only runs while the player is in the tavern; while away guests only come while fewer than
    AWAY_ORDERS_MAX are there. An order takes the unit out of the bag at once (ledger
    'tavern_order', never a Book find) and gives it back when the guest leaves unserved. Guest ids
    come from ShopState.nextCustomerId, so a guest who looks at the stall on the way out
    (GUEST_BROWSE_STALL_CHANCE; customers.ts stallVisitor) is the same person as a shop customer.
    Never more guests than tavern seats, at most GUEST_MAX. Shop customers no longer sit on tavern
    seats (customers.ts freeSeats). Config section "The tavern (step 9t)".
  - A new game: createNewPlayer places the bar, the stall table, the round table, 2 stools and the
    barrel (uids 1 to 6; config TAVERN_START_ITEMS) and the barrel holds root ale that is ready.
  - Part B must: call stepTavern next to stepShop in LocalGameAPI (and catchUpTavern where
    catchUpShop runs, repathGuests and returnOrphanBrews when items change), walk the avatar along
    serveStops, draw guests, orders, coins and dishes. Part C: the brewing and Menu panels, the
    toast for TavernState.introSeen false, the tavern texts, tools/simulate-economy.ts.
  - Tests: tavern.test.ts (menu, price rule, seats, coins and dishes, the serve queue),
    guests.test.ts (seating and groups, the serve chain, patience, the away rule, the ledger),
    brewing.test.ts (real time, reload, orphan brews), save.test.ts (migration 12),
    customers.test.ts (tavern seats), tavernTest.ts (helpers, not exported).
- STEP 9t, PART B (the tavern in the client, on the 32 px cell grid and the block world):
  - Seats are cells: GUEST_TABLE_NEAR_PX is 16 (half a cell), so a stool counts when its cell is side by
    side with a table cell (the bar counts as a table); a diagonal or a one-cell gap is no seat. A guest
    on a seat looks toward the table spot (TavernSeat.facing = dominant axis to the spot), whichever way
    the stool is turned. Wall items (menu board, mug shelf) stay free along the back wall.
  - Blocks: guests walk on the shop grid that includes the blocks (LocalGameAPI.shopGrid), repathGuests
    runs when blocks or items change. New refusal 'seat_blocked' (blocks.ts, reachableSeatKeys): a block that
    would cut a tavern seat guests can reach now off from the door is refused (like door_blocked and
    counter_blocked); toast "Guests could not get to a seat then."
  - GameAPI (shared/src/api.ts): getTavern (TavernView: guests, mess, serveQueue, holding, brews, at),
    onTavern (TavernClientEvent = the guests' TavernEvent + own-avatar events walk, holding, served,
    collected, cleared, queue), serveGuest(guestId), tidyTable(messId, 'coins' | 'dish'), collectBrew(barrelUid).
    LocalGameAPI.update() steps stepTavern next to stepShop (same 100 ms clock, same catch-up gap, then
    catchUpTavern), returnOrphanBrews and repathGuests run when items or blocks change.
  - The player's errand (LocalGameAPI.runErrand, WalkState.task): serveGuest queues the order (requestServe,
    at most SERVE_QUEUE_MAX) and the avatar walks to the bar's staff spot (stage 'bar'), picks the order up
    (pickUpOrder), walks to the guest's table spot (stage 'table'), puts it down (deliverOrder), then the next
    queued order. tidyTable walks to a table spot (stage 'mess') and takes the coins or clears the dish.
    A walk of any other kind (floor tap, sit, other room) drops the errand: the queue and the hands are empty,
    the orders stay open. tidyTable is refused while orders are queued or carried. Taps, never hold.
  - Gold taken from a table is a gain with the id 'gold' (GOLD_GAIN_ID, new icon shape 'coin', COIN_ICON in
    extraIcons.json): one popup per collection. Collected mugs are a normal gains list. No new gem source.
  - Client: render/tableMess.ts (coins, the empty mug or plate, and the meal being eaten, drawn right after the
    table they lie on, tap hit test `at`), ui/orderBubbles.ts (an HTML bubble with the item's icon beside the
    guest's head, 44 px, dimmed when queued or carried, red border when the guest called for the order),
    render/customerViews.ts now takes any Walker (shop customers and guests; `sitFacing` for guests, `at` for
    taps). main.ts: the tavern block (tavernTap: guest with an order, coins or dish, brewing barrel),
    sounds 'clink' (an order lands) and 'murmur' (3 or more guests sit), the Map badge says "n waiting, n orders,
    n coin piles". A tap on a brewing barrel collects a ready brew (the brewing panel is part C).
  - Not changed in B: the GameState shape (SAVE_VERSION stays 20; the 12 -> 13 migration of part A already
    gives old saves the table, 2 stools and the barrel in the bag).
  - Checked with a headless browser (1000 x 700): a guest sits, orders, the avatar fetches the mug at the bar
    (it shows in the hands), puts it on the table, the guest drinks, leaves coins and the mug, a tap takes
    the coins (+gold, popup) and another clears the mug.
  - Tests: client/src/api/tavernAPI.test.ts (the chain through the API), tavern.test.ts (cell seats, facing),
    blocks.test.ts (seat_blocked).
- LOGO SPLASH (small step after the atmosphere step): client/src/assets/logo.gif is the owner's
  logo (256 x 256, animated GIF; never change or redraw it). The splash markup is in
  client/index.html (#splash, styled in style.css) so it shows before any JS; ui/splash.ts
  runSplash() pops, holds and fades it (config SPLASH_POP_MS 400, SPLASH_POP_FROM, SPLASH_HOLD_MS
  1500, SPLASH_FADE_MS 500, SPLASH_LOGO_PX, SPLASH_MARGIN_PX; reduced motion = fade only), a tap or
  key skips it (the event is swallowed), then the element is removed. splashBox (tested) picks x1 /
  x2 and whole device px. main.ts awaits it before character creation and before the first
  openRoom (so the camera intro starts after it). The logo is also the favicon (index.html) and the
  128 px picture at the top of Settings (settingsPanel.ts, .settings-logo).
- The pixel font draws a small "2" much like an "8" (for example the hotbar numbers and the
  gold). Worth checking when the art pass (step 6) happens.

## Shop, catalog, styles, hints (step 7)

- Step 7 (shop, gold, upgrades):
  - shared/data/styles.json (floor/wall styles: bare, wood_planks, stone_tiles, red_carpet;
    bare, plaster, wood_panels, brick; the crypt styles come in step 8). shared/data/furniture.json
    gained the shop types: counter (noPickup, not in the catalog), stall_table (3 slots, not in
    the catalog), shelf (3), display_case (4), sign and banner (wall items), shop_rug. All have
    category 'shop_furniture'. Lamp and plant are placeIn 'both' with appeal 4 and 3.
  - shared/src: styles.ts (STYLE_TYPES, findStyle, getStyle, stylePrice, styleAppeal), rng.ts
    (seededRng (mulberry32), rngInt, rngPick; for tests, tools and LocalGameAPI's debug loot),
    shop.ts (ShopState, emptyShop, slotItems, allSlots, slotAt, putOnShelf, takeFromShelf,
    setPrice, returnOrphanLoot, shopAppeal, customerIntervalMs, chooseCategory, rollTolerance,
    cheapestIn, decide, visit, recordSale, fillQueueMath (step 9d; was simulateShop), lootTypeId,
    lootCategory, lootBaseValue, typeName, typeBaseValue, validPrice), customers.ts (Customer,
    ShopEvent, stepShop (the live customers: timer, walk, decide, queue, pay), queueSpots,
    findCounter, tillPoint, repathCustomers, catchUpShop (step 9d), customerLook), economy.ts
    (catalogPrice, catalogTypes, buyCatalog, unlockStyle, applyStyle, isStyleUnlocked,
    upgradeCost, upgradeRoom), testState.ts (test helpers: ledgerGold,
    ledgerMaterials; not exported). furniture.ts gained canPickUp. newPlayer.ts gained
    addShopStartItems (save migration 2 -> 3).
  - client/src/render: styleArt.ts (floorTexture, wallTexture, stylePreviewUrl: code-drawn
    style art), slotGoods.ts (goods drawn small: at FurnitureType.slotSpots when facing down (the
    shelf's three boards, inside the display case), else spread along the top),
    customerViews.ts (CustomerViews: customers animated along their paths), lieArt.ts.
    ItemViews.setGoods draws the goods; wall items are in the objects layer.
  - client/src/ui: shelfPanel.ts, catalogPanel.ts, roomPanel.ts, shopFeedback.ts (sale floats,
    the hint box; the away summary is gone since step 9d). pixelIcons gained book, house and the reaction faces
    (big_smile, smile, shrug, frown). chatBubbles.addNode shows a reaction bubble.
  - tools/simulate-economy.ts (npm run simulate, uses tsx): cheap / fair / greedy prices, appeal
    0 and 60, 6 items, 1 h and 8 h; prints gold, items sold, time on the slot, blocked slot time.
    tools/tsconfig.json is part of npm run typecheck.
- SHOP (step 7):
  - GameState.shop (ShopState) holds only the FILLED slots { shelfUid, index, loot, price }; the
    slots themselves come from the placed items with type.slots > 0 in the shop room. A slot
    holds one unit. Putting a material on a slot takes it out of player.materials, putting a
    furniture item takes the item out of GameState.items (the slot keeps its uid and typeId);
    both through applyChange (reason 'shelf'), and taking back reverses it. The ledger's
    materials always add up to the bag. A shelf that leaves the shop (picked up, door zone on an
    upgrade) gives its goods back (returnOrphanLoot, run on every item change).
  - The customer timer (shop.nextCustomerInMs) only counts down while the shop has stock. A
    customer on the paying spot waits (phase 'pay') until ShopWorld.cashier is true; LocalGameAPI
    sets it from isServing(): the own avatar reached the spot behind the counter (api.serve,
    behindPoint = CASHIER_BEHIND_PX behind the back edge) and the counter has not moved since. Any
    new walk or sit ends serving. The 'paying' event starts the till animation (shopFeedback.ts
    createTillCoins, which also draws the coin marker while someone waits and nobody serves).
    Customers have negative ids. Gold comes in only when a customer pays at the till (ledger
    reason 'sale'). The queue is numbered 0, 1, 2 (0 = paying spot) every step; spots come from
    queueSpots (each a different free cell reachable from the door).
  - LocalGameAPI runs the shop: startClock() calls update() every SHOP_TICK_MS (100 ms); update
    steps stepShop to now and sends ShopEvents (customers, reaction, sale, slots) to onShop
    listeners. It saves when an event happened (not every step). A gap over
    SHOP_CATCH_UP_GAP_MS (10 s; also always when the game opens) uses catchUpShop (step 9d):
    nothing is sold; customers carrying an item stay, the others are gone, the queue fills up with
    fillQueueMath (at most QUEUE_MAX), and everyone in the line stands at their queue spot.
  - The shop is simulated wherever the player is; customers are only drawn in the shop room. A
    sale while in the hotel shows a toast.
  - Play mode: a tap on a table, shelf or case in the shop opens the shelf panel (no walking).
    A tap on the counter walks behind it (it shakes with a toast when there is no way). The shelf
    panel shows one card per slot: icon, name, sale history, Take, and a price row (− coin +).
    Build mode: as before (item menu); the counter's menu has no Pick up.
- CATALOG, STYLES, ROOMS (step 7): the Catalog button (book, key C) opens tabs Home, Shop and
  Decor; prices are baseValue * 3. Buying puts furniture in the bag, or unlocks a style
  (ledger reason 'style') and puts it on the room the player is in at once (applyStyle, free;
  change it back in the Room panel). The first catalog purchase of a game (furniture or style) goes
  straight into placing with a pop (Placer.pop / tick) if it fits the current room. The Room
  button (house) shows level, size, appeal (shop), Upgrade, and the floor and wall pickers:
  picking applies the style at once (free; that is the live preview). Upgrading reopens the
  room without the camera intro.
- BUYING ASKS FIRST (after step 8): every Catalog buy (furniture, floors, walls) and every room
  upgrade opens ui/confirmBuy.ts first: a centered "Buy this?" panel over a dim shade with the
  picture, name, what it does and the price; Cancel / Buy for N. Enter buys; Escape, ✗ or a tap on
  the shade cancels (it takes those keys before the panels and the chat do).
- HINTS (step 7): config HINTS, GameState.hintsDone counts the finished ones, shown one at a
  time in the hint box under the info panel. The hint stays until the player taps it ("tap
  to continue ▸"); a tapped hint stays away until the next one comes or the player taps the
  quest button (after step 8): the scroll icon at the TOP of the right-edge column, hidden when
  there is no quest, selected ('on') while the quest card shows, and blinking warm ('glow') while
  a quest is still going but its card is closed (HintBox.toggle / onChange in shopFeedback.ts).
  The quest card (.quest-card) says "Quest n of N" (N = HINTS.length, 5 since step 9b: the farm quest "plant your first turnip" is number 5), the task and "tap to hide". It opens to the
  left of the quest button with a small tail pointing at it; when that would overlap the
  top-left info column (phones) it goes under that column instead, without the tail. It steps
  aside while a side panel is open (setCovered). It pops in and out smoothly like the panels
  (.opening / .closing: scale 0.95 <-> 1 with a fade, QUEST_CARD_POP_MS 120 ms, off with
  prefers-reduced-motion; step 9d fixed the stutter: it grew from scale 0.6 in 4 big steps over
  350 ms, about 30 px per frame, and faded out over 900 ms). 1 is done by the first buy (a style as the first
  buy also skips 2), 2 by placing an inventory item, 3 by putting an item on a slot.
- AFTER 7b (playtest fixes): customers.ts phases enter, browse, decide, queue, pay, paid,
  leave; Customer gains speed, shelfUid, browsing, looks; ShopEvent 'thinking' (the "..." bubble
  for ms). Config: CUSTOMER_WALK_SPEED, CUSTOMER_SPEED_VARIATION, CUSTOMER_ENTER_PAUSE_MS,
  CUSTOMER_BROWSE_MIN_MS / MAX_MS, CUSTOMER_SECOND_LOOK_CHANCE, CUSTOMER_AFTER_PAY_MS,
  CUSTOMER_MAX_IN_SHOP. CustomerViews walks each customer at its own speed. Character creation
  (newGame.ts makeCharacter, .charmaker CSS) and lookPickers.ts use tabs (Body, Hair, Top,
  Bottoms, Shoes); the preview stays in view. Customers in an old save are settled when the game
  opens, so no save migration was needed.

## Room shapes, character creation, new-game intro (step 7b)

- STEP 7b (room shapes, character creation, intro):
  - shared/data/roomShapes.json, shared/data/clothing.json. room.ts now: ROOM_SHAPES,
    getRoomShape, shapesFor, defaultShape, boundsOf, createRoom(..., shape), roomAtLevel,
    floorRects, floorRect (the bounding box), doorX, doorY, pointOnFloor, wallBands (every up
    edge), wallBandRect (the first band, old code), borderRects (a 16 px ring of cells around
    the floor and bands, not above bands, gap at the door), doorRect, doorZoneRect,
    roomBoundsRect, rectInsideFloor (fully inside the union; the shape's rectangles never
    overlap). The old left/right/bottomBorderRects and config ROOM_SIZES are gone; config
    ROOM_GRID = 16.
  - Rules that used one rectangle now use the union: the nav grid (a cell is free only if it is
    fully on the floor), canPlace, doorPoint, the customers' way in and out, wall items
    (snapToWallBand: a wall item's anchor y is the bottom of the nearest band, and it must fit on
    that band; any band, also an inner one), upgrades (roomAtLevel). The camera uses
    roomBoundsRect and fitZoom as before.
  - clothing.ts: CLOTHING, getClothing, selectableClothing(slot, unlocked), SLOT_FIELD,
    lookAllowed, cleanDisplayName. newPlayer.ts: NewPlayerConfig gains hotelShape and
    shopShape; NewPlayerChoice; configForChoice (checks the name, look and shapes). GameState
    gains playerCreated (false until character creation is done). GameAPI gains needsNewPlayer
    and createPlayer(choice); LocalGameAPI.setLook only takes allowed looks; newGame() leaves a
    default state with playerCreated false, so the reload starts character creation.
  - client: render/avatarParts.ts (avatarBoxes, avatarParts, sitParts, drawAvatarOnCanvas;
    pure, no Pixi; the clothing boxes), ui/lookPickers.ts (the shared pickers),
    ui/newGame.ts (runNewGameSetup: character, hotel shape, shop shape; createAvatarPreview,
    shapePreview), ui/coinFly.ts (flyCoin), avatarPanel.ts uses the pickers. ItemViews.pop(uid)
    (POP_MS boing + dust puff). main.ts playNewGameIntro (newIntro state hides the start items
    and holds the gold and the hint; a full-screen .intro-skip layer takes the skipping tap).
    roomView draws one floor sprite per rectangle (texture lined up with the world), a wall band
    sprite per band, and the border ring.
- The start look (config START_LOOK): skin 30, hair 5, short hair, long sleeves (shirt 7),
  trousers (legs 23), shoes 6. The box avatar lives in render/avatarParts.ts now.

## Shop life (step 9d)
- STEP S1 REMOVED the loot customers described here (customers.ts, the plans, the till, the queue, slots and prices). Read the S1 section at the end first.

- STEP 9d (shop life; owner's decisions in section 9: NO AUTO-SELLING, natural customers, talk,
  take and give):
  - Data: shared/data/npcLines.json (moments enter, browse, cheap, fair, high, too_high, queue,
    pay, leave, lovely, empty; 6+ original lines each, <= NPC_LINE_MAX 40 characters; tested).
  - shared/src/npcTalk.ts: NPC_LINES, NpcMoment, CustomerKind, reactionMoment, pickLine (never the
    last index), talkChance (TALK_CHANCE x CHATTY_TALK / HURRIED_TALK), maybeSay. ShopState.lastLines.
  - shop.ts: fillQueueMath(shop, appeal, waiting, elapsedMs, rng) -> { shop, arrivals } replaces
    simulateShop (no gold; at most QUEUE_MAX wait). economy.ts lost catchUpShop; customers.ts has
    catchUpShop(state, world, at, rng) (no settleCustomers any more: nobody pays without the player).
  - customers.ts: Customer gained kind, looksMax, decorLeft, decorUid, seat, sitChecked, callInMs;
    phase 'admire' (looking at a decoration: shopDecorations = shop items with appeal, no slots,
    not the counter); customerLook(id) (seeded, free clothing + LOOK_COLORS; CUSTOMER_LOOKS is gone),
    rollKind, waitingCount, customerAvatar state 'sit'. In the line customers face the counter;
    from spot 1 on one may sit (CUSTOMER_SIT_CHANCE, a free 'sit' seat within CUSTOMER_SEAT_NEAR_PX,
    not the player's: ShopWorld.seatsTaken; LocalGameAPI.sit counts customer seats as taken) and
    stands up for spot 0. The payer waits forever and calls out (CUSTOMER_CALL_AFTER_MS, then every
    CUSTOMER_CALL_EVERY_MS). After paying `carrying` is null (the client keeps the item in their
    hands). Events: 'say' { customerId, text }; 'reaction' gained line? and took? { shelfUid, index,
    loot }. Config section "Shop life (step 9d)".
  - client: render/itemHops.ts (ItemHops in RoomView.markerLayer: arc hops, `stay` for the item on
    the counter, hopPoint), render/avatarSprite.ts (held-item layer: setHeld, handOffset; gestures
    reach / nod / hand: gesture(), gestureOffset), render/customerViews.ts (sitting on seats with the
    seat's depth, held items, hold(), gesture(), handPoint(), heldOf()), render/slotGoods.ts drawGood.
    main.ts: 'say' and reaction lines as bubbles (.npc-line), the take / pay / give hops, the
    player's hand-over at a sale, the "n waiting" badge on the Map button (.map-badge) and the
    Shop card (PlaceCard.badge). The "while you were away" summary is gone (GameAPI
    takeAwaySummary, AwaySummary, showAwaySummary, .away-panel removed).
  - tools/simulate-economy.ts: the new rule (the player serves the line every 5 / 30 / 120 / 480
    min over 8 h; gold, sold, minutes lost to a full line).
  - Tests: npcTalk.test.ts, customers.test.ts (catch-up, full line, looks, talk, decorations,
    sitting), shop.test.ts (fillQueueMath), save.test.ts (migration 8), localGameAPI.test.ts.

## Fix list after 9d (nav, natural customers, staff only, chests)

- FIX LIST AFTER 9d (owner's playtest):
  - Nav: NAV_CELL 8, AVATAR_RADIUS 4 (see NAVIGATION). queueSpots keeps spots QUEUE_MIN_GAP_PX
    apart (cells are small now) and is cached per grid.
  - NATURAL CUSTOMERS (shared/src/customerPlan.ts + customers.ts): no fixed route. Every visitor
    gets a plan (Customer.plan, step, doing) from planVisit(rng, kind, buys, lastPlan): small
    behaviours picked by weight (config ACT_WEIGHTS x ACT_KIND_BONUS per kind; how many:
    BUYER_ACTS / WINDOW_ACTS): wander (a random free spot, stand a moment), decor (a random
    decoration, never the one before), goods (a look at a stocked table / shelf / case), talk (walk
    next to another standing customer; they face each other, 2 to 3 bubbles in turns: lines
    smalltalk, smalltalk_reply, smalltalk_end; the other one is held with holdMs), remark (a
    'remark' line to nobody), sit (a free seat for 3 to 6 s). Never the same behaviour twice in a
    row, and never the same plan as the visitor before (ShopState.lastPlan). A buyer's plan ends
    with 'goods' = the look they decide at (phase 'browse' -> 'decide' as before); what cannot be
    done now becomes a remark or a wander. Phases: enter, act, follow, browse, decide, queue, pay,
    paid, leave ('admire' and looks / looksMax / decorLeft are gone).
  - Window-shoppers (Customer.buys false; WINDOW_SHOPPER_CHANCE): only small behaviours, maybe a
    'window' line, then out; no decision, no reaction face, nothing counted. Pairs (PAIR_CHANCE):
    a friend (followId, phase 'follow', buys false) comes in behind the other, stays PAIR_NEAR_PX
    beside where they go, and their plan gets a 'talk' (with the friend first). Limits:
    CUSTOMER_MAX_IN_SHOP 5 NPCs; a buyer only comes while buyerCount (buyers not yet paid) <
    QUEUE_MAX, so at most 3 wait at the till; with a full line only window-shoppers come
    (WINDOW_SHOPPER_WHEN_FULL_CHANCE). The first visitor of a game is always a buyer.
  - STAFF ONLY: furniture.ts staffZone (the strip behind the counter, STAFF_ZONE_DEPTH_PX deep,
    STAFF_ZONE_SIDE_PX wider on each side). customerPlan.ts npcGrid = the room's grid with those
    cells blocked (cached); EVERY customer path, wander spot, queue spot and seat uses it
    (npcPath: a blocked or unreachable goal ends at the nearest free cell they can reach, so a
    decoration behind the counter is looked at from the customer side). The player's grid is
    unchanged.
  - npcLines.json gained smalltalk, smalltalk_reply, smalltalk_end, remark, window.
  - Lighting: the indoor look stays as it was (owner: "keep it"); outdoors has daylight (see
    ATMOSPHERE). Backdrop: grass and trees outdoors, calmer planks indoors.
  - UI: Catalog in the column, Bag at the hotbar (see UI LAYOUT RULE; docs/UI-REFERENCE.md).
  - Dungeon chests are spread (generate.ts chestSpotOk, blocksFromRect; config CHEST_SPACING 3,
    CHEST_SPAWN_ROOM_GAP 3, diagonals count as 1): at least 3 blocks from the spawn room and from
    each other; a floor too small for that relaxes it by 1 or 2 blocks (never under 2).
  - Tests: nav.test.ts (24 px gap, 12 px gap, speed), customerPlan.test.ts (the picker, the staff
    grid), customers.test.ts (staff only, natural customers, window-shoppers, talk and pairs),
    generate.test.ts (chest spread), save.test.ts (migration 9).

## Dungeon logic (step 8)

- Step 8 (dungeon logic; everything pure, in shared/):
  - Data: shared/data/loot.json (wooden_chest 2 rolls, golden_chest 3, enemy_rare (70% crystal,
    30% crypt furniture), boss (1-2 throne_piece)), levels.json (maxLevel 8, totalXp per level),
    gear.json (iron_sword, leather_armor, health_potion: prices, effects, potion heal / cooldown /
    carryMax 3), recipes.json (the 7 recipes; inputs as { material: qty }; makesKind furniture,
    floor or wall). furniture.json gained the crypt furniture (category 'crypt_furniture', theme
    'crypt', inCatalog false, placeIn both): bone_chair (1 seat), skull_lamp (onSurface),
    coffin_table (surface), wall_torch (wall), bone_throne (1 seat). styles.json gained
    crypt_flagstones and bone_wall (inCatalog false; the client draws them bare until step 6/9).
    materials.json gained throne_piece (10). The gear prices, potion numbers and level thresholds
    are no longer in config.ts (they live in the data files).
  - shared/src: levels.ts (MAX_LEVEL, LEVEL_TOTAL_XP, levelForXp, addXp (returns the player with
    the new level, max 8), xpForNextLevel, maxHpAt, attackBonusAt), gear.ts (GEAR_TYPES, getGear,
    POTION, ownedWeapon, ownedArmor), crafting.ts (RECIPES, getRecipe, canCraft, craft(recipe,
    state, at): ledger reason 'craft'; a style recipe unlocks the style), economy.ts buyGear (gear
    once, ledger 'blacksmith'; a potion while potions < 3, ledger 'potion').
  - shared/src/dungeon (exported from the shared index): run.ts (DungeonMap, Enemy, Chest,
    BagItem, RunBag, RunPlayer, RunEvent, DungeonRun, DungeonInput, combatStats, newRun), grid.ts
    (isFloorBlock, blockCenter, blockAt, onFloor, dungeonNavGrid: the shared NavGrid with 16 px
    cells (DUNGEON_NAV_CELL, its own number), a cell is blocked on a wall block, NO avatar radius because corridors are 1 block wide;
    cached per map), generate.ts (floorRng(seed, n), enemyHp, makeEnemy, blockDistances,
    generateFloor(seed, n, round) -> { map, enemies, chests }), loot.ts (LOOT_TABLES, getLootTable,
    rollDrop, rollLoot), runBag.ts (addToBag (12 slots, materials stack to 10, gold no slot, the
    rest is left behind), bagLoot), step.ts (step, isPaused, exitChoices, distance), bank.ts
    (runIsFree, startRun (pays the key unless gold < 10, takes the potions along), finishRun
    (ledger 'dungeon_bank', addXp, potions back)). testRun.ts holds test helpers (not exported).
  - tools/simulate-dungeon.ts (npm run simulate:dungeon [runs] [round]): the bot of step 8 at
    350 / 500 / 700 ms and 500 ms with sword and armor, both rounds.
- DUNGEON (step 8):
  - The dungeon never uses room shapes: its own 40 x 40 grid of 32 px blocks (DungeonMap.blocks,
    row-major). Positions are world px. Room 0 is the spawn room (no enemies, no chests). Rooms keep
    one wall block between them; each is joined to the nearest earlier room by an L corridor. The
    exit is the room block farthest (walking) from the spawn. One thing per block. The boss floor
    (round 2, floor 3) has the Bone King in the exit room and a golden chest next to the exit (no
    random golden chest there).
  - step(run, inputs, dtMs, rng): inputs first (at time run.timeMs + run.carryMs, exact), then
    whole 100 ms ticks; the rest waits in carryMs. Tick order: player walks (re-paths to a target
    enemy), a pending hit lands, chests open / mimics wake (CHEST_OPEN_REACH), the exit check
    (pauses: status 'exit_choice', nothing moves until choose_exit), then each enemy, then death.
    The player's attack and potion cooldowns are absolute times (attackReadyAt, potionReadyAt), so
    350 ms is exact; enemy timers count down per tick. Hit reach PLAYER_ATTACK_REACH (40) center to
    center. A click on an enemy during the cooldown is ignored as a hit (the player still walks
    there). Enemies: wind-up 300 ms within ATTACK_REACH, the hit (or a miss beyond 48 px), then
    their full attack cooldown (attackEveryMs); they stop ENEMY_STOP_PX from the player; straight
    chase with line of sight, else a nav path every ENEMY_REPATH_MS; bats move in a random direction
    half the time. A mimic becomes a skeleton (id MIMIC_ID_BASE + chest id) with the floor's hp.
  - Banking: run.bag is at risk, run.banked is safe, run.lost keeps what died or was left behind.
    Leaving and killing the Bone King move the bag to banked (the run goes on after the boss, so the
    golden chest can still be opened). Death: the bag is lost, half of its gold (rounded down) is
    kept. Xp counts at the kill (run.player.xp, run.xpGained) and is kept after death. Level up:
    full heal, new max hp and attack. Stairs: +30% of max hp (rounded). Potions taken along at
    startRun come back at finishRun (unused ones; also after death).
  - Every kill rolls RARE_DROP_CHANCE for enemy_rare; the boss also rolls 'boss'; a mimic gives a
    golden chest's loot.
- Loot values in loot.json stay as they are until the owner tunes them after playing step 9.
- Step 8 balance (npm run simulate:dungeon): round 1 (the current DUNGEON_ROUND) is easy (about
  100% survival); the survival targets are for round 2.

## The dungeon in the game (step 9)

- Step 9 (the dungeon in the game):
  - shared: GameState.run, api.ts RunView / RunResult / RunUpdate and the dungeon methods,
    DungeonRun.lastHitBy, the 'mimic' event's chestId, config MIMIC_WAKE_MS, RUN_SAVE_EVERY_MS,
    DUNGEON_HINT, the dungeon view numbers (DUNGEON_LIGHT_PX ... LEVEL_FLASH_MS).
  - client/src/dungeon: dungeonScreen.ts (DungeonScreen: the run loop, taps, effects, HUD,
    screens), dungeonView.ts (DungeonView), dungeonArt.ts (drawBlocks, drawExit, drawEnemy,
    drawChest, ENEMY_HEIGHT), fog.ts (litBlocks, blockIndex, FogMemory; tested), floatTexts.ts.
  - client/src/ui: runBar.ts (the 12-slot run bag, run gold, potion button), runScreens.ts
    (showResume, showExitChoice, showRunResult, bagLines, flashScreen), workshopPanel.ts (tabs
    Crafting and Blacksmith). infoPanel.ts gained setStats (level + xp bar, always) and setRun
    (floor name and hp bar in the dungeon; the room switcher hides). pixelIcons gained dungeon,
    workshop, sword, armor, potion, heart. confirmBuy takes price null (free). PanelName gained
    'workshop'. Side column (since step 9b): Quest, Map, Bag, Build, Dungeon (badge: the key cost or 'free'), Catalog,
    Workshop, Room, Avatar, Chat, Settings.
  - client/src/api/dungeonAPI.test.ts: the step 9 API tests.
- DUNGEON IN THE GAME (step 9):
  - GameState.run holds the run in progress (saved; a reload resumes it). GameAPI: getRun ({ run,
    paused }), dungeonStart (startRun: the key, the potions along; marks the dungeon hint done),
    dungeonInput (step with dt 0: applied at once, at the exact run time), dungeonAdvance(dtMs)
    (step; the rest of a tick stays in run.carryMs), dungeonPause / dungeonResume, craft, buyGear.
    A run loaded from a save is paused until dungeonResume. A run that ends ('left' / 'dead') is
    banked at once (finishRun) and removed from the state, so it is banked exactly once; the
    update carries a RunResult for the summary. LocalGameAPI saves the run when something happened
    (any event but a wind-up) and at least every RUN_SAVE_EVERY_MS of run time. The step rng is
    LocalGameAPI's rng (Math.random in the browser); the floor comes from the seed.
  - The client (dungeon/dungeonScreen.ts) hands every frame's time to dungeonAdvance, one call at
    a time (time that passes meanwhile goes into the next call: no tick is skipped). It stops the
    run (halted) while the Resume panel, the exit choice or the result screen shows; a hidden tab
    pauses the run and asks for Resume. main.ts setDungeonMode: the root gets .in-dungeon (CSS hides
    the .room-only side buttons, the quest card, the hotbar, the build frame and bubbles), the room
    world hides, the run bar shows. The camera control routes to the dungeon (camera follows the
    player; pinch / wheel only change the zoom; drags do nothing). After the result screen the
    player goes back to the room they came from (currentRoomId is unchanged by a run).
  - Drawing (dungeon/dungeonView.ts, dungeonArt.ts): floor blocks dark blue, wall blocks next to
    the floor with a stone top and, with floor below, a darker DUNGEON front face (14 px); deep wall
    is not drawn (black). One DepthLayer for the player, enemies and chests (feet y, then x, then
    id). Positions are drawn between the last two ticks (carryMs / 100). Fog (dungeon/fog.ts):
    lit within DUNGEON_LIGHT_PX, seen = dim (DUNGEON_SEEN_DARK), else black; enemies only on lit
    blocks, chests and the exit once seen. Enemies blink red during the wind-up, flash white when
    hit, show an hp bar once hurt. The golden chest has a pulsing warm glow. A mimic is drawn as
    an open chest with teeth; it waits MIMIC_WAKE_MS before its first wind-up. A cooldown ring
    shows above the player's head. Floating text (dungeon/floatTexts.ts): damage, drops, '+xp',
    'dodged!'. Screen shake on hits (HIT_SHAKE_PX) and when hurt (HURT_SHAKE_PX).
  - Taps: an enemy (lit, generous hit circle) = click_enemy; an unopened chest = walk onto it;
    else walk there. Q or the potion button drinks.
  - Zoom: max(DUNGEON_DEVICE_PX_PER_ART_PX, round(DUNGEON_CSS_PX_PER_ART_PX * dpr)) device px per
    art px, settled like the rooms.
  - The dungeon hint (HINTS[DUNGEON_HINT], "Quest 4 of 5") only shows while the shop has nothing
    for sale; the Dungeon button glows while it shows. Starting a run finishes it.
- The debug "Give random loot" button is gone (step 9: the shop sells real loot).
  LocalGameAPI.debugGiveFurniture is for tests only.

## Farm and cooking (step 9b)

- CHANGED IN K1 (see the K1 section at the end): the cooking POT is gone; you cook on a STOVE in the tavern, in real time (cook() is replaced by startCook / collectCook). Read the K1 section first.
- CHANGED IN BG6 (see the BG6 section at the end): the fixed plots, Plot / FarmState, plantPlot / harvestPlot and GameState.farm are GONE (seeds are planted on soil cells and punched, Room.plants). The cooking pot, crops, food, cooking and the lunch box below still hold. Read the BG6 section first.

- Step 9b (farm and cooking, section 10b):
  - Data: shared/data/crops.json (turnip, potato, carrot, pumpkin, glowcap: seed id and name,
    seedPrice (null = not sold: the glowcap spore), seedValue, growMinutes, baseValue, colours),
    shared/data/food.json (the 5 recipes: inputs, effect { kind: heal | attack | max_hp |
    attack_cooldown, amount }, baseValue). roomShapes.json gained the 'farm' shape (kind 'farm',
    576x384, 704x480, 832x576); styles.json gained grass (floor) and hedge (wall), not in the
    catalog. Owner may tune: the food baseValues (a bit above their ingredients), seedValue = the
    seed price (spore 12) were chosen by the AI; the brief gives none.
  - Stackable goods: MaterialId now covers the dungeon materials plus seeds, crops and food
    (types.ts BaseMaterialId, SeedId, CropId, FoodId; MaterialType.group 'material' | 'seed' |
    'crop' | 'food'). materials.ts builds MATERIAL_TYPES from materials.json + crops.json +
    food.json and has CROP_TYPES, FOOD_TYPES, materialGroup, isSeedId, isFoodId, cropOfSeed,
    getCropType, getFoodType. They all live in player.materials, stack in the bag's Materials tab,
    go on shop slots (shop.ts lootCategory: crops and food = new category 'food', seeds =
    'materials') and through the ledger.
  - shared/src: farmLayout.ts (farmPlotCount, plotRect, plotRects, plotCenter, potRect,
    fixedBlockers (the pot), noPlaceRects (plots + pot), plotAt), farm.ts (Plot { crop,
    plantedAt }, FarmState { roomId, plots }, emptyFarm, growPlots, growMs, plant, stageOf (sprout
    for the first half of the time, half, ripe), ripeInMs, harvest (HARVEST_MIN..MAX), plantPlot
    (ledger 'plant'), harvestPlot (ledger 'harvest'), seedsForSale, buySeeds (ledger 'seeds'),
    farmCounts), cooking.ts (canCook, cook: ledger 'cook'). Config: FARM_UPGRADE_COST (200, 600),
    FARM_PLOTS (20 top-left corners, all inside the level 1 farm), FARM_PLOTS_PER_LEVEL (6, 12,
    20), FARM_PLOT_SIZE 32, COOKING_POT (fixed spot), SEED_PACK 5, LUNCH_BOX_MAX 3,
    GLOWCAP_SPORE_CHANCE 0.05, MINE_UNLOCK_LEVEL 3, START_FARM_ROOM_ID 3, FARM_HINT 4.
  - The farm is a Room (kind 'farm') in GameState.rooms plus GameState.farm (the plots) and
    Player.farmRoomId. createNewPlayer makes it (level 1, 6 empty plots). upgradeRoom works for it
    (upgradeCost uses FARM_UPGRADE_COST; growPlots adds empty plots; furniture standing on a new
    plot goes back to the bag, like the door zone). fitsRoomKind: the farm takes home furniture
    (placeIn 'hotel' or 'both'). canPlace refuses any footprint (rugs too) over a plot or the
    pot. furniture.ts roomBlockers(room, items) = itemBlockers + the pot: use it for nav grids.
  - Dungeon: RunPlayer gained food (the lunch box), buffs (FoodBuff 'attack' | 'max_hp' |
    'attack_cooldown') and attackCooldownMs (350, or 300 with the broth). Input { t: 'eat' } eats
    the FIRST food in the box that does something now (healing food: when hurt and the potion
    cooldown is ready, and it starts that cooldown; a buff: when that kind is not taken yet);
    food that would do nothing stays in the box. Event 'eat'. A level up keeps the pie's +10 max
    hp. Death empties the box into run.lost. bank.ts packLunch / startRun(state, seed, at, round,
    lunch) (ledger 'lunch_box'); finishRun gives back the food not eaten. A chest that opens rolls
    GLOWCAP_SPORE_CHANCE for one glowcap_spore (also an extra rng call).
  - bag.ts: fitsArea(area, id): the hotbar takes furniture AND seeds. A seed type the player gets
    for the first time goes to a free hotbar slot (else the Materials tab). moveSlot checks both
    ids of a swap; hotbarToBag puts a seed back in the Materials tab.
  - GameAPI: getFarm (FarmView { roomId, level, plots, at }), plant, harvest (HarvestResult),
    buySeeds, cook, dungeonStart(lunch). Planting finishes the farm hint.
  - client: farm/farmScreen.ts (FarmScreen: plots on the rug layer, the pot in the depth-sorted
    objects, ripe markers in RoomView.markerLayer; play mode taps: empty plot = walk there and plant
    (pickSeed: the selected hotbar seed, else the first seed the player has), ripe plot = walk and
    harvest, growing plot = "ripe in n min", the pot = the Cooking panel; the action happens in
    arrived() when the walk ends), farm/farmArt.ts (drawPlot, drawCrop, drawPot, drawRipeMarker).
    ui/travelPanel.ts (the Map panel: cards Hotel, Shop, Farm, Mine (locked: "Opens at level 3",
    since step 9c it opens the mine), Dungeon), ui/cookingPanel.ts (foodEffectText),
    ui/lunchPicker.ts (in the dungeon's "Enter this?" panel: confirmBuy gained `extra`). Catalog
    gained the Seeds tab (Buy = 1, xN = SEED_PACK, both ask first). The run bar gained the food
    button (E key). The hotbar shows seeds (tap = pick that seed). styleArt draws grass and hedge.
    infoPanel: the Hotel / Shop switcher is gone (ROOM_NAMES); the Map button sits under the quest
    button. The Room panel on the farm shows level, plots and Upgrade (no style pickers).
  - Tests: shared/src/farm.test.ts, cooking.test.ts, dungeon/food.test.ts, bag.test.ts (seeds),
    save.test.ts (migration 6), client/src/api/farmAPI.test.ts (the whole loop through the API).

## Mine and forge (step 9c)

- Step 9c (mine and forge, section 10c):
  - Data: shared/data/forge.json (orePerBar 3; smelting copper/iron/mithril bar with fees 2/4/8;
    pieces: copper_sword, iron_sword, mithril_sword (weapon), leather_armor, iron_armor,
    mithril_armor (armor), steel_pickaxe (pickaxe), each with `needs` (the piece it replaces, null =
    first tier) and `bars`). gear.json now holds only the health potion. materials.json gained
    copper_ore 5, iron_ore 8, mithril_ore 15, copper_bar 18, iron_bar 30, mithril_bar 55, gem 60
    (group 'material', so shop category 'materials'; ore and bar values chosen by the AI, the
    owner may tune them). types.ts: OreId, BarId, GearId (the 7 pieces), Player.mineVisits, ledger
    reasons 'smelt', 'forge', 'mine_bank'.
  - gear.ts: GEAR_PIECES, getPiece, ownedPiece(gear, slot), ownedWeapon / ownedArmor /
    ownedPickaxe (Player.gear holds at most one piece per slot; old saves' iron_sword and
    leather_armor ARE the iron sword and leather armor tiers: no gear migration). The iron sword is
    7-9 now (was 6-8). forge.ts: FORGE, smeltRecipe, smelt (ledger 'smelt'), nextPiece, canForge,
    forgePiece (the next piece of its slot only; replaces `needs`; ledger 'forge'). economy.ts
    buyGear sells potions only.
  - The mine reuses the dungeon: a mine visit is a DungeonRun with place 'mine' (crypt runs have
    place 'crypt'). generate.ts: the layout code takes a rules object (generateLayout; crypt
    floors keep exactly the same rng order); generateMine(seed, visit): MINE_ROOMS_MIN..MAX rooms,
    0..MINE_ENEMIES_PER_ROOM_MAX slime or bat per room (not the spawn room), no chests, no exit
    (map.exit = NO_EXIT, off the map), MINE_ROCKS_PER_ROOM_MIN..MAX rocks per room (rollRockKind by
    ROCK_WEIGHTS; mithril from MITHRIL_FROM_VISIT). run.ts: Rock { id, kind, hitsLeft, x, y },
    DungeonRun.place / rocks / lanternEndsAt, RunPlayer.targetRockId / pendingSwing / pickReadyAt /
    hitsPerSwing / minesMithril, newMineRun, inputs click_rock and leave (mine only), events
    swing, too_hard, rock_broken, lantern_out. step.ts: click_rock works like click_enemy (walk
    within MINE_REACH, one swing per tap, PICKAXE_COOLDOWN_MS); mithril without the steel pickaxe =
    'too_hard'; a broken rock gives ROCK_ORE_MIN..MAX ore + GEM_CHANCE gem into the run bag; the
    lantern (MINE_LANTERN_MS of run time) ends the visit like leaving; mine kills give xp but no rare
    drop; 0 hp in the mine (carriedOut) loses floor(half) of each ore, keeps the rest, gems and
    potions. bank.ts startMine (free, level >= MINE_UNLOCK_LEVEL, potions along, mineVisits + 1);
    finishRun banks a mine visit with ledger 'mine_bank'.
  - Config: MINE_LANTERN_MS, MINE_ROOMS_*, MINE_ENEMIES, MINE_ENEMIES_PER_ROOM_MAX,
    MINE_ROCKS_PER_ROOM_*, RockKind, ROCK_HITS, ROCK_WEIGHTS, MITHRIL_FROM_VISIT, ROCK_ORE_*,
    GEM_CHANCE, PICKAXE_COOLDOWN_MS, MINE_REACH, MINE_DEATH_ORE_LOSS, MINE_HINT 5 (HINTS[5]: the
    mine opens; LocalGameAPI only shows it from MINE_UNLOCK_LEVEL; going in finishes it; the Map
    button glows while it shows). SAVE_VERSION 8.
  - GameAPI: mineStart, smelt, forge. RunResult gained place and lanternOut. A mine visit runs
    through getRun / dungeonInput / dungeonAdvance and the same DungeonScreen as the dungeon.
  - client: the Map's Mine card opens the visit (free; "Enter this?" first). dungeonArt.ts
    drawBlocks(map, place) (mine: grey rock walls, brown-grey floor, warm wall lanterns), drawRock
    (grey boulder with ore-coloured flecks, cracks per hit), ROCK_HEIGHT. DungeonView: rocks in the
    depth list (seen = drawn, shake when hit, rockAt for taps), no exit stairs in the mine, the ring
    shows the pickaxe cooldown too. DungeonScreen: taps on rocks, leave(), effects for the new
    events. infoPanel: "Mine" and the lantern bar (pixel icon 'lantern'). runBar: in the mine the
    food button and run gold hide and a Leave button shows. runScreens: mine titles (back, lantern
    out, carried out). workshopPanel: the Forge tab (smelting | the gear tree per slot: start
    piece, tiers, current highlighted, next with bars and Forge; .wide panel on desktop, stacked
    on a phone); the Blacksmith tab sells potions only.
  - tools/simulate-dungeon.ts: the bot also eats food; a table of survival per gear tier
    (starting, copper, iron, mithril sword + armor) at 350 / 500 / 700 ms, without and with a lunch
    box (carrot soup + 2 potato stews). Round 2, 300 runs (step 9c): starting 90 / 65 / 45%,
    copper 99 / 93 / 70%, iron 100 / 100 / 99%, mithril 100%; with food: starting 100 / 98 / 82%,
    copper 100 / 100 / 99%, iron and mithril 100%. Round 1 is 100% everywhere.
  - Tests: shared/src/dungeon/mine.test.ts, gear.test.ts (forge), save.test.ts (migration 7),
    client/src/api/mineAPI.test.ts.

## Ranks and the Book (step 9e)

- STEP 9e (ranks and the collection book; owner's decisions in sections 7 and 10):
  - Ranks: types.ts Rank ('common' | 'rare' | 'ultra_rare' | 'legendary'; Rarity is gone).
    FurnitureType.rank and MaterialType.rank; the data files carry `rank` (furniture.json,
    materials.json, crops.json (crop and seed share it), food.json). The crypt furniture is
    ultra_rare (it comes from the ultra rare chest rows), the bone throne legendary; the ranks of
    materials, ores, bars, crops and food were chosen by the AI (the owner may tune them).
    shared/src/ranks.ts: RANKS, RANK_NAMES, rankOf(id), sparkles, rankWeights, rollRank (a rank
    that cannot come falls to the next lower one). Config: RANK_COLORS, RANK_WEIGHTS, SPARKLE_MS,
    BOOK_REWARD_STEPS.
  - Loot (dungeon/loot.ts, loot.json): LootDrop.rank, LootTable.rankMultiplier, tableRanks,
    rankChances, rollDrop (rank first, then a weighted pick in that rank; returns the rank).
    Tables: wooden_chest, golden_chest, boss, and one per enemy type (ENEMY_TABLES: slime, bat,
    skeleton, mimic, bone_king; the old enemy_rare table is gone). step.ts enemyTypeOf (the kind,
    or 'mimic'); a kill rolls RARE_DROP_CHANCE for the enemy's table (the Bone King always; not
    in the mine). The 'loot' event carries `rank` when above common; the 'kill' event `mimic`.
    20 new materials (types.ts EnemyDropId) and 5 new crypt furniture types with recipes
    (slime_jar, bat_wing_fan, skull_trophy, mimic_chest "Toothy chest", kings_banner).
  - The seen list: Player.seen (SeenMap: id -> { count, firstSeenAt }), kept right in two places
    only: ledger.ts applyChange (every material or furniture gained; not reason 'shelf', and not
    Change.notFound = food brought home from a run) and bank.ts finishRun (DungeonRun.kills and
    .met, keys 'enemy:<type>', count = kills; kept after death like xp). An enemy is met when it
    notices the player (chase range) or is killed. shared/src/seen.ts: enemyKey, addSeen,
    addSeenAll, isSeen, seenCount, ownedFinds. createNewPlayer marks the start items.
  - The Book: shared/src/book.ts (BOOK_TABS, bookEntries(tab), sourceOf(id) ("Drops from: Slime",
    "Dungeon chests", "Catalog", "Crafted", "Farm", "Cooked", "Mine", "Forge", "Your shop"),
    bookProgress, bookTotal, newEntries, BOOK_REWARDS (shared/data/bookRewards.json: per tab
    { percent, gold, hat: null }; step 9g fills in the hats), bookRewards (locked / ready /
    taken), claimBookReward (ledger reason 'book_reward'; Player.bookRewards '<tab>:<percent>'),
    openBook (Player.bookOpenedAt)). GameAPI: bookOpened, claimBookReward; the panel reads
    Player from getPlayer.
  - client: ui/bookPanel.ts (the panel; enemy pictures are small pixel maps in code), ui/rank.ts
    (applyRankColors puts --rank-* on the UI root; setRank, rankName), the rank classes in ui.css
    (.rank-<rank>, .rank-name, .slot.rank-*), used by the hotbar, bag, run bag, catalog cards,
    shelf panel, crafting, cooking and the run result lists. floatTexts.add(..., rank): rank
    colour and the sparkle. pixelIcons 'journal'; PanelName 'book'; sideButtons: Book in the More
    grid, key J, setBookDot (the red .new-dot on Book and More).
  - tools/simulate-dungeon.ts prints the average kills per drop of each rank per enemy (step 9e):
    slime / bat / skeleton about 13 (common), 50 (rare), 220 (ultra rare), 1900 to 2000
    (legendary); mimic 22 / 25 / 75 / 470; Bone King 3.6 / 2.1 / 4.8 / 21.5. The 500 ms bot with
    iron gear kills about 4 to 5 of each normal enemy per round 2 run.
  - Chat bubbles (fix found while testing): a bubble's age is real time, nothing is added while
    the page is hidden, and one avatar shows at most CHAT_BUBBLES_PER_AVATAR (3). Before, bubbles
    aged per drawn frame and piled up above a waiting customer while the page was in the
    background.
  - Tests: ranks.test.ts, book.test.ts (the seen list and the Book), dungeon/loot.test.ts (rank
    rolls), save.test.ts (migration 10).

## Lakeside: woodcutting and fishing (step 9f)

- STEP 9f (the lakeside: woodcutting and fishing; section 10d):
  - Data: shared/data/fish.json (CATCH_TYPES: id, name, kind 'fish' | 'thing', rank, baseValue,
    colour, minCm / maxCm, weight 3 for fish and 1 for things), forge.json gained steel_axe (slot
    'axe', hitsPerSwing 2), copper_reel_rod and mithril_rod (slot 'rod': rankMultiplier, boxBonus,
    gravityScale), materials.json gained resin, amber, golden_acorn, food.json grilled_perch,
    carp_stew, eel_pie, furniture.json the 8 lake pieces (theme 'lake'; FurnitureType.swim for the
    fish tank), recipes.json their recipes plus lake_pebbles and reed_wall, styles.json the two
    styles, roomShapes.json the 'lakeside' shape, bookRewards.json the 'fish' rewards. The
    catches and tree drops were valued and ranked by the AI (the owner may tune them).
  - Types: RoomKind 'lakeside', FishId / ThingId / TreeDropId in MaterialId, MaterialGroup 'fish'
    | 'thing' (fish are shop category 'food', things 'materials'), ShopCategory 'lake_furniture'
    (customers want it too), GearSlot 'axe' | 'rod' (gear.ts ownedAxe, ownedRod), LedgerReason
    'chop' and 'fish', Player.lakesideRoomId and Player.biggest, GameState.lakeside.
  - shared/src: lakeLayout.ts (config LAKE_WATER, LAKE_PIER, LAKE_TREES, LAKE_BUSHES: waterRects,
    pierRect, treeAnchor / treeRect / treeStand / treeAt, isWater, lakeBlockers (the water and
    the trunks block walking; farmLayout fixedBlockers uses them), castSpots, nearestCastSpot,
    nearestWaterPoint, bobberPoint (at least CAST_MIN_PX from the avatar)), woodcut.ts (TreeState
    { hits, felledAt }, LakesideState { roomId, trees, axeReadyAt }, chop(state, index, now, rng),
    fellLoot, isStump, regrowInMs, growTrees), fish.ts (the data only), fishing.ts (FishSession,
    newFishSession(rng, gear), step (exported from the index as fishStep, the dungeon has its own
    step), FishInput press / release / tap / cancel, fishInBox, rollCatch, bankCatch). furniture.ts
    fitsRoomKind refuses everything on the lakeside; economy upgradeCost / applyStyle refuse it.
  - The reel numbers are in config (FISH_BAR, FISH_THRUST, FISH_GRAVITY, FISH_TAP_KICK,
    FISH_BOX_*, FISH_REEL per rank, FISH_BITE_MS per rank). Calibrated with a bot that reacts
    every 0.1 / 0.25 / 0.4 s: a common fish is landed by everyone, a legendary one with the basic
    rod by about 40% of sharp players and almost nobody slow; the mithril rod makes a legendary
    about as easy as an ultra rare one with the basic rod (tested).
  - GameAPI: getLakeside, chopTree (the avatar must stand within CHOP_REACH_PX), castAt (the cast
    plan: path, spot, bobber), fishStart, fishStep(inputs, dtMs) (a catch is banked at once),
    fishStop. A cast line is not saved (a reload loses it, nothing is lost with it).
  - client: lakeside/lakesideScreen.ts (the screen: trees, bushes, water, pier, bobber, the taps,
    the fishing loop; walks first and acts in arrived()), lakeside/lakesideArt.ts (placeholder art
    in code), ui/fishBar.ts (the bar above the hotbar: text, the reel track with the fish and the
    catch box, the catch bar, the Hold button; Space holds, Escape stops), FurnitureSprite swim
    (the fish tank), styleArt lake_pebbles / reed_wall, pixel icons fish / axe / rod, the Map's
    Lakeside card, the Workshop's Forge gets Axe and Fishing rod, the Book's Fish tab (with the
    biggest catch), room panel text, main.ts (roomFloats = a FloatTexts for what a tree or a fish
    gave, in its rank colour; OUTDOOR_KINDS in shared config: farm and lakeside get the grass
    backdrop and no shade). While the line is out every tap on the room is a fishing tap.
  - Tests: woodcut.test.ts, fishing.test.ts, lakeLayout.test.ts, save.test.ts (migration 11),
    book.test.ts (Fish tab), client/src/api/lakesideAPI.test.ts (the loop through the API).

## Atmosphere: light, shadows, backdrop, dust, sound

- ATMOSPHERE (owner's request after the UI polish; rendering, sound and data only, no rules):
  - Light sources are data: FurnitureType.light = { radius (world px), color (palette index),
    flicker (0 steady .. 1 candle) } (types.ts LightSource). furniture.json: lamp (candle stand),
    counter (the till glow), skull_lamp, wall_torch. The cooking pot uses config COOKING_POT_LIGHT.
  - Config (end of shared/config.ts): AMBIENT_LIGHT per room kind { color, strength } (a palette
    colour laid over the room with that alpha; kept low, the owner tunes the darkness here; the farm has 0), OUTDOOR_KINDS (the farm: daylight, no
    shade and no light pools from furniture, only the small glow of the pot's fire),
    LIGHT_PIXEL 2, LIGHT_CUT (the part of the shade a light takes away at the flame), LIGHT_GLOW
    (how much of its colour a light adds at the flame), LIGHT_STEP_MS, FLICKER_RADIUS /
    FLICKER_BRIGHTNESS, DUST_PER_LIGHT, DUST_MAX, WALK_PUFF_MS, IDLE_SHIFT_EVERY_MS / HOLD_MS,
    SOUND_DEFAULT_VOLUME, PREFS_KEY.
  - client/src/render/atmosphere.ts (pure, tested): hash01, lightFalloff (1 at the flame, smooth
    to 0 at the radius), flickerAt (steps with LIGHT_STEP_MS, from a seed and the time),
    lightPoint, itemLights, ellipseRows (pixel ellipse), shadowSize, idleShift, dustLightCount,
    dustSpeck.
  - client/src/render/roomAtmosphere.ts (RoomAtmosphere; main.ts calls setRoom after every
    view.setRoom, setItems from syncItems (use syncItems, never itemViews.sync alone), update every
    frame with the feet of standing / walking avatars, puff, setLighting). Lighting (reworked twice
    after the owner's playtests; now: a bright warm room with small soft halos, no ringed pools, no
    door daylight patch; the owner approved this indoor look after 9d: KEEP IT, do not rework it; general traits of cozy tavern games only) = a light map RenderTexture
    (1 texel = LIGHT_PIXEL art px) shown as ONE normal layer (RoomView.lightLayer): empty outside
    the room, the mild ambient shade on it; every light takes the shade away with a halo sprite
    (one 64 px white texture with lightFalloff alpha, blend 'erase'). Above the map every light has
    a second halo sprite, tinted with its colour, blend 'add' (the warm glow). Both are updated
    only every LIGHT_STEP_MS or when something changed. Shadows: two-shade pixel ellipses in
    RoomView.shadowLayer (under the objects) for blocking floor items, the pot and avatars
    (AvatarSprite(look, false) = no built-in shadow; the dungeon keeps the built-in one). Dust:
    1 px specks in RoomView.airLayer, the walk puff in shadowLayer.
  - client/src/render/backdrop.ts (Backdrop): the VOID (old-Habbo feel), same in every room: flat
    deep night colour (PALETTE[25]) with a sprinkle of 1 texel specks (SPECKS per 192 px tile,
    drawn 2 screen px wide, mostly dim), drifting at PARALLAX 0.15 of the camera, whole screen px.
    Replaced the old planks (indoors) and grass with trees (outdoors). A mild stepped vignette,
    baked with it into ONE opaque screen picture that is redrawn only when the camera moves. Under
    view.world on the stage; hidden in the dungeon / mine (they keep their own look).
  - CustomerViews: standing customers shift 1 px sideways now and then (AvatarSprite.setShift).
  - Sound: client/src/audio/sound.ts (Sound; Web Audio, no files): step, coin, bell (a soft
    two-note door chime, at most once per 6 s; the owner found the first bell irritating), pop, click,
    hit, hurt. The context is made on the first tap or key. main.ts: a step per walk bob, coin at a
    'sale' event, bell when a new customer id appears, pop when a placement is accepted, click for
    every <button> inside the UI root, hit / hurt from DungeonContext.sound (mine swings use hit).
  - Device settings: client/src/api/prefs.ts (Prefs { sound, volume, lighting }, parsePrefs,
    loadPrefs, savePrefs; tested) in SaveStorage under PREFS_KEY, NOT in the GameState (no save
    version change). Settings panel: Sound on / off, Volume slider, Lighting on / off. Lighting off
    hides the light map, the dust and the backdrop (the void is the old flat colour), so the game
    draws exactly what it drew before this step.
  - Frame time, headless software renderer at 360 x 740, dpr 2 (not a real phone; only the
    relation counts): before 27 ms, lighting off 26 ms, lighting on 63 ms (two extra full-screen
    layers). Not measured on a real phone.

## BG5: blocks and punching (step BG5; also the gems core and the gain popups)

- OWNER'S DECISIONS: (b) play mode places and punches directly, furniture is still moved in Build
  mode; (c) breaking blocks can drop gems in every room; (d) blocks in every room the player may
  build in (hotel, shop/tavern, farm), the lakeside stays unbuildable.
- DATA: shared/data/blocks.json (BlockType in shared/src/blockTypes.ts): dirt 1, clay 2, thatch 2,
  glass 2 (rare), planks 3, lantern_block 3 (rare), stone 4, brick 5, mossy_stone 6 (rare),
  cinder_block 8 (ultra_rare). `drops` = extra items besides the block (planks: wood 10%, mossy stone:
  cloth 5%), `seedId` null until BG6, `inCatalog` true for dirt, planks, stone, glass. Blocks are
  materials with group 'block' (materials.ts adds BLOCK_TYPES), so bag, hotbar, ledger, Book, shop
  slots and gains work unchanged. Block ids are in types.ts (BlockId). hotbar: bag.ts hotbarMaterial()
  lets seeds AND blocks into the hotbar; a block type met for the first time lands in a free
  hotbar slot like a seed. Book: new tab 'blocks' (bookRewards.json has its 25/50/75/100% gold).
- ROOM: Room.blocks: Record<"col,row", { id, hits, hitAt }> (room.ts: blockKey, blockInCell,
  blockList, blockRects). roomBlockers() now includes the blocks, so canPlace for furniture, the door
  checks and every grid see them. (blockInCell, not blockAt: the dungeon already exports blockAt.)
- RULES (shared/src/blocks.ts, all pure): blockProblem(room, items, type, c, r, { standing, from })
  returns null or why: not_buildable (lakeside), wrong_room (placeIn), floor, door, taken, furniture
  (any floor item, rugs too), fixed (farm plots, pot), avatar (a point in `standing`), door_blocked
  (doorReachesMiddle with the block added), counter_blocked (behindReachable for every counter),
  reach (from != null and farther than BLOCK_REACH cells, checked LAST so a walk is only offered for
  an otherwise valid cell). placeBlock / hitBlock return a result with the new state (ledger reasons
  block_place, block_break, block_return). hitBlock(state, roomId, c, r, at, lastHitAt, rng, from):
  cooldown is passed in as lastHitAt (the API keeps it, not saved); hitsNow() heals after
  BLOCK_HEAL_MS; crackStage() is for drawing. blockDrops(type, rng) rolls in the order: seed, extra
  drops (data order), gems. approachSpot(grid, from, c, r): the free reachable cell nearest the
  avatar within BLOCK_REACH - 1 cells of the target, where the avatar walks when it is too far.
  Tests: blocks.test.ts (28), client/src/api/blocksAPI.test.ts (7), save.test.ts (14 -> 15),
  bag.test.ts, book.test.ts.
- GEMS CORE (BG4 not done, only what BG5 needs): Wallet.gems, applyChange({ gems }) and the ledger's
  gemsDelta, gems.ts gemDrop(source, rank, rng) with config GEMS (only 'block': 15% chance, 1 to 2,
  times GEM_RANK_MULT 1/2/4/8 by rank), GEMS_GAIN_ID 'gems' (a gain entry with itemId 'gems' in the
  gains list; gainsSince reads gemsDelta), GEM_ICON in extraIcons.json, info panel shows gems next to
  gold. The existing material 'gem' (a mine find) is a different thing. KNOWN LOOP: place + punch
  the same block forever yields gems (gems have no use before BG8; BG9 balances it).
- ROOM UPGRADE: economy.upgradeRoom sends blocks on the new door zone and the new farm plots back
  to the bag (reason block_return, not a gain); if the door then cannot reach the middle, all of the
  room's blocks go back. economy.ts also has buyBlocks / blockPrice / catalogBlocks (price =
  baseValue * CATALOG_PRICE_MULT).
- GAMEAPI (api.ts): placeBlock(c, r, blockId), hitBlock(c, r) -> BlockResult { placed | cracked |
  broken (with room + gains) | walk (path) | refused (problem) }, buyBlocks(id, qty). LocalGameAPI:
  standingPoints() = own avatar (if still) + idle customers and guests; walkCloser() answers 'walk';
  commitBlocks() saves, rebuilds this.grid, resets shopGrid and re-paths the shop's customers.
- SAVE: SAVE_VERSION 15; MIGRATIONS[14] gives every room blocks: {} and wallet.gems 0; isGameState
  checks both.
- CLIENT: render/blockViews.ts (BlockViews: one Container per block in view.objects with depth key
  (foot of the cell, x of the cell middle, negative uid), drawBlockArt = a cube from the icon's two
  colours with a top face of 11 px and a front face, special faces for brick, planks, glass,
  lantern, stone; cracks per stage (3 pictures), a 140 ms shake on a punch, a puff of bits on a
  break, the ghost cell (green/red) in view.ghostLayer; sync(room, now) runs every frame so the
  heal shows). main.ts: selectedBlock, selectBlock(), blockTap(), doBlock() (a 'walk' answer sets
  pendingBlock, done on arrival, at most 2 tries), updateBlockGhost(), Escape puts the block away.
  Hotbar tap on a block selects it (tap again = put away). ui/gainPopups.ts: chips above the
  avatar's head (POPUP_MS 1200, POPUP_MAX 5 at once, the rest queue, sparkle for ultra_rare and
  legendary, Settings -> Popups, prefs.popups). Catalog has a Blocks tab (confirm panel: Buy 1 or
  BLOCK_PACK = 10).
- CONVENTION CHOICES TO CHECK (owner): a tap on an existing block ALWAYS punches it, also with a
  block selected; a tap on a cell where a block does not fit falls through to walking or sitting
  (only door, door_blocked and counter_blocked say why in a toast); rugs count as floor furniture
  (no block on them); no quest hint for blocks (hints are indexed with their own done-triggers, so
  it was not a one-line change).
- NOT DONE: popups for chest, kill, fish, harvest, craft, cook, quest claims (BG3 B rest);
  gem sources other than blocks, gem shop and packs (BG4, BG8); seeds from blocks (BG6); lantern
  blocks do not light the room yet; blocks cast no shadows.
- CHECKED BY EYE (headless Chromium, 900 x 640): place 5 dirt blocks, punch one (it breaks, a chip
  floats up), stone cracks after 2 hits, glass and lantern art. A bug found that way: the hotbar
  did not accept blocks (fitsArea) and the popup chip was stretched by a CSS order clash; both fixed.

## BG5b: hold to repeat (step BG5b)

- CHANGES THE INPUT RULE (CLAUDE.md INPUT, BRIEF section 6a): a press on a block, grown plant (BG6), mine
  rock or standing tree is a HOLD: it hits at once and repeats at that thing's cooldown until it breaks
  (the API answers 'broken' / 'felled' / the rock is gone), the press ends, or it moves past
  TAP_MAX_MOVE_PX (then it is a pan and never hits). A second finger cancels the hold. The press never
  taps afterwards, so a short tap is exactly one hit (made on press, not on release). A tap on a far block
  still walks closer and hits once on arrival (pendingBlock, only when no hold is running).
  NOT for the dungeon fight (click_enemy stays one hit per tap) and NOT for fishing (the reel has its own taps).
- PURE: shared/src/hold.ts: HoldState { active, lastHitAt }, holdStart, holdStop, holdMoved (pan check),
  holdTick(state, nowMs, cooldownMs) -> { state, hit } (first tick hits; one hit per call; next hit a full
  cooldown after the last one, never earlier, so the API cooldown never refuses it; a long stall gives one
  hit, no burst), cellsBetween(a, b) (cells a fast drag passed over, no gaps). Config HOLD_PLACE_START_MS
  (= TAP_MAX_MS), HOLD_PLACE_MS 150. Tests: shared/src/hold.test.ts (8), client/src/input/holdControl.test.ts (6),
  blocksAPI.test.ts (held punching with no refused hits, out of reach = walk).
- CLIENT: input/cameraControl.ts has new hooks onPress (returns 'repeat' to claim the press), onHoldStill
  (after HOLD_PLACE_START_MS still: true = a 'line' hold, moves then do not pan), onHoldMove, onHoldEnd.
  input/holdControl.ts HoldControl keeps the HoldState and sends ONE request per hit via deps.hit (-> GameAPI);
  answers: 'go', 'stop', 'walk' (waits until the avatar stopped walking, then goes on), 'retry' (too early:
  the cooldown is not used up, asked again next frame; used for the API's 'cooldown' refusal and the mine's own
  clock). main.ts: holdTargetAt (block / tree / rock under a press), doBlock returns a HoldResult, the ticker
  calls hold.tick() (also in the dungeon). Rooms: hold is off while a panel, build, paint, placing, blockers or
  fishing is on. Mine: DungeonScreen.rockUnder / holdRock send click_rock again (the step function keeps its
  400 ms cooldown; the screen waits while run.timeMs < pickReadyAt). Trees: LakesideScreen.treeUnder /
  holdSwing (walks next to the tree when too far, then the hold goes on); a felled tree ends the hold.
- PLACING: with a block selected, a short tap places one block as before. Holding still 300 ms on a free
  cell starts a line: the first block goes down, and the cells the pointer crosses are queued (cellsBetween)
  and placed one per 150 ms; cells out of reach, taken or refused are skipped quietly (no walking, no toast).
  Why 300 ms and not "on press": a press on free floor with a block selected must still be able to start a
  pan, or every pan would drop a stray block.
- CHECK BY HAND (owner): PC: hold the mouse on a stone block (it cracks and breaks, no clicking), hold on a
  tree, hold on a mine rock, hold on far blocks (walks, then hits), hold with dirt selected and drag along the
  floor (a line). Phone: finger hold on a block, a drag that starts on a block pans (one hit may land first), two-finger
  pinch never keeps punching.
- KNOWN: the first hit happens on press, so a pan that starts on a block or a tree gives one hit before the pan
  (the owner asked for hit-on-press). Not run on a real phone by the AI.

## BG6: seeds and the free-form farm (step BG6)

- OWNER'S REQUEST (changes CLAUDE.md 10b and 9, BRIEF 10b). The farm is free-form: no fixed plots, soil = a floor style.
- DATA: types.ts SeedId = CropSeedId | BlockSeedId (`${BlockId}_seed`). blocks.json seedId is now `<id>_seed` for all 10
  blocks. materials.ts adds a 'seed' material per block (name "Dirt seed", icon { shape 'seed', colors = the block's two
  colours }, baseValue = half the block's, rank = the block's). styles.json: floor 'soil' (not in the catalog; the farm paints
  soil and grass for free, economy.paintFloor: FARM_FLOORS). crops.json growMinutes is LEGACY (migration only).
  Config: SEED_GROW_MS (rank: common 2 min, rare 20 min, ultra_rare 3 h, legendary 12 h), SEED_YIELD, SEED_BACK_CHANCE 0.3,
  PLANT_SPROUT_SHARE 0.5, GEMS.harvest, FARM_START_SOIL { c 2, r 2, w 6, h 2 }, SOIL_STYLE; the old FARM_PLOTS became
  LEGACY_FARM_PLOTS (+ _PER_LEVEL), read only by migration 15 -> 16.
- SHARED (all pure): room.ts Plant { seed, plantedAt, readyAt }, Room.plants (key "col,row", like blocks), plantInCell,
  plantList, blockRects now includes plants (so roomBlockers, every nav grid and the door checks see them). blocks.ts:
  blockProblem is now cellProblem(room, items, placeIn, c, r, ctx) (taken = a block OR a plant) + the BlockProblem
  values 'no_soil', 'no_plant', 'unripe'. farm.ts (rewritten): seedProduct / seedRank / seedGrowMs, isSoil / soilCells,
  growthStage (sprout, small, full), isRipe, readyInMs, plantProblem, plantSeed (ledger 'plant'), harvestPlant(plant, rng)
  (rolls: amount, seed back, gems), hitPlant(state, roomId, c, r, at, lastHitAt, rng, from) (order: owner, plant, reach,
  unripe, cooldown), plantsOverlapping, seedsForSale / buySeeds, farmCounts(room, now), keepSoilUnderPlants.
  farmLayout.ts: only the pot is fixed (potRect, fixedBlockers, noPlaceRects = [pot]). legacyFarm.ts: the old farm
  shape and convertLegacyFarm, ONLY for migrations. economy.upgradeRoom: no plot logic; plants on the new door zone
  give their seed back (reason 'block_return').
- MIGRATION 15 -> 16 (SAVE_VERSION 16, tests in save.test.ts): GameState.farm removed; each old plot -> a soil cell
  (floorCells, snapped); planted crop -> plant { seed: the crop's seed, plantedAt: same, readyAt: plantedAt + the crop's OLD
  growMinutes } so the stage and the time left stay exactly the same (new plants use the rank times); every room gets
  plants {}; LoadResult.farmChanged (version < 16) -> LocalGameAPI shows the one-time toast. A migrated plant keeps
  its old time, so a migrated carrot still needs 30 min.
- GAMEAPI: plantSeed(c, r, seed) and hitPlant(c, r) return BlockResult (new kinds 'planted', 'harvested', 'unripe' with
  leftMs; 'walk' and 'refused' as for blocks; the cooldown is the same lastBlockHitAt). getFarm() = FarmView { ripe, growing,
  free } for the Map card. plant / harvest are gone. Planting finishes the farm hint (FARM_HINT).
- CLIENT: farm/farmScreen.ts is only the pot now; farm/plantViews.ts (PlantViews: a node per plant in view.objects, stage art
  farmArt.drawPlantArt, bobbing ripe marker, shake for an unripe punch, harvest puff, seed ghost); styleArt 'soil'. main.ts:
  selectedBlock may be a seed (selectedProblem picks plantProblem or blockProblem), doBlock plants / punches (a plant in
  the cell -> api.hitPlant; 'unripe' -> shake + toast + the hold stops), hold target kind 'plant', line hold plants seeds
  too, paintableStyles() (the farm paints soil and grass). Room panel on the farm: Soil cells N, Paint soil.
- LOOPS: block seeds drop from breaking blocks (20%) and come back from harvests (30%): per cycle (1 seed -> 2 to 4 blocks
  -> 0.2 seeds each + 0.3 back) a loop decays, not grows (about 0.9 to 1.2 seeds per cycle, so dirt can be farmed
  slowly; BG9 balances it).
- TESTS: farm.test.ts (20), save.test.ts (4 new), farmAPI.test.ts, blocks.test.ts adjusted. By hand in headless Chromium
  (900 x 640): an old v15 save (toast, 6 soil cells, a ripe turnip with its marker, a young pumpkin), plant by tap (walks,
  plants), a hold on an unripe plant (nothing happens), a hold on ripe plants (harvest), a stone line by hold + drag, hold
  on stone (breaks by itself, drops a stone seed), hold on a tree (walks, 5 swings, +3 wood). NOT checked: mine rocks, a real phone.

## BG3b + BG4b: popups from every source and gems from every source (step BG3b+4b)

- POPUPS (BG3 B finished; rendering only, numbers from the API): main.ts shows `popups.show(gains)` for catalog buys, seed
  buys (buySeeds), blocks (BG5), plants and harvests (doBlock), craft, buyGear, smelt, forge, cook, Book rewards, quests,
  and the banked bag at the exit (`bagGains(result.banked)`, shown in the room after the result screen; pure, in gains.ts).
  The lakeside gets a hook `gains(list, at?)` (chop and catch). The dungeon gets `ctx.popups`: DungeonScreen.handle shows
  `u.gains`, render() calls `popups.update(head)`, finish() clears them. In the dungeon the floating TEXT for items is gone
  while popups are on (gold keeps its text; with popups off the old texts come back); the lakeside keeps its floating texts
  (they show the fish size and sit at the tree). `GainPopups.enabled()` was added. NOT yet: pack opening (BG8).
- QUESTS: the first-run hints are the quests. `shared/src/quests.ts` completeQuest(state, index, at, rng) pays GEMS.quest
  through the ledger (reason 'quest') and moves hintsDone on; LocalGameAPI.hintDone uses it. The call that finished the quest
  has its own result, so the gems wait in `GameAPI.takeGains()` (returns them once); main.ts refreshHint() takes them.
- BOOK: claimBookReward(state, tab, percent, at, rng) adds gems by the tier (BOOK_GEM_RANK 25/50/75/100 = common..legendary,
  so 2-3 / 4-6 / 8-12 / 16-24); the API returns `BookClaim { gold, gems, gains }` (it was a number). bankCatch and
  claimBookReward now REQUIRE an rng (no silent default).
- GEMS (config GEMS, all small; BG9 tunes): block, harvest, chest, kill, mimic, boss (chance 1), rock, chop, fish, quest (1),
  book (1). Ranks: chest wooden common / golden rare; kill ENEMY_GEM_RANK (slime, bat common; skeleton rare); mimic rare; boss
  ultra_rare; rock ROCK_GEM_RANK (copper common, iron rare, mithril ultra_rare); chop = the rank the tree rolled for its extra
  drop (woodcut.fellRoll returns it; fellLoot is a wrapper); fish = the catch's rank. Rolls come AFTER the existing rolls of
  that event, so older rng sequences only shift after the event.
- DUNGEON RULES (shared/src/dungeon): RunBag.gems (bag, banked, lost) and DungeonRun.pickups { id, x, y, qty }. step.ts dropGems
  lays a pile at the chest / enemy / rock (event 'gem_drop'); collectGems (every tick, before chests) picks piles within
  GEM_PICKUP_REACH = 28 px into bag.gems (event 'gem_pickup'; a tap on a pile is a click_point onto it). The boss's gems go
  straight into the bag (the bag is banked in the same step). Leave and the boss bank the bag gems; death keeps
  floor(gems x 0.5) and loses the rest (the DEATH_GOLD_LOSS share, like gold); the mine carries the player out with ALL gems
  (only ore is halved). Piles left on a floor are gone when going deeper or leaving. finishRun passes banked.gems to
  applyChange (reason dungeon_bank / mine_bank). gainsFromRunEvents counts 'gem_pickup' as a gain with id 'gems'.
- SAVE: SAVE_VERSION 17; MIGRATIONS[16] gives a saved run gems 0 in its three bags and pickups []. Tests in save.test.ts.
- ROOMS: gems from blocks, harvests, chopping and fishing are paid at once (ledger, wallet): there are NO floor piles in rooms
  (a pile there could be lost on a reload and would need saved state). ui/gemFly.ts only draws up to 3 gems flying from the spot
  (cell centre, tree, bobber) to the head; "near or tapped" applies to the dungeon and the mine piles.
- CLIENT: dungeonView draws the piles (a bobbing gem square from GEM_ICON, only on seen blocks, flies to the player in 180 ms
  when picked up) and DungeonView.pickupAt() finds one for a tap; runBar shows the run's gems under the gold (also in the
  mine); the result screen lists gems; dungeon pickups sound 'coin'.
- TOOLS: `npm run simulate` now also prints gems per hour per source. The activity per hour is an assumption written in the
  tool; a full active hour of everything is about 167 gems, and breaking blocks is half of it (the known loop). BG9 balances.
- TESTS: shared/src/gems.test.ts (gemDrop per source and rank, fixed rng), dungeon/gems.test.ts (sources, piles, Leave, death,
  mine, ledger), quests.test.ts, woodcut / fishing / book / gains / save tests, client/src/api/gemsAPI.test.ts (every source
  returns its gems in the gains and the ledger adds up to the wallet).
- CHECKED BY EYE (headless Chromium 420 x 760 @2x): a v17 save with two piles: the run bar shows gems, a tap walks onto a pile,
  the pile is gone, a gem chip floats above the head, the run's gems go from 2 to 3. NOT checked on a real phone, nor the
  lakeside / room gem fly.

## BG7: splicing (step BG7)

- DATA: shared/data/splice.json (40 recipes { a, b, result }, seed ids), spliceSeeds.json (13 new seeds { id, name, rank,
  baseValue, icon (seed shape), grows { kind material | furniture | clothing, id } }: flaxbloom (cloth), hopvine (root_ale),
  honeybloom (carrot_cider), amberbud (amber), spiritbrew (glowcap_broth), vine_bench / gilded_chair / honey_table /
  ember_lamp / heartwood_throne (new furniture, cloned art, inCatalog false, in furniture.json), mohawk / baggy / tunic
  (the three hidden clothes of clothing.json). Many results are the existing seeds (clay, thatch, brick, glass, lantern,
  mossy, cinder, pumpkin, glowcap). bookRewards.json got `splice` (60 / 150 / 300 / 700 gold, gems by BOOK_GEM_RANK).
  The recipe names and pairs are original (not copied from any game).
- SHARED (pure): spliceData.ts (data, pairKey; no other imports so materials.ts can read it), seeds.ts (seedGrows,
  seedProduct, seedRank, seedGrowMs, moved out of farm.ts, which re-exports them), splice.ts (splice(a, b), recipeFor,
  spliceGrowMs, isSpliceResult, recipesWith, recipeHint). farm.ts: spliceSeed (ledger 'splice'), harvestPlant(plant, rng,
  unlockedClothing) and hitPlant (spliced plants: the result seed + bonus + gems, found recipe, furniture, clothes).
  Plant.with = the second seed; Player.splicesFound = pair keys. HarvestRoll gained furniture, clothing, result, recipe
  (item is null for furniture and clothes). BlockProblem: nothing_happens, already_spliced, ripe.
- BOOK: BookTab 'splice'; entries are recipes (kind 'recipe', key = pairKey, id = the result, recipe { a, b }); bookProgress /
  bookTotal take the found list as a last argument; bookRewards reads player.splicesFound; no "New!" marks for recipes.
  sourceOf: 'Splicing' for results (seeds, furniture, clothes); block seeds say 'Punching blocks' (they said 'Catalog').
- SAVE: SAVE_VERSION 18, MIGRATIONS[17] adds splicesFound [] (tests in splice.test.ts).
- API: GameAPI.spliceSeed(c, r, seed) -> 'spliced' | 'walk' | refused; 'harvested' may carry clothing and recipe.
  Client (main.ts hitOrSplice): with a seed selected, a tap or hold on a young plant splices; a ripe or spliced plant is
  punched as before. Toasts: spliced, recipe found, clothes unlocked, nothing happens. A spliced plant's accent colour is
  the second seed's (farmArt). bookPanel recipeCard + ui.css .book-recipe. Quest hint index SPLICE_HINT = 6 (last).
- TESTS: shared/src/splice.test.ts (the table: symmetric, one result per pair, ranks, reachable from the starters, value
  cap, items and icons; spliceSeed; harvests; furniture and clothes seeds; Book; migration), client/src/api/spliceAPI.test.ts.
  Older tests adjusted: home furniture tests now filter inCatalog, atmosphere lights, seats list, mine hint.
- NOT CHECKED: the screen by eye (a headless screenshot was blocked), a real phone. Balance numbers (seed values, SPLICE_*
  config, GEMS.splice) are first guesses for BG9.

## BG4c: block drops like Growtopia (owner's request, 15 Nov)

- A broken block no longer always returns itself: every part is its own roll (config BLOCK_DROPS by the block's rank):
  the block, its seed, extra drops, gems. So a break gives nothing, the block, the seed, both, and/or gems.
  common 60% block / 15% seed / 25% gems (1-2); rare 50 / 12 / 35% (2-5); ultra_rare 45 / 10 / 50% (4-8);
  legendary 40 / 8 / 60% (7-12). Pure `blockDrops`, `blockGemDrop`, `gemPieces` (shared/src/gems.ts, blocks.ts).
- Gem colours (GEM_TIERS): pieces of 1 (green), 5 (blue), 10 (red); the amount is split biggest first (7 = 5+1+1).
  ui/gemFly.ts flies one picture per piece (at most 5) from the broken cell to the head. BLOCK_SEED_CHANCE is gone.
- BG9 still tunes these numbers (blocks now cost gold to replace: a sink).

## BG8: packs bought with gems (step BG8)

- RULES (CLAUDE.md section 13 and BRIEF 13 hold the fairness rules): gems earned in play only; contents and rank odds shown on the card
  before buying; duplicates allowed (spares); no timers or limited offers. Owner's change to BLOCKS-PLAN 3.8: no "never repeat owned
  clothes", no "gems back at completion".
- DATA: shared/data/packs.json { id, name, pool: blocks | seeds | clothing, rankWeights (multipliers of RANK_WEIGHTS, 0 = never), icon }.
  The numbers an owner tunes live in config PACKS { gemPrice, rolls } and SPARE_SELL (the resolved PackType in packs.ts has all fields).
  Starter prices: Random Blocks 30 gems / 5 rolls, Basic Seeds 25 / 5, Common Clothes 80 / 3, Rare Clothes 240 / 3 (BG9 tunes).
  Pools: blocks = all 10; seeds = crop seeds + block seeds (13); clothing = the hidden pieces of clothing.json (18: 7 common, 6 rare,
  3 ultra_rare, 2 legendary). Common Clothes = common x1, rare x0.5; Rare Clothes = rare, ultra_rare, legendary at the base weights.
- CLOTHING: clothing.json got `rank` and `baseValue` on every piece and 15 new hidden pieces (ids braids, bob, curly, hoodie, apron,
  overalls, spiky, jerkin, kilt, breeches, top_knot, wayfarer_cloak, moonweave, crown_braid, ember_robe; mohawk, tunic, baggy keep their
  ids and are still the splice results). The avatar art (render/avatarParts.ts) only knows the old styles: a new id draws like the
  default (short hair / plain top / plain trousers), only the icon differs. Real looks come with art (step 6). rankOf() knows clothing ids.
- SHARED (shared/src/packs.ts, pure): getPack, packPool, packOdds (rank rows in percent, passes the chance of a rank with no item to
  the next lower rank like rollRank does; also what the card shows), copiesOwned, piecesMissing, openPack(state, id, rng, at) ->
  { state, finds[], gains } | null, spareValue, sellSpare(state, id, qty, at) | null. ranks.ts got rankFallback (used by rollRank).
- LEDGER: Change.addClothing (ids, repeats allowed: the first copy unlocks, later ones raise Player.clothingSpares) and
  Change.sellSpares; LedgerEntry.clothing { id: +copies | -sold }; reasons 'pack' and 'spare_sale'. Finds go into Player.seen under the
  clothing id (the Book counts them; there is NO Clothes tab yet: add one with the clothes art, remember the splice-harvested
  pieces do not go through applyChange). gainsSince reports clothing copies. Player.packsOpened { packId: n } is only a counter (quests later).
- SAVE: SAVE_VERSION 19, MIGRATIONS[18] adds clothingSpares {} and packsOpened {}; isGameState checks both.
- API: GameAPI.openPack(packId) -> PackOpenResult { packId, finds, gains } | null (unknown pack, too few gems: nothing changes) and
  sellSpare(id, qty) -> gold paid | null.
- CLIENT: Catalog > Packs tab (ui/packsView.ts; one card per pack: picture, gem price, "Gives N things", every possible item as a
  chip in its rank colour with the rank odds, "You still miss X of Y pieces" for clothes, an Open button that greys with "Need N more
  gems"), "Your spares" with one Sell button per piece. ui/packOpening.ts: confirmBuy in gems (new BuyQuestion.currency), then
  ui/packPop.ts (CSS shake + burst, PACK_POP_MS 700, none with reduced motion), BG3 popups, then a toast: "New! <pieces>." with a
  "Wear it" button (toast.ts takes an optional action) or "Spare x2: <piece>.". The Avatar panel's unlocked list is refreshed after
  an opening (and now also after a splice unlock, which only updated on reload before).
- TESTS: shared/src/packs.test.ts (data, odds table, odds over 3000 packs per pack with a seeded rng, duplicates and spares, spare
  sale, refused buys change nothing, ledger adds up, Book, migration), client/src/api/packsAPI.test.ts, client/src/ui/packOpening.test.ts.
- TOOLS: `npm run simulate` prints gems per pack and hours of play per pack at the ceiling income and at the richest single activity
  (blocks). The first Common Clothes Pack is about 0.9 h of focused block punching.
- CHECKED BY EYE (headless Chromium 420 x 760): the Packs tab, the confirm panel, the pop, the toast, gems 150 -> 70. NOT checked on
  a real phone; Sell button not clicked in the browser (tested through the API).

## BG9: balancing the block world (step BG9)

- WHAT IT IS: numbers only (config + one data-free hint change), plus the maths and the tests that keep them. No new feature.
  shared/src/balance.ts = closed-form EXPECTED values from the real rules and data (gems per event and per hour, block lineage,
  seed ratio, pack sell value / duplicates / gem return, splice chains: time, gold and cell-minutes of the fastest / cheapest way,
  the till cap). The activity rates (events per hour per stage: new, level 3, level 8) are ASSUMPTIONS in balance.ts `activities`;
  a "mixed hour" = equal time in every open activity (blocks, farm, crypt, [mine from level 3], lakeside). Targets are in config
  BALANCE_TARGETS. shared/src/balance.test.ts (33 tests) fails when a loop reopens. `npm run simulate` prints the six tables below
  (tools/simulate-economy.ts, after the old shop tables). Only block gems of the old tool used the wrong rule (gemDrop('block')); fixed.
- LOOPS FOUND (before): (1) every COMMON block seed had a seed ratio of 1.43 (2 to 4 blocks x 2.5 breaks x 15% seed + 30% back):
  free seeds and free gems forever in the free farm; (2) punching blocks was 82% of mixed gem income (276 gems/h focused vs 16 to
  27 for every other activity), so no one needed the dungeon, mine or lake; (3) a bought dirt block gave 0.94 gems for 6 gold (6 gold
  per gem); (4) Rare Clothes sold as spares for 288 gold > 240 gems (a legendary spare 600 > 80 per piece) and Random Blocks sold for
  31.6 > 30; (5) the other gem sources were too thin (mixed 84/h of which blocks 69) to carry the pack targets once blocks shrank.
- CHANGES: BLOCK_DROPS seed chance common .15 -> .05, rare .12 -> .08, ultra .10 -> .08, legendary .08 -> .06; gem chance common .25 -> .05
  (1 to 2), rare .35 -> .10 (2 to 4), ultra .50 -> .15 (4 to 8); legendary unchanged. GEMS: harvest .12 -> .25, chest .25 -> .8,
  kill .10 -> .35, mimic .5 -> .9, rock .10 -> .6, chop .15 -> .45, fish .20 -> .6 (block, splice, boss, quest, book unchanged).
  PACKS: Random Blocks 30 -> 40, Basic Seeds 25 -> 30, Common Clothes 80 -> 75, Rare Clothes 240 -> 225. SPARE_SELL 1 -> 0.1.
  NEW QUEST (HINTS, PACK_HINT = 5, before the mine quest so a level 1 player sees it): "Gems buy packs. With 30 gems open the Catalog,
  the Packs tab, and open a Basic Seeds Pack"; done by opening any pack (LocalGameAPI.openPack). MINE_HINT 6, SPLICE_HINT 7. The farm
  quest now says a plant takes about 2 minutes and that blocks, plants, chests and fish drop gems. SAVE_VERSION 20, MIGRATIONS[19]:
  hintsDone >= 5 moves up by one (the pack quest counts as done for old saves).
- THE TABLES (after; gems per hour of a MIXED hour; the first-run quests pay 12 gems before the mine, 16 in all):
  new player 54.9 (block 27%, harvest 26%, chest 17%, fish 17%, chop 7%, kill 6%); level 3 73.0 (block 30%, harvest 27%, fish 14%,
  chest 13%, rock 8%); level 8 101.5 (block 33%, harvest 28%, chest 11%, fish 10%, rock 8%). Focused hour at level 3: blocks 110,
  farm 98, lakeside 68, crypt 62, mine 28 (blocks under 2.2x the mean of the others, tested).
  Hours of mixed play: Random Blocks (40) 31 / 33 / 24 min, Basic Seeds (30) 20 / 25 / 18 min, Common Clothes (75) 1.1 h / 1.0 h / 44
  min, Rare Clothes (225) 3.9 h / 3.1 h / 2.2 h (new / level 3 / level 8).
  Packs: sold value vs price: 31.6 / 40, 20.4 / 30, 7.4 / 75, 28.8 / 225 gold; duplicates in 1 / 5 / 10 packs: blocks 1.0 / 16 / 40,
  clothes 0.3 / 7.5 / 21 (a clothes pack gives about 9 to 10 different pieces in 10 packs; every piece takes about 41 / 50 packs); gems
  back by planting a pack's contents: blocks 1.7, seeds 12.7 of 30, clothes 0.
  Blocks: dirt / planks / stone 0.19 gems per block bought (6 / 12 / 15 gold: 32 to 79 gold per gem), glass 0.60 (27 gold, 45 per gem);
  seed ratio 0.68 common, 0.70 rare, 0.52 ultra; gems from ONE planted seed over all its generations 2.9 / 7.5 / 8.2.
  Crops (one plant, no limit but the till): turnip 13.6, potato 21.9, carrot 30.2 gold per cell-minute, pumpkin 5.7; 60 to 120 customers
  an hour (each buys ONE item and only while the player serves) cap crops at about 2600 gold/h, and 2 cells already feed that.
  Splicing (from starter seeds, branches in parallel): common results 3 min, rare 3 to 24 min, ultra rare 21 to 24 min, the legendary
  throne 3.0 h (not the 12 h of its own rank: a splice cell takes the longer INGREDIENT time + SPLICE_BONUS_MS). Every spliced thing
  is worth under its seeds' gold plus its cell-minutes at the best plain crop rate (tested), all under a plain crop cell per minute (the Crest seed is the closest, about two thirds of it).
- NOT CLOSED, ONLY PRICED (owner, please look): (a) gold from crops: a 2-minute carrot cell gives 30 gold per minute and the till is the
  only cap (about 2600 gold/h); this is gold, not gems, and untouched here. (b) The farm gem source is time-gated per cell, not per
  hour: a very big, fully attended farm (300 harvests/h assumed at level 8) is about 140 gems/h focused, the richest activity after blocks.
  (c) The activity rates are assumptions; a real phone session should be timed (first pack, common clothes) and the numbers moved in
  balance.ts / config. (d) The block rates assume 600 hand-fed breaks an hour; blocks come back 40 to 60% of the time, so a fast
  hold-to-punch player eats supply, not gems: 1800 breaks an hour on unlimited common blocks would be 675 gems/h but needs a seed ratio
  of 1 or more or about 250 blocks (1500 gold) an hour, both now closed.

## R1: file split (step R1: no change in behaviour; main.ts 2 076 -> 48 lines, localGameAPI.ts 1 364 -> 432, config.ts 939 -> 82)
- shared/src/config/{world,economy,dungeon,farm,lakeside,mine,clientInput,player,atmosphere,blocks,packs}.ts: the constants by topic; config.ts re-exports all and keeps the tavern (9t) numbers.
- client/src/api/localGameAPI.ts: the class (state, clock, open, chat, saves entry); every GameAPI method delegates to `<area>Api.method(this, ...)`. Members the helpers use are public (no `private`).
- api/walkApi.ts (walk, sit, serve, avatar position), roomsApi.ts (rooms, furniture, bag, styles, painting), shopApi.ts, blocksFarmApi.ts (blocks, plants, splice, seeds, cooking), dungeonApi.ts (dungeon, mine, forge), lakesideApi.ts, packsApi.ts, progressApi.ts (Book, hints, gains), tavernApi.ts (9t: calls and errands), savesApi.ts (export/import/backup); apiShared.ts (WalkState, TavernTask, SaveResult).
- client/src/main.ts: start() calls the parts in client/src/game/ in order: `const gN = { ...gN-1, ...(await setupX(gN-1)) }`. Each part is the old code, moved.
- game/ctx.ts: `State` = the 25 `let`s that more than one part changes (used as `st.room`), `Late` = the 16 functions/objects an earlier part calls but a later part defines (`late.openRoom`), `G0..G17` = what each part receives.
- game/core (boot, Pixi app), avatarWalk, roomItems, uiShell (toast, panels, buttons, run bar), cameraSetup, placing (build, paint, item menu), shopPanels, craftPanels (workshop, cooking, Book, farm, lakeside, travel), shopLife, tavernLife, hotbarBag.
- game/settingsPanels, dungeonMode, roomFlow (new-game intro, openRoom), blockInput (blocks, plants, hold), pointerInput (camera control, taps, drags), gameLoop (frame loop, first room).
- A new part: add the file, add it to main.ts and ctx.ts (a new `G` type). A name another part needs goes in the part's `return { ... }`; a name an EARLIER part needs goes in `Late` and is set with `late.x = x`.
- Proof: tests 934/934 unchanged; a scripted LocalGameAPI scenario (seeded rng, fixed clock; about 590 kB of results) hashes the same before and after; built main chunk 702.03 -> 713.95 kB (+1.7%, gzip 215.5 -> 219.4); old and new builds load a seeded save in headless Chromium and visit farm, lakeside, shop, mine, dungeon with no console errors.
- Left alone: the tavern files in shared/ (tavern.ts, guests.ts, brewing.ts). The tavern calls in LocalGameAPI moved to api/tavernApi.ts unchanged, so a branch that edits them in localGameAPI.ts will conflict: move its edit into tavernApi.ts.

## K1: the tavern kitchen (step K1, owner 15 Nov; docs/INN-PLAN.md M-D; changes CLAUDE.md 1, 5, 10b)
- COOKING MOVED to the tavern: the farm's pot is gone (config COOKING_POT, COOKING_POT_LIGHT, farmLayout potRect, farm/farmScreen.ts, farmArt.drawPot, the pot shadow and fire in render/roomAtmosphere.ts). The farm has no fixed blockers
  and no noPlaceRects (farmLayout.fixedBlockers / noPlaceRects stay as functions, the lakeside still has its fixed blockers); the old pot cell (c 14, r 3) takes soil, plants, blocks and furniture. The farm has no FarmScreen part any more
  (game/craftPanels.ts, game/roomFlow.ts, game/pointerInput.ts lost their farm calls).
- DATA: furniture.json 'stove' (shop_furniture, theme tavern, placeIn 'shop', 32 x 32, common, baseValue 40, inCatalog, `cooks: true` (FurnitureType.cooks), light { radius 64, color 9, flicker 1 }, icon { shape 'stove', colors steel, orange }). New icon shape
  'stove' (icons.ts ICON_SHAPES, drawn in render/iconPixels.ts). food.json: `cookMs` per recipe (turnip roast 20 s, potato stew 1 min, grilled perch 30 s, carrot soup and carp stew 2 min, pumpkin pie 3 min,
  glowcap broth 4 min, eel pie 5 min; FoodType.cookMs optional, default config COOK_MS by rank). The time is PER BATCH, not per dish (an owner's call to check: it is the reading of "turnip roast about 20 s"). Config (config/farm.ts): COOK_MS,
  STOVE_BATCH_MAX 4, STOVE_REACH_PX 64; config.ts TAVERN_START_ITEMS gained { key 'stove', x 240, y 96 }; roomShapes.json shopStart.stove for every shop shape (right of the counter: square_shop 240/96, long 176/96, l_shape 240/96, plus 400/96,
  wide_hall 304/96; a test places every start item on every shape).
- SHARED (cooking.ts, rewritten; the old instant cook() is gone): Cook { stoveUid, food, qty, readyAt }, cookMs(food), cookOf, cookReady, cookReadyInMs, stoves(items, roomId), batchInputs, canCook(food, state, qty), canCookWith / maxBatchWith(materials, food),
  startCook(state, stoveUid, food, qty, at) (stove must stand in the tavern, be empty, qty 1 to 4, crops short = null; ledger 'cook' once), collectCook(state, stoveUid, at) (null before readyAt; dishes in, ledger 'cook', stove free), returnOrphanCooks
  (a stove that no longer exists gives the batch's crops back; a stove in the bag keeps its batch, like the barrel). TavernState.cooks (emptyTavern gives []); save.ts isGameState requires it. LedgerReason stays 'cook'.
  No Date.now in shared/: the client passes the clock (LocalGameAPI.now = Date.now). Nothing steps the batches: readyAt is compared with `at`, so closed-game time just works.
- MIGRATION 20 -> 21 (SAVE_VERSION 21, tests in save.test.ts, newPlayer.ts addStove): tavern.cooks = []; ONE stove (ledger 'tavern_gift', note 'cooking moved to the tavern') on shopStart.stove when canPlace says yes, else in the bag (then arrangeState);
  a save that already has a stove keeps it. LoadResult.kitchenChanged (version < 21) -> LocalGameAPI adds a toast ("Cooking has moved: you cook on a stove in your tavern now (the farm has no pot any more)", plus "A stove is in your bag: place it in the tavern." when it
  went to the bag). addTavern (migration 12 -> 13) no longer gifts a stove (migration 20 does), so an old save gets exactly one. Planted crops, bag, gold and ledger are untouched (tested). The older tests that counted start items or seen entries gained the stove.
- GAMEAPI: cook(food) is gone; startCook(stoveUid, food, qty): Promise<boolean> and collectCook(stoveUid): Promise<{ food, qty, gains } | null> (both only while the player is in the tavern, api/tavernApi.ts); TavernView.cooks. roomsApi.setItems runs returnOrphanCooks next to returnOrphanBrews.
- CLIENT: ui/cookingPanel.ts rewritten (title "Stove": stepper - / + for the batch size, a card per recipe with its time, progress bar and countdown while cooking, Collect when ready; hooks start / collect). The panel and the stove tap live in game/tavernLife.ts
  (stoveTap: within STOVE_REACH_PX of the stove's footprint centre it acts at once, else walkTo the cell in front and set st.pendingStove; gameLoop.ts calls stoveArrived when the walk ends; stoveArrived collects a ready batch (popup, toast), else opens the panel;
  a 1 s interval ticks the countdown while the panel is open; any new tap drops a pending stove walk). The lunch box says "Cook on a stove in your tavern." Text of HINTS needed no change: the quest hints never mentioned the pot; the farm's Map card (craftPanels
  refreshTravel) only counts plants and soil.
- ECONOMY (tools/simulate-economy.ts, section K1; run npm run simulate): the stove is never the limit, crops are. A stove visited every 10 min makes 24 dishes/h; gold per dish through the menu (default price = baseValue) is only 4 to 15 gold ABOVE the crop value
  (roasted turnip 14 vs 10 crop gold, potato stew 48 vs 42, pumpkin pie 80 vs 72, eel pie 140 vs 125), so cooking is about as good as selling the crops, plus the dungeon buffs. Those food baseValues date from step 9b; 9t C and the economy re-balance (2.2) may raise them.
- CHECKED BY HAND in headless Chromium (1000 x 700) with a version 20 save (6 turnips, 4 potatoes): the toast, the stove placed right of the bar and lit, a tap on it (walks, opens the Stove panel), batch of 3 roasted turnips, the countdown, Ready, a tap collects them
  (toast, bag). No console errors. NOT checked: a real phone, a stove in the bag after migration, two stoves, the lunch box in a real run.
- Tests: shared/src/cooking.test.ts (recipes and times, the stove, start spots on every shape, inputs and batch limits, real time to the millisecond, nothing automatic, across a save and reload, two stoves, orphan and bag stoves, ledger), save.test.ts (20 -> 21: placed,
  bag, nothing lost, no second stove, v12), farm.test.ts / blocks.test.ts (no pot), client/src/api/farmAPI.test.ts and lakesideAPI.test.ts (cook through the API in the tavern, the old pot cell is walkable).

## 9t C: brewing panel, bar Menu panel, tavern texts (step 9t part C, the last part of 9t; changes CLAUDE.md 1, 5, 9)
- GAMEAPI (shared/src/api.ts, client/src/api/tavernApi.ts): startBrew(barrelUid, drink) (only in the tavern; inputs out through the ledger 'brew', one brew per barrel), getMenu() -> MenuRowView[] (id, on, price, baseValue, stock, history = the last prices guests paid),
  setMenuEntry(id, { on?, price? }) -> the new rows or null (not servable, price not whole gold 1..SHOP_PRICE_MAX), markTavernIntroSeen(). TavernView gained introSeen. collectBrew was part B. No GameState change: SAVE_VERSION stays 21.
- SHARED: shared/src/menuEdit.ts (pure; tests in menuEdit.test.ts): priceStep (10% of the baseValue, at least 1; config MENU_PRICE_STEP), priceCeiling (3 x the baseValue, MENU_PRICE_MAX_MULT), stepPrice, toggleMenu, stepMenuPrice, priceHint (the face of a guest with tolerance
  MENU_FACE_TOLERANCE 1.1 through decide(), and one line), menuIsEmpty, EMPTY_MENU_HELP. brewing.ts gained brewCards(materials) (one card per drink: inputs with have/need/short, minutes, mugs, value, can). Config: BARREL_REACH_PX 64, GUEST_ROOM_REMARK_CHANCE 0.3
  (guests.ts: with appeal >= REMARK_APPEAL_MIN the small talk at a table is sometimes "What a lovely tavern!"). TAVERN_INTRO_OLD and TAVERN_INTRO_NEW (config/player.ts).
- CLIENT: ui/brewingPanel.ts (panel 'brewing') and ui/menuPanel.ts (panel 'menu', tabs Serve and Menu); both are wired in game/tavernLife.ts (barrelTap -> walk next to it, st.pendingBarrel, gameLoop calls barrelArrived; barTap from pointerInput's counter branch: it opens the panel
  AND still starts the walk behind the bar, so the loot queue works as before; refreshMenu runs when the panel is open and the tavern changes). The old brewTap (collect at any distance) is gone: a ready brew is collected when the avatar stands next to the barrel.
  hotbarBag.ts refreshes the Brewing panel's crops with the bag. The one-time intro toast (maybeIntro in tavernLife) shows when TavernState.introSeen is false and the player is in the tavern (old saves from migration 12 -> 13), then markTavernIntroSeen; a new game starts with
  introSeen true and gets TAVERN_INTRO_NEW after the new-game intro (roomFlow.ts).
- TEXTS: Tavern replaces Shop in the Catalog tab, the Map card, the info panel / Room panel name (ROOM_NAMES), the "where" tags ("the tavern", "Tavern only"), new game card ("Pick your tavern"), hints 3 and 4 (market corner), the Book source "Your tavern", the furniture
  names Tavern sign and Tavern rug, npcLines (innkeeper, "What a lovely tavern!"), the stall sale toast ("at your market corner"), the Bag's materials line ("sold at the market stall"). client/src/texts.test.ts scans every string literal in client/src, shared/src and shared/data
  for the word "shop" (CSS classes, one error message, one ledger note and the old-save intro are allowed) and fails on a new one.
- CATALOG: the Tavern tab lists bar stool, round table, long table, mug shelf (wall), menu board (wall), keg rack, brewing barrel, stove, all at baseValue * 3 (tavern.test.ts). The keg rack is still decor (ripening is K2).
- ECONOMY (tools/simulate-economy.ts, section 9t C; npm run simulate): drinks per barrel (net gold per mug after the crops: root ale 3.0, cider 3.0, stout 4.8, tonic 12.0), guests per hour by appeal (138 at appeal 0 to 276 at 100), seats (a guest holds a seat about 55 s),
  gold per hour next to the old shop (customers/h x 22 gold, which is a CEILING: it assumes loot for every customer). BREWING is the limit in every row: a new game (2 stools, one barrel of root ale, 36 mugs/h x 9) earns about 324 gold/h at best = 0.12x to 0.25x of that ceiling;
  2 barrels 0.23x to 0.45x; 4 barrels 0.45x to 0.9x; seats and guests are never the limit. The stove adds up to 24 dishes/h (about 60 gold each) if the dishes are switched on. Target 0.5x to 2x: NOT met at the start; nothing retuned (BG9 numbers untouched). If the owner wants the start
  closer: more mugs per brew or a shorter root ale time (drinks.json). NOTE: crops cost 3 gold per mug of root ale, so the net is only 3 per mug; money comes from volume.
- NOT CHECKED: a real phone; the walk next to a barrel on every shape; a barrel placed in the farm or hotel (placeIn keeps it out); two Menu panels while many guests order (the Serve tab redraws on every tavern event).
- TESTS: shared/src/menuEdit.test.ts, brewing.test.ts (brewCards), tavern.test.ts (catalog tab), client/src/api/tavernBrewAPI.test.ts (brew through the API: inputs out, ready later, collect with gains, one per barrel, a second barrel, refusals, across a reload; the menu calls; a dish
  from the stove on the menu; introSeen), client/src/texts.test.ts. 966 tests in all now.

## S1: the shop is the tavern (step S1, owner 15 Nov; docs/INN-PLAN.md section 5; changes CLAUDE.md 1, 5, 9)
- REMOVED: shared/src/customers.ts (walking loot customers, plans, queue, till, catchUpShop, repathCustomers), customerPlan.ts (behaviour picker; the staff-zone and path helpers moved to npcNav.ts), shop.ts (slots, putOnShelf, prices, fillQueueMath,
  chooseCategory, saleHistory), GameState.shop (the whole ShopState), ShopView / ShopEvent / getShop / putOnShelf / takeFromShelf / setPrice / onShop / isServing in the GameAPI, types ShopSlot, ShopCategory, SaleRecord, FurnitureType.slots (and "slots" in furniture.json),
  the 'to_stall' guest event, config (SLOTS_*, QUEUE_*, CUSTOMER_* browsing, ACT_*, WINDOW_*, PAIR_*, TALK_GAP/NEAR, SALE_FLOAT_MS, ITEM_HOP_MS, CUSTOMER_PAY_MS, ...), npcLines moments enter, browse, queue, pay, leave, empty, smalltalk*, remark, window.
  Client: ui/shelfPanel.ts, render/itemHops.ts, the sale floats and till coins (ui/shopFeedback.ts is now ui/hintBox.ts: the quest card only), the goods drawn on slots (itemViews, slotGoods keeps drawGood = the order in the hand), the shelf panel, the "n waiting" badge, the customer sounds are unchanged (bell and coin still serve guests).
- KEPT / MOVED: shared/src/prices.ts (decide, validPrice: the menu price rule), appeal.ts (tavernAppeal, was shopAppeal), guestLook.ts (guestLook, outsidePoint, rollGuestKind, rollTolerance), npcNav.ts (staffZones, inStaffZone, npcGrid, npcPath, reachableFrom), bar.ts (barCoinPoint = tillPoint: the intro's coin start),
  client/src/api/catalogApi.ts (was shopApi: buyCatalog only; the tavern grid and world are in tavernApi.tavernWorld, LocalGameAPI.tavernGrid), client/src/game/placeLife.ts (was shopLife: travel, quest card, Map badge, guest bubbles), render/guestViews.ts (was customerViews: GuestViews, no held items).
  The config names CUSTOMER_WALK_SPEED, CUSTOMER_KIND_WEIGHTS, CUSTOMER_TOLERANCE_*, CUSTOMER_APPEAL_BASE, LOOK_COLORS, CUSTOMER_OUTSIDE_PX keep their names (guests use them); a rename is not worth the churn.
- STATE: TavernState.nextGuestId (the guest id counter, was ShopState.nextCustomerId) and TavernView.appeal (the Room panel's tavern appeal). SAVE_VERSION 22: MIGRATIONS[21] puts every slot good back in the bag (ledger 'shop_closed', same uids, no finds, no popup), drops GameState.shop, keeps the guest counter.
  readSave returns shopClosed (version < 22); the opening notice says goods are back in the bag and stalls are decor. Old migrations 8 and 9 still handle customers inside the chain (tested one step at a time: MIGRATIONS[8], MIGRATIONS[9]); migration 2 still builds a shop state that 21 removes.
- DECOR: stall_table (still in a new game, appeal 0), shelf (appeal 0, catalog 30), display_case (appeal 6, catalog 120) stay placeable in the tavern and count for appeal like any decor. The starting stall table could be swapped for something useful in S3 (not changed here).
- TEXTS: Map card "Tavern": "Tavern level n: k guests waiting / no guests yet", badge "orders, coin piles" (the Map button shows the same). Quest 3 (index 2): serve a guest and tap the coins (done when coins are collected); quest 4 (dungeon): find loot to use for cooking, brewing, crafting and building (shows while no run is going). Bag materials line: for cooking, brewing, crafting and building. The panels' quest indexes did not move, so hintsDone needs no migration.
- TESTS: removed with their rules: customers.test.ts (loot customers, queue, plans, decor looks, sitting), shop.test.ts (slots, fillQueueMath, cheapestIn, recordSale), customerPlan.test.ts (behaviour picker; the nav-grid tests moved to npcNav.test.ts), the lootCategory checks in gear/cooking/brewing tests, and the "guests walk past the stall" part of guests.test.ts.
  New or changed: save.test.ts (21 -> 22: goods back, uids, counter, decor stays, ledger adds up via ledgerGold / ledgerMaterials, nothing lost, no second migration; v8 and v9 steps), appeal.test.ts, prices.test.ts, bar.test.ts, npcNav.test.ts, furniture.test.ts (no slots), npcTalk.test.ts, localGameAPI.test.ts (no goods calls, gold only by serving,
  catch-up leaves gold alone, stall is decor, an old v21 save through LocalGameAPI.open). Guests and the menu end to end through the API: tavernAPI.test.ts and tavernBrewAPI.test.ts (unchanged). Typecheck proves no reference to the removed code is left. 939 tests now (966 before).
- BUNDLE (npm run build): index js 727.24 kB (gzip 223.43) before, 695.17 kB (gzip 212.52) after = -32.07 kB (-10.91 kB gzip).
- ECONOMY (npm run simulate, section 9t C and S1; NOTHING retuned): gold per hour by appeal 0 / 30 / 60 / 100: a new game (2 stools, one barrel of root ale) 324 gold/h at best (brewing-limited), 297 with a mixed menu; 2 barrels 595; 4 barrels 1190. The old shop's ceiling column stays only as a reference.
  The other gold: dungeon run gold (npm run simulate:dungeon, not rerun here: it takes minutes). Crops, ore, fish and loot can no longer be sold, so they pile up until the S2 trader; the BG9 seed table now prints crop value only. S3 retunes gold and gems.
- NOT CHECKED: a real phone; the old-save notice text on a small screen; the Map card text lengths.

## S2: the trader (step S2, owner 15 Nov; docs/INN-PLAN.md section 5; changes CLAUDE.md 9 and CURRENT STATE)
- BRANCH NOTE: S1 was not on main when S2 started; it lived on `origin/ccr-06c07646-6m34p8`. This branch was fast-forwarded onto that branch first (S1 commits are in this branch's history).
- RULE (shared/src/trader.ts, pure, tests in trader.test.ts): sellRows(state) -> SellRow { kind material | furniture | clothing, id, name, rank, count, unit, inHotbar }; sell(state, kind, id, qty, at) -> { state, result { gold, gains } } | null; sellWarning(row, qty) -> 'rare' | 'hotbar' | 'many' | null;
  sellPrice(baseValue) = max(1, round(baseValue * SELL_RATE)); materialSellPrice, furnitureSellPrice, clothingSellPrice (= floor(baseValue * SPARE_SELL), 0 for free starter pieces); bagIsFilling, SELL_HINT_TEXT.
  Config (config/economy.ts): SELL_RATE 0.3, SELL_CONFIRM_QTY 5 (MORE than 5 asks), SELL_HINT_STACKS 24 (of BAG_SLOTS 36).
- WHAT LISTS: material groups block, material, seed, crop, fish, thing (ore and bars are 'material'); furniture with roomId null that can be picked up (the counter, noPickup, never); clothing spares. NEVER: food and drinks (they are the menu and the lunch box, so the lunch box is protected by construction), worn gear (not a stack), placed items.
  A hotbar item still lists but asks first (inHotbar). Furniture sells the lowest uids first. Gold drops are not materials (nothing to sell).
- LEDGER: LedgerReason 'sell' (types.ts), ONE entry per tap through applyChange (materials negative, removeFurniture, or sellSpares; goldDelta positive). No GameState change: SAVE_VERSION stays 22, no migration. The Book counts finds only: a sale adds nothing to Player.seen (tested). Gains: gainsSince does not report gold, so sell() returns [gain('gold', n)] itself (same as the tavern coins).
  The old Catalog > Packs "Your spares" Sell button (BG8 sellSpare, reason 'spare_sale') is unchanged; the Sell tab sells spares as 'sell' at the same price.
- API: GameAPI.getSellRows() and sell(kind, id, qty) (api/traderApi.ts, delegated by LocalGameAPI). traderApi is the ONLY caller of the sell rule: client/src/api/traderAPI.test.ts scans shared/src and client/src for other callers and also runs 200 simulated minutes of clock ticks plus a reload with a full bag: nothing sells.
- CLIENT: ui/menuPanel.ts third tab 'sell' (icon: the bag), ui/sellTab.ts (rows: icon, name (count), "N gold each", Sell 1 / Sell all N; help text; sellDetail = the words of the question), ui.css .sell-buttons. game/tavernLife.ts sellTap: sellWarning -> confirmBuy ("Sell this?", the reasons, "Sell for N") -> api.sell -> coin sound, gold popup (popups.show), toast "Sold 1 x Wood for 1 gold.", refreshInventory, refreshMenu
  (which also loads the Sell rows; it runs whenever the panel is open and the tavern changes). game/hotbarBag.ts refreshInventory shows the hint toast once per visit when getSellRows().length >= SELL_HINT_STACKS.
- BALANCE (shared/src/balance.ts, tests in balance.test.ts 'the trader closes its loops'): dishSellLoops / brewSellLoops (ingredients sold <= the dish value / the brew's mugs), blockBuyBack (catalog price > sell price), packTraderBack (sold and the dearest piece x rolls < gemPrice * minGoldPerGem), spliceSellLoops.
  SPLICE: the plain GOLD reading ("results sold back <= the gold of the starter seeds") does NOT hold: 6 furniture results sell for more than their seeds cost in gold (vine bench 9 vs 6, gilded chair 21 vs 10, honey table 24 vs 9, ember lamp 23 vs 10, amberbud 25.5 vs 20, heartwood throne 90 vs 19). The test uses the BG9 measure instead:
  seeds' gold + cell-minutes at the best plain crop rate (what a plain crop cell would have earned). Passing. If the owner wants the strict gold reading, the furniture rate has to drop below about 0.06 (the throne) or a splice result needs its own lower rate: not done, left to S3.
- ECONOMY (npm run simulate, section S2; NOTHING retuned): gold per hour from SURPLUS in a mixed hour (a CEILING: it counts every crop, ore, fish and log as surplus; blocks excluded; gold drops excluded): new player 653, level 3 987, level 8 1267. Focused hours: farm 2250 / 4350 / 5675 (!), crypt 114 / 152 / 216, mine 114 / 138, lake 249 / 317 / 305.
  Guest gold for comparison: a new game 324 gold/h (brewing-limited), a bigger tavern (6 seats, 2 barrels, appeal 60) 595. So at SELL_RATE 0.3 surplus from the FARM alone would beat the tavern (a new player's mixed-hour surplus is 2.0x guest gold). That contradicts INN-PLAN "guests are the main gold": S3 must choose: a lower SELL_RATE (0.1 would put the new-player mixed hour near 220),
  a per-day or per-stack cap is NOT in the rules (it would be automatic-looking friction the owner has not asked for), or more guest gold. The farm number rests on the BG9 assumption of 150 to 300 harvests an hour and on crops being surplus, but crops also feed brewing and cooking, so the real figure is lower.
- CHECKED BY EYE (headless Chromium 420 x 760, seeded save): Map -> Tavern -> tap the bar -> Sell tab with rows, Sell 1 on wood (gold 100 -> 101, toast), Sell all on a hotbar block asks first ("It is in your hotbar. That is 8 pieces at once"). NOT checked on a real phone; the gold popup above the head was hidden behind the panel in the screenshot (the popup circle shows at the panel's edge); selling furniture and spare clothes only through the API tests.
- TESTS: shared/src/trader.test.ts (prices, lists, protected items, sell 1 / all, refusals, no find, deterministic, confirm rules), balance.test.ts (4 loops + the surplus report), client/src/api/traderAPI.test.ts (API, save, no auto selling, one caller), client/src/ui/sellTab.test.ts (texts). Full suite and typecheck pass.

## S3: rebalance gold and gems after the shop (step S3, owner 15 Nov; docs/INN-PLAN.md section 5; changes CLAUDE.md 1, 5, 9 and CURRENT STATE)
- BEFORE (S2, `npm run simulate`): SELL_RATE 0.3 for everything. Farm-only surplus per FOCUSED hour 2250 / 4350 / 5675 gold (new / level 3 / level 8) against crypt loot 114 / 152 / 216 and mine 114 / 138; the new player's mixed-hour surplus was 2.0x the guest gold. A new game's tavern: 324 gold/h at best (brewing-limited).
  Gems per hour (mixed): 54.9 / 73.0 / 101.5, no source over 33%. First pack 20 to 31 min.
- AFTER: gold per hour by source (focused / mixed): new: guests 462 / 185 (49%), dungeon run gold 234 / 58 (16%), trader 291 / 132 (35%), mixed total 375. Level 3: 603 / 211 (44%), 319 / 64 (13%), 374 / 205 (43%), total 480. Level 8: 962 / 289 (46%), 434 / 87 (14%), 363 / 257 (41%), total 632.
  The trader by activity (focused): farm 120 / 232 / 348, crypt loot 113 / 152 / 216, mine - / 264 / 357, lake 285 / 367 / 356. The farm is under guests, run gold and the mine at every stage. Gems per hour (mixed): 55.7 / 73.7 / 102.5 (the tavern tip adds 0.8 / 0.7 / 1.0, about 1%); the first pack is still 19 to 33 min; Common Clothes 1.1 h / 1.0 h, Rare Clothes 3.8 h / 3.1 h.
- CHANGES (a) SURPLUS: config SELL_RATES per group (economy.ts; trader.ts materialSellRate): crop 0.1, seed 0.2, wood and loot ('material') 0.3, block 0.3, fish and things 0.4, bar 0.5, ore 0.85, splice results 0.05 (the result seeds and the furniture only splicing grows). SELL_RATE 0.3 stays for blocks, other furniture and as the default of sellPrice(baseValue, rate).
  The farm line of balance.ts is now NET OF THE SEED (a seed comes back with SEED_BACK_CHANCE only). Common crops at 0.1 sell for 1 to 2 gold: a harvest sold is worth no more than the seed it cost (tested), so planting to sell never pays; crops are for brewing and cooking. Seed prices were NOT raised (tried 5/8/10/18: farm surplus went negative).
- (b) START: root ale 7 mugs per 8 minutes (was 6 per 10), the start barrel holds 7 (all tests that said 6 now say 7), the early dish roasted turnip is ON the new game's menu (TavernState.menu; it only sells while it is in stock), the stall table is replaced by a bar stool in front of the bar (config TAVERN_START_ITEMS key 'stool_bar', roomShapes.json shopStart.stool_bar at counter x, y + 32 for all 5 shapes: 3 seats, all reachable, tested). Dish baseValues lowered (potato stew 48 to 28, carrot soup 66 to 36, pumpkin pie 80 to 42, glowcap broth 62 to 34, carp stew 50 to 30, eel pie 140 to 70; roasted turnip 14 and grilled perch 24 stay) so guests do not dwarf every other source after level 3.
  Amber baseValue 55 to 40 (amberbud sold back was 25.5 vs 20 gold of seeds). The model (balance.ts firstHourGold): first visit at minute 2, the barrel is visited every 10 minutes, a batch of 2 roasted turnips every 20 minutes from minute 14: 30 min = 217 gold, 60 min = 462 gold (targets 150 to 280 and 300 to 500). It is a PERFECT-PLAY expectation; a real first hour is lower. START_GOLD stays 100.
- (c) SPLICE STRICT: results and their seeds sold back are now <= the GOLD of their starter seeds (tested in balance.test.ts, 'STRICT'): through the splice rate 0.05 on the furniture and seeds, and amber at 40.
- TAVERN GEM TIP: config GEMS.tavern { chance 0.05, min 1, max 1 } and TAVERN_GEM_CHANCE_MULT { common 1, rare 2.5, ultra_rare 5, legendary 10 } (blocks.ts); shared/src/gems.ts tavernGemChance, tavernTipGems (expected), tavernGemDrop(rank, rng) (a new function with the same two-roll shape as gemDrop, because the amount is not multiplied by the rank here); shared/src/guests.ts guestTip(guest, item, rng): none if the guest called out for the order (warned) or frowned.
  Rolled when the guest finishes eating (leaveMess, also in the catch-up and when the seat is taken away). Mess.gems; collectCoins pays gold and gems in ONE ledger change (reason 'tavern', gemsDelta) and returns { coins, gems }; the 'collected' event's gains list has the gold and the gems. Client: render/tableMess.ts draws a gem next to the coins (GEM_ICON), the popup shows both.
  SAVE_VERSION 23: MIGRATIONS[22] gives every pile on a table gems 0 (tested: nothing else changes, no second migration). In the gem tables the tip is a source 'tavern' (balance.ts mixedBySource).
- BALANCE.TS / TESTS: goldBySource, goldShares, traderByActivity, runGoldPerHour (run gold minus keys: RUNS per hour 7, 4 at level 8, key 10), guestGoldPerHour (TavernSetup per stage: 3 seats 1 barrel 6 dishes/h; 4 seats 1 barrel 8 dishes/h; 6 seats 2 barrels 9 dishes/h; the player is at the bar 40% / 35% / 30% of a mixed hour, TAVERN_ATTENTION_BY_STAGE), firstHourGold, tavernTipGemsPerHour.
  BALANCE_TARGETS gained minGoldShare 0.1, maxGoldShare 0.5, firstHalfHourGold 150 to 280, firstHourGold 300 to 500, maxSellShare 0.9. Tests: balance.test.ts (each source 10% to 50% at every stage, crops under guests, run gold and the mine, no trader activity over the tavern, first 30 minutes and hour, selling never beats using, seed to plant to sell, strict splice), tavernTip.test.ts (fixed rng: chance by rank, tip rule, one tap takes both, ledger adds up, catch-up), tavernStart.test.ts (3 seats on every shape and reachable, menu, 7 mugs, the model's numbers), trader.test.ts (rates by group), save.test.ts (22 to 23). A mutation check: crops at 0.3 makes 10 balance tests fail.
  tavernTest.ts legacyStart() keeps the old start (2 stools, empty menu setting) for the older tavern rules tests; withAle() uses it and gives 6 mugs as before.
- HINTS: texts only (HINTS still has 8, indexes unchanged): the tavern hint (index 2) adds brewing root ale or cooking a roasted turnip; the dungeon hint (3) adds selling at the bar; the farm hint (4) says punching blocks and plants and fishing drop gems. The first 20 minutes thus say: serve a guest, brew or cook, go on a run, sell surplus at the bar, plant a seed, punch blocks.
- ASSUMPTIONS TO CONFIRM (all in balance.ts, one place): the visit cadence of 10 minutes, the attention per stage, the tavern setups per stage, 7 / 4 runs per hour, every surplus thing sold (a ceiling). The 'level 3 / level 8' guest gold is a ceiling (every mug and dish sold). The dungeon and pack prices were not touched.
- NOT CHECKED: a real phone; the gem drawn next to the coins on a crowded table; the popup showing gold and gem together.

## T1: the bar with taps, the register and the kitchen (step T1, owner 15 Nov; docs/INN-PLAN.md section 6; changes CLAUDE.md 1, 5, 7, 9 and CURRENT STATE)
- BEFORE (npm run simulate): first 30 min 217 gold, first hour 462 gold (S3 targets 150 to 280 and 300 to 500), guest gold per hour 462 / 602 / 962 (new / level 3 / level 8), mixed shares guests 45%, run gold 14%, trader 40% (rounded). AFTER: identical numbers
  (the diff of the simulate output is only the new T1 section). The pour adds POUR_MS to a guest's seat time (GUEST_STAY_S, balance.ts) and seats were never the limit.
- DATA / TYPES: furniture.json: counter is now `surface: true` and lost its two painted till boxes (the register is its own piece; height 64 now counts only the bar); new types register (onSurface, `till`), tap_stand (onSurface, `taps`),
  prep_table (surface, `preps`, 2 x 1 cells, facings down/right), pantry (crop colours on the shelves), sink, serving_hatch (`kitchen: true`), all placeIn 'shop', inCatalog, appeal 2 to 6; FurnitureType gained optional taps, till, preps, kitchen.
  Icons reuse existing shapes (box, barrel, table, shelf, tank, sign) in new colour pairs. roomShapes.json: `kitchen` = one cell rectangle per level for square_shop, long, l_shape, plus, wide_hall (square_shop {7,0,3,3} / {7,0,4,4} / {7,0,5,4};
  long {5,0,3,3...}; l_shape {7,2,3,3...} (below the stove, because the start barrel stands above it); plus {12,0,2,3} / {12,0,4,3} / {12,0,6,4}; wide_hall {9,0,3,3...}); each level contains the one before, holds the start stove and no other start item (tested).
  Config: TAP_SLOTS 2, TAP_CAP 12, POUR_MS 800, PREP_BONUS { perTable 1, max 2 }, TAVERN_START_RIDERS (register dx -32, tap_stand dx 0 on the bar's cells), BALANCE_TARGETS.maxGoldShareBestKitchen 0.55, texts TAVERN_BAR_NOTICE (old saves), TAVERN_INTRO_NEW, hint 3, EMPTY_MENU_HELP.
- SHARED: taps.ts (Tap { standUid, slot, drink, mugs }, tapStands, loadRoom, loadTap, unloadTap, returnOrphanTaps, mugsOnTaps, stockFor (mugs minus open orders), tapFor, pourPoint, pourStop, tapCards for the panel); kitchen.ts (kitchenZone(room), rectInZone, edgeAdjacent,
  prepTablesFor, prepBonus); tavern.ts: TavernState.taps, menuStock, menuRows (a drink is a row only while on a tap; its stock = mugs on taps), menuOffers(state, guests) (a drink offers mugs minus open orders, `guests` lets a step pass the orders it knows of so two guests in one step never order the last mug),
  nextOrder, pourOrder (a dish is picked up as before, a drink comes off the first tap that holds it; no mug = { empty: true }, the guest leaves the queue and the order stays open), serveStops (drinks: the pour point behind the bar level with the stand); guests.ts: reserve() and giveBack() do not touch the bag for drinks;
  npcNav.guestZones(items, room) = staff zones + kitchen zone (npcGrid, tavernSeats(items, roomId, kitchenZone) with the zone in the cache key, blocks.reachableSeatKeys); cooking.ts: Cook.bonus, cookYield, startCook fixes the bonus, collectCook gives qty + bonus (ledger 'cook'); bar.ts: registerPoint, barCoinPoint now above the bar's top.
  Ledger reason 'tap' (types.ts; no finds in ledger.ts NO_FIND_REASONS, no gain popups in gains.ts NOT_GAINS). newPlayer.ts: a new game puts the register and the tap stand on the bar (uids 8 and 9) and the 7 root ale on tap 1; the barrel starts idle (no ready brew; the model of firstHourGold is unchanged because the old first visit now only starts a brew);
  addBarFittings for old saves. api.ts: TavernView.taps, loadTap, unloadTap, TavernClientEvent 'pour' and 'tap_empty'.
- SAVE: SAVE_VERSION 24, MIGRATIONS[23] = addBarFittings (taps [], register and tap stand through the ledger 'tavern_gift' on the first free cells along the bar's long side via snapToSurface, else in the bag; a save that has one keeps it; LoadResult.barChanged -> the opening notice TAVERN_BAR_NOTICE,
  plus "the rest is in your bag" when a piece went to the bag). isGameState requires taps. Drink stock in the bag stays in the bag.
- API (client/src/api/tavernApi.ts): serveGuest refuses a drink with no mug on a tap (tap_empty event, nothing queued); the errand 'bar' stage starts a 'pour' task (walkState.task { stage 'pour', until }), runErrand waits POUR_MS, then pourOrder; a tap on the floor during the pour ends the errand (nothing taken); roomsApi.setItems runs returnOrphanTaps next to the brew and cook orphans.
- CLIENT: ui/tapsPanel.ts (panel 'taps'), menuPanel (tap levels, Taps button, "N on tap"), render/pourFx.ts (stream and filling mug from boxes, driven from the frame loop), audio 'pour', render/cellGrid.ts (kitchen tint under the grid), roomPanel (kitchen line), cookingPanel (bonus), game/tavernLife.ts (standTap, events pour / tap_empty / collected with up to three coins flying into the register),
  game/pointerInput.ts (a tap on the register acts like a tap on the bar).
- ECONOMY (tools/simulate-economy.ts section T1): pours per hour 42 / 20 / 39 (new / level 3 / level 8); a full tap (12 mugs) lasts 17 / 37 / 18 minutes, two taps twice that, so the player is not tied to the bar. Dishes per batch of 4: 4 / 5 / 6 with 0 / 1 / 2+ prep tables (x1.25, x1.5); guest gold per hour at the best kitchen 504 / 742 / 1118
  (from 462 / 602 / 962); the guest share of a mixed hour at the best kitchen 51% / 49% / 49% (S3 cap 50%, so a separate cap of 55% for a tavern with two prep tables, tested). TO CONFIRM: the start has no ready brew (a first drink needs no barrel visit); if the owner wants the old extra 7 mugs, give the barrel a ready brew again (tests: tavernTest.legacyStart).
- TESTS (1 069 in all, 83 files): shared/src/taps.test.ts (bar placement, load / unload / refusals / ledger / orphans, menu hiding, over-ordering, pour, empty tap, serve stops, tap cards), kitchen.test.ts (zone data on every shape and level, guests blocked in nav, stool in the zone is no seat, prep bonus adjacent and inside, cap, outside stove, fixed at start, appeal),
  save.test.ts (23 -> 24: pieces on the bar, ledger, bag when full, rotated bar, no second migration), balance.test.ts (T1 section), bar.test.ts, client/src/api/tapsAPI.test.ts (the pour chain with events and timing, empty tap, tap run empty on the way, tap on the floor, load / unload, menu, reload). Older tests that counted start items,
  bag drinks or a ready start brew were updated (tavernTest.withAle now loads 6 mugs on a tap; legacyStart keeps the old barrel).
- CHECKED BY EYE (headless Chromium 420 x 760, a new save and a v23 save with 5 root ale and 4 cider in the bag): both load without console errors; the register and the tap stand stand on the bar next to the stove; the notice for the old save is readable; a tap on the stand opens the Taps panel (Tap 1: Root ale 7 of 12, Tap 2 empty with the drink chips);
  a tap on an order bubble walks the avatar behind the bar to the stand. NOT SEEN: the pour stream itself (the order bubble covers the stand in my frames), the kitchen tint while placing, a real phone, a tap stand in a rotated bar by hand.

## STEP K2a (coder, 15 Nov): ripening rules
- Tier items: materials.ts builds `<drink>_aged` / `<drink>_vintage` from drinks.json with config/ripen.ts RIPEN (value x1.6 / x3, tipMult 1.2 / 1.0 so glowcap stays within the targets), vintage one rank up; DrinkId type includes them, BaseDrinkId and isBaseDrinkId are the brewable ones (a barrel refuses tiers). Taps, menu, ledger, Book (Food tab) work unchanged.
- Casks: furniture flag `casks` on keg_rack, TavernState.casks [{rackUid, slot, drink, mugs, startedAt}], shared/src/casks.ts (fillCask, caskTier exact ms, collectCask at the CURRENT tier, caskViews, returnOrphanCasks), ledger cask_fill / cask_collect, RIPEN_AFTER_MIN by the plain drink rank (common 30 / 180 min), CASK_SLOTS 3. GameAPI getCasks / fillCask / collectCask.
- Taste guests: tavern.ts tasteOffers (TASTE_AGED_CHANCE 0.25; the rng is used only when an aged drink is on a tap). SAVE 26: MIGRATIONS[25] adds casks []. Simulate section K2 prints gold per mug (aged x1.56 to x1.65, vintage x3.0). BALANCE: the S3/T1 tables assume fresh mugs; an all-aged tavern would earn x1.6 on drinks (a barrel-limited, wait-limited choice); origin's 55% guest-share cap was not changed.

## OUTDOORS C11 to C13: fx module, dungeon juice, fishing juice (coder, 16 Nov; look only, no save change, no rule change)
- client/src/fx/ (pure, tested): ease.ts (easings), shake.ts (Shake, seeded hash01, whole-px decaying offset), hitStop.ts (render-side freeze), particles.ts (ParticlePool, cap FX_MAX_PARTICLES, no allocation per spawn), fxSpec.ts (dungeon event -> effect list). Pref reduceEffects (prefs.ts, device pref) turns every effect off; floating numbers and sounds stay.
- C11: spriteStore kinds dungeon, actors, lake and strips: spriteFrames(kind, id, tag, frameW); no PNG = null = code art. C12: dungeon/dungeonFx.ts (particles), floatTexts pop-in, sounds kill, chestOpen, windup, levelUp, stairs, found (rank-pitched).
- C13 (fishing and trees): lakeside/lakeFeel.ts (pure: reelFeedback, nibbleDip, arcPoint, reelTickStep/Pitch, treeFall, swayPx, BobberSet = the two bobber drawings built once), lakeside/lakeFx.ts (leaves, water drops, rank bursts, pre-drawn pixel ring Graphics, the prize fish), tests next to them. lakesideScreen.ts: cast arc and splash, nibbles, bite dunk and "!" pop, thrashing reel, slack line on escape, catch flight and held fish, tree leaf puff, 1 px dip, fall with bounce, 1 px sway. FX_* numbers in shared/src/config/lakeside.ts. New sounds cast, splash, reelTick (pitch 0..1), rustle; hooks.sound(name, { rank, pitch }), hooks.reduceEffects(), hooks.flash(ms) (ultra rare and legendary catch; reuses .screen-flash). FishBar.set takes an optional reelFeedback and toggles .catching, .draining and --tension. fishing.ts untouched.
- Seat and surface heights (ART-REDO R1/R2): the code boxes in shared/data/furniture.json now match the sprites (round_table, table, long_table top 26, bar_stool seat 24, chair seat 18, bed mattress 22; type heights follow). render/furnitureArt.ts seatHeight and seatLiftFor; AvatarSprite.setSeatLift raises a seated avatar by seat height minus SIT_DROP (14), set in seating.ts and guestViews.ts.

## C14 + C15 (outdoors rework: crypt light, lakeside life)
- C14: client/src/dungeon/light.ts (pure: stepRadius, flickerRadius, lightRings, staticLights = wall torches / mine lanterns / exit, dynamicLights = closed chests, golden wider, living Bone King crown, vignetteAlpha, LightPerf frame guard), dungeonLight.ts (Pixi: additive stepped discs, player pool redrawn per frame, other pools when the 120 ms flicker steps, 64x64 stepped vignette sprite on the stage), wired in dungeonView.ts / dungeonScreen.ts. With the layer on, seen blocks tint cool dark blue (night, alpha 0.62) instead of black; unseen stays black. FogMemory untouched. Fallback to the old fog: Reduce effects, or LightPerf (average under LIGHT_MIN_FPS over LIGHT_PERF_FRAMES frames, latches off for the session). Numbers: LIGHT_* in config/dungeon.ts. NOT done: PNG hooks (dungeon tiles / actor strips), no phone profile measured (guard is the safety net).
- C15: lakeLife.ts (pure: decorSpots, bird state machine, butterflyAt, fish shadows + scareFish, leafAt) and lakeLifeView.ts (Pixi, built once, frames by visibility). tree variant = treeVariantOf(i) into drawTree. Decor (reeds, cattail, flower, stone, mushroom, tuft; lily pads in the water) by seed = room id, never on the pier, trees, bushes, door zone, start. Birds perch on the pier and fly off within 80 px, fish shadows dart from a cast, 4 leaves fall from standing trees, 3 butterflies near flowers. Ambient life off with Reduce effects (decor stays). Numbers: LAKE_* in config/lakeside.ts. Water shimmer is still the artist's drawRipples. NOT done: shoreCells / tile strips / pier pieces / PNG hooks / warm tint.

## FP-1 / JU-1 / AU-1 coder side (first ten minutes, tavern juice, tavern sound; 16 Nov)
FP-1: shared/src/firstTen.ts (pure, tested): steps barrel, collect, load, menu, serve, coins (any order; the goal is the first undone step that is not waiting; a brew that is not ready makes collect and load wait, so play is never blocked), texts at readingMs through the toast, skip = off for good, one-time machine tips (barrel, stove, tap). State is device storage (FIRST_TEN_KEY 'pixel-hotel.first-ten'), no save bump, no prefs change; started only in a new game (st.introPending). client/src/ui/firstTenGuide.ts = a small card (class .first-ten, inline placement, top centre; the artist may restyle) with "n/6", the goal and a Skip button. Events are fired in game/tavernLife.ts. FIXLIST suspect 4 (hint order) is not touched: the quest card (HINTS) and this guide run side by side.
JU-1: client/src/render/tavernFx.ts (TavernFx: fx ParticlePool in view.markerLayer, drawn as small squares): pour splash drops while the avatar pours, spark bursts when a coin lands in the register and when a mug is served, steam wisps from every ready stove or barrel (STEAM_EVERY_MS). A served guest shows a smile bubble (the unhappy frown was already there). Reduce effects: nothing spawns; bubbles and sounds stay. TavernFx.update runs in gameLoop; paused while the dungeon is open. Shake is not used (no screen shake in the tavern).
AU-1: sound.ts adds door, arrive, ready, collect, uiOpen, uiClose (all with MIN_GAP_MS) and setAmbience('tavern' | null, crowd 0..1): a synthesised rumble, a murmur that grows with seated guests, and a soft note every 3.5 to 8.5 s; starts on the first tap, follows the sound toggle and volume. Hooks: arrive on a new guest (replaces bell), ready when a stove or barrel finishes (checked every second), collect on collecting, door in useDoor, uiOpen/uiClose on panels.onChange. NOT done: music files, a cheer on a served round, per-room music outside the tavern.

## DG1: the crypt layout (coder, 16 Nov; plan docs/PLAN-SPLICE-DUNGEON.md section 1; changes CLAUDE.md 10; no save change)
Files: shared/src/dungeon/layout.ts (generateCryptLayout: zones, templates, rooms, corridors, loops, nooks, vault, secrets, themes, things, pacing; the ORDER OF DRAWS is at the top of the file), rooms.ts (templates and masks), themes.ts, pacing.ts, layoutCommon.ts (shared helpers), legacyLayout.ts (the old layout, used by the mine and by tests that compare totals), shared/data/dungeonRooms.json, dungeonThemes.json, config/dungeon.ts (DUNGEON_ZONES, CORRIDOR_MAX, LOOPS, PACE_*, ROUTE_LEN_*, DUNGEON_LAYOUT_ATTEMPTS = 300). generate.ts: generateFloor -> layout.ts, generateMine -> legacyLayout. Tests: layout.test.ts (golden hash of seeds 1..20 x floors 1..3; changing the draw order changes it on purpose), generate.test.ts (rooms are checked on floor blocks, masks have holes).
Rules as built: a floor with 4 or more rooms starts from a 2 x 2 square of zones (a loop needs a cycle of neighbours); a child room is placed beside its parent with a gap of 1 to 3 blocks and a straight corridor on a row where both door blocks are floor (20% 2 wide); loops are straight corridors of at most 5 blocks between zone neighbours; a draw that breaks a rule (no loop, route outside 25..70 steps, a template used 3 times, fewer than 3 templates) is drawn again from the same stream (300 attempts; none failed over 12000 floors, the old layout is the last resort). The boss floor's last room is the arena (8 x 8, 4 pillars) and holds the exit, the king and the golden chest. Calm (enemy-free) themes only on floors of 4 or more rooms, one per floor, and their enemy rolls move to other rooms (cap 2 per room): enemy mean per floor is -3% (round 1) and -1% (round 2) of the old layout over 3000 seeds. Props are non-solid (decor kinds are strings; vault_arch, crack, gem_pile, rubble are stubs for the artist); the pacing pass moves enemies toward long enemy-free stretches of the route (best effort: about 3% of floors still have a stretch over 16 because the roll was too low) and puts a prop wherever no beat lies within 4 blocks, so every route point has a beat within 7 (tested). Generation is about 0.6 ms per floor (worst 9 ms of 1200).
simulate:dungeon (1000 runs per row, before -> after): round 1 value/run 97/96/97 -> 93/95/94 (350/500/700 ms), gold per banked run 46/47/45 -> 45/44/45; round 2 value/run 387/283/159/427 (350/500/700/500+iron) -> 393/297/183/422, gold per banked run 166/155/127/167 -> 163/157/135/167, survival 91/65/40/100% -> 93/70/45/100%, minutes per run 2.5/2.4/2.3/2.6 -> 1.9/2.0/1.9/2.0 (shorter routes). Gold and gems per banked run stay within 10%; only value/run of the slow 700 ms bot is 15% higher, because it survives more often. Rare drops per 100 runs are within noise. Next: DG2 (view hooks), then DG3 and DG4 tuning.

## SG2: the economy gate of the general splice rule (coder, 16 Nov; plan docs/PLAN-SPLICE-DUNGEON.md 2.7; no save change)
- shared/src/balance.ts: chains(), spliceSellLoops() run over allRecipes(). New: bestHarvestGemsPerCellMinute(), spliceGemRows(), plantsCapGoldPerHour(stage), cheapestSpliceCycle(depth) (dynamic programming over the recipes, no path walk). Config: SPLICE_GEM_CAP = 2 (config/farm.ts).
- shared/src/balance.test.ts: describe 'SG2 splice gate' = the ten groups of 2.7 (reachability, STRICT sell-back per chain and per step, cell-minutes, seeds 2 in 1 out, gems, packs without splice-only seeds, cycles depth 4, ore/furniture/brew caps, distribution, plants cap). `npm run simulate` has a section SG2 (10 cheapest and 10 dearest results, gem rate, cycles, plants cap).
- Numbers fixed, no test loosened: amber baseValue 40 -> 36 (amberbud_seed: its seed 1 + one harvest 7.5 sold was over the 8 gold of its starter seeds) and heartwood_throne_seed baseValue 90 -> 60 (sold 3 + 9 was over 11). The plants-cap test counts the trader's price net of the seed, limited by the farm's focused harvests per hour at level 8 and by the equal share a mixed hour gives the farm; base value is not the measure (it is only earned inside a dish, and that gold is the tavern's). 600 gold per focused hour, 120 in a mixed hour against 25% of 626 = 156.
- Distribution test (group 9): only categories that have a pool seed are counted (renormalised weights); the pool has no block, ore or style results yet. SG3 fills them: from then every category counts. Group 8 clothing duplicates giving no spare needs the SG3d style/clothing seed rule (not built): not tested yet.
- The 14 non-starter results of the current pool: all chains pass; best splice gems per cell-minute 0.150 (cap 0.375); cheapest loop of depth 4 costs 1270 gold-equivalent.
- CLAUDE.md 9 and 10b and docs/BRIEF.md now carry the SG1 (general rule), SG4 (plants on blocks) and SG2 wording.
- R4 boxes aligned with the new sprites (furniture.json, footprints unchanged): sofa seat 10 -> 16, back 22 -> 38 (height 70); bench seat 10 -> 18 (height 48); desk top 16 -> 28 (height 60, a surface: items on it stand higher); the rug box already fills its footprint. Test in client/src/render/furnitureArt.test.ts.

## SG3bc: crops, dishes, drinks, furniture and clothes seeds (coder, 16 Nov; no save change)
- Data: crops.json +8 (spliceOnly, seedPrice null: beet leek onion / pepper berry brown_cap / sunmelon honey_root), food.json +10 dishes, drinks.json +6 (they are brewable from the new crops; tiers auto), spliceSeeds.json +29 (6 drink seeds, 9 clothes seeds: belt apron braids tabard cloak kilt wayfarer_cloak moonweave top_knot, 14 furniture seeds), furniture/splice.json +14 (art boxes: dy = FRONT edge, height = max(-dy+z+h+d), tested by furnitureArt.test). types.ts unions extended. No clothing.json change (the pieces already existed).
- Per category and rank (non-starter seeds): drink common 3 rare 3 ultra 2 (one short), crop 3/3/3 (spiritbrew counts as crop), furniture 5/7/6, clothing 3/6/4, block 4/5/3. ore, style, material wait for SG3d.
- balance.ts: the gem-line harvest pool skips spliceOnly crops; guestGoldPerHour and poursPerHour average PLAIN_DRINKS/PLAIN_DISHES (no splice-crop input) so the S3/T1 tables stay 373/477/626. Loops over ALL drinks and dishes (brewSellLoops, dishSellLoops) still count the new ones.
- Ranked values changed to pass the STRICT sell-back: pepper 28, brown cap 24 (rare crops). top_knot and wayfarer_cloak seeds have 0 slack (13 of 13): SG3d reshuffles chains, re-run balance.test.ts.
- GOLDEN in spliceRule.test.ts repinned for the new pool; repin again after SG3d, then it is frozen.

## ST1 + R9 heights + hats (coder, 17 Nov; SAVE_VERSION 31 -> 32)
- Stacked blocks: Room.blocks is Record<"c,r", BlockCell[]> (bottom first), BLOCK_STACK_MAX 3 and BLOCK_STACK_RISE_PX 14 in config/blocks.ts. shared/src/blocks.ts: stackPush/stackPop/stackFull, placeBlock pushes, hitBlock hits and breaks the TOP only, blocksOverlapping lists every level (upgrade and Inn door clear return the whole stack). room.ts: blockStack, blockInCell = the TOP block, blockList gives {c, r, block, level}. New refusals 'stack_full' and 'stacked' (plant needs height 1). Migration 31 -> 32 wraps each block in an array (idempotent). Tests: shared/src/stackedBlocks.test.ts (+ fast-check), save.test.ts, blocksAPI.test.ts.
- Client stub: blockViews draws one view per level, each BLOCK_STACK_RISE_PX higher; punch shakes the top. NOT done (ST2): tapping a block with a block selected still PUNCHES (INPUT rule), so no stacking by tap yet; stack-aware hit testing, fade, ghost layer.
- R9 heights: register 34, lamp 28 (boxes rebuilt, footprints unchanged), menu_board z14-44 already matched; test in furnitureArt.test.ts.
- Hats: they DO render (wool cap code hat, straw hat PNG, seen in a browser). Fixes: (1) seen from behind a hat that hides 'front' dropped hair_front, which is the whole back hair there = bald head: now kept when facing up (avatarRig.ts); (2) the Avatar panel re-reads the owned clothes each time it opens (new hats stayed locked silhouettes). The Hat tab exists in the Avatar panel (not in character creation: no hat is owned at the start).

## FS1: free small decor on surfaces (coder, 17 Nov; no save change)
- FurnitureType.freeOnSurface (optional) on 13 onSurface pieces; register and tap_stand keep the cell rules. snapToSurface(..., types, snap): free pieces take any point on the top (snapCoord 4 px, whole px with Shift), clamped so the footprint stays inside the surface top; no overlap between free pieces; refused (null) only where a structural rider (register, tap stand) is. planGhost feeds the raw pointer (not the cell) for free types; moveItem keeps a free rider at its offset from the surface centre (turned with it), clamped inside the new top, not cell-snapped; pick up still returns riders. x,y stay the anchor, so no new field and no SAVE bump (old saves have lamps on cell spots, which are valid free spots).
- Draw order and lift already came from onItemUid (itemDepthKey sub order, surfaceHeight of the surface), so render/placer needed no code. Tests: furniture.test.ts (free decor group incl. fast-check), placing.test.ts.

## FIX-R2 (17 Nov, coder): TESTER RUN 2 fixes
- Farm: soil and plants render (e2e/farm.spec.ts); the tester planted through __ph.api, which bypasses the client room refresh, and the camera framed the avatar at the door.
- crops.json growMinutes now equals SEED_GROW_MS[rank] (2 / 20 / 180 min); only the legacy 15->16 migration reads it (save.test updated). Test in farm.test.ts.
- New game: createPlayer adds START_CROPS (turnip 2, potato 1) via ledger reason start, after createNewPlayer (so shared tests keep the old bag). Gold simulation does not model the bag; one extra brew is about 60 gold once.
- firstTenToastDue (shared/src/firstTen.ts): the done-toast only fires for the step on the card.
- Build mode (B) now shows the grid and the kitchen tint (late.syncGrid); the Settings grid toggle still hides both.
- Counter: top art box z36+h4, height 72; surfaceHeight 40 moves register, taps, mug and the pour bar with it (they derive from it, no SPOUT change needed).

## CAT HOOK + SG5 splice preview (coder, 17 Nov; no save change)
- CAT HOOK: client/src/render/catView.ts `createCatView()` -> { container, update(brain: PetBrain, nowMs), y, destroy }. Strips (artist draws, animator animates): client/src/assets/sprites/actors/cat_walk.png (4 frames), cat_sit.png (2), cat_sleep.png (2); a horizontal row of 32x32 frames, drawn FACING RIGHT (left = mirrored by code), feet at the bottom middle. Timing const CAT_STRIPS (walk 140 ms, sit 900, sleep 1400 per frame); 'follow' uses the walk strip. Missing strip = code-box cat. Purr heart = code heart while nowMs < brain.purrUntilMs. NOT wired into the game loop yet: nothing calls stepPet/createCatView in client/src/game (the cat is still not on screen); wiring = a later coder task (stepPet each frame, depth list by `y`).
- SG5: GameAPI.previewSplice(c, r, seed) -> SplicePreview (shared/src/splice.ts). shared/src/spliceAsk.ts: spliceNeedsAsk (new mix, or any rare+ ingredient/result, asks; a known common mix splices at once), spliceDialogText (result hidden unless found). Dialog client/src/game/spliceDialog.ts (on ui/confirmBuy). CSS classes for the artist: splice-extra, splice-row, splice-slot, splice-sign, splice-unknown, splice-rank. Retry after walking closer does not ask twice. Book Splice tab (cards per result seed) = SG6, not done.

## ST2 stack look + SG6 Book Splice tab (coder, 17 Nov; no save change)
- ST2 input decision: with a block selected, a TAP on a block cell with room on top stacks (shared/src/blockTap.ts blockTapAction: not for seeds, plants, stack_full or an avatar standing there = it punches then); a HOLD (300 ms) on a stack cell is not a hold-punch (holdTargetAt skips it) so it falls through to the place line; with nothing selected a tap or hold punches the top. Ghost: showGhost level = stack size, drawn one BLOCK_STACK_RISE_PX per level higher. Look: blockViews shadeOfLevel tints layers under the top (0xdd, 0xbb, floor 0x99); the top block stays full colour. Not done: fade of a stack over an avatar behind it, layer-by-layer punch fx beyond the shake of the top.
- SG6: bookEntries('splice') = SPLICE_RECIPES (kind 'recipe', key = pairKey, found via Player.splicesFound) then poolResultSeeds() minus special results (kind 'spliceSeed', key 'splice:<seedId>', found when Player.seen has the seed). bookPanel draws spliceSeed cards with card() plus the book-recipe class. bookRewards keep their claimed state in Player.bookRewards, so they never un-claim.

## ST3 walkable heights (coder, 17 Nov; no save change)
- Level of a cell = block stack size (0..BLOCK_STACK_MAX), derived from Room.blocks (navHeights.ts cellLevel / levelAtPoint). NavGrid.level? (row-major) makes nav.ts step-aware: canStep = level difference <= NAV_STEP_MAX (1, config/blocks.ts), diagonals need both side cells steppable, lineOfSight stays on ONE level (a stair is walked cell by cell, never smoothed across). The start cell may drop down any height (findPath dropFrom) so an avatar on a stack whose neighbours were broken is never stuck.
- The PLAYER grid (roomsApi.buildGrid) = buildWalkGrid: furniture, fixed things and PLANTS block, blocks do not (they are levels). GUESTS (tavernApi.tavernGrid, npcGrid, cat grid, placement refusals door/counter/seat_blocked via roomBlockers) still treat blocks as walls: guests never leave level 0; refusals stay on the safe side. A free but unreachable goal (a lone 2-stack from the floor) gives no path, as for any unreachable free cell.
- Client: gameLoop eases sprite.liftPx toward liftPxOfLevel(level) (LEVEL_LIFT_TAU_MS 70, easeLift), AvatarSprite.update draws at y - liftPx; on a stack the avatar depth key is the cell bottom + 1 (in front of its own blocks). Seated avatars use level 0. Not done: the dungeon/mine keep their own flat grid; no fade/occlusion; sounds/animation for the step; the avatar standing on a block can still be walked off only by stairs (or the one free drop from the start cell).

## OA-10: wall items free in x and y (coder, 17 Nov; no save change)
Item.y of a wall item is the sprite bottom inside the band (band top + min(height,64) .. foot); old items sit at the foot and stay valid, so no SAVE bump. shared/src/furniture.ts: wallItemRect, snapToWallSpot, canPlace (rect inside one band, no overlap with other wall items or an Inn doorway). planGhost: the ghost centre is the sprite middle (footprintCenter knows it). Ghost outline = wallItemRect. Rooms have no side walls (16 px border only): not built.

## OA-11 r2 run HUD (ui, 17 Nov)
client/src/ui/runBar.ts + runHud.css: bottom pill = bag pill (used/12, drawer with 12 slots + lunch hint on tap), run gold, gems, potion (Q), food (E), Leave (mine) / Abandon (crypt, needs onAbandon). Buttons 44 px; key hints hidden on touch (hover: none). Info panel in a run hides tavern name and wallet via :has(.hp-bar:not([hidden])). Checked 420x760 and 1000x700 screenshots; the open drawer was not captured.

## TUT-2 part 3: daily quests, events, achievements (coder, 17 Nov; SAVE 33)
- Rules: shared/src/questBoard.ts (pure; the date comes in as DayInfo from dayInfo(nowMs, tzOffsetMin)); data shared/data/quests.json (daily pool with area and minLevel, events as MM-DD ranges that may wrap New Year, achievements). GameState.quests = { claimed: string[] } only; progress = ledger entries with the quest reasons since the day / event start / ever (measure made = entries that put something in the bag, so a brew or cook counts when collected). Claim = applyChange reason quest, gold only. Dated daily claims of other days are dropped on the next claim.
- Daily pick: seeded hash shuffle of the pool by date, 3 from different areas, never the last two days (chained in 30-day blocks so it stays pure). Old hint quests (HINTS) stay on the first-run card (they pay gems as before) and show as first_* achievements, done when hintsDone passes them, never claimable (no save loss, nothing paid twice). Migration 32 adds quests.claimed.
- GameAPI getQuestBoard(tz) / claimQuest(id, tz); UI ui/questPanel.ts + ui/quests.css, panel name quests; the Quest button opens it and glows while a row is ready (craftPanels polls every 5 s), hidden while the tutorial runs. Event twist texts are data only (decor and guest changes belong to T-FUN-4).
- Hooks: PourFx.syncTapStates (tap_stand_dry / wet frames 32x48 per slot, wet tinted with the drink colour), PlantViews ripe sparkle (sprites/plants/ripe_sparkle.png, 2 frames, 450 ms; parseSpritePath accepts one strip file in plants), DungeonInput abandon (crypt only, like a defeat) wired to the run bar Abandon button, guideWorld pointers (Worlds button outside the tavern, ripe plant on the farm, the water at the lakeside).

## KITCHEN-WALL, CEL 3, TRADER OUT, MG-1/MG-2, TAP FORGIVENESS, tutorial from 0 (coder, 18 Nov; SAVE 37 and 38)
- KITCHEN INTO THE TAVERN (SAVE 37): shared/src/kitchenWall.ts (kitchenWall(room): inside = the roomShapes.json kitchen zone, walls = a one-cell ring on the floor around it, one doorway cell: south middle, then other south cells, west, east, north; needs floor on both sides). farmLayout.fixedBlockers / noPlaceRects return the ring (walking, placing and blocks refuse it), npcNav.guestZones adds the doorway, render/roomView.ts draws plank cells (box art: the artist may replace them). Removed: Room kind 'kitchen', shape kitchen_room, Player.kitchenRoomId, doors tavern_to_kitchen / kitchen_to_tavern, START_KITCHEN_ROOM_ID, KITCHEN_START_ITEMS, the guide step 'kitchen', GuideWorld.inKitchen. Data moved so the ring never covers other things: roomShapes.json shopStart (stove and barrel now INSIDE the zone on every shape; counters of long 112 -> 80, l_shape 176 -> 144, plus 336 -> 304, wide_hall 240 -> 208), long's kitchen zone x 5 -> 8 (L1..L3), innDoors.json: long tavern_to_cellar col 5 (all levels), square_shop L2 tavern_to_cellar col 13 (test kitchenWall.test.ts checks every shape and level: ring on floor, off the door zone and Inn doors, one doorway, inside reachable from the main door, start items outside the ring). Migration 36 -> 37 = cellarRooms.dissolveKitchenRoom (kitchen room items into the tavern inside via nearestValidPlacement, rider items come along, what stood on the ring goes to the nearest free cell or the bag, blocks on the ring go back to the bag (ledger block_place), the player in the kitchen room is moved to the tavern; 35 -> 36 now only builds the cellar for owned racks). Door hint: innDoorHint(room) names this room's destinations only (RUN 6 bug 2). Phone overview fit ends left of --side-col (cameraSetup.usableWidth, RUN 6 bug 6). Pour: Serve closes the bar panel at pour_ready. Worlds badge hidden in the tavern and cellar (placeLife.updateBadge). e2e: the tester's run6kc*.spec.ts test the removed kitchen room and must be rewritten by the tester; hints/run2..run5 find the stove in ph.st.items (any room) and need no change (not run here).
- CEL 3 (owner OK): racks per cellar level 2 / 3 / 3 (was 2 / 4 / 6). Old model share at level 8 best kitchen with 6 racks 58.9%, 5 racks 57.7%, 4 racks 56.3%, 3 racks 54.8% (cap 55%): 3 passed. it.fails removed.
- TRADER REMOVED (owner 18 Nov): deleted shared/src/trader.ts (+test), client/src/api/traderApi.ts (+test), client/src/ui/sellTab.ts (+test), GameAPI getSellRows / sell / sellSpare, packs.sellSpare / spareValue, config SELL_RATE(S), SELL_CONFIRM_QTY, SELL_HINT_STACKS, SPARE_SELL, BALANCE_TARGETS.maxSellShare, quest d_sell, the bag sell hint, the Sell tab and the spare Sell button. balance.ts lost the trader loops (ingredientsSellGold, dish / brew / block / pack / splice sell-back, plantsCapGoldPerHour, surplus gold, traderByActivity); the splice gates that do not sell (chains, cell-minutes, gems, cycles, distribution) stay. GoldSourceId = guests | dungeon. New bounds: minGoldShare 0.15, maxGoldShare 0.85, maxGoldShareBestKitchen 0.85 (CEL_GUEST_SHARE_MAX follows it). simulate: mixed hour 243 / 275 / 375 (new / level 3 / level 8), guests 76% / 77% / 77%, dungeon 24% / 23% / 23%; best kitchen guests 77% / 80% / 79%; level 8 with a full cellar of reserve 82.3%. First 30 min 217 gold, first hour 462 gold (unchanged). No gold number was changed. TODO (later, not built): player trading for spares, seeds, fish, crops and ore.
- MG-1 (owner delegated every section 8 decision to the plan's proposals): shared/src/stats.ts (StatId, effective(base, stat, bonuses): ...Pct scales, others add; mergeBonuses), shared/src/skills.ts, shared/data/skills.json (32 nodes: tavern, dungeon, fishing, mining, tiers 1..4, costs T1 1 each, T2 [1,2] or [2], T3 [2,2] or [2], T4 [2,3] or [3]; node effects and caps are the plan's 4.3 numbers), config SKILL_FIRST_LEVEL 2, SKILL_BOOK_MAX 4, SKILL_RESPEC_FREE 3, SKILL_RESPEC_GOLD 100, SKILL_TIER_STEP 2. Player.skills? (optional, SAVE 38 needs no data change: unspent points are derived). GameAPI: getSkills / buySkill / respecSkills (SkillsView: earned, spent, free, respec info, nodes with rank, nextCost, problem 'unknown' | 'maxed' | 'requires' | 'tier' | 'points'). Ledger reason 'respec'. No rule reads a bonus yet (MG-7). MG-2 level cap 12: levels.json maxLevel 12, total xp 620 / 830 / 1090 / 1400 for levels 9..12 (the plan listed "450, 620, 830, 1090"; 450 is level 8 already, so I added 1400 for level 12: ASK THE OWNER). Points at cap: 11 from levels + 4 Book = 15.
- TAP FORGIVENESS: shared/src/tapPick.ts (pickTap, atLeast, tapTolerance, tapMinSize; config TAP_TOLERANCE_PX touch 28 / mouse 20, TAP_MIN_SIZE_PX touch 44 / mouse 28), client/src/game/tapForgive.ts (candidates: furniture with a use by drawn sprite bounds, guests by body box), pointerInput.useHit (exact hit first, then the nearest near-miss, else walk), dungeon chests and rocks get the same slack in world px (enemies and gem piles were already generous), plain toasts are pointer-events none, guest markers above a head are inside the guest tolerance. NOT covered (exact as before): doors, plants, trees, the water, blocks, build mode.
- TUTORIAL: guide.json starts with zoom (Pinch two fingers / Scroll the wheel), walk, holdwalk; counter = steps done out of N from 0 (firstTenProgress), only up; events zoom (cameraControl onZoomGesture), holdwalk (onHoldWalkConfirmed after 300 ms), walk (avatar walked). 'Stand still to emote' says 'Stand up to emote' while sitting or lying. Device storage only: no save field.

## KITCHEN-ANNEX, fixed tavern shape, round table retired, farm art (coder, 18 Nov; SAVE 39)
- Geometry: roomShapes.json `kitchen` = per shape and level one rect (cells) OUTSIDE the main floor, added by room.ts (levelRects, annexRectOf, roomAnnex). kitchenWall.ts: top row = partition (walls + 2-cell door + doorOut cells kept free), the rest inside; upgradeRoom moves the annex contents down (cellarRooms.shiftAnnexContents, annexShift). Floor of annex cells is always KITCHEN_FLOOR_STYLE ('kitchen_tiles', config/world.ts; floorStyleAt, paint skips it).
- Migration 38 -> 39 (save.ts): moveKitchenToAnnex (old zones in LEGACY_KITCHEN_ZONES) then retireRoundTables (retireRoundTable.ts). Tests: kitchenAnnexMigration.test.ts, kitchenWallArt.test.ts.
- Render: kitchenWallArt.ts draws the partition (timber cells) and the doorway from sprites/doors/door_kitchen.png (code frame as fallback).
- Cellar door: roomFlow.useDoor -> offerCellar (level too low = toast; else confirmBuy 300 gold, then api.buildCellar; the player steps through again).
- NewPlayerChoice.shopShape is ignored (configForChoice); tests that need other shapes build createNewPlayer({...config, shopShape}). Start table = 'table' 2x1 at the old round table anchor, stools left/right in its row, front below its right cell (roomShapes shopStart key `table`).
- Furniture: placeIn 'farm' (PlaceIn type, canPlace, catalog WHERE), category farm_furniture: scarecrow (rare), straw_bale, farm_barrel. Sprite file for the artist's hay_bale is furniture/straw_bale.png because hay_bale is a block id (spriteAssets test: ids never meet).

## OPEN-KITCHEN (coder, 18 Nov; SAVE 40)
- Rules: roomShapes.json `kitchen` = per shape and level the annex rect in cells, hung under the main floor at x 0, touching other floor only along its top edge, never wider than door.x - 2 cells (a one-cell gap keeps the door's border and the door zone clear; kitchenAnnex.test.ts checks it). Areas: square_shop 35 / 54 / 66 cells (old 20 / 30 / 35), long 28 / 40 / 48, l_shape 40 / 60 / 66, plus 35 / 40 / 45 (5 wide: the central rect touches a wider annex), wide_hall 40 / 60 / 72. The annex is open: kitchen.ts kitchenZone(room) = roomAnnex(room) (the whole annex); no walls, no doorway, no no-place cells (farmLayout.noPlaceRects and shared/src/kitchenWall.ts are deleted; fixedBlockers is lakeside only). Guests still never enter (npcNav.guestZones adds the zone, tavernSeats gets it).
- Start layout (roomShapes.json shopStart, config TAVERN_START_ITEMS = the square tavern's): with A = the annex's top row, counter (80, (A-2)*32) facing down (register -32, tap stand 0 on it), table (192, (A-1)*32), stools 144 / 240 on its row and (208, A*32) in front, barrel (48, (A+2)*32), stove (144, (A+2)*32) = row A+1 inside the annex (long: stove 112, barrel 16, cluster one row up so the front stool clears the door zone). Everything stands in cols 1-8 above the annex; the camera needs no change: the avatar enters at the door (cols 8-9) right beside the cluster. config SHOP_START_ITEMS counter y 96 stays only as the migration 3 fallback. Test: kitchenAnnex.test.ts (placeable, inside, close, bar spot reachable, 9 x 7 frame). Old rules tests that hardcode the old spots use tavernTest.legacyStart (it moves the cluster back).
- Migration 39 -> 40: cellarRooms.growKitchenAnnex (roomAtLevel for every tavern; pieces off the floor go to the nearest free cell or the bag). dissolveKitchenRoom lost its wall-ring step (the ring is gone). Tests in kitchenAnnexMigration.test.ts.
- Render: roomView.ts draws no kitchen pieces; innDoors.ts no longer maps 'kitchen' door ids; sprites door_kitchen.png and kitchen_wall.png are deleted; tools/gen-door-art.mjs no longer makes door_kitchen.
- Open: roomPanel.ts text (ui) says 'annex behind the partition wall'; e2e run6kc2/run7 specs use the old doorway coordinates; not seen in a browser.

## MG-7 skill stats and the Skills panel (18 Nov)
- shared/src/skillRules.ts: one pure helper per stat (trayMaxOf, guestMaxOf, pourRangeOf, stoveBatchMaxOf, tapCapOf, caskSlotsOf, roomSpeedOf, runSpeedOf, potionHealOf, enemyWindupOf, pickCooldownOf, oreQtyOf, rockGemChanceOf, runBagSlotsOf) on top of stats.ts effective(); bonusesOf(player) = skillStats. No bonus = the config number exactly (tests). UNHOOKED_STATS lists what no rule reads yet (chestGlintBlocks, lightPlus, glintBlocks, hazardDmgPct, baitSavePct, deepCast, keepBaitOnLoss, bagSlotsPlus); the panel marks those nodes "Not active yet".
- Read in: tavern.ts nextOrder (tray), guests.ts (guest cap + away orders by seatsPlus), pour.ts pourGrade(ms, bonuses), cooking.ts startCook / maxBatchWith(max), taps.ts loadRoom / tapCards(cap), casks.ts fillCask / caskViews (a cask above the slots after a respec stays visible); dungeon: run.ts newRun/newMineRun take `skills` (a snapshot in RunPlayer.skill, bagSlots, lastStandUsed), bank.ts passes bonusesOf, step.ts reads speed, potion, windup (Parry = longer wind-up), Last stand, pick cooldown, double strike (rng only used with the stat), ore (share of base + chance of 1 more), gem chance, run bag limit; fishing.ts newFishSession(rng, gear, skill) (box, bite wait, rank odds, strikeBonusMs, drainScale). Client: st.skills (refreshed with the player in hotbarBag), walkApi and gameLoop use roomSpeedOf, tapsPanel/caskPanel/cookingPanel/runBar take the caps.
- Panel: ui/skillsPanel.ts (tabs per branch, tier headings with the lock, card = pips + now/next + reason, Learn(cost) asks first via confirmBuy, Respec in the strip with its cost; skillsText.ts is the pure text, tested). SkillsView got branchSpent + tierStep. Button: More grid, icon level (placeholder until MG-15).
- Balance: balance.ts and simulate do not read skills (a skilled player earns more through bigger batches / taps / trays, never directly); a max tavern branch is worth a few percent of guest throughput at most. Ask the owner if skills should enter BALANCE_TARGETS.
- Seat note: seatsPlus raises GUEST_MAX and AWAY_ORDERS_MAX, but guests still need a real seat, so it only matters in a tavern with 8 or more seats.

## SK-3..5 skill hooks (coder, 20 Nov)
- Every hooked stat has ONE helper in shared/src/skillRules.ts (rank 0 / no bonus = the config number exactly; test per helper in skillRules345.test.ts), and rules read it only through that file. HOOKED_STATS lists them; a node is live in skills.json exactly when all its effects are hooked (skills.test).
- Where: tavern guests.ts (patience of TABLE guests only, bar guests keep BAR_PATIENCE_MS so the speed tip stays right; guestIntervalScaled never faster than half; offline look-back; taste), pour.ts pourFill(ms, b), gems.ts (gem tip chance, harvest chance, quest +1 gem), appeal.ts tavernAppeal(room, items, attached, b) (appealPlus + decorTypeCapPlus, still capped 100); kitchen cooking.ts cookMs(food, b) / startCook(.., rng), brewing.ts brewMs(drink, b) / startBrew(.., rng) / collectBrew (+mugs), casks.ts ripenMinutes/caskTier/nextTierInMs(.., b), kitchen.ts prepBonus(.., b) (prepAnywhere = whole tavern); farm farm.ts (grow, seed back, bountiful +1 chance, plant cap farm only, reach, hit cooldown), splice.ts spliceGrowMs(a, b, skills) (spliceMsPct shortens only the +60 s extra, as the panel text says), blocks.ts inReach/approachSpot(.., reach) + BlockContext.reach; client holdControl setBlockHitCooldown (set from hotbarBag when skills change); home woodcut.ts isStump/regrowInMs/growTrees(.., regrowMs), chop cooldown, walkSpeedIn(base, roomKind, b) (outdoors = farm + lakeside), dungeon/bank.ts packLunch lunchBoxMaxOf, ui/lunchPicker max; fishing bankCatch double hook (+1 fish, rng only with the skill); mine mineStep.ts blast (every Nth swing also breaks stone/dirt in the 3 x 3, no drops) + caveTellMsOf; dungeon run.ts combatStats maxHpScaled (flat then %), attackCooldownOf, step.ts damageTakenOf, heavyHitOf (RunPlayer.hitCount), foodHealOf.
- NOT hooked (stay Soon, need a mechanic or a save field): secondOrderPct, autoCarryPerfect, twinBarrel, seedLore, areaHarvest, harvestBait, castReachPlus, baitSavePct, keepBaitOnLoss, deepCast, deepStart (needs the deepest mine depth in the save), catVisitPct (cat not drawn), bagSlotsPlus (the bag has no hard slot cap), bookOutlines, homebodyStars, giftChancePct, autoLoadTap.

## SK-1 + SK-2 skill tree v2, xp from every loop, level cap 30 (coder, 19 Nov; SAVE 43)
- Data: shared/data/skills.json v2 { version, branches[7] (id, name, icon, angle), nodes[92] } one node per line; pos from tools/layout-skilltree.mjs (radial: ring x 3 units, siblings 1.6 units apart on the arc, bridges halfway between their branches on ring 3; a rerun OVERWRITES hand tweaks). Hub id hearth (kind hub, owned by all, maxRank 0).
- Rules (shared/src/skills.ts): loadTree mirrors links, treeProblems(nodes) = data check (test expects []), validBuild(ranks, level) (reachable from the hub through owned nodes, ring gates on the LOWER rings of the branch, level gates, one per choice group; live is NOT checked so a node that goes back to soon stays owned), skillProblem order unknown > maxed > soon > unlinked > choice > level > ring > points, unlearnProblem (one rank, only if the build stays valid), unlearnSkill(state, id, at, undo), respecSkills (freeReset first, then SKILL_RESPEC_FREE, then SKILL_RESPEC_GOLD_PER_LEVEL x level), cheapestPath(ranks, id) (Dijkstra on first-rank costs, skips taken choice groups, no gate check), migrateSkillsV2 (save 42 -> 43), achievementsClaimed(state) (quests.claimed ids ach:*). Bridges and the hub have no ring gate; branchSpent excludes bridges.
- live: a node is live only when every stat it gives is in skillRules.ts HOOKED_STATS (skills.test checks; the 28 old hooked nodes are live, the 4 old unhooked ones (deep_pockets, bait_saver, deep_cast, calm_hands) and every new node are live:false = Soon, not buyable). SK-3..5 add the helper, then add the stat to HOOKED_STATS and flip live. stats.ts STAT_IDS lists every stat; skills.test ALLOWED_STATS gives each a non-gold reason (a new stat must be added there).
- API: GameAPI.unlearnSkill(id). LocalGameAPI.skillUndo (session only): getSkills resets it (= the panel opened), buySkill pushes, unlearn of an id in it is free. skillsView(p, { achieved, undo }) gives per node kind, ring, links, choice, gate, between, live, ringGate, ringSpent, problem, unlearn, unlearnCost, undo; view.freeReset, level, branches. The old card panel (ui/skillsPanel.ts) now shows 7 tabs, ring headings, bridges in both neighbour tabs, Soon, Undo/Unlearn; SK-6 replaces it with the tree canvas.
- XP (shared/data/xp.json, shared/src/xp.ts xpFor + grantXp(state, event, at)): guests.ts deliverOrder (order, perfect flag of the tray mug), brewing.ts collectBrew, cooking.ts collectCook (per dish of the yield), farm.ts hitPlant (harvest by seedRank, splice_first when the result seed was never seen), fishing.ts bankCatch (by rank), woodcut.ts chop (felled), questBoard.ts claimQuest (quests and achievements), ledger.ts applyChange (2 per NEW seen id; reasons start and debug give none), dungeon: step.ts gainRunXp (kills, the choose_exit leave/deeper = floor_exit or mine_exit; a mine Leave from anywhere gives none), mineStep.ts swing via DigHooks.gainXp (1 per ore of a common block, 10 for a rare block, filler 0). Run xp is banked by finishRun as before. Test helper shared/src/xpTest.ts eventXp(before, after) = xp minus the Book-entry xp.
- Levels: levels.json maxLevel 30 (1..12 unchanged). levels.ts maxHpAt / attackBonusAt stop the full gains at LEVEL_STATS_FULL_UNTIL 12 (then HP_PER_LEVEL_LATE 1 hp, no attack): 81 hp at 30.
- Balance: shared/src/balanceXp.ts (xpBySource per XpStage new / level12 / level20 on the balance.ts activity model + XP_ASSUME, mixedXpPerHour, biggestXpShare, focusedCommonFarmXp, xpRateAt, hoursToLevel). balance.test XP gates: no source over BALANCE_TARGETS.maxSourceShare (40%), focused 2-minute farming <= 1.5x mixed, level 2 <= 15 min, level 12 <= 12 h, level 30 in 50..90 h. npm run simulate prints table XP. Measured 19 Nov: mixed xp/h 206 (new) / 286 (12) / 291 (20+), biggest share 29% tavern / 33% farm / 32% farm; hours to level 3: 0.2, 12: 5.4, 20: 19.5, 30: 65.2 (plan: 0.4 / 8.3 / 25 / 67).
## UIR Lantern Dark (ui, 18 Nov)
- UIR-6..12 (ui): rows (.catalog-row, .menu-row, .recipe-card, .tap-row, .cask-card, .room-card, .quest-row) are flat 44 px lines with a divider in .panel-frame.ui-panel; catalog tiles have no Buy chip (price in candle text); .float-bar (place bar, item menu) is a dark pill; found Book cards are cream pages (tokens re-pointed inside .book-card); charmaker-panel, newgame-frame, run-drawer, fish-bar join the dark scope list; title board is .ui-panel; run bar is .ui-hud + a dark pill. Tabs: .panel-tabs .tab-btn are clip-path lantern tabs, open tab shows its label also on a phone. .frame, --frame-img2 and the Sell CSS (.sell-*, .pack-sell) are deleted; .sell-gain is now .pack-cost. Skills button icon is UI icon skills; sideButtons.setSkillsDot(on) exists, game/ must call it with pointsFree(p) > 0.
- client/src/ui/lantern.css holds the whole skin and is imported by ui/layout.ts (after ui.css and skin.css). Tokens --ui-* are in skin.css; classes are .ui-panel (dark panel) and .ui-hud (frameless text), because .panel is the panelShell placement class.
- Dark scope = `:is(.panel-frame, .confirm-panel, .paint-bar, .emote-menu).ui-panel`. Inside it the ui.css tokens are RE-POINTED (--text cream, --parch night, --slot-bg ink, --wood slate #4a5578 for plate backgrounds, --rank-common light slate), so all old inner pieces (.btn, .inset, .slot, .plate, cards) turn dark with no per-panel edits. Text that used --wood as colour is listed in one rule (light slate). A new panel: use panelShell and it is dark; add a new inner colour use of --wood as TEXT to that list.
- Parchment survives only as the confirm receipt (.slip) and chat bubbles. Not done: flat rows instead of cards (bar panel, catalog tiles), Book entry page, character maker and title (UIR-10), removing old .frame iron CSS (UIR-11), run bar and fish bar still .frame.

## MG-3 the dig mine (coder, 18 Nov)
- Rules: shared/src/dungeon/mineGen.ts generateDigMine(seed, depth) -> DigPlan {map, enemies, dig: DigState, route, pockets}; mineBlocks.ts (data shared/data/mineBlocks.json: hits, drop, filler / hard / rare / unbreakable, minDepth, weight + weightPerDepth, placeholder colours); mineStep.ts (digInput, digWalkTarget, digAfterWalk, digHazardTick, glintingCells, glintingChests), called from step.ts. A dig run is a DungeonRun with place 'mine', run.dig (kinds row-major, hits, hazards, rare, rev), maxFloors DIG_DEPTH_MAX, lanternEndsAt null. Digging makes a NEW map object (blocks copied, one cell floor) so dungeonNavGrid's cache rebuilds; the old run is untouched.
- Generation: bedrock border, dirt/clay band (DIG_DIRT_BAND), 4-7 rectangle pockets (cut corners) from the top spawn to the bottom exit (exit >= DIG_EXIT_MIN_DIST steps away), 28 + 3 * depth ore veins (random walks, kinds by weight at the depth), the cheapest dig route (Dijkstra, hard blocks cost +100) with hard blocks on it turned to stone (so bare hands always get through, hits <= DIG_ROUTE_HITS_MAX 160), rare blocks (0-2, from depth 2: crystal; from depth 3 also gold vein and diamond) at least 6 blocks off the route and 5 from the spawn, 0-2 slimes/bats and 0-2 cave-in tiles per pocket (not the spawn pocket, not within 5 blocks of the spawn). Plan said cellular automaton caves: pockets are rectangles instead (simple, counted exactly). Golden seed 1234 depth 1 pinned in mineGen.test.ts.
- Dig: click_dig {c, r} walks to the nearest open neighbour, one swing per tap at pickCooldownOf(skill), hits per swing from the pickaxe (steel = 2) and Double strike. Mithril needs minesMithril (event dig_too_hard). Drops: ore qty 1-2 (oreQtyOf = Prospector), a gem roll (gem material chance + gemDrop 'rock' at the block's gemRank, same ranks as the old rocks); stone, dirt, clay drop their block with DIG_FILLER_DROP_CHANCE (0.15) and are simply not picked up when the bag is full (they never push ore out; ore that does not fit is left behind as before).
- Cave-in tile: armed (a faint seam) -> stepping on it starts DIG_CAVEIN_TELL_MS (700) of cracking (event cave_crack, the tile flashes) -> fallen; DIG_CAVEIN_DAMAGE (4, hazardDamageOf: Careful step, never below 1) only if the player still stands on it; Last stand applies. lastHitBy 'cave-in'.
- Skill hooks now live: Lantern lightPlus -> digLightPxOf (fog radius, DIG_LIGHT_BLOCKS 7 + n), Ore sense glintBlocks -> glintBlocksOf (rare blocks glint within DIG_GLINT_BLOCKS 3 + n blocks, even in the dark), Careful step hazardDmgPct, Treasure sense chestGlintBlocks -> glintingChests (crypt chests show through the dark within n blocks), Strong arm/Double strike/Prospector/Gem eye/Pack mule as before. UNHOOKED_STATS = baitSavePct, deepCast, keepBaitOnLoss, bagSlotsPlus. The client light layer's player pool is NOT widened by lightPlus (only the fog radius).
- Materials: coal (common 4), gold_nugget (rare 24), diamond (ultra_rare 60) added to materials.json + BaseMaterialId; crystal reused ("Crystal"). No selling, so no SELL_RATES; owner may retune baseValue. Book: listed as 'Mine' sources.
- Save: DungeonRun.dig is optional and JSON-safe, so a run saved mid-way keeps it and an old run has none: SAVE_VERSION stays 39, no migration.
- Client: dungeon/digArt.ts (DigLayer: one Graphics per row, only dirty rows redrawn; placeholder code-art; glints), dungeonView (same floor keeps fog and views when the map object changes, digCellAt, glints, fog radius), dungeonScreen (tap on a seen block = click_dig; hold uses the HoldControl 'rock' target with the CELL index as id, holdDig; effects for dig, dig_broken, dig_too_hard, cave_crack, cave_in), light.ts (no wall lanterns in a dig map), game/dungeonMode.ts text. e2e/mg3dig.spec.ts.
- Not done (MG-4/5 leftovers): enemy variety/lava/gas hazards, depth-themed blocks, mine art PNGs (MG-15), "Depth" label and exit art in the info panel (ui: it still says "Crypt, floor 1 of 10"), a rock beetle, balance groups MG/SK (ore per hour, gems per hour of the dig mine are NOT in balance.ts; its mine block still models the old rocks), light layer pool for lightPlus.

## PixelLab furniture pipeline (artist, 18 Nov)
- tools/pixellab-fit.mjs <furnitureId> [suffixes]: reads art-src/pixellab/<id>.png, trims, box-downsamples (majority colour, dark outline preferred) or stretches wide pieces up to 1.5x so the width equals the furniture.json footprint (spriteAssets.test: width = footprint, height <= d + height + 8), snaps to shared/src/palette.ts, writes client/src/assets/sprites/furniture/<id>.png. Suffix list writes copies (bar_stool _up,_right: symmetric).
- PixelLab output is much smaller than the canvas (a barrel is about 31x38); no upscale for 1-cell pieces. Details and ledger: docs/PLAN-PIXELLAB-ART.md.

## RUN 8 UI fixes (coder, 18 Nov)
- panelShell.ts: .panel-strip is now the last child of .panel-frame (footer inside the Lantern Dark frame; lantern.css `.panel-frame > .panel-strip`). Bag Sort/Stack and Skills Respec use it.
- skillsPanel.ts NODE_ICON maps each skill node id to an existing pixelIcons name (branch icon fallback). Panels with class tabs-named show all tab names (Bar: Serve/Menu).
- 19 Nov: the OPEN sign board is in the top-left column under the info panel on every size (the phone fixed position is gone); its rope is `.top-left:has(> .open-sign:not([hidden]))::before` from the viewport top (safe-area aware), --sign-w/--sign-h on .top-left size the board and the rope. Worlds is a column button (sideButtons.ts COLUMN_LABELS).
- Phone: pour bar 110 px (skin.css), OPEN sign 30 px high without icon (lantern.css, now declutter.css 28 px), .first-ten pointer-events none except Skip, phone panel-tabs tighter with a right fade.

## Furniture thumbnails from sprites (RUN9-ICONS, 18 Nov)
ui/itemIcon.ts furnitureIconUrl: the furniture sprite (down) is drawn to a canvas, trimmed to its opaque box (render/iconTrim.ts trimBounds) and fitted in 32x32 (fitInSlot: whole-number growth up to 2x, nearest-neighbour shrink, centred), cached per type as a data URL; no complete sprite falls back to icons/<id>.png, then the code icon. Rank border is CSS, untouched.

## HUD declutter (ui, 18 Nov)
UID: ui/declutter.css loads last (layout.ts). Rules in shared/src/hudIdle.ts (HUD_FADE_AFTER_MS 3000, HUD_FADE_ALPHA 0.25, GUIDE_IDLE_MS 4000); client ui/hudIdle.ts sets class hud-faded on #ui and feeds firstTenGuide (idle param, wired in tavernLife). Never fades with a panel, toast, pour bar, finger down, build/placing/paint, More open or the dungeon. Walking is not activity for the fade. The active-drink button no longer exists (hands-on pour has only the world hint). Hotbar untouched by owner order.

## PIXELLAB-HOOKS: render coordinates for the new tavern sprites (coder, 19 Nov)
- propAnimSpecs: stove png [16,31] flames (strip stove_fire 3 x 14x9), smoke [21,1]; tap_stand drips at png [5,23] and [25,23] (the nozzle tips of tap_stand.png 32x44).
- pourFx: no sprite strips any more. The mug, stream and green gauge are code boxes at the nozzle of the tap that holds the ordered drink (found from the taps passed to syncTapStates; slot 0 = local x -11, slot 1 = +9, y -21 above the stand foot); the gauge sits on the outer side. LEVER (19 Nov): the world base is tap_stand_nolever.png (furnitureSprite.ts), syncRest draws 2 overlay sprites of tap_stand_lever.png (frames 12 x 11, 0-3 left knob, 4-7 right; at sprite x 0 / 20, y 0), pourFx.update sets the frame from pullT of the pouring slot (leverFrame.ts), stop() resets. Made by tools/gen-tap-lever.mjs from tap_stand.png (rerun after a new base). tap_stand_mug / mugfill deleted.
- furnitureArt.SPRITE_SURFACE_HEIGHT: counter 28, counter_ext 23 (sprites are flat: counter.png 39 px, front edge of the top at 25). Table sprites: table.png 48 / prep_table 52 / long_table 47 px are not re-measured here.

## LOGO (19 Nov)
logo.gif = PixelLab 256x256 still (barrel mug, candles, plank with PocketBarrel) animated with animate_image (candle flicker, foam drips, sparkle), frames in art-src/pixellab/logo_pl, tools/build-logo-gif.mjs snaps to Endesga 32 and writes a 16-frame ping-pong (10 cs). favicon.png = barrel crop (32x32) because the lettering is unreadable at 32.
LOGO v2 (20 Nov): the file is now a 128 px PixelLab image (barrel + plank sign) doubled with nearest and snapped to Endesga 32 (tools/logo-snap.mjs), then 16 frames at 100 ms with a white sparkle glint on the foam and the sign (tools/build-logo-gif20.mjs). Still 256x256, same path, same 64-colour GIF palette with transparent index; splash and title load it unchanged. The v1 gif (candles, wheat, mug) is art-src/pixellab/old20/logo_pocketbarrel_v1.gif; the old frames tool tools/build-logo-gif.mjs would overwrite the new gif, do not run it.

## PixelLab UI proof set (artist, 19 Nov)
Art in art-src/pixellab/ui/ (38 PNGs, palette bad 0, NOT wired): panel_dark 112x110 (9-slice 16 px all sides), panel_parchment 234x234 (20 px), btn_round 61x61 (+_pressed, _disabled), btn_pill 101x33 (+_pressed, _disabled), tab_active / tab_inactive / tab_disabled 86x35, bar_frame 218x24, bar_fill 193x17 (sits at offset 12,4 inside bar_frame, clip its width to the percent; bar_full = frame with a full fill), sign_open / sign_closed 161x85 (_s = 81x43 half size), icon_* 61x61 on a round disc (_s = 31x31): coin gem book hammer swords more bag close plus minus. Pixel scale: PixelLab UI draws at about 1 art px per px of a 256 canvas, so native pieces are bigger than the old 60x28 sign; use the _s files or scale by whole numbers. Known weak spots: the bar frame is a bevelled gold bar (fill sits slightly high), the dark panel centre is transparent (put the Lantern night colour behind it), pill and disc normal state is the gold ACTIVE look, the dull brown PRESSED look doubles as the inactive tab. Tools: tools/pixellab-ui-fit.mjs <unzipped zips dir>, tools/pixellab-ui-sheet.mjs <out.png>. Owner sheet: Desktop/PocketBarrel-styletest/ui-art/ui-contact-sheet.png.

## PixelLab panel frame + title screen (ui, 19 Nov)
client/src/ui/panelArt.css (last panel skin, imported in layout.ts): `:is(.panel-frame, .confirm-panel, .charmaker-panel, .newgame-frame, .run-drawer).ui-panel.ui-panel` gets border 24 px + border-image of assets/ui/panel_dark.png (slice 24: the corner plates are 23 px, 16 left gaps), night colour behind (background-clip padding-box), close disc moved to -28 px. paint-bar, emote-menu, fish-bar, HUD cards keep the plain Lantern look (small). Title: ui/titleScreen.ts builds .title-head/.title-menu/.title-motes/.title-life/.title-version for title.css; savedAgo() is pure (tested). Unused proof art still: btn_round, tabs, bar, sign, parchment panel, icons.

## Panel close X (ui, 19 Nov)
.panel-close (panels.ts add(), confirmBuy.ts) is an empty button; all looks in client/src/ui/close.css (loaded last): PixelLab icon_close_s as client/src/assets/ui/close_x.png, 31 px art at 1x (pixelated), 45x45 box, top/right -4 px, hover brightness, :active sinks 2 px + darker, :focus-visible 2 px butter ring. Older rules in ui.css/skin.css/lantern.css are overridden, not deleted. Other proof-set art (btn_round, pills, panels) is still unwired.

## TF-1..5 tavern flow slice 1 (19 Nov, coder)
- Files: shared/src/barSpots.ts (BarSpot, barSpots(items, room, npcGrid), freeBarSpots, barSpotFor, barServePoint, barTopPoint, barSpotIndex, chooseSpot) + guestsBar.ts (handOver, speedTip, grabAll, serveRoute) + tests; guests.ts stepTavern runs bar guests; tray.ts ordersStrip(t, pouringId?) chips have where + state 'pouring'; client/src/api/tavernApi.ts grabAll, serveAll (h.serveTour), carryHeld/handOver, errand stage 'handover' (apiShared TavernTask).
- Guest optional fields kind2 ('bar'), barSpot {barUid,c,r}; no SAVE bump (guests are runtime; a loaded bar guest with an open order stays, others are dropped by catchUpTavern). Mess for a bar spot: seatUid = the bar piece, seatIndex = barSpotIndex(cell) = 1000 + r*1000 + c; x,y = half a cell toward the bar.
- Bar guests only when TavernWorld.barGuests (default config BAR_GUESTS_ENABLED = false). With the flag off the rng stream and every old test are unchanged. Spots: one per customer-side front cell of the counter and each counter_ext, max BAR_SPOTS_MAX 8, only cells free + reachable in npcGrid.
- Bar guests order DRINKS only (plan open decision 5); patience BAR_PATIENCE_MS; speed tip BAR_SPEED_TIP_RATE if handed over within BAR_SPEED_TIP_MS of ordering; drink time BAR_DRINK_MIN/MAX_MS.
- serveStops: a bar guest's 'table' point is where they stand (a drink is handed over from the staff side: barServePoint), so serveGuest on a bar guest pours first, then carryHeld/handOver does the hand-over walk.

## ON-5 Account panel (19 Nov, coder)
- Flag: build with VITE_CLOUD_SAVE=1 and VITE_SERVER_URL=https://server.pocketbarrel.com (cloudConfig; default off, then no button and no panel exist). More grid gets Account (uiShell.ts accountButton, panel added in game/settingsPanels.ts).
- Sync rule (shared/src/saveConflict.ts planSync + newestSide + restampSave): localAt / remoteAt / lastSyncAt (device storage key pixel-hotel-cloud-lastsync, written by cloudSave.ts after every upload, download, resolve; cleared on log out). One side changed = upload or download; both changed or no shared past = 'conflict' (dialog, newest highlighted, Decide later changes nothing). Keep this device = the local save is re-stamped savedAt above the cloud one (the server refuses older uploads, server/ unchanged), uploaded, then imported locally so both match (page reloads). Use the cloud save = fetch + import.
- Login and register run a sync at once. Texts in ui/accountText.ts (banned: 'This account is banned. You can keep playing offline on this device.'). Tests: saveConflict.test.ts, cloudSave.test.ts (fake fetch), accountText.test.ts, e2e/account.spec.ts + account.config.ts (mocked server, port 4250, one browser).

## ONLINE live check + ON-5 review + P2 scope (19 Nov late, coder)
- HEALTH PATH: https://server.pocketbarrel.com/api/health (GET, {ok, time, saveVersion}); /health and / are nginx 404 by design, and the root domain pocketbarrel.com has no /api at all (the static client only).
- LIVE (throwaway account zztest..., random password not kept): register 201, register again 409 username_taken, wrong password 401 bad_login, login 200, meta before a save 404 no_save, no token 401, PUT save rev 1, an OLDER savedAt 409 newer_on_server (+ current), a newer one rev 2, a second PUT within 2 s 429, GET save rev 2 version 42, rooms/mine = hotel only, share tavern 400 not_visitable, logout 200 then 401. Script: kept out of the repo (a tsx fetch script; rerun by hand). Delete the test user on the VPS: adminCli delete-user <name> --yes.
- CORS: Origin https://pocketbarrel.com gets allow-origin (preflight 204 + GET); https://www.pocketbarrel.com does NOT (and www serves the game with 200, no redirect), so a www player gets 'network'. Fix on the VPS (manager): PB_ORIGINS=https://pocketbarrel.com,https://www.pocketbarrel.com, or better nginx 301 www -> apex (one origin = one localStorage save).
- ON-5 BUG fixed: the last-sync time was not tied to an account; after a session ran out and a login as ANOTHER account, planSync could silently upload A's game into B (or download B over A). Now CLOUD_LASTSYNC_USER_KEY (pixel-hotel-cloud-lastsync-user) holds the account of that time; a login as another (or unknown) account forgets it, so the first sync asks.
- Auto push: client/src/api/cloudAutoSync.ts createCloudAutoSync({cloud, localText, setTimer, clearTimer, onBehind}) -> changed() (throttle: at most one push per CLOUD_AUTOSYNC_MS 5 s while the game keeps saving), flush() (tab hide). It calls CloudSave.pushIfAhead, which uploads ONLY on planSync 'upload'; download/ask/409 = 'behind' (onBehind once, nothing sent); network/429/5xx retry after 30 s. NOT wired (game/ hook).
- Error texts: every ApiErrorCode has a text; http_429 = rate limited, http_5xx = server problem (nginx answers some limits without JSON; without CORS headers the browser sees 'network').
- P2 SCOPE (owner 19 Nov): roomView VISITABLE_KINDS = ['hotel'] (buildRoomView null for every other kind) and rooms.ts isVisitableKind also guards visitByCode (stored kind AND the stored view's kind), listPublic (SQL kind IN) and addReport, so an old stored tavern row is never served; the next accepted save deletes such rows (refreshShares). A 'kitchen' room or an unknown kind ('mine', 'dungeon') is refused already by the save check; a cellar room reaches share and gets 400 not_visitable. Tests: visits.test.ts 'scope'.

## TF-6/7/9 bar guests drawn, strip, balance (19 Nov, coder)
- Render: guestViews Walker.barPose ('lean' while to_bar done/bar_wait/order, 'drink' in bar_drink; avatarSprite.setBarPose, only UP has art, other facings idle); the drinker's mug is a Meal on the bar top (barTopPoint); bar Mess uses the existing tableMess (the counter is a surface). render/barSpotMarkers.ts: faint foot markers, shown only while a guest is in phase to_bar or placer.active (tavernLife syncBarMarkers, 300 ms poll). 'served' event: a bar guest gets the reach gesture + the usual sparkle.
- Strip (ui/ordersStrip.ts + ordersStripLogic.ts): chip badge B/T (text placeholder, data-where), 'pouring' state (pouringId = pourFor.guestId), Grab all (2+ idle orders of one item) and Serve all (2+ ready), tray icon tap = bestGuestForTrayItem; CSS hooks in ordersStrip.css (artist may restyle).
- Balance TF-9: guestGoldPerHour(stage, prep, barShare) uses BAR_STAY_S (shorter stay = seats turn over faster, a ceiling) + speed tip; BAR_SHARE_ASSUMED 0.3; test in balance.test.ts; `npm run simulate [-- --bar-share=0.4]` prints it. Result: guest share of the best-kitchen mixed hour stays 78-80% (cap 85%); supply (mugs) is the limit so gold barely moves (+1 to 1.2%).
- Tests of table guests: tavernTest.ts tavernWorld sets barGuests false; LocalGameAPI.barGuests = false in tapsAPI/tavernAPI tests.

## Stove range art and outline fix (19 Nov, artist)
- stove: PixelLab 96x80 (art-src/pixellab/stove.png) fitted to 64x69; windows left x 12-23 / right x 36-48, y 44-56; strips rebuilt by tools/gen-pixellab-states.mjs (WIN/WY constants at the STOVE block). Run outline-fix BEFORE gen-pixellab-states (states copy the body).
- Outline rule for PixelLab furniture: ring-1 outline colour 3e2731, 1 px; tools/outline-fix.mjs <ids> (idempotent: a fixed sprite has no 181425 ring left), tools/outline-audit.mjs prints black % and 2 px %. New PixelLab pieces: run outline-fix after pixellab-fit. Proportions: table 64x48, chair 32x48, bench 64x33 judged believable vs the 54 px avatar (not changed).

## Stove 2 x 1 (19 Nov, coder)
- furniture.json stove w 64 d 32 (facings down only; standPoint dy 24 unchanged). Anchor x sits on the cell line: start spots shopStart.stove x = 160 (square_shop, l_shape, wide_hall), 96 (long), 128 (plus), all inside the annex; config TAVERN_START_ITEMS stove x 160.
- SAVE 41 widenStoves (shared/src/stoveWide.ts, test stoveWide.test.ts): a valid pose is kept; else old cell grows right (+16), else left (-16), preferring the annex when it stood there; else nearest free cell; else bag. cellarRooms.moveKitchenToAnnex uses the old 1-cell footprint for stoves.
- Prep tables (64 wide) beside the stove: left at stove.x - 64. prepTablesFor/edgeAdjacent unchanged (shared edge works for any width).
- Render: propAnimSpecs STOVE_FLAME_PNG [[17,53],[42,53]] (two oven windows, strip frameW 14), STOVE_SMOKE_PNG [48,1]; code fallback boxes widened x2 in furniture.json.

## DOORS redo (19 Nov, artist)
Owner: 'the cellar door is nice but the other doors are like the wallpaper'. tools/gen-door-art.mjs (deterministic, Endesga 32) now also writes door_tavern, door_suite, door_garden (96x64, anchor bottom centre = foot of the wall band) and door_spill_garden (64x14). Same stone arch + 2 px outline as the cellar door; the picture shows the DESTINATION (tavern: barrel, table, mug, hearth glow, mug sign; suite: bed, bedside lamp, moon window, star sign; garden: green daylight, path, vines, leaf sign). innDoors.ts doorSpriteId maps the six ids; doorSpill gives warm spill (green for the garden); the code-drawn looks stay as the fallback. shared innDoorHasSprite = all six ids. Checked on bare, brick, plaster, wood_panels, hedge (sheets in Desktop/PocketBarrel-styletest/doors). Only the cellar down door has an open picture.

## CAM-LOCK v2 (19 Nov, coder)
- shared/src/cameraFollow.ts: playCameraLocked(state) (locked unless dungeon, build, paint, placing or lookAround), freeAreaCamera, firstViewCamera (furniture mean in the free area, avatar kept on screen). client/src/game/cameraSetup.ts freeHeight() = top of .hotbar; startIntro uses firstViewCamera over usableWidth() x freeHeight(). pointerInput isCameraLocked = playCameraLocked; onWalkHold is false in Look around. gameLoop: lockWas/lookReturn ease back (CAMERA_FOLLOW_EASE_MS) when Look around ends; it ends on walking or a room change. uiShell: lookButton (data-more-label 'Look around', icon 'look') + late.setLookAround.
- Cellar walking bug (owner 19 Nov): not reproduced. client/src/api/cellarWalkAPI.test.ts: new game, level 2, build cellar, door in, tap-walk and every free cell reachable at cellar levels 1 to 3, and enterRoom by map. e2e/cellarwalk.spec.ts: real browser (desktop mouse), walks fine, also after a reload inside the cellar. tavernLife 'walk' event is now ignored when the avatar is not in the tavern.

## MODULAR BAR ART (19 Nov, artist; WIRED 19 Nov by the coder, see MODULAR BAR + KITCHEN ABOVE below)
Source: one PixelLab 96x48 straight bar run (art-src/pixellab/bar/straight_src.png, style anchor = counter.png; corner_src.png was tested and not used: AI diagonal view cannot tile). tools/gen-bar-art.mjs builds every piece from its pixels (no scaling; centre cell made mirror-symmetric so the straight tile repeats endlessly; Endesga snap); tools/bar-sheet.mjs makes the contact sheet (Desktop PocketBarrel-styletest/bar). All pieces 32 px wide, ANCHOR = bottom centre of the 32x32 cell, outline 402931, bar top = 25 px above the floor line (like counter, surface about 28).
- HORIZONTAL run (front faces down), 32x39: bar_straight (tiles), bar_end_left, bar_end_right (cap + foot), bar_straight_up (staff back: plain planks, no brass/feet).
- VERTICAL run, 32x58: bar_straight_right (middle cell; right side with brass rail visible; left = mirror), bar_end_up (north cap, row 0 outline), bar_end_down (south end: top rim + front panel at rows 32..57). The top plate is rows 0..31 and sits 25 px ABOVE the cell's floor: bottom 26 rows of a middle cell are transparent on purpose (the cell below draws its plate there). Sprite bottom = cell bottom, so draw as usual by y.
- CORNERS 32x58, named by the two cells they connect to: bar_corner_se (arms east+south), bar_corner_sw (west+south), bar_corner_ne (east+north), bar_corner_nw (west+north). Only these 4 are needed (a corner has one horizontal and one vertical neighbour). Left-facing pieces: mirror _right only for bar_straight_right; corners/ends are drawn in all orientations (no mirror, light stays top-left).
- Autotile rule for the coder: horizontal neighbours only -> straight (end_left/right when one side free); vertical only -> straight_right (end_up/end_down at the ends); one H + one V -> the matching corner; T and crosses: use the corner/straight of the main run (not drawn). An isolated cell: bar_end_left or the existing counter art. Register/tap_stand sit on the top at SPRITE_SURFACE_HEIGHT 28 for horizontal pieces (checked on the sheet).
- KNOWN: the vertical top plate is 21 px wide while the horizontal top face is 13 rows (foreshortened), so a corner looks like a chunky bend; 1 px notch at the se corner join; no T pieces; feet repeat once per cell (not per 3 cells).

## NPC LINES (19 Nov, owner: more speech, small jokes)
- shared/data/npcLines.json: flat `moment -> string[]`, each line <= NPC_LINE_MAX 40 chars, unique per moment (npcTalk.test.ts); 428 lines in 32 moments. No npcRoles.json exists (roles live elsewhere).
- WIRED today (guests.ts sayOut): cheap, fair, high, too_high, lovely, no_seat, no_menu, table_talk, toast, drink_talk, order_wait, unhappy, thanks (20-30 lines each, about 1 in 6 a joke).
- DATA ONLY, NOT WIRED (keys exist, nothing says them yet): arrive, arrive_group, perfect_pour, tip, eating, leave_happy, leave_unhappy, busy, quiet, bar_guest, staff, group_chat, night, rain, gag_water, gag_cat, gag_barrel, gag_regular, rare_joke.
- HOOKS NEEDED (coder): say arrive/arrive_group at the door, perfect_pour/tip on a perfect pour and tip, eating while eating, leave_happy/leave_unhappy split from thanks/unhappy; busy/quiet by seat fill; night/rain by time/weather; bar_guest/staff by role; gag_* and rare_joke as a low-chance (about 8-10%) extra roll or a per-guest trait (a water-only regular, the cat gag when the cat is placed); optional weights in the schema (string or {t,w}); line frequency tuning TALK_CHANCE.

## ICONS-1 (19 Nov, artist)
Icon pipeline: item icons = client/src/assets/sprites/icons/<id>.png (32x32, itemIcon.ts spriteIcon first). UI icons = client/src/assets/ui/icons/<IconName>.png, glob-loaded in ui/pixelIcons.ts: pixelIcon() returns an svg with an <image> (class px16 px-art, 32 px; 16 px in small spots = nearest 2x down, check them), pixelIconUrl() returns the png url; code maps stay as fallback for names without a png (hammer, lantern, sprout, pot, level, refused, smile...). Raw sources and snapped 32x32 in art-src/pixellab/icons. Still code-drawn: packIconUrl/gemPieceIconUrl (data icon {shape,colors}), all crops, food, drinks, fish, furniture without a thumbnail, clothing, enemies drops, blocks, skill node icons.

## A1 guide pointer + stock checks, A2 build pick (19 Nov, coder)
- ROOT CAUSES. (a) guideWorld frame() hid the pointer whenever a panel was open: now panelTarget() points inside it. (b) tavernLife holdQuest set questButton.hidden while the tutorial ran, and the Quest button lives in the More grid: removed. (c) the arrow was two CSS border triangles; a box-sizing or size override collapses them to a filled block: now an inline SVG (guidePointer.ts), the CSS pseudo rules are gone. (d) placeOn added +8 px, ignored the layer border and scale and device pixels: now the exact centre, clamped to the layer, snapped to device px; a target in the closed More grid points at More (uiButton). (e) the stove step only had a one-off top-up: GuideStock (shared/src/guideStock.ts) + guideBlocker / guideFixFor / guideCardText in firstTen.ts + guide.json fixes (noCook, noBrew, noMugs, noGold, hasSeeds, hasWall); the card text AND the pointer use the fix.
- A2. Placement data is fine (shared/src/smallPieces.test.ts: every wall, decor and rug type plans ok on the right snap; a wall piece fails only over an Inn doorway). Real gaps: build-mode selection was pixel-exact (no tap forgiveness), so candles, lamps and wall items were hard to hit, and the grid only draws floor cells, so wall bands and bar tops showed nothing. Fixed: isTinyPiece + buildPick (touch box and tolerance, ahead of the big piece under it) and CellGrid.setAids (faint wall bands and surface tops while building or placing wall/surface pieces; follows the Settings grid toggle).
- Not done: the panel pointer relies on class names (.collect-btn, .btn.primary, .tap-load); world targets (worldToScreen) still assume #ui and the canvas share an origin.

## UI TUTORIAL + PACKS (19 Nov)
Files: client/src/ui/guideCard.css, packsCards.css (both imported last in layout.ts), firstTenGuide.ts (icon), guidePointer.ts (SVG ring/arrow), packsView.ts, packOpening.ts (pixelIconUrl('packs')), catalogPanel.ts ('catalog-tab' listener, tab-gems), sideButtons.ts (Packs first in More), game/uiShell.ts (packsButton, account icon). skin.css: art icons (.px-art) show at 24 px in small spots.

FURN-AUDIT (19 Nov): contact sheets: sh tools/furniture-sheets.sh <outdir> <prefix> (labelled 3x, 16 per sheet). Fetch a PixelLab 1-dir object: node tools/pl-fetch.mjs name=objectId -> art-src/pixellab/v3/name.png; copy to art-src/pixellab/<id>.png, node tools/pixellab-fit.mjs <id>, node tools/outline-fix.mjs <id>. Canvas size does not set the content size (a 44 px canvas gave a 24 px mimic); brewing_barrel_ready is rebuilt by tools/gen-pixellab-states.mjs (froth box y 1-11, x 4-27).

## POND ART SET (19 Nov, artist; staged, NOT wired; owner: 'the pond is just a square and tapping it moves all around')

Sources art-src/pixellab/lake/ (PixelLab, raw), finals art-src/staging/lake/ (Endesga 32, check-palette bad 0), built by `node tools/gen-pond-art.mjs` (reorders, snaps, drift frames, ripple rings, sample sheet; 0 scaling). Sample sheet Desktop/PocketBarrel-styletest/pond/sample_pond_4x.png (+ set_sheet_4x.png). Tiles have no outline (the shore line is drawn in the tile). Cell = 32 px = BUILD_CELL, so the pond lives on the build grid (room 576 x 384 = 18 x 12 cells).

TERRAIN LEVELS and VERTEX GRID: store the pond as a grid of (cols+1) x (rows+1) VERTEX levels v[r][c]: 0 grass, 1 sand, 2 shallow water, 3 deep water. A cell (c,r) has the corners NW=v[r][c], NE=v[r][c+1], SE=v[r+1][c+1], SW=v[r+1][c]. RULE: max - min of the four corners must be <= 1 (smooth the grid so a neighbour never differs by 2; tools/gen-pond-art.mjs smooth() does it). Any shape (kidney, lobes, inlet) is just a different grid: that replaces LAKE_WATER's 3 rects.

TILE PICK (pickTile in the tool, copy it): lo = min corner, hi = max corner. lo == hi -> solid: level 0 = tiles_grass_sand idx 15, level 1 = tiles_grass_sand idx 0, level 2 = tiles_sand_water idx 0, level 3 = tiles_shallow_deep idx 0. lo != hi -> set = [tiles_grass_sand, tiles_sand_water, tiles_shallow_deep][lo], idx = (NW==lo ? 1:0) | (NE==lo ? 2:0) | (SE==lo ? 4:0) | (SW==lo ? 8:0). In the sheets UPPER = the lower level number (grass over sand, sand over water, shallow over deep), so the bit is 1 when the corner level equals lo. idx 0 = all corners are the lower terrain (sand / shallow / deep... see solid rows above, they use the same sheets), idx 15 = all upper. Cell source rect in a sheet: x = (idx % 4) * 32, y = floor(idx / 4) * 32.
FILES (4 x 4 sheets of 32 px, 128 x 128, mask order): tiles_grass_sand.png (upper grass, lower sand, brown earth rim), tiles_sand_water.png (upper sand, lower shallow water, wet sand and white foam), tiles_shallow_deep.png (upper shallow, lower deep, foam fleck rim). The grass 'tiles' are the lakeside meadow: they match the farm grass look but are NOT the farm floor texture, use them only around the pond (or stay with the floor style outside and put the pond on a sand-only ring: level 0 outside the ring = the existing grass floor, then tile idx 15 can be skipped).
WATER ANIMATION: water_shallow_drift.png and water_deep_drift.png = 4 frames of 32 x 32 (128 x 32 strips), the all-water tile drifting (8 px x, 3 px y per frame; loop, 250 ms per frame, seamless by wrap). Draw solid water cells (and the water part under foam tiles is baked, so only SOLID water cells animate; the rim tiles stay still, which reads as calm shore). Phase per cell = hash(c, r) % 4 so the pond does not blink in unison. If frames are too costly: a 4-frame texture in a TilingSprite behind a mask is equivalent.
RIPPLES: ripple.png = 4 frames of 32 x 32, ring grows (r 3, 6, 9, 12 px, flattened 0.55), 150 ms per frame, one shot, centred at (16,16); play at the bobber landing, on a bite, and on a catch (replaces LakeFx's code rings if wanted; anchor centre).
DECOR (anchor = bottom centre, draw order by y with items; sizes are final, never scale): reeds.png 32x48 (cattails, put 1 to 3 along sand/shallow edges), lily_flower.png 32x32 and lily_plain.png 32x32 (float on level 2 or 3 water cells, flat layer BELOW the avatar and above water; not on cast cells), rocks.png 32x32 (sand or shallow, blocks nothing visually), fish_shadow.png 32x16 (existing LAKE_FISH_SHADOWS drift sprites, under the lily layer; draw at 60 percent alpha), rowboat.png 64x40 (decor on deep water, never a cast target; optional, one per lake; blocks nothing, it is on water), lantern_post.png 32x64 (stands on the pier edge or the shore, sits in the y-sorted list; its glow can reuse the light layer, warm orange), pier_cap.png 32x32 (the pier's far END: planks plus posts, north-south, put at the last pier cell; rot90 by `ROT` in the tool if an east-west end is needed).
PIER: pier_deck_h0/h1.png (planks run left to right, for an east-west pier) and pier_deck_v0/v1.png (north-south), 32x32 flat deck tiles, alternate 0 and 1 by (c + r) % 2. Deck is walkable (existing LAKE_PIER semantic): the pier cells are the nav floor over water. Suggested pier: start on a sand cell (level 1) and run 3 to 5 cells into shallow/deep water; one lantern_post at the shore end, pier_cap at the water end. Because the deck has no outline add a 1 px rim in code (3e2731, the outline colour) on the sides that touch water, or leave it (reads fine in the sample sheet).
CAST CELLS (replaces castSpots/distToWater(LAKE_WATER)): a cast cell = a nav-free (walkable) cell, level 0 or 1 or a pier cell, that has at least one water cell (level 2 or 3, all four corners >= 2) within 1 cell (8-neighbourhood) OR is a pier cell. Water cells (all four corners >= 2) block walking (lakeBlockers); the two foam/rim levels (cells with any corner at 1 and any at 2) are SHORE cells and are walkable = the spots to stand on. A tap on water (isWater point from the grid) picks nearestCastSpot(target) as now; the bobber lands on the nearest water point at least CAST_MIN_PX from the avatar. Rule for the owner bug ('it moves all around it'): the tap target is snapped to the nearest cast cell by path length, not by straight distance, and a tap on water that is farther than CAST_REACH_PX from every cast cell by path still casts from the nearest one (never wanders around the pond).
SIZES: tile 32, strips 128 x 32 (4 frames), reeds 32x48, lily 32x32, rocks 32x32, fish 32x16, rowboat 64x40, lantern 32x64, pier tiles 32x32. Hooks for the coder: shared/config/lakeside.ts (LAKE_WATER, LAKE_PIER -> a vertex grid + pier cells data), shared/src/lakeLayout.ts (isWater, lakeBlockers, castSpots from the grid), client/src/lakeside/lakesideArt.ts (drawLake/drawPier -> tile sprites), lakeLife (lily pads, fish shadows over water cells).
# NOTES


Details of earlier steps, moved out of CLAUDE.md (roadmap item 1.0). Grouped per topic: read the
part you need, not the whole file. The text is as it was written at the end of each step, so a
later part can overrule an earlier one (the order inside a topic is oldest first). The rules
themselves are in CLAUDE.md (short) and docs/BRIEF.md (the full brief). When a step adds files,
conventions or measurements, add them here under the right heading, not in CLAUDE.md.

Contents:
- History (the old CURRENT STATE and plan notes)
- Project setup and deploy
- File lists: shared/ (steps 1 to 5b)
- File lists: client/ (steps 1 to 5b)
- World, camera and screen
- Input rule and build mode (full text)
- Navigation
- Furniture and placing (steps 4, 4b)
- Sitting and lying (step 5b)
- Game API, saving and save migrations
- Inventory, chat and texts (step 5)
- UI: layout rule, UI polish, logo splash
- Shop, catalog, styles, hints (step 7)
- Room shapes, character creation, new-game intro (step 7b)
- Shop life (step 9d; REMOVED in S1: only the guests' look, talk and the staff zone live on, see S1)
- Fix list after 9d (nav, natural customers [removed in S1], staff only, chests)
- Dungeon logic (step 8)
- The dungeon in the game (step 9)
- Farm and cooking (step 9b)
- Mine and forge (step 9c)
- Ranks and the Book (step 9e)
- Lakeside: woodcutting and fishing (step 9f)
- Atmosphere: light, shadows, backdrop, dust, sound
- BG5: blocks and punching, gems core, gain popups (step BG5)

## History (the old CURRENT STATE and plan notes)

Steps 1 (project skeleton), 2 (room view), 3 (avatar and walking), 4 (furniture), 4b (placing
and the item menu), 5 (inventory, UI, chat, local saving, camera intro; the bag reworked to the
docs/UI-REFERENCE.md layout with parchment panels), 5b (sitting and lying; lying reworked after
5b: drawn inside the bed only), 7 (shop, gold and upgrades; serving at the counter added after
it), 7b (room shapes, character creation, the new-game intro), 8 (dungeon logic) and 9 (the
dungeon in the game: view, HUD, screens, crafting, the Blacksmith), 9b (farm and cooking) and 9c
(mine and forge) are done, and so is the UI polish step (after 9c, see UI POLISH). The atmosphere
step (lighting, shadows, backdrop, dust, sound; see ATMOSPHERE), the logo splash and step 9d (shop
life, see STEP 9d) are done too, and so are the fix list after 9d (see FIX LIST AFTER 9d), step 9e
(ranks and the Book, see STEP 9e) and step 9f (the lakeside, see STEP 9f). Step 6 (docs/STYLE.md) has not been done yet. Next (docs/NEXT-STEPS.md):
9g (livelier hotel), 9h (dungeon
types, with round 2), 9i (questline), then step 6 (art), then step 10.
- Plan after step 9 (owner's decision): playtest, then step 9b (farm, section 10b), step 9c
  (mine and forge, section 10c), then dungeon round 2, then step 6 (art), then step 10. The
  step prompts are in docs/NEXT-STEPS.md.

## Project setup and deploy

- package.json: npm workspaces (shared, client, server). Root scripts: dev (client Vite dev
  server), build (client), test (vitest run), typecheck (tsc in every workspace).
- tsconfig.base.json: strict, noUncheckedIndexedAccess, moduleResolution bundler, noEmit.
  Imports inside shared/ and client/ use the .ts extension (allowImportingTsExtensions).
- vitest.config.ts: tests are *.test.ts files next to the code (shared, client, server).
- .github/workflows/deploy.yml: the deploy. Every push to main: Node 22, npm ci, npm run build
  -w client, client/dist goes to GitHub Pages (https://bithus.github.io/pixel-hotel/; repo
  Settings -> Pages -> Source: GitHub Actions). The site lives under /pixel-hotel/, so the vite
  base stays './' (relative asset paths): never use absolute paths like '/assets/...'.
- netlify.toml: the old Netlify deploy (stopped: free plan credits used up). Kept for now.
- server/ (ONLINE P1 + read-only visits, stage A of docs/PLAN-ONLINE.md; run `npm run server`, ops in docs/OPS.md): src/index.ts (start,
  refuses an unsafe env via config.ts configProblems), config.ts (PB_* env only), db.ts (better-sqlite3, numbered MIGRATIONS: 1 accounts/sessions/
  saves/backups, 2 room_shares/visit_blocks/reports, 3 banned_until/ban_reason), http.ts (node:http router, CORS one origin, body caps, rate limits,
  30 s request / 10 s header timeouts, 500 sockets), accounts.ts (shared usernameProblem/passwordProblem, bcrypt, sha256 session tokens, max 10
  sessions per account, bans: right password + banned = 403 'banned', a wrong one never tells), saves.ts (readSave from shared, newest savedAt
  wins, backups), rooms.ts + roomView.ts (share codes, public board, RoomView without wallet/bag/ledger), admin.ts + adminCli.ts (set-password,
  ban, unban, delete-user). Tests: server.test.ts, visits.test.ts, admin.test.ts, hardening.test.ts (all :memory: SQLite, server on port 0).
  The `ws` dependency is not used yet (P2 ws hub ON-9: walk, chat).

## File lists: shared/ (steps 1 to 5b)

- shared/src: config.ts (all constants), types.ts (data types, incl. Point and Rect),
  room.ts (Room, RoomKind, createRoom, floorRect, wallBandRect, left/rightBorderRect,
  bottomBorderRects, doorRect, doorZoneRect, roomBoundsRect, rectInside, rectInsideFloor,
  rectsTouch, rectsOverlap), nav.ts (NavGrid, buildNavGrid, findPath, smoothPath,
  lineOfSight, segmentTouchesRect, inflateRect, cell helpers), minHeap.ts (A* open list),
  avatar.ts (Avatar, AvatarLook, AvatarState ('idle' | 'walk' | 'sit' | 'lie'), walkAvatar,
  facingFor, pathLength, slidePoint), view.ts (Camera, screenToWorld, worldToScreen, fitZoom, centerCamera,
  zoomAt, panBy, clampCamera, snapCamera, settleZoom, easeZoom, cameraCenter, cameraAt,
  introZoom, introCamera, containCamera), api.ts (GameAPI interface, RoomState, Inventory,
  PlaceAt, SitResult, ItemsResult), palette.ts (Endesga
  32 hex list, the only place it lives), furniture.ts (FURNITURE_TYPES, getFurnitureType,
  footprintSize, footprintRect, snapCoord, nextFacing, fitsRoomKind, ridersOf, itemBlockers,
  doorPoint, doorReachesMiddle, canPlace, snapToSurface, planPlacement, rotateQuarter,
  moveItem, pickUpItem, standPointFor (shop customers only)), seats.ts (step 5b: SeatSpot,
  hasSeats, seatSpots, headDirection, headPoint, approachPoints, freeSeatsByTap, approaches,
  bestApproach, approachPath,
  planSit, SitPlan, onSeat, standUpSpot), placing.ts (step 4b: PlacingSession,
  startNewPlacing, startMovePlacing, moveGhost, rotateGhost, planGhost, confirmPlacing (null =
  refused while invalid), cancelPlacing (exact restore), rotateInPlace (null = does not fit),
  footprintCenter), index.ts (re-exports).
  nav.ts also exports reachableCells and nearestFreeCell.
  Step 5: materials.ts (MATERIAL_TYPES, getMaterialType, isMaterialId), gameState.ts
  (GameState: player, look, rooms, items (ALL furniture; roomId null = inventory), hotbar,
  bag (BagLayout), currentRoomId, nextUid, ledger; ChatLine), ledger.ts (applyChange: the ONE function for gold,
  material and new-furniture changes; writes a LedgerEntry; null if something would go below
  0), newPlayer.ts (createNewPlayer(config, at), DEFAULT_NEW_PLAYER, styleKey, arrangeState),
  inventory.ts (inventoryItems, furnitureStacks (stacked by type, furniture.json order),
  countInInventory, nextInventoryUid, materialStacks), bag.ts (BagTab, SlotArea, SlotRef,
  BagLayout, SlotLayout, emptyBag, arrangeSlots / arrangeForInventory, canMoveBetween,
  moveSlot (move or swap), hotbarToBag, sortBag, stackBag),
  chat.ts (cleanChatText), save.ts (SaveFile, saveKey, toSaveText, readSave, MIGRATIONS,
  isGameState).
- shared/data/materials.json: wood 3, cloth 6, bone 4, crystal 15 (+ a placeholder icon color).
- shared/data/furniture.json: the 12 starter furniture types (step 4), all box placeholders.
  Import it as '@pixel-hotel/shared' (TypeScript source, no build step).
- Avatar types moved from types.ts to avatar.ts (still exported from the shared index).

## BG1: the cell grid (step BG1)

- DATA: shared/data/roomShapes.json is in CELLS (x, y, w, h; door.x is a cell boundary): the old
  px numbers were rounded up to whole cells, overlaps re-cut, so wide_hall level 1 is 26 x 8 cells
  (was 7.5 high), plus has 8-wide arms (was 6.5), long and L doors moved to a boundary. shopStart
  spots were re-placed with nearestValidPlacement. shared/data/furniture.json: floor types have
  w and d in whole cells (px, multiples of 32; rounded to nearest, at least 1): sofa 3x1,
  counter 3x1, stall_table 3x2, round_table 2x2, bed 2x3, long_table 4x1, small things 1x1; art
  boxes, seats and slotSpots were scaled to the new footprint (bed seat dy -48). Wall items are
  unchanged (px). The farm plots are 2 cells apart on cells (64, 128, ... ; level 3 row at y 192)
  and the pot is one cell; the lakeside's water, pier and tree anchors are on cells.
- RULES: furniture.ts (footprintCells, poseAtCell, topLeftCell, anchorCell, poseForAnchorCell,
  isOnGrid, snapToCells, nearestValidPlacement; canPlace needs isOnGrid for floor items; wall items
  skip it; riders snap to the cells of their surface), placing.ts (planGhost snaps floor items to
  cells, wall items keep snapCoord; rotateInPlace keeps the anchor cell and is refused, not
  shifted, when it does not fit), room.ts (levelRects, cellOf, cellRectOf, cellOnFloor,
  floorCellList, floorStyleAt, dominantFloorStyle, paintFloorCells, paintWholeFloor; Room.floorCells
  is optional), economy.ts (paintFloor; applyStyle floor clears the paint; upgrade uses overlap with
  the door zone), config (BUILD_CELL, DOOR_ZONE 64 x 64, NAV_CELL, CASHIER_BEHIND_PX, STAFF_ZONE_*).
  The door zone now only forbids OVERLAP (an item next to it is fine). doorPoint is the middle of the
  zone's bottom row. SNAP (4 px) is for wall items only.
- WALL ITEMS: they keep x free (4 px, Shift = whole px) and their anchor y is the band's foot,
  because their art is drawn upward from there (z 12 to 52 in a 64 px band): moving y inside the
  band would push the art off the wall. The owner's text said "any x and y inside the band"; this
  keeps the old behaviour and is flagged for the owner.
- MIGRATION 13 -> 14: shared/gridMigration.ts snapItemsToGrid: recomputes room sizes, floor items
  (counter first, then back to front) go to nearestValidPlacement (rings of up to 40 cells), wall
  items stay when canPlace holds (else the nearest band spot, else the bag), riders go to the
  nearest free cell of their surface (else the bag), what has no spot goes back to the bag.
  readSave reports returnedToBag; LocalGameAPI.open adds it to the "save was updated" notice.
- CLIENT: render/cellGrid.ts (faint grid, view.gridLayer), build/floorPaint.ts (the paint session
  and rectangle preview), ui/paintBar.ts (brush swatches, # grid toggle, Done), roomPanel "Paint
  cells", roomView draws painted cells as runs of tiling sprites, prefs.cellGrid + Settings "Build
  grid". main.ts: paint mode takes taps and one-finger drags before placing and build mode.
- TESTS: furniture.test.ts (footprints, rotation and anchor cell, validity, door zone, a path
  through a 1-cell gap, wall items free), nav.test.ts, seats.test.ts, placing.test.ts,
  room.test.ts (cells, paint), economy.test.ts (paintFloor), save.test.ts (13 -> 14),
  localGameAPI.test.ts (paintFloor).

## BG2: item icons (step BG2)

- DATA: every item has `icon: { shape, colors }` in its data file: materials.json (ore, bars, wood,
  cloth, drops), crops.json (`icon` for the crop, `seedIcon` for its seed), food.json, drinks.json,
  fish.json (fish and fished-up things), forge.json pieces, gear.json (the potion), clothing.json,
  furniture.json (inventory icon) and extraIcons.json (the dungeon key). `color` fields stay (the
  farm art and the old placeholders still read them); the icon is what items show.
- SHAPES: ICON_SHAPES in shared/src/icons.ts (type IconShape, isValidIcon, iconKey). It has the
  goods shapes (ore, bar, fish, leaf, mushroom, log, potion, bread, mug, gem, seed, block, cloth,
  bone, boot, key, ring, plate, bottle, shell, ...), gear and clothing (sword, armor, pickaxe, axe,
  rod, helmet, shirt, hat, trousers, skirt, hair) and furniture silhouettes (chair, table, lamp,
  shelf, bed, rug, plant, box, ...). seed, block and gem are there for BG4 to BG8: a new item picks
  an existing shape or adds one (to ICON_SHAPES and to DRAW in iconPixels.ts; a test fails if not).
- COLOURS: PALETTE_NAMES / PaletteName / paletteColor in shared/src/palette.ts (our own names for
  the 32 colours; `outline` = the dark warm one). colors[0] main, [1] accent, [2] third (missing
  ones follow the one before). No hex anywhere else.
- LOOKUP: shared/src/itemIcons.ts iconGroups() lists every icon by group (material, seed, crop,
  food, drink, fish, thing, furniture, clothing, gear, extra); shared/src/icons.test.ts checks every
  one is valid and that no two items of a group share shape + colours.
- DRAWING: client/src/render/iconPixels.ts iconPixels(icon, rank?) is pure: a 32x32 array of hex
  (null = empty). Each shape paints flat fills with a small Pen (rect, oval, poly, line); then ONE
  pass adds light from the top-left (lighter edge where the pixel above or left is empty, darker
  where below or right is) and the 1 px outline; a rank adds a 1 px frame in RANK_COLORS (the art
  keeps the outer ring free). client/src/render/drawIcon.ts drawIcon(shape, colors, rank?, size?)
  paints it on a canvas, iconDataUrl(icon, rank?) for <img> slots, iconTexture(icon, rank?, size?)
  for PixiJS (nearest), lootIcon(loot); all cached per (shape, colors, rank, size).
- USED BY: ui/itemIcon.ts (materialIconUrl, furnitureIconUrl, clothingIconUrl, gearIconUrl,
  potionIconUrl, keyIconUrl) for the bag, hotbar, run bag, catalog, seeds, shelf picker, Book,
  recipes, cooking, lunch box, the forge (every tier and bar now shows its icon) and the confirm
  dialog; render/slotGoods.ts for goods on stalls, shelves and in customers' hands (the 32 px icon
  sampled down to 12 px). The slot border already shows the rank, so HTML slots pass no rank.
- NOT DONE ON PURPOSE: chest and kill drops in the dungeon are still floating TEXT (BG3 makes them
  icon popups); no gems or blocks yet; styles keep their own previews (they are not items).
- PLACEHOLDER: the shapes are rough on purpose. Real pixel art replaces drawIcon per item in
  phase 4 (a sprite per item id wins over the shape); the data stays as the fallback.
- CHECK BY EYE: render all icons on one sheet (a vite-node script over iconGroups() + iconPixels()).

- ART PASS (furniture look): furnitureArt.ts `detail()` adds plank seams, a lit top edge, vertical boards, a
  foot line and a knot to every box, and a woven border plus fringe to flat things (rugs); the shape and
  outline do not change. iconPixels.ts: 21 furniture icons redrawn bigger (slatted chair, cushioned sofa,
  filled bookshelf, bed with pillows, patterned rug, potted plant, crate, barrel, throne, counter, tank...).
  Keep the outer 1 px ring free (a test checks it). ui.css .slot: wooden inner frame line, bottom shade,
  rank corner studs (::after). CHECK BY EYE: `npx tsx tools/art-sheet.ts out.ppm 2` (a contact sheet of
  every furniture icon and room sprite; tools/icon-sheet.ts does the same for the other shapes; convert the PPM to PNG).

## File lists: client/ (steps 1 to 5b)

- client/src/main.ts: Pixi app (resolution = devicePixelRatio, nearest scaling). Opens
  LocalGameAPI, enters the saved current room (openRoom: draw room, items, avatar in the door
  zone, camera intro), keeps the camera, wires the HTML UI. Taps call api.walk / api.sit; the
  ticker animates the returned path with walkAvatar. Refits the camera on window resize.
- client/src/api: localGameAPI.ts (LocalGameAPI implements GameAPI + LocalSaves (export,
  import, restore backup, new game); also debugSetBlockers), saveStorage.ts (SaveStorage
  interface, browserStorage (localStorage), memoryStorage (tests)). localGameAPI.test.ts covers
  new game, placing / pick up, rooms, save/load, export/import, damaged and old saves.
- client/src/render: roomView.ts (RoomView: world container with floorLayer, rugLayer (holds
  the `rugs` DepthLayer), debugLayer, wallLayer, objects, ghostLayer; call view.update() each
  frame), depthLayer.ts (DepthLayer: a y/x/uid-sorted list; uses Pixi zIndex sorting),
  depthOrder.ts (DepthKey with optional `sub`, compareDepth, itemDepthKey, avatarDepthKey,
  tested), furnitureArt.ts (boxesForFacing, surfaceHeight, drawFurniture, tested),
  furnitureSprite.ts (FurnitureSprite: one item's art at its anchor, lifted when on a
  surface), itemViews.ts (ItemViews: one sprite per placed item, sync(items, hidden), uidOf
  for hit testing, screenBounds(uid), shake(uid) + update(dtMs) for a refused rotate), bareStyles.ts (bare floor texture made in code, bare wall colors),
  colors.ts (shade/desaturate for placeholder art), cursorCross.ts (screen-space cross),
  avatarSprite.ts (AvatarSprite: box placeholder 32x64, down/up/right drawn, left = right
  mirrored, 1 px dark warm outline, 2 px bob every WALK_BOB_MS while walking; step 5b poses:
  sit (upper body lowered 14 px, bent legs; down/up/right, left mirrored) and lie (setLying:
  the lieArt.ts drawing, tied to the bed's anchor)), lieArt.ts (lyingRects: only the head and a
  little of the shoulders on the pillow, turned so the top of the head points to the pillow end,
  then the bed's own 'cover' boxes drawn over them, so the avatar looks tucked in; everything
  inside the bed's drawing in all 4 facings, tested), seating.ts (Seating: the seat goal, the
  SEAT_SLIDE_MS slide onto a sit seat (lying has no slide: the avatar is put on the seat at once
  and kept there), the pose and the lying drawing; stillThere / standUp).
  furnitureArt.ts also has drawFurniture(type, facing, role) and roleFloorRects (pillow, cover).
  RoomView has a debugLayer (above rugs, below the wall) for debug drawings.
- client/src/debug/blockers.ts: BlockersDebug (debug only, not a game feature): drawn
  rectangles that block navigation, a drag preview, and the faint blocked-cell overlay.
- client/src/input/cameraControl.ts: the input rule below (pan, zoom, tap, draw hook). Uses
  Pixi federated events on the stage.
- client/src/input/cameraIntro.ts: CameraIntro (the room intro; cancelled by onGestureStart).
- client/src/ui/debugLabel.ts: HTML label with world x, y and zoom (only while Debug is on).
- client/src/ui/blockersButton.ts: "Blockers (K)" toggle and "Clear" (left, only while Debug
  is on), plus the K key (B is Build).
- client/src/ui (step 5): ui.css (THE frame style and all UI CSS; the pixel fonts Pixelify Sans
  and Jersey 15 (digits), both SIL OFL, are hosted in client/src/fonts with their licenses),
  panelShell.ts and layoutVars.ts (UI polish step, see UI POLISH), dom.ts (el, textButton,
  iconButton, typing), pixelIcons.ts (pixel-map SVG icons: bag, avatar, chat, gear, coin,
  chair, wood, sort, stack, hammer), format.ts (shortNumber: 1.2k, tested),
  itemIcon.ts (inventory icons: a small version of the boxes / a material box; fitRects tested),
  press.ts (tap / long press / drag on HTML slots), panels.ts (one side panel open at a time;
  adds the ✗ close button),
  sideButtons.ts (right-edge column), buildMode.ts (play / build mode, Build button, screen-edge
  border, B and Escape), infoPanel.ts (gold, room name, Hotel / Shop), hotbar.ts,
  bagPanel.ts (the inventory panel of docs/UI-REFERENCE.md: icon tabs, hotbar row, 36-slot
  grid, Sort / Stack, gold strip; picking up and dropping stacks; slotRefOf), avatarPanel.ts,
  chatPanel.ts (log + input),
  chatBubbles.ts, settingsPanel.ts, toast.ts.
- client/src/build/placer.ts: Placer (one placing session + the ghost drawing; startNew takes
  an inventory item of the type (false if none), place() asks hooks.commit (the GameAPI),
  rotate, cancel, drag, screenBounds). client/src/ui/placeBar.ts: floating ✓ ↻ ✗ bar above the ghost (Enter,
  R, Escape). client/src/ui/itemMenu.ts: item menu (build mode: Move, Rotate, Pick up) + name card.
  client/src/ui/anchorAbove.ts: puts a floating element above a screen rect, inside the screen.

## World, camera and screen

- CAMERA INTRO (step 5): each time a room opens (also after a reload): overview, then the
  intro (section 4). It ends at containCamera(camera centered on the avatar), so the screen stays
  inside the room. Any press or wheel on the room cancels it (cameraControl onGestureStart).
- World: floor is (0,0)-(w,h). Wall band is y -64..0 over the floor width. Side borders run
  x -16..0 and w..w+16 from y -64 to h+16. Bottom border y h..h+16 with the door gap.
- The camera state is unsnapped and clamped with clampCamera (screen center stays inside
  roomBoundsRect). Drawing and hit testing use snapCamera(camera) (world offset on whole
  screen px). Keeping the state unsnapped stops zoom drift.
- Screen coordinates are CSS px. The canvas renders at the full devicePixelRatio
  (resolution = dpr, autoDensity), so app.screen stays in CSS px. main.ts re-sizes the
  renderer when the ratio changes (browser zoom, other monitor). snapCamera(cam, dpr) puts
  the world offset on whole device px.

## Input rule and build mode (full text)

- CHANGED IN BG5: PLAY MODE also places and punches blocks (see the BG5 section at the end). Build mode is for furniture only; everything below about play mode walking still holds for taps that are not on a block and not a block placement.

- INPUT RULE (touch and mouse):
  - A press is a TAP only if it moved less than TAP_MAX_MOVE_PX (8 screen px) and was held
    less than TAP_MAX_MS (300 ms). Anything else is a DRAG (or a LONG PRESS), and neither ever
    makes the avatar walk. What a tap does depends on the mode (client/src/ui/buildMode.ts):
  - PLAY MODE (the default): a tap on the floor, a rug or any item without seats walks
    there (the item is ignored; a blocked point walks to the nearest free cell). A tap on an
    item with seats walks to its nearest free side and sits or lies (step 5b; the item shakes if
    no seat can be reached). A long press does nothing. No item menu.
  - BUILD MODE: the Build button (hammer, right-edge column, right after Bag) or the B key
    toggles it; placing from the hotbar or the bag turns it on. Taps never walk. Building is
    fast (owner's decision after 9e; like other building games): a DRAG that starts on an item
    moves it (the ghost follows the finger; letting go puts it down, or back where it was with a
    shake when it does not fit); a drag on the floor pans. A tap or long press on an item
    selects it and opens its menu (Rotate, Pick up; no Move button); with an item selected a tap
    on a free spot moves it there at once (a shake when it does not fit), a tap on the item again
    lets it go. The
    Build button is highlighted and a thin warm border (.build-frame) runs around the screen
    edge. Build again, or Escape (when no panel is open and nothing is being placed), returns
    to play mode, closes the menu and cancels a placing session.
  - In both modes a tap on the room with a panel open only closes the panel.
  - Touch: one-finger drag pans. Two fingers pan and pinch-zoom freely (the point between
    the fingers stays fixed).
  - Mouse: left click taps, left-drag and right-drag pan. The wheel zooms freely around the
    cursor and glides to its target (WHEEL_ZOOM_SPEED, ZOOM_EASE_MS; cameraControl.update
    runs every frame).
  - ZOOM SETTLE: a gesture ends when the second finger lifts (pinch) or after
    WHEEL_GESTURE_END_MS (200 ms) without a wheel event. Then the zoom eases (ease-out,
    ZOOM_SETTLE_MS) to settleZoom(zoom, overview, dpr) around the gesture's focus point,
    and the camera state is snapped with snapCamera (setCamera(cam, snap = true)). The
    overview zoom stays a settle target even when zoom * dpr is not whole there. A new pinch
    or wheel cancels a running settle; a one-finger pan runs alongside it.
  - Blockers mode (debug, step 3; key K, button "Blockers (K)"): while it is on, a one-finger / left drag draws a blocking
    rectangle instead of panning (getDragMode() returns 'draw', drags go to onDraw). Two
    fingers and right-drag still pan/zoom. Taps still walk.
- Build mode came back as a play / build mode switch (a change to step 4b, made after step 5):
  see INPUT RULE. The old "Build (F)" toggle and item strip of step 4 are gone for good.
- cameraControl reports long presses as onPoint(start, 'longpress', target at press start).

## Navigation

- NAVIGATION (shared/nav.ts, rewritten in BG1): NAV_CELL = BUILD_CELL = 32 px, no avatar radius
  (AVATAR_RADIUS is gone; before BG1 it was 4 px with 8 px cells). A cell is blocked if ANY part of it
  is outside the floor or a blocker touches it. A gap of one free cell is walkable (tested at every
  row); a gap that is not a whole free cell never is. The biggest room is 34 x 18 cells at most.
  Customers: queue spots and the paying spot are cell centres (QUEUE_SPACING_PX = one cell); the
  staff zone is the cells behind the counter (STAFF_ZONE_DEPTH_PX one cell, side 0). The
  shopkeeper's spot is CASHIER_BEHIND_PX = half a cell behind the counter. Seat approach points are
  half a cell outside the footprint, level with the seat: a side whose neighbouring cell is blocked
  does not count. The rest of this paragraph is the pre-BG1 text and still holds for the dungeon and
  for how paths, line of sight and re-pathing work:
- NAVIGATION (shared/nav.ts): NAV_CELL 8 px, AVATAR_RADIUS 4 px (owner's decision after 9d; it
  was 16 and 12). A cell is blocked if ANY part of it is outside the floor or overlaps a blocker
  grown by AVATAR_RADIUS, so every point in a free cell is at least the radius away from every
  blocker. A gap between two items of 24 px or more is always walkable (it keeps 16 px, so a
  whole free cell at every 4 px alignment), 16 to 24 px depends on the alignment, under 16 px
  never (tested). The owner asked for a radius of about 6; with 8 px cells that would need 28 px
  for a gap, so it is 4. The avatar may overlap furniture edges a little. The biggest room is
  104 x 72 cells; a path takes a few ms (tested). The dungeon keeps its own cells
  (DUNGEON_NAV_CELL 16, no radius). Line of sight fails if the
  segment touches a blocked cell (edges count). findPath returns points starting with the
  avatar's position; the client walks path.slice(1). A free but unreachable target gives
  null; a blocked target walks to the nearest reachable free cell center. If the avatar
  stands on a blocked cell (a blocker drawn on it), it leaves via the nearest free cell.
- When blockers change, the grid is rebuilt and a walking avatar re-paths to its goal.
- Debug blockers (step 3) are sent to LocalGameAPI with debugSetBlockers (not saved, cleared
  when the room changes).

## Furniture and placing (steps 4, 4b)

- FURNITURE (step 4):
  - ArtBox is { dx, dy, w, d, z, h, color } for the 'down' facing: (dx, dy) is the box's
    front-left corner on the floor relative to the anchor (dy <= 0 goes back), w x d its floor
    size, z its height above the floor, h its front face height, color a palette INDEX (hex
    lives only in palette.ts). 'right' and 'up' turn the boxes on the floor, 'left' mirrors
    'right'. Boxes draw sorted by z, then back edge, then front edge. type.height is the
    tallest box extent (tested). Barrel, crate and bed are taller than the section 12 art
    sizes because their footprints are as deep as those sizes.
  - Riders: an onSurface item on a surface has onItemUid set and is drawn surfaceHeight px
    higher, right after the surface (depth key `sub`). moveItem moves and turns riders with
    the surface (riders that no longer fit go to the inventory); pickUpItem takes them along.
  - canPlace's `items` are the OTHER items (leave out the one being moved). Items on surfaces
    never block the floor. doorReachesMiddle: the free cell nearest the room middle must be
    reachable from the door point.
  - Nav blockers = debug rects + itemBlockers(items, roomId) (blocking items on the floor).
  - Placing (step 4b; faster after 9e): tapping a hotbar or bag slot starts a placing session
    for a NEW item (the ghost starts in the middle of the screen; build mode turns on). A tap on
    the room puts it there at once when it fits (else the ghost goes there, red); a one-finger /
    left drag anywhere moves the ghost by the drag distance and letting go places it when it
    fits (getDragMode returns 'draw'); ✓ / Enter also places, ↻ / R rotates, ✗ / Escape cancels
    (the item stays in the inventory). Moving a PLACED item: a drag that starts on it in build
    mode (cameraControl passes the press target to getDragMode; main.ts calls placer.startMove;
    the item and its riders are hidden while the ghost shows; no ✓ bar: Placer.moving), or a tap
    on a free spot while it is selected (api.moveItem directly). Two fingers and right-drag still
    pan/zoom. No hover-follow. After placing the session ends, and a moved item stays selected. Shift
    (held) turns the 4 px snap off. Items picked up go to the inventory (roomId null).
  - Item menu (build mode only, see INPUT RULE): a tap or long press (LONG_PRESS_MS, without
    moving) on a placed item opens its menu (Rotate, Pick up); a tap on another item opens that
    one's, a tap on the same item closes it, a tap on a free spot moves the item there. Sitting is play mode only (no Sit button). Rotate turns in place (rotateInPlace) or shakes the item when it does not fit. The menu and
    the place bar follow their target every frame.
  - Hit testing: cameraControl passes the Pixi event target to onPoint; item containers are
    eventMode 'static' and ItemViews.uidOf maps a target to an item. The cursor cross, the
    avatar and the ghost layer have eventMode 'none' so they never hide an item from a tap.
  - Sitting and lying: see SITTING AND LYING (step 5b) in the notes below.

## Sitting and lying (step 5b)

- SITTING AND LYING (step 5b): FurnitureType.seats = [{ dx, dy, pose: 'sit' | 'lie' }] for the
  'down' facing, relative to the anchor, turned with the item (seatSpots). For 'lie' (dx, dy) is
  the middle of the body; the head is LIE_HEAD_PX toward the pillow (headDirection: up for a
  'down' bed, left for 'right', down for 'up', right for 'left'); the drawing centers the head
  on the pillow box. Seats: chair 1, settle (sofa)
  2, bench 2, bed 1 lie. `sittable` stays in the data (true = has 'sit' seats; tested); code uses
  hasSeats. standPoint is only for shop customers now. ArtBox.role: 'pillow' marks the pillow
  (tests), 'cover' the blanket that is drawn again over the lying avatar's head and shoulders.
  - A tap (play mode) on an item with seats: api.sit(uid, tap). planSit takes the free seat
    nearest to the tap (taken = seat indices other avatars use; [] until step 10), then the
    approach point with the shortest real route (fix after 5b): for every approach point,
    approaches() runs findPath from the avatar, and route = pathLength of the smoothed path plus
    the slide from its end onto the seat (without the slide a side whose walk ends in a free cell
    nearer the avatar looked shorter and the avatar went the long way round). No straight-line
    distance and no preference for the front. bestApproach: routes within APPROACH_TIE_PX (8) of
    the shortest are equal, and then the one ending nearest the tap wins. Approach points: below,
    left, right and above the footprint, AVATAR_RADIUS outside it, level with the seat; the
    point's own cell is usually blocked, so one counts as reached when the walk ends within
    APPROACH_REACH_PX (16) of it. A side next to other furniture counts exactly when the gap has a
    free nav cell for the avatar (tested at every 4 px alignment; depending on alignment a gap
    needs 16 to 24 px). If that seat cannot be reached the next free seat is tried; nothing
    reachable = the item shakes.
  - On arrival the client slides the avatar onto a sit seat in SEAT_SLIDE_MS (150 ms, straight
    line, may cross the footprint) and shows the pose. Sitting faces the item's facing. Lying
    (fix after 5b): no slide and no separate blanket box; the avatar is drawn inside the bed only
    (lieArt.ts): bed frame, then the head on the pillow, then the bed's blanket on top. The
    GameAPI puts the avatar on the seat at once (it only tracks time for walking).
  - Depth: a sitting avatar sorts right after its seat (right before it when the seat faces
    up); a lying avatar always right after its bed, with the blanket inside the avatar sprite.
  - Tapping the floor stands up and walks (the path leaves via the nearest free cell). Out of
    bed (fix after 9e): LocalGameAPI.standingAvatar puts a lying avatar next to the bed at once
    (standUpSpot, leaning to the side it is going to) before the path is made; before, the walk
    started in the middle of the bed and the avatar was hidden behind the bed's drawing for about
    a second. The client jumps to the path's first point as usual (more than 8 px off). Moving or
    picking up the item: the avatar stands at standUpSpot (where it is if that cell is free, else
    the nearest free cell center); LocalGameAPI and main.ts both do this with the same rule.
  - The bone chair (crypt furniture) does not exist yet; give it one 'sit' seat when it is added.

## Game API, saving and save migrations

- GAME API (step 5): the client changes nothing itself. Walking, sitting, placing (only
  inventory items: placeItem), moving, rotating, picking up, the hotbar, the look and chat all
  go through GameAPI; item calls return the current room's items + the inventory furniture
  (null = refused). LocalGameAPI tracks the avatar by time (walkAvatar on the elapsed ms), so a
  new path starts where the avatar is by now; the client walks the path from where it shows the
  avatar (it only jumps when that is more than 8 px off).
- SAVING (step 5): LocalGameAPI writes the whole GameState after every change to localStorage
  key 'pixel-hotel.save.v<SAVE_VERSION>' as { version, savedAt, state } (the same text is the
  exported file). One automatic backup ('pixel-hotel.save.backup'): the save as it was when the
  game was opened, or before an import / restore / new game. On open: a damaged save loads the
  backup (the damaged text is kept under '<key>.damaged'); an older version is migrated with
  save.ts MIGRATIONS, or the game resets with a message (old save kept as the backup). When the
  GameState shape changes: bump SAVE_VERSION and add MIGRATIONS[old]. SAVE_VERSION is 2
  (MIGRATIONS[1] adds an empty bag layout; arrangeState fills it).
- SAVE_VERSION is 21 (K1): MIGRATIONS[20] adds TavernState.cooks [] and one stove in the tavern (or the bag). Versions 14 to 20: see the BG sections and K1 below. (Older notes follow.)
- SAVE_VERSION is 13: MIGRATIONS[12] (step 9t) adds GameState.tavern (introSeen false) and puts a
  round table, 2 bar stools and a brewing barrel with root ale ready in the bag (newPlayer.ts
  addTavern, ledger 'tavern_gift').
- (Before 13:) SAVE_VERSION 12: MIGRATIONS[11] (step 9f) adds a level 1 lakeside room (the next free room id)
  with 8 whole trees (GameState.lakeside), Player.lakesideRoomId and Player.biggest {}.
- (Before 12:) SAVE_VERSION 11: MIGRATIONS[10] (step 9e) adds Player.seen (everything owned now counts as
  seen, first seen at 0), bookOpenedAt 0, bookRewards [], and kills {} / met [] on a saved run.
- (Before 11:) SAVE_VERSION 10: MIGRATIONS[9] (fix list after 9d) gives the customers in the line the new
  fields (buys, plan, step, doing, followId, talk, holdMs) and drops looks / looksMax / decorLeft.
- (Before 10:) SAVE_VERSION 9: MIGRATIONS[8] (step 9d) adds ShopState.lastLines {} and keeps only the
  customers carrying an item (with the new Customer fields; the catch-up puts them on their spots).
- (Before 9:) SAVE_VERSION 8: MIGRATIONS[7] (step 9c) adds Player.mineVisits 0 and turns a saved run into
  a crypt run (place 'crypt', no rocks, no lantern, basic pickaxe). Gear ids are unchanged.
- (Before 8:) MIGRATIONS[6] (step 9b) adds a level 1 farm room (the next free room id) with
  empty plots, Player.farmRoomId, and gives a saved run's player food [], buffs [] and
  attackCooldownMs 350.
- (Before 7:) MIGRATIONS[5] adds run: null (no run in progress).
- (Before 6:) MIGRATIONS[4] gives old rooms the square shapes, the old look clothing
  ids (short, long_sleeve, trousers), unlockedClothing [] and playerCreated true.
- (Before 5:) MIGRATIONS[2] adds the empty shop, hintsDone 0 and the counter and
  stall_table (addShopStartItems); MIGRATIONS[3] moves a counter still on the old spot against the
  back wall (176, 40) to the new start spot (176, 88), so the player fits behind it.

## Gains: what a call gave (step BG3, part A: shared rules and the API)

- shared/src/gains.ts: Gain { itemId, count, rank }, GainList, gain(), mergeGains() (same item +
  rank add up; empty counts drop), gainsSince(before, after) (the ledger entries written between two
  states: materials and furniture that came IN; reasons dungeon_bank, lunch_box, shelf, tavern_order
  are not gains), gainsFromRunEvents(events) (the run's 'loot' events with their rolled rank, minus
  'left_behind'; gold is never a gain). Gold is not a gain anywhere (the wallet shows it).
- GameAPI: RunUpdate.gains (chest, kill drop, mimic, boss, rock/ore, gem), ChopUpdate.gains,
  FishUpdate.gains (the fish or fished-up thing), HarvestResult.gains, BuyResult.gains (catalog).
  craft, smelt, forge, cook, buyGear, buySeeds now return GainList | null (null = refused, an empty
  list = done but no item, e.g. a style recipe); forge and buyGear give the gear piece / potion id
  itself (gear is not in the ledger). Banking a run at the exit gives no gains (shown at the find).
- NOT DONE YET (BG3 part B): the popups above the head (queue helper, rendering, Settings
  "Popups"), claimBookReward and quest claims (gold only today, no items), packs (BG8), gems (BG4).

## Inventory, chat and texts (step 5)

- INVENTORY (step 5): the inventory is the player's furniture with roomId null plus
  player.materials (the counts). WHERE each stack sits is GameState.hotbar + GameState.bag
  (bag.ts): three slot areas, 'hotbar' (6), 'furniture' and 'materials' (BAG_SLOTS = 36 each).
  A slot holds a type id; every type the player has is in exactly ONE slot (hotbar or bag).
  arrangeState runs on every LocalGameAPI commit: gone types leave the bag, new ones go in the
  first free slot (a full tab grows by one slot, nothing is lost). A hotbar slot keeps its type
  when the last one is placed (dimmed), so Pick up puts it back there. The hotbar places the
  oldest inventory item of its type. Materials never go in the hotbar and cannot be placed.
  Bag panel: tap a furniture stack = place it (the panel closes). Move = drag (mouse), or
  long-press + drag (touch); a drop on a slot moves there (full slots swap), a drop elsewhere
  keeps it picked up until you tap a slot. A tap on a material picks it up, then tap a slot.
  The main hotbar takes drops too. Long-press a main hotbar slot: back to the bag. Sort =
  catalog order, packed; Stack = merge equal stacks and close the gaps (with one slot per type
  it only closes gaps). Player.unlockedStyles holds 'floor:<id>' / 'wall:<id>' (styleKey).
- CHAT (step 5): cleanChatText (one line, max 120 characters). Bubbles are HTML above the
  head, the newest lowest; they stay readingMs (at least CHAT_BUBBLE_MS), then fade over
  CHAT_BUBBLE_FADE_MS. The chat log
  (CHAT_LOG_MAX lines) is not saved and is cleared when you change rooms.
- TEXTS (after 7b): every text on screen stays at reading pace: shared/src/text.ts readingMs
  (at least TEXT_MIN_MS 4 s + TEXT_MS_PER_WORD 0.35 s per word), then fades over TEXT_FADE_MS.
  Toasts (toast.ts; a tap hides them) and chat bubbles use it. docs/UI-REFERENCE.md has the rule.

## UI: layout rule, UI polish, logo splash

- UI LAYOUT RULE (step 5). The room fills the whole screen; all UI sits on top of it at the
  edges, never in solid bars. Every frame, button, slot and panel uses the one frame style in
  client/src/ui/ui.css, as described in docs/UI-REFERENCE.md section 3 (reworked in the UI
  polish step, see UI POLISH below): a layered wooden frame around speckled parchment, darker
  inset sections, dense slots, raised buttons, dark name plates, dark brown text, square corners,
  pixel font, at least 44 px touch size, no default browser buttons. Places:
  - Top-left: the info panel, two short lines: coin + gold, then room name, level and a thin xp
    bar (hp and lantern bars under it in the dungeon and the mine).
  - Right edge: one column of square icon buttons: Quest, Map, Catalog, Build, Dungeon, then More
    (a small grid with labels: Workshop, Room, Avatar, Chat, Settings). The Bag button is not in
    the column (owner's decision after 9d): it sits at the right end of the hotbar, inside its
    frame, as tall as a slot (sideButtons.ts makes it, main.ts appends it to hotbar.el). From 900 px wide
    every button stands in the column. New screens add a button in sideButtons.ts (with a label
    = in the More grid) and a panel.
  - Panels: built with panelShell.ts; left of that column, always ending above the hotbar and
    scrolling inside; one at a time (panels.ts), each with a 36 px ✗ on its top-right corner. On
    a phone (<= 680 px) they start under the info panel and span the width (never half over the
    info panel). A tap on the room closes the open panel. Escape closes it. The bag is a bottom
    sheet above the hotbar on a phone.
  - Bottom center: the hotbar (6 slots of 44 px, icons only, a count on every stack, the last
    used slot is warm orange). Hidden while placing.
  - Floating bars (✓ ↻ ✗, the item menu) sit above their target (anchorAbove). Toasts appear
    just above the hotbar. Speech bubbles are cream with a dark outline and a small tail.
  - Debug things (x/y/zoom label, Blockers buttons) show on the left only while Settings ->
    Debug is on (off by default). Keys: I bag, B build mode, Enter chat, 1-6 hotbar, Escape
    closes (a panel first, then the placing session, then build mode), K blockers (debug).
- UI POLISH (owner's request after step 9c; docs/UI-REFERENCE.md sections 2 to 4 hold the rules):
  - Fonts: Pixelify Sans for letters; every digit comes from Jersey 15 (SIL OFL, client/src/fonts,
    license next to it) through the @font-face 'Pixel Digits' with unicode-range 0-9, first in
    --font. Never set a font-family without var(--font), or digits become unreadable again.
  - ui.css parts: .frame (9-slice SVG border image: outline, wood with a light top-left edge,
    corner nails, inner bevel; speckled parchment; 2 px hard shadow), .inset (darker section),
    .slot, .btn (pressed = 2 px down without shadow; .on stays pressed and is warm orange;
    disabled = flat and darker; .small = 36 px with a 44 px touch area), .plate (dark name plate),
    .divider (line with diamonds), .price-short (red). All colours are Endesga 32; the frame
    images are SVG data URIs in :root.
  - After the owner's example screenshots (general traits only, never copied, never in the repo):
    slots are light cream on a darker .tray (bag sections, hotbar, run bag); the bag's hotbar row
    is a dark wooden bar with a small diamond at each end; picker values sit on a light plate
    (.plate.light), dark plates are for names and titles; inactive tabs are darker wood.
  - ui/panelShell.ts: panelShell(parent, cls, title) -> { el, tabs, frame, title, body, strip }
    (tabs on the top edge, a title plate, the scrolling body, a slim strip below), tabBar (icon
    tabs; the open one is raised, orange and shows its name), iconBox, priceTag(price, gold).
    Every side panel uses it. ui/layoutVars.ts watchLayout keeps --info-h and --bar-h (hotbar or
    run bag height) on the UI root; ui.css places panels and toasts with them.
  - Catalog: cards (2 columns on a phone, 3 from 681 px): big icon, name, price; a tap opens
    "Buy this?". Too expensive = dimmed with a red price (the confirm panel shows it red, says
    "Not enough gold." and greys out Buy). A tag only when it cannot go in the current room
    ("Shop only", "Not here"), plus Floor / Wall and Owned for styles. Seeds: the confirm panel
    has Buy 1 and Buy 5 (confirmBuy `more`, answer 'more'). confirmBuy takes `gold` and `title`.
  - Bag: bagPanel.ts shownSlots = the rows up to the last filled slot plus one empty row (tested);
    no gold in the bag; Sort and Stack sit in the strip below the panel.
  - Icons: itemIcon.ts iconCanvasSize makes the icon canvas as big as the art, so icons fill
    their slot. New pixel icons: more, hair, shirt, trousers, shoe.
  - Look pickers: icon tabs; a style is a name plate ("Hair 2  Ponytail") between two small
    square arrow buttons; the Avatar panel shows the display name on a plate.
  - Panels pop in (scale 0.95 -> 1, 120 ms), off with prefers-reduced-motion.
  - Checked with a headless browser at 360 x 740 and 1280 x 800 (all panels, confirm panels,
    character creation, shop, farm, mine, dungeon).
- STEP 9t, PART A (the tavern: shared rules and tests only; the prompt is in docs/NEXT-STEPS.md):
  - Data: shared/data/drinks.json (root_ale, carrot_cider, pumpkin_stout, glowcap_tonic: inputs,
    minutes, mugs, baseValue per mug, tip (a share of the price; only the tonic), rank; values
    chosen by the AI, the owner may tune them). furniture.json: bar_stool (1 seat), round_table and
    long_table (surfaces), mug_shelf and menu_board (wall, appeal), keg_rack (appeal),
    brewing_barrel (FurnitureType.brews); all category 'shop_furniture', in the catalog.
    roomShapes.json shopStart gained round_table, stool_left, stool_right, brewing_barrel for every
    shop shape. npcLines.json gained no_seat, no_menu, table_talk, toast, drink_talk, order_wait,
    unhappy, thanks.
  - Types: DrinkId in MaterialId, MaterialGroup 'drink' (materials.ts DRINK_TYPES, getDrinkType,
    isDrinkId; shop category 'food'; the Book's Food tab, source "Brewed"), LedgerReason 'brew',
    'tavern_order', 'tavern', 'tavern_gift'. GameState.tavern (TavernState: menu, guests,
    nextGuestInMs, mess, brews, serveQueue, holding, history, lastLines, updatedAt, introSeen).
  - brewing.ts: Brew { barrelUid, drink, readyAt }, startBrew (the barrel must stand in the tavern
    and be empty; crops out, ledger 'brew'), brewReady / brewReadyInMs, collectBrew (mugs in),
    barrels, returnOrphanBrews (a barrel sold at the stall gives its crops back; a barrel in the
    bag keeps its brew; run it when items change).
  - tavern.ts: the menu (isServable = drinks and food; defaultMenuEntry: drinks on at baseValue,
    dishes off; setMenu, menuRows, menuOffers = on and in stock, chooseOrder (the price rule),
    coinsFor (price + tip), recordOrder). Seats (tavernSeats: a 'sit' seat with a table (a surface
    item or the bar) within GUEST_TABLE_NEAR_PX, never in the staff zone; each has a spot on the
    table; cached per items list; freeTavernSeats; pickSeats: a group together at one table when it
    fits, else spread). The player: requestServe (at most SERVE_QUEUE_MAX), pickUpOrder (at the
    bar: the next order into TavernState.holding), serveStops (behind the bar, then the table
    spot), cancelServe, collectCoins (ledger 'tavern'), clearDish, tavernCounts.
  - guests.ts: Guest (phases enter, to_seat, settle, order, eat, no_seat, no_menu, leave),
    stepTavern(state, world, dtMs, rng, at) -> { state, events } (TavernEvent: guests, say, order,
    refuse, sip, coins, unhappy, to_stall), deliverOrder (the guest starts eating), repathGuests,
    catchUpTavern (maths only), guestAvatar, rollGroupSize. TavernWorld.playerHere: the patience
    only runs while the player is in the tavern; while away guests only come while fewer than
    AWAY_ORDERS_MAX are there. An order takes the unit out of the bag at once (ledger
    'tavern_order', never a Book find) and gives it back when the guest leaves unserved. Guest ids
    come from ShopState.nextCustomerId, so a guest who looks at the stall on the way out
    (GUEST_BROWSE_STALL_CHANCE; customers.ts stallVisitor) is the same person as a shop customer.
    Never more guests than tavern seats, at most GUEST_MAX. Shop customers no longer sit on tavern
    seats (customers.ts freeSeats). Config section "The tavern (step 9t)".
  - A new game: createNewPlayer places the bar, the stall table, the round table, 2 stools and the
    barrel (uids 1 to 6; config TAVERN_START_ITEMS) and the barrel holds root ale that is ready.
  - Part B must: call stepTavern next to stepShop in LocalGameAPI (and catchUpTavern where
    catchUpShop runs, repathGuests and returnOrphanBrews when items change), walk the avatar along
    serveStops, draw guests, orders, coins and dishes. Part C: the brewing and Menu panels, the
    toast for TavernState.introSeen false, the tavern texts, tools/simulate-economy.ts.
  - Tests: tavern.test.ts (menu, price rule, seats, coins and dishes, the serve queue),
    guests.test.ts (seating and groups, the serve chain, patience, the away rule, the ledger),
    brewing.test.ts (real time, reload, orphan brews), save.test.ts (migration 12),
    customers.test.ts (tavern seats), tavernTest.ts (helpers, not exported).
- STEP 9t, PART B (the tavern in the client, on the 32 px cell grid and the block world):
  - Seats are cells: GUEST_TABLE_NEAR_PX is 16 (half a cell), so a stool counts when its cell is side by
    side with a table cell (the bar counts as a table); a diagonal or a one-cell gap is no seat. A guest
    on a seat looks toward the table spot (TavernSeat.facing = dominant axis to the spot), whichever way
    the stool is turned. Wall items (menu board, mug shelf) stay free along the back wall.
  - Blocks: guests walk on the shop grid that includes the blocks (LocalGameAPI.shopGrid), repathGuests
    runs when blocks or items change. New refusal 'seat_blocked' (blocks.ts, reachableSeatKeys): a block that
    would cut a tavern seat guests can reach now off from the door is refused (like door_blocked and
    counter_blocked); toast "Guests could not get to a seat then."
  - GameAPI (shared/src/api.ts): getTavern (TavernView: guests, mess, serveQueue, holding, brews, at),
    onTavern (TavernClientEvent = the guests' TavernEvent + own-avatar events walk, holding, served,
    collected, cleared, queue), serveGuest(guestId), tidyTable(messId, 'coins' | 'dish'), collectBrew(barrelUid).
    LocalGameAPI.update() steps stepTavern next to stepShop (same 100 ms clock, same catch-up gap, then
    catchUpTavern), returnOrphanBrews and repathGuests run when items or blocks change.
  - The player's errand (LocalGameAPI.runErrand, WalkState.task): serveGuest queues the order (requestServe,
    at most SERVE_QUEUE_MAX) and the avatar walks to the bar's staff spot (stage 'bar'), picks the order up
    (pickUpOrder), walks to the guest's table spot (stage 'table'), puts it down (deliverOrder), then the next
    queued order. tidyTable walks to a table spot (stage 'mess') and takes the coins or clears the dish.
    A walk of any other kind (floor tap, sit, other room) drops the errand: the queue and the hands are empty,
    the orders stay open. tidyTable is refused while orders are queued or carried. Taps, never hold.
  - Gold taken from a table is a gain with the id 'gold' (GOLD_GAIN_ID, new icon shape 'coin', COIN_ICON in
    extraIcons.json): one popup per collection. Collected mugs are a normal gains list. No new gem source.
  - Client: render/tableMess.ts (coins, the empty mug or plate, and the meal being eaten, drawn right after the
    table they lie on, tap hit test `at`), ui/orderBubbles.ts (an HTML bubble with the item's icon beside the
    guest's head, 44 px, dimmed when queued or carried, red border when the guest called for the order),
    render/customerViews.ts now takes any Walker (shop customers and guests; `sitFacing` for guests, `at` for
    taps). main.ts: the tavern block (tavernTap: guest with an order, coins or dish, brewing barrel),
    sounds 'clink' (an order lands) and 'murmur' (3 or more guests sit), the Map badge says "n waiting, n orders,
    n coin piles". A tap on a brewing barrel collects a ready brew (the brewing panel is part C).
  - Not changed in B: the GameState shape (SAVE_VERSION stays 20; the 12 -> 13 migration of part A already
    gives old saves the table, 2 stools and the barrel in the bag).
  - Checked with a headless browser (1000 x 700): a guest sits, orders, the avatar fetches the mug at the bar
    (it shows in the hands), puts it on the table, the guest drinks, leaves coins and the mug, a tap takes
    the coins (+gold, popup) and another clears the mug.
  - Tests: client/src/api/tavernAPI.test.ts (the chain through the API), tavern.test.ts (cell seats, facing),
    blocks.test.ts (seat_blocked).
- LOGO SPLASH (small step after the atmosphere step): client/src/assets/logo.gif is the owner's
  logo (256 x 256, animated GIF; never change or redraw it). The splash markup is in
  client/index.html (#splash, styled in style.css) so it shows before any JS; ui/splash.ts
  runSplash() pops, holds and fades it (config SPLASH_POP_MS 400, SPLASH_POP_FROM, SPLASH_HOLD_MS
  1500, SPLASH_FADE_MS 500, SPLASH_LOGO_PX, SPLASH_MARGIN_PX; reduced motion = fade only), a tap or
  key skips it (the event is swallowed), then the element is removed. splashBox (tested) picks x1 /
  x2 and whole device px. main.ts awaits it before character creation and before the first
  openRoom (so the camera intro starts after it). The logo is also the favicon (index.html) and the
  128 px picture at the top of Settings (settingsPanel.ts, .settings-logo).
- The pixel font draws a small "2" much like an "8" (for example the hotbar numbers and the
  gold). Worth checking when the art pass (step 6) happens.

## Shop, catalog, styles, hints (step 7)

- Step 7 (shop, gold, upgrades):
  - shared/data/styles.json (floor/wall styles: bare, wood_planks, stone_tiles, red_carpet;
    bare, plaster, wood_panels, brick; the crypt styles come in step 8). shared/data/furniture.json
    gained the shop types: counter (noPickup, not in the catalog), stall_table (3 slots, not in
    the catalog), shelf (3), display_case (4), sign and banner (wall items), shop_rug. All have
    category 'shop_furniture'. Lamp and plant are placeIn 'both' with appeal 4 and 3.
  - shared/src: styles.ts (STYLE_TYPES, findStyle, getStyle, stylePrice, styleAppeal), rng.ts
    (seededRng (mulberry32), rngInt, rngPick; for tests, tools and LocalGameAPI's debug loot),
    shop.ts (ShopState, emptyShop, slotItems, allSlots, slotAt, putOnShelf, takeFromShelf,
    setPrice, returnOrphanLoot, shopAppeal, customerIntervalMs, chooseCategory, rollTolerance,
    cheapestIn, decide, visit, recordSale, fillQueueMath (step 9d; was simulateShop), lootTypeId,
    lootCategory, lootBaseValue, typeName, typeBaseValue, validPrice), customers.ts (Customer,
    ShopEvent, stepShop (the live customers: timer, walk, decide, queue, pay), queueSpots,
    findCounter, tillPoint, repathCustomers, catchUpShop (step 9d), customerLook), economy.ts
    (catalogPrice, catalogTypes, buyCatalog, unlockStyle, applyStyle, isStyleUnlocked,
    upgradeCost, upgradeRoom), testState.ts (test helpers: ledgerGold,
    ledgerMaterials; not exported). furniture.ts gained canPickUp. newPlayer.ts gained
    addShopStartItems (save migration 2 -> 3).
  - client/src/render: styleArt.ts (floorTexture, wallTexture, stylePreviewUrl: code-drawn
    style art), slotGoods.ts (goods drawn small: at FurnitureType.slotSpots when facing down (the
    shelf's three boards, inside the display case), else spread along the top),
    customerViews.ts (CustomerViews: customers animated along their paths), lieArt.ts.
    ItemViews.setGoods draws the goods; wall items are in the objects layer.
  - client/src/ui: shelfPanel.ts, catalogPanel.ts, roomPanel.ts, shopFeedback.ts (sale floats,
    the hint box; the away summary is gone since step 9d). pixelIcons gained book, house and the reaction faces
    (big_smile, smile, shrug, frown). chatBubbles.addNode shows a reaction bubble.
  - tools/simulate-economy.ts (npm run simulate, uses tsx): cheap / fair / greedy prices, appeal
    0 and 60, 6 items, 1 h and 8 h; prints gold, items sold, time on the slot, blocked slot time.
    tools/tsconfig.json is part of npm run typecheck.
- SHOP (step 7):
  - GameState.shop (ShopState) holds only the FILLED slots { shelfUid, index, loot, price }; the
    slots themselves come from the placed items with type.slots > 0 in the shop room. A slot
    holds one unit. Putting a material on a slot takes it out of player.materials, putting a
    furniture item takes the item out of GameState.items (the slot keeps its uid and typeId);
    both through applyChange (reason 'shelf'), and taking back reverses it. The ledger's
    materials always add up to the bag. A shelf that leaves the shop (picked up, door zone on an
    upgrade) gives its goods back (returnOrphanLoot, run on every item change).
  - The customer timer (shop.nextCustomerInMs) only counts down while the shop has stock. A
    customer on the paying spot waits (phase 'pay') until ShopWorld.cashier is true; LocalGameAPI
    sets it from isServing(): the own avatar reached the spot behind the counter (api.serve,
    behindPoint = CASHIER_BEHIND_PX behind the back edge) and the counter has not moved since. Any
    new walk or sit ends serving. The 'paying' event starts the till animation (shopFeedback.ts
    createTillCoins, which also draws the coin marker while someone waits and nobody serves).
    Customers have negative ids. Gold comes in only when a customer pays at the till (ledger
    reason 'sale'). The queue is numbered 0, 1, 2 (0 = paying spot) every step; spots come from
    queueSpots (each a different free cell reachable from the door).
  - LocalGameAPI runs the shop: startClock() calls update() every SHOP_TICK_MS (100 ms); update
    steps stepShop to now and sends ShopEvents (customers, reaction, sale, slots) to onShop
    listeners. It saves when an event happened (not every step). A gap over
    SHOP_CATCH_UP_GAP_MS (10 s; also always when the game opens) uses catchUpShop (step 9d):
    nothing is sold; customers carrying an item stay, the others are gone, the queue fills up with
    fillQueueMath (at most QUEUE_MAX), and everyone in the line stands at their queue spot.
  - The shop is simulated wherever the player is; customers are only drawn in the shop room. A
    sale while in the hotel shows a toast.
  - Play mode: a tap on a table, shelf or case in the shop opens the shelf panel (no walking).
    A tap on the counter walks behind it (it shakes with a toast when there is no way). The shelf
    panel shows one card per slot: icon, name, sale history, Take, and a price row (− coin +).
    Build mode: as before (item menu); the counter's menu has no Pick up.
- CATALOG, STYLES, ROOMS (step 7): the Catalog button (book, key C) opens tabs Home, Shop and
  Decor; prices are baseValue * 3. Buying puts furniture in the bag, or unlocks a style
  (ledger reason 'style') and puts it on the room the player is in at once (applyStyle, free;
  change it back in the Room panel). The first catalog purchase of a game (furniture or style) goes
  straight into placing with a pop (Placer.pop / tick) if it fits the current room. The Room
  button (house) shows level, size, appeal (shop), Upgrade, and the floor and wall pickers:
  picking applies the style at once (free; that is the live preview). Upgrading reopens the
  room without the camera intro.
- BUYING ASKS FIRST (after step 8): every Catalog buy (furniture, floors, walls) and every room
  upgrade opens ui/confirmBuy.ts first: a centered "Buy this?" panel over a dim shade with the
  picture, name, what it does and the price; Cancel / Buy for N. Enter buys; Escape, ✗ or a tap on
  the shade cancels (it takes those keys before the panels and the chat do).
- HINTS (step 7): config HINTS, GameState.hintsDone counts the finished ones, shown one at a
  time in the hint box under the info panel. The hint stays until the player taps it ("tap
  to continue ▸"); a tapped hint stays away until the next one comes or the player taps the
  quest button (after step 8): the scroll icon at the TOP of the right-edge column, hidden when
  there is no quest, selected ('on') while the quest card shows, and blinking warm ('glow') while
  a quest is still going but its card is closed (HintBox.toggle / onChange in shopFeedback.ts).
  The quest card (.quest-card) says "Quest n of N" (N = HINTS.length, 5 since step 9b: the farm quest "plant your first turnip" is number 5), the task and "tap to hide". It opens to the
  left of the quest button with a small tail pointing at it; when that would overlap the
  top-left info column (phones) it goes under that column instead, without the tail. It steps
  aside while a side panel is open (setCovered). It pops in and out smoothly like the panels
  (.opening / .closing: scale 0.95 <-> 1 with a fade, QUEST_CARD_POP_MS 120 ms, off with
  prefers-reduced-motion; step 9d fixed the stutter: it grew from scale 0.6 in 4 big steps over
  350 ms, about 30 px per frame, and faded out over 900 ms). 1 is done by the first buy (a style as the first
  buy also skips 2), 2 by placing an inventory item, 3 by putting an item on a slot.
- AFTER 7b (playtest fixes): customers.ts phases enter, browse, decide, queue, pay, paid,
  leave; Customer gains speed, shelfUid, browsing, looks; ShopEvent 'thinking' (the "..." bubble
  for ms). Config: CUSTOMER_WALK_SPEED, CUSTOMER_SPEED_VARIATION, CUSTOMER_ENTER_PAUSE_MS,
  CUSTOMER_BROWSE_MIN_MS / MAX_MS, CUSTOMER_SECOND_LOOK_CHANCE, CUSTOMER_AFTER_PAY_MS,
  CUSTOMER_MAX_IN_SHOP. CustomerViews walks each customer at its own speed. Character creation
  (newGame.ts makeCharacter, .charmaker CSS) and lookPickers.ts use tabs (Body, Hair, Top,
  Bottoms, Shoes); the preview stays in view. Customers in an old save are settled when the game
  opens, so no save migration was needed.

## Room shapes, character creation, new-game intro (step 7b)

- STEP 7b (room shapes, character creation, intro):
  - shared/data/roomShapes.json, shared/data/clothing.json. room.ts now: ROOM_SHAPES,
    getRoomShape, shapesFor, defaultShape, boundsOf, createRoom(..., shape), roomAtLevel,
    floorRects, floorRect (the bounding box), doorX, doorY, pointOnFloor, wallBands (every up
    edge), wallBandRect (the first band, old code), borderRects (a 16 px ring of cells around
    the floor and bands, not above bands, gap at the door), doorRect, doorZoneRect,
    roomBoundsRect, rectInsideFloor (fully inside the union; the shape's rectangles never
    overlap). The old left/right/bottomBorderRects and config ROOM_SIZES are gone; config
    ROOM_GRID = 16.
  - Rules that used one rectangle now use the union: the nav grid (a cell is free only if it is
    fully on the floor), canPlace, doorPoint, the customers' way in and out, wall items
    (snapToWallBand: a wall item's anchor y is the bottom of the nearest band, and it must fit on
    that band; any band, also an inner one), upgrades (roomAtLevel). The camera uses
    roomBoundsRect and fitZoom as before.
  - clothing.ts: CLOTHING, getClothing, selectableClothing(slot, unlocked), SLOT_FIELD,
    lookAllowed, cleanDisplayName. newPlayer.ts: NewPlayerConfig gains hotelShape and
    shopShape; NewPlayerChoice; configForChoice (checks the name, look and shapes). GameState
    gains playerCreated (false until character creation is done). GameAPI gains needsNewPlayer
    and createPlayer(choice); LocalGameAPI.setLook only takes allowed looks; newGame() leaves a
    default state with playerCreated false, so the reload starts character creation.
  - client: render/avatarParts.ts (avatarBoxes, avatarParts, sitParts, drawAvatarOnCanvas;
    pure, no Pixi; the clothing boxes), ui/lookPickers.ts (the shared pickers),
    ui/newGame.ts (runNewGameSetup: character, hotel shape, shop shape; createAvatarPreview,
    shapePreview), ui/coinFly.ts (flyCoin), avatarPanel.ts uses the pickers. ItemViews.pop(uid)
    (POP_MS boing + dust puff). main.ts playNewGameIntro (newIntro state hides the start items
    and holds the gold and the hint; a full-screen .intro-skip layer takes the skipping tap).
    roomView draws one floor sprite per rectangle (texture lined up with the world), a wall band
    sprite per band, and the border ring.
- The start look (config START_LOOK): skin 30, hair 5, short hair, long sleeves (shirt 7),
  trousers (legs 23), shoes 6. The box avatar lives in render/avatarParts.ts now.

## Shop life (step 9d)
- STEP S1 REMOVED the loot customers described here (customers.ts, the plans, the till, the queue, slots and prices). Read the S1 section at the end first.

- STEP 9d (shop life; owner's decisions in section 9: NO AUTO-SELLING, natural customers, talk,
  take and give):
  - Data: shared/data/npcLines.json (moments enter, browse, cheap, fair, high, too_high, queue,
    pay, leave, lovely, empty; 6+ original lines each, <= NPC_LINE_MAX 40 characters; tested).
  - shared/src/npcTalk.ts: NPC_LINES, NpcMoment, CustomerKind, reactionMoment, pickLine (never the
    last index), talkChance (TALK_CHANCE x CHATTY_TALK / HURRIED_TALK), maybeSay. ShopState.lastLines.
  - shop.ts: fillQueueMath(shop, appeal, waiting, elapsedMs, rng) -> { shop, arrivals } replaces
    simulateShop (no gold; at most QUEUE_MAX wait). economy.ts lost catchUpShop; customers.ts has
    catchUpShop(state, world, at, rng) (no settleCustomers any more: nobody pays without the player).
  - customers.ts: Customer gained kind, looksMax, decorLeft, decorUid, seat, sitChecked, callInMs;
    phase 'admire' (looking at a decoration: shopDecorations = shop items with appeal, no slots,
    not the counter); customerLook(id) (seeded, free clothing + LOOK_COLORS; CUSTOMER_LOOKS is gone),
    rollKind, waitingCount, customerAvatar state 'sit'. In the line customers face the counter;
    from spot 1 on one may sit (CUSTOMER_SIT_CHANCE, a free 'sit' seat within CUSTOMER_SEAT_NEAR_PX,
    not the player's: ShopWorld.seatsTaken; LocalGameAPI.sit counts customer seats as taken) and
    stands up for spot 0. The payer waits forever and calls out (CUSTOMER_CALL_AFTER_MS, then every
    CUSTOMER_CALL_EVERY_MS). After paying `carrying` is null (the client keeps the item in their
    hands). Events: 'say' { customerId, text }; 'reaction' gained line? and took? { shelfUid, index,
    loot }. Config section "Shop life (step 9d)".
  - client: render/itemHops.ts (ItemHops in RoomView.markerLayer: arc hops, `stay` for the item on
    the counter, hopPoint), render/avatarSprite.ts (held-item layer: setHeld, handOffset; gestures
    reach / nod / hand: gesture(), gestureOffset), render/customerViews.ts (sitting on seats with the
    seat's depth, held items, hold(), gesture(), handPoint(), heldOf()), render/slotGoods.ts drawGood.
    main.ts: 'say' and reaction lines as bubbles (.npc-line), the take / pay / give hops, the
    player's hand-over at a sale, the "n waiting" badge on the Map button (.map-badge) and the
    Shop card (PlaceCard.badge). The "while you were away" summary is gone (GameAPI
    takeAwaySummary, AwaySummary, showAwaySummary, .away-panel removed).
  - tools/simulate-economy.ts: the new rule (the player serves the line every 5 / 30 / 120 / 480
    min over 8 h; gold, sold, minutes lost to a full line).
  - Tests: npcTalk.test.ts, customers.test.ts (catch-up, full line, looks, talk, decorations,
    sitting), shop.test.ts (fillQueueMath), save.test.ts (migration 8), localGameAPI.test.ts.

## Fix list after 9d (nav, natural customers, staff only, chests)

- FIX LIST AFTER 9d (owner's playtest):
  - Nav: NAV_CELL 8, AVATAR_RADIUS 4 (see NAVIGATION). queueSpots keeps spots QUEUE_MIN_GAP_PX
    apart (cells are small now) and is cached per grid.
  - NATURAL CUSTOMERS (shared/src/customerPlan.ts + customers.ts): no fixed route. Every visitor
    gets a plan (Customer.plan, step, doing) from planVisit(rng, kind, buys, lastPlan): small
    behaviours picked by weight (config ACT_WEIGHTS x ACT_KIND_BONUS per kind; how many:
    BUYER_ACTS / WINDOW_ACTS): wander (a random free spot, stand a moment), decor (a random
    decoration, never the one before), goods (a look at a stocked table / shelf / case), talk (walk
    next to another standing customer; they face each other, 2 to 3 bubbles in turns: lines
    smalltalk, smalltalk_reply, smalltalk_end; the other one is held with holdMs), remark (a
    'remark' line to nobody), sit (a free seat for 3 to 6 s). Never the same behaviour twice in a
    row, and never the same plan as the visitor before (ShopState.lastPlan). A buyer's plan ends
    with 'goods' = the look they decide at (phase 'browse' -> 'decide' as before); what cannot be
    done now becomes a remark or a wander. Phases: enter, act, follow, browse, decide, queue, pay,
    paid, leave ('admire' and looks / looksMax / decorLeft are gone).
  - Window-shoppers (Customer.buys false; WINDOW_SHOPPER_CHANCE): only small behaviours, maybe a
    'window' line, then out; no decision, no reaction face, nothing counted. Pairs (PAIR_CHANCE):
    a friend (followId, phase 'follow', buys false) comes in behind the other, stays PAIR_NEAR_PX
    beside where they go, and their plan gets a 'talk' (with the friend first). Limits:
    CUSTOMER_MAX_IN_SHOP 5 NPCs; a buyer only comes while buyerCount (buyers not yet paid) <
    QUEUE_MAX, so at most 3 wait at the till; with a full line only window-shoppers come
    (WINDOW_SHOPPER_WHEN_FULL_CHANCE). The first visitor of a game is always a buyer.
  - STAFF ONLY: furniture.ts staffZone (the strip behind the counter, STAFF_ZONE_DEPTH_PX deep,
    STAFF_ZONE_SIDE_PX wider on each side). customerPlan.ts npcGrid = the room's grid with those
    cells blocked (cached); EVERY customer path, wander spot, queue spot and seat uses it
    (npcPath: a blocked or unreachable goal ends at the nearest free cell they can reach, so a
    decoration behind the counter is looked at from the customer side). The player's grid is
    unchanged.
  - npcLines.json gained smalltalk, smalltalk_reply, smalltalk_end, remark, window.
  - Lighting: the indoor look stays as it was (owner: "keep it"); outdoors has daylight (see
    ATMOSPHERE). Backdrop: grass and trees outdoors, calmer planks indoors.
  - UI: Catalog in the column, Bag at the hotbar (see UI LAYOUT RULE; docs/UI-REFERENCE.md).
  - Dungeon chests are spread (generate.ts chestSpotOk, blocksFromRect; config CHEST_SPACING 3,
    CHEST_SPAWN_ROOM_GAP 3, diagonals count as 1): at least 3 blocks from the spawn room and from
    each other; a floor too small for that relaxes it by 1 or 2 blocks (never under 2).
  - Tests: nav.test.ts (24 px gap, 12 px gap, speed), customerPlan.test.ts (the picker, the staff
    grid), customers.test.ts (staff only, natural customers, window-shoppers, talk and pairs),
    generate.test.ts (chest spread), save.test.ts (migration 9).

## Dungeon logic (step 8)

- Step 8 (dungeon logic; everything pure, in shared/):
  - Data: shared/data/loot.json (wooden_chest 2 rolls, golden_chest 3, enemy_rare (70% crystal,
    30% crypt furniture), boss (1-2 throne_piece)), levels.json (maxLevel 8, totalXp per level),
    gear.json (iron_sword, leather_armor, health_potion: prices, effects, potion heal / cooldown /
    carryMax 3), recipes.json (the 7 recipes; inputs as { material: qty }; makesKind furniture,
    floor or wall). furniture.json gained the crypt furniture (category 'crypt_furniture', theme
    'crypt', inCatalog false, placeIn both): bone_chair (1 seat), skull_lamp (onSurface),
    coffin_table (surface), wall_torch (wall), bone_throne (1 seat). styles.json gained
    crypt_flagstones and bone_wall (inCatalog false; the client draws them bare until step 6/9).
    materials.json gained throne_piece (10). The gear prices, potion numbers and level thresholds
    are no longer in config.ts (they live in the data files).
  - shared/src: levels.ts (MAX_LEVEL, LEVEL_TOTAL_XP, levelForXp, addXp (returns the player with
    the new level, max 8), xpForNextLevel, maxHpAt, attackBonusAt), gear.ts (GEAR_TYPES, getGear,
    POTION, ownedWeapon, ownedArmor), crafting.ts (RECIPES, getRecipe, canCraft, craft(recipe,
    state, at): ledger reason 'craft'; a style recipe unlocks the style), economy.ts buyGear (gear
    once, ledger 'blacksmith'; a potion while potions < 3, ledger 'potion').
  - shared/src/dungeon (exported from the shared index): run.ts (DungeonMap, Enemy, Chest,
    BagItem, RunBag, RunPlayer, RunEvent, DungeonRun, DungeonInput, combatStats, newRun), grid.ts
    (isFloorBlock, blockCenter, blockAt, onFloor, dungeonNavGrid: the shared NavGrid with 16 px
    cells (DUNGEON_NAV_CELL, its own number), a cell is blocked on a wall block, NO avatar radius because corridors are 1 block wide;
    cached per map), generate.ts (floorRng(seed, n), enemyHp, makeEnemy, blockDistances,
    generateFloor(seed, n, round) -> { map, enemies, chests }), loot.ts (LOOT_TABLES, getLootTable,
    rollDrop, rollLoot), runBag.ts (addToBag (12 slots, materials stack to 10, gold no slot, the
    rest is left behind), bagLoot), step.ts (step, isPaused, exitChoices, distance), bank.ts
    (runIsFree, startRun (pays the key unless gold < 10, takes the potions along), finishRun
    (ledger 'dungeon_bank', addXp, potions back)). testRun.ts holds test helpers (not exported).
  - tools/simulate-dungeon.ts (npm run simulate:dungeon [runs] [round]): the bot of step 8 at
    350 / 500 / 700 ms and 500 ms with sword and armor, both rounds.
- DUNGEON (step 8):
  - The dungeon never uses room shapes: its own 40 x 40 grid of 32 px blocks (DungeonMap.blocks,
    row-major). Positions are world px. Room 0 is the spawn room (no enemies, no chests). Rooms keep
    one wall block between them; each is joined to the nearest earlier room by an L corridor. The
    exit is the room block farthest (walking) from the spawn. One thing per block. The boss floor
    (round 2, floor 3) has the Bone King in the exit room and a golden chest next to the exit (no
    random golden chest there).
  - step(run, inputs, dtMs, rng): inputs first (at time run.timeMs + run.carryMs, exact), then
    whole 100 ms ticks; the rest waits in carryMs. Tick order: player walks (re-paths to a target
    enemy), a pending hit lands, chests open / mimics wake (CHEST_OPEN_REACH), the exit check
    (pauses: status 'exit_choice', nothing moves until choose_exit), then each enemy, then death.
    The player's attack and potion cooldowns are absolute times (attackReadyAt, potionReadyAt), so
    350 ms is exact; enemy timers count down per tick. Hit reach PLAYER_ATTACK_REACH (40) center to
    center. A click on an enemy during the cooldown is ignored as a hit (the player still walks
    there). Enemies: wind-up 300 ms within ATTACK_REACH, the hit (or a miss beyond 48 px), then
    their full attack cooldown (attackEveryMs); they stop ENEMY_STOP_PX from the player; straight
    chase with line of sight, else a nav path every ENEMY_REPATH_MS; bats move in a random direction
    half the time. A mimic becomes a skeleton (id MIMIC_ID_BASE + chest id) with the floor's hp.
  - Banking: run.bag is at risk, run.banked is safe, run.lost keeps what died or was left behind.
    Leaving and killing the Bone King move the bag to banked (the run goes on after the boss, so the
    golden chest can still be opened). Death: the bag is lost, half of its gold (rounded down) is
    kept. Xp counts at the kill (run.player.xp, run.xpGained) and is kept after death. Level up:
    full heal, new max hp and attack. Stairs: +30% of max hp (rounded). Potions taken along at
    startRun come back at finishRun (unused ones; also after death).
  - Every kill rolls RARE_DROP_CHANCE for enemy_rare; the boss also rolls 'boss'; a mimic gives a
    golden chest's loot.
- Loot values in loot.json stay as they are until the owner tunes them after playing step 9.
- Step 8 balance (npm run simulate:dungeon): round 1 (the current DUNGEON_ROUND) is easy (about
  100% survival); the survival targets are for round 2.

## The dungeon in the game (step 9)

- Step 9 (the dungeon in the game):
  - shared: GameState.run, api.ts RunView / RunResult / RunUpdate and the dungeon methods,
    DungeonRun.lastHitBy, the 'mimic' event's chestId, config MIMIC_WAKE_MS, RUN_SAVE_EVERY_MS,
    DUNGEON_HINT, the dungeon view numbers (DUNGEON_LIGHT_PX ... LEVEL_FLASH_MS).
  - client/src/dungeon: dungeonScreen.ts (DungeonScreen: the run loop, taps, effects, HUD,
    screens), dungeonView.ts (DungeonView), dungeonArt.ts (drawBlocks, drawExit, drawEnemy,
    drawChest, ENEMY_HEIGHT), fog.ts (litBlocks, blockIndex, FogMemory; tested), floatTexts.ts.
  - client/src/ui: runBar.ts (the 12-slot run bag, run gold, potion button), runScreens.ts
    (showResume, showExitChoice, showRunResult, bagLines, flashScreen), workshopPanel.ts (tabs
    Crafting and Blacksmith). infoPanel.ts gained setStats (level + xp bar, always) and setRun
    (floor name and hp bar in the dungeon; the room switcher hides). pixelIcons gained dungeon,
    workshop, sword, armor, potion, heart. confirmBuy takes price null (free). PanelName gained
    'workshop'. Side column (since step 9b): Quest, Map, Bag, Build, Dungeon (badge: the key cost or 'free'), Catalog,
    Workshop, Room, Avatar, Chat, Settings.
  - client/src/api/dungeonAPI.test.ts: the step 9 API tests.
- DUNGEON IN THE GAME (step 9):
  - GameState.run holds the run in progress (saved; a reload resumes it). GameAPI: getRun ({ run,
    paused }), dungeonStart (startRun: the key, the potions along; marks the dungeon hint done),
    dungeonInput (step with dt 0: applied at once, at the exact run time), dungeonAdvance(dtMs)
    (step; the rest of a tick stays in run.carryMs), dungeonPause / dungeonResume, craft, buyGear.
    A run loaded from a save is paused until dungeonResume. A run that ends ('left' / 'dead') is
    banked at once (finishRun) and removed from the state, so it is banked exactly once; the
    update carries a RunResult for the summary. LocalGameAPI saves the run when something happened
    (any event but a wind-up) and at least every RUN_SAVE_EVERY_MS of run time. The step rng is
    LocalGameAPI's rng (Math.random in the browser); the floor comes from the seed.
  - The client (dungeon/dungeonScreen.ts) hands every frame's time to dungeonAdvance, one call at
    a time (time that passes meanwhile goes into the next call: no tick is skipped). It stops the
    run (halted) while the Resume panel, the exit choice or the result screen shows; a hidden tab
    pauses the run and asks for Resume. main.ts setDungeonMode: the root gets .in-dungeon (CSS hides
    the .room-only side buttons, the quest card, the hotbar, the build frame and bubbles), the room
    world hides, the run bar shows. The camera control routes to the dungeon (camera follows the
    player; pinch / wheel only change the zoom; drags do nothing). After the result screen the
    player goes back to the room they came from (currentRoomId is unchanged by a run).
  - Drawing (dungeon/dungeonView.ts, dungeonArt.ts): floor blocks dark blue, wall blocks next to
    the floor with a stone top and, with floor below, a darker DUNGEON front face (14 px); deep wall
    is not drawn (black). One DepthLayer for the player, enemies and chests (feet y, then x, then
    id). Positions are drawn between the last two ticks (carryMs / 100). Fog (dungeon/fog.ts):
    lit within DUNGEON_LIGHT_PX, seen = dim (DUNGEON_SEEN_DARK), else black; enemies only on lit
    blocks, chests and the exit once seen. Enemies blink red during the wind-up, flash white when
    hit, show an hp bar once hurt. The golden chest has a pulsing warm glow. A mimic is drawn as
    an open chest with teeth; it waits MIMIC_WAKE_MS before its first wind-up. A cooldown ring
    shows above the player's head. Floating text (dungeon/floatTexts.ts): damage, drops, '+xp',
    'dodged!'. Screen shake on hits (HIT_SHAKE_PX) and when hurt (HURT_SHAKE_PX).
  - Taps: an enemy (lit, generous hit circle) = click_enemy; an unopened chest = walk onto it;
    else walk there. Q or the potion button drinks.
  - Zoom: max(DUNGEON_DEVICE_PX_PER_ART_PX, round(DUNGEON_CSS_PX_PER_ART_PX * dpr)) device px per
    art px, settled like the rooms.
  - The dungeon hint (HINTS[DUNGEON_HINT], "Quest 4 of 5") only shows while the shop has nothing
    for sale; the Dungeon button glows while it shows. Starting a run finishes it.
- The debug "Give random loot" button is gone (step 9: the shop sells real loot).
  LocalGameAPI.debugGiveFurniture is for tests only.

## Farm and cooking (step 9b)

- CHANGED IN K1 (see the K1 section at the end): the cooking POT is gone; you cook on a STOVE in the tavern, in real time (cook() is replaced by startCook / collectCook). Read the K1 section first.
- CHANGED IN BG6 (see the BG6 section at the end): the fixed plots, Plot / FarmState, plantPlot / harvestPlot and GameState.farm are GONE (seeds are planted on soil cells and punched, Room.plants). The cooking pot, crops, food, cooking and the lunch box below still hold. Read the BG6 section first.

- Step 9b (farm and cooking, section 10b):
  - Data: shared/data/crops.json (turnip, potato, carrot, pumpkin, glowcap: seed id and name,
    seedPrice (null = not sold: the glowcap spore), seedValue, growMinutes, baseValue, colours),
    shared/data/food.json (the 5 recipes: inputs, effect { kind: heal | attack | max_hp |
    attack_cooldown, amount }, baseValue). roomShapes.json gained the 'farm' shape (kind 'farm',
    576x384, 704x480, 832x576); styles.json gained grass (floor) and hedge (wall), not in the
    catalog. Owner may tune: the food baseValues (a bit above their ingredients), seedValue = the
    seed price (spore 12) were chosen by the AI; the brief gives none.
  - Stackable goods: MaterialId now covers the dungeon materials plus seeds, crops and food
    (types.ts BaseMaterialId, SeedId, CropId, FoodId; MaterialType.group 'material' | 'seed' |
    'crop' | 'food'). materials.ts builds MATERIAL_TYPES from materials.json + crops.json +
    food.json and has CROP_TYPES, FOOD_TYPES, materialGroup, isSeedId, isFoodId, cropOfSeed,
    getCropType, getFoodType. They all live in player.materials, stack in the bag's Materials tab,
    go on shop slots (shop.ts lootCategory: crops and food = new category 'food', seeds =
    'materials') and through the ledger.
  - shared/src: farmLayout.ts (farmPlotCount, plotRect, plotRects, plotCenter, potRect,
    fixedBlockers (the pot), noPlaceRects (plots + pot), plotAt), farm.ts (Plot { crop,
    plantedAt }, FarmState { roomId, plots }, emptyFarm, growPlots, growMs, plant, stageOf (sprout
    for the first half of the time, half, ripe), ripeInMs, harvest (HARVEST_MIN..MAX), plantPlot
    (ledger 'plant'), harvestPlot (ledger 'harvest'), seedsForSale, buySeeds (ledger 'seeds'),
    farmCounts), cooking.ts (canCook, cook: ledger 'cook'). Config: FARM_UPGRADE_COST (200, 600),
    FARM_PLOTS (20 top-left corners, all inside the level 1 farm), FARM_PLOTS_PER_LEVEL (6, 12,
    20), FARM_PLOT_SIZE 32, COOKING_POT (fixed spot), SEED_PACK 5, LUNCH_BOX_MAX 3,
    GLOWCAP_SPORE_CHANCE 0.05, MINE_UNLOCK_LEVEL 3, START_FARM_ROOM_ID 3, FARM_HINT 4.
  - The farm is a Room (kind 'farm') in GameState.rooms plus GameState.farm (the plots) and
    Player.farmRoomId. createNewPlayer makes it (level 1, 6 empty plots). upgradeRoom works for it
    (upgradeCost uses FARM_UPGRADE_COST; growPlots adds empty plots; furniture standing on a new
    plot goes back to the bag, like the door zone). fitsRoomKind: the farm takes home furniture
    (placeIn 'hotel' or 'both'). canPlace refuses any footprint (rugs too) over a plot or the
    pot. furniture.ts roomBlockers(room, items) = itemBlockers + the pot: use it for nav grids.
  - Dungeon: RunPlayer gained food (the lunch box), buffs (FoodBuff 'attack' | 'max_hp' |
    'attack_cooldown') and attackCooldownMs (350, or 300 with the broth). Input { t: 'eat' } eats
    the FIRST food in the box that does something now (healing food: when hurt and the potion
    cooldown is ready, and it starts that cooldown; a buff: when that kind is not taken yet);
    food that would do nothing stays in the box. Event 'eat'. A level up keeps the pie's +10 max
    hp. Death empties the box into run.lost. bank.ts packLunch / startRun(state, seed, at, round,
    lunch) (ledger 'lunch_box'); finishRun gives back the food not eaten. A chest that opens rolls
    GLOWCAP_SPORE_CHANCE for one glowcap_spore (also an extra rng call).
  - bag.ts: fitsArea(area, id): the hotbar takes furniture AND seeds. A seed type the player gets
    for the first time goes to a free hotbar slot (else the Materials tab). moveSlot checks both
    ids of a swap; hotbarToBag puts a seed back in the Materials tab.
  - GameAPI: getFarm (FarmView { roomId, level, plots, at }), plant, harvest (HarvestResult),
    buySeeds, cook, dungeonStart(lunch). Planting finishes the farm hint.
  - client: farm/farmScreen.ts (FarmScreen: plots on the rug layer, the pot in the depth-sorted
    objects, ripe markers in RoomView.markerLayer; play mode taps: empty plot = walk there and plant
    (pickSeed: the selected hotbar seed, else the first seed the player has), ripe plot = walk and
    harvest, growing plot = "ripe in n min", the pot = the Cooking panel; the action happens in
    arrived() when the walk ends), farm/farmArt.ts (drawPlot, drawCrop, drawPot, drawRipeMarker).
    ui/travelPanel.ts (the Map panel: cards Hotel, Shop, Farm, Mine (locked: "Opens at level 3",
    since step 9c it opens the mine), Dungeon), ui/cookingPanel.ts (foodEffectText),
    ui/lunchPicker.ts (in the dungeon's "Enter this?" panel: confirmBuy gained `extra`). Catalog
    gained the Seeds tab (Buy = 1, xN = SEED_PACK, both ask first). The run bar gained the food
    button (E key). The hotbar shows seeds (tap = pick that seed). styleArt draws grass and hedge.
    infoPanel: the Hotel / Shop switcher is gone (ROOM_NAMES); the Map button sits under the quest
    button. The Room panel on the farm shows level, plots and Upgrade (no style pickers).
  - Tests: shared/src/farm.test.ts, cooking.test.ts, dungeon/food.test.ts, bag.test.ts (seeds),
    save.test.ts (migration 6), client/src/api/farmAPI.test.ts (the whole loop through the API).

## Mine and forge (step 9c)

- Step 9c (mine and forge, section 10c):
  - Data: shared/data/forge.json (orePerBar 3; smelting copper/iron/mithril bar with fees 2/4/8;
    pieces: copper_sword, iron_sword, mithril_sword (weapon), leather_armor, iron_armor,
    mithril_armor (armor), steel_pickaxe (pickaxe), each with `needs` (the piece it replaces, null =
    first tier) and `bars`). gear.json now holds only the health potion. materials.json gained
    copper_ore 5, iron_ore 8, mithril_ore 15, copper_bar 18, iron_bar 30, mithril_bar 55, gem 60
    (group 'material', so shop category 'materials'; ore and bar values chosen by the AI, the
    owner may tune them). types.ts: OreId, BarId, GearId (the 7 pieces), Player.mineVisits, ledger
    reasons 'smelt', 'forge', 'mine_bank'.
  - gear.ts: GEAR_PIECES, getPiece, ownedPiece(gear, slot), ownedWeapon / ownedArmor /
    ownedPickaxe (Player.gear holds at most one piece per slot; old saves' iron_sword and
    leather_armor ARE the iron sword and leather armor tiers: no gear migration). The iron sword is
    7-9 now (was 6-8). forge.ts: FORGE, smeltRecipe, smelt (ledger 'smelt'), nextPiece, canForge,
    forgePiece (the next piece of its slot only; replaces `needs`; ledger 'forge'). economy.ts
    buyGear sells potions only.
  - The mine reuses the dungeon: a mine visit is a DungeonRun with place 'mine' (crypt runs have
    place 'crypt'). generate.ts: the layout code takes a rules object (generateLayout; crypt
    floors keep exactly the same rng order); generateMine(seed, visit): MINE_ROOMS_MIN..MAX rooms,
    0..MINE_ENEMIES_PER_ROOM_MAX slime or bat per room (not the spawn room), no chests, no exit
    (map.exit = NO_EXIT, off the map), MINE_ROCKS_PER_ROOM_MIN..MAX rocks per room (rollRockKind by
    ROCK_WEIGHTS; mithril from MITHRIL_FROM_VISIT). run.ts: Rock { id, kind, hitsLeft, x, y },
    DungeonRun.place / rocks / lanternEndsAt, RunPlayer.targetRockId / pendingSwing / pickReadyAt /
    hitsPerSwing / minesMithril, newMineRun, inputs click_rock and leave (mine only), events
    swing, too_hard, rock_broken, lantern_out. step.ts: click_rock works like click_enemy (walk
    within MINE_REACH, one swing per tap, PICKAXE_COOLDOWN_MS); mithril without the steel pickaxe =
    'too_hard'; a broken rock gives ROCK_ORE_MIN..MAX ore + GEM_CHANCE gem into the run bag; the
    lantern (MINE_LANTERN_MS of run time) ends the visit like leaving; mine kills give xp but no rare
    drop; 0 hp in the mine (carriedOut) loses floor(half) of each ore, keeps the rest, gems and
    potions. bank.ts startMine (free, level >= MINE_UNLOCK_LEVEL, potions along, mineVisits + 1);
    finishRun banks a mine visit with ledger 'mine_bank'.
  - Config: MINE_LANTERN_MS, MINE_ROOMS_*, MINE_ENEMIES, MINE_ENEMIES_PER_ROOM_MAX,
    MINE_ROCKS_PER_ROOM_*, RockKind, ROCK_HITS, ROCK_WEIGHTS, MITHRIL_FROM_VISIT, ROCK_ORE_*,
    GEM_CHANCE, PICKAXE_COOLDOWN_MS, MINE_REACH, MINE_DEATH_ORE_LOSS, MINE_HINT 5 (HINTS[5]: the
    mine opens; LocalGameAPI only shows it from MINE_UNLOCK_LEVEL; going in finishes it; the Map
    button glows while it shows). SAVE_VERSION 8.
  - GameAPI: mineStart, smelt, forge. RunResult gained place and lanternOut. A mine visit runs
    through getRun / dungeonInput / dungeonAdvance and the same DungeonScreen as the dungeon.
  - client: the Map's Mine card opens the visit (free; "Enter this?" first). dungeonArt.ts
    drawBlocks(map, place) (mine: grey rock walls, brown-grey floor, warm wall lanterns), drawRock
    (grey boulder with ore-coloured flecks, cracks per hit), ROCK_HEIGHT. DungeonView: rocks in the
    depth list (seen = drawn, shake when hit, rockAt for taps), no exit stairs in the mine, the ring
    shows the pickaxe cooldown too. DungeonScreen: taps on rocks, leave(), effects for the new
    events. infoPanel: "Mine" and the lantern bar (pixel icon 'lantern'). runBar: in the mine the
    food button and run gold hide and a Leave button shows. runScreens: mine titles (back, lantern
    out, carried out). workshopPanel: the Forge tab (smelting | the gear tree per slot: start
    piece, tiers, current highlighted, next with bars and Forge; .wide panel on desktop, stacked
    on a phone); the Blacksmith tab sells potions only.
  - tools/simulate-dungeon.ts: the bot also eats food; a table of survival per gear tier
    (starting, copper, iron, mithril sword + armor) at 350 / 500 / 700 ms, without and with a lunch
    box (carrot soup + 2 potato stews). Round 2, 300 runs (step 9c): starting 90 / 65 / 45%,
    copper 99 / 93 / 70%, iron 100 / 100 / 99%, mithril 100%; with food: starting 100 / 98 / 82%,
    copper 100 / 100 / 99%, iron and mithril 100%. Round 1 is 100% everywhere.
  - Tests: shared/src/dungeon/mine.test.ts, gear.test.ts (forge), save.test.ts (migration 7),
    client/src/api/mineAPI.test.ts.

## Ranks and the Book (step 9e)

- STEP 9e (ranks and the collection book; owner's decisions in sections 7 and 10):
  - Ranks: types.ts Rank ('common' | 'rare' | 'ultra_rare' | 'legendary'; Rarity is gone).
    FurnitureType.rank and MaterialType.rank; the data files carry `rank` (furniture.json,
    materials.json, crops.json (crop and seed share it), food.json). The crypt furniture is
    ultra_rare (it comes from the ultra rare chest rows), the bone throne legendary; the ranks of
    materials, ores, bars, crops and food were chosen by the AI (the owner may tune them).
    shared/src/ranks.ts: RANKS, RANK_NAMES, rankOf(id), sparkles, rankWeights, rollRank (a rank
    that cannot come falls to the next lower one). Config: RANK_COLORS, RANK_WEIGHTS, SPARKLE_MS,
    BOOK_REWARD_STEPS.
  - Loot (dungeon/loot.ts, loot.json): LootDrop.rank, LootTable.rankMultiplier, tableRanks,
    rankChances, rollDrop (rank first, then a weighted pick in that rank; returns the rank).
    Tables: wooden_chest, golden_chest, boss, and one per enemy type (ENEMY_TABLES: slime, bat,
    skeleton, mimic, bone_king; the old enemy_rare table is gone). step.ts enemyTypeOf (the kind,
    or 'mimic'); a kill rolls RARE_DROP_CHANCE for the enemy's table (the Bone King always; not
    in the mine). The 'loot' event carries `rank` when above common; the 'kill' event `mimic`.
    20 new materials (types.ts EnemyDropId) and 5 new crypt furniture types with recipes
    (slime_jar, bat_wing_fan, skull_trophy, mimic_chest "Toothy chest", kings_banner).
  - The seen list: Player.seen (SeenMap: id -> { count, firstSeenAt }), kept right in two places
    only: ledger.ts applyChange (every material or furniture gained; not reason 'shelf', and not
    Change.notFound = food brought home from a run) and bank.ts finishRun (DungeonRun.kills and
    .met, keys 'enemy:<type>', count = kills; kept after death like xp). An enemy is met when it
    notices the player (chase range) or is killed. shared/src/seen.ts: enemyKey, addSeen,
    addSeenAll, isSeen, seenCount, ownedFinds. createNewPlayer marks the start items.
  - The Book: shared/src/book.ts (BOOK_TABS, bookEntries(tab), sourceOf(id) ("Drops from: Slime",
    "Dungeon chests", "Catalog", "Crafted", "Farm", "Cooked", "Mine", "Forge", "Your shop"),
    bookProgress, bookTotal, newEntries, BOOK_REWARDS (shared/data/bookRewards.json: per tab
    { percent, gold, hat: null }; step 9g fills in the hats), bookRewards (locked / ready /
    taken), claimBookReward (ledger reason 'book_reward'; Player.bookRewards '<tab>:<percent>'),
    openBook (Player.bookOpenedAt)). GameAPI: bookOpened, claimBookReward; the panel reads
    Player from getPlayer.
  - client: ui/bookPanel.ts (the panel; enemy pictures are small pixel maps in code), ui/rank.ts
    (applyRankColors puts --rank-* on the UI root; setRank, rankName), the rank classes in ui.css
    (.rank-<rank>, .rank-name, .slot.rank-*), used by the hotbar, bag, run bag, catalog cards,
    shelf panel, crafting, cooking and the run result lists. floatTexts.add(..., rank): rank
    colour and the sparkle. pixelIcons 'journal'; PanelName 'book'; sideButtons: Book in the More
    grid, key J, setBookDot (the red .new-dot on Book and More).
  - tools/simulate-dungeon.ts prints the average kills per drop of each rank per enemy (step 9e):
    slime / bat / skeleton about 13 (common), 50 (rare), 220 (ultra rare), 1900 to 2000
    (legendary); mimic 22 / 25 / 75 / 470; Bone King 3.6 / 2.1 / 4.8 / 21.5. The 500 ms bot with
    iron gear kills about 4 to 5 of each normal enemy per round 2 run.
  - Chat bubbles (fix found while testing): a bubble's age is real time, nothing is added while
    the page is hidden, and one avatar shows at most CHAT_BUBBLES_PER_AVATAR (3). Before, bubbles
    aged per drawn frame and piled up above a waiting customer while the page was in the
    background.
  - Tests: ranks.test.ts, book.test.ts (the seen list and the Book), dungeon/loot.test.ts (rank
    rolls), save.test.ts (migration 10).

## Lakeside: woodcutting and fishing (step 9f)

- STEP 9f (the lakeside: woodcutting and fishing; section 10d):
  - Data: shared/data/fish.json (CATCH_TYPES: id, name, kind 'fish' | 'thing', rank, baseValue,
    colour, minCm / maxCm, weight 3 for fish and 1 for things), forge.json gained steel_axe (slot
    'axe', hitsPerSwing 2), copper_reel_rod and mithril_rod (slot 'rod': rankMultiplier, boxBonus,
    gravityScale), materials.json gained resin, amber, golden_acorn, food.json grilled_perch,
    carp_stew, eel_pie, furniture.json the 8 lake pieces (theme 'lake'; FurnitureType.swim for the
    fish tank), recipes.json their recipes plus lake_pebbles and reed_wall, styles.json the two
    styles, roomShapes.json the 'lakeside' shape, bookRewards.json the 'fish' rewards. The
    catches and tree drops were valued and ranked by the AI (the owner may tune them).
  - Types: RoomKind 'lakeside', FishId / ThingId / TreeDropId in MaterialId, MaterialGroup 'fish'
    | 'thing' (fish are shop category 'food', things 'materials'), ShopCategory 'lake_furniture'
    (customers want it too), GearSlot 'axe' | 'rod' (gear.ts ownedAxe, ownedRod), LedgerReason
    'chop' and 'fish', Player.lakesideRoomId and Player.biggest, GameState.lakeside.
  - shared/src: lakeLayout.ts (config LAKE_WATER, LAKE_PIER, LAKE_TREES, LAKE_BUSHES: waterRects,
    pierRect, treeAnchor / treeRect / treeStand / treeAt, isWater, lakeBlockers (the water and
    the trunks block walking; farmLayout fixedBlockers uses them), castSpots, nearestCastSpot,
    nearestWaterPoint, bobberPoint (at least CAST_MIN_PX from the avatar)), woodcut.ts (TreeState
    { hits, felledAt }, LakesideState { roomId, trees, axeReadyAt }, chop(state, index, now, rng),
    fellLoot, isStump, regrowInMs, growTrees), fish.ts (the data only), fishing.ts (FishSession,
    newFishSession(rng, gear), step (exported from the index as fishStep, the dungeon has its own
    step), FishInput press / release / tap / cancel, fishInBox, rollCatch, bankCatch). furniture.ts
    fitsRoomKind refuses everything on the lakeside; economy upgradeCost / applyStyle refuse it.
  - The reel numbers are in config (FISH_BAR, FISH_THRUST, FISH_GRAVITY, FISH_TAP_KICK,
    FISH_BOX_*, FISH_REEL per rank, FISH_BITE_MS per rank). Calibrated with a bot that reacts
    every 0.1 / 0.25 / 0.4 s: a common fish is landed by everyone, a legendary one with the basic
    rod by about 40% of sharp players and almost nobody slow; the mithril rod makes a legendary
    about as easy as an ultra rare one with the basic rod (tested).
  - FISHING BALANCE (FISH-2, 20 Nov): the fish swims in segments (swimStep, shared/src/fishing.ts): swim (target, speed x 0.75..1), burst (chance FISH_REEL.burst, speed x burstMul, at least a third of the bar), pause (hovers, never two in a row), plus jinks (reverse at once, chance per second). FISH_REEL per rank now has burst, burstMul, pause, pauseMin/Max, jink, gain, drain; FISH_SIZE_POWER 0.2 = the biggest of a kind is 1.2 x faster and drains 1.2 x more (fishPowerOf; session.fishPower, session.fishMood swim|burst|pause for the art). Bots (shared/src/fishingSim.ts: casual looks every 400 ms, average 250, sharp 100) give the win % over 120 hooked fish (npx tsx tools/simulate-fishing.ts 120):
      casual:  basic rod  common 100  rare 84  ultra 4   legendary 0  | copper 100/99/16/0 | mithril 100/100/51/2 | mithril+skills 100/100/98/38
      average: basic rod  100/98/33/0 | copper 100/100/63/1 | mithril 100/100/90/23 | mithril+skills 100/100/98/78
      sharp:   basic rod  100/100/86/1 | copper 100/100/95/20 | mithril 100/100/97/64 | mithril+skills 100/100/100/99
    (skills = FISH_SKILLS_MAX: boxSizePct 12, tensionRisePct -16, strikeWindowMs 120). fishing.test.ts holds the bands. OPEN for the owner: the per-rank numbers are ranked.
  - GameAPI: getLakeside, chopTree (the avatar must stand within CHOP_REACH_PX), castAt (the cast
    plan: path, spot, bobber), fishStart, fishStep(inputs, dtMs) (a catch is banked at once),
    fishStop. A cast line is not saved (a reload loses it, nothing is lost with it).
  - client: lakeside/lakesideScreen.ts (the screen: trees, bushes, water, pier, bobber, the taps,
    the fishing loop; walks first and acts in arrived()), lakeside/lakesideArt.ts (placeholder art
    in code), ui/fishBar.ts (the bar above the hotbar: text, the reel track with the fish and the
    catch box, the catch bar, the Hold button; Space holds, Escape stops), FurnitureSprite swim
    (the fish tank), styleArt lake_pebbles / reed_wall, pixel icons fish / axe / rod, the Map's
    Lakeside card, the Workshop's Forge gets Axe and Fishing rod, the Book's Fish tab (with the
    biggest catch), room panel text, main.ts (roomFloats = a FloatTexts for what a tree or a fish
    gave, in its rank colour; OUTDOOR_KINDS in shared config: farm and lakeside get the grass
    backdrop and no shade). While the line is out every tap on the room is a fishing tap.
  - Tests: woodcut.test.ts, fishing.test.ts, lakeLayout.test.ts, save.test.ts (migration 11),
    book.test.ts (Fish tab), client/src/api/lakesideAPI.test.ts (the loop through the API).

## Atmosphere: light, shadows, backdrop, dust, sound

- ATMOSPHERE (owner's request after the UI polish; rendering, sound and data only, no rules):
  - Light sources are data: FurnitureType.light = { radius (world px), color (palette index),
    flicker (0 steady .. 1 candle) } (types.ts LightSource). furniture.json: lamp (candle stand),
    counter (the till glow), skull_lamp, wall_torch. The cooking pot uses config COOKING_POT_LIGHT.
  - Config (end of shared/config.ts): AMBIENT_LIGHT per room kind { color, strength } (a palette
    colour laid over the room with that alpha; kept low, the owner tunes the darkness here; the farm has 0), OUTDOOR_KINDS (the farm: daylight, no
    shade and no light pools from furniture, only the small glow of the pot's fire),
    LIGHT_PIXEL 2, LIGHT_CUT (the part of the shade a light takes away at the flame), LIGHT_GLOW
    (how much of its colour a light adds at the flame), LIGHT_STEP_MS, FLICKER_RADIUS /
    FLICKER_BRIGHTNESS, DUST_PER_LIGHT, DUST_MAX, WALK_PUFF_MS, IDLE_SHIFT_EVERY_MS / HOLD_MS,
    SOUND_DEFAULT_VOLUME, PREFS_KEY.
  - client/src/render/atmosphere.ts (pure, tested): hash01, lightFalloff (1 at the flame, smooth
    to 0 at the radius), flickerAt (steps with LIGHT_STEP_MS, from a seed and the time),
    lightPoint, itemLights, ellipseRows (pixel ellipse), shadowSize, idleShift, dustLightCount,
    dustSpeck.
  - client/src/render/roomAtmosphere.ts (RoomAtmosphere; main.ts calls setRoom after every
    view.setRoom, setItems from syncItems (use syncItems, never itemViews.sync alone), update every
    frame with the feet of standing / walking avatars, puff, setLighting). Lighting (reworked twice
    after the owner's playtests; now: a bright warm room with small soft halos, no ringed pools, no
    door daylight patch; the owner approved this indoor look after 9d: KEEP IT, do not rework it; general traits of cozy tavern games only) = a light map RenderTexture
    (1 texel = LIGHT_PIXEL art px) shown as ONE normal layer (RoomView.lightLayer): empty outside
    the room, the mild ambient shade on it; every light takes the shade away with a halo sprite
    (one 64 px white texture with lightFalloff alpha, blend 'erase'). Above the map every light has
    a second halo sprite, tinted with its colour, blend 'add' (the warm glow). Both are updated
    only every LIGHT_STEP_MS or when something changed. Shadows: two-shade pixel ellipses in
    RoomView.shadowLayer (under the objects) for blocking floor items, the pot and avatars
    (AvatarSprite(look, false) = no built-in shadow; the dungeon keeps the built-in one). Dust:
    1 px specks in RoomView.airLayer, the walk puff in shadowLayer.
  - client/src/render/backdrop.ts (Backdrop): the VOID (old-Habbo feel), same in every room: flat
    deep night colour (PALETTE[25]) with a sprinkle of 1 texel specks (SPECKS per 192 px tile,
    drawn 2 screen px wide, mostly dim), drifting at PARALLAX 0.15 of the camera, whole screen px.
    Replaced the old planks (indoors) and grass with trees (outdoors). A mild stepped vignette,
    baked with it into ONE opaque screen picture that is redrawn only when the camera moves. Under
    view.world on the stage; hidden in the dungeon / mine (they keep their own look).
  - CustomerViews: standing customers shift 1 px sideways now and then (AvatarSprite.setShift).
  - Sound: client/src/audio/sound.ts (Sound; Web Audio, no files): step, coin, bell (a soft
    two-note door chime, at most once per 6 s; the owner found the first bell irritating), pop, click,
    hit, hurt. The context is made on the first tap or key. main.ts: a step per walk bob, coin at a
    'sale' event, bell when a new customer id appears, pop when a placement is accepted, click for
    every <button> inside the UI root, hit / hurt from DungeonContext.sound (mine swings use hit).
  - Device settings: client/src/api/prefs.ts (Prefs { sound, volume, lighting }, parsePrefs,
    loadPrefs, savePrefs; tested) in SaveStorage under PREFS_KEY, NOT in the GameState (no save
    version change). Settings panel: Sound on / off, Volume slider, Lighting on / off. Lighting off
    hides the light map, the dust and the backdrop (the void is the old flat colour), so the game
    draws exactly what it drew before this step.
  - Frame time, headless software renderer at 360 x 740, dpr 2 (not a real phone; only the
    relation counts): before 27 ms, lighting off 26 ms, lighting on 63 ms (two extra full-screen
    layers). Not measured on a real phone.

## BG5: blocks and punching (step BG5; also the gems core and the gain popups)

- OWNER'S DECISIONS: (b) play mode places and punches directly, furniture is still moved in Build
  mode; (c) breaking blocks can drop gems in every room; (d) blocks in every room the player may
  build in (hotel, shop/tavern, farm), the lakeside stays unbuildable.
- DATA: shared/data/blocks.json (BlockType in shared/src/blockTypes.ts): dirt 1, clay 2, thatch 2,
  glass 2 (rare), planks 3, lantern_block 3 (rare), stone 4, brick 5, mossy_stone 6 (rare),
  cinder_block 8 (ultra_rare). `drops` = extra items besides the block (planks: wood 10%, mossy stone:
  cloth 5%), `seedId` null until BG6, `inCatalog` true for dirt, planks, stone, glass. Blocks are
  materials with group 'block' (materials.ts adds BLOCK_TYPES), so bag, hotbar, ledger, Book, shop
  slots and gains work unchanged. Block ids are in types.ts (BlockId). hotbar: bag.ts hotbarMaterial()
  lets seeds AND blocks into the hotbar; a block type met for the first time lands in a free
  hotbar slot like a seed. Book: new tab 'blocks' (bookRewards.json has its 25/50/75/100% gold).
- ROOM: Room.blocks: Record<"col,row", { id, hits, hitAt }> (room.ts: blockKey, blockInCell,
  blockList, blockRects). roomBlockers() now includes the blocks, so canPlace for furniture, the door
  checks and every grid see them. (blockInCell, not blockAt: the dungeon already exports blockAt.)
- RULES (shared/src/blocks.ts, all pure): blockProblem(room, items, type, c, r, { standing, from })
  returns null or why: not_buildable (lakeside), wrong_room (placeIn), floor, door, taken, furniture
  (any floor item, rugs too), fixed (farm plots, pot), avatar (a point in `standing`), door_blocked
  (doorReachesMiddle with the block added), counter_blocked (behindReachable for every counter),
  reach (from != null and farther than BLOCK_REACH cells, checked LAST so a walk is only offered for
  an otherwise valid cell). placeBlock / hitBlock return a result with the new state (ledger reasons
  block_place, block_break, block_return). hitBlock(state, roomId, c, r, at, lastHitAt, rng, from):
  cooldown is passed in as lastHitAt (the API keeps it, not saved); hitsNow() heals after
  BLOCK_HEAL_MS; crackStage() is for drawing. blockDrops(type, rng) rolls in the order: seed, extra
  drops (data order), gems. approachSpot(grid, from, c, r): the free reachable cell nearest the
  avatar within BLOCK_REACH - 1 cells of the target, where the avatar walks when it is too far.
  Tests: blocks.test.ts (28), client/src/api/blocksAPI.test.ts (7), save.test.ts (14 -> 15),
  bag.test.ts, book.test.ts.
- GEMS CORE (BG4 not done, only what BG5 needs): Wallet.gems, applyChange({ gems }) and the ledger's
  gemsDelta, gems.ts gemDrop(source, rank, rng) with config GEMS (only 'block': 15% chance, 1 to 2,
  times GEM_RANK_MULT 1/2/4/8 by rank), GEMS_GAIN_ID 'gems' (a gain entry with itemId 'gems' in the
  gains list; gainsSince reads gemsDelta), GEM_ICON in extraIcons.json, info panel shows gems next to
  gold. The existing material 'gem' (a mine find) is a different thing. KNOWN LOOP: place + punch
  the same block forever yields gems (gems have no use before BG8; BG9 balances it).
- ROOM UPGRADE: economy.upgradeRoom sends blocks on the new door zone and the new farm plots back
  to the bag (reason block_return, not a gain); if the door then cannot reach the middle, all of the
  room's blocks go back. economy.ts also has buyBlocks / blockPrice / catalogBlocks (price =
  baseValue * CATALOG_PRICE_MULT).
- GAMEAPI (api.ts): placeBlock(c, r, blockId), hitBlock(c, r) -> BlockResult { placed | cracked |
  broken (with room + gains) | walk (path) | refused (problem) }, buyBlocks(id, qty). LocalGameAPI:
  standingPoints() = own avatar (if still) + idle customers and guests; walkCloser() answers 'walk';
  commitBlocks() saves, rebuilds this.grid, resets shopGrid and re-paths the shop's customers.
- SAVE: SAVE_VERSION 15; MIGRATIONS[14] gives every room blocks: {} and wallet.gems 0; isGameState
  checks both.
- CLIENT: render/blockViews.ts (BlockViews: one Container per block in view.objects with depth key
  (foot of the cell, x of the cell middle, negative uid), drawBlockArt = a cube from the icon's two
  colours with a top face of 11 px and a front face, special faces for brick, planks, glass,
  lantern, stone; cracks per stage (3 pictures), a 140 ms shake on a punch, a puff of bits on a
  break, the ghost cell (green/red) in view.ghostLayer; sync(room, now) runs every frame so the
  heal shows). main.ts: selectedBlock, selectBlock(), blockTap(), doBlock() (a 'walk' answer sets
  pendingBlock, done on arrival, at most 2 tries), updateBlockGhost(), Escape puts the block away.
  Hotbar tap on a block selects it (tap again = put away). ui/gainPopups.ts: chips above the
  avatar's head (POPUP_MS 1200, POPUP_MAX 5 at once, the rest queue, sparkle for ultra_rare and
  legendary, Settings -> Popups, prefs.popups). Catalog has a Blocks tab (confirm panel: Buy 1 or
  BLOCK_PACK = 10).
- CONVENTION CHOICES TO CHECK (owner): a tap on an existing block ALWAYS punches it, also with a
  block selected; a tap on a cell where a block does not fit falls through to walking or sitting
  (only door, door_blocked and counter_blocked say why in a toast); rugs count as floor furniture
  (no block on them); no quest hint for blocks (hints are indexed with their own done-triggers, so
  it was not a one-line change).
- NOT DONE: popups for chest, kill, fish, harvest, craft, cook, quest claims (BG3 B rest);
  gem sources other than blocks, gem shop and packs (BG4, BG8); seeds from blocks (BG6); lantern
  blocks do not light the room yet; blocks cast no shadows.
- CHECKED BY EYE (headless Chromium, 900 x 640): place 5 dirt blocks, punch one (it breaks, a chip
  floats up), stone cracks after 2 hits, glass and lantern art. A bug found that way: the hotbar
  did not accept blocks (fitsArea) and the popup chip was stretched by a CSS order clash; both fixed.

## BG5b: hold to repeat (step BG5b)

- CHANGES THE INPUT RULE (CLAUDE.md INPUT, BRIEF section 6a): a press on a block, grown plant (BG6), mine
  rock or standing tree is a HOLD: it hits at once and repeats at that thing's cooldown until it breaks
  (the API answers 'broken' / 'felled' / the rock is gone), the press ends, or it moves past
  TAP_MAX_MOVE_PX (then it is a pan and never hits). A second finger cancels the hold. The press never
  taps afterwards, so a short tap is exactly one hit (made on press, not on release). A tap on a far block
  still walks closer and hits once on arrival (pendingBlock, only when no hold is running).
  NOT for the dungeon fight (click_enemy stays one hit per tap) and NOT for fishing (the reel has its own taps).
- PURE: shared/src/hold.ts: HoldState { active, lastHitAt }, holdStart, holdStop, holdMoved (pan check),
  holdTick(state, nowMs, cooldownMs) -> { state, hit } (first tick hits; one hit per call; next hit a full
  cooldown after the last one, never earlier, so the API cooldown never refuses it; a long stall gives one
  hit, no burst), cellsBetween(a, b) (cells a fast drag passed over, no gaps). Config HOLD_PLACE_START_MS
  (= TAP_MAX_MS), HOLD_PLACE_MS 150. Tests: shared/src/hold.test.ts (8), client/src/input/holdControl.test.ts (6),
  blocksAPI.test.ts (held punching with no refused hits, out of reach = walk).
- CLIENT: input/cameraControl.ts has new hooks onPress (returns 'repeat' to claim the press), onHoldStill
  (after HOLD_PLACE_START_MS still: true = a 'line' hold, moves then do not pan), onHoldMove, onHoldEnd.
  input/holdControl.ts HoldControl keeps the HoldState and sends ONE request per hit via deps.hit (-> GameAPI);
  answers: 'go', 'stop', 'walk' (waits until the avatar stopped walking, then goes on), 'retry' (too early:
  the cooldown is not used up, asked again next frame; used for the API's 'cooldown' refusal and the mine's own
  clock). main.ts: holdTargetAt (block / tree / rock under a press), doBlock returns a HoldResult, the ticker
  calls hold.tick() (also in the dungeon). Rooms: hold is off while a panel, build, paint, placing, blockers or
  fishing is on. Mine: DungeonScreen.rockUnder / holdRock send click_rock again (the step function keeps its
  400 ms cooldown; the screen waits while run.timeMs < pickReadyAt). Trees: LakesideScreen.treeUnder /
  holdSwing (walks next to the tree when too far, then the hold goes on); a felled tree ends the hold.
- PLACING: with a block selected, a short tap places one block as before. Holding still 300 ms on a free
  cell starts a line: the first block goes down, and the cells the pointer crosses are queued (cellsBetween)
  and placed one per 150 ms; cells out of reach, taken or refused are skipped quietly (no walking, no toast).
  Why 300 ms and not "on press": a press on free floor with a block selected must still be able to start a
  pan, or every pan would drop a stray block.
- CHECK BY HAND (owner): PC: hold the mouse on a stone block (it cracks and breaks, no clicking), hold on a
  tree, hold on a mine rock, hold on far blocks (walks, then hits), hold with dirt selected and drag along the
  floor (a line). Phone: finger hold on a block, a drag that starts on a block pans (one hit may land first), two-finger
  pinch never keeps punching.
- KNOWN: the first hit happens on press, so a pan that starts on a block or a tree gives one hit before the pan
  (the owner asked for hit-on-press). Not run on a real phone by the AI.

## BG6: seeds and the free-form farm (step BG6)

- OWNER'S REQUEST (changes CLAUDE.md 10b and 9, BRIEF 10b). The farm is free-form: no fixed plots, soil = a floor style.
- DATA: types.ts SeedId = CropSeedId | BlockSeedId (`${BlockId}_seed`). blocks.json seedId is now `<id>_seed` for all 10
  blocks. materials.ts adds a 'seed' material per block (name "Dirt seed", icon { shape 'seed', colors = the block's two
  colours }, baseValue = half the block's, rank = the block's). styles.json: floor 'soil' (not in the catalog; the farm paints
  soil and grass for free, economy.paintFloor: FARM_FLOORS). crops.json growMinutes is LEGACY (migration only).
  Config: SEED_GROW_MS (rank: common 2 min, rare 20 min, ultra_rare 3 h, legendary 12 h), SEED_YIELD, SEED_BACK_CHANCE 0.3,
  PLANT_SPROUT_SHARE 0.5, GEMS.harvest, FARM_START_SOIL { c 2, r 2, w 6, h 2 }, SOIL_STYLE; the old FARM_PLOTS became
  LEGACY_FARM_PLOTS (+ _PER_LEVEL), read only by migration 15 -> 16.
- SHARED (all pure): room.ts Plant { seed, plantedAt, readyAt }, Room.plants (key "col,row", like blocks), plantInCell,
  plantList, blockRects now includes plants (so roomBlockers, every nav grid and the door checks see them). blocks.ts:
  blockProblem is now cellProblem(room, items, placeIn, c, r, ctx) (taken = a block OR a plant) + the BlockProblem
  values 'no_soil', 'no_plant', 'unripe'. farm.ts (rewritten): seedProduct / seedRank / seedGrowMs, isSoil / soilCells,
  growthStage (sprout, small, full), isRipe, readyInMs, plantProblem, plantSeed (ledger 'plant'), harvestPlant(plant, rng)
  (rolls: amount, seed back, gems), hitPlant(state, roomId, c, r, at, lastHitAt, rng, from) (order: owner, plant, reach,
  unripe, cooldown), plantsOverlapping, seedsForSale / buySeeds, farmCounts(room, now), keepSoilUnderPlants.
  farmLayout.ts: only the pot is fixed (potRect, fixedBlockers, noPlaceRects = [pot]). legacyFarm.ts: the old farm
  shape and convertLegacyFarm, ONLY for migrations. economy.upgradeRoom: no plot logic; plants on the new door zone
  give their seed back (reason 'block_return').
- MIGRATION 15 -> 16 (SAVE_VERSION 16, tests in save.test.ts): GameState.farm removed; each old plot -> a soil cell
  (floorCells, snapped); planted crop -> plant { seed: the crop's seed, plantedAt: same, readyAt: plantedAt + the crop's OLD
  growMinutes } so the stage and the time left stay exactly the same (new plants use the rank times); every room gets
  plants {}; LoadResult.farmChanged (version < 16) -> LocalGameAPI shows the one-time toast. A migrated plant keeps
  its old time, so a migrated carrot still needs 30 min.
- GAMEAPI: plantSeed(c, r, seed) and hitPlant(c, r) return BlockResult (new kinds 'planted', 'harvested', 'unripe' with
  leftMs; 'walk' and 'refused' as for blocks; the cooldown is the same lastBlockHitAt). getFarm() = FarmView { ripe, growing,
  free } for the Map card. plant / harvest are gone. Planting finishes the farm hint (FARM_HINT).
- CLIENT: farm/farmScreen.ts is only the pot now; farm/plantViews.ts (PlantViews: a node per plant in view.objects, stage art
  farmArt.drawPlantArt, bobbing ripe marker, shake for an unripe punch, harvest puff, seed ghost); styleArt 'soil'. main.ts:
  selectedBlock may be a seed (selectedProblem picks plantProblem or blockProblem), doBlock plants / punches (a plant in
  the cell -> api.hitPlant; 'unripe' -> shake + toast + the hold stops), hold target kind 'plant', line hold plants seeds
  too, paintableStyles() (the farm paints soil and grass). Room panel on the farm: Soil cells N, Paint soil.
- LOOPS: block seeds drop from breaking blocks (20%) and come back from harvests (30%): per cycle (1 seed -> 2 to 4 blocks
  -> 0.2 seeds each + 0.3 back) a loop decays, not grows (about 0.9 to 1.2 seeds per cycle, so dirt can be farmed
  slowly; BG9 balances it).
- TESTS: farm.test.ts (20), save.test.ts (4 new), farmAPI.test.ts, blocks.test.ts adjusted. By hand in headless Chromium
  (900 x 640): an old v15 save (toast, 6 soil cells, a ripe turnip with its marker, a young pumpkin), plant by tap (walks,
  plants), a hold on an unripe plant (nothing happens), a hold on ripe plants (harvest), a stone line by hold + drag, hold
  on stone (breaks by itself, drops a stone seed), hold on a tree (walks, 5 swings, +3 wood). NOT checked: mine rocks, a real phone.

## BG3b + BG4b: popups from every source and gems from every source (step BG3b+4b)

- POPUPS (BG3 B finished; rendering only, numbers from the API): main.ts shows `popups.show(gains)` for catalog buys, seed
  buys (buySeeds), blocks (BG5), plants and harvests (doBlock), craft, buyGear, smelt, forge, cook, Book rewards, quests,
  and the banked bag at the exit (`bagGains(result.banked)`, shown in the room after the result screen; pure, in gains.ts).
  The lakeside gets a hook `gains(list, at?)` (chop and catch). The dungeon gets `ctx.popups`: DungeonScreen.handle shows
  `u.gains`, render() calls `popups.update(head)`, finish() clears them. In the dungeon the floating TEXT for items is gone
  while popups are on (gold keeps its text; with popups off the old texts come back); the lakeside keeps its floating texts
  (they show the fish size and sit at the tree). `GainPopups.enabled()` was added. NOT yet: pack opening (BG8).
- QUESTS: the first-run hints are the quests. `shared/src/quests.ts` completeQuest(state, index, at, rng) pays GEMS.quest
  through the ledger (reason 'quest') and moves hintsDone on; LocalGameAPI.hintDone uses it. The call that finished the quest
  has its own result, so the gems wait in `GameAPI.takeGains()` (returns them once); main.ts refreshHint() takes them.
- BOOK: claimBookReward(state, tab, percent, at, rng) adds gems by the tier (BOOK_GEM_RANK 25/50/75/100 = common..legendary,
  so 2-3 / 4-6 / 8-12 / 16-24); the API returns `BookClaim { gold, gems, gains }` (it was a number). bankCatch and
  claimBookReward now REQUIRE an rng (no silent default).
- GEMS (config GEMS, all small; BG9 tunes): block, harvest, chest, kill, mimic, boss (chance 1), rock, chop, fish, quest (1),
  book (1). Ranks: chest wooden common / golden rare; kill ENEMY_GEM_RANK (slime, bat common; skeleton rare); mimic rare; boss
  ultra_rare; rock ROCK_GEM_RANK (copper common, iron rare, mithril ultra_rare); chop = the rank the tree rolled for its extra
  drop (woodcut.fellRoll returns it; fellLoot is a wrapper); fish = the catch's rank. Rolls come AFTER the existing rolls of
  that event, so older rng sequences only shift after the event.
- DUNGEON RULES (shared/src/dungeon): RunBag.gems (bag, banked, lost) and DungeonRun.pickups { id, x, y, qty }. step.ts dropGems
  lays a pile at the chest / enemy / rock (event 'gem_drop'); collectGems (every tick, before chests) picks piles within
  GEM_PICKUP_REACH = 28 px into bag.gems (event 'gem_pickup'; a tap on a pile is a click_point onto it). The boss's gems go
  straight into the bag (the bag is banked in the same step). Leave and the boss bank the bag gems; death keeps
  floor(gems x 0.5) and loses the rest (the DEATH_GOLD_LOSS share, like gold); the mine carries the player out with ALL gems
  (only ore is halved). Piles left on a floor are gone when going deeper or leaving. finishRun passes banked.gems to
  applyChange (reason dungeon_bank / mine_bank). gainsFromRunEvents counts 'gem_pickup' as a gain with id 'gems'.
- SAVE: SAVE_VERSION 17; MIGRATIONS[16] gives a saved run gems 0 in its three bags and pickups []. Tests in save.test.ts.
- ROOMS: gems from blocks, harvests, chopping and fishing are paid at once (ledger, wallet): there are NO floor piles in rooms
  (a pile there could be lost on a reload and would need saved state). ui/gemFly.ts only draws up to 3 gems flying from the spot
  (cell centre, tree, bobber) to the head; "near or tapped" applies to the dungeon and the mine piles.
- CLIENT: dungeonView draws the piles (a bobbing gem square from GEM_ICON, only on seen blocks, flies to the player in 180 ms
  when picked up) and DungeonView.pickupAt() finds one for a tap; runBar shows the run's gems under the gold (also in the
  mine); the result screen lists gems; dungeon pickups sound 'coin'.
- TOOLS: `npm run simulate` now also prints gems per hour per source. The activity per hour is an assumption written in the
  tool; a full active hour of everything is about 167 gems, and breaking blocks is half of it (the known loop). BG9 balances.
- TESTS: shared/src/gems.test.ts (gemDrop per source and rank, fixed rng), dungeon/gems.test.ts (sources, piles, Leave, death,
  mine, ledger), quests.test.ts, woodcut / fishing / book / gains / save tests, client/src/api/gemsAPI.test.ts (every source
  returns its gems in the gains and the ledger adds up to the wallet).
- CHECKED BY EYE (headless Chromium 420 x 760 @2x): a v17 save with two piles: the run bar shows gems, a tap walks onto a pile,
  the pile is gone, a gem chip floats above the head, the run's gems go from 2 to 3. NOT checked on a real phone, nor the
  lakeside / room gem fly.

## BG7: splicing (step BG7)

- DATA: shared/data/splice.json (40 recipes { a, b, result }, seed ids), spliceSeeds.json (13 new seeds { id, name, rank,
  baseValue, icon (seed shape), grows { kind material | furniture | clothing, id } }: flaxbloom (cloth), hopvine (root_ale),
  honeybloom (carrot_cider), amberbud (amber), spiritbrew (glowcap_broth), vine_bench / gilded_chair / honey_table /
  ember_lamp / heartwood_throne (new furniture, cloned art, inCatalog false, in furniture.json), mohawk / baggy / tunic
  (the three hidden clothes of clothing.json). Many results are the existing seeds (clay, thatch, brick, glass, lantern,
  mossy, cinder, pumpkin, glowcap). bookRewards.json got `splice` (60 / 150 / 300 / 700 gold, gems by BOOK_GEM_RANK).
  The recipe names and pairs are original (not copied from any game).
- SHARED (pure): spliceData.ts (data, pairKey; no other imports so materials.ts can read it), seeds.ts (seedGrows,
  seedProduct, seedRank, seedGrowMs, moved out of farm.ts, which re-exports them), splice.ts (splice(a, b), recipeFor,
  spliceGrowMs, isSpliceResult, recipesWith, recipeHint). farm.ts: spliceSeed (ledger 'splice'), harvestPlant(plant, rng,
  unlockedClothing) and hitPlant (spliced plants: the result seed + bonus + gems, found recipe, furniture, clothes).
  Plant.with = the second seed; Player.splicesFound = pair keys. HarvestRoll gained furniture, clothing, result, recipe
  (item is null for furniture and clothes). BlockProblem: nothing_happens, already_spliced, ripe.
- BOOK: BookTab 'splice'; entries are recipes (kind 'recipe', key = pairKey, id = the result, recipe { a, b }); bookProgress /
  bookTotal take the found list as a last argument; bookRewards reads player.splicesFound; no "New!" marks for recipes.
  sourceOf: 'Splicing' for results (seeds, furniture, clothes); block seeds say 'Punching blocks' (they said 'Catalog').
- SAVE: SAVE_VERSION 18, MIGRATIONS[17] adds splicesFound [] (tests in splice.test.ts).
- API: GameAPI.spliceSeed(c, r, seed) -> 'spliced' | 'walk' | refused; 'harvested' may carry clothing and recipe.
  Client (main.ts hitOrSplice): with a seed selected, a tap or hold on a young plant splices; a ripe or spliced plant is
  punched as before. Toasts: spliced, recipe found, clothes unlocked, nothing happens. A spliced plant's accent colour is
  the second seed's (farmArt). bookPanel recipeCard + ui.css .book-recipe. Quest hint index SPLICE_HINT = 6 (last).
- TESTS: shared/src/splice.test.ts (the table: symmetric, one result per pair, ranks, reachable from the starters, value
  cap, items and icons; spliceSeed; harvests; furniture and clothes seeds; Book; migration), client/src/api/spliceAPI.test.ts.
  Older tests adjusted: home furniture tests now filter inCatalog, atmosphere lights, seats list, mine hint.
- NOT CHECKED: the screen by eye (a headless screenshot was blocked), a real phone. Balance numbers (seed values, SPLICE_*
  config, GEMS.splice) are first guesses for BG9.

## BG4c: block drops like Growtopia (owner's request, 15 Nov)

- A broken block no longer always returns itself: every part is its own roll (config BLOCK_DROPS by the block's rank):
  the block, its seed, extra drops, gems. So a break gives nothing, the block, the seed, both, and/or gems.
  common 60% block / 15% seed / 25% gems (1-2); rare 50 / 12 / 35% (2-5); ultra_rare 45 / 10 / 50% (4-8);
  legendary 40 / 8 / 60% (7-12). Pure `blockDrops`, `blockGemDrop`, `gemPieces` (shared/src/gems.ts, blocks.ts).
- Gem colours (GEM_TIERS): pieces of 1 (green), 5 (blue), 10 (red); the amount is split biggest first (7 = 5+1+1).
  ui/gemFly.ts flies one picture per piece (at most 5) from the broken cell to the head. BLOCK_SEED_CHANCE is gone.
- BG9 still tunes these numbers (blocks now cost gold to replace: a sink).

## BG8: packs bought with gems (step BG8)

- RULES (CLAUDE.md section 13 and BRIEF 13 hold the fairness rules): gems earned in play only; contents and rank odds shown on the card
  before buying; duplicates allowed (spares); no timers or limited offers. Owner's change to BLOCKS-PLAN 3.8: no "never repeat owned
  clothes", no "gems back at completion".
- DATA: shared/data/packs.json { id, name, pool: blocks | seeds | clothing, rankWeights (multipliers of RANK_WEIGHTS, 0 = never), icon }.
  The numbers an owner tunes live in config PACKS { gemPrice, rolls } and SPARE_SELL (the resolved PackType in packs.ts has all fields).
  Starter prices: Random Blocks 30 gems / 5 rolls, Basic Seeds 25 / 5, Common Clothes 80 / 3, Rare Clothes 240 / 3 (BG9 tunes).
  Pools: blocks = all 10; seeds = crop seeds + block seeds (13); clothing = the hidden pieces of clothing.json (18: 7 common, 6 rare,
  3 ultra_rare, 2 legendary). Common Clothes = common x1, rare x0.5; Rare Clothes = rare, ultra_rare, legendary at the base weights.
- CLOTHING: clothing.json got `rank` and `baseValue` on every piece and 15 new hidden pieces (ids braids, bob, curly, hoodie, apron,
  overalls, spiky, jerkin, kilt, breeches, top_knot, wayfarer_cloak, moonweave, crown_braid, ember_robe; mohawk, tunic, baggy keep their
  ids and are still the splice results). The avatar art (render/avatarParts.ts) only knows the old styles: a new id draws like the
  default (short hair / plain top / plain trousers), only the icon differs. Real looks come with art (step 6). rankOf() knows clothing ids.
- SHARED (shared/src/packs.ts, pure): getPack, packPool, packOdds (rank rows in percent, passes the chance of a rank with no item to
  the next lower rank like rollRank does; also what the card shows), copiesOwned, piecesMissing, openPack(state, id, rng, at) ->
  { state, finds[], gains } | null, spareValue, sellSpare(state, id, qty, at) | null. ranks.ts got rankFallback (used by rollRank).
- LEDGER: Change.addClothing (ids, repeats allowed: the first copy unlocks, later ones raise Player.clothingSpares) and
  Change.sellSpares; LedgerEntry.clothing { id: +copies | -sold }; reasons 'pack' and 'spare_sale'. Finds go into Player.seen under the
  clothing id (the Book counts them; there is NO Clothes tab yet: add one with the clothes art, remember the splice-harvested
  pieces do not go through applyChange). gainsSince reports clothing copies. Player.packsOpened { packId: n } is only a counter (quests later).
- SAVE: SAVE_VERSION 19, MIGRATIONS[18] adds clothingSpares {} and packsOpened {}; isGameState checks both.
- API: GameAPI.openPack(packId) -> PackOpenResult { packId, finds, gains } | null (unknown pack, too few gems: nothing changes) and
  sellSpare(id, qty) -> gold paid | null.
- CLIENT: Catalog > Packs tab (ui/packsView.ts; one card per pack: picture, gem price, "Gives N things", every possible item as a
  chip in its rank colour with the rank odds, "You still miss X of Y pieces" for clothes, an Open button that greys with "Need N more
  gems"), "Your spares" with one Sell button per piece. ui/packOpening.ts: confirmBuy in gems (new BuyQuestion.currency), then
  ui/packPop.ts (CSS shake + burst, PACK_POP_MS 700, none with reduced motion), BG3 popups, then a toast: "New! <pieces>." with a
  "Wear it" button (toast.ts takes an optional action) or "Spare x2: <piece>.". The Avatar panel's unlocked list is refreshed after
  an opening (and now also after a splice unlock, which only updated on reload before).
- TESTS: shared/src/packs.test.ts (data, odds table, odds over 3000 packs per pack with a seeded rng, duplicates and spares, spare
  sale, refused buys change nothing, ledger adds up, Book, migration), client/src/api/packsAPI.test.ts, client/src/ui/packOpening.test.ts.
- TOOLS: `npm run simulate` prints gems per pack and hours of play per pack at the ceiling income and at the richest single activity
  (blocks). The first Common Clothes Pack is about 0.9 h of focused block punching.
- CHECKED BY EYE (headless Chromium 420 x 760): the Packs tab, the confirm panel, the pop, the toast, gems 150 -> 70. NOT checked on
  a real phone; Sell button not clicked in the browser (tested through the API).

## BG9: balancing the block world (step BG9)

- WHAT IT IS: numbers only (config + one data-free hint change), plus the maths and the tests that keep them. No new feature.
  shared/src/balance.ts = closed-form EXPECTED values from the real rules and data (gems per event and per hour, block lineage,
  seed ratio, pack sell value / duplicates / gem return, splice chains: time, gold and cell-minutes of the fastest / cheapest way,
  the till cap). The activity rates (events per hour per stage: new, level 3, level 8) are ASSUMPTIONS in balance.ts `activities`;
  a "mixed hour" = equal time in every open activity (blocks, farm, crypt, [mine from level 3], lakeside). Targets are in config
  BALANCE_TARGETS. shared/src/balance.test.ts (33 tests) fails when a loop reopens. `npm run simulate` prints the six tables below
  (tools/simulate-economy.ts, after the old shop tables). Only block gems of the old tool used the wrong rule (gemDrop('block')); fixed.
- LOOPS FOUND (before): (1) every COMMON block seed had a seed ratio of 1.43 (2 to 4 blocks x 2.5 breaks x 15% seed + 30% back):
  free seeds and free gems forever in the free farm; (2) punching blocks was 82% of mixed gem income (276 gems/h focused vs 16 to
  27 for every other activity), so no one needed the dungeon, mine or lake; (3) a bought dirt block gave 0.94 gems for 6 gold (6 gold
  per gem); (4) Rare Clothes sold as spares for 288 gold > 240 gems (a legendary spare 600 > 80 per piece) and Random Blocks sold for
  31.6 > 30; (5) the other gem sources were too thin (mixed 84/h of which blocks 69) to carry the pack targets once blocks shrank.
- CHANGES: BLOCK_DROPS seed chance common .15 -> .05, rare .12 -> .08, ultra .10 -> .08, legendary .08 -> .06; gem chance common .25 -> .05
  (1 to 2), rare .35 -> .10 (2 to 4), ultra .50 -> .15 (4 to 8); legendary unchanged. GEMS: harvest .12 -> .25, chest .25 -> .8,
  kill .10 -> .35, mimic .5 -> .9, rock .10 -> .6, chop .15 -> .45, fish .20 -> .6 (block, splice, boss, quest, book unchanged).
  PACKS: Random Blocks 30 -> 40, Basic Seeds 25 -> 30, Common Clothes 80 -> 75, Rare Clothes 240 -> 225. SPARE_SELL 1 -> 0.1.
  NEW QUEST (HINTS, PACK_HINT = 5, before the mine quest so a level 1 player sees it): "Gems buy packs. With 30 gems open the Catalog,
  the Packs tab, and open a Basic Seeds Pack"; done by opening any pack (LocalGameAPI.openPack). MINE_HINT 6, SPLICE_HINT 7. The farm
  quest now says a plant takes about 2 minutes and that blocks, plants, chests and fish drop gems. SAVE_VERSION 20, MIGRATIONS[19]:
  hintsDone >= 5 moves up by one (the pack quest counts as done for old saves).
- THE TABLES (after; gems per hour of a MIXED hour; the first-run quests pay 12 gems before the mine, 16 in all):
  new player 54.9 (block 27%, harvest 26%, chest 17%, fish 17%, chop 7%, kill 6%); level 3 73.0 (block 30%, harvest 27%, fish 14%,
  chest 13%, rock 8%); level 8 101.5 (block 33%, harvest 28%, chest 11%, fish 10%, rock 8%). Focused hour at level 3: blocks 110,
  farm 98, lakeside 68, crypt 62, mine 28 (blocks under 2.2x the mean of the others, tested).
  Hours of mixed play: Random Blocks (40) 31 / 33 / 24 min, Basic Seeds (30) 20 / 25 / 18 min, Common Clothes (75) 1.1 h / 1.0 h / 44
  min, Rare Clothes (225) 3.9 h / 3.1 h / 2.2 h (new / level 3 / level 8).
  Packs: sold value vs price: 31.6 / 40, 20.4 / 30, 7.4 / 75, 28.8 / 225 gold; duplicates in 1 / 5 / 10 packs: blocks 1.0 / 16 / 40,
  clothes 0.3 / 7.5 / 21 (a clothes pack gives about 9 to 10 different pieces in 10 packs; every piece takes about 41 / 50 packs); gems
  back by planting a pack's contents: blocks 1.7, seeds 12.7 of 30, clothes 0.
  Blocks: dirt / planks / stone 0.19 gems per block bought (6 / 12 / 15 gold: 32 to 79 gold per gem), glass 0.60 (27 gold, 45 per gem);
  seed ratio 0.68 common, 0.70 rare, 0.52 ultra; gems from ONE planted seed over all its generations 2.9 / 7.5 / 8.2.
  Crops (one plant, no limit but the till): turnip 13.6, potato 21.9, carrot 30.2 gold per cell-minute, pumpkin 5.7; 60 to 120 customers
  an hour (each buys ONE item and only while the player serves) cap crops at about 2600 gold/h, and 2 cells already feed that.
  Splicing (from starter seeds, branches in parallel): common results 3 min, rare 3 to 24 min, ultra rare 21 to 24 min, the legendary
  throne 3.0 h (not the 12 h of its own rank: a splice cell takes the longer INGREDIENT time + SPLICE_BONUS_MS). Every spliced thing
  is worth under its seeds' gold plus its cell-minutes at the best plain crop rate (tested), all under a plain crop cell per minute (the Crest seed is the closest, about two thirds of it).
- NOT CLOSED, ONLY PRICED (owner, please look): (a) gold from crops: a 2-minute carrot cell gives 30 gold per minute and the till is the
  only cap (about 2600 gold/h); this is gold, not gems, and untouched here. (b) The farm gem source is time-gated per cell, not per
  hour: a very big, fully attended farm (300 harvests/h assumed at level 8) is about 140 gems/h focused, the richest activity after blocks.
  (c) The activity rates are assumptions; a real phone session should be timed (first pack, common clothes) and the numbers moved in
  balance.ts / config. (d) The block rates assume 600 hand-fed breaks an hour; blocks come back 40 to 60% of the time, so a fast
  hold-to-punch player eats supply, not gems: 1800 breaks an hour on unlimited common blocks would be 675 gems/h but needs a seed ratio
  of 1 or more or about 250 blocks (1500 gold) an hour, both now closed.

## R1: file split (step R1: no change in behaviour; main.ts 2 076 -> 48 lines, localGameAPI.ts 1 364 -> 432, config.ts 939 -> 82)
- shared/src/config/{world,economy,dungeon,farm,lakeside,mine,clientInput,player,atmosphere,blocks,packs}.ts: the constants by topic; config.ts re-exports all and keeps the tavern (9t) numbers.
- client/src/api/localGameAPI.ts: the class (state, clock, open, chat, saves entry); every GameAPI method delegates to `<area>Api.method(this, ...)`. Members the helpers use are public (no `private`).
- api/walkApi.ts (walk, sit, serve, avatar position), roomsApi.ts (rooms, furniture, bag, styles, painting), shopApi.ts, blocksFarmApi.ts (blocks, plants, splice, seeds, cooking), dungeonApi.ts (dungeon, mine, forge), lakesideApi.ts, packsApi.ts, progressApi.ts (Book, hints, gains), tavernApi.ts (9t: calls and errands), savesApi.ts (export/import/backup); apiShared.ts (WalkState, TavernTask, SaveResult).
- client/src/main.ts: start() calls the parts in client/src/game/ in order: `const gN = { ...gN-1, ...(await setupX(gN-1)) }`. Each part is the old code, moved.
- game/ctx.ts: `State` = the 25 `let`s that more than one part changes (used as `st.room`), `Late` = the 16 functions/objects an earlier part calls but a later part defines (`late.openRoom`), `G0..G17` = what each part receives.
- game/core (boot, Pixi app), avatarWalk, roomItems, uiShell (toast, panels, buttons, run bar), cameraSetup, placing (build, paint, item menu), shopPanels, craftPanels (workshop, cooking, Book, farm, lakeside, travel), shopLife, tavernLife, hotbarBag.
- game/settingsPanels, dungeonMode, roomFlow (new-game intro, openRoom), blockInput (blocks, plants, hold), pointerInput (camera control, taps, drags), gameLoop (frame loop, first room).
- A new part: add the file, add it to main.ts and ctx.ts (a new `G` type). A name another part needs goes in the part's `return { ... }`; a name an EARLIER part needs goes in `Late` and is set with `late.x = x`.
- Proof: tests 934/934 unchanged; a scripted LocalGameAPI scenario (seeded rng, fixed clock; about 590 kB of results) hashes the same before and after; built main chunk 702.03 -> 713.95 kB (+1.7%, gzip 215.5 -> 219.4); old and new builds load a seeded save in headless Chromium and visit farm, lakeside, shop, mine, dungeon with no console errors.
- Left alone: the tavern files in shared/ (tavern.ts, guests.ts, brewing.ts). The tavern calls in LocalGameAPI moved to api/tavernApi.ts unchanged, so a branch that edits them in localGameAPI.ts will conflict: move its edit into tavernApi.ts.

## K1: the tavern kitchen (step K1, owner 15 Nov; docs/INN-PLAN.md M-D; changes CLAUDE.md 1, 5, 10b)
- COOKING MOVED to the tavern: the farm's pot is gone (config COOKING_POT, COOKING_POT_LIGHT, farmLayout potRect, farm/farmScreen.ts, farmArt.drawPot, the pot shadow and fire in render/roomAtmosphere.ts). The farm has no fixed blockers
  and no noPlaceRects (farmLayout.fixedBlockers / noPlaceRects stay as functions, the lakeside still has its fixed blockers); the old pot cell (c 14, r 3) takes soil, plants, blocks and furniture. The farm has no FarmScreen part any more
  (game/craftPanels.ts, game/roomFlow.ts, game/pointerInput.ts lost their farm calls).
- DATA: furniture.json 'stove' (shop_furniture, theme tavern, placeIn 'shop', 32 x 32, common, baseValue 40, inCatalog, `cooks: true` (FurnitureType.cooks), light { radius 64, color 9, flicker 1 }, icon { shape 'stove', colors steel, orange }). New icon shape
  'stove' (icons.ts ICON_SHAPES, drawn in render/iconPixels.ts). food.json: `cookMs` per recipe (turnip roast 20 s, potato stew 1 min, grilled perch 30 s, carrot soup and carp stew 2 min, pumpkin pie 3 min,
  glowcap broth 4 min, eel pie 5 min; FoodType.cookMs optional, default config COOK_MS by rank). The time is PER BATCH, not per dish (an owner's call to check: it is the reading of "turnip roast about 20 s"). Config (config/farm.ts): COOK_MS,
  STOVE_BATCH_MAX 4, STOVE_REACH_PX 64; config.ts TAVERN_START_ITEMS gained { key 'stove', x 240, y 96 }; roomShapes.json shopStart.stove for every shop shape (right of the counter: square_shop 240/96, long 176/96, l_shape 240/96, plus 400/96,
  wide_hall 304/96; a test places every start item on every shape).
- SHARED (cooking.ts, rewritten; the old instant cook() is gone): Cook { stoveUid, food, qty, readyAt }, cookMs(food), cookOf, cookReady, cookReadyInMs, stoves(items, roomId), batchInputs, canCook(food, state, qty), canCookWith / maxBatchWith(materials, food),
  startCook(state, stoveUid, food, qty, at) (stove must stand in the tavern, be empty, qty 1 to 4, crops short = null; ledger 'cook' once), collectCook(state, stoveUid, at) (null before readyAt; dishes in, ledger 'cook', stove free), returnOrphanCooks
  (a stove that no longer exists gives the batch's crops back; a stove in the bag keeps its batch, like the barrel). TavernState.cooks (emptyTavern gives []); save.ts isGameState requires it. LedgerReason stays 'cook'.
  No Date.now in shared/: the client passes the clock (LocalGameAPI.now = Date.now). Nothing steps the batches: readyAt is compared with `at`, so closed-game time just works.
- MIGRATION 20 -> 21 (SAVE_VERSION 21, tests in save.test.ts, newPlayer.ts addStove): tavern.cooks = []; ONE stove (ledger 'tavern_gift', note 'cooking moved to the tavern') on shopStart.stove when canPlace says yes, else in the bag (then arrangeState);
  a save that already has a stove keeps it. LoadResult.kitchenChanged (version < 21) -> LocalGameAPI adds a toast ("Cooking has moved: you cook on a stove in your tavern now (the farm has no pot any more)", plus "A stove is in your bag: place it in the tavern." when it
  went to the bag). addTavern (migration 12 -> 13) no longer gifts a stove (migration 20 does), so an old save gets exactly one. Planted crops, bag, gold and ledger are untouched (tested). The older tests that counted start items or seen entries gained the stove.
- GAMEAPI: cook(food) is gone; startCook(stoveUid, food, qty): Promise<boolean> and collectCook(stoveUid): Promise<{ food, qty, gains } | null> (both only while the player is in the tavern, api/tavernApi.ts); TavernView.cooks. roomsApi.setItems runs returnOrphanCooks next to returnOrphanBrews.
- CLIENT: ui/cookingPanel.ts rewritten (title "Stove": stepper - / + for the batch size, a card per recipe with its time, progress bar and countdown while cooking, Collect when ready; hooks start / collect). The panel and the stove tap live in game/tavernLife.ts
  (stoveTap: within STOVE_REACH_PX of the stove's footprint centre it acts at once, else walkTo the cell in front and set st.pendingStove; gameLoop.ts calls stoveArrived when the walk ends; stoveArrived collects a ready batch (popup, toast), else opens the panel;
  a 1 s interval ticks the countdown while the panel is open; any new tap drops a pending stove walk). The lunch box says "Cook on a stove in your tavern." Text of HINTS needed no change: the quest hints never mentioned the pot; the farm's Map card (craftPanels
  refreshTravel) only counts plants and soil.
- ECONOMY (tools/simulate-economy.ts, section K1; run npm run simulate): the stove is never the limit, crops are. A stove visited every 10 min makes 24 dishes/h; gold per dish through the menu (default price = baseValue) is only 4 to 15 gold ABOVE the crop value
  (roasted turnip 14 vs 10 crop gold, potato stew 48 vs 42, pumpkin pie 80 vs 72, eel pie 140 vs 125), so cooking is about as good as selling the crops, plus the dungeon buffs. Those food baseValues date from step 9b; 9t C and the economy re-balance (2.2) may raise them.
- CHECKED BY HAND in headless Chromium (1000 x 700) with a version 20 save (6 turnips, 4 potatoes): the toast, the stove placed right of the bar and lit, a tap on it (walks, opens the Stove panel), batch of 3 roasted turnips, the countdown, Ready, a tap collects them
  (toast, bag). No console errors. NOT checked: a real phone, a stove in the bag after migration, two stoves, the lunch box in a real run.
- Tests: shared/src/cooking.test.ts (recipes and times, the stove, start spots on every shape, inputs and batch limits, real time to the millisecond, nothing automatic, across a save and reload, two stoves, orphan and bag stoves, ledger), save.test.ts (20 -> 21: placed,
  bag, nothing lost, no second stove, v12), farm.test.ts / blocks.test.ts (no pot), client/src/api/farmAPI.test.ts and lakesideAPI.test.ts (cook through the API in the tavern, the old pot cell is walkable).

## 9t C: brewing panel, bar Menu panel, tavern texts (step 9t part C, the last part of 9t; changes CLAUDE.md 1, 5, 9)
- GAMEAPI (shared/src/api.ts, client/src/api/tavernApi.ts): startBrew(barrelUid, drink) (only in the tavern; inputs out through the ledger 'brew', one brew per barrel), getMenu() -> MenuRowView[] (id, on, price, baseValue, stock, history = the last prices guests paid),
  setMenuEntry(id, { on?, price? }) -> the new rows or null (not servable, price not whole gold 1..SHOP_PRICE_MAX), markTavernIntroSeen(). TavernView gained introSeen. collectBrew was part B. No GameState change: SAVE_VERSION stays 21.
- SHARED: shared/src/menuEdit.ts (pure; tests in menuEdit.test.ts): priceStep (10% of the baseValue, at least 1; config MENU_PRICE_STEP), priceCeiling (3 x the baseValue, MENU_PRICE_MAX_MULT), stepPrice, toggleMenu, stepMenuPrice, priceHint (the face of a guest with tolerance
  MENU_FACE_TOLERANCE 1.1 through decide(), and one line), menuIsEmpty, EMPTY_MENU_HELP. brewing.ts gained brewCards(materials) (one card per drink: inputs with have/need/short, minutes, mugs, value, can). Config: BARREL_REACH_PX 64, GUEST_ROOM_REMARK_CHANCE 0.3
  (guests.ts: with appeal >= REMARK_APPEAL_MIN the small talk at a table is sometimes "What a lovely tavern!"). TAVERN_INTRO_OLD and TAVERN_INTRO_NEW (config/player.ts).
- CLIENT: ui/brewingPanel.ts (panel 'brewing') and ui/menuPanel.ts (panel 'menu', tabs Serve and Menu); both are wired in game/tavernLife.ts (barrelTap -> walk next to it, st.pendingBarrel, gameLoop calls barrelArrived; barTap from pointerInput's counter branch: it opens the panel
  AND still starts the walk behind the bar, so the loot queue works as before; refreshMenu runs when the panel is open and the tavern changes). The old brewTap (collect at any distance) is gone: a ready brew is collected when the avatar stands next to the barrel.
  hotbarBag.ts refreshes the Brewing panel's crops with the bag. The one-time intro toast (maybeIntro in tavernLife) shows when TavernState.introSeen is false and the player is in the tavern (old saves from migration 12 -> 13), then markTavernIntroSeen; a new game starts with
  introSeen true and gets TAVERN_INTRO_NEW after the new-game intro (roomFlow.ts).
- TEXTS: Tavern replaces Shop in the Catalog tab, the Map card, the info panel / Room panel name (ROOM_NAMES), the "where" tags ("the tavern", "Tavern only"), new game card ("Pick your tavern"), hints 3 and 4 (market corner), the Book source "Your tavern", the furniture
  names Tavern sign and Tavern rug, npcLines (innkeeper, "What a lovely tavern!"), the stall sale toast ("at your market corner"), the Bag's materials line ("sold at the market stall"). client/src/texts.test.ts scans every string literal in client/src, shared/src and shared/data
  for the word "shop" (CSS classes, one error message, one ledger note and the old-save intro are allowed) and fails on a new one.
- CATALOG: the Tavern tab lists bar stool, round table, long table, mug shelf (wall), menu board (wall), keg rack, brewing barrel, stove, all at baseValue * 3 (tavern.test.ts). The keg rack is still decor (ripening is K2).
- ECONOMY (tools/simulate-economy.ts, section 9t C; npm run simulate): drinks per barrel (net gold per mug after the crops: root ale 3.0, cider 3.0, stout 4.8, tonic 12.0), guests per hour by appeal (138 at appeal 0 to 276 at 100), seats (a guest holds a seat about 55 s),
  gold per hour next to the old shop (customers/h x 22 gold, which is a CEILING: it assumes loot for every customer). BREWING is the limit in every row: a new game (2 stools, one barrel of root ale, 36 mugs/h x 9) earns about 324 gold/h at best = 0.12x to 0.25x of that ceiling;
  2 barrels 0.23x to 0.45x; 4 barrels 0.45x to 0.9x; seats and guests are never the limit. The stove adds up to 24 dishes/h (about 60 gold each) if the dishes are switched on. Target 0.5x to 2x: NOT met at the start; nothing retuned (BG9 numbers untouched). If the owner wants the start
  closer: more mugs per brew or a shorter root ale time (drinks.json). NOTE: crops cost 3 gold per mug of root ale, so the net is only 3 per mug; money comes from volume.
- NOT CHECKED: a real phone; the walk next to a barrel on every shape; a barrel placed in the farm or hotel (placeIn keeps it out); two Menu panels while many guests order (the Serve tab redraws on every tavern event).
- TESTS: shared/src/menuEdit.test.ts, brewing.test.ts (brewCards), tavern.test.ts (catalog tab), client/src/api/tavernBrewAPI.test.ts (brew through the API: inputs out, ready later, collect with gains, one per barrel, a second barrel, refusals, across a reload; the menu calls; a dish
  from the stove on the menu; introSeen), client/src/texts.test.ts. 966 tests in all now.

## S1: the shop is the tavern (step S1, owner 15 Nov; docs/INN-PLAN.md section 5; changes CLAUDE.md 1, 5, 9)
- REMOVED: shared/src/customers.ts (walking loot customers, plans, queue, till, catchUpShop, repathCustomers), customerPlan.ts (behaviour picker; the staff-zone and path helpers moved to npcNav.ts), shop.ts (slots, putOnShelf, prices, fillQueueMath,
  chooseCategory, saleHistory), GameState.shop (the whole ShopState), ShopView / ShopEvent / getShop / putOnShelf / takeFromShelf / setPrice / onShop / isServing in the GameAPI, types ShopSlot, ShopCategory, SaleRecord, FurnitureType.slots (and "slots" in furniture.json),
  the 'to_stall' guest event, config (SLOTS_*, QUEUE_*, CUSTOMER_* browsing, ACT_*, WINDOW_*, PAIR_*, TALK_GAP/NEAR, SALE_FLOAT_MS, ITEM_HOP_MS, CUSTOMER_PAY_MS, ...), npcLines moments enter, browse, queue, pay, leave, empty, smalltalk*, remark, window.
  Client: ui/shelfPanel.ts, render/itemHops.ts, the sale floats and till coins (ui/shopFeedback.ts is now ui/hintBox.ts: the quest card only), the goods drawn on slots (itemViews, slotGoods keeps drawGood = the order in the hand), the shelf panel, the "n waiting" badge, the customer sounds are unchanged (bell and coin still serve guests).
- KEPT / MOVED: shared/src/prices.ts (decide, validPrice: the menu price rule), appeal.ts (tavernAppeal, was shopAppeal), guestLook.ts (guestLook, outsidePoint, rollGuestKind, rollTolerance), npcNav.ts (staffZones, inStaffZone, npcGrid, npcPath, reachableFrom), bar.ts (barCoinPoint = tillPoint: the intro's coin start),
  client/src/api/catalogApi.ts (was shopApi: buyCatalog only; the tavern grid and world are in tavernApi.tavernWorld, LocalGameAPI.tavernGrid), client/src/game/placeLife.ts (was shopLife: travel, quest card, Map badge, guest bubbles), render/guestViews.ts (was customerViews: GuestViews, no held items).
  The config names CUSTOMER_WALK_SPEED, CUSTOMER_KIND_WEIGHTS, CUSTOMER_TOLERANCE_*, CUSTOMER_APPEAL_BASE, LOOK_COLORS, CUSTOMER_OUTSIDE_PX keep their names (guests use them); a rename is not worth the churn.
- STATE: TavernState.nextGuestId (the guest id counter, was ShopState.nextCustomerId) and TavernView.appeal (the Room panel's tavern appeal). SAVE_VERSION 22: MIGRATIONS[21] puts every slot good back in the bag (ledger 'shop_closed', same uids, no finds, no popup), drops GameState.shop, keeps the guest counter.
  readSave returns shopClosed (version < 22); the opening notice says goods are back in the bag and stalls are decor. Old migrations 8 and 9 still handle customers inside the chain (tested one step at a time: MIGRATIONS[8], MIGRATIONS[9]); migration 2 still builds a shop state that 21 removes.
- DECOR: stall_table (still in a new game, appeal 0), shelf (appeal 0, catalog 30), display_case (appeal 6, catalog 120) stay placeable in the tavern and count for appeal like any decor. The starting stall table could be swapped for something useful in S3 (not changed here).
- TEXTS: Map card "Tavern": "Tavern level n: k guests waiting / no guests yet", badge "orders, coin piles" (the Map button shows the same). Quest 3 (index 2): serve a guest and tap the coins (done when coins are collected); quest 4 (dungeon): find loot to use for cooking, brewing, crafting and building (shows while no run is going). Bag materials line: for cooking, brewing, crafting and building. The panels' quest indexes did not move, so hintsDone needs no migration.
- TESTS: removed with their rules: customers.test.ts (loot customers, queue, plans, decor looks, sitting), shop.test.ts (slots, fillQueueMath, cheapestIn, recordSale), customerPlan.test.ts (behaviour picker; the nav-grid tests moved to npcNav.test.ts), the lootCategory checks in gear/cooking/brewing tests, and the "guests walk past the stall" part of guests.test.ts.
  New or changed: save.test.ts (21 -> 22: goods back, uids, counter, decor stays, ledger adds up via ledgerGold / ledgerMaterials, nothing lost, no second migration; v8 and v9 steps), appeal.test.ts, prices.test.ts, bar.test.ts, npcNav.test.ts, furniture.test.ts (no slots), npcTalk.test.ts, localGameAPI.test.ts (no goods calls, gold only by serving,
  catch-up leaves gold alone, stall is decor, an old v21 save through LocalGameAPI.open). Guests and the menu end to end through the API: tavernAPI.test.ts and tavernBrewAPI.test.ts (unchanged). Typecheck proves no reference to the removed code is left. 939 tests now (966 before).
- BUNDLE (npm run build): index js 727.24 kB (gzip 223.43) before, 695.17 kB (gzip 212.52) after = -32.07 kB (-10.91 kB gzip).
- ECONOMY (npm run simulate, section 9t C and S1; NOTHING retuned): gold per hour by appeal 0 / 30 / 60 / 100: a new game (2 stools, one barrel of root ale) 324 gold/h at best (brewing-limited), 297 with a mixed menu; 2 barrels 595; 4 barrels 1190. The old shop's ceiling column stays only as a reference.
  The other gold: dungeon run gold (npm run simulate:dungeon, not rerun here: it takes minutes). Crops, ore, fish and loot can no longer be sold, so they pile up until the S2 trader; the BG9 seed table now prints crop value only. S3 retunes gold and gems.
- NOT CHECKED: a real phone; the old-save notice text on a small screen; the Map card text lengths.

## S2: the trader (step S2, owner 15 Nov; docs/INN-PLAN.md section 5; changes CLAUDE.md 9 and CURRENT STATE)
- BRANCH NOTE: S1 was not on main when S2 started; it lived on `origin/ccr-06c07646-6m34p8`. This branch was fast-forwarded onto that branch first (S1 commits are in this branch's history).
- RULE (shared/src/trader.ts, pure, tests in trader.test.ts): sellRows(state) -> SellRow { kind material | furniture | clothing, id, name, rank, count, unit, inHotbar }; sell(state, kind, id, qty, at) -> { state, result { gold, gains } } | null; sellWarning(row, qty) -> 'rare' | 'hotbar' | 'many' | null;
  sellPrice(baseValue) = max(1, round(baseValue * SELL_RATE)); materialSellPrice, furnitureSellPrice, clothingSellPrice (= floor(baseValue * SPARE_SELL), 0 for free starter pieces); bagIsFilling, SELL_HINT_TEXT.
  Config (config/economy.ts): SELL_RATE 0.3, SELL_CONFIRM_QTY 5 (MORE than 5 asks), SELL_HINT_STACKS 24 (of BAG_SLOTS 36).
- WHAT LISTS: material groups block, material, seed, crop, fish, thing (ore and bars are 'material'); furniture with roomId null that can be picked up (the counter, noPickup, never); clothing spares. NEVER: food and drinks (they are the menu and the lunch box, so the lunch box is protected by construction), worn gear (not a stack), placed items.
  A hotbar item still lists but asks first (inHotbar). Furniture sells the lowest uids first. Gold drops are not materials (nothing to sell).
- LEDGER: LedgerReason 'sell' (types.ts), ONE entry per tap through applyChange (materials negative, removeFurniture, or sellSpares; goldDelta positive). No GameState change: SAVE_VERSION stays 22, no migration. The Book counts finds only: a sale adds nothing to Player.seen (tested). Gains: gainsSince does not report gold, so sell() returns [gain('gold', n)] itself (same as the tavern coins).
  The old Catalog > Packs "Your spares" Sell button (BG8 sellSpare, reason 'spare_sale') is unchanged; the Sell tab sells spares as 'sell' at the same price.
- API: GameAPI.getSellRows() and sell(kind, id, qty) (api/traderApi.ts, delegated by LocalGameAPI). traderApi is the ONLY caller of the sell rule: client/src/api/traderAPI.test.ts scans shared/src and client/src for other callers and also runs 200 simulated minutes of clock ticks plus a reload with a full bag: nothing sells.
- CLIENT: ui/menuPanel.ts third tab 'sell' (icon: the bag), ui/sellTab.ts (rows: icon, name (count), "N gold each", Sell 1 / Sell all N; help text; sellDetail = the words of the question), ui.css .sell-buttons. game/tavernLife.ts sellTap: sellWarning -> confirmBuy ("Sell this?", the reasons, "Sell for N") -> api.sell -> coin sound, gold popup (popups.show), toast "Sold 1 x Wood for 1 gold.", refreshInventory, refreshMenu
  (which also loads the Sell rows; it runs whenever the panel is open and the tavern changes). game/hotbarBag.ts refreshInventory shows the hint toast once per visit when getSellRows().length >= SELL_HINT_STACKS.
- BALANCE (shared/src/balance.ts, tests in balance.test.ts 'the trader closes its loops'): dishSellLoops / brewSellLoops (ingredients sold <= the dish value / the brew's mugs), blockBuyBack (catalog price > sell price), packTraderBack (sold and the dearest piece x rolls < gemPrice * minGoldPerGem), spliceSellLoops.
  SPLICE: the plain GOLD reading ("results sold back <= the gold of the starter seeds") does NOT hold: 6 furniture results sell for more than their seeds cost in gold (vine bench 9 vs 6, gilded chair 21 vs 10, honey table 24 vs 9, ember lamp 23 vs 10, amberbud 25.5 vs 20, heartwood throne 90 vs 19). The test uses the BG9 measure instead:
  seeds' gold + cell-minutes at the best plain crop rate (what a plain crop cell would have earned). Passing. If the owner wants the strict gold reading, the furniture rate has to drop below about 0.06 (the throne) or a splice result needs its own lower rate: not done, left to S3.
- ECONOMY (npm run simulate, section S2; NOTHING retuned): gold per hour from SURPLUS in a mixed hour (a CEILING: it counts every crop, ore, fish and log as surplus; blocks excluded; gold drops excluded): new player 653, level 3 987, level 8 1267. Focused hours: farm 2250 / 4350 / 5675 (!), crypt 114 / 152 / 216, mine 114 / 138, lake 249 / 317 / 305.
  Guest gold for comparison: a new game 324 gold/h (brewing-limited), a bigger tavern (6 seats, 2 barrels, appeal 60) 595. So at SELL_RATE 0.3 surplus from the FARM alone would beat the tavern (a new player's mixed-hour surplus is 2.0x guest gold). That contradicts INN-PLAN "guests are the main gold": S3 must choose: a lower SELL_RATE (0.1 would put the new-player mixed hour near 220),
  a per-day or per-stack cap is NOT in the rules (it would be automatic-looking friction the owner has not asked for), or more guest gold. The farm number rests on the BG9 assumption of 150 to 300 harvests an hour and on crops being surplus, but crops also feed brewing and cooking, so the real figure is lower.
- CHECKED BY EYE (headless Chromium 420 x 760, seeded save): Map -> Tavern -> tap the bar -> Sell tab with rows, Sell 1 on wood (gold 100 -> 101, toast), Sell all on a hotbar block asks first ("It is in your hotbar. That is 8 pieces at once"). NOT checked on a real phone; the gold popup above the head was hidden behind the panel in the screenshot (the popup circle shows at the panel's edge); selling furniture and spare clothes only through the API tests.
- TESTS: shared/src/trader.test.ts (prices, lists, protected items, sell 1 / all, refusals, no find, deterministic, confirm rules), balance.test.ts (4 loops + the surplus report), client/src/api/traderAPI.test.ts (API, save, no auto selling, one caller), client/src/ui/sellTab.test.ts (texts). Full suite and typecheck pass.

## S3: rebalance gold and gems after the shop (step S3, owner 15 Nov; docs/INN-PLAN.md section 5; changes CLAUDE.md 1, 5, 9 and CURRENT STATE)
- BEFORE (S2, `npm run simulate`): SELL_RATE 0.3 for everything. Farm-only surplus per FOCUSED hour 2250 / 4350 / 5675 gold (new / level 3 / level 8) against crypt loot 114 / 152 / 216 and mine 114 / 138; the new player's mixed-hour surplus was 2.0x the guest gold. A new game's tavern: 324 gold/h at best (brewing-limited).
  Gems per hour (mixed): 54.9 / 73.0 / 101.5, no source over 33%. First pack 20 to 31 min.
- AFTER: gold per hour by source (focused / mixed): new: guests 462 / 185 (49%), dungeon run gold 234 / 58 (16%), trader 291 / 132 (35%), mixed total 375. Level 3: 603 / 211 (44%), 319 / 64 (13%), 374 / 205 (43%), total 480. Level 8: 962 / 289 (46%), 434 / 87 (14%), 363 / 257 (41%), total 632.
  The trader by activity (focused): farm 120 / 232 / 348, crypt loot 113 / 152 / 216, mine - / 264 / 357, lake 285 / 367 / 356. The farm is under guests, run gold and the mine at every stage. Gems per hour (mixed): 55.7 / 73.7 / 102.5 (the tavern tip adds 0.8 / 0.7 / 1.0, about 1%); the first pack is still 19 to 33 min; Common Clothes 1.1 h / 1.0 h, Rare Clothes 3.8 h / 3.1 h.
- CHANGES (a) SURPLUS: config SELL_RATES per group (economy.ts; trader.ts materialSellRate): crop 0.1, seed 0.2, wood and loot ('material') 0.3, block 0.3, fish and things 0.4, bar 0.5, ore 0.85, splice results 0.05 (the result seeds and the furniture only splicing grows). SELL_RATE 0.3 stays for blocks, other furniture and as the default of sellPrice(baseValue, rate).
  The farm line of balance.ts is now NET OF THE SEED (a seed comes back with SEED_BACK_CHANCE only). Common crops at 0.1 sell for 1 to 2 gold: a harvest sold is worth no more than the seed it cost (tested), so planting to sell never pays; crops are for brewing and cooking. Seed prices were NOT raised (tried 5/8/10/18: farm surplus went negative).
- (b) START: root ale 7 mugs per 8 minutes (was 6 per 10), the start barrel holds 7 (all tests that said 6 now say 7), the early dish roasted turnip is ON the new game's menu (TavernState.menu; it only sells while it is in stock), the stall table is replaced by a bar stool in front of the bar (config TAVERN_START_ITEMS key 'stool_bar', roomShapes.json shopStart.stool_bar at counter x, y + 32 for all 5 shapes: 3 seats, all reachable, tested). Dish baseValues lowered (potato stew 48 to 28, carrot soup 66 to 36, pumpkin pie 80 to 42, glowcap broth 62 to 34, carp stew 50 to 30, eel pie 140 to 70; roasted turnip 14 and grilled perch 24 stay) so guests do not dwarf every other source after level 3.
  Amber baseValue 55 to 40 (amberbud sold back was 25.5 vs 20 gold of seeds). The model (balance.ts firstHourGold): first visit at minute 2, the barrel is visited every 10 minutes, a batch of 2 roasted turnips every 20 minutes from minute 14: 30 min = 217 gold, 60 min = 462 gold (targets 150 to 280 and 300 to 500). It is a PERFECT-PLAY expectation; a real first hour is lower. START_GOLD stays 100.
- (c) SPLICE STRICT: results and their seeds sold back are now <= the GOLD of their starter seeds (tested in balance.test.ts, 'STRICT'): through the splice rate 0.05 on the furniture and seeds, and amber at 40.
- TAVERN GEM TIP: config GEMS.tavern { chance 0.05, min 1, max 1 } and TAVERN_GEM_CHANCE_MULT { common 1, rare 2.5, ultra_rare 5, legendary 10 } (blocks.ts); shared/src/gems.ts tavernGemChance, tavernTipGems (expected), tavernGemDrop(rank, rng) (a new function with the same two-roll shape as gemDrop, because the amount is not multiplied by the rank here); shared/src/guests.ts guestTip(guest, item, rng): none if the guest called out for the order (warned) or frowned.
  Rolled when the guest finishes eating (leaveMess, also in the catch-up and when the seat is taken away). Mess.gems; collectCoins pays gold and gems in ONE ledger change (reason 'tavern', gemsDelta) and returns { coins, gems }; the 'collected' event's gains list has the gold and the gems. Client: render/tableMess.ts draws a gem next to the coins (GEM_ICON), the popup shows both.
  SAVE_VERSION 23: MIGRATIONS[22] gives every pile on a table gems 0 (tested: nothing else changes, no second migration). In the gem tables the tip is a source 'tavern' (balance.ts mixedBySource).
- BALANCE.TS / TESTS: goldBySource, goldShares, traderByActivity, runGoldPerHour (run gold minus keys: RUNS per hour 7, 4 at level 8, key 10), guestGoldPerHour (TavernSetup per stage: 3 seats 1 barrel 6 dishes/h; 4 seats 1 barrel 8 dishes/h; 6 seats 2 barrels 9 dishes/h; the player is at the bar 40% / 35% / 30% of a mixed hour, TAVERN_ATTENTION_BY_STAGE), firstHourGold, tavernTipGemsPerHour.
  BALANCE_TARGETS gained minGoldShare 0.1, maxGoldShare 0.5, firstHalfHourGold 150 to 280, firstHourGold 300 to 500, maxSellShare 0.9. Tests: balance.test.ts (each source 10% to 50% at every stage, crops under guests, run gold and the mine, no trader activity over the tavern, first 30 minutes and hour, selling never beats using, seed to plant to sell, strict splice), tavernTip.test.ts (fixed rng: chance by rank, tip rule, one tap takes both, ledger adds up, catch-up), tavernStart.test.ts (3 seats on every shape and reachable, menu, 7 mugs, the model's numbers), trader.test.ts (rates by group), save.test.ts (22 to 23). A mutation check: crops at 0.3 makes 10 balance tests fail.
  tavernTest.ts legacyStart() keeps the old start (2 stools, empty menu setting) for the older tavern rules tests; withAle() uses it and gives 6 mugs as before.
- HINTS: texts only (HINTS still has 8, indexes unchanged): the tavern hint (index 2) adds brewing root ale or cooking a roasted turnip; the dungeon hint (3) adds selling at the bar; the farm hint (4) says punching blocks and plants and fishing drop gems. The first 20 minutes thus say: serve a guest, brew or cook, go on a run, sell surplus at the bar, plant a seed, punch blocks.
- ASSUMPTIONS TO CONFIRM (all in balance.ts, one place): the visit cadence of 10 minutes, the attention per stage, the tavern setups per stage, 7 / 4 runs per hour, every surplus thing sold (a ceiling). The 'level 3 / level 8' guest gold is a ceiling (every mug and dish sold). The dungeon and pack prices were not touched.
- NOT CHECKED: a real phone; the gem drawn next to the coins on a crowded table; the popup showing gold and gem together.

## T1: the bar with taps, the register and the kitchen (step T1, owner 15 Nov; docs/INN-PLAN.md section 6; changes CLAUDE.md 1, 5, 7, 9 and CURRENT STATE)
- BEFORE (npm run simulate): first 30 min 217 gold, first hour 462 gold (S3 targets 150 to 280 and 300 to 500), guest gold per hour 462 / 602 / 962 (new / level 3 / level 8), mixed shares guests 45%, run gold 14%, trader 40% (rounded). AFTER: identical numbers
  (the diff of the simulate output is only the new T1 section). The pour adds POUR_MS to a guest's seat time (GUEST_STAY_S, balance.ts) and seats were never the limit.
- DATA / TYPES: furniture.json: counter is now `surface: true` and lost its two painted till boxes (the register is its own piece; height 64 now counts only the bar); new types register (onSurface, `till`), tap_stand (onSurface, `taps`),
  prep_table (surface, `preps`, 2 x 1 cells, facings down/right), pantry (crop colours on the shelves), sink, serving_hatch (`kitchen: true`), all placeIn 'shop', inCatalog, appeal 2 to 6; FurnitureType gained optional taps, till, preps, kitchen.
  Icons reuse existing shapes (box, barrel, table, shelf, tank, sign) in new colour pairs. roomShapes.json: `kitchen` = one cell rectangle per level for square_shop, long, l_shape, plus, wide_hall (square_shop {7,0,3,3} / {7,0,4,4} / {7,0,5,4};
  long {5,0,3,3...}; l_shape {7,2,3,3...} (below the stove, because the start barrel stands above it); plus {12,0,2,3} / {12,0,4,3} / {12,0,6,4}; wide_hall {9,0,3,3...}); each level contains the one before, holds the start stove and no other start item (tested).
  Config: TAP_SLOTS 2, TAP_CAP 12, POUR_MS 800, PREP_BONUS { perTable 1, max 2 }, TAVERN_START_RIDERS (register dx -32, tap_stand dx 0 on the bar's cells), BALANCE_TARGETS.maxGoldShareBestKitchen 0.55, texts TAVERN_BAR_NOTICE (old saves), TAVERN_INTRO_NEW, hint 3, EMPTY_MENU_HELP.
- SHARED: taps.ts (Tap { standUid, slot, drink, mugs }, tapStands, loadRoom, loadTap, unloadTap, returnOrphanTaps, mugsOnTaps, stockFor (mugs minus open orders), tapFor, pourPoint, pourStop, tapCards for the panel); kitchen.ts (kitchenZone(room), rectInZone, edgeAdjacent,
  prepTablesFor, prepBonus); tavern.ts: TavernState.taps, menuStock, menuRows (a drink is a row only while on a tap; its stock = mugs on taps), menuOffers(state, guests) (a drink offers mugs minus open orders, `guests` lets a step pass the orders it knows of so two guests in one step never order the last mug),
  nextOrder, pourOrder (a dish is picked up as before, a drink comes off the first tap that holds it; no mug = { empty: true }, the guest leaves the queue and the order stays open), serveStops (drinks: the pour point behind the bar level with the stand); guests.ts: reserve() and giveBack() do not touch the bag for drinks;
  npcNav.guestZones(items, room) = staff zones + kitchen zone (npcGrid, tavernSeats(items, roomId, kitchenZone) with the zone in the cache key, blocks.reachableSeatKeys); cooking.ts: Cook.bonus, cookYield, startCook fixes the bonus, collectCook gives qty + bonus (ledger 'cook'); bar.ts: registerPoint, barCoinPoint now above the bar's top.
  Ledger reason 'tap' (types.ts; no finds in ledger.ts NO_FIND_REASONS, no gain popups in gains.ts NOT_GAINS). newPlayer.ts: a new game puts the register and the tap stand on the bar (uids 8 and 9) and the 7 root ale on tap 1; the barrel starts idle (no ready brew; the model of firstHourGold is unchanged because the old first visit now only starts a brew);
  addBarFittings for old saves. api.ts: TavernView.taps, loadTap, unloadTap, TavernClientEvent 'pour' and 'tap_empty'.
- SAVE: SAVE_VERSION 24, MIGRATIONS[23] = addBarFittings (taps [], register and tap stand through the ledger 'tavern_gift' on the first free cells along the bar's long side via snapToSurface, else in the bag; a save that has one keeps it; LoadResult.barChanged -> the opening notice TAVERN_BAR_NOTICE,
  plus "the rest is in your bag" when a piece went to the bag). isGameState requires taps. Drink stock in the bag stays in the bag.
- API (client/src/api/tavernApi.ts): serveGuest refuses a drink with no mug on a tap (tap_empty event, nothing queued); the errand 'bar' stage starts a 'pour' task (walkState.task { stage 'pour', until }), runErrand waits POUR_MS, then pourOrder; a tap on the floor during the pour ends the errand (nothing taken); roomsApi.setItems runs returnOrphanTaps next to the brew and cook orphans.
- CLIENT: ui/tapsPanel.ts (panel 'taps'), menuPanel (tap levels, Taps button, "N on tap"), render/pourFx.ts (stream and filling mug from boxes, driven from the frame loop), audio 'pour', render/cellGrid.ts (kitchen tint under the grid), roomPanel (kitchen line), cookingPanel (bonus), game/tavernLife.ts (standTap, events pour / tap_empty / collected with up to three coins flying into the register),
  game/pointerInput.ts (a tap on the register acts like a tap on the bar).
- ECONOMY (tools/simulate-economy.ts section T1): pours per hour 42 / 20 / 39 (new / level 3 / level 8); a full tap (12 mugs) lasts 17 / 37 / 18 minutes, two taps twice that, so the player is not tied to the bar. Dishes per batch of 4: 4 / 5 / 6 with 0 / 1 / 2+ prep tables (x1.25, x1.5); guest gold per hour at the best kitchen 504 / 742 / 1118
  (from 462 / 602 / 962); the guest share of a mixed hour at the best kitchen 51% / 49% / 49% (S3 cap 50%, so a separate cap of 55% for a tavern with two prep tables, tested). TO CONFIRM: the start has no ready brew (a first drink needs no barrel visit); if the owner wants the old extra 7 mugs, give the barrel a ready brew again (tests: tavernTest.legacyStart).
- TESTS (1 069 in all, 83 files): shared/src/taps.test.ts (bar placement, load / unload / refusals / ledger / orphans, menu hiding, over-ordering, pour, empty tap, serve stops, tap cards), kitchen.test.ts (zone data on every shape and level, guests blocked in nav, stool in the zone is no seat, prep bonus adjacent and inside, cap, outside stove, fixed at start, appeal),
  save.test.ts (23 -> 24: pieces on the bar, ledger, bag when full, rotated bar, no second migration), balance.test.ts (T1 section), bar.test.ts, client/src/api/tapsAPI.test.ts (the pour chain with events and timing, empty tap, tap run empty on the way, tap on the floor, load / unload, menu, reload). Older tests that counted start items,
  bag drinks or a ready start brew were updated (tavernTest.withAle now loads 6 mugs on a tap; legacyStart keeps the old barrel).
- CHECKED BY EYE (headless Chromium 420 x 760, a new save and a v23 save with 5 root ale and 4 cider in the bag): both load without console errors; the register and the tap stand stand on the bar next to the stove; the notice for the old save is readable; a tap on the stand opens the Taps panel (Tap 1: Root ale 7 of 12, Tap 2 empty with the drink chips);
  a tap on an order bubble walks the avatar behind the bar to the stand. NOT SEEN: the pour stream itself (the order bubble covers the stand in my frames), the kitchen tint while placing, a real phone, a tap stand in a rotated bar by hand.

## STEP K2a (coder, 15 Nov): ripening rules
- Tier items: materials.ts builds `<drink>_aged` / `<drink>_vintage` from drinks.json with config/ripen.ts RIPEN (value x1.6 / x3, tipMult 1.2 / 1.0 so glowcap stays within the targets), vintage one rank up; DrinkId type includes them, BaseDrinkId and isBaseDrinkId are the brewable ones (a barrel refuses tiers). Taps, menu, ledger, Book (Food tab) work unchanged.
- Casks: furniture flag `casks` on keg_rack, TavernState.casks [{rackUid, slot, drink, mugs, startedAt}], shared/src/casks.ts (fillCask, caskTier exact ms, collectCask at the CURRENT tier, caskViews, returnOrphanCasks), ledger cask_fill / cask_collect, RIPEN_AFTER_MIN by the plain drink rank (common 30 / 180 min), CASK_SLOTS 3. GameAPI getCasks / fillCask / collectCask.
- Taste guests: tavern.ts tasteOffers (TASTE_AGED_CHANCE 0.25; the rng is used only when an aged drink is on a tap). SAVE 26: MIGRATIONS[25] adds casks []. Simulate section K2 prints gold per mug (aged x1.56 to x1.65, vintage x3.0). BALANCE: the S3/T1 tables assume fresh mugs; an all-aged tavern would earn x1.6 on drinks (a barrel-limited, wait-limited choice); origin's 55% guest-share cap was not changed.

## OUTDOORS C11 to C13: fx module, dungeon juice, fishing juice (coder, 16 Nov; look only, no save change, no rule change)
- client/src/fx/ (pure, tested): ease.ts (easings), shake.ts (Shake, seeded hash01, whole-px decaying offset), hitStop.ts (render-side freeze), particles.ts (ParticlePool, cap FX_MAX_PARTICLES, no allocation per spawn), fxSpec.ts (dungeon event -> effect list). Pref reduceEffects (prefs.ts, device pref) turns every effect off; floating numbers and sounds stay.
- C11: spriteStore kinds dungeon, actors, lake and strips: spriteFrames(kind, id, tag, frameW); no PNG = null = code art. C12: dungeon/dungeonFx.ts (particles), floatTexts pop-in, sounds kill, chestOpen, windup, levelUp, stairs, found (rank-pitched).
- C13 (fishing and trees): lakeside/lakeFeel.ts (pure: reelFeedback, nibbleDip, arcPoint, reelTickStep/Pitch, treeFall, swayPx, BobberSet = the two bobber drawings built once), lakeside/lakeFx.ts (leaves, water drops, rank bursts, pre-drawn pixel ring Graphics, the prize fish), tests next to them. lakesideScreen.ts: cast arc and splash, nibbles, bite dunk and "!" pop, thrashing reel, slack line on escape, catch flight and held fish, tree leaf puff, 1 px dip, fall with bounce, 1 px sway. FX_* numbers in shared/src/config/lakeside.ts. New sounds cast, splash, reelTick (pitch 0..1), rustle; hooks.sound(name, { rank, pitch }), hooks.reduceEffects(), hooks.flash(ms) (ultra rare and legendary catch; reuses .screen-flash). FishBar.set takes an optional reelFeedback and toggles .catching, .draining and --tension. fishing.ts untouched.
- Seat and surface heights (ART-REDO R1/R2): the code boxes in shared/data/furniture.json now match the sprites (round_table, table, long_table top 26, bar_stool seat 24, chair seat 18, bed mattress 22; type heights follow). render/furnitureArt.ts seatHeight and seatLiftFor; AvatarSprite.setSeatLift raises a seated avatar by seat height minus SIT_DROP (14), set in seating.ts and guestViews.ts.

## C14 + C15 (outdoors rework: crypt light, lakeside life)
- C14: client/src/dungeon/light.ts (pure: stepRadius, flickerRadius, lightRings, staticLights = wall torches / mine lanterns / exit, dynamicLights = closed chests, golden wider, living Bone King crown, vignetteAlpha, LightPerf frame guard), dungeonLight.ts (Pixi: additive stepped discs, player pool redrawn per frame, other pools when the 120 ms flicker steps, 64x64 stepped vignette sprite on the stage), wired in dungeonView.ts / dungeonScreen.ts. With the layer on, seen blocks tint cool dark blue (night, alpha 0.62) instead of black; unseen stays black. FogMemory untouched. Fallback to the old fog: Reduce effects, or LightPerf (average under LIGHT_MIN_FPS over LIGHT_PERF_FRAMES frames, latches off for the session). Numbers: LIGHT_* in config/dungeon.ts. NOT done: PNG hooks (dungeon tiles / actor strips), no phone profile measured (guard is the safety net).
- C15: lakeLife.ts (pure: decorSpots, bird state machine, butterflyAt, fish shadows + scareFish, leafAt) and lakeLifeView.ts (Pixi, built once, frames by visibility). tree variant = treeVariantOf(i) into drawTree. Decor (reeds, cattail, flower, stone, mushroom, tuft; lily pads in the water) by seed = room id, never on the pier, trees, bushes, door zone, start. Birds perch on the pier and fly off within 80 px, fish shadows dart from a cast, 4 leaves fall from standing trees, 3 butterflies near flowers. Ambient life off with Reduce effects (decor stays). Numbers: LAKE_* in config/lakeside.ts. Water shimmer is still the artist's drawRipples. NOT done: shoreCells / tile strips / pier pieces / PNG hooks / warm tint.

## FP-1 / JU-1 / AU-1 coder side (first ten minutes, tavern juice, tavern sound; 16 Nov)
FP-1: shared/src/firstTen.ts (pure, tested): steps barrel, collect, load, menu, serve, coins (any order; the goal is the first undone step that is not waiting; a brew that is not ready makes collect and load wait, so play is never blocked), texts at readingMs through the toast, skip = off for good, one-time machine tips (barrel, stove, tap). State is device storage (FIRST_TEN_KEY 'pixel-hotel.first-ten'), no save bump, no prefs change; started only in a new game (st.introPending). client/src/ui/firstTenGuide.ts = a small card (class .first-ten, inline placement, top centre; the artist may restyle) with "n/6", the goal and a Skip button. Events are fired in game/tavernLife.ts. FIXLIST suspect 4 (hint order) is not touched: the quest card (HINTS) and this guide run side by side.
JU-1: client/src/render/tavernFx.ts (TavernFx: fx ParticlePool in view.markerLayer, drawn as small squares): pour splash drops while the avatar pours, spark bursts when a coin lands in the register and when a mug is served, steam wisps from every ready stove or barrel (STEAM_EVERY_MS). A served guest shows a smile bubble (the unhappy frown was already there). Reduce effects: nothing spawns; bubbles and sounds stay. TavernFx.update runs in gameLoop; paused while the dungeon is open. Shake is not used (no screen shake in the tavern).
AU-1: sound.ts adds door, arrive, ready, collect, uiOpen, uiClose (all with MIN_GAP_MS) and setAmbience('tavern' | null, crowd 0..1): a synthesised rumble, a murmur that grows with seated guests, and a soft note every 3.5 to 8.5 s; starts on the first tap, follows the sound toggle and volume. Hooks: arrive on a new guest (replaces bell), ready when a stove or barrel finishes (checked every second), collect on collecting, door in useDoor, uiOpen/uiClose on panels.onChange. NOT done: music files, a cheer on a served round, per-room music outside the tavern.

## DG1: the crypt layout (coder, 16 Nov; plan docs/PLAN-SPLICE-DUNGEON.md section 1; changes CLAUDE.md 10; no save change)
Files: shared/src/dungeon/layout.ts (generateCryptLayout: zones, templates, rooms, corridors, loops, nooks, vault, secrets, themes, things, pacing; the ORDER OF DRAWS is at the top of the file), rooms.ts (templates and masks), themes.ts, pacing.ts, layoutCommon.ts (shared helpers), legacyLayout.ts (the old layout, used by the mine and by tests that compare totals), shared/data/dungeonRooms.json, dungeonThemes.json, config/dungeon.ts (DUNGEON_ZONES, CORRIDOR_MAX, LOOPS, PACE_*, ROUTE_LEN_*, DUNGEON_LAYOUT_ATTEMPTS = 300). generate.ts: generateFloor -> layout.ts, generateMine -> legacyLayout. Tests: layout.test.ts (golden hash of seeds 1..20 x floors 1..3; changing the draw order changes it on purpose), generate.test.ts (rooms are checked on floor blocks, masks have holes).
Rules as built: a floor with 4 or more rooms starts from a 2 x 2 square of zones (a loop needs a cycle of neighbours); a child room is placed beside its parent with a gap of 1 to 3 blocks and a straight corridor on a row where both door blocks are floor (20% 2 wide); loops are straight corridors of at most 5 blocks between zone neighbours; a draw that breaks a rule (no loop, route outside 25..70 steps, a template used 3 times, fewer than 3 templates) is drawn again from the same stream (300 attempts; none failed over 12000 floors, the old layout is the last resort). The boss floor's last room is the arena (8 x 8, 4 pillars) and holds the exit, the king and the golden chest. Calm (enemy-free) themes only on floors of 4 or more rooms, one per floor, and their enemy rolls move to other rooms (cap 2 per room): enemy mean per floor is -3% (round 1) and -1% (round 2) of the old layout over 3000 seeds. Props are non-solid (decor kinds are strings; vault_arch, crack, gem_pile, rubble are stubs for the artist); the pacing pass moves enemies toward long enemy-free stretches of the route (best effort: about 3% of floors still have a stretch over 16 because the roll was too low) and puts a prop wherever no beat lies within 4 blocks, so every route point has a beat within 7 (tested). Generation is about 0.6 ms per floor (worst 9 ms of 1200).
simulate:dungeon (1000 runs per row, before -> after): round 1 value/run 97/96/97 -> 93/95/94 (350/500/700 ms), gold per banked run 46/47/45 -> 45/44/45; round 2 value/run 387/283/159/427 (350/500/700/500+iron) -> 393/297/183/422, gold per banked run 166/155/127/167 -> 163/157/135/167, survival 91/65/40/100% -> 93/70/45/100%, minutes per run 2.5/2.4/2.3/2.6 -> 1.9/2.0/1.9/2.0 (shorter routes). Gold and gems per banked run stay within 10%; only value/run of the slow 700 ms bot is 15% higher, because it survives more often. Rare drops per 100 runs are within noise. Next: DG2 (view hooks), then DG3 and DG4 tuning.

## SG2: the economy gate of the general splice rule (coder, 16 Nov; plan docs/PLAN-SPLICE-DUNGEON.md 2.7; no save change)
- shared/src/balance.ts: chains(), spliceSellLoops() run over allRecipes(). New: bestHarvestGemsPerCellMinute(), spliceGemRows(), plantsCapGoldPerHour(stage), cheapestSpliceCycle(depth) (dynamic programming over the recipes, no path walk). Config: SPLICE_GEM_CAP = 2 (config/farm.ts).
- shared/src/balance.test.ts: describe 'SG2 splice gate' = the ten groups of 2.7 (reachability, STRICT sell-back per chain and per step, cell-minutes, seeds 2 in 1 out, gems, packs without splice-only seeds, cycles depth 4, ore/furniture/brew caps, distribution, plants cap). `npm run simulate` has a section SG2 (10 cheapest and 10 dearest results, gem rate, cycles, plants cap).
- Numbers fixed, no test loosened: amber baseValue 40 -> 36 (amberbud_seed: its seed 1 + one harvest 7.5 sold was over the 8 gold of its starter seeds) and heartwood_throne_seed baseValue 90 -> 60 (sold 3 + 9 was over 11). The plants-cap test counts the trader's price net of the seed, limited by the farm's focused harvests per hour at level 8 and by the equal share a mixed hour gives the farm; base value is not the measure (it is only earned inside a dish, and that gold is the tavern's). 600 gold per focused hour, 120 in a mixed hour against 25% of 626 = 156.
- Distribution test (group 9): only categories that have a pool seed are counted (renormalised weights); the pool has no block, ore or style results yet. SG3 fills them: from then every category counts. Group 8 clothing duplicates giving no spare needs the SG3d style/clothing seed rule (not built): not tested yet.
- The 14 non-starter results of the current pool: all chains pass; best splice gems per cell-minute 0.150 (cap 0.375); cheapest loop of depth 4 costs 1270 gold-equivalent.
- CLAUDE.md 9 and 10b and docs/BRIEF.md now carry the SG1 (general rule), SG4 (plants on blocks) and SG2 wording.
- R4 boxes aligned with the new sprites (furniture.json, footprints unchanged): sofa seat 10 -> 16, back 22 -> 38 (height 70); bench seat 10 -> 18 (height 48); desk top 16 -> 28 (height 60, a surface: items on it stand higher); the rug box already fills its footprint. Test in client/src/render/furnitureArt.test.ts.

## SG3bc: crops, dishes, drinks, furniture and clothes seeds (coder, 16 Nov; no save change)
- Data: crops.json +8 (spliceOnly, seedPrice null: beet leek onion / pepper berry brown_cap / sunmelon honey_root), food.json +10 dishes, drinks.json +6 (they are brewable from the new crops; tiers auto), spliceSeeds.json +29 (6 drink seeds, 9 clothes seeds: belt apron braids tabard cloak kilt wayfarer_cloak moonweave top_knot, 14 furniture seeds), furniture/splice.json +14 (art boxes: dy = FRONT edge, height = max(-dy+z+h+d), tested by furnitureArt.test). types.ts unions extended. No clothing.json change (the pieces already existed).
- Per category and rank (non-starter seeds): drink common 3 rare 3 ultra 2 (one short), crop 3/3/3 (spiritbrew counts as crop), furniture 5/7/6, clothing 3/6/4, block 4/5/3. ore, style, material wait for SG3d.
- balance.ts: the gem-line harvest pool skips spliceOnly crops; guestGoldPerHour and poursPerHour average PLAIN_DRINKS/PLAIN_DISHES (no splice-crop input) so the S3/T1 tables stay 373/477/626. Loops over ALL drinks and dishes (brewSellLoops, dishSellLoops) still count the new ones.
- Ranked values changed to pass the STRICT sell-back: pepper 28, brown cap 24 (rare crops). top_knot and wayfarer_cloak seeds have 0 slack (13 of 13): SG3d reshuffles chains, re-run balance.test.ts.
- GOLDEN in spliceRule.test.ts repinned for the new pool; repin again after SG3d, then it is frozen.

## ST1 + R9 heights + hats (coder, 17 Nov; SAVE_VERSION 31 -> 32)
- Stacked blocks: Room.blocks is Record<"c,r", BlockCell[]> (bottom first), BLOCK_STACK_MAX 3 and BLOCK_STACK_RISE_PX 14 in config/blocks.ts. shared/src/blocks.ts: stackPush/stackPop/stackFull, placeBlock pushes, hitBlock hits and breaks the TOP only, blocksOverlapping lists every level (upgrade and Inn door clear return the whole stack). room.ts: blockStack, blockInCell = the TOP block, blockList gives {c, r, block, level}. New refusals 'stack_full' and 'stacked' (plant needs height 1). Migration 31 -> 32 wraps each block in an array (idempotent). Tests: shared/src/stackedBlocks.test.ts (+ fast-check), save.test.ts, blocksAPI.test.ts.
- Client stub: blockViews draws one view per level, each BLOCK_STACK_RISE_PX higher; punch shakes the top. NOT done (ST2): tapping a block with a block selected still PUNCHES (INPUT rule), so no stacking by tap yet; stack-aware hit testing, fade, ghost layer.
- R9 heights: register 34, lamp 28 (boxes rebuilt, footprints unchanged), menu_board z14-44 already matched; test in furnitureArt.test.ts.
- Hats: they DO render (wool cap code hat, straw hat PNG, seen in a browser). Fixes: (1) seen from behind a hat that hides 'front' dropped hair_front, which is the whole back hair there = bald head: now kept when facing up (avatarRig.ts); (2) the Avatar panel re-reads the owned clothes each time it opens (new hats stayed locked silhouettes). The Hat tab exists in the Avatar panel (not in character creation: no hat is owned at the start).

## FS1: free small decor on surfaces (coder, 17 Nov; no save change)
- FurnitureType.freeOnSurface (optional) on 13 onSurface pieces; register and tap_stand keep the cell rules. snapToSurface(..., types, snap): free pieces take any point on the top (snapCoord 4 px, whole px with Shift), clamped so the footprint stays inside the surface top; no overlap between free pieces; refused (null) only where a structural rider (register, tap stand) is. planGhost feeds the raw pointer (not the cell) for free types; moveItem keeps a free rider at its offset from the surface centre (turned with it), clamped inside the new top, not cell-snapped; pick up still returns riders. x,y stay the anchor, so no new field and no SAVE bump (old saves have lamps on cell spots, which are valid free spots).
- Draw order and lift already came from onItemUid (itemDepthKey sub order, surfaceHeight of the surface), so render/placer needed no code. Tests: furniture.test.ts (free decor group incl. fast-check), placing.test.ts.

## FIX-R2 (17 Nov, coder): TESTER RUN 2 fixes
- Farm: soil and plants render (e2e/farm.spec.ts); the tester planted through __ph.api, which bypasses the client room refresh, and the camera framed the avatar at the door.
- crops.json growMinutes now equals SEED_GROW_MS[rank] (2 / 20 / 180 min); only the legacy 15->16 migration reads it (save.test updated). Test in farm.test.ts.
- New game: createPlayer adds START_CROPS (turnip 2, potato 1) via ledger reason start, after createNewPlayer (so shared tests keep the old bag). Gold simulation does not model the bag; one extra brew is about 60 gold once.
- firstTenToastDue (shared/src/firstTen.ts): the done-toast only fires for the step on the card.
- Build mode (B) now shows the grid and the kitchen tint (late.syncGrid); the Settings grid toggle still hides both.
- Counter: top art box z36+h4, height 72; surfaceHeight 40 moves register, taps, mug and the pour bar with it (they derive from it, no SPOUT change needed).

## CAT HOOK + SG5 splice preview (coder, 17 Nov; no save change)
- CAT HOOK: client/src/render/catView.ts `createCatView()` -> { container, update(brain: PetBrain, nowMs), y, destroy }. Strips (artist draws, animator animates): client/src/assets/sprites/actors/cat_walk.png (4 frames), cat_sit.png (2), cat_sleep.png (2); a horizontal row of 32x32 frames, drawn FACING RIGHT (left = mirrored by code), feet at the bottom middle. Timing const CAT_STRIPS (walk 140 ms, sit 900, sleep 1400 per frame); 'follow' uses the walk strip. Missing strip = code-box cat. Purr heart = code heart while nowMs < brain.purrUntilMs. NOT wired into the game loop yet: nothing calls stepPet/createCatView in client/src/game (the cat is still not on screen); wiring = a later coder task (stepPet each frame, depth list by `y`).
- SG5: GameAPI.previewSplice(c, r, seed) -> SplicePreview (shared/src/splice.ts). shared/src/spliceAsk.ts: spliceNeedsAsk (new mix, or any rare+ ingredient/result, asks; a known common mix splices at once), spliceDialogText (result hidden unless found). Dialog client/src/game/spliceDialog.ts (on ui/confirmBuy). CSS classes for the artist: splice-extra, splice-row, splice-slot, splice-sign, splice-unknown, splice-rank. Retry after walking closer does not ask twice. Book Splice tab (cards per result seed) = SG6, not done.

## ST2 stack look + SG6 Book Splice tab (coder, 17 Nov; no save change)
- ST2 input decision: with a block selected, a TAP on a block cell with room on top stacks (shared/src/blockTap.ts blockTapAction: not for seeds, plants, stack_full or an avatar standing there = it punches then); a HOLD (300 ms) on a stack cell is not a hold-punch (holdTargetAt skips it) so it falls through to the place line; with nothing selected a tap or hold punches the top. Ghost: showGhost level = stack size, drawn one BLOCK_STACK_RISE_PX per level higher. Look: blockViews shadeOfLevel tints layers under the top (0xdd, 0xbb, floor 0x99); the top block stays full colour. Not done: fade of a stack over an avatar behind it, layer-by-layer punch fx beyond the shake of the top.
- SG6: bookEntries('splice') = SPLICE_RECIPES (kind 'recipe', key = pairKey, found via Player.splicesFound) then poolResultSeeds() minus special results (kind 'spliceSeed', key 'splice:<seedId>', found when Player.seen has the seed). bookPanel draws spliceSeed cards with card() plus the book-recipe class. bookRewards keep their claimed state in Player.bookRewards, so they never un-claim.

## ST3 walkable heights (coder, 17 Nov; no save change)
- Level of a cell = block stack size (0..BLOCK_STACK_MAX), derived from Room.blocks (navHeights.ts cellLevel / levelAtPoint). NavGrid.level? (row-major) makes nav.ts step-aware: canStep = level difference <= NAV_STEP_MAX (1, config/blocks.ts), diagonals need both side cells steppable, lineOfSight stays on ONE level (a stair is walked cell by cell, never smoothed across). The start cell may drop down any height (findPath dropFrom) so an avatar on a stack whose neighbours were broken is never stuck.
- The PLAYER grid (roomsApi.buildGrid) = buildWalkGrid: furniture, fixed things and PLANTS block, blocks do not (they are levels). GUESTS (tavernApi.tavernGrid, npcGrid, cat grid, placement refusals door/counter/seat_blocked via roomBlockers) still treat blocks as walls: guests never leave level 0; refusals stay on the safe side. A free but unreachable goal (a lone 2-stack from the floor) gives no path, as for any unreachable free cell.
- Client: gameLoop eases sprite.liftPx toward liftPxOfLevel(level) (LEVEL_LIFT_TAU_MS 70, easeLift), AvatarSprite.update draws at y - liftPx; on a stack the avatar depth key is the cell bottom + 1 (in front of its own blocks). Seated avatars use level 0. Not done: the dungeon/mine keep their own flat grid; no fade/occlusion; sounds/animation for the step; the avatar standing on a block can still be walked off only by stairs (or the one free drop from the start cell).

## OA-10: wall items free in x and y (coder, 17 Nov; no save change)
Item.y of a wall item is the sprite bottom inside the band (band top + min(height,64) .. foot); old items sit at the foot and stay valid, so no SAVE bump. shared/src/furniture.ts: wallItemRect, snapToWallSpot, canPlace (rect inside one band, no overlap with other wall items or an Inn doorway). planGhost: the ghost centre is the sprite middle (footprintCenter knows it). Ghost outline = wallItemRect. Rooms have no side walls (16 px border only): not built.

## OA-11 r2 run HUD (ui, 17 Nov)
client/src/ui/runBar.ts + runHud.css: bottom pill = bag pill (used/12, drawer with 12 slots + lunch hint on tap), run gold, gems, potion (Q), food (E), Leave (mine) / Abandon (crypt, needs onAbandon). Buttons 44 px; key hints hidden on touch (hover: none). Info panel in a run hides tavern name and wallet via :has(.hp-bar:not([hidden])). Checked 420x760 and 1000x700 screenshots; the open drawer was not captured.

## TUT-2 part 3: daily quests, events, achievements (coder, 17 Nov; SAVE 33)
- Rules: shared/src/questBoard.ts (pure; the date comes in as DayInfo from dayInfo(nowMs, tzOffsetMin)); data shared/data/quests.json (daily pool with area and minLevel, events as MM-DD ranges that may wrap New Year, achievements). GameState.quests = { claimed: string[] } only; progress = ledger entries with the quest reasons since the day / event start / ever (measure made = entries that put something in the bag, so a brew or cook counts when collected). Claim = applyChange reason quest, gold only. Dated daily claims of other days are dropped on the next claim.
- Daily pick: seeded hash shuffle of the pool by date, 3 from different areas, never the last two days (chained in 30-day blocks so it stays pure). Old hint quests (HINTS) stay on the first-run card (they pay gems as before) and show as first_* achievements, done when hintsDone passes them, never claimable (no save loss, nothing paid twice). Migration 32 adds quests.claimed.
- GameAPI getQuestBoard(tz) / claimQuest(id, tz); UI ui/questPanel.ts + ui/quests.css, panel name quests; the Quest button opens it and glows while a row is ready (craftPanels polls every 5 s), hidden while the tutorial runs. Event twist texts are data only (decor and guest changes belong to T-FUN-4).
- Hooks: PourFx.syncTapStates (tap_stand_dry / wet frames 32x48 per slot, wet tinted with the drink colour), PlantViews ripe sparkle (sprites/plants/ripe_sparkle.png, 2 frames, 450 ms; parseSpritePath accepts one strip file in plants), DungeonInput abandon (crypt only, like a defeat) wired to the run bar Abandon button, guideWorld pointers (Worlds button outside the tavern, ripe plant on the farm, the water at the lakeside).

## KITCHEN-WALL, CEL 3, TRADER OUT, MG-1/MG-2, TAP FORGIVENESS, tutorial from 0 (coder, 18 Nov; SAVE 37 and 38)
- KITCHEN INTO THE TAVERN (SAVE 37): shared/src/kitchenWall.ts (kitchenWall(room): inside = the roomShapes.json kitchen zone, walls = a one-cell ring on the floor around it, one doorway cell: south middle, then other south cells, west, east, north; needs floor on both sides). farmLayout.fixedBlockers / noPlaceRects return the ring (walking, placing and blocks refuse it), npcNav.guestZones adds the doorway, render/roomView.ts draws plank cells (box art: the artist may replace them). Removed: Room kind 'kitchen', shape kitchen_room, Player.kitchenRoomId, doors tavern_to_kitchen / kitchen_to_tavern, START_KITCHEN_ROOM_ID, KITCHEN_START_ITEMS, the guide step 'kitchen', GuideWorld.inKitchen. Data moved so the ring never covers other things: roomShapes.json shopStart (stove and barrel now INSIDE the zone on every shape; counters of long 112 -> 80, l_shape 176 -> 144, plus 336 -> 304, wide_hall 240 -> 208), long's kitchen zone x 5 -> 8 (L1..L3), innDoors.json: long tavern_to_cellar col 5 (all levels), square_shop L2 tavern_to_cellar col 13 (test kitchenWall.test.ts checks every shape and level: ring on floor, off the door zone and Inn doors, one doorway, inside reachable from the main door, start items outside the ring). Migration 36 -> 37 = cellarRooms.dissolveKitchenRoom (kitchen room items into the tavern inside via nearestValidPlacement, rider items come along, what stood on the ring goes to the nearest free cell or the bag, blocks on the ring go back to the bag (ledger block_place), the player in the kitchen room is moved to the tavern; 35 -> 36 now only builds the cellar for owned racks). Door hint: innDoorHint(room) names this room's destinations only (RUN 6 bug 2). Phone overview fit ends left of --side-col (cameraSetup.usableWidth, RUN 6 bug 6). Pour: Serve closes the bar panel at pour_ready. Worlds badge hidden in the tavern and cellar (placeLife.updateBadge). e2e: the tester's run6kc*.spec.ts test the removed kitchen room and must be rewritten by the tester; hints/run2..run5 find the stove in ph.st.items (any room) and need no change (not run here).
- CEL 3 (owner OK): racks per cellar level 2 / 3 / 3 (was 2 / 4 / 6). Old model share at level 8 best kitchen with 6 racks 58.9%, 5 racks 57.7%, 4 racks 56.3%, 3 racks 54.8% (cap 55%): 3 passed. it.fails removed.
- TRADER REMOVED (owner 18 Nov): deleted shared/src/trader.ts (+test), client/src/api/traderApi.ts (+test), client/src/ui/sellTab.ts (+test), GameAPI getSellRows / sell / sellSpare, packs.sellSpare / spareValue, config SELL_RATE(S), SELL_CONFIRM_QTY, SELL_HINT_STACKS, SPARE_SELL, BALANCE_TARGETS.maxSellShare, quest d_sell, the bag sell hint, the Sell tab and the spare Sell button. balance.ts lost the trader loops (ingredientsSellGold, dish / brew / block / pack / splice sell-back, plantsCapGoldPerHour, surplus gold, traderByActivity); the splice gates that do not sell (chains, cell-minutes, gems, cycles, distribution) stay. GoldSourceId = guests | dungeon. New bounds: minGoldShare 0.15, maxGoldShare 0.85, maxGoldShareBestKitchen 0.85 (CEL_GUEST_SHARE_MAX follows it). simulate: mixed hour 243 / 275 / 375 (new / level 3 / level 8), guests 76% / 77% / 77%, dungeon 24% / 23% / 23%; best kitchen guests 77% / 80% / 79%; level 8 with a full cellar of reserve 82.3%. First 30 min 217 gold, first hour 462 gold (unchanged). No gold number was changed. TODO (later, not built): player trading for spares, seeds, fish, crops and ore.
- MG-1 (owner delegated every section 8 decision to the plan's proposals): shared/src/stats.ts (StatId, effective(base, stat, bonuses): ...Pct scales, others add; mergeBonuses), shared/src/skills.ts, shared/data/skills.json (32 nodes: tavern, dungeon, fishing, mining, tiers 1..4, costs T1 1 each, T2 [1,2] or [2], T3 [2,2] or [2], T4 [2,3] or [3]; node effects and caps are the plan's 4.3 numbers), config SKILL_FIRST_LEVEL 2, SKILL_BOOK_MAX 4, SKILL_RESPEC_FREE 3, SKILL_RESPEC_GOLD 100, SKILL_TIER_STEP 2. Player.skills? (optional, SAVE 38 needs no data change: unspent points are derived). GameAPI: getSkills / buySkill / respecSkills (SkillsView: earned, spent, free, respec info, nodes with rank, nextCost, problem 'unknown' | 'maxed' | 'requires' | 'tier' | 'points'). Ledger reason 'respec'. No rule reads a bonus yet (MG-7). MG-2 level cap 12: levels.json maxLevel 12, total xp 620 / 830 / 1090 / 1400 for levels 9..12 (the plan listed "450, 620, 830, 1090"; 450 is level 8 already, so I added 1400 for level 12: ASK THE OWNER). Points at cap: 11 from levels + 4 Book = 15.
- TAP FORGIVENESS: shared/src/tapPick.ts (pickTap, atLeast, tapTolerance, tapMinSize; config TAP_TOLERANCE_PX touch 28 / mouse 20, TAP_MIN_SIZE_PX touch 44 / mouse 28), client/src/game/tapForgive.ts (candidates: furniture with a use by drawn sprite bounds, guests by body box), pointerInput.useHit (exact hit first, then the nearest near-miss, else walk), dungeon chests and rocks get the same slack in world px (enemies and gem piles were already generous), plain toasts are pointer-events none, guest markers above a head are inside the guest tolerance. NOT covered (exact as before): doors, plants, trees, the water, blocks, build mode.
- TUTORIAL: guide.json starts with zoom (Pinch two fingers / Scroll the wheel), walk, holdwalk; counter = steps done out of N from 0 (firstTenProgress), only up; events zoom (cameraControl onZoomGesture), holdwalk (onHoldWalkConfirmed after 300 ms), walk (avatar walked). 'Stand still to emote' says 'Stand up to emote' while sitting or lying. Device storage only: no save field.

## KITCHEN-ANNEX, fixed tavern shape, round table retired, farm art (coder, 18 Nov; SAVE 39)
- Geometry: roomShapes.json `kitchen` = per shape and level one rect (cells) OUTSIDE the main floor, added by room.ts (levelRects, annexRectOf, roomAnnex). kitchenWall.ts: top row = partition (walls + 2-cell door + doorOut cells kept free), the rest inside; upgradeRoom moves the annex contents down (cellarRooms.shiftAnnexContents, annexShift). Floor of annex cells is always KITCHEN_FLOOR_STYLE ('kitchen_tiles', config/world.ts; floorStyleAt, paint skips it).
- Migration 38 -> 39 (save.ts): moveKitchenToAnnex (old zones in LEGACY_KITCHEN_ZONES) then retireRoundTables (retireRoundTable.ts). Tests: kitchenAnnexMigration.test.ts, kitchenWallArt.test.ts.
- Render: kitchenWallArt.ts draws the partition (timber cells) and the doorway from sprites/doors/door_kitchen.png (code frame as fallback).
- Cellar door: roomFlow.useDoor -> offerCellar (level too low = toast; else confirmBuy 300 gold, then api.buildCellar; the player steps through again).
- NewPlayerChoice.shopShape is ignored (configForChoice); tests that need other shapes build createNewPlayer({...config, shopShape}). Start table = 'table' 2x1 at the old round table anchor, stools left/right in its row, front below its right cell (roomShapes shopStart key `table`).
- Furniture: placeIn 'farm' (PlaceIn type, canPlace, catalog WHERE), category farm_furniture: scarecrow (rare), straw_bale, farm_barrel. Sprite file for the artist's hay_bale is furniture/straw_bale.png because hay_bale is a block id (spriteAssets test: ids never meet).

## OPEN-KITCHEN (coder, 18 Nov; SAVE 40)
- Rules: roomShapes.json `kitchen` = per shape and level the annex rect in cells, hung under the main floor at x 0, touching other floor only along its top edge, never wider than door.x - 2 cells (a one-cell gap keeps the door's border and the door zone clear; kitchenAnnex.test.ts checks it). Areas: square_shop 35 / 54 / 66 cells (old 20 / 30 / 35), long 28 / 40 / 48, l_shape 40 / 60 / 66, plus 35 / 40 / 45 (5 wide: the central rect touches a wider annex), wide_hall 40 / 60 / 72. The annex is open: kitchen.ts kitchenZone(room) = roomAnnex(room) (the whole annex); no walls, no doorway, no no-place cells (farmLayout.noPlaceRects and shared/src/kitchenWall.ts are deleted; fixedBlockers is lakeside only). Guests still never enter (npcNav.guestZones adds the zone, tavernSeats gets it).
- Start layout (roomShapes.json shopStart, config TAVERN_START_ITEMS = the square tavern's): with A = the annex's top row, counter (80, (A-2)*32) facing down (register -32, tap stand 0 on it), table (192, (A-1)*32), stools 144 / 240 on its row and (208, A*32) in front, barrel (48, (A+2)*32), stove (144, (A+2)*32) = row A+1 inside the annex (long: stove 112, barrel 16, cluster one row up so the front stool clears the door zone). Everything stands in cols 1-8 above the annex; the camera needs no change: the avatar enters at the door (cols 8-9) right beside the cluster. config SHOP_START_ITEMS counter y 96 stays only as the migration 3 fallback. Test: kitchenAnnex.test.ts (placeable, inside, close, bar spot reachable, 9 x 7 frame). Old rules tests that hardcode the old spots use tavernTest.legacyStart (it moves the cluster back).
- Migration 39 -> 40: cellarRooms.growKitchenAnnex (roomAtLevel for every tavern; pieces off the floor go to the nearest free cell or the bag). dissolveKitchenRoom lost its wall-ring step (the ring is gone). Tests in kitchenAnnexMigration.test.ts.
- Render: roomView.ts draws no kitchen pieces; innDoors.ts no longer maps 'kitchen' door ids; sprites door_kitchen.png and kitchen_wall.png are deleted; tools/gen-door-art.mjs no longer makes door_kitchen.
- Open: roomPanel.ts text (ui) says 'annex behind the partition wall'; e2e run6kc2/run7 specs use the old doorway coordinates; not seen in a browser.

## MG-7 skill stats and the Skills panel (18 Nov)
- shared/src/skillRules.ts: one pure helper per stat (trayMaxOf, guestMaxOf, pourRangeOf, stoveBatchMaxOf, tapCapOf, caskSlotsOf, roomSpeedOf, runSpeedOf, potionHealOf, enemyWindupOf, pickCooldownOf, oreQtyOf, rockGemChanceOf, runBagSlotsOf) on top of stats.ts effective(); bonusesOf(player) = skillStats. No bonus = the config number exactly (tests). UNHOOKED_STATS lists what no rule reads yet (chestGlintBlocks, lightPlus, glintBlocks, hazardDmgPct, baitSavePct, deepCast, keepBaitOnLoss, bagSlotsPlus); the panel marks those nodes "Not active yet".
- Read in: tavern.ts nextOrder (tray), guests.ts (guest cap + away orders by seatsPlus), pour.ts pourGrade(ms, bonuses), cooking.ts startCook / maxBatchWith(max), taps.ts loadRoom / tapCards(cap), casks.ts fillCask / caskViews (a cask above the slots after a respec stays visible); dungeon: run.ts newRun/newMineRun take `skills` (a snapshot in RunPlayer.skill, bagSlots, lastStandUsed), bank.ts passes bonusesOf, step.ts reads speed, potion, windup (Parry = longer wind-up), Last stand, pick cooldown, double strike (rng only used with the stat), ore (share of base + chance of 1 more), gem chance, run bag limit; fishing.ts newFishSession(rng, gear, skill) (box, bite wait, rank odds, strikeBonusMs, drainScale). Client: st.skills (refreshed with the player in hotbarBag), walkApi and gameLoop use roomSpeedOf, tapsPanel/caskPanel/cookingPanel/runBar take the caps.
- Panel: ui/skillsPanel.ts (tabs per branch, tier headings with the lock, card = pips + now/next + reason, Learn(cost) asks first via confirmBuy, Respec in the strip with its cost; skillsText.ts is the pure text, tested). SkillsView got branchSpent + tierStep. Button: More grid, icon level (placeholder until MG-15).
- Balance: balance.ts and simulate do not read skills (a skilled player earns more through bigger batches / taps / trays, never directly); a max tavern branch is worth a few percent of guest throughput at most. Ask the owner if skills should enter BALANCE_TARGETS.
- Seat note: seatsPlus raises GUEST_MAX and AWAY_ORDERS_MAX, but guests still need a real seat, so it only matters in a tavern with 8 or more seats.

## UIR Lantern Dark (ui, 18 Nov)
- UIR-6..12 (ui): rows (.catalog-row, .menu-row, .recipe-card, .tap-row, .cask-card, .room-card, .quest-row) are flat 44 px lines with a divider in .panel-frame.ui-panel; catalog tiles have no Buy chip (price in candle text); .float-bar (place bar, item menu) is a dark pill; found Book cards are cream pages (tokens re-pointed inside .book-card); charmaker-panel, newgame-frame, run-drawer, fish-bar join the dark scope list; title board is .ui-panel; run bar is .ui-hud + a dark pill. Tabs: .panel-tabs .tab-btn are clip-path lantern tabs, open tab shows its label also on a phone. .frame, --frame-img2 and the Sell CSS (.sell-*, .pack-sell) are deleted; .sell-gain is now .pack-cost. Skills button icon is UI icon skills; sideButtons.setSkillsDot(on) exists, game/ must call it with pointsFree(p) > 0.
- client/src/ui/lantern.css holds the whole skin and is imported by ui/layout.ts (after ui.css and skin.css). Tokens --ui-* are in skin.css; classes are .ui-panel (dark panel) and .ui-hud (frameless text), because .panel is the panelShell placement class.
- Dark scope = `:is(.panel-frame, .confirm-panel, .paint-bar, .emote-menu).ui-panel`. Inside it the ui.css tokens are RE-POINTED (--text cream, --parch night, --slot-bg ink, --wood slate #4a5578 for plate backgrounds, --rank-common light slate), so all old inner pieces (.btn, .inset, .slot, .plate, cards) turn dark with no per-panel edits. Text that used --wood as colour is listed in one rule (light slate). A new panel: use panelShell and it is dark; add a new inner colour use of --wood as TEXT to that list.
- Parchment survives only as the confirm receipt (.slip) and chat bubbles. Not done: flat rows instead of cards (bar panel, catalog tiles), Book entry page, character maker and title (UIR-10), removing old .frame iron CSS (UIR-11), run bar and fish bar still .frame.

## MG-3 the dig mine (coder, 18 Nov)
- Rules: shared/src/dungeon/mineGen.ts generateDigMine(seed, depth) -> DigPlan {map, enemies, dig: DigState, route, pockets}; mineBlocks.ts (data shared/data/mineBlocks.json: hits, drop, filler / hard / rare / unbreakable, minDepth, weight + weightPerDepth, placeholder colours); mineStep.ts (digInput, digWalkTarget, digAfterWalk, digHazardTick, glintingCells, glintingChests), called from step.ts. A dig run is a DungeonRun with place 'mine', run.dig (kinds row-major, hits, hazards, rare, rev), maxFloors DIG_DEPTH_MAX, lanternEndsAt null. Digging makes a NEW map object (blocks copied, one cell floor) so dungeonNavGrid's cache rebuilds; the old run is untouched.
- Generation: bedrock border, dirt/clay band (DIG_DIRT_BAND), 4-7 rectangle pockets (cut corners) from the top spawn to the bottom exit (exit >= DIG_EXIT_MIN_DIST steps away), 28 + 3 * depth ore veins (random walks, kinds by weight at the depth), the cheapest dig route (Dijkstra, hard blocks cost +100) with hard blocks on it turned to stone (so bare hands always get through, hits <= DIG_ROUTE_HITS_MAX 160), rare blocks (0-2, from depth 2: crystal; from depth 3 also gold vein and diamond) at least 6 blocks off the route and 5 from the spawn, 0-2 slimes/bats and 0-2 cave-in tiles per pocket (not the spawn pocket, not within 5 blocks of the spawn). Plan said cellular automaton caves: pockets are rectangles instead (simple, counted exactly). Golden seed 1234 depth 1 pinned in mineGen.test.ts.
- Dig: click_dig {c, r} walks to the nearest open neighbour, one swing per tap at pickCooldownOf(skill), hits per swing from the pickaxe (steel = 2) and Double strike. Mithril needs minesMithril (event dig_too_hard). Drops: ore qty 1-2 (oreQtyOf = Prospector), a gem roll (gem material chance + gemDrop 'rock' at the block's gemRank, same ranks as the old rocks); stone, dirt, clay drop their block with DIG_FILLER_DROP_CHANCE (0.15) and are simply not picked up when the bag is full (they never push ore out; ore that does not fit is left behind as before).
- Cave-in tile: armed (a faint seam) -> stepping on it starts DIG_CAVEIN_TELL_MS (700) of cracking (event cave_crack, the tile flashes) -> fallen; DIG_CAVEIN_DAMAGE (4, hazardDamageOf: Careful step, never below 1) only if the player still stands on it; Last stand applies. lastHitBy 'cave-in'.
- Skill hooks now live: Lantern lightPlus -> digLightPxOf (fog radius, DIG_LIGHT_BLOCKS 7 + n), Ore sense glintBlocks -> glintBlocksOf (rare blocks glint within DIG_GLINT_BLOCKS 3 + n blocks, even in the dark), Careful step hazardDmgPct, Treasure sense chestGlintBlocks -> glintingChests (crypt chests show through the dark within n blocks), Strong arm/Double strike/Prospector/Gem eye/Pack mule as before. UNHOOKED_STATS = baitSavePct, deepCast, keepBaitOnLoss, bagSlotsPlus. The client light layer's player pool is NOT widened by lightPlus (only the fog radius).
- Materials: coal (common 4), gold_nugget (rare 24), diamond (ultra_rare 60) added to materials.json + BaseMaterialId; crystal reused ("Crystal"). No selling, so no SELL_RATES; owner may retune baseValue. Book: listed as 'Mine' sources.
- Save: DungeonRun.dig is optional and JSON-safe, so a run saved mid-way keeps it and an old run has none: SAVE_VERSION stays 39, no migration.
- Client: dungeon/digArt.ts (DigLayer: one Graphics per row, only dirty rows redrawn; placeholder code-art; glints), dungeonView (same floor keeps fog and views when the map object changes, digCellAt, glints, fog radius), dungeonScreen (tap on a seen block = click_dig; hold uses the HoldControl 'rock' target with the CELL index as id, holdDig; effects for dig, dig_broken, dig_too_hard, cave_crack, cave_in), light.ts (no wall lanterns in a dig map), game/dungeonMode.ts text. e2e/mg3dig.spec.ts.
- Not done (MG-4/5 leftovers): enemy variety/lava/gas hazards, depth-themed blocks, mine art PNGs (MG-15), "Depth" label and exit art in the info panel (ui: it still says "Crypt, floor 1 of 10"), a rock beetle, balance groups MG/SK (ore per hour, gems per hour of the dig mine are NOT in balance.ts; its mine block still models the old rocks), light layer pool for lightPlus.

## PixelLab furniture pipeline (artist, 18 Nov)
- tools/pixellab-fit.mjs <furnitureId> [suffixes]: reads art-src/pixellab/<id>.png, trims, box-downsamples (majority colour, dark outline preferred) or stretches wide pieces up to 1.5x so the width equals the furniture.json footprint (spriteAssets.test: width = footprint, height <= d + height + 8), snaps to shared/src/palette.ts, writes client/src/assets/sprites/furniture/<id>.png. Suffix list writes copies (bar_stool _up,_right: symmetric).
- PixelLab output is much smaller than the canvas (a barrel is about 31x38); no upscale for 1-cell pieces. Details and ledger: docs/PLAN-PIXELLAB-ART.md.

## RUN 8 UI fixes (coder, 18 Nov)
- panelShell.ts: .panel-strip is now the last child of .panel-frame (footer inside the Lantern Dark frame; lantern.css `.panel-frame > .panel-strip`). Bag Sort/Stack and Skills Respec use it.
- skillsPanel.ts NODE_ICON maps each skill node id to an existing pixelIcons name (branch icon fallback). Panels with class tabs-named show all tab names (Bar: Serve/Menu).
- 19 Nov: the OPEN sign board is in the top-left column under the info panel on every size (the phone fixed position is gone); its rope is `.top-left:has(> .open-sign:not([hidden]))::before` from the viewport top (safe-area aware), --sign-w/--sign-h on .top-left size the board and the rope. Worlds is a column button (sideButtons.ts COLUMN_LABELS).
- Phone: pour bar 110 px (skin.css), OPEN sign 30 px high without icon (lantern.css, now declutter.css 28 px), .first-ten pointer-events none except Skip, phone panel-tabs tighter with a right fade.

## Furniture thumbnails from sprites (RUN9-ICONS, 18 Nov)
ui/itemIcon.ts furnitureIconUrl: the furniture sprite (down) is drawn to a canvas, trimmed to its opaque box (render/iconTrim.ts trimBounds) and fitted in 32x32 (fitInSlot: whole-number growth up to 2x, nearest-neighbour shrink, centred), cached per type as a data URL; no complete sprite falls back to icons/<id>.png, then the code icon. Rank border is CSS, untouched.

## HUD declutter (ui, 18 Nov)
UID: ui/declutter.css loads last (layout.ts). Rules in shared/src/hudIdle.ts (HUD_FADE_AFTER_MS 3000, HUD_FADE_ALPHA 0.25, GUIDE_IDLE_MS 4000); client ui/hudIdle.ts sets class hud-faded on #ui and feeds firstTenGuide (idle param, wired in tavernLife). Never fades with a panel, toast, pour bar, finger down, build/placing/paint, More open or the dungeon. Walking is not activity for the fade. The active-drink button no longer exists (hands-on pour has only the world hint). Hotbar untouched by owner order.

## PIXELLAB-HOOKS: render coordinates for the new tavern sprites (coder, 19 Nov)
- propAnimSpecs: stove png [16,31] flames (strip stove_fire 3 x 14x9), smoke [21,1]; tap_stand drips at png [5,23] and [25,23] (the nozzle tips of tap_stand.png 32x44).
- pourFx: no sprite strips any more. The mug, stream and green gauge are code boxes at the nozzle of the tap that holds the ordered drink (found from the taps passed to syncTapStates; slot 0 = local x -11, slot 1 = +9, y -21 above the stand foot); the gauge sits on the outer side. LEVER (19 Nov): the world base is tap_stand_nolever.png (furnitureSprite.ts), syncRest draws 2 overlay sprites of tap_stand_lever.png (frames 12 x 11, 0-3 left knob, 4-7 right; at sprite x 0 / 20, y 0), pourFx.update sets the frame from pullT of the pouring slot (leverFrame.ts), stop() resets. Made by tools/gen-tap-lever.mjs from tap_stand.png (rerun after a new base). tap_stand_mug / mugfill deleted.
- furnitureArt.SPRITE_SURFACE_HEIGHT: counter 28, counter_ext 23 (sprites are flat: counter.png 39 px, front edge of the top at 25). Table sprites: table.png 48 / prep_table 52 / long_table 47 px are not re-measured here.

## LOGO (19 Nov)
logo.gif = PixelLab 256x256 still (barrel mug, candles, plank with PocketBarrel) animated with animate_image (candle flicker, foam drips, sparkle), frames in art-src/pixellab/logo_pl, tools/build-logo-gif.mjs snaps to Endesga 32 and writes a 16-frame ping-pong (10 cs). favicon.png = barrel crop (32x32) because the lettering is unreadable at 32.

## PixelLab UI proof set (artist, 19 Nov)
Art in art-src/pixellab/ui/ (38 PNGs, palette bad 0, NOT wired): panel_dark 112x110 (9-slice 16 px all sides), panel_parchment 234x234 (20 px), btn_round 61x61 (+_pressed, _disabled), btn_pill 101x33 (+_pressed, _disabled), tab_active / tab_inactive / tab_disabled 86x35, bar_frame 218x24, bar_fill 193x17 (sits at offset 12,4 inside bar_frame, clip its width to the percent; bar_full = frame with a full fill), sign_open / sign_closed 161x85 (_s = 81x43 half size), icon_* 61x61 on a round disc (_s = 31x31): coin gem book hammer swords more bag close plus minus. Pixel scale: PixelLab UI draws at about 1 art px per px of a 256 canvas, so native pieces are bigger than the old 60x28 sign; use the _s files or scale by whole numbers. Known weak spots: the bar frame is a bevelled gold bar (fill sits slightly high), the dark panel centre is transparent (put the Lantern night colour behind it), pill and disc normal state is the gold ACTIVE look, the dull brown PRESSED look doubles as the inactive tab. Tools: tools/pixellab-ui-fit.mjs <unzipped zips dir>, tools/pixellab-ui-sheet.mjs <out.png>. Owner sheet: Desktop/PocketBarrel-styletest/ui-art/ui-contact-sheet.png.

## PixelLab panel frame + title screen (ui, 19 Nov)
client/src/ui/panelArt.css (last panel skin, imported in layout.ts): `:is(.panel-frame, .confirm-panel, .charmaker-panel, .newgame-frame, .run-drawer).ui-panel.ui-panel` gets border 24 px + border-image of assets/ui/panel_dark.png (slice 24: the corner plates are 23 px, 16 left gaps), night colour behind (background-clip padding-box), close disc moved to -28 px. paint-bar, emote-menu, fish-bar, HUD cards keep the plain Lantern look (small). Title: ui/titleScreen.ts builds .title-head/.title-menu/.title-motes/.title-life/.title-version for title.css; savedAgo() is pure (tested). Unused proof art still: btn_round, tabs, bar, sign, parchment panel, icons.

## Panel close X (ui, 19 Nov)
.panel-close (panels.ts add(), confirmBuy.ts) is an empty button; all looks in client/src/ui/close.css (loaded last): PixelLab icon_close_s as client/src/assets/ui/close_x.png, 31 px art at 1x (pixelated), 45x45 box, top/right -4 px, hover brightness, :active sinks 2 px + darker, :focus-visible 2 px butter ring. Older rules in ui.css/skin.css/lantern.css are overridden, not deleted. Other proof-set art (btn_round, pills, panels) is still unwired.

## TF-1..5 tavern flow slice 1 (19 Nov, coder)
- Files: shared/src/barSpots.ts (BarSpot, barSpots(items, room, npcGrid), freeBarSpots, barSpotFor, barServePoint, barTopPoint, barSpotIndex, chooseSpot) + guestsBar.ts (handOver, speedTip, grabAll, serveRoute) + tests; guests.ts stepTavern runs bar guests; tray.ts ordersStrip(t, pouringId?) chips have where + state 'pouring'; client/src/api/tavernApi.ts grabAll, serveAll (h.serveTour), carryHeld/handOver, errand stage 'handover' (apiShared TavernTask).
- Guest optional fields kind2 ('bar'), barSpot {barUid,c,r}; no SAVE bump (guests are runtime; a loaded bar guest with an open order stays, others are dropped by catchUpTavern). Mess for a bar spot: seatUid = the bar piece, seatIndex = barSpotIndex(cell) = 1000 + r*1000 + c; x,y = half a cell toward the bar.
- Bar guests only when TavernWorld.barGuests (default config BAR_GUESTS_ENABLED = false). With the flag off the rng stream and every old test are unchanged. Spots: one per customer-side front cell of the counter and each counter_ext, max BAR_SPOTS_MAX 8, only cells free + reachable in npcGrid.
- Bar guests order DRINKS only (plan open decision 5); patience BAR_PATIENCE_MS; speed tip BAR_SPEED_TIP_RATE if handed over within BAR_SPEED_TIP_MS of ordering; drink time BAR_DRINK_MIN/MAX_MS.
- serveStops: a bar guest's 'table' point is where they stand (a drink is handed over from the staff side: barServePoint), so serveGuest on a bar guest pours first, then carryHeld/handOver does the hand-over walk.

## ON-5 Account panel (19 Nov, coder)
- Flag: build with VITE_CLOUD_SAVE=1 and VITE_SERVER_URL=https://server.pocketbarrel.com (cloudConfig; default off, then no button and no panel exist). More grid gets Account (uiShell.ts accountButton, panel added in game/settingsPanels.ts).
- Sync rule (shared/src/saveConflict.ts planSync + newestSide + restampSave): localAt / remoteAt / lastSyncAt (device storage key pixel-hotel-cloud-lastsync, written by cloudSave.ts after every upload, download, resolve; cleared on log out). One side changed = upload or download; both changed or no shared past = 'conflict' (dialog, newest highlighted, Decide later changes nothing). Keep this device = the local save is re-stamped savedAt above the cloud one (the server refuses older uploads, server/ unchanged), uploaded, then imported locally so both match (page reloads). Use the cloud save = fetch + import.
- Login and register run a sync at once. Texts in ui/accountText.ts (banned: 'This account is banned. You can keep playing offline on this device.'). Tests: saveConflict.test.ts, cloudSave.test.ts (fake fetch), accountText.test.ts, e2e/account.spec.ts + account.config.ts (mocked server, port 4250, one browser).

## TF-6/7/9 bar guests drawn, strip, balance (19 Nov, coder)
- Render: guestViews Walker.barPose ('lean' while to_bar done/bar_wait/order, 'drink' in bar_drink; avatarSprite.setBarPose, only UP has art, other facings idle); the drinker's mug is a Meal on the bar top (barTopPoint); bar Mess uses the existing tableMess (the counter is a surface). render/barSpotMarkers.ts: faint foot markers, shown only while a guest is in phase to_bar or placer.active (tavernLife syncBarMarkers, 300 ms poll). 'served' event: a bar guest gets the reach gesture + the usual sparkle.
- Strip (ui/ordersStrip.ts + ordersStripLogic.ts): chip badge B/T (text placeholder, data-where), 'pouring' state (pouringId = pourFor.guestId), Grab all (2+ idle orders of one item) and Serve all (2+ ready), tray icon tap = bestGuestForTrayItem; CSS hooks in ordersStrip.css (artist may restyle).
- Balance TF-9: guestGoldPerHour(stage, prep, barShare) uses BAR_STAY_S (shorter stay = seats turn over faster, a ceiling) + speed tip; BAR_SHARE_ASSUMED 0.3; test in balance.test.ts; `npm run simulate [-- --bar-share=0.4]` prints it. Result: guest share of the best-kitchen mixed hour stays 78-80% (cap 85%); supply (mugs) is the limit so gold barely moves (+1 to 1.2%).
- Tests of table guests: tavernTest.ts tavernWorld sets barGuests false; LocalGameAPI.barGuests = false in tapsAPI/tavernAPI tests.

## Stove range art and outline fix (19 Nov, artist)
- stove: PixelLab 96x80 (art-src/pixellab/stove.png) fitted to 64x69; windows left x 12-23 / right x 36-48, y 44-56; strips rebuilt by tools/gen-pixellab-states.mjs (WIN/WY constants at the STOVE block). Run outline-fix BEFORE gen-pixellab-states (states copy the body).
- Outline rule for PixelLab furniture: ring-1 outline colour 3e2731, 1 px; tools/outline-fix.mjs <ids> (idempotent: a fixed sprite has no 181425 ring left), tools/outline-audit.mjs prints black % and 2 px %. New PixelLab pieces: run outline-fix after pixellab-fit. Proportions: table 64x48, chair 32x48, bench 64x33 judged believable vs the 54 px avatar (not changed).

## Stove 2 x 1 (19 Nov, coder)
- furniture.json stove w 64 d 32 (facings down only; standPoint dy 24 unchanged). Anchor x sits on the cell line: start spots shopStart.stove x = 160 (square_shop, l_shape, wide_hall), 96 (long), 128 (plus), all inside the annex; config TAVERN_START_ITEMS stove x 160.
- SAVE 41 widenStoves (shared/src/stoveWide.ts, test stoveWide.test.ts): a valid pose is kept; else old cell grows right (+16), else left (-16), preferring the annex when it stood there; else nearest free cell; else bag. cellarRooms.moveKitchenToAnnex uses the old 1-cell footprint for stoves.
- Prep tables (64 wide) beside the stove: left at stove.x - 64. prepTablesFor/edgeAdjacent unchanged (shared edge works for any width).
- Render: propAnimSpecs STOVE_FLAME_PNG [[17,53],[42,53]] (two oven windows, strip frameW 14), STOVE_SMOKE_PNG [48,1]; code fallback boxes widened x2 in furniture.json.

## DOORS redo (19 Nov, artist)
Owner: 'the cellar door is nice but the other doors are like the wallpaper'. tools/gen-door-art.mjs (deterministic, Endesga 32) now also writes door_tavern, door_suite, door_garden (96x64, anchor bottom centre = foot of the wall band) and door_spill_garden (64x14). Same stone arch + 2 px outline as the cellar door; the picture shows the DESTINATION (tavern: barrel, table, mug, hearth glow, mug sign; suite: bed, bedside lamp, moon window, star sign; garden: green daylight, path, vines, leaf sign). innDoors.ts doorSpriteId maps the six ids; doorSpill gives warm spill (green for the garden); the code-drawn looks stay as the fallback. shared innDoorHasSprite = all six ids. Checked on bare, brick, plaster, wood_panels, hedge (sheets in Desktop/PocketBarrel-styletest/doors). Only the cellar down door has an open picture.

## CAM-LOCK v2 (19 Nov, coder)
- shared/src/cameraFollow.ts: playCameraLocked(state) (locked unless dungeon, build, paint, placing or lookAround), freeAreaCamera, firstViewCamera (furniture mean in the free area, avatar kept on screen). client/src/game/cameraSetup.ts freeHeight() = top of .hotbar; startIntro uses firstViewCamera over usableWidth() x freeHeight(). pointerInput isCameraLocked = playCameraLocked; onWalkHold is false in Look around. gameLoop: lockWas/lookReturn ease back (CAMERA_FOLLOW_EASE_MS) when Look around ends; it ends on walking or a room change. uiShell: lookButton (data-more-label 'Look around', icon 'look') + late.setLookAround.
- Cellar walking bug (owner 19 Nov): not reproduced. client/src/api/cellarWalkAPI.test.ts: new game, level 2, build cellar, door in, tap-walk and every free cell reachable at cellar levels 1 to 3, and enterRoom by map. e2e/cellarwalk.spec.ts: real browser (desktop mouse), walks fine, also after a reload inside the cellar. tavernLife 'walk' event is now ignored when the avatar is not in the tavern.

## MODULAR BAR ART (19 Nov, artist; WIRED 19 Nov by the coder, see MODULAR BAR + KITCHEN ABOVE below)
Source: one PixelLab 96x48 straight bar run (art-src/pixellab/bar/straight_src.png, style anchor = counter.png; corner_src.png was tested and not used: AI diagonal view cannot tile). tools/gen-bar-art.mjs builds every piece from its pixels (no scaling; centre cell made mirror-symmetric so the straight tile repeats endlessly; Endesga snap); tools/bar-sheet.mjs makes the contact sheet (Desktop PocketBarrel-styletest/bar). All pieces 32 px wide, ANCHOR = bottom centre of the 32x32 cell, outline 402931, bar top = 25 px above the floor line (like counter, surface about 28).
- HORIZONTAL run (front faces down), 32x39: bar_straight (tiles), bar_end_left, bar_end_right (cap + foot), bar_straight_up (staff back: plain planks, no brass/feet).
- VERTICAL run, 32x58: bar_straight_right (middle cell; right side with brass rail visible; left = mirror), bar_end_up (north cap, row 0 outline), bar_end_down (south end: top rim + front panel at rows 32..57). The top plate is rows 0..31 and sits 25 px ABOVE the cell's floor: bottom 26 rows of a middle cell are transparent on purpose (the cell below draws its plate there). Sprite bottom = cell bottom, so draw as usual by y.
- CORNERS 32x58, named by the two cells they connect to: bar_corner_se (arms east+south), bar_corner_sw (west+south), bar_corner_ne (east+north), bar_corner_nw (west+north). Only these 4 are needed (a corner has one horizontal and one vertical neighbour). Left-facing pieces: mirror _right only for bar_straight_right; corners/ends are drawn in all orientations (no mirror, light stays top-left).
- Autotile rule for the coder: horizontal neighbours only -> straight (end_left/right when one side free); vertical only -> straight_right (end_up/end_down at the ends); one H + one V -> the matching corner; T and crosses: use the corner/straight of the main run (not drawn). An isolated cell: bar_end_left or the existing counter art. Register/tap_stand sit on the top at SPRITE_SURFACE_HEIGHT 28 for horizontal pieces (checked on the sheet).
- KNOWN: the vertical top plate is 21 px wide while the horizontal top face is 13 rows (foreshortened), so a corner looks like a chunky bend; 1 px notch at the se corner join; no T pieces; feet repeat once per cell (not per 3 cells).

## NPC LINES (19 Nov, owner: more speech, small jokes)
- shared/data/npcLines.json: flat `moment -> string[]`, each line <= NPC_LINE_MAX 40 chars, unique per moment (npcTalk.test.ts); 428 lines in 32 moments. No npcRoles.json exists (roles live elsewhere).
- WIRED today (guests.ts sayOut): cheap, fair, high, too_high, lovely, no_seat, no_menu, table_talk, toast, drink_talk, order_wait, unhappy, thanks (20-30 lines each, about 1 in 6 a joke).
- DATA ONLY, NOT WIRED (keys exist, nothing says them yet): arrive, arrive_group, perfect_pour, tip, eating, leave_happy, leave_unhappy, busy, quiet, bar_guest, staff, group_chat, night, rain, gag_water, gag_cat, gag_barrel, gag_regular, rare_joke.
- HOOKS NEEDED (coder): say arrive/arrive_group at the door, perfect_pour/tip on a perfect pour and tip, eating while eating, leave_happy/leave_unhappy split from thanks/unhappy; busy/quiet by seat fill; night/rain by time/weather; bar_guest/staff by role; gag_* and rare_joke as a low-chance (about 8-10%) extra roll or a per-guest trait (a water-only regular, the cat gag when the cat is placed); optional weights in the schema (string or {t,w}); line frequency tuning TALK_CHANCE.

## ICONS-1 (19 Nov, artist)
Icon pipeline: item icons = client/src/assets/sprites/icons/<id>.png (32x32, itemIcon.ts spriteIcon first). UI icons = client/src/assets/ui/icons/<IconName>.png, glob-loaded in ui/pixelIcons.ts: pixelIcon() returns an svg with an <image> (class px16 px-art, 32 px; 16 px in small spots = nearest 2x down, check them), pixelIconUrl() returns the png url; code maps stay as fallback for names without a png (hammer, lantern, sprout, pot, level, refused, smile...). Raw sources and snapped 32x32 in art-src/pixellab/icons. Still code-drawn: packIconUrl/gemPieceIconUrl (data icon {shape,colors}), all crops, food, drinks, fish, furniture without a thumbnail, clothing, enemies drops, blocks, skill node icons.

## A1 guide pointer + stock checks, A2 build pick (19 Nov, coder)
- ROOT CAUSES. (a) guideWorld frame() hid the pointer whenever a panel was open: now panelTarget() points inside it. (b) tavernLife holdQuest set questButton.hidden while the tutorial ran, and the Quest button lives in the More grid: removed. (c) the arrow was two CSS border triangles; a box-sizing or size override collapses them to a filled block: now an inline SVG (guidePointer.ts), the CSS pseudo rules are gone. (d) placeOn added +8 px, ignored the layer border and scale and device pixels: now the exact centre, clamped to the layer, snapped to device px; a target in the closed More grid points at More (uiButton). (e) the stove step only had a one-off top-up: GuideStock (shared/src/guideStock.ts) + guideBlocker / guideFixFor / guideCardText in firstTen.ts + guide.json fixes (noCook, noBrew, noMugs, noGold, hasSeeds, hasWall); the card text AND the pointer use the fix.
- A2. Placement data is fine (shared/src/smallPieces.test.ts: every wall, decor and rug type plans ok on the right snap; a wall piece fails only over an Inn doorway). Real gaps: build-mode selection was pixel-exact (no tap forgiveness), so candles, lamps and wall items were hard to hit, and the grid only draws floor cells, so wall bands and bar tops showed nothing. Fixed: isTinyPiece + buildPick (touch box and tolerance, ahead of the big piece under it) and CellGrid.setAids (faint wall bands and surface tops while building or placing wall/surface pieces; follows the Settings grid toggle).
- Not done: the panel pointer relies on class names (.collect-btn, .btn.primary, .tap-load); world targets (worldToScreen) still assume #ui and the canvas share an origin.

## UI TUTORIAL + PACKS (19 Nov)
Files: client/src/ui/guideCard.css, packsCards.css (both imported last in layout.ts), firstTenGuide.ts (icon), guidePointer.ts (SVG ring/arrow), packsView.ts, packOpening.ts (pixelIconUrl('packs')), catalogPanel.ts ('catalog-tab' listener, tab-gems), sideButtons.ts (Packs first in More), game/uiShell.ts (packsButton, account icon). skin.css: art icons (.px-art) show at 24 px in small spots.

FURN-AUDIT (19 Nov): contact sheets: sh tools/furniture-sheets.sh <outdir> <prefix> (labelled 3x, 16 per sheet). Fetch a PixelLab 1-dir object: node tools/pl-fetch.mjs name=objectId -> art-src/pixellab/v3/name.png; copy to art-src/pixellab/<id>.png, node tools/pixellab-fit.mjs <id>, node tools/outline-fix.mjs <id>. Canvas size does not set the content size (a 44 px canvas gave a 24 px mimic); brewing_barrel_ready is rebuilt by tools/gen-pixellab-states.mjs (froth box y 1-11, x 4-27).

## POND ART SET (19 Nov, artist; staged, NOT wired; owner: 'the pond is just a square and tapping it moves all around')

Sources art-src/pixellab/lake/ (PixelLab, raw), finals art-src/staging/lake/ (Endesga 32, check-palette bad 0), built by `node tools/gen-pond-art.mjs` (reorders, snaps, drift frames, ripple rings, sample sheet; 0 scaling). Sample sheet Desktop/PocketBarrel-styletest/pond/sample_pond_4x.png (+ set_sheet_4x.png). Tiles have no outline (the shore line is drawn in the tile). Cell = 32 px = BUILD_CELL, so the pond lives on the build grid (room 576 x 384 = 18 x 12 cells).

TERRAIN LEVELS and VERTEX GRID: store the pond as a grid of (cols+1) x (rows+1) VERTEX levels v[r][c]: 0 grass, 1 sand, 2 shallow water, 3 deep water. A cell (c,r) has the corners NW=v[r][c], NE=v[r][c+1], SE=v[r+1][c+1], SW=v[r+1][c]. RULE: max - min of the four corners must be <= 1 (smooth the grid so a neighbour never differs by 2; tools/gen-pond-art.mjs smooth() does it). Any shape (kidney, lobes, inlet) is just a different grid: that replaces LAKE_WATER's 3 rects.

TILE PICK (pickTile in the tool, copy it): lo = min corner, hi = max corner. lo == hi -> solid: level 0 = tiles_grass_sand idx 15, level 1 = tiles_grass_sand idx 0, level 2 = tiles_sand_water idx 0, level 3 = tiles_shallow_deep idx 0. lo != hi -> set = [tiles_grass_sand, tiles_sand_water, tiles_shallow_deep][lo], idx = (NW==lo ? 1:0) | (NE==lo ? 2:0) | (SE==lo ? 4:0) | (SW==lo ? 8:0). In the sheets UPPER = the lower level number (grass over sand, sand over water, shallow over deep), so the bit is 1 when the corner level equals lo. idx 0 = all corners are the lower terrain (sand / shallow / deep... see solid rows above, they use the same sheets), idx 15 = all upper. Cell source rect in a sheet: x = (idx % 4) * 32, y = floor(idx / 4) * 32.
FILES (4 x 4 sheets of 32 px, 128 x 128, mask order): tiles_grass_sand.png (upper grass, lower sand, brown earth rim), tiles_sand_water.png (upper sand, lower shallow water, wet sand and white foam), tiles_shallow_deep.png (upper shallow, lower deep, foam fleck rim). The grass 'tiles' are the lakeside meadow: they match the farm grass look but are NOT the farm floor texture, use them only around the pond (or stay with the floor style outside and put the pond on a sand-only ring: level 0 outside the ring = the existing grass floor, then tile idx 15 can be skipped).
WATER ANIMATION: water_shallow_drift.png and water_deep_drift.png = 4 frames of 32 x 32 (128 x 32 strips), the all-water tile drifting (8 px x, 3 px y per frame; loop, 250 ms per frame, seamless by wrap). Draw solid water cells (and the water part under foam tiles is baked, so only SOLID water cells animate; the rim tiles stay still, which reads as calm shore). Phase per cell = hash(c, r) % 4 so the pond does not blink in unison. If frames are too costly: a 4-frame texture in a TilingSprite behind a mask is equivalent.
RIPPLES: ripple.png = 4 frames of 32 x 32, ring grows (r 3, 6, 9, 12 px, flattened 0.55), 150 ms per frame, one shot, centred at (16,16); play at the bobber landing, on a bite, and on a catch (replaces LakeFx's code rings if wanted; anchor centre).
DECOR (anchor = bottom centre, draw order by y with items; sizes are final, never scale): reeds.png 32x48 (cattails, put 1 to 3 along sand/shallow edges), lily_flower.png 32x32 and lily_plain.png 32x32 (float on level 2 or 3 water cells, flat layer BELOW the avatar and above water; not on cast cells), rocks.png 32x32 (sand or shallow, blocks nothing visually), fish_shadow.png 32x16 (existing LAKE_FISH_SHADOWS drift sprites, under the lily layer; draw at 60 percent alpha), rowboat.png 64x40 (decor on deep water, never a cast target; optional, one per lake; blocks nothing, it is on water), lantern_post.png 32x64 (stands on the pier edge or the shore, sits in the y-sorted list; its glow can reuse the light layer, warm orange), pier_cap.png 32x32 (the pier's far END: planks plus posts, north-south, put at the last pier cell; rot90 by `ROT` in the tool if an east-west end is needed).
PIER: pier_deck_h0/h1.png (planks run left to right, for an east-west pier) and pier_deck_v0/v1.png (north-south), 32x32 flat deck tiles, alternate 0 and 1 by (c + r) % 2. Deck is walkable (existing LAKE_PIER semantic): the pier cells are the nav floor over water. Suggested pier: start on a sand cell (level 1) and run 3 to 5 cells into shallow/deep water; one lantern_post at the shore end, pier_cap at the water end. Because the deck has no outline add a 1 px rim in code (3e2731, the outline colour) on the sides that touch water, or leave it (reads fine in the sample sheet).
CAST CELLS (replaces castSpots/distToWater(LAKE_WATER)): a cast cell = a nav-free (walkable) cell, level 0 or 1 or a pier cell, that has at least one water cell (level 2 or 3, all four corners >= 2) within 1 cell (8-neighbourhood) OR is a pier cell. Water cells (all four corners >= 2) block walking (lakeBlockers); the two foam/rim levels (cells with any corner at 1 and any at 2) are SHORE cells and are walkable = the spots to stand on. A tap on water (isWater point from the grid) picks nearestCastSpot(target) as now; the bobber lands on the nearest water point at least CAST_MIN_PX from the avatar. Rule for the owner bug ('it moves all around it'): the tap target is snapped to the nearest cast cell by path length, not by straight distance, and a tap on water that is farther than CAST_REACH_PX from every cast cell by path still casts from the nearest one (never wanders around the pond).
SIZES: tile 32, strips 128 x 32 (4 frames), reeds 32x48, lily 32x32, rocks 32x32, fish 32x16, rowboat 64x40, lantern 32x64, pier tiles 32x32. Hooks for the coder: shared/config/lakeside.ts (LAKE_WATER, LAKE_PIER -> a vertex grid + pier cells data), shared/src/lakeLayout.ts (isWater, lakeBlockers, castSpots from the grid), client/src/lakeside/lakesideArt.ts (drawLake/drawPier -> tile sprites), lakeLife (lily pads, fish shadows over water cells).

## POND REWORK (19 Nov, coder A3; wires POND ART SET)
- Data: shared/src/config/lakeside.ts LAKE_LEVELS (19 x 13 vertex digits, 0 grass 1 sand 2 shallow 3 deep), LAKE_CELL 32 (= BUILD_CELL, tested), LAKE_PIER now 5 cells (x 192..352, row 5, starts on the west shore), LAKE_POND_DECOR (lantern, rowboat, 3 reeds, 2 rocks; look only), CAST_AIM_WEIGHT 0.5. LAKE_WATER is GONE: use waterRects() (row runs of water cells). Bushes moved off the sand (8 now).
- Rules (shared/src/lakeLayout.ts): cellCorners NW,NE,SE,SW; isWaterCell = all corners >= 2; lakeBlockers = water cells minus pier cells + trunks; shore cells (corners 1 and 2) walk; isWater(p) = water cell or the watery part of a shore cell (bilinear terrainAt >= 1.5), never the pier; castSpots = free cells within 1 cell of water + pier cells; nearestCastSpot = min (path length px from the avatar, nav.ts pathCosts Dijkstra) + CAST_AIM_WEIGHT x straight distance to the tap. Standing on a cast spot = cast at once; from the door = the nearest shore by path. bobberPoint walks out along the line until it is in water.
- Input: pointerInput onWalkHold refuses a press on water (lakeside.waterUnder): the old early hold-walk headed for the nearest free cell by straight line (often the far shore).
- Art: PNGs moved from art-src/staging/lake to client/src/assets/sprites/lake (tools/gen-pond-art.mjs writes there now). tools/pond-shore-cut.mjs makes tiles_grass_sand_cut.png (the tile grass made transparent: the tile grass 3e8948 is darker than the floor grass 63c74d, so the room floor shows around the pond, no seams). client/src/lakeside/pondTiles.ts pickPondTile (the spec rule; level 0 = no tile) + driftFrame (hash phase, 250 ms); pondView.ts draws tiles, drift strips on solid water, the deck (h0/h1 by (c+r)%2, pier_cap turned a quarter on the end cell, 1 px outline on water sides), rowboat/rocks flat, reeds/lantern in the depth list. lakeLifeView: lily_flower/lily_plain and reeds PNGs for decorSpots, fish_shadow.png at 60%; lakeLife fish swim in FISH_WATER (runs of 3+ cells off the pier row); grass decor stays off the sand. The code lake, ripples and pier in lakesideArt.ts are deleted.
- Not wired: ripple.png (LakeFx code rings stay), the lantern's glow in the light layer.

## ICONS-2 (19 Nov, artist)
Sheet method for icon sets: one create_image_pro_flash sheet (prompt: exactly C columns by R rows grid, each icon centered in its own 32x32 cell, row-by-row list) = 6 gens for up to 30 icons; slice with node tools/pixellab-icon-slice.mjs <sheet> <cols> <outDir> names... (GAP=2 env merges loose parts; blobs, no scaling, Endesga snap). Icons that straddle cells get cut by a grid slicer, hence blobs. Item ids in client/src/assets/sprites/icons (crops, seeds, drinks, dishes, fish, materials, clothing, hair; seed id of glowcap is glowcap_spore); UI names in client/src/assets/ui/icons. Undone: no icon for ids beyond these (e.g. skills tree icons, quest icons, furniture without PNG). Fish row was redone once (tilted plump fish read better at 24 px than flat side views).

## MODULAR BAR + KITCHEN ABOVE (19 Nov, coder job 3d, SAVE 42)
- Files: shared/src/modularBar.ts (BAR_PIECE 'bar', barTileFor / barTiles, convertCounters), kitchenAbove.ts (remapRoomContents, moveKitchenAbove, annexUpgradeMap), room.ts (annexAbove, mainShiftOf, annexRectOf above/below), furniture.ts canPlace + behindAllReachable, barExtension.ts canRemoveBarPiece (last piece stays), barSpots.ts (no spot in front of a register/tap cell, BAR_SPOT_GAP), innDoors.ts (shopLegacy for old taverns, cellar door in the annex back wall). Migration 41 -> 42 in save.ts: convertCounters then moveKitchenAbove (tests: modularBar.test.ts, kitchenAboveMigration.test.ts, kitchenAnnex.test.ts).
- Art: client/src/assets/sprites/furniture/bar_<tile>.png, tile names hmid hendl hendr hback (left-right run, end caps, staff back) vmid vendn vends (up-down run) cse csw cne cnw (corners named by the two arms). Staged names map: bar_straight=hmid, bar_straight_up=hback, bar_straight_right=vmid, bar_end_up=vendn, bar_end_down=vends, bar_corner_xx=cxx. ItemViews calls barTiles on sync and FurnitureSprite.set(tile) swaps the sprite; a missing tile file keeps the facing art. No T pieces (a T keeps its left-right run). SPRITE_SURFACE_HEIGHT bar 28.
- START LAYOUT (roomShapes.json shopStart per shape, level 1): bar..bar_end = the pieces (facing down) on the first main-floor row, the annex behind them; tap_stand = the piece with the stand, register on the first piece; stools in the row in front; table + 4 chairs two free rows further; stove and barrel in the annex. Square, L and wide hall: 6 pieces; plus: annex widened to 7 cells (x 6..12, 6 pieces); long: 3 pieces only (annex 4 wide at level 1; widening it needs its suite and garden doors moved, OPEN). Tests: kitchenAnnex.test.ts (bar length, register first, tap middle, stools in front, every piece valid after upgrade to levels 2 and 3).
- Bar stays reachable: canPlace checks the staff spot behind EVERY bar piece from the door (behindAllReachable), blocks.ts does the same for blocks. Staff enters the annex through the main-floor cells beside the bar (a bar that fills the whole annex width would shut it off and is refused).

## RUN 12 UI FIXES (19 Nov, ui worker)
- guidePointer.ts: place() with a point outside the layer sets class `edge` (ring hidden) and --edge-rot; the arrow is clamped EDGE_MARGIN (56 px) inside the view (extra room top 40 / bottom 60) and turns to point at the target; guide.css `.guide-pointer.edge`. placeOn() scrolls a target inside .panel-body/.card-grid into view once per target (the wall step card sat below the visible list, so the ring clamped to the screen bottom).
- Workshop chips: `.recipe-needs .need` is cream; Lantern's --ok (#63c74d) text on it was unreadable. Text is now --night in .workshop-panel, ready chips get a green edge.
- declutter.css: the idle fade keeps the side column at 60% (was 25%, discs looked ghostly).
- Not done (hooks): camera ease toward an off-screen guide target (game/cameraSetup), build grid contrast at overview zoom and an outline on the selected small piece (client/src/render/build aids).

## R13 TUTORIAL CARD + MARKER SIZES
guideCard.css bottom block is the final layer for .first-ten (beats skin.css/declutter.css); dots+count are in .first-ten-meta. All marker scales live in client/src/render/markerSize.ts (ui.css .order-bubble widths mirror it: 12/16 px). Test script e2e/_r13shot.mjs (shots r13-shots/).

## ICONS-3 (19 Nov, artist)
Redid catalog/worlds/workshop UI icons (stall, globe, anvil). Sheet prompt WITHOUT a style_image worked (6 gens, 4x3 list of subjects); with a style strip the subjects were ignored. tools/icon-zoom.mjs (preview x N) and tools/icon-contact.mjs (cells on dark grey) for checking. Unused candidates in art-src/pixellab/icons3/out (ledger, crate, shelf, compass, signpost, parchment, bench, tools, sparks): free to use for e.g. a Shop/Packs variant.


STOOL GROUNDING (19 Nov, artist): bar_stool floated because its outer legs ended at row 30 while the centre foot ended at row 35 (36 px sprite, bottom = anchor, no transparent padding). tools/stool-ground.mjs extends the outer legs to row 34 and bakes a faint contact shadow (3e2731 alpha 90, rows 31-35). The room also draws a code shadow (roomAtmosphere drawShadow, centred on the anchor, mostly hidden under the sprite). Audit of every chair, bench, sofa and throne: lowest opaque row per foot column = last PNG row, except heartwood_throne_right (side view, feet 3-6 px up, left unchanged).

## AU-2 MUSIC (19 Nov, audio coder)
- Files (client/src/audio): musicData.ts = the six tracks as data (voice = string of `NOTE:len` tokens, `-` rest, noise voice uses k/s/h drums; every voice must fill bars*stepsPerBar steps, tested), sequencer.ts = pure logic (noteHz, parsePattern, eventsBetween lookahead window, trackFor(place), fadePlan, crossfadeGains equal power, volumeGain squared curve), music.ts = Web Audio wrapper (100 ms timer schedules the next 0.5 s, one gain bus per track, crossfade 1.6 s, gain ramps so no clicks), sound.ts owns a Music and adds setMusic(id|null), setMusicVolume(v), SFX serve / bite / confirm / error, a hidden tab suspends the AudioContext, master gain now ramps (setTargetAtTime).
- Tracks: tavern (D jig 6/8, 100 bpm, 16 bars ~19 s), title (also hotel, C, 80), dungeon (A minor, 70, drone + heartbeat), mine (E minor 60, drips), lakeside (G, 72), farm (C, 96). Original. Places: shop/kitchen/cellar -> tavern, hotel/title -> title.
- Prefs: musicVolume (default 0.4, own slider "Music"; the old `volume` slider is now labelled "Effects" = SFX). Music starts only after the first tap (Sound.unlock attaches it), stops when Sound is off.
- NEEDED in game/ (not done, other owner): see NEWS AU-2: `new Sound(prefs.sound, prefs.volume, prefs.musicVolume)` in core.ts; settingsPanels onMusicVolume -> prefs.musicVolume + sound.setMusicVolume + savePrefs; in openRoom `sound.setMusic(trackFor(st.room.kind))`; dungeon start/leave `setMusic('dungeon'|'mine')` then back to the room track; title screen `setMusic('title')`.

## OB-9 MUSIC REBUILD (audio coder, 21 Nov)
- Files (client/src/audio): musicForm.ts (pure: chordNotes, parseChords, padEvents, arpEvents, 16-bar form FORM_BARS/sectionOf/arcLevel, leadTranspose, dropout, accentFor, humanize with seeded mulberry32, swingDelay, dottedEighth), musicFx.ts (pure: makeImpulse reverb IR, pulseCoeffs 25% pulse), musicVoices.ts (Web Audio synths: lead, bass+sub, bell, drone, pad, pluck, drums), music.ts (graph + scheduler). Tests: musicForm.test.ts, sequencer.test.ts.
- Data: every Voice has a `role`; every Track has `chords` (one per bar, `D+A` = two in a bar), `pad`, optional `arp`, `kit` (jig/tom/shaker), `reverb {seconds,damp,mix}`, optional `swing`. Pad and arp are GENERATED from the chords (parseTrack adds them); a data voice still must fill the loop.
- Graph (built once in attach): role bus -> track bus -> mix -> compressor (-18 dB, 3:1) -> lowpass 7 kHz -> out; sends: reverb (20 ms pre-delay, generated stereo IR per track, return 0.5, one convolver, impulse swapped at track start) and echo (dotted eighth of the track bpm, feedback 0.3 through lowpass 2.4 kHz). Reverb/echo buses fade with the track bus.
- Form: 16 bars (an 8-bar tune plays twice). Sections of 4 bars: pad+bass at 0.6, + lead, + drums and arp, all. Odd loop: lead an octave up. Kick skips beat 1 every 4th bar, bass out every 8th bar. Jitter lead/arp 8 ms, bass 4, drums 3 (kick 0), velocity accent +/-8%, lead +/-3 cents, swing on straight-eighth tracks.
- All numbers are from docs/RESEARCH-FLOOR-MUSIC.md and untuned by ear: mix levels (MIX 0.75, SENDS in music.ts, track `pad`/`arp.gain`) are the first things to turn after listening.
- SFX: sound.ts already had pour, coin, bell, door, ready, clink, step; the 5 research SFX were not added (they would replace existing sounds; owner call).

## BARE FLOOR AND WALL ART (artist 19 Nov)
floors/bare.png and walls/bare.png are PixelLab (64x64; wall repeats sideways, 2 px 3e2731 foot, top row outline). Sources and variants: art-src/pixellab/floorwall (f0..f15 = the 16 floor tiles of one create_tiles_pro sheet, w1/w1s wall, floor_bare_b/_c variants, mock sheets). roomView.ts uses one TilingSprite per floor rect, so variants are unused until a hook picks per cell; the side border and corners are code rects (BORDER_COLOR).

## R14 emote menu + bar riders (UI worker, 19 Nov)
- Emote: createEmoteButton still appends .emote-menu to #ui; sideButtons.ts moves it into .more-wrap (declutter.css R14: absolute, right calc(100% + 8px), top 0, like .more-menu) and the Emote More item is a grid item like its neighbours. Phone 360: menu x 8..300, More at 308.
- Toasts: .toast.ui-hud is a dark card (declutter.css R14a). Idle side discs: 42% night fill (R14b). More glow: keyframes more-glow (peak alpha 0.4).
- Bar riders: furnitureArt.riderLift(under, underType, riderY). bar_hmid top face = rows 1..12 of 39 (heights 26..37); front edge height 25. Lift 28 at depth 0, down to 5 at depth 32. Only the 'bar' type; tables keep surfaceHeight/topFace.

## FLOOR/WALL RESEARCH + FLOORWALL2 (artist 19 Nov)
- Repetition: the eye locks onto single features (knots, nails, bright planks, plank end joints) repeating every tile; remove them, keep value variation in broad soft patches, test a large tiled field zoomed out ([slynyrd top-down tiles](https://www.slynyrd.com/blog/2019/8/27/pixelblog-20-top-down-tiles), [sprite-ai seam problem](https://www.sprite-ai.art/blog/seamless-pixel-art-tiles), [zahni tile tricks](https://zahni.itch.io/overworld/devlog/809069/tricks-for-tile-based-terrain)).
- Low contrast background or no texture at all; more contrast = more volume but less readability behind characters ([pixeljoint thread](https://pixeljoint.com/forum/printer_friendly_posts.asp?TID=25903), [OGA world of tiles](https://opengameart.org/content/chapter-8-a-world-of-tiles)). A slightly different tone per tile turns into a checkerboard.
- Bigger tiles / variants / offsets break the grid: a 256x256 seamless floor repeats every 8 cells; random plank lengths with wrapped joints; floor value clearly below the furniture (furniture uses b86f50/d77643/f77622, the floor 733e39 + 3e2731 streaks).
- PixelLab create_tiles_pro with a 10-colour palette gave flat near-black tiles: do floors procedurally. Endesga has no step between 3e2731 and 733e39; 68386c has the same luminance as 733e39 (use for dim joints only, it shows purple).
- Installed: floors/bare.png 64x64 with NO end joints (joints repeat as bricks in 64 px), plank 16 px, seed 5. Staged 256 versions in art-src/staging/floorwall2 (bare_256 = with joints, bare_dark_256, wood_planks/stone_tiles/kitchen_tiles/red_carpet_256 map to those style ids; cobble_256 and chequer_256 need new style ids). HOOK: client/src/render/spriteAssets.test.ts SIZES floors [64,64] must accept square multiples of 64; roomView TilingSprite tilePosition -x,-y keeps a 256 tile aligned to the 32 px grid, no other change.
- Wall: PixelLab flash 64x64 seed 21 (half-timber posts, cream plaster, dark plank wainscot), snapped, top row 3e2731, x-seamless by tools/tile-seamless.mjs band 8; door arches sit fine on it (mock).
- Stool: PixelLab 32x48 seed 3 (chair.png style), trimmed 32x42 + faint 90-alpha shadow row; _right/_up are the same round stool. Register: PixelLab 32x32 seed 4, front-on, padded to 32x32 (test needs height >= 32).
- Bar v2 draft (tools/gen-bar-art2.mjs, same geometry, framed panels, iron footrail) read like drawers: NOT installed; staged bar_v2_draft. Tools: tools/mock-tavern.mjs (mock room from real PNGs, floor=, wall=, stool=), tools/bar-mock.mjs.

## DOOR TAP AREA (coder, 19 Nov; owner bug "all doors do nothing", "too small", "I glitched in it")
- Root cause: client doorGoalAt only knew the 2x1 spot cells (innDoors.json), while the door art is drawn in the back wall band above the spot. A tap on the picture walked to the nearest free cell (the spot) and never triggered (only the GOAL counts). Reproduced with e2e/doors.spec.ts (ART=1, desktop click on the arch: avatar idle on the spot, no toast).
- shared/src/innDoors.ts doorTapAt(room, p, margin) = doorway (wall band) + DOOR_TAP_SIDE_CELLS (1) beside it + spot + DOOR_TAP_FRONT_CELLS (1) in front; two overlapping areas: the nearer door centre wins. doorWalkPoint = the spot cell under the tap. Client doorGoal.ts doorGoalAt/doorWalkGoal; pointerInput (tap: margin = tapTolerance/zoom, a door beats nearTap, an exact item hit still wins) and blockInput steerWalk (hold-walk) walk to the spot. A path that only crosses a door still never counts.
- Arrival: shared/src/doorArrive.ts doorArrivalPoint (DOOR_ARRIVE_CELLS = 1 in front, else nearest reachable free non-door cell); roomsApi.useDoor puts the avatar there idle, roomFlow.openRoom no longer adds the step-down path.
- Tests: shared innDoors.test.ts (doorTapAt), client/src/game/doorGoal.test.ts, client/src/api/innDoorsWalkAPI.test.ts (every door of every room, 3 aims each, new games of all hotel shapes + save 41 of all tavern shapes migrated; crate in front of the arrival). e2e: PB_URL=http://127.0.0.1:<port> npx playwright test -c e2e/doors.config.ts (use 127.0.0.1: localhost resolved to another server here).

## R15 SIDE COLUMN ICON SCALE
ui/sizes.css: --side-scale (default 1; 1.2 on fine pointer, width >= 900, height >= 500) drives --side-btn, --side-icon and the More item size for the right column only. Art is 32 px, so only 1.5x screens get an exact 2x (43 css px); others are pixelated 1.2x. Tune by changing --side-scale.
- WIRED 19 Nov (coder): core.ts makes Sound (with musicVolume) BEFORE runTitleScreen and calls setMusic('title'); runTitleScreen(root, peek, storage, audio?) toggles sound/volume live; prefs are read again after the title. gameLoop.ts sets the music every frame from trackFor(dungeon.isActive ? dungeon.place : st.room.kind) when it changes (covers openRoom, dungeon/mine start, leave, death; no call in roomFlow). settingsPanels onMusicVolume. SFX: tavernLife 'served' -> serve, lakesideScreen bite -> bite, core.ts click listener: .confirm-yes button -> confirm, uiShell toast wrapper: toastKind tone warn -> error. Already called: coin, door, pour, levelUp/chestOpen (dungeon fxSpec).

## DOOR DEPTH (artist, 19 Nov)
Owner: doors had 0 depth. tools/gen-door-art.mjs depth(g) runs AFTER each interior: 5 px reveal ring inside the frame (top dark, left jamb shade, right jamb lit, jamb courses), dark recess edge, dither cast shadow from lintel + left jamb onto the interior, two-part threshold step (lit top face, front face) in the bottom 6 px. Sprites keep 96x64 / anchor bottom centre; innDoors.ts and doorTapAt unchanged. Interiors are cropped ~5 px by the reveal. Old art: art-src/pixellab/old19g (with gen-door-art.old.mjs).

## R16 GUIDE HIGHLIGHT (ui, 19 Nov)
ui/highlight.css .pk-hl is the one highlight: a positioned box with class pk-hl and --hl-w/--hl-h (css px) draws 4 cream corner brackets (hollow). Guide pointer (ui/guidePointer.ts, guideCard.css final layer) uses it plus pk-hl-pulse. Open: ground footstep trail (needs findPath from avatar to target in game/guideWorld.ts), camera ease toward target, a walk-target ring (none exists in code), the hint chip and ready-dot keep their old look.


## R16 GUIDE TRAIL + PEEK (coder, 19 Nov)
- guideWorld.ts publishes st.guideWorld each frame = the FLOOR point of the step's world target in this room (item anchor, guest feet, coins, door spot centre, floor spot, ripe plant cell, water rect centre); null with a panel open, a UI-button target, the Worlds fallback or no step.
- Trail: game/guideTrail.ts (createGuideTrail, updated from gameLoop) draws one Graphics in view.gridLayer (above rugs, under items): findPath on buildNavGrid(room, roomBlockers) re-made when the avatar cell, target cell, room or item count changes; the path's first point is the live avatar. shared/src/guideTrail.ts trailDots: dot every GUIDE_TRAIL_SPACING_PX (12), none within GUIDE_TRAIL_SKIP_PX (14) of either end, quarter-stepped alpha, fades over the last GUIDE_TRAIL_FADE_PX (40) and as the remaining path shrinks (arrival), one bright dot steps along every GUIDE_TRAIL_PULSE_MS (140; frozen with reduceEffects), max GUIDE_TRAIL_MAX_DOTS (40). Colours: cream 2x2, butter 3x3 pulse, outline 1 px drop shadow down-right. Hidden in build mode, the dungeon, with a panel open.
- Peek: gameLoop after the lock block: avatar still for GUIDE_PEEK_DELAY_MS (900), no intro/new-game intro, no Look around, no build, no hold, no panel, no ease-back running: camera eases (easeCamera, GUIDE_PEEK_TAU_MS 260) to clampCamera(guidePeekCamera(st.camera, avatar, target, freeW, freeH)) = the smallest move that brings the target GUIDE_PEEK_MARGIN_PX (56) inside the FREE area (cameraSetup freeW/freeH = usableWidth/freeHeight, now returned) while the avatar stays inside it. A target already in view = no move (so the FIRST VIEW stays). The next walk eases back to the lock through the existing easeOff (CAMERA_FOLLOW_EASE_MS).
## MISCLICK-PROOF INTERACTION (coder, 19 Nov; owner: "I often misclick on NPCs, taps, the stove; button on PC, big hitbox on phone")
- Pure: shared/src/interact.ts (interactPriority, interactLabel, interactOrder/nearestInteract, cycleIndex, pressStaysOn, bigTapsOn) + tests; shared/src/tapPick.ts TapTarget.priority (hit first, then priority, then distance, then depth) and tapOptions(touch, big). Config clientInput.ts: TAP_BIG_PX {40, 56}, INTERACT_PRIORITY {urgent 3, machine 2, seat 1, other 0}, INTERACT_REACH_PX 80, INTERACT_CONFIRM_MS 150, INTERACT_SLIDE_TAP_MS 600.
- Client: game/tapForgive.ts candidates carry an InteractState (stove/barrel ready from machineStates, taps = pour while pourControl waits, bar = Serve while orders are open, seats, use, guests ONLY with an open order when the tavern is known) -> pickAt / pickOfItem / reachables (world areas). game/interactAssist.ts: chooseTap (urgent hit > exact useful hit > forgiven pick unless a door wins; shared by click AND hover), hover, press highlight + slide-off cancel, E / Space / Tab keys, context button, walk-target ring (markWalk, fades 300 ms after arrival). ui/interactUi.ts + interactUi.css: highlight uses the shared .pk-hl brackets (ui/highlight.css) + .interact-tag, .interact-confirm ring, .ctx-btn (needs pointer-events: auto: #ui passes the pointer through), .walk-mark.
- Input plumbing: input/cameraControl.ts hooks onPressMove (every move of the press, touch too) and onPressEnd(p, tap|slide|other); slide = moved past 8 px with no hold and no early walk, camera locked, under INTERACT_SLIDE_TAP_MS. pourControl.holdStart/holdEnd (the context button and E start/stop a pour like Space). prefs.bigTaps (null = default by device), Settings Look > Big tap targets.
- Click change: a tap on a NON-usable piece (plain table) now also uses the nearest usable thing (was: walk). Hover hit uses app.renderer.events.rootBoundary.hitTest. e2e/misclick.spec.ts (desktop hover tag Cook + pointer cursor; phone context button Menu opens the Bar panel), shots misclick-shots/.

## RUN 13 UI FIXES (ui, 19 Nov)
- Pixel font has no bold: never font-weight 700 on pixel text (faux bold turned the C of Common into an O). Catalog tabs: closed tabs shrink to 36 px min inside .catalog-panel so 7 tabs end left of the right column. Orders strip: nowrap under 700 px. declutter.css: .hud-faded is ignored while .first-ten is visible. Not yet checked in a browser.

SK-7 skill icons (20 Nov, artist): 99 icons staged in art-src/staging/skill-icons/<id>.png (icon id = node id; hearth + 7 branch_* + 91 nodes). Made by 4 create_image_pro_flash 160x160 sheets of 25 (6 gens each), art-src/pixellab/skillicons (list.mjs = id + description, slice.mjs, G=4), tools/pixellab-icon-slice.mjs; Endesga snapped, 32x32. Wiring (manager): copy to client/src/assets/ui/skills/, pack to skill_icons.png if wanted.

## UI RUN14 FIXES + SK-7 icons wiring (ui, 20 Nov)
- Skills tabs: .skills-panel .panel-tabs (skills.css) are icon-only 40 px, max-width 100%, scroll if still too narrow; the open branch name is the first item of .skills-head. Seen 1000x700 (tabs 597..889, panel right edge 931, column 939) and 420x760 (14..308).
- Icons: 99 PNG (32x32) copied from art-src/staging/skill-icons to client/src/assets/ui/skills; ui/skillIcons.ts skillIconUrl(id) (glob). Branch tabs use branch_<id>, node cards use node.icon, shown at 32 css px, image-rendering pixelated (.skill-emblem). ore_sense is in OVERRIDE_FALLBACK (reads as a bomb): the card falls back to the code icon gem until the artist redraws it; then remove it from that set.
- Capital C: ui.css @font-face 'Pixel Caps' = Jersey 15 limited to U+0043, second in --font after the digits. Every capital C in the UI uses it (looked at Catalog and Packs, 1x).
- Orders row (phone only): last rule of ordersStrip.css, left edge, bottom-clear + 6 px, max-width 50vw - edge, scrolls. The context button (interactUi.css) is still bottom-centre and may cover the welcome toast (RUN 14 #1 second half, not changed).

## 3g NPC TALK HOOKS + RUN 14/13 camera fixes (coder, 20 Nov)
- Talk moments (shared/data/npcLines.json, NPC_LINE_MAX 40, no repeat per moment via TavernState.lastLines): guests.ts stepTavern says arrive / arrive_group (leader, when stepping in), bar_guest (reaching the bar spot), eating (each sip, TALK_CHANCE.eating), thanks or leave_happy (50/50 on paying), leave_unhappy (no seat / refused price), and in tableTalk busy (4+ guests) / quiet (1) / group_chat (same group) with TALK_CHANCE.ambient, else a gag (gag_water, gag_cat, gag_barrel, gag_regular, rare_joke) with TALK_CHANCE.gag. perfect_pour / tip / staff are said at hand-over by tavernApi.deliverySays (deliverOrder and handOver now return perfect + tip; staff lines go over the player avatar id). night and rain are NOT wired (no time of day or weather in the rules). sayFrom(state, moment, chance, rng) in npcTalk.ts. The rng draw count per guest step changed (seeded tests pass).
- Camera peek: guidePeekCamera lets the target win when avatar and target cannot both fit on an axis (the first-view camera leaves the avatar near the bottom edge; the old clamp pulled the camera back). Measured in a browser: camera y 291 -> 205 at zoom 3.
- cloudAutoSync (flag VITE_CLOUD_SAVE only): settingsPanels wraps storage.set for the save key -> changed(); flush on visibilitychange hidden and pagehide; onBehind toast. Level-up toast: hotbarBag refreshInventory compares the level (not in a run or the intro). Free respec toast: craftPanels respec hook.

SK-7 ore_sense (20 Nov, artist): redrawn as a single 32x32 object (tools/pixellab-icon-fetch.mjs, style anchor lantern.png); no longer held back in skillIcons.ts (OVERRIDE_FALLBACK is now empty; keep the hook for future weak icons).

## 3e FOOD STASH + REFILL LOOP (coder, 21 Nov; SAVE 44)
- Rules: shared/src/stash.ts (StashSlot, load/unload/addToStash one click, stashStockFor reserve, stashStop, takePlate, returnOrphanStash, stashCards, bagDishes), refill.ts (refillTaps, refillStash, lowStockMarks, tapNumber, stashView for the panel), slotMemo.ts (TavernState.lastLoaded 'tap:uid:slot' / 'stash:uid:slot': what a slot held last; unloading by hand or the piece leaving forgets it), stashStart.ts (STASH_PIECE serving_hatch, stashSpot: free annex spot nearest the stove, never on an Inn door spot, first not touching a stove so a prep table still fits, door spots + machine stand points stay reachable), stashMigration.ts (43 -> 44).
- Config: STASH_SLOTS 4, STASH_CAP 6, REFILL_LOW_AT 2 (config.ts). Ledger reason 'stash' (no finds, no gains).
- Menu: menuRows keeps a dish row while it is in the bag, the stash or has a menu entry (stock = stash plates); menuOffers only offers it with a free plate in the stash. An order takes nothing (guests.ts reserve/giveBack); pourOrder takes the plate from the stash at the hatch (serveStops goes to the hatch stand point). Loading a dish with no menu entry switches it on.
- Migration decision: open dish orders of old saves had taken the plate out of the bag at order time; it goes back (minus dishes already on the tray), the tavern gets a hatch (one in the bag is used, else a gift), the dishes switched ON on the menu are loaded into it, other dishes stay in the bag (dungeon lunch). No spot = the hatch waits in the bag and dishes are off the menu until it is placed.
- Client: tavernApi loadStash/addToStash/unloadStash/refillAll, events stash_empty and ran_dry (TavernClientEvent); game/tavernLife.ts stash panel wiring + toasts; ui/stashPanel.ts (classes .stash-slots/.stash-slot(.empty/.low/.dry)/.stash-bag/.stash-dish/.stash-refill for the artist); Taps panel got an optional Refill all (hooks.refillAll); interact kind 'stash' (label Stash), tapForgive counts the hatch.
- Guide: no new step; the stove and load texts mention the hatch and refilling (docs/GUIDE-UPDATE.md).
- Open: the low-stock marker in the world (TavernView.lowStock: {uid, kind, level low|empty}) is not drawn (artist hook); not seen in a browser.

## OB-3/4/5 UI (ui, 21 Nov)
- client/src/ui/ob3.css (imported last in layout.ts): `:root .toast.toast.ui-hud` opaque var(--ui-bg-solid), 20 px icon, tone-coloured 2 px ring, max 300 px; text clamp 3 lines (phone 2); phone also clamps .first-ten-text and .hint-chip to 2 lines and hides .info-inn.
- lookPickers.ts hatRow: choose(i) wears an owned hat at once (tile or arrows); a locked hat is only browsed with its how-to-get hint; the marked tile = the worn hat (setLook syncs hatAt). .look-wear css is now unused.
- ui/punchToggle.ts: createPunchToggle(hotbar.el, onToggle) puts a round button first in the hotbar; setOn(state). Needs game state (not wired).

## OB-1 / OB-2 / OB-4 (coder 21 Nov)
- OB-1 POUR: game/pourControl.ts claims() = a pour waits and nothing else owns the pointer (the whole canvas); down() always pours at the WAITED stand (a press on it picks the tap side). A press away from the stand released under POUR_AWAY_TAP_MS (180) pours nothing and toasts "Hold to pour." (onTapAway). POUR_FULL_MS 1000 (was 1400, OWNER OPEN). One gauge: the world gauge in render/pourFx.ts; ui/pourBar.ts stays in the tree but tavernLife no longer mounts it. Hint text "Hold anywhere to pour". Context button off: config CONTEXT_BUTTON_ENABLED = false (game/interactAssist.ts update() hides it; E key and Tab stay).
- OB-2 START LAYOUT (new games only, no migration): roomShapes.json shopStart on all 5 tavern shapes: the bar in the annex's bottom row (bar.y = annex bottom, kitchenAnnex.test), stools, table and chairs one row up, stove + barrel 2+ free cells from the tap stand's bar piece (new test). The serving hatch is placed next to the stove by stashSpot. Register facing = art (HOOK: sprite shows keys and drawer).
- OB-4 PUNCH TOGGLE: st.punchMode (session, default true) set in game/hotbarBag.ts, which mounts ui/punchToggle.ts. game/blockInput.ts blockTap uses shared blockCellTap (null = falls through to walk/use), holdTargetAt returns null for blocks/plants in chill mode (mayBreak), pointerInput onHoldStill never starts a punch hold in chill mode. Trees, dungeon and mine are unchanged.
- Low-stock dots: render/lowStockMarks.ts (6 px dot, butter = low, red = empty, markerLayer) fed from st.tavern.lowStock in tavernLife syncTavern; tap stands 50 px over their foot, the hatch its type height + 6.

## OB-8 GROUND DROPS + RARITY (coder 21 Nov; J1, J2 first slice, J3 basics; no SAVE change)
- shared/src/drops.ts (pure, tests drops.test.ts): Drop {id, item, qty, rank, x, y, vx, vy, ageMs, state pop|rest|magnet, full?, soft?}; spawnDrops(at, items, firstId, room) -> {drops, overflow}; scatterArc(id, i, n) = landing velocity from a HASH of the id (no rng: a seeded run rolls exactly as before = parity); popHeight (display arc); inMagnet / magnetStep (accelerates, never overshoots, gold/gem curve in); stepDrops(drops, avatar, dtMs, take) -> {drops, picked, full}: `take(d)` returns true when the bag took it whole, false = it lies still marked full (reported once) until walked onto again; dropsLoot for sweeps. Numbers: shared/src/config/drops.ts DROP_* (OWNER OPEN: DROP_PICKUP_DELAY_MS 350, DROP_MAGNET_PX 64 (plan said 48: too short, the avatar stops at dig reach about 48 px from the block), DROP_MAGNET_FAST_PX 80; scatter 4..12 px keeps ore inside the broken cell).
- Wiring (shared/src/dungeon/step.ts dropLoot/takeDrop/tickDrops/sweepDrops/loseDrops; DigHooks addLoot/addFiller got an `at`): dig-mine ore and filler (soft: never "lost", no Bag full toast) and crypt enemy-table kill drops land as drops; gold, chests, mimic, Bone King and gem piles are unchanged (gold has no slot, chest/gem fly stays). tickDrops runs every tick after collectGems; the 'loot' event (popups, sound, Book via banking) now fires at PICKUP. leave + deeper sweep the floor into the bag (what does not fit = left behind, as before); mine 0 hp sweeps then halves ore; crypt death/abandon puts drops in run.lost. Run.drops is OPTIONAL (old saved runs = none). New RunEvents 'drop' {id,item,qty,rank,x,y} and 'drop_full' {id}. Tests: dungeon/runDrops.test.ts (parity magnet vs sweep, each drop once, crypt kill drop, death loses, old run), mineStep.test + client mineAPI.test now wait for the magnet.
- Client: render/dropView.ts DropViews (icon via iconTexture(icon, rank), shadow, rank ring by rarityStyle.glow, 2 px beam for ultra/legendary, bob, per-frame follow of the 100 ms rule position, picked drop flies 120 ms into the avatar) used by dungeon/dungeonView.ts (sync in render, clear in setMap). dungeonScreen: 'drop_full' -> toast "Bag full: it waits on the ground." at most every 4 s; loot floats get the rank word (withRarity).
- Rarity: shared/src/rarityView.ts rarityLabel, rarityStyle {label, colorIndex, color, glow 0/1/2, beam, sparkle}, withRarity('Iron ore','rare') = 'Iron ore (Rare)'; client/src/ui/rarity.ts rarityChip(rank) (span.rarity-chip.rank-name.rank-<rank>, CSS = ui HOOK) and markRarity(node, name, rank) (data-rank, aria-label, title), used by ui/gainPopups.ts gainChip.
RUN 16 UI fixes (21 Nov): client/src/ui/stashPanel.css (stash grid, toast-top bottom:auto with higher specificity, toast max-height), guideCard.css desktop card max 260 px. Not seen in a browser.

## REGISTER HOOK + J4 SMOOTH PUNCHING + J10 BOBBER DIP (coder 21 Nov; no SAVE change)
- Register (customer-side art, no drawer): render/propAnim.ts spec.register no longer draws a drawer; a ding flashes a cream overlay on the price board (propAnimSpecs.ts boardFlashAt(t), REGISTER_BOARD {x -4, y -25, w 8, h 6} relative to the anchor, read from register.png 32x32) + the old coin glint at (3,-32). Reduce effects: a flat 0.3 flash for 400 ms.
- J4 rule (shared/src/dungeon/mineStep.ts): digInput QUEUES a dig sent within DIG_QUEUE_MS (150) of the pickaxe being ready (pendingDig; digAfterWalk lands it on the first ready tick); earlier taps are still ignored. digHoldReady(now, pickReadyAt) is what DungeonScreen.holdDig asks (for ANY block, so a slide to the next block keeps the beat); holdRock likewise for any rock. holdControl 'rock' client cooldown = DUNGEON_TICK_MS (was 400 ms of client time, which drifted against the run's 100 ms ticks: the stutter). digHitProgress(hits, total) {frac, stage 0..3} (digArt uses it). Test: a 16 ms frame hold over iron then copper below = swings exactly PICKAXE_COOLDOWN_MS apart, count = both blocks' hits.
- J4 feel (client/src/dungeon/digFeel.ts, pure + test; numbers DIG_FLASH_MS, DIG_CHIPS_MIN/MAX, DIG_SHAKE_MAX_PX 3, DIG_TRAUMA, DIG_SHAKE_MS, DIG_HITSTOP_RARE_MS in config/mine.ts): plain hit = flash (bright 40 ms, then 1 px pressed in) + 3-5 chips flying AWAY from the avatar (chipVelocities) + 'hit' tick with pitch = dug fraction (audio/sound.ts 'hit' uses pitch, 0 = old sound), NO shake; break = shake px = round(3 * trauma^2) (filler 0, ore 2 px 90 ms, rare 3 px 150 ms + 40 ms hit stop), cave-in 2 px 150 ms. dungeonView.flashBlock, DungeonFx.chips. Room blocks (render/blockViews.ts punch(c, r, from, reduce)): same flash + 3 chips away from the avatar; no screen shake in rooms (camera lock, repeated action).
- Reduce shake: prefs.reduceShake (null = follows prefers-reduced-motion, api/prefs.ts reduceShakeOn), Settings > Look 'Reduce shake'; DungeonContext.reduceShake(). Reduce effects still turns all juice off.
- J10 (shared/src/fishing.ts): FishOutcome/FishEvent 'early': tap or press in 'wait' (nibbles too) finishes the session (nothing banked); a release changes nothing. bobberState(s) {look float|nibble|under|reel|none, underFrac}; fishRecastReady(earlyAt, now) with FISH_EARLY_LOCK_MS 800 (config/lakeside.ts); LocalGameAPI.fishEarlyAt + lakesideApi.fishStart refuses during the lock; lakesideScreen mirrors it in tapWater. Client: bobber under water during the bite (dip art at alpha 0.3, rising to 0.8 in the last quarter), 'bite' sound + navigator.vibrate(40) (guarded), toasts 'Too early! Wait until the bobber goes under.' / 'Too slow: the bobber came back up.', fish bar texts. Sim: fishingSim.ts botHookRate(rank, reactionMs, {jitterMs, tapEveryMs, skill}) and a table in tools/simulate-fishing.ts (reaction 200/300 ms hooks 100% every rank; 400 ms: legendary 47%; 500 ms: ultra 47%, legendary 0%; fast tapper 0% everywhere; Sharp eye max at 400 ms: 100%). Reel win rates unchanged (bots start at the bite).

## J5 MINE CAVES + J6 PORTAL RULES (coder 21 Nov started, finished 29 Nov; no SAVE change; client art/HUD not done)
- shared/src/dungeon/mineGen.ts generateDigMine keeps its API (DigPlan gained caves, plugs; map.caveTypes). Steps: chambers from shared/data/mineCaves.json (mineCaves.ts: getMineCave, caveTypesAt; 'entry' = spawn cave, weight 0) grown by a 4-5 cellular automaton (DIG_CAVE_FILL, DIG_CAVE_SMOOTH), bits under DIG_CAVE_MIN_CELLS dropped; tunnels with PLUGs of DIG_TUNNEL_PLUG_MIN..MAX blocks; veins + each cave's blockMix; placePortal (J6) on a cave cell >= PORTAL_FAR_FRAC of the farthest dig distance and >= DIG_EXIT_MIN_DIST blocks away.
- rollCaves (29 Nov): merges and dropped bits made 3 caves or an exit 2..36 blocks away on ~4% of seeds; now up to DIG_CAVE_TRIES rolls (same rng) until DIG_POCKETS_MIN..MAX caves and one cave lies DIG_EXIT_MIN_DIST away, past MAX only the biggest stay, then a plain 5x4 fallback cave (bottom first) is carved. 1200 seed/depth probes: 4..7 caves, 0 near exits. Golden seed 1234 repinned (layout change is J5 on purpose).
- J6 rules in mineStep.ts: portalHint / runPortalHint (PORTAL_HINT_BLOCKS, pity PORTAL_PITY_MS from DigState.enteredMs), rope up (input 'rope_up', ROPE_UP_MS channel, broken by damage or a walk/dig/hit; events rope_start/rope_broken; done = leave). Tests: mineCaves.test.ts. Not drawn: cave light, hologram portal, HUD arrow, Rope up button.

## 3D MODULE LAYOUT (coder 29 Nov; docs/PLAN-3D.md)
- client/three.html (dev only; `vite build` still builds index.html only) -> client/src/three/main.ts = WIRING ONLY (boot, stage, room, avatar, camera, HUD, tavern, input routing, frame loop).
- core/: storage3d.ts (prefixedStorage: every key under 'ph3d:', the 3D page's own save through the SaveStorage interface), boot.ts (openGame3d: LocalGameAPI.open, default player DEFAULT_CHOICE_3D when new, enterRoom(shop)), stage.ts (renderer, scene, lights, night/day, pixel look, resize hooks), isoCamera.ts (PURE camera maths: ISO_PITCH 30 deg, yaw 45 + quarter steps, followTarget dead zone, swipeTurn, clampZoom), cameraRig.ts (OrthographicCamera, eased turn, zoom, follow, toScreen, ground() for the cut-away), input.ts (tap < 8 px and < 300 ms, hold 300 ms = hold-walk per cell, sideways swipe = turn, pinch/wheel zoom, Z / C turn; Q/E stay the game's), hud.ts (gold, turn/open/day/pixel buttons, the 2D createToast), facing.ts (YAW per facing).
- people/: look3d.ts (AvatarLook -> 3D Look), ownAvatar.ts (the own avatar follows API paths, walk ring, the tray of TavernView.tray). character.ts (root) gained walking / face() / stop() and an immediate arrive for a zero-length path.
- room/: roomView.ts (RoomView3d: world.ts + one furnitureModel per item, setItems diff, pick(ray), floorPoint, groundPoint, topOf, centreOf; reusable for hotel/farm), itemModel.ts (mug or plate by item colour).
- tavern/: tavernStore.ts (last read TavernView + Inventory + Player, coalesced refresh), guestPose.ts (PURE: Guest -> walk/sit/stand, wanted/served item), guests3d.ts (Characters per guest, order marker pulses while the tray can serve, served mug/plate), pour3d.ts (reuses game/pourControl.ts; HTML gauge over the stand), tavernPanels.ts (the 2D DOM panels mounted: brewing, cooking, taps, stash, menu + orders strip; every button = an API call), tavernFx3d.ts (ready/busy gem over machines, coin pop), tavernLife3d.ts (onTavern events, tap(): machine > guest with an order or a tray match > taps/stash/bar/register > seat).
- Adding a place later (hotel, farm, lake, build mode, mine, dungeon): a new folder next to tavern/ with a setupX(h) that returns { tap(ray, ground): boolean; update(dt, t, yaw) }, and main.ts routes the tap to the place of the current room. Keep models in models.ts / models/ (artist).
- CSS: main.ts imports the same ui css files as the 2D game (ui, skin, sizes, lantern, panelArt, close, declutter, ob3, stashPanel); three.html links src/style.css and overrides the canvas to image-rendering:auto.
- (coder 29 Nov, batch 2 part) main.ts owns ONE createPanels() passed to tavern, bag, catalog, Worlds. core/hud.ts = (30 Nov: replaced by the clean HUD, see 3D CLEAN HUD) gold + ONE right column. core/input.ts: a claimed press gets move(at) and release(at, tap). cameraRig: showBackWalls() (isoCamera backWallStep), frame(points, free) (first view fits the furniture left of the column, under the top line, above the hotbar; isoCamera frameZoom), jumpTo().
- room/itemPose.ts (PURE, tested): item -> 3D pose; WALL items hang on the back wall band they are in (bandOf), height = band foot - item.y (1 px = 1 px), z = wall face; wallCentreFromHit = the reverse for planGhost. roomView.ts: setRoom(room, items) swaps rooms in place, only items of the current room, setHidden, cutaway(g) hides wall items and doors while the back walls are lowered, pickDoor, surfacePoint (top plane of a surface piece), wallPoint, screenRectOf. room/doors3d.ts: plank door + mat per innDoorSpots.
- build/: placer3d.ts (session = shared startNewPlacing/startMovePlacing/planGhost/rotateGhost; ghost = model clone, one see-through green/red material, LIGHTS REMOVED so no shader recompile; footprint or wall plate; riders move along), grid3d.ts (cell lines + annex tint), build3d.ts (ui/buildMode B, ui/placeBar Enter/R/Esc, ui/itemMenu; press on ghost or item drags, tap selects / moves the selected item; aim = wall / surface / ground by type; every change = placeItem/moveItem/rotateItem/pickUpItem).
- game/: inventory3d.ts (ui/hotbar + ui/bagPanel, keys 1-6 and I; blocks/seeds go to hooks.selectMaterial, now false = 'not in 3D yet'), catalog3d.ts (ui/catalogPanel + confirmBuy + pack flow; styles bought apply but world.ts does not draw floor/wall styles yet), places3d.ts (Place3d { tap, update, enter?, leave? }; register(kinds, place); default place = seats; open/openKind/useDoor with fade; tapDoor = door picture or the floor in front (doorTapAt), walk onto the spot, then useDoor; Worlds: hotel and tavern open, others locked 'Not in 3D yet' until registered). FARM/LAKE HOOK: a folder three/farm or three/lake with setupX() returning a Place3d, then places.register(['farm'], x) in main.ts; blocks hook = inventory selectMaterial.
- Key clash: 2D C opens the catalog; 3D C turns the room only with ?turnkeys (fixed camera, 30 Nov); M opens the 3D menu.
- charMaker/ (ui 29 Nov): charMaker3d.ts runCharMaker3d(parent) -> NewPlayerChoice (step 1 look + name, step 2 hotel shape; main.ts passes it to openGame3d(storage, now, rng, makeChoice), which loops until createPlayer accepts; no maker = DEFAULT_CHOICE_3D for tests). lookOptions.ts (PURE, tested: TABS, optionsFor = selectableClothing (every id has a 3D part, no drawn-PNG filter), tabsFor hides Hat/Cloak until one is owned, withPiece, randomLook). preview3d.ts (own small WebGLRenderer, disposed with the screen; drag/arrows/auto-turn). thumbs3d.ts (offscreen 96 px renderer, the figure per look and crop as a cached data URL; disposeThumbs). pickers3d.ts (tabs + tiles + swatches, shared by maker and panel). avatarPanel3d.ts + avatar3d.ts (panel 'avatar' via panelShell; preview made on open, freed on close; HUD button via core/hud.ts addBeforeMore). CSS charMaker3d.css (cm3d-*; Lantern tokens, var(--font), 44 px).
- title/ (artist 29 Nov): title3d.ts runTitle3d() (awaited first in main.ts start(); ?notitle or ?e2e skip; own WebGLRenderer, disposed + forceContextLoss on exit; kit materials of the shared barrel() are NOT disposed, only own geometry/materials), logo3d.ts (hand-made 5x7 glyphs -> two InstancedMeshes, gold faces + walnut rim, frustumCulled off because instances fly in), title3d.css (title3d-*: Play button 64 px, warm cover that fades over the boot). Enter/Space = Play; tap during the drop-in finishes it, tap during the play-out (1.45 s) skips.

- (coder 29 Nov, farm/lake/blocks) OUTDOORS: world.ts registerWorld([kind], builder) (main.ts registers farm -> outdoors/farmScene.ts buildFarmWorld, lakeside -> outdoors/lakeScene.ts buildLakeWorld); a World may have night(on). outdoors/outdoorKit.ts: hash2, leafyTree, tuftMesh, flowerMesh, Flyers, Fireflies, instanced(geo, mat, matrices, colours), placeAt, islandAround(p, w, h, top) (grass ring with a room-sized hole + earth side), forest(spots) (2 instanced meshes), ringSpots. lakeScene: groundY(level), WATER_Y, terrain = height field (4 quads per cell, vertex colours) from shared terrainAt. Test outdoors/outdoors3d.test.ts.
- game/blockPlay3d.ts setupBlockPlay3d: BlockLayer3d + PlantLayer3d, select(id) (the hotbar hook), press/move/release (hold-repeat through input/holdControl.ts HoldControl), tap (place, stack, plant, seed on block), holdPlace (line of blocks), setRoom(room) after every room open and BlockResult; roomChanged sets view.room. game/lakePlay3d.ts setupLake3d: a Place3d plus press/move/release (fishing press = reel press; tree hold = chop), waterAt(p) (no hold-walk on water), fish bar = ui/fishBar.ts. places3d exposes seats (the farm place). Input order in main.ts press: pour > build > lake > blocks; tap: build > place > blocks > door > walk; hold: water stop > line place > hold-walk.

- (coder 29 Nov, PERF + STYLES) DRAW CALLS: world.ts builds into groups and calls room/mergeStatic.ts mergeStatic (one mesh per material + shadow flag; skips lights, kit flames, InstancedMesh and subtrees with userData.dynamic = true): stat (foundation, island, hearth, outside decor), floor (World.floor = the merged floor meshes, raycast works), front door group (sign is dynamic), walls ONE group per facing (cutaway scales per facing, so it still works). Trees and fireflies are InstancedMesh. The hearth PointLight casts no shadow (a point-light shadow = 6 extra passes over every caster). RoomView3d.rebuildBatch: after setItems / a changed setHidden, every shown item is merged into batchFloor / batchWall (wall batch hides with cutaway); the per-item models stay in the scene for pick/topOf/screenRect with their merged meshes visible=false (raycast ignores visible; flames and lights of items stay live). NEVER animate a part of an item model: it is drawn from the batch (mark it userData.dynamic or rebuild). Measured headless at 360x780 (renderer.info incl. shadow pass): tavern 2345 -> 216 calls, 1146 -> 129 meshes; hotel 94, lakeside 153. Probe script: scratch only (evaluate __ph3d.stage.renderer.info with ?e2e&notitle).
- STYLES (3D): room/styleLooks.json floor/wall id -> { pattern, colors[3] palette names } + kindBare (hotel, cellar own bare look); room/styleLooks.ts lookFor(kind, id, roomKind) (keyword fallback for new ids), styleMaterial (cached 64 px floor / 32 px wall pixel texture). Floor cells use shared floorStyleAt (annex = kitchen_tiles); floor UVs are world-based (64 px over 2 x 2 cells). Tavern bare wall stays plain sand/tan; hearth, sign and smoke only in the tavern; cellar has no windows. Test room/styleLooks.test.ts requires a line for every styles.json id.

- (coder 29 Nov, CRYPT) crypt/: crypt3d.ts setupCrypt3d(h) (own Scene + core/cameraRig, askEnter = key fee confirm + ui/lunchPicker, enter(run, paused) also resumes a saved run from api.getRun, press/move/release: tap enemy = click_enemy ONCE, tap chest = walk onto it, floor press/drag steers via steerCellChange; exit choice, resume and result = ui/runScreens), cryptMap3d.ts (instanced floor/walls/props from the run map, FogMemory seen set, walls between avatar and camera cut to a stub, FRONT walls low, warm light pool on the nearest seen fires), cryptLayout.ts (PURE, tested: wallCut, frontWall, cells, nearestOnScreen), cryptMobs3d.ts (slimes with wind-up squash + hp bar, ground drops), cryptModels.ts, cryptHud3d.ts (floor + hp top-left, 2D ui/runBar for bag/potion Q/food E/Abandon, damage floats) + crypt3d.css (body.in-crypt3d hides the room HUD, hotbar, orders strip, guide card and pointer). RUN CLOCK: main.ts caps frame dt at 50 ms for the looks; crypt3d.frame measures its own performance.now() delta (max RUN_CATCHUP_MS 500) for dungeonAdvance, so slow frames no longer slow the run (measured: 3000 run ms per 3009 wall ms under swiftshader). Light: blue hemi + moon, soft avatar torch TORCH_POWER 2.5 (dist 8, slow flicker).
- (coder 29 Nov, MINE) mine/: mine3d.ts setupMine3d(h) (own Scene + core/cameraRig at MINE_ZOOM 1.25, follow slack MINE_FOLLOW_SLACK 0.08 x min(1, w/h) via the optional 3rd arg of rig.update; askEnter = level gate MINE_UNLOCK_LEVEL + confirm + api.mineStart; enter(run, paused) also resumes; press on a block = click_dig at once, hold repeats on digHoldReady (one request per accepted swing), sliding moves on to the block under the finger, floor press/drag steers via steerCellChange, tap enemy = click_enemy ONCE on release; exit choice / resume / result = ui/runScreens + skinPanels; RUN CLOCK = own performance.now() delta, max RUN_GAP_MAX_MS 250), mineMap3d.ts (instanced blocks per kind, cracks, ore glint, portal arch, FogMemory seen), mineLayout.ts (PURE, tested: cellAtPx, diggableCell), mineLooks.ts + mineLooks.json (kind -> palette colours), mineMobs3d.ts (slimes, bats, ground drops flying in, enemyAt), mineHud3d.ts + mine3d.css (depth + hp top-left, portal arrow from runPortalHint, rope progress, 2D ui/runBar with Leave relabelled Rope up -> {t:'rope_up'}; body.in-mine3d hides the room HUD). Hooks: sfx('punch'|'break'), entered(), done(result) wired in main.ts; e2e: window.__ph3d.mine (run, seen(), calls(), camera).

## 3D TAP FORGIVENESS (coder 30 Nov, gap 3)
- client/src/three/game/tapForgivePick.ts (PURE, no three): boxScreenRect(min, max, toScreen) = a 3D box's 8 corners -> screen rect; itemTapState(type) = the 2D tapForgive itemState mapping (stove/barrel ready, cask, stash, taps or pour, bar/register ready while orders wait, seat, usable decor; plain pieces null); forgivePick = shared pickTap with interactPriority; chooseTap3d = the 2D chooseTap (urgent box hit beats the exact model, else the exact usable model, else the near miss unless the ray is on a door); aimSamples(rect, at) = 26 points in the box, nearest first.
- client/src/three/game/tapForgive3d.ts setupTapForgive3d({ view, rayAt, toScreen, tavern?, pourWaiting?, touch?, bigTaps?, now? }): candidates() = items of the room with a tap use (Box3 of the per-item model, visible only) + in the tavern the guests with an order or a tray match (a box 0.6 x 2.4 units at their seat/stand spot from guestPose); choose(at) -> 'exact' | pick | null; aim(at) -> the tap point itself, or a screen point whose ray (view.pick) gets the chosen item first (for a guest: its body at chest/head height, never through a stove/barrel/keg rack, which the tavern tap takes first). Tolerances from shared tapOptions (20 mouse / 28 finger / 40 Big tap targets; boxes 28 / 44 / 56); bigTaps default = shared bigTapsOn(prefs.bigTaps, touch) from the unprefixed browser prefs (same as audio3d).
- Hook in main.ts (tap only, play mode): build.tap first (build stays exact), the cat on the ORIGINAL ray, then r = rayAt(aim) unless a block or seed is selected or the room is the lakeside (trees and water keep exact hits). rayAt returns ONE shared Raycaster: call aim() before rayAt(...) for r. candidates() is ready for gap 5 (hover tag, E nearest, Tab).

## 3D STICK IN ROOMS (coder 1 Dec; PLAN-CONTROLS-MOBS A2/A5, OWNER-DECISIONS 8)
- Moving is separate from acting in the live 3D ROOMS (tavern, hotel, cellar, farm, lakeside). Settings (Menu > Settings) row 'Move with: Joystick / Tap / Both', cycles Auto -> Joystick -> Tap -> Both -> Auto; stored as prefs.moveWith (null = auto). Auto = core/moveMode.ts defaultMode: phone landscape (coarse pointer, wider than tall) Joystick, phone portrait Both, PC Both.
- Joystick: a touch finger landing in the stick zone (left 40% of the width; in portrait only below 55% of the height) is the FLOATING STICK for its whole life (core/stick3d.ts + stick3d.css; faint dashed resting ring, base 104 px, thumb 48 px, radius STICK_R 52, dead zone 18%, 8-way snap within 10 deg). core/input.ts hooks.own gives it the pointer: it is never a press, a pan or half of a pinch, so a second finger acts (serve, use, punch, place, fish) while the stick is held. A tap on EMPTY floor only flashes the ring (OwnAvatar3d.mark), no walk and no hold-walk; taps on things still walk there and use them (tap forgiveness unchanged). The stick zone never pours (the pour press is a canvas press, the stick finger never reaches it).
- Tap: no stick; tap / hold the floor walks exactly as before. Both: stick + tap/hold walk; a short tap by the stick thumb walks to the floor there (never acts).
- WASD / arrows move in every mode on a PC (rooms only; not while a panel, the Menu, build mode, placing or painting is open; inputs and textareas keep their keys).
- How movement reaches the rules: game/stickWalk3d.ts, every RESEND_MS 100 ms (or at once when the direction turns > 0.35 rad) the screen direction is turned to a ground direction (moveMode.groundDir, camera facing), the NEW pure rule shared/src/stickWalk.ts stickGoal(grid, from, dir) picks a goal STICK_LOOK_PX 40 px ahead with wall slide (per-axis, body STICK_BODY_PX 6 px, NAV_STEP_MAX stairs, no corner cutting) on shared buildWalkGrid(room, items) (same grid as the API), and GameAPI.walk(goal) returns the path the avatar follows; letting go = Character.stop + GameAPI.stopWalk(pos) (API and client end on the same point). A wall straight ahead: stand and face it. Speed = the room walk (no analog speed). Moving in the lakeside stops a cast or reel (lake.walkedAway).
- shared/src/stickWalk.ts is NOT in shared/src/index.ts yet (another coder had shared/ open): stickWalk3d.ts imports it by path; add `export * from './stickWalk.ts'` to index.ts later and switch the import.
- The voxel prototype re-exports the same maths (voxel/fingers.ts, voxel/move.ts from three/core/moveMode.ts).
- Camera: still the follow with slack (rig.update), the slack now x min(1, width/height) like the runs, so a sideways stick walk in portrait keeps the avatar near the middle.
- Not yet: the crypt and the mine keep their own tap/hold input (plan M1 puts the stick there with the Action button and dodge); no Action button or ONE TARGET outline in rooms; the guide text still says "tap to walk".
- RUN STICK (client 2 Dec, owner Q8): the crypt and the mine take the same stick: main.ts stick.allowed is true in a run (no panel/menu), crypt3d/mine3d hooks stick / tapWalk / steerOk, core/runSteer.ts createRunSteer (every RUN_RESEND_MS 100 or a >0.35 rad turn: shared stickGoal 48 px ahead on dungeonNavGrid -> dungeonInput click_point; wall ahead or letting go sends the own spot = stop; WASD keys own set, only while the run is live). Joystick mode: press/hold on empty run floor never steers (enemy, chest and dig presses still act outside the stick zone; inside the zone the stick owns the finger, as in rooms). Dodge aims along the stick/keys. Layout: zone left 40% (portrait below 55% height), discs/corner stack right; no overlap at 360x780, 780x360, 1280x800 (e2e/_runstick.mjs prints boxes).

## 3D BUILD BARS AND ARRIVAL VIEW (ui 30 Nov, RUN 3D-1 #11-#15)
- 3D build: ui/placeBar.ts and ui/itemMenu.ts take docked: true (3D only): the bar sits bottom-centre at --bottom-clear + 52 px (above the toast line), each button shows its word (.fb-word, hidden in 2D); the item name is its own line above the buttons. CSS three/build/build3d.css.
- Outdoor arrival (three/outdoors/arrivalView.ts): farm frames every soil cell (corners, 1 unit tall) + the avatar, lakeside every cell with a corner at terrain level >= 1.2 (sand and water) + the avatar, max zoom 1.3, in the free area; main.ts holds the follow ARRIVAL_FOLLOW_HOLD_MS after it. Frame ALL four corners of a cell (the view is turned 45 degrees).
- 3D HUD extras in three/core/hud3d.css (44 px range inputs, fishing: .fish-tap hidden in phase wait/done); the More menu is gone (30 Nov, gameMenu3d.ts).

## 3D CLEAN HUD (ui 30 Nov, docs/PLAN-3D-UI.md slices 1-7; progress per slice: docs/PROGRESS-UI-REWORK.md)
- CAMERA TURN (owner 30 Nov, replaces the slice 1 fixed camera on PC): touch is FIXED (no twist, no sideways slide, no buttons); a PC RIGHT-button mouse drag sideways turns the room (input hooks drag(dx) / dragEnd -> cameraRig or the run's rig, eases to the nearest quarter on release, cutaway follows the facing), Z / C always turn a quarter (the ?turnkeys flag is gone); the context menu is suppressed. One-finger drag still pans (owner 29 Nov), so hold-walk keeps HOLD_WALK_MS 300. cameraRig.turn stays internal (build showBackWalls is a no-op at the start view).
- TOP BAR (core/hud.ts + hud3d.css): left = player chip (.hud3d-chip: own head from charMaker/thumbs3d.ts thumbOf(look,'head'), made by charMaker/avatar3d.ts at start and when the Avatar panel closes; xp ring = conic-gradient --xp; "Lv N"; tap = Avatar). Right = OPEN/SHUT sign (icons sign_open / sign_shut), gem pill (tap = Catalog), gold pill (only gold > 0), Menu disc. Hud API: setGold (gems), setTradeGold, setLevel(level, part, title), setPortrait, addToMenu(icon, label, title, on), menu.
- THE ONE MENU (core/gameMenu3d.ts + .css): centred popup, 3 x 3 tiles in a fixed ORDER (quests, skills, book, packs, workshop, avatar, worlds, firstSteps, settings), Settings page (addSetting rows + audio3d.mountSettings(hud.menu.settings)); M / Escape / outside / X close; it is NOT a panels entry (name 'menu' is the bar's register panel and ticks the guide's 'menu' step): opening it closes the panel, a panel opening closes it; not openable during a run. A tile .new-dot shows a dot on the Menu button (CSS :has).
- ICONS BY NAME: core/hudIcons.ts HUD_ICON (role -> IconName); pixelIcon(name) draws the PNG of that name in client/src/assets/ui/icons/ (new names added to IconName: gold, sign_open, sign_shut, firststeps, settings, run_potion, run_food, run_leave). Shown at 32 px, image-rendering pixelated.
- CORNER STACK (.hud3d-col): Worlds, Catalog, Build as 52 px discs bottom-right (phone: above the hotbar; >= 681 px: in the corner), no words. No Dungeon button (the crypt is the Worlds card; the guide's 'Dungeon' target points at Worlds). FREE AREA: core/freeArea.ts freeArea(w, h) is the one rectangle for the first view, the outdoor arrival frame and the guide peek (top 104, bottom 84, phone also above the stack).
- Guide pointer (progress3d.ts uiButton): the first VISIBLE button whose aria-label/title starts with the label; a tile in the closed menu points at the Menu button; ALIAS Dungeon -> Worlds. Guide card: ui/firstTenGuide.ts compact arg (3D): one folded line + x/N under the top bar on every screen, tap expands.
- Toasts: desktop centred under the top bar (and under --ft-bottom), phone above the hotbar left of the stack. Panels (not the phone bag sheet) start under the top bar (--hud3d-top-h) on every screen.
- RUN HUDS: core/runCorner3d.ts dockRunButtons(ui, runBar.el) moves Potion / Food / Leave / Rope up / Abandon out of ui/runBar.ts into a bottom-right disc stack (.run3d-corner, own icons; runBar.refresh still drives them); crypt/mine top: hp bar first, floor / depth next to it. ONE money counter (RUN 3D-2 #4, 30 Nov): runCorner3d oneRunMoney hides the coin pill (.run3d-coins-off) and the gem pill shows run.bag.gold + run.bag.gems (run coins pay gems since ECON-1). Each run has its own stack (.run3d-crypt / .run3d-mine, only the running one shows); disc counts are a round chip inside the disc; the compact guide line hides in runs.
- Headless look: node e2e/_ui3dshot.mjs <port> <outdir> <tag> (own dev port; fresh save through the char maker; tavern, guide open, menu, settings, catalog, build + item menu, crypt).

## 3D DRAWERS (HUD lead 1 Dec night, PLAN-BUILD-ORDER 2.19; owner: "the chat you slide DOWN, the inventory you slide UP")
- MECHANICS: core/drawer3d.ts createDrawer({side, span, apply, changed, canOpen}) + grab(el, {tap, touchOnly}). Progress p 0..1 follows the finger (dragProgress); release = snapOpen: a flick (|v| >= DRAWER_FLICK_PX_MS 0.5 px/ms over the last 100 ms, releaseVelocity) goes by direction, else the half-way mark; a tap (< 8 px, < 300 ms) toggles; the pointer is captured only once the drag moved; the click after a drag is swallowed; .drawer-anim = 200 ms slide, none with reduced motion. Spans: inventorySpan(h, barH, 60) = 60% minus the hotbar (short screens < 500 px: all room under the top bar), chatSpan(h) = 40% (120..360). Tests: drawer3d.test.ts.
- INVENTORY (game/inventoryDrawer3d.ts + .css, model inventoryModel3d.ts + test): the hotbar is the PEEK (unchanged ui/hotbar.ts); a grab handle sits on its top edge; drag it up, swipe up on the hotbar with a FINGER (mouse drags keep moving slots), tap the Bag button or I opens; drag down, tap the shade, Escape or I closes. The sheet comes up from below and the hotbar rides on its top edge (transform on both). Tabs All / Blocks / Seeds / Food & drink / Furniture / Clothes / Other (material group: block, seed, crop+food+fish+drink, rest = other; clothes = Player.clothingSpares), a Find field (all words, case and accents ignored), a grid of 48 px cells (rank ring, count, hotbar key), the picked item's line: Place (furniture) / Hold (block, seed) / Hotbar (then tap a hotbar slot; furniture, blocks, seeds only) or To bag / Card (item card) / Drop (materials, roomDropsHere, not noDrop). Order = hotbar, bag Furniture slots, bag Materials slots, spares. A side panel opening closes it and it closes panels; placing or painting closes it; the corner stack, the stick ring (and on short screens the guide line) hide while it is up; the stick does not move while it is open. The 2D side Bag panel (ui/bagPanel.ts) is no longer used in 3D; the 2D page is untouched.
- CHAT (core/chatDrawer3d.ts + .css, bus core/chatBus.ts + test): the PEEK under the top bar (under --ft-bottom and the phone guide card, #ui.g2-on) = a chat tab (chat icon + chevron) and the latest line, which fades after max(4 s, readingMs). Drag the peek down, tap it or Enter opens: the log (100 lines, colours: say cream, emote slate italic, guest peach, system candle gold, rare pink), an input (max CHAT_TEXT_MAX 120) + Send and the phrase wheel button. Drag the tab up, tap it, or Escape closes. NOT modal (the room keeps playing); z 10 (over the speech bubble, under the emote wheel); hidden in mine and crypt.
- CHAT BAR (ui 2 Dec, owner: "the chat as hidden as the inventory: ONE SMALL BAR you pull down"; REPLACES the peek above: no chat tab, no latest line). Closed = only .ch3d-handle: a 44 x 6 grip (the inventory grip, mirrored) in a 44 px tall touch box (88 px wide at most, 44 at least) at the top edge, centred in the top bar gap between .hud3d-info and .hud3d-top (handleSlot(chipRight, topLeft); ResizeObserver on both + resize; .ch3d-nofit hides it when the gap is under 52 px). Swipe down / tap / Enter opens the sheet under the top bar (under the phone guide line, #ui.g2-on); the 88 x 44 bottom grip .ch3d-pull (part of the slide, PULL_H 44) swipes up / taps closed; the handle taps closed too; Escape. UNREAD DOT .ch3d-dot (the Menu new-dot red) when a line from someone else arrives while closed (isUnreadLine: say/emote with who != You; own lines, system and rare finds never), cleared on open. CHAT_OFFLINE_ENABLED false still hides it all; ?e2e&chat forces it on for layout checks only. Check: node e2e/_chatbar.mjs <port> <outdir> <tag> (412x915 + 360x780 touch: no overlap with chip / top bar / compass / guide card, dot, swipe down, swipe up, tap, tap). Sheet docs/art-sheets/chat-bar-2dec.png; tests chatDrawer3d.test.ts.
- CHAT BUS (the lobby hook): createChatBus(now).post({kind, who?, text}), lines, on(fn), send(raw) = filterChat (sanitizeText + block list; a blocked word is masked and the line still goes; link / contact / empty / too long are refused, chatRefusedText) -> outbox(text) -> your own 'say' line; setOutbox(fn) is where the lobby socket plugs in (now: emotes3d bubble(text) over your avatar). Local sources (main.ts): emotes3d said hook (phrases = say, emotes = emote), tavernLife3d said hook (guest 'say' events within TALK_NEAR_PX 256 of you; the waiter's own call as You), every 'good' toast (level up, unlocks, quests, the night card) as a system line, gain popups with rare or better items as a rare line (rareFindText).
- Headless look: node e2e/_drawers_shot.mjs <port> <outdir> [tag] (360x780, 780x360, 1280x800; CDP touch drags, keys on desktop; prints drawer states, the log and the hotbar after an assign). Note: swiftshader runs at about 2 fps, so drags there snap by the half-way mark, not by flick.

## 3D PROGRESS (ui 29 Nov)
- client/src/three/game/progress3d.ts (+ .css): mounts the 2D panels (workshop, book, quests + hintBox, skills, first-steps guide) with the same GameAPI calls; inventory3d onPlayer drives the HUD stats and level-up toast. The pack flow lives in game/catalog3d.ts (ui/packOpening); its Wear it button opens the Avatar panel.
- Guide: ticks from tavern events, canvas input (wheel, two fingers, hold-walk) and a 250 ms poll; NOT_IN_3D = dungeon, mine (still skipped as goals although the crypt and mine now exist in 3D: remove when their steps are wired to inDungeon / inMine). Pointer: HUD button (hidden in More = points at More), furniture top, or tavernLife3d.guideGuest().
- Headless tests while others edit: page.routeWebSocket(/.*/, () => {}) stops Vite HMR reloads.

## 3D AUDIO (coder 29 Nov)
- client/src/three/audio/: audioMap3d.ts (PURE, tested: Sfx3d -> 2D SoundName in SFX3D, musicFor3d, blockSfx, fishSfx, tavernSfx), audio3d.ts (the one player `audio3d` around the 2D Sound/Music, which are unchanged; start() = listen for the first tap, UI button clicks).
- PLACE HOOK: audio3d.setPlace(kind) with a room kind, 'title', 'mine' or 'crypt' (crypt = dungeon track); a change plays the door sound; the tavern adds murmur. Mine and crypt never import it: their hooks take sfx(name) / entered() / done(), wired in main.ts. New event = a name in Sfx3d + SFX3D, then audio3d.sfx(name).
- Per frame: audio3d.frame(dt, walking, panelOpen) (footsteps, panel swish; rooms only). Settings: audio3d.mountSettings(.hud3d-more) uses the 2D prefs keys sound / volume / musicVolume; the box spans the whole menu grid (width 0 + min-width 100%, so it does not widen a column).
- LIVING TAVERN SOUND (coder 2 Dec): PURE cue builders three/audio/cues3d.ts (pourGurgle + gurgleHz 170..520 Hz by fill, mugClink, kaChing, cheer, laugh, nightBell, fireCrackle, chatter, uiTick, whoosh, toastChime, fanfare, errorBuzz, windGust, birdChirp, cricket; CuePart = SoundPart + `at` offset, played through Sound.playParts so the master/SFX volume and sound on/off apply), voiceLimiter.ts (MAX_VOICES 12 cues at once, AMBIENT_RESERVE 4 kept for events, per-key gap), surfaces3d.ts (grass/stone/wood/dirt step table, placeSurface, blockSurface), ambience3d.ts (AmbienceClock: hearth crackle / chatter / laughs in the tavern, wind + birds (day) or crickets (night) on farm, lakeside and the realm), uiCues3d.ts (toastCue from the words + watchToasts: a MutationObserver on every .toast box, no game hook).
- audio3d.sfx routes pourTick -> gurgle, serve -> clink, coins (collected) -> ka-ching, click -> tick, uiOpen/uiClose -> whoosh, step -> footstep by surface; 'treat' and a perfect 'poured' make the room cheer (+ a laugh with 2+ seated). Crowd = seated/6 + standing/12 (+0.4 during a tavern night). Settings > Sound 'Ambience' (device key pixelhotel.ambience3d, default on) turns the murmur bed and every ambient one-shot off. Extra touchend/click unlock for iOS. The context is still made only on the first gesture (2D Sound.unlock).
- game/soundWire3d.ts setupSoundWire3d({ night, blockUnderFeet? }) gives audio3d day/night and the realm's block under the feet; NOT YET CALLED from main.ts (default: day, the place's surface).

## 3D FURNITURE MODELS (artist 29 Nov; docs/PLAN-3D.md)
- ROUND 1 CHUNKY (artist 2 Dec, docs/ART-FURNITURE-3D.md): models/chunky.ts holds the rebuilt pieces (CHUNKY_MODELS, 46 ids) and the helpers rb (rounded box, seg 1 chamfer / seg 2 round), sph (smooth ball), legs, fatCandle, tankard, fatBarrel. models.ts: HAND_MADE = old builds + CHUNKY_MODELS on top (the old functions in tavern/kitchen/home/outdoor/wall.ts stay for the gallery ?old=1 and are dead in the game: delete them when the owner signs the look off). Contract kept: SURFACE_Y, SEAT_HEIGHT, fire() spots, glow parts, tap stand base top 0.07 with taps at x +-0.22 (barLooks3d gauges), bar pieces square on their x ends. Tris: chair 1464, table 992, bar piece 760, stove 2536, bed 3036 (the only one over the 2,500 line), tap stand 1592, register 1328. Tools: e2e/_furn-tiles.mjs (tiles from the gallery, TILE/FIT/OLD/NIGHT/STATS env), e2e/_furn-sheet.mjs (labelled sheet or before|after pairs), e2e/_furn-game.mjs (tavern in the game at 360x780), e2e/_furn-ids.json (ids). Gallery: ?fit=1 fits one type, ?old=1 old builds.
- ROUND 2 CHUNKY (artist 2 Dec): models/chunky2.ts (CHUNKY2_MODELS, 63 ids, spread after CHUNKY_MODELS in models.ts HAND_MADE; three-models.html?old=1 shows the old builds). Helpers ex / dot / disc / cyX / unit / plush / pennant / skull; chunky.ts now exports legs, fatCandle, tankard, fatBarrel. Use dot() for balls under r 0.06 and bx() for many small parts (books): rb() and sph() cost 100+ triangles each. Tools: e2e/_furn-tiles.mjs (tiles + STATS=1), e2e/_furn-sheet.mjs (before/after sheet), e2e/_furn-game.mjs (tavern shot).
- ROUND 3 (artist 2 Dec): models/chunky3.ts (CHUNKY3_MODELS, spread last in HAND_MADE). DROP SHAPES: fx/dropShapes.ts dropChunk(item, colour) returns the group named chunk that mine/mineMobs3d.ts dropModel puts on the rank ring (room, realm, mine, crypt drops all use dropModel); dropShapeOf(item) is tested; at most 3-4 meshes per drop because the realm instances one bucket per mesh. Dev pages: three-drops.html (fx/dropGallery.ts). Tools: e2e/_furn-room.mjs (places furniture through the real GameAPI in a test tavern, saves, reloads, night shots; floor and surface items work, wall items are refused), e2e/_block-room.mjs, e2e/_drop-shot.mjs. Block textures: blocks/blockTextures.ts drawPattern uses fixed marks, not speckle().
- client/src/three/models.ts: furnitureModel(typeId, wPx, dPx), SURFACE_Y (top of every surface, units), barrel(parent,x,y,z,s), HAND_MADE (id -> build). Parts in client/src/three/models/: common.ts (helpers bx/cy/bl/ring/rod/legs4/planks/keg/mug/books/candle, fire() flame markers, bake + template cache, fromBoxes fallback, modelStats), tavern.ts, kitchen.ts, home.ts, wall.ts, outdoor.ts (carpentry, farm, crypt, lake), barrel.ts. kit.ts got matLook() (rough/metal/opacity/glow, cached).
- Frame: facing +z ('down'), centred on the footprint, floor y = 0, 1 unit = 32 px; WALL items: back on the wall plane z = -d/2 (d = 4 px), y = 0 at the item's bottom, some (lanterns, sign) stick out up to 0.5 forward. The caller sets the wall height (the gallery uses 0.45).
- Performance: the first call per type+size builds and bakes to ONE mesh per material (non-indexed, position/normal/uv), later calls clone (shared buffers and materials). Avg ~560 tris and ~5 draw calls per piece. Flames are re-made per instance with kit flame() (they need their own mesh/light for flicker); kit.flames grows with every instance and is never pruned (pre-existing).
- Point lights ONLY for pieces with a `light` field that are real fire sources (stove, fireplace, brazier, lamps, lanterns, candle stands, candelabra, chandeliers, torches; 1 light each). Counter and tap stand (light field) glow without a light. Table candles have NO light now (was 2.2).
- Fallback fromBoxes: each art box -> a soft block (x dx..dx+w, z from dy-d..dy relative to the footprint's bottom edge, y z..z+h, px/32), flat d=0 boxes become thin front panels, a flame on top for light types. Used by no current type.
- Gallery (dev only): client/three-models.html + models/gallery.ts; orthographic 2:1 iso (yaw 45, 30 down), Q/E turn 90, wheel zoom, drag pan, ?only=a,b ?turn=n ?zoom=n ?night=1; onSurface pieces stand on a slate block at table height, wall pieces on a one-sided wall. Build still only builds index.html.
- CANDY-GLOSS line (artist 29 Nov): client/src/three/models/candy.ts (CANDY_MODELS, CANDY_SURFACES glazed_table 0.78, table_for_two 0.75). Materials: gloss = matLook rough 0.16, jelly = translucent + small glow (never muddy at night), baked white SHINE dots as the fake highlight; RoundedBoxGeometry 2 segments (puff). Lights: gumdrop_lamp, twin_lanterns, lollipop_lamp, table_for_two (atmosphere.test pinned list). 2D data height = max(-dy + z + h + d) of the boxes (furnitureArt.test), boxes inside the footprint. Get: crafting recipes only (no loot/pack entries).

## 3D BLOCKS AND PLANTS (coder 29 Nov; docs/PLAN-3D.md PAUSE NOTE)
- client/src/three/blocks/. A block LOOK = pattern (planks brick stone tile glass metal leaves cloth glow soil straw crystal rune plain) + overlay (none moss speckle veins frost bands) + palette colours (base, detail, top, mortar; default = the block's icon colours) + glow / opacity / light / shine + rarity from the rank (rare sheen, ultra rare twinkle, legendary radiant).
- ADD A BLOCK LOOK: no code. Optional line in client/src/three/blocks/blockLooks.json, e.g. `"oak_log": { "pattern": "planks", "overlay": "bands", "top": "oak" }`. Without a line the pattern comes from keywords in the id/name (patternFromName) and the colours from the icon. The test requires a line for every id in shared/data/blocks.json and checks patterns and palette names.
- Performance: blocks with equal looks share one look key = one texture pair, one material set, ONE InstancedMesh; set() rewrites a group only when its cell list changed; cracks are separate instanced overlays per stage; block lights capped at MAX_BLOCK_LIGHTS (4, always in the scene at intensity 0 when unused, so no shader recompiles).
- Plants: plantLook(seed) derives the form from what the seed grows (crop icon shape root/leaf/pumpkin/mushroom/orb, block -> blockbud, drink -> vine, ore/gem -> crystal, furniture -> sapling, clothing -> flax, else flower); per-seed overrides in plantLooks.json. Stage from shared growthStage/isRipe; sizes stageScale.

## 3D AVATARS (29 Nov, artist)
- Rig: client/src/three/people/rig3d.ts BONES (hips, thighs/shins, chest, head, arms/fore/hands, face bones eyes/eyesJoy/brows/4 mouths, cape, skirt). FigureBuilder authors parts in bone space; bake() merges them with vertex colours and rigid skin weights into one geometry per material kind (matte/metal/glow, shared AVATAR_MATS). figure3d.ts caches per lookKey. Each Character = one SkinnedMesh (frustumCulled false, fixed bounding sphere for picking).
- Parts: people/parts3d.ts HAIR/TOPS/BOTTOMS/HATS/OUTER keyed by clothing.json ids; hats and outer use the clothing icon colours; ramps via look3d.ts ramp4 (ramps.json + Endesga fallbacks). A missing id = console.warn + people3d.test.ts fails.
- Poses: people/pose3d.ts (pure) poseFor/faceFor; Character blends joints. Character API added: lie(at, yaw, bedY), sit(at, yaw, seatY?), carry(on), gesture('wave'|'cheer'|'eat'|'drink'|null, ms?), setMood('neutral'|'happy'|'sad'|'surprised'|'sleep'), hold(HeldId|null), setLook(look). OwnAvatar3d.setTray calls carry; OwnAvatar3d.setLook added.
- Held items: people/held3d.ts (mug, plate, lute, pickaxe, axe, rod, sword, lantern, broom, ladle) on the handR bone.
- CONNECTED BODY (29 Nov, artist): ONE smooth skin (head, neck, torso, shoulders, arms, mitten hands, hips, legs, feet) made in Blender, client/src/assets/models/body.glb (~1300 tris), loaded by people/body3d.ts (GLTFLoader, joints mapped by NAME onto rig3d BONES; arms now at x 0.355). Rebuild: "C:\Program Files\Blender Foundation\Blender 5.0\blender.exe" -b --factory-startup --python art-src/blender/build_body.py (primitives -> voxel remesh -> smooth -> QuadriFlow -> region cut lines -> heat weights cleaned per region: head rigid, arms never follow legs -> glb). Tight clothes = FigureBuilder.paint per triangle by region (body3d.ts regionAt; the cut heights in build_body.py CUTS and the paint thresholds in parts3d.ts must match); loose pieces (hems as ovals sz 0.78, cloaks, hats, hair, belts, face) stay code-built. Until the glb loads (and in Node tests) the old box body is the fallback; Characters made before swap on load (character.ts onBody). Dev pages: ?body=0 = old boxes. Budget: body ~1300 + details 1.6-3k tris per look (was ~10k); body3d.test.ts loads the real glb.
- ROUND HEAD + HAIR + HATS (29 Nov, artist): the head is a superellipsoid (centre 0.27 above the head bone, half sizes 0.3 / 0.275 / 0.265, n 2.6) in BOTH build_body.py HEAD_* and people/head3d.ts HEAD: change both together. Face pieces sit on it with headZ/headYaw. Hair = head3d.ts shellGeometry(ShellSpec): a sphere grid pushed to the head surface, covered where `cover` > 0 (hairline helpers lineAt/under/ss), `lift` volume, `drop`+`flare` hanging hair, `tone` 0..3 into the ramp; under a hat (hides 'front') parts3d hatCut keeps only hair below the band. Hats in parts3d HATS use OVAL bands (HEAD.c/HEAD.a); hood_coif is a shell with a face opening (x 0.25, y 0.19). core/boot.ts openGame3d awaits loadBody() before any figure; Characters made earlier still swap on load. Gallery dev params: ?guest=N ?yaw=deg ?pitch=deg. Comparison shot: Desktop/PocketBarrel-styletest/3d-avatars/old-vs-new-2.png (old = HEAD in a temp worktree).

## 3D USABLE PIECES AND THE CAT (coder 30 Nov; docs/PLAN-3D-BUILD.md parity lines Usable pieces, Cat)
- client/src/three/game/itemUse3d.ts setupItemUse3d(hooks) -> { tap(ray), update(dt, t) }: a tap on a usable piece (isUsable and no seats) calls GameAPI.useItem; feedback mapping is pure in game/usableFx.ts (feedbackOf, fadeStep, tuneSeconds, dartSpot; usableFx.test.ts). Lamps and fires: every frame each on/off item's kit flames (mesh.parent === its model) fade over USE_FADE_S; while not fully lit they are taken out of kit.flames (main.ts flicker loop) and marked userData.dynamic (mergeStatic skips them), and put back when lit. Light intensity goes to 0 (lights stay in the scene: no shader recompile). Glow parts (30 Nov): roomView calls room/glowParts.ts markGlowParts on every on/off model: emissive meshes (not flames) get userData.dynamic + their own material copy (userData.glowBase); itemUse3d dims them with setGlowLevel(k), embers included. Flame cleanup: kit.dropFlames(root) (roomView.dropModel on every removed model; placer ghosts drop theirs at build).
- client/src/three/cat/: catModel.ts buildCat() (named pose groups, invisible tap box 0.75 units), catPose.ts (pure blend of walk/sit/sleep + purr, turnToward; cat3d.test.ts), cat3d.ts setupCat3d(hooks) -> { update(dt, t), tap(ray), rename(), setPet(name), shown }. Brain = shared pet.ts/petWorld.ts exactly as 2D catLife (poll getPlayer each 1 s while a basket stands and no cat; nav grid rebuilt when view.items changes; frame clock t*1000). Near the basket rest point (8 px) the cat is lifted onto the cushion and drawn to the basket centre. Rename = confirmBuy with a name field (PET_NAME_MAX), GameAPI.renamePet.
- audio3d.tune(notes) plays a tune through the 2D Sound.playTune.

## ECON-1 GEMS ARE THE EVERYDAY MONEY (coder 30 Nov; docs/PLAN-3D-ECONOMY.md BALANCE PROPOSAL 1, docs/PROGRESS-ECONOMY.md)
- Rules: every old gold flow pays/charges Player.wallet.gems with the same numbers; gem drop amounts x GEM_DROP_MULT (4, shared/src/gems.ts dropAmount); START_GEMS 100; PACKS x8; Player.wallet.gold = rare trade gold, only via shared/src/goldBuy.ts (GOLD_PRICE_GEMS 50, ledger 'buy_gold', GOLD_BUY_ENABLED false). SAVE 45 migration: gems = gold + 4 x gems, gold = 0.
- Internal names kept: run.bag.gold, run.banked.gold, Mess.coins, collectCoins r.coins, confirmBuy `gold` field (= what the player has in the price's currency, gems by default), st.walletGold (2D: holds the gems), three/main.ts `gold` + hud.setGold (shows "Gems N").
- Client: confirmBuy and priceTag default to gems; guest pay events now carry ONE gems gain (coins + gem tip) in client/src/api/tavernApi.ts; 2D info panel shows gems first and hides the gold plate at 0 (coins fly to the gems); 3D shows "Gems N" and "N gold" under it only when gold > 0.
- Old tester specs e2e/run*.spec.ts still poke wallet.gold as money (not in the smoke run); update when they are used again.

## 3D ROOM PANEL, PAINT AND CASKS (coder 30 Nov; docs/PLAN-3D-BUILD.md GAP LIST 1-2)
- game/room3d.ts setupRoom3d: the 2D ui/roomPanel over the 3D page (upgrade asks first then reopens the grown room, style swatches = applyStyle, Rooms cards, Build the cellar, Paint cells / Paint soil). Hooks: room, items, addEntry (Menu tile), roomChanged, openRoom (places.open), startPaint, refresh.
- build/paint3d.ts setupPaint3d: the 2D ui/paintBar + its own Grid3d; while on, a press is the paint's (tap = one cell, drag = rectangle, green/red cell preview), one api.paintFloor per stroke; ends on Done, Escape or a room change. Farm brushes soil + grass (pure build/paintCells.ts, test next to it).
- tavern/casks3d.ts setupCasks3d (made in tavernLife3d, returned as tavern.casks): a keg rack tap walks within CASK_REACH_PX, then the 2D ui/caskPanel (fillCask / collectCask); cellarPlace(places.seats) = the cellar's Place3d (racks first, then seats). tavernLife3d hook bagChanged (optional) refreshes the bag after cask moves.
- main.ts hooks (WIRED 30 Nov, ui; Room tile = HudIcon 'room' (house icon), menu ORDER after Avatar; phone paint bar docks left of the corner stack, toast above it): imports; tavern bagChanged; places.register(['cellar'], tavern.casks.cellarPlace(places.seats)); one redrawRoom(r) (view.setRoom + night + blocks/build setRoom); setupPaint3d + setupRoom3d after places; opened(): paint.setRoom + roomPanel.refresh; input: paint.press first in press(), owner 'paint' in move/release. 

## VOXEL PROTOTYPE (coder 30 Nov; owner idea: an isometric block realm; docs/RESEARCH-CUBIC-CASTLES.md)
- A SEPARATE page, not the game: client/voxel.html (Vite input `voxel`, deploys as /voxel.html), code in client/src/voxel/. No shared/ change, no save, no GameAPI; reuses three/core/input.ts only for its tap/hold constants (own pointer wiring, see CONTROLS below), three/core/isoCamera.ts maths (same 30 degree tilt, 45 degree yaw + quarter turns), three/character.ts with START_LOOK and the crack textures of three/blocks/blockTextures.ts.
- Files: world.ts (Realm data 48x48x24, makeRealm(seed): grass over 3 dirt over stone, 3 hills, 5 lava pockets, 2 surface lava pools, findSpawn; y = 0 never breaks), path.ts (stand cell = solid under + 2 free; steps: level, ONE up with head room = a hop, down up to 3, diagonals level only, no corner cut; A* with a heap, lava never stood in, hot cells cost more; reach 2 sideways, 2 up/down), mesher.ts (16^3 chunk -> only faces touching air, per-corner AO, vertex colours, atlas uv; lava a separate list with its top at 0.82; rayBlock = voxel DDA pick with a skip test), chunks.ts (one MeshStandardMaterial for all solid blocks: atlas left = grey bevel tinted by vertex colour, right = painted grass side; one emissive lava material; the CUT-AWAY tube in both shaders via onBeforeCompile: fragments toward the camera from the avatar's chest, within CUT_RADIUS 1.35, higher than CUT_ABOVE 1 above the feet, are discarded with a dithered edge; a block change rebuilds its chunk + a touching neighbour), actions.ts (intentOf: fist punches a block in reach except the floor more than 1 cell away = walk; a block tool places on a face in reach; placeProblem; punch: grass/dirt 2 hits, stone 3, grass drops dirt), avatar.ts (walks one cell at a time so a new path starts at the next cell; level change = a 260 ms hop), camera.ts (locked on the avatar in 3D, eased), fx.ts (crack overlay + squash, instanced chips with bounce, PC hover face marker), hud.ts + voxel.css (Punch / Dirt / Stone hotbar with bag counts, toast, hint, hot flash, debug).
- Colours: Endesga 32 only via PALETTE; NOTE THREE.Color('#hex') is already linear, never call convertSRGBToLinear on it (it doubled the saturation).
- URL: ?seed=N, ?debug (fps / draw calls / tris readout + window.__vx with put(dx,dy,dz,id)), ?noshadow. Keys: 1-3 tool, WASD / arrows move (free, screen-relative), E / F = Action, Z / C turn.
- Measured (headless software GL, so fps is NOT a phone number): 20-25 draw calls, 25-29k triangles, 12 chunk meshes; fps 20-28 in SwiftShader. Tests: client/src/voxel/voxel.test.ts + controls.test.ts (36 together).
- CONTROLS (30 Nov, docs/PLAN-CONTROLS-MOBS.md part A; moving never shares a finger with acting): move.ts (pure: stickVec dead zone 0.18 + 8-way snap within 10 degrees, analog between; floating base dragBase; groundDir screen -> ground; moveStep: body 0.6 wide, 4 blocks/s, per-axis wall slide, auto hop 1 up with head room, step off up to 3, deeper drop / lava / 2-high wall stop; settle + standCell for taking over from a tap-walk path), target.ts (pickTarget = the ONE target in reach in front; Aim keeps a tapped or Action-held one until it is invalid or you walk KEEP_MOVE 0.5), fingers.ts (pure finger roles: stick zone left 40% (portrait: below 55% of the height too), a stick finger never acts, two other fingers pinch and the one left over is spent; ACT_GRACE_MS 70 so a pinch does not punch; SLIDE_PX 12; defaultMode; tapDoes), controls.ts (pointer + key wiring, STICK_R 52), touchUi.ts (stick, resting ring, 88 px Action button, "Move with" toggle; choice in localStorage pocketbarrel.voxel.move, else the default follows the orientation).
- A held punching finger keeps its WORLD CELL: it changes only when the finger itself slides SLIDE_PX, never because the camera moved; after the block breaks it waits for a slide. Held Action repeats at 260 ms and takes the next target in front. A placing finger slid draws one block per new cell (never on a block of the same press, at most one per 130 ms). Joystick mode: out of reach = red shaking cell + "Too far", no walking; Tap / Both: a tap or hold on a floor walks (a tap on a wall out of reach = Too far). A short tap by the stick thumb in Both only walks. Hotbar, toggle and Action use pointerdown (a second finger fires no click). NOT SEEN in a browser or on a phone.

## FOLDED HOURS (cloud manager, 30 Nov; FIXLIST FROM THE STUDIES 1)
- Bug (read in code): past LEDGER_TRIM_AT the oldest entries fold into quests.folded, which only achievements (sinceMs <= 0) read; dailies and events counted the live ledger only, so a busy event lost progress.
- Fix: ledgerFold.ts also counts folded entries per hour in the optional GameState.quests.foldedHours (key = floor(at / FOLD_BUCKET_MS), reason and reason:dead), drops hours older than FOLD_HOURS_KEEP (40 days) before the newest folded entry. questBoard.ts questProgress adds every folded hour wholly inside a dated window (a 30/45-minute time zone can miss one folded hour at the edge). Tests in questBoard.test.ts.
- SAVE_VERSION NOT bumped (still 45): the field is optional and old code ignores it; a bump would move the save key and widen the server gap. PC manager: bump to 46 with a no-op migration if you prefer the strict rule.

## RUN 3D-4 LEFTOVERS (cloud manager, 30 Nov)
- crypt/tickTrail.ts RenderClock: the run render time follows real frame time, pulled toward one tick behind timeMs + carryMs and never past the newest sample (the old run clock + in-flight formula clamped and jumped). approachPoint: the crypt walks to the chest's near side (CHEST_OPEN_REACH - 4 px).
- Runs call OwnAvatar3d.setApron(false) on enter and setApron(true) + gesture(null) on leave; death plays gesture('death') for 900 ms before the result.
- Worlds: the dungeon card is named "The crypt"; on a phone the cards are compact (64 x 42 picture, no hint line). Run panels: overflow-x hidden, button row inset, labels wrap.

## ROOM DROPS (shared/ coder 30 Nov; SAVE 46; docs/RESEARCH-DROPS-RARITY.md ideas 1, 6, 8)
- Rules: shared/src/roomDrops.ts (pure, tests roomDrops.test.ts). RoomDrop = the OB-8 Drop (drops.ts) + by 'break' | 'player', from (LedgerReason of the maker:
  block_break / harvest / splice / drop), at (made, ms), ownerPickupAt? (player drops). Room.drops?: RoomDrop[] (createRoom gives []; MIGRATIONS[45] gives [] to every room).
  Ids come from GameState.nextUid (unique, never reused, unlike drops.ts nextDropId). Functions: addRoomDrops (cap + merge), popBreakDrops (a break's materials at the
  cell middle, overflow straight to the bag), dropItem (player drop: 'drop' entry + the drop in ONE state change), stepRoomDrops (stepDrops with a `take` through
  takeRoomDrop; the dropper's own drops step with no magnet until ownerPickupAt; then bankExpiredDrops), bankExpiredDrops (every room, life end -> bag), bagHasRoomFor,
  canDropItem, roomDropsHere (ROOM_DROP_KINDS hotel/shop/farm + the kill switch).
- hitBlock(..., lookup, ground) and hitPlant(..., from, ground): ground = true sends the materials to popBreakDrops instead of the bag; furniture, clothing, recipes,
  gems and xp stay at the break. splice_first xp is not given again while the result seed still lies on a floor.
- Constants (shared/src/config/drops.ts): ROOM_DROPS_ENABLED true, DROP_LIFE_MS 120000, ROOM_DROP_CAP 40, DROP_OWNER_DELAY_MS 3000, DROP_CONFIRM_OVER 10; the magnet
  numbers are the OB-8 ones (DROP_MAGNET_PX 64, DROP_PICKUP_DELAY_MS 350, DROP_TOUCH_PX 12). MaterialType.noDrop (materials.json flag, set for nothing yet).
- LEDGER CONVENTION (count once): the break entry keeps its reason with the gems and the note but NO materials (quests count entries: unchanged); each drop enters the
  bag in ONE 'pickup' entry (note 'pickup <from>' / 'expired <from>' / 'overflow <from>'); the Book (seen + Book-entry xp) counts there. 'drop' is a NO_FIND reason;
  a player drop's pickup carries notFound (no Book count). The ledger sums still equal the bag once every drop is picked or banked.
- Bag full = no free materials slot for a NEW kind (bagSlotsOf, BAG_SLOTS 36): the drop stays (marked full, "Bag full" once) and goes in anyway at its life end.
- API: GameAPI stepRoomDrops(): RoomDropsView { roomId, drops, picked, gains, bagFull, banked } and dropItem(id, qty): DropItemReply (client/src/api/blocksFarmApi.ts;
  avatar = avatarNow(); saved only when something went in the bag). LocalGameAPI.roomDrops overrides the config (old straight-to-bag API tests set false);
  LocalGameAPI.update() also banks expired drops (so the frozen 2D game, which never steps drops, gets them back after 120 s). Tests: client/src/api/roomDropsAPI.test.ts.
- 3D: client/src/three/game/roomDrops3d.ts (steps about every SHOP_TICK_MS from the frame loop, draws the mine dropModel (now exported from mine/mineMobs3d.ts) at
  1.6x with a glow ring for rare (silver) / ultra rare (gold) / legendary (rainbow hue cycle), the fly-in on pickup, gain popups, a rate-limited "Bag full" toast).
  Bag: ui/bagPanel.ts optional hook onDrop (a Drop button in a material's info); ui/dropDialog.ts askDrop (stepper -, n, +, All in confirmBuy; a second ask for
  ranked or > DROP_CONFIRM_OVER); three/game/inventory3d.ts dropFromBag. Look script: e2e/_drops3dshot.mjs (PW_CHROME = a local chrome-headless-shell if needed).
- Not done: lakeside trees and crypt chests stay as they were (the lakeside is no drop room); server/ untouched (on SAVE 43, cloud saves off); the 2D client does not
  draw room drops (frozen); pickup filter "rare and above" (idea 13) and drop parties (server) later.

## 2.26 COIN CHIPS BY SIZE + MONEY FEEDBACK (GX7 + EUI9, coder 2 Dec; display only, no SAVE bump, no ranked numbers)
- One look language for money: the EC14 denominations (1 blue, 5 green, 25 violet, 100 amber, 500 crimson). client/src/three/fx/moneyChips.ts (pure,
  moneyChips.test.ts incl. fast-check): chipLookOf(amount) = the ground gem's ramp (fx/gemLook.ts) + gem px 12/14/17/20/24, font 13..19, clinks 1/1/2/3/4,
  pitch (0 high .. 1 low), pill pulse scale 1.10..1.26 over 260..480 ms; flyMs(dist) 420..760 ms; chipAt(from, to, k) = arc above both, pop-in then shrink;
  addMoney() merges money within CHIP_MERGE_MS 140 or past CHIPS_IN_AIR_MAX 4 into the newest chip (sum kept).
- client/src/three/fx/moneyFly3d.ts: moneyFly() (one per page) fly(fromScreen, amount, delayMs) / pulse(amount). A fixed no-pointer layer on body, inline
  styles (no CSS file), one rAF loop only while chips fly; target = the visible '.hud3d-gems' pill (core/hud.ts, untouched); on arrival the pill pulses
  (Web Animations: scale + glow in the chip's mid colour) and audio3d.moneyIn(clinks, low) plays cues3d pillClink. Reduced motion / no pill = pulse only.
- Tavern: TavernFx3d.coinsAt(spot, gems) now raises the gemStacks pieces (max 6) as instanced EC14 gems (GemLayer, 32 cap, made on the first payment)
  that pop in their colour after 0.8 s; tavernLife3d 'collected' passes the paid gems and launches the chip 420 ms later from 1.4 units over the spot.
- Hook for runs/realm: GemField.onArrive(value, worldPoint) fires once per gem that reaches the avatar (tested); a scene sets
  `field.onArrive = (v, p) => moneyFly().fly(rig.toScreen(p), v)` (crypt3d / mine3d / realm3d not wired: other workers had them open).

## GEM STACKS + ONE MAGNET (coder 2 Dec; owner: "1 gem blue, 5 a bigger gem in another colour ... everything flies to the player"; no SAVE bump)
- shared/src/gemStacks.ts: gemStacks(total, max = GEM_STACK_MAX_PIECES 12) = greedy split into GEM_DENOMS 500/100/25/5/1, largest first; over the cap the
  last piece carries the rest (value > denom, looks like gemDenomOf(value)); the total is ALWAYS exact (fast-check). Display + pickup only: amounts,
  ledger entries and banking are unchanged (each piece adds its value to run.bag.gems with its own 'gem_pickup' event; gains.ts merges them).
- Where it splits: dungeon/step.ts dropGems (crypt + mine gem piles: one GemPickup per piece, spread 4-12 px by scatterArc of the id, still ONE
  'gem_drop' event per drop so caveSim counts drops), drops.ts spawnDrops ('gem' loot items become one Drop per piece). Boss gems stay direct (the bag
  is banked in the same step: no ground piles). Room and realm drops are materials only (no gem drops there; crop/commission gems go to the wallet).
- GemPickup (run.ts) optional bornMs / fly / vx / vy (older piles: none = old enough, lying). collectGems: within GEM_PICKUP_REACH (28) = in at
  once as before; inside DROP_MAGNET_PX after DROP_PICKUP_DELAY_MS = the OB-8 magnetStep pulls it (fly), in on arrival.
- ONE RADIUS (PROPOSAL, owner open): DROP_MAGNET_PX 64 -> 112 (3.5 cells = punch/dig reach + half a cell), DROP_MAGNET_FAST_PX 80 -> = DROP_MAGNET_PX,
  ROOM_BREAK_MAGNET_PX = DROP_MAGNET_PX (alias). Applies to crypt, mine, room, realm drops and gem piles. Flight PROPOSAL: start 160 -> 96 px/s,
  accel 900 -> 1600, top 480 -> 560 (about 0.3 s from the edge). magnetStep now keeps vx/vy = the speed along the line only and steps with the mean
  speed (exact for steady acceleration): the flight time is the same at 30 and 144 steps a second (drops.test). Pickup filter, owner delay, bag full
  ("Bag full" toast, the drop stays) unchanged.
- 3D: three/fx/gemLook.ts (pure: GEM_LOOKS ramps navy/sky/cyan, forest/green/lime, plum/orchid/rose, rust/orange/gold, plum/crimson/red; scales
  0.55/0.65/0.8/1/1.25 of GEM_BASE_RADIUS 0.2; flyCurve ease-in + arc + shrink, magnetLift arc while pulled, followK = 1 - e^(-18 dt), gemBob,
  sparkleOf), three/fx/gems3d.ts (gemGeometry: 6-sided brilliant cut, flat faces coloured by the ramp from the top-left light; GemLayer: one
  InstancedMesh per denomination + instanced glints + pooled instanced pop particles, made once, dispose(); GemField: sync(spots) eases, bobs,
  spins, hops a gone gem into the avatar and pops). Used by cryptMobs3d + mineMobs3d (gem piles and 'gem' drops; the old per-pile octahedron is
  gone); roomDrops3d + realmDrops3d use flyCurve / magnetLift / followK and the pop (GemLayer particles, item colour). realmDrops3d now
  disposeOwn's its drop models (they were only removed).
- Look script e2e/_r3d8gems.mjs <port> <outdir> (phone 360x780; crypt + mine; 620 + 137 gems in 12 piles -> bag +757 exactly); shots r3d8-shots/.

## FISH RECORDS + PICKUP FILTER (shared/ coder 30 Nov; SAVE 47; docs/RESEARCH-DROPS-RARITY.md ideas 5 and 13)
- Fish records: `Player.fishRecords?: Record<fishId, { cm, g, at }>` (g = fishWeightG). `bankCatchResult(state, session, at, rng)` (shared/src/fishing.ts) = bankCatch plus `record: 'first' | 'record' | null`; `bankCatch` wraps it. Longer cm wins; the old `Player.biggest` counts as the best so far (an old save is never "first catch"). FishUpdate.caught gets `recordKind`; the 3D catch card says "first catch!" / "new record!"; the Book fish card shows "Best: 45 cm, 1.5 kg" (record, else biggest + computed grams). Display only: no payout reads it. Migration 46 -> 47 changes nothing (records start empty).
- Pickup filter: Settings "Pick up: Everything / Rare and better" (device pref `prefs.pickup`, default 'all'; hud.ts + main.ts, LocalGameAPI.pickupFilter). `stepRoomDrops(..., { pickup: 'rare' })` (roomDrops.ts) passes a `noMagnet` test to stepDrops: common drops are not pulled, walking within DROP_TOUCH_PX still takes them; they expire back to the bag as before.

## GUIDE V2 RULES (coder cloud, 30 Nov; C1 of PLAN-HUD-TUTORIAL-REDO part C)
- Data shared/data/guideV2.json (steps: id, text <= 8 words, target {block|cell|plot|building|hudButton}, force, skippable, percent, gift, hint, needs, event); rules shared/src/guideV2.ts; numbers config/guideV2.ts. Old guide.json / firstTen.ts unchanged.
- Flow: steps 1-4 forced (only the one in turn can tick or be skipped), then free order: a step canDoNow when all its `needs` are done or skipped. tickGuideV2(state, event) -> {state, ticked, gems}; skip(id); skipForced (long tap on Skip); nextSteps (doable first, max 3); currentStep; hasDoableStep (dot on the Guide button); guideV2Percent = sum of the gaps of the DONE steps (skipped add nothing, so the bar only goes up and has no jumps); guideV2Hint.
- State {active, legacyDone, done[], skipped[]} is stored by the client next to the first-ten state (serializeGuideV2 / parseGuideV2); NOT in the save, no SAVE bump. guideV2FromOld: old tutorial finished or skipped -> legacyDone (never shown, 100); running or none -> fresh.
- Event names are in the data file (walk, block_punched, block_placed, seed_gained, plant_planted, ... land_bought); the client (C2) must send them.


## GUIDE V2 CLIENT (coder cloud, 30 Nov; C2 of PLAN-HUD-TUTORIAL-REDO part C)
- Owner decisions in the rules: steps 1-4 forced but skippable (short tap on Skip = one step, 700 ms hold = all forced; GUIDE_V2_SKIP_HOLD_MS); skipped steps COUNT in the percent bar (guideV2Percent sums done + skipped); the thirsty traveller is `bonus {event, gift, text, hint}` INSIDE step 5 (plant_dirt), not a step: bonusGuideV2(state, 'traveller_served') pays it once while the step is doable (state.bonus[] remembers), openBonus(state) tells the card to show its line; starterSeedsFor(before, after) = the data `starterSeeds` (2 dirt + 2 stone) when a change ends the forced phase and the last forced step (first_seed) was skipped; gifts about 100 gems in guideV2.json (traveller 10, step 8 harvest_clay 10, the rest 5-10 on later steps). GuideV2State has a new `bonus: string[]` (device storage only, parse tolerates its absence).
- Pay path: GameAPI.grantGuide(gems, materials) -> progressApi.grantGuide -> applyChange reason 'guide' (types.ts LedgerReason, NO_XP_REASONS), returns the gains for the popup.
- Client files (client/src/three/game): guideEvents3d.ts (guideEvent(name, cell) window event + guideBlockEvents for a BlockResult), guideCard3d.ts/.css (the card), highlight3d.ts (findTarget(step.target, ctx) + the 3D mark), progress3d.ts (state in prefixed device storage key GUIDE_V2_KEY, v2Set / v2Event / pollV2 / v2Frame). While V2 is on the old first-ten card and pointer stay hidden (class g2-on on #ui); old saves with the tutorial done map to legacyDone (never shown).
- Events sent today: walk, block_punched, block_placed, plant_planted, turnip_planted, splice_done, seed_gained, stone_seed_gained, clay_harvested, planks_gained (block hooks); guest_served + traveller_served (first served drink), brew_collected, wall_piece_hung, fish_caught, gems_spent, cellar_built, tavern_entered, mine_found, crypt_entered (poll / tavern events). NOT sent yet (no such thing in the 3D world): rich_soil_spliced, tree_chopped, tavern_built, dish_stocked, prices_set, home_built, land_bought. Targets of kind 'plot' have no highlight yet; the tavern room has no dirt/stone blocks, so steps 2-4 show no mark until the realm exists (they stay skippable).

## GUIDE V2 C3 (coder cloud, 1 Dec; PLAN-HUD-TUTORIAL-REDO part C, the pinned button)
- guideCard3d: after the forced steps (phase free) and while the card is closed the card is `.pinned`: only the 44 px round guide button with the red dot (a step can be done now), no line, no bar (percent + 'a step is ready' are in the button title and the open card). A tap unfolds the card (hint, next steps, picking a doable step folds it again so the mark in the world is seen). Forced phase unchanged (button + line + bar + Skip).
- New senders (one line each): tree_chopped (lakePlay3d, felled), dish_stocked (tavernPanels, plates went into the food stash), prices_set (tavernPanels changeMenu with a price), rich_soil_spliced (blockPlay3d: a 'spliced' result whose pair gives rich_soil_seed via shared splice(); fires only if the table makes that pair).
- Still NO sender (nothing in 3D to do it): tavern_built, home_built, land_bought (plots have no build/buy action yet). Those steps can only be skipped for now.
- Look: e2e/_g2c3.mjs <port> <outdir> (PW_CHROMIUM optional).

## GUIDE V2 AVAILABILITY (coder, 1 Dec; wins over the three GUIDE V2 sections above)
- guideV2.json `available: false` = the 3D game cannot do the step yet: never offered, ticked or skipped; a `needs` on it counts as met; no gift; data kept. Hidden today: punch, pickup_place, first_seed (a new game has no block), plant_dirt, stone_seed (seeds only by a 5% drop from bought blocks), splice_first and harvest_clay (stone on dirt makes mossy stone, clay is dirt + turnip), splice_rich_soil (no water seed, no pond edge), splice_turnip and splice_sapling and splice_planks (no grass or tree seed), build_tavern, home, land (no plot actions, no sender), enter_tavern (the player starts inside). 2 DEC UPDATE: plant_dirt, stone_seed and splice_first are LIVE (My realm: realm3d.ts act() calls guideBlockEvents; realmDrops3d.ts sends seed_gained / stone_seed_gained on pickup) and need the first pour (guide still starts at the tap); a step may need a later step (validateGuideV2: any other id). Still hidden: punch, pickup_place, first_seed (FORCED steps: a new game starts in the tavern with no block, forcing a realm trip would hold the pour hostage), harvest_clay, splice_rich_soil, splice_turnip, splice_sapling, splice_planks (no grass/tree/water seed source), build_tavern, enter_tavern, home, land (no sender). CHAT: config CHAT_OFFLINE_ENABLED=false = no chat peek/drawer offline (chatDrawer3d.ts enabled()); NPC talk never goes to the chat log.
- To bring a step back: build the action and its sender, check text / hint / target against what the player can really do, remove the flag, then update client/src/three/game/guideSenders.test.ts (sender list is checked against the client source) and guideV2.test.ts (shown list, gift total).
- Percent = resolved weight / weight of (shown or resolved) steps, floor, 100 only when all of it is resolved. Gaps come from the `percent` column. parseGuideV2 ends a stored run whose shown steps are all resolved.
- Traveller bonus sits on `pour` (paidAs plant_dirt). Starter seeds are dormant (the seed step is hidden). replayGuideV2 keeps `paid` + `bonus`, so "First steps" never pays twice. cellar_built is sent as a state (every poll), tavern wall count resets on a room change. Cook current or picked calls ensureTutorialCookSupplies once.

## 3D ITEM COLOURS AND PICTURES (coder, 1 Dec)
- Item `color` is a PALETTE INDEX. 3D code uses three/core/itemColor.ts itemColor(id) (0 = not set: first icon colour); its test fails on a raw `.color` of an item type in client/src/three.
- The 3D page does not call loadSprites (no painterly PNGs). Item pictures come only from three/core/familyIcons.ts (explicit list + literal glob, today the 10 gear icons, about 8.7 KB, up to 10 requests only when shown, nothing at boot) through ui/itemIcon.ts useFamilyIcons. A new family batch adds its ids to the list and the glob. Gems and gold in item slots are still code shapes.

## FREE-SLOT RECIPES (coder cloud, 30 Nov; K1 / TC 7, PLAN-TAVERN-DEEP slice 7)
- Data shared/data/slotRecipes.json: `families` (root, fruit, fish: member crop / fish ids) and `templates` (root_pot, root_roast, fruit_glaze, fish_pie: family, name rule "{x}", slotQty, extra inputs, effect, baseValue, rank, cookMs, icon shape + second colour). Rules shared/src/slotRecipes.ts: expandSlotFoods() makes each template x member a NORMAL FoodType with the stable id `<template>_<member>` (type SlotFoodId in types.ts, part of FoodId); materials.ts: FOOD_TYPES = FIXED_FOOD_TYPES (food.json) + variants. So cooking.ts, stash, menu, Book, ledger need NO change and no save bump (only new item ids, which are permanent). Choosing the ingredient = choosing that dish.
- Value = template base + floor(SLOT_VALUE_SHARE (0.8, config/farm.ts, OWNER OPEN) x (item value - cheapest member)). Helpers: slotOfDish, slotChoices(bag, template), menuFamilyOf (variants of one template count once for menu breadth; not yet wired into the variety bonus), slotDishName/Value.
- Balance: balance.ts uses FIXED_FOOD_TYPES only (hours model unchanged, gates green); slotRecipes.test.ts asserts plain variants average <= plain fixed dishes. Beet/leek/onion/honey_root members are splice-only crops, so spliced crops now reach the menu.
- Client: ui/cookingPanel.ts shows a variant row only when the bag can cook it, with "Free slot: any root." in its sub line. Not done: free-slot drinks (brewing), Book grouping, variant icon tint beyond the main colour, variety bonus use of menuFamilyOf.

## K1 HOUSE BONUS: MENU VARIETY + SEAT COMFORT (coder cloud, 30 Nov; PLAN-TAVERN-DEEP slices 1 + 2, owner OWNER-DECISIONS Q1 + Q2 = yes)
- Numbers: shared/src/config/tavernDeep.ts (re-exported by config.ts, all tunable): MENU_BREADTH_FREE 2 / PER 1 / MAX 3; HOUSE_BONUS_PRICE_SHARE 0.2, HOUSE_BONUS_MIN_CAP 1; COMFORT_RADIUS_CELLS 3, COMFORT_COSY 8, COMFORT_LOVELY 16, COMFORT_GEMS [0,1,2], COMFORT_PREFER_CHANCE 0.5; APPEAL_FULL_COPIES 1 (replaces APPEAL_MAX_PER_TYPE 3); HOUSE_BONUS_ASSUMED {new 1, level3 3, level8 4}, HOUSE_BONUS_BEST 5 (balance model).
- shared/src/houseBonus.ts: menuFamily (aged/vintage/reserve -> the plain drink via baseId; free-slot dishes -> slotRecipes.menuFamilyOf), menuBreadth, menuBonus, houseBonusCap = max(1, floor(price x 0.2)), houseBonus(price, menu, seat) -> {menu, seat, total} (the cap takes from the seat part last), orderHouseBonus (the ordered thing counts too), varietyLine / menuVarietyLine (Menu panel text).
- shared/src/seatComfort.ts: seatComfort(items, roomId, seat) = floor(halved appeal of pieces within 3 cells, Chebyshev, footprint (wall items: wallItemRect) edge to the seat point); not the seat, its table, or isWorkingPiece (bar pieces, till, taps, brews, casks, cooks, stash, preps, kitchen). comfortTier, seatGems, comfortLine ("Cosy: 9. Lovely at 16"). Every new-game start seat (all 5 shapes) is Plain (tested).
- appeal.ts: halvedAppeal(items, fullCopies): per type in uid order full, half, quarter...; tavernAppeal floors the sum. The Decorator skill (decorTypeCapPlus) = one more copy counts in full (skillsText.ts wording). Some taverns show less appeal now (6 bar pieces 9 -> 5).
- guests.ts makeOrder(o, offered, seatGems): coins = coinsFor + house bonus; GuestOrder.extra {menu, seat} only when > 0 (optional field, guests are runtime state; NO save bump). Used in stepTavern (offered = menuOffers at order time; bar guests get no seat part) and catchUpTavern. tavern.ts pickSeats(free, n, rng, comfort?): with COMFORT_PREFER_CHANCE the comfiest fitting table; the rng is touched only when fitting tables differ in comfort (old seeds unchanged).
- balance.ts: guestGoldPerHour(stage, prep, barShare, houseRaw = HOUSE_BONUS_ASSUMED[stage]) adds sold x average min(raw, cap) over the stage's price list (drinks and dishes by supply); goldBySource / walletBySource / walletBiggestShare take houseRaw too; firstHourGold unchanged (0). BALANCE_TARGETS.maxGoldShare and maxGoldShareBestKitchen 0.85 -> 0.88 (owner Q2); maxWalletSourceShare stays 0.5. New gates in balance.test.ts: best case raw 5 keeps the wallet share and the gold shares (with and without the best kitchen).
- Measured (`npm run simulate`, K1 HOUSE BONUS line): focused guest gems/h none -> typical -> best 462 -> 510 -> 516 / 603 -> 670 -> 688 / 962 -> 1094 -> 1101; wallet guest share typical 47.3 / 45.6 / 46.5% (best 47.6 / 46.2 / 46.7%; was 44.9 / 43.0 / 43.4%), gate 50%. Best-kitchen gold share 79 / 82 / 81% (cap 88).
- Client: client/src/three/tavern/varietyLine3d.ts puts the variety line above the bar panel's list (tavernPanels.ts drawMenu, one call). Not done: the pay popup "+N (+M menu)", the seat glow while placing decor and the build-mode seat tap line (rules ready: seatComfort, comfortLine).
## BLOCKY WIRED (coder cloud, 30 Nov; owner Q13: variant B + blocky mobs approved)
- SWITCHES: BLOCKY_CHARACTERS (client/src/three/people/blocky/flag.ts) picks blockyFigureOf / blockySkinnedFigure / BLOCKY_HIP_Y 0.47 / BLOCKY_BROW_Y in character.ts, else the old Blender body (figure3d + rig3d). BLOCKY_MOBS (client/src/three/mobs/wire.ts) picks createMob in cryptMobs3d and mineMobs3d, else the old buildEnemy / slimeModel / batModel (kept in the code). Char maker, Avatar panel and head chip go through Character so they follow the switch; charMaker/thumbs3d.ts CROPS re-centred for the shorter figure.
- MOBS: mobKindOf maps run kinds (crypt slime/skeleton/bat/bone_king, mimic flag, mine slime/bat -> cave_slime / cave_bat). Pose per frame: livePose(t, windupProgressOf(run, e), seconds since hit, speed). The wind-up ground ring (runFeel3d createWindTell) stays, given an empty body so no outline shells; the mob flashes itself. Kill = the old poof plus the mob death pose for MOB_DEATH_S 0.45 s (dying list), then dispose; clear() disposes all. Health bar at mob.height.
- LOOK: e2e/_blockywired.mjs <port> <outdir> (PW_CHROME = chromium path; MODE=mine for the mine; injects enemies into api.state.run). Sheet docs/art-sheets/blocky-wired.png. Test mobs/wire.test.ts.

## TAVERN NIGHT (shared/ coder 1 Dec; K1 slice 3, PLAN-TAVERN-DEEP slice 3 + PLAN-NEXT-SLICES 1, owner Q3 = yes; SAVE 48)
- Rules: shared/src/tavernNight.ts (startNight(state, at, orderable) refuses closed / nothing / rest / running; stepNight(state, dtMs, playerHere) ends on away or SHUT, phases last_round / end; nightInterval, lastRound, addNightSale, nightCard, dismissNightCard, endNight). guests.ts stepTavern steps the night first (TavernEvent { t: 'night', phase }), divides the arrival interval, lets no group in during the last round and sends a finishing seated guest back to settle once (Guest.again; the rng is only used in the last round, so normal play is unchanged). catchUpTavern ends a night ('left'). tavern.ts collectCoins adds each paid mess to the night (Mess.tip / extra / perfect carried from GuestOrder.tip / perfect, set in deliverOrder and the bar hand-over), so card gems = the night's 'tavern' ledger gems. Tests: tavernNight.test.ts.
- Constants (config/tavernDeep.ts, plan values): NIGHT_MS 360000, NIGHT_LAST_ROUND_MS 60000, NIGHT_ARRIVAL_MULT 2, NIGHT_REST_MS 1200000 (from the start), NIGHT_SECOND_ORDER_CHANCE 0.5. No night coin bonus, no card reward; balance model unchanged.
- Save 48: TavernState.nightRestUntil (number, 0 = ring now) + optional night (running, or ended with its card until closed). MIGRATIONS[47] sets 0 and drops any night.
- API: GameAPI.ringBell() ({ ok } or { ok: false, reason: closed / nothing / rest / running / away, restMs }), closeNightCard(); TavernView.night { leftMs, lastRound }, nightCard, nightRestMs (client/src/api/tavernApi.ts).
- 3D client: three/tavern/night3d.ts (bell row in the bar's Menu panel via tavernPanels decorateMenu, the 'night' panel = the card, a warm orange point light eased up while the night runs, the HUD chip), three/tavern/nightText.ts (+ test: texts), three/core/hud.ts (HOLD the OPEN sign LONG_PRESS_MS = ring; the release also rings when the timer was held back; chip .hud3d-night left of the sign: m:ss, 'Last m:ss' orange), audio3d.night(phase) (bell tune, last-round call, murmur swell).

## TAVERN RENOWN (shared/ coder 1 Dec; K1 slice 4, PLAN-TAVERN-DEEP slice 4 + PLAN-NEXT-SLICES 2, owner Q4 = yes; SAVE 49)
- Rules: shared/src/renown.ts. orderRenownBonus(offerIds, item, seatGems) = menuBonus(breadth) (uncapped) + RENOWN_PER_SEAT_TIER x seatTierOfGems; makeOrder stores it as GuestOrder.renown (only when > 0). renownFor(order, perfect) = RENOWN_BASE + bonus + RENOWN_PERFECT; addRenown(tavern, n) is called in guests.ts deliverOrder and guestsBar.ts handOver (also adds to a running night: TavernNight.renown, NightCard.renown). renownRankOf (rankOf was taken by ranks.ts), rankSeats, unlockLines, pendingRanks, claimRank(state, rank, at) (refused not_reached / claimed / unknown; gift via applyChange reason 'renown', a rank without a gift writes no ledger line), renownView(t, guestBase) (rank, name 'New tavern' before rank 1, from/next/progress, next 3 upcoming with unlock lines, pending, guestBase), backfillRenown(ledger, folded).
- Guest cap: skillRules guestMaxOf(b, rankSeats = 0) = skills first, then + rank seats (guests.ts stepTavern and catchUpTavern pass rankSeats(tavern.renown)). awayOrdersMaxOf unchanged.
- Data: shared/data/renown.json (rank, renown, name, seats?, gift?, later? texts for unbuilt unlocks). Gifts in shared/data/furniture/renown.json (placeholder box art, original): renown_tally_board (rare 40, wall), renown_swing_sign (rare 60, wall), renown_copper_still (ultra_rare 120, 2x1), renown_gilded_cask (legendary 250, 2x1); placeIn shop, inCatalog false; Book source 'Tavern renown'. Art follows from the PC artist (slice d).
- Constants (config/tavernDeep.ts, plan values): RENOWN_BASE 10, RENOWN_PER_SEAT_TIER 2, RENOWN_PERFECT 2, RENOWN_BACKFILL_PER 10, RENOWN_BACKFILL_MAX 600. Thresholds and seats live in renown.json. Gift baseValues (40 / 60 / 120 / 250) and appeal (3 / 4 / 5 / 6) are my proposals (the plan left them open).
- Save 49: TavernState.renown + renownClaimed (required). MIGRATIONS[48] backfills renown = min(600, 10 x ('tavern' ledger entries + quests.folded.tavern.n)), renownClaimed [] (reached ranks show their toast and wait to be collected).
- API: TavernView.renown (RenownView); GameAPI.claimRenownRank(rank) -> { gift } | null (client/src/api/tavernApi.ts).
- 3D client: three/tavern/renown3d.ts (a renown row = button with rank name + thin bar at the top of the bar's Menu panel via decorateMenu, composed with the bell row in tavernLife3d.ts; the 'renown' panel: title, bar, pending ranks with Collect, the next 3 unlock cards, stacked under 720 px and in a row above; the rank-up toast with a Collect action, once per rank per session), three/tavern/renownText.ts (+ test), CSS in three/core/hud3d.css. The night card gets a Renown row.
- Balance: renown pays no gems; the rank seats only raise the guest cap (balance.ts never reads GUEST_MAX), so `npm run simulate` is unchanged (tavern share of the mixed hour 47 / 46 / 47 %). Slice c (3D phone speed check at 12 guests) is still to do.

## COMMISSION BOARD + WEEKLY CRAVINGS (coder 1 Dec; K1 slices 5 + 6, PLAN-TAVERN-DEEP, owner Q10 + Q11 = yes; SAVE 50)
- Rules: shared/src/commissions.ts (commissionDayCap, commissionPool(level), commissionPay = ceil(value x qty x 1.2, float-safe), rollCommission(slot, level, rng, taken), commissionsOpen, commissionDayKey (max of today, commissionDay.key and every filledDay: a clock moved back never refills or resets), refreshBoard(state, dayKey, rng) (same state when nothing changed), handInRefusal / handIn / handInAll (refusals closed, none, filled, day_limit, day_cap, short in that order), commissionBoard view, wantedIds). shared/src/cravings.ts (weekIndexOf / weekStartMs: Monday 00:00 UTC because stepTavern has no time zone; CRAVING_DRINKS / CRAVING_DISHES pools; cravings(week) = per-cycle hash shuffle, a cycle never starts with the item the one before ended on; cravingBoard, cravingsOpen, activeCravings(renown, at), isCraved (menuFamily: ripened = base), cravingBonus, cravingOffers).
- Guests: guests.ts makeOrder(o, offered, seatGems, craved = []) adds GuestOrder.craved (inside coins, outside the house cap); chooseCraved = cravingOffers then chooseOrder on the craved subset, falling back to the whole menu if no craved offer suits the guest. stepTavern uses the week of its time, catchUpTavern the week of each arrival. Rank 0-1 taverns draw no extra rng (old seeds unchanged).
- Save 50: TavernState.commissions [] + commissionDay {key, gems, n} (MIGRATIONS[49]); ledger reason commission. Cravings save nothing.
- API: GameAPI.getCommissionBoard(tz) (rolls + saves), handInCommission(slot, tz), handInAllCommissions(tz), getCravings(); TavernView.craved (the ids that pay now).
- Balance: balance.ts guestGoldPerHour(..., cravedShare = CRAVING_SALE_SHARE_ASSUMED 1/3) adds cravingExtraPerSale; commissionWorstShare(stage, houseRaw) (STAGE_LEVEL new 1 / L3 3 / L8 8). Gates in balanceTavernDeep.test.ts; simulate prints a K1 COMMISSIONS line. Wallet guest share with cravings 48.1 / 46.5 / 47.4% (best house 48.4 / 47.2 / 47.6). Commission worst case at the approved 20 / 50 / 70 = 50.6 / 51.7 / 52.2% (best house) > 50%: limits about 14 / 30 / 35, so COMMISSION_DAY_CAP is 12 / 25 / 30 (49.8 / 49.5 / 49.6%). At level 1-2 only 1 root ale (11) fits the cap. OWNER OPEN.
- 3D: three/tavern/commissions3d.ts (prop beside the guest door: just past the floor bottom edge, right of the door zone, built on tavern enter; tap = panel; panel commissions with day line, 3 cards in .renown-cards, Hand in per card, Hand in all), cravings3d.ts (chalkboard .craving-board above the Menu list via decorateMenu, three .renown-card weeks; a .crave-star on .menu-row[data-item] rows and .orders-chip[data-guest] chips, inline gold colour until the artist styles it), commissionText.ts (+ test). Menu tile Board (HUD_ICON.commissions = book). ui/menuPanel.ts rows got data-item, ui/ordersStrip.ts chips data-guest (no 2D behaviour change).
- Open: wanted pins in the Cooking / Brewing panels (wantedIds is ready), E / hover on the board prop (interactAssist), a board PNG icon, a real board model and .crave-star CSS (artist); not seen in a browser.

## SAFE LOAD (coder, 1 Dec; no save change)

- LocalGameAPI.open never throws for a bad save and never writes the backup. Order: the current key (or the newest older one), the backup, older keys, only then a new game. "Cannot start" = readSave refuses it OR the constructor throws.
- api.confirmStarted(): the client calls it once the game really runs (3D: the 2nd frame in three/main.ts; 2D: end of game/gameLoop.ts). Only then pendingBackup (the text the game was opened from) becomes the backup, and only then are old keys removed (safeLoad.ts cleanupOldSaves: the newest old one stays, plus the newest readable one; unreadable ones are never removed).
- Copies: `<current key>.damaged`, `.damaged2`, `.damaged3` (the first two are never reused). If the current save must be kept and cannot be copied, writeLocked = true: nothing is written over it.
- Repair (shared/src/saveRepair.ts, inside readSave, which never throws now): null list entries, unknown furniture types (riders go to the bag), unknown blocks and plants are dropped and counted (LoadResult.dropped); the original text is copied away first. A NEW retired furniture or block id must stay in the catalog data (or be converted by its migration), else it is dropped.
- Failed writes: api.onSaveTrouble(listener), once per session (a late listener still hears it). New game / import / restore change nothing when the current game cannot be kept; import and restore first try api.canStart.
- Rolled-back website (a save key or backup above SAVE_VERSION, looked up to +20): the newer save and backup are never written over or removed, no cleanup, the player is told. This only works for builds from this change on; progress made while rolled back is not merged after the next roll forward (the newer key wins).
- 3D start errors: start().catch halts the open api (api.halt: no more writes) and shows three/core/bootError.ts. It covers errors during start only, not errors thrown later in the frame loop.

## Q9-Q11 FIGHT CONTROLS: dodge roll + attack button (coder, 1 Dec; owner = the PLAN-CONTROLS-MOBS recommendations; no SAVE bump)
- Rules: shared/src/dungeon/combat.ts (+ combat.test.ts), called by step.ts. Inputs: { t: 'dodge'; dx?; dy? }, { t: 'attack'; id?; hold? }, { t: 'attack_release' }. Events: dodge { dx, dy } (unit), dodged { enemyId } (a hit inside the safe window), no_target.
- RunPlayer optional fields (old saved runs load as they are): roll { at, dx, dy } | null, dodgeReadyAt, attackHold. Helpers exported for the client: dodgeReadyProgress, canDodge, isRolling, isDodgeSafe, attackTarget, dodgeDirection.
- Dodge: exact start time (timeMs + carryMs); each tick moves DODGE_DIST_PX * overlap / DODGE_ROLL_MS in 2 px steps on the dungeon nav grid (slides along one axis at a wall); the tick skips walking and hitting while it rolls; enemy hits landing at run time t with roll.at <= t < roll.at + DODGE_SAFE_MS are 'dodged'. Rope up breaks on a dodge or attack. Exit / deeper clear roll and hold.
- Attack hold: a hold hit lands at max(attackReadyAt, tick start), so the cadence is exactly the weapon cooldown (350 ms: hits at 0, 350, 700, 1050), not rounded to 100 ms ticks. Ends on attack_release, click_point / click_dig / click_rock / click_enemy, or the target's death (kill clears it). A press during the cooldown is ignored unless held.
- Config (shared/src/config/dungeon.ts, OWNER OPEN): DODGE_ROLL_MS 250, DODGE_SAFE_MS 250, DODGE_DIST_PX 48, DODGE_COOLDOWN_MS 800, ATTACK_AUTO_REACH 56; ENEMIES windupMs slime 900, skeleton 650, bat 450, bone_king 900.
- Client: client/src/three/crypt/fightButtons3d.ts + .css (shared by crypt3d.ts and mine3d.ts: Attack 64 px + Dodge 52 px discs with a conic cooldown ring, right of centre left of the run corner stack; keys F hold, Space / Shift; pointer capture keeps a hold when the thumb slides), runFeel3d.ts rollSquash / ROLL_ANIM_S (root scale squash). A dodge while a walk press steers rolls toward the finger, else the rule chooses. 'dodged!' floats in the crypt; 'No enemy in reach.' toast (1.5 s throttle).
- Headless check: e2e/_fightbuttons.mjs <port> <outdir> (MODE=mine for the mine). Sim (bot never dodges, 100 runs): round 2 level 1 survival 100/95/65% -> 100/99/76% at 350/500/700 ms; level 8 at 700 ms 100 -> 97%; round 1 100% everywhere.

## STAIR BLOCKS (STYLE slice 7; coder, 1 Dec; no save change)
- Data: blocks.json `shape?: 'full' | 'stairs'` (BlockType.shape); oak_stairs (walnut/butter, 5) and plank_stairs (oak/butter, 4): common, inCatalog, seeds `<id>_seed`, no drops, placeIn hotel/shop/farm. BlockCell.facing? (0 north = row - 1, 1 east, 2 south, 3 west = the side it RISES toward; only on stairs; absent = 0) so old saves load as they are: no SAVE bump. Icons: block shape with own colours (icons + iconPixels uniqueness tests).
- Rules: shared/src/stairs.ts (isStairsId, stairFacing, rotateFacing, topStair, cellWalkLevel = n or n - 0.5, edgeLevel, stepOk, stairsClimbable(room, from, to), groundLevelAt (ramp n - 1 .. n along the facing), stairFacingFrom (rises away from the avatar)). nav.ts: NavGrid.stair? (facing per cell, -1 none; only set when the room has a stair, so stairless grids are unchanged), canStep compares touching EDGES (full cell = its level; stair = n facing side, n - 1 back, n - 0.5 sides) within NAV_STEP_MAX; A* never steps diagonally onto or off a stair (neighbours); lineOfSight stays on one level as before (stairs are walked cell by cell). navHeights.buildWalkGrid fills level (half levels) + stair. Guests, the cat and the door / counter / seat refusals still treat every block as a wall (unchanged), so a stair never cuts the door route.
- blocks.ts: problem 'stairs' (nothing on top of a stair: block, stair or seed); placeBlock(..., facing) keeps it on stairs only; rotateStair(state, roomId, c, r, ctx) turns the top stair clockwise (free, owner, reach). blockTap.ts: action 'turn' (stairs selected + top is a stair). GameAPI.placeBlock(c, r, id, facing?) (stairs without facing = stairFacingFrom the avatar; stairs on a stair = rotateBlock) + GameAPI.rotateBlock(c, r).
- 3D: three/blocks/stairGeo.ts (two step boxes merged with per-face groups, so the look's side/top materials with bevel + ramp shading apply; built rising north), blockLayout BlockInstance.stairs/facing, stairYaw, groundY(room, p) = groundLevelAt * BLOCK_H; blocks3d groups by look key + '|stairs' (own instanced mesh, stepped crack overlay), turns each instance by stairYaw. Character.groundY (root y); OwnAvatar3d.ground hook (main.ts: groundY(view.room, p)) eased with LEVEL_LIFT_TAU_MS, 0 while seated: the avatar now rises onto stacks and walks up stair ramps in 3D (before, it stood inside blocks).
- Tests: shared/src/stairs.test.ts (14), blockTap.test.ts, client/src/three/blocks/stairGeo.test.ts, client/src/api/blocksAPI.test.ts (facing, turn). Shots: e2e/_stairblockshot.mjs <port> <out> (puts two staircases in the tavern via api.commitBlocks and walks the avatar up), sheet docs/art-sheets/stair-blocks.png.
- Open: corner stairs, slabs/posts/rails, a stair runner that follows block stairs, the 3D place ghost still shows a cube for stairs, OTHER walkers (guests, cat) stay on level 0. OWNER OPEN: full blocks are still climbable without stairs (ST3 NAV_STEP_MAX 1); making stairs REQUIRED (NAV_STEP_MAX 0.5) would change the ST3 rule.

## REALM S1 (shared/ coder, 1 Dec; docs/PLAN-REALM-B1.md slice S1; no save change, no GameAPI change)
- shared/src/realm/ (exported from shared/src/index.ts via realm/index.ts), numbers in shared/src/config/realm.ts (REALM_*: H 25, MAX 64, START_SIZE 24, CHUNK 16, GROUND_Y 8, REACH {3,2,2}, LEDGE_PUSH 0.4, HOP_PAUSE_MS 300, ...).
- grid.ts: RealmGrid { gen, seed, w/h/d = 64/25/64 always, size/x0/z0 = the centred window, cells Uint8Array of palette indices, palette (the same array as the save's, append-only), flags }; REALM_BASE_PALETTE ['air','bedrock','t:stone','t:dirt','grass','lava'] = R_AIR..R_LAVA (0..5); realmWindow(size), newGrid, kindIndex (appends), inside, getCell (air outside the window, bedrock below y 0), setCell (window only), kindOf, isSolid / isLava / solidIdx, breakable (never y 0, bedrock, lava, air), topSolid. The plan's cellAt is getCell (nav.ts owns cellAt).
- terrain.ts: baseCell(gen, seed, x, y, z) pure per cell over the full 64 x 64 (growing the window never changes seen land); groundAt, heightMap, makeBaseChunk, rngOf, hash2, noise, nearLava, findSpawn (window middle). Gen 1: bedrock y 0, stone 1..5, dirt 6..7, grass 8, hills +0..2 outside a flat radius of 5, 6 deep lava pockets, one 9-cell surface pool 6..8 blocks from the middle. GOLDEN HASH (terrain.test.ts, FNV-1a of every cell, seed 12345) = d881360c: changing it needs gen 2.
- codec.ts: RealmTerrain { gen, seed, size, palette, chunks } (S2's RealmState adds plants, cracks, drops, spawn); newRealmTerrain, paletteIndex, encodeChunk (null = same as base = no entry), decodeChunk (throws on damage), decodeRealm, storeChunk, chunkOf, chunkKey, REALM_CHUNKS_PER_SIDE. Run format: "." same as base, A-Z a-z = index 0..51, "_" + 2 base-36 digits beyond, a decimal count for runs of 2+. A fully churned 64 x 64 realm stays under 300 KB (test).
- walk.ts (was voxel path.ts + move.ts): standable, steps, findRealmPath (nav.ts owns findPath), standOn, RealmBody, MoveOpts, bodyColumns, bodyCells, fits, levelAt, settle, standCell, moveStep(g, b, dx, dz, { ledgeStop, push, noHop }): ledge stop = a push under REALM_LEDGE_PUSH takes at most a 1-block drop; noHop = a one-block step is a wall.
- reach.ts inRealmReach(feet, cell, bonus); target.ts Face, RealmTarget, RealmTool, RealmIntent, intentOf, placeCellOf, openCellProblem (S2 place.ts builds realmPlaceProblem on it), placeable, pickTarget, stillValid, feetCell.
- /voxel.html runs on these (side reach 3 instead of 2, ledge stop and the 300 ms hop pause wired, the gen 1 land 24 x 24 in the middle of the 64 x 64 grid, bedrock colour added). client/src/voxel keeps page glue only: aim.ts (Aim class), protoPunch.ts (page-local hits and bag drops until S2's punch.ts), mesher / chunks / fx / camera (to three/realm in S3).
- Tests: shared/src/realm/{grid,terrain,codec,walk,target}.test.ts (39; testKit.ts = flat grids), client voxel.test.ts (mesher + page punch) and controls.test.ts (stick, aim, fingers).
## REALM S2 (shared/ coder, 1 Dec; docs/PLAN-REALM-B1.md slice S2; SAVE 52; GameAPI realm methods; no 3D yet = S3)
- State: shared/src/realm/state.ts RealmState = RealmTerrain + plants (host "x,y,z" -> room Plant), cracks ("x,y,z" -> { hits, hitAt }, pruned on every hit after BLOCK_HEAL_MS), drops (RealmDrop = RoomDrop + lvl), spawn (null until enterRealm: findSpawn, then saved). newRealm(seed, size), realmSeedFrom(id, name) (FNV hash, no rng), realmKey / parseRealmKey. GameState.realm is REQUIRED.
- Kinds (realm/kinds.ts): realmBlockId (grass and t:dirt -> dirt, t:stone -> stone, "<id>@n" -> id), isTerrainKind, isStairKind, placedKind (stairs "<id>@<0-3>"), realmHardness(kind, quick) (QUICK BREAK ceil(h / REALM_QUICK_DIV 2)), realmSoilHost.
- GRID = THE API'S CACHE: the rules take the decoded RealmGrid and WRITE INTO IT on success only (writeRealmCell: copies a growing palette first, re-encodes the one chunk, clears its crack); the old state's realm is never touched. LocalGameAPI re-decodes when state.realm.chunks is another object (load, import, new game); cracks / plants / drops keep the chunks object, so no re-decode.
- place.ts: RealmProblem (outside, too_high, taken, avatar, empty, unknown, reach, stairs, support, no_block, cooldown, planted, no_soil, needs_soil, too_many_plants, no_plant, unripe, nothing_happens, already_spliced, ripe), realmPlaceProblem (+ 'support': nothing solid next to the cell; the cell over a planted host is 'taken'), placeRealmBlock (ledger 'block_place', note "<kind>@realm@x,y,z"), changedChunks (own chunk + edge neighbour, for the mesher), realmReachBonus (blockReachOf - BLOCK_REACH).
- punch.ts hitRealmBlock(state, g, cell, at, lastHitAt, rng, body, { quick, ground = true }): 'cracked' (cracks) or 'broken' (blockDrops of the broken-as block, gems REALM_TERRAIN_GEMS 0 for terrain / 0 placed, ledger 'block_break' note "<kind>@realm@x,y,z"; ground = realm drops at the cell's level). pruneCracks, realmHitsNow.
- plants.ts realmPlantProblem / plantRealmSeed / spliceRealmSeed / hitRealmPlant (harvest pops on the host top, level host.y + 1). farm.ts harvestToState(state, plant, roll, at, { key, remove, pop? }) = the old hitPlant tail (one ledger entry, unlocks, xp, drops, first-splice xp), used by both; room behaviour and tests unchanged. roomDrops.ts dropLying(state, item) (rooms + realm) replaces the inline check.
- drops.ts addRealmDrops / popRealmBreakDrops / stepRealmDrops(state, body, dtMs, now, { pickup }) on roomDrops.ts placeDrops (the list part of addRoomDrops, shared) and stepDrops; x, y = (column + 0.5) * BUILD_CELL; only a body within REALM_DROP_LEVELS 2 pulls; bankExpiredDrops banks realm drops too (so update() and stepRoomDrops end their life in any place).
- Save: MIGRATIONS[51] (SAVE 52) adds newRealm(realmSeedFrom(id, name)); createNewPlayer takes NewPlayerConfig.realmSeed (LocalGameAPI.createPlayer: clock xor the name hash, NOT the rng, so seeded tests keep their rolls); saveRepair (after the migrations) resets an unreadable realm (shape, base palette, a chunk key or diff the codec refuses: decodeChunk only, no terrain generated) with the same seed, drops unknown plants / non-object drops (all counted); isGameState requires realm.
- API (shared/src/realm/api.ts, GameAPI extends RealmGameAPI): getRealm, enterRealm (null during a run), leaveRealm, realmStand (fits after settle, moved <= REALM_MOVE_SPEED * dt + REALM_STAND_SLACK, |dy| <= that + REALM_MAX_DROP), realmWalk (findRealmPath; local play puts the body at the path's end), realmPlace, realmHit (a planted host = the plant), realmPlant (plant, or splice into a plant there), realmDropsStep(dtMs). RealmResult mirrors BlockResult + changed chunks; 'reach' = 'walk' with a path to a stand cell in reach. Actions before enterRealm answer refused 'outside'. client/src/api/realmApi.ts; session fields realmGrid, realmGridChunks, realmBody, realmStandAt, inRealm; lastBlockHitAt shared with rooms. update() does not step realm drops (the client calls realmDropsStep like stepRoomDrops); it banks their life end.
- Balance: shared/src/balanceRealm.ts realmStartYield(seed) (+ balanceRealm.test.ts): the gen-1 start window (24 x 24) dug out = 4637 cells, about 55 min of punching, 0 gems (gate: <= mixedGemsPerHour('new') = 175), expected items about 1728 stone, 1054 dirt, 144 stone seeds, 88 dirt seeds = about 11,300 baseValue (no gem or gold path while nothing sells; an input for the trading plans).
- Tests: shared/src/realm/{place,punch,plants,drops,realmSave}.test.ts, shared/src/balanceRealm.test.ts, client/src/api/realmAPI.test.ts (place -> hit -> pickup -> plant -> harvest -> reload with a fixed clock and rng; walk on reach; stand refuses a teleport).
## REALM S3 (3D realm coder, 2 Dec; docs/PLAN-REALM-B1.md slice S3 + S4; no shared/ change, no SAVE change)
- Files: client/src/three/realm/ realmMesher.ts (was voxel/mesher.ts: COLUMN chunks 16 x REALM_H x 16, AO, drop lips, stairs "<id>@f" as two step boxes turned to the facing and never hiding a neighbour face, lava list, rayBlock, touchedChunks), realmChunks.ts (was voxel/chunks.ts: ONE solid material with the atlas (grey bevel + painted grass side) + one lava material, the cut-away tube = B4 fade, only chunks over the window are built, buildMs last / max), realmLooks.ts (base kinds keep the prototype colours, placed ids take blockLooks.json top / base, meshLookOf(palette)), realmCamera.ts (was voxel/camera.ts + jumpTo, toScreen: follows the avatar in y too), realmFx.ts (was voxel/fx.ts + a pool of 8 crack boxes fed from realm.cracks), realmWalker.ts (voxel/avatar.ts driving the OWN avatar's Character: free body or a path of stand cells, level hops, Jump = a hop in place), realmSync.ts (gridOf: the client's own decoded copy on a COPIED palette; syncChunks: only the chunks a result names, from the saved diff), realmPlants3d.ts (blocks/plants3d.ts plantModel, now exported), realmDrops3d.ts (realmDropsStep about every SHOP_TICK_MS, drops on their lvl, fly-in), realmHud3d.ts + realm3d.css (Action + Jump buttons, body.in-realm3d hides the room-only HUD: info, Build slot, orders, guide), realmInput3d.ts, realm3d.ts (mine3d pattern: own scene, sky, sun shadow following the avatar, up to 3 lava pool lights; active, askEnter, enter, leave, frame, press / move / release).
- Flow: the result of every GameAPI realm call is drawn: placed / broken / harvested -> getRealm + syncChunks(changed) -> the mesher rebuilds those chunks next frame; cracked -> getRealm (cracks); 'walk' -> the walker follows the path, then the action is tried once more; 'refused' -> REALM_REFUSALS toast (never on a repeat). One request at a time (a held punch skips a beat while one is out). The stick body goes to realmStand at most every 150 ms and once on stop; a tap-walk is realmWalk.
- Controls (Q84): the floating stick (core/stick3d.ts, allowed in the realm) or WASD / arrows move (shared moveStep with ledgeStop + push, noHop for REALM_HOP_PAUSE_MS after a place unless jumping); Jump button / Space; the HOTBAR tool acts (none = fist, a block = place on the tapped FACE, a seed = plant on the tapped block top, or splice into a plant there): a press in reach acts at once, holding repeats at REPEAT_MS (BLOCK_HIT_COOLDOWN_MS + 10), sliding re-aims (12 px), a placing finger draws a line (one per new cell, 130 ms); the Action button / E / F acts on the ONE target in front (shared pickTarget; a seed = the open block top ahead), holding repeats; a tap on a standable top walks (Tap / Both), a tap out of reach asks the API (it walks closer, then acts; Joystick only: a red "too far"). A lava face places INTO the lava cell. The GHOST (blocks/ghost3d.ts, realm size): the block's colour and shape (stairs turned by shared stairFacingFrom), red + REFUSAL_TAGS tag for realmPlaceProblem / realmPlantProblem, dim when only out of reach; PC: under the mouse, touch: the target in front. The fist target is the yellow frame.
- Wiring (client/src/three/main.ts): places.registerRun('realm', { here, leave }) (places3d: an away place: its card says Here, any other card leaves it first and re-opens even the room you came from); runOn() includes the realm; the frame hook; stick allowed in the realm, its Both-tap walks in the realm; inventory3d anywhere(): every block and seed is usable in the realm, selectMaterial goes to the realm while it is on (realmRef: the realm is set up after the bag); Settings > Controls 'Quick break' (prefs.quickBreak -> realmHit(cell, true)). travelPanel Place 'realm' (card "My realm" on top, worldArt 'realm' picture); 2D placeLife ignores 'realm'. B5 voices: audio3d.block('cracked' with progress / 'broken' / 'placed' / 'walk') by the kind's block id. Music: the farm's for now.
- Measured headless (Chromium swiftshader, ?stats, e2e/_realmshot.mjs): draw calls 14-22 in the realm (start land 24 x 24 = 4 column chunks + lava + avatar + fx; limit 150); chunk rebuild 0.6-2 ms warm (median 0.9 ms phone run, 2.7 ms desk run, one 7.9 ms outlier), the first cold builds on entry up to 14-20 ms (JIT warm-up; budget 8 ms per rebuild during play holds).
- e2e/_realmshot.mjs <port> <outdir>: Worlds -> My realm, punch grass until a drop pops (BLOCK_DROPS: a break drops dirt by chance) and flies in, place dirt on a SIDE face (a hole wall: only its upper part shows), plant turnip_seed (a test grant), W walks (desk), the Action button / E, chunk rebuild rounds, reload -> the realm keeps every change, Worlds -> Tavern. Both 360 x 780 and 1280 x 800 pass. __ph3d.realm.e2e: grid, realm, feet, cell, kindAt, screenOf(x, y, z, n, up), pick, tool, drops, picked, rebuildAll.
- Left in client/src/voxel (the /voxel.html prototype page, delete after B3): main.ts (page glue, now importing three/realm), aim.ts, avatar.ts, controls.ts (+ test), fingers.ts, hud.ts, touchUi.ts, protoPunch.ts, voxel.css, voxel.test.ts (page punch only; the mesher tests moved to three/realm/realmMesher.test.ts).
- Not built: B2-B7 (true jump: DONE in W-B3 below; climb 2, toy shapes, the tavern door), stick e2e on touch (Playwright has no thumb drag here), realm music of its own, a realm entry from a door. Shared rule wishes (reported, not changed): a stand cell from the API after realmWalk to correct drift; 'walk' answers for a seed on a side face.

## REALM JUMP W-B3 (coder 2 Dec; DC11 = RESEARCH-DEEP-CUBIC-CASTLES G1 + G3 + G4, owner Q52; no SAVE change)
- Rule: shared/src/realm/jump.ts (+ jump.test.ts, 14 tests incl. a fast-check window property). RealmMotion { x, z, h (feet height, float), vy, grounded, base, fromJump, offMs, bufMs, placed }; motionOf(body), bodyOfMotion(m) (level = floor(h): the API / reach body), motionIdle, fitsAtHeight (2 cells tall: 3 rows between whole heights), stepMotion(g, m, dx, dz, dtMs, jump, moveOpts) in ticks of <= 16 ms, airPlaceTarget(g, m), hopPauseOn(sinceMs, placedStill).
- Feel (config/realm.ts, PROPOSAL numbers): REALM_JUMP_APEX 1.3 (exact: trapezoid integration), REALM_GRAVITY 30 (take-off sqrt(2 g apex) = 8.8 b/s, ~0.3 s up, ~0.6 s airtime, ~2.4 blocks of travel at full stick: a 2-wide gap clears, a 2-high wall never), REALM_FALL_MAX 20, REALM_COYOTE_MS 100, REALM_JUMP_BUFFER_MS 120, REALM_HOP_PAUSE_MS 300 -> 120 and only after a place made standing still (G3).
- Grounded = moveStep unchanged (auto hop, ledge stop, REALM_MAX_DROP); walking off a ledge now FALLS with gravity (coyote starts), and the air keeps the walk-off limits for that fall. After a real jump the body may come down anywhere (no fall damage). The air never takes the middle column out of the window, never comes down into lava or pond water, slides per axis, bumps its head.
- AIRBORNE BUILD (G4, the tower move): in the air with a block tool and the stick idle the target is the cell under the feet once the feet are fully above it (h >= level + 1: ~0.28 s window per jump), one place per jump, placeable() keeps 'support'. The client arms an Action press in the air and fires it when the cell clears; before the place realm3d sends realmStand(walker.body) (level floor(h)), so the unchanged API realmPlace passes its 'avatar' and reach rules (client/src/api not touched).
- Client: realmInput3d.ts runs stepMotion while the stick is pushed, a Jump is pending or the body is airborne; walker.setAir(h) draws the real height (no eased hop in the air); the old cosmetic hop (RealmWalker.jump/jumping) is gone. No tap-walk from the air. HUD buttons unchanged (realmHud3d.ts belongs to the UI worker): jump() on press is the whole hook.

## TAVERN CLAW (shared/ coder 1 Dec; F1, PLAN-FUN-MINIGAMES 1 + RESEARCH-FUN-MINIGAMES, owner Q49-50 + 60-63; SAVE 51)
- Rules: shared/src/claw.ts (+ claw.test.ts), numbers shared/src/config/claw.ts (all lengths in case CELLS), prizes shared/data/clawPrizes.json (id, rank, kind
  surface / floor / wall) and their furniture in shared/data/furniture/claw.json (with the cabinet). The JSON was generated once by a throwaway script: edit by hand.
- State: TavernState.claw = { tokens, freeDay, freeUsed, pile: { day, special, prizes: [{ slot, id, x, z, misses }] } | null }. ensurePile lays out today's pile
  (seededRng(clawPileSeed(day, player.id)); layoutPile = the only rng); clawGrab(pile, aim) is the pure outcome (grab / chute / nudge / empty); playClaw pays a free
  try first, then a token, and gives the prize with applyChange (reason 'claw'). addClawTokens (cap 20) is called by commissions.ts handIn, renown.ts claimRank and
  tavernNight.ts (closeNight: only when night.served > 0; NightCard.tokens shows it). Day guard like commissions (a later day already seen counts).
- API: GameAPI.getClaw(tz) (lays out and saves the pile) and playClaw(aim, tz) -> outcome, prize, paidWith, gains, view.
- Client: client/src/three/tavern/claw3d.ts (+ claw3d.css, clawText.ts + test): own small WebGL view of the case (prize = its furniture model shrunk, grip ring
  in the rank colour, brighter after the +0.05 help), claw with prongs, landing shadow and guide line. Aim: '1 Sideways' / '2 Depth' slider (releasing the
  sideways slider switches to depth), one drag on the view, or arrows (Shift = fine); DROP button / Space / Enter; a tap or Space during the motion skips it.
  Motion: down 750, close 320 (a nudge slides the prize), up 700, carry 650 + drop 450 when won, open 250 ms. Sound audio3d.claw(phase) + audio3d.find(rank);
  popups.show(gains) gives the find moment. tavernLife3d: a tap on a type with `claw` walks near and opens it; openClaw() for e2e. Cabinet model models/claw.ts;
  prizes use the art.boxes fallback model.
- Look check: e2e/_clawshot.mjs <port> <outdir> (PW_CHROMIUM = /opt/pw-browsers/chromium_headless_shell-1243/... in the cloud box).
- Not built: guests playing the claw for show (cosmetic); a Book tab of its own ('Claw prizes' are in the Furniture tab with source 'Tavern claw'); prizes are
  bound (noDrop) until owner Q60.
## CHAT FILTER O3 (shared/ safety coder, 1 Dec; PLAN-ONLINE 4 chat line, CLAUDE.md 13; no SAVE change)
- shared/src/net/chatFilter.ts (+ test), data shared/data/chatBlock.json, numbers shared/src/config/chat.ts (CHAT_TEXT_MAX 120, CHAT_PHONE_DIGITS 9, CHAT_SPACED_RUN_MAX 8). Pure, exported from @pixel-hotel/shared.
- sanitizeText(v, max): NFC, control chars -> space, format chars (zero-width, bidi, soft hyphen, BOM), private-use, filler and stray/stacked combining marks (zalgo) dropped, spaces joined, trim; refuses type / empty / too_long (code points) / link (http, www., name.tld for a short TLD list, "dot com" forms) / contact (e-mail, '@handle' at a word start, 9+ digits in one run). A lone '@' and plain numbers pass.
- filterChat(v, { max }) = sanitize + block list -> { ok, text, reason }. reason 'blocked': text = the line with each bad word masked ('*' per character); other refusals give text ''. Per word: look-alikes (Cyrillic, Greek, full-width, accents via NFKD) and leetspeak (0 1 3 4 5 7 8 9 @ $ ! | only in a word that has a letter: "455 gold" stays a number) -> a-z, other marks dropped ("f.u.c.k"). Letter RUNS: a run matches a term run of n when it has n letters or n + 2 or more ("fuuuck" caught, Dutch "aas" and English "lull" are not "ass" / "lul"). `exact` = the whole word, `contains` = inside a word unless an `allow` piece covers it (Scunthorpe, grape, drape, therap..., scrape, trapez, parapet, rapeseed, rapen, retardant, knikker). Runs of 1-2 letter words are joined ("f u c k", "fu ck", "k y s"). `phrases` match on the joined words from a word start to a word end ("kill yourself" yes, "skill yourself" and "kanker opa" no).
- publicNameAllowed(v, max): names and titles are refused, never masked. Server: cleanTitle (rooms.ts) refuses a title that fails it (bad_title); roomView.ts viewName shows FALLBACK_NAME 'Traveller' for a saved display name that fails it (the board's owner_name comes from the view). Usernames (login only, never shown) are not filtered.
- Tests: 102-line benign corpus (English + Dutch game talk, Scunthorpe words, numbers, one-letter-off words) must pass unchanged; every block-list term is checked in 18 hiding styles (case, stretch, dots, dashes, zero-width, soft hyphen, Cyrillic, accents, full-width, leet, spaced) and must be caught. Known gaps (filters are bypassable; reports, mutes and rate limits stay the defence): '*' inside a word ("f*ck"), 1 read as l ("ki11"), splits that are not 1-2 letter pieces ("bigd ick"), Latin "cum laude".
- Not wired yet: the chat line itself (ON-11, no chat server yet) should call filterChat and send the masked text or drop it.
## MINE CAVES slice 1 (shared/ coder 1 Dec; docs/PLAN-MINE-CAVES.md slice 1; rules only, off, no save / API / client change)
- Switch: config/mine.ts MINE_CAVES_ENABLED = false (the plan's MINE_CAVES: renamed because mineCaves.ts already exports MINE_CAVES, the cave TYPE list, from the package). bank.ts startMine picks newCaveRun only when it is true (slice 3).
- mineGen.ts: generator helpers take a GenGeom (cols, rows, band cMin..cMax / rMin..rMax, pocketsMin/Max, farDist, sizeScale); DIG_GEOM = the old 48 x 64 values, so generateDigMine is unchanged (golden seed test still passes). Exported: rollChambers, growCaves, regions, boundsOf, wigglePath, rollCaves, distanceField, pickWeighted, inBand, NEIGH(8). dungeon/index.ts re-exports mineGen by name (boundsOf clashes with room.ts).
- caveGen.ts generateCaveFloor(seed, depth) -> CavePlan (DigPlan + tunnels, nodes, ladder): CAVE_GEOM 40 x 40, 3-5 caves (chambers x CAVE_SIZE_SCALE 1.5; floor ~270-310 cells), bedrock rim, open 2-wide tunnels, nodes on floor (map.blocks 'wall', DigState.kinds = kind): depth 1 CAVE_FIRST_ORE copper/coal within radius 4 (else the radius-4 diamond is opened), ore by veinWeights, cave blockMix extras, rocks by nodeWeights (mineBlocks.json "node" on stone/dirt/clay), 0..DIG_RARE_MAX rares outside the entry cave; 30% clumps; never within 2 of the spawn or on a tunnel; free floor stays one piece (checked per node). Ladder = a random rock (filler, not hard) with a free side at walking distance >= 0.5 of the farthest floor cell (fallback: a new stone on the farthest cell that can hold one); map.exit = it. Mobs per cave type, cave-ins from depth 2. Rng salt 2000 + depth.
- DigState optional cave, ladder, broken, mobs; DungeonMap.cave; event ladder_found. mineStep: every DIG_COLS use is now r.map.cols (digCellCenter(cell, cols = DIG_COLS), blast also checks rows); a swing on a cave floor counts broken and fires ladder_found on the ladder; Blaster breaking the ladder fires it too. ladderHintOn(r) / runLadderHint(r) (PortalHint shape: showArrow = hint on, near over the whole floor while on, pity = pity time out; old dig run -> runPortalHint). run.ts newCaveRun(o & { depth? }); step.ts deeper() = r.dig.cave ? generateCaveFloor : generateDigMine.
- caveSim.ts simulateMine / mineSimBaseline: seeded greedy bot on the real step() (detour = max dig cost to an ore block, else the exit/ladder; endless bag; enemies and cave-ins removed). Print: npx tsx tools/simulate-mine-caves.ts [seeds] [minutes]. Tests: caveGen.test.ts (10), mineStep.test.ts cave block (7), caveSim.test.ts (2).
- BASELINE (8 seeds x 60 min, bare pickaxe unless said; numbers NOT changed in this slice). drops = gem piles from ore, gems = their gems:

| config | mode | ore/h | drops/h | gems/h | rocks/h | xp/h | depths/h |
|---|---|---|---|---|---|---|---|
| detour 16 | old dig | 1555 | 716 | 3860 | 561 | 2108 | 59 |
| detour 16 | caves | 1286 | 658 | 3699 | 209 | 2582 | 113 |
| detour 40 | old dig | 1745 | 783 | 4392 | 1054 | 2101 | 20 |
| detour 40 | caves | 1423 | 714 | 4120 | 166 | 2743 | 79 |
| steel, detour 16 | old dig | 2034 | 940 | 5064 | 729 | 2763 | 78 |
| steel, detour 16 | caves | 1569 | 804 | 4521 | 255 | 3167 | 139 |

- Reading: caves pay about 17-18% LESS ore per focused hour than the old dig mine (23% with the steel pickaxe; outside the +-15% gate of slice 3), gem piles -8%, far fewer rocks, xp +22-30% (more ladders = more mine_exit xp). Slice 3: raise CAVE_ORE_SHARE / CAVE_NODE_FILL a little (not hits), then pin the gate in balance.test. The bot is an upper bound (no fights, endless bag, perfect knowledge).

## DETERMINISTIC TESTS (1 Dec 2026, docs/REVIEW-CODE-HEALTH.md section 4)
- No wall-clock asserts in npm test. Speed lives in `*.bench.ts` plain tsx scripts (vitest 5 has no bench API here; `npm run bench`: tools/layout.bench.ts, tools/nav.bench.ts). layout.test.ts asserts a WORK budget instead: `generateFloor(seed, n, round, stats?)` fills an optional `LayoutStats` (attempts, placeRetries, legacy, fallback); over 300 seeds zero legacy/partial fallbacks, worst 200 attempts and 2600 placement retries (measured 141 / 2038).
- Glowcap spore: own stream `sporeRoll(run.seed, chest.id)` in shared/src/dungeon/spore.ts (pure hash, same pattern as drops.ts), 5% kept (GLOWCAP_SPORE_CHANCE). step.ts uses it in the one chest line, so other rng use no longer reshuffles it. food.test.ts: golden count (103 of 2000 seeds, change it only with the hash), threshold test, rng-independence test, a 500-draw band.
- Fuzz: shared/src/fuzz.ts `FUZZ_SEED` 20261201 and `fuzzParams(runs)` (numRuns, env `FUZZ_RUNS` overrides). vitest.setup.ts calls `fc.configureGlobal({ seed })` so EVERY fc.assert is seeded. safeLoad fuzz moved to client/src/api/safeLoad.slow.test.ts (table: every depth 1-2 key x 5 junk values, then seeded fast-check 60 runs); saveRepair fuzz 60 runs with a 60 s timeout.
- vitest.config.ts has two projects: `fast` (all *.test.ts except slow) and `slow` (*.slow.test.ts, maxWorkers 2, 120 s timeout, sequence.groupOrder 1 as vitest requires). `npm test` runs both, `npm run test:fast` only the first.

## TRADE WINDOW (trade coder, 1 Dec; PLAN-BUILD-ORDER 2.20, docs/PLAN-TRADE.md; no SAVE change, no GameAPI change)
- Rules: shared/src/trade.ts (pure, exported from the index), numbers shared/src/config/trade.ts (TRADE_ENABLED false = no REAL trades until the server owns items; slots 12, countdown 3 s, relock 2 s after an edit, request 30 s, idle 5 min, new account 3 days, 20 trades a day, legendary off, gap warning 3x and 50 gems).
- State machine: requestTrade -> tradeStep(session, action, at) with actions accept_request / decline / cancel / set_offer (the WHOLE offer, normalized) / lock / unlock / accept; tickTrade(at) ends requests and idle windows and turns countdown into confirm. Phases request, open, countdown, confirm, done, cancelled. Any set_offer that changes something unlocks both, clears accepts and the countdown and stores lastEdit (added/removed); version counts every change.
- Lines: material stack, clothing SPARES, one furniture piece by uid (bag only). No gems or gold line in v1 (owner).
- Guard rails: validateOffer (not_owned, untradeable = noDrop, unknown_item, rank_blocked = legendary), canReceive (bag slots for new material kinds), tradeGate (new_account, daily_cap from the ledger's 'trade' entries of the UTC day), valueGap (gift / big), lookalikeSwaps (same name or same icon, different id: refused after the first lock; real case: root_ale_reserve vs root_ale share the icon).
- Swap: applyTrade(a, b, session, at) -> { a, b } | null: only in phase done with both locked + accepted, re-validates both, ONE applyChange per side, new LedgerReason 'trade' (also a NO_FIND reason: no Book find, no xp). Received furniture gets a new uid. trade.test.ts has the conservation test (items across both players before = after).
- 3D: client/src/three/game/trade3d.ts + trade3d.css (two columns, Lock/Unlock, Accept with the countdown, Cancel, bag grid, rarity names, item card on a name tap) and tradePartner.ts (pure, tested: the local test partner mirrors your offer by value from its stock, status and warning lines). DEBUG ONLY: three.html?tradetest adds the Menu tile "Trade (test)" (HUD_ICON.trade = coins, PanelName 'trade'). The bag is only READ; nothing changes hands. Screens checked at 360x780 and 1280x800.
## MINE CAVES slice 2 (3D coder 1 Dec; docs/PLAN-MINE-CAVES.md slice 2; client only, reachable only through the Debug toggle; flag stays off)
- Toggle: Menu -> Settings -> Debug -> "Start cave mine" (api/caveDebug.ts, localStorage pb_debug_cave_mine, device only). dungeonApi.mineStart swaps the new visit's run for newCaveRun when it is on (the only API change; no shared/ change). The mine entry text turns into the cave text while it is on.
- mineLayout.ts (pure, tested in mine3d.test.ts): isCaveRun, rimCells (seen bedrock touching a non-bedrock cell, 8 neighbours), nodeCells, caveFloorCells, nodeCounts, nodeLook (hashed yaw, scale 0.9-1.1, height 0.45-0.6), rimChunkOf (8 x 8), ladderOpen, RIM_H 0.3.
- caveNodes.ts (new): one vertex-coloured geometry per node kind (jittered flat-foot rock; ore = rock + octahedron studs in the look's detail colour; crystal / diamond = 4 tapered prisms, emissive), rim boxes merged per chunk with room/mergeStatic.ts mergeInto (one texture: sides left half, ink tops right half), the ladder (dark hole plane, stone frame, wooden rails and rungs, warm light that is always in the scene at intensity 0: no recompile), the warm additive floor pool.
- mineMap3d.ts cave mode (run.dig.cave): floor on every non-bedrock cell, nodes as one InstancedMesh per kind (punch squash, crack stages scaled to the rock, glints at rock height), the ladder pops in over 0.45 s on ladder_found (revealLadder), the ladder rock glints while runLadderHint().showArrow, pool follows the avatar, portal hidden. Old dig runs draw as before. mine3d.ts: runLadderHint replaces runPortalHint (same shape; old runs fall back), zoom 1.0 in caves (ratio change between visit kinds), ladder_found toast + shake, B5 block voices via the new Mine3dHooks.block hook (cave runs only; blockVoice.ts MATERIAL gets the mine kinds: ore = metal, crystal / diamond = glass, coal / bedrock = stone). HUD arrow title says "ladder".
- Measured (swiftshader, cave visit): 17-18 draw calls at the start, 24-32 with the ladder and an avatar close to rocks (renderer.info, whole frame): well under 66. Shots: docs/art-sheets/mine-caves.png, e2e/_minecaves.mjs. Not seen: crystal / diamond nodes and the rare glint (none in the seeds shot), a real finger dig on a phone.

## MINE CAVES slice 3 (coder 2 Dec; docs/PLAN-MINE-CAVES.md slice 3: SWITCH ON + FIRST VISIT + BALANCE; no SAVE change)
- ON: config/mine.ts MINE_CAVES_ENABLED = true, bank.ts startMine -> newCaveRun (false = the old dig mine again). The Debug toggle "Start cave mine" is hidden while the flag is on (dungeonApi skips its swap); the 3D entry text is the cave text.
- XP: xp.json "rocks": { every 5, xp 1 }, xpFor({ t: 'rocks', count }) = floor(count / 5). mineStep.ts swing: on a cave floor each plain rock node (filler: stone, dirt, clay; the ladder rock too) adds to DigState.rocksXp (optional, carries over, reset by the payout). The ladder counts as the mine exit (step.ts choose_exit -> mine_exit 5, unchanged).
- RETIRE: bank.ts isOldDigRun(run) (place mine, dig set, no cave flag, active or exit_choice) + retireDigRun(state, at) -> { state, retired }: step.ts leaveNow(run) (drops swept, bag banked, status left; no half-ore rule) + finishRun (ledger mine_bank, xp kept, potions back), run null. DIG_RUN_RETIRED_NOTICE "Your mine visit was ended; everything you carried is kept." LocalGameAPI.open -> finish() -> api.retireOldDigRun() before the first save, so no Resume screen; the notice joins the open notice (3D main.ts toasts it). Tests: shared/src/dungeon/retireDigRun.test.ts (a JSON-saved dig run with bag + floor drops), client/src/api/dungeonAPI.test.ts (open), mineStep.test.ts (rocks xp + ladder exit xp), xp.test.ts.
- BALANCE: CAVE_ORE_SHARE 0.15 -> 0.27, CAVE_ORE_SHARE_MAX 0.35 -> 0.47 (per depth +0.02 kept); CAVE_NODE_FILL and all hits unchanged. Gate CAVE_ORE_BAND 0.15: balance.test 'MINE CAVES' runs caveSim.caveVsDig (CAVE_GATE_SEEDS 3 x CAVE_GATE_MS 20 min, bare pickaxe, detour 16) and checks ore AND ore-gem drops within +-15%, no stalls; npm run simulate prints the cave line (x1.03 ore, x1.09 drops, x1.29 xp). balance.ts mine label 'Mine (cave floors)', its gem lines unchanged (same ore = same wallet share). balanceXp XP_ASSUME exits 5/6 -> 7/8, new rocks 10/12 per focused hour (mine mixed xp 31 / 40 at level 12 / 20; biggest xp source stays farm 32%).
- Measured (npx tsx tools/simulate-mine-caves.ts 8 60, after the change):

| config | old dig ore/h | cave ore/h | ratio | drops dig / cave | xp dig / cave | depths dig / cave |
|---|---|---|---|---|---|---|
| bare, detour 16 | 1555 | 1551 | 1.00 | 716 / 769 | 2108 / 2697 | 59 / 92 |
| bare, detour 40 | 1745 | 1645 | 0.94 | 783 / 789 | 2101 / 2779 | 20 / 65 |
| steel, detour 16 | 2034 | 1978 | 0.97 | 940 / 975 | 2763 / 3419 | 78 / 115 |

- Gem VALUE per hour of ore drops is +3..+12% (more ore nodes at the deep depths carry rarer gem ranks); within the band, watch it with the tester.
- Headless check: node e2e/_minecaves_on.mjs <port> <outdir> (PW_CHROME=/usr/bin/google-chrome): the live mine opens as a 40 x 40 cave run, 16 draw calls, 0 console errors.
- Guide: the mine step text ("go mining: ore becomes bars") never named the old dig, unchanged. Next: slice 4 (lift, SAVE bump, Player.mineDeepest).

## MINE CAVES slice 4 LIFT (coder 2 Dec; docs/PLAN-MINE-CAVES.md slice 4; SAVE 53)
- SAVE 53: Player.mineDeepest (required number; new game 1). MIGRATIONS[52] backfills 4 when mineVisits >= 10, else 1 (a save that already has it keeps it). Test shared/src/dungeon/mineLift.test.ts.
- Rules (bank.ts): liftDepths(p) = config MINE_LIFT_DEPTHS [1, 4, 7] filtered to 1 + those <= mineDeepest (only 1 while MINE_CAVES_ENABLED is off); noteMineDepth(state, depth) raises mineDeepest (cap DIG_DEPTH_MAX, same state when no change); startMine(state, seed, depth = 1) refuses a depth not in liftDepths, starts newCaveRun at that depth; free, mineVisits +1 as before. finishRun (place mine) notes run.floor (also after death); dungeonApi.applyRun notes it at once on a 'stairs' event of a mine run.
- API: GameAPI.mineStart(depth?) (default 1). 3D: mine3d askEnter adds three/mine/mineLift3d.ts liftPicker under the entry question ("Deepest: N", a "Start at depth 1 / 4 / 7" button per open depth, 44 px, the chosen one outlined; no buttons while only 1 is open); HUD line "Mine depth N · Deepest: M" (mineHud3d.deepest, set from getPlayer on enter).
- Headless check: node e2e/_minelift.mjs <port> <outdir> (PW_CHROME=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome): fresh = Deepest 1, no buttons; mineDeepest 8 = 3 buttons, depth 7 starts a cave run at floor 7, HUD "Mine depth 7 · Deepest: 8", 0 console errors.
- The server must be redeployed for SAVE 53 (cloud saves of a newer version are refused as too new).

## WELCOME BACK + TOAST LANE (coder 2 Dec; PLAN-BUILD-ORDER 2.4, EE1, EUI8; no SAVE change)
- shared/src/awaySummary.ts (+ test, config/away.ts: AWAY_MIN_GAP_MS 2 h, AWAY_MAX_LINES 6, AWAY_CARD_ENABLED): awaySummary(state, lastSeenMs, now, tzOffsetMin) -> { show, gapMs, lines[{kind, go, count, text}] }. Lines (in order): brews and dishes that became ready in the gap, plants ripe, trees regrown (readyAt / felledAt + TREE_REGROW_MS inside (lastSeen, now]), fresh commission board (new day, board open), this week's craving (new week, rank 2), claw free tries back (new day, used before), drops that returned to the bag (ledger pickup 'expired' in the gap). Warm words, no loss text, nothing paid, nothing expires. No last-seen (0), a gap under 2 h or a clock that went back = no card.
- GameAPI.getAwaySummary(lastSeenMs, tzOffsetMin) (read only; LocalGameAPI -> tavernApi). The last-seen time is device state: 3D page storage key lastSeenAt (stamped on load, every 60 s while visible, on hide and pagehide). Card: three/game/welcomeBack3d.ts (+ .css), wired in main.ts; on load and when a hidden tab becomes visible again; a line is a button only where cheap (commissions opens the board); Settings > Controls "Welcome back card" on / off (key welcomeBackOff).
- TOAST LANE: ui/toast.ts puts class toast-lane and --toast-lane-h (toast height + 8) on its parent while a toast shows (hidden = removed; ResizeObserver keeps it right); three/core/toastLane3d.css (phone, a panel open) sets --toast-lane, and the three panel max-height rules in core/hud3d.css subtract it, the bag sheet lifts by it: panels end above the toast, nothing is covered. A toast with an action (rank-up Collect) gets class toast-chip: one line, <= 48 px with its 44 px button. Drawers added later should subtract --toast-lane the same way.

## CONTROLS BY PLACE (trial, coder 2 Dec; owner Q84, REVIEW-WHOLE-GAME C1)
- A TRIAL so the owner can play both. Settings > Controls row 'Controls: By place (trial) / Same everywhere' (prefs.controls, null = Same everywhere = the old behaviour) or the link flag `?controls=place` (or `=same`), which wins over the setting. core/moveMode.ts: controlsStyle(stored, flag), placeMode(place 'room'|'run', style, chosen) (By place: room Tap, run Joystick; Same: room = the Move with choice, run Tap), runStickOn(style), stickScreenPoint, STICK_STEER_REACH 140 (tests in moveMode.test.ts).
- By place, rooms (tavern, hotel, farm, lakeside, cellar): no stick, tap and hold walk as in Tap mode (WASD still moves on a PC). Runs (crypt, mine): the floating stick (left thumb, same zone rules) + the Attack disc (64 px, right thumb) and Dodge; main.ts feeds stick.vec every frame to run.stick(v) (crypt3d.ts / mine3d.ts), which steers toward a screen point 140 px from the avatar (the run's own steer, click_point); letting go sends a click_point on the avatar (stop); the roll goes along the stick. Tapping enemies, chests and blocks still works.
- Mine action: with no live enemy within ATTACK_AUTO_REACH the Attack disc DIGS the block ahead (mineReach.ts aheadDig: along the stick's last ground direction, else the best of the 4 sides; hold keeps digging that block); with an enemy in reach it attacks. Not done: the realm, a mine-specific action icon, the guide text still says 'Tap or use the stick to walk'.
- Look: node e2e/_controlsplace.mjs <port> <outdir> (tavern + crypt at 360x780 and 780x360 with ?controls=place).

## START BEHIND YOUR BAR (trial) (designer-coder 2 Dec; owner Q85, OWNER-DECISIONS part K, REVIEW-WHOLE-GAME C2; no SAVE bump, no GameAPI change)
- WHAT: a second new-game start NEXT TO today's, so the owner can compare. Flag: `three.html?start=bar` (read when the new game is made), or Menu -> Settings -> Debug -> "New game start: Classic / Behind your bar (trial)" (device key START_NEXT_KEY; applies to the NEXT new game). Debug -> "Replay the first evening" runs the chip, the card and the note again on the current save. Without the flag nothing changes (createNewPlayer() is byte-for-byte today's start; test).
- RULE CHANGE (small, pure, tested: shared/src/startBar.ts + startBar.test.ts, numbers config/startBar.ts, texts shared/data/startBar.json): NewPlayerChoice / NewPlayerConfig got an optional `start: 'bar'`; createNewPlayer ends with barStart(state) for it. barStart only edits the START STATE of the tavern: the bar keeps its first BAR_START_PIECES 3 pieces (register + the one tap stand, 7 root ale loaded as always), the dining table keeps 3 bar stools instead of 4 chairs, the two bar stools at the bar are gone (nothing goes to the bag: a poor start), 13 main-floor cells are painted 'soil' (worn boards; mend them for free with Room > Paint cells; never in the annex or under a piece), tavern.nextGuestInMs = BAR_START_FIRST_GUEST_MS 1.5 s (today 8 s). Barrel, stove and hatch stay, so brewing, cooking and the guide steps work as always. Player, bag, ledger, menu, other rooms: identical. A valid save of the current version (readSave test).
- NOT IN THE SAVE: the first evening is a counter on the device (START_TRIAL_KEY, FirstEvening { stage evening | card | land | done, served, paid, gems, perfect }; eveningEvent / eveningNext / eveningLine / parse / serialize). A save without that key is simply not a trial save. Known gap: importing another save on the same device keeps the key (use Debug replay or a new game).
- GUIDE VARIANT: barStartGuide() = guide v2 with the steps of startBar.json guideSkip (walk) already resolved, written to GUIDE_V2_KEY before the guide is set up (game/startBar3d.ts beginBarStart). So the forced phase is over, the current step is `pour` with its thirsty-traveller bonus and the highlight sits on the tap stand from second 0. guideV2.json itself is untouched (the variant is "which steps start resolved").
- CLIENT (client/src/three/game/startBar3d.ts + .css; wiring in main.ts and core/boot.ts): boot passes the variant to createPlayer and, for a fresh bar start, puts the avatar on the staff spot behind the tap stand's bar piece (behindPoint + the existing GameAPI stopWalk; facing the room). First view: the camera sits between the avatar and the table until the first walk (main.ts firstFocus), so the first guest is on screen on a phone. The table on its start spot is drawn crooked (RoomView3d.tilt: a look only, yaw 0.16 + roll 0.04; moving it rebuilds the model straight).
- THE FIRST EVENING: no scripted spawns; guests come by the normal tavern rules (3 seats, so one to three at a time). The script only LISTENS (api.onTavern served / poured perfect / collected) and shows: a chip right of the pinned guide button (under it from 681 px) with a line per guest served ("A thirsty traveller! Pour the first ale" ... "One more guest and the evening is done") and "n of 4"; after FIRST_EVENING_GUESTS 4 guests have PAID and the hands are free (no pour waiting, empty tray, no panel) the card "Your first night" (guests served, gems earned, perfect pours; button "Lock up"; no reward, no extra money); closing it brings daylight (stage.setNight(false)) and the note "A note under the door": "The land behind the tavern is yours. Grow the turnips for your next brew there." + "For now the path leads to your farm plot. Later it opens onto your own realm." Buttons: "See my land" opens the Worlds panel (the farm card), "Later" leaves a toast. WHEN B1 S3 EXISTS: openLand in main.ts is the one line to point at the realm (and the `later` text goes).
- MEASURED (headless Chromium swiftshader, 360 x 780, a bot that taps the order chip, holds 1 s, taps the chip; seconds after "Open my tavern"): game on screen 2.8, first guest in the room 7.7, pour ready 13.0, FIRST POUR 16.3, first drink served 19.5, guests 2-4 served at 59 / 97 / 106, card at 131, land note at 136. Today's start with the same bot: first pour 24.5, first serve 27.3. The evening's length is set by the normal arrival rate (about 40 s a group at this appeal); a quieter or busier evening = FIRST_EVENING_GUESTS.
- OWNER TO JUDGE: is 3 bar pieces / 3 stools / worn floor shabby enough (the soil patches are subtle in the night look); should the stove and the barrel start in the bag ("a stove could stand here") instead of standing; 4 guests or 5; should the evening quicken its guests (needs a rule: an arrival multiplier like the tavern night's).

## PARTICLE KIT (3D feel coder, 2 Dec; RESEARCH-DEEP-ART AF2 + AF3 + AF4 + AF5; client only, no SAVE / GameAPI change)
- client/src/three/core/particles3d.ts: ONE instanced mesh of additive cubes (`Particles3d`, name 'particles3d', renderOrder 8), fixed pool PARTICLE_CAP 200 (pure `ParticlePool`, typed arrays, swap-remove, no allocation per spawn; test particles3d.test.ts). One draw call while anything lives, zero when idle (measured: 4 on/off pairs, always exactly +1; scene was 255-290 calls). No lights. Presets in PRESETS: steam, dust, drip, foam (`burst(name, x, y, z, n?, tint?)`, `one(preset, ...)`).
- EFFECTS SETTING: Settings > Effects row 'Effects: Full / Light' (device pref key ph3d:effects). Default Full on PC, Light on a touch phone or prefers-reduced-motion (defaultEffects). Light = 0.4 x particles per burst / emitter rate and a live cap of 80.
- AF3 steam: TavernFx3d.findSteam: a stove that cooks or holds a ready batch (ready puffs more) and a serving hatch holding plates; rate carried per uid (setMachines runs more than once a second, a reset starved the emitter). AF4: BarLooks3d draws a cream foam cap on each tap's amber tube level; while the pour press is down TavernFx3d.pourAt (state from pour3d.state) drips amber particles in the drink's colour and foam over half full. AF5: a block placed in play (blockPlay3d) settles (BlockLayer3d.settle, settleOffset: 0.12 drop, one small bounce, 220 ms) with a dust puff; a piece placed from the bag in build mode (build3d `placed` hook) gets the dust puff only (its model is merged into the static batch, so it cannot bounce without un-merging). NO camera move anywhere (owner 94-96: never shake in the tavern).
- e2e hook: window.__ph3d.particles (with ?e2e).

## 3D CLOUD SAVE O2 (3D coder 2 Dec; docs/PLAN-ONLINE-3D.md 2A; no SAVE change, no server change)
- three/core/cloud3d.ts: wireCloud3d(env, deps) = createCloudSave + createCloudAutoSync on storage3d (prefixedStorage 'ph3d:'): session, lastsync and lastsync-user keys all live under the prefix, so the 3D and 2D pages never share a session or sync time. storage.set is wrapped: a successful write of the save key calls auto.changed(); visibilitychange hidden and pagehide call flush(). setupCloud3d adds the Account panel (ui/accountPanel.ts, Lantern Dark, 44 px) and the menu tile (HUD icon 'account') in main.ts.
- OFF by default: cloudConfig(env) needs VITE_CLOUD_SAVE=1 + VITE_SERVER_URL; without it no tile, no panel, no timers.
- GUARD: the 2D team page uses game/cloudFlag2d.ts cloudConfig2d (CLOUD_2D_ENABLED = false), so only the 3D page pushes into an account.
- too_new (server older than the client, O1): toast and Account message 'Server is updating', autosync retries after 10 min (cloudAutoSync). A cloud download imports through api.importSave and reloads.
- Tests: three/core/cloud3d.test.ts (fake fetch: flag off, prefix, push on save, too_new once + retry). No e2e.

## CODE HEALTH 4+5 (coder 2 Dec; docs/REVIEW-CODE-HEALTH.md slices 4 and 5; client only + one config constant, no SAVE / GameAPI change)
- FIGURE CACHE (three/people/blocky/figure.ts + refLru.ts): blocky looks are cached in a RefLru of FIGURE_CACHE_MAX 32; acquireBlockyFigure(look) takes a reference and returns release(); entries with refs > 0 never go, the least recently used unreferenced ones are evicted (geometry.dispose(); materials are the shared BLOCKY_MATS, never disposed). Character.setLook releases the old look and acquires the new one, Character.dispose() also does skeleton.dispose() (called by guests3d on remove, thumbs3d after each thumb, preview3d on dispose). blockyFigureOf() stays for tests and tools (no reference kept). Characters never disposed just pin their look (safe).
- COALESCED SAVES (api/localGameAPI.ts): update()'s tavern-event commit now calls saveSoon() (dirty flag + one setTimeout of SAVE_COALESCE_MS 500, shared/src/config/player.ts). Every explicit commit()/save() still writes at once and clears the pending timer; flushSave() writes when dirty (visibilitychange hidden, pagehide, beforeunload registered in startClock in the CAPTURE phase so they run before cloud3d's flush reads the save text; also exportSave and importSave). The cloud hook (cloud3d.ts wraps storage.set and calls auto.changed()) sees the one coalesced write. onSaveTrouble unchanged (a failed write tells once). Tests: api/saveCoalesce.test.ts, people/blocky/refLru.test.ts.
- Worktree note: npm workspaces symlink @pixel-hotel/shared to the MAIN checkout; in a git worktree add node_modules/@pixel-hotel symlinks to its own shared/client/server or typecheck/build see the old shared.

## ONLINE O4 (server coder 2 Dec; docs/PLAN-ONLINE-3D.md 2B + manager decision 2; no SAVE change)
- DB migration 4: accounts.public_name + public_name_key (lower case, UNIQUE partial index); room_shares rebuilt with visibility IN ('open','listed'): old code -> open, old public -> listed; private (= no row) = closed. db.migrate(db, target) can stop early (tests).
- Door states (shared RoomVisibility = closed | open | listed; PUT /api/rooms/share): closed deletes the row, open = visit code + public name, listed = open + the Rooms board. The old names private / code / public are refused (400). Codes stay in the DB and /api/visit/<code> works as before; no UI.
- POST /api/account/public-name { name }: once per account (409 public_name_set), 3-16 letters / numbers / spaces (collapsed), must pass the chat filter (400 bad_public_name), unique ignoring case and never another account's login name (409 public_name_taken); your own login name is allowed. 5 per hour per account, 20 per hour per IP. GET returns { name | null }.
- GET /api/visit/name/<name> (URL-encoded): the host's lowest-id hotel room that is open or listed, same view and code as the code visit. Unknown, malformed, closed, never shared and blocked all give the SAME 404 { error: 'no_room' }; the miss limiter is shared with codes (10 per min per account and IP). VISITABLE_KINDS unchanged.
- BOARD FLAG: GET /api/rooms/public answers an empty page unless the server runs with PB_PUBLIC_BOARD=1 (default off).
- Client: api/cloudApi.ts visitByName, publicName, claimPublicName (no UI; O5). Tests: server/src/visitName.test.ts.

## ONE WORLD TRIAL (3D coder, 2 Dec; owner Q88 'one world', REVIEW-WHOLE-GAME; client only, no SAVE bump, no GameAPI change)
- Flag: `three.html?world=one`, or Menu > Settings > Debug 'World: Worlds panel / One world (trial)' (device key ph3d:world-mode; applies after a reload). Default off = nothing changes (the Worlds panel stays in both modes).
- Door in: with the flag on, the tavern's `tavern_to_garden` Inn door (the existing back-wall door prop) no longer opens the farm room: places3d.useDoor fades, then calls realm.enter() (hooks opensRealm / enterRealm; pure rule game/oneWorld.ts doorOpensRealm). The hotel door and the cellar door are untouched; the farm stays on the Worlds panel.
- Door back: realm3d builds a 1 x 2 oak door with a warm glow (portalMesh) on a stand cell PORTAL_DIST 2 (or 3, 4) from the spawn (realm/realmPortal.ts portalCell: standable top, 2 high air); walking within PORTAL_USE_R 0.9 cells of it fires once (portalStep, re-arms after the avatar left) -> places.backToTavern(): leave the realm, open the tavern with the avatar on the back door's spot. e2e hook: __ph3d.realm.e2e.portal.
- Start-bar note: openLand ('See my land') now enters the realm (falls back on the Worlds panel while a mine / dungeon run is on); startBar.json land.later text changed to 'The path leads out onto your own realm.'
- Tests: three/game/oneWorld.test.ts (mode flag, door rule, portal trigger, portal cell on a real realm). Not built: a door block you place yourself, the farm room behind a door, the realm door in a hotel.
- W4 NO BLOCKS IN ROOMS (coder 2 Dec, rule only, no SAVE bump): config ROOM_BLOCKS_ENABLED (config/blocks.ts, true). shared/src/blocks.ts roomBlocksProblem(kind, id, enabled) = 'not_here' (new BlockProblem) for a block or block seed (isBlockSeed: grows a block) in hotel / shop / farm (ROOM_BLOCK_KINDS) when off; BlockContext.roomBlocks overrides the config and blockProblem checks it first (so placing AND stacking refuse). LocalGameAPI.roomBlocks (undefined = config) feeds placeBlock and plantSeed (blocksFarmApi checks the seed before plantSeed; farm.ts untouched). three/main.ts sets api.roomBlocks = false when worldMode is 'one' (device pref, reload). blockPlay3d: the ghost uses the same ctx; 'not_here' toasts "Blocks go on your land." with a 'Go there' button = realm.enter() (hook openLand); a hold-line says it once and stops. Unchanged: existing room blocks (punch still breaks them, the punch toggle rules), stair turning, food / other seeds (on soil or on an existing block). Tests: blocks.test.ts + blocksAPI.test.ts 'W4'. The promote step P moves room blocks out (SAVE bump there).

## MAIN SPLIT (coder 2 Dec; docs/REVIEW-CODE-HEALTH.md slices 9 + the safe part of 8; client only, pure refactor, no SAVE / GameAPI change)
- client/src/three/main.ts 847 -> 297 lines: only wiring, in the old order (stage, room, avatar, camera + first view, HUD + tavern, build, blocks, drops, bag, rooms, runs, settings rows, cat/usables, tap forgiveness, guides, start bar, emotes + chat, menu extras, input, e2e hook, frame loop). Menu tile and Settings row order is unchanged.
- styles3d.ts: the page's CSS imports. core/firstView3d.ts: how the room camera frames a room until the first walk or pan (free-area framing, resize, phone min zoom, outdoor arrivals). core/inputRouter3d.ts: createMoveModes3d (Move with / Controls prefs) + setupInputRouter3d (press, tap, hold, drag, pinch, stick -> run, paint, pour, build, lake, blocks, place or walk). core/frameLoop3d.ts: THE ONE FRAME LOOP (renderer.setAnimationLoop; runs, realm or room; per-frame scratch vectors; `ticks` hook). core/chatWire3d.ts: wireChat3d (good toasts + rare finds -> chat bus) + setupChatEmotes3d (emote wheel + chat drawer).
- game/tavernHud3d.ts: createHud + tavern life + Board tile + welcome back + cloud save + trade test. game/bag3d.ts: inventory + catalog (block/seed picks go to the realm while it is on). game/rooms3d.ts: places (room switch + what follows it), paint mode, Room panel, lakeside; registers shop / cellar / lakeside / farm. game/runs3d.ts: mine, crypt, realm + Worlds cards, ONE backTo for both runs; resumeRun3d. game/settingsRows3d.ts: addSettingsRows3d (Effects, Welcome back, World mode, Quick break, Controls, Move with) + addMenuExtras3d (sound rows, debug stats, save file, context loss, cave debug).
- Folded duplicates: the "window glass + world.night" copies are one lightRoom() in main.ts (stage.onNight, room open, redraw, catalog style); the two backTo copies are one in runs3d.ts.
- Slice 8 (safe part): progress3d's two permanent requestAnimationFrame loops and three setIntervals (250 / 400 / 5000 ms) are now progress.tick(now), called by the frame loop every frame in every place; the beats use frameClock.ts everyMs (keeps the beat, skips missed beats after a hitch, tested). cameraRig.toScreen(p, out?) fills an out object with a scratch vector (no clone); the frame loop's head point and avatar point are scratch objects. Not done (later): tavernLife3d and pose3d per-frame allocations.
- window.__ph3d keys unchanged. Smoke: e2e/_mainsplit.mjs (PW_CHROME=<chrome> node e2e/_mainsplit.mjs <port> <outdir> <tag>, dev server in client/): tavern, menu, bag drawer, realm, mine entry at 360x780 and 1280x800; 0 console errors before and after, same walk result.

## Q8 RUN STICK PORT (coder 2 Dec; client only)
Port of 52d2771 onto the split main. core/runSteer.ts (+test) turns the stick / WASD into click_point goals RUN_LOOK_PX ahead (shared stickGoal wall slide), resent every 100 ms or on a turn, own spot on let go. crypt3d/mine3d create it (hooks stick?, steerOk?; dodge aims along steerer.dir). game/runs3d.ts hands stick (NO_STICK when By place is on, so its stick() path never doubles) and steerOk (no panel or menu, from main.ts). core/inputRouter3d.ts: stick allowed in runs always; its mode counts as Both in a run under Same; REVIEW 2 DEC M1: a short tap in the stick zone in the crypt or the mine (never moved TAP_MOVE_PX, under TAP_MS) ACTS like any run tap (run.press + release: hit, open, dig, walk there), in every controls style (core/gestures.ts stickTapRoute; stick3d hooks tapActs / act). No lag: the stick still takes the finger at once; the act is on release. The run steerer never fights it: a tap under 8 px stays inside the stick dead zone (STICK_DEAD 0.18 x 52 = 9.4 px), so no stop click_point follows.

## DH1 ROOM THEMES (coder 2 Dec; no SAVE bump)
Data shared/data/roomThemes.json: themes[{id,name,badge,blurb,needs[{label,anyOf[typeIds],count}]}]. shared/src/roomThemes.ts: themeProgress(items, roomId, card) share = pieces present / pieces wanted (per need capped at count); bestTheme = highest share (ties: card order); themeAppealBonus = 0 under THEME_BONUS_MIN_SHARE (0.5), at least 1 above it, THEME_APPEAL_MAX (2) when complete; themeBadge = badge name when complete. tavernAppeal adds the bonus for the tavern room only (its own items, roomId match). Room panel (hotel + tavern) shows a Theme line via ui/themeLine.ts (class room-theme, no CSS yet). Not done: mood tint in the lighting preset, guest comment lines per theme, badge shelf (DH4), picking a theme (best match is automatic).

## NOTHING HIDES YOU (coder 2 Dec; PLAN-BUILD-ORDER 4.1; client only)
- three/core/occlusion.ts: pure `occludesAvatar(box, avatar, g)`: slab test of the ray from the avatar's chest (y 0.9) toward the camera (ground direction g from rig.ground(), pitch ISO_PITCH) against the item's world box. Ignores pieces under 0.45 high (rugs), a hit nearer than 0.2 (own seat/counter) and walls.
- room/roomView.ts `fadeBlockers(avatar, g, nowMs)`: boxes cached per model (Box3 at first use; a rebuilt model resets it). When the set of blocking uids changes (and at least FADE_MIN_MS 160 since the last change) rebuildBatch() leaves those items out of the merged batch and shows their own meshes with a shared faded material clone (WeakMap, transparent, opacity FADE_OPACITY 0.28, depthWrite off). No per-frame allocation when nothing changes. Called from core/frameLoop3d.ts after cutaway.
- REVIEW 2 DEC M3 (cost): the slab test is scalar (no arrays per call); boxes are measured once when a model is built (tilt re-measures). THREE batches: low floor pieces, TALL floor pieces (fade candidates, height >= OCCLUDE_MIN_HEIGHT) and wall pieces; a fade change re-merges ONLY the tall batch (rebuildTall). The check runs only after the avatar moved FADE_SCAN_MOVE 0.05 units or the ground direction FADE_SCAN_TURN 0.01 (fadeScanDue); the set changes at most once per FADE_REBUILD_MS 500 (<= 2 rebuilds/s; a change found sooner waits for its slot even if the avatar stops: fadePending); HYSTERESIS: a faded piece stays until the ray misses its box grown by FADE_HOLD_GROW 0.12 (fadeWanted). The working bar pieces (bar, old counter / counter_ext, register, tap_stand, serving_hatch: FADE_KEEP_BEHIND_BAR) never fade while the avatar stands in a staff zone or the kitchen annex (fadeKept; zones cached per setItems). Tests: core/occlusion.test.ts, room/roomFade.test.ts (stubbed canvas). Draw calls: + one merged mesh per material of the tall pieces (was folded into the floor batch). Not done: 'the item being used' outside the bar (a lamp you toggle behind a shelf still fades the shelf).
- Not covered: block stacks (instanced meshes; per-instance fade needs a shader or instance split), guests/NPC in front of you, outdoors scenes.

## PC MOUSE (coder 2 Dec; owner wish 'chill on PC, chill and smooth on the phone'; client only, no SAVE / GameAPI change)
- Pure helpers + tests: client/src/three/core/mouseFeel.ts (smoothDamp, smoothZoom in log space, classifyPress = the 8 px / 300 ms rule, orbitDelta, wheelZoomFactor, trackGlide / stepGlide). Rig: core/cameraRig.ts (zoomEased, panEnd, eased follow); input: core/input.ts + inputRouter3d.ts.
- Scheme in rooms: LEFT-drag on empty floor pans (as before; hold still 300 ms = hold-walk, tap = walk/use; build / blocks / pour claims win first); RIGHT-drag orbits (eased spring, settles on the nearest quarter on release, a flick carries on; kept: the build wall placing needs a quarter view); MIDDLE-drag pans; wheel zoom is EASED (critically damped, log space, 0.14 s; pinch 0.06 s); pans GLIDE on after release (a pointer that rested 80 ms does not); the follow camera is critically damped (0.28 s), frame-rate independent.
- Cursor: grabbing while a pan or orbit drag runs, '' after. contextmenu, middle autoscroll and auxclick are suppressed on the canvas. Window blur settles every drag (no stuck state); a panel opening mid-drag ends the orbit / middle pan; the wheel does nothing under a panel.
- Runs (mine, crypt, realm) keep their own camera calls: zoomBy stays immediate for them and for firstView / crypt / mine zoom setup. Check: e2e/_pcmouse.mjs (real mouse, 1280x800, dev server on 5173).

## CRYPT ROUND 2 + TWIN OOZE (3.2, 2 Dec)
- shared/src/config/dungeon.ts: DUNGEON_ROUND = 2 (the switch; 1 puts the one-floor slime crypt back). DUNGEON_ROUNDS[2].enemies = slime, skeleton, bat, twin_ooze. The 3D crypt already handled several floors (exit card Go deeper / Leave, 'Crypt floor n / 3').
- Twin Ooze (PROPOSAL numbers from PLAN-CONTROLS-MOBS B5, OWNER OPEN): kind twin_ooze (hp 12, hit 3, 36 px/s, xp 5, tell 900) and ooze_bit (hp 5, hit 3, 50 px/s, xp 1, tell 900; never spawned by a layout). Killing a twin_ooze calls splitOoze (step.ts): TWIN_OOZE_SPLIT_COUNT 2 bits TWIN_OOZE_SPLIT_SPREAD_PX 12 apart, not in walls, TWIN_OOZE_SPLIT_WAIT_MS 600 before their first wind-up; bits give xp only (no drop roll, no gems). enemyTypeOf maps both to the 'slime' table and Book entry, so no new materials. Test: shared/src/dungeon/twinOoze.test.ts. Draw: three/mobs/wire.ts mobKindOf (twin_ooze; ooze_bit = twin_ooze with small: true).
- Not done: Wickling (exploder), Rattlebones/Ash Bowman (projectiles), Tomb Ram, Lid Warden, Bell Keeper, elites; each new kind needs its own 4 drop materials only if it gets its own Book table.

## REALM W1 TAVERN PLOT RULE (coder 2 Dec; docs/PLAN-WORLD-BLEND.md 4; shared only, no SAVE bump, no terrain change)
- shared/src/realm/plots.ts: tavernPlot(land {seed,size}) -> { tavern, door, shaft, pond } (RealmPlot {x0,z0,w,d}, columns; z grows south), computed every call from seed + size, nothing stored. door = window centre cell (x0 + floor(size/2)); findSpawn already returns it on a fresh land (tested), so findSpawn is unchanged. Tavern 9 x 5 (REALM_TAVERN_PLOT) in z door-5..door-1, centred on the doorstep column; if the surface lava pool (terrain.ts surfacePoolOf, new export, REALM_PLOT_POOL_GAP 2 from its edge to a cell centre) is near, it slides sideways (max 3 columns, doorstep stays under it), then tries the south side. Shaft 3 x 3 at (+4,+4) from the doorstep, pond 4 x 4 at (-10,-2); each has fallback candidates, never overlapping or on the pool. Tested over 300 seeds.
- Protection: realmPlaceProblem and hitRealmBlock answer 'protected' for any y in a plot column (checked right after too_high / before no_block). protectedPlot(land, x, z) names the plot. Blocks a trial player already put in a footprint stay until P. Corners of the tavern footprint can lie just outside REALM_FLAT_RADIUS (ground may be 1-2 high there): W2 levels or hides it.

## ON THE HOUSE (2.27 GX1+G1, coder 2 Dec; no SAVE bump)
- Rule: shared/src/onTheHouse.ts (canTreat / treatRefusal / giveOnTheHouse / treatsThisNight). Eligible: a seated table guest in settle / eat / no_menu with no open order, one treat per guest (Guest.treated, runtime), a mug on the tray (the one no open order needs, else the last). The mug is simply gone: no ledger entry, no gems, no gold. Mood: reaction big_smile.
- Renown: HOUSE_ROUND_RENOWN 1 per treat, HOUSE_ROUND_NIGHT_CAP 3 per night (config/tavernDeep.ts, PROPOSAL); counted only while a night runs (TavernNight.treats, optional, so no save bump); outside a night the treat still cheers but gives no renown. Max 3 renown a night vs 10+ per served guest: no loop (test).
- API: GameAPI.giveOnTheHouse(guestId), event { t: 'treat', guestId, item, renown }. 3D: three/tavern/onTheHouse3d.ts (tap + cheer gesture + foam burst + toast); one hook line in tavernLife3d.ts guest tap handler (before serveTap).
- Out of scope: a round for all (GX1 full), visitors (5.13), walking to the guest (the treat is instant), bag mugs (tray only).

## 3D FREE CAMERA ROTATION (coder 2 Dec; owner: 'rotating must be in, you cannot build without it'; client only, no SAVE / GameAPI change)
- Replaces 'camera fixed on touch' and the forced quarter snap. core/yawCtl.ts = the pure yaw state (YawCtl: yaw, goal, vel; rotate / end / nudge / spin / reset / showBackWalls / update; settleGoal, twistStep, wallsYaw, angleDelta), used by core/cameraRig.ts and realm/realmCamera.ts (crypt and mine use the same rig). Critically damped (springAngle, exact: same result at any frame rate). A drag or twist follows the fingers 1:1, on release it settles where it carries on to (flick, capped at half a turn), or on the nearest quarter when Snap is on.
- Touch: two fingers twist (input.ts hooks.twist / twistEnd, the angle between the fingers; clockwise twist = room turns clockwise; TWIST_DEAD_RAD 0.12 rad = 7 degrees gathered before it engages, then the part past it and every later change; a pure pinch wobbles less). Pinch zoom and twist run in the same gesture. One finger never turns (stick = move only).
- Buttons (short screens: see REVIEW 2 DEC fixes below): core/rotateControl3d.ts (+css) = three 44 px discs, right edge under the top bar: turn left (Z), compass (needle = back wall; tap = back to the first view), turn right (C). Tap = TURN_STEP_FREE 30 degrees (a quarter when Snap), hold 350 ms = steady spin SPIN_RAD_PER_S 1.75. Hidden under phone panels and in crypt / mine (their corner discs; twist and keys still work). Drives runOn() ?? rig (RunInput has spin / rotate / rotateEnd / resetYaw / yaw). The compass needle updates in the frame loop (ticks).
- PC: right-drag orbits freely (no snap on release), Z / C step, held spin. Q / E stay the game's.
- Settings > Controls 'Camera: Free / Snap to quarters' (prefs.cameraSnap, default false; core/cameraPrefs.ts holds the live value). The yaw is kept per session in sessionStorage (core/cameraPrefs.ts sessionYaw / rememberYaw); every room, run and the realm start at it.
- ONE SHARED YAW (REVIEW 2 DEC M2; the rule): ONE yaw for all four cameras (room rig, crypt rig, mine rig, realm camera), no per-place offsets. A camera that settles writes it with itself as writer (rememberYaw(goal, me), version++); every camera calls followShared(yawCtl, sync, me) at the top of update() and of every turn call, and adopts a newer yaw written by ANOTHER camera at once (YawCtl.adopt: yaw = goal, no velocity, no spin, no drag; a jump, the camera was off screen). So the crypt opens at the tavern's angle, the tavern comes back at the crypt's, and a reload opens at the last one. Snap setting (L1): settingsRows calls the room rig's snapNow, which first adopts the current shared yaw, snaps and writes it, so a run camera on screen follows at its next frame. Tests: core/cameraPrefs.test.ts.
- REVIEW 2 DEC fixes (input, core/gestures.ts pure + tests): H1 the rotate control never covers the corner stack: tall screens keep the column (y 112..252), short screens (max-height 500px) fold it to the compass alone under the top bar (y 56..100, right edge + safe-area-inset-right); a tap opens [left][right][compass] in a row, a tap on the open compass resets and folds, it folds by itself after 4 s (measured headless at 360x780, 780x360, 1280x800 + realm: 0 overlaps, e2e/_r3d8.mjs, r3d8-shots/). M4 two thumbs: a second finger within TWIST_JOIN_MS 180 of a stick finger that has not moved TAP_MOVE_PX (or of a young plain press) makes both a pinch / twist (input.ts hooks.disown -> stick.release; nobody walks); later the second finger acts alone as before. M5 a second finger while a BUILD drag or a held POUR claims the press is ignored (hooks.keepsClaim; secondFingerOnClaim): no placing at the half-way cell; other claims end as before. L2 a held spin (keys or buttons) stops on the camera it started on (+ blur, visibilitychange). L3 a twist never turns under an open panel. L4 Z / C ignore Ctrl / Cmd / Alt and text fields (turnKeyDir). L5 a middle drag in a run never pans the room rig. L6 a pan cut by a second finger gets panEnd. L7 only the held button's own release stops the button spin.
- Camera-relative everything: pan uses isoCamera.panGround, the stick uses moveMode.groundDir, taps / holds / blocks use raycasts, so all stay right at any yaw (tests in core/yawCtl.test.ts at 10 yaws).
- Build: a wall item still needs the back wall in view: startPlacing turns the shorter way to a yaw where cos(yaw) >= 0.2 (wallsYaw), no quarter needed. Rotating away while placing hides wall items (view cut-away); OPEN: a toast rule.

## 3D PUNCH TOGGLE + STEP TIMINGS (2 Dec)
- three/game/punchToggle3d.ts: session state isPunchOn/mayPunchNow (shared punchMode.ts mayBreak), button mounted by bag3d at the hotbar left end; blockPlay3d holdTargetAt and the punch ghost read it. Realm: add `if (kind === "punch" \&\& !mayPunchNow()) return null;` at the top of realm3d act().
- three/game/stepTimings3d.ts: pure StepTimings logger, device key stepTimings (prefixed storage), hooks in progress3d v2Set (done list diff) and the tavern event poured; Debug row in settingsRows3d.
- 1.9b lakeLayout castSpots skips isWater centres; 1.9c crypt chestApproach stops CHEST_OPEN_REACH-1.

## H1 TRAVEL MAP (ui, 2 Dec; PLAN-OVERWORLD 3, W3)
three/game/travelMap3d.ts: pure travelPins(cards, oneWorld) (the land and farm pins vanish with world=one; Grand Hotel is always locked "Coming soon", place null) and roomsView(rows, sort, query) (offline rows = [] gives the empty state "Rooms of other players will appear here."); createTravelMap builds the panel (title Travel, class worlds-panel kept for the scroll-shadow css) with Map and Rooms tabs; places3d.ts uses it instead of ui/travelPanel (2D keeps the card list). Hooks: opts.rooms() returns RoomRow[] (townsfolk, H3), opts.visit(id); the Travel fade is 300 ms (room-fade transitionDuration, openKind wait). Map art = inline SVG on a cream gradient, no PNG yet (PixelLab art later, asked first). Screenshots r3d7-shots/, script e2e/_r3d7travel.mjs.

## GRAND HOTEL LOBBY (H2 = GH1-GH3, coder 2 Dec; docs/PLAN-GRAND-HOTEL.md; no SAVE bump)
- Data: shared/data/hotelRooms.json: `types` (the 12 hotel-only FurnitureTypes: hotel_desk, desk_bell, guest_ledger, key_pigeonholes, hotel_notice_board, portrait_frame, fire_bowl, lift_gate, welcome_lectern, welcome_chest, fiddle_rug, door_plate; inCatalog false, appeal 0, baseValue 1, placeIn hotel; NOT in the furniture registry, so no catalog, Book, appeal or save sees them), `lobby` (items by TOP-LEFT cell, `on` = index of the surface; wall items by x / y px; zones, liftSpot, posts, lanes), `landing` (23 x 4, doorCols, ownSlot 3, floor names, To let text), `neighbours` (12 townsfolk STUBS: name, role, floor, slot, starsTarget, ageDays, hat, top colour; GH5 moves them to residents.json).
- Rules: shared/src/grandHotel.ts (pure, +17 tests) + shared/src/config/hotel.ts (LOBBY_W/H, LANDING_*, LOBBY_SEATS 24, HOTEL_LOBBY_ID -1, landing ids -11 / -12). lobbyScene / landingScene / publicScene build Room (kind hotel, negative id) + items (negative stable uids) every time; the shapes grand_lobby / grand_landing join ROOM_SHAPES lazily with kind 'public' (shapesFor never offers them). hotelLookup = hotel types, then the registry (pass it to roomBlockers / canPlace). publicGrid / publicPath, lobbyZone, lobbySeats, liftSpotRect, publicSpotAt (lobby: door / lift; landing: lift = its bottom door zone, door spots on row 0), hotelDoorTarget (ONE link table: suiteMain -> landing 1 own slot, own door -> suite, lifts -> lift plate, lobby door -> map, resident door -> knock, To let), publicArrival / suiteArrival (one cell clear of the spot), landingOf / plateOf / plateLines (2 lines of 12), liftButtons, neighbourRows (H1 RoomRow), PUBLIC_REFUSED_CALLS. Changes from the plan: lobby floor style bare (the hotel bare look: oak + walnut planks; wood_planks failed R6 for oak furniture), wall wood_panels, landing red_carpet + plaster (hotel_parquet / hotel_panel styles NOT added); welcome chest at c3 r10 (at c0 it shut the benches in); cushion_bench is 2 cells, a plank stool beside it keeps 24 seats; light-carrying pieces swapped (clay_jug, banner_stand, wall_mirror) so the fire bowl is the lobby's one real light; the landing keeps one brass lantern.
- Client: client/src/three/hotel/: hotel3d.ts (the hotel Place3d: taps on pieces, walk-on spots that act once on stepping on, the lift plate; the SUITE place = seats + the main door onto Lantern Landing), hotelScene3d.ts (hotel-only pieces merged per material in a floor group and a wall group that hides with the cut-away wall; wall pieces cast no shadow; invisible tap boxes; landing doorways stand DOOR_OUT 0.14 off the wall so world.ts windows never show through; the 7 plates are ONE merged mesh on ONE canvas atlas), plates3d.ts (atlas drawing), lift3d.ts + css (bottom sheet, 56 px rows, 372 px tall: 5 rows did not fit the plan's 320; landscape = left side sheet 280 px; keys L 1 2 * ?), hotelSource.ts (HotelSource: rows, neighbours, floors, portraits(day), presence, like; localHotelSource; portraitsOf), publicGuard.ts (below). models/hotel.ts: HOTEL_MODELS + hotelModel() (own cache keys hotel:...) + landingDoorway(mat, own); models.ts untouched.
- READ-ONLY GUARD (stand-in for the plan's GameAPI enterPublic / leavePublic + inPublicRoom): while a public room shows, publicGuard shadows methods ON THE API OBJECT: walk / sit on publicGrid (the same A* and planSit), stopWalk no-op, getItems = the scene's registered pieces, stepRoomDrops empty, PUBLIC_REFUSED_CALLS refused (block calls -> refused not_buildable, dropItem -> no_room, the rest null). places3d.open() calls hotel.exit() FIRST (before api.enterRoom), so every real room switch takes the shadows off. publicGuard.test.ts = the lobby BALANCE GATE (0 ledger entries, same wallet, items and rooms).
- Wiring (places3d.ts, travelMap3d.ts): current() = hotel.place for a negative room id; kind hotel without a registered place = hotel.suite; showPublic(scene, at) = fade 250 ms + view.setRoom + the usual opened() hooks (no api room switch); Travel map option grand { status, here, go } (pin open, Here while inside), rooms() = neighbour rows, visit(id) = to that neighbour's landing door (ring + toast; visits are GH6), showRooms() for the desk and Find a room. The map's hotel card no longer says Here in a public room.
- Measured (tools/shot-hotel.mjs, headless angle, shots r3d8-shots/hotel-*.png): phone frames alternate shadow / plain: lobby 158 / 76 calls, 171k / 91k tris (tavern in the same harness 207 / 96, 178k / 91k), landing 50-96 calls; PC lobby 198 calls 173k tris (tavern 265 / 188k), landing 114 / 119k. Hotel-only pieces = about 34 calls, 7k tris; the building (world.ts walls of an 18 x 14 room) = 37 calls, 68k tris = the biggest part (HOOK for the perf owner). 0 console errors, 5 suite <-> landing round trips per size.
- ART POLISH LIST (art lead): desk (bar autotile look, real end pieces), bell squash, key rack (fewer boxes, tag colours = resident tops), notice board cards, portrait pictures (real room thumbnails, GH6 bake), fire bowl flame (3 rounded tetrahedra, sway) + sparks, lift gate fold animation + needle + amber lamp on call, lectern, chest (open / closed for GH8), fiddle rug (plum read too dark over the floor: orchid field now; step discs that light), door plates (hat icon = 2 rectangles; pixel font at plate size), landing doorways (owner door gold), hotel_parquet / hotel_panel styles, glow sprites for window shafts and lamps.
- Open (next slices): GH4 RoomView types to shared, GH5 residents.json (looks, lines, room snapshots; Hugo: keg_rack is placeIn shop, canPlace refuses it in a hotel room), GH6 visit scene + portrait cards, GH7 staff + neighbours walking, GH8 gift + key moment + greeter, GH9 activities, GH10 light / sound / motion; the stage night look still applies inside (the plan wants the lobby always early evening: needs a stage hook).

## 3D LANTERN GLASS (C1, coder 2 Dec; no SAVE bump)
shared/src/inspect.ts inspectCard(InspectThing, links?) -> { title, rank, itemId, lines[1..6] }; kinds item / block / plant (time left passed in) / seat (seatComfort + comfortLine) / guest (order, patience in words via INSPECT_PATIENCE_CUTS, craving; never tolerance) / door. client/src/three/tavern/lanternGlass3d.ts(+css): pill (HUD_ICON.book for now) in the sign area, key I, Alt held, Escape off; picks guest > plant > piece (seat when it has seats) > block > door; the card sits in freeArea. Router hooks in core/inputRouter3d.ts: press returns false and hold returns while glass.on(), tap calls glass.tap(at) first. Open: guest wish (needs regulars C6), drop and fish pick, glass icon PNG, off on stick walk.

## W2 TAVERN FRONT (coder 2 Dec; client only, no save change)
- client/src/three/realm/tavernFrontPlan.ts (pure, tested): frontPlan(grid) = plot, side the front faces (south = +z when the tavern lies north of the doorstep), baseY (doorstep ground), minY/maxY under the footprint, doorstep, awayYaw, door trigger cell (front row at the doorstep column), shaft / pond marker spots, footingHeight, windowOffsets.
- tavernFront3d.ts: createTavernFront(grid, plan, name, cut): ONE vertex-coloured solid mesh (building + both markers merged, ramps stone/wood/brick/ember/water), one emissive glow mesh (door pane, windows, lanterns, step spill), one sign plane (canvas texture of player.innName, else 'Your Tavern'). Footing box reaches down to the lowest ground so uneven corners show no gap. withCut (exported from realmChunks) gives the cut-away tube dither. Realm draw calls +4 (headless: 15 -> 19 mobile, 16 -> 20 desktop).
- realm3d.ts: with the one-world hook the front replaces portalMesh; every entry stands on the doorstep facing away (saved position is not used in one-world mode); the door fires by portalStep on the front-row cell. REALM_REFUSALS.protected. Markers: stake + flag + 24-segment ground ring (shaft orange, pond blue), placeholders for W6 / W7.
- Open: the avatar can still walk through the building's side walls (no collision on the footprint); sign text small at phone zoom.

## WG3 SEAMLESS DOOR (coder 2 Dec; docs/PLAN-WORLD-GAMEPLAY.md 1.4; client only, no SAVE, ONE WORLD mode only)
- Owner 2 Dec: "suddenly you go from the tavern to a square block". The land door (tavern_to_garden with ?world=one) and the tavern front's door in the land no longer fade to black (.room-fade stays off for them; other Inn doors keep it).
- client/src/three/core/doorPush3d.ts createDoorPush(renderer, reducedMotion): wraps renderer.render once; run(swap, dir) copies the NEXT drawn on-screen frame (same task as the draw, so no preserveDrawingBuffer; render-target draws are skipped) into an overlay canvas (`.door-push`, fixed over the canvas, z-index 0 = under the HUD), runs the swap under it, waits 2 drawn frames of the new scene, then swings the copy away (rotateY 38 deg, origin left 'out' / right 'in', scale 1.06) and dissolves it over DOOR_PUSH_MS 280 (pure pushFrame, tested). Reduced motion: the copy goes at once (instant cut, never black). Busy guard; a refused swap just drops the copy.
- Wiring: game/runs3d.ts creates it and hands it to places3d (setPush, one-world only). places3d.useDoor (land door) = push.run(enterRealm, 'out'); backToTavern = push.run(leave + open the tavern on the door spot, face YAW.down, 'in').
- PRELOAD: runs.doorTick (main.ts ticks) -> nearRealmDoor(me.pos, places.realmDoorSpot()) within DOOR_PRELOAD_CELLS 8 cells -> realm.preload(): getRealm, build grid + chunk meshes (show + flush), compile the shaders (renderer.compile). realm3d keeps gridFrom (the terrain the meshes came from); enter() reuses them when sameTerrain (realmPortal.ts, tested: same object or same gen/seed/size/palette/diffs); any terrain change during a visit drops it (next approach rebuilds).
- MATCH: realm3d applyNight follows stage.night (REALM_SKY day/night, PROPOSAL night colours #1d2747 sky; exposure is the shared renderer's); the realm camera takes the room zoom on a door entry (hook roomZoom), the room takes the realm zoom back (runs3d left); yaw was already shared (cameraPrefs). Arrival = W2 doorstep facing away (unchanged).
- SOUND: audio3d.setPlace(kind, fadeS) -> sound.setMusic -> music.play(id, fadeS): the land door crossfades in DOOR_SOUND_FADE_MS 400 (Worlds card keeps FADE_S 1.6 s).
- Check: e2e/_doorpush.mjs <port> [outdir] (360x780 SwiftShader, own dev server): every drawn frame sampled (9 px readPixels); 2 Dec: preload ready 142 ms after stepping near; 5 round trips in 517-820 ms / 655-670 ms (in / back, headless), 251 frames, 118 under the copy, 0 scene-black, 0 visible black, 10 pushes, doorstep distance 1, black fade never on, reduced motion 0 dissolve frames, 0 console errors. Shots r-doorpush-shots/.
- OPEN: the window snapshot (C11a), the same push for the shaft house / cave mouth, a first-visit homestead camera (needs WG6 stamp), a preload right after coming back can mesh once in the tavern if the terrain changed during the visit.

## W7 SHAFT HOUSE (coder 2 Dec; client only, no save change, ONE WORLD mode only)
- client/src/three/realm/shaftHousePlan.ts (pure, tested): shaftPlan(grid) = the shaft plot (tavernPlot(g).shaft), mineFace (prefers south, then east, west, north: the start camera at yaw PI/4 sees south + east), cryptFace (perpendicular, prefers east), cryptSide (hut-local +x / -x), trigger cells mineDoor / cryptDoor = the middle cell of that edge row (y = ground there), baseY = the mine door ground, minY for the footing. faceOpen: the cell outside the door is land within one step and in no other plot. mineLockText(level) = the Travel card words (Opens at level 3).
- shaftHouse3d.ts: createShaftHouse(plan, cut) = ONE mesh, ONE MeshStandardMaterial (vertex colours from the stone / wood / ember / water ramps + a 256 x 128 atlas: the Mine and Crypt signs on top, glow swatches solid / warm / dim / cool as the emissiveMap; every non-sign vertex points at a swatch texel). Realm draw calls +2 (mesh + its shadow): headless 20 -> 22 (360 x 780), 19 -> 21 (1280 x 800). withCut gives the cut-away dither.
- createShaftHouseSlot(hooks) (runs3d hands it to setupRealm3d as hooks.shaftHouse; realm3d frame calls sync({scene, grid, cut, feet}) while the one-world door is up, else sync(null)): builds the hut per grid, fires the doors with realmPortal portalStep (armed only after the avatar was away from the door). Mine door: mineLockText toast, else the mine question with liftPicker (same words as mine3d askEnter); crypt door: the key + lunch box question (same as crypt3d askEnter). The question comes while still on the land: Cancel keeps you there, a yes calls realm.leave() and then api.mineStart / dungeonStart + mine/crypt.enter. The run Leave goes back to the room under the realm (the tavern), as from the Travel map. Guide mine_found / crypt_entered come from progress3d run poll when the run starts. ?e2e: window.__shaft (mesh, plan). Headless check: node e2e/_w7shaft.mjs <port> <outdir> <w> <h>.
- Open: the W2 shaft marker (stake + orange ring in tavernFront3d.ts) still draws around the hut (one line to drop: marker(plan.shaft, ...)); the entry questions duplicate mine3d / crypt3d askEnter text (a hook askEnter({ before }) in those files would remove it); Leave from the run returns to the tavern, not to the shaft house; no collision on the hut walls (as W2).

## DOLL CHARACTERS (artist 2 Dec; owner: "very simple, more little dolls, clothes are the star")
- Where: client/src/three/people/blocky/proportions.ts. DOLLS.A / B / C are Proportions with doll: true (ids dA dB dC); VARIANTS A/B/C stay the old three-head set. ONE switch: BLOCKY_DOLL_VARIANT = 'A' | 'B' | 'C' | 'off' ('off' = the old cosy variant B). In a dev build the page URL overrides it (?doll=A|B|C|off) for sheets and tests; a production build only reads the constant.
- A: cube head (head 53% of 1.17 cells, no neck), stubby body, short block limbs. B: bean body (taper 0.78), round-box head (46%), thin noodle limbs. C: toy (head 47%), thick block arms and legs, big mitten hands. Old B is 1.4 cells tall (head 36%).
- Face (body.ts buildDollFace): plain head, two round dot eyes with one glint, a small blush, a tiny mouth (closed, grin, o, frown), short brows (kept for moods and blink); no nose, no ears. faceLines(P) returns low-set eyes for dolls. BLOCKY_BROW_Y now = faceLines(BLOCKY).browY (character.ts adds the mood offset to it).
- Everything else is sized from Proportions, so hair, hats and clothes follow (hats grow with the head: the hat is the star). Hip height: BLOCKY_HIP_Y = BLOCKY.hipY (A 0.25), sit uses seatY + 0.07 as before (the short legs dangle on a stool). The waiter's tray rides at trayAt() (ownAvatar.ts; old body 0.86 / 0.4).
- Numbers (default guests, 40 looks / all roles): triangles old 1537 / 1561 avg, A 1524 / 1535, B 1428 / 1449, C 1532 / 1537; max role 1684 / 1660 / 1559 / 1684; same 2 material groups = same draw calls. Cap 2000 holds (blocky.test.ts 'doll variants').
- Sheet: docs/art-sheets/dolls-r1.png (gallery row 'dolls' in people/gallery3d.ts: ?rows=dolls,pose&doll=A; shots r3d7-shots/).
- Not touched: materials / skin tone / rim.ts (other artist). Open: floating markers, nametags and tap aim points use fixed heights written for a 1.4 cell figure (tapForgive3d GUEST_AIM_Y); lie pose uses a fixed hip offset.
- r2 POLISH (artist 2 Dec): DOLL HEIGHTS in people/blocky/heights.ts (pure, +13 tests heights.test.ts): headTopAt / headMidAt / chestAt(P, hipY), floatAbove(top) = top + 0.45 x headH (hat zone) + 0.06, MARKER_LIFT 0.18, sitHipLift(P) = (legW + 0.012) / 2 - 0.015 (old body 0.074 = the old 0.07), lieHip(P) (dolls: the head sinks half its extra depth into the pillow; old body 0.17 / 0.26 kept), figureHeights(P) -> HEIGHTS (aim list, pickTop, tray). Character.headTopY() = the live head top (standing, seated, block stack, lying). Users: guests3d marker (floatAbove(headTopY) + MARKER_LIFT, so seated guests get it over THEIR head) + headOf, frameLoop3d / crypt3d / mine3d popup + emote anchor (was 2.2), tapForgive3d GUEST_AIM_Y = HEIGHTS.aim and GUEST_TOP = HEIGHTS.pickTop (was [1.1, 1.5, 0.75, 2.2] / 2.4), character.ts sit + lie. DEFAULT_SEAT_Y / DEFAULT_BED_Y moved to blocky/seatDefaults.ts (re-exported by character.ts). Numbers A: top 1.20 standing / 1.53 seated, marker anchor 1.52 / 1.85, aims [1.24, 0.91, 0.79, 0.46, 2.03], pickTop 2.23. Not changed (not figure heights): furniture seat heights (guestPose SEAT_HEIGHT), mobs (own kit), realm3d popup y 2.2 (realm worker: HOOK).
- r2 proportions: A torso 0.34 / head 0.58 x 0.74 (head 48%, total 1.2) and C torso 0.34 / hip 0.29 (head 45%): more body under the head for the clothes. Doll tray rides at the belly (trayAt: hipY + 0.45 torsoH, z headD/2 + 0.06): at the chest the mugs hid the face.
- r2 hair (hair.ts rewritten, ids unchanged): shell() = ONE rounded block round back + both sides with its front edge behind the cheeks (no flaps, no headphone look), cap() + one chunky fringe; long = shell to the jaw reaching the cheeks + one fall; bob = flared bell; curly 5 puffs; spiky 5 + 1 spikes; mohawk 3 blades; bun; braids 2 flat plaits + ball ties; crown_braid 6 flat beads. Under a hat the shell stops under the band (y 0.78 of the head), so every hat sits clean on the big head.
- r2 clothes: hanging lengths follow the legs (drop(): top apron skirt, tabard, waist apron, monk rope; they reached the floor on dolls), taller contrasting cuffs, footBand() hem trim on t_shirt / vest, long_sleeve = placket + 2 big buttons, tiny details dropped (pocket, collar wings, 3rd button). A collar band was tried and dropped: the doll head hides it from the camera.
- r2 triangles (art-src/blocky/dollTris.ts): guest avg / role avg / role max: A 1441 / 1499 / 1636 (r1 1524 / 1535 / 1660), C 1457 / 1499 / 1636 (r1 1532 / 1537 / 1684), off 1462 / 1523 / 1660; 2 material groups. Sheet docs/art-sheets/dolls-r2.png (gallery rows 'dolls' + new 'scene': bar stool, chair behind a table, bed, tray, seated marker; e2e/_doll4.mjs gallery, _doll5.mjs real tavern, _doll6.mjs composer; shots r3d8-shots/).
- r3 FACES (owner 2 Dec "strange eyebrows"): browY = eyeY + eyeH/2 + browGap (proportions.ts dollFace: eye 0.078k x 0.092k, brow dash 0.056k x 0.017k, gap 0.03k, k = headW/0.66); brow = a flat INK oval on the face surface (body.ts), not the hair colour. DOLL_BROWS = 'mood' (default; dev ?brows=none|mood): the dashes show only when faceFor().browShow (brow tilt != 0 or browY >= 0.02: sad, angry, surprised, swing/chop/punch, death); character.ts faceUpdate scales them to 0 otherwise. 'none' = no brow geometry (moods read weaker, only the mouth). New Mood 'angry' (frown + inner ends down). FIX for every figure: browL sits at -x (viewer left), so rotation.z = +brow (was -brow: sad showed angry brows). Hair: fringe() side tab and bob's floating strip removed (they read as slanted brows). Tests blocky.test.ts (gap, under fringe and hat seat at max lift, on the face; browShow per mood). Gallery row ?rows=faces (6 looks x neutral/happy/sad/angry/surprised/blink); e2e/_doll8.mjs gallery, _doll9.mjs real tavern 360x780; shots r3d9-shots/.
- POLISH BACKLOG (owner 2 Dec "dolls need polishing"; stopped at the usage limit): (1) head turn toward targets; (2) hair vs skin contrast (orange on tan) and pale combos (guest 6: white hair + cream top) = a pure guest colour-clash rule in shared guestLook (coder) or a table; bald look under straw/feather hats (shell stops at y 0.78); (3) walk arm clipping check on short limbs, sit/stand ease, tray pose; (4) contact shadow scaled to the doll; rim strength (rim.ts owner); (5) 20 random guests + regulars + staff sheet; player chip head: thumbCrops.ts cropFor head looks centred in maths, but the live chip showed the face low-right and cut at the top (CSS of the chip = ui worker); before/after sheet dolls-r3.png not made; gallery yaw param: _doll8 passes yaw=18 first, so later yaw= is ignored (fix the script).
- r3 POLISH (artist 2 Dec): GUEST DRESS people/guestDress3d.ts (pure, +7 tests): dressGuest(look) gives a 3D guest the whole wardrobe (GUEST_WARDROBE: all hair styles, townsfolk tops/bottoms, hats 34% (hood rare), outer 17%), seeded by a hash of the LOOK (so a regular, guestLook(lookSeed), always looks the same), then unclash(): OKLab distance minimums CLASH hairSkin 0.15 / topHair 0.13 / topSkin 0.1 / legsTop 0.1 (+ a hood that hides the hair vs the top); a clashing colour takes the next one of its LOOK_COLORS list. guestLook3d(look) = lookOf(dressGuest(look)); NOT WIRED: tavern/guests3d.ts:64 still calls lookOf(g.look) (HOOK for the coder). Shared guestLook (2D, frozen) unchanged. HATS: BlockyBuilder.hatBand (hat lower edge, hats.ts hatLow / HatDef.low, crowns crownLow); under a brim the hair shell reaches the band and forward to the cheeks, underHat() adds a fringe (+ 2 darker locks) under it (never above y(0.86)); HatDef.onHair (flower_crown, circlet) = the hair draws its plain cap + fringe (hairUnderCrown) and the crown sits on it (flower crown: 6 flowers on a thin green band, no slab). NEW FREE PIECES (clothing.json): hair pigtails, bowl, fluffy, side_swept; tops smock, striped_shirt, kirtle; bottoms patched (blocky parts; old Blender body aliases at the end of parts3d.ts). Tri cap 2000 still holds (worst wayfarer_cloak+kilt+braids+flower_crown+belt just under). Gallery rows guests / guests3d (20 each); e2e/_doll10.mjs (own port PORT=5397); sheet docs/art-sheets/dolls-r3.png; critic 6/10 (fixes applied: locks, smock bib + cream hem, bigger patches, flower band, hood vs top). OPEN from the backlog: head turn, arm clipping/sit ease/tray pose, contact shadow scale, bowl/fluffy/side_swept still close at sheet size.

## REGULARS (G4 + RG-1 + GT-1, coder 2 Dec; no SAVE bump)
- Data shared/data/regulars.json (6: hob_wicket, maudie_fenn, tam_rook, bess_cobble, old_gorran, linnet_ash; favourite + tastes are menu families: an aged ale counts as its ale; lookSeed for guestLook; lines arrive / fav / plain). Rules shared/src/regulars.ts (pure, no rng).
- Who: guests.ts stepTavern, a group of ONE going to a table whose id |id| % REGULAR_EVERY (4) == 0 becomes pickRegular(...) (only regulars with their favourite or a taste on the menu and not already inside; deterministic by id). Not in the offline catch-up, not as bar guests. Guest.regular (runtime). Kill switch REGULARS_ENABLED; TavernWorld.regulars overrides; tavernTest.ts tavernWorld sets regulars: false so the older seeded rules tests keep their rng (regulars.test.ts turns them on).
- Order: wishOffers (favourite, else tastes) through the normal chooseOrder price rule, else like any guest. Pay: houseBonus(price, menu, seat, regular) with REGULAR_FAV_GEMS 2 / REGULAR_TASTE_GEMS 1 paid LAST inside houseBonusCap: never above the cap (property test). GuestOrder.extra.regular, Mess.extra and the night extra include it.
- Memory: Player.seen['regular:<id>'] (count = visits, firstSeenAt) via meetRegular, no ledger, no xp, no gems. The Book shows a Regulars view (bookPanel.ts, not a BookTab: no rewards, not in the Book %). TavernNight.regulars? (optional) -> NightCard.regulars -> night card row Regulars (nightText.ts).
- 3D: three/tavern/regulars3d.ts (crown + name tag over the head, class hooks regular-tag / regular-crown / regular-name; arrival toast once per visit, not for regulars already inside on load; the Regulars fold details.regulars-fold, placed after the renown row by menuGroups3d.ts). Words in regularsText.ts.
- OWNER OPEN: REGULAR_EVERY 4, fav 2 / taste 1 gems (inside the cap), the six names and dishes.

## NIGHT WHY LINES (2.7 FB2 = CR-1, coder 2 Dec; no SAVE bump)
- Records (optional TavernNight fields, absent on old nights = empty): sold (orders handed over per item; guests.ts deliverOrder -> noteNightServed), ranOut [{item, where tap|stash}] once per item (tavern.ts pourOrder: the last mug/plate taken, or a pour that finds none -> noteNightRanOut), leftUnhappy {wait, seat, stock, price} (guests.ts: patience out = wait; no_seat or gave up in the door line = seat; no_menu with a price reaction = price, without = stock -> noteNightUnhappy). nightCard copies them.
- Words: shared/src/tavernNightWhy.ts nightWhyLines(night or card) -> [{kind best|ran_out|unhappy|regulars, text, fix?}] in that order, one sentence each; fixes refill_taps / refill_stash / add_seats / menu. Regulars line = regulars.ts nightRegularsLine (the card UI leaves it out: nightText.ts nightWhyRows, the Regulars row already shows them).
- 3D: three/tavern/night3d.ts adds the lines under the rows (class hooks night-why, night-why-<kind>, night-why-text, night-why-fix; NO CSS yet, artist); Refill taps / Refill stash call api.refillAll and keep the card open (toast nightText.ts whyRefillText); Add seats opens the catalog, Menu the bar Menu panel (both close the card).

## DOOR LINE (D-TR1 waiting bench + door line, coder 2 Dec; no SAVE bump)
- Rules: shared/src/queue.ts. A guest who walks in with no seat joins phase 'line' (Guest.lineMs, runtime) while the line has room: lineCap = DOOR_LINE_BASE 2 + DOOR_LINE_PER_BENCH 3 per waiting_bench, max DOOR_LINE_MAX 8 (config/tavernDeep.ts, PROPOSAL). Places (lineSpots, cached per npc grid + items): bench seats nearest the door (sit), then the free cells nearest the door by walking cost, never in the door zone (stand, facing up). The line moves up as guests leave it.
- Seats: the first in line who stands still takes the first free reachable seat (to_seat, then the normal order flow); while anyone waits, newcomers never jump the line. Arrivals may fill seats + line places (GUEST_MAX still caps). Line time runs at DOOR_LINE_WAIT_RATE 0.5 only while the player is here; at DOOR_LINE_LIMIT_MS 45 s of line time (90 s real) they leave unhappy (night card: seat). Away: nobody new joins; catch-up drops the line.
- Money: the line pays nothing itself (no tip, no price change, no ledger); it only keeps guests who would have turned round. House bonus cap untouched. Kill switch DOOR_LINE_ENABLED; TavernWorld.doorLine per step (tavernTest.ts tavernWorld turns it OFF so the seeded rules tests stay put; queue.test.ts turns it on).
- Bench: furniture waiting_bench (shared/data/furniture/tavern2.json: 96 x 32, 3 sit seats, common, appeal 1, baseValue 10 = 30 in the catalog, placeIn shop); tavern.ts tavernSeats skips it (line places, never table seats). 3D model three/models/tavern.ts waitingBench (wood + redCloth ramps, three cushions, brass plate); guestPose SEAT_HEIGHT 0.52. Line guests are drawn by the normal guest view (x, y, seated, path).
- OWNER OPEN: base 2, +3 per bench, max 8, 45 s line time at rate 0.5, bench price 30 and appeal 1.

## W6 POND BY THE TAVERN (coder 2 Dec; docs/PLAN-WORLD-BLEND.md W6; no SAVE bump, no terrain change, no GameAPI change)
- Water kind: shared/src/realm/grid.ts R_WATER = 255 (a FIXED index outside every palette; kindIndex now refuses a 255th palette entry), KIND_WATER flag (not solid), isRealmWater, kindOf -> 'water'. Never saved: shared/src/realm/pond.ts pondBaseChunk = makeBaseChunk (gen 1, golden hash unchanged) + the pond laid in; codec.ts decodeRealm / encodeChunk and client realmSync.ts syncChunks diff against THAT base, so an untouched pond decodes as water and no chunk or palette ever names it (a cell a trial player changed in the plot before W1 keeps its diff).
- Shape: pondOf(land {gen,seed,size}) = the W1 pond plot (4 x 4) + level = the lowest grass top in it; water one cell deep at level, air above in the plot columns (a hill there is cut). Surface REALM_POND_WATER_TOP 0.8 up in the cell (the bank grass top is 0.2 higher). RIM: REALM_POND_RIM 1 column round the plot is protected too (plots.ts protectedPlot answers 'pond'; the tavern wins where they touch).
- Walking: walk.ts open() refuses water like lava: never a stand spot, the stick stops at the bank (the body may hang REALM_BODY_R over it like any ledge, never drops in), paths go round. target.ts openCellProblem says taken (a block never fills the pond).
- Casting: pondCastSpots(g) = free stand cells edge-next to a water column, not water, at most 2 above the bank (the lakeLayout castSpots rule); nearestPondCast(g, from, waterCell); pondBobberCell; pondCastOk(g, body) = the API check (body within REALM_POND_CAST_REACH 1.3 of a water column, feet on the bank level). client/src/api/lakesideApi.ts fishStart: in the realm only from a pond bank (pondCastOk), else the lakeside as before; fishStep / fishStop / bankCatchResult unchanged.
- Water type: shared/src/realm/pondFish.ts newWaterSession('lake' | 'pond', ...) = newFishSession (same catch table, dip, reel); the pond multiplies waitMs by REALM_POND_WAIT_MULT 1.25 (PROPOSAL). GATE shared/src/balancePond.ts + test: fishPerHour('pond') <= fishPerHour('lake') (steady fishing model: about 347 vs 394 an hour), plus 2000 real seeded sessions. Raise the multiplier if it fails, never loosen the test.
- Look: client/src/three/realm/pondWater3d.ts = ONE mesh (a quad per water column, the lakeside water colours, shimmer + bank foam in the shader from world position + uTime; +1 draw call); realmChunks.ts adds / updates / disposes it; realmMesher.ts skips R_WATER cells (the bed and banks are drawn as faces to air).
- Hook: client/src/three/game/lakePlay3d.ts place.pond { fishing, tap(PondCast {scene, grid, from, water, walk}), press(), release(), update(dt, t), stop() }: walks to the bank cell with the realm walk, faces the water, casts with the lake fishing (bobber, line, fish bar, catch show in the realm scene). NOT WIRED in the realm yet (realm3d.ts / realmInput3d.ts belong to another worker): see the W6 report HOOKS NEEDED. Headless check: e2e/_w6pond.mjs.
- OPEN: an odd window size (a later land growth) moves the plot centre by one column and so the pond (W1 rule); the pond on the Travel map; GA5 pond shapes; the lakeside stays (owner O1).

## GOLD AS FURNITURE (EC6, coder 2 Dec; no SAVE bump, OFF behind GOLD_FURNI_ENABLED)
- Rules: shared/src/goldFurni.ts: GOLD_PIECES (from config/economy.ts GOLD_FURNI_LADDER, smallest first), isGoldPiece, goldPieceValue, goldPieceGems (= gold x GOLD_PRICE_GEMS), bagPieces, totalGoldValue (wallet + every owned piece, placed or not), exchangeGoldToFurni / exchangeFurniToGold (state, id, qty, at, enabled = GOLD_FURNI_ENABLED; qty 1..GOLD_FURNI_MAX_QTY 99; melt takes bag pieces only, oldest uid first), goldExchangeView. One applyChange per exchange, reason exchange (types.ts LedgerReason; ledger.ts NO_FIND_REASONS: no Book find, no xp).
- Data: shared/data/furniture/gold.json (registered in furniture.ts): coin_bronze 1, coin_silver 5, coin_gold 10, coin_bag 20, gold_ingot 50, gold_stack 200, vault_chest 1000 (PROPOSAL). Ranks common, common, rare, rare, ultra_rare, ultra_rare, legendary (the vault chest is then not tradeable while TRADE_LEGENDARY_ENABLED is false). placeIn both (hotel + tavern; the PlaceIn type has no hotel+shop+farm value). Appeal 0 / 0 / 0 / 0 / 1 / 1 / 2. Small pieces onSurface + freeOnSurface; stack and chest block one floor cell. Book: left out of the furniture tab (book.ts), source line Gold exchange.
- Client: GameAPI goldExchange / mintGold / meltGold + optional debugGoldFurni (client/src/api/goldApi.ts; the debug switch is a session variable there, never saved). 3D: client/src/three/models/gold.ts (GOLD_MODELS in models.ts HAND_MADE; metal = matLook rough 0.32 metal 0.55; <= 8 draw calls each, models/gold.test.ts). Panel: client/src/three/ui/goldExchange3d.ts + .css (PanelName goldExchange, set up in game/tavernHud3d.ts), confirm via ui/confirmBuy.ts (currency gold), item card hook ui/itemCard.ts setItemCardExtra (Exchange button on a gold piece while on; meta line worth N gold), inspect.ts line Worth N gold. Debug: Settings > Debug Gold exchange: +500 test gold. Look script: e2e/_goldshot.mjs <port> <outdir>.
- Room stars: roomScore adds baseValue / STAR_VALUE_DIV per piece (max 3 per type), so a vault chest (baseValue 50000) maxes a room's stars: OWNER OPEN (cap gold pieces there or accept "show off your gold").

## PERF 3D + PHONE QUALITY TIER (coder 2 Dec; ROADMAP 2.9, 4.6, 4.7; client only, no SAVE / GameAPI change; numbers docs/PERF-2DEC.md)
- Measure: e2e/_perf3d.mjs <port> [none|auto|high|medium|low] [gpu|swiftshader] [places] (tavern, realm ?world=one, crypt, mine at 360x780 DPR 2 and 1280x800; uncapped frames, 10 s idle + 10 s WASD walk; draw calls, triangles, programs, geometries, textures, lights, heap, JS kB, frame p50/p95/p99, render() CPU, shadow redraw %, top triangle groups in the JSON lines). Run it against a BUILD (vite build + vite preview on a free port): the dev server reloads on every file another worker saves.
- Tier: client/src/three/core/quality3d.ts (pure: QUALITY table, tierFromHints, tierAfterProbe, shadowRedrawNow, labels; tests) + qualityStage3d.ts (device pref localStorage ph3d:quality, URL ?quality= wins, hints from navigator, startup probe: skip 40 frames, median of 90, > 25 ms one tier down, > 45 ms Low; never up; off under ?e2e and once the player picks). High = the approved look unchanged (DPR 2, 2048 PCF, every light, antialias). Medium = DPR 1.5, 1024 shadow, 6 pooled lights, shadow at most 30 Hz. Low = DPR 1, no sun shadow, 4 pooled lights, no antialias. Antialias is fixed at context creation (the row toasts 'after a reload').
- Stage (core/stage.ts): createStage makes the control (stage.quality), scene.onBeforeRender runs the probe, the shadow dirty check and the light pool; scene.onAfterRender puts shadowMap.autoUpdate back to true so the realm / mine / crypt scenes (same renderer) keep automatic shadows. stage.shadowStats {frames, redraws} for e2e.
- Light pool (core/lightPool3d.ts): every non-shadow PointLight in the ROOM scene is hidden (visible = false, constant light count = no recompiles) and N pool lights copy position, colour, distance, decay and intensity of the N that matter most (intensity x nearness to the view centre, 25% keep bonus, 0.25 s fade on a swap). Owners keep animating their hidden lights (flicker, night glow); an owner setting visible = true is hidden again before the draw. Not used in crypt / mine / realm (their own scenes).
- Shadows on change (core/shadowDirty3d.ts): casterSignature over visible casters (matrices, geometry id + versions, instance matrices, skinned bones, shadow lights). Tavern finding: the idle avatar's breathing and the candle cones (castShadow) change every frame, so High still redraws 100%; the win needs a static/dynamic shadow split (PERF-2DEC next slices).
- FLAGS OFF (quality3d.ts): QUALITY_AUTO_ENABLED (off = Auto is High everywhere, no probe) and SHADOW_ON_CHANGE_ENABLED (off = shadow every frame); turn on after the owner judges Medium.
- Settings: Menu > Settings > Effects 'Quality: Auto (High) / High / Medium / Low' (game/settingsRows3d.ts, after the Effects row).

## LANTERN PILLS OFF (coder 2 Dec; owner)
Both HUD pills are off: tavernLife3d.ts only calls setupLanternEye3d, and three/main.ts only setupLanternGlass3d, when the flag in shared/src/config/tavernDeep.ts is true. Off = no button, no V / I / Alt keys, no cards; the inputRouter3d glass hook is simply not passed. Flip a flag to bring one back.

## DOOR GLITCH (coder, 2 Dec)
- Cause found: the back-wall piece behind an Inn door kept its chair rail (front +0.05), pilaster (+0.05) and window (glass +0.065, mullion +0.075, sill +0.13) while the door planks sit at +0.01..+0.07 with 0.03 gaps: rail line and lit glass showed through the door. Farm: hedge box (front +0.1) and bush balls through the garden door. Fix: client/src/three/room/doorCells.ts innDoorCells(room) = the door cells; world.ts wallPiece(doorway) skips rail, pilaster, window; farmScene.ts sets the hedge back (z - 0.3) without bushes there.
- Ruled out: depth precision (orthographic 0.1..ISO_DISTANCE*2.5, linear depth), doors and back wall cutaway (doors hide with the back wall, roomView.applyVisibility).
- Not done (out of time): Grand Hotel landing doorways stand DOOR_OUT 0.14 off the wall (hotelScene3d.ts): a gap visible from side yaws; with the plain wall fix they could go flush if the landing uses buildWorld. Realm tavern front / portal / shaft house doors: shots taken (r3d9-shots/doors-*-pc-realm-*), no glitch seen at that scale, not inspected closely. Phone viewport shots not taken after the fix. Harness: e2e/_doors3d.mjs <port> <tag> [pc|phone] (two frames per view + pixel diff).


## HUD SHIFT FIX + PLAN RIGHT CLUSTER (ui 2 Dec)
- --ft-bottom (the guide lane) is written ONLY by guideCard3d.ts syncLane() from the card box AFTER drawing (guideLane3d.ts guideLaneBottom), plus a ResizeObserver on the card and a MutationObserver on #ui style (the hidden 2D firstTenGuide card may write 0px). Thumbnail crops: charMaker/thumbCrops.ts cropFor(crop, Proportions). Narrow hotbar (<= 420 px): --slot = min(44, (100vw - 16 - safe sides - 21) / 8), gaps 3 (punchToggle3d.css). Regression: node e2e/_quests-shift.mjs on a build served at :4191.
- PLAN (owner 2 Dec, NOT STARTED, usage stop): one top-right cluster under the top bar: compass/rotate (folded on short screens), Worlds, Catalog (Shop), Build, 44 px Lantern Dark discs, safe-area; emotes, Look around, phrases and other secondary buttons into ONE actions button that opens a tile popup in the gameMenu3d tile style (T key etc. kept, every function in 2 taps); punch toggle stays at the hotbar left end; freeArea.ts STACK numbers then move to the top-right; extend e2e/_quests-shift.mjs with overlap checks and an emote-wheel click; update the CLAUDE.md 3D HUD line.
- DONE INSTEAD (ui 2 Dec, owner real-phone review + audit; SUPERSEDES the plan line above, the corner stack stays bottom-right): HUD CUT. Right edge = the COMPASS alone (core/rotateControl3d.ts, top 56 px, 36 px drawn disc in a 44 px box; turn buttons removed: twist / right-drag / Z C) + the corner stack Worlds / Catalog / Build (STACK_H 168 unchanged). Emote button hidden (hud3d.css `.hud3d-col .em3d-btn`), opened by the Menu tile 'Emotes' (main.ts hud.addToMenu, HUD_ICON emotes = smile), T and the chat drawer's wheel button. Catalog stays in the column (owner) and the guide highlight 'catalog' still points at it.
- STICK (2 Dec): no resting ring (stick3d.css hides .st3d-rest, frame() keeps it hidden); the base/thumb show only once the thumb DRAGS (>= TAP_MOVE_PX) or HOLDS (TAP_MS timer), fade in 0.12 s; a quick tap in the stick zone in a room goes through gestures.ts stickTapRoute('room') = 'act' -> inputRouter3d roomTap (the normal tap: serve a guest, use, sit, walk; empty floor follows Move with). Realm keeps walk/none, runs act. moveMode.ts defaultMode = 'both' in every orientation (owner 1 Dec).
- 360 px: under 389 px the 6th hotbar slot hides (`[data-index='5']`, punchToggle3d.css) so 7 cells are 44 px; under 421 px "Lv N" is a badge on the chip's lower right (hud3d.css). Item tip: inventory3d.ts tags filled hotbar slots (tipItem) + attachItemTip(hotbar); a still hold opens the card at 350 ms and the 500 ms long press then does NOT move the slot to the bag while an .item-card is open (the drawer still moves it).
- OWNER PHONE fixes (FIXLIST OWNER PHONE 2 DEC): .service-tags / .regular-tags hide while a panel, the chat or the bag drawer is open and in realm / mine / crypt; edge chips use freeArea.ts edgeArea (right inset ROTATE_W 56, tested); phone reel (.fish-bar) left-aligned, ends 64 px from the right; toasts sit above it while it shows (bottom + 212 px); pinned guide card frameless; realm Action/Jump = icon + word (punch / stack / sprout by label, jump), stacked in one column; run Dodge = pixelIcon('dodge'). Probes: node e2e/_hudfit.mjs (4 sizes: cells >= 44, chip vs sign gap with 123,456 coins + Lv 30, button overlaps) and node e2e/_ownerphone.mjs (412x915 + 360x780: Book, emote tile, reel + toast, pinned guide, realm), both on a build at :4191.

## TRIP LINE + EXIT CARD + HAUL VALUE (3.1 DP9, PW10 exit card, FPW4; coder 2 Dec; no SAVE bump, no GameAPI change, display only)
- Rules: shared/src/tripLine.ts (+14 tests). pickTripGoal(player, mine|crypt): mine = the NEXT forge piece per slot (weapon, armor, pickaxe, rod, axe; forge.ts nextPiece) closest to done, bars owned + floor(ore / FORGE.orePerBar); crypt = a crafting-tab recipe whose inputs ALL drop from a crypt loot table (fish tank etc. excluded), style recipes already unlocked skipped. Closest = highest have/need (each input capped at its need), ties: smaller need, then data order; finished goals skipped, null = nothing left. tripProgress(player, goal, bagMaterials?) adds the run bag ("+N this trip", "all N bars, forge it at home"). haulValue(bag): ore = max(own, bar value / 3), crop = max(own, best share of a dish (food value x n / total inputs) or a brew (value x mugs x n / total)), else baseValue, furniture baseValue, + bag gold + gems; rounded (to 5 from 100); lifted = cooked/forged beats plain. Display only, nothing pays.
- 3D: three/core/tripCard3d.ts (+4 tests): the goal is picked ONCE at entry (player snapshot, run bag kept apart) and kept for the trip. Entry questions (crypt3d / mine3d askEnter, realm shaftHouse3d doors) add "Aim: ..."; run HUD line "Goal: ..." under the floor/depth (cryptHud3d / mineHud3d trip(), classes crypt3d-floor|mine3d-depth + run3d-trip; redrawn only when the bag changes); exit choice and result card get notes (ui/runScreens.ts showExitChoice o.notes, showRunResult 5th arg; class run-trip-note): "For: ...", "This bag is worth about N coins cooked or forged.", on death also "Lost: worth about N".

## EC3 ANTI-INFLATION GATES + EC4 SIMULATE (coder 2 Dec; ROADMAP ECONOMY EC3 + EC4; no SAVE change, no game number changed)
- Files: shared/src/balanceFaucets.ts (maths), shared/src/balanceFaucets.test.ts (36 gates), tools/simulate-economy.ts section "EC3/EC4" (npm run simulate). balance.ts: lineRunGoldPerEvent exported; guestGoldPerHour gets a 6th param arrivalMult (default 1, the tavern night).
- Gate limits are TEST limits in balanceFaucets.ts (not game numbers): ceiling = approved ECON-1 hour (466 / 570 / 785) x 1.15; WORST hour (best house bonus + favourite regular on every sale, back-to-back nights, full reserve cellar, crypt round 2, commission day cap) <= 1.5 x ceiling; a daily faucet (claw pile, commissions) <= 50% of ONE mixed hour (commissions also <= 10%); one-off sinks (catalog once + styles + room/farm upgrades + cellar = 8074 gems) absorb >= 10 h of mixed income at every stage and all income to level 12 (~3542).
- Per faucet: regulars ride the house cap (exhaustive price 1..400), worst guest share 48.4 / 47.4 / 47.8% (gate 50%); On the house <= 3 renown a night <= one guest's base renown; nights add 0 money (supply-limited at every stage, gate <= 10%); claw prizes inCatalog false, special pile 185 item value/day (decor, never gems); crypt round 2 (DUNGEON_ROUND = 2 is live but balance.ts models round 1 for new/level 3): new 110.9 -> 200.2 crypt gems/h, wallet 534 vs ceiling 535.9 (TIGHT); realm terrain 0 gems; plant cap is no gem loop (harvest gems < net seed cost: turnip 1.8 / 2.8); gem stacks keep totals (0..5000 exhaustive + fast-check); gold pieces baseValue = gold x 50.
- Findings for the owner (no gate, OPEN): digging the realm start land gives ~11,268 item value in 55 min (items only today; with trading EC7 this is a large item faucet); after level 12 only packs/keys/fees sink gems (EC10 sink ladder); crypt round 2 at new is 0.3% under the ceiling.
- LIVE ROUND IN THE MODEL (coder 2 Dec, later): balance.ts cryptRound(stage) = config DUNGEON_ROUND at EVERY stage (was: round 1 for new/level 3, round 2 at level 8); activities() crypt lines, runsPerHour and balanceXp cryptXp floors follow it. No game number changed. Result (round 2): mixed BG9 gems/h new 175.4 -> 214.7, level 3 222.2 -> 246.0; wallet/h new 445.1 -> 534.4 (ceiling 535.9, 0.3% headroom), level 3 530.0 -> 576.7 (ceiling 655.5); wallet guest share new 48.1 -> 40.1%, level 3 46.5 -> 42.8%; gold mix guests/dungeon new 78/22 -> 66/34, level 3 79/21 -> 74/26 (best kitchen new 68%); first pack new 31 -> 26 min; xp mixed new 205.5 -> 234.7 (target 110; crypt now biggest at 29%); income to level 12 3542 -> 3504. All gates pass; level 8 unchanged. cryptRound2Mixed round1 (= the model) now equals round2 (guard test). ASSUMPTION to check: a level 1 player clears round 2 (skeletons, mimics, the Bone King 0.5/h) at 4 runs/h.

## ICONS R7b + R8 OUTLINE (artist 2 Dec; docs/RESEARCH-ICON-STYLE.md, ICON-AUDIT R8)
- Scripts (repo root): art-src/ui-icons/r7-drinks.mjs --live (58 drinks/tiers/dishes), r8-outline.mjs --live (lit outline on ui/icons + family items, always from the old/r8 backup), r8-actions.mjs --live (punch/jump/dodge), r8-sheet.mjs + outline-sheet.mjs <tmpdir> (sheets). outline.mjs softenPx(px,w,h,variant) is the one converter; family.mjs toPng calls it (env ICON_OUTLINE=ink2 for the old look).
- Wiring: ui/itemIcon.ts caskIconUrl -> <drink>_<tier>.png first; three/core/familyIcons.ts list + literal glob (must match; test). Code fallback icons (render/iconPixels.ts): shadow side mixDark(fill), lit side shade(fill,0.55), no pure ink (test checks a dark edge exists).
- 0 PixelLab generations (LEDGER).

## ITEM TIP (3.15b, 2 Dec)
- client/src/ui/itemTip.ts: tag an element with tipItem(el, itemId) (data-tip-item) and call attachItemTip(root, host) once on its container (delegated, WeakSet-safe). Hold ITEM_TIP_MS 350 ms without moving 8 px opens openItemCard; the following click is swallowed. Tagged: catalog cards (hats excluded), trade bag slots + offer rows, claw prize rows, commission cards, bar Serve/Menu rows, bag drawer cells, order chips.
- itemTradeNote.ts: card line from shared lineBlocked (bound claw prizes, legendary while TRADE_LEGENDARY_ENABLED false).
- Hooks left: hotbar slots (ui/hotbar*: long press already starts a drag, so tip needs the mouse-still / touch-no-drag case decided by the UI worker) and 3D room drops (need a raycast hold in roomDrops3d).

## RUN 3D-5 LEFTOVERS (coder 2 Dec; ROADMAP 1.9e/f/g + 1.11, FIXLIST RUN 3D-5 #4 #10 #12-#14 #16-#18, TESTER 2 DEC #9; no SAVE bump, no ranked numbers)
- Crypt (#10): crypt/cryptLayout.ts lowWall(h) (stub 0.18 or front 0.42) + canSee(map, a, b, solid) (0.2-unit line samples; end cells and solid-prop blocks never block). cryptMap3d.ts draws low walls in their OWN instanced mesh (+1 draw call) with lowCapTexture: near-black inside, bright top-left rim (a cut-away, never a floor tile or table). cryptMobs3d.ts shows an enemy only when lit AND canSee from the avatar (the light radius went through walls).
- Drops (#4): core/itemColor.ts colorLuminance + readableColor(hex, DROP_MIN_LUM 0.32: mixes toward white until the luminance is reached; lighter colours unchanged); mine/mineMobs3d.ts dropModel uses it (crypt, mine, room and realm drops), emissive 0.25 -> 0.35. Only obsidian, cinder block, night pearl, top knot seed were under it after the itemColor fix.
- Guests (#12): tavern/guests3d.ts guestGapOffset (draw-only, GUEST_BODY_GAP_PX 18, eased at 10/s; seated guests never move); tavernLife3d passes me.pos to guests.update.
- People shader (#13 #14): people/blocky/rim.ts WHITE_DIM 0.22 (near-white albedo after the vertex colours, smoothstep on the min channel 0.55..0.9) and PEOPLE_FILL 0.12 (warm lift of every figure's own colours). Tested on a stub shader (rim.test.ts).
- Stove (#16): shared/src/slotRecipes.ts slotShadowed(id): a free-slot variant with EXACTLY the inputs of a fixed food.json dish is left out of the cooking list (ui/cookingPanel.ts). Today: root_roast_turnip, root_pot_beet, root_pot_leek, fruit_glaze_berry. Ids stay valid everywhere else.
- Night card (#17): tavern/nightText.ts bestSeatName(uid, here, tavernItems); night3d.ts keeps the tavern's items on enter, leave and showCard (the card can open on the farm).
- Guide (#18): shared guideV2ForPlayer(state, level) + config GUIDE_V2_VETERAN_LEVEL 2: an untouched active guide of a level 2+ player = legacy done; game/progress3d.ts checks it on every player refresh and also skips the old first-ten guide (ui/firstTenGuide.ts skip()).
- Camera (TESTER 2 DEC #9): core/firstView3d.ts phoneZoomCentre(arrival, focus, work, avatar): a room switch's phone zoom-in centres the avatar; only the boot first view uses the start focus / work box.

## RIDDLE ORDERS + WHOLE ROUND (2.13 / GP2, coder 2 Dec; owner Q30; no SAVE bump, all new fields optional)
- RIDDLE (shared/src/riddle.ts, data shared/data/riddleTags.json): a seated table guest whose id hashes to 0 mod RIDDLE_EVERY 8 (riddleHash, independent of the regulars id rule; never a regular or bar guest; no rng, so the rng stream and the chosen orders are identical with riddles on or off) orders normally (price rule, same item, same price), then the order gets GuestOrder.riddle { clues, text, answer, seat }. Clues = the FEWEST tags (max RIDDLE_MAX_CLUES 3, at least one said as a yes; yes-tags first, then tags only others have, in data order) that fit the wish and NO other menuOffer; no riddle when fewer than RIDDLE_MIN_OFFERS 3 different tag sets are on offer or no unique set exists (fast-check: unique + minimal).
- TAGS: drink/dish (derived), warm/cold + taste per base drink/dish and per free-slot template (data), crop tags from the inputs (ground/orchard/woods, colours, hot, honeyed, glowing), lake (fish input), spoon (bowl icon), aged (cask tiers). Words per tag (yes/no) + sentence starts in the JSON; text = "<start> <frag>, <frag>." picked by the guest id.
- UNGUESSED = riddleOpen(order): requestServe refuses, grabAll / serveRoute / guestsWaitingFor / guestsTrayCanServe skip it, ordersStrip chip has riddle (text) and is never ready; the wish stays reserved on its tap/stash. 3D guestPose.wantedItem hides the item marker.
- GUESS (shared/src/riddleGuess.ts; GameAPI riddleChoices / guessRiddle, client/src/api/tavernApi.ts): choices = menuOffers with the guest's own reservation freed; the guess becomes a normal order for that item (makeOrder with the stored seat gems and the week's cravings), then guessRiddle queues it like a tap (serveGuest). HIT = fits every clue (also another item that fits after a menu change): + riddleTip = max(1, round(price x RIDDLE_TIP_RATE 0.25)) in coins (outside the house cap) and + RIDDLE_RENOWN 2 (PROPOSAL) in order.renown. MISS = that item at its normal price, nothing lost, patience unchanged. Event { t: riddle }.
- WHOLE ROUND (shared/src/wholeRound.ts): TavernState.trip / tripServed (optional): pourOrder / pickUpOrder call tripOnLoad (a load after a delivery = the next trip); deliverOrder -> noteDelivery stamps Guest.servedTrip. A table group (same groupId, not bar, not leaving) of >= WHOLE_ROUND_MIN 3, all eating, all on the same trip, none with order.round yet = a round: WHOLE_ROUND_RENOWN 3 each (PROPOSAL) + WHOLE_ROUND_TIP_RATE (0 = renown only) in coins; order.round marks it (once). deliverOrder returns round; tavernApi emits { t: whole_round, guestIds, tip }.
- GATES (shared/src/balanceRiddle.test.ts): worst case every riddle solved and every 3-group a round at the worst rounding (riddle tip/price max 0.3 at price 10): typical mixed hour + extra <= EC3 ceiling, worst hour + extra <= 1.5x, guests share <= maxWalletSourceShare. The NEW stage model menu (root ale + roasted turnip) has 2 things, so no riddles there; its mixed hour is 534.4 vs ceiling 535.9, which is why the whole round pays no gems (tip rate 0) for now.
- 3D (client/src/three/tavern/riddle3d.ts + riddleText.ts): a '?' sprite over riddle guests (per frame from guests.headOf), strip chip '?' + words in the title, the guess sheet (panel 'riddle', one button per choice with icon + name, RIDDLE_HOW line), toasts guessLine / wholeRoundLine, the table cheers + foam bursts on whole_round. tavernLife3d serveTap opens the sheet for a riddle guest. The bar Serve tab (ui/menuPanel.ts) shows 'A riddle' + the words + Guess.

## C6 SINGER + VISITORS (coder 2 Dec; PLAN-WAVE-C C6, D-GT9, FH3, NC-1; owner Q80; no SAVE bump)
- SONG (shared/src/song.ts, config/visitors.ts): the client clock (client/src/api/visitorsApi.ts stepSongs, called in LocalGameAPI.update after stepTavern) runs endSongs + maybeStartSong(state, at, rng, playerHere): once per SONG_CHECK_MS 60 s (TavernState.songCheckAt), 3+ seated guests, no song running, chance 0.2 (night 0.5); the singer is an eating table guest (a sing-along odd guest or a song-wishing notable first). Guest.song { untilMs, state } runtime, SONG_MS 20 s. joinSong(state, id, at, seats): SONG_RENOWN 3 x table mates (same tableUid, max 4), SONG_TIP 1 gem into the singer order coins + order.tip at most once per SONG_TIP_GAP_MS 12 min (TavernState.songTipAt), night.songs++ (NightCard.songs, nightSongLine), every seated visitor gets sang. hushSong: every open order +SONG_HUSH_CALM_MS 6 s, song ends. Events: TavernClientEvent song start/joined/hushed/end.
- GATE (balanceFaucets.ts songGemsPerHourMax / songWorstShare, test EC3 C6): at most 5 song gems an hour <= 1% of the focused guest gems (528 / 697 / 1136 per hour) and the wallet gate holds. The plan had no tip gap: 60 tips/h failed the 1% gate, so the gap was added (OWNER OPEN, PROPOSAL).
- NOTABLES (notables.ts, data/notables.json): 12 rows (fromRank 4/5/6, lookSeed, lookNotes for the artist, wish, wishText, lines arrive/wish/met/plain). TavernState.notable { id, week, met, lastVisitAt } (optional); refreshNotable/nextNotable: fixed data order after the current one, rows open at the rank, unmet first; never expires; once met a new UTC week brings the next. Met = Player.seen notable:<id> (no Player.notablesMet field: seen keeps it without a SAVE bump), +NOTABLE_RENOWN 60, first ever = furniture visitors_book (data/furniture/visitors.json, ledger renown, Book source Notable guests). Wish kinds: family (template or slot family + ids), item, tier (or better), perfect, seat (tier at arrival), pair (they order twice: visitorOrdersAgain), song (sang), craved.
- VISITORS (visitors.ts + visitorsLive.ts, hooks in guests.ts): arriveSpecials at the guest timer: a LONE table guest while the player is here becomes pickVisitor: notable (retry NOTABLE_RETRY_MS 15 min) > botanist (rank 2, BOTANIST_COOLDOWN_MS 3 days, an unfound special recipe left, a dish on the menu: botanistDish = sorted dishes by day) > critic (rank 3, CRITIC_COOLDOWN_MS 7 days); one visitor at a time; regulars skip a visitor. Settle: visitorOffers steers, else the wish line. deliverOrder: noteServed. Leaving happy: visitorLeaves judges and rewards; TavernEvent visitor { kind, id, name, met, gift, hint, review, renown }. Botanist page = Player.seen hint:<result> (nextHint: first SPLICE_RECIPES row not found and not hinted). Critic = TavernState.critic { menu, comfort, service, stars, quote } (menuScore by breadth, comfort 1/3/5 by seat tier, service 3 +1 perfect +1 never called out). TavernWorld.visitors / oddGuests switches (tavernTest turns both off).
- NC-1 ODD GUESTS (guestKinds.ts, data/guestKinds.json): 5 characters, |id| % 5 === 2 (not a lone regular id), own look seed + arrive/leave lines, tipsy_bard sings first. Cosmetic.
- API + 3D: GameAPI getVisitors (VisitorsView: chalk, rows, critic, hints, song) / joinSong / hushSong (client/src/api/visitorsApi.ts). three/tavern/visitors3d.ts: star name tag (visitor-tag), Join / Hush chip 48 px over the singer (song-chip), leave toasts, Visitors fold in the Menu panel. Not seen in a browser.

## WG1 TREE RULES (coder 2 Dec; docs/PLAN-WORLD-GAMEPLAY.md 3.1; no SAVE bump: GameState.realm.trees is optional)
- Files: shared/data/trees.json (oak, birch, pine, willow nearWater, rowan rare: growMs, saplingValue, icon), shared/src/treeData.ts (TREE_DATA, saplingOf, treeKindOfSapling, isSaplingId; no imports so materials/seeds read it), shared/src/config/realmTrees.ts (all tree numbers, re-exported by config.ts), shared/src/realm/trees.ts (rules), shared/src/balanceWorld.ts (+ .test: gates), client/src/api/realmApi.ts (realmChop, realmPlantTree, getRealmTrees; LocalGameAPI.realmChopAt = the axe clock, session only).
- Wild trees: wildTreesOf({gen, seed, size}) is pure + memoised, every candidate from its own hash (hash2 with a salt), home grove tries up to 8 centres (the first with >= 7 trees, else the best), 3 outer groves (3 tries each), 3 lone trees; spacing Chebyshev >= 2, no tree within 3 of the doorstep, on or next to a plot (protectedPlot over the 3 x 3), within pool r + 2, outside the window; max REALM_WILD_TREE_MAX 30 at any land size. Gen 1 only: another gen returns [] (gen 2 must bring its own list: HOOK). A wild tree stands only while its host is the base grass and the 2 trunk cells are air (no tree on a changed column). 50 seeds: 8-20 wild trees in the 24-wide start land, 20-28 at 64.
- Saved: realm.trees[hostKey] = { kind, hits, felledAt } (touched wild), { kind, plantedAt, readyAt, hits } (planted), { gone: true } (later). Stale records (stump time up, or 0 hits) are pruned on the next chop. saveRepair drops records of an unknown shape or kind.
- Chop: chopRealmTree(state, g, host, at, lastChopAt, rng, body, ground) -> no_tree / reach (to the trunk cell host+1) / regrowing (stump, leftMs) / growing (planted not grown) / cooldown (chopCooldownOf) / hit / felled. Felled: woodcut fellRoll (wood + resin/amber/golden acorn by rank), sapling (wild REALM_SAPLING_WILD_CHANCE 0.35; planted 1 + 0.1 and the tree is GONE), ledger 'chop' note "<kind>@realm@x,y,z", grantXp tree (2), gems REALM_TREE_GEMS 0; ground = realm drops at the trunk (popRealmBreakDrops). Wild stump = REALM_TREE_REGROW_MS 20 min x the Wanderer factor (treeRegrowMsOf / TREE_REGROW_MS).
- Planting: a sapling (seed item, group 'seed', seedGrows = wood, not spliceable, not a starter, never in rooms: farm.ts plantProblem 'wrong_room') on a soil host (realmSoilHost: grass, dirt, rich soil) with 2 air cells above, no plant, no tree within spacing (tree_space), under REALM_TREE_CAP 30 planted (too_many_trees). Stages: sprout (first third, blocks 1 up), young, grown (blocks REALM_TREE_HEIGHT 2 up); only grown is chopped.
- Guards in the other realm rules: placeRealmBlock refuses a trunk cell ('tree'), hitRealmBlock refuses a tree's host ('tree'; realmHit in the API routes it to realmChop), plantRealmSeed routes saplings to plantRealmTree and refuses a crop on a tree host. New RealmProblem values: tree, no_tree, regrowing, growing, tree_space, too_many_trees. New RealmResult kinds: chopped, felled, tree_wait, tree_planted.
- Gates (balanceWorld.test.ts, 50 seeds x sizes 24..64): wood/h = min(regrow ceiling, steady pace: swings at AXE_COOLDOWN_MS + 2 s walk) x 2.5; lakeside = 8 x 12 x 2.5 = 240/h; land wild <= 240 (30 x 3 x 2.5 = 225 at most); cap full (+30 planted at 45 min) <= 360; lineage 1.1; new sapling value/h <= 15% of fell value; gems 0. Book source of saplings: 'Felling trees in your realm'.
- OPEN: trunks do not block WALKING yet (walk.ts reads only the grid): realmTreeTrunkCells / realmTreeTrunkAt is the hook; kind extras (birch bark, pine cone, rowan berries) need new materials + icons; willow (nearWater) waits for gen 2 water; fruit trees and the sapling splice are WG11.
## WG2 TREES 3D (coder 2 Dec; client/src/three/realm/realmTrees3d.ts + .test.ts)
- One InstancedMesh per look (kind:stage:fruit) holding only the trees in column chunks (REALM_CHUNK) whose padded box is in the camera frustum (checked every 150 ms); rebuilt when treeSignature (key, kind, stage) or the chunk set changes; draw calls = looks in view (headless: 10-12 trees, 2-3 looks). Re-read via getRealmTrees every 4 s and after every realm refresh / preload.
- Sway: TREE_SWAY.time per frame, amp 0.04 or 0 for prefers-reduced-motion. Hit ('chopped'): jiggle JIGGLE_MS 150 + leaf burst (treeLeafColors through RealmFx.burst) + 'planks' voice + axe in hand 1.5 s; 'felled': a one-instance mesh falls FALL_MS 600 away from the avatar (fallMatrix) while the stump shows; 'tree_wait' toasts the time left.
- Input: realm3d press = trees.press(at, input.pick(at)) || input.press(at): the empty hand (or an *_axe id) on a tree nearer than the picked block chops at once (act 'chop' -> api.realmChop, walks closer on 'walk'); held repeats every CHOP_REPEAT_MS 410. A sapling tool plants through api.realmPlantTree. Tree refusals in REALM_REFUSALS.
- Walk hook: shared/src/realm/walk.ts setRealmTrunks(g, cells) / trunkAt: trunk cells (grid object property, cells untouched) block standable + fits (tap-walk paths, grounded stick); API realmStand/realmWalk/walkCloser use realmApi.walkGrid. OPEN: jump.ts airborne `open` ignores trunks.
- Check: e2e/_trees-ingame.mjs <port> <out.png> (412x915 + 360x780, 0 errors, trees drawn); a real tap on a tree walks closer and chops (412x915: hits 1).
## WG2 TREE ART (artist 2 Dec; docs/PLAN-WORLD-GAMEPLAY.md WG2; rules CH1-CH8 of docs/ART-FURNITURE-3D.md; no SAVE, no data)
- File client/src/three/models/trees.ts (+ trees.test.ts). Art kinds TreeArtKind = oak | pine | birch | fruit | giant; stages TreeStage = sapling | young | full | stump; fruit look TreeFruit = apple | pear | plum | rowan | blossom | none (fruit kind only; default apple at full, blossom when young).
- Shape language: every part is a BLOB = a tapered rounded block (squircle rings of n = 12 / 8 / 6 points, soft dome ends, SMOOTH normals) or a column (r 0, flat ends). Colour per vertex from a 3-step ramp by slope (n.y > 0.62 light, < -0.3 dark, else mid). Leaves: oak forest/green/lime, pine pine/forest/green, birch green/lime/butter, fruit forest/green/lime, giant forest/green/GOLD (landmark, owner look open). Bark: oak/fruit/giant walnut/oak/sand(tan), pine walnut/oak/clay, birch sand/cream/white with dusk/slate/steel marks. Never outline/ink (test).
- Sizes (blocks, y 0 = the host top, trunk on (0,0,0)): full oak 2.75 tall (r 1.3), pine 3.04, birch 2.9, fruit 2.14, giant 4.0 (canopy about 3.6 wide: give it room, the trunk cell is still 1); saplings 0.75-0.9 (x1.4 so they read on a phone), young about half, stumps 0.35 (giant 0.6). Tris: full 416-592, every geometry <= TREE_TRI_BUDGET 600 (test).
- API (the realm view needs nothing else): treeLook(view) -> { kind, stage, fruit } from a RealmTreeView (WG1 kinds: oak, birch, pine; rowan -> fruit 'rowan' berries; willow -> oak until its own art); treeGeometry(kind, stage, fruit?) = the cached geometry (never dispose; attributes position, normal, color (linear), sway 0..1; userData height, radius, tris); treeMaterial() = the ONE shared MeshStandardMaterial (vertexColors; onBeforeCompile sway, phase from the instance position); TREE_SWAY.time.value = seconds each frame, TREE_SWAY.amp.value = 0.04 (0 for reduced motion); treeVariation(x, z, salt?) = { yaw (8 steps +- 0.15), scale 0.9-1.1, lean <= 0.05, leanDir, tint near white } seeded by the cell; treeMatrix(x, y, z, v, out?, fall 0..1) = the instance matrix (fall tips it about its foot); treeLeafColors(kind) for the leaf burst; treeMesh(...) = a single Mesh (gallery, landmarks).
- Dev gallery: client/three-models.html?trees=1 (row 0 = BEFORE outdoorKit leafyTree, rows = kinds, cols sapling/young/full/stump + 2 InstancedMesh copies), &tree=oak:full (one tile). Tiles: `TW=360 TH=420 ZOOM=64 PORT=<vite> node e2e/_trees-tiles.mjs <dir> oak:full,pine:full`; overview `node e2e/_trees-shot.mjs out.png 40`. Sheet docs/art-sheets/trees-r1.png (phone scale 64 px per block = the realm camera at 780 px tall, night, close-up 100-110).
- Own critic pass (r1): silhouettes read at phone scale (oak round, pine cone, birch slim white trunk, fruit red dots, giant huge + roots), 3 tones show by day; fixes applied: canopy pancakes -> puffier blobs, octagon gems -> squircle smooth, floating fruit -> on the canopy skin and bigger, saplings x1.4, stumps bigger, oak stick branch removed, blossom pink, flush on the host block. Left: at NIGHT pine and the old tree both go near-black (the realm night light decides; no outline colour is used), the fruit reads as red gems not round apples (6-point budget), the giant hollow is not visible at phone scale, the gold giant crown is loud (R5: big saturated area; owner call).
- HOOK (three coder, three/realm/realmTrees3d.ts): one InstancedMesh per (kind, stage, fruit) used in view, castShadow on, count = trees of that look; matrix = treeMatrix(x + 0.5, y + 1, z + 0.5, treeVariation(x, z)), setColorAt(tint); tick TREE_SWAY; hit = shake one instance (matrix jiggle 150 ms) + leaf burst in treeLeafColors; felled = fall 0 -> 1 over 600 ms then the stump look; draw calls = distinct looks in view (about 6-10 typical).

## REALM GEN 2 (coder 2 Dec; WG6 core; docs/PLAN-WORLD-GAMEPLAY.md 1.2, RESEARCH-ONE-WORLD-DESIGN R1-R9, RESEARCH-ONE-WORLD-TECH; no SAVE bump)
- Files: shared/src/realm/gen2/imath.ts (integer hash, rng, fixed-point value noise 0..1023, isqrt, heap), layout.ts (template pick + mirror, the HOMESTEAD stamp in door-relative columns, absRect), world.ts (world2(seed) builder + cache, cell2, ground2), world.test.ts; data shared/data/worldLayouts.json (5 templates: river_bend, lake_shore, hill_terrace, forest_clearing, cove).
- INTEGER ONLY: no float trig/hypot/sqrt/random in gen2/ (bit-identical on server and every browser). Gen 1 code is untouched; terrain.ts only dispatches gen 2 to world2 (golden d881360c unchanged).
- Footprint per generator: grid.ts footprintOf(gen) (gen 1 REALM_MAX 64, gen 2 REALM_ISLAND_W/H 96), basePaletteOf(gen) (gen 2 = gen 1 kinds + REALM_GEN2_KINDS: t:sand t:path t:tilled t:fence t:cobble t:planks t:thatch t:brick t:clay t:moss t:heath, indices 6..16), realmWindow(size, foot); codec chunksOf(gen), startSizeOf(gen) (gen 2 = the whole island), newRealmTerrain/newRealm(seed, size?, gen?); saveRepair accepts gen 1|2 with that gen's palette prefix and chunk bounds; plots.ts tavernPlot dispatches on land.gen === 2 (PlotLand.gen optional); kinds.ts aliases (sand/path/tilled/moss/heath break as dirt, fence as planks, cobble as stone; never a splice-only block).
- Switch: config REALM_GEN2_ENABLED (false) -> REALM_GEN. Old realms keep their saved gen forever.
- Build order (world.ts): island squircle (sea ring 6, coast wobble 4, cove) -> only land joined to the door -> pad flat (homestead x -10..10, z -6..10 around the door) -> lake circles (depth 1-3) + river (plus brush along the template line, depth 1) -> heights (template hill blobs terraced every `step` cols + noise 40/16; max +5, +2 within 16 of the door, pad blend over 5, banks step up from water, beaches flat) -> slope limit (every land step <= 1) -> sites (shaft 3x3, gate 5x3 snapped inland, one landmark per region: standing_stones / watch_ruin / cairn / ruined_mill, lava_vent >= 30 from the door; flattened to their lowest column; >= 10 apart) -> dock (3 plank cells over the lake) -> paths (Dijkstra from the porch, 2 wide, 1-block steps, plank deck over river) -> regions (meadow < 18 from the door, else nearest region centre, dithered) -> column kinds -> stamps (field fence + bed, well with water + roof, signpost, landmarks, gate posts + lintel, vent) -> tree SPOTS (3 framing, 5-7 groves of 6-14, 8-14 lone; never on path/plot/site/pad/beach/water, >= 6 from the door, Chebyshev >= 2 apart; kind by region: oak, birch, pine, willow near water in the marsh, rowan) -> boulders (t:stone blocks) -> pieces (lantern posts, woodpile, reeds, flower patches) -> CHECK (BFS from the door with 1-block steps to every site door + field + pond; no lava within 16) else next detail seed (max REALM_GEN2_TRIES 8).
- Measured over 200 seeds: 0 check failures (attempt 0 always), land 62-67%, lake 64-103 cols, trees 48-98, 3 landmarks, flat buildable in the 40x40 claim 911-1288 cols, ~20 ms per world (Node).
- World2 exposes for the client and other slices: trees (TreeSpot, y = host block like trees.ts keys), pieces, sites (kind, plot, door, level, theme), regions, surface (0 sea 1 land 2 lake 3 river), path, claim (centre 48x48, data only).

## OW1 WORKER MESHER + OW4 INSTANCED PROPS (coder 2 Dec; docs/RESEARCH-ONE-WORLD-TECH.md 7 + 9; no SAVE, no rules, same look)
- Files (client/src/three/realm): realmMeshCore.ts = the pure mesher (the old meshChunk maths line by line) on a PADDED SLAB (chunk + 1-cell border, realmMesher.ts chunkSlab reads it through the grid's window rules) and a LOOK TABLE (realmMesher.ts lookTable: solid flag, stair facing, top/side colours per palette index; rebuilt when the palette grows), plus packMesh and the worker protocol (handleMeshMessage, tested). realmMeshWorker.ts = postMessage glue only (bundle 4 kB: no three, no shared barrel). realmMeshPool.ts = ONE module worker per page, shared by every chunk view; it fails ONCE for good (no Worker, load error, onmessageerror, a job unanswered 3 s) and every view meshes on the main thread again; ?mesh=main forces that. realmMesher.ts keeps meshChunk (world-coordinate arrays, the old tests), touchedChunks, rayBlock.
- PACKED VERTEX (19 bytes): position Uint16 x3 = (world - chunk origin) x POS_Q 100 (mesh at the origin, scale 1/100; every corner is a multiple of 0.01, so exact), normal Int8 x3 normalized, colour Uint16 x3 normalized = colour / COL_MAX 2 (the solid material colour is COL_MAX: AO x tone x lip can lift a channel over 1), uv Uint16 x2 normalized; lava has no colour attribute (its material has no vertex colours). Index Uint16 (Uint32 past 65535 vertices). Buffers are TRANSFERRED back from the worker.
- UPLOAD RULE: every flush that sends jobs makes ONE BATCH (one edit: 1 chunk, up to 4 at a corner; the entry: the whole land); at most one finished batch goes on screen per frame, whole, so a border edit never shows a one-frame hole. A chunk sent again leaves its old batch (old answers dropped by seq). The first land goes up as soon as the worker answers (also before the frame loop runs: WG3 preload). ChunkView adds workerMs, mode, queued, whenReady(ms), rebuildAll() (async: main + worker ms per chunk); realm3d e2e rebuildAll() is now async (main ms list, _realmshot.mjs awaits it), rebuildTimes() gives both + mode; stats() adds chunk { mode, queued, workerMs }.
- GOLDEN: realmMeshGolden.test.ts compares the core with realmMeshLegacy.testref.ts (the old mesher frozen; never edit it for a look change) on a busy hand-built land, a gen 1 terrain, a gen 2 island and a fast-check property: identical positions, normals, uvs, colours and index order; the packed buffers decode to the old floats (colours within one 16-bit step) and the worker protocol gives byte-identical buffers to the fallback. A/B screenshot (isolated worktree, same realm copied in): 845 of 409,600 px differ (0.21%), all animated (avatar, pond foam, lava).
- MEASURED (headless, this PC's GPU, builds on own ports, e2e/_realmmesh.mjs; 24 x 24 gen 1 land = 4 live chunks): main-thread ms per chunk rebuild p50 / max: old 0.5 / 1.5 (phone view), 1.1 / 1.8 (PC); worker 0.0-0.1 / 0.2-0.5 (upload only), worker side 0.4-1.3 / 1.2-2.5. CPU x4 (phone-like, main thread only): old 4.1 / 12.2, worker 0.7 / 2.5, fallback 1.9 / 5.8 (packed is cheaper than the old float arrays). _perf3d realm idle: 21-22 draw calls before and after, frame p50 0.3 ms both.
- OW4: instancedParts.ts InstancedParts = one InstancedMesh per (geometry uuid, material uuid, shadow flags, coloured) for PROXY groups that are never in the scene (callers animate them as before; sync() once a frame copies each visible mesh's world matrix; userData.instColor = a per-instance colour; buckets double; frustumCulled off; dispose frees only instance buffers). realmPlants3d.ts: plantModel clones (shared template geometry), a shared splice-marker template, shared glint; harvest pop = a cloned proxy. realmDrops3d.ts: one cached dropModel per item+rank, cloned; the rank glow = shared ring geometry + one white additive material per rank, the pulse (and the legendary hue) is the instance colour (additive: colour x opacity = the old look). 100 plants: 672 (phone) / 913 (PC) draw calls -> 51; triangles 116-152k -> 160k (no per-plant culling any more; under the 250k budget). Trees are realmTrees3d.ts (WG2, own InstancedMesh per look).
- OPEN: OW3 streaming (radius, unload) builds on flush/batches; per-chunk culling of instanced props when the land grows (split buckets per chunk ring); not seen on a real phone (the S24 Debug stats row).

## WG4 WATER + WG5 FISH ANY WATER (coder 2 Dec; docs/PLAN-WORLD-GAMEPLAY.md 3.2-3.3; no SAVE bump)
- Files: shared/src/config/realmWater.ts (all numbers, PROPOSAL), shared/src/realm/water.ts (basinOf, changeLeaks, holdsWater, waterTopAt, waterBodyAt, regionAt, bucketOf, pourProblem/pourBucket, fillProblem/fillBucket, waterLeakFree, waterCastSpots, waterCastOk, castBodyNear), shared/src/realm/waterFish.ts + shared/data/waterFish.json (tiers, region fronts, newBodySession, waterBodyView), client/src/api/realmWaterApi.ts. Codec: encodeChunk maps placed R_WATER to air; decodeRealm lays realm.water keys back (only into air).
- Basin rule: the plan said four sides solid or water; that makes a 2-cell hole unfillable, so a basin = the level flood of air+water from the cell (cap 400, inside the land, no lava, solid or water under each). Punch guard compares closed basins before/after (already-open water like a river off the land never blocks). Walking: water is not walkable (plan 3.2, no swimming).
- Bucket: forge.json piece bucket (slot bucket, 2 copper bars, icon jar placeholder); RealmState.bucket 0..1. Fill natural = no change; fill placed = top cell scooped (scoop_top when a higher level leans on it).
- Fish: tier = last of small_pond 6+ (common, wait x1.4) / pond 16+ (common+rare, x1.25) / big_pond 40+ depth 2 (+ultra, x1.1) / wild natural 40+ (all ranks, x1). Region fish x2 weight; regionWaitMult stretches the wait so value/h never rises. Realm catches pay no gems (bankCatchResult opts.noGems).
- OPEN: WG8 stocking (frontOf takes stocked kinds already), garden view appeal, renown one-offs, the Angler; 3D water mesh for placed water, bucket UI, cast at any water; a churn save-size test; tripLine FORGE_SLOTS has no bucket.

## C3 TOY BLOCKS (coder 2 Dec; PLAN-WAVE-C C3, ROADMAP NEXT 10 item 8, owner Q28: never dice, never money; FCC1 chime tiles, IT8; no SAVE change)
- Data: shared/data/blocks.json rows song_block (rare), spring_cushion (rare), call_bell (common): inCatalog false, spliceOnly + noSplice (so the FROZEN general splice pools and the golden test stay unchanged), placeIn hotel/shop/farm, and in the realm like every block. lantern_block gets use 'lantern'. BlockType gains `use?: ToyUse` ('song' | 'spring' | 'bell' | 'lantern') and `appeal?` (song/spring/bell 1, lantern 3). Special splices (splice.json; the plan's wicker/copper/hay pairs are not reachable from the starter seeds, splice.test graph walk): song = glass + stone, spring = planks + thatch, call bell = cinder block + clay. Seeds come from materials.ts like every block seed. Icons: new code shapes song_block / spring_block / bell_block / lantern_block (render/iconPixels.ts; sheet docs/art-sheets/c3-toy-icons.png, owner to look).
- Rules: shared/src/toyBlocks.ts (+ test) and shared/src/realm/toys.ts (+ test), numbers shared/src/config/toys.ts (PROPOSAL). SONG: note = (height + tile shift) mod 8 on C major pentatonic C4..E5 (SONG_NOTES_HZ); height = stack level in a room, y in the realm; TILE = the block under it (SONG_TILE_SHIFT planks 1, stone 2, brick 3, glass 4, copper plate 5, marble 6, quartz 7, else 0): a staircase plays a scale, a flat path over mixed tiles plays a tune; no saved note (the plan's Room.blockNotes tap-to-cycle is NOT built: no state). SPRING (realm/jump.ts, the jump rule): the middle column walking ONTO a cushion throws the body REALM_SPRING_APEX 2.6, a Jump on it (or buffered on landing) REALM_SPRING_JUMP_APEX 3.6 (clears a 3-high wall), each landing bounces REALM_SPRING_KEEP 0.6 of the fall until under REALM_SPRING_MIN_APEX 0.7; a throw counts as a real jump; MotionStep.bounce = cell + apex. BELL: bellCall(state, at, lastRingAt): the seated guest with an open order and the least patience gets +BELL_CALM_MS 8 s once (Guest.belled, runtime), BELL_COOLDOWN_MS 5 s (session, per API), needs a call bell on top of a stack in the tavern; GameAPI.ringCallBell() (tavernApi). APPEAL: toyBlocks.blockAppeal (copies halve like decor) is added inside tavernAppeal's floor; the cap 100 holds. inspect.ts block card: a 'Toy' line. No use touches the ledger, the bag or the wallet.
- 3D: three/realm/realmToys3d.ts (InstancedParts: song keys in the NOTE's colour (red C4 ... orchid E5) + gold notes on the sides, a quilted rose pillow + brass coil bands, a brass bell, glowing lantern panes; up to LANTERN_LIGHTS 3 point lights on the nearest lanterns; pulse: keys dip, pillow squash/pop, bell wobble); realm3d.ts: a step or landing onto a song block plays its note (stand cell change, not airborne), a tap-walk over a cushion boings, a punch on a song / bell / cushion speaks, realmInput3d bounced hook -> boing + squash + dust. Rooms: blockPlay3d.ts plays a song block stepped on (avatar cell change) or punched; a punched bell in the tavern calls api.ringCallBell (toast when a guest looks up). Room looks: blockTextures patterns chime / cushion / bell (blockLooks.json). Sound: audio3d.toy('song' | 'spring' | 'bell', v) with cues3d songChime / springBoing / callBellDing.
- Check: e2e/_toyshot.mjs <port> <outdir> (desk 1280 x 800, swiftshader): places a cushion + a song block in a flat row (real taps), walks over them (W/A/S/D picked so the walk follows a grid axis), expects toyLog 'step' + 'bounce' and a rise > 2 blocks, places a bell + lantern, punches the bell, 0 console errors. __ph3d.realm.e2e.toys() / toyLog().
- Not built: the second set (puff vent, glow tile, spin-top, echo block: data only in the plan), song tap-to-change-note, guests humming along (songChain / humGuests), springs in rooms (a punch boings only), claw prizes for toys, PixelLab art. OWNER OPEN: the spring numbers by feel, the splice pairs, the tile shift table.
