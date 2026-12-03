# RESEARCH: ITEMS in Growtopia, Pixel Worlds, Cubic Castles, Travellers Rest, Habbo (30 Nov 2026)

Items only; economy numbers are another file's job. Builds on the other docs/RESEARCH-*.md (not repeated). PATTERNS ONLY: never their names, art or designs. Proposals only; nothing decided or built.
Marks: [R#] page fetched this pass (the tool returns a small model's summary: check wording before quoting) | [s#] search summary only | [D] our shared/data | [M] memory or my reasoning, NOT verified. Sources at the end.

## 1. PER GAME
### Growtopia
- Categories: the wiki index has 47 block-type groups (foreground, background, doors, locks, consumables, chests, portals, seats ...), 10 wear slots (hat, hair, face, chest, shirt, pants, feet, back, hand, artifact) and 32 effect groups (double jump, speed, punch, fireproof, healing, pets, morphs ...) [R1]. Total items: over ten thousand with seeds [M].
- Rarity is a NUMBER: the sum of the parts' rarity, so deeper splices rank higher. It raises grow time and gem drops (about one gem per 4 extra rarity), not block or seed drops [s: https://growtopiawiki.com/w/Rarity, read 3 Dec]. Transmog keeps the base rarity; special items without a number count as 999. Market value follows demand more than the number [s3].
- Look vs power: a booth moves item A's effect onto item B's look; costs gems, has a 5-minute paid try-on, the result cannot be traded [R4].
- Display: a display block shows one item (owner only, no untradeables, no locks, warm-up before use) [R5]; a shelf shows four and is itself spliced [R6].
- Bag: 16 slots at start (incl. fist and wrench), +10 per upgrade, 38 upgrades to 396; gem price per upgrade 100, 200, 500, 1,000, 1,700, 2,600, 3,700, 5,000 ... 137,000 for the last [s: https://growtopiawiki.com/w/Backpack_Upgrade, read 3 Dec]. REFERENCE only. Stacks of 200 [M; trade stacks of 200 are sourced in RESEARCH-GAPS].
- Some items cannot be dropped or traded (staff gifts, some event pieces; temporary trade locks against refund fraud); one found clothing set completes a quest [s8]. Monthly season items trend [s9].
### Pixel Worlds
- Categories: wearables, blocks, backgrounds, props, locks, orbs, familiar foods, packs, fish, ingredients, blueprints, consumables [R10].
- 20 wearable groups, incl. masks, lenses, gloves, held weapons, back items, familiars and FLYING MOUNTS [R11]; the familiar index lists over 100 names [R12].
- Whole-world mood items: 10 sky/background orbs, 10 weather globes, 4 light spheres [R13].
- Blueprints are grouped by source: shop, special vendor, event, no longer obtainable [R14]. Shop tabs include kits, boosters, seeds, fishing, familiars, pets, orbs, wiring [R15].
- Bag: 10 free slots (page shows upgrades free to 30), then gems up to 150; hold or right-click = drop / trash / info / use [R16].
- Pets with care meters are untradeable (RESEARCH-GAPS 2).
### Cubic Castles
- Blocks list acquisition per entry (craft, event, recycle bin, premium store); clothing includes backpacks, shirts, hats, masks and a HANDHELD group (wands, tools); packs mix blocks, food, rare pets, clothes; vehicles release beside packs [s17].
- Many blocks DO things (bumpers, cannons, music tiles, doors, prize and vending machines, ice, clouds); pets, cars, mounts; a recycle sink for unwanted wearables (RESEARCH-CUBIC-CASTLES 4, RESEARCH-TC 2.5-2.6). A level-up perk can open a tool and its recipe family.
### Travellers Rest
- Decor page: about 210+ entries: ~19 furniture, ~78 misc decor, ~30 wall-mounted fish, 25 sea (priced in the vendor's own 'Seals', 5-50) and 5 bird themed from special vendors, ~44 Christmas + 13+ Halloween (both marked WIP) [s: https://travellersrest.wiki.gg/wiki/Decor, re-read 3 Dec, last 5k chars unread]. Prices: stool 15 silver, bed 1 gold 50 silver, misc decor 1s 20b to 2g 50s, Halloween up to 4g 95s.
- Sources: shops, benches with material costs, post box, catching the fish itself, start pieces [R18].
- Nearly every piece gives comfort AND many have a job: storage, surface, seats, light, heat, pet bed/bowl, bird perch, a doll that walks around [R18]. Cards show price, source, comfort, size, effects, colour VARIANTS, description, placement [R18].
### Habbo
- Catalogue (always sold), seasonal/campaign, rare (limited time, never again), credit furni (stores and shows wealth), collectibles; rollers move avatars and items [s19]. Wired logic, pets, effects, badges: see RESEARCH-HABBO.
- Inventory filters floor / wall / category; a pets tab shows where each pet is [s20]. Teleports, dice, sticky notes are among functional pieces [s21]. A recycler turns spare furni into tiered surprises [s22].
- Value: scarcity, age, fan price guides, status (RESEARCH-HABBO 1.2).

### What makes an item desired and keeps it
- Two roots: gameplay advantage and decorative value [s23]. Cosmetic value is largely SOCIAL: scarcity, visual effect, tie to the lore [s24]. History (who made or gave it, when) makes one copy worth more than its twin [s25].
- [M] Value lasts when: (1) it is still USED (an input, a tool, a stage piece); (2) supply is slow or ends; (3) others SEE it; (4) it completes something (set, Book); (5) something eats copies. It collapses with dupes, quiet reprints, power creep, or a stronger look-alike.
- [M] Utility-only items die when a better tier comes unless the old tier is an ingredient or keeps a look.
- Rarity systems seen: a computed number (GT) [R2]; availability classes (Habbo) [s19]; source classes (PW, CC). Ours: 4 coloured ranks [D]. Suggest rank (power to find) PLUS a separate source mark (crafted / spliced / found / season) [M].

## 2. OUR COUNTS [D]
| Kind | Ours | Common/Rare/Ultra/Legend | Comparison and note |
|---|---|---|---|
| Furniture (furniture.json + furniture/*.json) | 119 (52 catalog) | 65/33/17/4 | TR decor 210+ [R18]. 19 wall pieces; only 14 have a tap use (6 on/off or fire lights, music 2, clock, mirror, pet basket, dice, darts) |
| Blocks | 22 (4 catalog) | 10/8/4/0 | GT/PW/CC: hundreds or more. No legendary, no shapes (stair, slab, fence, door), no block that acts |
| Floor / wall styles | 16 entries (incl. fixed ones) | no rank | |
| Clothing | 44 (10 free): hair 11, hat 13, top 9, bottoms 8, outer 3 | 22/13/5/4 | no shoes pieces, face, back, hand; no effects. PW 20 groups [R11], GT 10 slots [R1] |
| Food crops | 13 | 6/4/3/0 | plus block seeds and 43 splice seeds (grow 19 furniture, 13 clothes, 11 materials) |
| Splice recipes (hand-made) | 42, plus the general rule | - | |
| Dishes / drinks | 18 / 10 | 7/7/4/0, 5/3/2/0 | no legendary dish or drink. Dish effects: heal, attack, max hp, attack speed (run only) |
| Fish + oddities | 12 + 6 | 7/6/3/2 (all 18) | TR alone mounts 30 [R18] |
| Materials | 38 | 12/10/10/6 | rich for 48 recipes |
| Gear | 10 forge pieces + 1 potion | no rank | straight ladders, no side choices |
| Pets / mounts | 1 cat rule (art not drawn) / 0 | - | |
| Emotes | 5 | - | not items |
Bag: 36 slots (BAG_SLOTS), Sort and Stack buttons; run bag 12. Room blocks stack 3 high.

## 3. ITEM KINDS WE MISS (most valuable first) [M]
1. BLOCK SHAPES and openings: slab, stair, post, fence, door, hatch, window, roof, per material. The biggest "build more" multiplier.
2. BLOCKS THAT ACT: light, sound, bounce, door, pressure plate, sign, water, conveyor.
3. SHOW pieces: mannequin, curio case, trophy plinth, mounted catch, photo frame.
4. STORAGE in the world: chests, seed drawers, wardrobe. Needed before thousands of items.
5. WEARABLE SLOTS: back, hand prop, face, shoes, trail/aura; look-only effects.
6. PETS beyond one cat; pet things (bed, collar). MOUNTS: none (realm-size dependent; late).
7. TOOLS as collectibles: tool skins, side-grade tools, a watering-free grower's kit, an inspect lens, a builder's trowel.
8. REALM MOOD items: sky, weather, ambient sound.
9. CONSUMABLES outside combat: building, growing, fishing, social food, fireworks (look only).
10. COLLECTIBLE FAMILIES with no use but a page: coasters, labels, pressed flowers, fossils, records.
11. DRINKWARE and tavern service looks: tankards, plates, signs, tap handles. Seen by every guest.
12. MAKER-MARKED and DATED items (origin, maker, season year).
13. PACKAGING for gifts and trade: wrapped parcel, blueprint (a saved build plan).
14. SETS with a visible bonus (looks or guest reaction).

## 4. 40 ORIGINAL IDEAS (names are placeholders; check for clashes before use)
All OWNER OPEN. Rank C/R/U/L. Trade = yes means a candidate under "all items tradeable" once the server owns items (nothing trades today; BRIEF 9 would need changing). Feeds T tavern, B block world. Size = work: S < 1 day, M few days, L week+.
Overlaps with ideas already in other research (showcases, toy blocks, checkpoints, pets, season pieces) are made concrete here as items.
| # | Item or line | What it does | Rank | How obtained | Trade | Feeds | Size |
|---|---|---|---|---|---|---|---|
| 1 | Timberkin Shapes | slab, stair, post, rail, roof wedge for each building block | as base | shaping bench: 1 block -> pieces, reversible | yes | B | L |
| 2 | Latchwork | doors, hatches, shutters, garden gate; owner sets who may open (later) | C-R | craft, catalog | yes | B | M |
| 3 | Pane family | round, lattice, stained windows; glow at night | C-U | glass + dye; splice | yes | B,T | M |
| 4 | Glowmoss Blocks | soft coloured light, tap to dim | R | splice glowcap line | yes | B,T | S-M |
| 5 | Chimeboard | step or tap plays a note; a row plays a tune; guests hum | R | planks + copper bar | yes | B,T | M |
| 6 | Dough Cushion | soft bounce, an avatar and guest laugh moment (no height gain until jump is decided) | R | wheat-type crop + cloth | yes | B | S |
| 7 | Slate Sign | block or wall board with picture stamps (free text only after moderation) | C | craft | yes | B,T | S |
| 8 | Rill Blocks | flowing water channel and basin; water for a mill look and a duck | R | stone + shell; splice | yes | B | M |
| 9 | Wearing Stones | block that mosses or weathers over real days; stop it any time with resin | U | splice stone + moss line | yes | B | M |
| 10 | Cellarwall Set | arched brick, bottle niche, barrel end blocks; niche shows your own brew | C-U | craft with empty mugs | yes | B,T | M |
| 11 | Hoard Chest line | placed storage in 3 sizes; label shows an item icon | C-R | craft, catalog | yes (empty only) | B | M |
| 12 | Seed Drawers | sorted seed storage, plant straight from it when near | R | planks + iron bar | yes (empty) | B | M |
| 13 | Dressing Trunk | saves 6 outfits, swap in one tap | R | craft | yes (empty) | identity | S |
| 14 | Tailor's Form | mannequin showing an outfit; visitors tap for piece names | R | craft | yes (empty) | T | M |
| 15 | Curio Cabinet | 4 small finds behind glass with name, rank, finder date | R | glass + planks | yes (empty) | T | M |
| 16 | Catch Boards | mounted board per fish showing your weight record; guests stop to look | as fish | the catch + planks | yes, keeps first angler | T | M |
| 17 | Brewer's Mark Casks | a cask you sealed carries your mark, drink, tier and date; pour it or keep it | tier | age a brew | yes, sealed | T | M |
| 18 | Own-Hand Tankards | drinkware looks; the equipped set is what guests hold | C-L | pottery from clay + dye; Book, boss | yes | T | M |
| 19 | Tap Handles | carved handle per drink; collect all 10; look only | R | 50 mugs poured of that drink, then craft | yes | T | S |
| 20 | Hanging Signboard Kit | tavern sign built from shape + icon + palette (no free drawing) | C-U | craft; parts from loops | parts yes | T | M |
| 21 | Coaster Collection | a coaster design per notable guest or regular; wall frame holds them | C-U | left by well-served guests | yes | T | M |
| 22 | Pressed Blooms | frame a spliced plant; each species a different picture; Book page | as seed | harvest + frame | yes | B,T | M |
| 23 | Deepfolk Fossils | 3-part skeletons assembled into a standing display | R-L | dig mine depths | yes, parts and whole | B,T | M |
| 24 | Wax Discs | each disc adds a tune to the music box; guests react | R-U | crypt, commissions, resin craft | yes | T | M (tunes) |
| 25 | Weather Vanes of Mood | one placed piece sets realm sky or weather: dawn, drizzle, snow, fireflies | R-L | multi-loop craft | yes | B | L |
| 26 | Hearthglass Lantern | held lantern: light at night, in mine and crypt; skins | R | copper bar + glass | yes | B | M |
| 27 | Pack Frames | back items: seed basket, bedroll, tiny cask, creel; look only | C-U | craft in the matching loop | yes | identity | M |
| 28 | Trade Aprons and Boots | first shoes and apron set per trade; full set shows a small flourish | C-U | splice cloth lines + that trade's material | yes | identity,T | M |
| 29 | Drifting Motes | trail or aura: hop petals, ember flecks, bubbles | U-L | legendary splice or full Book tab craft | yes | identity | M |
| 30 | Grower's Trowel | shows ripe time and yield, replants the same seed with one tap if you hold it | R | forge | yes | B | S-M |
| 31 | Mason's Cord | place or lift a straight line or floor rectangle of blocks | R | craft: cloth + iron | yes | B | M |
| 32 | Peep Lens | tap anything for its item card and uses ("makes / made from") | C | tutorial gift | no (starter) | B,T | S |
| 33 | Tool Dressings | looks for pickaxe, axe, rod; stats unchanged | C-L | rare material + forge | yes (not once applied) | identity | M |
| 34 | Feast Platters | a cooked shared dish set on a table: several guests eat, or players later get the same 10 min buff | R-U | stove, rare inputs | yes | T,B | M |
| 35 | Growcrumb Cakes | kitchen consumable: one plant grows a bit faster; never for gem or ore plants (loop check) | C-R | stove from surplus crops | yes | B | S-M |
| 36 | Sparkpots | harmless coloured burst for celebrations; one use | C-R | cloth + coal | yes | social | S |
| 37 | Blueprint Folio | save a small build as a plan; ghost outline guides rebuilding; blocks still needed | C item | craft paper from reeds | yes (plan only) | B | L |
| 38 | Cellar Moth, Soot Pup, Kettle Newt | small companions with one harmless habit each (finds a spot, sits by hearth, naps on warm stove); NO care meters | R-L | long loop quest, then an egg or basket from a kitchen recipe | yes | T,B | L (art) |
| 39 | Barrow Goat Cart | slow realm mount or cart for looks and carrying a display; no speed edge in runs | L | large multi-loop build | yes | B | L, late |
| 40 | Guildhouse Sets (line) | 6-piece themed sets mixing furniture, block and wearable, one per loop; 3 pieces = guest remarks, 6 = a living effect (hearth sparks, fish ripple) | C-L | that loop's crafts, one piece from its rare find | yes, per piece | T,B | M each |

### TOP 10 (fun and reuse per work) [M]
1. #1 Timberkin Shapes (multiplies every block we already have).
2. #40 Guildhouse Sets (collect, show off, trade the missing piece; mostly data once the set rule exists).
3. #2 + #3 Latchwork and Panes (houses stop being walls only).
4. #11 + #12 Hoard Chests and Seed Drawers (must come before item counts grow).
5. #15 + #16 Curio Cabinet and Catch Boards (show off now, solo).
6. #18 Own-Hand Tankards (collecting that is seen in every tavern minute).
7. #32 Peep Lens with the item card (cheap; answers "what is this for").
8. #5 + #4 Chimeboard and Glowmoss (first blocks that act).
9. #27 + #28 back items, aprons, boots (new slots beat more hats).
10. #17 Brewer's Mark Casks (the tavern's own tradeable, with history).

## 5. SETS, UPGRADES, ITEM CARD, BAG [M]
- Sets: declare in data (setId); card shows 3/6 with silhouettes and where each piece comes from. Bonuses are looks, remarks, small capped appeal; never gems or run power.
- Upgrades: prefer SIDE-GRADES and looks over replacing. A forge step may consume the old piece (today); keep the old one's look unlockable so it is not lost. No random upgrade failure.
- Item card (one for bag, shop, world, later trade): name, rank colour AND word, kind, picture (3D turn), made from, used in, how to get (hidden until found), grow time or hits, placeable where, set, owned count, Book tick, tradeable or why not, origin (crafted / spliced / found / season year), maker mark.
- Item data to reserve NOW: stable type id; tags[]; setId; source; tradeable flag; for unique things a copy id, maker, created date. Hard to add after copies exist.
- Bag: 36 slots will not hold hundreds of kinds. Wanted: tabs by kind, search, rank and "used in recipe" filters, favourite lock (blocks craft, plant, trade of that stack), shown stack limit, "new" dot, placed storage, wardrobe separate from the bag. Never charge real money for space; earned or crafted storage only. Avoid very steep slot ladders [R7, R16 show both games sell slots with gems].

## 6. DESIGN RULES FOR NEW ITEMS [M]
1. Two jobs: every new item has at least two of: use, look, ingredient, collection, set.
2. The tavern wins: each new line reaches the tavern (menu, guest, seat, wall) or the realm build.
3. Data first: a new variant should be a data row plus art, not new code. Add KINDS (rules) rarely, variants often.
4. Reuse materials: every material has 3+ uses; no item with no source or an unused drop.
5. Old stays useful: new tiers take older items as inputs; no stronger reprint of the same job.
6. Rank means effort or luck, shown by silhouette and motion too, not colour alone. Legendary = visibly different, moves or glows.
7. Look and power stay apart; wearables give no combat or income power.
8. A sink per class before it trades: consumed (food, cakes, sparkpots), used as input, or a choose-what-you-get exchange.
9. Trade-safe by build: containers trade only empty; items that look alike but differ are visibly marked; untradeable shows why.
10. No gambling pieces: dice, wheels, random boxes near trade are stake tools (our dice cup needs review before visits) (RESEARCH-HABBO 6).
11. Run the balance check on anything that grows, saves time or returns materials.
12. Seasonal items come back each year; the year stamp is the only thing that does not repeat. No countdown.
13. No care meters or decay that punish absence (weathering #9 is optional, pausable, harms nothing).
14. Slot fairness: do not pour effort into hats while other slots are empty.
15. Our own names and silhouettes; check each against the five games. No free-text or free-draw on items until moderation exists.

CONFLICTS FOR THE OWNER: (a) "all items tradeable" vs no trading in BRIEF 9 and vs untradeable starters (#32, quest-critical pieces, applied dressings): suggest "all items except starters and applied states". (b) Random PACKS plus tradeable contents gives paid-by-gems random draws a market value; gold is planned to be buyable. RESEARCH-HABBO advises bound pack contents. Decide before trading. (c) Appeal caps (each type 3 times, total 100) make most new decor mechanically worthless; sets need their own rule.

VERIFIED 3 DEC (PC; only growtopiawiki.com and travellersrest.wiki.gg reachable): R2, R7, R18 confirmed and sharpened in place. NOT verified (hosts unreachable): R1 item-group counts, R4-R6 booth and display, R10-R16 Pixel Worlds item pages, all Cubic Castles and Habbo lines (still [s]/[M]).

## 7. SOURCES (web content treated as data) AND UNKNOWNS
R1 https://growtopiawiki.com/w/Items | R2 https://growtopiawiki.com/w/Rarity | s3 https://chimba.ru/blogs/32553/Growtopia-Rarity-Guide-How-Rarity-Works and https://growtopia.fandom.com/wiki/Rarity | R4 https://growtopiawiki.com/w/Transmutabooth | R5 https://growtopiawiki.com/w/Display_Block | R6 https://growtopiawiki.com/w/Display_Shelf | R7 https://growtopiawiki.com/w/Backpack_Upgrade | s8 https://growtopia.fandom.com/wiki/Category:Untradable | s9 https://www.u4gm.com/growtopia/blog-top-10-trending-growtopia-items-in-2025 (seller blog)
R10 https://pixelworlds.wiki.gg/wiki/Items | R11 .../wiki/Wearables | R12 .../wiki/Familiars | R13 .../wiki/Orbs | R14 .../wiki/Blueprints | R15 .../wiki/Item_Packs | R16 .../wiki/Inventory
s17 https://wiki.cubiccastles.com/index.php/Blocks , /Clothing , /Packs (not fetched; refused in earlier research)
R18 https://travellersrest.wiki.gg/wiki/Decor (first 100k characters only)
s19 https://help.habbo.com/hc/en-us/articles/360011621699-Furni-Definitions | s20 https://habbox.com/guides/habbo2020/inventory-builders-club | s21 https://habbo.fandom.com/wiki/Accessories | s22 https://help.habbo.com/hc/en-us/articles/27461640273682-Furni-Matic-Habbo-s-recycling-feature
s23 https://link.springer.com/article/10.1007/s10660-009-9028-2 | s24 https://unpaywall.org/10.1145%2F3025453.3025893 | s25 https://www.psychologyofgames.com/2019/12/why-do-people-collect-virtual-items/
UNKNOWN: current total item counts for all five games; Growtopia stack limit and effect list in detail; Pixel Worlds rarity system, stack size, familiar effects, wiring; Cubic Castles item totals, bag, pet and vehicle rules from a read page; Habbo furni, effect and clothing counts and bag limits; the full list of Lehdonvirta's item attributes (paper refused); which items hold value over years in any of the games (no price history read). No game was played, no video or screenshot studied for this file.
