# Maps design sheet (BIG-ALL-8 step 1, 18 Dec)

This is a mock made only to show the ideas (mock/maps-mock.html, shot by mock/shoot.mjs). No game code changed. The art is drawn in Endesga 32 with a 1 px dark outline, 2 css px per art px on a phone and 3 on PC.

- sheet-A-tabs.png: **A = one Map screen with two tabs, World / Town.** Drawn parchment look. On the world page, one tap picks a place and **Go there** travels. On the town page, **Walk there** makes the doll walk along the orange route line. Shown at 412x915 and 360x780.
- sheet-B-two-buttons.png: **B = two buttons in the corner stack (World, Town)**, each opening its own map. This sheet also shows the other two choices: the **plain plan** look (flat shapes, round icon pins) and **show only** (the card explains where the place is; no walk or go button).
- sheet-C-zoom-inset.png: **C = one zoomable map.** The town is a round drawn lens on the world map. Tap it or pinch to zoom in, and '<- World' goes back out. Tap to walk.
- sheet-A-pc-1280.png: A on PC at 1280x800: a wide map with a side list of every place (closed places with their hint).
- shots/: every single screenshot.

On every page: you are here (the doll), a red 'new today' flag (your land), closed places as a cloud with a short hint (Mine: level 3, Crypt: renown rank 2), dotted paths. On the town page: the fountain, the ring road, stalls with the seller's name, houses, 4 gates (Great hall, Town park, Your land, Beach), a legend with three pin colours (gold = shops, blue = doors out, red = today) and the route line. The map is a panel (z-menu band), and the top bar and hotbar stay free.

## The 3 owner questions
1. Two tabs on one screen (A), two separate buttons (B), or one zoomable map (C)?
2. Should the town map walk you there with one tap, or only show where things are?
3. Drawn parchment map, or a plain plan with icons?

## Recommendation
**A + tap to walk + drawn parchment.** One button keeps the right-hand column small (HUD rule). The tabs make it clear at once which map you are looking at. Walking along a visible route fits door intent: nothing teleports, and you still walk. The drawn look is the 'cute drawings in a medieval world' the owner asked for; the plain plan reads like a menu. C looks lovely but needs pinch and zoom work and is harder to use on 360. Keep its lens idea as the town drawing on the World page.

## Known flaws in the mock (fix in step 2+)
Crypt hint text runs into the right edge at 412/360; the 'You' label touches 'Your tavern'; stall labels are small (11 px) at 360. Real pin hit areas must be 44 px (the mock draws them smaller).
