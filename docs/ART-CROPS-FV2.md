# ART: CROP MODELS FV2 (round 1, 4 Dec 2026)

Owner: "the farm is very neglected". Plan: docs/PLAN-FARM-REVIVAL-4DEC.md FV2. Before / after sheet: docs/art-sheets/crops-fv2.png
(left half = before, right half = after; per crop: sprout, growing, ripe).

## Rules for every crop
- Same soft-bake kit as the trophies and the rare critters (models/softBake.ts): smooth or chunky primitives, ONE colour per
  TRIANGLE from Endesga 32 names, a baked height shade (low = darker), ONE merged geometry + ONE shared matte vertex-colour material.
- Tones by face normal UP / SIDE / DOWN (n.y), never by a fixed light direction: plants get a random yaw per cell, so a baked
  top-left light would point the wrong way on half of them. The real scene light does the rest.
- Budget per crop and stage: <= 200 triangles, 1 draw call (glowcap ripe: 2, its caps glow). Templates are cloned (shared
  geometry), so the realm's InstancedParts still draws every copy of a crop + stage in one call: +0 calls per crop kind.
- Units before PLANT_SCALE 1.35 (plants3d.ts). Footprint radius <= 0.34 (a cell is 1). y 0 = soil or block top.
- THREE REAL STAGES (growthStage: sprout, small, full = ripe):
  - SPROUT: two seed leaves on a short stem (dicots), two thin straight blades (onion, leek), two tiny pins (mushrooms). 0.12-0.18 tall.
  - GROWING (small): the crop's OWN foliage at about 70 % size, NO fruit, no bulb, no pods (pumpkin / melon may show one flower).
  - RIPE (full): the fruit shows or the top swells; the full silhouette below.

## Per crop (ripe silhouette | growing | colours | tris ripe)
| crop | ripe silhouette | growing | colours (Endesga names) | tris |
|---|---|---|---|---|
| turnip | round bulb half out of the soil, purple shoulders, white below; 5 broad paddle leaves | 4 paddle leaves | orchid / white; green, forest | ~120 |
| potato | low wide bushy mound of leaves, 2 white flowers on top, 2 tan tubers peeking at the base | smaller mound, no flowers, no tubers | forest, green, pine; tan, oak; white | ~170 |
| carrot | TALL FEATHERY top: 4 thin stems, each with 3 lacy tufts, orange shoulder with rings in the soil | 3 shorter feathery stems | orange, clay; lime, green | ~150 |
| beet | dark plum shoulder low in the soil; 5 upright leaves on CRIMSON stems, leaves red at the base (veins) | 4 leaves on red stems | plum, crimson; forest, green | ~140 |
| onion | round papery bulb ON the soil (sand, rust streaks), 5 STRAIGHT upright tubes | 3 thin tubes, small white neck | sand, rust, clay; green, lime | ~140 |
| leek | two STALKS: thick white-to-green shafts, flat blades fanning in one V | one thin shaft, 2 blades | white, lime, green, pine | ~150 |
| pepper (hearth) | upright woody stem, round leaf crown, 4 red pods HANGING down with green caps | stem + crown, 2 white flowers | red, crimson; green; oak, forest | ~160 |
| berry (bramble) | wide low ARCHED canes, leaves, 3 clusters of magenta / plum berries | canes + leaves, no berries | magenta, plum; green, forest; walnut | ~170 |
| pumpkin | big flattened RIBBED orange gourd, curled walnut stem, 2 big leaves flat on the ground | 3 ground leaves + 1 butter flower | orange, gold, rust; walnut; forest, green | ~170 |
| sunmelon | ROUND smooth melon with lime STRIPES, gold body, a sun-yellow flower on top, ground leaves | ground leaves + flower | gold, lime, butter; green | ~170 |
| honey root | GOLD KNUCKLE: a chain of 3 knobbly gold lumps lying on the soil, 2 heart leaves on thin stems | 2 heart leaves on stems | gold, butter, orange; green | ~180 |
| brown cap | two SQUAT broad flat caps (walnut, cream speckles, cream gills), short cream stems | two closed button caps | walnut, oak, cream, sand | ~150 |
| glowcap | three SLENDER tall stems with BELL caps that glow cyan (2nd material, emissive) | three thin pins with dull closed caps | cyan, sky, white, silver | ~160 |

## Not in this round (OPEN)
- Block buds per block FAMILY (soil, wood, stone, glass, metal) and the other non-crop forms (vine, crystal, sapling, flax, flower)
  keep the old code-kit models.
- FV3 drop shape and FV4 icons read these models (HOOKS in the report).

## Round 2 (4 Dec, polish) + FV3 / FV4
- Leaves: curled, V-folded thin blades (addLeaf: 2 halves, light / dark tone, base tone near the stalk; 10-14 tris), the crop material
  is DOUBLE SIDED. Carrot = fern fronds (frond: thin stem + alternating 2-tri leaflets), ringed orange shoulder out of the soil.
  Beet = crimson root, leaves red at the base (L_BEET). Pepper = 4 bright pods hanging OUTSIDE the crown. Bramble = 3 leafy mounds,
  thick plum canes, a berry cluster at each cane tip. Base shade 0.74 -> 0.8. Ripe drawn up to x RIPE_GROW 1.18 (reach <= 0.37).
- cropProduce(id, icon?) = the HARVESTED crop (one mesh, y 0 = its lowest point): FV3 ground drop (fx/dropShapes.ts, middle side
  0.3, longest <= 0.44; long carrot / leek lie flat so a spinning drop never goes end-on) and FV4 icons (diagonal carrot / leek).
- FV4 seed sack (fx/seedSackCharm3d.ts): burlap lathe, rope neck, a belly band + a seed heap in the seed's crops.json colours,
  the harvested crop leaning on the front. Sheets: crops-fv2-r2.png (R1 | R2), crops-icons-fv4.png.
