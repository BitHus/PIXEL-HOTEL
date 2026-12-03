# RESEARCH (DEEP): CUBIC CASTLES -> POCKETBARREL REALM (1 Dec 2026)

Builds on RESEARCH-CUBIC-CASTLES.md (30 Nov), RESEARCH-TRAVELLERS-REST-CUBIC.md, RESEARCH-BLOCK-FEEL.md, PLAN-BLOCKS-CUBIC.md, PLAN-REALM-B1.md, PLAN-ONE-WORLD.md, COMBO-COVERAGE.md, PLAN-BUILD-ORDER.md (not repeated). Patterns only; original names and art.

## 0. How good are the sources (be honest)
This session could only SEARCH, not fetch: the Cubic Castles hosts (cubiccastles.fandom.com, wiki.cubiccastles.com, www.cubiccastles.com, the community forum, steamsolo.com) did not resolve from the cloud network (they would have to be allowed in the session's network settings). Everything below is from search snippets or marked [memory]. No numbers are invented: where Cubic Castles numbers are unknown I say "unknown"; PocketBarrel numbers are PROPOSALS.

## 1. Findings
Sources (snippets via search): S1 official item and crafting tables https://www.cubiccastles.com/recipe_html/recipes.html; S2 official wiki news https://wiki.cubiccastles.com/index.php/News_&_Updates; S3 community forum "helpfull tips for parkour" https://cubiccastles.community.forum/threads/209/; S4 Softpedia changelogs https://games.softpedia.com/progChangelog/Cubic-Castles-Changelog-143700.html; S5 App Store https://apps.apple.com/gb/app/cubic-castles-sandbox-mmo/id898651223; S6 mmohuts.com and mmos.com reviews (as in the first study).

### 1.1 Realm life cycle
- Claim: every player gets a realm on the shared world; the first study found a deed to place it. Level unlocks buying and selling blocks, clothes "or even realms" (S5): the level gate sits on the economy, not on building.
- Others can be allowed to build in your realm (S4, 2015 notes). Renting a lot or stall: a changelog line seen in a snippet (earlier study, unverified).
- Themes: the recipe page lists ENVIRONMENT SKINS for a realm; one removes the bottom floor so a fall is a fall to your death, made for parkour (S1). Other skins (sky, ground look) [memory, unverified].
- Expansion: no source found for how a realm grows. Not inferred.
- Visits: realm showcase in the hub, shop realms, warp to a friend; reviews say realm hopping is the main reason to log in (S6).

### 1.2 Interactive blocks (what the sources say)
- Cannon: "periodically fires cannon balls, great for parkour maps" (S1). Forum trick: a hit gives a few seconds of invincibility, so players jump through successive balls to cross a pit (S3). Lesson: a timed hazard whose rhythm you learn.
- Bouncy blocks / bumpers: hold jump to launch high (S2). A "Checkpoint Bumper" exists (S1): bumper and checkpoint combine.
- Checkpoint: touching it sets your next reset point (S1); "perfect for parkours" (S2).
- Warp anchor: catches people who teleport out of a course, a cheat guard (S1). Warp food: a Warp Crunch bumper gives a warp snack when bonked (S4, 2015).
- NOT found in any source this session: boost rings, switches, timers, music tiles, prize machines. [memory] only: note blocks that play when stepped on; reward or prize machines that pay out for a fee. The last are chance machines: we do NOT build them (Q28, standing rule no chance). Dice and firecrackers (first study): never.

### 1.3 Parkour culture
- Parkour realms are a main pastime and building is "a level editor" (S6). Tips are about checkpoints, cannon timing and anti-cheat warp anchors (S1, S3). In-game parkour rewards: not found; [memory] course links shared on forums, a chest at the end, bragging rights.
- Complaint: jumps are hard to judge with the fixed camera. The fix is already planned (cut-away fade B4, exact ghost).

### 1.4 Crafting and discovery
- Anvil (2x2) and workbench; recipe tables live on the official website as a flat list (S1), so players leave the game for recipes. Pain quotes (first study): "tedious trial and error", "a recipe book please". The wiki's crafting page itself calls crafting "one of the major activities" and its recipe page was "under construction" (snippet). Lesson: an in-game recipe book beats a wiki.

### 1.5 Perks, quests, NPCs, store
- Level-up perk choice and quests as tutorial (first study). NPC detail: unknown. One currency (cubits) sold for money: nothing transfers; PocketBarrel never sells gems or packs. Seasonal packs exist (Fall and Halloween Pack, Oct-Nov 2019, S4).

### 1.6 Contests, events
- Build contests, fashion shows, parkour challenges are named as community events (first study); no rules, categories or prizes found. [memory] judged winners posted on forums. Treated as unknown.

### 1.7 Love and hate (adds to the first study)
Love: realm hopping, building as level design, blocks that do things. Hate: theft from shared benches, pay-first scams, grind, paywalled clothes, camera, recipes outside the game, small realms.

## 2. What PocketBarrel has or plans (grep, 1 Dec)
- Planned: realm B1 S1-S4, B3 moving and jump, B5 land purchase (owner price), B6 slabs/doors plus toy blocks (song, spring cushion, bell, lantern; Q28 no dice) and a start/finish pair with best time (PLAN-BLOCKS-CUBIC B6, PLAN-FUN-MINIGAMES 2.6), B7 tavern door on the realm, C9 Cogworks, C3 toy blocks, C5 showcase pieces, C7 postcard, C8 level pick.
- Built: stairs.ts, crafting.ts, commissions.ts, cravings.ts, questBoard.ts, quests.ts, One Inn doors, room drops. No hits in shared/src for checkpoint, warp, bumper, cannon, contest, showcase.
- Missing: realm showcase (server), contests, realm themes, expansion rules beyond the B5 stub.

## 3. BUILD FOR POCKETBARREL (ten picks, original, not yet built or planned as such)
Common rules: pure functions in shared/src/realm/ (time and rng passed in), tests beside the code, no gems for placed blocks (K2), no chance, no money.

### D1 REALM MOODS (themes, cosmetic)
- Experience: a Mood changes sky, fog, ground tint and light of your realm: Dawn Meadow, Lantern Dusk, Winter Hush, Harvest Gold. Unlock by milestones, apply free after.
- Rules: shared/src/realm/moods.ts + shared/data/realmMoods.json { id, sky[], fog, sunDir, tint, unlock: { kind: 'tavernRank'|'bookPct'|'season', value } }. Proposal: 4 moods, 3 by renown rank / Book percent, 1 seasonal (Midwinter). No balance gate; moods never change guest numbers.
- 3D/UI: three/realm/realmLook.ts feeds the light rig; picker in the Room panel. Tests: unlock check, unowned mood refused. Size S-M. Save: optional Realm.mood. Tavern feed: the tavern windows show the owner's mood (hearth glow). Order: first, cheap.

### D2 SURVEYOR'S TASKS (quest chain that teaches the realm)
- Experience: a named NPC (original, the Surveyor) hands out 6 short jobs: lay a 3 x 3 floor, raise a wall, build stairs, set a door, plant a seed, hang a lantern. Each pays blocks or seeds; the last starts land growth (D5).
- Rules: shared/src/realm/surveyor.ts; data shared/data/surveyor.json { id, check: { kind: 'placed'|'planted'|'cells', block?, count?, shape? }, reward: { items } }; checks read the realm grid. Proposal: each reward worth at most 60 gems in blocks; claim through questBoard.ts, ledger reason 'quest'.
- 3D/UI: target-cell highlight (B3 tutorial plan already adds block/cell targets), card on the Worlds entry; three/realm/surveyorHud.ts. Tests: each check passes and fails, no double claim. Size S-M. Save: optional Player.surveyor { done: id[] }. Tavern feed: the last job is "a three-lantern porch at the tavern door" (counts for appeal). Order: with the B3 tutorial.

### D3 SPRING PAD AND GLAZE (impulse blocks)
- Experience: a pad throws you up 2-3 blocks when stepped on (the bumper pattern); a glaze block makes you slide.
- Rules: shared/src/realm/pads.ts: padImpulse(kind, body), glaze keeps the last stick direction for GLAZE_SLIDE_MS. Proposal: pad 3 blocks (clamped to REALM_H), slide 600 ms, pad cooldown 400 ms so it cannot chain. Plugs into moveStep opts (B1 walk.ts).
- Data: blocks.json interactive flag { impulse | slide }. 3D: squash tween, soft boing. Tests: height reached, cooldown, never leaves the window. Size S-M. Save: none (palette ids). Tavern feed: shares the Q28 spring cushion model. Order: same slice as C3 (3.17); needs the B3 jump.

### D4 WAYMARK LANE (checkpoint, start/finish, void floor, best time)
- Experience: a Waymark post sets where you reappear after a fall; start and finish gates time the run and keep your best; a void floor inside the lane returns you to the last waymark, no damage, no item loss. Trophy only, no gems.
- Rules: shared/src/realm/lane.ts: Lane { startCell, finishCell, waymarks[] }, laneStep(state, body, at). Proposal: touch radius 1 cell, fall 3 below the lane floor = respawn, max 8 waymarks and 1 lane per 16 x 16, run ends after 10 min.
- Data: realm kinds waymark, lane_start, lane_finish. 3D: three/realm/laneFx.ts, timer chip. Tests: respawn choice, best time, ordered waymarks. Size M. Save: RealmState.lanes (small), Player.laneBests. Tavern feed: put the finish gate at the tavern door; finishers arrive "thirsty" (the next 2 guests order sooner, no coins). Order: after the B3 jump.

### D5 LAND BY RENOWN (how the realm grows; = B5 numbers)
- Experience: the realm window grows 24 -> 32 -> 40 -> 48 -> 64. Each step needs a tavern renown rank AND a gem fee: a bigger realm rewards a busy tavern.
- Rules: shared/src/realm/land.ts buyLand(state, size) -> LandProblem | null; config/realm.ts REALM_LAND_STEPS (PROPOSAL, owner approves, ECON gate): 32 Warm stop 300 gems; 40 Busy house 800; 48 Talked about 2000; 64 Famed table 5000. Growth is one-way; seen terrain never changes (B1).
- 3D/UI: deed card in Worlds. Tests: rank gate, ledger 'build', never shrinks, window math. Size S. Save: RealmState.size (exists). Tavern feed: direct. Order: B5.

### D6 HOPSTONES (paired local warps)
- Experience: place two Hopstones, link them with two taps; stepping on one lifts you to the other with a flash and a 3 s rest. Tower to ground, lane back to the tavern door.
- Rules: shared/src/realm/hop.ts: pairs { a, b }[], max 6 per realm; hopTarget(pairs, cell); lands only on stand-safe cells; a lane's void floor refuses hops out (the warp-anchor idea). Proposal: 25 gems per pair (gem sink).
- Data: RealmState.hops (optional). UI: link by two taps, reuse the C9 linking UI. Tests: unlink on removal, safe landing, anchor refusal. Size M. Tavern feed: a pair between the porch and the farm shortens the tray trip. Order: after D4.

### D7 CORK POPPER AND SWEEP BAR (timed hazards that push, never hurt)
- Experience: a barrel pops a cork every 2 s along a line; a bar sweeps a lane. A hit pushes you back one block or to your last waymark: the Cubic cannon rhythm with NO hp or item loss.
- Rules: shared/src/realm/hazards.ts: hazardAt(kind, cell, timeMs) is a pure function of the realm clock, so all players see one rhythm. Proposal: popper period 2000 ms (owner 1000-4000), cork 6 blocks/s, sweep 3000 ms, max 12 hazards per realm.
- Data: kinds cork_popper, sweep_bar { periodMs, phaseMs, dir }. 3D: realmHazards3d.ts, instanced meshes. Tests: same time same place, push never into a solid, no damage path. Size M. Save: palette ids plus rotation. Tavern feed: a fun lane brings visitors (B7); the popper doubles as bar decor (appeal 2). Order: after D4.

### D8 BLUEPRINT HINTS (recipe discovery inside the bench)
- Experience: after one discovery in a recipe family, the bench shows the family's slots with question marks and what is still missing; every find goes into the Book. Fixes Cubic's "recipes live on a website".
- Rules: shared/src/crafting.ts pure hint function over recipes.json; no new numbers. Tests: hints never reveal an undiscovered result name. Size S. Save: none. Tavern feed: bench recipes include tavern decor. Order: fold into 3.17 or C4.

### D9 PASSPHRASE DOOR (owner-set gate, no money) [server-gated]
- Experience: place a gate and set a short phrase; visitors type it. Cubic uses password gates as puzzles. Ours doubles as "ask the keeper at the bar for the word".
- Rules: shared/src/realm/gate.ts: phraseHash(phrase, realmSeed) stored, never the phrase; the chat word filter applies; 5 tries per minute. Proposal: 3-16 letters. Ships with visits (Wave 5.1, contents lock FA10).
- Data: RealmState.gates[{ cell, hash }]. Tests: hash, throttle, filter. Size S. Tavern feed: a regulars-only back room. Order: Wave 5.

### D10 TOUR FLAGS AND STAMP BOOK, plus THEME WEEK [server-gated]
- Tour: the owner sets up to 5 flags; visitors take the tour guided by an arrow and stamp a Book tab; the last flag is the tavern door. shared/src/realm/tour.ts. Proposal: 5 flags, title 24 letters (filtered), one cosmetic stamp per realm per week, no gems; capped renown nudge 5 per day.
- Theme Week: weekly theme, one 6 x 6 showpiece per player, judged by visitor stars (1 per visitor per entry, 10 min played, no fee); everyone entering gets the same thank-you item; the top 3 get a wall plaque cosmetic. shared/src/realm/showpiece.ts, data themeWeeks.json { id, title, from, to, rule }. Satisfies FB15 (judged, same gift for all, no fee). Entry needs 20 blocks of 3 kinds and one tavern prop.
- Tests: tour order, stamp limit, tally with ties (earlier entry wins), no gem or gold payout. Size M each. Save: optional. Tavern feed: the final flag and the required prop. Order: after visits.

## 4. Not copied
Prize machines and dice (chance), pay-first stalls (our trade is server-side and atomic), paywalled clothes, real-money cubits, theft from shared benches (contents lock FA10), lane payouts in gems.

## 5. Order and owner questions
Order: D1, D2, D3, D4, D5, D6, D7, D8, then server-gated D9, D10.
1. D5: grow the realm by tavern renown plus gems (proposal), or by gems only? Approve the four steps?
2. D4/D7: accept hazards that push but never hurt, and lanes that give a trophy only (no gems)?
3. D10: allow judged theme weeks (visitor stars, same thank-you for all) once visits exist?

## ROUND 2 DEC (2 Dec 2026, auto research round, cloud researcher)
Builds on sections 1-5 above, RESEARCH-BLOCK-FEEL, PLAN-BLOCKS-CUBIC (not repeated). Patterns only; original names, art and numbers.

### R0. Source quality (honest)
- Page fetches BLOCKED again: WebFetch on cubiccastles.fandom.com failed (host does not resolve: it must be allowed in the cloud environment network settings; wiki.cubiccastles.com, store.steampowered.com, reddit.com untried for the same reason, one failure = stop). WebSearch works but returns snippets only; two queries on realm likes and Reddit found nothing. docs/research-shots/cubic-castles/ does not exist, so no pictures were viewed.
- Snippet sources used: Realm Setup https://wiki.cubiccastles.com/index.php/Realm_Setup ; Scam Awareness https://wiki.cubiccastles.com/index.php/Scam_Awareness ; Cubit Store https://wiki.cubiccastles.com/index.php/Cubit_Store ; Portals https://cubiccastles.fandom.com/wiki/Portals ; Crafting https://cubiccastles.fandom.com/wiki/Crafting ; News & Updates https://wiki.cubiccastles.com/index.php/News_&_Updates ; Softpedia changelog https://games.softpedia.com/progChangelog/Cubic-Castles-Changelog-143700.html ; Steam https://store.steampowered.com/app/317470 ; reviews https://gameslikefinder.com/review/cubic-castles/ , https://mmohuts.com/review/cubic-castles . No numbers below are verified beyond the snippet text; our numbers are PROPOSALS.

### R1. New findings (not in sections 1-5)
- REALM SETUP is one screen for four rights: who may visit, who is banned, who may build, who may open the setup itself. Changes on a main realm can carry to the rooms inside it. All NEW rooms default to "Only Me". Other players cannot pick items up in your realm unless they have build rights (news page). Pattern: privacy by default, pick-up is a right of its own.
- SCAM AWARENESS page warns not to give build access to people you do not know well: build rights are the grief and theft vector, and the game has no undo or trail for the owner (snippet; no trail found).
- PORTALS are purchase-only (250 cubits, not craftable) and the Cubit Store lists realm and room purchases with a price RANGE by dimensions: land is a shop item sized by its footprint.
- SKY MAP: a giant overview of worlds, pick one and warp (reviews). Realm hopping, shops and obstacle courses are the social layer. Parkour realms use portals, boost rings, precision jumps (Steam text).
- Seasonal events are small hunts: Ghost Hunting mini game (Halloween 2016), Easter Egg Hunt (2016) (Softpedia changelog). Small, hidden-object, run in the normal world.
- Crafting page = flat block recipe list with a cubit price per block (e.g. a 3 x stone recipe). Confirms D8: recipes live outside the game.
- Not found: realm likes or ratings (no source says they exist: do not claim it), contests with rules.

### R2. GAPS in OUR 3D realm that make blocks feel worse (checked in client/src/three/realm, 2 Dec)
| # | Gap (where) | Why it feels worse | Concrete fix (PROPOSAL, tune by feel) |
|---|---|---|---|
| G1 | The Jump button is cosmetic (realmWalker.jump: a hop in place; NOTES "Not built: true jump / climb 2") | Cubic is a platformer: jump is the verb. No climbing 2 blocks, no gap jumps, no tower by jumping | shared moveStep gets vy: jump apex 1.3 blocks, gravity, COYOTE 100 ms (jump still works after leaving a ledge), BUFFER 120 ms (a press just before landing fires on landing); a held Jump while on a bumper later (DC3). Needs REALM_MAX_DROP and ledgeStop kept |
| G2 | One request at a time to the API (realm3d: a held punch SKIPS a beat while one is out; every hit waits on the answer) | Hits stutter, a place waits for the round trip; Cubic's local feel is instant | Predict on the client: draw the crack, chip and thock at press time from the pure rule (shared/ realm is pure), reconcile with the API answer (roll back only on 'refused'). Queue max 2 hits instead of skipping |
| G3 | noHop REALM_HOP_PAUSE_MS 300 after every place | Bridging or stairs-by-placing stops you each block; tower and bridge building feels sticky | Pause only when standing still; none while Jump is held or moving along a ledge; 300 -> 120 ms |
| G4 | No place-under-feet while airborne (target needs a face in front) | The classic tower move (aim down, jump, place) is impossible; builds are low | When airborne and the stick is idle, the target is the cell under the feet; one place per apex, only into free air next to a solid (REALM rule 'support' stays) |
| G5 | The stand report goes at most every 150 ms (realmStand) and the walker is client-driven | A place/punch next to a moving body can be refused as 'reach' by drift (NOTES: drift correction wished) | Reach check uses the client body at the press time, sent with the request; the API checks with REALM_STAND_SLACK. Report on every place and break |
| G6 | No undo and no way to pick a block back without punching (Cubic has none either, but it has no grief: realms are Only Me by default) | Mis-place of a long line cannot be fixed fast | UNDO LINE: the last hold-line (max 12 blocks) can be removed with one button for 6 s, items back to the bag; no gems (K2). Fits hold-line ghosts |
| G7 | Realm has no sound bed or arrival cue of its own (NOTES: realm music not built) | Cubic's world is full of bumpers and sounds; ours is silent between hits | Tiny ambient (wind, birds by height, deeper hum underground) + a footstep voice per ground material (blockVoice exists: reuse for steps) |
| G8 | Land size is not visible before buying (D5 numbers exist, no preview) | Cubic prices land by dimensions you see | Plot preview: the next window outline drawn in the realm with the cost card (S) |

### R3. NEW ideas (original; every one feeds the tavern; none is chance or money)
Common rules: pure functions in shared/src/realm/, time and rng passed in, tests beside, no gems for placed blocks.

DC11 AIRBORNE BUILD: G1 + G3 + G4 as one slice: real jump with coyote and buffer, place under feet while airborne, short hop pause. Test: apex height, coyote, buffer, no support = refused, never leaves the window. S-M. L-S (moveStep, target) + L-3D. Pattern: Cubic platform feel and the tower move. Twist: the tower is limited by REALM_H 25 and the blocks in your bag (a real cost). Order: first, with B3.

DC12 INSTANT FEEL (predict, reconcile): G2 + G5 as one slice. The client plays crack, chip, sound and the place thock at press time from the same pure rule and rolls back on a refusal (red tag already exists). Test: prediction equals the API result on 200 random actions (golden). S-M. L-3D plus a shared helper. Order: with B5 voices, before anything online (a server round trip will be worse).

DC13 REALM ACCESS CARD + BUILD TRAIL [server-gated, Wave 5]: Cubic Realm Setup pattern. One card: Visit (Only me default / Friends / Everyone), Helper list (place and break only, NO pick-up of others' drops, no chests), Keeper = nobody, ban list. Every Helper edit goes in a BUILD TRAIL (who, what, where, last 40) and the owner can revert one edit or one helper's last hour with a tap (blocks go back; ledger 'build'). Rooms (tavern, hotel) inherit the realm card, tavern bar and register are never editable by Helpers. Rules: shared/src/realm/access.ts accessOf(card, player, action), trail.ts revert(). Tests: default Only me, helper cannot take drops, revert restores, ban beats helper. Size M. Fixes Cubic's scam and grief problem with an undo it lacks. Fits DH7 (visitors never edit) as the optional 'Helper' tier; owner question 1.

DC14 LANDING STONE + ROAD BOARD [server-gated]: the owner places ONE Landing Stone; every visitor appears there (never inside a wall, never on a hazard lane). The tavern door has a ROAD BOARD (the Sky Map pattern, our name): a list of realms (friends, last visited, staff picks DH8) with a warp tap; arrival has a 3 s greeting banner (name, mood DC1). Rules: shared/src/realm/landing.ts landingCell(realm) (falls back to spawn), roadList(). Tests: fallback when the stone is removed, stand-safe cell. Size S-M. Order: with visits (Wave 5.1).

DC15 LANTERN HUNT (seasonal mini event, Ghost Hunt / Egg Hunt pattern, no chance): 5 hidden glimmers placed by a seed from the date in YOUR realm and tavern yard (fixed layout per event, the same for everyone, shown as a dim shimmer within 3 blocks); walk into one to light it; all 5 = a cosmetic lantern and a Book entry; no gems, no fee, no streak. Rules: shared/src/realm/hunt.ts huntCells(seed, size), data huntEvents.json { id, from, to, reward }. Tests: 5 distinct stand-safe cells, same seed same cells. Size S-M. Order: with 3.11 festival frame.

DC16 UNDO LINE (G6) S. L-S + L-3D: see table. DC17 PLOT PREVIEW (G8) S: outline of the next land step with its price. Both fold into B5 and B2.
DC18 REALM SOUND BED (G7) S: ambient layers and per-material footsteps. L-3D audio only. Pairs with D-CC wave F media picks.

### R4. Top 5 for the manager
1. DC11 Airborne build (real jump, place under feet).
2. DC12 Instant feel (client prediction).
3. DC13 Access card + build trail (safe helpers, Cubic's weak spot).
4. DC14 Landing stone + Road board (Sky Map pattern).
5. DC15 Lantern Hunt (seasonal hunt, no chance).

### R5. Not copied
Prize machines, pay-first trades, buying portals with money, any real-money cubit pattern, and claims about likes/ratings (no source).

## REFERENCE NUMBERS 3 Dec (PC): none added. wiki.cubiccastles.com refuses the PC, fandom 402. Prices, drop rates, grow times, realm sizes stay unverified.
