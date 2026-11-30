# RESEARCH: Travellers Rest + Cubic Castles, deep pass (30 Nov 2026)

For the owner's request (30 Nov): "study it really good, and add your own things to the roadmap or fixlist".
Builds on docs/RESEARCH-GAMES.md, RESEARCH-DEEP.md (16 Nov) and RESEARCH-CUBIC-CASTLES.md (30 Nov); it does not repeat them.
PATTERNS ONLY. No names, art, numbers or designs are copied; every idea at the end is our own design. CLAUDE.md section 13 holds.

## 0. Sources and honesty
Marks: [S:key] = read on the page below this session; [M] = my memory or a single weak snippet, NOT verified; check before building on it.
- [S:wRep] https://travellersrest.wiki.gg/wiki/Reputation (fan wiki, live; best single source for numbers)
- [S:wEnc] https://travellersrest.wiki.gg/wiki/Encyclopedia  - [S:wCom] https://travellersrest.wiki.gg/wiki/Comfort
- [S:wStaff] https://travellersrest.wiki.gg/wiki/Staff  - [S:wRent] https://travellersrest.wiki.gg/wiki/Rentals
- [S:wBrew] https://travellersrest.wiki.gg/wiki/Brewing  - [S:wCook] https://travellersrest.wiki.gg/wiki/Cooking
- [S:wTrend] https://travellersrest.wiki.gg/wiki/Trends  - [S:wOrd] https://travellersrest.wiki.gg/wiki/Orders
- [S:wVip] https://travellersrest.wiki.gg/wiki/Very_Important_Guest  - [S:wSkill] https://travellersrest.wiki.gg/wiki/Skill_Trees
- [S:wTemp] https://travellersrest.wiki.gg/wiki/Temperature  - [S:wClean] https://travellersrest.wiki.gg/wiki/Cleanliness
- [S:wTime] https://travellersrest.wiki.gg/wiki/Time  - [S:wSeas] https://travellersrest.wiki.gg/wiki/Seasons  - [S:wIng] https://travellersrest.wiki.gg/wiki/Ingredients
- [S:steam] https://store.steampowered.com/app/1139980/Travellers_Rest/ (88% of 8,535; recent 90% of 221; still Early Access in Nov 2026)
- [S:neg] https://steamcommunity.com/app/1139980/negativereviews/?browsefilter=toprated (only the 10 visible "not recommended" reviews)
- [S:vapor] https://vaporlens.app/app/1139980/travellers_rest (review aggregator, updated 2026-05-09)
- [S:tips] https://superstarreviews.tech/travellers-rest-tips/ (commercial tips blog, quality C) - [S:start] https://gameplay.tips/guides/8015-travellers-rest.html (C)
- [S:eva] https://evagamestation.com/2026/09/15/is-travellers-rest-good/ (2026 review, B-) - [S:pts] https://playingthisweek.substack.com/p/playing-this-week-travellers-rest (via search snippet)
- [S:ccNews] https://store.steampowered.com/oldnews/?appids=317470&appgroupname=Cubic+Castles&feed=steam_community_announcements (official posts 2026)
- [S:ccForum] https://cubiccastles.community.forum/threads/74/ (players, Nov 2025: why it struggles)
- [S:ccSnip] search snippets of wiki.cubiccastles.com (Perks, Crafting, Farming Guide, Recube Bin, News), cubiccastles.fandom.com (Shop Realms, Pets, Vehicles), forums2.cubiccastles.com (farm threads, "why people are quitting"). The pages themselves REFUSED (official wiki and forum: connection refused; fandom: HTTP 402; Steam guides: 429). Facts from snippets are marked [S:ccSnip], quality C.
Fetch failures: TR wiki pages Decoration Mode, Customer Satisfaction, Tavern Statistics are stubs; no TR Reddit thread surfaced; no Cubic Castles quest list found.

## 1. TRAVELLERS REST (Isolated Games, Early Access since Jul 2020, still EA Nov 2026 [S:steam])

### 1.1 First hours and onboarding
- An orc ex-adventurer guide; build mode (pick up/place a table), move a keg onto a tap, press O to open, click guests to serve, Z shows stains, mop them (and mop out unruly guests) [S:start].
- The tutorial gives almost everything; you cannot leave the tavern until the tutorial quests give you the axe; it cannot be switched off or replayed without restarting; the dialog box re-pops (bug) [S:start]. Reviews: slow start (22 mentions), "tutorials skip sections when you click ok" [S:vapor][S:neg].
- Lesson: the tavern is open within minutes (guests come at once), the open world comes AFTER. They gate leaving, we must not gate anything that long.

### 1.2 The day loop (in-game clock: 1 real s = 1 game min; a day 06:00-03:00 = 21 real min [S:wTime])
- Morning: gather free daily wood, start brews; evening: light the fireplace at 19:00; night: put drinks in cellar barrels to age; sleep = the only save and the day advance [S:tips][S:wTime].
- Lights come on at 19:00, cold starts at 20:00; the clock PAUSES while you use almost any object (not while serving guests) [S:wTime].
- Open sign (key O), "Last Call" before closing: closing WITHOUT last call removes all positive reputation multipliers [S:wRep]. Sleeping with guests inside "leads to bad reviews" [S:steamDiscussion via search, M].
- Lesson: a nightly service has a shape (open, rush, last call, close, a result). Ours is a constant trickle with no shape.

### 1.3 Guests, satisfaction, reputation (the core formula) [S:wRep]
- Every leaving customer pays reputation: base 30 + 0.4 per COMFORT point + 4 per UNIQUE food on the menu and unique beer on taps/kegs (counted at the first order) + small gains from orders; a VIP doubles everything while present.
- Penalties (time-weighted): dirty / filthy / disgusting tables, too hot or cold, DARKNESS after 19:00, time near a ROWDY guest, serving gruel (empty menu = guests get gruel [S:wEnc]), closing without last call.
- A rolling satisfaction bar raises occupancy and prices, more so at higher reputation [S:wEnc via Customer Satisfaction stub].
- Guests need a table with seating to come in; with no drinks they order water [S:wEnc]. Max occupancy grows with reputation: 10 at level 0 to 38 at level 50 [S:wRep].
- Reputation levels to 55; unlocks: 4 orders board, 5 distillery, 6 staff, 7 construction mode + reception desk + rentals, 8 trends, 9 VIP, 10 cheesery, 12 cocktail table; plus dining/crafting tile allowances growing every level [S:wRep]. (Other sources say rentals 8, cellar 10 [S:tips]: versions differ.)
- One skill point per reputation level; trees Management (22), Crafting (24), Resources (20); Social and Magic planned [S:wSkill]. Perks are % tweaks: serve 10/15% faster, +5/10% price, +35% output, cheaper staff, +15% room income, 2% chance of a double payment [S:wSkill].

### 1.4 Comfort, decor, zones
- Comfort is ONE tavern number from decor in public rooms (tap room, guest rooms), shown in decoration mode; each extra copy of the same type gives HALF the previous (diminishing returns, rounded down) [S:wCom].
- Light is a separate need: tables need light; candles burn out after 3 days, candle holders replace them automatically [S:wEnc].
- Temperature: 5 levels; the fireplace adds 2 levels; lit by day = too hot; fuel kindling 1 / firewood 5 / coal 20, no mixing; over 20 min in a bad state costs reputation, recovery takes ~1.5 h [S:wTemp].
- Zones: dining tiles and crafting tiles are separate allowances that grow with reputation (65 to 169 dining, 80 to 198 crafting) [S:wRep]; stations must sit in the crafting zone and pull ingredients from a chest there [S:wCook]. A Tavern Vision overlay shows dirty tables [S:wClean].
- Lesson: decor matters but is SPATIALLY blind (one global number). Room needs (light, warmth) are where the room's layout becomes a puzzle.

### 1.5 Cleaning and rowdy guests
- Tables dirty with use, wiped by holding E (a progress bar); floor stains need the mop; an enchanted broom auto-cleans a room [S:wClean].
- Rowdy guest: an angry icon; talk to calm, else they stand and cause a disturbance; mop them out; a bouncer handles it [S:wEnc][S:wStaff].
- Complaint: "my 8 brooms could no longer handle keeping the floor clean" in a 50+ guest tavern [S:neg]. Cleaning scales badly; nobody praises it.

### 1.6 Brewing, ageing, ingredient chains
- Chains: malting machine -> fermentation tank (3 h-4.5 h game time, fuel 5-10) or brewing barrel (40 min) -> AGE in the cellar -> taps (carbonated only: lager, ale, cider) or kegs (any drink, also water) [S:wBrew].
- Ingredient CHOICE names the drink: malt type sets the base, yeast sets the family (lager vs ale), hops add flavour, an extra (chocolate, vanilla, milk) makes a named variant ("Chocolate lager counts as dessert") [S:wBrew].
- Ageing: unaged cannot be served; normal (1 day) -> young +10% -> reserve +20% -> grand reserve +30% (2 days), 5 days in all [S:wBrew]. Ours (fresh/aged/vintage/reserve, casks.ts) is the same idea and already deeper in value.
- Cooking: stations (oven, prep table, press, grinder, preserves, cheesery) with basic/advanced tiers; MODIFIER slots accept any of a group ("any fish") and the chosen ingredient shows as a small icon on the dish; some orders ask a specific modifier; quality 1-3 gems, 2 = +15% [S:wCook]. Intermediate crafted ingredients (flour, dough, oil, jam) [S:wIng].
- Recipes unlock at an altar with recipe fragments from levelling [S:wCook][S:tips]. One negative review says food/drink customisation was REMOVED ("they destroyed the thing that made me love this game") [S:neg]; I found no patch note confirming it [M].

### 1.7 Trends, orders, VIP, rentals
- Trends: weekly, 18 trending items (drinks, food, ingredients), visible on the calendar two weeks AHEAD; up to +20% price, stacking with ageing and with trending ingredients inside recipes [S:wTrend].
- Orders board: 3 orders a day, an item plus sometimes a required modifier ("ale with honey"); reward XP and, for drinks, a keg's price; shift-click fills all; stations show an icon when an order wants their product [S:wOrd]. No expiry documented.
- VIP from reputation 9: announced a day ahead, a star over the head, a red mark on the calendar, doubles reputation gains while present; can swing reputation either way [S:wVip].
- Rentals: rooms of 6+ tiles behind a guest-room door; must have bed, table, chair, light (a fireplace counts and gives comfort 10); guests wait at the reception desk 2 game hours, make an offer that drops if size/clean/comfort fall short; a HAGGLE mini-game (3 attempts at a target; 2 hits = better price, 1 or less = worse); stays 1-2 days; room service requests; the room must be cleaned before the next guest; ~5 days to pay a room back [S:wRent].

### 1.8 Staff and automation [S:wStaff]
- From reputation 6, a notice board shows 5 candidates per role, refreshed twice a week; one of each role: bartender, waiter, bouncer, housekeeper.
- Each candidate has 1-3 good perks and ALWAYS one bad perk; points can raise perks (higher wage) or lower them (cheaper). Wages hourly while open; unpaid staff do not show up; tasks can be toggled off to cut wages; staff take random breaks; pathing bugs in cluttered layouts.
- Players want staff for GATHERING too ("introduce a hiring system for resource gathering") [S:neg].

### 1.9 Seasons and events
- 4 seasons of 28 days; seasons change crops, foraging, fishing; winter crops are worth 2x [S:wSeas]. A Halloween-only cauldron drink [S:wBrew]; holiday decor events [RESEARCH-DEEP]. 2025-26 updates: magic (mine resources become arcane food and drink), side quests [S:eva].

### 1.10 What players say (2026)
- Praise: variety of dishes/drinks/activities (39), tavern management (30), fun loop (29), art (21) [S:vapor]; systems connect, no stamina or health in gathering, monsters do not attack in mines [S:eva].
- Complaints: slow progression (22), repetitive gathering (21), incomplete story (20), bugs (15), little content (15) [S:vapor]. Of 10 visible negative reviews: grind / "chore simulator" 6, "identity crisis" (drifted from tavern to farming, mining, magic) 7, late game balanced "around day 200" 4, staff wanted for gathering 3, UI 2, "customers are robots" 1 [S:neg]. "Less about running a tavern, just another resource grinder" [S:pts via search].

## 2. CUBIC CASTLES, beyond the first research (see RESEARCH-CUBIC-CASTLES.md for camera, realms, basics)

### 2.1 State in 2026
- New owner Raptisoft Nova (branding update 14 Aug 2026) [S:ccNews]. No big Thanksgiving/Christmas event this year; the team focuses on a client overhaul (Android crashes, settings), NPC features, overworld changes; "Best Builds of 2026" contest instead [S:ccNews].
- Nov 2026 server update fixed a DUPLICATION exploit and a fishing bug [S:ccNews].

### 2.2 Monetisation and fairness (official, Nov 2026) [S:ccNews]
- Double-cubit sales STOPPED. The developers' own reasons: unfair to newer players, creates fear of missing out, and lets bad actors resell cubits for real money (against the terms).
- Pack value gap between cheapest and dearest cut from 10x to 3-5x; small regular +10-20% sales instead of two big ones.
- Seasonal BUILDERS PACKS return every season, because "blocks should be used in builds rather than hoarded"; players may request missing blocks for future seasons.
- Lesson: even the old money games now name FOMO and resale as harms. Our section 13 rules are ahead; keep them, and keep "seasonal blocks return" as a rule.

### 2.3 Crafting, perks, progression
- Perks gate TOOLS used in crafting: Carpenter 1 workbench / 2 saw / 3 knife, Hammer Time stone then steel hammer, Mason chisel, Engineer wrench then screwdriver, Geologist 1 mine metal ores / 2 extractors 25% faster nearby; Packrat carry more before slowing; Speed Demon +5/10/15% walk; Brawny -25% damage; Land Manager more crops [S:ccSnip, sources disagree on details].
- So a level-up choice opens a whole recipe family (a tool), not a +5%. That is why choosing feels big.
- Extractor: a crafted station (needs workbench + screwdriver) turns crops into intermediates (corn -> oil, wheat -> flour, milk) behind perks [S:ccSnip].

### 2.4 Farming
- Crops must be WATERED about once a day or they die; grow times are in DAYS (tomato 3, corn 5, wheat 7 on basic soil; better soil much faster); sprinklers water a plus shape or a ring; animals (chicken, cow, pig) from a farmer's co-op; crops sell for a SECOND currency at the co-op [S:ccSnip]. Players complain times are "a general time in days", unclear to the hour [S:ccSnip].
- Lesson: water-or-die and day-long timers suit a social MMO's login habit, not cozy play. We already have no watering and no rotting: keep it.

### 2.5 Interactive blocks and player-made games
- Checkpoint (stand on it = respawn there; later bumpable / wand-shot versions), health restore blocks, MUSIC blocks for songs or puzzles, boost rings, portals, PRIZE MACHINE (put next to items in glass: gives one per guest), PRIZE DISPENSER (free items, one per player), VENDING MACHINES (set a price, buy without the owner) [S:ccSnip].
- Food bumpers + WARP sugar: eat a warp food made at a friend's realm to warp there quickly [S:ccSnip].
- Players build parkour, puzzles, race tracks (a contest category), volleyball and fishing hangouts [S:ccSnip][S:ccNews].
- Team events: Halloween 2026: join one of two teams, mine your team's event heads in the wilds, stack them ten high head to head to score; event blocks vanish when it ends [S:ccNews].
- Build contests: rent a contest plot for a refundable 100 cubits, one per player (alts disqualified), a sign with your name, judged by staff, realm archived then unlocked so everyone gets their blocks back [S:ccNews].

### 2.6 Pets, mounts, vehicles, clothes, sinks
- Pets bought in the store (10k-20k cubits; one special pet for real money), follow you only from player level 15 / 25, level up to 50 by TREATS, a GOLDEN look at max [S:ccSnip]. Vehicles 5k-35k cubits, a tractor for farming, seasonal ones sold only in season; bunny mounts (Mar 2024) [S:ccSnip].
- RECUBE BIN: feed unwanted wearables into a gauge to make a second currency (a sink for duplicates) [S:ccSnip].
- Players say the devs add "way more hats than other clothes" [S:ccForum].

### 2.7 Why players left (players' own words, Nov 2025 [S:ccForum]; older threads agree [S:ccSnip])
- "Things started to go downhill when the focus turned so much on trading and off of community fun." Profit became the goal; the game "drifted to a business simulator" (2018 thread).
- New players cannot climb: "no new player will be able to climb unless they are given 100k"; big gifts backfire ("why would I play if I'm poor like that").
- Toxicity and begging; a helper role that "was always broken"; few updates, "boring".
- Their fixes: hosted games and mining parties with small prizes, useful STARTER ITEMS (crafting furniture, vending machines, warp food) instead of currency, trusted helpers, visible devs.

## 3. LESSONS

COPY THE PATTERN
1. A night has a SHAPE (open, rush, last call, close, result). It makes the same loop feel like an evening, not a conveyor (TR 1.2).
2. Reputation as the TAVERN'S own level with a readable per-guest formula (base + comfort + variety), and every few levels one named unlock. Players always see the next thing (TR 1.3).
3. Variety pays directly: every distinct item on offer adds to what each guest gives. It rewards breadth over grinding one recipe (TR 1.3).
4. Ingredient choice that shows: a free slot ("any fish") whose choice appears on the dish and in its name (TR 1.6).
5. Trends visible two weeks ahead: a reason to plan, and no FOMO because they always rotate and are announced (TR 1.7).
6. Diminishing decor returns per duplicate instead of a hard cap (TR 1.4).
7. A level-up choice that opens a family of things (a tool, a station), not only +5% (CC 2.3).
8. Blocks that DO something make realms worth visiting: checkpoint, music, prize dispenser, warp treat (CC 2.5).
9. Seasonal content RETURNS every year, made to be used, not hoarded (CC 2.2).
10. A sink for duplicates (CC recube bin).

AVOID
1. Chores that scale with success: cleaning, wages, candles, fuel that grow with the tavern until they crush you (TR 1.5, 1.8).
2. Scope creep that pulls players OUT of the tavern ("identity crisis", "chore simulator") (TR 1.10). Every side loop must end on the menu or in the room.
3. Penalties as the main lever (darkness, cold, dirt, early close each REMOVE reputation). Make needs give bonuses, never take away.
4. A tutorial you cannot leave or replay; a dialog that re-pops (TR 1.1).
5. Water-or-die crops and day-long timers stated vaguely (CC 2.4).
6. Wealth as the only goal, trading eclipsing fun; newcomers who cannot climb; currency handouts (CC 2.7).
7. Pets and looks gated by real money or high levels; "more hats" while other slots starve (CC 2.6).
8. Dupe exploits still being found 12 years in (CC 2.1): server-owned items before trading, as PLAN-3D says.

## 4. IDEAS FOR POCKETBARREL (original; numbers are proposals, OWNER OPEN)
Columns: what | why (finding) | size | needs | where it fits. Order keys: C = ROADMAP C TAVERN DEEP, B = BLOCK WORLD, ONE-WORLD = docs/PLAN-ONE-WORLD.md batches, F = ONLINE.

1. SEAT GLOW (spatial comfort): every tavern SEAT gets its own comfort from the decor, lights and warmth within ~3 cells; guests prefer the best free seat and tip a little more there; build mode shows a soft warm heat map on the floor while placing. Tavern appeal stays for the guest RATE. | TR comfort is one global number (1.4); our appeal ignores WHERE a piece stands (appeal.ts sums the room) | M | solo; owner numbers | C, first tavern-deep item after ONE-WORLD B4.
2. HALVING DUPLICATES: replace the hard "3 of a type" cap with halving per copy (1, 1/2, 1/4...), rounded, plus a small bonus per distinct THEME. | TR 1.4; our cap makes copy 4 worthless and the 100 cap is reached with ~25 pieces | S | solo; balance test | C with idea 1.
3. MENU BREADTH TIP: each distinct drink or dish that is orderable when a guest arrives adds a small fixed amount to that guest's coins (capped). | TR +4 per unique item (1.3); our menu breadth changes nothing (no rule reads it) | S | solo; balance.ts gate | C, before renown.
4. TAVERN RENOWN (concrete RN-1): renown per served guest = base + seat glow + breadth bonus (+ a perfect-pour bit); renown levels unlock one named thing each: commission board, a second tap stand slot, guest rooms, cravings, the notable guest, more seats (GUEST_MAX grows from 8 in steps). Player level stays for skills. | TR 1.3 formula + unlock ladder; RN-1 exists as an idea without a model; our GUEST_MAX is fixed at 8 | M-L | solo; save bump; owner numbers | C, the spine of tavern deep.
5. BELL NIGHT (shape a service): ring the tavern bell (the OPEN sign) to start a ~6 min "night": guests arrive faster, a warm music swell, at the end a LAST ROUND bell (one more order each) and a night card: guests, gems, tips, perfect pours, best seat, renown gained. No penalty for not ringing; the trickle stays. | TR open / last call / close (1.2); CR-1 closing report idea | M | solo; owner on night length | C, with AU-1 sound.
6. LIGHT AND HEARTH AS BONUSES: at night (3D day/night exists) a table with a lit candle or lamp in reach and a lit hearth add to seat glow; the hearth burns realm WOOD (a slow fuel slot, never required); nothing is lost when dark, you just miss the bonus. | TR darkness/temperature penalties (1.4) turned into bonuses (AVOID 3); ties the realm's trees to the tavern | M | solo | C, after 1.
7. FREE SLOT RECIPES: some dishes and brews get one free slot ("any root", "any fruit", "any fish"); the chosen ingredient tints the icon and names the dish ("Stew of the river", our own naming rule); every variant is a Book entry. Spliced crops then feed the menu automatically. | TR modifier slots (1.6), praise for variety (1.10); our recipes have fixed inputs | M | solo; data + save of variant ids | C, after 3.
8. COMMISSION BOARD (concrete BD-1): 3 commissions a day on a board by the door, an item plus sometimes a free-slot requirement ("a stew made with fish"), no expiry, "fill all" from the bag; reward gems + renown; the station that makes it shows a small pin. | TR orders (1.7); BD-1 idea; questBoard.ts dailies count ledger events, not items handed in | S-M | solo | C, unlocked by renown.
9. CRAVINGS CALENDAR: each week 3 cravings (a drink, a dish, an ingredient), shown on a tavern chalkboard two weeks ahead, from a pure seeded rule on the date; a craving pays more and stacks with cask tiers. | TR trends (1.7); our cask tiers make it richer; announced ahead = no FOMO (section 13 safe) | S-M | solo | C, after 8.
10. GUEST ROOMS WITH A HAGGLE: an upstairs interior (pattern of the cellar room) with rooms you furnish (bed, table, seat, light); a traveller at a desk makes an offer that rises with the room's glow; a 3-beat haggle reuses the pour timing (tap in the green window); stays are real-time short; tidying is one tap. | TR rentals (1.7); our rooms other than the tavern earn nothing | L | solo; save bump; owner | C late (after renown level for it).
11. THE NOTABLE GUEST: at a renown level, a named traveller is announced a day ahead on the chalkboard; while seated, renown counts double; they ask for one specific variant; serving it gives a showpiece (two-state decor, PLAN-3D). | TR VIP (1.7); our showpieces need sources | M | solo | C after 4.
12. LOUD SINGER (rowdy without the chore): sometimes a guest starts a song; tap them to join (a cheer, +tips at that table) or to hush (quiet); ignoring only dims the neighbours' glow a little for 30 s. Never blocks service. | TR rowdy (1.5), "customers are robots" (1.10), AVOID 1 | S-M | solo | C, with NC-1 archetypes.
13. HIRED HANDS THAT FETCH, NOT SERVE: staff come later and do the CHORES players do not love (refill taps from the bag, move plates to the hatch, water-free farm picking, chopping), never the pour or the hand-over. Each hand has 2 good traits and 1 quirk; paid per task in gems, so no wage while you are away. | TR staff + "hire for gathering" wish (1.8); keeps our hands-on pour | L | solo; owner (economy) | C, after renown; 7.1.
14. TAVERN EYE: a toggle view that dims the room and shows only what needs you: tap levels as bars, ready casks, empty hatch slots, waiting guests, seat glow. | TR Tavern Vision (1.4); our info is spread over chips and panels | S-M | solo | 3D UI polish, any time.
15. STATIONS AS LEVEL-UP CHOICES: at some player levels the skill panel offers "pick 1 of 3 new STATIONS" (a press, a grinder, a smokehouse) that open a recipe family, instead of only % nodes. | CC perks gate tools (2.3); TR perks are flat % (1.3) | M | solo; skills.json data | after SK-1, with new recipes.
16. PRESS AND MILL (intermediates): crop -> oil / flour / syrup at a slow passive station on the realm or in the kitchen; intermediates are inputs to better dishes and brews. | TR grinder/press (1.6), CC extractor (2.3); depth without more crops | M | solo; balance gate | C or SM-1 slow makers.
17. TAVERN TOY BLOCKS: blocks that do something inside the tavern and realm: a song block (guests hum; chains play a tune), a spring cushion, a dice table block, a bell block (calls the next guest), a lantern block that counts for light. | CC interactive blocks (2.5); PLAN-ONE-WORLD lists this as "later" | M | solo first | B, after ONE-WORLD B2.
18. GIFT SHELF: a shelf you stock; each visitor may take ONE item once. Solo first: regulars leave a small gift on it. | CC prize dispenser (2.5); Growtopia-like giving without trading | S solo / M server | solo then server | B, then F (visits).
19. CHECKPOINT STONE + COURSE BLOCKS: a checkpoint and a finish flag with a personal best time, so players can build a garden course; the realm stays cozy, the course is opt-in. | CC parkour realms (2.5), owner likes Growtopia parkour | M | solo | B after the height rules (ST3).
20. TRAVEL TREAT: bake a treat at a friend's tavern (or a realm marker); eating it warps you there in one tap. | CC warp food (2.5); "your realm is hard to find" complaint (RESEARCH-CUBIC 3) | S | server (visits) | F, with visits by name.
21. SEASON BLOCKS RETURN: each season's blocks and decor come back every year (packs with odds shown, or craftable from the season's crop); never "last chance". Write it into BRIEF 13. | CC Nov 2026 post (2.2) | S rule + M content | owner rule | SE-1 seasons.
22. TEAM STACK FESTIVAL (solo first): a yearly festival where two colours of festival blocks drop on the realm; stack your colour 10 high to light a beacon that pays a festival badge; with the server, beacons count for a shared tally. | CC Halloween 2026 (2.5); a block-world event that uses stacking | M | solo then server | SE-1, after REALM_BUILD_HEIGHT.
23. MELT-DOWN BENCH for spares: spare clothes (Player.clothingSpares) and duplicate decor go into a bench gauge that makes THREAD / a dye or a few gems at a low, balance-tested rate. | CC recube bin (2.6); our spares pile up with no use (no selling since 18 Nov) | S | solo; balance gate; owner | any batch, small.
24. STARTER TOOLS NOT MONEY: tutorial gifts on the 0-100 path are useful pieces (a stool, a candle, a seed pouch, a second tap) more than gems; gems only where the path needs a buy. | CC players: give starter items, not currency (2.7); ONE-WORLD plans ~100 gems of gifts | S | owner (ONE-WORLD Q2) | ONE-WORLD B3.
25. PET TREATS FROM THE KITCHEN: a cat/dog companion levels by being fed dishes you cooked (not bought treats) and shows a special coat at max level; no level gate, never sold for money. | CC pets level by treats, gated by level and money (2.6) | M | solo | D identity (5.1 pets).
26. BUILD FAIR (online): a seasonal themed build on a shared fair realm; a plot for a refundable deposit, one per account, a name sign, votes by visitors plus a staff pick, blocks given back when it ends; prizes are badges and a showpiece, not big money. | CC contests (2.5) and "hosted games with small prizes" (2.7) | L | server; moderation first | F, after safe visits.
27. MENTOR MARK (online): a player above a level can wear a helper badge; helping a newcomer (a visit, a gift from the gift shelf) earns a cosmetic; reports can strip it. | CC broken helper role (2.7) | M | server; owner (safety) | F, after SF-1.
28. "THE TAVERN WINS" RULE: every new side loop ships with at least one way its output goes onto the menu, a seat's glow or the tavern's look. Write it into PLAN-ONE-WORLD. | TR "identity crisis" / "chore simulator" (1.10) | S (rule) | owner | now, docs only.

### 4.1 TOP 10 (ranked by fun gained per work, tavern first)
1. Idea 3 MENU BREADTH TIP (S): one rule, makes every new recipe worth putting on.
2. Idea 1 + 2 SEAT GLOW with halving duplicates (M): decorating becomes a spatial puzzle and never "maxes out".
3. Idea 5 BELL NIGHT with last round and a night card (M): gives the loop a shape and a payoff moment.
4. Idea 4 TAVERN RENOWN ladder (M-L): the long-middle spine; grows seats beyond 8.
5. Idea 8 COMMISSION BOARD (S-M): daily direction with no timers; uses what you already make.
6. Idea 7 FREE SLOT RECIPES (M): links splicing and farming to the menu; Book fodder.
7. Idea 6 LIGHT AND HEARTH bonuses (M): night mood + a use for realm wood; no penalties.
8. Idea 17 TAVERN TOY BLOCKS (M): the block world inside the tavern; visit-worthy.
9. Idea 9 CRAVINGS CALENDAR (S-M): planning and cellar synergy.
10. Idea 23 MELT-DOWN BENCH (S): closes a dead end in the bag today.
Also cheap and good: 14 Tavern eye, 24 starter tools, 28 the rule.

## 5. PROBLEMS IN OUR CURRENT DESIGN (checked in shared/ and docs before claiming)
1. Decor placement does not matter: tavernAppeal (shared/src/appeal.ts) sums placed pieces in the room, each type at most 3 times, total capped at SHOP_APPEAL_MAX 100; the 73 furniture types carry 294 appeal in total, so a tavern hits the cap with roughly 20-30 pieces, after which decor does nothing for guests (room stars, roomScore.ts, are for the hotel). TR players' top praise is decorating that matters; our curve flattens early.
2. Menu breadth is ignored by the rules: no rule in shared/src reads how many drinks or dishes are on offer (grep "variety" only hits roomScore/home). Guests pick by price tolerance (prices.ts decide) and the aged/reserve taste trait (tavern.ts tasteOffers). So brewing a second drink adds stock, not fun.
3. Guest kinds are cosmetic: CustomerKind 'hurried' | 'browser' | 'chatty' (npcTalk.ts) only changes talk; no guest wants something specific beyond price (GT-1/NC-1 still ideas). TR's "customers are robots" complaint is our risk.
4. No tavern-level progression: GUEST_MAX is fixed at 8 (config.ts) and nothing grows the tavern's capacity except more seats; player level (to 30) and the skill tree serve every loop at once. RN-1 is an idea without a model.
5. The service has no shape: the tavern is open by default (tavernOpen, OA-14), guests trickle every 45 s * 100/(100+appeal); no rush, no end, no result card (CR-1 is an idea). Auto-collected coins (owner 17 Nov) removed the table reset beat, so a stocked tavern can play itself.
6. Spares dead-end: duplicate clothes become Player.clothingSpares and "stay in the bag" (no selling since 18 Nov); nothing consumes them.
7. Fixed recipes: drinks.json / food.json have fixed inputs (root ale = 2 turnip + 1 potato); ~90 splice seeds can grow crops that no recipe uses unless hand-authored.
8. PLAN-ONE-WORLD puts the tavern at step 13 (40%) after 12 block/splice steps. TR's start opens the tavern within minutes; their slow start is still their top complaint. Risk: the heart of the game arrives late. Suggest a guest at the realm (a traveller who wants a drink) by step 5-6 so the tavern goal is felt early.
9. Scope: tavern, cellar, kitchen, farm, lake, fishing, mine, crypt, realm digging, splicing, packs, quests, skills, Book. TR's loudest negative is losing the tavern focus. Idea 28 is the guard.
10. Gold "may be sold for money later" (PLAN-3D HARD-TO-GET COINS) while CC's developers just killed double sales over FOMO and real-money resale: any paid gold needs the section 13 update AND resale controls before it is switched on.
11. Pastimes do nothing: pastimes.ts darts/dice are text only ("No gold, no rule effect"); TR and CC both show toys that change the room (guests react, music). Cheap win with idea 12/17.
Not problems (we are ahead): no watering/rotting (CC water-or-die), cask tiers deeper than TR ageing, hands-on pour (TR pull is a key press), no forced hours, a replayable guide, balance tests as a gate, no real-money items.

## 6. COULD NOT VERIFY
- TR: whether food/drink customisation was really removed (one review only); exact meal quality rules; the zone/Tavern Vision pages (stubs); first-day guest numbers; any 1.0 date (none found; still EA).
- CC: the official wiki and forums refused connections, fandom returned 402, Steam guides 429. Perk details, farm numbers, recube bin, prize/vending blocks, pets and vehicles come from search snippets (quality C) and older posts (2018-2020). No quest list found. Whether pets help build (earlier research) is unconfirmed.
- Player opinions are samples (10 Steam negatives, one aggregator, one forum thread), not surveys.
