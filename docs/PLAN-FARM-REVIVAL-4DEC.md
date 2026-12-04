# PLAN: FARM REVIVAL (FV), 4 Dec 2026

Owner 4 Dec: "the FARM part of the game is also very neglected, that must be in the docs too".
Docs only: no code changed. Evidence = file:line from grep on main (fe40549e). ROADMAP section: FARM REVIVAL FV.
Fixed rules that hold here: ONE WORLD BLEND (farm moves onto the land, ROADMAP fixed decision 3), NO SELLING for gold (S1),
no multi-block tools (L8), every item change through ledger.applyChange, every new faucet passes an EC3 gate (shared/src/balanceFaucets.ts).

## 1. CURRENT STATE (what exists)

Rules (shared/, tested):
- shared/src/farm.ts (352 lines): soil cells (farm room only, farm.ts:40 `room.kind === 'farm' && ... SOIL_STYLE`), 3 stages
  (sprout / small / full, PLANT_SPROUT_SHARE 0.5), harvest = punch, SEED_YIELD by rank, seed back 30%, basic terrain seeds multiply
  (BASIC_SEED_GUARANTEED 1), drops pop as room drops. Header farm.ts:4-5: "No watering, no rotting: a fully grown plant waits until it is punched."
- shared/src/realm/plants.ts: the same plants on LAND blocks (soil host for food crops), REALM_PLANT_CAP 120 (config/realm.ts:63),
  the wilds are 'protected'; reuses farm.ts harvestPlant + splice.ts.
- shared/src/config/farm.ts: SEED_GROW_MS common 2 min / rare 20 min / ultra 3 h / legendary 12 h (:38); PLANTS_ROOM_CAP farm 80, hotel 16,
  tavern 8 (:90); FARM_UPGRADE_COST 200 / 600 (:3); companion rows COMPANION_GROW_MULT 0.8 (farmCompanions.ts, 8 pairs in data/companions.json).
- Splicing: spliceRule.ts (pure hash), splice.ts, spliceClue.ts (clue ladder), spliceLineage.ts, spliceAsk.ts; data spliceSeeds.json (86 ids),
  splice.json, spliceRules.json. W-B8: basic terrain seeds grow in 30-45 s (BASIC_GROW_MS_MIN/MAX); farmRipe.ts = the ripe count.
- Crops: shared/data/crops.json = 13 crops; only 4 have a seedPrice (turnip, potato, carrot, pumpkin), 9 are spliceOnly or drops (glowcap).
  growMinutes only 2 / 20 / 180.
- Uses of crops: food.json (every crop in 1-6 recipes), drinks.json (all but brown cap), errands.json (turnip 5, potato 4, carrot 2, the
  other 10 crops 0), dyes (SH1: 8 base dyes from crops). stalls.json: The Seed Barrow SELLS seeds, no stall takes crops (S1).
- Gems: a crop / drink / furniture / clothes harvest has a 30% chance of 1-2 gems (config/blocks.ts:59-60); block seeds pay 0.
  Gate: balanceFaucets.ts:244 realmPlantCapHarvestGems + :255 basicFarmRate.
- Skills: 16 farm-ish lines in skills.json (green_thumb, seed_keeper, bountiful, quick_splice, lucky_sprout, seed_lore, long_arms).

3D (client/src/three):
- Two plant renderers: blocks/plants3d.ts (rooms) and realm/realmPlants3d.ts (land, instanced, OW4). Same models: plantLooks.ts picks a FORM
  per seed (root, leafy, pumpkin, mushroom, berry, vine, blockbud, crystal, sapling, flax, flower).
- Stages: sprout = own model (plants3d.ts:124); 'small' = the FULL model at 0.68 (plants3d.ts:141, plantLooks.ts:84 stageScale).
- Ripe: bob + glint + a "x2-4" ripe tag (blocks/ripeTag.ts:8-13). Unripe punch = a shake + a toast with minutes left (game/blockPlay3d.ts:254-257).
- Harvest: harvestFx clones the plant and pops it (realmPlants3d.ts:144-150); the drop is the generic 'crop' shape, a sphere + cone for EVERY
  crop (fx/dropShapes.ts:78-81). Sound: plant = 'rustle', harvest = 'collect' (audio/audioMap3d.ts:37-38).
- Farm ROOM scene: outdoors/farmScene.ts (198 lines, fence, hedge, tilled beds), registered at main.ts:101; travel pin "Your farm"
  (game/travelMap3d.ts:33), hidden only in one-world mode (:57); one-world mode is a trial, default 'worlds' (game/oneWorld.ts).
- Splice: a stake + ball marker (realmPlants3d.ts:22-28) and the 2D-era dialog game/spliceDialog.ts (blockPlay3d.ts:14).
- Guide: v2 land chapter (guideV2.json: first_seed, plant_dirt, harvest_land, stone_seed, splice_first, harvest_clay, splice_* x4), not seen in
  a browser (ROADMAP W8). The old guide.json still has farm / plant / harvest steps that point at "Worlds" and "Catalog" (guide.json:16-18).
- Icons: of the 13 crops only turnip and potato are baked charms (fx/iconBakeList.ts:54-56); the rest + 13 seed sacks are the R5 pixel set.
- Decor: a scarecrow piece exists (furniture.json:4593, models/outdoor.ts) with no effect. The skill icon for green_thumb is a WATERING CAN
  (iconBakeList.ts:159) while the game has no watering.

Not in the code (grep for fertili|compost|greenhouse|sprinkler|watered|giant|quality in shared/src + three: only decor names): watering,
fertiliser, crop quality, giant crops, greenhouse, animals, seasonal crops, a mill or press, any farm-only order board. seasons.json mentions
no crop. farm.ts and realm/plants.ts never read the weather (LW7 rain exists behind ?life=1).

## 2. WHAT IS NEGLECTED (ranked, worst first)

1. TWO FARMS, NEITHER IS "THE" FARM. The farm room (3 levels, soil paint, own scene, travel pin) and planting on the land both exist; the
   fixed decision says the farm moves onto the land, but W5 (farmToRealm) is not built (no `farmToRealm` in shared/src) and W11 cleanup waits.
   A new player cannot tell where farming lives; soil means "painted floor" in one place (farm.ts:40) and "dirt / grass block" in the other.
2. NOTHING TO DO BETWEEN PLANT AND PUNCH. Plant, wait, punch (farm.ts:4-5). No care verb, no choice that changes the result except
   companion rows. Stardew / Travellers Rest / Growtopia all give one cheap verb (water, fertilise, splice) and one visible payoff (quality,
   giants, rare seeds).
3. STAGES READ BADLY. 'small' is the ripe model shrunk (plants3d.ts:141): a half-grown turnip already shows its root. Seven crops share the
   'root' model and differ only in colour (plantLooks.ts CROP_SHAPE_FORM; crops.json icon shapes), all 35 block seeds are one 'blockbud'.
   This is the "ugly old cat" risk: code-made blobs that are readable but not lovable.
4. NO GROW TIMER ON THE PLANT. The tavern has round no-number station timers (tavern/stationTimer.ts, owner rule 3 Dec) but plants show
   nothing until ripe; the only way to learn the time is to punch and read a toast (blockPlay3d.ts:256).
5. HARVEST HAS NO JUICE. A cloned pop + a sphere-and-cone drop for every crop (dropShapes.ts:78-81) + one generic 'collect' sound. No pull,
   no dirt puff, no per-crop drop, no row rhythm (BREAK ROW now carries a hold to the next plant, but nothing rewards the row).
6. TOO FEW CROPS, NO PLACE OR SEASON. 13 crops, 4 buyable, 3 grow times. No grain (the TAVERN brews ale without barley, hops or wheat),
   no herbs, no fruit trees (WG11 open), no seasonal crop (seasons.json: 0), no regional signature crop (WG7 open).
7. CROPS HAVE ONE OUTLET. Only the stove / barrel use them; errands ask for 3 of 13 crops; no stall takes them (S1, correct) and no farm
   order exists. A surplus of beets is dead weight.
8. SPLICING IS DEEP BUT HIDDEN. 86 splice seeds, a clue ladder and lineage in shared/, but in 3D a stake marker and a 2D-era dialog;
   no seed notebook (3.26 open), no "what will this make" moment on the plant itself.
9. ICONS OFF-FAMILY. 11 crops + 13 seed sacks still on the R5 pixel set next to the new baked charms (iconBakeList.ts:54-56).
10. ONE PLANT CAP FOR CROPS AND BLOCK FARMING. REALM_PLANT_CAP 120 is shared by 30-45 s block seeds and 2 min - 12 h crops; a builder's
    block field eats the vegetable patch. GT10 planter box (counts 9) is open.
11. NO FARM TOOLS. Hoe retired (L8, right), the shovel only speeds soil BLOCKS (config/sweep.ts:25); no watering can although the skill icon
    already shows one (iconBakeList.ts:159).
12. FARM DECOR DOES NOTHING. Scarecrow (furniture.json:4593), fences, hay are props; no greenhouse, no beehive, no hen yard (SM-1 open, Q112).
13. WEATHER AND SEASON IGNORE THE FIELD. LW7 rain and the sky clock exist; the farm never reads them (grep 0 in farm.ts / realm/plants.ts).
14. GUIDE FARM STEPS SPLIT AND UNSEEN. The v2 land chapter is built but never seen in a browser (W8); the old guide.json steps still say
    "Worlds" and "Catalog" (guide.json:16-18) though the catalog moves to the square.
15. SOUND IS TWO WORDS. 'rustle' and 'collect' (audioMap3d.ts:37-38); no water pour, no pluck by size, no rain-on-leaves, no ripe chime.

## 3. REVIVAL PLAN (slices; S = under a day, M = 1-2 days, L = more)

Guards for every slice: no new coin faucet without an EC3 gate (balanceFaucets.ts + `npm run simulate`); farm payoffs go to ITEMS,
DISH QUALITY, RENOWN and SHOW-OFF, never more gems per hour; nothing wilts or rots, absence costs nothing; one block per hit (L8);
optional Plant fields only (no SAVE bump) unless a slice says so; draw budget: plants stay instanced (OW4), +0 draw calls per crop kind
over today's per-(geometry, material) count.

### ART
- FV1 GROW RING (S, three, sonnet): the tavern's round no-number station timer (tavern/stationTimer.ts) above every growing plant within
  6 cells of the avatar, fills to a ripe tick; hidden on the far field. Fixes 4.
- FV2 CROP MODELS R1 (M, art, opus artist + Fable spec sheet first): own silhouette for all 13 crops (carrot = tall feathery top,
  onion = round bulb with straight tubes, leek = stalks, pepper = bush with hanging pods, beet = red-veined leaves, honey root = gold knuckle ...),
  THREE real stage looks per form (sprout = 2 leaves; growing = leaves only, no fruit; ripe = fruit shows / top swells), soft-bake style
  of trophies + rare critters (one vertex-colour material, <= 200 tris a crop), block buds per block FAMILY (soil, wood, stone, glass, metal),
  sheet docs/art-sheets/crops-r1.png + critic >= 7/10. Fixes 3.
- FV3 HARVEST POP + DROP (S, three + audio, sonnet): the drop IS the crop's ripe model in small (from FV2, dropShapes 'crop' per item),
  pull-up squash-and-stretch, a dirt puff, a ripe chime when a plant you can see ripens, pluck sound pitched by size, a row of 3+ harvests
  in one hold gets a rising pitch (no reward, only feel). Fixes 5 + 15.
- FV4 CROP + SEED ICONS (S, art, opus): 11 crops + 13 seed sacks rebaked as charms from the FV2 models (iconBakeList), sheet. Fixes 9.

### UI
- FV5 SEED POUCH (S, ui, opus): standing on a plantable surface with no seed selected shows a small pouch chip (last 4 seeds you own +
  count, 44 px); tap = select; the bag stays the full list. HOLD TO PLANT along a row (the BREAK ROW hold, plant instead of punch).
- FV6 FIELD CARD (S, ui, opus): press-and-hold a plant = a small card (name, stage, time left in words at reading pace, companion / watered /
  splice partner, the clue line from spliceClue.ts). Replaces the punch-to-learn toast for curious players. Fixes 8 partly.

### GAMEPLAY (one verb, one payoff, then depth)
- FV7 WATERING CAN + RAIN (M, shared + three, opus): a can (Seed Barrow stock or forged, item) waters ONE plant per tap (no area, L8):
  time LEFT x WATER_GROW_MULT once per stage (proposal 0.85, OWNER OPEN); rain (LW7) waters every open plant; never wilts.
  Optional Plant.watered. Gate: value per cell-hour <= COMPANION_VALUE_GAIN_MAX style cap. Fixes 2, 11, 13.
- FV8 CROP QUALITY (M, shared + three + art, opus): a harvest rolls normal / silver / gold (rainbow only from giants), chance from watered
  + companion + scarecrow (FV10); quality is an item tag that lifts the DISH (houseBonus +1 / +2, renown +2 / +5), shows the silver / gold
  name colour (owner drops-and-rarity rule). No gems. Needs an item-variant decision (item id suffix vs tag): SAVE bump only if a tag. Fixes 2.
- FV9 GIANT CROPS (M, shared + three + art, opus): a ripe 3 x 3 of pumpkin or sunmelon (OWNER OPEN list) has a small chance per day to merge into
  one giant (9 punches, 9-15 items + 1 rainbow-quality + a "Giant pumpkin" decor piece, bound). Show-off for land visits. Gate: items per
  cell-hour <= plain x 1.25. Fixes 2.
- FV10 SCARECROW + FARM PIECES THAT WORK (S-M, shared + three, sonnet): the scarecrow gives +quality chance within 4 cells (one per area);
  crows land on fields without one (life layer, cosmetic only); a rain barrel fills the can. Fixes 12.
- FV11 GRAINS + MILL + PRESS (M, shared + art, opus): barley, wheat, hops as buyable common seeds; the town mill wheel (TM9) grinds grain to
  malt / flour, a press makes juice / oil; new ale and bread recipes use them (data + 3.24 dish packs). The tavern's drink now starts on
  your field. Fixes 6 + 7.
- FV12 SEASON + REGION CROPS (M, shared + data, sonnet): one crop per season in seasons.json (only plantable in its window, grows anywhere once
  planted) + WG7 signature crop per region. Fixes 6 + 13.
- FV13 FARM ORDERS (S-M, shared + three, sonnet): the Seed Barrow seller posts a weekly crop box (3 crops, from rank 1), pays seeds, a decor
  piece and renown inside the COMMISSION day cap; TK2 errands ask for every crop. Player crop stalls wait for EC9 (online). Fixes 7.
- FV14 ORCHARD = WG11 + R5-3 (link, M): fruit trees from sapling splice, 3 h first fruit then 30 min repeat, fruit as crops.
- FV15 ANIMALS = SM-1 (link, M): hen yard first, no care meters, eggs feed recipes. Q112.
- FV16 GREENHOUSE (L, shared + three, opus, after FV12): a glass-roofed closed space (pure enclosure check over glass blocks) grows any
  season crop all year. Needs FV12 first.
- FV17 OWN CAP FOR CROPS (S, shared, sonnet): split REALM_PLANT_CAP into crops vs block seeds (proposal 120 + 60, OWNER OPEN) or land GT10
  planter boxes. Gate: basicFarmRate unchanged. Fixes 10.

### ONE FARM (the root fix)
- FV0 = W5 + W11 + W-P (links, not new rows): farm onto the land, the farm room retires, the Travel pin goes. Until W-P: the farm card on the
  travel map says "Your land grows more" and the old guide.json farm steps point at the land (S, sonnet). Fixes 1 + 14.

### SOUND, GUIDE, BALANCE
- FV18 FARM SOUND SET (S, audio, sonnet): water pour, pluck small / big / giant, ripe chime, rain on leaves, splice 'graft' click.
- FV19 GUIDE FARM CHECK (S, tester): browser + phone pass of the v2 land farm steps (first_seed .. splice_planks); fix list.
- FV20 FARM GATES (S, shared, opus, BEFORE FV7-FV13 ship): balanceFaucets rows waterGain, qualityValue, giantYield, farmOrderValue;
  simulate section FARM; the rule "farm payoffs never raise gems per hour" as a test.

Order: FV1, FV2, FV3 (feel first, no rules) -> FV20 -> FV7 -> FV8 -> FV5 / FV6 -> FV9, FV10, FV11 -> FV12, FV13, FV17 -> FV16.
FV0 runs on the W-P track.

## 4. OWNER QUESTIONS (recommended answer first)
- FV-Q1 One farm: on the land only; the farm room retires at W-P (= Q88 / Q104). YES. Until then the farm pin stays with a "your land grows more" line.
- FV-Q2 Watering is optional, never wilts, rain waters for you, one plant per tap. YES.
- FV-Q3 Quality (silver / gold, rainbow from giants) pays in dish quality, renown and show-off, never gems. YES.
- FV-Q4 Giant crops: only pumpkin + sunmelon first, 3 x 3. YES.
- FV-Q5 Grains (barley, wheat, hops) + the town mill so ale starts on your field. YES.
- FV-Q6 One seasonal crop per season, the greenhouse later. YES.
- FV-Q7 Plant cap: crops get their own 120, block seeds 60 more. YES (numbers OWNER OPEN).
