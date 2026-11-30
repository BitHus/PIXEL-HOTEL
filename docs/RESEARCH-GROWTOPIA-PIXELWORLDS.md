# RESEARCH: Growtopia and Pixel Worlds, deep pass (researcher, 30 Nov 2026)

Owner, 30 Nov: "study it really good. and add your own things to the roadmap or fixlist". This file is my part (Growtopia, Pixel Worlds); Cubic Castles and Travellers Rest are another researcher's. It builds on docs/RESEARCH-GAMES.md and RESEARCH-DEEP.md (16 Nov) and does not repeat them. PATTERNS ONLY: never their names, art, items or designs. The manager merges ideas into ROADMAP / FIXLIST.

## 0. Method and honesty
- Web search + page fetches, 30 Nov 2026. Both games' Fandom wikis refused automated fetches (HTTP 402), as did web.archive.org; growtopiawiki.com (fan wiki) worked. Pixel Worlds has almost no fetchable primary pages, so its section is thinner.
- Tags: [Sn] / [Pn] = sourced (list below). [M] = from memory / general knowledge, NOT verified this pass. [C] after a source = commercial or fan page, indicative only.
- Sources, Growtopia: S1 [developers' postmortem 2013](https://www.gamedeveloper.com/business/two-guys-made-an-mmo-the-growtopia-postmortem); S2 [wiki World Lock](https://growtopiawiki.com/w/World_Lock); S3 [wiki Vending Machine](https://growtopiawiki.com/w/Vending_Machine); S4 [wiki Grow Pass](https://growtopiawiki.com/w/Grow_Pass); S5 [wiki Gems](https://growtopiawiki.com/w/Gems); S6 [wiki Dirt](https://growtopiawiki.com/w/Dirt); S7 [wiki Seed](https://growtopiawiki.com/w/Seed); S8 [wiki Tree/splicing](https://growtopiawiki.com/w/Tree); S9 [wiki Surgery](https://growtopiawiki.com/w/Surgery); S10 [wiki Fishing](https://growtopiawiki.com/w/Fishing); S11 [wiki Cooking](https://growtopiawiki.com/w/Cooking); S12 [wiki Crazy Jim quests](https://growtopiawiki.com/w/Crazy_Jim); S13 [wiki Achievements](https://growtopiawiki.com/w/Achievements); S14 [official help: tutorial update](https://ubisoft-mobile.helpshift.com/hc/en/26-growtopia/faq/2056-new-tutorial-update); S15 [Ubisoft news 2022](https://news.ubisoft.com/en-us/article/3tCqgdSlsYhmaKvKl4vz3v/growtopia-creativity-abounds-in-ubisofts-mmo); S16 [BlueStacks guide](https://www.bluestacks.com/blog/game-guides/growtopia/gtp-beginners-guide-en.html) [C]; S17 [GamersDecide "why Growtopia is bad"](https://gamersdecide.com/articles/why-growtopia-is-bad) [C, opinion]; S18 [Steam store page](https://store.steampowered.com/app/866020/Growtopia/); S19 [Steam top reviews](https://steamcommunity.com/app/866020/reviews/?browsefilter=toprated&filterLanguage=english); S20 [wiki checkpoint page, search snippet only](https://growtopia.fandom.com/wiki/Gold_Monitor_Checkpoint); S21 small/big/huge/builder's lock tiers, search snippets of [Builder's Lock](https://growtopiawiki.com/w/Builder%27s_Lock) and Fandom.
- Sources, Pixel Worlds: P1 [Steam store page](https://store.steampowered.com/app/636040/Pixel_Worlds/); P2 [official site](https://www.pixelworlds.pw/); P3 [relaunch press release](https://www.gamespress.com/Social-Sandbox-Game-Pixel-Worlds-Returns-as-a-Clean-Reboot) (fetch 403; search summary only); P4 [Pocket Gamer review 2017](https://www.pocketgamer.com/pixel-worlds/review/); P5 [Treyex beginner guide](https://www.treyexgaming.com/pixel-worlds-beginner-guide/) [C]; P6 [Steam gem guide thread 2021](https://steamcommunity.com/app/636040/discussions/0/3191359376168013929); P7 [Vortex activity test](https://vortexgaming.io/en/postdetail/734436) [C]; P8 [PW Tools fan hub](https://pwtools.pro/) [C]; P9 [5mmo guide](https://www.5mmo.com/news/pixel-worlds-beginner-guide-and-tips-to-help-you-walk-through.html) [C, currency seller]; P10 [Steam top reviews](https://steamcommunity.com/app/636040/reviews/?browsefilter=toprated&filterLanguage=english); P11 [Steam farewell thread 2022](https://steamcommunity.com/app/636040/discussions/0/3266807987594590798); P12 [Steam thread on player wager fights](https://steamcommunity.com/app/636040/discussions/0/3195801743628327727); P13 Pixel Station / VIP area (Fandom search snippet only).

## 1. FINDINGS BY TOPIC

### 1.1 First 10 minutes and onboarding
- Growtopia today: a new account gets a world named after the player; ONLY ONE step is forced ("place my first world lock"); every other tutorial step became an on-demand quest. A Guide button in the top-left is always visible, shows active quests, flags ones needing action, and has a hint button usable any time [S14]. Before that rework the tutorial taught moving, punching and inventory but not the wrench (inspect/configure tool), which players found out late [S16 C].
- Start materials: dirt, rock, lava, cave background; sky above, land below; a world is 100 x 60 tiles [S15]. Players start with two tools: fist (punch, harvest) and wrench (inspect, configure, trade, friend) [S16 C].
- First loop is minutes long: dirt takes 3 hits, a half-hit block heals after 8 s idle, drops 0-1 gems; a dirt tree grows in 31 s [S6]. Grow time rises steeply with rarity (formula rarity^3 + 30 x rarity seconds [M]; it matches dirt's 31 s).
- Pixel Worlds: the 2017 tutorial "shows you how to punch blocks, then leaves you" and new players feel lost [P4]; guides say the tutorial is now mandatory, then you make a world by typing a name and place a FREE starter lock at once [P5 C, search]. Quests sit at a hub world (Pixel Station) [P5 C].
- Lesson: minute 1 = punch; minute 1-2 = first seed; minute 2-3 = first tree ripe. Ownership is the one forced step. Everything else is pull, not push.

### 1.2 Core loop and session loop
- Growtopia core: punch -> seeds + gems -> plant -> harvest a multiple of blocks -> splice up the tree tiers ("massing": mass-farm cheap seeds to climb to valuable items) -> sell for locks -> buy/build/show off [S15, search on massing]. Every item, even clothes, grows on a tree [S16 C].
- Session loop [M + S12]: log in, harvest farms planted last session, do the daily quest (deliver two kinds of items, same for everyone, resets at a fixed hour, pays a token) and 3 "life goals" (a task list; finishing one raises an "awesomeness" % that makes later goals harder and better paid; you can give up a goal to reroll; unfinished ones carry over) [S12], replant, trade, visit.
- Long goals: 183 achievements in tiers bronze -> sapphire, incl. "level 10 in every role" [S13]; a 30-task "epic quest" whose reward is SPONSORING YOUR OWN ITEM into the game [S12].
- Pixel Worlds core is the same punch/plant/crossbreed/build loop [P4], plus three "income activities" players pick by mood: the nether (action), mining (balanced), fishing (relaxed) [P7 C]. Levels gate items ("item level requirements", relaunch) [P1].

### 1.3 Moment-to-moment feel
- Growtopia: every punch shows a crack stage; hits needed scale with block hardness (dirt 3, world lock 42 or 32 if regen) and damage heals after idle (8 s dirt, 5 s lock) [S6, S2]. Breaks pop loose drops that you walk over: gems in value colours (1 / 5 / 10 / 50 / 100) [S5], seeds, sometimes the block [M]. Seeds look like what they grow into [S7]. Splicing gives a named success line, a third seed says "too dangerous to mix three" [S7, S8].
- Timing moments: cooking ends with "punch at perfect"; quality tiers 60-80 / 81-95 / 96-100% give different rewards [S11]. Surgery: tool misfire 20% for new surgeons -> 5% at skill 100 [S9]. Fishing: click the splash; moving or clicking at the wrong time loses the bait; a missed splash comes again [S10].
- Pixel Worlds: harvest 1-7 blocks per tree by type [P8 C, P9 C]; crossbreed success changes the tree's look at once [P9 C]; fishing has a timed key-press mini game [P5 C].
- Sound/juice details were not documented online; from memory both games have a short punch thud, a pop on drop, and a chime on pickup [M].

### 1.4 Controls (phone and PC)
- Not documented in any fetchable source. From memory [M]: left/right arrows + jump on the left, tap a tile in reach on the right = punch/place with the selected item; PC = arrows/WASD + mouse; reach about 2-3 tiles; wings/items can add double jump. Our docs/PLAN-CONTROLS-MOBS.md A1 already holds this; nothing new verified.

### 1.5 World ownership, locks and access
- Growtopia locks: small (10 tiles), big (48), huge (200), builder's (200 tiles; owner chooses "build only" or "break only" access) and the world lock (whole world; full control, green name; co-owners kick/ban 1 h/pull; settings: public building, entry level, category, music, timer kick) [S2, S21]. Access must be ACCEPTED by the invited player [S2]. Area locks decay after 180 days of inactivity of owner and all access holders; whole-world locks do not decay but the world resets after 365 days [S21 snippet].
- Anti-scam rules written into the lock: the world key (to sell a world) cannot be taken while others have access, untradeable blocks exist, or drops lie on the floor; locks cannot go in display blocks after a scam [S2].
- Pixel Worlds: area locks + world lock; a starter lock is free; per a fan hub the world lock RUNS OUT (about 30 days, 60 for a bigger one) and must be renewed, else anyone can claim the world; a decay tracker colours the time left [P8 C, unverified for the relaunch]. Worlds 80 x 60 with foreground and background layers [P8 C].

### 1.6 Splicing and farming depth, timers
- Any two "eligible" seeds may splice; some combine with many, some with none; most clothing seeds cannot; recipes sorted in tiers 1-5 / 6-10 / 11-17 [S8]. Example yields: dirt + rock -> grass, up to 16 per tree; dirt + lava -> wood, up to 12; most results up to 4 or 8 [S6]. So a common tree returns MORE blocks than it cost: farms grow (massing).
- Pixel Worlds: recipes in tiers T1-T6, grow times seconds to minutes for low tiers; "farmables" (certain trees) are the money farms; boosters multiply yield 1.5 / 2 / 3x [P8 C]. A Recipe Book shows unlocked items and how to make the next tier once you hold the ingredients [P9 C].
- Growtopia cooking/fishing perks per role level: e.g. catch size +0.5% at level 2 up to +3% at 10 [S10]; dishes give buffs (trees grow 5% faster; extra gems per action for 30 min) [S11, S5].

### 1.7 Collection, clothing, showing off
- Outfits as "sets"; clothes, hair and hand items are grown, traded or bought; wings give buffs, most else cosmetic [S15]. A transmog booth keeps item A's buffs with item B's look (same slot) [S15].
- Show-off blocks: display box / display shelf (4 items) [search snippet]; vending machines show their goods [S3]. Status signals: owner name colour [S2], titles at huge milestones (2,000 / 3,000 surgeries for a title and wings) [S9], achievements [S13], "World of the Day": 10 featured worlds daily plus top-rated by category (adventure, trade, farm, art, roleplay) [S15].
- Pixel Worlds: leaderboards for top worlds, a friend system, creators program [P4, P2].

### 1.8 Social
- Visit any world by name; trade worlds act like malls; player-built games: mazes, puzzles, story adventures, PARKOUR, PvP [S15]. Parkour kit: race start/end flags, checkpoints, a challenge timer; finishing resets checkpoints [S20]. Hospitals run by players since 2024 [S9]. Guilds exist (first guild event 2018) [search].
- Growth was viral through social mechanics only (gifting, visiting, trading): no ad budget [S1].
- Pixel Worlds: social is "the main draw"; annoyances: begging and players punching others into lava [P4]. Clans share XP [search].

### 1.9 Economy
- Growtopia: gems = untradeable soft money (store, broadcasts) [S5]; the world lock (2,000 gems; was 10,000) is the trade money; 100 world locks = 1 bigger lock, reversible [S2]. Real money: gem bundles, a paid season pass ("royal" tier: 5,500 gems daily, faster growing, extra skin colours) [S4], a "piggy bank" that fills from play to 1.5 M gems and is UNLOCKED FOR 2.99 USD [S5]. Lock sinks are weak (megaphones, quality-of-life items) [S17 C].
- Vending machine anti-scam rules: price changes are announced; 15 s "warm-up" after any change; buyer quantity defaults to 0; a confirm screen with item pictures; only the owner sets prices; no locks or untradeables inside; must be emptied to be removed; prices min 1 item per lock [S3].
- Postmortem [S1]: one soft currency = one point of failure; an infinite-gem recycle bug "wrecked the economy within minutes" because players broadcast it; no backup before the patch -> 24 h rollback ("apology weekend"); a login-timing dupe; a security bug let players break protected bedrock, which dropped seeds that multiplied; client-trusted rewards were hacked; drop-trading made scams common until a trade window came; "flag accounts over 100 locks" hoard detection stopped working as honest wealth grew; rules adopted: max 10 USD per purchase, 30 USD per day, cosmetic premium only, no pop-up sales.
- Pixel Worlds: gems + Byte Coins (premium, tradeable, used in the store and the player exchange, added 2018) [P9 C]; exchange tax 1% VIP / 5% others [search, C]; nether crystals sell for Byte Coins; crystals placed in your world and broken drop many gems [P6]; fish sell at a barrel/vendor for gems [P6]. Relaunch 31 Mar 2026 by a new owner after the old studio's servers closed: full progress and economy RESET, per-item pack odds shown, item level requirements, nether difficulty levels [P1, P3]. Reviews: values "dropped", items "duped to oblivion", rich players hoard to move prices, VIP feels needed, "heavily pay to win" [P10].

### 1.10 Events, dailies, quests, roles, achievements
- Growtopia: a holiday every few weeks (anniversary, Valentine, Easter egg hunt, equinox, Halloween, WinterFest ...) [search]; community-total goals (a charity week with a shared points bar and tiers) [search]; the season pass awards points for dailies (40), role quests (20), life goals (20), daily bonuses (10) [S4]. Roles (farmer, builder, chef, surgeon, fisher, star captain [M + S10, S11, S13]) each have levels 1-10 with perks and items.
- Pixel Worlds: daily quests + daily bonus spin [search, C], event tokens from daily/weekly/one-time tasks for limited items [P8 C], weekly fishing tournaments [P1], a VIP-only daily bonus area [P13].
- Complaint: "6 years recycling the same events with little to no changes"; "a few recolors" [P11]; Growtopia seasonal events "barely change except for prizes" [P10/S19].

### 1.11 What players love, hate, and why they quit
- Love: friends made years ago, parkour, roleplay, hangouts, minigames, events, building [S19]; 2,000+ hour players [P10]; 1,000+ hours common [S1].
- Hate (Growtopia Steam: 22% of 1,598 positive [S18]): publisher changes, price manipulation by the rich, real-money trading, dupes crashed the economy, scams and phishing, illegal casinos and gambling, spam bots and hackers, gacha-like grind, absent support, login errors, a decline of the friendly feel [S19]. Third-party tools gave long-range punching and flying; a fix is a server hard limit on punch/drop/take range [S17 C].
- Pixel Worlds (69% of 3,840 positive [P1]): scams with "0 customer support", mods favouring famous players, value collapse, paid offers, tedious luck grind, recycled events, toxicity [P10, P11]. It closed once and relaunched with a reset [P3].
- Why they quit (pattern): the economy they built their status on collapsed or was bought; nothing new in events; the friends left. Building and social memories are what they miss.

### 1.12 Safety and moderation
- Postmortem: explicit player builds were the first incident; a visual "tape mouth" penalty became a prize kids chased; a broadcast tool let anyone gather dozens of strangers, a risk for children [S1]. Private /msg spam floods [S17 C]. A single reviewer alleges predators [S19, unverified]. Casinos and player wager fights ("bet 2 locks, winner gets 3, host keeps 1") persist in both games [S17, P12]. Pixel Worlds relaunched promising "clear community standards", exploit prevention and stronger moderation [P2, P3].

## 2. LESSONS
COPY (the pattern, in our words):
1. The first tree must be ripe within the first 3 minutes, and a common farm must GROW (yield > seeds used). This is the engine of splicing and of "massing" [S6, S15].
2. Force only ownership; every other teaching step is an optional quest with an always-there guide button and a hint on demand [S14].
3. Show-off needs an audience: featured worlds by category, owner name colour, titles at huge milestones, display pieces [S15, S2, S9].
4. Timing mini games with quality tiers (perfect punch, surgery skill) make chores skilful; skill reduces misfire, it never removes the core action [S9, S11].
5. Pick-your-mood income: action / balanced / relaxed activities pay about the same per hour [P7].
6. Anti-scam rules live in the object: announce price changes, warm-up, default quantity 0, confirm with pictures, untradeable flags, no taking a world while others have access [S3, S2].
7. Server hard limits on reach and range; server paths; backups before every patch; a rollback button [S1, S17].
AVOID:
1. A trade money that is also bought with real money -> pay-to-win, RMT, price control by the rich [S5, S19, P10]. (Our section 13 already forbids; keep gold unbuyable for money.)
2. Paid shortcuts disguised as play: a piggy bank filled by play but opened for cash, a paid pass with daily gems [S5, S4]. Never.
3. Drop-trading, trust trades, player-run wagers and casinos [S1, S16, P12, S17]. Our design must make them impossible, not just against the rules.
4. Events that return as recolors [P11]. Every return adds one new thing.
5. Absolute-number hoard alarms; they fail as honest wealth grows [S1]. Use ratios and per-item price trends.
6. A one-time reset as the cure for a broken economy (Pixel Worlds had to wipe everyone) [P3]: keep closed loops from day one (our balance tests).
7. Penalties that look cool become prizes [S1]: our mute/restrict marks must be invisible to others.

## 3. IDEAS FOR POCKETBARREL (original; size S < 1 day, M few days, L week+; needs: solo / server / owner)
| # | What | Why (finding) | Size | Needs | Where it fits |
|---|---|---|---|---|---|
| 1 | GROWING FARMS: for BASIC terrain seeds (dirt, grass, stone, clay, sand ...) the seed ratio is at least 1.1: harvest 3-6 blocks + seed back 60%, punching a realm-grown block gives its seed 1 in 4. Gems from grown/placed blocks stay 0, so no gem loop. Rare+ seeds keep today's scarcity | 1.6 massing; our seeds shrink (see 4.1) | M | owner (balance gate change), solo | PLAN-ONE-WORLD B1 rules |
| 2 | GROW TIME BY TIER inside "common": basic terrain 30-45 s, crafted commons 2 min, then rare 20 min ...; the tutorial plant is a normal rule, not a hack | 1.1 dirt 31 s | S | owner numbers | B1 |
| 3 | GUIDE STONE BUTTON: the 0-100 path forces only steps 1-3 (walk, punch, pick up); the rest are optional quests; a pinned button shows the next 3, a Hint replays the 3D highlight | 1.1 Growtopia rework | S | solo | B3 tutorial |
| 4 | RIPE COUNT: a ripe plant shows how many blocks it will drop (small number tag), the harvest pops them in an arc | 1.3 anticipation | S | solo | B2 |
| 5 | INSPECT (second hand tool, slot 2, never a weapon): tap any block/plant/piece = rank, hits, grow time, known splice partners, who placed it (later online) | 1.1 wrench taught late | S | solo | B2 |
| 6 | SPLICE LEDGER in the Book: unknown results as silhouettes; when you HOLD both halves of an unfound special recipe, its slot glows "you could find this" | 1.6 recipe book | S-M | solo | B3 / Book |
| 7 | KITCHEN BUFFS FOR REALM WORK: some dishes/drinks buff realm play for 10 min (grow +5%, seed chance +, punch faster, bigger catch); ties the tavern into the block loop | 1.6 dish buffs, boosters | M | owner numbers | after B2 |
| 8 | PERFECT STIR at the stove: a timing moment like the pour; quality tiers plain / hearty / feast change tip and buff strength | 1.3 punch at perfect | M | solo | tavern after B4 |
| 9 | TRADE BADGES: the 7 skill branches show as visible trades (Brewer, Cook, Grower, Angler, Miner, Delver, Builder) with a trade level 1-10 = points spent; each level a small cosmetic (apron trim, rod charm) | 1.10 roles; 1.7 status | M | solo | skill tree UI |
| 10 | CRYPT RUNE GATE: each crypt floor has a sealed stair gate and 3 rune keys in the rooms; the HUD shows 0/3; optional crystal caches. Gives direction (FIXLIST 3D-3 #7) | 1.9 nether keys + boxes | M | solo | B5 crypt |
| 11 | GEODES TO BREAK AT HOME: rare crypt/mine drops are geodes you place and punch at home (big hit count, burst of gems and a chance of a rare seed). The fun break happens in your realm, visible to visitors. Counted once in balance | 1.9 crystals broken in world | S-M | solo | B5 |
| 12 | MOOD PARITY GATE: balance.ts asserts tavern, crypt, mine, fishing, farming each pay 70-130% of the mixed-hour gem rate, so players pick by mood | 1.2 pick-your-mood | S | solo | balance tests |
| 13 | ADAPTIVE GOALS: 3 open "pursuits" at a time; finishing one raises your Renown a step and makes the next harder and better paid; reroll free; no daily reset, no expiry (section 13 safe) | 1.2 life goals | M | solo | quests |
| 14 | FISH WEIGHT + TROPHY PLAQUE: every catch rolls a weight; personal records per fish; a wall plaque shows the record catch; rods add a few % size | 1.6 size perks, 200 lb goal | M | solo | lake on realm |
| 15 | SHOWCASE PIECES: a mannequin (shows a saved outfit), a 4-slot curio shelf; visitors tap for rank and "first found on day N" | 1.7 display shelf | S-M | solo now, visits later | after B4 |
| 16 | LEGACY PIECE capstone: after a long goal list (e.g. 30 hard tasks) a player designs a one-off showpiece from templates (shape + palette + a filtered name), shown in their realm and the Book. Online: names reviewed by staff | 1.2 sponsor your own item | M | owner; server for names | late |
| 17 | LOOK-SWAP BENCH (transmog): keep gear A's stats, wear piece B's look, same slot, gems fee | 1.7 transmog | S-M | solo | avatar/clothes |
| 18 | PARKOUR KIT blocks: start banner, finish banner, checkpoint lanterns, a run timer, a best-time sign; finishing clears checkpoints | 1.8 parkour, owner likes parkour | M | owner (needs JUMP; PLAN-CONTROLS says none yet) | after B2 + controls |
| 19 | REALM SHOWCASE BOARD: featured realms/taverns by category (cosy tavern, farm, art, parkour, market), staff-picked first, ratings later | 1.7 world of the day | M | server | after read-only visits |
| 20 | ACCESS LEVELS on the realm: visitor / helper (build only OR break only) / co-owner; the invitee must accept; helpers can never take items out | 1.5 lock access | M | server | with visits |
| 21 | MARKET STALL with built-in anti-scam: gold prices, price change announced to people near, 15 s cool-down after any change, buyer quantity starts at 0, confirm with pictures, untradeable items refused | 1.9 vending rules | M-L | server | after trade window |
| 22 | NO FLOOR GIVING: items dropped in someone else's realm return to the dropper after 30 s; only the trade window moves items between players (kills drop-trade and "trust" scams) | 1.9 drop scams | S | server | with visits |
| 23 | WAGER BLOCKERS: no item or gold can be staked on any game; dice/darts pieces are score-only; the trade window refuses trades inside a realm while a minigame block is running there | 1.12 casinos, wager fights | S | server; safety | with trading |
| 24 | ECONOMY WATCH: daily server snapshot of gold in circulation, median trade price per item, top-1% share; alarms on ratios; per-item trade kill switch; backup before every deploy | 1.9 postmortem | M | server | with server-owned inventory |
| 25 | SERVER REACH LIMITS: punch, place, pick-up and trade range checked on the server; paths re-checked; per-action rate (no hold-repeat faster than its cooldown) | 1.11 hacks | S | server | step 10 |
| 26 | FESTIVALS THAT GROW: a fixed yearly calendar; each return keeps old items obtainable AND adds one new mechanic or recipe (never only recolors) | 1.10 recycled events | rule S, each M | owner | later events |
| 27 | SHARED CASK GOAL (online): all players' brews fill one town cask; tiers unlock a cosmetic for everyone who added at least one | 1.10 community total | M | server | events |
| 28 | PER-ITEM PACK ODDS: the pack card lists the odds of every item, not only the rank | 1.9 relaunch | S | solo | packs UI |
| 29 | QUIET PENALTIES: mutes and restrictions are invisible to others (no badge, no look) | 1.12 tape became a prize | S | server | chat safety |
| 30 | WARM CRACKS: hardness per block kind (soft 2-3, hard 6-8, special 20+), visible crack stages, a heal shimmer when BLOCK_HEAL_MS resets damage | 1.3 hardness + regen | S | solo | B2 feel |

TOP 10 (ranked by fun for this owner x cost):
1. #1 Growing farms (the splice/massing engine; owner loved splicing and breaking).
2. #3 Guide stone button (cheap; avoids the long forced tutorial complaint).
3. #2 Grow time by tier (first tree in 30-45 s).
4. #10 Crypt rune gate (fixes "no direction" with a goal).
5. #7 Kitchen buffs for realm work (one economy: tavern feeds the block game).
6. #30 + #4 Warm cracks and ripe count (feel, small).
7. #9 Trade badges (status from the skill tree we already have).
8. #15 Showcase pieces (showing off now, visits later).
9. #18 Parkour kit (owner likes it; needs a jump decision).
10. #21 + #22 Market stall + no floor giving (the safe trade foundation when the server owns items).

Flagged against CLAUDE.md section 13: #23 is REQUIRED by it (no gambling). #16 user-named items and #19 ratings need moderation before they ship. #26/#27 must never have countdown pressure or pay gates. Rejected outright: paid passes, piggy banks, buying trade money for real money, daily gem gifts for subscribers, wager games.

## 4. PROBLEMS IN OUR CURRENT DESIGN (in the light of these games)
1. SEEDS SHRINK, SO FARMS CANNOT GROW. shared/src/config: punching a block gives its seed 5% (common), a harvest gives 2-4 blocks and the seed back only 30% (SEED_YIELD, SEED_BACK_CHANCE, BLOCK_DROPS). One common seed -> about 0.3 + 3 x 0.05 = 0.45 seeds back. Splicing eats 2 seeds per result. The balance gate "seed ratio under 0.85" makes this the rule. Growtopia's whole loop needs ratio > 1 for commons. Fix: idea #1 (split "seed ratio" from "gem ratio"; keep gems at 0 for grown/placed blocks).
2. PLANT CAPS are tiny (PLANTS_ROOM_CAP farm 80, hotel 16, tavern 8) for a realm game whose fun is big farms and massing. Re-derive per realm area when the realm lands.
3. ALL COMMONS GROW 2 MIN (SEED_GROW_MS): too slow for minute 1-3 and too flat; PLAN-ONE-WORLD needs a tutorial-only 20 s exception. Idea #2.
4. THE 0-100 PATH IS 26 SEQUENTIAL STEPS: risk of the long forced tutorial that Travellers Rest players hated and Growtopia removed. Force only steps 1-3 (idea #3).
5. NO AUDIENCE FOR SHOWING OFF until the server: Growtopia grew only through visiting and gifting [S1]. Read-only realm visits should come early on the server track, before trading.
6. GOLD BOUGHT WITH GEMS (1:50, off now) means every gem farm becomes a trade-money farm: bots will grind. Before GOLD_BUY_ENABLED: server reach/rate limits (#25), economy watch (#24), a per-account daily gold buy cap.
7. GOLD HAS NO USE OF ITS OWN yet (the world lock's lock use is what keeps it valued) [S2]. PLAN-3D-ECONOMY already notes it; candidates: land strips, stall rent, limited pieces. Owner decision.
8. NO JUMP means no parkour, which the owner liked in Growtopia (PLAN-CONTROLS A4 says "no jump for now"). Needs an owner answer before realm building rules freeze heights.
9. CRYPT AND MINE HAVE NO GOAL beyond "find the exit" (FIXLIST 3D-3 #7, #9); Pixel Worlds' keys + boxes + lives give a run shape. Idea #10.
10. PACKS show rank odds only; per-item odds are now the norm even in Pixel Worlds (#28).
11. "coins" vs gems wording (FIXLIST 3D-2 #5) and two counters in runs: Growtopia shows one gem count with value colours. Use gem colours by size for run pickups.

## 5. COULD NOT VERIFY
- Growtopia and Pixel Worlds controls (memory only); exact punch reach; drop chances per break; the grow-time formula (memory, consistent with dirt 31 s).
- Growtopia roles in detail (the wiki page 404/402); guild numbers; current casino rules (no source found); safety staffing and chat filter specifics; Reddit threads (searches returned none).
- Pixel Worlds: the fishing mini game, pets, factions, PvP, VIP benefits, current lock prices and whether lock renewal/decay survived the 2026 relaunch (fan hub only); exchange tax (one commercial source).
- Sound and juice specifics of both games (no written source).
