# STYLE GUIDE FIVE: one visual language that reads as a sibling of the five games (design, 1 Dec 2026)

Owner (30 Nov / 1 Dec): "make the style like those games I have named": Travellers Rest, Growtopia, Pixel Worlds, Cubic Castles, Habbo.
HARD RULE (CLAUDE.md 1, 13): PATTERNS ONLY, ORIGINAL ART. We never copy another game's assets, names, palette hex, characters or layouts. Our colours come from Endesga 32 (shared/src/palette.ts) and nothing else.
Evidence ids ([tr-3], [cc-5] ...) are the screenshots of docs/RESEARCH-VISUAL.md section 8; TC / GP / HB / AU = RESEARCH-TRAVELLERS-REST-CUBIC, RESEARCH-GROWTOPIA-PIXELWORLDS, RESEARCH-HABBO, RESEARCH-ART-UNIFORM.
Mood sheet: docs/art-sheets/style-five.png (code-drawn by `node art-src/style/sheet.mjs`, run from the repo root).
This file is the AU7 "world rule on one page" draft (PLAN-BUILD-ORDER 4.4); the owner's style lock (Q32) still decides it.

## 1. PATTERNS WE ADOPT, PER GAME

### Travellers Rest (the heart: the cosy tavern)
1. WARM KEY, COOL OUTSIDE: amber wood lit by many small flames; outside the building is near black or deep blue [tr-3, tr-7, tr-2]. Ours: the approved indoor lighting (KEEP), night background #141a33-ish blue.
2. THREE VALUES: floor planks low contrast and darkest, furniture one step lighter, cloth and people lighter and more varied than the wood [tr-3, tr-7]. Ours: VS 4, the dark calm tavern floor (styleLooks.json kindBare.shop) is the start.
3. PROP RHYTHM: a candle on every table, a runner under each table group, bottles and taps on the bar back [tr-3, tr-7]. Ours: candle rhythm, runner and bottle shelf are built (K1 looks).
4. SIGNAL ON THE THING: small icon tags and a tiny progress bar right on the station or tree [tr-1, tr-4]. Ours: service tags, hit bar.

### Growtopia (chunky toy blocks, loud readable UI)
1. BRIGHT SATURATED FOREGROUND, DARKER CALM BACKGROUND, dark edges on what you touch [gt-3, gt-4, gt-8].
2. BIG HEAD, SMALL BODY: the avatar is wider than a block and reads in crowds [gt-1]. Ours: blocky B head 0.58 wide on a 0.44 torso.
3. BIG CHUNKY BUTTONS with a light outline on the world, no panels behind the counter [gt-0..5]. Ours: round dark discs, outline text, one gem pill.
4. SMALL BRIGHT POINT LIGHTS in dark worlds (torches, chandeliers) [gt-4, gt-8].

### Pixel Worlds (clean pixel blocks, tidy HUD)
1. ONE BACKGROUND HUE PER PLACE, set well apart from the blocks [pw-0, pw-2]. Ours: tavern night blue, realm sky, crypt ink, mine slate.
2. TIDY SLOTS: count bottom-right, a small type glyph, a coloured slot border per group, gold frame on the held thing [pw-7]. Ours: hotbar slots, rank colours.
3. HAVE/NEED with a green bar in craft windows [pw-5]. Ours: the recipe grid (built).
4. A PLAIN NAME PLATE on a ready thing ("punch to harvest") [pw-8]. Ours: ripe plant label, hit label.

### Cubic Castles (isometric candy blocks)
1. FACE SHADING: top lighter than the sides, each side its own shade, thin seams, tiny tone jitter per block [cc-2, cc-5]. Ours: heightReads.ts (built).
2. DISTANCE FADES into haze, which separates layers [cc-9, acc-1]. Ours: HAZE in heightReads.ts.
3. DOLL-HOUSE CUT: walls cut flat so the inside reads [cc-11]. Ours: the wall cut-away / lowering.
4. CANDY MATERIALS: soft, toy-like, flat simple textures, sunny light, see-through glass [cc-0, pcc-4; Cubic 9]. Ours: the candy-gloss line (PLAN-3D), glass and crystal block looks.
5. TARGET CUBE in the cell you will hit [acc-1]. Ours: the target ghost (built).

### Habbo (isometric rooms, tiny readable people, items with a use)
1. THE 2:1 ISO ANGLE, fixed; the ROOM is the picture [ahb-1]. Ours: orthographic yaw 45, down 30, fixed (PLAN-3D CAMERA, keep).
2. EVERYONE THE SAME HEIGHT; identity from clothes and the held thing (Engadget, VISUAL-GAMEPLAY 1.3).
3. DARK 1 PX OUTLINE, flat saturated pixels that age well; floor tile seams give depth [hb-0, hb-4].
4. "ALMOST EDIBLE" FURNITURE: glossy chunky rounded pieces in rich colours (owner memory, PLAN-3D candy-gloss). Two-state pieces you tap.
5. FAILURE TO AVOID: dim night rooms lose contrast [hb-1, hb-3]; chat buries the room [ahb-0].

## 2. THE SYNTHESIS: the rulebook (numbers)

ONE SENTENCE: a warm Travellers Rest tavern built from Cubic/Growtopia toy blocks, seen at Habbo's fixed iso angle, with a tidy Pixel Worlds HUD; world in flat palette colour with soft rounded shapes and no outline, UI and icons in crisp pixel art with a 2 px ink outline.

| # | Rule | Number | Code knob |
|---|---|---|---|
| R1 | Two layers | WORLD: flat palette colour, rounded shapes, pixel textures on ground and blocks only, NO outline. UI/ICONS: pixel art, Endesga 32 only, outline | AU7; kit.ts mat/box; family.mjs |
| R2 | Outline | Icons (R8, owner 2 Dec, replaces the 2 px ink ring): 1 px LIT selective outline, a darker Endesga step of the fill, two steps on the shadow side, ink only for dark fills (docs/RESEARCH-ICON-STYLE.md, art-src/ui-icons/outline.mjs). HUD text: 1 px ink shadow ring (`--ui-hud-text-shadow`). World: none; actors get a warm fresnel rim (strength 0.32, power 2.4; cool #9cc8ff in crypt/mine). A 3D hull outline (0.022 units) only as a SIGNAL (elite, wind-up, target) | family.mjs render; skin.css; people/blocky/rim.ts; mobs/mobKit.ts HULL |
| R3 | Light | ONE key from the screen top-left in every place; icons lit top-left (lit top/left rim, shadow bottom/right 2 px); a warm key indoors, cool outside. The approved indoor rig stays byte-for-byte | core/stage.ts; family.mjs |
| R4 | Ramps | Every material = one ramp of 4-5 Endesga steps, dark to light, HUE-SHIFTED (warm lights, cool shadows), never lerp to black or white. Icons use 3 steps + outline; textures 4 steps; a 3D surface uses 1 base step (light does the rest). The 11 ramps are in section 3 and on the sheet | blockTextures.ts shade() (to replace), kit.ts mat |
| R5 | Saturation | Big areas (floors, walls, terrain sides): HSV saturation 25-55 %, value 20-60 % indoors. Furniture and blocks you touch: up to 70 %. Only flames, gems, rare items, banners and the UI accent go above 75 %, and they stay under about 10 % of the screen. The realm by day may use the toy grass ramp tops (lime, butter) | styleLooks.json, blockLooks.json |
| R6 | Values (TR three values) | Floor darkest; furniture at least ONE ramp step above the floor under it; people and cloth at least TWO steps above the floor (luminance ratio 1.5 or more against their floor) | styleLooks.json kindBare, people/blocky/clothes.ts |
| R7 | Blocks | 32 texels per cell, nearest filtered. Bevel = 1 texel: top row + left column one step LIGHTER, bottom row + right column one step DARKER (directional, not today's even rim). Faces: top = light step, lit side = base, shade side = one step down. Noise: about 10 % of texels, one step either way; tone jitter +-3.5 % per block; +2.5 % per level; drop lip 0.8 / 0.9; seams at about half strength except near the cursor | blocks/blockTextures.ts rim(); heightReads.ts TONE_JITTER, LEVEL_TONE, DROP_LIP, SEAM |
| R8 | Shapes | Everything a little rounded: object corners 0.04 units (kit.box default), people 0.05-0.18 (head 0.18), blocks sharp cubes (the bevel is in the texture). No faceted icosahedron balls next to rounded boxes (AU) | kit.ts box/ball, people/blocky/shapes.ts |
| R9 | Characters | Blocky B "cosy three-head": 1.36 cells tall (legs 0.47, torso 0.43, head 0.5): head = 37 % of the height, head 0.58 wide on a 0.44 torso, mitten hands, same height for everyone; avatar about 12 % of phone screen height (VS 3) | people/blocky/proportions.ts BLOCKY (keep) |
| R10 | Gloss | Matte by default (roughness 0.85, metal 0). Candy/rare pieces: roughness 0.35-0.45 with one painted highlight stripe; metal 0.45 only with a light to catch it | kit.ts matLook |
| R11 | Camera | Orthographic 2:1 iso, yaw 45, down 30, fixed; wall cut-away near the camera; zoom eases | core/isoCamera.ts (keep) |
| R12 | UI shape | THREE radii only: 4 px (slots, small chips), 8 px (panels, menu tiles, cards), full (discs, pills). Discs 48 (52 in the corner stack), pills 44 tall, slots 52, tiles 96 x 88. Spacing on a 4 px grid: 4 / 8 / 12 / 16; 8 between buttons; 12 from the screen edge (+ safe area). Touch 44 or more | ui/lantern.css, three/core/hud3d.css, gameMenu3d.css |
| R13 | UI colour | Lantern Dark: night panel 0.92, ink 1 px line, slate lit top edge 1 px, cream text; ONE accent = candle gold (picked / act here); green = ready; red = danger; rank colours only on rank things | skin.css tokens (keep) |
| R14 | Font | `var(--font)` pixel stack (Pixel Digits, Pixel Caps, Pixelify Sans); 16 / 14 / 13 / 12 px; HUD numbers 20; never another font-family | ui/ui.css, sizes.css (keep) |
| R15 | Icons | One object per icon, fills about 80 % of 32 x 32, no line under 2 px, 3-4 colours + one highlight, each HUD button its own hue (Worlds blue-green, Shop red, Build orange/steel, Menu cream, Bag leather + gold) | art-src/ui-icons/family.mjs (keep) |
| R16 | Motion | Press = scale 0.94; pop-in 120 ms with a 1.15 overshoot; ease-out 150-250 ms; camera eases 0.15 s; idle bob on ready things; 3 crack stages on blocks; drops arc then magnet. UI motion stepped and short; reduced-motion turns slides off | lantern.css, hud3d.css, fx modules |

## 3. RAMPS (Endesga 32 names, dark to light; the swatches are on the sheet)
| Ramp | Steps | Use |
|---|---|---|
| WOOD | outline, walnut, oak, sand, cream | floors, furniture, handles |
| STONE | night, dusk, slate, steel, silver | stone blocks, kitchen tiles, iron |
| TOY GRASS | pine, forest, green, lime, butter | realm tops (day), leaves, ready marks |
| EMBER | crimson, rust, orange, gold, butter | flames, candle glow, hearth, accent |
| RED CLOTH | plum, crimson, red, rose, skin | banners, rugs, tunics |
| WATER / GEM | night, navy, sky, cyan, white | water, gems, the Worlds icon |
| CANDY | plum, orchid, rose, skin, white | candy-gloss rare furniture, candy blocks |
| BRICK / CLAY | walnut, rust, clay, sand, cream | brick, clay, pots |
| SKIN | walnut, tan, skin, cream | faces and hands |
| UI DARK | ink, night, dusk, slate (+ cream text) | panels, discs, slots |
| STAIR ACCENT | ink, navy, sky (+ gold, butter brass) | the one cool accent next to warm wood (section 6) |

## 4. CHANGE vs KEEP
KEEP (approved or already right): the indoor lighting look (stage.ts night rig, lamps, exposure 1.25 at night); the fixed iso camera; blocky B proportions; the icon family painter and its 2 px outline; Lantern Dark tokens and the pixel font; heightReads numbers; the rim + contact shadow on people; no world outline.
CHANGE:
1. Block bevel: the even 1 px dark rim (blockTextures.ts rim) becomes the directional bevel of R7.
2. Generated in-between colours: shade() lerps to white/black (blockTextures.ts, mine/mineMap3d.ts) become ramp steps (R4).
3. Radii: today 0, 2, 3, 4, 6, 8, 9, 10, 22, 28 px and 50 % are used (lantern.css, hud3d.css, gameMenu3d.css): fold into 4 / 8 / full (R12).
4. Realm by day: terrain tops one ramp step lighter and toy grass ramp (R5, R7); the realm should read as candy-bright toy land next to the warm tavern.
5. Light rigs: one presets file; the tavern preset copied exactly; other places tuned to R3 (AU8).
6. Furniture next to the dark floor: lift to R6 where a piece sits in the floor's step.

## 5. RANKED SLICES (a worker can build each; first three are quick wins)
| # | Slice | Files | Size | Owner sees |
|---|---|---|---|---|
| 1 DONE | DIRECTIONAL BLOCK BEVEL (R7): rim() paints top row + left col one step lighter, bottom + right one step darker; test that a face's corners keep the rule | client/src/three/blocks/blockTextures.ts (+ heightReads.ts SEAM check) | S | every block gets a chunky lit-top-left edge, like clean toy blocks |
| 2 DONE | TOY-BRIGHT REALM DAY (R5): terrain tops one step up the toy grass / wood ramps by day, LEVEL_TONE.perLevel 0.025 -> 0.03 (owner look) | blocks/blockLooks.json, blocks/heightReads.ts (+ test) | S | the realm reads as bright candy land; tavern unchanged |
| 3 DONE (radii only; --gap/--edge/slot top edge open) | UI SHAPE TOKENS (R12): `--r-sm 4px`, `--r-md 8px`, `--r-full 999px`, `--gap 8px`, `--edge 12px` in skin.css; replace the 11 radius values; slots get the 1 px lit top edge | ui/skin.css, ui/lantern.css, three/core/hud3d.css, three/core/gameMenu3d.css | S | buttons, slots and panels look like one chunky family |
| 4 DONE | RAMPS MODULE (R4, AU9): `three/core/ramps.ts` with the section 3 table; shade() and mine lerps use ramp steps; test: no surface colour outside the palette | three/core/ramps.ts (new), blocks/blockTextures.ts, mine/mineMap3d.ts | M | cleaner, warmer textures, no muddy greys |
| 5 | LIGHT PRESETS (R3, AU8): one file of named rigs; the tavern preset is today's numbers exactly; realm day, crypt, mine, char maker, title aligned to the top-left key. Neutral tone mapping only as a side-by-side shot for the owner | three/core/lightPresets.ts (new), core/stage.ts, crypt/crypt3d.ts, mine/mine3d.ts, charMaker/*, title/title3d.ts | M | places feel like one game; tavern looks the same [OWNER for any tavern change] |
| 6 TEST + REPORT DONE (no recolour yet) | THREE-VALUE CHECK (R6): a test computes floor vs furniture vs default-clothes luminance; lift pieces that fail by one ramp step | client/src/three/room/styleLooks.test.ts, models data, people/blocky/clothes.ts | M | tables, stools and people pop off the tavern floor |
| 7 DONE (oak_stairs + plank_stairs, shared/src/stairs.ts half-step heights, three/blocks/stairGeo.ts, avatar rises in 3D; corner stair open) | STAIR BLOCK SHAPES (owner stair, section 6): stairs straight + corner as block shapes, walkable as a half-step (ties to ROADMAP "IT: block shapes slabs, stairs, posts, rails" and ST3 walkable heights); rules in shared/ with tests | shared/data/blocks.json (shape field), shared/src (walk heights), blocks/blocks3d.ts, blockLayout.ts | M-L | you can build a real staircase out of blocks |
| 8 DONE (4 plain pieces: stair_runner, brass_post, brass_wall_lantern, step_block in furniture/suite.json + three/models/stair.ts; per-step autotile runner open) | STAIR SET PIECES (section 6): blue striped runner rug (per step, autotiles), brass banister post with a glass-ball finial, brass wall lantern; blocky, original, palette ramps of section 3 | shared/data/furniture/*.json, client/src/three/models/ (new hand models), icons via family.mjs | M | a beautiful staircase you can dress |
| 9 | CANDY-GLOSS RANK MATERIALS (R10): rare+ furniture and candy blocks get roughness 0.4 + a painted highlight stripe; one material per rank, no new draw calls per piece | kit.ts matLook, room/itemModel.ts, blocks/blockLooks.json | M | rare pieces look "almost edible", easy to spot |
| 10 | ICON RENDER PILOT (AU3/AU4, PLAN-BUILD-ORDER 4.4) with R2/R15 numbers: 10 furniture rendered from our models + pixel + 2 px outline step, 30 goods by the family painter; one sheet | art-src/ui-icons/, three/core/itemThumbs3d.ts (new) | M-L | bag and shop icons match the world and the HUD [OWNER Q32 lock] |
Not ranked but fits: Pixel look v2 (the Settings "Pixel look" draws at 1/3 today, core/stage.ts resize; 1/2 + an optional snap to the 32 palette colours would make the world match the UI hex) - an owner look test, M.

## 6. OWNER REFERENCE: the stair (small, secondary)
The owner sent two photos of a wood-panelled library staircase (docs/art-sheets/ref/owner-ref-stair-1.jpg, -2.jpg) and said "this style", then: "more like the games (haha), but a nice staircase". So the FIVE GAMES LEAD the style; the photo is a MOOD reference for ONE piece only, like docs/mood.png: never traced, never copied, original art.
What we take, in the game's blocky style:
- A STAIRCASE built from stepped blocks: dark wood (WOOD ramp, walnut base) with ONE light trim line (sand) on each step's top edge and a dark lip (outline) below it.
- A blue striped RUNNER on the treads: navy base, sky top highlight, ink stripes at both edges (the STAIR ACCENT ramp).
- BRASS banister posts (gold base, butter lit side, orange shade side) with a small glass ball finial (navy + a white/cyan glint) on the newel post; a wooden handrail.
- Optional brass wall lantern with a butter candle (a warm point, like the existing lamps).
- Palette touch only: warm wood + ONE cool blue accent is allowed as a pairing anywhere (rugs, banners); no panelled-wall or wallpaper style is planned from it.
Slices 7 and 8 above build it; the sheet's panel 6 shows the idea in code art.

## 7. Open for the owner
- Q32 style lock: this rulebook (R1-R16) as the one-page world rule.
- The realm-day brightness (slice 2) and Pixel look v2 are look changes: owner sees a before/after first.

## 8. THREE-VALUE REPORT (slice 6, 1 Dec 2026)
Helper client/src/three/room/threeValues.ts (relative luminance, one ramp step = contrast ratio 1.22, people two steps = 1.5); test threeValues.test.ts builds every floor-standing furniture model (not wall items, not things on a surface), takes its main colour (opaque, unlit material with the most surface area) and compares it with the tavern floor tint (styleLooks kindBare.shop floor: walnut, ink, walnut). The test keeps this list in KNOWN_FAIL: a new failure or a recoloured piece fails it until the list is updated. 29 of 85 pieces fail (main colour walnut #733e39 is the floor's own step unless noted):
sofa, table, bookshelf, bed, counter, counter_ext, bar, display_case, coffin_table (night #262b44), mimic_chest, bar_stool, round_table, keg_rack, pantry, serving_hatch, farm_barrel, twin_lanterns (plum #68386c), plank_bench, plank_table, lantern_post, barrel_table, weapon_rack, anvil, banner_stand (plum #68386c), wine_rack, hunters_table, lord_chair, feast_table, bard_stool.
DONE 1 Dec (ui FURNITURE LIFT): 27 of the 29 lifted; coffin_table and twin_lanterns stay in KNOWN_FAIL (their dark/plum look is the design). Was: lift the main body to oak (one step up the wood ramp) and keep walnut for legs and trim. The default clothes (people, two steps) are not checked yet.
