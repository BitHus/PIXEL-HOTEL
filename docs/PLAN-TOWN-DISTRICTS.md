# PLAN TOWN DISTRICTS: a market of its own, a clear and spacious town (L2e; owner 4 Dec; DESIGN ONLY, build next)
Owner 4 Dec: "some parts must have more space; for example the market separate from the rest of the town; lively but also clear and spacious." Follows
docs/PLAN-TOWN-CITY.md and wins over its section 1 layout (its house look, fade, clutter, canal art, people stay). Patterns only. Data room: NO SAVE bump; prices,
stock, buying, flags untouched. GROW SQUARE_W / SQUARE_H 48 x 36 -> 64 x 50 (1,728 -> 3,200 cells, +85%; mostly open space, not more stuff).
Legend: `#` wall, `^v<>` exits, `:` street, `o` civic plaza, `F` fountain, `n` board, `m` market flags, `.` market cobbles, `0-9 A` stalls (3 x 2, sign south), `%` yard,
`x` market cross, `b` bench, `*` hedge / tree belt, `~` canal, `=` bridge, `H` houses, `B` tavern-street houses, `T` your tavern (`d` doorstep), `C` craft / dyers, `S` stable, `e` errand, `"` gardens, `,` setts, `_` forecourt / straw.
```
     0         1         2         3         4         5         6   
     0123456789012345678901234567890123456789012345678901234567890123
  0  ###############################^^###############################
  1  #""""""""~~""""""""""""""""",______,,,,,,,,,,,,,,,,,,,,,,,,,,,,#
  2  #"HHHHHH"~~"HHHHH""HHHHBBBBB,______,,BBBB,TTTTTT,BBBBB,BBBBBBB,#
  3  #"HHHHHH"~~"HHHHH""HHHHBBBBB,______,,BBBB,TTTTTT,BBBBB,BBBBBBB,#
  4  #"HHHHHH"~~"HHHHH""HHHHBBBBB,______,,BBBB,TTTTTT,BBBBB,BBBBBBB,#
  5  #"HHHHHH"~~"HHHHH""HHHHBBBBB,______,,BBBB,TTTTTT,BBBBB,BBBBBBB,#
  6  #""""""""~~""""""""""""""""",______,,,,,,,,,dd,,,,,,,,,,,,,,,,,#
  7  #""""""""~~::::::::::::::::::::::::::::::::::::::::::::::::::::#
  8  #""""""""~~::::::::::::::::::::::::::::::::::::::::::::::::::::#
  9  #"HHHHHH"~~""""""::""""""""",,,,,,,::,,,,,,,,,,,,,,,,,,,,,,,,,,#
 10  #"HHHHHH"~~"HHHH"::"HHHHH""",,,,,,,::,,,,,,,BBBBBB,,BBBBBBBBB,,#
 11  #"HHHHHH"~~"HHHH"::"HHHHH""",,,,,,,::,,,,,,,BBBBBB,,BBBBBBBBB,,#
 12  #"HHHHHH"~~"HHHH"::"HHHHH""",,,,,,,::,,,,,,,BBBBBB,,BBBBBBBBB,,#
 13  #""""""""~~""""""::""""""""",,,,,oooooo,,,,,,,,,,,,,,,,,,,,,,,,#
 14  #"HHHHHH"~~""""""::""""""""",,,,ooooooonn,,,,,,,,,,,,,,,,,,,,,,#
 15  #"HHHHHH"~~"HHHH"::"HHHHH""",,,oooooooooo,,,,,CCCCC,,,CCCCCCC,,#
 16  #"HHHHHH"~~"HHHH"::"HHHHH""",,oooooooooooo,,,,CCCCC,,,CCCCCCC,,#
 17  #"HHHHHH"~~"HHHH"::"HHHHH""",oooooooooooooo,,,CCCCC,,,CCCCCCC,,#
 18  #""""""""~~""""""::""""""""",oooooFFFFooooo,,,CCCCC,,,CCCCCCC,,#
 19  <::::::::==::::::::::::::::::oooooFFFFooooo,,,,,,,,,,,,,,,,,,,,#
 20  <::::::::==::::::::::::::::::oooooFFFFooooo,,,,,,,,,,,,,,,,,,,,#
 21  #"HHHHHH"~~""""""::""""""""",oooooFFFFooooo,,,,,,,,,,,,,,,,,,,,#
 22  #"HHHHHH"~~"HHHH"::**********oooooooooooooo::::::::::::::::::::>
 23  #""""""""~~"HHHH"::**********,oooooooooooo,::::::::::::::::::::>
 24  #~~~~~~~~~~"HHHH"::**********,,oooooooooo,,,,,,,,,,,,,,,,,,,,,,#
 25  #~~~~~~~~~~""""""::**********,,,oooooooo,,,,,CCCCC,,,CCCCCC,,,,#
 26  #****************::**********,,,,oooooo,,,,,,CCCCC,,,CCCCCC,,,,#
 27  #............................**::..............................#
 28  #..................m000%mAAA%**::,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#
 29  #..111%..222%..333%m000%mAAA%**::,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#
 30  #..111%..222%..333%mmmmmmmmmm**::,,CCCCC,,,CCCCC,,,CCCCCC,,,,,,#
 31  #..................mmmmmmmmmm**::,,CCCCC,,,CCCCC,,,CCCCCC,,,,,,#
 32  #..................mmmmmmmmmm**::,,CCCCC,,,CCCCC,,,CCCCCC,,,,,,#
 33  #..................mmmmmmmmmm**::,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#
 34  #..................mmmmmmmmmm**::::::::::::::::::::::::::::::::#
 35  #..444%..555%..666%mmmmmmmmmm**::::::::::::::::::::::::::::::::#
 36  #..444%..555%..666%mmmmxxmmmm**::,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#
 37  #..................mmmmxxmmmm**::,,CCCCC,,,CCCCC,,,SSSSSSS,,,,,#
 38  #..................mbmmmmmmbm**::,,CCCCC,,,CCCCC,,,SSSSSSS,,,,,#
 39  #..................mmmmmmmmmm**::,,CCCCC,,,CCCCC,,,SSSSSSS,,,,,#
 40  #..................mmmmmmmmmm::::,,,,,,,,,,,,,,,,,,SSSSSSS,,,,,#
 41  #..777%..888%..999%mmmmmmmmmm::::,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#
 42  #..777%..888%..999%mmmmmmmmmm::::,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#
 43  #..................mmmmmmmmmm**::,____________,,,,,,,,,,,,,,,,,#
 44  #..................mmmmmmmmmm**::,e___________,,,,,,,,,,,,,,,,,#
 45  #..................mmmmmmmmmm**::,____________,,,,,,,,,,,,,,,,,#
 46  #..................mmmmmmmmmm**::,____________,,,,,,,,,,,,,,,,,#
 47  #............................**::,____________,,,,,,,,,,,,,,,,,#
 48  #............................**::,____________,,,,,,,,,,,,,,,,,#
 49  ###############################vv###############################
```
## 1. MARKET DISTRICT (south-west, cols 1-28 x rows 27-48; the ONLY place with stalls)
- Own OPEN PLAZA (`m`, cols 19-28 x rows 28-46, 10 x 19 flagstones) with a market cross (23,36) and 2 benches; stalls 0 and A on its north edge.
- THREE STALL ROWS (stalls 1-9 at cols 3 / 9 / 15; bodies rows 29-30, 35-36, 41-42): body 2 + customer row 1 + LANE 3 = pitch 6. Sideways pitch 6 = stall 3 +
  yard 1 + a 2-cell CROSS GAP (walk between rows anywhere); a 2-wide back alley (cols 1-2). Every lane opens on the plaza.
- WHY 3-cell lanes: a 2.2-unit awning hides about 1.22 x 2.2 = 2.7 rows north of it (30 deg pitch, 45 deg yaw); the lane takes that, so every sign shows.
- SEPARATE, NOT FAR: a hedge + tree belt (`*`, cols 29-30 and row 26) closes the market; 2 gates: the MARKET GATE from Gate street (cols 29-30, rows 40-42,
  5 cells from the arrival) and the north gate from Well lane (17-18, row 26). No houses inside, no stalls outside.
## 2. CIVIC PLAZA (round, 36,20, r 7): fountain 34-37 x 18-21, board (39,14) by Castle walk's mouth, TM6 planters + lamps, 4 mouths, a tree green SW (19-28 x 22-25).
## 3. RESIDENTIAL QUARTER (north-west, cols 1-27 x rows 1-25): 11 blocks (15 houses, the tall 2-3 floor ones: they stand north / west) in gardens, the
  canal (cols 9-10, bends west at rows 24-25 under the west wall), ONE stone bridge (9-10 x 19-20), Garden row (rows 7-8), Well lane (17-18). No stalls.
## 4. TAVERN STREET (rows 7-8, cols 28-62): the GRAND HOTEL door (31-32, row 0) behind a 6 x 6 forecourt; YOUR TAVERN 42-47 x 2-5 (door 44-45, row 6); 9 houses.
  East / SE: Dyers' row on Fair road, Craft lane (Hammer lane rows 34-35), stable, gate yard: 12 low houses.
## 5. EXITS: N Grand Hotel (31-32, row 0); S arch (31-32, row 49; arrival 32,47); W road rows 19-20 over the bridge (open false); E Fair road rows 22-23 (`to: carnival`).
## 6. TOWN MAP PANEL + PINS (townMap3d.ts): 64 x 50 = 1.28 fits the 4:3 board. District TINTS + a faint district word each; the belt as a dotted green edge.
- PROBLEM: a 360 px board = 5.6 px a cell: stall pitch 6 cells = 34 px, under the 44 px target. RULE: under 560 px ONE 'Market' pin (new TownPinKind 'market',
  sub '11 stalls', walkTo = the market gate); a tap opens a MARKET INSET (2.2x, 74 px pitch) with the 11 stall pins and sign words (TM5 label rule); Back returns. From 560 px (8.75 px a cell, 52 px pitch) the stall pins show on the board. Other pins and exits: unchanged.
## 7. WALK TIMES (128 px/s = 4 cells/s, from the arrival 32,47; BFS on this exact grid, 8 dirs, no corner cut, 0 unreachable cells)
- Nearest stall (A) 20.1 cells = 5.0 s (< 12 s), stall 9 5.2 s, farthest (1) 9.4 s; board 8.7 s; TAVERN DOOR 46.0 = 11.5 s (< 20 s); hotel 11.6, east 11.0, west 12.6 s.
- SIGHT: Gate street runs straight from the arch to the fountain; the market gate is 5 cells in with the signs of 9 and A in the first view; from the market
  cross all three lane mouths and all 11 signs show. CAMERA 412 x 915 at zoom 1 = 6.3 units across, 14 tall (about 28 cells of ground in depth): a lane mouth
  + 2 stalls. MARKET FRAMING: the first step into the market (once a visit, only if the player has not zoomed) eases to zoom 0.6 (10.5 across): a whole stall
  row (15 cells = 10.6 across on the diagonal) fits; leaving eases back. CAM-LOCK stays (the camera is on the avatar).
## 8. COST, CULLING, MIGRATION
- TRIS (squareTris.test.ts today: whole 65.0k / 68.5k, phone worst 41.8k / 44.7k, calls 90 / phone 57). Adds: 38 houses in 28 blocks (+2, +0.7k), walls 168 ->
  228 cells (+1.4k), belt trees and hedges (+0.6k), cross, benches, 6 lamps (+0.5k): whole about 68k / 72k under the caps 86k / 90k (kept). RISK = a phone
  window in the market: up to 6 stalls + 6 sellers (about 23k) where the ring showed 4. Phone caps 45k / 48k and 63 calls STAY; if over, in order: a far SELLER
  LOD (baked low doll past 10 cells), clutter only within 14 cells, fewer belt trees. Never by raising a cap.
- CULL: the bins in code are 3 x 3 + LONG + OUTSKIRTS (squareQuadrants.ts), not 4 quadrants. Proposal: DISTRICT BINS from the data rects (market rows N, market
  rows S + plaza, residential, civic, tavern street, east + craft, gate yard = 7 + LONG + OUTSKIRTS): a phone in the market never draws residential or tavern
  bins; squareQuadrants.test checks each bin's bounds = its rect + 2. The window test grows about 1,700 -> 2,400 cells x 12 turns (sample if CI > 60 s).
- DATA CHANGES (stalls.json, config): SQUARE_W/H 64/50; square.door 24 -> 32, hotelDoor.col 23 -> 31, arrival (32,47), board (39,14), errand (34,44); all 11
  stalls[].cell (ids, goods, sellers, dress kept; yard 'right'); town.plaza (36,20,7); streets re-drawn (castle_walk, gate_street, west_road, fair_road,
  tavern_street, garden_row, well_lane, hammer_lane; canal_quay, wall_lane, mill_lane, tap_lane go); districts gain `role` (market | civic | residential |
  tavern | craft | gate), the market plaza a new ground 'flags'; canal pts + 1 bridge (the rope bridge goes); buildings, props, lines, standers, items re-placed;
  tavernDoor (44,6); exits N (32,0) S (32,50) W row 19 E row 22; festival tree cell and squareLife stops move. STAYS: types, prices, goods, sellers, signs,
  festival data, carnival.json, CASTLE_SQUARE_ENABLED, the save.
- TESTS: townMap.test size 48 x 36 -> SQUARE_W x SQUARE_H, exit spots; NEW: every stall in a 'market' district and none outside; 3 free rows south of each
  customer row (yards excepted); walk-time gate (A* length x BUILD_CELL / HOTEL_WALK_SPEED: nearest stall < 12 s, tavern door < 20 s); market pin + inset rule.
  STAY: reachability, nothing on a street / bridge / water, pins, labels, festival marks, carnival exit tests, townCity, townLook, squareStart (reads data).
## 9. SLICES: D1 data + pure tests -> D2 3D grounds, belt, bins, caps -> D3 map inset -> D4 framing + 412 x 915 sheet. OWNER OPEN: district names, the 64 x 50 size, the zoom 0.6 framing.
