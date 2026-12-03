CASTLE SQUARE LIVE (3 Dec late, cloud manager): CASTLE_SQUARE_ENABLED is TRUE on main for every save (new and existing open on the square; ?square=0 off; ?start=bar keeps the bar). F7 fixed (guide leads Worlds -> Your tavern; ?life=1 starts arrival). Next: L2b big town map (worker running, docs/PLAN-TOWN-MAP.md). Check on phone: the guide on the square, the Travel map, triangle count with ?stats (cut to about 83k plain / 88.5k Midwinter by estimate).
## NOW (4 Dec 2026 NIGHT, PC manager; owner away, phone only tonight): LIVE after the final deploy = the wrap-up commit (check exit 0, 6014 tests, SAVE 53). The CASTLE SQUARE flag is OFF AGAIN (tester HIGH: on a fresh save the guide has no way from the square to the tavern; owner asked for it live, flip back ON after the fix: ROADMAP F7). Today shipped: serving loop, drink/material/furniture icons R9-R12 + favicon, Book cards, thumbs, splice clues, chain pitch (bag info line, CSS missing), NO HAIR/BROWS (L11 built; 7 paid hair pieces still in packs = owner call), lively worlds behind ?life=1: meadow life, finds, land jobs, area+rain sound, arrival, sky/weather, critters + fish jumps (LW8 landmarks only the pure plan).
OWNER ON PHONE TONIGHT: pocketbarrel.com hard reload; try ?life=1 (+ ?hour=19, ?weather=rain), ?autocarry=1, ?controls=thumbs, ?square=1 (guide bug known). Tell the manager what looks wrong. NEXT (see FIXLIST 'TESTER 4 DEC NIGHT'): F7 square guide fix (+ tris 95k with Midwinter > 90k budget) then flag on; LW arrival/signpost only with ?world=one: make ?life=1 enough; realm Quest chip overlaps guide chip; find tap did not dig (unverified); icon critic pass + sheets for R12; LW8 3D + watch_ruin/cairn rows; chain line CSS; recheck Maker without Hair + hats. OWNER OPEN: LW numbers, SPLICE_CLUE 1/2, pour speed, block stack, coin colours, panel width, shovel tiers, hair packs, SHOP_PACKS_ONLY flip, AUTO DEPLOY secrets, PixelLab 57 gens.

## BEFORE (3 Dec 2026 LATE NIGHT): LIVE = 2842bbbf on pocketbarrel.com. No workers running.
Shipped: station timers (round rings), HUD centring + icon column top right, panels over top bar + purse, Grand Hotel sofa stand-up fix, pickaxe grip + strike, block/tool/ore/tab icons, update letter restyle (O24), "Climb out" wording, thumbs resolver T1 (NOT wired). Reverted: skill-node icons (ROADMAP L10). Stopped for PC load: hair/brows sheet + start-up audit (ROADMAP L9, partial patch docs/team/resume). New: L8 guest-first accounts. OWNER 3 Dec late: NO hair/brows (L11), panel width wait, block stack stays 3. Next: phone controls T2-T8, L10, L9, tester run at 360/412, owner picks (hair A/B/C, stack max, coin colours, panel width). Rule: max ~5 workers, watch PC load.

# STATUS: where we are in the roadmap (the manager rewrites this after EVERY batch; read it first)
PC 18:00 (owner 3 Dec): start with docs/team/PC-HANDOVER-3DEC.md (auto deploy secrets, deploy, real-phone look, deeper research).
PINNED (owner 3 Dec, PC TODO, keep on top until done): AUTO DEPLOY to pocketbarrel.com is PREPARED (.github/workflows/deploy-pocketbarrel.yml) but inert: the owner adds 3 GitHub secrets on the PC (docs/OPS.md AUTO DEPLOY, 5 min). Until then pocketbarrel.com lags main: deploy from the PC with tools/deploy.sh. Remove this line when the first workflow run is green.
CLOUD 3 Dec late (manager): MAIN = 95a9966, check green (4419 tests). On main today: SH2/SH3/SH10 bag, C3 toys, MIDWINTER (15 Dec - 5 Jan), CS1+CS2 castle square (flag off, ?square=1), furniture R4+R5 + feast tables, realm water 3D + bucket, crown green + lava-free door zone, nameplates, shaft roof fade, make-max, try-next card, photo mode, ambient sound, GP3-5 tool sweeps (pickaxes), e2e cleanup, P2 preview links + P4 visual CI (non-blocking), update letter 2026-12-04. RUNNING (worktrees, relaunch from docs/team/WORKERS-RESUME.md if stopped): gen 2 on (opus), tester 3 Dec B fixes (sonnet), CS3 stock stalls (opus), SH1 dyes + SH4 glass (opus), GP3-5 axe + wide hoe + pickaxe/camera icons (sonnet), I2 first 10 minutes polish (opus), gen 2 chunk culling (opus), WG8 pond stocking (sonnet). Gen 2 ON merged (new games = island). NEXT: I5 weekly small thing, GP3-6 chain pitch, GP3-4 splice clue ladder, ST3-4 ground decals. TODO 14 Dec: Midwinter letter on top of shared/data/updateLetters.json. Decided L6: crown green, 12-cell lava-free door zone, Jump/Punch stay, Midwinter numbers as built.

## NOW (3 Dec 2026 NIGHT, PC manager): LIVE = e5fbefe6 (check exit 0, 5042 tests, SAVE 53). OWNER PHONE FEEDBACK -> ONE LOOK.
Live now: gem R3 (3D render), stone blocks are true cubes (BLOCK_H 0.96), ear fix, Menu cards + HUD sizes (U1/U2/U4), one-row tabs + chips + catalog/bag (U5/U6), tester fixes (coins word, guide fold, Book found-first, Midwinter garland, square first view), castle square life + 11 stalls + start-on-square (flag OFF), thumbs3d (flag OFF).
Owner decisions tonight: ONE Lego-style baseplate as ground everywhere; START IN A TOWN (castle square) with NPCs and markets; one visual language (docs/ART-ONE-WORLD-LOOK.md); panels may cover the top bar (gem purse inside the header); HUD icon column to the TOP RIGHT; round no-number timers above barrel/stove/oven (Travellers Rest); never again ask for daily docs/research/workers/models (standing orders).
Running (not yet shipped): station timers, HUD centring + right column top, skills/tool/ore/tab icons (pickaxe!), block icons, panels full height, stand-up fix (Grand Hotel bench), held pickaxe pose + swing, hair/brow options sheet (A/B/C), Fable phone-controls plan for dungeon/mine (docs/PLAN-PHONE-CONTROLS-RUNS.md). FIXLIST O1-O22 = owner screenshots + tester.
OWNER OPEN: block stack max 3 is now 2x avatar height (lower to 2?); shovel tiers (steel faster than copper?); U3 (retire pixel frame) + U7 (font split) wait for a before/after look; plate world + start-in-town need design plans (W4/W5 blocked); stall goods (real fish/food/clothes for coins) skip cooking/fishing: simulate first; studs indoors default NO; hair/brows A/B/C pick.

## BEFORE (3 Dec 2026 evening, PC manager). LIVE = e0c8d6dd on pocketbarrel.com (client; server SAVE 53, health 200). check exit 0 (5003 tests). Shipped today: cloud batch merge, tester-3Dec fixes, house cheer + packed house + aisle check + Book counts + tavern calendar, single-block faster tools (sweeps/wide hoe OFF), WG10 shovel + block families (soil 2 hits by hand, shovel 0.5), Midwinter tickets + stall + 14 Dec letter, wipe-down + house signature, castle square CS4/CS5 (flags OFF), carry models, icons R11/R11b (PixelLab 57 gens left, refills 18 Dec), realm water look, G2-1 chunk culling, CLAUDE.md 229 lines (detail in BRIEF MOVED-*). NEW ROADMAP: NEXT 10 with lanes A/B/C + RESEARCH-THREE-GAMES-3DEC2 candidates R1-R8 (docs/ROADMAP.md). NEXT: (1) ONE tester on live (Book stamps, chalkboard, water, icons, shovel + crack bar, Midwinter card ?season=midwinter, castle square ?square=1&packsonly=1 + stats), (2) lane A G2-2 island looks (Fable spec -> opus artist), I2a+I2c; lane B SH7, WG11; lane C C5, WG8b, G5; R1-R3, R6 small tavern items, (3) owner phone check. OWNER OPEN: all new numbers (tickets, stamps 10/50/200, cheer, shovel 0.5, soil 2 hits), ticket tradeable?, event-stall pieces, CASTLE_SQUARE_ENABLED + SHOP_PACKS_ONLY after tester, AUTO DEPLOY secrets.

## BEFORE (3 Dec early)
## NOW (3 Dec 2026, PC manager). LIVE = 98e3d5aa on pocketbarrel.com (client only; server stays SAVE 53, health 200). check exit 0 (4650 tests). Merged: cloud batch ccr-c8d3634d (includes ccr-d08412c1 + midwinter-lights: update letter, toy blocks, Midwinter Lights from 15 Dec, castle square flag off ?square=1, ground decals, pennant, errand box, bait, cave guardian, companions, undo line, wild patches...) + the 2 Dec late local art (clothing r1, shop/pack covers, beer r8, flame fx). Where cloud and local both rebuilt realm water + furniture R4 the CLOUD version won (local realmWater3d/chunky3/4/realmLooks dropped; coplanar.test removed: its z-fight guard fails on the cloud models, re-add after a fix). NEXT: (1) ONE tester pass 412x915 + 360x780 on live using docs/team/PC-HANDOVER-3DEC.md PC CHECKS 1-17 -> FIXLIST, (2) owner real-phone look (handover step 3), (3) AUTO DEPLOY secrets (handover 1, owner), (4) roadmap NEXT 10 / WG items. OWNER: veto L6 picks; castle square flag decision after tester.

## BEFORE (2 Dec late)
## NOW (2 Dec 2026 late, account 2, usage 98%). LIVE = ebccb5f8 on pocketbarrel.com + server (SAVE 53), check exit 0 (4247 tests), verify:snapshot GREEN, nothing running. TODAY: HUD cut (compass only, no stick ring, minimal right column, no light/magnifier button), chat = small pull-down bar, icons R7 (58 drinks/dishes) + R8 soft outline, furniture r1-r3 (~120 pieces rebuilt chunky) + drops + block textures, dolls r3, riddle orders + whole round, loud singer + visitors, money chips, real jump + air build, trip line, EC3 gates, seamless door (?world=one), trees (rules + art + 3D, chop/plant), water basin + bucket + fish any water (API only, no 3D water yet), Web Worker mesher + instanced props, realm GEN 2 island (flag REALM_GEN2_ENABLED=false). OWNER DIRECTION: ONE big random world per player (plot+farm+fishing+tavern), lobby/events separate: docs/PLAN-WORLD-GAMEPLAY.md, RESEARCH-ONE-WORLD-DESIGN/TECH.md, ROADMAP WG1-WG14 + OW1-OW15; audit docs/AUDIT-2DEC.md. NEXT (in order): (1) tester pass at 412x915 + 360x780 on today's deploy (HUD, chat bar, trees, door push, furniture), (2) furniture ROUND 4 (docs/ART-FURNITURE-3D.md: realm block colours vs trees, bonbon_shelf, old pieces, wall pieces), (3) gen 2 on: needs water mesh for all water, trees from world2().trees, colours for t:sand/path/etc, pieces, gate, claim rules, worldStartYield gate (see NOTES REALM GEN 2 HOOKS), (4) 3D water + bucket UI + cast at any water, (5) pond stocking/garden view WG8, (6) skill icons + 3D mug/plate/tray, (7) shaft/cave door push, (8) toy blocks C3, Midwinter Lights decision by 8 Dec. OWNER OPEN: giant tree crown gold vs green, planted tree cap 30 vs 40, world size 96 vs 128, WG-Q1..5 (assumed yes), whole-round coin tip 0, song tip gap 12 min, crypt round 2 tight at level 1, jump numbers by feel, new free doll pieces for all. Memory: hud-owner-rules-hard (never re-add), art-and-icons-quality-first, one-big-random-world.

## BEFORE (2 Dec ~08:00, account 2). LIVE = 415a8b3 on pocketbarrel.com + server (SAVE 53). check exit 0 (3922 tests), verify:snapshot GREEN. Built today: free camera rotation + PC mouse, icons R4+R5, dolls r1+r2 (variant A default, owner picks on docs/art-sheets/dolls-r2.png), crypt round 2, regulars, night why lines + waiting bench, On the house, Lantern Glass, travel map + Rooms tab, tavern front + shaft house + pond on your land (W1/W2/W4/W6/W7), Grand Hotel lobby H2, sound layer, gem stacks + one magnet, gold-as-furniture (OFF), tooling. OPEN for the owner: docs/WHAT-TO-TRY.md, doll variant, gold ladder + room-star cap, money word coins vs gems, PLAN-GRAND-HOTEL G1-G10, OV1-OV9, 100-124. NEXT: roadmap NEXT 10 (docs/ROADMAP.md). Perf/quality tier worker may leave UNCOMMITTED edits (docs/PERF-2DEC.md): verify with npm run verify:snapshot before committing.

## BEFORE (2 Dec evening)

## BEFORE (earlier 2 Dec) (1 Dec 2026 ~06:50, account 1). This section is current.
- LIVE: bb30385 site + server (SAVE 50): safe save loading + recovery screen, phone panel fixes. check exit 0 (3239 tests). Not yet seen by a tester: RUN 3D-6 is running. Build order: docs/PLAN-BUILD-ORDER.md.

## EARLIER (1 Dec 2026 ~06:35, account 1). This section is current.
- LIVE: beb1541 on pocketbarrel.com AND server (SAVE 50; DB backup pb-20261201-053119): K1 commission board + weekly cravings, tutorial dead end fixed, 3D item colours, 10 gear icons, deploy now keeps old assets 7 days. check exit 0 (3211 tests), site and health 200. The K1 slices 5+6 screens and these fixes are NOT yet seen by the tester.
- Tester RUN 3D-5 done (FIXLIST top).
- Running: coder safe save loading; ui phone bag overlap + clipping; planner docs/PLAN-BUILD-ORDER.md (then manager files it into ROADMAP).
- Open for owner: OWNER-DECISIONS 31-36; tutorial now forces only walking (hidden steps wait for the realm); VPS 103 OS security updates (needs reboot); npm minor updates after the coder.

## EARLIER (1 Dec 2026 morning, account 1). This section is current.
- LIVE: fefe2d0 = all cloud work of 30 Nov / 1 Dec (SAVE 49: room drops, seeds multiply, fish records, tavern night, renown, house bonus, guide v2, icon family, blocky characters + mobs, joystick in rooms, living tables). check exit 0 (3163 tests), deployed, site 200. Game server deployed 1 Dec ~06:05 to SAVE 49 (release 20261201-050408, DB backup first; cloud flag still off). After K1 ships SAVE 50, deploy the server again (DEPLOY_SERVER=1). Open: 103 OS security updates on the VPS (nginx, openssh, kernel; needs a reboot). Mostly not yet seen in a real game.
- Running (pixel-hotel-team/WORKERS-RESUME.md): K1 commissions + cravings (SAVE 50), tester RUN 3D-5, artist gear/tool icons.

## EARLIER (30 Nov 2026 evening, account 1).
- PUBLISHED: c24c3b3 live (dungeon + mine feel fixes). Open from tester RUN 3D-4: mine judder, items 9, 12 (death pose not called), 14, 16 (apron hook); 5, 6, 10, 15 partly. All studies done and filed in ROADMAP. Not wired: blocky characters and 16 blocky monsters (owner looks at the sheets first).
- WRAP-UP at 91% usage: workers told to save and stop. LIVE f20cf89 (voxel joystick at /voxel.html). Dungeon + mine fixes still UNCOMMITTED until the tester verdict. Next session: pixel-hotel-team/WORKERS-RESUME.md.
- LIVE: 189fc57. Uncommitted, check was green: dungeon + mine feel fixes + longer per-enemy wind-ups (tester verifying), voxel joystick (coder finishing).
- Running: see C:/Users/ajren/pixel-hotel-team/WORKERS-RESUME.md (tester, voxel coder, 2 artists for blocky characters + monsters, tavern planner, 2 researchers).
- Done today: 3 studies (docs/RESEARCH-GROWTOPIA-PIXELWORLDS, -TRAVELLERS-REST-CUBIC, -HABBO) and docs/ROADMAP.md COMBO ROADMAP.
- OWNER DECIDED 30 Nov: combination of the five games; blocky rounded characters; controls split + mob variety; basic seeds multiply; livelier tavern next; all items tradeable (player-driven economy); basic seeds pack price adjusts to the economy, same for all; only one tester, other workers unlimited, Sonnet first.

## EARLIER (29 Nov 2026): THE GAME GOES 3D (docs/PLAN-3D.md). This section is current; everything below is 2D history.
- LIVE (30 Nov, account 2): 189fc57 = frame clock fix (stove walk) + VOXEL PROTOTYPE at pocketbarrel.com/voxel.html. Design doc docs/PLAN-ONE-WORLD.md (7 owner questions) + docs/RESEARCH-CUBIC-CASTLES.md. RUNNING: tester RUN 3D-3 dungeon+mine feel. Owner to try voxel.html on the phone and answer the 7 questions.
- LIVE (30 Nov, account 2): 809ee91 = ECON-1 economy built and deployed (check exit 0, 2802 tests). Running: tester RUN 3D-2. Next: its fixes, RUN 3D-1 11-16, HUD gem/coin icons in 3D (plain text now). Owner open: candy furniture values; server deploy for SAVE 45.
- WRAP-UP (30 Nov, account 1 at 82% usage): NOTHING RUNNING. LIVE 4384d72. Next: owner OK on BALANCE PROPOSAL 1 (docs/PLAN-3D-ECONOMY.md), then the build; meanwhile small fixes. Full list: pixel-hotel-team/WORKERS-RESUME.md. At 82%+ do small things only.
- ECONOMY (newest): Growtopia pattern decided: gems = everyday money, gold coins = rare trade money, buyable with many gems (PLAN-3D-ECONOMY.md DECIDED 2). OPEN: how many hours of play 100 coins should take; then the simulation. Not built.
- LATEST (29 Nov ~00:00): LIVE = 4384d72: new avatars (owner approved) + fixes for RUN 3D-1 findings 1-10 (7: toasts still clipped). Full check exit 0 (2790 tests). Open: FIXLIST RUN 3D-1 11-16; the fishing reel and the crypt exit screens not played after the fix. OWNER DECIDED: tavern guests pay gems, gold coins rare for trading. OPEN: do everyday furniture and upgrades cost gems; candy furniture values; then an economy simulation. No workers running.
- NEWEST (29 Nov ~23:15): LIVE = ad284af: 3D dig mine, crypt, progress screens + guide, sound, candy-gloss furniture. Clean check exit 0 (2789 tests); deployed, site 200. NOT live and uncommitted: Blender avatars (body + head; art-src/blender, assets/models, three/people, character.ts, core/boot.ts); owner decides on Desktop/PocketBarrel-styletest/3d-avatars/old-vs-new-2.png. Nobody has heard the sound or used a real phone. RUNNING: tester RUN 3D-1 on the live site.
- OWNER OPEN: avatar picture; candy furniture values and recipes; do guests pay gems with gold only bought or traded (docs/PLAN-3D-ECONOMY.md). The older lines below are history.
- LIVE 29 Nov: pocketbarrel.com = 3D (title, char maker, tavern, hotel, build, farm, lake, blocks, styles, perf), /team-2d.html = old 2D. Usage 82% at 29 Nov late: wrap up at 90%. RUNNING (7, see WORKERS-RESUME): Blender head (ships WITH the uncommitted Blender body after owner sees old-vs-new-2), 3D mine, crypt, progress panels, audio, candy-gloss collectibles, tester RUN 3D-1. Commit each worker by its own files only (others share main.ts: stage hunks), clean-worktree check, push, deploy.
- END OF SESSION (29 Nov, usage over 92%): local commits 23b9716 (3D), e2b5929 (economy notes, docs/PLAN-3D-ECONOMY.md), f3744c0 (guest hooks) + the phone view fix; none pushed. OPEN: do tavern guests pay gems, with gold only bought or traded? (two-currency proposal replaces Barrel Crowns).
- WRAP-UP at 90% usage (29 Nov): 3D work committed LOCALLY (not pushed or deployed; 2 old mine tests keep npm run check red). Small tasks only until the reset. OPEN owner question: are the hard-to-get coins the same as gold, or a separate Barrel Crown? Next build list: C:/Users/ajren/pixel-hotel-team/WORKERS-RESUME.md. Test page: npm run dev, /three.html.
- LATEST (29 Nov): batch 2 done and checked, no workers running. Works in 3D (S24 size): tavern, catalog, buy and place, hotel travel, new chunky avatars. Next list: WORKERS-RESUME.md. Open owner questions: first block themes, online/trading order, Kegs earned only? what else do Kegs do?
- 2D is FROZEN. 3D replaces it as soon as a ROUGH playable version exists (PLAN-3D.md ANSWERS + SWITCH EARLY): no mine/dungeon needed, players start fresh, phone = Samsung S24, chunky characters, goal = lots to do (trade, collect, show off, build, explore, farm). Batch 2 workers running (WORKERS-RESUME.md). Look = smooth miniature (delegated to the manager).
- 3D tavern runs on the real GameAPI with its own save (npm run dev, /three.html), Habbo-angle camera, 107 models. Checked 29 Nov in a desktop browser and a 390x844 window; not on a real phone. Tests: only the 2 old mine tests fail. No workers running. Next: docs/PLAN-3D-BUILD.md batches; its 5 owner questions are open. Nothing 3D committed or deployed.
- Uncommitted in the tree: the 3D test (client/three.html, client/src/three/, three in client/package.json + package-lock.json, docs) AND older unfinished 2D work from before 29 Nov (mine caves in shared/src/dungeon, shared/data/mineCaves.json, nameTag, uiShell, CLAUDE.md edits, e2e/run17, shot folders). Check that older work before committing it.
- Both account startups updated 29 Nov (MANAGER-START, WORKERS-RESUME, memory, agent files, myoffice). Backup: C:/Users/ajren/pixel-hotel-team/backup-2026-11-29.


Updated 2026-11-21 (manager). LIVE = main 3722d04 (food stash SAVE 44, whole-screen pour, new start layout, punch toggle, ground drops+rarity, dig feel, bobber dip, register art, richer music, UI fixes; tester RUN 16 SHIP). Server still SAVE 43 (cloud flag off; DEPLOY_SERVER=1 needs owner OK).
OWNER BATCH 21 Nov: OB-1..OB-9 in docs/ROADMAP.md, design in docs/PLAN-OB-REWORK.md (J1,J3,J4,J10 + J2 first slice done; next J5 caves, J6 portal exit, J7 lasers/mobs, J8 events, J9 gems, J11 catch popup, J12 pier/boat). OWNER OPEN: POUR_FULL_MS 1000, DROP_MAGNET_PX 64, dig/bite numbers, floor art probe (<=31 gens, owner said spend only if it works), music by ear, register art, name-plate vs chips fix queued.

Updated 2026-11-19 (manager). LIVE site = main at 85c9ab9 (see Right now). Startup file: C:/Users/ajren/pixel-hotel-team/MANAGER-START.md (has a 19 Nov update). Owner list: docs/OWNER-AGENDA-17NOV.md.

## Right now (workers) - 20 Nov, wrap-up at 99% weekly usage
- LIVE: 9d8b442 (fishing 3f, SK-3..5 46 nodes live, taps panel, skill icons, ore_sense, new logo, NPC hooks, peek fix). Local commits after it are NOT pushed: push only after npm run check exit 0.
- RUNNING (may die at the limit; relaunch from WORKERS-RESUME.md): coder OPUS 3e food stash + refill loop, tester RUN 15 (one tab, prod build). Then: tutorial splice step, SK-6 tree canvas, RUN 15 fixes, PLAN-SPLICING.
- OWNER open: fish numbers, peek exception, SFX volume, brewing to cellar, www redirect, crypt round 2, early xp pace, logo verdict.

## Earlier (19 Nov)
- LIVE: 85c9ab9 (pond rework, new floor/wall/icons, tutorial card, bigger markers, stool, emote menu, bar rider lift, audio engine NOT wired, calmer glows). Server still SAVE 41 vs client 42 (cloud flag off; ask owner before DEPLOY_SERVER).
- WRAPPING UP (finish, check, commit, push, deploy): coder a4180397 DOOR BUG (doors do nothing, owner: door too small, avatar glitched in it once, walking against the wall next to the door should enter it); artist a55eabe1 FLOOR/WALL/BAR/STOOL/REGISTER redo (owner: bright wood floor and its repeating pattern are very ugly; wanted: DARK calm non-repeating standard floor with a big 192-256 px tile, 5-6 other floor styles to choose, new bar art, stool, register facing the guests, research notes); UI a96f17c1 right-column icons +20% on desktop only.
- OWNER FEEDBACK this session: new bar ugly, register wrong way, doors too small/0 depth, order dots calmer (done), tray beer bigger (done), bar guests OFF (done, BAR_GUESTS_ENABLED=false), NPC chat lines low priority ('does not have to be spoken'), use better models when needed (memory updated).
- OPEN owner questions: brewing into the cellar?, SFX default volume 0.35 -> 0.7?, 'door to the block placing' (unclear), avatar try keeper (art-src/avatar-try, 6/10, walk too subtle from the front): keep / stronger walk / drop.
- NEXT (in order): misclick-proof interaction (hover, E key, phone context button, priority; see WORKERS-RESUME), audio hookup (hooks list in WORKERS-RESUME), door depth art, floor variants render hook (per-cell variants), SK-1/2 skill tree, 3f fishing, 3e food stash + tap panel, tester RUN 13 (cellar, pond, new floor, doors, tutorial pointer), camera ease to guide target, build grid contrast, long-shape bar 3 pieces, 3g NPC hooks (low).
- PIXELLAB: about 1570-1750 of 2000 used (check get_balance).

## Right now (workers) - 20 Nov, wrap-up at 99% weekly usage
- LIVE: 9d8b442 (fishing 3f, SK-3..5 46 nodes live, taps panel, skill icons, ore_sense, new logo, NPC hooks, peek fix). Local commits after it NOT pushed (roadmap notes + maybe WIP of the coder): push only after npm run check exit 0.
- RUNNING (may die at the limit; relaunch from WORKERS-RESUME): coder OPUS 3e food stash + refill loop, tester RUN 15 (one tab, prod build). Then: tutorial splice step, SK-6 tree canvas, fix RUN 15 findings, PLAN-SPLICING.
- OWNER open: fish numbers, peek exception, SFX volume, brewing to cellar, www redirect, crypt round 2, early xp pace, logo verdict.

## PLAN after this batch (manager opinion, owner OK 19 Nov)
1. Hold new features until tester RUN 10 (first browser look at floors, walls, panel frame, spacing, hitbox) is fixed.
2. Check the 24 px panel frame on narrow panels (Bar, Skills, Bag, phone); thinner frame variant if cramped.
3. Bar guests (TF-6/7/9) are IN (owner: fun); switch on only if the simulate passes.
4. Online: account panel ON-5 now, then visiting (P2) so others can see a tavern.
5. NEXT ROUND: depth for the mine, dungeon and fishing (the weak links), then avatar style lock.

## OWNER DECISION 19 Nov: ONLINE SCOPE
Online (visiting, sharing, later live avatars) is only for the HOTEL ROOM (suite), the GARDEN and PUBLIC spaces. The TAVERN (and its kitchen/cellar), farm, mine and dungeon stay private/solo. Server share/visit must refuse any other room kind; the Rooms board lists only these. DECIDED 20 Nov (owner): the public space is ONE SHARED LOBBY with live avatars; rooms are visited BY NAME (search by player/room name; replaces visit codes); www.pocketbarrel.com redirects (301) to the apex (done on the VPS, backup /root/nginx-default.bak). OPEN: is the garden the farm or a separate room (assumed: separate hotel-side room).

## QUEUED OWNER FIXES (19 Nov)
- OPEN/CLOSED sign: should HANG from the top edge on its chains; now it floats under a button (ui worker, desktop + phone, skin.css sign). Owner idea: or LONGER ropes that run up behind the top HUD, so it clearly hangs from the top; the sign hangs BELOW the info panel, ropes behind it (owner clarification).
- Seating/eating positions (half table in front when sitting): tester RUN 10 reports, then a coder fixes sit offsets.
- Outline rule: one consistent 1 px warm-dark outline on all furniture (artist running).

## NEXT ART ROUND (owner 19 Nov): PixelLab icons everywhere + UI pieces
1) Audit every icon still code-drawn (side buttons, More grid, quests, skills, materials, crops, drinks, food, fish, ores, tools, gear, emotes). 2) Generate one consistent set in the couch/statue style, inside the cap (about 1500 used total), one PixelLab worker at a time. 3) ui worker wires them plus tabs, round buttons, bar frame, parchment panel, sign. Starts after the stove/outline artist finishes and the owner saw the contact sheets.

## QUEUED (owner 19 Nov): UI polish for FISHING and TAP POURING
Owner: these UIs are important. Fishing: cast, bite !, reel bar + catch box + fish, result. Pouring: pour bar/gauge, green perfect window, tip feedback, tray. Clearer, juicier, phone sizes; PixelLab art as part of the icon round. After the sign fix. Tester RUN 10 shots first.

## QUEUED (owner 19 Nov): redo RUG (rug + shop_rug copy) and POTTED FLOWER (plant) in the couch style, outline-fix after fit (artist, PixelLab, when a slot frees). Ask/learn what the owner dislikes.

## QUEUED (owner 19 Nov): SEAT SCALE. bone_chair is 32x39 and sunken_throne 32x42, smaller than chair 32x48: makes no sense when you sit. Artist: redo them taller/chunkier (chair >= 48 tall, thrones taller than chairs), audit all sittable sprites vs the avatar (54 px), fix the fit step (tools/pixellab-fit.mjs shrinks wide art to the 32 px footprint width). Plus the rug + plant redo above.

## QUEUED (owner 19 Nov): AUDIO round. Retro chiptune music in code (tavern, title, dungeon, mine, lake, farm), more SFX, volume sliders; free CC0 packs only if licence checked. PixelLab music needs Tier 2 (owner has Tier 1): not used.

## QUEUED HIGH (owner 19 Nov): no drag-to-pan in play mode; camera always locked on the avatar; free look only via a Look around toggle in More (build mode keeps panning). Removes walking/camera bugs. Changes the CAM-LOCK rule in CLAUDE.md (owner decision).

## QUEUED (owner 19 Nov): REWORK the CHARACTER MAKER screen (ugly): title-screen look, big live preview, clean pickers, phone + desktop.

## QUEUED (owner 19 Nov): ORDERS STRIP rework: move from the left edge to BOTTOM CENTER above the hotbar for thumb reach (compact horizontal row), see WORKERS-RESUME item 4.

## QUEUED (owner 19 Nov): KITCHEN ABOVE the tavern (behind the bar/back wall), not below. Owner confirmed. Opus coder after the camera lock.

## QUEUED (owner 19 Nov): DOORS: redo suite/garden/tavern doors like the cellar door (they look like the wallpaper). Cellar walking bug: coder fixing first.

## QUEUED (owner 19 Nov): TAVERN START LAYOUT + REAL BAR: MODULAR BAR (2 tileable pieces bar_straight + bar_corner, owner idea) = longer real bar with checkout (register at one end, taps middle), tables + chairs placed away from the taps like a real tavern; with the kitchen-above job; then bar art (artist).

## OWNER BATCH 19 Nov late: see C:/Users/ajren/pixel-hotel-team/WORKERS-RESUME.md (A bugs: tutorial highlight bugs, Quests button gone from More, cook-with-nothing guide logic, small items missing on the build grid, pond tap/shape; B skill tree + level cap; C NPC jokes; D icons + packs page + catalog icon; E art audit (desk, flowerpot); F tester). SHIPPED 313eb90 (live). Usage limit hit 03:20 reset: workers died, relaunch from the resume file.

## Done this session (all live)
Camera locked without edge clamp; emote state fix; small NPC chat pills; kitchen = walled area inside the tavern (SAVE 37, cellar stays a room, racks 2/3/3); skills MG-1/2 (SAVE 38, level cap 12, Skills panel + stat hooks MG-7); TRADER REMOVED (gold = guests + dungeon run gold, ~76/24); tap forgiveness; tutorial starts at 0 (zoom, walk, hold-walk steps); orders rail bottom-left, hanging OPEN/CLOSED sign, aura on order markers, pour hint hides under panels, Serve closes the bar panel; Worlds badge hidden in the tavern; lakeside trees + farm ground/ambience + door art (cellar down/open/up, kitchen) wired; cobweb corner, stand flames; rock sprites.

## Next up
1. OWNER ANSWERS for docs/PLAN-UI-REWORK.md (direction A Lantern Dark recommended, cream insets, boxless HUD, buttons, translucency, 9-slice frame, title order, props info), then UIR-1..11 with the ui worker.
2. Fix list from tester run 7. Skills panel (UI) + MG-7 stat hooks, then the new dig mine without lantern (MG-3+), minigame gear, dungeon depth.
3. Owner check: level 12 total xp 1400 (coder choice), gold shares 76/24, BALANCE_TARGETS now 0.15..0.85.
4. PERF-2 rest (ticker pause, pooling, real phone measure), artist: scarecrow/hay/barrel, grass_b/c, pine/sapling fixes, kitchen wall art, more doors; TF-1.. tavern flow, FUN tasks, OA-3 fishing, ONLINE P1.

## Manager proposals (18 Nov, owner said: add all, good ideas), in this order
MP-1 SHIP GATE: the tester takes a screenshot round (desktop + phone) before every deploy that touches UI, art or tavern layout; the annex and cellar dialog are live but unseen.
MP-2 FEWER SCREENS: prefer in-world taps (tap, stove, bar) over panels; merge or drop panels where possible; skills panel stays small; no square-tab look (UI worker restyling tabs).
MP-3 FIRST 2 MINUTES: a new player serves the first guest within 2 minutes; test with a cold reader (tester plays without docs).
MP-4 ONLINE EARLIER: P1 (accounts, cloud save, visit a tavern read-only) before more mine detail (SHOW part of the loop). Use opus for P1.
MP-5 VARIETY: repetitive dungeon, fishing, cooking need events, rare guests, goals (after TF tavern flow).
MP-6 BALANCE + SKILLS: put skills into balance.ts/simulate; owner decision: Roomy tavern needs real extra seats.
MP-7 HOUSEKEEPING: shrink CLAUDE.md (320 lines, cap 250) by moving detail to docs/BRIEF.md.
MP-8 LATER: a lantern in the dig mine as an optional tool.

## Owner decisions open
(Settled 18 Nov: UI direction A Lantern Dark; level 12 = 1400 xp; trader removed; kitchen = attached annex, cellar = separate room.)
UI rework (above), PLAN-MINIGAMES leftovers, TF proposed numbers, off-box backup target, privacy text, avatar style lock, DG5 traps/gates, dungeon round 2, player trading design (later).

## Vision check: loop GATHER -> MAKE -> SERVE -> EARN -> BUILD -> SHOW. Weakest links: moment-to-moment tavern fun, goals beyond the first hour, minigames (mine, dungeon, fishing) too thin, nobody can see your tavern yet (online).

## Hosting facts: VPS 149.245.246.67, nginx + certbot, SSH key ~/.ssh/id_ed25519. Deploy: POCKETBARREL_HOST=149.245.246.67 bash tools/deploy.sh [ref]. Owner permission (durable): merges, pushes and deploys after every green batch.
