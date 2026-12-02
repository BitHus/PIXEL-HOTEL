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
- Sheets: `npx vite --port 5391` in client/, then `TILE=360 FIT=1 [OLD=1] node e2e/_furn-tiles.mjs <dir> id,id` and `TILE=360 node e2e/_furn-sheet.mjs out.png 4 <beforeDir> <afterDir> id,id`; in the game: `node e2e/_furn-game.mjs out.png`.

## Round 1 (2 Dec): 46 type ids rebuilt, sheet docs/art-sheets/furniture-r1.png
bar, counter, counter_ext, table, long_table, chair, bar_stool, hearth_stool, plank_stool, bard_stool, sofa, bench, plank_bench, cushion_bench, register, tap_stand, barrel_table, stove, serving_hatch, prep_table, sink, brewing_barrel, barrel, farm_barrel, crate, bed, lamp, plant, potted_flowers, candle_stand, glass_lamp, lantern_post, trestle_table, trestle_bench, round_table, desk, writing_desk, gilded_chair, lord_chair, coat_rack, banner_stand, candelabra, iron_brazier, keg_rack, wall_torch, hanging_lantern.

## Round 2 (2 Dec): 63 type ids rebuilt, sheet docs/art-sheets/furniture-r2.png (models/chunky2.ts, CHUNKY2_MODELS)
bookshelf, shelf, pantry, wine_rack, display_case, glass_cabinet, hunters_table, feast_table, honey_table, plank_table, cask_table, coffin_table, stall_table, waiting_bench, vine_bench, driftwood_bench, dice_cup, music_box, ember_lamp, skull_lamp, shell_lamp, slime_jar, clay_jug, fish_tank, visitors_book, sign, mug_shelf, menu_board, tankard_rack, dartboard, spice_bundle, antler_mount, wall_clock, wall_mirror, the 4 renown gifts, the 16 claw prizes (5 sitting plush toys from one plush() helper, mug, gold tankard, keg, toy blocks, knight, castle, 3 pointed pennants, star and moon as thick extruded shapes), anchor, scarecrow, anvil, weapon_rack, bone_chair, bone_throne, pet_basket, keg_stack, sunken_throne.
New helpers in chunky2.ts: ex() (outline extruded with a bevel), dot() (40-triangle ball for eyes and knobs), disc(), cyX(), fatBooks(), jar(), unit() (shelf unit), plush(), pennant(), skull().
Triangles: every piece is at or under about 2550 (bone_throne 2548 is the top; bed cut 3036 -> 2460). Whole tavern, phone 360x780 @2, e2e/_perf3d.mjs: 190.9k triangles and 211 draw calls (PERF-2DEC baseline 180.7k / 219), frame p50 1.9 ms on the dev GPU.
Also: the tap gauges (tavern/barLooks3d.ts) are round tubes, the two barrels by the door (world.ts) are fatBarrel. room/threeValues.test.ts (main colour must read off the floor) caught cask_table: its top is clay now.

## Still to do, worst first
1. Candy line: bonbon_shelf, sugarglass_vase, gumdrop_lamp, grand jelly throne, twin_lanterns (old thin builds).
2. Gold line (coins are 2 px), brick_oven, heartwood throne, the stair set (brass_post, step_block).
3. chair is 1464 triangles and stands 4+ times in a tavern: a lighter build would give the most back.
4. renown_swing_sign: the emblem is a plain gold disc; a real barrel relief would be better. Plush toys are about 0.6 wide: fine on a table, small on the floor.
5. Outside the furniture registry: block looks and room drops (dropped items) are NOT touched yet; models/barrel.ts is now unused by world.ts.
