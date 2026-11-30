# PLAN: redo the HUD icons, the round buttons and the tutorial (manager, 30 Nov 2026 late)

Owner wish (memory hud-icons-tutorial-redo, ROADMAP top, WORKERS-RESUME NEXT 0): the tutorial is still not good; the HUD icons are not nice: the Menu button (three lines, top right) has a circle under it that is not needed, glyphs are not centred in their round buttons, Build and Worlds are ugly. Redo all with what we know now. The owner sees a SHEET before the icons ship. Plan only: no code in this batch.

Builds on: PLAN-3D-UI (section 3 layout, section 4 icon rules), PLAN-ONE-WORLD section 3 (the 0-100 path), RESEARCH-GROWTOPIA-PIXELWORLDS (force only the first step, then a pinned Guide button), memory clean-ui-growtopia.

## 1. WHAT IS THERE NOW (read from the tree)
- Icons: code-drawn 32 px set (art-src/ui-icons/draw-icons.mjs, 301 lines, manifest.json), PNGs in client/src/assets/ui/icons/; old ones in art-src/ui-icons/old/. HUD role -> icon name map: client/src/three/core/hudIcons.ts (HUD_ICON). pixelIcon(name) lets a PNG win over the code map, so a redraw needs no code change.
- Round buttons and the player chip: client/src/three/core/hud3d.css (.hud3d-chip is a conic xp ring + a ::before disc + the head), core/hud.ts builds them, core/gameMenu3d.ts + .css the Menu popup.
- Tutorial: shared/data/guide.json (21 old tavern-tour steps: zoom, walk, holdwalk, menu, pour ... fish), shared/src/firstTen.ts (+ test), client/src/game/guideWorld.ts, 3D card in client/src/three/game/progress3d.ts + .css. PLAN-ONE-WORLD wants a 26-step 0-100 path instead (B3), not built.

## 2. PART A: ROUND BUTTONS (ui worker, client only)
Rules (one family, no exceptions):
1. A button is ONE thing. The Menu button is the three bars alone on the existing dark disc: no second circle, no ring, no plank behind it (the circle the owner sees is the ::before disc stacked on the button disc; remove one layer). Only the player chip keeps a ring (the xp ring is information).
2. Optical centring: every glyph is centred by its VISIBLE pixel box (not the 32 px canvas) and then nudged for weight (a triangle or a hammer sits 1 px low in a disc). Do it once, in code: `art-src/ui-icons/draw-icons.mjs` trims each icon to its bbox and pads to a 32 x 32 canvas with the bbox centre on the canvas centre; a test (client or tools) reads every HUD PNG and fails when the bbox centre is more than 1 px off.
3. One disc size (48 px, touch box 52 px), one disc colour (--ui-disc), one 1 px outline, one pressed state (scale 0.94, as the chip has now). No label under corner buttons (PLAN-3D-UI); labels on every Menu tile.
4. Check at 1x on the dark disc in a 360 x 780 phone shot AND a 1280 x 800 shot, headless Chromium (works in the cloud).
Files: core/hud3d.css, core/hud.ts, core/gameMenu3d.css, art-src/ui-icons/draw-icons.mjs. Tests: the centring test above; existing core3d tests stay green.

## 3. PART B: THE ICON SET (artist worker)
OWNER, 30 Nov late (second message): THE GAME MUST BE UNIFORM. The icons are all in different styles today (code-drawn HUD set, older PixelLab and hand maps, item icons from icon{shape,colors}). And the pickaxe, sword and the other item/tool icons may ALSO be made with Aseprite and PixelLab where needed (this counts as the owner's OK for generations for icons; the daily budget rule in CLAUDE.md still applies: report the count).
UNIFORM RULES (one icon family for HUD buttons, tools, weapons, items, menu tiles):
- ONE style sheet first: a style-lock sheet of about 12 reference icons (globe, hammer, pickaxe, sword, bag, gem, potion, bread, key, scroll, star, cog) in the SAME outline weight, palette ramp, highlight and size; the owner approves it, then every icon is drawn or generated against it (PixelLab: plain text prompt + the approved sheet as the style reference, per docs/PLAN-PIXELLAB-ART.md ICONS-2/3).
- Audit ALL icons (client/src/assets/ui/icons/, item icons through render/drawIcon.ts, the tool/weapon icons: pickaxe, sword, axe, rod, shield) into a table: keep / redo. Anything not in the family is redone, not patched.
- Where: code-drawn icons stay as the fallback; the PNG of the same name wins (ui/pixelIcons.ts), so no code change per icon.
- Who: Aseprite + PixelLab need the PC (not in the cloud). The cloud can do the audit table, the style-lock sheet draft in code, and the centring test; the PC artist generates and hand-fixes.

### 3a. Cloud-doable parts of B
In the cloud only the code-drawn route is possible; the final uniform set uses Aseprite and PixelLab on the PC where needed.
- Redraw FIRST the ugly ones named by the owner: Build and Worlds. Build: ONE big diagonal hammer (steel head, wood handle), nothing else (PLAN-3D-UI table). Worlds: keep the globe idea but a cleaner closed silhouette: bigger continents, one bright highlight, 2 px outline; it must still read from a distance.
- Then re-check the other 18 against section 4 of PLAN-3D-UI: one object, closed bold silhouette filling about 80% of the canvas, no line under 2 px, 3 to 4 Endesga 32 colours + one highlight, own hue per button, light top-left.
- Deliverable for the OWNER: a sheet (old vs new, 1x on the dark disc and 4x) written to Desktop/PocketBarrel-styletest/ui-icons-2/sheet.png on the PC, or, in the cloud, to docs/art-sheets/ui-icons-2.png so the owner can open it on the phone. Nothing replaces the live PNGs until the owner says OK (keep the old ones in art-src/ui-icons/old/).
- Palette check: the existing palette gate (bad 0) runs on every PNG.
Files: art-src/ui-icons/draw-icons.mjs, sheet.mjs, manifest.json, client/src/assets/ui/icons/*.png (only after OK).

## 4. PART C: THE TUTORIAL (designer + coder, one coder at a time on shared/)
What the studies say (RESEARCH-GROWTOPIA-PIXELWORLDS, PLAN-ONE-WORLD, ROADMAP K2): force ONLY the first few steps; after that a pinned Guide button that is always visible, shows what is next, flags a step that can be done now, and has a hint button. Never an unskippable long tour (Travellers Rest complaint). The tavern must be felt early: a thirsty traveller by step 5 to 6.

Proposal (the manager recommends; numbers and gem gifts stay OWNER OPEN as in PLAN-ONE-WORLD):
1. FORCED (steps 1 to 4, about 90 seconds, always skippable by a long tap on Skip): walk (tap a cell ring), punch the glowing block (hold), pick it up and place it, get the first seed. Each step: a 3D highlight (outline or ring + bouncing arrow) and ONE short line on the card; a step ticks when the event happens, never on a button.
2. THE TRAVELLER (step 5 to 6): a thirsty traveller arrives at the realm; you give them water or ale from the first barrel / tap; they pay the first gems. The tavern is felt before the farm loop.
3. THEN THE PINNED GUIDE: the remaining steps of the PLAN-ONE-WORLD 0-100 path (7 to 26: splice, plant, tree, planks, build the tavern front, brew, pour, cook, prices, fishing, home, catalog, decorate, cellar, mine, crypt, land), shown as a bar 0 to 100 and a folded card; the guide button in the top bar (not a corner stack) with a dot when a step can be done now; you may do steps in any order; each step shows its highlight only when it is the one you pick or the current one.
4. The old 21-step guide.json stays until the new schema exists (B3); firstTen.ts keeps working for old saves; saves with the tutorial done stay done.
5. New schema fields: `target` (block, cell, plot, building, hudButton), `force` (true for steps 1 to 4), `skippable`, `percent`, `gift` (gems, owner open), `hint` (one line for the hint button). Pure rules in shared/ (tests first: step ticks on events, skip, resume, old-save mapping); rendering of highlights in client/src/three/game/progress3d.ts and a new highlight3d.ts (outline + arrow; reuse the target ghost of the 30 Nov readability batch).
6. Text: at most 8 words per line on the phone card, Texts at reading pace (shared/src/text.ts readingMs), the card never covers the target (GUIDE PEEK already eases it clear).
Files: shared/data/guide.json (new schema, v2 file next to it first), shared/src/firstTen.ts + test, client/src/game/guideWorld.ts, client/src/three/game/progress3d.ts/.css, docs/PLAN-ONE-WORLD.md (B3).
Save impact: none for the rules (tutorial state already in the save); a new `guideVersion` only if the step ids change (then SAVE bump + migration + test).

## 5. ORDER OF WORK (each slice ships with npm run check green)
1. A1 round buttons: remove the double circle, optical centring + test (ui worker, client only).
2. B1 Build + Worlds redraw + the sheet for the owner (artist). Owner looks at the sheet.
3. B2 the rest of the set after OK, swap the PNGs.
4. C1 pure rules + schema + tests for the new guide (coder, shared/, ONE at a time).
5. C2 forced steps 1 to 4 + highlight3d + the traveller (coder + designer), then C3 the pinned guide button and steps 7 to 26 in slices.
6. One tester run on the PC for all of it (only ONE tester at a time).

## 6. OWNER QUESTIONS (short; the manager recommends yes to each)
1. Steps 1 to 4 forced but skippable, the rest free-order with a pinned Guide button? (recommend yes)
2. The thirsty traveller at step 5 to 6, paying the first gems? (yes)
3. Gem gifts during the tutorial about 100 in total, as PLAN-ONE-WORLD proposes? (yes)
4. Icon sheet first, nothing live until you say OK? (yes, already your rule)
