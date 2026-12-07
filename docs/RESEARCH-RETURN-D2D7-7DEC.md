# RESEARCH: what brings a player back on day 2 to day 7 (researcher, 7 Dec 2026)

Question: what is NEW for a player on day 2..7, and what is thin, above all in the crypt, the mine and the own land (owner: "the worlds are boring"; he judges by vibes and fun). Docs only. Read first: ROADMAP (LW, WA, WAVE 3, NW, SO1), NEWS top, RESEARCH-DEPTH, RESEARCH-PW-NETHERWORLD, RESEARCH-WORLD-ACTIVITIES-4DEC, RESEARCH-DEEP-PIXEL-WORLDS. Existing ids are CITED, not repeated. [F] = fact from a source or the code, [I] = inference.

## 1. What the code really does today (default flags, no URL switches)
- [F] EVERY lively-land system is OFF: `REALM_LIFE_ENABLED`, `DAILY_FINDS_ENABLED`, `LAND_JOBS_ENABLED`, `AREA_SOUND_ENABLED`, `SKY_CLOCK_ENABLED` = false (shared/src/config/realmLife.ts); also `SURVEYOR_ENABLED`, `TROPHIES_ENABLED`, `WATERING/QUALITY/GIANT/FARM_ORDER_ENABLED`, `DODGE_ENEMIES_ENABLED`, `CARNIVAL_ENABLED` = false. Only `?life=1` shows LW1-LW13 / WA2-WA4. A real player's land on day 2 = day 1 plus regrown trees and forage.
- [F] Day-keyed rules that ARE on: 3 dailies from 16 (quests.json, dailyGemsMax 25; land jobs filtered out), claw 3 free a day, commissions from renown rank 1 (3 a day), weekly cravings (Monday UTC), away card, notable visitor from rank 4 (3,500 renown), Midwinter 15 Dec - 5 Jan. All of them live in the TAVERN.
- [F] CRYPT: round 2 (3 floors, slime / skeleton / bat / twin ooze, mimic 1 in 8, Bone King on floor 3; config/dungeon.ts). Seed = random per run (client/src/api/dungeonApi.ts:50). ONE theme (Crypt v1). Nothing persists per crypt except xp and loot: no deepest floor, no first-defeat, no daily anything. 7 more monsters are models only (3.2b).
- [F] M-2 cause (client/src/three/crypt): only SEEN blocks are drawn (cryptMap3d.ts header), the scene background is `#07060c` (crypt3d.ts:58), and there is no ground under or around the 40 x 40 map, so everything the light has not touched, and everything past the map edge, is pure black. The dodge button has only a tooltip + aria label (fightButtons3d.ts:55), no visible word.
- [F] MINE: cave floors on, opens at player level 3, lift 1 / 4 / 7 (SAVE 53), lode veins from depth 2, a guardian at depth 5 and 10 (once each). Seed random per visit (dungeonApi.ts:104). Nothing changes by day.

## 2. How the five do return (patterns only)
- [F] Travellers Rest mines: every floor is REGENERATED DAILY with a new layout, boxes, barrels, ores and sometimes a PUZZLE whose solution gives a reward chest; deeper floors open by DONATING ore + coal to an NPC (5/5/5 iron/copper/coal for floor 2 up to 20 cobalt + 25 iron + 30 granite + 25 coal for floor 6); cobalt tools open blocked parts. [s: travellersrest.wiki.gg/wiki/Mine]
- [F] Growtopia daily quest (Crazy Jim): ONE quest, the SAME for every player, resets at 00:00 game time, asks two item kinds, pays a Growtoken. A Daily Challenge event runs 2 h every 25 h (so it drifts through the clock). World Of The Day spotlights one player world. [s: growtopia.fandom.com/wiki/Crazy_Jim, /wiki/Growtoken (search snippets; fandom 402); growtopiawiki.com/wiki/Daily_Challenge (events data only)]
- [F] Pixel Worlds: 3 daily quests every 4 h, hold max 3; weekly fishing cup Fri-Sun; Netherworld = bag at risk, exit banks it, difficulty scrolls. [s: RESEARCH-DEEP-PIXEL-WORLDS R6, RESEARCH-PW-NETHERWORLD]
- [F] Cubic Castles Theme Week judged by visitor stars; Habbo staff-picks board. [s: RESEARCH-DEEP-CUBIC-CASTLES, -HABBO]
- [I] The common thread: a place is worth a return when (a) it LOOKS different today, (b) one certain thing waits there today, (c) a long ladder shows the next rung, (d) everyone has the same "today" to talk about. Our tavern has (b)-(d); crypt, mine and land have none of the four.
- Not verified: Pixel Worlds mine daily rules (old guides only), Cubic Castles realms (fandom 402, no other source). PW mining is "the calm middle" per our own earlier study.

## 3. Day by day: what is new TODAY (current default build) [F from code, day pacing [I]]
| Day | Tavern | Own land | Crypt | Mine |
|---|---|---|---|---|
| 1 | everything: guide, first pour, menu, square, rank 1 (15 guests) opens commissions | first visit, tree / forage / build | new to them: 3 floors, 4 monsters, Bone King | locked (level 3) |
| 2 | 3 new dailies, 3 claw tries, 3 commissions, away card | regrown trees + forage; nothing else moves or appears | a new random layout, same 4 monsters, same theme | probably opens (level 3): depth 1, the first new place since day 1 |
| 3 | same set; rank 2 (600) = craved sales +15% | same | same; Bone King likely beaten = the crypt's last "first" | lode veins from depth 2 |
| 4 | same set | same | nothing new | guardian at depth 5 (once), lift 4 |
| 5 | same set; maybe rank 4 = first notable visitor | same | nothing new | depth 6-7, lift 7 |
| 6 | same set | same | nothing new | nothing new |
| 7 | weekly cravings turn over (on a Monday, not day 7) | same | nothing new | depth 10 guardian if pushed |
Calendar-bound, not day-bound: Quill letters, Midwinter (15 Dec).

## 4. Biggest holes
1. The land is the same place every day because its whole life layer is switched off (SO1 never ran). This alone explains much of "boring" for a real player. [F]
2. The crypt has NO "today" and NO ladder after the Bone King: from about day 3 a run is the same 4 monsters in the same dark theme. [F + I]
3. The crypt LOOKS empty: black void around the lit rooms (M-2), one palette on all 3 floors. Vibes fail before rules do. [F]
4. The mine has a ladder (lift, guardians) but no "today" and no surprise room; after depth 10 it repeats. [F]
5. Nothing in the tavern points OUTWARD to today's crypt / mine / land: all day-keyed hooks sit at the bar. [F]

## 5. Proposals, ranked by fun per effort (max 12; no gambling, no money, no streaks, nothing lost by missing a day)
New ids RT1-RT7; the rest are existing rows to pull forward.
| # | What | Why (fun) | Size | Files | Owner? |
|---|---|---|---|---|---|
| 1 | SO1 SWITCH-ON (existing): tester pass + flip the 5 life flags, then Surveyor + trophies | the built land life (finds, critters, sky, jobs, sound) is invisible to every real player | S | shared/src/config/realmLife.ts, surveyor.ts, trophies.ts | his look (LW-Q1 already YES) |
| 2 | RT1 CRYPT FLOOR, NOT VOID (M-2): a stone + rubble ground skirt under and around the map that fades into a cool blue-grey fog (not black); neighbours of seen floor drawn as dim wall silhouettes ("you can feel the room"); a visible "Roll" word under the dodge button | the crypt stops reading as broken; the first impression of the run | S | client/src/three/crypt/crypt3d.ts (FOG_COLOR, ground plane), cryptMap3d.ts, fightButtons3d.ts + .css | look sign-off only |
| 3 | RT2 TODAY'S CRYPT: besides the random run, one DAILY run per UTC day: same seed for everyone (Growtopia daily = same for all), ONE twist from a short shown list (dark floor + more torches, bat roost, mimic hall, awake king on floor 2, gilded chests = one extra roll, never a gold multiplier), first clear of the day = one CRYPT SHARD toward a fixed crypt decor ladder; missing a day loses nothing | a reason to enter the crypt today; something to compare once online | M | new shared/src/dungeon/dailyRun.ts + data dailyTwists.json + test, run.ts startRun option, dungeonApi.ts, crypt entry card | twist list + shard ladder; fold 3.32 CHALLENGE HOUR into it (rec: YES) |
| 4 | RT3 TODAY'S SEAM in the mine: per UTC day one reached depth carries a rich seam (a lode of the rarer ore or a geode node with a certain gem), named on the lift panel ("Today: a silver seam at depth 4") | the lift gets a destination; the TR "regenerated daily" feel at near-zero cost | S-M | caveGen.ts (seeded by day + depth), config/mine.ts, mineLift3d.ts; inside the caveSim ore gate | no (balance gate) |
| 5 | RT4 CRYPT FLOOR MOODS: floor 1 crypt, floor 2 flooded ossuary (puddles, green-blue light), floor 3 bone hall (red braziers, banners) as DATA: fog colour, torch colour, prop set per floor | going deeper LOOKS deeper; vibes per run | S-M | shared/data themes json (per-floor field), crypt3d.ts, cryptModels.ts | no |
| 6 | 3.19 NW1 COUNTED CACHES + RUNE GATE (existing) | one countable goal per floor; safe cache items | M | per NW1 | NW-Q1 answered YES |
| 7 | 3.2b WIRE TWO MONSTERS (existing): Wickling + Gloom Bat first (models exist) | day-3 crypt meets something new | M | per 3.2b | no |
| 8 | RT5 MINE PUZZLE POCKET (refines 3.8): from depth 2, sometimes one pocket holds a simple puzzle (light 3 braziers in the shown order, or pull the lever under the dripping stone); solved = a sure chest (materials + a mine decor piece from a fixed list) | TR's best mine idea: a surprise room that rewards thinking, not luck | M | caveGen.ts, mineStep.ts, data mineCaves.json, mine3d | no |
| 9 | 3.3 KEEPSAKES / FIRST-DEFEAT TROPHIES (existing, DP14) + a "Crypt page" in the Book: deepest floor, kinds beaten, shards | a week-long ladder you can see | S-M | per 3.3 | Q42 YES |
| 10 | RT6 TODAY LINES: the away card and the trip line add "Today's crypt: bat roost", "Today's seam: depth 4", "3 finds on your land" | turns day-keyed content into a one-glance plan for the session | S | shared/src/awaySummary.ts, tripLine.ts | no |
| 11 | RT7 RUMOURS AT THE BAR: a regular (REGULARS on) sometimes says one line about today's twist / seam / find ("Miners swear there's silver at depth 4 today") | the tavern points outward; talk feels alive | S | npcLines.json, a pure rumourLine(today) helper | no |
| 12 | LW11 WILD NODES + LW12 SECRET SPOTS with the WA11 density gate (existing) | the land needs more things to do per walk, then the gate proves it | M | per rows | no |

Order: 1 and 2 first (no design risk, biggest vibe change), then 3 + 10 + 11 as one "today" slice, then 4, 5, 7, 6, 8, 9, 12.
Rules kept: crypt shards and seams are items or decor only, never gems or gold; same "today" for everyone; nothing expires; no streak counter.

## 6. Owner questions (recommended answer first)
- RT-Q1 Today's Crypt (RT2) with one shown twist and a crypt shard ladder toward fixed decor; replaces the 2 h Challenge Hour window (3.32 / Q118). YES.
- RT-Q2 Same daily seed for every player (talk and compare later online). YES.
- RT-Q3 Floor moods (RT4): floor 2 flooded, floor 3 bone hall. YES, look first on a phone.
- RT-Q4 SO1: flip the land life flags after one tester pass + his 10 minutes on the land. YES (LW-Q1 already said so; it only waits for the look).

## 7. Sources
- https://travellersrest.wiki.gg/wiki/Mine (read)
- https://growtopia.fandom.com/wiki/Crazy_Jim, https://growtopia.fandom.com/wiki/Growtoken (search snippets; the page fetch was refused, 402)
- https://growtopiawiki.com/wiki/Daily_Challenge (events data only)
- Earlier studies in this repo for Pixel Worlds, Cubic Castles, Habbo (cited above).
