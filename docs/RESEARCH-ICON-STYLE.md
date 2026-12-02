# RESEARCH: ICON STYLE (R8, artist, 2 Dec 2026)

Owner, 2 Dec: "many icons have a big BLACK outline and do not fit the game at all" (phone shots: hotbar items, sword, hammer, pickaxe, bag next to the soft coloured 3D world). This file = what the five games do, what pixel-art practice says, and the spec we ship. It replaces the outline line of STYLE-GUIDE-FIVE R2 for icons (R2 said 2 px #181425).

## 1. What the five games do (patterns only; [M] = our media notes / memory of the games, not re-checked today)
| Game | Outline | Shading | Notes |
|---|---|---|---|
| Growtopia | 1 px dark line, near black on most items [M] | flat, 2-3 tones, saturated | items are the block sprites themselves, 32 px; the HUD buttons are big, chunky and light-rimmed (STYLE-GUIDE-FIVE gt-*) |
| Pixel Worlds | 1 px, usually a darker tone of the item, not pure black [M] | soft, 3-4 tones, light top-left | the closest to our need: crisp but soft |
| Cubic Castles | none: icons are rendered 3D blocks/items with soft light [M] | real 3D light | matches our 3D world, but our pixel UI would clash with raw renders (RESEARCH-ART-UNIFORM [6]) |
| Travellers Rest | coloured selective outline on UI items, warm dark browns [M] | painterly, warm | cozy look, never pure black |
| Habbo | 1 px dark outline, flat saturated pixels (STYLE-GUIDE-FIVE hb-0, hb-4) | 2-3 tones | old-school, still the darkest of the five |
Result: none of them uses a 2 px pure-black ring. The cozy ones (TR, PW) use a 1 px COLOURED outline; Cubic uses none.

## 2. What pixel-art practice says
- Selective outline ("sel-out"): the outline takes a darker shade of the fill it borders; lighter where the sprite is lit, darker on the shadow side. It reads as the edge of a rounded object, not as ink (Lospec, outlines part 2: https://lospec.com/articles/pixel-art-outlines-part-2-using-color ; https://lospec.com/articles/pixel-art-outlines ; itch.io tutorial https://itch.io/t/2422252/pixel-tutorial-selective-outlines).
- The known risk: coloured outlines can vanish on a background of the same value; solid dark outlines separate better (PixelJoint thread https://pixeljoint.com/pixelart/81554.htm). Commercial icon packs often ship both (cyangmou devlog https://cyangmou.itch.io/pixel-rpg-icons-adventure-1616/devlog/170628/16x16-solid-black-outline-update).
- So: sel-out with a VALUE FLOOR (dark fills keep a dark line).

## 3. The test (docs/art-sheets/icon-outline-test-r8.png)
8 sample icons (sword, hammer, pickaxe, bag, gem, lantern, root ale, potato stew) x 4 outlines, each on the navy slot, grass and wood:
- ink2 = today (2 px #181425). ink1 = 1 px #181425. tone = 1 px, one Endesga step darker than the fill. lit = tone, but two steps on the bottom-right (shadow) side.
- Pick: **lit** (pixel-critic agrees: "the edge reads as the shadow side of a rounded object, not as ink"; ink looks like stickers next to outline-free toy blocks; tone looks embossed and muddy). Critic score of the converted set 7/10; its fix (value floor) is applied.

## 4. THE SPEC (R8, live)
1. 32 x 32, one bold object, about 80% fill, centred by visible box, Endesga 32 only, no AA, light from the top-left (unchanged).
2. OUTLINE = 1 px, 4-connected ring around the fill (no diagonal corner pixels). Each outline pixel = the fill it borders, one step darker (table DARKER in art-src/ui-icons/outline.mjs); on the bottom-right (shadow) side two steps.
3. VALUE FLOOR: when the fill is dark (slate 22/23, navy 24, deep blue 16, plum 27, deep brown 5/6, dark greens 14/15) the outline is ink #181425 all round; mid greens (12/13) get ink on the shadow side (they sink into grass otherwise).
4. Inner ink lines connected to the outline become tone lines too; small inner ink details (eyes, pupils, marks) stay ink.
5. Code icons (render/iconPixels.ts, the fallback shapes): the same idea in code: the shadow side is a deep tone of the colour it borders (mixDark), the lit side a lighter tone (shade 0.55); no pure ink.
6. Tools: art-src/ui-icons/family.mjs toPng applies it to everything the family painter draws (ICON_OUTLINE=ink2 env = the old look); art-src/ui-icons/r8-outline.mjs re-runs it on the live PNGs from the pre-R8 backups (art-src/ui-icons/old/r8/).

## 5. Not covered yet (next round)
- ui/skills (99 painterly PNGs) and the other painterly item PNGs in sprites/icons that the 3D page does not show (they have their own 1 px outlines, mixed colours).
- 3D in-game check at phone size by a tester (one browser worker at a time).
