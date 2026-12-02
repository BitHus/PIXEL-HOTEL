# ROADMAP (3D, one clean list; rebuilt 2 Dec 2026)

The 2D game is frozen; its phases, history and idea pools, plus the old K0-K5 text, are in docs/ROADMAP-2D-ARCHIVE.md.
This file is the LIST OF RECORD. docs/PLAN-BUILD-ORDER.md holds the per-item detail (checked files, tests, lanes); ids match. Specs: PLAN-WAVE-C (C1-C12), PLAN-WORLD-BLEND (W1-W14, P), PLAN-REALM-B1, PLAN-MINE-CAVES, PLAN-ONLINE-3D (O1-O9), PLAN-FUN-MINIGAMES (F1-F4), PLAN-TAVERN-DEEP, PLAN-CONTROLS-MOBS.
Line format: [x] built (where) / [~] part built / [ ] open, id(s), what, size (S under a day, M a few days, L a week+), layer (shared / three / art / server), Q = owner question still open (numbers at the bottom), "Q no" = nothing blocks it.
MERGED lines list every source id (GT = Growtopia, PW = Pixel Worlds, DC/FCC = Cubic Castles, DH/FH/H2 = Habbo, D-TR/F-TR = Travellers Rest, EON/EUI/AF/EE = theme studies, GX/G/TCH = gap studies 2 Dec, DP/AU/CP/FA/FB = 1 Dec studies, VS/GA/GP/IT/TC/HB = 30 Nov studies). Search an id to find its one line.
New research: file it HERE (merge into an existing line when it is the same idea), never as a second list.

## FIXED OWNER DECISIONS (do not reopen without the owner)
1. COMBO OF FIVE GAMES (30 Nov): Travellers Rest + Growtopia + Pixel Worlds + Cubic Castles + Habbo, patterns only, original names and art; blocky rounded characters; moving (stick / WASD) is separate from acting.
2. THE TAVERN IS THE HEART (30 Nov, Q46 rule): every new feature names what it gives the tavern (menu, seats, looks or renown) before it is built.
3. ONE WORLD BLEND (Q88, PLAN-WORLD-BLEND): your LAND is block world (realm; the farm moves onto it); tavern, cellar, hotel suite stay furniture rooms joined by door pairs; mine + crypt (+ the lake for now) stay trips.
4. MONEY RULES (ECON-1, Q87): gems = everyday money, shown as "coins"; gold = rare trade money, hidden until the server owns items; real money never buys gems or packs; no gambling, streaks, expiry or paid chance (CLAUDE.md 13); all items tradeable once the server owns them.
0. FREE TO CHANGE (owner 2 Dec): anything from all five games may be built and existing elements may be replaced or changed freely (original art/names, money + safety rules, tavern focus and safe saves still hold).
5. SCOPE RULE (Q86): three things deep first (the tavern, your land, showing off); everything else is a pool; at most 3 NEW systems a month (the manager counts).

## NEXT 10 (fun per effort, no owner blocker, not built; open wave 1 fixes still go first for any free ui worker)
1. 2.27 GX1+G1 ROUND ON THE HOUSE: treat seated guests from your tray, cheer + capped renown. S-M. shared+three.
2. C1 LANTERN GLASS: tap anything for an info card (rank, grow time, comfort, made from, wish). S. shared+three.
3. G4 REGULARS (+RG-1, GT-1 tastes): 6 named locals who come back for their favourite dish. S-M. shared+three.
4. 2.7 NIGHT CARD WHY LINES (FB2, CR-1): best seller, what ran out, who left unhappy, each a tap to the fix. S-M. shared+three.
5. D-TR1 WAITING BENCH + DOOR LINE: guests with no seat queue; benches lengthen it. S-M. shared+three+art.
6. 2.13 RIDDLE ORDERS, then THE WHOLE ROUND (GP2; Q30 decided). M each. shared+three.
7. C6 LOUD SINGER + NOTABLE GUESTS (+GT9 botanist, FH3 house critic, NC-1; Q80 decided). S-M. shared+three.
8. W1+W2 TAVERN PLOT + TAVERN FRONT ON YOUR LAND (+TCH13 doorstep). S + M. shared, three+art.
9. W-B3 = DC11 REAL JUMP + AIRBORNE BUILD (B3, CC gaps G1/G3/G4; Q52 decided). S-M. shared+three.
10. C3 TOY BLOCKS (+FCC1 chime tiles, IT8; Q28 decided): song block, spring cushion, bell, lantern; never dice. M. shared+three+art.

## WAVE 1: FIX WHAT IS BROKEN OR RISKS SAVES
- [x] 1.1 SAFE LOAD (CP1): backup only after the game runs, damaged saves kept, recovery card. S-M. shared+three. (NEWS 1 Dec SAFE LOAD, three/core/bootError.ts)
- [x] 1.2 STORAGE CARE (CP4): failed write told once, old keys cleaned, newer save never touched. S. shared. (same batch)
- [x] 1.3 SAVE FILE IN THE 3D MENU (FA3): export / import. S. three. (three/core/saveFile3d.ts)
- [x] 1.4 NO SILENT BLACK SCREEN (CP12): context-loss card. S. three. (three/core/contextLoss3d.ts)
- [x] 1.5 AVATAR MEMORY BOUNDED (CP2, Q38): LRU of 32 looks + dispose. S-M. three. (refLru.ts, NEWS 2 Dec CODE HEALTH 4+5)
- [x] 1.6 DISPOSE THE REST (CP3): markers, poofs, drops, InstancedMesh, farm grass texture. S. three. Q no.
- [x] 1.7 MEASURE FIRST (CP13): debug stats overlay; one run on the owner's S24 still wanted. S. three. (three/core/debugStats3d.ts)
- [x] 1.8 DO NOT WAIT FOR body.glb (CP6). S. three. (core/boot.ts loads it only when BLOCKY_CHARACTERS is off)
- [x] 1.9a RUN 3D-5 #3 walk ring + arrow on the sill or a tree. S. three. Q no.
- [ ] 1.9b RUN 3D-5 #5 lakeside cast leaves the avatar standing in the water. S. shared. Q no.
- [ ] 1.9c RUN 3D-5 #8 crypt chest: avatar ends inside the chest on the far side. S. three. Q no.
- [x] 1.9d RUN 3D-5 #9 + TESTER 2 DEC #10 phone first view: bar, taps, stove off screen; steam cubes read as dice. S. three. Q no.
- [ ] 1.9e RUN 3D-5 #10 crypt readability (wall caps read as floor, slimes in the void). S-M. three. Q no.
- [ ] 1.9f RUN 3D-5 LOW #12-#14, #16-#18: guests inside the avatar, white hood box, dim avatar at the door, double roast turnip, night card seat name, old-guide key. S each. three/shared. Q no.
- [ ] 1.9g RUN 3D-5 #4 near-black ground drops: re-check after the AU1 colour fix. S. three. Q no.
- [ ] 1.11 TESTER 2 DEC #9: camera not centred after realm -> tavern on a phone. S. three. Q no.
- [x] 1.13 FREE CAMERA ROTATION (owner 2 Dec): twist + rotate control + free right-drag + Z / C, Settings Camera Free / Snap, yaw per session (core/yawCtl.ts, rotateControl3d.ts). S. three. Q no. Feel on a real phone = owner.
- [ ] 1.12 UI PASS 1 Dec OPEN 1-8: rank-up toast over panels, tan guide/menu buttons, small .btn, Account group in the 3D menu, 4 px item card, tray chip 10 px, long Taps lines. S each. three. Q no.
- [ ] 1.10 OPS: VPS security updates + reboot; redeploy the server for SAVE 53 before the next live push. S. server. Q no (a few minutes of downtime).

## WAVE 2: FIRST MINUTES AND TAVERN FUN (the 1st "deep" thing)
- [ ] 2.1 STEP TIMINGS (DP17): debug list of when each guide step ticked. S. three. Q no.
- [x] 2.2 FIRST POUR IN ABOUT 3 MINUTES (DP3, Q31): guide v2 pours right after the walk; the start=bar trial pours in ~16 s. (NEWS 1 Dec guide; 2.15 measures it)
- [ ] 2.3 THE GUIDE ENDS AT TOMORROW'S DOOR (FA6): last steps open Quests, the board and the craving (guideV2.json has none). S. shared. Q no.
- [x] 2.4 WELCOME BACK CARD (DP4 = EE1 = VG-9): ready things, tap to go, no gift. (three/game/welcomeBack3d.ts, shared awaySummary)
- [ ] 2.5 PUNCH TOGGLE IN 3D (FA1, OB-4): pickaxe button; matters on the land after W4. S. three. Q no.
- [x] 2.6 + 2.17 BLOCK FEEL (FA4, FB7, B2-lite, B5): exact ghost incl. stairs, material voices, pitch, crack stages. (NEWS 1 Dec)
- [ ] 2.7 NIGHT CARD WHY LINES (FB2 = CR-1 closing report). S-M. shared+three. Q no.
- [~] 2.8 CONTROLS IN RUNS (Q8-Q10, FA9): dodge + attack button + stick/WASD in crypt and mine built (shared/src/dungeon/combat.ts, NEWS 2 Dec Q8 PORT); left: FA9 thumb-gap test, ONE TARGET outline. S. three. Q no.
- [ ] 2.9 PHONE QUALITY TIER (CP7): DPR 1.5 + 1024 shadow, "Low" = no shadows; after the S24 numbers. S. three. Q39.
- [x] 2.10 FEWER SAVE WRITES (CP11): 500 ms coalesce + flush on hide. (SAVE_COALESCE_MS, NEWS 2 Dec)
- [x] 2.11 ONE FRAME LOOP (CP14): guide loops tick in the one loop. (NEWS 2 Dec MAIN SPLIT, core/frameLoop3d.ts)
- [ ] 2.12 MIDWINTER LIGHTS THIN (EVENTS 3, FB4 food stays, FB5 guests dress up; Q25 thin): DATE-BOUND, starts 15 Dec, skip if not ready by 8 Dec. M. shared+art. Q41.
- [ ] 2.13 RIDDLE ORDERS (1 in 8 guests, +25% tip), then THE WHOLE ROUND (GP2; Q30 decided). M each. shared+three. Q no.
- [~] 2.14 K1 LEFTOVERS: seat line, edge chips, compact renown cards done (NEWS 1 Dec); left: 12-guest phone check. S. three. Q36 (commission caps).
- [ ] 2.15 TESTER "FIRST 10 MINUTES" (FB1 tavern share, FB9 order/tap colours, FB10 nothing covers the room), after the owner's play day. S. tester. Q46.
- [x] 2.16a F1 TAVERN CLAW (SAVE 51) + F2 MUG TOWER + BARREL BOWLING. (shared/src/claw.ts, three/tavern/claw3d.ts, mugTower.ts, barrelBowling.ts)
- [ ] 2.16b F3 MINIGAME BOARD: chalkboard of your bests; guests play for show (Q62 decided). S. three. Q no.
- [ ] 2.16c F4 CELLAR RATS = FPW7 NIGHT INTRUDER: one skill round in the cellar on tavern night, worst loss one mug. S-M. shared+three. Q no.
- [ ] 2.16d F4 BARD'S BEAT (+PT-1 pastimes) and DARTS 2.0 (aim + power swipe). S-M each. three. Q no.
- [x] 2.18 BLOCK REALM S1-S4 (B1): realm on the save (SAVE 52), 3D realm, drops, cracks, Quick break. (shared/src/realm, three/realm, NEWS 2 Dec). Next slices: wave W.
- [x] 2.19 COMPACT HUD (EUI1 bag drawer slides up, EUI2 chat drawer slides down). (NEWS 2 Dec, core/chatDrawer3d.ts)
- [~] 2.20 TRADE WINDOW (EUI4): pure rules + debug panel (shared/src/trade.ts, three/game/trade3d.ts), TRADE_ENABLED false; real trades = 5.4. L. Q no.
- [~] 2.21 Q84 CONTROLS BY PLACE: trial built (?controls=place / Settings); the owner plays both and picks. S. three. Q84.
- [~] 2.22 Q85 START BEHIND YOUR BAR: trial built (?start=bar, shared/src/startBar.ts); the owner picks. S. shared+three. Q85.
- [x] 2.23 Q86 SCOPE RULE: standing rule (header 5).
- [~] 2.24 Q87 MONEY WORD "coins": pill says Coins (core/hud.ts:132), claw uses free tries (no token wallet); left: sweep every player text for "gems". S. three. Q no.
- [~] 2.25 Q88 ONE WORLD: door trial built (W0); the rest is wave W.
- [ ] 2.26 GX7 COIN CHIPS BY SIZE + EUI9 MONEY FEEDBACK: fixed colour/size per 1/5/10/50/100, +N chip flies into the pill. S. three. Q no.
- [x] 2.27 GX1+G1 ROUND ON THE HOUSE (solo): treat from the tray, cheer, renown max 3 a night; visitors = 5.13. S-M. shared+three. Q no.
- [x] 2.28 D-TR9 LANTERN EYE (one-tap needs view, V key). (three/tavern/lanternEye.ts, lanternEye3d.ts)
- [x] 2.29 C2 EMOTES + PHRASE WHEEL IN 3D. (three/game/emotes3d.ts, emotes3dModel.ts, chat drawer phrases); guests cheering back: check in play.

## WAVE W: YOUR LAND (one world blend, PLAN-WORLD-BLEND; realm slices B2-B7 of PLAN-BLOCKS-CUBIC; the 2nd "deep" thing)
- [x] W0 ONE WORLD DOOR TRIAL (Q88): ?world=one, tavern back door <-> realm door. (three/game/oneWorld.ts, realm/realmPortal.ts)
- [x] W1 TAVERN PLOT RULE: protected footprint, doorstep = spawn, shaft house + pond plots. S. shared. Q no.
- [ ] W2 TAVERN FRONT ON THE LAND (+TCH13 DOORSTEP: crest sign, season flowerbed, snow, warm windows; B7). M. three+art. Q107.
- [ ] W3 TRAVEL PANEL in one-world mode (Worlds -> Travel: runs, lakeside). S. three. Q no.
- [ ] W4 NO BLOCKS IN ROOMS rule ("Blocks go on your land"), flag. S. shared+three. Q no (Q88 decided).
- [ ] W5 FARM ON THE LAND: farmToRealm rule + migration code (shipped in P). M. shared. Q104.
- [ ] W6 POND BY THE TAVERN (+GA5 your pond shapes which fish bite): fish/h capped at the lakeside's. S-M. shared+three. Q103.
- [ ] W7 SHAFT HOUSE on the land: mine lift picker + crypt sign. S-M. three+art. Q no.
- [ ] W8 GUIDE "YOUR LAND" CHAPTER (+FCC2 deed moment): re-enable punch/seed/plant steps on the real plot; delete build_tavern. S. shared. Q no.
- [ ] H1-H6 SMALL HUB (PLAN-OVERWORLD): Travel map + Rooms tab (W3 folded in), Grand Hotel lobby + lift + corridors, townsfolk rooms + read-only visit scene, lobby life + events; no walkable town (maybe later). M-L. shared+three+art. Q OV1-OV9.
- [ ] W9 LAND FEEL: realm sound bed + footsteps (DC18 = CC gap G7), outside-only day light (AF9, Q95). S each. three. Q no.
- [ ] W-B3 = DC11 REAL JUMP + AIRBORNE BUILD (B3, CC G1/G3/G4; Q52 decided, replaces Q11 "no jump yet"). S-M. shared+three. Q no.
- [ ] W-B4 NOTHING HIDES YOU for BLOCK STACKS (4.1 part 2, B4, Q57); the furniture fade is built (three/core/occlusion.ts). M. three. Q no.
- [ ] W-B5 DC12 INSTANT FEEL (CC G2/G5): predict crack/thock, roll back on refusal, queue 2 hits. S-M. three+shared. Q no.
- [ ] W-B6 BLOCK SHAPES (B6, IT1, IT3): slabs, posts, rails, roofs, doors, hatches, windows (stairs built: shared/src/stairs.ts). M each. shared+three+art. Q no.
- [ ] W-B7 DC16 UNDO LINE (last hold-line, 6 s; CC G6). S. three. Q no.
- [ ] W-B8 BASIC TERRAIN GROWS IN 30-45 s + ripe count + hardness per block (GP3, GP6). S. shared. Q (numbers).
- [ ] W-P PROMOTE ONE WORLD TO DEFAULT: tester pass + the owner's 10 minutes; SAVE 54 room blocks out, SAVE 55 farm to land, CLAUDE.md 5 rewrite. M. shared+three. Q109.
- [ ] W10 LAND BUYING + PLOT PREVIEW (DC5 land by renown + gem fee, Q67 decided; DC17 = CC G8). S. shared+three. Q no (numbers through simulate).
- [ ] W11 delete farm-room + room-block code paths and /voxel.html (after P). S. shared+three. Q no.
- [ ] W13 ONE DESCENT: mine + crypt joined (REVIEW C6). L. shared+three. Q no.
- [ ] W14 retire the lakeside (only on the owner's word). S. Q103.
- [ ] DC1+GT6+C11a SKY, WEATHER AND WINDOW VIEWS: one mood/view table (realm moods, window views, rain/snow at the windows; mood only, earned never bought; Q78, Q82 decided). S-M. shared+three. Q no.
- [ ] DC2 SURVEYOR'S TASKS: 6 land jobs that teach the blocks (pairs with W8). S-M. shared+three. Q no.
- [ ] DC3 SPRING PAD AND GLAZE (after the jump; pushes, never hurts, Q68). S-M. shared+three. Q no.
- [ ] GT5+PW8+DC6 WAYSTONES / HOPSTONES: paired warps inside your own land and rooms only; earned, never in a pack (Q78). M. shared+three. Q no.
- [ ] DC4+FPW8+EE4+K4+GP9+TC19+F4 SKY-BLOCK RACE = PARKOUR LANE: start, checkpoints, finish, best-time ghost, trophy only (Q68). M. shared+three. Q no (after the jump).
- [ ] DC7 CORK POPPER + SWEEP BAR: timed hazards that push, never hurt. M. shared+three. Q no.
- [ ] DC15 LANTERN HUNT: 5 seeded hidden glimmers, cosmetic, no chance (with 3.11). S-M. shared+three. Q no.
- [ ] GT10 PLANTER BOX 3 x 3 (counts 9 against the plant cap). M. shared+three. Q no.
- [ ] FCC6 SMALL STORY REALM: 3 signs, a gate, a recipe chest (after C9). M. shared+three. Q no.
- [ ] G6 WILD PATCHES: 6-8 forage spots regrow (herbs, berries, mushrooms), dish/brew inputs only; the season picks which. S-M. shared+three+art. Q no.
- [ ] SM-1+GX4+G8+5.3 SLOW MAKERS ON THE LAND: hen yard (eggs, later milk), beehive, cheese press on a 1 h / 8-12 h / 24 h / 3 d ladder; nothing spoils, NO care meters. M. shared+three+art. Q112.

## WAVE C: COMBO PICKS (PLAN-WAVE-C specs + original content; decisions 79-83; showing off = the 3rd "deep" thing)
- [ ] C1 LANTERN GLASS inspect (GT wrench; card data = ui/itemCard.ts). S. shared+three. Q no.
- [ ] C3 TOY BLOCKS (= old 3.17 slice, K2 "blocks that do things", IT8 sound + light blocks, FCC1 chime tiles, B6 part; Q28): song block, spring cushion, bell, lantern. M. shared+three+art. Q no.
- [ ] C4 PRESS AND MILL (TC16, Q79 decided, 90 gems): flour, oil, syrup for dishes and brews; balance gate first. M. shared+three. Q no.
- [ ] G7 COCKTAIL TABLE + STATION LADDER (pairs with C4): mix two finished drinks, pitcher stand, press + still as renown gifts. M. shared+three. Q111.
- [ ] C5+D-TR12+VS18+GP8+HB7+DROPS11 SHOWCASE PIECES: mannequin, curio shelf (3 items out of the bag, Q83), Collection Hall pedestals, CATCH PLAQUE for a record fish. S-M. shared+three+art. Q no.
- [ ] C6+GT9+FH3+NC-1 LOUD SINGER + NOTABLE GUESTS (12 notables in PLAN-WAVE-C; botanist pays a recipe hint, house critic writes a review; Q80). S-M. shared+three. Q no.
- [ ] C7+EE3+VS19+FPW6 TAVERN POSTCARD: framed picture, name, rank, date; file only, 12 kept; postcards on Worlds cards; a time-capsule card with Export. S. three. Q no.
- [ ] C8+D-TR5+EON11+JR-1 LEVEL-UP PICK 1 OF 3 + RECIPE PAGES: station / recipe page / clothing at 4, 8 ... 24, never points; pages open only NEW variants (Q75, Q79); locked recipes as silhouettes. M. shared+three. Q no.
- [ ] C9+DH3+H7+PW16+HB1 COGWORKS LITE: plate, lever, bell, lamp, timer linked by two taps; 12 pieces / 16 links, phrase cards, no items or money move (Q64); guests may step on plates (Q83). M + M. shared+three. Q no (after C3).
- [ ] C10+D-TR10+DH6+TC13+7.1 HIRED HANDS THAT FETCH: refill taps and hatch only, never pour; from renown rank 2, 2 gems a refill, max ~10% of guest income (Q81); traits with a funny quirk (Q74); then staff jobs + uniforms. M-L. shared+three. Q no (balance gate).
- [ ] C11b HEARTH NIGHT: 1 wood = 10 min, seats within 4 cells +4 comfort (Q82). S-M. shared+three. Q no.
- [ ] C12+DH4+EON8+EON9+TB-1 TRADE BADGES + BADGE SHELF + TITLES: 7 branches as trades with a level, derived badges (quests, Book, renown, records), pin up to 8, one title; never buyable, xp only (Q89). M. shared+three. Q no.
- [~] DH2 BUILD HELPERS: align guides + pieces list built (three/build/alignGuides3d.ts, piecesList3d.ts); left: stack lift. S. three. Q no.
- [x] DH1 ROOM THEMES (solo part: data, appeal cap 2, Room-panel line; shared/src/roomThemes.ts); left: tint + guest lines. S. three. Q no.

## WAVE 3: DEPTH (crypt, mine, lake, day 2, items)
- [x] 3.0 MINE = CAVE FLOORS (Q55; slices 1-4) incl. 3.4 FIRST VISIT NOT A SLOG and 3.5 MINE LIFT (SAVE 53). (shared/src/dungeon caves, NEWS 2 Dec)
- [x] 3.2 CRYPT ROUND 2 (DP2): ON since 2 Dec (DUNGEON_ROUND = 2, shared/src/config/dungeon.ts; Q33: the owner may switch it back).
- [~] 3.2b NEW MONSTERS (PLAN-CONTROLS-MOBS part B, Q12): Twin Ooze wired (2 Dec); Wickling, Rattlebones, Ash Bowman, Tomb Ram, Gloom Bat, Lid Warden, Bell Keeper still models only. M. shared+three. Q no.
- [ ] 3.1+PW10b+FPW4 TRIP LINE + EXIT CARD + HAUL VALUE: "what this trip is for" at entry, "worth about N cooked or forged" at exit. S. shared+three. Q no.
- [ ] 3.3 KEEPSAKES (DP14 first-defeat trophies, DP15 lake keeper, FA7 deed stars): certain one-time decor on a shelf or wall. S-M per slice. shared+art. Q42.
- [ ] 3.6 METALWORKS + TAP FRONTS (DP6, FB8; coal, gold nugget, diamond get a use). M. shared+art. Q34, Q43.
- [ ] 3.7 SUPPER FROM THE TRIP (DP16): cave mushroom + slime gel unlock a dish page. M. shared. Q no (balance gate).
- [ ] 3.8+FCC5 PLACES THAT DIFFER: cave landmarks, room questions, biome pockets with one local find (DP10, DP13). M-L. shared+three. Q no.
- [ ] 3.9 FISH ON THE CHALKBOARD (DP8): cravings + commissions name a fish dish. S-M. shared. Q35.
- [ ] 3.10+FH5 FISH SIGNATURES, READ THE WATER (fish shadows), MESSAGE IN THE REEL = LAKE BOTTLES (fixed list), LAST TAP NEVER LOST (DP12, DP7, DP11, GA4). M each. shared+three. Q35.
- [ ] 3.10b PW5 BAIT FROM THE KITCHEN + PW6 RIVAL ANGLERS WEEK + FH6 BITING HOUR (no streak). S-M each. shared. Q no.
- [ ] 3.10c perfect reel lifts a quality tier (DROPS 12). S. shared. Q no.
- [ ] 3.11+EV1+FB3+FB6+GT8+EE7 FESTIVAL FRAME v2: kept progress, waved tasks, holiday visitor, each return adds one new thing, stamp book that never expires, off switch. M. shared+three. Q41.
- [ ] 3.11b F-TR2 FEAST TICKETS + F-TR3 COOK-OFF GUEST + EE2 TRAVELLING CALLER + FGT1 BINGO CARD (festival content). S-M each. shared+three. Q no.
- [ ] 3.11c GX11 TRADE DAYS: 12 monthly one-tweak days (Brewer's, Digger's, Cellar). S each. shared. Q no.
- [ ] 3.12+PW12 SWAP ONE DAILY + BIG DAILY POOL (FB11): 40+ tiny dailies, 3 shown, no streak. S-M. shared. Q44.
- [ ] 3.12b GX3 SPOTLIGHT TRADE OF THE DAY: one branch "in the lamp", xp bonus, no gems. S. shared. Q no.
- [ ] 3.13+GX5 WHAT'S NEW CARD + OLD HANDS' GUIDE PAGE (FB12). S. three+data. Q no.
- [ ] 3.13b GT14+EON6 GUIDE AS "THINGS TO TRY" + HINT BUTTON (lessons on demand). S. three. Q no.
- [ ] 3.14+IT4 STORAGE CHESTS 12/24/48 + SEED DRAWER (Q29 decided), before item counts grow. M. shared+three. Q no.
- [x] 3.15 ITEM CARD in the bag (made from / used in / found in). (client/src/ui/itemCard.ts, itemLinks.ts)
- [ ] 3.15b PW14+EUI5+FA5 ITEM CARD EVERYWHERE + LONG-PRESS TIP (trade, catalog, board, chip; not-tradeable reason). S. three. Q no.
- [ ] 3.16 KEEP MARK (FA8): first check if a bulk action can eat a rare stack. S. shared. Q45.
- [ ] 3.18+PW11+GP2 PINNED WISH = TRACKED ORDER PIN (2 pins, top-bar progress + marker). S. shared+three. Q no.
- [ ] 3.18b GP2 PATRON TALES + PATRON'S NOOK; later Spill Run, Grand Supper, named giant fish. M. shared+three. Q no.
- [ ] 3.19 GP4 CRYPT RUNE GATE (3 keys open the stairs) + PW2 CRYPT SEALS (tier 1-3, Q70) + PW3 EMBER TINKER + PW4 WARDEN CONTRACT. M each. shared+three. Q no.
- [ ] 3.20 PW1 TRIP TRINKETS (Rescue Pocket, Wick Charm, Long Line, Sure Pick). S-M. shared+three. Q no.
- [ ] 3.21 GP5 KITCHEN BUFFS for land work (growing, punching, fishing). M. shared. Q (numbers).
- [ ] 3.22 PW9 SEALED STONES: only with the outcome shown before the fixed fee (Q72). S-M. shared. Q no.
- [ ] 3.23 FPW3 MOOD SIGNPOST at the door: what suits tonight, what the tavern lacks. S-M. shared+three. Q no.
- [ ] 3.24 G3 DISH + DRINK DEPTH PACKS (+IQ-1 later): +12 dishes, +8 drinks each from spliced/rare crops, data + balance gate. S per pack. shared+art. Q no.
- [ ] 3.25 IT2+IT6+IT10 collectible tankards guests hold, maker's-mark casks, guild sets per activity (needs its own set rule). M. shared+art. Q no.
- [ ] 3.26 GT1 SEED NOTEBOOK (splice ledger, silhouettes) + GT2 TIER TIMES (+15% a generation, Q76) + GT3 MASH COMPOST (Q77) + deeper splicing (owner 20 Nov, PLAN-SPLICING first) + TUT-3 splice step with gift seeds. M each. shared+three. Q no.
- [ ] 3.27 GT4 PERFECT STIR at the stove (plain / hearty / feast). M. shared+three. Q no.
- [ ] 3.28 GT11 POPPER + FGT4 FILLED PINATA (own items burst as room drops). S-M. shared+three. Q no.
- [ ] 3.29 PW7+GA8 PET OUTINGS / THE CAT FINDS (after cat art; capped, no care meters, Q71) + PW13+5.1 SHUFFLE-BAG COMPANIONS + F-TR1 TALKING PERCH + F-TR7 DOG DIGGER. M each. shared+three+art. Q (F-TR7 only).
- [ ] 3.30 BALANCE GATES: CF1 MOOD PARITY (every loop pays about the same per hour, GP12), GT7 LEDGER CONSERVATION AUDIT (required before 5.4), D-TR18 TAVERN SINK AUDIT. S each. shared. Q100 (parity only).
- [ ] 3.31 GX13 HEARTH LEGEND CHAIN (20 level-gated tavern steps, signature untradable piece). M. shared+art. Q119.
- [ ] 3.32 GX12 CHALLENGE HOUR (2 h window walking round the clock, NPC rivals, floor reward, replayable). M. shared+three. Q118.
- [ ] 3.33 GX10+5.6 TRAVELLING PEDDLER (twice a month, 10 min, 3 fixed oddities for gems, local only). S-M. shared+three. Q117.
- [ ] 3.34 GX8 FAIRGROUND WEEKEND (monthly, games pay by SCORE, stubs from spare goods). M. shared+three. Q116.
- [ ] 3.35 GX9 RUNWAY NIGHT (theme card, 3 NPC judges, fixed rubric, plaque). S-M. shared+three. Q no.

## WAVE D: TAVERN LIFE AND HOME POOL (deep + gap research; pick by the scope rule after the NEXT 10)
- [ ] D-TR1 WAITING BENCH + DOOR LINE. S-M. shared+three+art. Q no.
- [ ] D-TR2 HOUSE CHEER gauge (floor 30, capped upside; joins 2.7). S-M. shared+three. Q no.
- [ ] D-TR3+VG-10 DUSK LIGHT + WICKS (lit table +1 comfort, candles burn down). M. shared+three. Q no.
- [ ] D-TR4+CL-1 WIPE-DOWN (crumbs, bonus only, never required). S. shared+three. Q no.
- [ ] D-TR6 HOUSE SIGNATURE dish from a word list. S-M. shared+three. Q no.
- [ ] D-TR7+EE6+EV2 TAVERN CALENDAR WALL + WEEKLY ROUND-UP (2 weeks of cravings + festivals, Monday recap). S-M. shared+three. Q no.
- [ ] D-TR8+SE-1 SEASONS LITE: tint + one season craving per month, nothing expires (Q73). M. shared+three. Q no.
- [ ] D-TR11+PW10a BOOK COUNTS + FIELD NOTES (killed / caught / served, best-of line, stamps). S. shared+three. Q no.
- [ ] D-TR13 BOOTH SEAT 2 x 2. M. shared+three+art. Q no.
- [ ] D-TR14 AISLE CHECK in build mode. S-M. shared+three. Q no.
- [ ] D-TR15+FGT3 PACKED HOUSE MARKS + FULL-HOUSE PARTY (confetti, no gems). S. shared+three. Q no.
- [ ] D-TR16+GP-1 HOUSE PROJECTS / GRAND PROJECTS (3-step decor goals after rank 6, gift + renown). M. shared+three. Q no.
- [ ] F-TR4 WALL DRESSING + F-TR5 TABLE DRESSING (inside the comfort cap). S-M each. shared+three+art. Q no.
- [ ] F-TR6 BIGGER TRAY (3 -> 5) + TCH14 PITCHER ROUND (one pour serves a table of 3+). S-M. shared+three. Q no.
- [ ] F-TR8 SQUEAK TABLE: rowdy guest, hold to calm, ignoring costs only the tip. M. shared+three. Q no.
- [ ] G2 MENU BOARD SLOTS (start 4, +1 per renown rank). S. shared. Q110.
- [ ] G4+RG-1+GT-1 REGULARS: 6 named locals with a favourite order; tip + Book entry. S-M. shared+three. Q no.
- [ ] G5 TAVERN CREST (shield, 2 colours, symbol; sign, banner, apron, postcard). S-M. shared+three. Q no.
- [ ] G9+VG-8 HAND ITEM + TOAST emote (carry a mug, guests cheer). S. three. Q no.
- [ ] G10 HAGGLE TAP on commission hand-in (inside the day cap). S. shared+three. Q no.
- [ ] G11+TC-rentals+7.1 GUEST BED: rent the hotel room, breakfast from the tavern, haggle sets the rate. L. shared+three. Q113.
- [ ] TCH12+FH2 ROOM KIT + LAYOUT CARD (fixed-contents kit for gems, ghost placer; save a layout, rebuild from your bag). S-M. shared+three. Q no.
- [ ] HB2+HB11+FGT6 ROOM PURPOSE (gallery, game hall, alehouse, infirmary desk) changes what guests do. M. shared+three. Q (FGT6 weak source).
- [ ] DH5 HOSTED EVENING (solo, NPC guests, 4 skill formats, plaque + badge; Q65). M. shared+three. Q no (after C9, C6).
- [ ] FH1 OUTFIT SLOTS (4 saved looks). S. shared+three. Q no.
- [ ] FH4+TC10 SALVAGE COUNTER / MELT-DOWN BENCH: spares in, fixed shown milestones out. S. shared+three. Q no.
- [ ] FH7 HEARTH YEARS save-age marker. S. shared. Q no.
- [ ] FGT2 HEARTH SPIRIT (heart meter fed with dishes, decor unlocks). S-M. shared+three. Q (unlock list).
- [ ] FGT5 STEADY HANDS node (perfect pour window, capped). S. shared. Q (the cap).
- [ ] EE5 GUEST BOOK lectern (fixed lines). S. shared+three. Q no.
- [ ] EON7 FIRST GOAL CARD + EON12 WHAT'S NEXT SHELF after 100%. S-M. shared+three. Q no.
- [ ] EON10 STARTER FURNITURE GIFT (chair + candle, Q90). S. data. Q no.
- [ ] GX2 TOOL SKINS (3-5 looks per tool, earned only). S-M. shared+three+art. Q no.
- [ ] GX6+GT13+FH8+FGT8 TRUST CARDS: economy promise, trade safety + receipts, staff-never-asks, trade school. S. three. Q no (receipts with 5.4).
- [ ] TF-10 + SLOT PIECES (owner 19 Nov): bigger tap stands with 3-4 slots, mixed drink+food pieces. S-M. shared+art. Q no.
- [ ] WRITABLE SIGNS (owner 19 Nov; FGT7 wants sign = pick-an-item variant): filtered text, bubble when near. M. shared+three (+server view). Q no.

## WAVE E: FEEL, SOUND, UI (theme studies 1 Dec)
- [x] AF2-AF5 PARTICLE KIT, STEAM, TAP FOAM + DRIPS, PLACE SETTLE (Effects Full/Light, Q96). (three/core/particles3d.ts, NEWS 2 Dec)
- [ ] AF1 RARE SHIMMER (+ candy-gloss rank materials, STYLE FIVE slice 9). S-M. three. Q no.
- [ ] AF6 WORN EFFECTS (auras, trails; earned, Q94). M-L. shared+three. Q no.
- [ ] AF7+IT9 BACK ITEMS + NEW WEAR SLOTS (pack, cape, apron, boots, small wings). M. shared+three+art. Q no.
- [ ] AF8 AMBIENT LIFE + AF11 EMOTE BURSTS. M / S-M. three. Q no.
- [ ] AF10 HIT FEEL STEP-UP (hit-stop, nudge, no shake in the tavern). S. three. Q no.
- [ ] AF12 LIQUID LOOPS (water, lava, fountain). M. three. Q no.
- [ ] EON1+Q91 ROOM BED (murmur scales with guests). S-M. three. Q no.
- [ ] EON2-EON5 SOUND CUES: ready earcon per station, rising pitch on holds, rank collect chime, music duck + sting. S each. three. Q no.
- [ ] OB-9 MUSIC + SFX: music rebuilt 21 Nov (the owner must listen); more and better SFX; SFX default volume. S. three. Q (listen).
- [x] PC MOUSE FEEL: right-drag orbit, left/middle-drag pan with glide, eased wheel + pinch zoom. (three/core/mouseFeel.ts, NEWS 2 Dec; feel not judged yet)
- [ ] EUI3 PLAYER CARD (online actions greyed). S-M. three. Q no.
- [ ] EUI6 HIDE UI. S. three. Q no.
- [ ] EUI7 BUILD PALETTE BAR (trial, Q92). M. three. Q no.
- [x] EUI8 TOAST LANE. (NEWS 2 Dec welcome-back + toast lane)
- [ ] EUI10 WORLDS LIST v2 (thumbnail, owner, stars, search). M. three. Q no.
- [ ] EUI11 HAND SETTING (left mirror; later, Q93). S-M. three. Q no.
- [ ] EUI12 EMPTY-STATE HINTS. S. three. Q no.

## WAVE 4 + ICONS/ART: ONE LOOK (style lock first; artists run in parallel)
- [x] A1 ROUND BUTTONS + ICON FAMILY (51 live) + GEAR ICONS + ICONS R4 (gems, coins, purse, emotes, gear cog). (NEWS 30 Nov, 1 Dec, 2 Dec)
- [x] STYLE FIVE slices 1-4, 6-8: block bevel, toy-bright realm, radius tokens, ramps, value test, stair blocks + pieces; furniture lift (27 of 29 pass). (NEWS 1 Dec)
- [x] 4.1 NOTHING HIDES YOU, furniture (FA2). (three/core/occlusion.ts; block stacks = W-B4)
- [ ] 4.2 SURFACE COLOURS ON PALETTE RAMPS + test (AU9; roomDrops3d still has its own rank hexes). M. three. Q no.
- [ ] 4.3 RENOWN PIECES GET HAND MODELS (AU14) + renown gift art. S. art+three. Q no.
- [ ] 4.4 STYLE SHEET + 40-ICON PILOT (AU7, AU3, AU4; rulebook R1-R16). M. art+three. Q32.
- [ ] 4.5 AFTER THE LOCK: renders (AU5), the ~209 old painterly item icons (AU6, ICON-AUDIT), char-maker thumbs (AU10), own mugs/plates/fish (AU11), blocky trees + drop chunks (AU12), skill icons (AU13), tool icons (OB-5). M-L. art+three. Q32.
- [ ] 4.6 LIGHT PRESETS + LIGHT POOL (AU8, CP5, STYLE FIVE slice 5): 4-6 real lights, before/after shots. M. three. Q40.
- [ ] 4.7 SHADOWS ONLY ON CHANGE (CP8). M. three. Q no.
- [ ] 4.8 SMALLER FIRST LOAD (CP9, CP10): PixiJS out of 3D, dynamic imports. M. three. Q no.
- [ ] 4.9 Vite plugin uses the real outDir (CP15 part). S. three. Q no.
- [ ] 4.10 AVATAR: connected Blender body + head/hair (ship together after the picture); blocky variant B is live. M. art+three. Q (avatar style lock).
- [ ] 4.11 STYLE FIVE slice 10 icon render pilot (with 4.4) + coffin_table and twin_lanterns value fix. S-M. art+three. Q32.
- [ ] 4.12 TAVERN FLOOR art (OB-9; RESEARCH-FLOOR-MUSIC recipe, max 31 generations). S. art. Q no.
- [ ] 4.13 OPEN ART HOOKS that 3D still lacks: low-stock marker, CEL-6 cask chips, CEL-8/9 cellar art + decor, cat art, steampunk jellyfish (owner idea: ask for the reference). S each. art. Q no.

## WAVE 5: ONLINE-GATED (server owns items; protections first; PLAN-ONLINE-3D)
- [x] O1 SAVE-bump safety, O2 3D cloud save (flag off), O3 chat filter, O4 visit by name + door states. (NEWS 1-2 Dec, server/)
- [ ] O5+DH7+FA11+5.2 3D READ-ONLY VISIT + VISIT LOG with one-tap undo; visitors never take or build. L. three+server. Q48.
- [ ] O6+EE12+H2-3+5.1 MODERATION: reports, sanction ladder + "why" card, delete account, privacy page, a named report reader. M. server. Q97.
- [ ] O7+O8+H2-5 WS HUB + LOBBY + 3D lobby: remote avatars, bubbles, report from the line, new-device check. L + L. server+three. Q no (after O6).
- [ ] FA10+FB14+H2-1+H2-2+DC13+GT12+GT15+FCC4+DC9 ACCESS AND DOOR RULES: private by default, contents lock, owner room control (kick, timed ban), hide where I am, realm access card + build trail, realm keys, helper key, host tools, passphrase door. M each. server+three. Q121.
- [ ] O9+W12 LAND VISITS read-only (the land takes the old garden slot; the tavern inside stays closed). M. server+three. Q105.
- [ ] 5.3 NO-CHANCE PRIZE RULE in CLAUDE.md 13 (FB15) before any player-hosted event. S. doc. Q47.
- [ ] 5.4 TRADING BASICS (K5, GA5, HB4 item passport, PW15 no-pickup flag, H2-4 trade pass, FPW1 worth hint, FPW2 fee by renown, new-account limits; solo items reissued by the server, Q23): after GT7. L. server+shared. Q122.
- [ ] 5.5 BASIC SEEDS PACK PRICE BRAKE (K5, GA1-2, Q22 decided): weekly <=5%, 170-340, price line shown, simulated with bots first. M. server. Q no.
- [ ] 5.6 DROP PARTY in your own land, legendary broadcast (same room), weekly lake board + GA6 weigh-in, drop log (DROPS 7, 9, 10, 14). M. server. Q no.
- [ ] 5.7 DH8+EE9+GT16+DC10+FCC3+DC14 FEATURED PLACES: staff picks (person-picked), showcase vote, tavern of the day, tour stamps, realm card + tags, landing stone + road board. L. server+three. Q no (after moderation).
- [ ] 5.8 DH9+EE10+H2-6 PLAYER-HOSTED EVENTS + EVENT SIGN (no stake; after 5.3). L. server. Q no.
- [ ] 5.9 EE8+GX14+D-TR17 FRIENDS BY CODE + FRIEND STONE + FRIEND HAND (one fixed gift card a day, Q99). M-L. server. Q120.
- [ ] 5.10 DH10+EE11 HOUSE CLUBS + TOWN CASK (last). L. server. Q no.
- [ ] 5.11 FCC8+FGT7 SHOP WINDOW / WANTS SIGN / stalls (after server items). M. server. Q no.
- [ ] 5.12 RECIPE ROOM public space (owner 19 Nov; after visits): admin public-space flag, recipe cards from data. L. server+three. Q no.
- [ ] 5.13 GX1 ROUND ON THE HOUSE for visitors. S. server. Q115.
- [ ] 5.14 RELEASE (legal 13+, Windows app, Steam page) only when playable end to end. L. Q no.

## REJECTED OR PARKED (one line why)
- Paid gems or packs, VIP, sold speed-ups, casinos, prize wheels, ad spins, random recycler, wager games, luck-decided fair prizes, unlisted sealed stones: CLAUDE.md 13.
- PvP, mounts and vehicles, pet care meters, cleaning or temperature penalties, punishing staff wages, item level gates, private messages and friend requests in v1: not wanted (Q102).
- TCH15 floorplan sketch (free hotel cell edits): not now, the land covers free building (Q114).
- FB13 today's specialty (overlaps cravings). AU15 PixelLab polish (parked). CP15 common/ move (until 2D is deleted). Old painterly PNGs in 3D (mixed style).
- BAR_GUESTS stay off (Q27). Hades-style stacked difficulty: parked until the 15 mobs exist.

## OWNER QUESTIONS OPEN (deduplicated; numbers = docs/OWNER-DECISIONS.md; recommended answer first)
- 84 / 85 (pick after playing): controls by place; start behind your bar. Recommended: keep both if they feel right.
- 32 style lock: one look, a 40-icon test sheet first. YES after the sheet.
- 33 crypt round 2 is ON since 2 Dec: keep it? YES.
- 34 + 43 metalworks for the tavern; tap fronts looks only. YES, YES.
- 35 fishing: shadows, fights, fish dishes on the boards. YES, in small steps.
- 36 commission day caps 12 / 25 / 30 instead of 20 / 50 / 70. KEEP 12 / 25 / 30 until play tests.
- 39 phone resolution 1.5x + a Low setting, after an S24 measurement. YES.
- 40 4-6 real lights, before/after shots first. YES.
- 41 Midwinter thin: food stays for coins, a few dressed guests, off switch, skip if not ready by 8 Dec. YES.
- 42 keepsakes shelf. YES. 44 swap one daily. YES. 45 keep mark only if a check finds a risk. YES.
- 46 "what it feeds" as a hard gate + the tester measures tavern time. YES. 47 no-chance prize rule into CLAUDE.md 13. YES. 48 rooms private by default, visitors never take. YES.
- 97 who reads player reports (gate for friends, showcase, open house)? Recommended: the owner, a helper later.
- 100 mood parity balance test. YES. 101 server work starts after the land and toy blocks are solo-playable. YES. 102 drop PvP, mounts and pet care meters for good. YES.
- 103 keep the lakeside trip + a small pond by the tavern. YES. 104 farm upgrade gems back on the move. YES. 105 tavern inside closed to visitors. YES. 106 a new game keeps 100 coins + the start bag. YES. 107 fixed tavern front on the land. YES. 108 suite stays behind the suite door. YES. 109 promote one world only after a tester pass + your 10 minutes. YES.
- 110 menu board slots. YES. 111 cocktail table + pitcher stand (balance gate). YES. 112 hen yard without care meters. YES. 113 guest bed (rent the hotel room), after the smaller tavern items. YES. 114 floorplan sketch. NO.
- 115 round on the house for visitors. YES. 116 fairground stubs per weekend, prizes by score. YES. 117 peddler prices (gem sink gate). YES. 118 challenge hour with a replayable floor. YES. 119 hearth legend chain, level gate. YES. 120 friend stone share code. YES (server, after moderation).
- 121 owner room control (kick 10 min, ban 1 h / 1 day / for good). YES. 122 trade pass numbers (account age or renown + 1 commission + safety card read). YES.
- 123 fight wind-ups slime 900, skeleton/mimic 650, Bone King 900 ms. YES. 124 full blocks stay climbable without stairs. YES.
- Numbers to confirm when built: basic terrain grow time (W-B8), kitchen buffs (3.21), hearth spirit unlocks, steady hands cap, music and SFX volume (listen).
