# RESEARCH: PIXELLAB + ICON/ART PLAYBOOK (researcher, 4 Dec 2026)
Owner 4 Dec: "research PixelLab before we make art": beer, drinks and material icons keep looking "AI made" and are not one family. Owner additions: Aseprite is a first-class route; cover the 3D side. Sources: PixelLab MCP search_help per tool (free, read 4 Dec), get_balance, get_pro_flash_capabilities, pixellab.ai/docs (consistent style), the Aseprite plugin rulebook (rules/92-generated-art-tells.md, 83-ui-and-icons.md), our ledger (PLAN-PIXELLAB-ART), ART-ONE-WORLD-LOOK (D1/D2/D11), ART-FURNITURE-3D (CH1-CH8), RESEARCH-ICON-STYLE (R8), ICON-AUDIT, PIXEL-ART-GUIDE, sheets beer-icons-r9.png, skills-icons-r2.png. ZERO paid jobs were run for this study.

## TOP RULES (forward these to the beer-icon artist)
1. ONE FAMILY = A BAKE OF OUR OWN 3D MODEL (ART-ONE-WORLD-LOOK D2). A beer icon is the drink model (fx/drinkCharms3d.ts / charmGeo.ts) baked by `node e2e/tools/icon-bake.mjs --set=drink` with the game camera (yaw 45, pitch 30), one studio light from the top-left, matte, no outline, no podium, no shadow oval. Never put a PixelLab painterly PNG, a family-painter pixel PNG and a smooth bake in the same row of slots: that mix IS the "not one family" the owner sees.
2. SAME MODEL, WORLD AND ICON. The mug on the tray, the tap and the bag slot come from one model; the icon is never drawn separately, so they cannot clash. Fix the model, then re-bake; never paint over a bake to change the design.
3. SILHOUETTE OVER DETAIL. One object, about 80 % of the 32 px box, one focal feature (foam crown, handle loop), centred by visible pixels. Nothing smaller than 2 px survives at 32 px: drop it, or make it an icon hint (fatter foam lip, bigger handle hole, 2 px hoop). Drinks differ by VESSEL SILHOUETTE first (tankard, pint, horn, goblet, flask, bottle: R7 list), liquid colour second.
4. PALETTE AND LIGHT ARE FIXED. Endesga 32 parts only (iconCharms3d.test checks it), 3 tones per material from one ramp (dark / mid / light), ONE accent per icon, light top-left, no black surfaces (ink only as a value floor on dark fills), icon vs slot well luminance >= 1.5 : 1 on ink #181425 AND plum card.
5. KILL THE AI TELLS (section 2): no speckle bubbles, no soft gradients, no outline on every inner edge, no blown white highlight blobs, no equal detail everywhere, no steep or random camera angle. At most ONE deliberate glint.
6. PIXELLAB IS A SKETCHBOOK, NOT THE FACTORY. 57 generations left until 18 Dec (1943 of 2000 used; the 200 stop line is already passed): no paid job without an owner OK. If used: a 1-gen pixen thumbnail for an idea, or a pilot of create_1_direction_object (section 4); never ship raw output.
7. ASEPRITE HOLDS THE EDITABLE MASTER of every hand-touched pixel PNG: art-src/aseprite/icons/<family>.aseprite, one frame per icon, tag = item id, Endesga palette locked; `validate` + `aseprite:pixel-critic` before export. Anyone can open it later and fix one pixel instead of re-generating.
8. JUDGE AS A SET, NOT ONE ICON. Contact sheet in docs/art-sheets/ with the neighbours (pickaxe, bucket, ingot, ore, gem, the other drinks) at 32 px x4 and 1x, on ink and plum; critic >= 7/10; phone check 360x780 + 412x915 (tester). An icon that wins alone but stands out in the row fails.

## 0. Where we stand (facts, 4 Dec)
- get_balance: subscription Tier 1, 57 generations left, 1943 used, refill 18 Dec; credits $0.00. The memory note "1600 PixelLab credits" does NOT match this account (maybe the Aseprite extension's own login): ask the owner before relying on it.
- THREE icon families live side by side today, which is the root cause of "not one family": (a) PixelLab painterly PNGs (ICONS-2 sheets, R11; 1 px dark outline, many colours, speckle), (b) family-painter pixel PNGs (art-src/ui-icons/family.mjs, r7-drinks.mjs, R8 lit selective outline), (c) smooth 3D bakes (gem R2/R3, block icons R13, icon charms R1, skills R2, the beer R9 candidates A/B/C). D1/D2 of ART-ONE-WORLD-LOOK chose (c) for every THING; D11 makes abstract HUD marks flat cream SVG. (a) and (b) are legacy until ART-ONE-WORLD-LOOK A5 (toy goods builders) replaces them.
- beer-icons-r9.png shows it plainly: "before" (PixelLab/painter pixel beer: orange bubble confetti, white foam blob, outline on every edge) next to the three smooth bakes and the baked pickaxe/bucket/ingot/ore: the bakes already sit together; the old pixel mug does not.

## 1. Which PixelLab tool for 32x32 / 64x64 icons (from search_help, 4 Dec)
| Tool | What you get | Cost | Style controls | Verdict for us |
|---|---|---|---|---|
| create_1_direction_object, size 32 | up to 64 DIFFERENT items (item_descriptions[i]) in one call, review then select_object_frames | 10 gens (0.16 / icon) | up to 8 style_images (base64, our own 32 px icons), palette hex list + palette_name, max_colors | BEST on paper for a PIXEL family; untested by us; docs do not promise equal style across the 64 or say how scale/cropping behaves: pilot first |
| create_image_pro_from_style, 32 px refs | 64 candidates of ONE description | 10 gens | 1-4 style_images (MCP; site says up to 64 at 32 px), style_description, palette, max_colors, seed | best for ONE hero icon (pick the best of 64); canvas = largest style image, so use 32 px refs |
| create_image_pro, 32 px | 64 candidates of one description | 10 gens | ONE style image + style_copy (color_palette / outline / detail / shading), 4 labelled reference_images, palette | when you want only the outline + shading of a ref, not its colours |
| create_image_pro_flash (sheet) | ONE image; our ICONS-2 trick = a 128x128 4x4 or 192x160 6x5 sheet | 5 gens <= 96 px, 6 for 100-208 (0.2-0.4 / icon) | style_image (must fit the canvas), style_options booleans {color_palette, outline, detail, shading}, palette, max_colors, seed | what we used; sheets drift off the 32 grid, icons come out 36-40 px unless "each icon at most 26 px, clear margin"; a style image made it ignore the prompt (ICONS-3) |
| create_object_pro_flash, n=1 | one object, always facing south | 5 gens | style_image, style_options, palette | 5 gens per icon = too dear for families; fine for one furniture down view (old 2D) |
| create_image_pixen | one image, 16-28 px squares allowed | 1 gen | outline / detail / view, all "weakly guiding" | cheap idea thumbnails; not a family tool |
| create_image_pixflux | one image, img2img (init_image_strength: higher = keep more), color_image = forced palette | 1 gen | outline, shading, detail, isometric (weak) | redraw-over-our-own-sprite tests at 1 gen |
| edit_image_pro_flash | edit at native size; use_color_palette_correction keeps the source colours | 5 gens | text or reference | fix one off icon in a set without new colours |
Cleanup (cheap/free): reduce_colors 0.1 (palette_image = an Endesga strip, quantise ALL icons of a family in ONE call so they share a palette); correct_pixelart 0.1 (strength 0.1 = strays and soft edges only); unzoom_image 0.1 (only for upscaled pixel art >= 256 px; result is opaque on white); pixelart_workbench FREE (lint outline_gap/orphan_pixel, score 0-100, selout, reoutline, clean-lines, repair, inspect, compare, join sheets).
Controls that do NOT exist: no light-direction switch (write "light from the top-left" in the prompt and rely on refs), no outline-width switch, a seed is reproducibility not a style lock (search_help). Palette constrains colours, not outline or light.
Our own PixelLab lessons (ledger): a 10-colour palette made near-black tiles (pass all 32 Endesga + max_colors 12-16); style image larger than the canvas is refused (crop, never rescale); output is not Endesga unless palette is passed (snap anyway); max 8 concurrent jobs on Tier 1.

## 2. Why outputs look "AI" (catalogue: Aseprite rules/92 ids) and the fix
| Tell | Seen in our icons | Fix |
|---|---|---|
| C1 colour bloat / C2 near-duplicates | painterly PNGs carry 20-60 colours; the 32 px rule is <= 16 | reduce_colors on the WHOLE family in one call to an Endesga strip, max 12-16; then hand fix |
| X1 speckle as texture, C5 confetti | beer bubbles, ore flecks, foam dots | one or two 2-3 px clusters that follow the form, or none |
| X5 soft gradients, E2 soft AA | foam and glass fade through 3-4 near tones | 3 tones per material, hard edges |
| E5 dark outline on every inner boundary | mug staves, hoops, labels all inked | selective outline (R8 lit outline) for pixel icons; NO outline for bakes |
| C6 conflicting light / random camera | bar piece R11 (steep angle), icons lit from different sides | one camera (game yaw 45 / pitch 30 or one fixed pose class) and light top-left for the whole family |
| X4 equal detail everywhere, D1 mush | 20 tiny features at 32 px | delete until the 1x read passes; keep ONE focal feature |
| C7 pillow shading, white blob highlight | foam heads, gems | highlight offset to the top-left, shadow crescent bottom-right |
| S1 drift between sheets | ICONS-2 vs R11 vs R11b sheets differ in fill and line weight | generate a family in ONE call (or bake it), audit as a grid |
| G7 boxy fake pixelation of a render | a 3D render shrunk to 32 px then "pixelated" | do not pixelate bakes (ART-ONE-WORLD-LOOK pitfalls); if a pixel version is wanted snap the 32 px bake to Endesga (block-icon-bake --snap, or Aseprite recolor snap) + hand clean in Aseprite |
Prompt rules if PixelLab is used: short and concrete ("wooden tankard of amber ale with a thick cream foam crown, chunky, side view slightly from above"), name the light ("lit from the top-left") and size ("at most 26 px wide, clear margin, centred"), say "few colours, flat shading, no texture noise, no bubbles"; never a game name; one object per cell; no text.

## 3. Recipe for ONE icon family (the default: baked 3D)
1. STYLE LOCK: pick 3 approved anchors already in the family (gem R3, pickaxe charm, one block icon) and put them on the first row of every sheet.
2. BRIEF per icon: id, pose class (stand = top + front like furniture; face = lies in the picture plane), silhouette in one sentence, ramp (dark/mid/light Endesga names), one accent.
3. MODEL in charmGeo / the family file (drinkCharms3d.ts for drinks): CH1-CH8 of ART-FURNITURE-3D apply (chunky, rounded, 3 tones, no black, one silhouette, props 1.3x).
4. BAKE: icon-bake.mjs (vite on 5394): 32 px shipped + 128 px review copy in art-src/ui-icons/charms-r1; 4x render halved twice, smooth mipmaps.
5. GATES (tests + eye): Endesga parts test; luminance vs well >= 1.5 : 1; silhouette at 32 px (flat fill still reads); centring by visible box (hudIconCentre style test); no two icons of a family share a silhouette (as skills R2 test).
6. SHEET: docs/art-sheets/<family>-rN.png: before | after, 32 px x4 + 1x, with neighbours, on ink and plum.
7. CRITIC: aseprite:pixel-critic or an opus critic with PIXEL-ART-GUIDE section 6 + this file's top rules; >= 7/10; two failed tries = keep the old icon.
8. SHIP with --live (olds copied to art-src/ui-icons/old/<round>/), list ids in familyIcons / bake list, NEWS line, PLAN-PIXELLAB-ART ledger line (0 gens).
ACCEPTANCE CHECKLIST: reads cold at 32 px (one sentence names it); same camera and light as its neighbours; <= 3 tones per material + 1 accent; no speckle, no gradient, no outline; >= 1.5 : 1 vs well on both backgrounds; not a duplicate silhouette; tray/world model = icon model.
If the family must be PIXEL (owner choice, legacy 2D, or a goods group without a builder yet): 32 x 32, ~80 % fill, Endesga only, R8 lit 1 px selective outline + value floor (outline.mjs), light top-left, <= 16 colours, PIXEL-ART-GUIDE section 5 checklist; source = Aseprite master (section 5).

## 4. Cost and budget (from search_help prices; our balance 57)
| Job | Gens | Icons out | Per icon |
|---|---|---|---|
| bake from our model (icon-bake.mjs) | 0 | any | 0 (tokens + a vite run) |
| Aseprite hand icon / touch-up | 0 | 1 | 0 (most tokens and time) |
| create_1_direction_object size 32 | 10 | up to 64 different | 0.16 |
| create_image_pro_from_style / create_image_pro 32 px | 10 | 64 tries of one | 10 per kept icon |
| pro_flash sheet 128x128 / 192x160 | 6 | 16 / 30 | 0.2-0.4 |
| pro_flash single / object 32 px | 5 | 1 | 5 |
| pixen / pixflux | 1 | 1 | 1 |
| reduce_colors / correct_pixelart / unzoom | 0.1 | a family | ~0 |
BUDGET per family: baked family 0 gens. If a pixel family is ordered after the 18 Dec refill: ONE 10-gen create_1_direction_object pilot (16 items, 2-3 own anchors as style_images, Endesga palette, max_colors 14) + 0.2 for reduce_colors + correct_pixelart, then Aseprite clean; cap 20 gens per family (one retry). This cycle (57 left, under the 200 stop line): nothing without owner OK; at most one 10-gen pilot if he says yes.

## 5. ASEPRITE ROUTE (owner: first class)
- Tools: mcp__plugin_aseprite_aseprite__* via ToolSearch (preflight first; mode headless for batch work, live only in the owner's window), sprite_info, draw (batch ops), recolor (snap, shade, replace), transform (outline side inside/outside, diagonals false = 4-connected), palette (preset / ramp / analyze), look (preview 1x/3x, ascii, compare), validate (checks palette, strays, outline, banding, antialiasing; strict), reference (import a bake or a PixelLab draft on a locked layer), export (png, spritesheet). Read rules://index, rules://83-ui-and-icons, rules://92-generated-art-tells; skills aseprite:draw, aseprite:fix, aseprite:palette, aseprite:review; agent aseprite:pixel-critic.
- Sources: art-src/aseprite/ already holds 132 .aseprite files (furniture rounds, avatar layers). Icons: art-src/aseprite/icons/<family>.aseprite, 32 x 32, indexed mode with the Endesga 32 palette, one frame per icon, tag = item id, layers: art, notes (hidden). A ship script exports each tag to client/src/assets/.../<id>.png (export op frames with tags). Commit the .aseprite next to the PNG so the owner and any worker can open and fix one pixel.
- HYBRID RECIPE (base -> hand finish): (1) base = the 3D bake at 32 px (block-icon-bake.mjs has --snap for an Endesga-snapped copy; icon-bake.mjs has none yet: snap with recolor snap in Aseprite) or a PixelLab draft; (2) `reference` import it on a locked layer (or open the PNG); (3) run test (rules/92 rule 3): clean grid -> keep pixels, drifting -> redraw over it; (4) recolor snap to Endesga, palette analyze for near-duplicates; (5) by hand: silhouette, one outline style (R8 lit outline, transform outline 4-connected), ONE highlight top-left, remove confetti; (6) validate strict + look 1x/3x + pixel-critic; (7) save .aseprite, export PNG, sheet.
- Cost: 0 credits; most tokens and wall time (an icon is 3-6 tool calls plus a review). Use the headless mode to batch a family.
- Where it beats PixelLab for us: exact Endesga palette by construction, one outline rule applied the same everywhere, consistent across months (no model drift), editable later by anyone, fixes are one-pixel edits instead of re-rolls, free. Where it loses: slow for 50+ new shapes from nothing; a 3D bake gives the volume for free.

## 6. 3D ROUTE (the game is 3D)
How 3D art is made today:
- CODE GEOMETRY (default): furniture in client/src/three/models/ (chunky.ts .. chunky5.ts, tavern.ts, hotel.ts, kitchen.ts ...; helpers rb, sph, legs, tankard, fatBarrel), icon charms in three/fx/charmGeo.ts + iconCharms3d.ts + skillCharms3d.ts + drinkCharms3d.ts, gems fx/gems3d.ts + gemIcon3d.ts, blocks three/blocks (blockLooks / blockTextures, procedural textures), dolls people/blocky, baseplate per ART-ONE-WORLD-LOOK (stud texture + instanced rim studs). Colours from Endesga constants (C.*), rules CH1-CH8.
- BAKES: icons e2e/tools/icon-bake.mjs (three-icons.html), blocks block-icon-bake.mjs, gem gem-bake.mjs, furniture thumbs three/thumbs/ (THUMBS_3D flag, ?thumbs3d=1) + thumb-bake plan (assets/thumbs/<id>.webp, manifest hash = stale-icon test). Same camera as the game, studio light top-left.
- BLENDER HEADLESS (memory blender-headless-ok): art-src/blender/build_body.py, art-src/blocky/render.py (doll sheets), art-src/mobs/render.py; its lights are NOT the game renderer, so do not bake shipped icons in Blender.
Options compared:
| Option | Good for | Bad for | Editable by |
|---|---|---|---|
| Pure code geometry (three.js) | props, furniture, charms, gems: exact palette, cheap, testable, one model for world + icon | organic shapes (animals, cloth folds) | any coder/artist worker (TS) |
| Blender headless (.py builder + .blend kept in art-src/blender/, export glTF) | organic or high-poly sculpts, character body pieces, mobs | needs glTF loading + palette discipline; render != game light | owner in Blender, workers via scripts |
| PixelLab object tools (create_object_pro_flash, 8 directions) | 2D sprites only; at most a concept picture or a flat DECAL texture (sign face, banner, rug pattern) | not geometry; a PixelLab picture as an icon breaks D2 and clashes with bakes | regenerate only |
| Hand pixel textures in Aseprite on simple 3D shapes | block faces, rugs, banners, signs, book covers, plate decals: 16/32 px, nearest filter, Endesga | big smooth hero surfaces (use flat colour + light) | anyone, .aseprite in art-src/aseprite/textures/ |
RECIPE: consistent 3D prop + matching icon from the SAME model: (1) brief (id, footprint, silhouette, ramp, accent); (2) build in code (chunky helpers, CH1-CH8, 3 tones, no black, triangle budget CH8); (3) check in the gallery three-models.html?only=<id>&fit=1 next to its neighbours and a doll for scale; (4) register the same build in the bake list (charm or thumb) with its pose class; (5) bake 32 + 128; (6) gates of section 3; (7) one sheet showing world shot + icon side by side; (8) ship both in one commit. Never fix the icon alone.
Palette/light rules 3D: Endesga 32 surface colours only; matte (roughness high, gem 0.4); one key light top-left for bakes, the approved tavern rig never touched (stage.ts); no outline in world or bakes (actors get the fresnel rim, R2 of STYLE-GUIDE-FIVE); textures nearest filter + mipmaps; studs and plate per ART-ONE-WORLD-LOOK.

## 7. DECISION TABLE (per asset type)
| Asset | First choice | Second | Avoid |
|---|---|---|---|
| Item icon of a THING (drink, dish, tool, ore, ingot, gem, furniture thumb) | bake of our own 3D model (code geometry) | Aseprite hand icon (snapped bake or old PNG as base), only while no model exists | raw PixelLab PNG next to bakes |
| Goods group with no model yet (fish, crops, seeds) | keep the current icon until its toy builder lands (A5), then bake | Aseprite clean of the current PNG (palette, outline, highlight) | new PixelLab sheet (adds a 4th style) |
| Furniture (3D world) | code geometry (chunky*.ts) | Blender headless glTF for organic pieces | PixelLab objects (2D) |
| Block / floor / rug / banner texture | procedural code (blockTextures) or Aseprite 16/32 px texture | PixelLab pixflux 1-gen draft as a base, cleaned in Aseprite | gradients, noise fill |
| Character piece (doll, hat, clothing) | code geometry (people/blocky); clothes are the star | Blender headless for a complex piece | PixelLab characters (2D, other proportions) |
| UI frame / panel | CSS tokens (Lantern Toy, ART-ONE-WORLD-LOOK D4) | - | pixel 9-slice (retired), PixelLab UI assets |
| HUD abstract mark (X, chevron, check) | flat cream SVG (D11) | - | baked or pixel |
| Concept / mood idea before modelling | 1-gen pixen thumbnail or a written spec (Fable) | create_image_pro_from_style 10 gens after refill | shipping the concept |
| 2D frozen game (live 2D sprites) | no new art (frozen); Aseprite only for a bug fix | - | new PixelLab rounds |

## 8. Open for the owner
- One icon family: confirm D1/D2 (bakes for every thing) is final, so legacy pixel item PNGs are replaced (not restyled) as models land. Recommended: yes.
- PixelLab this cycle: 57 generations left, below the 200 stop line; a single 10-gen create_1_direction_object pilot only with an OK. Which account holds the "1600 credits"?

## Sources
- PixelLab MCP search_help (tool references: create_image_pro_from_style, create_image_pro, create_image_pro_flash, create_object_pro_flash, create_1_direction_object, create_image_pixen, create_image_pixflux, edit_image_pro_flash, reduce_colors, correct_pixelart, unzoom_image, pixelart_workbench), get_balance and get_pro_flash_capabilities, 4 Dec 2026.
- PixelLab docs, consistent style: https://www.pixellab.ai/docs/tools/consistent-style ("use multiple style images that share similar aesthetics"; style image limits per size) and https://pixellab.ai/
- Aseprite AI Artist 0.8.3 rulebook: rules/92-generated-art-tells.md (tell catalogue, thresholds: <= 16 colours at 32 px, 0 off-palette, 0 semi-alpha), rules/83-ui-and-icons.md (icon margin 2 px at 24-32, silhouette test, sets audited as a grid).
- Our docs: PLAN-PIXELLAB-ART (ledger + lessons), ART-ONE-WORLD-LOOK, ART-FURNITURE-3D, RESEARCH-ICON-STYLE, ICON-AUDIT, PIXEL-ART-GUIDE, ART-STYLE; sheets docs/art-sheets/beer-icons-r9.png, skills-icons-r2.png.
