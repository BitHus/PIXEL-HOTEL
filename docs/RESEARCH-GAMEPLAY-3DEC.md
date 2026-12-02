# RESEARCH GAMEPLAY 3 DEC: what makes the five games sticky, and what PocketBarrel still lacks (researcher, 3 Dec 2026)
Owner 3 Dec: "the style and events of the games are cool too; research style, events and gameplay for the roadmap." This file = GAMEPLAY loops only (style: RESEARCH-SHOTS-3DEC, events: RESEARCH-DEEP-EVENTS-SOCIAL).
Patterns only. Every name, number and art piece below is ORIGINAL or a proposal; nothing is copied. No gambling, no paid chance, no streaks, no expiry (CLAUDE.md 13). Ids GP3-1..GP3-14 are new (the older "GP 5/6/9/12" in COMBO-COVERAGE are a different list).
Read first, not repeated here: COMBO-COVERAGE, RESEARCH-DEEP-* (incl. ROUND 2 DEC), RESEARCH-SHOTS-3DEC, PLAN-WORLD-GAMEPLAY, PLAN-CASTLE-SQUARE, STATUS NOW, ROADMAP NEXT 10.
Sources: web search 3 Dec (snippets only; WebFetch was BLOCKED for gamedeveloper.com, cubiccastles.fandom.com and treyexgaming.com: those hosts are outside the session's allowed network, so nothing below quotes a full page). Evidence marks: [web] = a search snippet, [repo] = already in our research files, [mem] = researcher's memory, unverified.

## 1. WHAT KEEPS EACH GAME STICKY (and what drives players away)
Minute to minute = the 10-second loop feels good. Week to week = there is always a next goal you can name.
| Game | Minute to minute | Week to week | What players quit over |
|---|---|---|---|
| Travellers Rest | Pour, serve, cook: hands-on tasks with a short payoff; crafting and building praised as "intricate" [web] | Reputation, new recipes, bigger tavern, regular patches [web] | Thin patron relationships ("no rep with them to build on"), tavern management the weakest part, bugs per update, loop can wear thin [web, one reviewer each] |
| Growtopia | Punch, pop, plant: every action pops something; splice = "what will this make?" [repo] | Recipe collecting, own world, trading and showing off, events [repo] | Having "nothing to do" without a goal (old guide [web]); scams and chat limits (opinion piece [web]); heavy community-management load for the makers (75% of workload [web]) |
| Pixel Worlds | Mine, fish, fight in short trips, each pays xp and gems; red mark when a reward is ready [web] | Daily and weekly quests, Nether then Mining then Fishing as a ladder; collect everything [web] | Scams: drop games and "trust trades" (both guides warn [web]) |
| Cubic Castles | Hop, build, find: realms full of blocks that DO things; parkour and platforming in player realms [web] | Quests as tutorial, crafting, trading, realms as shops [web] | Gathering grind that turns crafting into a chore; fixed camera; awkward UI [web] |
| Habbo | Rooms with a purpose, emotes, room games [repo] | Trading drove time spent; scarcity of rares; live events [web: GDC10 notes]; badges [repo] | Same furni types and campaigns saturate the market; economy overhauls that destabilised values [web, weak source] |

Four patterns that repeat (these drive every idea below):
1. SHORT LOOP, VISIBLE TICK: every action ends in a pop, a sound or a number within a second.
2. A NAMEABLE NEXT GOAL: a red mark or a tracked item says what to do now. Its absence is the first quit reason ("nothing to do").
3. DISCOVERY THAT IS A PUZZLE, NOT A WIKI: splice, anvil and recipe books reward guessing, then record the answer.
4. GRIND MUST SHRINK WITH MASTERY: the one loud complaint about Cubic crafting. Fix = batch buttons, wider tools, automation that never takes the fun part.

## 2. GAP TABLE (they have / we have / gap / fix)
"We have" is checked against COMBO-COVERAGE and shared/src (ls 3 Dec). Fix ids are GP3-n (section 3) or an existing id.
| Area | They have | We have | Gap | Fix |
|---|---|---|---|---|
| Next goal | Red mark on quests (PW), tracked quest, recipe shelves (GT) | Quests, commissions, guide, Book, ready badge SH10 planned, pin PW11 planned | no single "try next" answer across loops | GP3-1 |
| Batch crafting | Craft max (CC anvil, seen in shot), Growtopia stacks | Stove batch of 4 (+prep bonus), brew one at a time, forge 3 ore:1 bar | no "make max" buttons; one brew per barrel | GP3-2 |
| Discovery | Cubic anvil free-form grid; Growtopia splice | General splice rule + Book; SH7 workbench discovery planned | no feedback ladder on a miss; splice has no clue; no "could try" glow (COMBO 1.2 row 4) | GP3-3, GP3-4 |
| Tool progression | Tool tiers change what a swing does (CC, GT hardness, PW pickaxes) | Steel pickaxe/axe, rod tiers, 3 hit speeds | tools only gate, never change the pattern; grind never shrinks | GP3-5 |
| Juice | Every hit pops, pitch climbs on chains | drops fly, chime, hit bar, ghost; 2.6 voices planned | no chain feedback inside one action run | GP3-6 |
| Farming depth | Row farms, wide harvest, layout as skill (GT) | Free-form soil, grow times by rank, splicing | layout never matters | GP3-7 |
| Mining | Depth + nether keys + vein runs (PW) | Cave floors, ladder hint, lift 3.5 | no mid-run set piece or goal; nothing to chase at depth 5/10 | GP3-8 |
| Fishing | Fishing is social (PW shot), bait, spots | Reel minigame, records, plaque C5, any-water WG | no choice of what you target; kitchen does not feed fishing | GP3-9 |
| Tavern depth | Patrons with relationships (TR gap), pairings, rush | Regulars G4, notables, renown, cravings, night | food and drink never interact; no table-level story | GP3-10 |
| Collection goal | Recipe shelves (GT), badges (HB), everything-book (PW) | Book with rewards, SH11 wall planned | spliced seed has no author line / lineage; no set goals | GP3-11 |
| Loop glue | Each station tells you where the next one is | Guide only in minutes 1-10 | after the guide a finished activity says nothing about where its output goes | GP3-12 |
| Social (solo now) | Visiting, helping, drop parties, gift boxes | townsfolk, visitors, regulars | all social is server-gated; solo has no "help someone" moment | GP3-13 |
| Social (server) | Vending, trade windows, featured realms | trade rules (flag off), EC plan | free-box gifting is the one safe, scam-free social verb missing | GP3-14 |
| Scams | the top quit and fear (GT, PW [web]) | trade handshake planned 5.4, trade pass Q122 | none on the gameplay side; keep gifts one-way and capped | GP3-14 rules |

## 3. IDEAS (GP3-1 .. GP3-14). Size S under a day, M a few days, L a week+. Lanes as PLAN-BUILD-ORDER (L-S = shared + api, L-3D = three/, L-ART). All fixed lists or skill, no chance, no streaks.
BEST FUN PER EFFORT (build these first): GP3-2, GP3-1, GP3-6, GP3-4, GP3-5 (top 5, in that order). Strong second tier: GP3-12, GP3-10, GP3-3.

- GP3-1 "TRY NEXT" CARD. Menu tile + the ready badge SH10 open a card with the 3 nearest unfinished goals taken from different loops (an unfinished commission, the next Book page, a ripe plant, a brew ready, the next tool tier). One tap pins it (PW11) and shows the world marker. Why: answers "nothing to do" (GT quit reason). S-M. L-S pure ranker (book.ts, commissions.ts, quests.ts, farm.ts) + L-3D card. Plugs: PW11, SH10, 3.12. Tavern: it prefers goals that end at the bar.
- GP3-2 MAKE-MAX EVERYWHERE. A "Max" button next to every stepper: stove (up to the batch cap with the prep bonus), brew, forge, workbench, tap Fill (exists), stash. After one batch finishes, "Again" repeats the same inputs in one tap if the bag has them. Why: the Cubic grind complaint; the anvil shot already shows Craft max. S. L-S (cooking.ts, brewing.ts, forge.ts, crafting.ts get a pure maxAffordable) + L-3D buttons. No new faucet: same inputs, same outputs. BEST.
- GP3-3 BENCH NEAR-MISS HINTS (extends SH7). On the 4-slot workbench grid a wrong set says how close it is in words ("two of these belong together", "right things, wrong count"); a right set records in the Book. A hint ladder: the Book shows the silhouette of the result after 3 failed tries of one family, never the recipe. Why: discovery as a puzzle, not a wiki. M. L-S recipes.json + crafting.ts matcher, L-3D grid. Plugs: SH7, Book.
- GP3-4 SPLICE CLUE LADDER + "COULD TRY" GLOW. A pair with no special recipe says its CATEGORY after the first try ("this grows a drink"); the second try of any seed shows its result silhouette in the Book. In the bag, seeds you can pair that were never tried glow once. Costs no seed. Why: Growtopia's what-will-it-make feeling, without a wiki. S-M. L-S spliceRule.ts already gives the category (pure hash), Book flag. Plugs: SG1 rule, COMBO 1.2 row 4. BEST.
- GP3-5 TOOL SWEEPS. Forge tiers change the pattern: a copper pick breaks 1 block; iron = 1 plus the cell behind it in the swing direction; steel = a 3 wide row. Axe fells small trees faster; a "wide hoe" harvests a row of ripe plants (hold, drag). Same yield per block, so no faucet; only less tapping. Why: grind shrinks with mastery; matches the existing hold-to-repeat. S-M. L-S (blockTap.ts + woodcut.ts + farm.ts target lists), balance gate in balanceFaucets (rate unchanged). Plugs: forge.json, hold.ts.
- GP3-6 CHAIN PITCH. Hits, perfect pours and harvests inside 2.5 s of each other raise the sound pitch a step (max 5) and the pop gets a small ring; it resets on pause. No reward, no counter on screen. Why: minute-to-minute feel at near zero cost. S. L-3D audio + fx only; reads the same events. Plugs: 2.6 material voices, moneyChips. BEST for cost.
- GP3-7 COMPANION ROWS (farm layout). A crop beside a fixed partner grows 20% faster, shown as a thin line between the plants; pairs are data (fixed list, 8 pairs, e.g. a herb beside its dish crop). No penalty for bad layouts. Why: Growtopia farms are a layout game; ours is only a timer. M. L-S grow time reads neighbours (farm.ts, balanceRealm gate), L-3D lines. Plugs: SEED_GROW_MS, SG4b.
- GP3-8 CAVE GUARDIAN + LODE VEINS. Every 5th mine depth a guardian stands on the ladder (fixed pattern, 3 phases, fixed reward: a decor piece or a tool charm, once); ore comes in visible lode veins of 5-8 connected nodes (seeded, so the count is fixed). Why: the mine lacks a week-scale target and a "find the glint" moment. M. L-S dungeon/ (caveGen.ts, one enemy kind from enemies data), L-3D glow. Plugs: PLAN-MINE-CAVES, 3.5 lift, PW nether-key pattern. Gate: ore/h stays within the +-15% caveSim band.
- GP3-9 BAIT FROM THE KITCHEN. A dish you cooked can be used as bait to AIM a species family (river, pond, deep) instead of hoping; the bait is used up. Only the family is chosen; size and the reel stay skill. Why: ties kitchen output to fishing and fish back to the menu. M. L-S fish.json family tags + fishing.ts bait arg, L-3D picker on the cast. Plugs: WG fishing any water, 3.9/3.10. Check: a gate that bait cost < the fish dish value.
- GP3-10 PAIRINGS. A named drink + dish pair served at one table within one visit toasts and adds a small renown (+3, display only like the house bonus cap): a fixed list of 24 pairs, discovered pairs listed on the chalkboard like cravings. Why: the menu gets a second axis beyond variety; the tavern gets a table-level story (TR "no engagement with patrons"). S-M. L-S houseBonus.ts + renown.ts + data pairings.json; L-3D toast. Plugs: cravings, menuEdit. Cap inside the house bonus max.
- GP3-11 SPLICE LINEAGE AND "FIRST FOUND" LINE. Every spliced seed keeps "grown from A + B" in its card; the Book entry records the date you first made it. Online later: the first finder of a recipe per world server is credited on the entry (display only, no payout). Why: Growtopia pride and collection goals; fits SH11 wall. S solo, M with the server. L-S (Book entry field, no save bump if kept in the Book counters; else a small bump) + item card. Plugs: SH11, PW14.
- GP3-12 LOOP ARROWS. When a loop ends, one line says where the output goes ("3 ore: the forge", "ripe cabbage: the stove", "12 mugs: the taps"), with the target glowing once on the minimap or compass; shows only while the bag holds the unspent output. Why: the guide ends at minute 10; after that nobody connects the five areas. S. L-S small table (item -> station), L-3D toast. Plugs: guideV2 data, GP3-1. BEST second tier.
- GP3-13 ERRAND BOX (solo helping). A townsfolk sits near the square gate with a "can you spare" list of 1-2 plain items; give them and they leave a thank-you note, a small decor gift once, and become a regular-lite (appears in the tavern on the day after). Why: the only social verb a solo game can have, and the first step of the later gift box. S-M. L-S regulars.ts + visitors.ts hook, data. Plugs: PLAN-CASTLE-SQUARE, G4. No gems paid, so no faucet.
- GP3-14 FREE BOX (server, later). A box on your road where you leave up to 3 stacks; visitors may take ONE stack each per day; you see who took it. Tradeable items only, bound items excluded (PW15), no gems, a trade-pass account only (Q122). Why: Growtopia/PW drop parties and Habbo gifts without the scam shape (no "drop it to me", no trust trade [web: both PW guides warn]). L (server, after 5.1/5.4). Plugs: EC9, trade.ts rules. Never a way to move gems.

## 4. RULES AND CHECKS
- No idea adds a gem or gold faucet. GP3-5, GP3-7, GP3-8 touch rates: each needs a gate in balanceFaucets/balanceRealm before the 3D work starts (EC3 rule). GP3-10 stays inside the house-bonus cap; GP3-13 and GP3-14 pay nothing.
- No idea needs a roll for money or a paid chance. GP3-4 and GP3-9 use the existing pure hash or a fixed pick; GP3-8's reward is fixed.
- HUD: nothing new on screen (memory hud-owner-rules-hard). GP3-1 lives in the Menu, GP3-12 is a toast, GP3-6 is sound.
- Phone: all of it is tap or hold; no new gesture.
- Server items (GP3-14) wait for 5.1 / 5.4; GP3-11's online part waits too.

## 5. OWNER QUESTIONS (max 3, advice first)
1. GP3-5 tool sweeps: should iron and steel break MORE per swing (recommended yes, same yield per block)? It changes how mining and woodcutting feel.
2. GP3-8 mine guardian: ok to add the first boss to the mine (recommended yes, once per 5 depths, fixed reward)?
3. GP3-13 errand box: ok to give a townsperson a "can you spare" list (recommended yes, no payout, decor only)?

## 6. SOURCES (web search 3 Dec; snippets only)
- Growtopia: [Two guys made an MMO: the Growtopia postmortem](https://www.gamedeveloper.com/business/two-guys-made-an-mmo-the-growtopia-postmortem) (search snippet; page fetch blocked); [10 Reasons Why Growtopia Is Bad](https://gamersdecide.com/articles/why-growtopia-is-bad) (opinion); [GameSkinny guide](https://gameskinny.com/?p=17511).
- Pixel Worlds: [Beginner guide](https://www.treyexgaming.com/pixel-worlds-beginner-guide/) (snippet), [Fishing guide](https://grindnstrat.com/?p=5751).
- Cubic Castles: [Steam page](https://store.steampowered.com/app/317470/Cubic_Castles), [MMOHuts review](https://mmohuts.com/review/cubic-castles), [MMOs.com review](https://mmos.com/review/cubic-castles).
- Travellers Rest: [StackUp early access review](https://stackup.org/post/early-access-review-travellers-rest), [GOG reviews](https://www.gog.com/en/game/travellers_rest?page=3).
- Habbo: [GDC10 notes: the evolution of Habbo's virtual economy](https://medium.com/ada-chen-rekhi/gdc10-notes-the-evolution-of-habbo-hotels-virtual-economy-2f2490ec83f8), [Habbo player to player trading](https://help.habbo.com/hc/en-us/articles/4408726781842-Player-to-player-trading-in-Habbo).
- General: [Why players quit games they enjoy](https://jwittsf.design.blog/2020/04/26/why-do-players-quit-the-games-they-enjoy), [Players quit bad experiences](https://sia.hackernoon.com/players-are-not-quitting-games-theyre-quitting-bad-experiences).
Web evidence was thin for Growtopia and Cubic Castles specifics; recipe tables and exact numbers were not verified. Re-check when the fandom wiki hosts are allowed.
