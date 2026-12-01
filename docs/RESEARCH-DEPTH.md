# RESEARCH: DEPTH of mine, dungeon, fishing + first 10 minutes and day 2 (researcher, 1 Dec 2026)

Only the gap left by the other studies. Not repeated here (already proposed, still good): dodge, longer tells, red marks, 15 mobs (PLAN-CONTROLS-MOBS); crypt rune gate; Oath Stones, Tapping Stone, Pit Props, Wild Starters, The Old Ones, Scrap Bait, Pinned Wish, Patron Tales (RESEARCH-GAMEPLAY 8); Last Tug, Pond Craft, weigh-in (RESEARCH-GAPS); fish behaviours, tension line, bait, spots, easy mode (RESEARCH-OA 1).

## 1. What our code really does (read, not played)
**Fishing** (`shared/src/fishing.ts`, `config/lakeside.ts`, `data/fish.json`)
- Built: nibbles, bobber dip, early-tap lock, reel with swim / burst / pause / jink by rank, size makes a fish stronger, rods, 8 fishing skill nodes live, size records, 18 catches.
- Missing: what bites depends only on rank weights + rod + a skill. No place, hour, bait or visible fish choice (`rollCatch`). All fish of one rank fight alike (apart from size). The reel has one goal: no side prize, no clean-catch grade.
- Dishes: 3 fixed fish dishes plus the "any fish" slot recipes (common and rare fish). Commissions take no fish; cravings come from plain-crop recipes.
- The lake needs no rod to fish. `forge.json` has only copper and mithril rods (copper bars, so mine first). The guide line "Craft a rod and catch a fish" looks wrong.

**Mine** (`dungeon/mineGen.ts`, `mineStep.ts`, `mineBlocks.json`, `mineCaves.json`)
- Built: 6 cave types, depth 1-10, exit portal with hum, arrow and pity, rope up, cave-ins, slimes and bats, rare glint, ground drops, skills.
- Missing: every visit starts at depth 1 (`newDigRun`); I found no saved deepest depth and no reward for depth 10.
- Ore dead end: all forge pieces together need 15 copper, 20 iron and 14 mithril bars. After that, copper and mithril have no use I found; iron only makes the anchor. Coal, gold nugget and diamond appear in no food, drink, craft or forge recipe (only the Book).

**Crypt** (`config/dungeon.ts`, `step.ts`)
- `DUNGEON_ROUND = 1`: one floor, 3-4 rooms, slimes only, no mimic, no boss. Round 2 (3 floors, skeleton, bat, mimic, Bone King) is written.
- Enemy-table drops happen only in the crypt, so skeleton, bat, mimic and boss drops cannot be found today. Recipes that need them (bat wing fan, skull trophy, mimic chest, king's banner, bone throne) cannot be crafted, and those Book entries cannot fill.
- One verb: tap to hit. `DungeonInput` has no dodge.

**First 10 minutes and day 2**
- **Likely bug (code read, not played): guide v2 dead-ends.** `build_tavern` has `skippable: false`, and nothing sends `tavern_built` (NOTES says it "can only be skipped", but `skip()` refuses a non-skippable step). `enter_tavern` needs it. So brew, pour, cook, prices, decorate, cellar, mine, crypt and land never open. `home_built` and `land_bought` have no sender either. From my reading the bar stops near 38%.
- The path puts splice chains and grow timers before the tavern steps (brew is at 48%). The only early taste is the thirsty traveller bonus.
- Day 2: offline catch-up, ready timers, 3 dailies and cravings exist. I found no "while you were away" summary (text search of `three/` and `ui/` only).

## 2. What the web says (short)
- **Dredge:** fishing should not frustrate (a catch completes even without input). The team worried about boredom after 8 hours; the answer was a second small puzzle (fitting the catch in the hold). New abilities are useful in old areas, so players go back. [D1] Guides show an encyclopedia with each fish's time, tool and place, plus rare variants. [D2]
- **Stardew:** which fish bite depends on season and weather; a chest can appear in the reel (hold on it too, and still land the fish); a perfect catch raises quality. [S1][S2][S3] The mine gives a lift every 5 floors; some floors must be cleared; some tenth floors hold a one-time chest (partly sourced). [S4][S5]
- **Terraria:** reviewers credit surprise, loot and risk for digging, and also report long dry spells. [T1] One fishing quest a day names a fish and a place; fixed rewards arrive at set quest counts. [T2] (We would keep the milestones, not the random part.)
- **Core Keeper:** reviews praise "new material, better gear, next material" plus mysteries that pull you outward; one felt tapped out near the end. [C1][C2]
- **Minecraft:** 1.18 changed cave shapes and ore by height, with some large veins. Variety of space is part of the reward. [M1] No source for a stated "why mining hooks" aim.
- **Dave the Diver:** the same two halves keep gaining options; feedback balanced them. [V1][V2]
- **Combat:** a tell makes damage fair and lets players learn; design enemies by the question each asks ("can you avoid me, can you hit me"). [A1] Hades adds opt-in, stackable difficulty with its own rewards. [A2]
- **First session:** show the game's value in 2-3 minutes, do something fun at once, track every tutorial step. [F1] Browser portals stress play within seconds. [F2] CrazyGames calls 10-15% day-1 return strong for many good games. [F3]
- **Day 2:** Cozy Grove paces its story by day and is fine with players logging off. [F4]

**Plain reading:** long-lived loops have (a) a next thing you can see, (b) places that differ, (c) a choice before or during the act, and (d) a use for the haul. Ours are weakest on (a) and (d) in the mine, (b) in the crypt and (c) at the lake.

## 3. Ranked ideas
S = under a day, M = a few days, L = a week or more. "Owner: yes" = numbers, ranked things or a brief rule. All numbers are proposals. No chance purchases, no expiry, no streaks.

| # | What | Why fun | Gives the tavern | Size | Files | Owner |
|---|---|---|---|---|---|---|
| 1 | **Open the guide dead end.** Make build_tavern, home and land skippable, or build their senders. Add a test: every step can be reached using only events the client sends | new players reach the heart of the game | brew, pour, menu | S | `shared/data/guideV2.json`, `guideV2.ts` + test, `three/game/progress3d.ts` | bug: no; real plot building: yes |
| 2 | **Turn on crypt round 2** after `simulate:dungeon` and a 3D play check | 3 floors, 3 more enemy kinds, mimic, boss: the most new play per work | boss and enemy furniture (looks) | S-M | `config/dungeon.ts`, balance tests, `three/crypt/*` | yes (already open); dodge + tells should come first or with it |
| 3 | **First pour in 3 minutes.** After the forced steps, one drink poured from the starter tap for the traveller, then the splice path | the player learns what the game is about early | menu, first sale | M | `guideV2.json`, `progress3d.ts`, `config/guideV2.ts` | yes (path order) |
| 4 | **Welcome back card:** after a long gap, one card with ready brews and dishes, ripe plants, regrown trees, new commissions and the craving; tap a line to go there. No gift, nothing lost | day 2 starts with something to do | sends you to restock the menu | S-M | new `shared/src/awaySummary.ts` + test, `localGameAPI.ts`, new `three/game` panel | no |
| 5 | **Mine lift:** reaching depth 4 and 7 opens a start there forever; show "deepest: N" | progress stays; short phone visits still go deep | rarer blocks for tavern crafts | M | `dungeon/bank.ts`, `run.ts`, `types.ts`, `save.ts`, API, 3D entry panel | yes + save bump |
| 6 | **Metalworks for the tavern:** after gear, forge copper tankards, iron chandelier, mithril tap front, coal brazier, gold sign, diamond-glass case (looks and appeal, never sold) | every ore keeps a use | looks, appeal, renown showpieces | M (art) | `recipes.json`, `furniture.json`, 3D models, `balance.test.ts` | yes |
| 7 | **Read the water:** 3-4 visible shadows; shadow size and shape show the size class and family; casting on one fixes that pool (rank still hidden). Shadows move on, never expire on a timer you must beat | a choice and a hunt before every cast | aim at a fish you need for the menu | M | `fishing.ts`, `fish.json`, `config/lakeside.ts`, `three/game/lakePlay3d.ts`, `outdoors/lakeScene.ts` | yes (odds) |
| 8 | **Fish on the chalkboard:** some weekly cravings and commissions name a common fish dish, only after the first catch of that fish | the lake gets a client | menu, renown | S-M | `cravings.ts`, `commissions.ts`, tests | yes (changes owner Q10/Q11 choices) |
| 9 | **"What this trip is for" line** at mine and crypt entry and on the exit card: "Iron sword: 3 of 5 bars", "Slime jar: 1 gel to go". Automatic; Pinned Wish can replace it later | a visible next thing | tavern crafts are preferred targets | S | new pure helper in `shared/src`, `three/mine/mineHud3d.ts`, `crypt/cryptHud3d.ts` | no |
| 10 | **One landmark per cave type** with its own act: mushroom ring to pick, flooded pocket to fish, echo hall wall that opens, crystal vault display piece. Certain, shown on entry | caves differ in what you DO, not only in blocks | a cave mushroom dish, cave decor | M-L | `mineCaves.json`, `mineGen.ts`, `mineStep.ts`, `three/mine/*` | yes |
| 11 | **Message in the reel:** sometimes a visible bottle sits on the bar; also hold the box on it for a while, then land the fish. It gives the next page of a fixed list (no random loot); a lost one comes again | two targets make a risk choice during the reel | recipe hints, a sea-chart wall set | M | `fishing.ts` + test, data list, `lakePlay3d.ts` | yes |
| 12 | **Fish signatures:** per-species override of the reel numbers (eel jinks, catfish sits, pike bursts) and one Book line "how it fights" (data slice of OA-A) | you learn and name fish | each menu fish has a character | S-M | `fish.json`, `fish.ts`, `fishing.ts`, `fishingSim.ts` | yes (difficulty) |
| 13 | **Room questions:** hand-written enemy mixes and props per room shape (pillars vs archer, narrow hall vs charger). After dodge and the new mobs | each room asks something new | trophy from clearing a named room | M | `dungeonRooms.json`, `dungeon/layout.ts`, `pacing.ts` | yes |
| 14 | **First-defeat trophies:** each enemy kind and the boss gives one certain wall mount the first time | a sure goal beside the 10% drops | tavern wall looks, guest talk | S-M | `book.ts`, `furniture.json`, `npcLines.json`, models | yes |
| 15 | **Lake keeper's ledger:** milestones for distinct species and records (3, 6, 10, 15, 18), each a fixed keepsake | long goal that is not "catch 50" | rod rack, fish plaques, an aquarium behind the bar | S-M | `book.ts`, `bookRewards.json`, `furniture.json` | yes |
| 16 | **Supper from the trip:** a safe return with certain finds unlocks one new dish page each (cave mushroom, slime jelly pudding) | side loops end at the stove | menu | M | `food.json`, `dungeon/bank.ts`, `book.ts` | yes (balance gate) |
| 17 | **Local step timings** in the debug view: when each guide step ticked, so a tester can time the first 10 minutes. Nothing sent anywhere | we measure instead of guess | protects the first pour | S | `progress3d.ts`, `client/src/debug` | no |
| 18 | **Fix the rod line** ("Catch a fish") unless a basic rod recipe is wanted | no search for something that is not there | fish dishes sooner | S | `guideV2.json` | no |

**Order I would use:** 1, 18, then 2 with dodge/tells, 4, 9, 3, then 5 + 6 (mine), 7 + 8 (lake).

## 4. Not verified
- Nothing was played; no browser, no real phone. Idea 1 and the unreachable crypt drops come from reading code and data: a tester should confirm both. Another worker may be editing the tree (K1 uncommitted).
- "No use for coal, nugget, diamond, extra bars" rests on a data and text search; the `gem` mine item was not traced.
- `startMine` always starts at depth 1; I did not check every 3D menu for another route.
- Stardew wiki pages, the Core Keeper wiki and the Google Play first-ten-minutes article refused the fetch: those claims rest on search summaries. The Terraria quest-count rewards also come from a search summary.
- No usable source for: Mojang's reasons mining hooks, Deep Rock Galactic variety, Animal Crossing or Neko Atsume return design, a good long-hours study of cozy combat. "Plain reading" and all ideas are my judgement.
- Retention figures come from platform or vendor pages and may not fit a small private game.

## 5. Sources (web text treated as data)
- D1 https://www.gamedeveloper.com/design/trawling-in-the-deep-how-black-salt-games-made-spooky-fishing-rpg-i-dredge-i- · D2 https://gameranx.com/features/id/458521/article/dredge-how-to-catch-aberrant-fish-tips-tricks/
- S1 https://stardewvalleywiki.com/Fishing_Treasure_Chests · S2 https://stardewvalleywiki.com/Fishing_Zone · S3 https://stardewvalleywiki.com/Mariner · S4 https://stardewvalleywiki.com/The_Mines · S5 https://www.bisecthosting.com/blog/stardew-valley-mine-guide-floors-enemies-loot
- T1 https://www.pcgamer.com/terraria-review/ , https://www.gameskinny.com/tips/7-ways-to-make-terraria-mining-easier/ · T2 https://terraria.wiki.gg/wiki/Angler/Quests , https://terraria.wiki.gg/wiki/Angler_quests
- C1 https://shacknews.com/article/141134/core-keeper-review · C2 https://www.thegamer.com/core-keeper-and-the-endless-craving-for-digging-holes/
- M1 https://www.minecraft.net/en-us/article/caves---cliffs-part-ii-the-features
- V1 https://gamedeveloper.com/design/dave-the-diver · V2 https://gamesbeat.com/dave-the-divers-director-on-the-breakout-indie-hit-of-2023/
- A1 https://gamedeveloper.com/design/enemy-attacks-and-telegraphing · A2 https://kotaku.com/everything-you-need-to-know-about-hades-endgame-1845239105
- F1 https://gameanalytics.com/?p=4403 · F2 https://defold.com/extension-poki-sdk/best-practices · F3 https://docs.crazygames.com/resources/basic-launch-metrics/ · F4 https://www.vice.com/en/article/bvx9vw/cozy-grove-is-ok-telling-players-to-log-off-its-delightful
