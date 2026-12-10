# AUDIT OUTDATED FEATURES 10 DEC (ROADMAP AD7)

Code audit only: no build, no browser, no code changed. Early features checked against today's systems (everything is an item,
staged discovery, town park, your land, the one look, online). Already in hand and NOT repeated here: AU-6 hats, AU-7 old place
names in quests / start bar, AU-8 splicing taught, AU-9 letter for the big week, claw prizes vanishing when placed, hotbar showing
recent items.

VERIFIED = I read the code / data at the file:line given. GUESS = reasoning or an unchecked assumption; check before building.
Ranked by how much a player notices it. Size S / M / L. Model = who should build it.

## TOP 15

### 1. The old 2D "Quest n of 8" hint chip is still live in 3D, with 2D texts (VERIFIED) -- DONE 10 Dec (coder AD7 fix batch: no chip, no hint card or first_* rows in the 3D Quests panel; finished hints still pay via takeGains)
- Evidence: the 8 first-run texts are 2D-era: shared/src/config/player.ts:99-108 ("Tap the Dungeon button", "Open the Map and go to
  your farm ... tap a soil cell", "tap the coins they leave", "Smelt the ore ... at the Workshop (Forge)"). The 3D game shows them:
  client/src/three/game/progress3d.ts:254-256 (createHintBox + hint.set(api.currentHint())) and in the Quests panel :247;
  client/src/api/progressApi.ts:172-179. They also fill the Achievements list as rows (shared/src/questBoard.ts:264-266 hintRows).
  CSS keeps placing the chip in 3D (client/src/three/core/hud3d.css:1191-1196); tester saw it (FIXLIST NB4 "Quest 1 of 8").
- Why a player notices: after the guide ends, a second tutorial starts and tells a staged new player to "Tap the Dungeon button"
  (no such button; the crypt is locked until renown 400), so the chip can sit on an impossible step for days.
- Smallest fix: in 3D never create / set the hint chip and pass null to the Quests panel; drop hintRows from the 3D board (or give
  the first_* achievements 3D texts). No save change (hintsDone stays).
- S. sonnet. Owner: a "retire" per AD7, but it duplicates guide v2; recommend yes without waiting.

### 2. Daily quests ignore staged discovery (VERIFIED) -- DONE 10 Dec (questOpen + fixed per-slot stand-ins for staged saves, events filtered too; "Serve N tables", "Fell 3 trees.")
- Evidence: the pool only filters land jobs and wild finds (shared/src/questBoard.ts:46-48) and minLevel (:171-180); the API never
  passes unlocked() (client/src/api/progressApi.ts:55, :124). Starter days are only 3 (shared/src/config/player.ts:68). The pool
  holds d_chop3 / d_fish2 (park, renown 220), d_craft (workshop 300), d_run (crypt 400), d_mine (mine 800 + level 3), d_plant4 /
  d_harvest3 (land 80) (shared/data/quests.json:5-20; ladder shared/data/staging.json).
- Why: from day 4 a staged player can get "Finish one dungeon run" or "Visit the mine" for places that are not even on the map.
- Smallest fix: an area -> stage map (farm/blocks/land -> land, lakeside -> lake, craft -> workshop, dungeon -> crypt, mine -> mine)
  and filter dailyPool by unlocked(state) (pass it in poolOf); same filter for event quests. Same batch, two text slips: "Collect the
  coins of N tables" (coins come in by themselves now) and d_chop3 "in the town park" counts land chops too (no note filter, quests.json:12).
- S. opus (shared rules + tests). Owner: no.

### 3. A dozen rare finds have no use at all (VERIFIED)
- Evidence: not an input of any recipe, forge, food or drink, and no code reads them (git grep): moon_membrane, night_pearl,
  grave_ring, ancient_skull, gilded_lock, greedy_heart, royal_bone, kings_heart (crypt drops), gem, gold_nugget, diamond (mine),
  golden_acorn (trees), old_one_scale (big catch, off). Selling is gone (S1) and trading is off (shared/src/config/trade.ts:5);
  the only use is one curio-shelf slot (shared/src/showcase.ts, staged at renown 1100). Clothes spares from packs and second
  hat buys are the same dead end (gifts exclude clothes, trade off).
- Why: a "legendary King's heart" sparkles on drop and then sits in the bag forever: rare things feel worthless.
- Smallest fix: one workshop recipe per find for a rare / ultra rare / legendary decor piece (or a trophy-style set), so each find
  has a goal; later trading takes over.
- M. fable (what each makes) + opus (recipes, Book lines, tests). Owner: yes (new rare pieces; "rare must look rare").

### 4. Two "Midwinter Lights" at once (VERIFIED) -- DONE 10 Dec (quest-board event renamed "Long Nights", ml_run -> ml_cook; 14 Dec letter has a no-land line)
- Evidence: the old quest-board event "Midwinter Lights" 12-15 to 01-05 (shared/data/quests.json:43-54, its twist still says
  "planned, T-FUN-4") runs exactly over the real Midwinter festival (shared/src/config/events.ts:7-8, midwinter.json same name).
  Its ml_run asks for 2 crypt runs (locked for most staged saves). The 14 Dec letter tells everyone to light lanterns on Your
  land, but letterPick has no staging input (shared/src/updateLetter.ts:33), so a save without the land gets it too.
- Why: from 15 Dec the Quests panel and the festival card both say Midwinter Lights with different goals and rewards.
- Smallest fix: drop the quest-board midwinter_lights event (or rename it and swap ml_run for a serve / land goal); one line in the
  14 Dec letter for saves without the land ("once your land opens ..."). Do it before 15 Dec.
- S. sonnet. Owner: no (text and data), unless the owner wants the extra quest gems kept.

### 5. Run end screen says "gold" for run coins (VERIFIED) -- DONE 10 Dec
- Evidence: client/src/ui/runScreens.ts:112 `${bag.gold} gold`; :56 "In your bag: ... 15 coins (they become coins)". Used by the
  3D crypt and mine (client/src/three/crypt/crypt3d.ts:19, mine/mine3d.ts:20). ECON-1: everyday money is shown as coins.
- Why: every run ends on a screen that names the rare money the player cannot even buy.
- Smallest fix: moneyWords() on :112, drop "(they become ...)" on :56.
- S. haiku. Owner: no.

### 6. "Realm" in player texts (VERIFIED) -- DONE 10 Dec (+ the Quick break hint "Land blocks")
- Evidence: client/src/three/realm/realm3d.ts:160, :168, :181, :656 ("Your realm cannot hold more plants."),
  client/src/three/realm/pondPanel3d.ts:35, :94, shared/src/book.ts:117 ("Felling trees in your realm"),
  client/src/three/game/settingsRows3d.ts:87. The game says "Your land" everywhere else. (The 3 Dec letter also says realm; old
  letters can stay as written.)
- Smallest fix: "your land" in those 8 strings.
- S. haiku. Owner: no.

### 7. Quests panel promise is wrong, and a finished daily vanishes at midnight (VERIFIED) -- DONE 10 Dec (yesterday's done dailies + a just-ended event's done rows wait one more day; claims kept 3 days; new panel line)
- Evidence: client/src/ui/questPanel.ts:158 "Skip any day: nothing is lost, and what you leave comes back with the next day", but
  the picker leaves out the last two days' quests (shared/src/questBoard.ts:146-150) and the board only holds today's rows (:270);
  a daily that is DONE but not claimed before midnight is gone with its gems. Event rows end the same way when the event ends.
- Why: a player who finishes at night and claims in the morning finds an empty slot.
- Smallest fix: keep yesterday's ready, unclaimed dailies claimable for one more day (or pay them at the rollover), and say
  "Missed days cost nothing" instead of the comes-back line.
- S. opus (rules + test). Owner: no.

### 8. Settings > Debug shows finished trials (VERIFIED) -- DONE 10 Dec (square row only while the flag is off; World row only on a device still in the one-world trial)
- Evidence: "Castle square: off" (client/src/three/game/settingsRows3d.ts:91-99) while the square is on for everyone
  (shared/src/config/square.ts:6); "World: Worlds panel / One world (trial)" (:80-89), a trial the land plate replaces. The mine
  row next to them is already hidden when its flag is on (:230), which shows the pattern.
- Why: Debug is where players go for 'Copy a problem report' (NEWS 9 Dec); an "off" square that is on looks broken.
- Smallest fix: `if (!CASTLE_SQUARE_ENABLED)` around the square row; retire the one-world row (or hide it behind ?debug).
- S. haiku. Owner: the one-world trial retire = yes/no (recommend retire once the plate decision is made).

### 9. Tavern tokens are a capped counter that silently drops the overflow (VERIFIED) -- DONE 10 Dec, toast version (hand-in, rank and night card say "pouch full"; the item version stays OPEN, owner)
- Evidence: shared/src/claw.ts:102-106 `Math.min(CLAW_TOKEN_CAP, ...)`, cap 20 (shared/src/config/claw.ts:48). Owner 3 Dec made
  event tickets a plain bag item with no visible cap; owner 7 Dec "everything is an item".
- Why: a token earned at 20 is just gone, no word.
- Smallest fix now: a toast "Token pouch full (20)" when one is dropped. Right fix: tokens as a bag material (save migration).
- S (toast) / M (item). sonnet / opus. Owner: yes for the item version (claw numbers are owner-open).

### 10. The Catalog still sells everything; "buying moves to the square" never switched (VERIFIED, reason GUESS)
- Evidence: SHOP_PACKS_ONLY = false (shared/src/config/square.ts:8); guide v2 'decorate' says "Catalog, Furniture, On the wall"
  and 'spend_gems' "Tap your coins ... to open the catalog" (shared/data/guideV2.json). Owner 3 Dec: buying moves to the castle
  square, small shop only. GUESS: left off on purpose until the stalls cover every good / the land plate.
- Why: two shops with the same goods; the square stalls feel optional.
- Smallest fix: ask the owner; if yes, flip the flag and point the decorate step at the carpenter stall (guide rule F9).
- S. sonnet. Owner: yes.

### 11. The Book's "where from" lines miss the square (VERIFIED)
- Evidence: shared/src/book.ts:104-147 sourceOf knows Catalog, Crafted, Mine ... but never a stall, an errand gift or the tailor;
  food seeds say "Catalog" only (:115) while owner 9 Dec: food seeds come from the seed stall. The shop hub's 'Find it' already
  knows which stall sells a thing (shared/data/shopHub.json:119).
- Smallest fix: add "<Stall sign> on the castle square" from stalls.json next to / instead of "Catalog".
- S. sonnet. Owner: no.

### 12. 17 of 92 skill nodes still say "Soon" (VERIFIED), two clash with the one-block rule (opinion)
- Evidence: live:false in shared/data/skills.json: quiet_corner, tavern_legend, twin_barrel, seed_lore, harvest_moon, long_line,
  bait_saver, calm_hands, deep_cast, deep_delver, cat_friend (no cat art), deep_pockets, book_worm, homebody (room stars),
  renowned_host, fresh_tap, worm_digger (shown as 'Soon', client/src/ui/skillsPanel.ts:144). blaster IS live: "every 10th hit
  breaks the 3 x 3 around" in the mine; harvest_moon would harvest 3 x 3. Owner 3 Dec: no multi-block tools.
- Why: a skill tree with a fifth "coming soon" looks unfinished; the skills open at renown 700.
- Smallest fix: build the cheap ones (fresh_tap, calm_hands, bait_saver, deep_pockets, long_line), hide or swap the rest.
- M. opus. Owner: yes for blaster / harvest_moon (keep or swap).

### 13. Other sit-on-a-surface pieces may vanish like the claw prizes (GUESS)
- Evidence: the claw prizes are freeOnSurface (shared/data/furniture/claw.json). 50 more freeOnSurface pieces share that path,
  most not in the catalog: 25 trophies, 5 gold pieces, 2 Midwinter pieces (they arrive 15 Dec), keepsake_work_lamp, candle_stand,
  candelabra, visitors_book, skull_lamp, fish_tank ... (furniture.json, trophies.json, events.json, regulars.json, splice.json).
  All 205 types do have a 3D model (checked: hand-made, modelOf or boxes), so it is not a missing model.
- Smallest fix: when the claw fix lands, run the same place / reload / pick-up test over one piece of each file above.
- S. the coder of the claw fix (or the tester). Owner: no.

### 14. The separate farm room next to Your land (VERIFIED facts, the question is the owner's)
- Evidence: the travel map still shows "Your farm: Crops, soil and seeds" (client/src/three/game/travelMap3d.ts:36) opened by
  the same 'land' stage as Your land (:58); 3 catalog pieces can only go there (scarecrow, straw_bale, farm_barrel: placeIn farm).
  Owner 9 Dec: own land = build + farm.
- Why: two places for the same job; the farm-only pieces are a trap once the farm is retired.
- Smallest fix: owner picks keep / fold into the land; if folded, make the 3 pieces placeIn both and keep the farm room reachable
  for old saves until its plants are harvested.
- M. opus. Owner: yes.

### 15. Seven "do X for a reward" boards (opinion)
- Evidence: daily quests + events + achievements (questPanel), commission board, square board, errands (20 askers), Surveyor
  tasks, regular requests, land jobs. Each was right when it came; together a newcomer cannot tell where to look (owner 7 Dec:
  newcomers get lost).
- Smallest fix: one "Today" list that links to each board (the square board / Town today already gathers some).
- L. fable (design) then ui. Owner: yes.

## LOOKED AT, FINE FOR NOW
- Room drops: life end, overflow and offline all go back to the bag (shared/src/roomDrops.ts:175, :225-226). Taps, stash, casks,
  showcase and stoves return their contents when the piece leaves (returnOrphan* in taps.ts, casks.ts:149, showcase.ts:110 ...).
- Commission board asks only for things made from plain crops (shared/src/commissions.ts:60-73).
- Book rewards pay gems (shared/data/bookRewards.json), not gold.
- Guide v2 hides cut steps (available false / movedTo) and never blocks on them (shared/src/guideV2.ts:215-217).
- Mine caves debug row is already hidden while the caves are live.
- Not checked: the hotel suite / named rooms, room panel facts (P9, already on the ROADMAP), the land plate switch moving old
  gen 2 lands (trial only today; check refunds before it goes live).
