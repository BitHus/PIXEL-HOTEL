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
