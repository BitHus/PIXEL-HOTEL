# RESEARCH-DEEP-PIXEL-WORLDS: the three income activities, pets and structure (researcher, 1 Dec 2026)

Builds on RESEARCH-GROWTOPIA-PIXELWORLDS (not repeated: locks, gems, exchange, events). Patterns only; original names and art; no gambling.
Honest limit: the session network blocked the Pixel Worlds wikis (fandom, wiki.gg) and the press site for direct reading (host not allowed). Facts below come from search-result snippets of those pages. Where only remembered it says [memory]. No number is invented; numbers that differ between sources are said so.

## 1. Sources
- W1 Netherworld pages, [Fandom](https://pixelworlds.fandom.com/wiki/Netherworld) and [wiki.gg](https://pixelworlds.wiki.gg/wiki/Netherworld) (snippets): gems are carried out only through the exit gate; die and lose them unless the Gem Rescue perk (keeps 25%); find the 4 keys and exit by the gate to keep all; a kill gives 1-12 gems, chests 25-30 (versions differ); 8 monster types, each with its own attack, health, movement and drops; higher scroll levels make monsters evolve into stronger versions.
- W2 [Deep Nether](https://pixelworlds.fandom.com/wiki/Deep_Nether) (snippet): entered by consuming a Blood Scroll bought from the Nether Vendor (1,000 gems each, snippet); clear every monster without dying and exit = 10 Nether Embers; embers combine into Nether Stones that buy vendor items; named monsters drop gear (Abyss Walker armor and sword, Staff Caster a Nether Staff, Nether Wraith a Wraith Cloak).
- W3 [Clan Quests](https://pixelworlds.wiki.gg/wiki/Clan_Quests) and [Daily Quests](https://pixelworlds.fandom.com/wiki/Daily_Quests) (titles and one snippet only): a Netherworld Wraith miniboss clan quest rewards a Blood Scroll or Recall Magnet. Details not read.
- W4 Pets: [MMO Huts](https://mmohuts.com/?p=163622), [MMOBomb](https://www.mmobomb.com/news/pixel-worlds-gets-pets-encourages-players-exploit-monetary-gains), [Fandom Pet Guide](https://pixelworlds.fandom.com/wiki/Pet_Guide) (snippet; may describe an older version): 4 families (Gremlin, Bird, Bunny, Robot); you acquire, grow and evolve them; equipped ones trail you; feeding drives evolution; happiness depends on health, hygiene and hunger; petting once per hour or premium food raises it; they get dirty after an Adventure; on adventures level, happiness and obedience set the result; food and feeding gear are player-made and sold.
- W5 [Fan fishing guide](https://pacmenco.github.io/fishing.html) (snippet, unverified, maybe old): three catch categories; accuracy and combos raise the rare-fish chance; accumulated fish weight is spent on Experimental Mixture and Pet Food. A generic news page says fish have rarity, size and abilities (SEO filler, no numbers).
- W6 Relaunch: [press release](https://www.gamespress.com/Social-Sandbox-Game-Pixel-Worlds-Returns-as-a-Clean-Reboot), [MobileGamer.biz](https://mobilegamer.biz/pixel-worlds-and-tiny-troopers-maker-kukouri-sells-ip-to-social-first/): Kukouri sold the IP to Social First; clean reboot 31 Mar 2026 on Android, iOS and PC; progression and economy wiped, a fresh start for all; some staff are from the original team; a successor (Nexus Station) is in development.
- W7 [Steam page](https://store.steampowered.com/app/636040/Pixel_Worlds) (store text, via the earlier study P1): weekly fishing tournaments with prizes and gems; sell fish or craft better gear.
- Not found despite several searches: mining minigame specifics, rod and lure tables, fish sizes, mannequin/portal/wiring rules, veteran forum opinion. These stay [memory] or unknown.

## 2. The three income activities by mood
Pixel Worlds offers action (nether), balanced (mining) and relaxed (fishing) to earn gems (earlier study P7). All pay the same currency, so a player picks by mood and there is no "only way".
| | Nether (action) | Mining (balanced) | Fishing (relaxed) |
|---|---|---|---|
| Minute to minute | Enter a monster world with a gem bag; 8 kinds of monsters with their own attack and drop; hunt 4 keys; the exit gate banks everything [W1]. | [memory] dig blocks in a mining world for ore and gems; tool tier gates harder blocks; steady and low risk. Not verified. | Cast, wait for the bite, a timing/accuracy game; accuracy and combos favour rarer fish [W5, unverified]; fish are sold or become gear and pet food. |
| Risk | Lose the carried gems on death, softened by a perk (25%) [W1]. | None [memory]. | None. |
| Difficulty knob | Scroll level, monsters evolve [W1]; Blood Scroll for Deep Nether [W2]. | Tool tier [memory]. | Gear [W7]. |
| Reward shape | Gems per kill (1-12), chests, flawless-clear embers, named gear drops [W1, W2]. | Ore and gems [memory]. | Weight and rarity, tournaments [W5, W7]. |
Lesson: the nether's best ideas are the bag at risk with an exit gate that banks it, a paid difficulty scroll, and an ember for a flawless clear. Fishing's is the weekly contest. Mining is the calm middle.

## 3. What PocketBarrel has (grep, 1 Dec)
- Crypt: bag at risk, Leave banks (BRIEF 10); round 2 planned (3.2); rune gate inside 3.2; trophies 3.3. No difficulty tiers, no miniboss contract, no flawless reward.
- Mine: cave floors planned (PLAN-MINE-CAVES, 3.0), lift 3.5, metalworks 3.6. No sealed finds.
- Lake: fishing.ts bite and reel, fishWeight.ts, fishRecords, plaque C5. Bait exists ONLY as dormant skill stats in shared/data/skills.json (bait_saver, calm_hands, harvestBait, all live:false): there is NO bait item. No contest.
- Pets: pet.ts and petWorld.ts only walk, sit, sleep, follow (cat, code-art box). Treats are COMBO-COVERAGE idea 14, no build id. No outings.
- Trinkets, charms, a loadout before a trip: none (grep trinket/charm/amulet: no hit in shared/).
- Travel: innDoors.ts (fixed One Inn doors); no player-placed links.
- Dailies: commissions.ts, cravings.ts; swap one daily is 3.12.

## 4. Veterans: love and hate (thin evidence: earlier study P4, W4, W6)
- Love: social rooms, building, pick-your-mood income, pets as companions, weekly tournaments [W7]; the reboot is sold as a fresh start [W6].
- Hate: begging and punching others into lava (P4); pets used as a money engine (MMOBomb headline [W4]); a progress wipe [W6]; hygiene and hunger upkeep on pets reads as chores (my reading of W4).
- Rules we take: no chores on a pet, no player-to-player harm, no pet as a trade-farm, one soft currency kept safe.

## 5. Crafting, item levels, world-building, quests
Only [memory], not verified here: items carry a level requirement; wiring, portal, mannequin and display blocks exist; daily quests plus event tokens (study P8). We already cover display (C5), tool tiers (forge.json) and dailies (quests.json, 3.12). The real gap is player-placed links between OWN rooms (pick 8).

## 6. BUILD FOR POCKETBARREL (original; none built or planned; checked against PLAN-BUILD-ORDER, COMBO-COVERAGE, PLAN-MINE-CAVES)
Numbers are PROPOSALS. Gate = the balance test that must pass. Order = build order.

1. TRIP TRINKETS (Gem Rescue perk pattern). Two slots in the bag screen, filled before a crypt, mine or lake trip, with crafted trinkets: Rescue Pocket (death keeps 25% of the run bag, rounded down), Wick Charm (+1 light block), Long Line (lake bite window +1 s), Sure Pick (mine: first hit on a node counts double).
 - Rules: shared/src/trinkets.ts (equip, slots, effects), shared/data/trinkets.json { id, effect:{stat,value}, recipe }, read through skillRules.ts; Player.trinkets (2 ids). Gate: simulate:dungeon expected death loss with Rescue Pocket at least 60% of today's.
 - 3D/UI: bag panel two slots, itemCard text, small HUD icon in crypt and mine. Tests: equip, one per stat, death keeps floor(0.25 x bag), no unequip mid-run.
 - Size S-M. Save: optional field backfilled empty, no bump needed (as fishRecords). Tavern feed: recipes use tavern goods (an old tankard, a cooked dish). Order: after 3.1.
2. CRYPT SEALS (scroll level pattern, crafted instead of bought). Before a run burn a Seal of tier 1-3 made at the tavern: each tier raises enemy hp and loot rank by a fixed step, shown on the trip line; a flawless tier-3 clear (no death, floor cleared) gives one Hearth Ember. No gem fee.
 - Rules: shared/src/cryptSeal.ts, shared/data/seals.json (tier -> hp, rankMultiplier, xp), run.seal 0..3; ember in ledger reason 'seal'. Gate: gold per hour at tier 3 within 1.4x of tier 0 (simulate:dungeon); no tier beats the tavern hour (BALANCE_TARGETS).
 - Files: dungeon/run.ts, loot.ts, config/dungeon.ts, crypt entry card. Tests: deterministic per seed, ember only if flawless.
 - Size M. Save: optional run and Player.embers fields. Tavern feed: the Seal takes a cooked dish. Order: after 3.2 (needs round 2 and the roster; fulfils the parked "stackable difficulty" note with a gate).
3. EMBER TINKER. A small stall at the cellar door turning Hearth Embers into recipe pages and non-power decor (ember lantern, iron brazier, a named mug). Not gems, no trade, no refresh timer.
 - Rules: shared/data/tinker.json { item, embers }, shared/src/tinker.ts buy(state,id). Gate: nothing sells for gems; whole stock about 40 embers (about 10 tier-3 clears).
 - Files: api/progressApi.ts, catalog-card list in three UI. Tests: cost, pages once only, ledger. Size S. Save: counts only. Feed: decor and pages for the tavern. Order: right after 2.
4. WARDEN CONTRACT (Wraith miniboss clan-quest pattern). A commission of kind 'hunt' names a fixed miniboss (the Warden) on floor 3 of a tier-2+ run: one telegraphed move, drops one ingredient the menu wants (ghost pepper) and a keepsake page.
 - Rules: miniboss table in shared/data/dungeonThemes.json, commissions.ts kind 'hunt', step.ts spawn only with the contract. Gate: pay in the band of other commissions; no repeat money.
 - Files: step.ts, commissions.ts, one crypt model (L-ART). Tests: spawn only with contract, drop certain, windup inside the ENEMIES range. Size M + art. Save: commission kind, no bump. Feed: the ingredient. Order: after 2.
5. BAIT FROM THE KITCHEN. Make the dormant bait skills real: bait is an item crafted from crops and fish scraps, three kinds (crumb, worm, glow); each picks a fish FAMILY at a spot (the existing rank table still decides rarity). One bait per cast; bait_saver and calm_hands go live.
 - Rules: shared/src/bait.ts (bait -> family weight multiplier), shared/data/bait.json, fish.json gets `family`, fishing.ts optional bait. Gate: fish per hour with bait at most 1.25x without.
 - Files: fishing.ts, lakesideApi.ts, lake HUD bait chip. Tests: family weights, consumption, savers, no bait = old behaviour. Size M. Save: bag items, no bump. Feed: lets the chalkboard fish dish (3.9) be fished for on purpose. Order: after 3.9, with 3.10.
6. RIVAL ANGLERS WEEK (solo weigh-in, no server). A lake board shows three named NPC anglers, each with a fixed week-best weight for one fish family (seeded by the calendar week); beat all three once this week to get that week's keepsake (a pond lamp). No entry fee, no streak, a missed week costs nothing.
 - Rules: shared/src/anglers.ts weekSeed -> targets from fishWeight bands; optional Player.weekBest. Gate: targets inside the 5th to 80th percentile of the family's weight roll.
 - Files: quests.ts grant, lake board. Tests: same seed same targets, week rollover, one keepsake per week. Size S-M. Save: optional field. Feed: keepsake and the fish. The server weigh-in (ROADMAP line 113) later swaps NPCs for players. Order: with 3.10.
7. PET OUTINGS (Adventure pattern, no care meters). Send the cat (later more pets from Book rewards) out with one dish from the bag for 1, 4 or 8 real hours (also while closed); it returns with ONE find from a small fixed table per pet and a moment card. No hunger, dirt, death; a pet never gets worse.
 - Rules: shared/src/petOuting.ts (start, ready, collect; time passed in), shared/data/petOutings.json; dish rank lifts the find at most one step. Gate: value per hour at most 25% of a crypt hour; finds not tradeable.
 - Files: pet.ts, progressApi.ts, three/cat (walks out the door and returns). Tests: ready at time, one at a time, offline return, dish consumed. Size M. Save: optional Player.petOuting. Needs the cat art (COMBO-COVERAGE 14). Feed: seeds, herbs, spices for dishes; treats become the same dish choice. Order: after the cat art, with C4.
8. TRAVELLER'S WAYSTONE (portal pattern, OWN rooms only). A crafted block you place and name; use it to jump to any other waystone you own (tavern, realm rooms, lake). Guests still walk in the door.
 - Rules: shared/src/waystone.ts (floor cell, max 6, travel = existing room switch with door arrive), furniture data. Gate: no resource effect; never to other players (griefing-safe).
 - Files: roomsApi.ts, innDoors.ts reuse, three world transition, one model. Tests: cap, name max 16, no travel with a tray. Size M. Save: furniture only. Feed: fewer walks, the tavern stays the hub. Order: after block-world S3.
9. SEALED STONES (reveal-first geodes). Cave floors drop a few Sealed Stones (plain, banded, glittering); the card lists the exact outcomes of that tier before you pay a fixed forge fee.
 - Rules: shared/data/sealedStones.json { tier, gives:[...] }, shared/src/sealedStones.ts open(state,id); rng only picks among outcomes shown beforehand. Gate: every tier positive value for its fee (never pay-for-chance, FA warning); see owner question 3.
 - Files: caveGen node kind, forge UI, itemCard. Tests: outcomes only from the card, fee, no reroll. Size S-M. Save: bag items. Feed: gems for decor and tap fronts (3.6). Order: after 3.6.
10. FIELD NOTES (monster pages) and EXIT CARD. A Book page per crypt and mine creature fills as you see its move, learn its drop and reach a count (third line = a recipe or decor page, never power); and the exit card says what is in the bag "for" (iron: 4 of 5 bars) and what dying here would lose.
 - Rules: book.ts rows by enemy id, thresholds in bookRewards.json; shared/src/exitCard.ts pure summary from 3.1's trip line. Files: book.ts, cryptHud3d.ts, mineHud3d.ts. Tests: first sight, thresholds once, summary strings. Size S-M. Save: optional Book counters. Feed: shows which items the tavern needs; parts become dishes (3.7). Order: with 3.1 and 3.3.

## 7. Owner questions (max 3)
1. Seals (pick 2) add a difficulty ladder before crypt runs: OK if tier 3 never pays more than about 1.4x tier 0 and no entry ever costs gems?
2. Pet outings (pick 7): OK that pets bring real ingredients while you are away, capped near a quarter of a crypt hour, with NO care chores ever?
3. Sealed Stones (pick 9) show tier and possible outcomes before paying, then one random pick among those: acceptable, or must it be fully deterministic (no random at all)?

## 8. Rejected from Pixel Worlds
- A Blood Scroll bought with gems: an entry fee in the soft currency with loss risk feels like gambling; we craft a Seal instead.
- Pet hygiene and hunger meters, pet selling as a money engine (W4): chores and a money engine.
- Daily bonus spin, wager PvP, lava punching: gambling or griefing (standing rules).

## ROUND 2 DEC (researcher, 2 Dec 2026)
HONEST LIMIT: WebFetch failed again (DNS not allowed) for pixelworlds.fandom.com and steamdb.info; steamcommunity.com, store.steampowered.com, wiki.gg, reddit and YouTube were not fetchable either (only search snippets). docs/research-shots/pixel-worlds/ does not exist (no pictures to view). 5 searches ran. PC TODO: allow pixelworlds.fandom.com, pixelworlds.wiki.gg, steamdb.info, steamcommunity.com, store.steampowered.com, reddit.com, then re-run for hard numbers.

### Sources (snippets)
- [Steam News 1.0.8](https://store.steampowered.com/news/app/636040/view/4041374038290232312): summer questline + quest character; worlds with "free collectables" cannot be traded.
- [Steam News 1.1.0](https://store.steampowered.com/news/app/636040/view/4041374038290232124): item info screen reworked.
- [1.2.6 August update](https://steamcommunity.com/games/pixelworlds/announcements/detail/1708440754696110425): 50+ new daily quests.
- [1.4.0 Wiring](https://steamcommunity.com/games/pixelworlds/announcements/detail/1611640632614685724), [MMO Huts video](https://mmohuts.com/video/pixel-worlds-update-1-4-0-wiring-summer-update/): wiring added as a summer feature (details not read).
- [SteamDB 31 Mar 2026](https://steamdb.info/patchnotes/22546100/): "Pixel Worlds is Back": full restart, item LEVEL REQUIREMENTS, new languages; later April balancing; Update 2.1.28 (Oct 2026): setting for showing email/username back in the client UI; 2.1.41: item info opens from everywhere an item is listed, untradeable community items can no longer be picked up by others.
- [SteamDB quest note](https://steamdb.info/patchnotes/15211074) / 15110045 (undated, snippet): leaving the quests popup clears the highlight of selected quests; combat quests give one random pet with no duplicates until all are collected; pets can be levelled; WEEKLY quests added and can be auto-completed while dailies keep priority.

### Findings
- Quests: dailies grew to 50+ variants over versions (a big pool keeps days different); weeklies sit beside dailies; a quest can be SELECTED and highlighted (tracked) in the popup.
- Item info is one shared card reachable from every list (bag, trade, shop). We have the item card (2.x); gap is "open from everywhere".
- Untradeable flag stops OTHERS picking the item up: relevant to our ROOM DROPS (noDrop) and claw prizes (noDrop/bound).
- Pet reward from quests, no duplicates until the full set: a collection pacing pattern that is not a gamble (a shuffled bag, not a roll).
- Relaunch lesson: item level requirements gate gear by player level; we have level gates on skills and mine, not on gear display.

### New ideas (original; grep-checked against PW1-10, F-PW, COMBO-COVERAGE: none present)
PW11 TRACKED ORDER PIN: pick up to 2 commissions/quests/guide steps to pin; the top bar shows their progress line and a world marker; unpinning free. Pure pin list in quests.ts, UI only. S. Feed: aims play at the tavern's needs.
PW12 BIG DAILY POOL, SMALL DAILY SHOW: a pool of 40+ tiny daily tasks (cook 3 stew, harvest 5 carrots, pour 2 perfect), 3 shown per day from a seeded shuffle that never repeats within a cycle; weekly 1 bigger task; pays gems within the commission cap. M. Overlaps 3.12 swap-one-daily; build as its data pool.
PW13 SHUFFLE-BAG COMPANIONS: companion/pet unlocks (cat, dog, crow, rabbit...) come from milestones in a seeded shuffled order, no duplicates until the set is done; no roll shown, no purchase. S-M. Feeds PW7 outings (needs more than one pet).
PW14 ITEM CARD EVERYWHERE: the same item card opens from bag, trade window, catalog, commission board, recipe, order chip (long press); shows "not tradeable" and why. S. Feed: fewer dead ends in the trade/market.
PW15 NO-PICKUP FLAG FOR OTHERS: noDrop/bound items placed in a shared room (later online) stay owner-only, shown as a small lock tag on the floor drop. S. Gate for online O4+. Feed: safe claw prizes and keepsakes.
PW16 CAPPED WIRING LITE: 3 tiny logic pieces (lever, lamp/door, repeater) so a showroom can have a lit sign or secret cellar door; no power or speed advantage, max 12 wires per room. M. After block-world S3 and C5. Feed: tavern show pieces.

### Rejected this round
Random pet drop with duplicates as a pull (chance purchase), item level requirements that block using decor, a gem fee for tracking quests.

## R4 REFERENCE NUMBERS read 3 Dec (PC; pixelworlds.wiki.gg answered one fetch)
- DAILY QUESTS: up to 3 at a time, 3 new every 4 h (2 h with the Quest Hoarder perk), claimed at PIXELSTATION; rewards XP / gems / byte coins / items, e.g. 250 XP, 500 gems, 3,000 gems + 2,500 XP [s: https://pixelworlds.wiki.gg/wiki/Daily_Quests].
- (R5 below now has world size, bag slot costs, fishing; still unverified: drop rates, block prices.)

## R5 REFERENCE NUMBERS read 3 Dec late (PC researcher; pixelworlds.wiki.gg answered Worlds, Inventory, Fishing, World_of_the_Week, Clans). REFERENCE only, patterns not numbers.
- WORLD: 80 x 60 blocks, bottom 3 rows unbreakable (bedrock/lava) so 57 workable; entrance portal at the centre (41 from left, 31 from top); 27 underground layers (soil, gem soil, granite, obsidian, marble, lava only below layer 17); name 2-15 chars, first a letter [s: https://pixelworlds.wiki.gg/wiki/Worlds]. (Ours: realm y 24 cap, bedrock/lava never break: same pattern.)
- LOCKS: partial claim locks (small/medium/large) vs full world locks; Minor Rights (summon, kick, ban, edit signs/doors/portals, no chests) vs Full Rights (build, chests, wiring); only the owner kicks/bans all. DECAY of unvisited worlds: newbie lock 30 days, small/medium/large 90, world lock/platinum 365, clan lock never; only the owner logging in resets it [s: Worlds].
- 14 WORLD TYPES to tag a world (Trade, Platformer, Farm, Hang Out, Info, Story, Pixel Art, Work, Unfinished, PvP, Storage, Collection, Fishing); rating needs player level 20+; 10 background orbs + 8 weather globes bought with gems; dynamic event worlds are never saved (items and edits lost) [s: Worlds].
- INVENTORY: starts 10 slots, max 150, quick bar 3 slots (fist, wrench, last used). First three steps free (to 30), then gem price per +10 slots: 1,500 / 5,000 / 7,500 / 10,000 / 15,000 / 25,000 / 50,000 / 75,000 / 100,000 / 150,000 / 200,000 / 250,000 (about 889,000 total, my sum). Global chat message costs 5,000 gems [s: https://pixelworlds.wiki.gg/wiki/Inventory].
- FISHING: weekly tournament Fri 08:00 to Sun 08:00 GMT, 3 cups (Baby / Fisherman's / Pro, Pro monthly), each with an entry ticket; top 100 per cup paid gems: 1st 60k / 120k / 250k, 2nd 40k / 80k / 150k, 3rd 20k / 40k / 100k [s: https://pixelworlds.wiki.gg/wiki/Fishing]. Rods: 4 metal lines x 3 upgrades (Basic > Fine > Flawless > Superior), each step costs gems (4k..128k) PLUS 50 of a fish + junk items (boots, anchors, pearls, rings), so fishing feeds its own tool upgrade. Lures are consumed win or lose; 20+ lures each with a catch chance tier (Medium / Good / Great / Excellent / Awesome) for named fish; connected water amount raises catch frequency; reel = keep the fish on a green circle to fill a bar [s: Fishing]. Page text had a count mismatch (4 rod types vs 6 listed): the prize row for 51st-100th may be misaligned.
- WORLD OF THE WEEK: players submit in Discord, devs shortlist 3 each Monday, vote to Thursday end, winner Friday; prize = a trophy item + featured spot in the Top Rated tab and in the hub; final votes 108 to 1,059 [s: https://pixelworlds.wiki.gg/wiki/World_of_the_Week].
- CLANS: create 200,000 gems, level 25+, owned world; 10 clan levels, each +5 member slots, level cost 200k gems / 250k xp up to 5M gems / 100M xp; perks per level: daily gem bonus 50..500, small xp bonus up to +5%, cosmetics, +% on specific activities; ranks Rookie > Member > Veteran > Elder > Co-Leader > Leader; clan quests refresh every 24 h; personal reputation capped by clan level [s: https://pixelworlds.wiki.gg/wiki/Clans].
- OUR READ: (1) free first slots then a steep ladder is a gem sink we do NOT copy (storage stays earned/crafted). (2) fishing upgrade needs caught fish + junk = good closed loop, see inbox R5-2. (3) decay timers punish absence: we never delete a world, at most dim a "quiet" tag.

## R6 (4 Dec, PC researcher): daily bonus, quests, gems, Byte Coins, trade; REFERENCE only
Method note: pixelworlds.wiki.gg/api.php (allpages with apprefix) works; no page named Auction House, Trading, Drop Rates (all 404, apprefix Auc/Trad/Drop empty). The only trade texts are Byte Coins, update blog 1.0.8 and official rules. Real titles: Daily Bonus, Daily Quests, Gems, Gems & Coins, Byte Coins, Shop.
- DAILY BONUS [s: https://pixelworlds.wiki.gg/wiki/Daily_Bonus]: ONE free wheel spin per 24 h at PIXELSTATION (mobile: an ad for another try); prizes rotate monthly; a grand prize per month (cosmetic, e.g. wings or a hat; past ones only via trade = scarcity); VIP gets its own wheel + grand prize. No streak, no odds listed.
- DAILY QUESTS [s: https://pixelworlds.wiki.gg/wiki/Daily_Quests]: 3 quests every 4 hours (2 h with the Quest Hoarder perk), hold max 3, may cancel (replacement after the timer); rewards xp, gems, Byte Coins, items, claimed at PIXELSTATION; largest gem reward 15,000 (rare), 4,000 typical top; no streak.
- GEMS [s: https://pixelworlds.wiki.gg/wiki/Gems]: gem drop values blue 1, cyan 5, purple 20, green 50, red 100; sources: breaking blocks/backgrounds/props, fishing, mining, monsters, gem pouches (puny/fine/luxurious), quests, ad TV, clan daily gems, VIP 4,000 a day; gems buy shop items, global messages, rod and pickaxe upgrades.
- REAL-MONEY (reference only, we never sell gems): [s: https://pixelworlds.wiki.gg/wiki/Gems_%26_Coins] $1.73 = 10,000 gems up to $51.06 = 600,000 gems; Byte Coins $1.15 = 1,000 up to $16.24 = 25,000. Cheaper per unit when bigger (gems about $0.17 down to $0.09 per 1,000).
- BYTE COINS [s: https://pixelworlds.wiki.gg/wiki/Byte_Coins]: premium currency that REPLACED World Lock as the main trading currency on 16 Jun 2021; earned by trading and PWE Terminal sales, small amounts from quests/achievements/wheel/wishing well. PWE Terminal fees and limits NOT on the page (unverified). Lesson: a bought trade currency moves the whole economy toward paying; we keep gold bought-only and OFF until the server owns the wallet.
- TRADING RULES [s: https://socialfirstgames.theymes.com/hc/en/pixel-worlds/articles/game-rules-2, search snippet]: officially nothing may be bought/sold for real-world value; in-game trading, investing and price negotiation are called normal play. Update 1.0.8 blog: worlds with free collectables cannot be traded (a no-bait rule).
- OUR READ: (1) one daily free spin with a monthly rotating GRAND PRIZE gives a reason to return without a streak penalty: fits our "no timers/limited offers" only if the prize is not exclusive-forever; ask owner. (2) quests 3 at a time with a refill timer + cancel = we already have dailies; the CANCEL + refill-after-timer is a cheap fairness add. (3) Rarity-value ladder of gem drops 1/5/20/50/100 is a nice readable colour code.
- Still unverified: Auction House (no such wiki page found, maybe only in-game), drop rates per block, real PWE Terminal tax.
