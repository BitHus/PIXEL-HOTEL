# RESEARCH-PIXELWORLDS-NETHER-FISH-MINE: Netherworld, fishing and mining in Pixel Worlds, mapped to ours (researcher, 15 Dec 2026)

Ask (manager 15 Dec): how Pixel Worlds (Kukouri) runs its Netherworld, fishing and mining; what players like and dislike; then map each pattern to our crypt, mine and lake, with files, effort, risk and fit. PATTERNS ONLY: our own names, art, text and numbers. Nothing below is copied into the game.

Builds on (not repeated in full): docs/RESEARCH-PW-NETHERWORLD.md (4 Dec deep study, proposals NW1-NW14), docs/RESEARCH-DEEP-PIXEL-WORLDS.md (R5 fishing numbers, R6 gems). Our side read: CLAUDE.md 10 / 10c / 10d, NOTES F1+F2, D3, D2, D11, D23, D17, D4, D12, D14, ROADMAP depth wave (D-series, MI-12, BIG CATCH), shared/src/fishBait.ts.

## 0. Sources and how sure
Markers: [C] confirmed = page text read this session; [E] read in an earlier study (dates there); [S] search snippet or a dated fan guide (2021-2022), may be out of date; [I] my inference or arithmetic; [?] unknown.
- M1 [Mining](https://pixelworlds.wiki.gg/wiki/Mining) [C]
- M2 [Pixel Mines](https://pixelworlds.wiki.gg/wiki/Pixel_Mines) [C]
- M3 [Mine World](https://pixelworlds.wiki.gg/wiki/Mine_World) [C]
- M4 [gamepretty, Mine Key Guide, 23 May 2021](https://gamepretty.com/pixel-worlds-mine-key-guide/) [S, dated]
- M5 [vortexgaming mining post](https://vortexgaming.io/en/postdetail/777756) [S, snippet only, commercial]
- F1 [Fishing](https://pixelworlds.wiki.gg/wiki/Fishing) [C]
- F2 [pacmenco fishing page](https://pacmenco.github.io/fishing.html) [C read, BUT its terms ("Pixels", "patience", "Voxel" chests, rod names) do not match the wiki: very likely ANOTHER game. NOT used as a Pixel Worlds fact; one idea borrowed as a pattern only, marked.]
- N1-N18, S1-S5: the source list of RESEARCH-PW-NETHERWORLD.md section 1 [E] (pixelworlds.wiki.gg Netherworld, Deep Nether, Nether Vendor, Perks, Red Portal, Wraith No More, Mini Events; steampeaks patch list; Steam reviews and one guide thread).
- [Steam store page](https://store.steampowered.com/app/636040/Pixel_Worlds/) [S]: Mostly Positive (about 3,800 English reviews); a snippet says the Steam page now shows "no longer available" [?, not verified].
- Not reachable / not found: Reddit, Fandom, YouTube transcripts (blocked in every round); any measured gems per hour; any 2026 forum thread about mining or fishing feel. Community opinion below is therefore THIN and mostly inferred from guides, patch notes and design.

## 1. NETHERWORLD (short; full study: RESEARCH-PW-NETHERWORLD.md)
Facts [E unless marked]:
- Entry: a scroll bought with gems (5 tiers, 50 to 200 gems, level gates none / 15 / 25 / 35 / 50), or a placeable Red Portal (9,000 gems) for friends. Up to 3 players; scroll entry fills with random players.
- Run: a generated world of room modules; find 4 KEYS to open the EXIT GATE. Traps (one fire trap kills at once). 8 monster kinds, each with elemental resistances; higher tiers use "version 2 / 3" of the same monsters.
- Reward split: kill gems (1-12) and chest gems (30) are AT RISK, banked only at the gate; NETHER CRYSTALS (fixed count of prize boxes per tier: 6 x 2 up to 10 x 5) and XP are KEPT on death. Crystals are carried home, placed and broken for 5-25 gems each (untradeable since Apr 2026, after bots).
- Free perks by level: keep 25% of run gems on death; one extra life.
- Long tail: Deep Nether (blood scroll; kill EVERY monster then exit, one death voids the reward) pays embers -> stones -> prestige vendor items (hundreds of flawless clears); each Deep Nether monster drops its own themed gear; a 16-step daily quest chain builds a Nether armour set piece by piece; a vendor sometimes stands INSIDE high-tier runs; a monthly miniboss night (a big wraith with a figure-eight move, a 3-shot fan, an invulnerable phase at 40% hp that calls 4 adds, then a faster stage); a co-op secret room in tier V (two players hold plates, the third takes a rare shard).
- History: almost no new content 2018-2026; the 31 Mar 2026 relaunch re-cut the same content into 5 tiers; April 2026 XP cuts and bot measures [S1].
Liked [E]: "quick and easy gems"; a clear count to chase (4/4 keys, 10/10 boxes); a failed run still pays crystals and XP. Disliked [E]: "exactly the same as it was on release"; the grind is "massive and luck based"; after the relaunch it became THE levelling treadmill; bots; instant-kill traps.
Why it works [I, E]: one countable goal; two kinds of reward (at risk / safe); a second payoff at home; the same monsters reused 5x as data; short, repeatable, cheap entry; light co-op without a lobby.

## 2. FISHING in Pixel Worlds
Facts:
- Added Nov 2018 (1.3.0) [C F1]. Equip a rod, pick a lure, stand next to unused water, tap the lure icon on the water [C F1].
- RODS: 6 lines (Bamboo ... Titanium; 2 are crafted-only, no upgrades), each upgrades Basic -> Fine -> Flawless -> Superior at an upgrade station. Each step costs gems (4,000 doubling up to 128,000) PLUS about 50 of ONE named fish at ONE size + 5-40 junk items (boots, anchors, bottles, wheels, sunglasses, propellers) + pearls or rings [C F1]. So the rod ladder is fed by fishing itself.
- Rod line decides the SIZE you can land: light rods suit small fish, the top line huge fish [C F1].
- LURES: about 24, CONSUMED on every cast, caught or not [C F1]. Most lures name ONE target fish with a chance band (Good/Medium, Great/Good, Excellent/Great); a few are all-round; one event-only lure; one lure also raises junk/ingredient finds. The world's BACKGROUND type changes how well a lure works [C F1].
- WATER: more connected water blocks = more frequent bites; the liquid type changes which fish appear; fish live at different depths [C F1].
- SIZES: Small / Medium / Large (and "huge" for the top rod) per species [C F1]. Upgrades ask for a species at a size, so size is a recipe key, not only a show number [I].
- MINIGAME: "STRIKE" prompt on a bite -> tap to hook; a top bar shows the fish and a green zone; keep the fish on the green; a bottom bar fills while on, drains while off; full = strike again to land; empty = it escapes [C F1]. No tension or line-break on the page [C F1].
- TOURNAMENT: weekly, Fri 08:00 to Sun 08:00 GMT; 3 cups (entry ticket each, enter one only), score = WEIGHT of fish handed in; top 100 paid in gems (Baby cup 1st 60,000 ... Pro cup 1st 250,000) + gold / silver / bronze trophy items; the Pro cup is monthly [C F1].
- Fish and gemstones were made UNTRADEABLE in Apr 2026 (bots) [E].
- [?] Fish rarity percentages, exact weight ranges, a fish collection / book page, fishing levels: not on the page.
Liked [S, I]: the calm mood ("relaxed" earner next to the Nether's action, R5/P7); the weekly contest; a clear ladder (rod line x 4 grades). Disliked [I, thin]: the lure is lost even when the fish escapes; the rod ladder needs 50 of a specific fish at a specific size (a slow, luck-heavy grind); big gem prize pools make the contest a bot magnet (hence untradeable fish).
Pattern borrowed from F2 (other game, not Pixel Worlds): accuracy grades + a COMBO that raises treasure / rare chances. We already have a streak (F1+F2); noted only to say the grade idea exists elsewhere.

## 3. MINING in Pixel Worlds
Facts:
- Added Aug 2020 (1.5.8). SOLO only ("players can only enter the mines alone") [C M1].
- HUB "Pixel Mines" with 5 mine entrances, a gear NPC, an upgrade station, a gemstone buyer, a stone vendor and a wheel [C M1, M2].
- LEVELS 1-5. Level 1 free; levels 2-5 need a KEY. A key = 100 nuggets of the level below (100 bronze -> bronze key -> level 2 ...); 100 of the top nugget = 1 dark stone instead [C M1]. So each level's dig pays the entry to the next one.
- MINE WORLD: 98 x 50 blocks + 2 bedrock rows; per run 50 NUGGETS and 20 GEMSTONE BLOCKS to find; exiting ALIVE gives +20 nuggets and (level 2+) 1 mining coin [C M3]. Full clear about 70 nuggets, 20 to 200+ gemstones [S M4].
- LIGHT METER: you start with 40 s of light (max 60); breaking LIGHT CRYSTALS adds 5 / 10 / 23 s (small / medium / large); at 0 the view drops to great darkness; under 10 s the meter blinks red [C M3]. This is the run's clock and its tension. [?] what darkness does beyond sight.
- BLOCK HITS by tool: soil 13 hits by fist, 1-2 by pickaxe; soft rock 19 -> 2-3; hard rock 50 -> 4-8; bedrock 100 -> 8-16; gemstone blocks 50-100 by fist, 2-5 with the best pickaxe [C M3]. Better pickaxe = fewer hits per ONE block (no area tools) [C M3].
- ORE TIERS by level: nuggets bronze / silver / gold / platinum / dark; gemstones topaz / emerald / sapphire / ruby / diamond; 5 SIZES tiny..huge, sold for gems (topaz 3..90, diamond 20..400) [C M1, M2].
- "Ingredients" (junk with flavour: old shoe, rusty nail, rope, tin can, matchbox, bucket, gold tooth, silver coin, pocket watch) drop per level and from monsters [C M1].
- PICKAXE LADDER: 7 grades (worst -> best), each step = mine ingredients + 3-20 HUGE gemstones of the matching level + 5,000-45,000 gems [C M2]. A repair kit exists [C M2] (so pickaxes wear [I]).
- GEAR: helmets, pendants, monocle, shirts, shoes, gas masks etc. for: wider light radius, more ambient light, longer light from crystals, enemy indicators, more huge gemstones, more ingredients [C M2, M3]. Ambient-light items do not stack [C M2].
- MONSTERS: 4 kinds (a rock creature, a maggot, a gas creature, a giant bat); more at higher levels; drop ingredients [C M1, M3].
- LONG TAIL: dark stones buy 6 prestige items (20 to 750 stones); the full list = 1,330 stones = about 1,900 successful level-5 runs [C M2].
- WHEEL: each mining coin = 1 spin; 1-5 star prizes (nuggets, keys, gems up to 50,000, premium coins, VIP days; 5 star = a pet that rotates every 90-100 days) [C M1, M2].
- Economy talk [S M4, 2021]: keys were TRADED for world locks; players computed profit per 3 runs by level; top-level nuggets untradeable; "match the key level to your pickaxe". A 2025-era post: count gems + materials + nuggets together, early levels are for materials not profit [S M5].
Liked [S, I]: a clear per-run target (50 nuggets, 20 gem blocks, exit bonus); the light meter makes speed matter; each level funds the next (key from nuggets); gear that changes how you play (light, indicators). Disliked [S, I]: the ladder is extremely long (1,900 runs for the stone list); upgrades need HUGE gemstones (luck); pickaxe repair = a tax; profit talk dominates (it is a job, not a joy); wheel = gambling feel.

## 4. COMPARISON: what we already have (checked 15 Dec)
| Pattern | Pixel Worlds | Ours now |
|---|---|---|
| Countable run goal | 4 keys + N boxes; 50 nuggets + 20 gem blocks | crypt: exit + boss, no count; mine: Deeper to 10, no per-floor count |
| Safe vs at-risk reward | crystals + xp safe, gems at risk | xp safe only; crypt death loses bag + half run gold; mine 0 hp loses half the ore |
| Run clock / tension | light meter 40-60 s, refilled by crystals | crypt: traps, boss phases (D17); mine: gas, cave-ins (D4); no clock (good for "smooth") |
| One block, fewer hits | pickaxe grades | yes (pick rhythm M1, steel pickaxe gate, owner: no multi-block) |
| Rock finds | gemstone blocks by size | geode / gas / fossil / crate (D4), deep band blocks + vault (D12) |
| Tool ladder fed by the loop | rod = fish + junk; pickaxe = ingredients + huge gemstones | forge: ore -> bars -> sword / armor / pickaxe / rods (bars only) |
| Lures | 24, consumed, target one fish | bait = a cooked dish aiming a FAMILY, rank floor rare (fishBait.ts) |
| Water size / type | connected water = faster bites | hot spots + depth (F1); fish any water (WG5) |
| Minigame | keep fish on green, fill bar | reel box + perfect strike + 3 fight styles + tension by line colour (D3): already deeper |
| Size / weight | S / M / L, weight = contest score | cm + weight, records, size stars, aquarium (D14) |
| Weekly contest | 3 cups, weight, gem prize pools | BIG CATCH (co-op meter, built, off); no contest |
| Co-op | Nether 3 players; mines SOLO | co-op runs planned (PLAN-COOP-RUNS) |
| Long prestige ladder | embers/stones, dark stones | renown gifts; crypt keepsakes planned; nothing for the mine |
| Vendor inside the run | sometimes in tier IV-V | no |
| Monthly boss night | yes | no (Today's crypt daily seed exists, RT2) |
| Shrine-like choices | perks by level (out of run) | shrine boons inside the run (D23): already better |

## 5. MAPPING: each idea to our game
Format: WHAT / TOUCHES / EFFORT / RISK / FIT (fixed decisions: patterns only, original names and art, no multi-block tools, real money never buys gems or packs, gems earned in play, all items tradeable later, no gems from the mine (D12), smooth feel, no timers or limited offers on packs).

### Crypt
- C-A COUNTED CACHES, SAFE ON DEATH (= NW1, still unbuilt). Per floor a fixed number of sealed caches (e.g. 3 / 4 / 5); HUD "caches 2/4"; what a cache gave is KEPT even on death (items, never gems). TOUCHES shared/src/dungeon/run.ts, step.ts (deeper, death path in bank.ts), a placement module like traps.ts with its OWN rng salt (golden hashes untouched), loot.json table, crypt3d.ts HUD + cryptLife3d.ts meshes (reuse breakable look). EFFORT M. RISK: dungeon value per hour; gate simulate:dungeon value per run within 1.15x. FIT yes.
- C-B CACHE JARS BROKEN AT HOME (= NW2). A cache sometimes holds a sealed jar item; place it in a room and punch it: items pop as room drops. TOUCHES roomDrops.ts, blocks/break path, furniture or materials data, one model. EFFORT S-M. RISK double pay through LR1 room table: the jar must use its OWN table, not BLOCK_DROPS. FIT yes (home stays the centre).
- C-C ELDER VERSIONS AS DATA (= NW3). Floor 3 / a harder run tier uses "elder" versions of the same enemies: stat step + ONE changed move + tint/crest. TOUCHES config ENEMIES, newMobs.ts, cryptMobs3d.ts tint. EFFORT M. RISK deaths at L1-5 (already 2x for non-rollers, D11): tie elder only to a chosen harder tier. FIT yes; no level gate (unlock by clearing the tier below).
- C-D WANDERING PEDLAR IN THE RUN (= NW8). On some floors (seeded) a pedlar NPC sells 1-2 run-only helps (heal, torch) for RUN gold. TOUCHES run.ts, a shrine-like placement (shrine.ts pattern), ui card. EFFORT S. RISK none on economy (run gold already exists, a sink). FIT yes.
- C-E BONE NIGHT (= NW6, adapted): one calendar night a month the Bone King's elder form (D17 phases + one extra beat: a short guarded phase that calls 2-4 small adds) can appear; certain keepsake on the first win of the month, missed months come back later. TOUCHES bossPhases.ts (a phase 2b), tavern calendar data, keepsakes. EFFORT M. RISK "limited" feel: prize must come back later (no exclusive-forever). FIT yes if it returns.
- C-F SIGNATURE DROP + VISIBLE PITY (= NW10). Each enemy kind owns one cosmetic/decor piece; the Book's monster page shows "n / N until certain". TOUCHES loot.ts, Player counter (SAVE bump), bookPanel.ts, art per kind. EFFORT M (art). RISK SAVE bump; art load. FIT yes (rare things look rare).
- C-G HUNTER CHAIN (= NW9). 12 fixed crypt tasks on the commission board, each pays one piece of a crypt set in order. TOUCHES commissions.ts (a chain mode), clothing.json set, art. EFFORT M. RISK commissions day cap must not apply / must not pay gems. FIT yes (EVERYTHING IS AN ITEM sets).
- Already better than PW: shrine boons (D23), boss phases with dodgeable tells (D17), no instant kills, traps with warnings. KEEP those; do NOT add a "one death voids all" mode.

### Mine
- M-A FLOOR TALLY + EXIT BONUS. Each cave floor states its count: "ore veins 3/8, gem geodes 0/2"; reaching the ladder with the floor's tally at 100% gives a small certain bonus (extra ore stack or a rare item, never gems). PW pattern: 50 nuggets + 20 gem blocks + exit bonus [C M3]. TOUCHES caveGen.ts (count already known), mineStep / DigState (counted on break), mineHud3d.ts, config/mine.ts. EFFORT S-M. RISK ore balance gate caveVsDig (held 0.926): bonus must fit inside it or replace part of the share. FIT yes.
- M-B LANTERN OIL (soft light meter). The miner's lantern burns down over a floor (e.g. 90 s); GLOW CRYSTALS in the rock (a new RockFind kind next to geode / gas / fossil / crate) top it up; at empty the light radius shrinks to a small circle (never damage, never kick-out). Gives the dig a pace and a reason to read the rock. TOUCHES rockFinds.ts (new kind 'glow'), mine light radius in mine3d / mineDepth3d, config/mine.ts, kill switch. EFFORT M. RISK owner "smooth feel" and "no timers": must be soft (shrink, slow fade, no red alarm spam), off for the first visits (staging), and tested on a phone; maybe only from depth 4. FIT yes if soft; FLAG for owner (it is a clock).
- M-C TOOL LADDER FED BY THE MINE. Pickaxe grades past steel need MINE FINDS + bars: e.g. a fossil bone, 3 geode shards, a band block. Today the forge takes bars only. TOUCHES forge.json recipes, forge.ts, maybe new materials (junk-with-flavour like old lamp, rusted chain, miner's tin; inCatalog false). EFFORT M. RISK more grind: keep counts small (3-10, never "50 of a size"); each grade = ONE block per hit, fewer hits (owner rule). FIT yes.
- M-D GEMSTONES BY SIZE (as ITEMS, not money). Geodes drop a cut stone in 3 sizes (chip / stone / great); used for forge upgrades, jewelry clothes, decor (a stone lamp, a display case). PW sells them for gems [C M2]: we do NOT (D12: never a gem in the mine). TOUCHES rockFinds.ts openFind, materials.json, recipes.json, icons. EFFORT M (art). RISK item bloat; keep 3 stones x 3 sizes max. FIT yes (rare things look rare).
- M-E MINE GEAR THAT CHANGES PLAY. Three crafted pieces, worn as clothing items: a brighter lamp hat (+light radius, pairs with M-B), "miner's ear" charm (shows gas rocks / crates through one wall), a padded coat (cave-in damage -1). One effect each, no stacking of the same kind. TOUCHES clothing.json / gear.json, wardrobe.ts (worn effects), mineStep hooks, art. EFFORT M. RISK clothes with stats = power through packs: these must be crafted only, never in a pack. FIT yes with that flag.
- M-F DEEP STONE LADDER (long tail). Each depth-9+ floor or opened vault gives 1 "deep mark" (a counter, not a bag item, NW13 rule); a mine pedlar at the shaft house trades marks for prestige decor (shown greyed from day one). PW's 1,900-run list is too long: ours 20 / 50 / 120 marks. TOUCHES Player counter (SAVE bump), shaft house NPC + panel, furniture data. EFFORT M. RISK SAVE bump; one more counter. FIT yes.
- M-G MINE CRITTERS DROP MINE STUFF. Mine mobs drop the flavour junk of M-C (PW mobs drop mine ingredients [C M1]). TOUCHES mine loot table. EFFORT S. FIT yes.
- NOT for us: keys made of 100 nuggets (we have the lift and Deeper; a key wall adds friction); the wheel; pickaxe wear + repair kits (a tax that feels bad, and owner wants tools to feel better, not worse).

### Fishing
- F-A ROD UPGRADES FROM YOUR CATCHES. Rod grades need bars + a few CAUGHT FISH of a species and size + flotsam (MI-12 adds 4 flotsam). PW's closed loop [C F1], at our scale: 3-5 fish, 2-3 flotsam, never 50. TOUCHES forge.json rods, forge.ts (a recipe input that is a fish at a min size star, D14 sizeStars), fish.json flotsam. EFFORT M. RISK fish are a gem source: consuming fish lowers gem income slightly (good sink); run `npm run simulate`. FIT yes.
- F-B NAMED LURES (bait 2). Today one dish aims a FAMILY at rank rare+. Add 3-4 crafted lures (from forge scraps + feathers / beads) that each aim ONE species of rank rare+, consumed per cast; the card shows the target fish. TOUCHES fishBait.ts (a species mode), fishBaitOffer.ts, recipes.json, the bait tray. EFFORT S-M. RISK balanceFishSpots gate (<= 1.3x): a lure may only move weight inside a rank. FIT yes.
- F-C THE WEEKLY WEIGH-IN (solo first). The fishing regular (D10) posts a weekly target species; your heaviest one of the week is weighed in at the pier board; three marks (bronze / silver / gold weight) pay a certain trophy item or decor, once a week. Later, online: a shared board per server, prizes the same for everyone over the mark (no top-100 gem pools). TOUCHES a pure weekly rule like cravings.ts (week from UTC Monday), fishRecords, a board prop in the park, later server. EFFORT S-M solo, M online. RISK must not be a gem faucet; no entry ticket. FIT yes; "no limited offers" is about packs, a weekly target is like cravings (already accepted).
- F-D BIGGER WATER, QUICKER BITES. On your land / realm, the size of the connected water body shortens the bite wait (capped), so building a big pond pays. PW pattern [C F1]. TOUCHES realm/waterFish.ts (count connected water cells, capped flood fill), fishing.ts wait. EFFORT S. RISK flood fill cost: cap at e.g. 64 cells. FIT yes (building meets fishing).
- F-E SIZE GATES THE ROD. Great sizes need the better rod (a light rod's catch bar fills slower on great fish). We already scale by rank and rod in sims (D3). Small tweak: show "too heavy for this rod" honestly on the catch card when a big one snaps. EFFORT S (text + one rule read). FIT yes.
- F-F BIG CATCH ON (built, off). PW has no co-op fishing; our Big Catch is a better social idea: switch it on with the manager's numbers. EFFORT S (server flag). FIT yes.
- Already better than PW: fight styles + tension (D3), perfect strike + streak (F2), hot spots (F1), aquarium of your own fish (D14). Our bait dish is used up when the cast starts (like PW, realmWaterApi.ts); a softer option worth a test: give it back when the fish escapes after a perfect strike.

## 6. TOP 12 (ranked: fun per effort, fit, and what the owner called boring on 14 Dec)
1. C-A COUNTED CACHES, SAFE ON DEATH (crypt, M): a count to chase and a death that still pays; the strongest Nether lesson, still unbuilt. Gate simulate:dungeon value <= 1.15x.
2. M-A FLOOR TALLY + EXIT BONUS (mine, S-M): turns "dig until bored" into "clear 8/8, then the ladder"; reuses caveGen counts.
3. F-A ROD UPGRADES FROM YOUR CATCHES (fishing, M): gives every catch a purpose beyond gems and the aquarium; small counts.
4. M-B LANTERN OIL + GLOW CRYSTALS (mine, M, OWNER FLAG): pace and reading the rock; soft only, from depth 4, behind a kill switch.
5. F-C WEEKLY WEIGH-IN (fishing, S-M): a reason to come back each week, ties to the fisher regular; certain prizes by weight marks.
6. M-C + M-G TOOL LADDER FED BY THE MINE + critters drop mine junk (mine, M): finds (D4) and bands (D12) get a use; tools feel better step by step (one block, fewer hits).
7. C-F SIGNATURE DROP + VISIBLE PITY (crypt, M): each new monster (D11) gets a reason to hunt it; rare looks rare.
8. M-D GEMSTONES BY SIZE as items (mine, M): geodes become exciting (a great stone!) without gems from the mine.
9. F-B NAMED LURES (fishing, S-M): aim for THE fish you want for F-A or the weigh-in.
10. C-D PEDLAR IN THE RUN (crypt, S): a happy surprise and a run-gold sink.
11. F-D BIGGER WATER, QUICKER BITES (fishing, S): building a pond on your land matters.
12. M-E MINE GEAR THAT CHANGES PLAY (mine, M): crafted only; pairs with 4.
Next after these: C-E Bone Night, C-G Hunter chain, M-F deep marks, C-C elder versions, F-F Big Catch on (a flag, can go any day), C-B cache jars at home.

Suggested order: F-F (flag) -> 1 -> 2 -> 11 -> 3 + 9 -> 6 -> 4 (after a phone look) -> 5 -> 8 -> 7 -> 10 -> 12.

Owner questions (recommendation first):
- Q1 (M-B): may the mine get a SOFT light clock (light shrinks, never hurts), from depth 4? Recommended YES, behind a kill switch, tested on a phone first.
- Q2 (F-A, M-C): tool upgrades may ask for things you caught / dug (3-10, never 50). Recommended YES.
- Q3 (F-C): a weekly weigh-in with fixed weight marks (everyone over the mark gets the same trophy), no ranking prizes. Recommended YES.
- Q4 (M-E): clothes with a small mine effect, crafted only and never in packs. Recommended YES.

## 7. DO NOT COPY
Names: Netherworld, Deep Nether, Nether Scroll / Blood Scroll, Nether Crystal / Ember / Stone, Red Portal, Pixel Mines, Mine World, Mining Coin, Dark Stone, the nugget metals as a key ladder, the pickaxe grade words (Crappy, Flimsy ... Epic), the rod grade words (Basic, Fine, Flawless, Superior) and rod line names, the monster names (the rock horror, maggot, gassy creature, wraith boss), the lure names, the cup names (Baby / Fisherman's / Pro), PIXELSTATION. Pick our own words in our medieval tavern voice.
Art: no monster, lure, pickaxe, helmet, gemstone, light meter or HUD looks from their game; our own Endesga 32 / 3D blocky style.
Text: no wiki or in-game text; paraphrase only.
Money and pressure: entry scrolls / keys bought with gems that money can buy; ten-packs; a paid portal for playing with friends; tournaments with entry tickets and big gem prize pools for the top 100; the WHEEL of fortune (a spin token, star tiers, rotating pet = gambling feel and limited-time pressure); VIP days or premium coins as prizes; pickaxe wear and paid repair kits; level gates on tiers or gear; a clan multiplier on a faucet; gemstones sold for gems in the mine; instant-kill traps; "one death voids everything" as the only mode; exclusive-forever monthly prizes; ladders of 1,000+ runs.
Lesson to keep from their mistakes: anything a run makes that can be sold will be botted; run currencies stay counters, only finished things trade, and only once the server runs the step (NW13).

## 8. STILL UNKNOWN
Pixel Worlds: what darkness does at light 0 beyond sight; mine run length; fish rarity percentages and weight ranges; whether a fishing collection or fishing level exists; current Netherworld changes after 16 Sep 2026; real player opinion on mining and fishing in 2026 (Reddit, Discord, YouTube not reachable). A 20-minute owner look in the game would answer most of it.
