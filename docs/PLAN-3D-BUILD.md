# PLAN 3D BUILD: parity list, batches, risks (29 Nov 2026; goes with docs/PLAN-3D.md)

Paths are under client/src/ unless they say otherwise. Tags: R = REUSE (HTML or logic that runs without Pixi), A = ADAPT (logic stays; anchors, projection or wiring change), B = REBUILD (drawing, input, hit testing). * = imports pixi.js only through other files; usable after batch 0.
Import scan (non-test files outside three/): 220 files, 50 import pixi.js directly (as values), 100 reach it directly or through imports. api/, audio/, fx/ are pixi-free. The usual UI chains: ui/itemIcon -> render/drawIcon + spriteStore; render/styleArt; ui/lookPickers -> render/avatarParts -> bareStyles, hatParts.
UI modules do not call worldToScreen; their callers in game/ and dungeon/ do. So most anchored UI only needs a 3D projector.

## 1. Parity checklist

AUDIT 30 Nov (coder, against client/src/three/ + NEWS): [x] = the 3D game does it; (partial: ...) = what is missing. HUD/menu/panel-layout lines are the HUD rework's (PLAN-3D-UI) and were only checked, not ranked.

### Boot, saves, shell
- [x] R Splash, title screen (Continue, New game, Settings): ui/splash, ui/titleScreen (3D title, title/; partial: no Settings on the title)
- [x] R* Character creation (name, look), hotel shape: ui/newGame, ui/lookPickers (charMaker/, 3D pickers + shape plan)
- [ ] A New-game intro, coin flight, camera skip: game/roomFlow, ui/coinFly (partial: the title's coin tumble and first view only; no in-tavern intro)
- [x] R Autosave, backup, migrations, old saves: api/localGameAPI, api/saveStorage, api/savesApi (own ph3d: key; players start fresh by owner decision)
- [ ] R Export, import, restore backup, New game; all Settings toggles and sliders: ui/settingsPanel, api/prefs (partial: sound/music sliders, day/night, pixel look; no export/import/backup/new game)
- [ ] A What each toggle does in 3D (lighting, grid, name tags, popups, reduce effects and shake, big taps): game/settingsPanels
- [ ] R Cloud account, sync, save conflict (flag off): api/cloud*, ui/accountPanel, ui/saveConflictDialog
- [x] R Right button column, More grid, one panel at a time, Escape, layout sizes, safe CSS: ui/sideButtons, ui/panels, ui/panelShell, ui/layout*, ui/*.css (HUD rework in progress)
- [x] R Info panel (gold, gems, level, xp), count-up, idle declutter: ui/infoPanel, ui/countUp, ui/hudIdle (core/hud.ts top bar; partial: no idle declutter)
- [x] R Toasts, buy confirm, rank colours: ui/toast, ui/confirmBuy, ui/rank, ui/rarity
- [ ] A Gain popups and gem flights from world things: ui/gainPopups*, ui/gemFly*, game/uiShell (partial: popups over the head + gems popping at the table; no flights into the HUD)
- [x] R Sound effects and music per place, crossfade, title tune: audio/*
- [ ] A Debug mode (x/y/zoom, frame times, blockers): ui/debugLabel, debug/blockers

### Camera, input, movement
- [x] B Camera (angle and 90-degree turns as in docs/PLAN-3D.md CAMERA): locked on avatar, no edge clamp, ease, zoom, overview: game/cameraSetup, game/followCam, game/gameLoop (fixed 2:1 angle per owner 30 Nov; drag moves the view, walking eases back)
- [ ] B Room intro, first view keeping bar and stove clear of the HUD, guide peek: input/cameraIntro, game/gameLoop (partial: first view in the free area + guide peek; no overview-then-zoom intro)
- [x] B Look around toggle (drag pans); build mode pans: input/cameraControl, game/uiShell (replaced: a one-finger drag always moves the view in 3D)
- [x] B Tap vs drag vs long press, two fingers, panel-open tap only closes: input/cameraControl, game/pointerInput (core/input.ts)
- [x] A Hold to walk, drag to steer (shared/src/hold.ts): input/holdControl, game/pointerInput
- [x] A Tap-walk, A* paths, goal ring, arrive-then-act: game/avatarWalk
- [ ] B Tap forgiveness, priority, big targets: game/tapForgive, game/interactAssist (partial: guests 26 px on the ground; items need an exact ray hit; no priority, no Big taps)
- [ ] A PC hover brackets, E / Space / Tab, confirm ring, slide off to cancel: ui/interactUi, game/interactAssist (partial: walk ring only; no hover, no E/Space use or pour key)
- [x] B Sit and lie (slide onto seat, bed pose): render/seating, render/lieArt
- [x] A Hotel walk speed, Inn doors with fade, cellar door and build offer: game/doorGoal, game/roomFlow, render/innDoors (art B)

### Room, building, inventory
- [x] B Floors (all shapes and levels, per-cell paint styles, kitchen annex): render/roomView, render/styleArt, render/bareStyles
- [x] B Back walls, borders, wall styles, backdrop: render/roomView, render/backdrop (cutaway walls, island backdrop)
- [x] B All furniture models, 4 facings, surface items, free small decor: render/furnitureSprite, render/furnitureArt, render/itemViews
- [ ] B Modular bar joins (straight, end, corner): shared/src/modularBar.ts, render/itemViews (partial: one straight bar piece model; no end/corner joins)
- [x] B Prop animation (flames, smoke, bubbles, drips, register flash), levers: render/propAnim*, render/leverFrame (partial: flames, smoke, glow; no register flash or tap levers)
- [x] B Lighting, shadows, dust, lighting off: render/roomAtmosphere, render/atmosphere (partial: no Lighting off level)
- [x] B Placing ghost green/red, snap and Shift, wall items, items on surfaces: build/placer, game/placing
- [x] A Place bar and item menu (rotate, pick up): ui/placeBar, ui/itemMenu, game/placing
- [x] B Build mode drag, select, move: ui/buildMode (button R), game/pointerInput (+ selection ring)
- [x] B Build grid, kitchen tint, bar spot markers: render/cellGrid, render/barSpotMarkers (partial: no bar spot markers)
- [x] B Paint cells (tap, rectangle): build/floorPaint; paint bar R*: ui/paintBar (30 Nov: three/build/paint3d.ts, needs the main.ts hooks)
- [x] R* Room panel (upgrade, styles, stars, build cellar): ui/roomPanel (30 Nov: three/game/room3d.ts, needs the main.ts hooks)
- [x] R* Hotbar and Bag (slots, drag, long press, sort, stack): ui/hotbar, ui/bagPanel, ui/press, game/hotbarBag
- [x] R* Catalog (furniture, styles, seeds, blocks, hats; buy then place): ui/catalogPanel, game/shopPanels
- [x] A Usable pieces (lamps, fire, music box, clock, mirror, pastimes): game/itemUse
- [x] B Cat: basket, adopt, walk, purr; rename: render/catView, game/catLife

### Blocks and seeds
- [x] B Blocks drawn, stacks of 3, crack stages, walk blocking: render/blockViews
- [x] A Place, stack, punch, hold repeat and slide, drag a line, reach walk: game/blockInput, input/holdControl
- [ ] R Punch toggle: ui/punchToggle
- [x] B Plants in 3 stages on soil and on blocks, ripe state, harvest: farm/plantViews, farm/plantSprite, farm/farmArt
- [x] R* Splice preview and result: game/spliceDialog
- [x] A Not-ripe shake and time text; clothing and recipe unlocks: game/blockInput

### Avatars
- [x] B Layered avatar: all clothing ids, colours, hats: render/avatarCompose, render/avatarSprite, render/avatarBake (connected Blender body + parts)
- [x] B Walk, stand, sit, lie, facing: render/avatarSprite, render/seating
- [x] B Held tray with mugs and dishes: render/trayArt, render/slotGoods
- [ ] B Emote poses and symbols; button R: render/emoteAnim, render/emoteOverlay, ui/emoteButton (partial: guest gestures in pose3d; no player emotes)
- [x] R* Avatar panel with 3D preview or the 2D picture: ui/avatarPanel, ui/lookPickers, render/avatarParts
- [ ] A Name tag, chat bubbles above heads: ui/nameTag, ui/chatBubbles, ui/bubbleLayout (guest talk lines arrive as 'say' events and are dropped)
- [ ] R Chat panel: ui/chatPanel

### Tavern
- [x] B Guests: arrive in groups, walk, sit, stand at bar, eat, leave, talk lines: render/guestViews, game/tavernLife (partial: no talk lines shown)
- [x] A Order markers and tapping guest, seat, table or chip: ui/orderBubbles*, game/tavernLife (partial: guest and chip; a tap on the seat or table does not serve)
- [x] R* Orders strip, Grab all, Serve all, Put back: ui/ordersStrip, ui/ordersStripLogic
- [x] A Hold anywhere to pour, wrong or empty tap texts: game/pourControl (partial: no E/Space held pour)
- [x] B Pour gauge and mug in the world, splash, steam, sparkle: render/pourFx, render/tavernFx (partial: gauge; little splash/steam)
- [ ] B Mugs, plates, coins on tables and bar; old piles tappable: render/tableMess (partial: served item in front of the guest; nothing left on the table after)
- [x] A Auto coin flight to the register, gem tip popup: ui/coinFly, game/tavernLife (gems pop at the table + "+N" popup; no flight to the register)
- [x] A Machine states and ready dots (stove, barrel), walk then collect or open: game/tavernLife
- [ ] B Low and empty marks on taps and hatch: render/lowStockMarks (the toasts come; TavernView.lowStock is not drawn)
- [x] R* Menu panel (Serve, Menu, prices, OPEN sign): ui/menuPanel
- [x] R* Taps panel and Food stash, Refill all: ui/tapsPanel, ui/stashPanel
- [x] R* Brewing, Cooking (prep bonus), Cask panels with cellar reserve: ui/brewingPanel, ui/cookingPanel, ui/caskPanel (Cask panel 30 Nov: three/tavern/casks3d.ts; the cellar needs one main.ts line)

### Progress and guidance
- [x] R* Workshop (crafting, potions, forge): ui/workshopPanel, game/craftPanels
- [x] R* Book and rewards; Quests, achievements, quest card: ui/bookPanel, ui/questPanel, ui/hintBox
- [x] R Skill tree panel: ui/skillsPanel, ui/skillIcons, ui/skillsText
- [x] R* Packs and opening pop: ui/packsView, ui/packOpening, ui/packPop
- [x] R* Worlds panel, Map badge: ui/travelPanel, ui/worldArt, game/placeLife (partial: no Map badge counts)
- [x] R First-steps guide card and replay: ui/firstTenGuide
- [ ] A World pointer and one-time hint chips: game/guideWorld, game/hintChip, ui/guidePointer (partial: world pointer yes, hint chips no)
- [ ] B Footstep trail: game/guideTrail

### Farm and lakeside
- [x] B Farm outdoor scene, soil, grass variety, decor, ambience: farm/farmAmbienceView, farm/farmArt (layout data farm/farmAmbience is R)
- [x] B Pond, pier, water cells: lakeside/pondView, lakeside/lakesideArt
- [x] B Trees: chop, hold repeat, fall, regrow: lakeside/lakesideScreen, lakeside/lakeFx
- [x] B Water tap to cast, bobber, dip, caught fish: lakeside/lakesideScreen
- [x] R Fishing bar, reel hold, fish sprite: ui/fishBar, render/fishScene, render/fishSprite
- [ ] B Birds, butterflies, fish shadows, lily pads: lakeside/lakeLifeView (motion lakeside/lakeLife is R) (partial: butterflies, fireflies, lily pads; no birds or fish shadows)

### Dig mine and crypt
- [x] A Enter ask, lunch box, key fee, lock texts: game/dungeonMode, ui/lunchPicker*
- [x] A Run loop on GameAPI, pause on hidden tab, resume: dungeon/dungeonScreen (split controller from drawing)
- [x] B Crypt floor, walls, gates, solid props, decor, landmarks: dungeon/dungeonView, dungeonArt, propArt, decor
- [x] B Dig mine blocks, cracks, cave-ins, ore glint, exit: dungeon/digArt, dungeon/dungeonView
- [x] B Enemies (all kinds, mimic, boss), wind-up, health: dungeon/enemySprites, dungeon/dungeonView (round 1 live: slimes; mimic/boss models exist, not seen in play)
- [x] B Fog, torch light, lantern skill: dungeon/dungeonLight (fog.ts, light.ts are R)
- [x] B Steer walk, tap to hit (one per tap), dig hold repeat, enemy picking: dungeon/dungeonScreen
- [x] B Particles, hit stop, shake, hit feel: dungeon/dungeonFx, fx/*, dungeon/digFeel (numbers R)
- [x] B Ground drops, magnet, bag-full: render/dropView
- [x] A Floating damage text: dungeon/floatTexts
- [x] R* Run bag, HP, potion and food buttons, Q and E, exit and death screens: ui/runBar, ui/runScreens

### GAP LIST (30 Nov, ranked by what a player misses most; vibes, fun, smooth feel first; HUD/menu/panel layout left out: PLAN-3D-UI)
1. ROOM PANEL + PAINT (building and farming pillar): no room upgrade, no switching owned floors and walls, no paint cells, and the farm can never grow its 6 x 2 soil. BUILT 30 Nov (game/room3d.ts, build/paint3d.ts), WIRED 30 Nov (Room tile in the Menu; Paint cells / Paint soil seen on the farm).
2. CASKS: keg racks in the tavern and the cellar did nothing, so the cellar (a level 2 goal, 300 gems) was an empty room. BUILT 30 Nov (tavern/casks3d.ts in tavernLife3d), WIRED 30 Nov (cellar place + bagChanged in main.ts).
3. TAP FORGIVENESS + PRIORITY on the phone: items need an exact ray hit; a near miss walks away instead of serving or using (shared tapPick/interactPriority exist; feed them projected screen boxes). BUILT 30 Nov (game/tapForgive3d.ts + tapForgivePick.ts), WIRED 30 Nov in main.ts tap (NOTES 3D TAP FORGIVENESS).
4. LIFE AND SHOW-OFF: player emotes, name tags and guest talk bubbles (tavern 'say' events are dropped), table mess (mugs and plates left behind), low/empty marks on taps and hatch.
5. DESKTOP FEEL: hover pick + E / Space use nearest, Space/E held pour, Tab cycling.
6. Modular bar joins (ends and corners), register flash and tap levers.
7. Guide footstep trail, one-time hint chips, Map badge counts, Punch toggle, Debug overlay.

## 2. Build order (at most 3 workers; only one uses a browser at a time)

Rules for all batches: 2D files stay frozen, except the batch 0 pixi-free split. One integrator (the manager) owns three/main.ts, three/contract.ts, three.html, package.json, the lock file and docs; workers ask for changes there. New 3D code lives in client/src/three/. No game rules there; a rule change goes to shared/ with a test, in a serial step.
Every batch ends with: tests, typecheck and build green; the 2D game still starts; one desktop and one 390x844 browser pass.

### Batch 0: seams (starts after the current three/ work is finished)
- W1 art split: render/{drawIcon,spriteStore,styleArt,bareStyles,hatParts,avatarParts,furnitureArt}, plus importers that need a new path. Canvas and URL code goes into pixi-free files; Pixi texture wrappers stay for 2D.
- W2 app shell: three/{main,contract}.ts, three/app/ (boot as in game/core.ts, state, loop, LocalGameAPI under a dev-only key prefix). The contract names: project(x, y, height), groundAt(screen), pick(screen), syncRoom, actor and fx calls.
- W3 split the test: three/{kit,world,models,character}.ts into three/{scene,models,actors}/, plus three/camera/.
- Done when: three.html opens an imported live save and shows its tavern from RoomState; a test walking imports from three/main.ts finds no pixi.js; 2D tests and icons are unchanged.

### Batch 1: the tavern loop
- W1 world and things: three/scene/, three/models/tavern*, three/fx/ (mess, marks, pour gauge).
- W2 actors: three/actors/ (own avatar, guests, tray, sit). Base rig only.
- W3 play: three/input/ (tap, hold, pick, walk), three/game/{tavern,hud}.ts, wiring of the tavern panels and anchors.
- Done when: with real rules, a player can load taps and stash, brew, cook, age a cask, seat and bar serve with a perfect pour, Grab all and Serve all, get coins; a reload keeps it all. The demo guests are gone.

### Batch 2: build, home, avatar
- W1: three/build/ (placing, walls, surfaces, paint, grid, item menu).
- W2: three/models/<family>.ts for every furniture id and floor and wall style, with prop animation; three/actors/{wardrobe,emotes,cat}.ts comes after the models.
- W3: three/game/{shell,inventory,progress,guide}.ts (bag, hotbar, catalog, room, skills, book, quests, workshop, packs, settings, usables).
- Done when: tests prove every furniture, style, clothing and hat id has a 3D entry (no silent fallback box); every section-1 item for shell, room and progress is ticked.

### Batch 3: every room, blocks, farm, lake
- W1: three/blocks/ and three/farm/ (blocks, plants, punch input, splice, farm scene).
- W2: three/lake/ (pond, trees, fishing, wildlife).
- W3: three/game/{rooms,newgame}.ts (all room kinds, doors, cellar, Worlds, intro, camera views, chat, name tags).
- Hook points: W1 and W2 register their own input and update handlers through the contract; they do not edit three/input/.
- Done when: a new game reaches hotel, tavern, cellar, farm and lakeside; plant, splice, harvest, chop and fish all work.

### Batch 4: mine and crypt
- First, one small serial task: define the run view interface in three/dungeon/types.ts.
- W1: three/dungeon/map/ (crypt and mine geometry, fog, lights). W2: three/dungeon/actors/ and fx/ (player in the run, enemies, drops, particles). W3: three/dungeon/{controller,input,hud}.ts.
- Done when: both runs finish by exit, depth, death and resume after reload, with the same banked results; frame budget holds on the deepest mine and DUNGEON_ROUND 2.

### Batch 5: parity pass and phone
- W1 performance (three/scene, models; quality levels). W2 input and layout on a real phone (three/input, camera). W3 tester: walks section 1 against the live 2D game, reports only; adds a 3D e2e smoke (e2e/three*.spec.ts).
- W1 and W2 take turns with the browser. Done when: every box is ticked, old saves of several versions load, the owner's phone meets the frame budget and the owner has played it.

### Batch 6: switch over (one worker)
- index.html points to the 3D entry; the e2e, CI and deploy are checked; CLAUDE.md and docs/BRIEF.md sections 1, 2, 4, 5, 7, 8, 12 are updated. Deleting Pixi and dead 2D files is a later separate commit.
- Done when: the built dist opens a live save from the same origin, and one revert brings 2D back. Push only when the owner says so.

## 3. Risks

1. Phone performance. The test builds many separate meshes and lights per flame. Set the budget in batch 1, not at the end: 30 fps on the owner's phone, under about 150 draw calls, pixel ratio at most 2, at most about 4 real lights (fake the rest with glow), merged or instanced geometry, Lighting off as the low level, dispose on room change, handle a lost WebGL context.
2. Wall items and the 90-degree turns. 2D has back walls only on up-facing edges (L and plus shapes and the annex have several); near walls are cut away. Keep the saved data: wall items map to those walls (item.y becomes height), are children of their wall segment and fade with it. With the fixed 2:1 view they show in only two of the four turns, so wall placing first turns to one of those. Never add side-wall placing during parity. Doors need a floor-level tap area that works when the wall is cut away.
3. Tapping and hit testing. Tall models hide guests, taps and small decor. Ray test for exact hits; project each thing's box to a screen rectangle and feed the existing shared tapPick and interact priority, so forgiveness stays the same. Build and block taps use the ground cell or the hit face. Fade what hides the avatar. Test all four turns.
4. Block stacks. Three-high stacks hide floor, plants and seats. Instance by block type; a punch hits the top block of the tapped column; show a cell outline before placing; one cell per block, stack height fixed in world units.
5. Avatars and clothing. The 2D layers cannot be wrapped onto a 3D body. One rig, swappable part per slot keyed by the unchanged clothing id, colours from ramps.json, share materials and cap NPC detail. A coverage test fails on a missing id. This is a large art job: start the list in batch 1.
6. Content volume. 70+ furniture pieces, blocks, crops, props and enemies. Make family builders driven by data and a debug gallery for review. Item icons stay 2D, so slots may stop looking like the models; accept for parity.
7. Dungeon and mine. 40x40 and 48x64 maps that change while digging. Instanced walls, update only changed blocks, the same 2:1 view, held at one turn in runs, walls low enough that nothing hides behind them. Keep step() and its 100 ms ticks; interpolate only the drawing.
8. Keys. PLAN-3D gives Q and E to turning, but 2D uses E to use or pour and Q for the potion. Keep E and Q for those; recommend turning on Z and C, or on the arrow keys, if they are free (check in batch 1).
9. Wiring drift. Much player behaviour lives in game/tavernLife, game/gameLoop, game/pointerInput and dungeon/dungeonScreen, not in shared/. Port by reading those files line by line against section 1; a feature list from screenshots will miss things. Any rule found there moves to shared/ with a test.
10. Live switch-over and saves. Same origin and same localStorage keys, so live saves carry over if 3D keeps LocalGameAPI and does not change the GameState for looks (device options go in prefs). Use the dev key prefix until batch 6. Test with exported live saves. Keep save compatibility both ways at the switch (no SAVE_VERSION bump in that release) so a revert is safe. Without WebGL, show a clear message and offer Export save.
11. Frozen 2D and shared changes. Batch 0 edits files the live game uses, and every push to main deploys. Keep that split a separate, checked commit. A serious live fix must be possible from main at any time. vite build only builds index.html today; keep it so until batch 6.

## 4. Direction questions for the owner

The camera angle is decided (docs/PLAN-3D.md CAMERA).

1. Wall items stay on the back walls only, or also on the side walls that become visible when the room turns? Recommend back walls only until after the switch: side walls need new saved data and new placing rules.
2. HUD look: keep the pixel panels, font and icons over the smooth 3D world, or restyle them too? Recommend keep them until parity; a restyle roughly adds a whole UI batch.
3. Mine, crypt and fishing: same play in 3D first, or redesign now? Recommend same play first with better looks and feel; redesign after the switch, with new ranked numbers approved by you.
4. Which phone must run well, and is 30 fps with a lower quality level on weak phones fine? Recommend your own phone as the pass mark, and yes.
5. After the switch, keep 2D reachable for a while (for example /classic.html with the same save)? Recommend no second page: a one-commit revert is enough and avoids two games writing one save.
