# ICON AUDIT (artist, cloud, 30 Nov 2026)

Owner wish: THE GAME MUST BE UNIFORM (memory uniform-icons-style, docs/PLAN-HUD-TUTORIAL-REDO.md part B). Every icon the player sees, looked at in rendered sheets (PNG contact sheets at 4x; the code shapes rendered through iconPixels.ts), judged against ONE target family.
Draft of that family: docs/art-sheets/ui-icons-stylelock.png (12 icons; `node art-src/ui-icons/stylelock.mjs`, drafts in art-src/ui-icons/stylelock/, nothing live replaced).

## R11b ICON FIXES + SEED FAMILY (3 Dec, artist; 6 PixelLab generations)
- Ship: node art-src/ui-icons/r11-ship.mjs, r11-blocks.mjs (skips call_bell live), then r11b-ship.mjs (PixelLab sheet art-src/pixellab/icons-r11b/s6.png, 4x4) and r11-seeds.mjs (code; data dump npx tsx art-src/ui-icons/r11-seeds-data.ts). Olds of the 12 R11 icons in art-src/ui-icons/old/r11b/. Sheet docs/art-sheets/icons-r11b.png (npx tsx art-src/ui-icons/r11b-sheet.ts; BEFORE | AFTER, 97 pairs).
- Redone: call_bell (brass desk bell), renown_swing_sign (fills the box), t_shirt + hoodie (light, contrast on the slot), mudfin, doublet (plum + gold), wine_rack, claw_cabinet, key, iron_ore (grey rock + rust flecks + iron nuggets), bone_dust, glass_bottle; NEW: gem (R4 brilliant in pink), midwinter_ticket, the 8 dyes (one vial, liquid recoloured), 75 seeds/saplings in ONE family: silhouette = category (egg + cube = block, flat oval + drop = drink, acorn = furniture, diagonal bean + seam + button = clothing, speckled egg = crop/material, sprout in soil = sapling), colours from the data, lit top-left rim, a clean diamond pip bottom-right for rare (cyan) / ultra rare (orchid) / legendary (gold). All listed in three/core/familyIcons.ts.
- Critic 2nd pass 7/10 (before its seed fixes): OPEN item fixes all yes or nearly. Fixed after it: clothing bean (read as lips), drink seed (read as fruit), dark seeds (lit rim), block cube (top lighter), rank pip (clean diamond), iron_ore rust, black dye highlight. STILL OPEN: wine_rack bottles read as a lattice, glass_bottle thin (about 30 % width), hoodie one step lighter, mudfin brown on brown, the 10 red/brown acorns look alike (data colours), dye vials narrower than the old flasks. Not shipped: the sheet's coin ('coin' is not an item id; spriteAssets test) and pink gem cell. counter/counter_ext (retired), the 27 food variants (root_pot/root_roast/fruit_glaze/fish_pie), the 3 pinewarm_cider tiers and 5 midwinter furniture still draw code shapes.

## R11 ITEM ICONS (3 Dec, artist; 30 PixelLab generations)
- 308 item ids added to three/core/familyIcons.ts (glob now icons/*.png): 35 BLOCK CUBES in code (art-src/ui-icons/r11-blocks.mjs, 'tone' outline after the critic), 121 NEW PixelLab icons (sheets art-src/pixellab/icons-r11/s1..s5: 15 clothes incl. medieval redraws of t_shirt/hoodie/overalls/baggy/long_sleeve, 16 claw prizes, ~85 furniture thumbs, ingots, tap stand), 152 older painterly PNGs LIFTED (r11-lift.mjs: dark edge -> ink -> R8 lit outline, recentre, never scaled). Ship: node art-src/ui-icons/r11-ship.mjs then r11-blocks.mjs. Olds art-src/ui-icons/old/r11/. Sheet docs/art-sheets/icons-r11.png (code BEFORE | AFTER~).
- Critic 6/10 on the first pass; cube outline/values fixed (tone outline, lighter dirt/obsidian/rune_stone/glass, tile seams on clay/sandstone, woven wicker). OPEN from the critic: call_bell still a cube with a dot; renown_swing_sign small (50 % fill); t_shirt/hoodie low contrast; mudfin/doublet muddy (doublet is red plaid, data colour plum); wine_rack/claw_cabinet busy; some lifted old icons are small (key, iron_ore, bone_dust, glass_bottle). Still code shapes: gem, the 8 dyes, coin, counter_ext (retired), the 88 seeds outside the family list.

## R8 OUTLINE + R7b (2 Dec, artist; spec docs/RESEARCH-ICON-STYLE.md)
- R7 FINISHED: `node art-src/ui-icons/r7-drinks.mjs --live` ships all 58 (SHIP = all). R7b redraws (override block in the script): sweetmead (curved horn, no stand), ember_stout (cream head, ember core), pumpkin_pie (pieSlice wedge), sunmelon_tart (round open tart with melon crescents), eel_pie (pewter dish, domed lid, one eel head), cap_skewers (one skewer, 3 mushrooms); critic fixes: aged seal = cream wax + gold star, seals smaller (r 4.4), pumpkin_stout toasted head, one ice cube on frost_cider, potato/beet stew in cream bowls, glowcap broth + hotpot lighter iron. Sheet docs/art-sheets/drinks-food-r7b.png (BEFORE | AFTER + the 30 tiers).
- WIRED: ui/itemIcon.ts caskIconUrl tries <drink>_<tier>.png first (code band = fallback); three/core/familyIcons.ts lists all 58 (+ test serves eel_pie, sweetmead_reserve).
- R8 OUTLINE: 1 px lit selective outline + value floor (outline.mjs softenPx). Live: 68 ui/icons + the family item PNGs (r8-outline.mjs, re-runnable from old/r8/), family.mjs toPng (every future family icon), render/iconPixels.ts (code shapes). Sheets: icon-outline-test-r8.png (4 variants), icons-r8-outline.png (97 before/after). Critic 7/10 on the set, value-floor fix applied (dungeon, lantern, fish, berry/plum seeds, greens).
- NEW action icons ui/icons punch.png (fist), jump.png (green up arrow + dust), dodge.png (blue roll arrow): art-src/ui-icons/r8-actions.mjs, candidates in r8/cand/. HOOK (coder/ui): realm/realmHud3d.ts Jump + Punch buttons and crypt/fightButtons3d.ts rollIcon() -> pixelIcon('jump' / 'punch' / 'dodge') (add the names to ui/pixelIcons.ts IconName + three/core/hudIcons.ts).
- OPEN: ui/skills (99 painterly), the other painterly sprites/icons the 3D page does not show, an in-game phone check of R8.

## R7 DRINKS + DISHES (2 Dec, artist, stopped early at the usage cap)
- Script `node art-src/ui-icons/r7-drinks.mjs [--live]` (--live copies only the SHIP list). Sheet docs/art-sheets/drinks-food-r1.png (row 1 = old/new pairs, rows 2-4 = drafts). Olds in art-src/ui-icons/old/r7/.
- LIVE: root_ale (beer candidate A, the glass tankard; B = stave tankard became briar_beer, C = brass hoops, not used), roasted_turnip, potato_stew, carrot_soup; listed in three/core/familyIcons.ts so the 3D game shows them.
- OPEN (drafts exist in art-src/ui-icons/r7/, review then add to SHIP + familyIcons.ts): the other 9 drinks (mead horn and ember stout need another pass), the 30 `<drink>_<tier>` seal icons (caskIconUrl in ui/itemIcon.ts still draws the code band; it must try the PNG first), the other 14 dishes (pie slices and eel pie weak). 3D mug/plates/tray/pour look, guest order markers, phone-size in-game check: NOT done.

## 0. STATUS (30 Nov, after the owner approved the stylelock sheet and chose ONE family)
- DONE by `node art-src/ui-icons/promote.mjs` (painter art-src/ui-icons/family.mjs, lock icons art-src/ui-icons/stylelock.mjs; before/after sheet docs/art-sheets/ui-icons-family.png; old PNGs kept in art-src/ui-icons/old/r2/): 14 LOCK names promoted + 37 redrawn (36 Table A names + close_x 31 x 31 + new wood.png). Palette bad 0, hudIconCentre test green (promote recentres every icon by its visible box).
- DONE 1 Dec by `node art-src/ui-icons/gear.mjs` (before/after docs/art-sheets/ui-icons-gear.png; olds in art-src/ui-icons/old/r3/): the last Table A REDO rows (purse, purseBig, help, account, colors, chair) and the 10 gear ITEM icons (copper/iron/mithril sword, leather/iron/mithril armor, steel pickaxe and axe, copper-reel and mithril rod; no hammer item exists). Table A has no REDO left; KEEP rows (gold, signs, packs, avatar, firststeps, run_*) untouched.
- ROUND 5, 2 Dec (audit of the LIVE 3D game at phone size, e2e/_r5iconshot.mjs, shots in art-src/ui-icons/r5/shots/): `node art-src/ui-icons/r5.mjs --live` (code, family painter, 0 PixelLab) redrew lantern (it read as a battery), journal (a tome with a page block), pickaxe (thin crescent), build (a wooden MALLET), hammer (iron claw hammer), sword, axe, rod, quest, and added NEW glass (magnifier, for the Lantern Glass button that shows the red book today) and board (notice board, for the Board tile that shows an open book). ITEM family PNGs (sprites/icons): potato, turnip, onion, cloth (a blue bolt) and the 13 crop seeds (crop-coloured burlap sacks with a crop glyph on the label). The 3D page draws items as CODE SHAPES unless the id is in three/core/familyIcons.ts (potato today = a carrot triangle): HOOK for the coder. Olds in art-src/ui-icons/old/r5/ (+items/). Critic 6.5 -> 7, its fixes applied (seed glyphs, cloth, claw after that). Sheet docs/art-sheets/ui-icons-r5.png. RANKED 15 WORST in the live game (1 = worst): 1 lantern [FIXED] 2 Lantern Glass shows the red book [glass.png drawn, HOOK] 3 potato code shape = carrot [FIXED, HOOK] 4 seeds = 13 identical eggs [FIXED, HOOK] 5 pickaxe punch toggle thin [FIXED] 6 build hammer thin [FIXED] 7 journal/Book a red slab [FIXED] 8 cloth pink slab [FIXED, HOOK] 9 turnip + onion = root triangles [FIXED, HOOK] 10 Board tile = open book [board.png drawn, HOOK] 11 sword thin [FIXED] 12 quest small scroll [FIXED] 13 axe + rod thin [FIXED] 14 code-shape dirt block reads as a face (two dark dots) [OPEN: iconPixels.ts block shape, coder or a block icon round] 15 code coin with a + reads as a health token [OPEN: iconPixels coin shape]. Not seen in 3D: hat/shirt/shoe/hair pickers (the 3D Avatar panel uses text tabs), heart, star, chat (fine as they are).
- ROUND 6, 2 Dec (owner: "the pickaxe looks like a scythe"): `node art-src/ui-icons/r6.mjs --live` redrew ui/icons/pickaxe + sprites/icons/steel_pickaxe as a classic pick (straight haft bottom-left -> top-right, ONE symmetric iron head across its top, both points curving back, dark ferrule, haft end through the eye; the R5 head was a thin crescent that did not touch the haft). 3 code candidates (r6/cand), C won; build/hammer/axe/sword/rod/steel_axe kept (read fine at 24 px). Sheet docs/art-sheets/ui-icons-r6-tools.png, olds art-src/ui-icons/old/r6/, viewer art-src/ui-icons/r6view.mjs, HUD shot r3d9-shots/r6-punch-crop.png. No PixelLab.
- ROUND 4, 2 Dec (owner: "the gems and other icons suck"): `node art-src/ui-icons/r4.mjs --live` redrew gem, gems (hand-faceted brilliant, 5-tone cool ramp, white glints; gems = two gems), coin, coins, gold (tall stack), purse, purseBig, smile, big_smile, frown, shrug (PixelLab sheets art-src/pixellab/icons-r4 lifted to the family: ink ring 1 + a 4-connected ink ring 2) and settings + gear (iron cog with a brass hub, code). Item icons sprites/icons/gems.png and gold.png now match gem and gold. Olds in art-src/ui-icons/old/r4/ (items in old/r4/items/). Sheet docs/art-sheets/ui-icons-r4.png (before / after / the 3 PixelLab gem directions). OWNER: look at the sheet.
- (30 Nov, superseded by round 4) gem/gems stay byte-identical on purpose (same art, the audit's LOCK says so); coin/coins, look/lookaround and book/journal are now DIFFERENT pictures (no alias needed).
- Item pass experiment (Table C, 318 PNGs): art-src/ui-icons/itempass/ + docs/art-sheets/ui-icons-itempass.png, live files NOT changed (node art-src/ui-icons/itempass.mjs). Verdict in NEWS.

## 1. The style families found today
| Family | Where | Look | Fill of the 32 canvas |
|---|---|---|---|
| H, HUD code set | art-src/ui-icons/draw-icons.mjs -> client/src/assets/ui/icons (avatar, bag, build, catalog, more, packs, quest, skills, firststeps, settings, gold, sign_open, sign_shut, run_*) | 2 px #181425 outline, 3-tone bevel, light top-left, 4 to 11 colours, one bold object | 60 to 90 % |
| P, PixelLab painterly | ui/icons (the other ~40 PNGs), sprites/icons (219 item PNGs), ui/skills (99 PNGs), sprites/blocks (10) | 1 px dark outline, soft multi-colour shading, detailed, objects often thin | 14 to 45 % for tools and small things (pickaxe 14, sword 14, hammer 16, gem 19, rod 19, axe 19), up to 60 % for big ones |
| E, emote set | smile, big_smile, frown, shrug | round faces, hand pixel maps scaled up, 2 px outline | 20 to 47 % |
| D, drawIcon shapes | client/src/render/iconPixels.ts, 91 ICON_SHAPES, tinted by item data `icon{shape,colors}` | flat fills + one top-left light pass + 1 px outline, chunky, 1 to 3 colours, rank frame | 50 to 80 % |
| M, code pixel maps | client/src/ui/pixelIcons*.ts (12 px maps) | only a fallback: a PNG of the same name wins; every name has a PNG except `wood` | n/a |

Result: four visibly different outline weights and shading styles meet in one screen (H on the HUD buttons, P in the bag, hotbar and tiles, D for any item without a PNG, E in emotes). The worst mismatches are the TOOLS: pickaxe, sword, axe, hammer, rod are P at 14 to 19 % fill, thin diagonal sticks that look tiny beside the fat H buttons, and `coin`/`coins`, `gem`/`gems`, `look`/`lookaround`, `book`/`journal` are byte-identical pairs.

## 2. Target family (the lock, from the draft sheet)
32 x 32, ONE object, about 80 % linear fill (bbox 26 to 30 px), 2 px #181425 outline, Endesga 32 ramps [highlight, base, shadow], light top-left (lit top/left rim, shadow bottom/right rim), no line under 2 px, own hue per object, centred by visible pixel box. This is the H renderer made consistent (same painter rules), so H icons that already follow it are KEEP.

Status words: LOCK = replaced by the new lock icon of that job (after owner OK), KEEP = already in the family, REDO = draw again in the family. Tool: CODE = art-src/ui-icons script (works in the cloud), PC = Aseprite and/or PixelLab on the PC. Prio: P1 = visible on the always-on HUD or main menu, P2 = common panels and slots, P3 = rare.

## 3. TABLE A: client/src/assets/ui/icons (64 PNGs)
| Name | Source | Family | Status | Tool | Prio |
|---|---|---|---|---|---|
| worlds | PNG | P (painted globe, thin outline) | DONE (family, 30 Nov: lock icon) | CODE | P1 |
| catalog | PNG (draw-icons) | H (awning + gem = noise) | DONE (family, 30 Nov: redrawn) | CODE | P1 |
| build | PNG (draw-icons) | H (hammer on a plank) | DONE (family, 30 Nov: lock icon) | CODE | P1 |
| more | PNG (draw-icons) | H (3 bars on a plank) | DONE (family, 30 Nov: redrawn) | CODE | P1 |
| bag | PNG (draw-icons) | H | DONE (family, 30 Nov: lock icon) | CODE | P1 |
| gem | PNG | P small (19 %) | DONE (family, 30 Nov: lock icon) | CODE | P1 |
| gems | PNG (identical to gem) | P small | DONE (family, 30 Nov: lock icon) | CODE | P2 |
| gold | PNG (draw-icons) | H | KEEP | CODE | P1 |
| coin | PNG | P small (22 %) | DONE (family, 30 Nov: redrawn) | CODE | P1 |
| coins | PNG (identical to coin) | P small | DONE (family, 30 Nov: redrawn) | CODE | P2 |
| purse | PNG | P | DONE (family, 1 Dec: gear.mjs) | CODE | P3 |
| purseBig | PNG | P | DONE (family, 1 Dec: gear.mjs) | CODE | P3 |
| sign_open | PNG | H | KEEP | CODE | P1 |
| sign_shut | PNG | H | KEEP | CODE | P1 |
| quest | PNG (draw-icons) | H (scroll, seal, ribbons) | DONE (family, 30 Nov: lock icon) | CODE | P1 |
| skills | PNG (draw-icons) | H (star + 3 gems, busy) | DONE (family, 30 Nov: redrawn) | CODE | P1 |
| journal | PNG (Book tile) | P | DONE (family, 30 Nov: redrawn) | CODE | P1 |
| book | PNG (same look as journal) | P | DONE (family, 30 Nov: redrawn) | CODE | P3 |
| packs | PNG (draw-icons) | H (gift box + gem) | KEEP | CODE | P1 |
| workshop | PNG (anvil) | P | DONE (family, 30 Nov: redrawn) | CODE | P1 |
| avatar | PNG (draw-icons) | H (tunic on a hanger) | KEEP | CODE | P1 |
| firststeps | PNG (draw-icons) | H (footprints) | KEEP | CODE | P1 |
| settings | PNG (draw-icons) | H (cog) | DONE (family, 30 Nov: lock icon) | CODE | P1 |
| gear | PNG (grey cog) | P | DONE (family, 30 Nov: lock icon) | CODE | P3 |
| run_potion | PNG | H | KEEP | CODE | P1 |
| run_food | PNG | H | KEEP | CODE | P1 |
| run_leave | PNG | H | KEEP | CODE | P1 |
| dungeon | PNG (grey arch, "a hole in a hole") | P | DONE (family, 30 Nov: redrawn) | CODE | P1 |
| house | PNG (room button) | P | DONE (family, 30 Nov: redrawn) | CODE | P1 |
| map | PNG | P | DONE (family, 30 Nov: redrawn) | CODE | P2 |
| pickaxe | PNG (14 % fill) | P | DONE (family, 30 Nov: lock icon) | CODE | P1 |
| sword | PNG (14 % fill) | P | DONE (family, 30 Nov: lock icon) | CODE | P1 |
| axe | PNG (19 %) | P | DONE (family, 30 Nov: redrawn) | CODE | P1 |
| hammer | PNG (16 %) | P | DONE (family, 30 Nov: lock icon) | CODE | P2 |
| rod | PNG (19 %) | P | DONE (family, 30 Nov: redrawn) | CODE | P1 |
| armor | PNG | P | DONE (family, 30 Nov: redrawn) | CODE | P2 |
| potion | PNG (22 %) | P | DONE (family, 30 Nov: lock icon) | CODE | P1 |
| food | PNG (stew bowl) | P | DONE (family, 30 Nov: lock icon) | CODE | P1 |
| level | PNG (gold star) | P | DONE (family, 30 Nov: lock icon) | CODE | P2 |
| lantern | PNG | P | DONE (family, 30 Nov: redrawn) | CODE | P2 |
| fish | PNG (thin) | P | DONE (family, 30 Nov: redrawn) | CODE | P2 |
| sprout | PNG | P | DONE (family, 30 Nov: redrawn) | CODE | P2 |
| pot | PNG (cauldron) | P | DONE (family, 30 Nov: redrawn) | CODE | P3 |
| heart | PNG | P | DONE (family, 30 Nov: redrawn) | CODE | P2 |
| help | PNG (scroll "?") | P | DONE (family, 1 Dec: gear.mjs) | CODE | P3 |
| look | PNG (telescope) | P | DONE (family, 30 Nov: redrawn) | CODE | P3 |
| lookaround | PNG (identical to look) | P | DONE (family, 30 Nov: redrawn) | CODE | P3 |
| refused | PNG (red X) | P | DONE (family, 30 Nov: redrawn) | CODE | P3 |
| sort | PNG (arrows on a plank) | P | DONE (family, 30 Nov: redrawn) | CODE | P3 |
| stack | PNG (blocks) | P | DONE (family, 30 Nov: redrawn) | CODE | P3 |
| bricks | PNG | P | DONE (family, 30 Nov: redrawn) | CODE | P3 |
| colors | PNG (24 colours) | P | DONE (family, 1 Dec: gear.mjs) | CODE | P3 |
| chat | PNG (white bubble) | M scaled | DONE (family, 30 Nov: redrawn) | CODE | P2 |
| chair | PNG | P | DONE (family, 1 Dec: gear.mjs) | CODE | P3 |
| account | PNG (badge) | P | DONE (family, 1 Dec: gear.mjs) | CODE | P3 |
| hair | PNG (avatar slot) | P | DONE (family, 30 Nov: redrawn) | CODE | P2 |
| hat | PNG (avatar slot) | P | DONE (family, 30 Nov: redrawn) | CODE | P2 |
| shirt | PNG (avatar slot) | P | DONE (family, 30 Nov: redrawn) | CODE | P2 |
| trousers | PNG (avatar slot) | P | DONE (family, 30 Nov: redrawn) | CODE | P2 |
| shoe | PNG (avatar slot) | P | DONE (family, 30 Nov: redrawn) | CODE | P2 |
| smile | PNG | E | DONE (family, 30 Nov: redrawn) | CODE | P2 |
| big_smile | PNG | E | DONE (family, 30 Nov: redrawn) | CODE | P2 |
| frown | PNG | E | DONE (family, 30 Nov: redrawn) | CODE | P2 |
| shrug | PNG | E | DONE (family, 30 Nov: redrawn) | CODE | P2 |

## 4. TABLE B: other UI picture files and code maps
| Name / group | Source | Family | Status | Tool | Prio |
|---|---|---|---|---|---|
| close_x | client/src/assets/ui/close_x.png | P (red disc, white X) | DONE (family, 31 x 31) | CODE | P1 |
| title/btn_pill* (3) | client/src/assets/ui/title | button art, not icons | out of scope | n/a | n/a |
| panel_dark | client/src/assets/ui/panel_dark.png | panel art, not an icon | out of scope | n/a | n/a |
| `wood` | code map in ui/pixelIcons.ts (only name with no PNG) | M | DONE (wood.png added) | CODE | P3 |
| other names in pixelIcons*.ts (56 maps) | code maps, shadowed by the PNGs above | M | KEEP as dead fallbacks, retire once Table A is done | CODE | n/a |
| skill node icons (99) | client/src/assets/ui/skills | P | KEEP (own panel, one family inside); restyle only if the owner picks the lock family for items too (see section 6) | PC | P2 |

## 5. TABLE C: item icons (bag, hotbar, slots, drops)
Resolved by ui/itemIcon.ts: sprites/icons/<id>.png first, then sprites/blocks/<id>.png, then the D shape from the item data.
| Group | Source | Family | Count | Status | Tool | Prio |
|---|---|---|---|---|---|---|
| items with an icon PNG: food, drinks, fish, crops and seeds, ore, bars, clothing, gear (copper/iron/mithril swords, steel pickaxe and axe, rods, armor), furniture thumbs, loot | client/src/assets/sprites/icons | P, one consistent painterly family | 219 | KEEP inside itself; uniform with the lock only after the owner's decision (section 6); the 10 gear pieces are DONE in the family (1 Dec, gear.mjs); the other 209 are still P | PC | P1 for gear, P2 rest |
| block icons | client/src/assets/sprites/blocks | P (tile textures) | 10 | KEEP | n/a | n/a |
| items with NO PNG, drawn from shapes | iconPixels.ts D shapes: 22 block seeds/blocks (shape `block`), lamps 5, tables 4, thrones 4, chairs 3, plus ~25 one-offs (counter, torch, jar, box, bench, barrel, banner, anchor, sofa, rug, shelf, net, tank, post, skull, heart, gem, fish) | D | about 62 | REDO as PNG per item | PC (PixelLab) | P2 |
| unused shapes (all other of the 91 ICON_SHAPES) | iconPixels.ts | D | about 60 | KEEP as fallback, tintable | CODE | n/a |
| tier band (aged/vintage/reserve) and rank frame | render/drawIcon.ts | code overlay | n/a | KEEP (rule: frame colour only) | n/a | n/a |

## 6. Summary
- Table A (64 PNGs): LOCK 14 (they map to the 12 lock drafts: build and hammer share the hammer, gem and gems the gem, settings and gear the cog), KEEP 9 (gold, sign_open, sign_shut, packs, avatar, firststeps, run_potion, run_food, run_leave), REDO 41. Table B: 1 REDO PNG (close_x), 1 code-map REDO (wood), 99 skill icons KEEP. Table C: 219 item PNGs KEEP (decision below), about 62 shape-only items REDO.
- Tool split: ALL of Table A can be redone by CODE in the cloud (the painter in stylelock.mjs / draw-icons.mjs) except purse and purseBig (nicer by hand); the PC (Aseprite + PixelLab) is needed for TABLE C (about 62 shape-only items, the gear pieces if they should look hand-drawn) and for any hand polish the owner asks for.
- Cheap uniformity option (OWNER QUESTION, not built): the 219 item PNGs and 99 skill icons are P (1 px outline, soft). A code pass that grows their outline to 2 px #181425 and caps the fill to the same box would pull them toward the lock for no PixelLab budget; the owner should look at one test sheet before we do it. The alternative is regenerating them with PixelLab against the approved lock sheet (about 320 generations; CLAUDE.md daily budget rule applies).
- Open decision for the owner: ONE family for HUD, tools and items (recommended; needs the pass above) or two (HUD lock family + painterly items).
