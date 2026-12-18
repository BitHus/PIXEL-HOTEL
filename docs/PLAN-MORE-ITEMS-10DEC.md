# PLAN: MORE OF WHAT WE HAVE (MI, content waves, 10 Dec 2026)

Owner, 10 Dec: "we should focus on things like more blocks and items, more of what we already have."
Docs only. Nothing is built. Every number is a PROPOSAL. Names are working names (original; ids never change once built).
No new system, no new place, no new money, no SAVE bump: every batch is data rows + icons + 3D models on sources that exist today.

NOT IN THIS PLAN (other workers, do not duplicate):
- The 24 new blocks (a worker is on them now; already in shared/data/blocks.json in the working tree: roof tiles, cobblestone, half-timber wall, birch planks, oak log, hedge, snow block, slate roof, wood shingles, castle stone, herringbone floor, wood lattice, moss block, gingerbread, woven rug block, leaded window, flower bed, toadstool, gift box, banner block, star lantern, firefly hedge, glowshroom, aurora glass). This plan adds NO blocks and no name here repeats one of them.
- The 12 rare-find decor pieces (docs/PLAN-RARE-FINDS-10DEC.md; shared/data/furniture/rareFinds.json is already in the tree). No batch here spends a rare find (the 8 crypt top drops, gem, gold_nugget, diamond, golden_acorn).
- EI-A3 clothes (pauldrons, fur mantle, jester cap, keg pack): ROADMAP EI-A3. Not repeated here.
- Tools: no new tools (stats are balance work; owner rule: one block per hit). Tool looks are a later idea (RESEARCH-ITEMS 33).

## 1. WHAT EXISTS TODAY (counted from shared/data, 10 Dec)

FURNITURE: 217 types (205 + the 12 rare finds). Rank: common 89, rare 66, ultra rare 40, legendary 22. In the catalog 69, earned / crafted / won 148. Wall pieces 38, on-surface pieces 62, seats 24.

| By theme | Count | | By where it goes | Count |
|---|---|---|---|---|
| tavern (general) | 165 | | both rooms | 160 |
| crypt | 21 | | tavern only | 42 |
| carpentry (workshop) | 13 | | hotel only | 12 (8 of them market pieces) |
| lake | 10 | | farm only | 3 |
| market | 8 | | | |
| mine | 0 | | | |

| By file / family | Count | Note |
|---|---|---|
| furniture.json (base) | 86 | incl. 10 crypt, 8 lake, 8 market, 12 sweet-shop splice pieces, bar and kitchen |
| trophies | 25 | shelf decor |
| claw | 17 | cabinet + 16 prizes (6 common, 5 rare, 3 ultra rare, 2 legendary) |
| splice (medieval line) | 14 | |
| carpentry | 12 | |
| rare finds | 12 | other worker |
| suite | 10 | |
| tavern3 / medieval / tavern2 / feast | 9 / 5 / 1 / 2 | |
| gold coins | 7 | |
| events (Midwinter) | 6 | |
| regulars keepsakes | 6 | |
| renown gifts | 4 | |
| visitors book | 1 | |

Thin spots: ONE bed in the whole game (the only lie-down piece), 4 real hotel-room pieces, 3 farm pieces, 0 mine pieces, 10 lake pieces. Usable pieces: 21 (10 toggle lights, 4 fire, 3 music, clock, mirror, pet, dice, darts). Room themes: 5 (cosy hearth, hunters lodge, garden nook, library, cellar cool).

CLOTHES: 68 ids. Rank: common 40, rare 17, ultra rare 6, legendary 5.

| Slot | Count | Note |
|---|---|---|
| hair | 15 | not drawn in 3D (owner 3 Dec); no more hair |
| top | 14 | 7 free starters |
| bottoms | 11 | 5 free starters |
| hat | 14 | |
| outer | 5 | belt, tabard, cloak, long scarf, ruff |
| back (capes, wings, packs) | 3 | bedroll pack, short cape, moth wings (the ONLY wings) |
| hand | 3 | hand lantern, orb staff, tankard |
| shoes | 2 | clogs, pointed shoes |
| face | 1 | spectacles |

Outfit sets: 6 (Brewmaster, Crypt Knight, Lake Angler, Deep Miner, Harvest Hand, Hedge Witch). The four newest slots (back, hand, shoes, face) hold 9 pieces together.

FOOD AND FARM:
- Crops 13: common 6 (turnip, potato, carrot, beet, leek, onion), rare 4 (pumpkin, pepper, berry, brown cap), ultra rare 3 (glowcap, sunmelon, honey root). 4 seeds are sold (turnip, potato, carrot, pumpkin), 9 only drop.
- Dishes 18: common 7, rare 7, ultra rare 4. Dearest per rank: 30 / 58 / 70.
- Drinks 11: common 6, rare 3, ultra rare 2. Dearest per rank: 14 / 22 / 32.
- Fish 22 + 6 flotsam things = 28 catches: common 12, rare 11, ultra rare 3, legendary 2. ONLY 3 of the 22 fish are used in a dish (pebble perch, lantern carp, moonscale eel): 19 fish have no use but the Book and a trophy. No fish bites only at midday (hours 9 to 17 are empty).
- Seeds: 13 crop seeds, 43 splice seeds (11 material / drink, 19 furniture, 13 clothing), 50 splice recipes, 5 tree saplings; block seeds belong to the blocks (64 blocks in the working tree = 40 + the other worker's 24; 56 have a seed).

MINE AND MATERIALS: 56 materials (common 23, rare 14, ultra rare 10, legendary 9). Ores 3 (copper, iron, mithril) + coal, gold nugget, diamond; bars 3; dyes 8. Ore and bars have ONE sink today: the forge.
TOOLS (forge.json): 20 pieces: swords 3, armour 3, pickaxes 3, axes 3, shovels 3, rods 2, hoe 1 (retired), bucket, watering can. Gear: 1 potion.
STYLES: 8 floors, 8 walls (2 of each are 'bare' or fixed). PACKS: 4. STALLS: 11 on the square. RECIPES: 80 (60 furniture, 16 materials / glass, 4 styles).

## 2. RULES FOR EVERY BATCH

1. ONE worker, one go: 8 to 13 items, one theme, one source family. Data rows first (with the tests), then icons, then models. A batch with more than 3 ultra rare / legendary models is split.
2. EXISTING SOURCES ONLY: square stalls (Plank & Peg, Hook & Kettle, Tinker's Rack, Bolt & Bobbin, Chip & Chisel, Seed Barrow, Loose Thread tailor), workshop recipes, packs, claw pile, fishing, crypt chests, mine, splicing, deeds (the way the fisher hat and miner lamp cap are earned).
3. NO NEW MONEY, NO LOOPS: no item pays gems or gold. Stall goods are a gem SINK (price = baseValue x 3; tailor = baseValue x 3). Recipes only eat materials. Nothing crafted can be turned back into its inputs or into more than its inputs.
4. DISH AND DRINK CAP: no new dish or drink is priced above today's dearest of its rank (dish 30 / 58 / 70, drink 14 / 22 / 32), no effect stronger than today's best of its rank, mugs per brew and brew time inside today's band. So the best menu a player can run earns exactly what it earns now; `npm run simulate` must stay green.
5. APPEAL: a new piece takes the appeal of today's median of its rank (common 2, rare 3, ultra rare 5, legendary 8; proposal). Tavern appeal is capped at 100 and copies count half, so more decor never lifts the ceiling.
6. FISH: a new fish takes its weight FROM the same-rank fish of the same condition, so the rank mix per cast does not move; values stay inside today's band per rank (common 6-10, rare 24-30, ultra rare 75-90). Re-run simulate and balanceWorld.test.ts.
7. PACKS: a pack picks the RANK first, then the piece, so new pieces never change the rank odds; they only share a rank with more pieces. The pack card lists the new contents before buying (fairness rule).
8. COLLECTIONS GROW, REWARDS DO NOT: the Book steps (25 / 50 / 75 / 100%) and the trophy sets count more things after a batch, the gem amounts stay the same. CODER CHECK in the first batch: a step or trophy already claimed stays claimed and can never be paid a second time when the percentage drops and rises again.
9. RARE LOOKS RARE (owner 7 Dec): ultra rare and legendary pieces get their own shape plus motion or glow (rarityFx), never a recolour. Common pieces of a set may share parts.
10. USABLE WITH TODAY'S KINDS: toggle, fire, music, clock, mirror, pet, dice, darts, sit, lie, surface. A reaction marked NEW LOOK is client-only motion (no rule, no number).
11. SIZES: floor pieces in whole cells (32 px), wall pieces N x 4 on the back wall band, on-surface pieces 32 x 32. Every piece shows its top and front; Endesga 32; original designs, patterns only from the five games.
12. STAGED DISCOVERY: no new place or side feature, so no ladder entry. A piece whose source is still locked for a staged save simply is not offered yet. The guide does not change.
13. NAME CHECK: before building, search shared/data for the id and the name (checked 10 Dec against every data file, the 24 new blocks included: no clash).

## 3. THE BATCHES, STRONGEST FIRST

Size S = under a day of data + icons, M = a few days with models. "Workshop" = recipes.json station carpentry.

### MI-1 SNUG BEDCHAMBER (furniture, hotel room, 12 pieces, M)
Why first: the hotel room is what visitors see online and it has ONE bed and 4 real pieces. Adds the second, third and fourth bed of the game.

| Item | Rank | Size | Source | Why a player wants it | Use / reaction |
|---|---|---|---|---|---|
| Straw pallet | common | 32 x 64 | Plank & Peg | a cheap second bed for a small room | lie |
| Nightstand | common | 32 x 32, surface | Plank & Peg | a place for a candle or a claw plush by the bed | surface |
| Night candle | common | on surface | Tinker's Rack | warm light by the bed | toggle |
| Linen press | common | 64 x 32 | Plank & Peg | a wardrobe at last | mirror (opens your look) |
| Washstand | common | 32 x 32 | Plank & Peg | fills a corner | NEW LOOK: a small splash on tap |
| Patchwork quilt rug | common | 64 x 64 rug | Bolt & Bobbin | colour on the floor | none |
| Blanket chest | common | 64 x 32 | Plank & Peg | foot of the bed; sits like a bench | sit |
| Rocking chair | rare | 32 x 32 | workshop: planks 4, cloth 2 | the cosy seat | sit; NEW LOOK: rocks while seated |
| Folding screen | rare | 64 x 32 | workshop: planks 3, cloth 3, 1 dye (any) | splits a room in two | none |
| Warming pan | rare | wall 24 x 4 | workshop: copper bar 2, wood 1 | copper shine on the wall | none |
| Box bed | rare | 64 x 96 | workshop: planks 8, cloth 4, iron bar 1 | a carved cupboard bed | lie; toggle = doors shut |
| Starcanopy bed | ultra rare | 64 x 96 | splicing (a furniture seed, like the lord chair) | the show-off bed; slow stars drift in the canopy | lie; toggle = drapes |

Extra (data only): room theme "Snug Bedchamber" in roomThemes.json (a bed, a nightstand, a night light, a rug, a press or screen) with the badge "Sound Sleeper".

### MI-2 FISH KITCHEN (dishes, 10 recipes, S)
Why: 19 of 22 fish have no use. Mostly data + 10 plate icons; cheapest big win; ties the lake to the tavern menu.

| Dish | Rank | Made from (stove) | Effect | Value | Why |
|---|---|---|---|---|---|
| Mudfin fritters | common | mudfin 1, potato 1 | heal 12 | 22 | first use for the easiest fish |
| Minnow skewers | common | reed minnow 2 | heal 10 | 18 | |
| Goby crisps | common | dune goby 2 | heal 10 | 20 | desert water pays off |
| Smoked dace | common | silver dace 1, onion 1 | heal 14 | 26 | a reason to fish at dawn |
| Loach and leek pot | common | pond loach 1, leek 1 | heal 16 | 28 | a reason to fish in the rain |
| Catfish chowder | rare | moss catfish 1, potato 1, onion 1 | heal 24 | 52 | |
| Glowgill broth | rare | glowgill 1, brown cap 1 | heal 24 | 54 | night fishing |
| Frostfin on leeks | rare | frostfin char 1, leek 1 | heal 22 | 50 | snow fishing |
| Peppered pike | rare | stripe pike 1, pepper 1 | attack +1 | 54 | |
| Glass sturgeon roast | ultra rare | glass sturgeon 1, honey root 1 | max hp +14 | 70 | the top fish dish |

After this batch 13 of 22 fish cook. The Old King Barbel stays a trophy fish (no legendary dish: there is none today; OWNER OPEN if wanted).

### MI-3 HANDS, FEET AND FACES (clothes, 13 pieces, M)
Why: the three thinnest slots (3 + 2 + 1). New slots beat more hats; most are plain tailor goods = a gem sink.

| Item | Slot | Rank | Source | Why | Reaction |
|---|---|---|---|---|---|
| Leather boots | shoes | common | tailor | the plain good shoe | none |
| Rope sandals | shoes | common | tailor | summer look | none |
| Riding boots | shoes | rare | Common Clothes pack (rare roll) | tall cuff, reads on a phone | none |
| Gilded slippers | shoes | ultra rare | Rare Clothes pack | curled toes with a bell | NEW LOOK: toe bells bob on the walk |
| Eye patch | face | common | tailor | instant character | none |
| Kerchief mask | face | common | tailor | bandit / baker look | none |
| Monocle | face | rare | Common Clothes pack (rare roll) | glint | NEW LOOK: a glint now and then |
| Half-mask | face | ultra rare | Rare Clothes pack | feast-night mask with feathers | sheen |
| Wooden ladle | hand | common | tailor | the cook's prop | none |
| Broom | hand | common | tailor | the keeper's prop | NEW LOOK: a sweep in the idle |
| Landing net | hand | rare | deed: fishing (as the fisher hat) | shows you fish | none |
| Bouquet | hand | rare | splicing (a clothing seed) | a bunch of your own flowers | petals drift |
| Ember torch | hand | ultra rare | crypt: Bone King (as the knight helm) | real flame in the hand | flame + light |

### MI-4 FLOORS AND WALLS (styles, 6 + 6, S-M)
Why: every room uses a floor and a wall and there are only 6 real floors and 6 real walls. Texture work only.

| Style | Kind | Rank | Source | Why |
|---|---|---|---|---|
| Basket-weave oak | floor | common | Chip & Chisel | the smart tavern floor (not the Herringbone BLOCK of the block worker) |
| Checker tiles | floor | common | Chip & Chisel | kitchens and shops |
| Rush matting | floor | common | workshop: thatch 8 | soft bedroom floor (fits MI-1) |
| Slate flags | floor | rare | workshop: stone 8, coal 2 | dark and cool, fits the mine set |
| Blue-glaze tiles | floor | rare | workshop: clay 8, blue dye 1 | the first coloured floor |
| Garden pavers | floor | rare | workshop: mossy stone 6, stone 4 | round stones with moss between, for garden and farm rooms |
| Plank and batten | wall | common | Chip & Chisel | upright boards with cover strips (the Half-timber look is already a block) |
| Fieldstone | wall | common | Chip & Chisel | rough cottage wall |
| Green wainscot | wall | common | workshop: planks 6, green dye 1 | a painted lower wall |
| Ivy brick | wall | rare | workshop: brick 8, leek 2 | brick with climbing ivy |
| Copper panels | wall | rare | workshop: copper plate 6 | warm metal shine, fits the mine set |
| Night-sky plaster | wall | ultra rare | workshop: crystal 2, blue dye 2, black dye 1 | deep blue with slow twinkling stars |

Style appeal: the same as today's style of that rank. Price = baseValue x 3 as now.

### MI-5 MINER'S LODGE (furniture, mine theme, 12 pieces, M)
Why: the mine has ZERO furniture and ore has one sink (the forge). Every piece is a workshop recipe that eats ore, bars or coal.

| Item | Rank | Size | Workshop recipe | Why | Use / reaction |
|---|---|---|---|---|---|
| Minecart bench | common | 64 x 32 | planks 4, copper bar 1 | a seat on wheels | sit |
| Pit-prop shelf | common | 64 x 32 | wood 6, planks 2 | rough timber shelf | surface |
| Pick rack | common | wall 40 x 4 | wood 2, copper bar 1 | shows the trade | none |
| Coal scuttle | common | 32 x 32 | coal 6, copper bar 1 | hearth-side filler | none |
| Ore cart | rare | 64 x 32 | iron bar 2, planks 4, copper ore 3 | a cart heaped with ore | NEW LOOK: ore twinkles |
| Pot-belly stove | rare | 32 x 32 | iron bar 3, coal 4 | a small round heater | fire |
| Deep lamp | rare | on surface | copper bar 1, glass 1, coal 1 | the miner's table lamp | toggle |
| Split geode | rare | on surface | crystal 2, stone 4 | crystals inside a plain stone | toggle = glint |
| Canary cage | rare | on surface | copper bar 2, cloth 1 | a singing bird | music (a short chirp tune, data in tunes.json) |
| Winch | rare | 32 x 32 | iron bar 2, wood 4, cloth 1 | rope and handle | toggle = the handle turns |
| Ore sampler | ultra rare | wall 64 x 8 | copper ore 3, iron ore 3, mithril ore 3, coal 3, planks 2 | every ore of the mine on one board | glint in each rank colour |
| Mithril lantern | ultra rare | wall 24 x 4 | mithril bar 2, glass 2 | cold cyan light | toggle |

Extra: room theme "Miner's Lodge" (a stove, a cart or bench, a rack, a mine lamp, the sampler or geode), badge "Deep Digger".

### MI-6 ON YOUR BACK (clothes, back slot, 8 pieces, M, art heavy)
BUILT 13 Dec (NOTES MI-6). Deviations: the buckler is a DEED (3 mimics killed: a mimic IS a golden chest; adding clothes to the golden chest loot table would have moved the dungeon loot weights); the travelling cape is named "Pilgrim's cape" (pilgrim_cape: "Travelling cloak" is taken); fish basket = 15 fish caught, ore hod = 25 mine visits, dusk wings = 5 Bone King kills; greenleaf wings = flower crown seed + hopvine seed (special recipe). Falling leaf and ore twinkle motion: not built (the ore hod has a sheen lump).

Why: the most wanted clothes in Growtopia and Pixel Worlds sit on the back, and we have 3 (one pair of wings). Each piece must rise above the shoulders or spread past the arms (PLAN-EVERYTHING-ITEM).

| Item | Rank | Source | Why | Reaction |
|---|---|---|---|---|
| Seed basket | common | tailor | the farmer's pack, sprouts peeking out | none |
| Quiver | common | Common Clothes pack | arrows over the shoulder | none |
| Fish basket | common | deed: fishing | wicker basket on a strap, a tail sticking out | none |
| Ore hod | rare | deed: mine (as the miner lamp cap) | a frame heaped with ore | ore twinkles |
| Buckler | rare | crypt: golden chest | a round shield on the back | none |
| Travelling cape | rare | Rare Clothes pack | long cloth to the heels (drape.ts) | swings with the walk |
| Greenleaf wings | ultra rare | splicing (a clothing seed) | two big leaves that fold and open | wing fold, falling leaf now and then |
| Dusk wings | ultra rare | crypt: Bone King | ragged bat wings, plum and ink | wing fold |

OWNER OPEN: a third legendary back piece ("Sunfeather wings") waits for the rare ladder (ROADMAP RL1), not in this batch.

### MI-7 FISHER'S REST (furniture, lake theme, 12 pieces, M)
BUILT 13 Dec (NOTES MI-7). Deviations: every carpentry recipe needs a block (bench rule), so planks / glass / dirt were added (rod rack, rope stool, buoy lamp, bait barrel, smoke rack, boat shelf, hammock, ship, tide clock, table); boot planter = old boot 1 + dirt 2; shell chime = shell 2 + cloth 1 + glass 1 (not shell 3); the net hammock is 32 x 96 along the depth like every bed (the lie pose lies along z), hotel only like the beds; the hammock sways, the avatar on it does not; the badge Old Salt is the room theme badge (no separate badge system).
Why: the lake has 10 pieces and flotsam (old boot, driftwood, shell, glass bottle) piles up with almost no use.

| Item | Rank | Size | Workshop recipe | Why | Use / reaction |
|---|---|---|---|---|---|
| Rod rack | common | wall 40 x 4 | driftwood 2, wood 2 | rods on the wall | none |
| Rope stool | common | 32 x 32 | driftwood 2, cloth 1 | a coil to sit on | sit |
| Buoy lamp | common | on surface | glass bottle 1, driftwood 1 | green glass float with a light | toggle |
| Boot planter | common | on surface | old boot 1, dirt 1 | the old boot finally has a use | none |
| Bait barrel | common | 32 x 32 | wood 4, driftwood 1 | filler by the door | none |
| Smoke rack | common | 64 x 32 | wood 4, silver dace 2 | fish drying on a frame | none |
| Shell chime | common | wall 24 x 4 | shell 3, cloth 1 | hangs and sways | music (a 5-note chime tune) |
| Boat shelf | rare | 64 x 32 | driftwood 6, wood 4 | half a rowboat stood on end | surface |
| Net hammock | rare | 96 x 32 | cloth 4, driftwood 2 | the second kind of bed | lie; NEW LOOK: sways |
| Ship in a bottle | rare | on surface | glass bottle 1, driftwood 1, cloth 1 | small and fine | none |
| Tide clock | rare | wall 24 x 4 | shell 2, copper bar 1 | a clock ringed with shells | clock |
| Mother-of-pearl table | ultra rare | 64 x 32 | pearl 1, shell 4, driftwood 4 | a top that shifts colour as you walk past | surface; sheen |

Extra: room theme "Fisher's Rest" (a rack, a rope seat, a float lamp, a boat shelf or hammock, a mounted catch), badge "Old Salt".

### MI-8 FIELD AND CASK (6 crops, 4 drinks, 6 dishes, M)
BUILT 13 Dec (NOTES MI-8). Deviations: the four 'drops only' crops come from ONE special splice each (a NEW seed on one side, so no old pair moves; the frozen general pools never hand them out), like beet and leek come from splicing: no crop seed drops from any chest today, so loot.json is untouched (OWNER OPEN: chest / wild-find rows later). Barley bitter brews 15 min x 6 mugs (plan 10 x 7: the level-8 guest share gate went to 50.2-50.9% > 50%). Not added to the free-slot families (root / fruit) of slotRecipes.json: that would add 4+ slot dishes (OWNER OPEN).
Why: 13 crops and 11 drinks is a short menu for a tavern game; new crops feed splicing, dyes later, cravings and the cellar.

| Crop | Rank | Grows | Value | Seed |
|---|---|---|---|---|
| Barley | common | 2 min | 12 | Seed Barrow, 5 |
| Cabbage | common | 2 min | 14 | Seed Barrow, 6 |
| Parsnip | common | 2 min | 13 | drops only (chests, wild patches), like beet and leek |
| Butter squash | rare | 20 min | 30 | drops only |
| Hedge plum | rare | 20 min | 32 | drops only |
| Emberroot | ultra rare | 3 h | 46 | drops only |

| Drink | Rank | Brewed from | Minutes x mugs | Value |
|---|---|---|---|---|
| Barley bitter | common | barley 2, turnip 1 | 10 x 7 | 10 |
| Harvest porter | rare | butter squash 1, barley 2 | 40 x 7 | 16 |
| Plum wine | rare | hedge plum 2, beet 1 | 35 x 5 | 20 |
| Emberroot toddy | ultra rare | emberroot 1, barley 1 | 55 x 4 | 30 |

| Dish | Rank | Made from | Effect | Value |
|---|---|---|---|---|
| Barley broth | common | barley 2, leek 1 | heal 15 | 26 |
| Parsnip mash | common | parsnip 2 | heal 12 | 24 |
| Stuffed cabbage | common | cabbage 1, onion 1, potato 1 | heal 18 | 30 |
| Squash bake | rare | butter squash 1, cabbage 1 | max hp +8 | 48 |
| Plum dumplings | rare | hedge plum 2, barley 1 | heal 24 | 52 |
| Emberroot roast | ultra rare | emberroot 1, parsnip 1 | max hp +12 | 64 |

Needs: 6 plant models (3 growth stages each), 12 icons, the drop rows in loot.json at the SAME total weight per rank (new seeds share the rank with the old ones). Cravings, the cellar tiers and the wild patches pick the new rows up from data.

### MI-9 CLAW PILE, SECOND SHELF (collectables, 12 prizes, M)
BUILT 18 Dec (NOTES MI-9 + MI-13; SAVE 61 guard). Ids claw_plush_slime ... claw_barrelby; Rattles = claw_plush_skeleton; the windmill spins and the toy tavern lights only while switched on; heights fitted to the models (toy tavern and Barrelby 28 px).
Why: the claw has 16 prizes; a keen player has most of them. Skill only, tokens only, decor only: unchanged.

| Prize | Rank | Kind | Why | Reaction |
|---|---|---|---|---|
| Plush slime | common | on surface | the first enemy as a toy | squish on tap (NEW LOOK) |
| Plush duck | common | on surface | the park's ducks | none |
| Toy barrow | common | floor 32 x 32 | a tiny seed barrow | none |
| Sun sticker | common | wall 24 x 4 | pairs with the star and moon | none |
| Paper lantern | common | wall 24 x 4 | soft colour | toggle |
| Plush bat | rare | on surface | hangs upside down from a shelf edge | none |
| Rattles the plush skeleton | rare | on surface | floppy bones | rattles on tap (NEW LOOK) |
| Toy windmill | rare | floor 32 x 32 | sails that turn | toggle = spin |
| Fair bunting | rare | wall 64 x 4 | a string of flags | sways |
| Plush Bone King | ultra rare | on surface | the boss, soft, crown askew | none |
| Toy tavern | ultra rare | floor 32 x 32 | your tavern as a doll's house | toggle = windows light |
| Barrelby | legendary | on surface | the PocketBarrel mascot plush, gold hoops | a slow gold sheen + a wink |

The daily pile keeps its rank mix (rank first, then the prize). The Claw trophy set then counts 28: rule 8 (an earned trophy stays).

### MI-10 FOUR OUTFITS (clothes sets, 12 new pieces, M)
Why: sets are the reason to chase a single missing piece; four loops have none. A set bonus stays looks only (sparkle + name on the card). Build after MI-3 and MI-6 (two sets use a piece from them).

| Set | Pieces (NEW in bold) | Sources |
|---|---|---|
| Woodsman (lakeside trees) | **Woodsman's cap** (hat, rare), **Check overshirt** (top, common), **Rope sash** (outer, common), **Hatchet** (hand, rare) | cap = deed: trees felled; shirt and sash = tailor; hatchet = splicing (clothing seed) |
| Wandering Bard (tavern) | **Plumed beret** (hat, rare), **Motley doublet** (top, rare), striped hose (have), **Lute** (hand, rare; strum in the idle) | beret = Common Clothes pack (rare roll); doublet and lute = Rare Clothes pack |
| Market Peddler (square) | **Peddler's hat** (hat, common), **Patch coat** (top, common), **Coin purse** (outer, common), **Peddler's pack** (back, rare) | hat = Loose Thread catalog; coat and purse = tailor; pack = Common Clothes pack (rare roll) |
| Greenfinger (splicing) | flower crown (have), **Leaf jerkin** (top, rare), **Vine wrap** (bottoms, rare), Greenleaf wings (MI-6) | jerkin and wrap = splicing (clothing seeds) |

### MI-11 GARDEN AND BARN (furniture, farm, 12 pieces, M)
BUILT 18 Dec (NOTES MI-11). Deviations: placeIn 'both' (hotel, tavern and the farm room; the farm room is retiring), theme 'farm'; the picket fence makes ONE per craft (qty is for materials only) at baseValue 3; the rose arch comes from the WORKSHOP (planks 4, berry 3, red dye 2), not a splice: every existing seed pair is frozen by the splice lock, so a special recipe between old seeds would change a locked result; crop crates 36 px tall (not in the plan). Rain-barrel ripples, a bird landing and roses opening through the day: not built (look only, OPEN). SAVE 60 (old-client guard: new furniture ids).
Why: the farm has 3 pieces. Farm furniture already sells at Plank & Peg.

| Item | Rank | Size | Source | Why | Use / reaction |
|---|---|---|---|---|---|
| Wheelbarrow | common | 64 x 32 | Plank & Peg | heaped with turnips | none |
| Rain barrel | common | 32 x 32 | Plank & Peg | under the eaves | NEW LOOK: ripples in rain |
| Crop crates | common | 32 x 32 | Plank & Peg | stacked harvest | none |
| Hay cart | common | 64 x 32 | Plank & Peg | big and simple | none |
| Picket fence | common | 32 x 32 | workshop: planks 1 (makes 2) | mark out a garden | none |
| Bird bath | common | 32 x 32 | workshop: stone 4 | a bird lands now and then (look only) | none |
| Tool rack | common | 64 x 32 | workshop: planks 3, copper bar 1 | spade, rake and hoe | none |
| Bee skep | rare | 32 x 32 | workshop: thatch 4, honey root 1 | a straw hive, bees circle (look only) | none |
| Sundial | rare | 32 x 32 | workshop: stone 4, copper bar 1 | tells the game hour by its shadow | clock |
| Garden well | rare | 64 x 64 | workshop: stone 12, wood 4, cloth 1 | the centre of a farm | toggle = the bucket goes down and up |
| Pumpkin scarecrow | rare | 32 x 32 | workshop: pumpkin 2, hay bale 2, cloth 1 | a grinning cousin of the scarecrow | toggle = the grin glows |
| Rose arch | ultra rare | 64 x 32 (walk-under look, blocks like a bench) | splicing (a furniture seed) | roses that open through the day | petals drift |

### MI-12 NEW WATERS (8 fish + 4 flotsam, S-M)
Why: fills the empty midday, gives meadow, rock and desert a prize fish. After MI-2 so new fish can get dishes in a later round.

| Catch | Rank | When | Value | Why |
|---|---|---|---|---|
| Sunspot bream | common | hours 11-15 | 9 | the first midday fish |
| Ember shiner | common | hours 17-21 | 9 | dusk company for the lantern carp |
| Mistveil roach | rare | hours 5-9 | 27 | a dawn prize |
| Clover tench | rare | meadow | 26 | meadow water has only commons today |
| Stormwhisker | ultra rare | rain | 80 | a reason to run out when it rains |
| Lodestone gar | ultra rare | rock | 85 | the rock-water prize |
| Mirage koi | ultra rare | desert | 85 | the desert prize |
| Northlight char | legendary | snow | 300 | OWNER OPEN: a second legendary fish (rule RL1); drop it from the batch if no |
| Cork float | common thing | any | 2 | |
| Rusty key | rare thing | any | 14 | opens nothing; a later recipe may use it |
| Message bottle | rare thing | any | 12 | item card shows one fixed town line |
| Sea-glass heart | ultra rare thing | any | 70 | a keepsake to show in the curio shelf |

Needs 8 fish looks (fishLook.ts), 12 icons, weights by rule 6. Fish are never sold; the commission board day cap (12 / 25 / 30 gems) already limits what any catch can earn.

### MI-13 PRESSED BLOOMS AND WILD CURIOS (collectables, 13 + 8, S-M)
BUILT 18 Dec (NOTES MI-9 + MI-13; SAVE 61 guard): 19 frames (MI-8 crops included), glass = the glass block. Deviation: the 3 rare curios are worth 8 (not a rare's usual 12-15) so the wild-find day gate (balanceRealm.test.ts, 10 mixed minutes) holds unchanged; pressed values common 12 / rare 30 / ultra rare 50, each under its inputs.
Why: small things to hunt, with Book pages, from two sources that exist. ONE frame model with 13 pictures; 8 small models.

- PRESSED BLOOMS: a wall frame (24 x 4) per crop, 13 today (19 after MI-8). Workshop: 1 of the crop, glass 1, wood 1. Rank = the crop's rank; ultra rare frames get a gilt edge and a slow shimmer. Each is its own furniture row, so the Book furniture tab and a wall of frames show the collection. No gems.
- WILD CURIOS: 8 small decor pieces added to the daily wild finds list (dailyFinds.json decor; every N-th find, no repeats until the list ends): Bird nest (on surface, common), Feather jar (on surface, common), Spiral shell (on surface, common), Pebble stack (32 x 32, common), Lucky horseshoe (wall 24 x 4, common), Acorn garland (wall 40 x 4, rare), Amber bug (on surface, rare; resin drop with a beetle inside), Fox skull (on surface, rare). inCatalog false; found only. The daily-find gate (balanceRealm.test.ts) holds: items only, 0 gems.

### MI-16 FACES AND FOOTWEAR (clothes, 9 pieces, built 19 Dec; NOTES MI-16)
Chewing straw, hobnail boots, mason's apron, mason's trowel (tailor); dust goggles, steel sabatons, herald's sash (pack rares); moon mask, starstep boots (Rare Clothes Pack ultra rares); Master Builder set. Clothes because new furniture ids need a SAVE bump (saveIds.test).

### MI-14 BARD'S CORNER (furniture with tunes, 9 pieces, M)
Why: three pieces play music today; a small stage makes a tavern feel alive and gives the bard set (MI-10) a home. Tunes are data (tunes.json).

| Item | Rank | Size | Source | Why | Use / reaction |
|---|---|---|---|---|---|
| Stage boards | common | 64 x 64 (low platform, walkable look, blocks like a rug: none) | Hook & Kettle | a place to stand and play | none |
| Song stand | common | 32 x 32 | Tinker's Rack | sheet music on a pole | none |
| Footlights | common | on surface / floor 32 x 32 | Tinker's Rack | a row of shielded candles | toggle |
| Hand drum | common | 32 x 32 | workshop: wood 3, cloth 2 | tap it | music (drum pattern) |
| Lute stand | rare | 32 x 32 | workshop: planks 3, cloth 1, resin 1 | a lute at rest | music (new tune) |
| Whistle rack | rare | wall 24 x 4 | workshop: wood 2, copper bar 1 | five tin whistles | music (new tune) |
| Stage curtain | rare | wall 64 x 4 | workshop: cloth 6, red dye 2 | deep red drape | toggle = open / shut |
| Hurdy-gurdy | ultra rare | 32 x 32 | splicing (a furniture seed) | the odd, lovely one; the wheel turns | music (drone tune) |
| Applause bell | rare | on surface | renown gift OR workshop: copper bar 2 (OWNER OPEN) | ring it, seated guests cheer (the house cheer look) | NEW LOOK, no bonus |

## 4. ORDER AND TOTALS

| # | Batch | Kind | New things | Worker | Size |
|---|---|---|---|---|---|
| MI-1 | Snug Bedchamber | furniture | 12 + theme | artist + data | M |
| MI-2 | Fish Kitchen | dishes | 10 | coder (data, icons) | S |
| MI-3 | Hands, Feet and Faces | clothes | 13 | artist + data | M |
| MI-4 | Floors and Walls | styles | 12 | artist | S-M |
| MI-5 | Miner's Lodge | furniture | 12 + theme | artist + data | M |
| MI-6 | On Your Back | clothes | 8 | artist | M |
| MI-7 | Fisher's Rest | furniture | 12 + theme | artist + data | M |
| MI-8 | Field and Cask | crops, drinks, dishes | 16 | coder + artist | M |
| MI-9 | Claw Pile, Second Shelf | collectables | 12 | artist + data | M |
| MI-10 | Four Outfits | clothes sets | 12 + 4 sets | artist + data | M |
| MI-11 | Garden and Barn | furniture | 12 | artist + data | M |
| MI-12 | New Waters | fish, flotsam | 12 | coder + artist | S-M |
| MI-13 | Pressed Blooms and Wild Curios | collectables | 21 | artist + data | S-M |
| MI-14 | Bard's Corner | furniture | 9 | artist + data | M |

Total: 173 new things. Furniture 217 -> 307 (hotel-room pieces 4 -> 16, mine 0 -> 12, lake 10 -> 22, farm 3 -> 15, beds 1 -> 5), clothes 68 -> 101 (back 3 -> 12, hand 3 -> 10, shoes 2 -> 6, face 1 -> 4, sets 6 -> 10), dishes 18 -> 34, drinks 11 -> 15, crops 13 -> 19, catches 28 -> 40, styles 16 -> 28, room themes 5 -> 8.

Files a batch touches (so two batches can run side by side when these do not overlap): furniture batches = a NEW file in shared/data/furniture/ + recipes.json + stalls.json ids + roomThemes.json + models; clothes batches = clothing.json + clothingSets.json + the doll models; MI-2 / MI-8 = food.json, drinks.json, crops.json, loot.json; MI-12 = fish.json; MI-4 = styles.json; MI-9 = clawPrizes.json + furniture/claw.json. Do not run two clothes batches, or MI-2 and MI-8, at the same time. recipes.json is shared by MI-1, 4, 5, 7, 11, 13, 14: append at the end, merge by hand.

## 5. ECONOMY CHECK (all batches)

- New money: none. No batch pays gems or gold; stall and tailor goods only take gems.
- Menu income: capped by rule 4 (nothing above today's dearest of its rank), guest rate unchanged, appeal capped at 100.
- Material sinks ADDED: ore, bars and coal (MI-5), flotsam (MI-7), crops (MI-13), dyes and blocks (MI-4). No recipe gives back what it took.
- Fishing and drops: weights moved inside a rank only (rules 6, 7 and the loot rows of MI-8), so value per hour does not rise.
- Collections: more to find, the same fixed rewards (rule 8, with the coder check).
- Gates to run per batch: `npm run test`, `npm run typecheck`, `npm run simulate`; fish and wild finds also balanceWorld.test.ts / balanceRealm.test.ts; furniture also placeEveryPiece.test.ts.

## 6. OWNER QUESTIONS (recommendation first)

1. Order: as listed (bedroom, fish dishes, thin clothes slots first)? Recommended yes; swap freely, only MI-10 depends on MI-3 and MI-6.
2. A second legendary fish (Northlight char, MI-12)? Recommended yes, as a rare-ladder step.
3. A legendary back piece (Sunfeather wings)? Recommended: wait for the next rare-ladder update, so the moth wings stay special for now.
4. The Applause bell (MI-14): workshop recipe (recommended) or a renown gift?
5. Names: all working names; rename any.
