# ICON AUDIT 4 DEC (artist)

Owner 4 Dec: "are all the items you can have in your inventory beautiful? ... the gem and the other items we now have as 3D icons is very smart. Some items may stay pixel art but must fit." Owner reply during the audit: the gem / charm icons are the BENCHMARK; pixel art may stay only where it genuinely fits; artist has creative freedom, redo the worst groups in the same job.

How an item gets its picture in 3D (client/src/ui/itemIcon.ts + three/core/familyIcons.ts): the 3D page uses `sprites/icons/<id>.png` ONLY when the id is in FAMILY_ITEM_ICONS; otherwise it draws the CODE shape (render/iconPixels.ts, a flat placeholder with a rank frame). BAKED = rendered from our own 3D parts by fx/iconBake.ts (list fx/iconBakeList.ts, tool e2e/tools/icon-bake.mjs); blocks by e2e/tools/block-icon-bake.mjs; gem by fx/gemIconBake.ts. Classification below is measured from the PNGs (semi-alpha + colour count) and the bake lists (script: enumerate MATERIAL_TYPES, FURNITURE_TYPES, CLOTHING, GEAR_PIECES, potion, key, gems, gold).

Sheets: docs/art-sheets/icon-audit/NN-<group>-{dark,cream}.png (every item at 3x and at 1x game size, on the slot colour #1c1b2e and on the cream card #ead4aa; frame green = BAKE, orange = PIX, red = CODE). Sheets 01-04 show the state BEFORE loot round R1; R1 before/after: loot-r1-before-after-{dark,cream}.png.

## 1. Inventory (579 bag items, after LOOT CHARMS R1)

| group | baked | pixel | code | still off-style (pixel / CODE) |
|---|---|---|---|---|
| materials (loot, ores, dyes, valuables, event) | 46 | 3 | 5 | pine_bough, midwinter_stamp_2026, midwinter_ticket; CODE: carnival_ticket, carnival_token, pet_ember_mouse, pet_lantern_moth, pet_pocket_dragon |
| blocks | 35 | 0 | 0 | (none; glass ones semi-transparent by design) |
| seeds | 13 | 75 | 0 | 27 block seeds, 3 splice crop seeds (flaxbloom, hopvine, honeybloom), ~40 splice furniture/clothes/drink seeds (acorn + bean family), 5 saplings |
| crops | 13 | 0 | 0 | |
| food (dishes) | 0 | 18 | 27 | all 18 fixed dishes are pixel; the 27 free-slot dishes (root_pot_*, root_roast_*, fruit_glaze_*, fish_pie_*) are CODE placeholders |
| drinks (11 x 4 tiers) | 44 | 0 | 0 | |
| fish | 22 | 0 | 0 | |
| water things | 0 | 6 | 0 | old_boot, driftwood, shell, glass_bottle, pearl, sunken_crown |
| furniture | 194 | 0 | 0 | |
| clothes | 0 | 54 | 0 | 15 hair (not drawn in 3D: no hair rule), 13 tops, 10 bottoms, 13 hats, 3 outer |
| gear / tools | 16 | 4 | 0 | leather_armor, iron_armor, mithril_armor, wide_hoe (retired) |
| potion, key, gems, gold | 4 | 0 | 0 | (key, gold, potion baked in R1) |
| TOTAL | 387 (67%) | 160 | 32 | |

Before R1: 352 baked, 195 pixel, 32 code. R1 moved 35 icons (19 monster drops, crystal, diamond, resin, amber, golden acorn, key, gold, health potion, 8 dyes).

## 2. Scores per group (pixel-critic style: silhouette at 32 px, palette / semi-alpha, fit with the gem + drink charm family, outline, light top-left, blur vs sharp mix)

| group | score | why |
|---|---|---|
| drinks | 9 | the benchmark with the gem: one vessel family, foam, tiers readable |
| gems / coins | 9 | benchmark |
| furniture (194) | 8 | real world models, 3/4 view; thin tall pieces (lantern posts, coat rack) still slim at 32 px |
| fish (22) | 8 | one rig, clear silhouettes; a few browns (mudfin / pond loach / dune goby) close |
| blocks (35) | 8 | clean cubes; glass blocks 560 semi-alpha px (by design) |
| crops + seed sacks (26) | 8 | FV4 bake, consistent |
| materials, ores, bars | 8 | R10 family |
| monster drops (after R1) | 7 (was 5) | now one family; weakest: bone_dust (reads as a heap, bone small), chest_hinge (strap reads a bit like a pen), moon_membrane (reads as a flag) |
| dyes (after R1) | 7 (was 6) | one vial, eight ramps; on cream the white dye is weak |
| tools / gear | 6 | 15 baked tools fine; the 3 armors are flat pixel with black outline: the most visible clash in the forge |
| seeds, block / splice / saplings (75) | 5 | as a pixel SYSTEM it is coherent (shape = category, cube = block, pip = rank), but it sits beside the 13 baked seed sacks in the same bag tab: two styles in one tab |
| water things (6) | 5 | nice pixel art, off-family (outlined, flat) |
| clothes (54) | 4 | flat pixel with heavy outline, dark and small at 1x; hair icons show a FACE although 3D draws no hair; the doll's clothes are 3D, the icons are not |
| food (45) | 3 | 18 good pixel dishes but off-family; 27 CODE placeholders (coloured blob on a plate, rank frame) are the ugliest icons in the bag, and dishes are served every day |
| event + pets (8) | 3 | carnival ticket / token and the 3 pets are CODE discs |

## 3. The 10 worst icon groups (by ugliness x how often the player sees them)

1. FOOD free-slot dishes, 27 CODE placeholders (stove, stash, menu, bag every session).
2. FOOD fixed dishes, 18 pixel (tavern menu, stash hatch, Book).
3. CLOTHES 54 pixel (wardrobe, packs, stalls, trade); hair icons draw a face in a game with no hair.
4. SEEDS block / splice 70 pixel beside baked seed sacks (seed tab, splicing, Seed Barrow).
5. ARMOR 3 pixel among baked tools (forge, bag).
6. CARNIVAL ticket + token, 3 PETS = CODE discs (event bag, pets).
7. WATER THINGS 6 pixel (fishing results, Book).
8. EVENT pixel: midwinter_ticket, stamp, pine_bough (date-bound, Midwinter 15 Dec).
9. SAPLINGS 5 pixel (realm trees).
10. Pale charms on CREAM cards (bone, echo fang, diamond, white dye, cloth): a value problem of the card, not the icon (D6: rendered icons have no outline).
(Done in R1 and no longer on the list: the 19 monster drops, dyes, crystal / diamond / resin / amber / acorn, key, gold, potion.)

## 4. Recommendation

STYLE RULE (one line, artist decision 4 Dec): every picture of a THING (anything that can be in the bag, on a card, in a tooltip) is a BAKED CHARM: our own 3D parts or the real world model, bake rig of fx/iconBake.ts (game camera, warm key light top-left, no outline, no podium, 3 tones of one ramp + one accent, FILL 0.86, 2 px clear margin, centred). PIXEL ART MAY STAY only for (a) world sprites and textures that are pixel by design, (b) tiny UI marks that are not things (rank pips, badges, 14 px glyph marks) drawn at whole-pixel factors only. No new pixel item icon is made. A pixel icon that remains is a debt row in this file, not a style.

Redo list (priority = how often seen; cost = new charm shapes; PixelLab 0 for all of it):
| order | group | count | how | est. |
|---|---|---|---|---|
| 1 | food fixed + slot dishes | 45 | ~6 vessel shapes (bowl, plate, pie dish, skewer, jar, pot) + a filling ramp per dish; slot dishes = same vessel, filling colour from the chosen crop / fish (the code already tints); ADD the 27 slot ids to the bake + FAMILY list | 1 artist round (like drinks R9) |
| 2 | clothes | 54 (39 without hair) | bake from the doll's own garment meshes (same-model rule: the icon is the worn piece, no body), hats from the hat models; hair icons removed from the 3D bag (no hair rule) or shown as the hat-less head shape: owner choice | 1-2 rounds, needs a garment-only bake path in iconBake (art + three) |
| 3 | block / splice seeds + saplings | 75 | ONE seed-pod charm (bean / acorn / pod by category) with the block cube or item colour on a tag; saplings = little potted tree from the realm tree model | 1 round, 3-4 shapes |
| 4 | armors | 3 | charm breastplate (sk_breastplate exists) in leather / iron / mithril ramps | tiny |
| 5 | carnival ticket + token, 3 pets | 5 | ticket = midwinter ticket shape in carnival ramp; token = coin charm; pets = the pet models | small (pets need models) |
| 6 | water things + Midwinter pixel | 9 | own charms (boot, driftwood, shell, bottle, pearl, crown on weed; ticket, stamp, bough) | 1 round |
| 7 | cream cards | - | ui: charms on cream sit in a dark round well (as the Book rare plate) or get a 1 px soft shadow from CSS; no outline baked in | ui, small |

PixelLab: not needed (balance low). Everything above is the in-repo 3D bake: 0 credits; cost is worker time only (dev server on a private port + headless swiftshader, ~1 min per 40 icons).

PALETTE CHECK DECISION: tools/check-palette.mjs stays the gate for PIXEL sprites only (world sprites, textures, pixel UI marks). BAKED charms are exempt (smoothing gives hundreds of off-palette, semi-alpha pixels by design). Their gate is the charm test (client/src/three/fx/iconCharms3d.test.ts): every part colour and ramp is Endesga 32, 3 tones + one accent, size / centring / fill >= 0.78, 2 px clear margin, plus (to add) a LUMINANCE gate: icon vs slot well >= 1.5:1 contrast (ART-ONE-WORLD-LOOK D6) checked on #1c1b2e and on cream. Proposal for the coder: check-palette.mjs gains `--skip-baked` that skips ids found in iconBakeList / block bake lists.

## 6. Round 2 (same day): DISHES + SEED PODS
- 45 dishes baked (fx/dishCharms3d.ts, --set=dish), 27 slot ids added to FAMILY_ITEM_ICONS; 75 block / splice seeds + saplings baked (fx/seedPodCharms3d.ts, --set=seedpod). Hook: BakeItem.obj + fx/objectCharms3d.ts. Sheets food-r1-before-after-*, seeds-r1-before-after-*. Self score 7/10 each.
- Still open in redo order: armor 3, carnival ticket / token + 3 pets 5, water things + Midwinter 9, clothes 54; tooling: check-palette --skip-baked, luminance test.

## 5. Done in this job (LOOT CHARMS R1)
- client/src/three/fx/lootCharms3d.ts (new, 28 shapes), iconBakeList.ts LOOT_CHARMS (35 ids, 3 tones + 1 accent each), iconCharms3d.ts registers LOOT_SHAPES, iconCharms3d.test.ts covers LOOT_CHARMS.
- 35 PNGs shipped in client/src/assets/sprites/icons (bake --set=material --live; old PNGs in art-src/ui-icons/old/charms-r1/sprites/icons/). Sheets loot-r1-before-after-dark.png / -cream.png.
- Self critic after round 1 fixed: bone dust (bun -> heap + bone), sticky core (hidden core -> window), echo fang (slab -> hooked ivory fang), grave ring (saucer -> upright), chest hinge (pen -> strap + knuckle), greedy heart (coin hidden -> in slot), diamond (marshmallow -> cut outline), amber (bug visible), acorn (gold shows), gold (cup -> two stacks + coin). Still weak: bone_dust, chest_hinge, moon_membrane (7/10 group score).

## 7. Rounds 3 + 4 and F10 (7 Dec, artist)
- R3 KEEPSAKE CHARMS (fx/keepsakeCharms3d.ts, iconBakeList KEEPSAKE_CHARMS, bake --set=misc): leather / iron / mithril armor (one rounded cuirass, laces / ridge + rivets / ridge + gem), carnival ticket (orange, red star) + prize token (brass, red star), the 3 pets (ember mouse with a flame tail, lantern moth, pocket dragon; were CODE discs, now in FAMILY_ITEM_ICONS), old boot, driftwood, scallop shell, sea-glass bottle with a note, pearl in an open clam, sunken crown with weed, Midwinter ticket (red, snowflake), Midwinter stamp (wax seal, ribbons, snowflake), pine bough (needles, snow, berries). Sheet keepsakes-r3-before-after-{dark,cream}.png. Self score 7/10; weakest: lantern moth (reads as a butterfly), pine bough at 1x (a green blob with red), driftwood at 1x.
- R4 GARMENT CHARMS (fx/garmentCharms3d.ts, obj 'wear:<id>', bake --set=clothes): the 39 tops / bottoms / hats / outer pieces are the doll's OWN worn piece (people/blocky clothes.ts + hats.ts) without the body: skin parts found by building twice with two skins; bottoms and hats keep a muted slate FORM (legs, the upper half of the head) so a skirt or a cap reads worn instead of a slab or a cushion; front lifted toward the camera (tops 0.42, bottoms square on, hats 0.3); the belt is its own buckled-loop charm (on the doll it is a box band). Sheet clothes-r4-before-after-{dark,cream}.png. Self score 6/10: tops 7, outer 6, hats 6, bottoms 5. Weakest: trousers / shorts / patched / breeches / baggy (the blocky hip block is wide, so the 1x icon is a short strip), skull cap / fisher hat / flower crown (flat), cloak + hood coif (boxy). Next round idea: a stride pose for bottoms, a deeper hat tilt.
- HAIR (15 ids): no garment in 3D (NO HAIR), the old pixel pictures stay: OWNER OPEN (drop hair from the 3D bag / packs, or a wig-on-a-stand charm).
- F10 HUB COVERS (fx/hubCharms3d.ts, bake --set=hub, then node e2e/tools/pack-cover-compose.mjs --hub): Furniture (ladder-back chair + round table, mug, candle), Floors & walls (plank floor, brick wall with a lit window, rug, roller), Blocks (grass, stone, planks cubes + pickaxe), Seeds (sprout in a clay pot + three seeds), Hats (plumed tavern hat, wool cap, small crown), First buys (bar stool with a foaming mug + star tag); 256 x 320 like the pack covers, ui/shop/hub_<tile id>.png; ui/shopArt.ts hubCoverUrl + shopHubPanel: a tile with its own cover shows only that picture. Rare Clothes pack: the hat is now a big plumed cavalier hat with a gold edge and a gem. Sheet hub-f10-{dark,cream}.png.
- TOOLING: tools/check-palette.mjs --skip-baked (the list = tools/baked-icons.ts: bake list + HUD + pack + hub covers + blocks + gems; 564 skipped, the 16 left (15 hair + 1) bad 0). LUMINANCE GATE fx/iconLuminance.test.ts: every baked bag icon (bake list + block cubes) on the dark slot #1c1b2e (mean, >= 1.5:1) and on the cream card #ead4aa (darkest quarter, >= 1.5:1); known misses listed and may only shrink: dark 3 (cinder_block_seed, obsidian_seed, rich_soil_seed), cream 10 (claw_sticker_star, crown_shard, echo_fang, fruit_glaze_sunmelon, marble, marble_seed, moon_membrane, moonweave, thatch, thatch_rug). e2e/tools/icon-before-after.mjs = the before / after sheet tool. icon-bake.mjs --live now backs up only a COMMITTED picture as 'old'.
- Bag now: about 563 baked, 15 pixel hair + the retired wide_hoe, 0 CODE. Not seen in the running game (bake, sheets and tests only).
