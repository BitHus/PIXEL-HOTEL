# ROADMAP 2D ARCHIVE (moved out of docs/ROADMAP.md on 2 Dec 2026, text untouched)

The 2D game is frozen (owner 29 Nov). Part 1 is the 2D history, phases and idea pools exactly as they stood in ROADMAP.md. Part 2 is the previous 3D COMBO ROADMAP text (K0-K5, EVENTS, RESEARCH INBOX) that the clean 3D roadmap of 2 Dec replaced; every open line of it is carried into docs/ROADMAP.md (merged where it was a duplicate).

## PART 1: 2D HISTORY (ROADMAP.md lines 154-448 as of 2 Dec)

19 NOV (artist DOORDEPTH): [x] door art redone with wall thickness (reveal, recess shadow, threshold step), same size/anchor. [ ] seen in the game, owner OK.
18:19 NOV (artist ICONS-2): [x] 169 icons: crops, seeds, drinks, dishes, fish, 27 materials, hats/tops/bottoms/outer, hair, 24 code-only UI names (sheet method, 78 gens); [ ] skill node icons (PLAN-SKILLTREE), pack/gem tier icons, 16 px variants, ids with no art: sticky bits like furniture without PNG.
19 NOV (coder TF-6/7/9, owner go): [x] TF-6 bar guests drawn (lean/drink poses, mug on the bar, spot markers, hand-over reach), TF-7 strip (bar/table badge, pouring, Grab all, Serve all, tray tap), TF-9 balance (BAR_SHARE_ASSUMED 0.3, test + simulate), BAR_GUESTS_ENABLED = true. [ ] TF-8 art (facing right/down poses, chip icons, marker art), TF-10 variety.
19 NOV (coder TF-1..5): [x] TF-1 bar spots, TF-4 chips where/pouring + grabAll + serveRoute, TF-2 chooseSpot + bar guests in the step, TF-3 handOver, TF-5 GameAPI grabAll/serveAll/handOver (all behind BAR_GUESTS_ENABLED=false). [ ] TF-9 balance sim + owner OK of the BAR_* numbers, TF-6 render, TF-7 strip UI, TF-8 art, TF-10 variety.
19 NOV (coder RUN8-9-CODE): [x] pourBarShouldShow + test; RUN 8 items 8 and 10 confirmed fixed; UNHOOKED_STATS (bait, deep cast, bag slots) still open.
18 NOV (coder RUN8-FIX): [x] RUN 8 items 1-6, 8-11 fixed in client/src/ui (not seen in a browser).
18 NOV (tester RUN 8): [x] open kitchen, first serve, Lantern Dark and dig mine walked in a browser on desktop and phone (e2e/run8.spec.ts, docs/FIXLIST.md RUN 8): 0 errors; open: pour bar too big on phone, OPEN sign, Skills icons, mine HUD says Crypt.

17 NOV: [x] TUT-2 tutorial (18 steps, always starts in a new game, Continue resumes) and small fixes (bubble vs buttons, Continue fade). [x] TUT-2 part 3 (built 17 Nov, coder; owner check in a browser pending): Daily / Events / Achievements quest panel (ledger-counted, SAVE 33 quests.claimed).
18 NOV (coder, last): [x] OPEN KITCHEN: annex about 2x bigger, no partition/doorway/door art (kitchenWallArt retired), compact start layout (SAVE 40). [ ] seen in a browser.
18 NOV (coder, late): [x] KITCHEN ANNEX replaces the walled ring (SAVE 39), fixed tavern shape (no shop-shape pick), round table retired for the square table, cellar door offers the build, farm art (scarecrow, straw bale, farm barrel, grass_b/c, kitchen_tiles) wired. [ ] seen in a browser.

18 NOV (artist MG-15 part 1): [x] dig mine block tiles, cracks, glint, cave-in states, exit tile, rock beetle PNGs + digArt.ts wiring. Open: skill/gear icons, exit and beetle hooks.
18 NOV (coder MG-7): [x] skill stats hooked into the rules (skillRules.ts, tests) and the Skills panel (More > Skills, tabs, tier locks, Learn/Respec ask first). Open: unhooked stats (see NEWS), dot on the button, art for skill icons (MG-15).
19 NOV (coder): [x] CAM-LOCK v2: always locked in play mode, Look around toggle in More, Settings camera option removed, first view centred in the free area (phone bug RUN 10 item 5; not seen in a browser on a phone).
18 NOV (coder): [x] kitchen is a walled tavern area (SAVE 37), CEL 3 racks 2/3/3, trader removed (guests + dungeon only), MG-1 skill rules + API (SAVE 38) and MG-2 level cap 12 (UI and rule hooks MG-7/8/9 still open), tap forgiveness, tutorial from 0 with zoom/tap/hold steps. [x] RUN 6 UI fixes (keg rack text, first-steps card off doors, fi ligature, bubbles vs button column); open: kitchen barrel under the phone button column (camera/layout hook).
19 NOV (artist): [x] PixelLab UI proof set (panels, buttons, tab, sign, bar, 10 icons) in art-src/pixellab/ui, not wired; wiring = ui worker after owner OK.
19 NOV (artist ICONS-1): [x] 42 PixelLab icons (items + UI side/More icons, catalog, packs) wired through sprites/icons and ui/icons; [ ] part 2: crops, food, drinks, fish, remaining materials, skill node icons, pack/gem tier icons, 16 px small-spot variants.
19 NOV (ui): [x] title screen reworked (Continue pill, save line, still-life) + dark panel frame wired into panelShell panels (border-image); [ ] tabs, round buttons, bar, parchment still unwired.
19 NOV (ui): [x] Panel close button wired to PixelLab close X art (ui/close.css, assets/ui/close_x.png).

The one roadmap for the game (owner + AI, 14 Nov). It replaces the loose idea list. Work top to
bottom. A phase is finished before the next one starts, unless the owner says otherwise.
How it works:
- Each numbered item becomes one step: a prompt in docs/NEXT-STEPS.md, one fresh session, one PR.
- Items marked [prompt ready] already have their prompt in docs/NEXT-STEPS.md.
- After each step: tick it here (move it to DONE) and update CLAUDE.md (short) and docs/NOTES.md.
- New ideas go in the IDEA POOL at the bottom, not into a running step.

The identity: hotel management + dungeon loot + workshop + pets + collectibles. Every part feeds
another part (gather -> craft -> decorate / upgrade -> earn -> go further), the player always has
something to look forward to, and the hotel and shop show what the player has achieved.

## 17 NOV OWNER SESSION (manager; this block comes first; details in docs/STATUS.md and docs/OWNER-AGENDA-17NOV.md)
DONE 19 NOV: STOVE 2 x 1 cells (SAVE 41, widenStoves). REVIEW 17 NOV fixes 1-5 done (daily re-claim, dead runs, level-up re-roll, ripe sparkle, ledger fold SAVE 34), tutorial stove supplies, guest walk on real elapsed time; open: crates/barrels/statues in the crypt look solid but are walkable (design question).
Live: https://pocketbarrel.com (PB-2/PB-3 done: domain, VPS, HTTPS, tools/deploy.sh). Done today: CAM-LOCK (camera locked on the walking avatar), ST2, ST3 (walkable heights), SG5/SG6, PB-1 rename, OA-1 hold-walk, OA-4/13/14 (quest hold, centered camera, open sign), OA-5 stove/barrel states, OA-2/12 table plates, OA-6 bar extension, OA-9 dungeon placement, OA-10 free wall items, HUD round 1, ON-0/ON-1 server skeleton + cloud save (flag off), ON-6/ON-7 prep (tools/ops + docs/OPS.md written, NOT run on the VPS). 18 NOV: locked camera has no edge clamp; rock PNGs wired; PERF-2 useContextAlpha:false (ticker pause/pooling not done).
17 NOV PLANS: [~] OA-7 cellar + kitchen room: docs/PLAN-CELLAR.md, CEL-1..5 and CEL-7 done 18 Nov (SAVE 36, doors, kitchen free, cellar built from the Room panel, reserve tier, tutorial steps); open: CEL-6 cask chips/ripe dots (basic tier chips done), CEL-8 art, CEL-9 decor, CEL-10 playtest, balance CEL 3 fixed 18 Nov (racks 2/3/3); the KITCHEN ROOM was replaced by a walled tavern area (SAVE 37). [ ] OA-8 upgrade points: docs/PLAN-UPGRADES.md, tasks UPG-1..UPG-8 (numbers are PROPOSALS).
18 NOV (coder MG-3): [x] dig mine first slice: generator, dig step, cave-ins, exit/deeper, skill hooks (light, ore sense, careful step, treasure sense), client path with code-art. Open: MG-4 extras, MG-5 art/UI polish (see NEWS).
23:17 NOV PLANS: [ ] MG-1..MG-16 minigames (docs/PLAN-MINIGAMES.md): dig mine with exit and rare blocks, dungeon round 2 content, minigame gear, skill tree (supersedes UPG when the owner agrees). Numbers are PROPOSALS.
19 NOV (coder DOORS): [x] owner bug ALL DOORS DO NOTHING fixed: the door area is the arch picture + 1 cell beside + spot + 1 cell in front (doorTapAt/doorWalkPoint), a door beats tap forgiveness, arrival stands 1 cell in front on a free non-door cell (doorArrivalPoint); tests innDoorsWalkAPI (every door, every room, new + migrated saves), e2e/doors.spec.ts. [ ] owner check on the phone.
19 NOV (coder MISCLICK): [x] misclick-proof interaction: priority on overlap, PC hover brackets + tag + cursor, E/Space/Tab keys, phone context button, press highlight + slide-off cancel, confirm ring, walk-target ring, Settings 'Big tap targets' (NOTES MISCLICK-PROOF INTERACTION). [x] guide ground trail + camera peek toward the guide target (coder 19 Nov, NOTES R16 GUIDE TRAIL + PEEK). [ ] owner check on the phone.
19 NOV (coder 3d): [x] KITCHEN ABOVE the tavern + MODULAR BAR + new start layout (SAVE 42, NOTES MODULAR BAR + KITCHEN ABOVE). [ ] Open: long shape bar is 3 pieces (annex 4 cells wide; widen it and move its suite/garden doors), browser check of the new start view, corner/T bar pieces in build mode by hand, tutorial pointer on the stove/barrel in the annex above.
Next in order: TUT-2 (one big tutorial + daily quests, event quests, achievements, OA-15) -> TF-1..TF-10 tavern flow (docs/PLAN-TAVERN-FLOW.md) -> FUN top 5 (docs/PLAN-FUN.md, events and things to do) -> OA-3 fishing redo (docs/RESEARCH-OA.md) -> OA-7 cellar + kitchen room (owner checks numbers) -> OA-8 upgrade points -> ON-2.. online P1/P2 (docs/PLAN-ONLINE.md) -> ST4 conveyors, SG3d, RN-1 renown, VG tasks. Art done 17 Nov: tap_stand_dry redo, wet tweak, bar-guest poses lean+drink (up, staging). Tap lever pull back (19 Nov, pixel edit, NOTES pourFx LEVER). Art pending: ripe sparkle hook, bar-guest poses facing right/down.
17 NOV: [x] OA-11 r2 run HUD (ui): dungeon/mine bottom pill with bag used/12 (tap = drawer), gold, gems, potion Q, food E, Leave/Abandon; slim info panel during a run. [ ] crypt Abandon needs the coder to pass onAbandon in game/uiShell.ts.
17 NOV: [x] UI audit round (ui): phone and desktop screens checked, chat lines no longer cover order icons.
DOC RULE (owner 17 Nov): every worker updates the docs and the roadmap: tick or add the roadmap item, NEWS entry, NOTES section, CLAUDE.md/BRIEF line when a rule changes; the manager rewrites docs/STATUS.md after every batch.

## PRIORITY ORDER (manager decision 16 Nov; the owner said: look at the whole roadmap and decide; this order wins over the phase order below)
THE GAME IN ONE PAGE: docs/GAME-VISION.md (owner 16 Nov: combine Growtopia + Travellers Rest + Habbo into one logical game). Three pillars: the TAVERN is the heart (Travellers Rest), the BLOCK WORLD is the engine (Growtopia/Pixel Worlds: blocks, seeds, open splicing, gems), IDENTITY AND HOME (Habbo: avatar, suite, stars). One loop: GATHER -> MAKE -> SERVE -> EARN -> BUILD -> SHOW -> deeper GATHER. Where the list below disagrees, this order wins:
 A. CORE FEEL now: hands-on pour + deliver, smoothness, first ten minutes, art pass (floors/walls, furniture, icons, avatar), headless-Chrome test after every batch.
 B. BLOCK WORLD DEEP: plant on any block, open splicing + preview + Book Splice tab, dungeon layout redo (docs/PLAN-SPLICE-DUNGEON.md).
 C. TAVERN DEEP: Inn Renown ranks (RN-1), regulars and guests with tastes (RG-1, GT-1, NC-1), orders board without timers (BD-1, with 9i questline), menu tiers from splice foods, cleaning + closing report, staff and guest rooms, big projects.
 D. IDENTITY AND HOME: finish avatar/NPC redesign and wardrobe, suite showcase, room stars and One Inn score, pets, pastimes, titles and badges.
 E. WORLD: new areas, seasons and events, deeper dungeon and mine, potions and accessories.
 F. ONLINE (owner go): safety first (mute/report/filter/server limits), then visits by name, lobby tavern, leaderboards; trading stays held.

Rule: the game must be fun and good-looking in a browser BEFORE it gets bigger or online. Depth that feeds the existing loops beats new areas.
VIBES FIRST (owner 16 Nov, updated): the game must look and feel like a cozy MEDIEVAL pixel game (Travellers Rest is the reference; see docs/ART-STYLE.md MEDIEVAL DIRECTION). Four art/feel tracks run in parallel with the features and rank above 2 onward: (A) furniture and item redo with matching icons (docs/ART-REDO.md); (B) CHARACTERS: a real pixel avatar and NPCs, medieval outfits and hats (docs/PLAN-CHARACTERS.md; U1 approved); (C) the OUTDOORS REWORK (1b below); (D) medieval content: new furniture, clothes, recipes and decor in medieval style (anvil, weapon rack, banners, chandelier, hearth, trestle tables).
NOW (in progress): outdoor tree/farm/door art hooks wired (NEWS OUTDOOR-HOOKS); C6 done; N1 done; art redo round 2; C11 outdoors hooks; character plan being written.
RESEARCH (17 Nov): docs/RESEARCH-VISUAL-GAMEPLAY.md (Habbo, Pixel Worlds, Travellers Rest: visuals + gameplay, original takeaways). Top 10 ranked tasks (details and sizes in that file, section 3):
   1. VG-1 ready dots + context hint chip (T, S-M, ui+coder). 2. VG-2 ONBOARD-1 first reward in 90 s + replayable guide (T, S, coder). 3. VG-3 RN-1 renown ladder with 3-unlock preview, first rank in 15 min (T, M-L, coder). 4. VG-4 JU-1 juice + ready idle fx (T, M, artist+coder). 5. VG-5 decor sets with set bonus (I, M, coder+artist).
   6. VG-6 share card + room postcard PNG (I, M, ui+coder). 7. VG-7 AU-1 sound bed (T/I, M, coder; owner OKs audio source). 8. VG-8 titles, emotes, held mug idle (I, M, coder+animator). 9. VG-9 next-small-thing line + away-report hook (T, S-M, coder). 10. VG-10 light as decor: glow + appeal tick (I, S-M, coder+artist).
1a. FROM THE DEEP DIVE (docs/RESEARCH-DEEP.md, 16 Nov; learned from Travellers Rest, Growtopia, Pixel Worlds, Habbo):
   - FP-1 first ten minutes: a skippable, short scripted opening with one-time tooltips (Travellers Rest players complain about a long, unclear, unskippable tutorial). Coder, no save change. Goes with the playtest.
   - JU-1 juice on the tavern loop (pour splash, coin arc, steam, guest reactions) and AU-1 sound and music (artist + coder): the vibes track; do these next to the outdoors rework.
   - GT-1 guests with tastes and NC-1 special guest types (with RG-1 Regulars), DS-1 decor sets, CL-1 cleaning, CR-1 closing report, GP-1 big projects, QL-1 small comforts: tavern depth, after 9g-2 (players praise decorating and variety, and complain of nothing to do after unlocks: keep long goals coming).
   - Safety lessons confirmed: Growtopia lost days to a recycle exploit and Pixel Worlds reset its economy, Habbo lost trust over chat and trading. Keep: no trading, no real money, balance tests as a gate, server authority later.

1. Playtest 2.1 + first-hour pass 2.3 (a real hour in a browser, one fix list; the owner or a browser-capable tester). Nothing else beats finding what is broken.
1b. OUTDOORS REWORK (owner 16 Nov: the dungeon and the fishing/lakeside look ugly; art and vibes, runs in parallel with 1): docs/PLAN-REWORK-OUTDOORS.md, tasks C11 to C16 (hooks + fx, dungeon juice, fishing/lake juice, crypt light, lakeside ambient, effects settings) and A15 to A23 (code-art crypt and lake now, PNG tiles/enemies/water/trees when the plugin is back), prompts in docs/QUEUE.md. Look and feel only: no rule and no save change. It goes before 2 (9g-2 and the rest) in both lanes.
1c. CHARACTERS U1 (owner 16 Nov, vibes: a real MEDIEVAL pixel avatar and better NPCs, Travellers Rest as the example; lifts the box avatar rule): docs/PLAN-CHARACTERS.md, tasks B7 (proportion sheet, no plugin, first), A24 prototype and style lock, C17 rig data, then A25 to A31 and C18 to C22, prompts in docs/QUEUE.md (CHARACTERS U1). The MEDIEVAL DIRECTION in docs/ART-STYLE.md applies to every art round. Runs in both lanes next to 1b; the box avatar stays as the fallback, no save change before C20.
1e. STACKING (owner 17 Nov): stacked blocks, walkable heights, conveyors, obstacle courses: docs/QUEUE.md ST1-ST5, after the tester fix list and the polish batch.
1d. DUNGEON REDO + GROWTOPIA SPLICING (owner 16 Nov, vibes/fun, rank high, runs in parallel with 1b and 1c; lifts the dungeon corridor/room rule and the soil-only, table-only splice rule): docs/PLAN-SPLICE-DUNGEON.md (exact CLAUDE.md wording in section 0), prompts in docs/QUEUE.md. Part A DG1 to DG5 (short corridors, varied rooms, nooks, secrets, landmark, pacing; traps/puzzle last, owner OK), part B SG1 to SG6 (general splice rule + specials, plant on any block, preview, Book tab, ~90 new seeds) with balance.test.ts as the gate, artist DA1/SA1/SA2 code-art first. Save bump only in SG4 (and DG5).
2. 9g-2 usable furniture and the cat (save 28), with PT-1 pastimes folded in; 9g-3 room stars; M-C One Inn score. These make the hotel and tavern feel alive.
3. 9i questline with BD-1 board orders (no timers): gives the player direction; fixes the first hour.
[x] 19 NOV furniture audit: plant, desk + 9 props redone (docs/NEWS.md FURN-AUDIT).
4. Art rounds continue every cycle (4.2 to 4.6): floors, walls, crops, food, tools, plants, avatar clothing. Art is always one lane busy.
5. 9h dungeon round 2 (after `npm run simulate` shows no source over 50%) and 5.5/5.4 deeper dungeon and mine.
6. RG-1 Regulars and RN-1 Inn Renown (the best research ideas: they make the tavern sticky). Then 5.1 pets, 5.2 potions and accessories, SM-1 slow makers (first slice of 5.3).
7. Phase 3 goals: skills 3.1, achievements and titles 3.2 (with TB-1), collections 3.3; 5.7 hotel 2 furniture sets; 5.8 world life (day/night, weather).
LATER (only after all of the above feels good): 9g-4 visitors, 5.6, 7.1 Tavern 2 (staff), JR-1 recipe journal, SE-1 seasons, 7.2 new areas, 7.3 random events, 7.4 buildings.
ONLINE (phase 6, step 10): after depth and a clean playtest. Order inside: AM-1 and SF-1 safety first, 6.1 server, 6.2 visits, then the rest. Needs the owner's go.
NOT NOW: phase 8 release (name, legal, Windows app) until the game is playable end to end; trading and marketplace and PvP stay held; real money, daily rewards, limited offers and lucky wheels stay rejected.

## LOGO (19 Nov): PocketBarrel animated logo done (logo.gif + favicon.png), see NEWS.

## DONE
Since 15 Nov (all merged and pushed 16 Nov): K2 casks and ripening, MB-2/MB-3 doors, hats and emotes (9g-1), usable furniture + cat rules + room stars (9g-2, 9g-3), first ten minutes (FP-1), tavern juice and sound (JU-1, AU-1), hands-on pouring, outdoors rework (crypt and lakeside art, effects, light, life), UI skin rounds 1 to 3, redrawn icons (63+), furniture redo R1 to R3, avatar layer art (down/up/right), medieval furniture, pixel art guide, research docs.
Rooms, avatar, walking, furniture, placing, inventory, chat, saving (steps 1 to 5b). Shop with
customers and the till (7), room shapes and character creation (7b), dungeon (8, 9), farm and
cooking (9b), mine and forge (9c), UI polish, atmosphere (light, shadows, sound), logo splash,
shop life (9d), ranks and the Book (9e), the lakeside: fishing and woodcutting (9f), housekeeping
(1.0: CLAUDE.md shortened; the full brief is docs/BRIEF.md, earlier steps' details docs/NOTES.md).

## PHASE 1A - The block world (owner's decision, 15 Nov; full design: docs/BLOCKS-PLAN.md)
Inspired by Growtopia and Pixel Worlds: a cell grid, blocks you place and punch, seeds that grow
and can be spliced, gems from everything, packs bought with gems, items as coloured squares,
and pickups that float above the head. It goes BEFORE the rest of phase 1, because the tavern
(9t B and C) and the livelier hotel (9g) are built on how things are placed. Pause them until BG1
is done. All prompts [prompt ready] in docs/NEXT-STEPS.md. Owner confirms the open questions
(BLOCKS-PLAN section 5) and the pack fairness rules (section 4, row 3) before BG1 and BG8.
BG1 Cell grid (32 px): rooms, furniture, floors per cell, navigation on cells, migration. [done]
BG2 Item icons: every item a rough shape and colour in a 32x32 square, drawn in code. [done]
BG3 Gain popups: items and gems float above the avatar's head (chest, kill, fish, harvest, pack). [done: BG3b wired every source, see NOTES BG3b + BG4b]
BG4 Gems: the second currency, dropped by everything, through the ledger. [done: every source, floor piles in the dungeon and mine, BG4b; numbers tuned in BG9]
BG5 Blocks and punching: place and break blocks by hits; drops, seeds, gems. [done]
BG5b Hold to repeat: hold a press to keep punching / chopping / mining and to place block lines. [done]
BG6 Seeds and the free-form farm: grow in real time, harvest by punching; old farm migrates. [done]
BG7 Splicing: two seeds make a new one; a Splice tab in the Book. [done, NOTES BG7]
BG8 Packs: Random Blocks, Basic Seeds, Common and Rare Clothes packs for gems, odds visible. [done, NOTES BG8]
BG9 Balance: gems in and out, pack prices, grow times, with the simulation tools. [done, NOTES BG9]

## PHASE 1B - One Inn (planner's proposal, 15 Nov; docs/INN-PLAN.md; owner confirms before it starts)
Merge the block world, the tavern and the personal room into one flow: a garden, a tavern and a
private suite connected by doors, with expeditions out of the inn. Proposed order:
0.1 PLAYTEST (phase 2.1 brought forward): one full hour from a new game, one fix list, fix it.
0.2 [x] R1 Refactor: split main.ts, localGameAPI.ts and config.ts; no behaviour change (NOTES R1).
0.3 [x] 9t B (guests and serving), [x] K1 Tavern kitchen: cooking moves from the farm to the tavern
    (NOTES K1), [x] 9t C (brewing, Menu; NOTES 9t C), [x] S1 Retire the shop (no loot customers; NOTES S1), [x] S2 trader (NOTES S2), [x] S3 rebalance gold and gems (NOTES S3),
    [x] T1 Bar taps, the register and the kitchen (zone, prep tables; NOTES T1),
    [x] K2 Ripening: aged and vintage
    drinks in casks, real time [prompt ready], then M-A Carpentry (blocks -> furniture) [prompt ready],
    M-B Connected Inn (doors, an Inn name): [x] MB-2 rules (save v27), [x] MB-3 client (doors, fade, hint); [x] H3 floors and walls from PNG hook.
0.4 9g livelier suite, then M-C One Inn score (tavern + suite stars + garden beauty), M-E suite
    showcase; 9i questline follows the flow. After that 9h and phase 2.2 rebalancing.

## PHASE 1 - Finish the core game
The loops that are planned must all exist before anything else is added.
1.0 Housekeeping: shorten CLAUDE.md. [done]
1.1 Step 9f - Lakeside: fishing and woodcutting. [done]
1.2 [x] Step 9t - The tavern (A, B, K1 and C all done): the shop becomes a tavern (owner's decision, 14 Nov). Guests sit, order
    drinks and dishes, the player serves and collects the coins; brewing; the loot stall stays as
    a market corner. [done: parts A, B, K1, C; NOTES STEP 9t, K1, 9t C]
1.3 Step 9g - Livelier hotel: hats, emotes, usable furniture, the cat, room stars, visitors.
    [prompt ready; BG1 is done, placement rules are cell based]
1.4 Step 9h - Dungeon round 2 (3 floors, boss) and two more dungeon types. [prompt ready]
1.5 Step 9i - The questline: chapters, progress, rewards, daily tasks. [prompt ready]

## PHASE 2 - Playtest and balance
No new features. Make what exists fun.
2.1 A full playthrough from a new game by the owner; one fix list; fix it.
2.2 Economy pass: prices, drop rates, xp curve, customer pace, craft costs (with the simulation
    tools). Raise the level cap from 8 to about 20 with a new curve.
2.3 First-hour pass: the first 60 minutes must explain themselves (quests, hints, pacing).

## PHASE 3 - Goals (small systems that give long-term reasons to play)
These reuse the quest event counters from 9i, so they are cheap.
3.1 Skills: own xp and levels for Mining, Farming, Fishing, Woodcutting, Cooking, Smithing and
    Dungeon, with small unlocks, shown in a Profile panel.
3.2 Achievements with titles, and unlocks through play: achievements, hotel level and shop level
    give furniture, decorations and trophies for the wall (open 100 chests -> a treasure chest to
    place; catch every fish -> a golden aquarium; beat every boss -> a boss trophy).
3.3 Collectibles in sets (for example crystals in 7 colours); a full set gives a special piece.
    Shown on a trophy shelf or display case in the hotel room; a tab in the Book.

## PHASE 4 - Art (step 6)
Changed 15 Nov (owner): art is now INCREMENTAL. Aseprite sprites (docs/PLAN-SPRITES.md, style in docs/ART-STYLE.md) replace
code-drawn art piece by piece, alongside the feature work; code art stays as the fallback. First proof: the tavern register.
The list below is the order for the rest, not a gate.
4.1 docs/ART-STYLE.md (done) and a test set: the register first, then the avatar, 5 pieces of furniture, one floor, one wall.
4.2 Avatar: clothing, hats, walk and sit frames.
4.3 Furniture and styles (home, shop, crypt, lake).
4.4 Outdoors: farm, lakeside, crops, trees, water.
4.4b [x] OUTDOOR-ART r1: new lakeside tree PNGs (6 variants, stump, 2 saplings), farm grass/soil/hedge redrawn (tools/gen-outdoor-art.mjs). [ ] hooks: drawTree PNG lookup, per-cell grass variants, farm decor (see NEWS). 4.4c [x] POND-ART staged (organic pond Wang set + decor, NOTES POND ART SET); [x] coder A3 (19 Nov): vertex-grid pond, cast cells by path, wiring (NOTES POND REWORK).
4.5 Dungeon and mine: blocks, enemies, chests, rocks.
4.6 Icons (materials, food, fish, gear) and the UI skin.
The look and feel wanted: rooms packed with small props; warm, soft light close to its source;
many people doing different things; outdoor places that are full (trees, bushes, flowers, paths).
Never copy another game; no screenshots of other games in the repo.

## PHASE 5 - Depth (pick in this order; each is its own step)
5.1 Pets: companions that follow the player, found as rare drops or boss rewards, named and fed,
    with funny idle moves and a page in the Book.
5.2 Potions with timed effects (speed, luck, mining, fishing, xp, night vision) and accessories:
    equipment slots, lucky ring, mining helmet, boots, a backpack for more bag slots; gear that
    changes how the avatar looks.
5.3 Farm 2: more crops, crop quality (normal, good, excellent, golden), scarecrow, greenhouse, (18 Nov artist: scarecrow, hay_bale, farm_barrel, grass_b/c, kitchen_tiles PNGs drawn, not wired)
    fruit trees, beehive; then animals (chickens, cows, sheep).
5.4 Mine 2: floors that go deeper with rarer ore (silver, gold, crystal, obsidian, starstone),
    hidden rooms and treasure rooms.
5.5 Dungeon 2: mini-bosses, difficulty levels, more themes (spider cave, ice, lava, void), each
    with a boss and a special reward.
5.6 Tavern and market 2: more displays (potion display, rare item display), a longer bar, a travelling
    merchant with a small changing stock.
5.7 Hotel 2: more rooms (kitchen, bathroom, balcony, a cellar), more furniture sets (royal,
    crystal, mushroom, pumpkin, cloud, ghost), an aquarium, instruments.
5.8 World life: day and night, rain and snow, birds, a notice board, a calendar, small secrets.

## PHASE 6 - Online (step 10 and on; after depth, owner's decision)
The long-term goal: a real online hotel.
6.1 Server, accounts (username + password), saves on the server, RemoteGameAPI.
    [x] ONLINE P1 server side (19 Nov): accounts + 13+ check, sessions, cloud save, read-only visit/share endpoints, bans + admin CLI, safe-env start check
    (server/, tests green; NOT yet run on the VPS). [x] client account panel + conflict dialog (ON-5, flag off, 19 Nov), [ ] RemoteGameAPI (P5).
    [x] LIVE CHECK (19 Nov late): server.pocketbarrel.com /api/health, register/login/logout, save PUT/GET, revision CAS + 409 newer_on_server, CORS
    for https://pocketbarrel.com OK; www is NOT an allowed origin (OPEN). [x] ON-5 review: account switch no longer pushes A's game into B, auto push
    helper (api/cloudAutoSync.ts, wired in settingsPanels 20 Nov, flag only), all error texts. [x] P2 scope: share/visit/board/report refuse every kind but 'hotel' (stored rows too).
6.2 Visiting rooms (by room name, like typing a world name; see BLOCKS-PLAN 3.9): see other players walk, sit, emote; public room chat with the filter, report
    and mute (section 13).
6.3 A lobby / town square as the shared place to meet; a room list.
6.4 Room ratings, room contests, leaderboards, profiles with showcases, titles and badges.
6.5 Room locks and access lists (open / friends / private; visitor, builder, admin), signs, a
    notice board, doors and portals between rooms, the tavern bar serving real players.
6.6 A small private test with friends; fix list.
6.7 Only after 6.6 and with new safety rules: friends list, guilds, a safe two-sided trade
    window, a player market. Gems stay untradable.

## PHASE 7 - A bigger world
7.1 Tavern 2: guest rooms to rent, staff to hire (a barkeep, a waiter), a bigger menu, a
    bakery oven, tavern events (a bard, a feast night).
7.2 New areas on the Map, one per step, unlocked by level: Enchanted Forest, Crystal Cavern,
    Snow Mountain, Tropical Island, Haunted Graveyard, Desert Ruins.
7.3 Random events (gold rush, meteor shower, ghost night, lucky day, fishing frenzy, a mystery
    visitor) and seasons (Halloween, winter, spring, summer), earned by play only.
7.4 Extra buildings: bakery, pet shop, alchemy lab, treasure vault, boathouse, clock tower.

## PHASE 8 - Release
8.1 The real, original name; new logo if the name changes.
8.2 Legal and safety check (ages 13+, rules per country, privacy text).
8.3 Windows desktop app; Steam page; a public test; launch.

## NEEDS THE OWNER'S DECISION (conflicts with CLAUDE.md; do not build until decided)
- Packs with random contents (BG8): DECIDED and built with the fairness rules in CLAUDE.md section 13
  (duplicates are allowed, extra copies are spares).
- Gems as a second currency next to gold (section 9): asked for; gold stays the tavern money.
- The block world answers a to d in BLOCKS-PLAN section 5.
- Mystery boxes: section 13 says no loot boxes. Only as a free reward with visible odds, or not.
- Trading, a player marketplace, player shops, a friends list: section 9 and 13 say not in v1.
  Only after phase 6 (online), with new safety rules.

## IDEAS FROM RESEARCH (lead, 16 Nov; NOT planned, owner confirms; details and fit checks in docs/RESEARCH-GAMES.md)
Inspiration only from Growtopia, Travellers Rest, Habbo Hotel and Pixel Worlds; nothing is copied. Existing steps above are unchanged.
Proposed order (each is its own step if the owner approves):
1. RN-1 Inn Renown: named ranks from the One Inn score unlock guest rooms, menu tiers, staff (after M-C). [coder] + rank badge [artist]
2. RG-1 Regulars: 6 to 8 named repeat guests with tastes, a Book tab, a small tip bonus (save bump). [coder] + guest looks [artist]
3. BD-1 Board orders: optional commissions, no timers, no daily reset (inside 9i). [coder] + board prop and UI [artist]
4. SM-1 Slow makers: hen coop, beehive, cheese press, real-time producers like casks; a balance test each (first slice of 5.3). [coder] + props [artist]
5. JR-1 Recipe journal: discover and track recipes in the Book. [coder] + silhouettes [artist]
6. TB-1 Titles and badges: cosmetic, from event counters (inside 3.2). [coder] + badge icons [artist]
7. PT-1 Pastimes: darts, dice, bard stool as usable decor (after 9g-2). [coder] + three pieces [artist]
8. SE-1 Returning seasons: yearly events, earned by play, never missable (inside 7.3). [coder] + decor [artist]
9. AM-1 Anti-macro guardrails: server rate limits and speed checks, with step 10. [coder]
10. SF-1 Safe visits first: mute, report, filter and chat-off visits before any public chat (phase 6). [coder] + UI [artist]
HELD for the owner (conflicts with CLAUDE.md sections 9 and 13): trading and a marketplace, PvP.
REJECTED: real-money gems or items, daily login rewards, limited offers, lucky wheels.

### DEEP-DIVE IDEAS (lead, 16 Nov; NOT planned, owner confirms; sources, fit checks and sizes in docs/RESEARCH-DEEP.md)
New items only; the ten above (RN-1 to SF-1) are not repeated. Suggested order is the numbering. None conflicts with CLAUDE.md.
11. FP-1 First ten minutes: a skippable 5-step nudge with one on-screen hint at a time, one-time tooltips on each new machine, a "what next" pin. S to M. [coder] + hint UI [artist]. Extends 2.3; avoids the Travellers Rest tutorial complaints.
12. AU-1 Crowd soundscape and music: murmur and clinks that scale with guests, a cheer on a served round, a soft music loop, a toggle. S to M. [coder] + sound pass [artist] AU-2 (19 Nov): code-made music loops, volume sliders, more SFX done in client/src/audio; game/ hooks WIRED 19 Nov (music per place, title music, Music slider, serve/bite/confirm/error SFX; NOTES AU-2). [ ] SFX default volume 0.35 vs 0.7 (owner).
13. JU-1 Loop juice: pour splash and foam, coin arc into the register, "delighted" ding, stove smoke. S. [artist] + hooks [coder]. Render only.
14. GT-1 Guest tastes: favourite drink, dish or rank per guest; served-to-taste means a bigger tip or gem; menu variety raises satisfaction. Needs balance test and save bump. M. [coder]
15. [x] NPC-TALK lines data (19 Nov, 428 lines; hooks in NOTES NPC LINES). NC-1 Odd guest archetypes: a few funny, memorable guest types with portraits and one-liners (pairs with RG-1). S to M. [artist] + npcLines [coder]
16. DS-1 Decor style sets: matching pieces add a small capped appeal bonus and a named look title (keeps the 3-per-type and 100 caps). M. [coder] + set art [artist]
17. CL-1 Cleanliness and troublemakers: spills show as mess, a broom clears them; a rude guest is shooed; never required. M. [coder] + props [artist]
18. CR-1 Open/Closed sign and closing report: guests, gold, tips, mood; optional, no forced hours. S. [coder] + sign and panel [artist]
19. GP-1 Grand projects: staged long builds (hearth hall, cellar, stage) as a gold and goods sink and the answer to "nothing else to work for"; balance test. M to L. [coder] + stage art [artist]
20. QL-1 Quality of life: recipe favourites, "craft again", bag search, item descriptions. S. [coder] + UI [artist]
Later: IQ-1 ingredient qualities (flavour tags) after GT-1 proves out. Rejected again after the deep dive: trading, real-money gems, daily rewards, PvP.

## IDEA POOL (not planned yet)
- (owner 20 Nov) ONLINE P2 DECIDED: ONE SHARED LOBBY (public space, live avatars), visit rooms BY NAME (search), only hotel/garden/lobby are visitable; www redirects to the apex (done). Coder (opus, server/ + cloud client) after the food-stash job.
- (owner 20 Nov) TUTORIAL SPLICE STEP: when the guide reaches splicing, GIVE the player a few starter seeds (ledger reason start/guide, a fixed safe pair from splice.json so the result is known and fun) so they splice once and get the feeling; guide.json step with preconditions (guideStock.ts), pointer to a young plant, then the second seed, then the result popup. Coder, after the food-stash job (same guide files).
- (owner 20 Nov) SPLICING MORE EXTENSIVE: the splice system (BG7 / SG1: spliceRule.ts general rule + splice.json special recipes) needs more depth. Ideas to plan (ask the owner before building): more hand-authored special recipes and discoverable combos, a splice Book/log of found pairs with hints, 3-seed or catalyst splices, mutation/quality traits and rare outcomes, ore and style results (SG3), a dedicated splice station/UI with a result preview, splice skills (seed_lore, harvest_moon are Soon nodes), balance gates (seed ratio under 0.85, closed loops). Planner writes docs/PLAN-SPLICING.md first, owner reviews, then a coder builds.
Item descriptions and comparison, favourites, search in the bag, a pet that sits on your head,
candles that burn down, a rare rainbow, shooting stars, footprints in snow, hidden passages, a
hidden NPC, mine carts, mining companions, fishing tournaments, a radio with music.

- [ ] TUT-3 (owner 17 Nov, NOT priority now): splicing becomes part of the ONE tutorial. The new game gives or places a few different seeds/blocks (varied, visible somewhere in the world or bag), and a tutorial step has the player splice two of them, so people understand splicing at once (guide.json step + event/world proof, firstTen tests, GUIDE-UPDATE checklist). Later splicing grows into a bigger feature.

- [~] UID-1..13 (ui, owner 18 Nov, docs/PLAN-UI-DECLUTTER.md): DONE 18 Nov: side column 5 buttons incl. Worlds (1; 19 Nov owner: Worlds back in the column, OPEN sign hangs from the top edge on a rope), one badge on More (9), info one line + 3 px xp bar (4), small OPEN sign (6), no phone labels (10), HUD fade info + side only (3), idle-only one-line guide (2), Bar rows 4 controls (5). SKIPPED by owner: hotbar changes (7); the hotbar never fades. Not done: panel tab icons (11; the listed panels already have max 3 tabs), welcome hint merge (12), world plaque (13).
- [x] UIR-1..12 (ui, 18 Nov, Lantern Dark): tokens, frameless HUD, round buttons + dark hotbar, toasts + chips, dark panel shell, flat 44 px rows, catalog tiles, floating place pill, Book cream pages, Quests/Settings regrouped, character maker + hotel shape + title dark, run HUD pill, lantern tabs and pill buttons, old .frame iron CSS and Sell CSS removed (client/src/ui/lantern.css). Open: Skills dot hook (game/), fish bar not seen.

- [~] PixelLab furniture redo (owner 18 Nov, docs/PLAN-PIXELLAB-ART.md): batch 3 done = 18 tavern pieces (down facing); next: right/up facings, hotel pieces, decor, farm, walls/floors (156 of 200 generations used); render hooks for stove, tap stand pour and bar surface height fitted 19 Nov (NOTES PIXELLAB-HOOKS).
- [~] SK-0..9 (planner 19 Nov, docs/PLAN-SKILLTREE.md; manager accepted 19 Nov): real skill tree (7 branches, 92 linked nodes, keystones, capstones), level cap 30 + XP from every loop, pan/zoom tree UI, 98 icons. [x] SK-1 tree v2 rules + data + SAVE 43 + unlearn/undo API; [x] SK-2 xp.json + grantXp in every loop, levels to 30, hp/attack after 12, balanceXp gates + simulate XP table. [~] SK-3..5 stat hooks: [x] 36 stats hooked, 46 nodes live (20 Nov); 17 nodes stay live:false until their mechanic exists (NOTES SK-3..5), SK-6 tree UI, SK-7 icons [x 99 wired 20 Nov in the Skills panel: client/src/assets/ui/skills, ui/skillIcons.ts; ore_sense held back (reads as a bomb)], SK-8 tester, owner sign-off of the [OWNER] numbers.
- (owner 19 Nov) SLOT PIECES: bigger tap stands (3-4 slots) as catalog upgrades, mixed drink+food slot pieces, menu variety attracting more guest kinds (ties to guests with tastes); build after the slot-panel redo + food stash.
- [x] RUN 12 UI items (19 Nov, ui): off-screen pointer edge arrow, wall-step card scrolled into view, Workshop chip text, side discs readable. [x] camera ease to the guide target (coder 19 Nov). [ ] Open hooks: grid at overview zoom + selected small piece outline (render side).
- [~] R16 guide highlight redo (19 Nov, ui): shared ui/highlight.css .pk-hl (corner brackets) + new arrow DONE, not seen in a browser; open: hover uses pk-hl (coder), walk-target ring; footstep trail + camera peek done (coder 19 Nov).
- [x] A1 guide pointer and stock fixes, A2 build pick and aids (19 Nov, coder; not seen in a browser; tester verifies, UI worker restyles the tutorial later)
- (owner 19 Nov) RECIPE ROOM (a PUBLIC SPACE, ties to online P2 and the Book): one room that shows every block, plant, furniture piece and tool placed on display, with its RECIPE / source on a sign or tap card on each (crafting, splice pair, drop table, brew/cook inputs), plus other useful things (stations, a bulletin board, quest board, notes); other players can JOIN that map live. The owner may build it himself by playing later: so the game needs (1) a way to mark an owned room as an official PUBLIC SPACE (admin/owner flag on the server, shown on the Worlds board), (2) enough building tools: place any block/item freely in that room (a creative/showcase mode for the owner account), recipe cards as placeable wall/surface items (data-driven from recipes.json, splice.json, loot.json, food.json), (3) live visiting with avatars (ON-9). Not planned yet: design after ON-9; keep the Book + recipe data ready for it.
- (owner 19 Nov) WRITABLE SIGNS (like Growtopia): a sign item (wall / floor / on a block) with player text (max ~60 chars, word filter, no 'inn'), stored on the item (optional FurnitureItem.text, SAVE bump + migration + test); when the avatar is within about 2 cells a small bubble pops up above the sign showing the text, hides when you walk away; edit by tapping the sign in build mode (text input, 44px, phone keyboard safe); visitors in online rooms (hotel, garden, public spaces) can read them (server view includes sign text, filtered); recipe-room cards can reuse the same item with auto text. Needs: shared rule (text clean/limit, near check), render bubble (reuse chat bubble style), build UI, server roomView/protocol field + leak tests.
- (owner 19 Nov) IDEA: a big STEAMPUNK JELLYFISH with arms (brass + glass dome, steam pipes, mechanical tentacle arms): original design as a legendary lake catch (hard without upgrades) and/or a deep dungeon/mine boss; art via PixelLab (large sprite + attack/idle frames). Owner saw something like it somewhere: ask for the reference.

- [x] Tutorial UI redo (R13, 19 Nov): one compact card, seen in a browser; markers and tray mugs bigger (render/markerSize.ts).
- [x] 3e FOOD STASH + REFILL LOOP (coder, 21 Nov, SAVE 44): serving hatch with STASH_SLOTS 4 x STASH_CAP 6, one-click Food stash panel, dishes on the menu only from the stash, Refill all (stash + taps), 'Tap N is empty' / stash toasts, low-stock data (TavernView.lowStock), migration 43 -> 44. [ ] Open: low-stock marker art in the world (artist hook), not seen in a browser.

## OWNER BATCH 21 Nov (Desktop "manager new roadmap.txt"; do in this order, small/UX first)
- [x] OB-1 POURING INPUT (coder 21 Nov: whole canvas = pour press while a pour waits, a stray tap under POUR_AWAY_TAP_MS away from the stand pours nothing; POUR_FULL_MS 1400 -> 1000 OWNER OPEN; the HTML pour bar is no longer mounted, the world gauge stays; context button off via CONTEXT_BUTTON_ENABLED; not seen in a browser): on phone the WHOLE SCREEN is the pour hitbox (like fishing), same on PC (no annoying cancels); tapping a beer faster; ONE progress bar only (two show now); big yellow Serve button makes no sense (remove/rethink).
- [~] OB-2 LAYOUT (coder 21 Nov: new games only: bar in the annex's bottom row in line with the back wall, dining group one row up, stove + barrel 2+ free cells from the tap stand on all 5 shapes, tested; register = ART HOOK: the sprite shows keys + drawer to the guests, needs the customer side): stove higher/further from the taps (no accidental tap click); bar ONE block higher (fits the wall); register still faces the wrong way.
- [~] OB-3 TEXT/UI (ui 21 Nov: opaque compact toast card + phone text clamps done in ui/ob3.css; level-up string shortening and "tutorial stays visible" need game/ hooks; not seen in a browser): still too much text on phone; level-up ("Level 4") and similar messages are bugged (huge, see-through); tutorial needs more attention and must stay visible until done.
- [x] OB-4 PUNCH/BUILD SWITCH (ui 21 Nov: ui/punchToggle.ts + css; coder 21 Nov: mounted in game/hotbarBag.ts, st.punchMode (session, default on), chill = taps/holds never break blocks or plants (shared/src/punchMode.ts), placing unchanged, dungeon/mine always hit; not seen in a browser): a punch icon left or right of the hotbar to switch between chilling and breaking.
- [~] OB-5 CLOTHES (ui 21 Nov: hat tiles/arrows apply on click, Wear button gone; clothes tiles already applied on click; bald sides + tool icons open): hats/clothes apply on click (no scroll + "Wear" button); bald from some sides (hair/hat layers separate? decide with the new avatar); avatar icon for changing clothes + tool icons (axe, sword, standard ones) redo.
- [~] OB-6 MINE REWORK (coder 21 Nov: [x] J4 smooth punching: hit flash + 1 px squash, chips away from the avatar, rising tick, trauma shake on breaks, Reduce shake setting, queued hold beat; [ ] J5..J9): punching blocks not smooth (also hold-mining); caves, mobs, random events, laser shooters; exit at a random place as a hologram portal you must find without dying (not a cement block with no exit); very rare gems (topaz, ruby...) that splice into gem blocks.
- [~] OB-7 FISHING (coder 21 Nov: [x] J10 bobber dip: 'early' outcome + recast lock, bobber under water, buzz; [ ] J11 catch popup, J12 pier/boat/beach): bobber goes under water, you must tap before it comes up (instead of fast tapping), then the existing reel game; dock/pier too small, boat too small, water better; avatar stands partly on water at the beach; item above head bigger + weight and rarity shown.
- [~] OB-8 LOOT FEEL: items drop on the ground and the avatar picks them up (gems flying to the character is liked); research how other games do loot and drops; RARITY everywhere (numbers/events can be a "rare" rarity too). Coder 21 Nov: [x] J1 drops core (shared/src/drops.ts), [x] J2 first slice (dig-mine ore + crypt kill drops land on the ground, magnet into the bag, leave/deeper sweep, crypt death loses them; chests, mimic, boss and gem piles unchanged; render/dropView.ts placeholder look), [~] J3 basics (shared/src/rarityView.ts, ui/rarity.ts, rank word on dungeon loot floats, popup chips get the rank in aria-label/title). [ ] Open: hotel/farm/lakeside drops, rarity on bag/hotbar/Book/catalog/orders/catch surfaces, drop art (glow/beam), owner numbers. Not seen in a browser.
- [ ] OB-9 ART: floor still ugly (spent ~2000 gens: learn PixelLab prompts online first, do not spend more unless it works); music too boring ("text file played"), more/better sounds. OB-9 music DONE in code 21 Nov (musicForm.ts, musicFx.ts, musicVoices.ts, music.ts; docs/NOTES.md OB-9 MUSIC): owner must LISTEN and say what is still dull; floor and sounds (SFX) still open.

## PART 2: PREVIOUS 3D ROADMAP TEXT (ROADMAP.md lines 1-153 as of 2 Dec, replaced by the clean roadmap)

# ROADMAP

## 3D (from 29 Nov; the plan is docs/PLAN-3D-BUILD.md batches 0-6 + docs/PLAN-3D.md; everything below is 2D history, frozen)
- [x] B0 seams, B1 tavern loop, B2 build/bag/catalog/hotel/avatars, B3 farm + lake + blocks/plants, character creation, title screen, perf (tavern 2345 -> 216 draw calls), floor/wall styles.
- [x] B6 SWITCH (29 Nov, owner): pocketbarrel.com = 3D, old 2D at /team-2d.html.
- [x] ECON-1 (30 Nov, owner approved BALANCE PROPOSAL 1): gems are the everyday money (guests, run coins, all prices), gem drops x4, packs x8, SAVE 45; gold = rare trade money, buying OFF until the server owns the wallet (docs/PLAN-3D-ECONOMY.md, NOTES ECON-1).
- [ ] Avatar: connected Blender body + head/hair (owner: ship together after the picture). [ ] B4 dig mine (running), crypt. [ ] B5 parity + phone pass (tester RUN 3D-1 running). [ ] Then (owner order proposal): accounts + visiting -> shared lobby -> server-owned inventory -> trading; content: candy-gloss collectibles, physical gold, club, couple furniture.
## COMBO ROADMAP (30 Nov, manager; owner: "I want this game to be a combi of all games", "add your own things")
BUILD ORDER (1 Dec, planner + manager review): docs/PLAN-BUILD-ORDER.md says WHAT IS BUILT NEXT, in waves: 1 broken things and save risks, 2 first minutes + tavern fun, 3 depth, 4 uniform look, 5 online-gated. It wins over the order of the K stages below; the stages stay the list of record (tick both). Every idea of the five 1 Dec studies is placed or has a why-not in its coverage table.
Sources: docs/RESEARCH-GROWTOPIA-PIXELWORLDS.md (GP), RESEARCH-TRAVELLERS-REST-CUBIC.md (TC), RESEARCH-HABBO.md (HB). The ideas and numbers there are PROPOSALS; read the study before building one. [OWNER] = needs the owner's yes first. [SERVER] = needs the server to own items and gold.
What each game gives us: Travellers Rest = the tavern is the heart. Growtopia = seeds, splicing, farms that grow, showing off. Pixel Worlds = every activity pays, runs with a goal. Cubic Castles = your own block realm with blocks that DO things. Habbo = rooms with a use, and trading that is safe.
OWNER 1 Dec (evening): FUN + BLOCK FEEL. (a) Fun minigames: the TAVERN CLAW first (skill, visible prizes, earned tavern tokens, never gems), then Mug Tower, Barrel Bowling, Cellar Rats, Bard's Beat, Darts 2.0, Sky-Block Race (docs/PLAN-FUN-MINIGAMES.md; owner Q49-51). (b) Blocks that play like a block world: free voxel REALM on the save (from /voxel.html), place on any face, higher than 3, hop/jump, fade what hides you, better block sounds and cracks (docs/PLAN-BLOCKS-CUBIC.md slices B1-B7; owner Q52-54; B1-B3 change the fixed rule CLAUDE.md 5 BLOCKS, so the owner decides first). DECIDED 1 Dec evening (owner: follow the advice, Q49-54 yes): B2-lite + B5 now, F1 claw next (shared/ slot), B1 realm right after (tech plan first), Mug Tower + Barrel Bowling as small client games.
OWNER 1 Dec (late): the dig mine with full blocks does not work in isometric. Manager advice: cave floors with breakable rocks/ore nodes, low dark rims, ladder under a rock, floors per depth (old rock-mine rules newMineRun exist); alternative: side view in the mine only. Block digging moves to the realm (B1). DECIDED (owner: do what is best for the whole game): CAVE FLOORS. Plan: docs/PLAN-MINE-CAVES.md (planner running); build after the claw frees the shared/ slot.
OWNER 1 Dec night: INVENTORY slides up, CHAT slides down (compact like Growtopia / Pixel Worlds), TRADE window like theirs (rules + UI now, real trades when the server owns items). PLAN-BUILD-ORDER 2.19, 2.20.
MANAGER RULE for every new feature: it must give something to the tavern (menu, seats, looks or renown). That guards against Travellers Rest's biggest complaint, side loops that pull you away from the tavern.

RESEARCH INBOX (standing owner rule 30 Nov: every finished study goes to the manager, who files the useful parts in the right stage here; problems in our game go to docs/FIXLIST.md). VS = RESEARCH-VISUAL.md number, GA = RESEARCH-GAPS.md.
| Study (docs/RESEARCH-*.md) | State |
|---|---|
| GROWTOPIA-PIXELWORLDS, TRAVELLERS-REST-CUBIC, HABBO | filed |
| VISUAL (screenshots), GAPS (controls, Pixel Worlds, pricing) | filed |
| GAPS economy of all five games (GA section 5) | filed |
| GAMEPLAY (GP2), EVENTS (EV), ITEMS (IT) | filed (top picks below; the full lists are in the files) |
| DEPTH (DP = idea number): mine, crypt, fishing, first 10 minutes, day 2 | filed 1 Dec. DP1 bug confirmed in code, being fixed; DP2-18 filed below. Other "our code lacks X" claims: re-check when built |
| GROWTOPIA ROUND 2 DEC (RESEARCH-DEEP-GROWTOPIA ROUND 2 DEC): GT12 realm keys (offer, accept, leave), GT13 trade safety card + receipts, GT14 guide as optional task list, GT15 realm host tools, GT16 tavern of the day | filed 2 Dec, wave D-GT (pages blocked, snippets) |
| ART-UNIFORM (AU = action number) | filed 1 Dec. Colour bug + item pictures not loading in 3D confirmed in code, being fixed; AU3-14 filed below; AU15 (PixelLab polish) parked: about 344 generations left by the ledger, not checked live |
| CODE-PERF (CP = finding number) | filed 1 Dec. Backup-overwritten-before-load confirmed in code; the other findings: re-check when built |
| FIVE-GAPS-A (FA: Cubic Castles, Pixel Worlds), FIVE-GAPS-B (FB: Growtopia, Travellers Rest, Habbo) | filed 1 Dec in PLAN-BUILD-ORDER (coverage table). Claims marked "not checked" or from search summaries: re-check when built |
| DROPS-RARITY, BLOCK-FEEL, FUN-MINIGAMES (1 Dec, cloud) | filed: ROADMAP DROPS + RARITY, PLAN-BLOCKS-CUBIC (B1-B7), PLAN-FUN-MINIGAMES (claw, mug tower, bowling ...) |
| DEEP-TRAVELLERS-REST / -GROWTOPIA / -PIXEL-WORLDS / -CUBIC-CASTLES / -HABBO (1 Dec night, cloud) | filed in PLAN-BUILD-ORDER waves D-TR, D-GT, D-PW, D-CC, D-HB (10-11 picks each); decisions 64-78 in OWNER-DECISIONS. Web pages were blocked by the cloud network: facts from search snippets; re-run with the wiki hosts allowed (PC setting) for hard numbers |
| CUBIC-CASTLES ROUND 2 DEC (2 Dec, cloud; fetches blocked, snippets) | filed in PLAN-BUILD-ORDER D-CC: DC11 airborne build, DC12 instant feel, DC13 access card + build trail [server], DC14 landing stone + road board [server], DC15 lantern hunt, DC16 undo line, DC17 plot preview, DC18 realm sound bed; realm gaps G1-G8 in RESEARCH-DEEP-CUBIC-CASTLES |
| COMBO-COVERAGE (1 Dec) | filed: PLAN-BUILD-ORDER WAVE C (C1-C12), specs + original content in PLAN-WAVE-C.md, decisions 79-83 |
| THEME RESEARCH x4 (1 Dec night): DEEP-UI, DEEP-ART, DEEP-EVENTS-SOCIAL, DEEP-AUDIO-ONBOARDING | filed: PLAN-BUILD-ORDER waves E-UI, E-ART, E-EV (incl. a 12-month event calendar), E-ON; decisions 89-99 |
| MEDIA SWEEP x5 (1 Dec night): RESEARCH-MEDIA-GROWTOPIA / -PIXEL-WORLDS / -CUBIC-CASTLES / -TRAVELLERS-REST / -HABBO | filed: waves F-GT, F-PW, F-CC, F-TR, F-HB (8 new ideas each, grep-checked). ~25-36 searches each, but every page fetch was blocked (DNS not allowed): snippets only, no screenshots. PC: allow the hosts listed in each doc for a real pass |
| TRAVELLERS REST ROUND 2 DEC (2 Dec, cloud) | 8 new picks D-TR11..D-TR18 in PLAN-BUILD-ORDER (book counts, catch plaque, booth seat, aisle check, packed-house marks, house projects, friend hand, tavern sink audit). Pages still blocked (fandom, steam, gameplay.tips): snippets only; PC: allow the TR wiki + steam hosts and re-run |
| ROUND 2 DEC, Pixel Worlds (2 Dec, cloud): RESEARCH-DEEP-PIXEL-WORLDS 'ROUND 2 DEC' | filed: PW11-PW16 in PLAN-BUILD-ORDER wave D-PW ROUND 2 (tracked pin, big daily pool, shuffle-bag companions, item card everywhere, no-pickup flag, wiring lite). Pages still blocked (DNS): snippets only; PC must allow pixelworlds.fandom.com, steamdb.info, steamcommunity.com, reddit.com |
| PLANS 1 Dec night | PLAN-REALM-B1 (block realm, S1 running), PLAN-MINE-CAVES (slice 1 running), PLAN-ONLINE-3D (O1 done, O3 running), REVIEW-WHOLE-GAME + REVIEW-CODE-HEALTH (running) |
| HABBO ROUND 2 DEC H2-1 OWNER ROOM CONTROL (RESEARCH-DEEP-HABBO R3.1) | idea: owner can show the door (kick, back after 10 min), ban 1 h / 1 day / for good, ban list + unban, per-visit cap 2/4/8; visitors stay read-only. Wave D-HB2, with O5. Owner: ok? |
| HABBO ROUND 2 DEC H2-2 HIDE WHERE I AM (R3.2) | idea: 'Show where I am: Everyone / Nobody', default Nobody for a new account; visitors never see a login name. Wave D-HB2, with O7/O8. |
| HABBO ROUND 2 DEC H2-3 SANCTION LADDER (R3.3) | idea: shared/data/sanctions.json alert, 1 h chat mute, 18 h, 7 d, 30 d + 'Why was I muted?' card; mute is chat-only, play + cloud save go on. Wave D-HB2, with O6. |
| HABBO ROUND 2 DEC H2-4 TRADE PASS (R3.4) | idea: canTrade(player, now): account age or renown ranks + 1 commission + 'how trading stays safe' card read; server gate. Wave D-HB2, before TRADE_ENABLED. Owner: numbers. |
| HABBO ROUND 2 DEC H2-5 REPORT FROM THE LINE + NEW-DEVICE CHECK (R3.5, R3.7) | idea: long-press a chat line = Report / Mute / Block with 10 lines context; new-device login re-asks the password, Account panel shows last sign-in. Wave D-HB2, with O7/O8. |
| HABBO ROUND 2 DEC H2-6 EVENT SIGN (R3.6) | idea: one preset event sign (Tasting / Tune / Open house) for 2 h on the Listed board, 1 per day, plaque only. Wave D-HB2, wave 5 after S1. |
| GAP GT+PW 2 DEC GX1 ROUND ON THE HOUSE (RESEARCH-GAP-GROWTOPIA-PIXELWORLDS 3) | idea: buy a round of mugs for all seated guests (solo) or visitors (online), costs only your mugs, renown +1 per drinker capped. S-M. Wave G-GX, solo first. Owner: no solo, yes before visitors. |
| GAP GT+PW 2 DEC GX2 TOOL SKINS | idea: 3-5 looks per tool (pickaxe, rod, ladle, hammer) earned by Book / renown / records, never bought. S-M, optional Player.toolLooks. Wave G-GX. Owner: no. |
| GAP GT+PW 2 DEC GX3 SPOTLIGHT TRADE OF THE DAY | idea: one skill branch is "in the lamp" by date; its first task gives bonus xp + keepsake tick; no streak, no gems. S. Wave G-GX, with 3.12 / PW12. Owner: no. |
| GAP GT+PW 2 DEC GX4 SLOW-MAKER LADDER | idea: SM-1 makers on a ladder of 1 h / 8-12 h / 24 h / 3 d, none spoils; balance test per rung. S. Wave G-GX, fold into SM-1. Owner: no. |
| GAP GT+PW 2 DEC GX5 WHAT'S NEW CARD | idea: after an update a 3-5 line card with Try-it buttons + Menu > What's new history, version stored locally. S. Wave G-GX. Owner: no. |
| GAP GT+PW 2 DEC GX6 ECONOMY PROMISE CARD | idea: Menu card, 6 plain lines (gems earned in play, no money buys gems or packs, odds per item, trade window, log); extends GT13 / FH8. S. Wave G-GX. Owner: no. |
| GAP GT+PW 2 DEC GX7 COIN CHIPS BY SIZE | idea: drops, pop and pill use fixed colours + sizes for 1 / 5 / 10 / 50 / 100. S. Wave G-GX (feel). Owner: no. |
| GAP GT+PW 2 DEC GX8 FAIRGROUND WEEKEND | idea: monthly 3-day yard gathering claw, mug tower, bowling; stubs from spare goods by value; prizes by SCORE not luck. M. Wave G-GX. Owner: YES (Q87 no claw token wallet; item-to-stub sink). |
| GAP GT+PW 2 DEC GX9 RUNWAY NIGHT | idea: theme card, dress up, 3 NPC judges with a fixed rubric, best-score plaque. S-M. Wave G-GX. Owner: no. |
| GAP GT+PW 2 DEC GX10 TRAVELLING PEDDLER | idea: 10 min visit twice a month, 3 fixed oddities for gems, local only (no mass alert). S-M. Wave G-GX. Owner: YES (prices, gem sink gates). |
| GAP GT+PW 2 DEC GX11-GX14 (TRADE DAYS, CHALLENGE HOUR, HEARTH LEGEND CHAIN, FRIEND STONE) | ranks 11-14 in the study, not top 10: monthly one-tweak days (M), 2 h walking-clock challenge with participation floor (M, owner yes), 20-step level-gated chain (M, owner yes), friend share code (M, server, owner yes). Waves G-GX / 5. Sources: pages fetched, wiki Fandom + steamdb blocked, see the doc section 0. |
| GAP TR/CUBIC/HABBO G1 ON THE HOUSE (docs/RESEARCH-GAP-TR-CUBIC-HABBO.md #1) | idea: free mug from the tray to a seated guest who did not order; cheer, mood, renown max 3/night. S. Wave G-TCH. No owner Q. |
| GAP TR/CUBIC/HABBO G2 MENU BOARD SLOTS (#2) | idea: menu holds N items (start 4, +1 per renown rank, max 10 drinks / 12 dishes), old saves keep their menu. S. Wave G-TCH. Owner: yes? |
| GAP TR/CUBIC/HABBO G3 DISH + DRINK DEPTH PACK (#3) | idea: 18 dishes / 10 drinks today (TR about 48 dishes); add 12 + 8 per pack, data only, balance gate. S per pack. Wave G-TCH. |
| GAP TR/CUBIC/HABBO G4 REGULARS (#4) | idea: 6 named locals with a favourite order who return when it is on the menu; tip + Book entry. S-M. Wave G-TCH. |
| GAP TR/CUBIC/HABBO G5 TAVERN CREST (#5) | idea: shield + 2 colours + symbol from parts, no text, on sign / banner / apron / postcard. S-M. Wave G-TCH. |
| GAP TR/CUBIC/HABBO G6 WILD PATCHES (#6) | idea: 6-8 fixed forage spots (herbs, berries, mushrooms) regrow in real time, dish/brew inputs only. S-M. Wave G-TCH, with D-TR8. |
| GAP TR/CUBIC/HABBO G7 COCKTAIL TABLE + STATION LADDER (#7) | idea: mix two finished drinks into a cocktail, pitcher stand, press + still as renown gifts. M. Wave G-TCH, with C4. Owner: numbers, yes? |
| GAP TR/CUBIC/HABBO G8 HEN YARD (#8) | idea: self-running coop (eggs, later milk), NO care meters, dishes only. M. Wave G-TCH. Owner: yes? |
| GAP TR/CUBIC/HABBO G9 HAND ITEM + TOAST (#9) | idea: carry a mug/plate as hand item, Toast / Eat emote, guests cheer; cosmetic. S. Wave G-TCH, with C2. |
| GAP TR/CUBIC/HABBO G10 HAGGLE TAP (#10) | idea: optional 3-tap timing bar on commission hand-in, +/-10% inside the day cap; later reused by a guest bed. S. Wave G-TCH. |

K0 FEEL FIRST (running now)
- [~] (1 Dec: A1 one disc + centring, icon family 51 live, tutorial C2 forced steps + traveller DONE; left: PC artist gear/tool/item icons, C3 pinned guide button) OWNER 30 Nov late: REDO the HUD icons and round buttons (no circle under the Menu lines, glyphs centred in their circles, nicer Build / Worlds and the rest; owner sees a sheet first) and REDO the tutorial with current knowledge (memory hud-icons-tutorial-redo; PLAN: docs/PLAN-HUD-TUTORIAL-REDO.md, parts A/B/C; owner: the whole game UNIFORM, all icons one style incl. pickaxe/sword, Aseprite + PixelLab OK). FIRST in the next batch.
- [~] (built 30 Nov incl. RUN 3D-4 leftovers; PC tester verifies) RUN 3D-3 dungeon + mine feel fixes + longer enemy warnings (verify, ship).
- [~] (1 Dec: Q9 dodge roll + longer tells (red ground mark kept) + Q10 attack button with hold DONE in crypt and mine; left: a stick in runs, the ONE TARGET outline) Controls: moving never shares a finger with acting (PLAN-CONTROLS-MOBS; first try in /voxel.html, then the game). Dodge + red ground marks before new monsters.
- [x] (wired 30 Nov behind BLOCKY_CHARACTERS / BLOCKY_MOBS, both on; left: real-phone check, yellow-wash bug) Blocky characters with rounded edges (owner 30 Nov) + blocky monsters, 10 crypt + 5 mine.
- [x] (30 Nov: ghost, phone framing, crypt light + rims; shadow + rim on people DONE 1 Dec) Readability: target ghost on the exact cell, dim and dashed when out of reach (VS 1); phone framing, avatar about 12% of screen height instead of about 8% (VS 3; keeps the camera lock); crypt light map, check against the RUN 3D-3 art first (VS 6); firm shadow + rim so people stand out (VS 5, do it with the blocky characters).
- [~] (hit bar VS 14 + slimmer guide/toasts VS 13 done 30 Nov; stick + WASD in the 3D rooms DONE 1 Dec; left: crypt/mine stick + Action button + dodge (M1)) Touch: stick and action button size and side settings (GA 7); a tiny hit bar and name on the block you work on (VS 14); slimmer guide card and toasts (VS 13). Two-thumb layout follows PLAN-CONTROLS-MOBS (VS 11).
- [~] FIX NOW (1 Dec, coder running): tutorial dead end (DP1; also the rod line DP18), near-black item colours in 3D (AU1), family item icons in 3D (AU2; old painterly PNGs are NOT loaded, they would bring the mixed style back).
- [ ] First pour within about 3 minutes, before the splice chain (DP3). [OWNER Q31]
- [ ] "Welcome back" card: ready brews, dishes, ripe plants, new commissions, the craving; tap a line to go there; no gift, no expiry (DP4, S-M). No approval needed.
- [ ] Local step timings in the debug view so a tester can time the first 10 minutes (DP17, S).
- UNIFORM LOOK (owner: the whole game must be one style; AU):
  - [ ] STYLE FIVE (owner 1 Dec: "make the style like those games"; docs/STYLE-GUIDE-FIVE.md, sheet docs/art-sheets/style-five.png): build its 10 ranked slices; quick wins first: 1 directional block bevel, 2 toy-bright realm day, 3 UI radius/spacing tokens; then ramps module, light presets (tavern kept), three-value check, stair block shapes + stair pieces (owner stair photos, mood only), candy-gloss rank materials, icon render pilot. The rulebook R1-R16 is the AU7 draft [style lock, OWNER Q32].
  - [ ] World rule on one page: world = flat palette colour, rounded blocks, no outline, light top-left; UI/icons = pixel, Endesga 32, 2 px outline (AU7) [style lock, OWNER Q32].
  - [ ] Icon pipeline: render 10 furniture pieces from our 3D models with a pixel + outline step (AU3) and paint 30 flat goods with the family painter (AU4); one sheet for the owner [style lock, Q32]. Then the other renders (AU5) and about 83 painted icons (AU6).
  - [ ] Surface colours and rank glows onto palette ramps + a test against new off-palette colours (AU9, no lock). Hand models for the 4 renown pieces (AU14, no lock).
  - [ ] After the lock: character-maker thumbs pixel pass (AU10), own mugs/plates/pies (AU11), blocky trees and drop chunks (AU12), skill icons (AU13), light presets + tone mapping test shots (AU8, changes the approved warm mood). [OWNER]
- [x] (1 Dec, built; NOTES SAFE LOAD) NEXT CODER (CP1, CP2): safe loading. Never replace the backup until the save has fully loaded; catch a load crash in the 3D boot and offer the backup; tell the player when saving fails; clean old save keys. Tests with broken saves.
- [ ] PHONE SPEED (CP3-7, after safe loading): measure on a real S24 first; free guest/skeleton/marker memory (study: 44 MB after 1 simulated unattended hour); do not block the first frame on body.glb; cap point lights (study: 8 in a new tavern, budget about 4; lighting look is approved, compare shots); shrink first load (about 697 kB gzip JS, unused PixiJS in it). Full list: RESEARCH-CODE-PERF.md.
- [ ] Blocky characters with rounded edges (owner 30 Nov) + blocky monsters, 10 crypt + 5 mine.
- [ ] Readability: target ghost on the exact cell, dim and dashed when out of reach (VS 1); phone framing, avatar about 12% of screen height instead of about 8% (VS 3; keeps the camera lock); crypt light map, check against the RUN 3D-3 art first (VS 6); firm shadow + rim so people stand out (VS 5, do it with the blocky characters).
- [ ] Touch: stick and action button size and side settings (GA 7); a tiny hit bar and name on the block you work on (VS 14); slimmer guide card and toasts (VS 13). Two-thumb layout follows PLAN-CONTROLS-MOBS (VS 11).

K1 THE TAVERN COMES ALIVE (solo; OWNER 30 Nov: YES, the next big step after K0; the numbers still need approval)
- [x] Menu breadth tip: more different things on the menu = a bit more per guest (TC 3). Built 30 Nov (houseBonus.ts; owner Q1 yes; NOTES K1 HOUSE BONUS).
- [x] Decor that matters WHERE it stands: seat comfort, copies count half instead of the 3-of-a-type cap (TC 1+2). Rules built 30 Nov (seatComfort.ts, appeal.ts; owner Q1 yes). Seat glow while placing + pay popup split DONE 1 Dec; left: the build-mode seat line in the 3D client.
- [x] (1 Dec, SAVE 48, tavernNight.ts; NOTES TAVERN NIGHT) Tavern night: ring the bell, a short rush, last round, a night card (TC 5).
- [x] Tavern renown ladder: named unlocks, more than 8 guests (TC 4) (K1 slice 4 done 1 Dec, SAVE 49; gift art and the 12-guest phone check open). (owner: follow the recommendations)
- [x] Commission board (TC 8, K1 slice 5, done 1 Dec, SAVE 50; day caps 12 / 25 / 30 set by the wallet gate, OWNER OPEN; wanted pins in the stove/barrel panels and E on the board prop open) and weekly cravings shown ahead (TC 9, K1 slice 6, done 1 Dec, no save).
- [x] Recipes with a free slot (any root / fruit / fish) so spliced crops reach the menu (TC 7).
- [x] Plan with numbers: docs/PLAN-TAVERN-DEEP.md (7 slices; owner 30 Nov: follow every recommendation, docs/OWNER-DECISIONS.md).
- [~] Looks that go with K1 (30 Nov ui: tags, tap fill, bottle shelf, runner, dark floor DONE; candle rhythm + recipe grid DONE 1 Dec; living tables DONE 1 Dec; left: off-screen tag edge): three tavern tones (dark calm floor, lighter furniture, table runners) (VS 4), then candle rhythm (VS 15); small service tags over a ready stove, low tap or empty hatch (VS 7, never repeat order bubbles); living tables and bar, visible tap fill, bottle shelf that grows with the menu (VS 16); recipe grid showing have/need (VS 8).
- [ ] GP2 (after the K1 slices; they make players think instead of count): Riddle Orders (a guest describes a wish), The Whole Round (serve a group in one trip), Pinned Wish (pin a goal, see the steps), Patron Tales and Patron's Nook. Later: Spill Run (carry full mugs through your own course, no jump needed), Grand Supper, named giant fish.
- [ ] IT: guild sets per activity (decor appeal needs its own set rule, else new decor adds nothing), collectible tankards guests hold, maker's-mark casks (IT 2, 6, 10).
- [ ] DP6 Metalworks for the tavern: spare ore forges tankards, a chandelier, a tap front, a brazier, a sign, a display case (looks and appeal, never sold). [OWNER Q34]
- [ ] DP8 Fish on the chalkboard: some cravings and commissions name a fish dish after its first catch. [OWNER Q35]

K2 SEEDS AND THE BLOCK WORLD (before the one-world tutorial is built)
- DROPS + RARITY (docs/RESEARCH-DROPS-RARITY.md, filed 30 Nov; manager choices, owner may veto: solo player drops YES as groundwork; drop parties only in the host's OWN realm (server); 120 s ground life, then back to the dropper's bag; fish weight = display + records only, never a payout; legendary broadcast = same room only (no friends in v1)):
  - [x] K0 world drops for every break in hotel/tavern/farm (shared/src/roomDrops.ts, SAVE 46, shared/ coder 30 Nov), drop life 120 s + max 40 per room (ideas 1, 8). Left: lakeside trees and chests.
  - [x] K0 rank names silver/gold/rainbow + LEGENDARY banner (cloud 30 Nov) (idea 2, part). Ground glow ring + find moment (chime, burst, legendary slow-down) DONE 30 Nov.
  - [x] K1 player drop button (amount stepper, confirm for ranked/big stacks; noDrop items cannot drop) (idea 6, 30 Nov). Pickup filter 'Rare and better' DONE 30 Nov (SAVE 47).
  - [~] K1 fish records per species in the Book + "NEW RECORD" on the fish card DONE 30 Nov (SAVE 47); left: perfect reel lifts a quality tier (12); trophy plaque furniture (11).
  - [ ] K2 server: safe drop party pouch in own realm, legendary broadcast, weekly lake board (cosmetic only), drop log (7, 9, 10, 14). Guard rails: research doc section GUARD RAILS.
- [x] (solo part done 30 Nov, SAVE 46: roomDrops.ts + Drop button) OWNER 30 Nov: GROUND DROPS everywhere: a broken block / harvested item pops out and is auto-picked up (magnet, like the mine OB-8); a player can DROP an item from the bag (drop party later, server-owned in shared rooms). Save bump. Needs the shared/ coder slot.
- [x] OWNER 30 Nov: every caught fish shown in 3D with weight + rarity; rare names silver / gold / rainbow + LEGENDARY banner (cloud 30 Nov).
- [x] FIX (cloud 30 Nov, option B built): common block seeds shrink (about 0.45 seeds back per seed: SEED_BACK_CHANCE 0.3 + 2-4 blocks x 5%), so a farm cannot grow. Proposal: basic terrain returns at least 1.1, grown or placed blocks pay no gems (GP 1; balance gate). OWNER 30 Nov: YES. This replaces the "block seed ratio under 0.85" rule for basic terrain.
- [ ] Basic terrain grows in 30-45 s, not a flat 2 min; ripe plant shows its count; hardness + crack stages per block (GP 3, 6). [OWNER numbers]
- [~] (C1 rules + C2 forced steps, guide card, thirsty traveller bonus DONE 30 Nov; C3 pinned guide button + senders DONE 1 Dec; 1 Dec dead end fixed: steps the 3D game cannot do are hidden with available:false (NOTES GUIDE V2 AVAILABILITY); left: build the realm blocks, plots (tavern_built/home_built/land_bought), a rich soil / sapling / planks seed path that matches the step texts, then show those steps again) Tutorial: force only the first few steps, then a pinned guide button; a thirsty traveller at the realm by step 5-6 so the tavern is felt early (GP 2, TC problem 8). [OWNER]
- [ ] Blocks that do things: song block, spring cushion, bell, lantern; no dice or chance games (TC 17, HB safety).
- [ ] Showcase pieces: outfit mannequin, curio shelf, Collection Hall pedestals for Book finds (GP 8, HB 7). Melt-down bench for spare clothes (TC 10).
- [x] Block world looks: height reads (shade per level, dark drop edges, weaker grid) (VS 2); depth haze (VS 17) (ui cloud 30 Nov, heightReads.ts; left: strong seams near cursor / while building, foot shade at walls beyond AO); Hand as the first quick slot + quiet empty slots (VS 9, 10) [OWNER: input change]; bag as a bottom drawer (VS 12).
- [ ] Showpieces: pedestal, glass case, mannequin, sign letters with an info card (VS 18); room postcards on the Worlds cards (VS 19).
- [ ] Fishing and pets: one last tap to land the fish, never lost for being slow (GA 4); your own pond shapes which fish bite (GA 5); a cat that now and then sniffs out a find, no care meters (GA 8). Any reach bonus is bigger at home than when visiting (GA 3).
- [ ] IT: block shapes for every building block (STAIRS done 1 Dec, STYLE 7: oak + plank stairs; slabs, posts, rails, roofs open) and doors, hatches, windows (IT 1, 3). Our counts: 119 furniture (only 14 do something), 22 blocks (no shapes, none act), 44 clothes.
- [ ] IT: storage chests and seed drawers BEFORE item numbers grow (IT 4); curio cabinet and catch boards (IT 5); item card that shows what a thing is made from and used in (IT 7); first sound and light blocks (IT 8); new wear slots: aprons, boots, back (IT 9).

K3 RUNS WITH A GOAL
- [ ] Crypt rune gate: 3 keys open the stairs, optional crystal caches (GP 4).
- [ ] Kitchen buffs for realm work: dishes help growing, punching, fishing for a while (GP 5). [OWNER numbers]
- [~] New monsters wired with their warnings (PLAN-CONTROLS-MOBS part B): Twin Ooze DONE (2 Dec); Wickling, Rattlebones, Ash Bowman, Tomb Ram, Gloom Bat, Lid Warden, Bell Keeper still use only models.
- [x] DP2 Crypt round 2 (3 floors, more enemies, mimic, boss): ON since 2 Dec (DUNGEON_ROUND = 2; Q33 owner may still switch it back). [OWNER Q33]
- [ ] DP9 "What this trip is for" line at mine and crypt entry and on the exit card (S, no approval).
- [ ] DP5 Mine lift: reaching depth 4 and 7 opens a start there; show the deepest depth. [OWNER Q34, save change]
- [ ] DP10 One thing to DO per cave type; DP13 hand-made room mixes (after dodge + new mobs). [OWNER]
- [ ] DP14 First-defeat wall trophies; DP16 a new dish page from certain safe-return finds. [OWNER]
- [ ] Fishing: DP7 visible fish shadows to choose from, DP12 each fish fights its own way, DP11 a bottle on the reel bar (fixed list, no random loot), DP15 lake keeper's milestones. [OWNER Q35]

K4 BUILD GAMES AND ROOMS WITH A USE
- [ ] Cogworks + parlour games: plates, levers, bells, timers linked by two taps; no random results, no items or money moved (HB 1, builds on two-state showpieces).
- [ ] Room purpose (Gallery, Game Hall, Alehouse) changes what visitors/NPCs do (HB 2). Guest rooms that earn (TC rentals).
- [ ] Parkour kit: start, checkpoints, finish, best time (GP 9, TC 19). Needs a jump. [OWNER]

EVENTS (EV; the calendar for a whole year is in docs/RESEARCH-EVENTS.md). Already built: 3 dailies without a streak and 4 two-week festivals that pay only gems.
- [ ] 1 festival frame v2: kept progress, stamp card that never expires, item rewards, replay of a past festival, an off switch per event. 2 calendar board + weekly cravings. 3 Midwinter Lights (starts 15 Dec: a thin version or wait a year) [OWNER]. 4 Harvest Feast with a judged display table. 5 cosy surprises that wait for you. 6 fishing weigh-in. Later with a server: a shared town goal, build show, player-hosted events last (no fees, stakes or chance).

K5 SAFE ONLINE AND TRADING (order fixed: protections first)
- [ ] [SERVER] OWNER IDEA 30 Nov: "if it all works out, basic seeds pack should auto adjust to the economy". OWNER YES 30 Nov ("everyone should pay the same, otherwise it does not work"); design: the PRICE adjusts (contents and odds stay as shown), worked out by the server from real gem and seed supply, inside a fixed floor and ceiling, slowly (small steps, at most weekly), same price for everyone, the change shown on the pack card; no countdowns or "buy now" nudges (CLAUDE.md 13). Test it first in the money simulation, with bots and alt accounts (hoarding or dumping must not steer the price).
- [ ] Before any trade number: a money simulation over weeks incl. bots and alt accounts (HB 3). Item passport: id, origin, serial from the first copy (HB 4).
- [ ] [SERVER] Moderation tools + a person for reports BEFORE chat or visits (HB lesson 5). Safe Key / recovery + trade hold (HB 6). [OWNER]
- [ ] [SERVER] Two-sided trade table: any change resets Ready, written summary, hold to confirm; market stall with anti-scam rules; no dropping items for others (HB 5, GP 10).
OWNER DECIDED 30 Nov: items are TRADEABLE, pack contents too (a player-driven economy; nothing is bound to the account for coming from a pack). Guard that keeps this fair: real money never buys gems or packs, directly or through an exchange.
SAFETY DECISIONS [OWNER] still open before real-money sales or meeting players: gold sold for money conflicts with CLAUDE.md 13; limited legendaries need a written rule update; a 13+ checkbox is not real age protection once players can meet.
- [ ] Social screen rules before online: names only when near or speaking, short capped bubbles, two offer trays with Cancel and Accept far apart (VS 20). The trade table fits the biggest honest deal, so nobody drops goods to trade (GA 9).
- [ ] [SERVER] Basic seeds pack price, advice (GA section 4; designed by the researcher, no known precedent): a BRAKE (up when earned gems or seeds are plentiful, down when scarce) [OWNER to confirm the direction]; at most 5% a week, 170 to 340 gems; from earned-gem medians, not savings; freeze with too few players or a staff switch; run unseen for 6+ weeks first (GA 2); show an 8-week price line with the reason, never next week's price (GA 1); a purchase is refused if the price changed since the player saw it. Weak spot: if bots are over half the counted accounts, medians do not protect.
- [ ] [SERVER] Weekend fishing weigh-in, free entry, keepsake for all (GA 6, fits the events study). Before any melt-down or collection bin: simulate players cornering its cheapest input (GA 10).
- [ ] [SERVER] Trading basics from the economy study (GA 5): server-owned items, all-or-nothing trades, item history, backups, a stop switch for all trade or one item; a new account trades only after some play (stops alt farms); items earned in solo play need a rule (saves can be edited: keep them untradeable or reissue them) [OWNER]; no buy / craft / splice loop may profit at any pack price from 170 to 340; furniture and clothes need ways to be used up.

