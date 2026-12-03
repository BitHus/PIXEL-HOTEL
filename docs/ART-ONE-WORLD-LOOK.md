# ART-ONE-WORLD-LOOK: one visual language (Fable spec, 3 Dec 2026; condensed by the manager)
Owner 3 Dec: pictures/icons do not fit, UI is three styles, gem ugly, ear, "not one world". Plus: ONE Lego-style baseplate is the ground everywhere; the player starts in a town. Full original text was in the Fable hand-back; this file is the build reference. Patterns only: say "plate" and "stud" in code/UI, no brand names, no logos.

## Decisions
- D1 ONE LAYER: STYLE-GUIDE-FIVE R1 (world smooth, UI pixel) is retired. Icons and UI follow the world: smooth, rounded, matte, light top-left.
- D2 Icons of things = BAKED renders of our own 3D models (same ortho camera as the game: yaw 45, 30 down; one studio light; no outline, no podium, no shadow oval). Replaces the pixel+outline icon plan.
- D3 ONE GROUND: the baseplate under rooms, town, world plates, avatar preview and card pictures.
- D4 ONE PANEL FAMILY "Lantern Toy": night body, plum-wood cards (the catalog card the owner likes is the base), 3 px CSS wood rim; the pixel 9-slice frame is retired.
- D5 Radii 8 / 12 / full (inner = outer minus padding, min 4).
- D6 Outline rule: UI surfaces 1 px ink ring + 1 px lit top edge + 2 px hard ink drop; rendered icons none (separation by value test, icon vs well >= 1.5:1).
- D7 Palette Endesga 32; NIGHT #262b44 panel body, PLUM-WOOD #3b2a33 to #2a1f2b cards/tiles, INK #181425 wells, cream #ead4aa text, one accent candle #feae34. Tan/parchment banned as button/tile fill (Book pages and speech bubbles only).
- D8 GEM = matte blue render of our own 3D gem (fx/gems3d.ts), cream number (not cyan). Chunky brilliant, table sky #0099db, top-left facets cyan (<= 20%), shadow facets navy #124e89, roughness 0.4, no sparkle, no glow.
- D9 FONT: pixel font for display (titles, labels, every standalone number); new --font-body (Fredoka, OFL, self-hosted) for sentences. Pixel never below 13 px, never italic, 3 words max.
- D10 HUD shape stays (round discs, pills, minimal right column; hard rules unchanged: no turn buttons, light button, magnifier, stick ring).
- D11 HUD/menu glyphs: things become rendered "charms" (small 3D models); abstract marks (X, chevron, check, bars) = flat cream SVG. No pixel PNG left in the HUD at the end.

## Rule table (360 / 412 wide)
HUD: chip disc 48/52; gem pill h44, gem 28/32, number 18/20 cream; menu disc 44/48; small discs 36/40 vis, 44 hit; corner stack disc 52/56; hotbar pitch 44/48 (icon 32/36); name plate pill h24/26, never over a panel or toast; toast r8, h40/44, 2 lines max.
Panels: r12, rim 3 px, w 344/396, header h44/48 with close disc INSIDE the header; tabs one row (scroll sideways, never two rows); chips h40 vis/44 hit; Menu tile = card component 102x92 / 118x100 (not .btn); catalog card 158x196 / 181x212 with 3 px rank lip; bag 6 / 7 columns, slot 48; buttons h44 (primary candle fill, one per screen).
Pressed: scale 0.96 discs/pills, translateY 1 px cards.

## Icon pipeline
Baked at build time (zero phone GPU): client/src/three/thumbs/ (thumbPlan.ts pure + tests, thumbScene.ts), client/three-thumbs.html, e2e/tools/thumb-bake.mjs, assets/thumbs/<id>.webp (slot 192x192 alpha, card 384x256 opaque on a plate patch), manifest.json with hash per model (stale-icon test). itemIcon.ts gets thumbUrl() first, familyIcons PNGs removed as thumbs land. Runtime path stays charMaker/thumbs3d.ts only (one WebGL context); yaw -0.25, studio light. Readability gate at 32 px: silhouette + luminance tests. Goods (drinks, dishes, crops, fish, ore...) need ~12 toy builders (A5, last); until then they keep their pixel icons.

## Baseplate
Stud pitch 0.5 unit (2x2 per cell), stud d 0.30 h 0.06; plate 0.5 thick, 0.06 bevel; rim 2 cells beyond the area. One hue per place (tavern/build green, town sand, crypt dusk, mine slate); stud top = plate top colour, only crescents differ. Field studs = ONE repeating texture (mipmaps, anisotropy 4); rim studs one InstancedMesh (<= 400); low quality = texture only. Budget: tavern phone stays <= 195k tris / 215 calls; realm gen 2 under 70k / 70. NO studs indoors by default (protects the approved interior); floors are smooth coverings flush over the plate. Slot icons have no plate; card pictures stand on a plate patch to the edges; avatar preview on a 2x2 plate piece (no podium).

## Town (start hub = castle square, flag still off)
Town plate sand 22x14 cells + rim; castle wall/tower/hotel/tavern fronts built from our real chunky blocks (no painted back plane); stalls chunky with ramp-colour awnings, rounded plum-wood signs carrying the same charm as the stall panel tab; goods on the counter are the baked models; stall panel = standard panel. First view 360x780: avatar inside the south arch, well centre, two stalls left/right with legible signs, plate rim studs visible bottom corners, one Travel disc.

## Task lanes (no shared files)
UI lane (ui/*.css, glyphs.ts, three/core/*.css, gameMenu3d, hudIcons, game/*.css): U1 tokens + .ui-card/.ui-chip; U2 Menu tiles; U3 panel family (needs owner before/after); U4 HUD pills/discs/hotbar/name plate/toast; U5 one-row tabs + chips; U6 catalog card + bag slots (no radial gradients, 6/7 columns); U7 font split (owner before/after); U8 glyph SVG set.
Art lane (models, blocky, gems3d, dropShapes): A1 ear (DONE 3 Dec, hair shell flush under hats + headSymmetry.test.ts), A2 gem (worker running), A3 icon hints, A4 ~11 charm models, A5 toy goods builders (last).
Render lane (thumbs/*, itemIcon.ts, familyIcons.ts, thumbs3d.ts): R1 thumbPlan+scene, R2 bake+manifest+tests, R3 wire furniture/blocks/gems/tools, R4 clothes as items, R5 card on plate (needs W1).
World lane (plate/*, world.ts, square/*, realm/*, preview3d.ts): W1 plateLook+plate3d; W2 tavern plot on plate + avatar preview (interior byte-identical, owner sees before/after first); W3 town on plate; W4 start in town (needs a design plan); W5 realm as a build plate (BLOCKED on PLAN-PLATE-WORLD).
Acceptance for every task: before/after sheet in docs/art-sheets, critic >= 7/10, phone shots 360x780 + 412x915 day+night, npm run check green. Take a BEFORE screenshot set before U1 lands.

## Pitfalls (short)
Keep the approved tavern light (bake with the studio rig, never touch stage.ts); no half-migrated bag (ship R3 with U6, A5 before calling it done; never add a pixelate filter); dark renders on dark wells (luminance gate = failing test, fix via iconHint); stale icons (manifest test first); one runtime WebGL context only; Menu .btn removal needs focus/disabled states; never rename selectors (aria-labels, gm3d-tile, panel-close, tab-btn, hud3d-pill); change tokens, do not sprinkle radius literals; pixel digits for standalone numbers; studs under feet get busy (one ramp step contrast); stud shimmer (mipmaps+anisotropy, check while walking); no brand words; update PLAN-CASTLE-SQUARE "painted back plane" to blocks; three-value test extended to plate colours.

## Needs owner OK before build
1. Realm as a plate and start in town change rules/saves/guide: need design plans (W4, W5 blocked; W1-W3 fine). 2. No studs indoors (default). 3. Retiring the pixel wood-and-iron frame (D4) and the font split (D9): show before/after sheets first. 4. D1 reverses STYLE-GUIDE-FIVE R1/R2/R12/R14/R15 and the CLAUDE.md UI LAYOUT line: edit them once the owner approves.
