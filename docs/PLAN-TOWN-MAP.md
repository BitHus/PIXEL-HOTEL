# PLAN TOWN MAP: the castle square becomes a walled town with its own map (owner 3 Dec)

Owner, 3 Dec (NL): the square must become a BIG town map like the town hub of a cosy tavern game: a walled town, cobbled streets, a central
fountain plaza with a statue, a ring road, market stalls, timber-framed houses with red tile roofs, battlements along the south wall,
banners on lamp posts, and a parchment TOWN MAP with little pins and an arrow at each exit. Patterns only: every name, layout and piece of
art here is our own. The Worlds TRAVEL MAP stays for rooms, houses and the tavern; ON THE SQUARE the Worlds button opens the town map.

NEWER (4 Dec): docs/PLAN-TOWN-CITY.md (TM6a .. TM10: no plate, round plaza, bent streets, districts, canal, real houses) replaces the layout,
facade and budget sections below where they differ.

## 1. LAYOUT (48 x 36 cells of 32 px; data: shared/data/stalls.json square + square.town; pure: shared/src/townMap.ts)
```
 row 0   castle wall . [house][house][house] forecourt+GRAND HOTEL door (23-24) [house][TAVERN door 35-36][house] . tower
 row 8   ======================== RING ROAD (2 wide, cols 8-39, rows 8-30) ========================
 row 11  [stall][stall][stall][stall]  |street|  [stall][stall][stall]   (north row, fronts face the plaza)
 row 18  WEST EXIT <- street ------ ( FOUNTAIN PLAZA r 6.5, fountain 22-25 x 17-20 ) ------ street -> EAST EXIT
 row 25  [stall][stall][stall]         |street|  [stall][stall]           (south row)
 row 30  ======================== RING ROAD ========================
 row 31  [house][house][house]  errand  |arrival|  [house][house][house]
 row 35  south wall with battlements . ARCH (cols 23-24) = back to the Travel map . battlements
```
- SQUARE_W / SQUARE_H 22 x 14 -> 48 x 36 (config/square.ts). The 11 stalls keep their ids, goods and sellers; only their cells moved.
- Streets: one north-south (cols 23-24, the hotel door to the arch) and one west-east (rows 18-19, exit to exit); both cross the plaza.
- Fountain (local type square_fountain, 4 x 4) replaces the well: stone basin, an original brewer statue raising a mug; the Midwinter
  board stands on its front rim. Notice board (26, 4) by the hotel forecourt; the errand asker (21, 31) beside the arrival (24, 33).
- 4 EXITS (town.exits): north = the Grand Hotel door, south = the arch (Travel map); west and east = roads for LATER (open false: an arrow
  post in 3D, a grey arrow on the map, nothing happens). A later slice opens them (farm road, woods road ...).

## 2. BUILDINGS: FACADES, NOT ROOMS
- 16 house facades (town_house 5 x 3, town_house_small 4 x 3, town_tavern 6 x 3): blocking local pieces in the nav grid, never entered,
  plaster + a walnut timber frame on the front, red / crimson gable roof with a ridge, a chimney on every other one, a door and windows.
- Exceptions (decided by the owner request): YOUR TAVERN facade has a lit, half-open door: stepping onto its doorstep (town.tavernDoor,
  armed like the hotel door) opens your tavern. The stall counters stay the shops. Every other door is paint.
- House names in the data are working names for the map's tooltips later; nothing is sold or stored there.

## 3. TRIANGLE BUDGET (90k in ?stats; squareTris.test.ts caps 49.5k plain / 52k Midwinter = the same ratio as before)
- Measured in the test's own count (whole town): TM1 48.6k plain / 51.0k Midwinter -> TM2 + TM3 (4 Dec) 48.6k (48,640) / 50.9k (50,906); caps UNCHANGED.
- How TM1 fit: everything static BAKED (squareBake.ts); facades are flat boxes; merlons every 1.5; round things 8-sided; tower bands
  4 -> 2; flower-bed pickets and flowers half as dense; outer trees 60 -> 40 spots.
- How TM2 fit (richer fronts for the same count): things that lie flat on a wall are PLATES (one quad = 2 triangles, was a 12-triangle
  box: timbers, glass, shutters, doors, sign emblems, banner emblems, notice-board papers) and small pieces against a wall are OPEN boxes
  (no back, no underside = 8); the castle wall is one backing box a half with its stones as plates on both faces (was 75 boxes). A house
  is now about 200 triangles (was 150) with shutters, a window box, a gable end and a variant; smoke = 192 (8 chimneys x 3 puffs x 8).
- CULL (TM3, DONE): the static town is baked into 4 QUADRANT meshes (NW, NE, SW, SE of the middle; a part goes whole to the quadrant
  its middle is in; long wall pieces are built per half) + 1 OUTSKIRTS mesh (the keep, the island's rim and underside, the road out of
  the arch: no shadow caster) + ONE glow mesh. Sellers and townsfolk (skinned dolls, never culled by the people kit) get a padded
  bounding sphere on the square (squareQuadrants.ts cullDolls), so dolls out of view are skipped: that is the big cut (1.3k each, 17).
- WORST CAMERA WINDOW (squareTris.test.ts: every walkable cell x 12 camera turns at zoom 1, the renderer's own frustum test):
  phone 360 x 780: 34.8k plain / 37.0k Midwinter, 53 of 72 calls (cell 30,10 looking down the whole north stall row; caps 36.5k / 39k);
  16:9 PC: 48.5k / 50.7k (the middle of town still sees nearly everything: the quadrant spheres are about 16 units; caps = the whole caps).
- DRAW CALLS of the square's own objects (test count): 71 -> 72 (+4 quadrant / outskirts meshes for 1, +1 smoke, -4 rim / road meshes).
  The sun's shadow pass culls the quadrants outside its box too.
- Stalls (29k) and the dolls (22k with the sellers) remain the big spenders: next cut if needed = a lower seller doll for far stalls.
- SHADOWS (TM3, DONE): the stage sun's 40 x 40 box was fixed on the start room's middle (most of the town had no shadow). On the square
  it follows the avatar (Stage.sunFollow, core/sunFollow.ts): the centre moves only in whole shadow-map texel steps of about 1 unit
  along the light's own axes, so shadow edges do not crawl; leaving the square puts it back.

## 4. THE TOWN MAP PANEL (client/src/three/square/townMap3d.ts + .css; pure layout shared/src/townMap.ts)
- Opens from the Worlds button (and the Menu's Worlds tile) WHILE ON THE SQUARE (square/worldsRoute.ts); elsewhere Worlds = Travel map.
- Parchment board (Travel map family, Lantern Dark panel, aspect 4:3), inline SVG in cell units: roads, plaza, fountain, houses with
  roof bands, stall awnings, walls with battlements and the gaps. Pins (44 px targets): 11 stalls, fountain, notice board, your tavern,
  Grand Hotel; a pulsing green YOU ARE HERE dot (still under reduced motion); an arrow button at each exit; a Travel map button below.
- A tap on a pin walks there: a stall = walk + talk (its panel opens on arrival); tavern / hotel = walk onto that door (it opens);
  board = walk + its panel; an open exit arrow walks to the arch / hotel door. The guide's square step points at the tavern pin or
  the Travel map button (squarePointerAt 'leave').
- TM5 LABELS (pure: townMap.ts layoutLabels / townBoardLayout, sizes MAP_PX = the CSS sizes): the panel measures each word in the page
  and asks the rule for px boxes at the board's size (again on every resize and when the font has loaded). Order of room: your tavern,
  Grand Hotel, fountain, notice board, You are here, exits (data order), stalls (data order, short word = the sign without 'The'). Each
  word tries below, above, right, left, close by and then 12 px farther; it is placed only when its whole box is on the board and
  touches no placed word, pin dot, exit arrow or the avatar dot; else it HIDES (360 px phone: about 5 of 11 stall words; all 11 from a
  board of about 420 px). The pins' title / aria-label always name them.
- TM5 EXITS: townExits() reads town.exits generically: any number, any id, { id, label, col, row, dir?, open, walk? }; a missing dir =
  the nearest edge; closed = a grey dashed arrow + '<label> (later)', disabled; open = townExitWalk(id): south = the arch, north = the
  hotel door, any other = its `walk` cell, else the cell just inside the edge. Every exit cuts its own gap in its wall on the map. A pin
  that would cover an arrow steps inward. What happens on arrival at a new exit is that slice's own trigger (not the map's).
- TM5 HOUSES: every house (not your tavern) has a clear 44 px target under the pins: hover, keyboard focus, a long press (350 ms) or a
  tap shows buildings[].name in a tooltip that stays on the board and leaves at reading pace. Houses with buildings[].sign show a small
  mark (barrel, loaf, candle, cloth, ink) at their front. LEGEND under the board (details): folded on phones (max-width 520 px), open
  on wide screens: stall, house, door, you, way out open / later, trade sign, the festival's pine.
- TM5 FESTIVAL MARKS: townFestivalMarks(squareFestival()) from squareFestivals.json: snow = a pale ground tint, white roof ridges and
  awning edges, a fixed scatter of flakes; tree = the dressed pine at its cell with the festival's garland colours and bulbs; the note
  line says '<name> is on.'. A new festival entry shows without code.

## 5. SLICES
- TM1 (this slice, DONE): layout + 3D town + facades + south wall + fountain + nav + town map panel + tavern door. Flag untouched.
- TM2 (DONE 4 Dec): house look pass: 3 facade variants (frame / braced / stone; shared townLook.ts picks, townHouses3d.ts builds), shutters,
  window boxes, 5 hanging shop signs (buildings.sign in stalls.json), 8 smoking chimneys (townSmoke3d.ts: one instanced mesh, still under
  reduced motion, hidden on Low), lamp-post banners per season (plain: crimson / navy / forest with a crest; Midwinter: squareFestivals.json
  banner, a snow cross; snow bands on the roofs). Measured: whole town 48.6k / 50.9k (section 3).
- TM3 (DONE 4 Dec): CULL (4 baked quadrants + outskirts + glow, dolls culled, the window count in the test: phone 34.8k / 37.0k,
  PC 48.5k / 50.7k) and shadows that follow the avatar in texel steps (section 3). Calls 71 -> 72. Not seen in a browser.
- TM4: open the west / east roads (owner: where do they lead? farm, woods, the land) + exit arrows walk there.
- TM5 (DONE 4 Dec): map polish: stall sign words by the pure label rule, a folding legend, house names (hover / long press / tap) with
  trade-sign marks, festival marks from squareFestivals.json, exits read generically from town.exits (section 4). Not seen in a browser.
- OWNER OPEN: stall rows facing the plaza on the south side too (needs 'up'-facing stalls); a name for the town.

## 6. RULES KEPT
- No SAVE bump (the square is a data room, never saved). Prices, stock and buying are unchanged (stalls read the catalog's prices).
- Pure rules in shared/ with tests (townMap.test.ts, square.test.ts, squareFestival.test.ts, squareLife.test.ts, squareStart.test.ts).
- Not seen in a browser yet (cloud worker): the PC tester checks the look, the panel on a phone and ?stats.

## Rebuilt 24 Dec 2026 (owner: redo the world map and the town map)
- Both maps are drawn on a canvas in the game palette: shared brushes `client/src/three/game/mapPix.ts`, world pictures `mapArt.ts`, town `client/src/three/square/townArt.ts`. Always whole device px per art px, never a stretched picture.
- One red You pointer (`.map-you`) on both. A locked place is blue-grey with a padlock. No legend: the map draws the things themselves.
- World map: town park and woodland are one spot, "Park" (pin `lakeside`); its card also has "The woods". South Beach and Carnival are shown, but travel still goes through the square.
- Look tool: `node e2e/tools/maps-24dec.mjs <port> <outdir> <w> <h> <tag>` (shots plus a check for overlap, cut words and small targets).
