# RESEARCH: ONE UNIFORM LOOK (art researcher, 1 Dec 2026)

Owner: "the whole game must be uniform; icons are in many different styles". Does not repeat docs/RESEARCH-VISUAL.md.
Method: code reading, the sheets in docs/art-sheets, web pages (section 6). No browser, no PixelLab calls, nothing spent. Patterns only, never another game's art.

## 0. Two findings to check first (from code, NOT yet seen in a browser)
1. **The 3D page never loads the item PNGs.** `render/spriteStore.ts` is filled only by `loadSprites()`, and only the 2D `game/core.ts` (lines 61, 83) calls it. Nothing under `client/src/three/` does. So `ui/itemIcon.ts` should fall through to the code shapes (`render/iconPixels.ts`) in the 3D bag, hotbar, catalog and panels. The 219 PNGs (and the 10 new gear icons) would then be 2D only. HUD icons (`ui/pixelIcons.ts`) and skill icons (`ui/skillIcons.ts`) load by themselves. So 3D mixes: HUD family, code shapes, painterly skills, smooth 96 px renders in the character maker.
2. **Item colours are broken in 3D.** `color` in the item data is a PALETTE INDEX (2D uses `PALETTE[color]`). `three/room/itemModel.ts:8`, `three/tavern/barLooks3d.ts:20,32` and `three/mine/mineMobs3d.ts:90` pass the number to `THREE.Color`, so 28 means hex #00001c. Expected: near-black drink and dish fills and drop chunks, dull dim bottles. Index 0 falls back to tan. This is a bug and needs no art decision.

A tester should confirm both with the bag, the catalog and a served table.

## 1. How cozy blocky games keep one look
| Rule | Source or reason | Our state |
|---|---|---|
| One palette, one place | A low-poly guide uses one small flat-colour palette for every model [1] | Good base: `kit.mat(paletteName)`. Leaks below |
| Same level of simplification everywhere | One much more detailed object breaks the world [1][2] | Mostly good |
| One light recipe: key light, coloured ambient, colour grade, ground shadow, rim on actors [1] | Mood may change per place, the recipe may not | Several separate rigs |
| Output colour must match chosen colour | ACES darkens and desaturates matte colours; Khronos PBR Neutral is built to keep base colours (1:1 in a mid range, under even white light) [3][4] | We use ACES |
| One outline rule | One line language per layer | World has none (right); UI is 2 px |
| Style sheet early: shapes, light, colour, perspective [5] | New content then copies a rule | We have rules for 2D, not for 3D |
| UI matches world | My inference: same palette, camera and light direction in icons as in the room | Not the case |

Our own rule, proposed: **world = flat palette colour, soft rounded blocks, no outline, light from the top-left. UI and icons = pixel art, exact Endesga 32, 2 px #181425 outline. Shared = palette, shapes, light direction.**

## 2. Where our 3D breaks it (paths under client/src/three/)
- **Tone mapping:** ACES at exposure 1.25 at night, 1 by day (`core/stage.ts:26,72`), 1.15 in `charMaker/thumbs3d.ts:27-28` and `preview3d.ts:34-35`, 1.25 in `title/title3d.ts:30-31`. World colours cannot match the HUD hex. Coloured lamps also shift colours, so no tone mapper gives an exact match in the room; icons must be rendered apart from it.
- **Light rigs written by hand** in `core/stage.ts`, `crypt/crypt3d.ts:80`, `mine/mine3d.ts:74`, `charMaker/thumbs3d.ts`, `preview3d.ts`, `title/title3d.ts` and two galleries. Put named presets in one file.
- **Off-palette literals:** 97 of 158 hex literals in `three/` (rough regex count, tests skipped). Light and sky colours are fine. Surfaces are not: `outdoors/farmScene.ts` (16), `crypt/cryptMap3d.ts` (12). `game/roomDrops3d.ts:13` has its own rank colours instead of `RANK_COLORS`.
- **Generated in-between colours:** `shade()` lerps to white or black (`blocks/blockTextures.ts:10`, `mine/mineMap3d.ts:28`). Use palette ramps.
- **Two surface languages:** nearest-filtered pixel textures on blocks, floors, crypt and mine; flat colour on furniture. This works only as a written rule: texture on ground and blocks, flat on objects. Keep 32 texels per cell (blocks do; floors are 64 over 2 cells, `world.ts:100`, `room/styleLooks.ts:229`).
- **Shape language:** rounded boxes (`kit.box`) and chamfer boxes (`mobs/mobKit.ts`) next to icosahedron balls and trees (`kit.ball`, `outdoors/outdoorKit.ts`), a dodecahedron drop (`mine/mineMobs3d.ts:96`), cylinder and ball mugs and plates (`room/itemModel.ts`). Round barrels are fine; faceted balls read as another kit.
- **Stand-ins:** every drink is one mug and every dish one plate with a ball (`itemModel.ts`). Every fish is one body in two colours (`game/catchShow3d.ts` buildFish3d). I saw no special model for boot or bottle catches.
- **Grounding:** contact shadow and rim only on people (`people/contactShadow.ts`, `people/blocky/rim.ts`). Do not add a world outline (cost and noise on a phone); keep outlines for signals (elite, wind-up).
- **Metal:** `matLook` and held items use metalness about 0.45, and I found no scene environment map, so metal may look flat or dark. Not seen.
- **Character maker thumbs:** antialiased 96 px smooth renders (`thumbs3d.ts:17,24`) beside pixel text and pixel icons.
- **Four types without a hand model:** the `renown_*` pieces (built from the 2D `art.boxes`).

## 3. The 209 painterly PNGs (219 minus 10 gear)
| Group | Count | 3D model today |
|---|---|---|
| Furniture | 52 | YES, all 52 hand-made (`models.ts` HAND_MADE) |
| Clothing | 44 | YES (`people/blocky/`; `blocky.test.ts` demands a part for every clothing id) |
| Food 18, drinks 10 | 28 | generic stand-in only (tinted mug or plate, see bug 2) |
| Fish and catches | 18 | generic fish only |
| Materials | 37 | no (only a tinted drop chunk) |
| Crops | 13 | no item model (growing-plant forms in `blocks/plants3d.ts`, shared by form) |
| Seeds 14, gems, gold, key | 17 | no |
| Health potion | 1 | no |

**96 of 209 have a real own 3D model; 46 have only a shared stand-in; 67 have none.**

The "about 62 code-only shapes" in ICON-AUDIT are in part stale: by file check 44 furniture ids have no PNG in `icons/` or `furniture/`, and 40 of them have a hand model (all but `renown_*`). 12 blocks have no PNG, but blocks are textured cubes in 3D. Block seeds are code shapes by design. Also: 39 of the 52 furniture PNGs are overridden in 2D by the furniture sprite, a third picture of the same thing.

## 4. Pipeline options
| | (a) Render our 3D models | (b) Family painter (`art-src/ui-icons/family.mjs`) | (c) PixelLab with style reference |
|---|---|---|---|
| Covers | 96 of 209, about 40 shape-only furniture, blocks | all, one recipe each | all |
| Uniform | very high: one camera, light, outline | very high: same painter as the HUD | medium: drifts, not exactly Endesga 32 (needs snapping) |
| Icon matches the thing placed | yes, always | no | no |
| New content | free | one recipe line | generations every time |
| Cost | 0 gens; M of code | 0 gens; M to L of drawing code (gear.mjs: 16 icons in 218 lines; templates cut this) | single: 5 per icon (about 1045 for 209). Sheets: 6 per sheet of 16-30, about 0.2-0.4 per icon before retries (about 50-100 for 209) |
| Risks | thin or flat pieces (chandelier, net, curtains, rugs) read badly at 32 px | flatter, less charm on fish and food | sheets drift off the grid; a style image made the model ignore the prompt (ledger ICONS-3) |

PixelLab numbers are from the ledger in docs/PLAN-PIXELLAB-ART.md. Its last recorded total is 1656 of 2000 (20 Nov, later entries add 0), so about 344 would be left. The live balance was not checked. ICON-AUDIT estimated about 320 for a regeneration, which would use nearly all of it.

Counter-evidence for (a): one studio dropped raw 3D renders as icons because they looked unpolished, and moved to a shared icon palette and dark outline [6]. So (a) needs the pixel post step, not a plain screenshot. Low-res render, palette limit and outline pass are a known three.js combination [7].

### Recommendation: (a) for things with a model, (b) for flat goods, (c) not now
One 32 x 32 output contract for both:
1. **Render (a):** own offscreen scene, never the room's lights. Orthographic, yaw 45, down 30 (the game camera). NoToneMapping, one top-left key plus fill, transparent background. Render about 4x, then reduce to a 28 px box by most-common colour per block, hard alpha, snap to Endesga 32 within each material's ramp (nearest RGB alone makes muddy jumps).
2. **Outline:** the 2 px #181425 ring from the family painter, centred by visible box.
3. **Overrides:** small data table per id (yaw, zoom, hide parts, or "use painter").
4. **Where:** at runtime with a cache, like `thumbsOf` in `thumbs3d.ts` (the icon functions are synchronous, so it fits `itemIcon.ts`). Share one WebGL renderer for thumbs; measure the first open of the catalog on the S24 and render lazily. Clothing: render the piece alone, not 44 near-identical figures.
5. **Painter (b):** about 35 templates (mug, bowl, plate, pie, fish body shapes, root, mushroom, seed bag, ore, bar, pelt or wing, ring, bone, jar), each recoloured and given one distinct detail. Silhouette must differ, not only colour.
6. **Order of lookup in 3D:** family PNG, then render, then code shape. Do not load the old painterly PNGs into 3D as the "fix" for finding 1: it brings the mixed style back.

## 5. First batch: 40 icons
Order is my ESTIMATE from the starting items, the daily tavern loop and loot ranks. There is no play data.

**Painter, 30:**
- Tavern loop (12): root_ale, roasted_turnip, turnip, potato, turnip_seed, potato_seed, carrot, carrot_seed, carrot_cider, potato_stew, carrot_soup, sweetmead
- Farm and lake (10): wood, cloth, mudfin, reed_minnow, pebble_perch, silver_dace, grilled_perch, pumpkin, pumpkin_seed, pumpkin_stout
- Crypt and mine (8): slime_gel, bone, health_potion, key, copper_ore, iron_ore, copper_bar, coal

**3D render pilot, 10:** bar, table, chair, bar_stool, stove, brewing_barrel, register, tap_stand, serving_hatch, lamp

Gate: one sheet at 1x and 3x, old and new, next to HUD icons on the real slot background. The owner locks it. Then the other 87 furniture and clothing renders of the 96 run automatically (9 of the pilot are among the 96; the bar has no old PNG), and about 83 painter icons follow in groups. Gems and gold in item slots should reuse the HUD family PNGs.

## 6. Sources
1. https://bugnet.io/blog/low-poly-3d-a-style-guide-for-small-teams (vendor blog; says nothing about UI)
2. https://unity.com/blog/game-art-styles-guide (search summary only)
3. https://modelviewer.dev/examples/tone-mapping
4. https://github.com/KhronosGroup/ToneMapping/tree/main/PBR_Neutral ; three.js lists NeutralToneMapping: https://threejs.org/docs/#api/en/constants/Renderer
5. https://80.lv/articles/how-dorfromantik-expands-its-cozy-world-through-minimalist-design (search summary only)
6. https://www.chasing-carrots.com/how-to-create-inventory-icons/
7. https://awesome.ecosyste.ms/projects/github.com%2Fwoodneck%2Fthree-pixelate-showcase (search summary only)

## 7. Art actions, ranked (S under 1 day, M a few days, L a week or more)
Files are under client/src/ unless they start with art-src/ or docs/. "Lock" = needs the owner's style-lock first.

| # | Action | Size | Files | Lock |
|---|---|---|---|---|
| 1 | Fix item colours: use `PALETTE[color]`, with a test | S | three/room/itemModel.ts, three/tavern/barLooks3d.ts, three/mine/mineMobs3d.ts | no |
| 2 | Tester confirms which item icons show on three.html (finding 1) | S | none | no |
| 3 | Icon render pilot with the pixel post step, 10 pieces and a sheet | M | new three/core/itemThumbs3d.ts, ui/itemIcon.ts, art-src/ui-icons/family.mjs (outline rule) | yes |
| 4 | Painter batch of 30 flat goods, sheet, then 3D uses the PNGs | M | new art-src/ui-icons/goods.mjs, assets/sprites/icons/, ui/itemIcon.ts | yes |
| 5 | Render the other furniture, blocks and clothing; per-id overrides | M | itemThumbs3d.ts, override data file, three/people/blocky/ | yes (same lock as 3) |
| 6 | Remaining about 83 painter icons; block seeds from one template | L | goods.mjs | yes (same lock as 4) |
| 7 | Write the one-page 3D style sheet (the rule in section 1) | S | docs/ART-STYLE.md | yes |
| 8 | Light presets in one file; side-by-side ACES and Neutral shots of tavern, farm, crypt; retune exposure and lights | M | three/core/stage.ts, crypt/crypt3d.ts, mine/mine3d.ts, charMaker/, title/title3d.ts | yes (changes the approved warm mood) |
| 9 | Move surface colours and rank glows to palette ramps; add a test that fails on new off-palette surface colours | M | three/outdoors/farmScene.ts, crypt/cryptMap3d.ts, game/roomDrops3d.ts, blocks/blockTextures.ts, mine/mineMap3d.ts | no (before/after shot) |
| 10 | Character-maker thumbs through the same post step, at 64 px | S | three/charMaker/thumbs3d.ts, charMaker3d.css | yes |
| 11 | A few distinct mugs, bowls, plates and pies in blocky shapes, matching the icons | M | three/room/itemModel.ts | yes |
| 12 | Blocky pass on faceted balls and drop chunks (trees first) | M | three/kit.ts users, outdoors/outdoorKit.ts, blocks/plants3d.ts, mine/mineMobs3d.ts | yes |
| 13 | Skill icons (99, painterly) into the family; look at an outline test sheet first (itempass alone was judged not enough) | L | assets/ui/skills/, art-src/ui-icons/ | yes |
| 14 | Hand models for the four renown pieces | S | three/models/ | no |
| 15 | Optional PixelLab polish only for legendary goods the painter draws weakly; snap to the palette; ask for budget first | S | assets/sprites/icons/ | yes |

Not covered: no screenshots of the current build, no performance measurement of runtime icon renders, and the metal remark is unverified.
