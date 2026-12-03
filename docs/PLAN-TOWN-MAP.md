# PLAN TOWN MAP: the castle square becomes a walled town with its own map (owner 3 Dec)

Owner, 3 Dec (NL): the square must become a BIG town map like the town hub of a cosy tavern game: a walled town, cobbled streets, a central
fountain plaza with a statue, a ring road, market stalls, timber-framed houses with red tile roofs, battlements along the south wall,
banners on lamp posts, and a parchment TOWN MAP with little pins and an arrow at each exit. Patterns only: every name, layout and piece of
art here is our own. The Worlds TRAVEL MAP stays for rooms, houses and the tavern; ON THE SQUARE the Worlds button opens the town map.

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
- Measured in the test's own count: plain 48.2k -> 48.6k, Midwinter 51.0k -> 51.0k; caps UNCHANGED.
- How it fits: everything static is still BAKED into ONE solid + ONE glow mesh (squareBake.ts); facades are flat boxes (about 13 boxes =
  150 tris a house, no rounded corners, no textures); the castle wall uses 3 courses of long 2.2-cell stones (was 6 courses of 1.1);
  merlons every 1.5; round things 8-sided; tower bands 4 -> 2; flower-bed pickets and flowers half as dense; outer trees 60 -> 40 spots.
- Stalls (29k) and townsfolk (7.8k) are unchanged and remain the big spenders: next cuts if needed = a lower seller doll for far stalls.
- CULL (next slice, not needed yet): bake the town in 4 quadrant meshes so frustum culling drops the far half; then the test counts the
  worst camera window instead of the whole town.

## 4. THE TOWN MAP PANEL (client/src/three/square/townMap3d.ts + .css; pure layout shared/src/townMap.ts)
- Opens from the Worlds button (and the Menu's Worlds tile) WHILE ON THE SQUARE (square/worldsRoute.ts); elsewhere Worlds = Travel map.
- Parchment board (Travel map family, Lantern Dark panel, aspect 4:3), inline SVG in cell units: roads, plaza, fountain, houses with
  roof bands, stall awnings, walls with battlements and the gaps. Pins (44 px targets): 11 stalls, fountain, notice board, your tavern,
  Grand Hotel; a pulsing green YOU ARE HERE dot (still under reduced motion); an arrow button at each exit; a Travel map button below.
- A tap on a pin walks there: a stall = walk + talk (its panel opens on arrival); tavern / hotel = walk onto that door (it opens);
  board = walk + its panel; an open exit arrow walks to the arch / hotel door. The guide's square step points at the tavern pin or
  the Travel map button (squarePointerAt 'leave').

## 5. SLICES
- TM1 (this slice, DONE): layout + 3D town + facades + south wall + fountain + nav + town map panel + tavern door. Flag untouched.
- TM2: house look pass (artist: window boxes, shutters, signs, 2-3 facade variants, chimneys smoke), lamp-post banners per season.
- TM3: CULL (4 baked quadrants + window count in the test) and shadows that follow the avatar (stage sun box is 40 x 40 units).
- TM4: open the west / east roads (owner: where do they lead? farm, woods, the land) + exit arrows walk there.
- TM5: map polish: stall sign words on wide boards, a legend, house names on long press, festival marks on the map.
- OWNER OPEN: stall rows facing the plaza on the south side too (needs 'up'-facing stalls); a name for the town.

## 6. RULES KEPT
- No SAVE bump (the square is a data room, never saved). Prices, stock and buying are unchanged (stalls read the catalog's prices).
- Pure rules in shared/ with tests (townMap.test.ts, square.test.ts, squareFestival.test.ts, squareLife.test.ts, squareStart.test.ts).
- Not seen in a browser yet (cloud worker): the PC tester checks the look, the panel on a phone and ?stats.
