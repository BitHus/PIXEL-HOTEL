# PLAN SQUARE POLISH: the square, the castle, inside and outside (L2d; planner, 4 Dec 2026; DOCS ONLY, no code yet)

Owner 4 Dec: "the square deserves thorough attention, inside and outside, and the castle, because you come there often."
Read: CLAUDE.md, ART-ONE-WORLD-LOOK, STYLE-GUIDE-FIVE, PLAN-CASTLE-SQUARE, PLAN-TOWN-MAP, PLAN-TOWN-CITY, PLAN-TOWN-DISTRICTS (L2e), PLAN-WHOLE-GAME,
REVIEW-LOOK-FEEL-4DEC, ROADMAP L2 / L2b / L2c / L2d / L2e / F13 / F14 / LW15, FIXLIST (tester 3-4 Dec, owner shots S-3, S-21, S-25), the code in
client/src/three/square/* (55 files, 8,950 lines), shared/src/square*.ts, town*.ts, shared/data/stalls.json (square.town).
Seen (existing shots only, no browser run): docs/tester-4dec-day3/412-a03-8.png, 412-c02-walk2.png, docs/tester-4dec-day/412-s01-fountain-2x.png,
r4dec-shots/360-82-square-2.png (the old 22 x 14 square), owner phone shot Desktop/screenshotjes/nnnn.jpeg.
LIMITS: nothing was run or heard. Sound and day-time colour claims come from the code and from dusk / night shots only: marked (CODE) or (SHOT).
PATTERNS ONLY: every layout, name and piece of art here is our own. Names are working names; ids never change.

## 0. WHAT EXISTS TODAY (facts)
- Town 48 x 36 cells, a data room (id -100, no SAVE), live for every save. Round fountain plaza (centre 24,19, r 7, three paving rings, 8 planters,
  8 lamps, 2 benches), 9 bent streets, a 2-wide canal with a stone and a rope bridge, 5 districts with their own ground texture, 27 house fronts
  inside the walls (paint, never entered) + 17 outside, 11 stalls with sellers and emblem plaques, 45 props, 4 washing lines, 4 stander groups,
  6 walking townsfolk, pigeons / dog / cat (one instanced mesh), chimney smoke, night glow pools (TN1), Midwinter dressing (CS7), town map panel.
- Doors that work: south arch (Travel map), the Grand Hotel door in the north wall (col 24), your tavern's door (35,3), east road to the carnival
  (flag off). West exit is an arrow post.
- "The castle" = a slate curtain wall with merlons, 2 end towers, and behind it ONE grey box (9 x 6.2 x 4 units) with 2 thin towers and 3 orange
  window plates (squareWorld3d.ts 320-326), in the outskirts mesh; plus a flat stone yard in the north backdrop (townBackdrop3d.ts 172-187).
  There is NO castle interior and no castle gate. The only way "into" the wall is the hotel door.
- Budget (squareTris.test.ts, own count): whole town 81.9k of 86k (plain) / 90k (Midwinter); PHONE worst window 44.0k of 45k, 54 of 63 calls.
  So the phone window has about 1.0k triangles of room. Every visible slice below must pay for itself.
- Online S1 (flags off): remote avatars are drawn on the square and in the hotel lobby (three/online/remoteAvatars3d.ts), 25 per space.

## 1. AUDIT: ranked problems (1 = worst for "a place you come often")
OUTSIDE
1. NO CASTLE ON THE CASTLE SQUARE. The keep is a grey box behind the wall on the north edge; from the plaza and from the arrival it is off
   screen or a blue block (SHOT 360-82). Nothing says "castle" in the first view, on the map, or as a walk target. The hub has no landmark.
2. FIRST VIEW IS ROOFS AND VOID. Arriving at the south arch on a phone the lower third is the south wall, six foreground roofs and flat green
   outside land; the avatar is behind a roof (x-ray fixed it, the framing is still weak); the fountain is at the right edge, the tavern door
   and the castle are not in view (SHOT 412-a03-8, 412-c02). FIXLIST: door mark half off screen, no edge arrow to the tavern.
3. THE GROUND IS NOISY. Five district textures (salmon flags, blue-grey cobbles, dark setts, pale quay, brick) meet in hard cell steps, with
   glow pools on top: the plaza reads as patchwork, the blue cobbles sparkle (SHOT). STYLE: too many values under small things.
4. NIGHT / DUSK LIGHT IS HARSH. Glow pools burn to near white on pale flags, the rest is blue-violet; about 20 thin black lamp posts in one
   phone view read as clutter (SHOT 412-c02). REVIEW-LOOK-FEEL 86-87 said the same (town honey + slate, no shadow darker than navy).
5. OUTSKIRTS LOOK UNFINISHED (F13, S-21): flat green, flat coloured rectangles, a tiled strip river, giant blue cones, lone toy houses
   (SHOT nnnn). The camera can zoom out far enough to make that half the screen; bubbles become unreadable there.
6. THE FOUNTAIN IS SMALL AND DARK for the centre of the world: a 4 x 4 basin in a 14-wide plaza, a brown statue that reads as a lump at
   phone zoom, little water motion, nothing to do at it (SHOT 412-s01). Two benches for the whole town.
7. YOUR TAVERN'S DOOR IS ONE HOUSE AMONG 27. The most-used door of the game has no landmark front (sign, lanterns, forecourt); the guide ring
   lands on the screen edge.
8. NO TOWN SOUND FOUND (CODE): three/audio has no square ambience bed, no fountain, no stall or bell zones (grep: no square / fountain /
   town entries in audioMap3d, ambience3d, soundZone3d). To confirm by ear; if true the liveliest place is silent except music and steps.
9. LIFE IS THIN FOR THE SIZE: 6 walkers + 4 stander groups on 1,728 cells, no one tied to a time of day, nobody at the castle, nothing
   happens at the fountain (LW15 busker / crier never built). Liked by the tester all the same ("lively and readable"): keep, add focus.
10. HOUR AND SEASON: night pools and Midwinter exist; no dawn / dusk grade, no spring / summer / autumn look for trees, beds and banners.
11. LAYOUT CHURN: L2e (PLAN-TOWN-DISTRICTS, 64 x 50, market walled off) is "build next". Anything placed by fixed numbers is redone then.
12. PHONE READABILITY: stall emblems are good (S-25); bubbles are small, the fountain / board / errand asker have no emblem, exits read as
    posts. No hotbar or bag button on the square (bag only by key I): fine, but the square has no "what can I do here" cue either.
INSIDE
13. NOTHING TO ENTER. 27 fronts are paint. The stalls are counters. The notice board is a post that opens a panel. A hub you visit daily has
    no interior of its own: Quests, Book, trophies, bests, events and commissions all live in Menu tiles instead of in a place.
14. THE GRAND HOTEL DOOR IS AN ORANGE RECTANGLE IN THE WALL with a canopy: it reads as "castle gate" but leads to a hotel lobby; confusing
    once a real castle gate exists.
MULTIPLAYER FEEL
15. NO MEETING SPOTS. With presence on, 25 players arrive on ONE cell at the arch; 2 benches (4 seats); no stage, no place where an emote
    means something, no name plate rule on the square, no "how many are here" on the map, no reason to stand still together.

WHAT IS GOOD (keep): stall booths and emblems, seller hats, the round plaza idea, canal and bridges, roofs, chimney smoke, critters, the
town map, baking into quadrant meshes, the no-pressure rules of the stalls.

## 1b. HOW THE FIVE DO THEIR HUB (patterns only, from our own studies RESEARCH-DEEP-* and memory; nothing copied)
- Growtopia (start world, world of the day): the SPAWN DOOR is the meeting point; a daily showcased player world; boards and broadcasts make
  other players visible. Pattern: arrival = crowd, the hub shows off player work.
- Pixel Worlds (lobby): portals in a row, NPC counters for basics, a short walk to everything, popular worlds listed.
  Pattern: one screen of doors, each door one job.
- Habbo (public rooms): fixed seats everywhere, small toys (a stage, a queue, a pool), room-full counters.
  Pattern: seats + one toy per room make people stay; dancing and sitting ARE the content.
- Travellers Rest (village): you WALK INTO small shops with a keeper, a board with orders, the square changes on festival days.
  Pattern: interiors with one function, the town shows the calendar.
- Cubic Castles (hub): walk-in shop buildings, portals, top lists on pillars, a parkour tower.
  Pattern: the hub is a toy box and a hall of fame.
What we lack against all five: (a) a landmark you walk INTO, (b) a spawn that is a meeting place, (c) seats and one toy, (d) boards that show
progress and other players, (e) the calendar visible in the hub (only Midwinter today).

## 2. TARGET
One paragraph: You step through the south arch at honey-coloured dusk and look straight up Gate street: the fountain sparkles in the middle
of a calm, pale round plaza, and behind it the CASTLE closes the view: a gatehouse with two drum towers, a raised portcullis, banners with
the barrel emblem and a tall keep with lit windows. Stalls ring the plaza, your tavern's lantern-lit front glows to the north-east. The
ground is quiet (two stone values), lamps make soft amber pools, never white. You hear water, market murmur, an anvil, a bell on the hour.
People sit on the fountain rim and on benches; a busker plays; the crier at the gate tells this week's cravings. Through the gate is the
GREAT HALL: the steward (quests), the big board (commissions, errands, cravings), the herald (festival, events), the bests board, long
tables to sit at; a door west to the LIBRARY (the Book as a room), a door east to the TROPHY GALLERY, a shut oak door north for the
MARKET HALL (player stalls, later). Online, other players are at the fountain and in the hall; emotes on the bandstand get notes.
Nothing here pays coins; nothing has a timer; every panel is one we already have, opened from a thing in the world.

### 2.1 The castle front and the plaza (48 x 36 layout; with L2e the same pieces move by data)
```
            K K K K K            K = keep (tall, stepped roof, flag, lit windows; backdrop, no nav)
   t======W=K=K=K=K=K=W======t   W = wall towers, t = end towers, = curtain wall with merlons
   ~water [ GUEST WING ] (D)[G G](D) [house][ YOUR TAVERN ][house]      D = drum towers, G = GATE (2 cells, portcullis up)
   ~gate    hotel door    b |::| b     forecourt: 2 guards, crier post, 2 banner poles, braziers (night)
   ~          * * *      ! |::| !        * flower beds, ! lamps, b benches
   ~   [stall]   [stall]   |::|   [stall]   [stall]       Castle walk (2 wide) from the gate to the plaza
   ~                   o o |::| o o
   ~   [stall]     o @ b o o o o b @ o      [stall]       @ planter + flower bed, b benches in arcs (6)
   ~             o o o  . - - .  o o o
   == bridge ::: o o   (  ####  )  o o ::: Fair road ->   #### fountain: wide two-tier bowl, sit rim (8 seats),
   ~             o o o  ' - - '  o o o       S            bronze brewer statue, jets, coin glints
   ~   [stall]     o @ b o o o o b @ o      [stall]       S = bandstand (2 x 2 low round deck; online: emotes get notes)
   ~                   o o |::| o o
   ~      [stall]   [stall]|::|[stall]  [stall]           Gate street (2 wide)
   ~  [house][house]  e    |::|   ^   [house][house]      e errand asker, ^ arrival: 5 spread cells, camera looks NORTH-WEST
   =========== south wall ==[ARCH]== south wall ========
```
First view at 360 x 780 (target): avatar at the bottom third on Gate street, fountain in the middle, gatehouse towers and the keep in the top
third, two stalls with emblems left and right, your tavern's lantern as a warm dot top right. No void, no roof over the avatar.

### 2.2 The castle inside (data rooms like hotelRooms.json; public, read-only guard; no SAVE)
```
                 [ shut oak door: MARKET HALL (later, CS8) ]
   +----------------------------------------------------------+
   |   banner      DAIS: two thrones (decor)  herald + lectern |      GREAT HALL 18 x 12 cells
   | LIBRARY       ====== long table + benches ======    TROPHY|      steward S (Quests panel), big board B (board panel:
   |  door <-      hearth (warm light, sound)             -> door      commissions, errands, cravings), herald H (festival /
   |   S steward   ====== long table + benches ======   bests  |      event card, stamp lectern), bests board (records)
   |   B big board        rug down the middle           board  |
   +---------------------------[ GATE ]-----------------------+
   LIBRARY 10 x 8: one lectern per Book tab (tap = the Book on that tab), shelves fill with your % found, a reading nook (sit).
   TROPHY GALLERY 10 x 8: plinths with YOUR trophies (models/trophies.ts, 25 exist), renown banner, fish record plaque, visitors' book.
```
Walk times (128 px/s): arch -> fountain 3.5 s, fountain -> gate 4.5 s, gate -> steward 2 s. The town map gets a Castle pin (tap = walk).

## 3. SLICES (ids SQ*; each passes `npm run check`; sizes S under a day, M a few days, L a week+)
Budget column = change to the PHONE worst window (now 44.0k of 45k tris, 54 of 63 calls) / the whole town (81.9k of 86k). Caps never rise.
Model: fable = look spec + art direction sheet, opus = build of rules / 3D / art, sonnet = well-specified wiring.

SQ1 PLAZA DRESS (the centre reads as a place). S-M. three+art. opus (artist) + critic sheet.
- What: fountain = wide two-tier bowl with a sit rim (8 seats), statue two ramp steps lighter with a lit top-left face, 4 water jets and a
  sparkle plate ring (townWater3d), coin glints; benches 2 -> 6 in two arcs facing the water; a flower bed (plates) hugging each planter;
  lamp banners on the 8 plaza lamps only; lamp posts around the plaza 4-sided and one ramp step lighter than ink.
- Files: square/fountainStatue3d.ts, townProps3d.ts, townPieces3d.ts, townWater3d.ts, shared/data/stalls.json (town.props, benches),
  shared/src/square.ts (seats). Tests: square.test (every seat reachable, door zones free), townCity.test, squareTris caps unchanged.
- Budget: +0.9k phone at most, paid inside the slice by the 4-sided posts and plate flowers (target net <= +0.3k). Calls +0.
- Guide: none points at the fountain today (the walk mark sits beside it: check the 'walk' step still lands on free floor).
- Owner Q: none.

SQ2 FIRST VIEW + CAMERA. S. three. sonnet (spec below is complete) with an opus review of the framing shot.
- What: arrival framing looks up Gate street with the fountain centred and the castle at the top (outdoors/arrivalView.ts look-at point,
  yaw fixed for the first view only); the 3 foreground roofs at the arch fade at arrival; MIN ZOOM clamp on the square = town wall + 2 cells
  (S-21); bubbles hide under a zoom threshold; an EDGE ARROW when the guide target is off screen and the mark is kept 56 px inside the
  HUD-free area (FIXLIST tester day 1 #1, #3); arrivals spread over 5 cells (ready for presence).
- Files: outdoors/arrivalView.ts, square/square3d.ts, townFade3d.ts, townBubbles3d.ts, core/cameraRig.ts (per-place min zoom), guide
  pointer code; config: SQUARE_ZOOM_MIN, SQUARE_BUBBLE_ZOOM_MIN, SQUARE_ARRIVAL_CELLS in shared/src/config/square.ts.
- Tests: arrivalView test (fountain + avatar + gate inside the free area at 360 x 780 and 412 x 915), clamp test, squareStart.test.
- Budget: 0. Guide (rule 14): 'To the tavern' step is touched: update shared/data/guide.json text / target in the same batch.
- Owner Q SQ-Q1: first view looks north to the castle (recommended) or stays on the nearest stalls?

SQ3 BUDGET ROOM (pays for the castle; not visible, so it runs beside SQ1 / SQ2). S-M. three. opus.
- What: far dolls: sellers and townsfolk beyond 14 cells draw a 6-box figure (<= 200 tris, same colours, no skin) instead of the 1.3k
  doll; stall goods capped at 6 beyond 14 cells; outside-wall house row culled when the wall hides it. Target: phone worst window
  44.0k -> <= 38k, whole 81.9k -> <= 76k. The test records the new numbers; caps stay (headroom is spent by SQ4-SQ9, never silently).
- Files: square/squareQuadrants.ts, squareLife3d.ts, stalls3d.ts, stallGoods3d.ts, people/ (a far figure). Tests: squareTris.test.ts
  (new HEADROOM expectations), a pure test for the far / near switch with hysteresis (no popping at the edge).
- Owner Q: none.

SQ4 CASTLE FRONT (the landmark). M. art+three. fable (silhouette sheet, 3 options) -> opus build -> critic >= 7/10.
- What: gatehouse on Castle walk's north end: two drum towers (8-sided), a 2-cell gate with the portcullis up, arrow slits, a machicolated
  top, 2 banner poles with the barrel emblem, braziers that glow at night; the keep rebuilt as a real shape (stepped body, slate roof,
  flag, 6 lit window plates), two wall towers; the Grand Hotel door becomes its own tall facade west of the gate: THE GUEST WING (same
  door rect logic, same lobby, name kept "Grand Hotel"). The gate is SHUT (portcullis down) until SQ10 ships, then opens: no dead door.
- Data-driven: gate col = TOWN.exits north; guest wing col = square.hotelDoor: L2e D1 moves both by data, nothing is rebuilt.
- Files: NEW square/castleFront3d.ts (+ test of its triangle count), squareWorld3d.ts (remove the box keep, hotel door block -> facade),
  townBackdrop3d.ts (north yard meets the new keep), townNight3d.ts (gate + brazier pools), stalls.json (hotelDoor col), shared/src/square.ts,
  townMap.ts + townMap3d.ts (Castle pin, Guest wing label).
- Tests: square.test (hotel door reachable, arrival from the lobby on free floor), townMap.test, squareTris (window that looks north).
- Budget: <= +2.2k whole, <= +1.4k phone north window (outskirts mesh for the keep: no shadow caster), +1 call at most.
- Guide: any step or Worlds pin text naming the Grand Hotel door position; squareStart.test must stay green.
- Owner Q SQ-Q2: the hotel door moves 5 cells west as the castle's guest wing so the middle is the castle gate (recommended), or the gate
  goes beside the hotel door and the hotel keeps the middle?

SQ5 YOUR TAVERN'S FRONT. S. art+three. opus (artist).
- What: a landmark front: hanging barrel sign, a name plaque with the player's tavern name (canvas row in the sign atlas), two lanterns, a
  bench and two casks, a flagstone doorstep 4 x 2 in the plaza's stone, bigger chimney smoke, an OPEN / CLOSED board that mirrors the
  tavern's sign (looks only, read through the view), the door pool warmer than house windows.
- Files: square/townHouses3d.ts, townLandmarks3d.ts, townNight3d.ts, townSmoke3d.ts, shared/src/townLook.ts (+ test), squareView field.
- Tests: townLook.test, townHouses3d.test, squareTris. Budget: +0.4k. Guide (rule 14): 'To the tavern' target = the doorstep; check the ring.
- Owner Q: none.

SQ6 GROUND + LIGHT GRADE. M. art+three+shared. fable (mood card: town honey + slate) -> opus -> before / after sheet day, dusk, night.
- What: ground: joints softer, districts keep their pattern but share TWO stone values (no blue sparkle), soft 1-cell blends at district
  edges; light: a pure HOUR GRADE (dawn peach, day honey, dusk amber, night slate-violet; hour passed in) for sun, ambient and haze;
  night pools -30%, clamped under white, shadows never darker than navy; SEASON TINT table (spring blossom, summer green, autumn rust,
  winter = today's snow) for tree crowns, beds, lamp banners from seasons.json. The approved tavern light is not touched.
- Files: square/townGround3d.ts, townNight3d.ts, townLandscape3d.ts, townBackdrop3d.ts, NEW shared/src/townGrade.ts + test (hour -> grade,
  season -> tints; continuous at the joins, no Date.now), threeValues test extended.
- Budget: 0 tris, 0 calls. Owner Q: none (he sees the sheet).

SQ7 OUTSKIRTS = NATURE (= F13, merged here). M. three+art. opus.
- What: the 17 outside houses go; 3 wooden cottages among tree clumps, meadow with flower patches, real hedged fields with furrows, a pond
  by the west road (fishing itself = a later slice with the lakeside rules, when the west exit opens), dirt roads that bend, soft tree
  shapes (no blue cones: far trees fade to the haze colour). With SQ2's zoom clamp only the first ring is ever seen.
- Files: square/townOutskirts.ts, townBackdrop3d.ts, townLandscape3d.ts. Tests: townOutskirts.test, squareTris.
- Budget: must go DOWN (target -1.5k whole). Owner Q: F13's own (pond fishing later: recommended yes, later).

SQ8 TOWN SOUND. S-M. three (audio). sonnet for the map + zones, opus for the cue design.
- What: a square ambience bed (day market murmur, night crickets + far tavern hum), sound ZONES: fountain water, the smith's anvil, the
  canal lap, the mill wheel, the tavern door's muffled noise, the hall's hearth later; a bell on the hour (the hour is passed in), steps
  per surface (stone, wood bridge, straw). All synth cues like cues3d.ts; under the Effects slider; quiet under a panel.
- Files: audio/audioMap3d.ts, ambience3d.ts, soundZone3d.ts, surfaces3d.ts, cues3d.ts, square/square3d.ts (zone list from the data).
- Tests: audioMap3d.test, soundZone3d.test, voiceLimiter.test (never over the voice cap). Budget: 0. Merges LF15's bell where it fits.

SQ9 PLAZA LIFE BY THE HOUR (= LW15, merged here). S-M. shared+three. opus.
- What: a pure hour table (squareLife.ts): morning sweeper and carriers, midday full market, evening a BUSKER on the bandstand and people on
  the fountain rim, night a lamplighter and two guards; a CRIER by the castle gate who says this week's cravings and the festival (inform
  only; banned-word test), two gate guards (stand, salute once when you pass), sitters use SQ1's seats; standers face each other.
- Files: shared/src/squareLife.ts, townLife.ts, shared/data/townLines.json, squareLines.json, square/squareLife3d.ts, townCritters3d.ts.
- Tests: squareLife.test (hour table total <= SQUARE_FOLK_MAX + fixed roles, every stop reachable), lines banned words. Budget: far
  figures from SQ3; +0.6k phone at most.
- Owner Q SQ-Q3: may the walking crowd be 8 at midday instead of 6 (recommended yes, after SQ3)?

SQ10 CASTLE GREAT HALL (the inside). L (3 parts). shared+three+art. fable (room design + art sheet) -> opus x2 (shared data / 3D) .
- 10a DATA + RULES (M, shared): shared/data/castle.json (hall 18 x 12, doors, items, local types; the hotelRooms.json shape), shared/src/
  castle.ts (castleScene, castleGrid, door rects, castleView(state, at): which boards have something for you), GameAPI getCastle /
  enterCastle / leaveCastle like the square (publicGuard pattern, room id -110, never saved), config CASTLE_HALL_ENABLED false +
  ?castle=1. Tests: castle.test (reachability, every door target exists, seats reachable, NO ledger entry with a castle note carries
  gems or gold, view carries no end time), publicGuard.test.
- 10b THE HALL IN 3D (M, three+art): RoomView3d scene with hearth light, long tables (sit), banners, dais; steward, herald (existing
  dolls + role looks with hats); taps open EXISTING panels: steward -> Quests, big board -> boardPanel3d (commissions, errands,
  cravings), herald -> festival / event card + stamp lectern, bests board -> the bests panel. Portcullis of SQ4 goes up; town map pin.
  Budget: own scene, cap 60k tris / 90 calls on phone (new castleTris.test.ts like squareTris).
- 10c GUIDE + MENU (S): the Menu tiles stay (no forced walk); the quests guide step gains the line "or see the steward in the castle".
- Owner Q SQ-Q4: the hall opens the panels we already have and adds NO new rewards (recommended), or should hall-only quests exist later?
  SQ-Q5: thrones are decor only (recommended) or may a player sit on one?

SQ11 LIBRARY = THE BOOK AS A ROOM. S-M. shared+three+art. opus.
- What: west door of the hall: one lectern per Book tab (tap = the Book on that tab), shelves whose filled rows follow your % found per
  tab (pure bookShelfFill(counts) + test), a globe, a reading nook; claiming Book rewards unchanged (same panel, same ledger).
- Files: castle.json (room), castle.ts, NEW three/castle/library3d.ts, book panel open-on-tab hook. Budget: inside the castle caps.

SQ12 TROPHY GALLERY. M. shared+three. opus.
- What: east door: plinths show YOUR trophies (models/trophies.ts), the renown rank banner, fish record plaque, visitors' book lectern;
  empty plinths are plain stone (no "???" pressure). Online later: a wall of server top lists (after EC1), never before.
- Files: castle.json, castle.ts (galleryView), NEW three/castle/gallery3d.ts. Tests: galleryView from a state (pure). Owner Q: none.

SQ13 MEETING SPOTS + PRESENCE FEEL (= the square part of F14). M. shared+server+three, behind the online test flags. opus.
- What: 'castle' joins the live spaces (square | hotel | room | castle); arrivals spread (SQ2); seats count 4 -> about 30 (rim, benches,
  hall tables); the BANDSTAND: a dance or cheer emote on it shows notes over the head for everyone (looks only); tap a player = small
  card (wave back, profile F8 later); a "N here" line on the town map and the Travel pin; name plates on the square per the HUD rule
  (pill h24, hidden under panels, at most the 8 nearest); nearest-draw cap by device. NO fake players offline (townsfolk stay townsfolk).
- Files: shared/src/net/live.ts + liveSpace.ts, server/src/ws/space.ts, three/online/*, square/townMap3d.ts. Tests: liveSpace tests,
  e2e/online presence spec extended to the hall. Budget: remote dolls use SQ3's far figure beyond 14 cells.
- Owner Q SQ-Q6: sitting and emotes are visible to everyone on the square before chat exists (recommended yes: safe, no text).

SQ14 A WALK-IN SHOP (first one only). M. shared+three+art. fable design -> opus. AFTER SQ10.
- What: Plank & Peg gets a SHOWROOM door behind its stall: a small room where 8 furniture pieces of the week stand as real pieces you can
  sit on (try before you buy), the seller inside; the stall panel is the same panel. Rule kept: everything always for sale at the normal
  price. Only ONE interior first; more only if the owner likes it (weaver's fitting room = the avatar maker at a mirror).
- Owner Q SQ-Q7: walk-in shops at all (recommended: one, as a trial), or do the stalls stay counters only?

SQ15 MARKET HALL = PLAYER STALLS (= CS8 / EC9 / PLAN-TRADE-WORLDS, merged). L. server+shared+three. LATER (after EC1, S4, S5).
- The shut oak door in the hall opens then. Until then it is a plain shut door: no sign, no "coming soon".

SQ16 MAP, EXITS, LAST CHECK. S. three+ui. sonnet.
- Town map: pins Castle / Library / Gallery / Guest wing, exits drawn as gates not posts, "N here"; a tester pass 360 x 780 + 412 x 915 day,
  dusk, night + Midwinter; the F9 guide test ("every guide step points at something that exists") run against the new targets; NOTES + BRIEF.

## 4. ORDER OF WORK
Wave 1 (cheap, visible, layout-safe; can start now, no owner answer needed except SQ-Q1): SQ1 plaza dress, SQ2 first view + camera,
  SQ3 budget room (parallel, other files), SQ5 tavern front, SQ4 castle front (needs SQ3's numbers and SQ-Q2).
Wave 2 (look and feel): SQ6 ground + light grade, SQ8 sound, SQ9 life by the hour, SQ7 outskirts.
Wave 3 (inside): SQ10a -> 10b -> 10c, SQ11 library, SQ12 gallery, SQ16.
Wave 4 (with the online lane): SQ13 presence feel; later SQ14 showroom, SQ15 market hall.
With L2e DISTRICTS: do D1 (data, 64 x 50) BEFORE SQ6 / SQ7 / SQ9 if it starts this week; SQ1-SQ5 are written against the data (plaza
  centre, exits, hotelDoor, tavernDoor) so they survive the move. One worker per file group: SQ1 (props, fountain), SQ2 (camera), SQ3
  (quadrants, dolls), SQ4 (new castleFront3d + squareWorld3d), SQ5 (houses, landmarks) do not share files except stalls.json: SQ1 edits
  town.props, SQ4 edits hotelDoor: merge in that order.
Acceptance for every look slice (ART-ONE-WORLD-LOOK): before / after sheet in docs/art-sheets/square-polish/, critic >= 7/10, phone shots
  360 x 780 + 412 x 915, `npm run check` green, squareTris numbers written in NOTES.

## 5. RISKS
1. TRIANGLES ON THE PHONE: 1.0k of room today. SQ3 first or beside wave 1; every slice states its number; the caps (45k / 48k phone,
   86k / 90k whole, 63 calls) never rise for this plan. Midwinter adds about 2.2k on top: test both.
2. GUIDE STEPS THAT POINT AT THINGS (CLAUDE 14, F9): SQ2 (walk mark, edge arrow), SQ4 (hotel door moves), SQ5 (tavern door), SQ10c
   (quests) each update shared/data/guide.json in the SAME batch; squareStart.test + the F9 existence test gate them.
3. LAYOUT CHURN WITH L2e: fixed numbers in 3D code get redone. Rule for this plan: positions come from stalls.json / TOWN only.
4. A SECOND PLACE TO DO THE SAME THING: the hall must not replace the Menu tiles (phone speed); it is the scenic way, Menu the fast way.
5. NO NEW FAUCETS OR PRESSURE: hall, library, gallery pay nothing and show no timers (tests in SQ10a); crier lines pass the banned words.
6. THE SHUT GATE: SQ4 ships a castle you cannot enter for a while. Portcullis DOWN reads as "closed", not broken; SQ10 follows soon.
7. NIGHT LOOK: glow quads are additive: the SQ6 clamp must be tested on pale stone (the worst case) and with Effects low.
8. THE HOTEL DOOR MOVE (SQ-Q2): the lobby's front door arrival, the Worlds pin and online space 'hotel' keep their ids; only the cell moves.
9. SOUND: zones stack near the plaza; the voice limiter test guards it; everything stays under the Effects slider and reduced motion
   does not mute sound.
10. PRESENCE LOAD: the hall is one more space on the 1 CPU server (25 per copy); SQ13 only after the two-phone run of S1 / S2.

## 6. OWNER QUESTIONS (recommendation first)
SQ-Q1 First view on arrival looks north to the fountain and the castle. ADVICE: YES.
SQ-Q2 The castle gate takes the middle of the north wall; the Grand Hotel door moves 5 cells west as the castle's guest wing. ADVICE: YES.
SQ-Q3 Midday crowd 8 walkers instead of 6 once the far figures are in. ADVICE: YES.
SQ-Q4 The Great Hall only opens panels we already have (quests, board, events, bests); no hall-only rewards. ADVICE: YES, rewards later if ever.
SQ-Q5 Thrones are decor. ADVICE: decor now; "sit on the throne" could be a renown rank 6 perk later (looks only).
SQ-Q6 Sitting and emotes visible to others on the square and in the hall before chat exists. ADVICE: YES.
SQ-Q7 Walk-in shops: ONE trial (carpenter's showroom) after the hall. ADVICE: YES, one; the other stalls stay counters.
