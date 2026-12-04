# PLAN TOWN CITY: the town becomes a dense, living city (TM6a .. TM10; owner 4 Dec)

Owner, 4 Dec (NL, with a 60 s trailer as inspiration): "Dit is nog erg kaal en een saai vierkant hoe het plein nu is." He wants a big,
dense, living city. Second note the same night: "Also the layout. The square and such should NOT sit on such a round plate. It must be
more like the cosy tavern game does it: that really feels like a square." (mirrored from docs/team/memory/town-like-a-real-city.md.)
PATTERNS ONLY: every layout, name, house and piece of art here is our own. This plan follows docs/PLAN-TOWN-MAP.md (TM1-TM5 done) and
wins over its sections 1-3 where they differ. The room stays 48 x 36 cells (config SQUARE_W / SQUARE_H untouched), a data room (no SAVE
bump); prices, stock, buying and CASTLE_SQUARE_ENABLED are untouched.

## 0. WHAT WAS WRONG (the critic's read of the TM5 town)
- A rectangle on a floating disc: you see the plate's rim and the void, so it reads as a model on a table, not a place.
- A ring road and two straight streets = a grid; two straight stall rows; 16 flat fronts glued to the walls with empty cobbles between.
- Stalls are a counter and an awning: nothing spills onto the street. Six walkers on 1,700 cells.

## 1. THE NEW LAYOUT (data: shared/data/stalls.json square.town; pure: shared/src/square.ts + townMap.ts)
Legend: `:` street, `o` round plaza, `#` fountain, `~` canal, `=` bridge deck, letters = houses (T = your tavern), digits = stalls,
`%` a stall's side yard, `@` planter, `&` street prop, `!` lamp, `b` bench, `*` flower bed, `n` notice board; ground: `.` cobbles
(market quarter), `,` setts (craft lane), `_` quay slabs (canal side), `"` straw and packed earth (gate yard), `+` brick (Dyers' row).
Printed from the data by `npx tsx tools/town-ascii.ts` (it also checks reachability).
```
     0         1         2         3         4       
     012345678901234567890123456789012345678901234567
  0  AAAABBBB&~~_CCCCDDDD...::...EEEE.TTTTTT.GGGGHHHH
  1  AAAABBBB&~~_CCCCDDDD***::***EEEE.TTTTTT.GGGGHHHH
  2  AAAABBBB_~~:CCCCDDDD***::***EEEE.TTTTTT.GGGGHHHH
  3  AAAA_____~~:&,,,,,,,,,.::...EEEE...::!++++++HHHH
  4  _________~~:,,&&,&&,,,.::.nn.&&....::+++++++HHHH
  5  IIII_____~~:::,,,,,,,,.::....&&...::++RRRR++++++
  6  IIII:::::==::::,,,,,,,.::........:::++RRRR+SSSS+
  7  IIII:::::==:,::::,111%.::.%000.::::.++RRRR+SSSS+
  8  IIII____!~~:,,,:::111%.::.%000:::...+++++++SSSS+
  9  _________~~:,,,,:::,,,.::....:::...QQQ+++++SSSS+
 10  JJJJ____~~~:,%333::,,,.::&&..::222%QQQ+UUUU+++++
 11  JJJJ____~~:_,%333,::,&.::...::.222%QQQ+UUUU+VVVV
 12  JJJJ_&_~~~:_,,,,,,:::o!::!o:::.....QQQ+UUUU+VVVV
 13  JJJJ__~~~:__,,,NNN,::@oooo@::.......&+++!+++VVVV
 14  ______~~:__%555NNN,oooooooooo....444%+::::::::::
 15  _____~~~:__%555NNNoobboooobboo...444%:::::::::::
 16  KKKK_~~:____,,,,,o@oooooooooo@o.....:::++++::+++
 17  KKKK_~~:_&&_.....!oooo####oooo!....:::+++++::XXX
 18  KKKK_~~:_&&_!:::::oooo####oooo:::::::++++++::XXX
 19  KKKK_~~:___:::::::oooo####oooo::::::+WWWWW+::XXX
 20  _____~~:_.:::OOOO!oooo####oooo!..AAA+WWWWW+::XXX
 21  :::::==:::::.OOOOo@oooooooooo@o..AAA+WWWWW+::+++
 22  :::::==::::..OOOO.oooooooooooo...AAA+WWWWW+::YYY
 23  _____~~:_..PPP???&.oooooooooo.....&.+ZZZZ++::YYY
 24  _____~~:888PPP999%..o@oooo@o...000%.+ZZZZ+:::YYY
 25  _____~~:888PPP999%...o!::!o....000%.+ZZZZ:::+YYY
 26  LLLLL~~:_..............::.........:::::::::+++++
 27  LLLLL~~:::::::...%666..::..777%..:::::::::++++++
 28  LLLLL~~::::::::..%666..::..777%.:::.++++++++GGGG
 29  LLLLL~~:_""""::::""""""::"""""":::""+DDDDEEEGGGG
 30  MMMMM~~:IIII"""::::::::::::::::::"""+DDDDEEEGGGG
 31  MMMMM~~:IIIIJJJJ::::::::::::::::""""+DDDDEEEGGGG
 32  MMMMM~~:IIIIJJJJKKKK"""::"!&BBBBCCCCCFFFFFHHHHHH
 33  MMMMM~~:IIIIJJJJKKKK!""::"""BBBBCCCCCFFFFFHHHHHH
 34  MMMMM~~:_"""JJJJKKKK&&"::"&&BBBBCCCCCFFFFFHHHHHH
 35  MMMMM~~__"""""""KKKK"""::"&&BBBBCCCCCFFFFFHHHHHH
```
- ROUND FOUNTAIN PLAZA (centre 24,19, r 7): three paving RINGS drawn in the ground texture (a kerb ring, two ring courses with radial
  joints, a sunburst round the fountain), the fountain on two round STEPS inside its 4 x 4 footprint, a ring of 8 stone PLANTERS (1 x 1
  blocking props) between the street mouths, 8 lamp posts flanking the four mouths, 2 benches facing the water.
- STREETS BEND AND LEAVE AT ANGLES: a street is a bent LINE of points (cell corners) with a width; its cells are every cell whose
  middle lies within half the width of the line (square.ts lineCells). So a street leaves the plaza diagonally in whole-cell steps:
  organic by cell mask, no rotation maths, walking stays on the 32 px nav grid. 9 streets: Castle walk (north, to the Grand Hotel),
  Gate street (south, to the arch), Bridge street (west, bends south-west over the stone bridge to the west gate), Fair road (east,
  bends north-east to the carnival's gate: the east exit moved from row 19 to row 15, data only), Tap lane (north-east to your tavern's
  door), Hammer lane (north-west through the craft yard, over the rope bridge to the far bank), Canal quay (1 wide, along the east
  bank), Wall lane and Mill lane (from the gate yard round the back). The ring road is gone.
- THE MARKET RING: 10 of the 11 stalls stand on a circle round the plaza (staggered, never in a row), the fisher's stall on the quay.
  Every stall still faces south with its customer row below it (no 'up' stalls needed).
- DISTRICTS, each with its own ground material and props:
  | district | where | ground (texture) | props |
  | Market quarter | the plaza and the stall ring | warm flag streets on grey cobbles | planters, benches, rugs, produce, the apple cart |
  | Craft lane | north-west, Hammer lane | square setts, darker, wood chips | log cart, timber stack, barrels, smith / mason / carpenter stalls |
  | Canal side | the west, both banks | big pale quay slabs, a dark kerb at the water | mooring posts, nets, crates, the fisher's stall, the mill |
  | Gate yard | the south, by the arch | packed earth with straw | hay stack, hand cart, trough, stable, hay barn, the guard |
  | Dyers' row | the east, Fair road | herringbone brick | washing lines, dye tubs, cloth houses |
- THE CANAL (2 cells wide) comes in under a WATER GATE arch in the castle wall (cols 9-10), bends south-west and leaves under the south
  wall: it cuts the far bank (8 houses, the west gate) off the town. A STONE BRIDGE (2 x 2 deck, parapets, an arch below) carries Bridge
  street; a plank ROPE BRIDGE carries Hammer lane. The MILL HOUSE on the far bank turns a WATER WHEEL in the canal (optional, TM9).
- 36 HOUSES (was 16) in 14 BLOCKS, footprints 3 x 3 to 6 x 4, 1 to 3 floors; tall ones stand north and west (the default camera
  looks from the south-east), low ones (1-2 floors) south and east in the FOREGROUND where their roofs overlap the street view.

## 2. NO PLATE: THE TOWN IS A PLACE (TM6a, FIRST; owner's second note)
- The floating island (grass disc, wooden rim, underside cone) is REMOVED from the square. Instead ONE big ground quad (2 triangles
  +, vertex colours) runs 60 cells past the walls on every side: meadow green that fades to a pale HAZE colour at the far limits
  (the orthographic camera only ever sees ground, so there is no void and no horizon to fake).
- BACKDROP past the walls, all baked, no shadow casters, cheap (a house = one 5-face box + a 2-quad roof + 2 gable triangles = 16
  triangles; a tree = a 6-sided cone on a trunk plate = 14): the streets RUN ON as dirt roads out of the three gates, 2 rows of
  roofs along them (suburb), field strips (wheat, green, fallow) with hedges, tree clumps and tree lines; north = the castle: the keep,
  a second curtain wall with two towers and a stone yard (the town is the castle's outer bailey).
- Baked into FOUR SIDE meshes (north / south / west / east backdrop), each culled on its own; the old 'town-outskirts' mesh keeps the
  keep. Density falls with distance: dense for 10 cells, sparse to 25, only fields and haze beyond.
- CAMERA: the rig's pan clamp (cameraRig bounds = the room + 2 cells) is kept as is, so the look-at point never leaves the town; at the
  widest zoom (0.35) the view reaches 40 cells past it in depth and 36 sideways on a 16:9 screen, inside the 60-cell ground.

## 3. NEW SHARED DATA SHAPE (stalls.json square.town)
```
town: {
  plaza:     { col, row, r },
  streets:   [{ id, name, w, pts: [[c, r], ...] }],            // points = cell corners; cells by lineCells()
  districts: [{ id, name, ground: 'cobble'|'setts'|'quay'|'straw'|'brick', rects: [{ c, r, w, h }] }],   // first match wins
  canal:     { w, pts, bridges: [{ id, name, kind: 'stone'|'plank', c, r, w, h }], gate: { col }, wheel: { col, row, side } },
  buildings: [{ col, row, w, d, floors: 1..3, front: 'down'|'up'|'left'|'right', roof, name, block, sign?, gable?, extras?: ['jetty','dormer','balcony','shed'] }],
  props:     [{ kind, col, row, w?, d? }],                      // blocking: planter, hay, handcart, logcart, timber, barrels, crates, nets, trough, well, cart
  lines:     [{ from: [c, r], to: [c, r] }],                    // washing lines (looks only)
  standers:  [{ id, cells: [[c, r], ...], face? }],             // 2 cells = a talking pair, 1 = an idler
  tavernDoor, exits                                             // unchanged (exits gained nothing; west / east rows moved)
}
stalls[].dress: { awning: 'lean'|'gable'|'tilt'|'sail', cloth: 'stripe'|'plain'|'check', rug: <palette>, yard?: 'left'|'right', clutter: [..] }
```
- `ring` and the rectangular `streets` are gone. A house without `typeId` gets `town_h_<w>x<d>` (a local blocking type made in code);
  only YOUR TAVERN keeps `town_tavern`. Canal water = blocking runs `sq_water_<n>x1`; props = `sq_prop_<w>x<d>`; a stall's `yard` = a
  blocking 1 x 2 column beside it (the clutter stands there, never in the customer row).
- Pure API: lineCells, canalCells, isCanalWater, onBridge, waterRuns, stallYard (square.ts); streetCells, onStreet, townPaved,
  townGround, districtAt (townMap.ts); houseLook (townLook.ts). townRoads / ringRects are removed.

## 4. NAV RULES
- The nav grid stays the build grid; EVERYTHING that blocks is a scene item with a whole-cell footprint: houses, stalls, yards, canal
  water runs, props, planters, lamps, beds, the fountain, the board. Bridge decks are simply cells that are not water.
- DOORS: the Grand Hotel door (cols 23-24, row 0), your tavern's doorstep (35-36, row 3) and the south arch (23-24, row 35) are
  unchanged; no prop, yard or house may cover a door cell, a stall's customer row, a townsfolk stop or the cell in front of the board.
- EXITS: north / south as before; west = row 22 (over the stone bridge), east = row 15 (`to: carnival`: carnivalGrounds.ts reads the
  data, so its road cells and the arrival 3 cells in move with it; both must be free and reachable).
- TESTS (townMap.test.ts): from the arrival cell A* reaches every stall front, every pin, every open exit's walk point (carnival on
  too), every townsfolk stop, every stander cell and the far bank; no two pieces share a cell; no house, stall, yard or prop stands on
  a street, a bridge or in the water; every street is connected to the plaza through street / plaza cells; a bridge lies on the canal.

## 5. REAL 3D HOUSES + THE FADE (TM7)
- A house is a BODY with depth (w x d cells, floors x 1.15 high over a 1.3 ground floor) under a big TILED ROOF: two slopes of 5
  stepped tile COURSES each (plates in two close tones, so the roof reads as tiles from above without a texture), a ridge beam, closed
  gable ends; the ridge runs along the street or the GABLE faces it. Roof tiles: crimson, red, rust (orange) or dark slate.
- Variety from pure picks (townLook.ts houseLook): frame / braced / stone fronts (TM2), JETTIES (each upper floor steps 0.16 out),
  1-2 DORMERS on the street slope, a CHIMNEY (every other house; smoke as TM2), a BALCONY with a rail and a flower box, window boxes,
  shutters, 5 trade signs, a lean-to SHED. Fronts are dressed richly; sides and backs get timbers and plain windows (plates only).
- Midwinter: DEEP SNOW = a thick white slab on every slope (0.14 thick, over the eaves), snow on dormers, chimneys and sills.
- FOREGROUND + FADE (the existing rule, reused): each BLOCK of houses is one baked mesh with its own material. Every frame the
  place asks core/occlusion.ts fadeWanted (the same ray from the avatar's chest to the camera that fades tall furniture) for each
  house BOX of a block; if any box of the block hides the avatar the block eases (realm/roofFade3d.ts easeRoof / applyRoofFade, the
  shaft-house pattern) to opacity 0.22, else back to 1. Hysteresis comes with fadeWanted. So roofs may overlap the street, and the
  avatar is never hidden. Under reduced motion the opacity switches at once.

## 6. STALL CLUTTER (TM8)
- Per stall (data `dress`): a RUG under it (a flat plate that peeks 0.35 into the customer row), a blocking YARD column of clutter
  (crates of produce, sacks, barrels, pots, parcels, fish on a bed of ice, nets, planks, cloth bolts, coal), one HAND CART at the
  greengrocer, and four AWNING SHAPES: lean-to (today's), gable (two slopes), tilt (a hooped wagon cover), sail (one cloth swept up
  to a mast); three CLOTHS: stripe, plain with a border, check. All shapes keep the canopy over the back row only (the seller stays
  in view) and the same front edge height (signs, garlands and snow caps line up). Baked into the stall's own mesh: 0 calls.

## 7. STREET DRESSING + PEOPLE (TM10)
- Washing lines between houses (a rope, 5-6 cloth plates, above head height), hay stack, log cart, timber, trough, well, nets, dye
  tubs, barrels and crates in corners, hanging trade signs (TM2).
- PEOPLE: the 4-6 walkers stay (squareFolk) and gain stops on the quay, at the gate and in Dyers' row; NEW standers from the data:
  2 TALKING PAIRS (they face each other, one chat of townLines.json `chat` every 12-20 s as two bubbles, a small nod) and up to 4
  IDLERS (a guard at the arch, a quay idler, a regular by your tavern, a sweeper) with small idles (look round, a wave when you
  pass: the existing notice rule). Looks only. DOLL BUDGET: at most 12 dolls besides the 11 sellers; all culled per doll (TM3).

## 8. SEASON HOOKS
- squareFestivals.json gains `leaves` (autumn: leaf colours; baked leaf piles in corners and leaves on the canal) next to `snow`
  (Midwinter: deep roof snow, snow on the bridge parapets, planters, hay, awning shapes; the canal turns pale ice). No new season is
  switched on here: the hooks read the festival of the day (seasons.json stays the calendar).

## 9. BUDGET (squareTris.test.ts count; TM5 today: whole 48.6k / 50.9k, phone worst window 34.8k / 37.0k, 72 calls, phone window 53)
| slice | adds (whole town, plain) | calls |
| TM6a no plate + backdrop | -0.4k (rim, cone) +2.6k backdrop | +3 (four side meshes, -1 grass ring) |
| TM6 plaza, streets, grounds, props | +1.6k (planters, steps, 14 lamps, props); grounds are texture = 0 | 0 |
| TM7 36 real houses (about 330 each) | +8.7k (11.9k, was 3.2k) | +14 block meshes, each culled alone |
| TM8 clutter (about 260 a stall) | +2.9k | 0 |
| TM9 canal, bridges, gate, wheel | +1.3k | +1 (the wheel) |
| TM10 6 standers, lines | +8.3k (a doll is 1.3k) | +12 |
- NEW WHOLE-TOWN CAPS: 74k plain / 78k Midwinter (was 49.5k / 52k). WHY that is safe: since TM3 the whole count is only ever drawn by a
  16:9 PC window in the middle of town (PC cap = the whole cap); a PC draws 110k triangles (74k + the 35k of player, benches and
  shadow passes that ?stats adds) without trouble. The 90k of PLAN-CASTLE-SQUARE was a PHONE number.
- THE REAL LIMIT, PHONE WORST WINDOW (360 x 780, every walkable cell x 12 turns): caps 45k plain / 48k Midwinter (was 36.5k / 39k), so
  about 80k / 83k in ?stats on a phone: under the 90k. Kept by: quadrant + block + side culling, the stall ring (a window no longer
  sees a whole stall row: at most 4 stalls), standers spread over the districts, low-poly backdrop.
- CALLS: the whole town may grow by the block meshes (they replace quadrant content, each culled alone); the cap that matters is the
  phone worst window: at most +10 over today's 53 (cap 63). Whole-town cap 74 -> 106.
- If a slice does not fit the phone cap it ships with fewer standers first, then lighter backs of houses; never by dropping the cap.

## 10. THE TOWN MAP PANEL (townMap3d.ts; it draws from townMap())
- Streets are stroked as bent lines (round joins) instead of rectangles; the plaza gets its rings; district tints under everything;
  the canal as a blue bent line with its bridges across; houses by their real footprints with a roof colour per tile kind (slate too)
  and a ridge line; props are not drawn (too small) except planters as dots. Pins, labels, exits, legend: unchanged rules (the label
  rule reads the new pin spots); legend gains 'Canal' and 'Bridge'. Walls: the canal cuts its gaps in the north and south wall.

## 11. SLICES (each its own commit, tests green)
- TM6a NO PLATE: island removed, big hazed ground, backdrop on four sides, roads run on. DONE WHEN: no rim or void in any render at
  zoom 0.35 from the four corners; tris test names the four side meshes; calls within +3.
- TM6 ROUND PLAZA + BENT STREETS + DISTRICT GROUNDS: the data above, lineCells streets, canal cells blocked (drawn as plain water
  until TM9), planters, props as plain crates until TM10, the ground texture per district, the map panel from the new data. DONE
  WHEN: the section 4 tests are green; guide square steps, festival tests, carnival tests green.
- TM7 REAL HOUSES + FADE: section 5. DONE WHEN: 36 houses with depth and courses, block meshes fade by the occlusion rule (pure
  test: a house between camera and avatar fades its block, a house beside does not), chimney smoke still on roofs, phone cap holds.
- TM8 STALL CLUTTER + AWNINGS: section 6. DONE WHEN: every stall has a rug, a yard and one of four shapes; signs and swags line up.
- TM9 CANAL + BRIDGES: sunken water, quay walls, the stone bridge with parapets and an arch, the rope bridge, the water gate in the
  castle wall, the wheel. DONE WHEN: the ground has a real hole (no z-fight), bridges walkable, render shows the arch from the south.
- TM10 PEOPLE + DRESSING: section 7 + 8. DONE WHEN: pairs talk in bubbles, idlers idle, lines and carts stand, phone cap holds.
- Per slice: typecheck, the town vitest set, build; a headless render sheet under docs/art-sheets/town-city-*.png looked at by the
  worker; NEWS on top ("Not seen in the running game"); ROADMAP tick.

## 12. OPEN FOR THE OWNER
- Names (working): Castle walk, Gate street, Bridge street, Fair road, Tap lane, Hammer lane, Canal quay, Wall lane, Mill lane;
  the districts; 20 new house names. A name for the town is still open (TM5b).
- The west gate now lies over the stone bridge (row 22) and the carnival's road leaves at row 15: fine?
- A rider on a horse and boats on the canal are NOT in these slices (a horse needs a new rig; ask first).
