# PLAN 3D: PocketBarrel goes 3D (started 29 Nov 2026)

## OWNER DECISIONS 30 Nov (newest; they win over everything below)
- THE GAME IS A COMBINATION of Travellers Rest, Growtopia, Pixel Worlds, Cubic Castles and Habbo (patterns only, names and art original). Plan: docs/ROADMAP.md COMBO ROADMAP; studies: docs/RESEARCH-*.md.
- Every new feature gives something to the tavern (menu, seats, looks or renown) (manager rule).
- CHARACTERS: simple, blocky, rounded edges (replaces the smooth Blender avatars of 29 Nov).
- CONTROLS: moving is separate from acting (joystick on phone, WASD on PC); mob variety, easy and hard (docs/PLAN-CONTROLS-MOBS.md; its 6 questions are not all answered).
- SEEDS: basic block seeds give back more than you plant (about 1.1+); grown or placed blocks pay no gems. Not built yet.
- NEXT BIG STEP after dungeon + controls: the livelier tavern (COMBO K1; numbers need approval, docs/PLAN-TAVERN-DEEP.md).
- TRADING: player-driven economy, ALL items tradeable, pack contents too. Guard (manager, told to the owner): real money never buys gems or packs, also not through an exchange. Trading waits for a server that owns items.
- BASIC SEEDS PACK price will adjust to the economy (server), the SAME price for everyone.
- This replaces the older lines below about the smooth chunky avatars. The order to trading stays: rough 3D -> accounts -> visiting -> server inventory -> trading.

## What the owner said (29 Nov)
- "i want to change the game, make it 3d. maybe even rotate like myoffice" ... "thats just an example. i just want it 3d with full creativity at your end".
- On the look: "you choose what you think looks best and is most fun to play".
- Wants to be asked about the game's direction where needed.

## Decided (manager, delegated by the owner)
- Look: SMOOTH MINIATURE: a chunky, living dollhouse tavern, warm candle and hearth light against a blue night, near walls cut away as the camera turns, soft small island around it. Original models only. The pixel look stays as a button in the test, not the default.
- Engine: Three.js in the browser. TypeScript, Vite and the pure rules in shared/ stay. World x, y (32 px = 1 cell) map to the ground plane x, z (1 cell = 1 unit).

## CAMERA (owner 29 Nov: "the point of view should be the same angle as habbo, i like that")
Orthographic camera (no perspective), 2:1 isometric view: yaw 45 degrees to the grid, looking down 30 degrees. The tilt never changes. FIXED ANGLE (owner 30 Nov, PLAN-3D-UI slice 1): the room does NOT turn (no buttons, no gestures); Z / C quarter turns only as a hidden desktop key with ?turnkeys. ONE finger (left button) drag MOVES the view (owner 29 Nov: could not leave the middle); pinch zooms; walking brings the view back to the avatar, eased, so every view keeps this angle. Zoom stays (pinch, wheel). Only the viewing angle is the reference: art stays original, nothing copied from Habbo. This replaces the free orbit camera of the first test.

## ANSWERS (owner 29 Nov, newest; they win over anything below or in PLAN-3D-BUILD.md)
1. Mine and dungeon: manager's suggestion accepted: switch without them, add them soon after.
2. Saves: players START FRESH. No 2D save loading or migration for the switch. The 3D game keeps its own save key (ph3d:), the 2D save stays untouched, so a revert is safe.
3. Phone: Samsung S24 (about 360x780 CSS px). Performance and layout target.
4. Focus: ALL of it: there must be much to do, like Pixel Worlds and Growtopia: trade, collect, show off, build, explore, farm and so on.
5. Characters: CHUNKY ("it fits with a small world").
Wall items, menus, mini-game play and no classic 2D page: manager's suggestions stand.
TRADING NOTE: the brief's "no trading in v1" is outdated by answer 4 as a goal. Real trading needs the server to own items and gold (client saves can be edited), so it comes after accounts and a server-authoritative game; never ship trading on client-side saves. Order proposal (owner to confirm): rough 3D live -> mine and dungeon -> accounts and visiting -> shared lobby -> server-owned inventory -> trading. Meanwhile collection (the Book), showing off and building grow in solo play.

## PILLAR: VARIETY (owner 29 Nov: "a big focus is the amount of different blocks and things to get and collect and trade")
Start (29 Nov): 22 blocks, 107 furniture types, 44 clothing pieces, 13 crops, 38 materials, 18 fish, 18 dishes, 10 drinks, 16 styles. 3D looks must be data-driven so new content costs a data entry, not new code. Every new item needs a way to get it (drop, splice, craft, shop, pack) and a place in the Book. New content batches go through the balance tests (npm run simulate); everything is a future trade good.

## PILLAR: PLAYER-DRIVEN ECONOMY (owner 29 Nov)
"a player driven economy, like habbo has the credits, growtopia the worldlocks, and pixelworlds has bytes. thats seperate from the gems that you buy packs and stuff with".
DECIDED: a trade currency of its own, separate from gems (packs). Gems stay the pack currency.
PROPOSAL (not decided): three currencies: GOLD = the game (shop, upgrades, fees), not tradeable; GEMS = packs, not tradeable; TRADE CURRENCY = a physical collectible item used between players, working name KEGS (original; a higher one worth 100), with its own use so it is wanted even without trading, limited ways to earn it and ways it leaves the game. Earned in play only (the brief: no real-money purchases; any change is the owner's decision and has legal and age consequences).
NEEDS FIRST: server-owned inventory and ledger, atomic two-sided trade with a confirm step, a trade log, rate limits. Never on client-side saves. Design doc with sources, sinks and simulations before any code.

## IDEA: CANDY-GLOSS COLLECTIBLES (owner memory 29 Nov: Habbo furniture "almost looked edible")
An ORIGINAL rare furniture line with that feel: chunky rounded shapes, high gloss, rich candy colours (jelly settle, toy-bright chairs, a grand throne), ranked rare and up. Never copy Habbo pieces, names or designs. Good first content batch after the rough version.
- DONE 29 Nov (artist): 12 pieces incl. 2 Two Hearts (sweetheart_settle, table_for_two) + twin_lanterns, crafted from slime drops; models/candy.ts; NOTES 3D FURNITURE MODELS. Not yet: the 'both seats taken = brighter' table, moonlit swing, canopy bed. baseValues OWNER OPEN.

## CLUB, COUPLE FURNITURE, LIMITED LEGENDARIES (owner 29 Nov: wanted; design below is the manager's proposal, creativity given)
- CLUB: wanted, name like "Diamond Barrel" (The Diamond Barrel Club): badge, glossy club furniture, exclusive clothes, regular member gift, members' lounge, no gameplay advantage. OPEN: earned by playing (suggested) or paid (needs an owner decision on the no-real-money rule).
- COUPLE furniture ("Two Hearts"): sweetheart settle (2 seats), candlelit table for two (brighter when both seats are taken), moonlit swing, twin lanterns (hearts when two are near), canopy bed.
- LIMITED LEGENDARIES (owner: a couple of extreme legendaries in the shop, very expensive in the currency, NOT gems, in runs like 50, 100 or 500, coloured LIMITED mark on the icon and in the description): The First Barrel 50, Starfall Chandelier 50, Jelly Crown Throne 100, Sleeping Dragon Hearth 100, Moonwell Fountain 500. Each copy has a serial (#7 / 100) that stays through trades; no restock; stock shown; no countdown timers, no random draw. Currency = GOLD (owner, confirmed). Prices are ranked numbers: owner approves.
- NEEDS: server-owned stock, serials and inventory (never client saves). Brief section 13 (no limited offers around packs) needs an owner-approved update when built. Original designs only.

## TWO-STATE SHOWPIECES (owner 29 Nov, new: wanted for the limited items)
Owner: a dragon statue with two states (calm, or head raised with flames from its mouth) and a shiny laser gate that you can walk through in one state and that blocks the way with lasers in the other. "those things were cool". The reference is the idea only: our designs and names are original, nothing copied from Habbo.
- Tap to switch; the change is animated (movement, light, particles, sound), not a model swap.
- Dragon (manager proposal): the Sleeping Dragon Hearth limited becomes this piece: asleep and curled with a faint ember glow, or awake with its head raised, breathing fire that lights the room.
- Laser gate (manager proposal, working name Starlight Gate): off = walk through the arch; on = beams across it, the cell blocks and paths are rebuilt. For doorways, VIP corners and parkour or maze builds.
- Rules go in shared/ (item state; a blocking state is checked like placing: never trap an avatar or cut the door off). Later with visitors: the owner chooses who may switch it.

## INFO CARD + BADGES (owner 29 Nov, new: "i like those aspects")
Owner: a little info tab in the corner when you click a person or an item; a person can also equip badges that show there. Our own look and badge art.
Manager proposal (not built):
- A small card in a bottom corner, above the hotbar. It never pauses the game; closes with X or a tap elsewhere.
- Item: 3D picture, name, rank colour, one-line description, LIMITED mark with serial (#7 / 100); the actions that apply (use or switch, rotate, pick up in own room).
- Person: avatar picture, name, equipped badges (tap one: its name and how it was earned). Guests and staff: name and role.
- Taps keep working: using a thing stays one tap and shows the card alongside; the card must not swallow taps or cover serving (phone 360x780).
- Badges: earned from achievements, the Book, level steps, the club, limited events; a few slots on show (proposal: 5), chosen in the Avatar panel. Show-off only, no gameplay bonus. Earned badges are kept in the save; with visitors the server grants them.
- Build order: after the progress panels (achievements and Book are the first badge sources).

## PHYSICAL GOLD (owner 29 Nov, later: LIMITED ITEMS COST GOLD; wants cool physical money like Habbo credit furniture)
Owner: "i want something cool looking like the credit, where you had a sack that was 20, a copper coin 1, silver 10, gold 100, goldbar 500 etc. that was so much fun" (creativity given). Original designs.
- Wallet gold can be taken out as placeable, tradeable pieces and put back 1 to 1: Copper Coin 1, Silver Coin 10, Coin Sack 20, Gold Coin 100, Gold Bar 500 (owner's values); proposed on top: Treasure Chest 1,000, Golden Barrel 5,000, Crown Hoard 10,000. Placed pieces can be stacked and shown off; taking back = ledger entry, the piece is destroyed (never both).
- Replaces the "Kegs" proposal and the older "gold is not tradeable" line (manager's reading, CONFIRM). Gems stay bound, for packs.
- BECAUSE GOLD IS EARNED ENDLESSLY: server-owned wallet and pieces before any trading (never client saves), a design pass for sources and sinks (limited items, rooms, upgrades, fees), measures against bots and alt accounts (trade unlock level, rate limits, trade log), inflation watched. LIMITED prices cost gold; they are ranked numbers the owner approves (a mixed hour earns about 245 to 375 gold today).

## ECONOMY: newest proposal and research in docs/PLAN-3D-ECONOMY.md (read it before the economy sections below).

## DECIDED 29 Nov late: tavern guests pay GEMS; gold coins are the rare trade money (docs/PLAN-3D-ECONOMY.md, top).

## HARD-TO-GET COINS (owner 29 Nov, newest)
Owner: "diamond barrel membership could be earned with the hard to get coins (not gems) but its expensive. the coins can be bought with money eventually but also earned the hard way. that way the economy is healthy".
DECIDED: membership costs hard-to-get coins, expensive; those coins are earnable the hard way and may be sold for money later; never gems.
OPEN (asked): are these coins the same as gold (then limited items, trade and club all use gold), or a separate rare currency (manager suggests, working name Barrel Crown; the physical pieces and probably limited prices move to it)? Do not design numbers before the answer.
GUARDS proposed: earning capped and bot-safe, sinks that destroy coins, bought coins never buy gems or packs (no paid random draws), no paid power. Real-money sales need payments, privacy, refunds, tax, legal and age work and an owner-approved brief update BEFORE they are switched on.

## SWITCH EARLY (owner 29 Nov, newest; replaces "goes live as soon as it is finished" and the "FINISHED =" line below)
"if theres a rough game, it needs to be switched with the 2d": once a ROUGH but playable 3D game exists, it replaces the live 2D game. It does not wait for full parity; the rest follows live.
Manager's reading of ROUGH (confirm with the owner): tavern, hotel, building with bag/hotbar/catalog, farm and lakeside, travel between places, and character creation. Mine and dungeon follow after the switch; players start fresh.
Before the switch: npm run check green (so the old unfinished mine work must be fixed or set aside), a browser pass on desktop and S24 size, one commit that a single revert undoes.

## Owner feedback (29 Nov, evening)
- On the Habbo-angle 3D tavern: "its so much better", later "keep going this way, it looks good". Turning was not smooth and dragging felt like dragging a picture in the browser: fixed the same day.

## Owner answers (29 Nov, later)
- The 2D game is FROZEN. Only serious live bugs get fixed.
- The 3D game COMPLETELY REPLACES the 2D version and goes live as soon as it is finished. Until then nothing 3D is deployed.
- "use more workers if needed" (still at most 3 at once and one browser-heavy: the PC lags).
- The owner asked whether Blender or other 3D software is needed. Blender 5.0 is installed on this PC. Not needed now: models are made in code.

## Manager's choice (full creativity was given; the owner may change it)
- FINISHED = everything a player can do in the live 2D game works in 3D, with the same shared/ rules, and old saves load. Weak parts (mine, dungeon, fishing) may be improved where 3D makes them more fun; ranked numbers still need the owner.
- OPEN: what to focus on most (tavern, building, adventure, playing with others). Ask when it matters.

## The test (built 29 Nov, uncommitted; on the real GameAPI since 29 Nov, later)
- Run: `npm run dev`, open /three.html (the dev server prints the port). `vite build` only builds index.html, so the live site does not include it.
- Files: client/three.html, client/src/three/ (main.ts wiring only; core/ boot, own save, stage, iso camera, input, HUD; people/ avatar and looks; room/ room view and picking; tavern/ the tavern loop; kit.ts, world.ts, character.ts; models.ts + models/ by the 3D artist). Layout: docs/NOTES.md "3D MODULE LAYOUT". Dependencies in client: three, @types/three.
- REAL now: LocalGameAPI with the shared rules and the shop clock, saved under its OWN keys ('ph3d:' prefix: the 2D save is never read or written), a new 3D save opens the 3D CHARACTER MAKER (client/src/three/charMaker/, ui 29 Nov: live chunky avatar, pickers, name, hotel shape; Avatar panel in the HUD column), seen at 360x780 and 1280x800. The tavern room and items from the save, real guests (paths, seats, bar guests, orders, patience, leaving, coins auto-collected), hold-anywhere pour (shared pour.ts via game/pourControl.ts), the tray and tapping a guest (carryHeld / hand-over), serveGuest, Grab all / Serve all / Put back (orders strip), barrel start/collect, stove cook/collect, taps load/unload/refill, food stash, Menu (Serve / Menu, prices), OPEN sign, gold. The 2D HTML panels are mounted over the canvas (no 3D-only panels).
- CAMERA: orthographic, yaw 45 to the grid, 30 down, tilt locked; quarter turns by buttons, Z / C and a quick sideways swipe (eased); pinch and wheel zoom; the camera follows the avatar outside a dead zone; walls between camera and room lower in all four views.
- NOT yet: hotel, farm, lake, mine, dungeon, build mode, bag/hotbar, casks/cellar, chat, sounds, tutorial, speech bubbles. Hold-walk starts after 300 ms (a quick swipe turns), not at once as in 2D.
- Seen in a browser: only the first demo (29 Nov). The GameAPI version is NOT seen in a browser yet (proven by Vitest and the type check only).

## Rough order after the answers
Parity checklist, batches, risks and owner questions: docs/PLAN-3D-BUILD.md.
1. 3D tavern on the real GameAPI (taps, pouring, serving, stove, barrel, orders). 2. Build mode in 3D. 3. Hotel, farm, lake. 4. Mine and dungeon. 5. Switch the live game over, then update CLAUDE.md and docs/BRIEF.md sections 1, 2, 4, 5, 7, 8, 12.
Art: Blockbench (free) if code-made models are not enough; it is not installed by this plan and a new tool needs the owner's OK. Aseprite and PixelLab: textures and icons.

## STATE (coder, 29 Nov: 3D farm, lake, blocks, plants; replaces the earlier PAUSE NOTE)
- DONE: farm and lakeside are registered places (Worlds opens them). world.ts registerWorld(kinds, builder): outdoor kinds build their own ground (outdoors/farmScene.ts, outdoors/lakeScene.ts) instead of the tavern building; World.night?(on) for fireflies and the lake lantern. Blocks and plants drawn and playable in every room but the lakeside (game/blockPlay3d.ts); lakeside trees and fishing (game/lakePlay3d.ts). Gain popups (ui/gainPopups.ts) above the head.
- SEEN (own headless Playwright, 360x780 and 1280x800, day and night): plant on soil, unripe shake toast, harvest after 2 min (bag +3), place + stack dirt, hold-punch until broken, chop a tree to a stump (wood in the bag), cast, bite, hook, reel, escape. 0 console errors. Draw calls: farm ~60-90, lake ~140.
- OPEN: no punch toggle (chill mode) in 3D; no block/seed ghost on touch (mouse hover only); no sounds; no floor/soil painting in 3D (soil comes from the save); the farm Inn door stands as a plank door at the hedge; dev page client/three-outdoors.html not made (not needed, the real page works); (fixed 29 Nov: tavern 2345 -> 216 draw calls, water clear by day, floor/wall styles drawn; NOTES 3D MODULE LAYOUT PERF + STYLES).

## STATE crypt (coder, 29 Nov)
- DONE: the crypt in 3D on the GameAPI dungeon calls (client/src/three/crypt/, NOTES 3D MODULE LAYOUT CRYPT): Dungeon button + Worlds card, key fee + lunch box, slimes, chests + loot pop, drops, damage text, potion/food, exit Leave, death screen, resume, real-time run clock. Seen headless 360x780 + 1280x800 (kill, chest, leave, back home, 0 console errors).
- OPEN: round 2 (Go deeper, Bone King, mimics) not looked at in 3D (DUNGEON_ROUND is 1); the 2D exit dialog looks pale while it fades in; the mine's run clock still uses the capped dt (mine/ owner; FIXED 29 Nov, see STATE mine).

## STATE mine (coder, 29 Nov)
- DONE: the dig mine in 3D on the GameAPI dungeon calls (client/src/three/mine/, NOTES 3D MODULE LAYOUT MINE): Worlds card with the level-3 gate, confirm, dig by tap/hold (slide moves on), walk/steer, one hit per tap on enemies, ore into the run bag, cave-in crack + shake, portal arch + HUD arrow (runPortalHint), exit choice (Not yet / Go deeper / Leave), Rope up (3 s), result screen, back to the room; resume of a saved visit; real-time run clock; tighter camera follow on a phone.
- SEEN headless 360x780 + 1280x800: 6 blocks dug by hold, ore in the bag, dug a path to the portal, exit choice, Leave, Rope up finished within 5 s, back in the tavern; ~30 draw calls in the mine; 0 console errors.
- OPEN: Go deeper to depth 2+ and the carried-out (0 hp) screen not looked at in 3D; the portal arrow not caught on screen in the runs (rule-driven, shows only near the portal or after the pity time); ground drops flying in not seen (none fell in the runs).

## PAUSE NOTE 3D avatars (artist, 29 Nov)
- Done: rig, every clothing id + 12 roles, poses, face, gallery (client/three-avatars.html), test people/people3d.test.ts; seen at 360x780 in the tavern (heads drawn).
- Half done: gallery labels sit a little off their figures; lie not checked on a real bed; no outline on figures (furniture has none either).
- Next (coder hooks): guests3d moods/eat gestures and seat heights (NOTES 3D AVATARS), roles into shared/data/npcRoles.json.

## PAUSE NOTE (coder, 29 Nov, batch 2 bag/build/places; stopped at the usage limit)
- DONE (typecheck, build, tests green; NOT seen in a browser): hotbar + bag (client/src/three/game/inventory3d.ts), catalog buy then place (game/catalog3d.ts), build mode with ghost, rotate, pick up, drag-move, surfaces, free decor, wall items on back walls with an auto turn, grid (client/src/three/build/), places + doors + Worlds (game/places3d.ts, room/doors3d.ts, room/roomView.ts setRoom), one right HUD column (core/hud.ts), first view framed in the free area (core/cameraRig.ts frame).
- HALF DONE: build mode has no pan (drag turns the room); floor/wall styles are bought and applied but world.ts does not draw them; hotel and cellar use the tavern building look (world.ts); no item pop, no sounds, no Room panel.
- NEXT: a browser pass at 360x780, 390x844 and desktop (all four turns: wall item placing, door taps with the wall cut away, item menu and place bar positions); then the farm/lake places (places.register) and blocks (inventory selectMaterial).
