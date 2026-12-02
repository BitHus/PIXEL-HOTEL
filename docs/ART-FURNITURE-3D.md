# 3D FURNITURE ART SPEC (artist, 2 Dec 2026; owner: "the art for items and furniture must be much better")

Scope: the 3D furniture and world item models (client/src/three/models/). Icons and HUD are another spec (docs/RESEARCH-ICON-STYLE.md).
Sits under docs/STYLE-GUIDE-FIVE.md (R1 no world outline, R4 ramps, R8 rounded, R10 matte) and next to the doll figures (people/blocky).

## Why the old pieces read poorly on a phone (audit sheet docs/art-sheets/furniture-audit-2dec.png, 152 types at phone scale)
1. THIN: legs and posts of 0.03 to 0.1 units (1 to 3 px on a phone) next to dolls with 0.17 legs and a 0.74 head: chairs, stands, lamps read as sticks.
2. SHARP: bevels of 0.01 to 0.03 units are invisible; pieces read as hard boxes next to the rounded dolls.
3. FLAT TONES: neighbouring ramp steps (walnut on oak) and black plinths (outline / ink) merge into one dark mass on the dark floor.
4. TINY PROPS: candles, mugs, taps and handles of 1 to 2 px carry no meaning at phone size.

## The rules (CH1 to CH8)
- CH1 CHUNKY: no structural part under 0.12 units thick; legs and posts 0.14 to 0.2; rods (brackets, handles) radius 0.03 or more.
- CH2 ROUNDED: hero volumes (tops, seats, cushions, backs) = `rb(..., r 0.06 to 0.12, seg 2)`; structure = `rb(..., r about 0.05, seg 1)` (a soft chamfer, cheap); balls = `sph` (smooth), never the faceted icosahedron.
- CH3 THREE TONES per material, from one ramp of docs/STYLE-GUIDE-FIVE.md section 3: dark feet / plinth (walnut), mid body (oak), light top or raised trim (clay, tan, sand). One accent (crimson cloth, brass) per piece.
- CH4 NO BLACK: outline / ink never as a surface; the darkest wood is walnut, the darkest iron is dusk, pot and firebox interiors night.
- CH5 ONE SILHOUETTE: one big shape that says what it is (a solid chair back, a fat barrel belly, two big tap paddles), no slats or grids under 0.1.
- CH6 PROPS AT 1.3x: candles radius 0.055 on a brass dish, tankards 0.2 wide, knobs 0.04 or more; fewer and bigger.
- CH7 KEEP THE CONTRACT: ids, footprints, facing +z, SURFACE_Y tops, seat tops (tavern/guestPose.ts SEAT_HEIGHT), fire() positions and glow parts, the tap stand base top 0.07 (barLooks3d gauges), bar pieces never rounded on their x ends (they tile).
- CH8 BUDGET: at most about 2,500 triangles for a 2-cell piece, 1,500 for a 1-cell piece, 500 for a surface prop; seg 2 only where the roundness shows.

## How (code)
- client/src/three/models/chunky.ts: helpers rb, sph, legs, fatCandle, tankard, fatBarrel + CHUNKY_MODELS (id -> build). models.ts spreads it over the older builds.
- Before / after any time: the dev gallery three-models.html?only=<id>&fit=1 (new) and &old=1 (the pre-round build).
- Sheets: `npx vite --port 5391` in client/, then `TILE=360 FIT=1 [OLD=1] node e2e/tools/furn-tiles.mjs <dir> id,id` and `TILE=360 node e2e/tools/furn-sheet.mjs out.png 4 <beforeDir> <afterDir> id,id`; in the game: `node e2e/tools/furn-game.mjs out.png`.

## Round 1 (2 Dec): 46 type ids rebuilt, sheet docs/art-sheets/furniture-r1.png
bar, counter, counter_ext, table, long_table, chair, bar_stool, hearth_stool, plank_stool, bard_stool, sofa, bench, plank_bench, cushion_bench, register, tap_stand, barrel_table, stove, serving_hatch, prep_table, sink, brewing_barrel, barrel, farm_barrel, crate, bed, lamp, plant, potted_flowers, candle_stand, glass_lamp, lantern_post, trestle_table, trestle_bench, round_table, desk, writing_desk, gilded_chair, lord_chair, coat_rack, banner_stand, candelabra, iron_brazier, keg_rack, wall_torch, hanging_lantern.

## Round 2 (2 Dec): 63 type ids rebuilt, sheet docs/art-sheets/furniture-r2.png (models/chunky2.ts, CHUNKY2_MODELS)
bookshelf, shelf, pantry, wine_rack, display_case, glass_cabinet, hunters_table, feast_table, honey_table, plank_table, cask_table, coffin_table, stall_table, waiting_bench, vine_bench, driftwood_bench, dice_cup, music_box, ember_lamp, skull_lamp, shell_lamp, slime_jar, clay_jug, fish_tank, visitors_book, sign, mug_shelf, menu_board, tankard_rack, dartboard, spice_bundle, antler_mount, wall_clock, wall_mirror, the 4 renown gifts, the 16 claw prizes (5 sitting plush toys from one plush() helper, mug, gold tankard, keg, toy blocks, knight, castle, 3 pointed pennants, star and moon as thick extruded shapes), anchor, scarecrow, anvil, weapon_rack, bone_chair, bone_throne, pet_basket, keg_stack, sunken_throne.
New helpers in chunky2.ts: ex() (outline extruded with a bevel), dot() (40-triangle ball for eyes and knobs), disc(), cyX(), fatBooks(), jar(), unit() (shelf unit), plush(), pennant(), skull().
Triangles: every piece is at or under about 2550 (bone_throne 2548 is the top; bed cut 3036 -> 2460). Whole tavern, phone 360x780 @2, e2e/tools/perf3d.mjs: 190.9k triangles and 211 draw calls (PERF-2DEC baseline 180.7k / 219), frame p50 1.9 ms on the dev GPU.
Also: the tap gauges (tavern/barLooks3d.ts) are round tubes, the two barrels by the door (world.ts) are fatBarrel. room/threeValues.test.ts (main colour must read off the floor) caught cask_table: its top is clay now.

## Round 3 (2 Dec): sheet docs/art-sheets/furniture-r3.png (models/chunky3.ts CHUNKY3_MODELS + edits in chunky.ts, chunky2.ts, gold.ts)
- chair: light build, 1464 -> 624 triangles (8-sided legs and posts, only seat and back are rounded boxes). bone_throne 2548 -> 2128. Tavern on phone: 177.3k triangles, 201 draw calls (baseline 180.7k / 219).
- Candy line: gumdrop_lamp, sugarglass_vase, twin_lanterns (cream and rose now, off the KNOWN_FAIL contrast list), bonbon_shelf (4 big sweets per shelf; 2744 triangles, the one piece over 2500), grand_jelly_throne.
- Gold coins (models/gold.ts, in place): coin twice as thick with a fat rim on both sides, bolder emblem, bigger stand, two loose coins; the coin bag spills bigger coins. Still under 0.5 high (gold.test.ts).
- brick_oven, heartwood_throne, brass_post, step_block (oak now, off KNOWN_FAIL), renown_swing_sign emblem = a barrel relief.
- DROPS (fx/dropShapes.ts, sheet docs/art-sheets/drops-r1.png, dev page three-drops.html): a ground drop is no longer the same chunk for every item. Shape by kind: mini block (block look colours), seed with a sprout, crop with a leaf tuft, log, ore rock with nuggets, ingot, gem, fish, mug, plate, coin, else a two-tone pebble. The rank ring, glow ring and legendary hue are unchanged (dropModel keeps them).
- ROOM BLOCK TEXTURES (blocks/blockTextures.ts): random speckle removed from planks, stone, soil and plain; fixed clods, chips, knots and one light / one shade band instead (3 tones); moss grows from the top edge; straw 70 -> 26 streaks. Realm vertex colours (realm/realmLooks.ts) NOT changed.
- In game at 360x780, night: docs/art-sheets/furniture-r3-game-night.png and -close.png (test tavern through e2e/tools/furn-room.mjs).

## Still to do, worst first
1. Realm block colours (realm/realmLooks.ts BASE_COLORS: grass, dirt, stone; sand and water when WG lands) against the WG2 trees: not touched, needs a look together with the tree sheet.
2. Room block textures were changed but only brick, clay and hay were seen in game; dirt, planks, stone, soil need a look (e2e/tools/block-room.mjs places them, the camera does not frame them yet).
3. Wall pieces of round 2 are not seen in game yet (the test script could not place wall items).
4. bonbon_shelf 2744 triangles. renown_gilded_cask reads dark at night away from a light.
5. Pieces never rebuilt: the older home / hotel / outdoor builds not in rounds 1 to 3 (see the audit sheet), lollipop_lamp, jelly_settle, glazed_table (already puffy), vault_chest, gold_stack.

## Round 4 (2 Dec, sheet docs/art-sheets/furniture-r4.png; models/chunky4.ts CHUNKY4_MODELS + realm/realmLooks.ts + chunky3.ts bonbon_shelf)
DONE:
- Realm colours (realmLooks.ts): gen 2 kinds t:sand (pale), t:path (warm tan), t:tilled (dark rich soil), t:moss (green over grey stone), t:heath (dusty plum-brown), t:cobble (light cool stone) each have their own entry (GEN2_COLORS, before the alias lookup; t:fence stays planks). Grass top = mix(mix(lime, green, 0.22), butter, 0.14 + lift): warmer and less lime, so the oak / birch crowns (green mid, lime lights) stand off it. Gen 2 stays flag off, so the sheet shows the legacy island only; the gen 2 kinds are colour data, not seen in game yet.
- 14 never-rebuilt pieces now chunky (chunky4.ts): the 8 wall pieces banner, kings_banner (tapered cloth with a pointed tail, fat pole, border, emblem), brass_wall_lantern, mounted_fish, bat_wing_fan, fishing_net, iron_chandelier, pearl_chandelier; and lollipop_lamp, gumball_chair (seat top unchanged), skull_trophy, stone_planter, straw_bale, mimic_chest. Ids, footprints, fire() spots unchanged; all under 1800 triangles.
- bonbon_shelf 2744 -> 2064 triangles (under the 2500 budget).
OPEN:
1. Giant tree crown gold vs green: OWNER question, untouched (LEAF.giant).
2. Seen only in the dev gallery: the 8 wall pieces are not seen on a real wall in game (e2e/tools/furn-room.mjs still cannot place wall items); gen 2 terrain colours not seen in a gen 2 realm.
3. Still old builds: stone_fireplace, brick_pillar, window_curtains, jelly_settle, sweetheart_settle, glazed_table, table_for_two, swirl_rug, rugs, runners, coins / gold_stack / vault_chest (rebuilt in R3 gold.ts, check), claw_cabinet, shop_rug, thatch_rug. renown_gilded_cask still reads dark at night away from a light.

## Round 5 (3 Dec, sheet docs/art-sheets/furniture-r5.png; models/chunky5.ts CHUNKY5_MODELS)
DONE: stone_fireplace (fat brick piers, walnut mantel, night firebox; 2316 tris), brick_pillar, window_curtains (wall; fat frame, gathered green curtains, brass rod), jelly_settle / sweetheart_settle (shared settle() with ball arms, extruded heart), glazed_table, table_for_two, rug / shop_rug / rug_runner / thatch_rug / swirl_rug / stair_runner (rounded 0.05-0.08 high slabs, one fringe bar per end; the swirl rug had to use flat cy, disc() stands up for walls), claw_cabinet (fat corner posts, bigger prizes and claw, joystick; 2276 tris). Ids, footprints, seats, fire() spots, candy surfaces 0.78 / 0.75 kept. All 2-cell pieces under 2500 tris, 1-cell under 1500.
SH13 FEAST TABLES: feast_long_table (128 x 32, surface top 0.85, clay top, red runner with gold edges, 3 candles, 2 tankards, a loaf; shop, catalog, baseValue 36, appeal 4) + feast_long_bench (128 x 32, 4 seats at dx -48 / -16 / 16 / 48 like the 2-seat bench, 4 red cushions; baseValue 24). Data in shared/data/furniture/feast.json. The older feast_table (splice, 2 x 2) is untouched.
SEEN IN GAME: e2e/_r5-room.mjs places the pieces in the real tavern (wall pieces by scanning y until placeItem accepts); the banner on the annex wall and the table with benches read right at 360x780 night.
OPEN: giant crown colour question; renown_gilded_cask dark at night; swirl_rug / thatch_rug are not in the catalog (seen in the gallery only).
