# TAVERN STYLE AUDIT, 18 Dec 2026 (ROADMAP BIG-TAV-0; guide: docs/ART-TAVERN-STYLE.md)

Nothing was restyled. This is the list the owner looks at before the big restyle starts.
How it was made: every furniture type that can stand in the tavern (placeIn both or shop: 306 types) was built by the
game's own model builders and shot in the dev model gallery (game camera and light, day); the tool also read each model's real
materials (surface share per palette colour, roughness, metal, glow). The marks are my judgement on the tiles; the numbers back them.
"loud" = share of the surface in red, magenta, orchid, rose, sky, cyan, lime, white or bright green; "gloss" = share of non-metal
surface with roughness under 0.6. Tools: e2e/tools/tavstyle-tiles.mjs, tavstyle-sheet.mjs, tavstyle-walls.mjs.

Sheets (this folder): audit-remodel-1.png (red frames), audit-recolour-1..3.png (gold), audit-on-1..5.png (green), worst first.
walls/*.jpg = the new game's tavern in the real game (night, Midwinter on). fireplace-before.png = the recolour proof's BEFORE only
(the AFTER render failed, see NOT DONE). Data: verdicts.json, metrics.json, walls-summary.json.

Totals: ON-STYLE 191, FIXABLE BY RECOLOUR 101, NEEDS REMODEL 14.

## 1. The ten worst offenders
1. claw_cabinet: a modern arcade machine (marquee letters, joystick, sheet glass), 11,638 triangles (budget 2,500), 2.94 tall (wall 2.3).
2. The candy line as a whole (12 pieces: gumball_chair, jelly_settle, lollipop_lamp, bonbon_shelf, grand_jelly_throne, twin_lanterns,
   sugarglass_vase, sweetheart_settle, glazed_table, table_for_two, swirl_rug, gumdrop_lamp): glossy plastic in magenta, rose and cyan.
3. stone_fireplace, brick_pillar, brick_oven: "brick" drawn as big rust / clay / pure red blocks: the most saturated big faces in a room.
4. window_curtains: a fake window with a glowing blue pane and bright green cloth, next to the shell's own butter-lit windows.
5. The brewhouse floor (fixed look, slate / steel / dusk flagstones): the coldest, bluest area on screen beside the warm hall (walls/start-all-t0.jpg).
6. The 25 trophies: faceted, semi-gloss (roughness 0.55, metal 0.25) on plinths with outline-black edges: another shading style.
7. Sheet glass in sky / cyan: glass_cabinet, display_case, fish_tank, ship_in_bottle, beacon_bottle, keepsake_bottle_boat, slime_jar, curio_feather_jar, wall_mirror, glass_lamp, moonveil_screen.
8. gilded_chair and honey_table: solid butter-yellow furniture (reads as yellow plastic, not gilt or honey).
9. Fair prizes in primary plastic colours: claw_toy_blocks, claw_toy_castle, claw_rainbow_pennant, claw_fair_bunting, the three stickers, claw_plush_slime (95% gloss lime).
10. Rank trims: a sky (rare) or orchid (ultra rare) line on 20 collection pieces, plus rose rings (gilded_vault_door, jewel_window, pearl pieces): neon on wood.

## 2. NEEDS REMODEL (14), worst first
- gumball_chair (Gumball chair; rare): gumball machine, cyan plastic, gloss. Measured: loud 90%, gloss 87%.
- claw_cabinet (Tavern claw; rare): modern arcade box: marquee, joystick, glass. Measured: loud 19%, gloss 17%.
- jelly_settle (Jelly settle; rare): inflatable gloss sofa, magenta, no wood. Measured: loud 97%, gloss 92%.
- bonbon_shelf (Bonbon shelf; ultra_rare): wrapped modern sweets, pink gloss. Measured: loud 46%, gloss 100%.
- lollipop_lamp (Lollipop lamp; ultra_rare): giant lollipop, pink gloss. Measured: loud 77%, gloss 61%.
- grand_jelly_throne (Grand jelly throne; legendary): jelly throne, magenta gloss. Measured: loud 49%, gloss 71%.
- sugarglass_vase (Sugar-glass vase; rare): cyan vase of lollipops. Measured: loud 90%, gloss 46%.
- twin_lanterns (Twin lanterns; rare): candy-cane post, gloss. Measured: loud 51%, gloss 76%.
- sweetheart_settle (Sweetheart settle; ultra_rare): gloss blob sofa, no frame. Measured: loud 22%, gloss 97%.
- glazed_table (Glazed table; rare): pink icing and sprinkles, gloss. Measured: loud 37%, gloss 100%.
- glass_cabinet (Glass cabinet; rare): cyan sheet glass 55%: needs leaded panes. Measured: loud 55%, gloss 0%.
- song_stand (Song stand; common): stick legs under 0.12 (CH1). Measured: loud 0%, gloss 0%.
- pot_belly_stove (Pot-belly stove; rare): cast stove + flue = wrong era; cyan band. Measured: loud 18%, gloss 0%.
- smoke_rack (Smoke rack; common): stick frame under 0.12 (CH1). Measured: loud 0%, gloss 0%.

## 3. FIXABLE BY RECOLOUR (101), worst first
- stone_fireplace (Stone fireplace; common): bricks pure red + orange: use rust/clay. Measured: loud 0%, gloss 0%.
- brick_pillar (Brick pillar; common): pure red blocks: reads as plastic. Measured: loud 25%, gloss 0%.
- window_curtains (Window curtains; common, wall): sky-blue day pane + bright green. Measured: loud 32%, gloss 0%.
- gilded_chair (Gilded chair; ultra_rare): solid butter yellow: plastic, not gilt. Measured: loud 0%, gloss 0%.
- stage_curtain (Stage curtain; rare, wall): pure red on a big face. Measured: loud 32%, gloss 0%.
- patchwork_rug (Patchwork quilt rug; common): primary toy colours. Measured: loud 18%, gloss 0%.
- folding_screen (Folding screen; rare): pure red lacquer, sky trim, 2.5 tall. Measured: loud 57%, gloss 0%.
- brick_oven (Brick oven; common): red/orange dome on cold grey slab. Measured: loud 0%, gloss 0%.
- bat_wing_fan (Bat wing fan; rare, wall): orchid pink wings 56%. Measured: loud 56%, gloss 0%.
- shell_lamp (Shell lamp; rare): rose fan 45%. Measured: loud 50%, gloss 0%.
- pearl_chandelier (Pearl chandelier; ultra_rare, wall): rose dome 36%. Measured: loud 60%, gloss 0%.
- honey_table (Honey table; ultra_rare): solid butter yellow slab. Measured: loud 0%, gloss 0%.
- gumdrop_lamp (Gumdrop lamp; rare): orchid gumdrop, gloss. Measured: loud 63%, gloss 35%.
- swirl_rug (Swirl rug; rare): peppermint target, gloss. Measured: loud 36%, gloss 100%.
- table_for_two (Candlelit table for two; ultra_rare): gloss crimson, plum legs. Measured: loud 7%, gloss 96%.
- pearl_table (Mother-of-pearl table; ultra_rare): magenta / teal checker top. Measured: loud 38%, gloss 18%.
- moonveil_screen (Moonveil screen; ultra_rare): sky-blue panels 38%. Measured: loud 42%, gloss 0%.
- gilded_vault_door (Gilded vault door; ultra_rare, wall): rose neon ring. Measured: loud 7%, gloss 0%.
- jewel_window (Jewel rose window; ultra_rare, wall): rose + sky petals. Measured: loud 12%, gloss 0%.
- display_case (Display case; common): tinted sheet glass. Measured: loud 25%, gloss 0%.
- slime_jar (Slime jar; rare): cyan jar 44%. Measured: loud 85%, gloss 0%.
- fish_tank (Fish tank; rare): tinted sheet glass. Measured: loud 35%, gloss 0%.
- sunken_throne (Sunken throne; legendary): bright green posts, rose fan. Measured: loud 14%, gloss 0%.
- curio_feather_jar (Feather jar; common): sky jar 64%. Measured: loud 72%, gloss 0%.
- claw_toy_blocks (Toy block stack; common): primary plastic colours. Measured: loud 70%, gloss 0%.
- claw_sticker_star (Star sticker; common, wall): white sticker edge (modern sticker). Measured: loud 58%, gloss 0%.
- claw_sticker_moon (Moon sticker; rare, wall): white sticker edge, sky. Measured: loud 95%, gloss 0%.
- claw_toy_castle (Toy castle; ultra_rare): primary red / blue / green. Measured: loud 23%, gloss 0%.
- claw_rainbow_pennant (Rainbow pennant; legendary, wall): rainbow stripes. Measured: loud 43%, gloss 0%.
- claw_plush_slime (Plush slime; common): lime, 95% gloss. Measured: loud 98%, gloss 95%.
- claw_sticker_sun (Sun sticker; common, wall): white sticker edge. Measured: loud 48%, gloss 0%.
- claw_fair_bunting (Fair bunting; rare, wall): primary colour flags. Measured: loud 55%, gloss 0%.
- ship_in_bottle (Ship in a bottle; rare): cyan bottle glass 45%. Measured: loud 59%, gloss 0%.
- beacon_bottle (Beacon in a Bottle; common): cyan bottle glass 45%. Measured: loud 61%, gloss 0%.
- keepsake_bottle_boat (Nell's bottle boat; rare): cyan bottle glass 40%. Measured: loud 57%, gloss 0%.
- wall_mirror (Wall mirror; rare, wall): sky-blue mirror glass. Measured: loud 38%, gloss 0%.
- shop_rug (Tavern rug; common): bright green + pure red. Measured: loud 34%, gloss 0%.
- fishing_net (Fishing net; common, wall): pure red floats. Measured: loud 17%, gloss 0%.
- sink (Sink; common): sky-blue water. Measured: loud 9%, gloss 0%.
- glass_lamp (Glass lamp; rare): cyan glass band. Measured: loud 24%, gloss 0%.
- claw_plush_frog (Pond frog plush; common): bright green 82%. Measured: loud 85%, gloss 0%.
- claw_toy_knight (Toy knight; rare): sky tunic, red plume. Measured: loud 23%, gloss 0%.
- claw_plush_dragon (Little dragon plush; ultra_rare): pure red 75%. Measured: loud 78%, gloss 0%.
- claw_toy_barrow (Toy barrow; common): pure red cart. Measured: loud 35%, gloss 0%.
- claw_toy_windmill (Toy windmill; rare): bright green + red. Measured: loud 43%, gloss 0%.
- claw_plush_bone_king (Plush Bone King; ultra_rare): pure white 45%. Measured: loud 46%, gloss 0%.
- claw_toy_tavern (Toy tavern; ultra_rare): lime + red. Measured: loud 54%, gloss 0%.
- midwinter_snowberry_pot (Snowberry pot; rare): blended pastels off the 32. Measured: loud 40%, gloss 0%.
- herb_swag (Herb swag; common, wall): orchid bundle. Measured: loud 40%, gloss 0%.
- mithril_lantern (Mithril lantern; ultra_rare, wall): cyan / orchid glass. Measured: loud 46%, gloss 0%.
- kings_heart_jar (King's heart bell jar; legendary): rose heart, white 40%, 3.0 tall. Measured: loud 46%, gloss 0%.
- diamond_prism (Diamond prism; ultra_rare): rose base, cyan. Measured: loud 47%, gloss 0%.
- rug_runner (Rug runner; common): bright green + pure red. Measured: loud 0%, gloss 0%.
- spice_rack (Spice rack; common, wall): teal jars. Measured: loud 17%, gloss 0%.
- keepsake_dice_cup (Odo's dice cup; rare): pure red cup. Measured: loud 3%, gloss 0%.
- waiting_bench (Waiting bench; common): pure red cushions. Measured: loud 15%, gloss 0%.
- The 25 trophies (trophy_*): one material and shading pass for the set (matte, smooth, walnut instead of black plinth edges).
- Rank trim only (20; OWNER OPEN, see section 7): lute_stand, whistle_rack, applause_bell, rocking_chair, warming_pan, boat_shelf, tide_clock, bee_skep, pumpkin_scarecrow, pewter_rack, copper_kettle, ore_cart, deep_lamp, split_geode, canary_cage, winch, ore_sampler, ringbearer_hand, royal_bone_harp, prospector_pan.

## 4. ON-STYLE (191)
chair, sofa, table, lamp, rug, plant, barrel, crate, bench, desk, counter, counter_ext, bar, stall_table, shelf, sign, banner, bone_chair, skull_lamp, coffin_table, wall_torch, bone_throne, skull_trophy, mimic_chest, kings_banner, mounted_fish, driftwood_bench, anchor, bar_stool, round_table, long_table, mug_shelf, menu_board, keg_rack, brewing_barrel, stove, vine_bench, ember_lamp, heartwood_throne, register, tap_stand, prep_table, pantry, serving_hatch, curio_shelf, best_catch_plaque, shard_lantern, shard_reliquary, shard_obelisk, stage_boards, footlights, hand_drum, hurdy_gurdy, nightstand, night_candle, washstand, blanket_chest, pressed_turnip, pressed_potato, pressed_carrot, pressed_pumpkin, pressed_glowcap, pressed_beet, pressed_leek, pressed_onion, pressed_pepper, pressed_berry, pressed_brown_cap, pressed_sunmelon, pressed_honey_root, pressed_barley, pressed_cabbage, pressed_parsnip, pressed_butter_squash, pressed_hedge_plum, pressed_emberroot, curio_bird_nest, curio_spiral_shell, curio_pebble_stack, curio_lucky_horseshoe, curio_acorn_garland, curio_amber_bug, curio_fox_skull, plank_stool, plank_bench, plank_table, thatch_rug, clay_jug, stone_planter, lantern_post, claw_plush_mouse, claw_mini_mug, claw_pennant, claw_plush_cat, claw_mini_keg, claw_barrel_banner, claw_gold_tankard, claw_plush_owl, claw_plush_duck, claw_paper_lantern, claw_plush_bat, claw_plush_skeleton, claw_barrelby, midwinter_lantern_string, midwinter_candle_stand, midwinter_pine_sprigs, midwinter_banner, midwinter_lantern_post, feast_long_table, feast_long_bench, rod_rack, rope_stool, buoy_lamp, boot_planter, bait_barrel, shell_chime, wheelbarrow, rain_barrel, crop_crates, hay_cart, picket_fence, bird_bath, tool_rack, sundial, garden_well, rose_arch, coin_bronze, coin_silver, coin_gold, coin_bag, gold_ingot, gold_stack, vault_chest, log_basket, cheese_board, mulling_cauldron, ember_punch_bowl, trestle_table, keg_stack, iron_chandelier, weapon_rack, anvil, minecart_bench, pit_prop_shelf, pick_rack, coal_scuttle, nightpearl_orrery, ancestor_shrine, greedy_guts, golden_oak, keepsake_flour_barrel, keepsake_washing_basket, keepsake_lucky_net, keepsake_work_lamp, keepsake_mine_lantern, keepsake_herb_posy, keepsake_canary_cage, keepsake_boot_planter, renown_tally_board, renown_swing_sign, renown_copper_still, renown_gilded_cask, hearth_stool, cask_table, trestle_bench, candle_stand, banner_stand, candelabra, wine_rack, hunters_table, cushion_bench, coat_rack, lord_chair, feast_table, iron_brazier, wall_clock, music_box, dice_cup, bard_stool, stair_runner, brass_post, brass_wall_lantern, step_block, barrel_table, hanging_lantern, tankard_rack, dartboard, spice_bundle, antler_mount, potted_flowers, visitors_book.
Notes on some of these: stair_runner uses the blue stair accent the owner chose (kept); claw_paper_lantern reads as a paper fair lantern
(kept, watch); the garden pieces (well, hay cart, fence, scarecrow) are on-style as objects, whether they belong indoors is the player's choice.

## 5. Floors, walls, shell (from styleLooks.json and the game shots; the style textures were not put on a sheet)
- ON-STYLE: tavern bare floor (walnut planks), wood_planks, basket_oak, rush_matting, checker_tiles, plaster, wood_panels, plank_batten, green_wainscot, the timber frame, hall hearth, back bar, kitchen hearth and oven, taproom windows.
- RECOLOUR: the brewhouse floor (apartShell.ts BREW_FLOOR slate / steel / dusk: cold blue at night); stone_tiles and fieldstone and garden_pavers (cool grey, cellar only by the guide); blue_glaze_tiles (navy / sky); reed_wall and hedge (lime / green as a whole wall); copper_panels (orange / rust / butter as a whole wall); night_sky_plaster (navy / sky); brick and ivy_brick (rust / clay as a whole wall, same problem as the fireplace); red_carpet (uses pure red); the hotel bare wall (cream / rose).
- The garden arch in the kitchen's east wall carries loose bright green, red and magenta cubes (walls/start-kitchen-t0.jpg): recolour to forest leaves and crimson / cream flowers.
- Not judged: doors one by one, the cellar shell (not opened, see NOT DONE).

## 6. WALL AUDIT (the real game, new-game tavern level 1, kitchen apart; a geometry probe, not only eyes)
Method: tavstyle-walls.mjs hung each of 45 wall piece types at every spot the rules accept on every wall run (back, left, right, front;
a spot every 32 px, high and low), 5,054 accepted placements, and tested every triangle of the building, the dressing and the other
pieces against the piece's own part boxes (shrunk 0.03, reach under 0.04 ignored). 1,312 placements (26%) have building or dressing
reaching INTO the piece. A few tall floor pieces were swept along the walls the same way.

START LAYOUT (nothing placed by the player): one real clip. The Midwinter garland runs through the stove's chimney on the kitchen back wall
(reach 1.84 x 0.31 x 0.16, y 1.81 to 2.13). The stove also sits 0.11 into the wall dressing behind it (its model is 1.14 deep in a 1 deep cell).
Everything else in the start layout is clear.

REAL CLIPPING, by cause (worst first):
1. WALL PIECE BEHIND A TALL FLOOR PIECE. The rules let a wall piece hang where a floor piece stands against that wall: it ends up inside the
   pantry (226 placements, up to 0.44 deep), stove (169, 0.45), shelf (118, 0.54), barrels (128), brewing barrel (95), sink (86), prep table (73).
   No rule and no look gives way. This is the biggest source of "things inside each other".
2. TIMBER FRAME. Posts, braces, wall plate and rail (walnut, 216 spots; oak 128) pass through wall pieces hung on them; a post is 0.22
   out of the wall and deeper than most wall pieces. By plan S3 posts never give way.
3. SEASON GARLAND. Garland beads reach into any wall piece hung high on a back wall (187 spots, 39 of 45 types, y 1.81 to 2.2), and into
   every piece taller than 1.8 against a back wall. The season layer gives way to the hearth and Inn doors only.
4. WINDOWS. A wall piece may hang over a window on any wall: shutters (forest / pine, 72 spots each), frame and lit glass (gold, 77 spots)
   pass through it. The wall rule does not know windows.
5. BACK BAR. On the low wall behind the bar the bottles, crocks and casks (plum, green, crimson, cream, silver) and the taproom window do not
   all fold away: e.g. curio_shelf at 208,168 has the window 1.68 x 0.9 through it, sign at 208,182 has bottles 0.2 deep in it.
6. KITCHEN WEST WALL. Shelf goods, pegs and sacks (tan, clay, cream) stay in some spots: keepsake_herb_posy at 320,144 left has a 0.24 x 0.48 x 0.54 overlap.
7. FRONT WALL. Wall pieces can be hung inside the tavern's own sign (x 340, front) and inside the boards beside the front door (x 176 to 208, front).
8. SCONCES AND IRON (dusk, 124 spots): candle sconces and brackets inside wall pieces on the same post.
9. FOOTING. Long pieces hung low (wall_clock) reach 0.11 into the brewhouse stone footing.
TALL FLOOR PIECES against a wall also take dressing: pantry 23 of 36 wall spots, shelf 21 of 36, display_case 18 of 36, claw_cabinet 26 of 36,
glass_cabinet 12 of 18, sofa 11 of 28, chair 6 of 50 (what exactly reaches in was not broken down: stopped early).

ILLOGICAL, not clipping:
- 17 pieces are taller than the wall (2.3): claw_cabinet 2.94, kings_heart_jar 3.03, nightpearl_orrery 2.79, ancestor_shrine 2.74, rose_arch 2.71,
  golden_oak 2.56, midwinter_lantern_post 2.54, bone_throne 2.53, folding_screen 2.52, brick_pillar 2.48, garden_well 2.48, lantern_post 2.46,
  banner_stand 2.45, moonveil_screen 2.43, coat_rack 2.38, stone_fireplace 2.36, diamond_prism 2.35.
- Wall pieces that stick out far: renown_swing_sign 0.9, iron_chandelier 0.85, pearl_chandelier 0.69, sign 0.58 (they hang into the cell in front, through a doll or a tall piece standing there).
- Floor pieces deeper than their cell (they reach into the wall or the neighbour): bar, counter and counter_ext 1.13 to 1.15, stove 1.14, brewing_barrel 1.12, renown_gilded_cask 1.13, brick_oven 1.1, claw_cabinet 1.06, renown_copper_still 1.05, stone_fireplace 1.03.
- A sink and a prep table stand in front of the garden arch in the start kitchen (walls/start-kitchen-t0.jpg).

## 7. RESTYLE PLAN IN SLICES (each: before / after sheet from the same tools, critic pass, owner look, npm run check; look only, no SAVE bump)
- SLICE A, WALLS FIRST (code + look, no art): (1) the season garland gives way to placed pieces and tall pieces (YieldBatch boxes); (2) wall
  pieces and windows: either the wall rule refuses a spot over a window, or the window's shutters fold (owner / coder choice: a rule change
  touches shared/); (3) back bar, kitchen west wall, front-wall sign and boards join the give-way; (4) wall piece behind a tall floor piece:
  needs a decision (refuse in the rule, or lift / hide). Owner question below.
- DONE 20 Dec (branch art/tavern-style-20dec, sheets docs/art-sheets/tavern-style-20dec/): slice B whole; slice C window_curtains, gilded_chair, honey_table; slice D shop_rug, waiting_bench, stage_curtain, folding_screen, patchwork_rug.
- SLICE B, THE ROOM: brewhouse floor to warm stone; garden arch flowers; fireplace, pillar and oven to the brick swatches (oak / tan
  courses, walnut joint). Small, seen in every tavern.
- SLICE C, GLASS AND YELLOW: the 11 sheet-glass pieces to dark leaded glass, window_curtains to the shell window look, gilded_chair and
  honey_table to oak with gilt.
- SLICE D, CLOTH AND PAINT: pure red, bright green and primary pieces to madder, forest, woad (rugs, stage_curtain, folding_screen,
  patchwork_rug, fair prizes, stickers to tin charms).
- SLICE E, TROPHIES: one material pass for the 25.
- SLICE F, REMODELS: claw_cabinet first (a wooden fair crane booth; also brings it under the triangle budget), then song_stand, smoke_rack,
  glass_cabinet, pot_belly_stove.
- SLICE G, CANDY LINE and RANK TRIMS: only after the owner's answer.
- SLICE H, STYLES: the clashing floor and wall styles restyled under their own ids.
- LAST: the season layer rules of the guide (accent pair, butter lights only) checked on Midwinter.

WHAT THE PALETTE CHANGE TOUCHES: model builders in client/src/three/models/ (candy.ts, chunky*.ts, claw*.ts, trophies.ts, softBake.ts
material, the collection files), room/styleLooks.json, room/shell/apartShell.ts BREW_FLOOR, doors (garden arch). After each slice: the baked
bag icons (thumbs manifest test will fail until re-baked), threeValues.test.ts KNOWN_FAIL, styleLooks.test.ts, any colour-pinned model test.
shared/palette.ts does NOT change (Endesga 32 stays).

RISKS FOR OLD SAVES: none in data: ids, footprints, seats, surfaces, prices and ranks stay; a clashing piece is restyled in place and never
removed; unlocked floor and wall styles keep their ids. The risk is in feeling: a player who built a candy room or bought a bright piece sees
it change colour without asking (announce it in a Quill letter; show the candy proposal to the owner first). A wall rule that refuses
window spots must not unplace pieces already hanging there (old placements stay valid, like the door-zone rule). Icons lag until re-baked.

OWNER QUESTIONS
1. The candy line: restyle the 12 pieces as a Confectioner's set (honey, gingerbread, sugar jars; matte, tavern colours), or keep candy as it is and only take the gloss down?
2. Rank on the piece: brass, gilt and a gem instead of the sky / orchid trim line?
3. A wall piece behind a tall piece: forbid, or allow and let the wall piece show above?
4. Pieces taller than the wall: shorten them to 2.3, or accept?

## 8. NOT DONE (stopped at the usage limit)
- No pixel-critic pass and no second opinion on the marks: they are one artist's read.
- The recolour proof AFTER did not render (blank page after the edit); only the BEFORE is here. The model file was restored, nothing changed.
- Not opened: the cellar, tavern levels 2 and 3, old open-annex taverns ('Keep mine'), a dense player-built layout shot. The sweep covers level 1 only.
- Floor and wall style textures were exported but not put on a sheet; styles were judged from their colours and the game shots.
- Tiles are day renders in the gallery; only the start layout was seen at night in the game.
- The probe uses part boxes: a round or slanted part can count a near miss as a hit. Counts are upper bounds; the causes were each seen in the data.
