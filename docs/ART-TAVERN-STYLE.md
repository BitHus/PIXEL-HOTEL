# ART-TAVERN-STYLE: one medieval tavern (art direction, 18 Dec 2026, ROADMAP BIG-TAV-0)

Owner 18 Dec: "everything in the tavern must feel like ONE whole; now there are too many different styles and colours; garlands
for Christmas are fine, but on top of ONE kind of medieval tavern; I do not have that feeling yet." Also: cute little dolls inside a
medieval world, cosy fantasy welcome, original designs, every placement makes physical sense.

This file is the rule for every piece that can stand in the tavern, its kitchen, brewhouse and cellar. It sits on top of
docs/ART-STYLE.md (MEDIEVAL DIRECTION), docs/STYLE-GUIDE-FIVE.md (R4 ramps, R5 saturation, R6 values, R8 rounded, R10 gloss),
docs/ART-FURNITURE-3D.md (CH1 to CH8) and docs/PLAN-TAVERN-LOOK-10DEC.md (the room shell). Where they disagree about a TAVERN piece,
this file wins. Colour names are the Endesga 32 names of shared/src/palette.ts; no other colour exists.
The audit that measured today's pieces against it: docs/art-sheets/tavern-style-18dec/AUDIT.md (sheets in the same folder).
Nothing is restyled yet: the owner looks at the sheets first. (20 Dec: slice B and the first parts of slices C and D are restyled; AUDIT.md section 7 and docs/art-sheets/tavern-style-20dec/.)

## 1. The tavern in one sentence

A small timber-and-plaster country tavern by candlelight, a hundred years lived in, built at doll scale: every piece could have
been made by the village carpenter, smith, potter or weaver, and every piece is as round and friendly as the dolls who use it.

## 2. Materials and their swatches (the whole tavern is made of these seven)

| Material | Swatches, dark to light | Used for | Never |
|---|---|---|---|
| OAK AND WALNUT (wood) | walnut, oak, tan, sand | every frame, leg, top, post, barrel, shelf. walnut = feet, posts, frames; oak = the body; tan = worn or lit faces; sand = one light trim line or end grain | outline or ink as a wood face; butter or gold as "yellow wood" |
| PLASTER, LINEN, WAX | sand (shade), cream | limewashed walls, table linen, aprons, candle wax, paper, bone | white |
| WARM STONE AND BRICK | walnut (joint), oak, tan, sand | hearths, ovens, pillars, footings, the kitchen floor. Brick = oak and tan courses with a walnut joint; one brick in five may be rust | a whole face in rust, clay, red or orange; cool grey stone outside the cellar |
| WROUGHT IRON AND PEWTER | night (firebox inside), dusk, slate, steel (+ silver as a glint, at most 5% of the piece) | hinges, bands, hoops, hooks, brackets, grates, cauldrons, tankards, plates | iron as the biggest face of a floor piece (a stove is brick with iron doors); ink |
| COPPER AND BRASS | rust (copper shade), orange (copper), gold (brass), butter (glint, at most 3%) | taps, kettles, pans, bells, studs, candle dishes, rank trim | a whole piece in gold or butter (only coins and treasure) |
| WOOL AND DYE (cloth) | MADDER: crimson (+ plum shade). FOREST: pine, forest. WOAD: navy. | cushions, runners, banners, curtains, rugs. Madder crimson is the HOUSE colour; forest is the second; woad navy the third and rare; plum only on noble or crypt pieces | red, magenta, orchid, rose, sky, cyan, lime as cloth; more than two dye colours on one piece (rugs and banners: three) |
| CANDLELIGHT | orange (halo), gold, butter (core) | flames, embers, lit window panes, lamp horn. The only thing that glows warm | any other glow colour in the base tavern (a rare piece may carry ONE small cold glow, section 5) |

LIVING AND FOOD ACCENTS (small, never the main face): leaves forest and green (lime only as a 1 to 2 texel tip); flowers and
berries crimson, gold, cream, a touch of rose; bread tan and sand; cheese gold; ham and sausage skin and rust; ale foam cream.
GLASS: a medieval pane is small, thick and leaded. Bottle and window glass is dark (navy, pine or dusk, see-through 0.5 or more
solid) with a dusk lead line and ONE butter or cream glint; a lit pane is butter. Never a sheet of sky or cyan.

THE 60 / 30 / 10 RULE (measured on the model's surface, the audit tool prints it): at least 60% wood, plaster or warm stone; at
most 30% iron, brass and copper together; at most 10% dyed cloth (rugs, banners, curtains and cushioned seats: up to 60%, they are
cloth). The loud set (red, magenta, orchid, rose, sky, cyan, lime, white, bright green as a non-leaf) stays under 3% of any piece.

## 3. One rule each

- OUTLINE: none in the 3D world. A piece separates by VALUE: three tones per material (dark foot, mid body, light top), and it stands one
  ramp step above the floor (threeValues.test.ts). The darkest surface is walnut or dusk; outline and ink are never a face. (Bag
  icons are baked renders and follow the same rule; 2D pixel art keeps its 1 px warm outline.)
- GLOSS (the candy gloss look): the tavern is MATTE. Every non-metal surface has roughness 0.8 or more. Brass, copper and pewter may
  be metal (metalness up to 0.45, roughness 0.5 or more) on at most 15% of a piece. Shiny plastic (roughness under 0.6 on wood,
  cloth, paint or sugar) does not exist in the tavern. Glazed pottery may go down to roughness 0.6 with one painted glint.
- SATURATION: the big faces are the calm ones. Any face over a quarter of the piece comes from wood, plaster, stone or iron.
  Crimson, forest, navy and gold together stay under a quarter of a piece (cloth pieces excepted, see 60 / 30 / 10). The brightest
  thing in any view of the tavern is a flame.
- PROPORTIONS AND SCALE: doll scale. One cell = one unit; a doll is 1.36 tall. Seat top 0.45 to 0.5, table top 0.75 to 0.85, bar
  top about 1.0, a shelf never above 2.0, nothing taller than the wall (2.3). No structural part thinner than 0.12 (CH1); small
  props at 1.3 times life size (CH6). A piece stays inside its cells with 0.04 or more air on each side (the bar and counter keep
  their front step); a wall piece is at most 0.3 deep, a hanging lamp at most 0.5.
- ROUNDED FORMS: every edge is softened (radius 0.05 to 0.12), hero volumes fat and simple, one silhouette per piece (CH5). Round
  things are smooth, never faceted. Slightly crooked is welcome (a tilt of up to 3 degrees, an uneven plank); nothing is a sphere
  unless it is a barrel, a pot, a cheese or a fruit.
- WEAR AND AGE: nothing is new. Every wood piece shows at least one of: a darker walnut foot, a worn lighter edge on the top (tan or
  sand), an iron band or nail heads, a patch. Cloth has a border or a fringe. No chips of bright colour, no rust-red on wood.
- CONSTRUCTION (physical sense): everything stands on feet, hangs from a visible hook, nail, bracket or rope, or sits on a
  surface. A flame has a holder and a dish. Nothing floats, nothing is stuck flat on a wall like a sticker.
- MOTIFS: the house marks are the lozenge (the brass diamond on the chairs, bar front and rugs), the barrel and the hop leaf.
  A new piece that wants an ornament takes one of these before it invents another.

## 4. The one-tavern test (every new or restyled piece passes all seven)

1. MADE HERE: could a village carpenter, smith, potter or weaver have made it? (No moulded plastic, sheet glass, printing, arcade
   or factory parts.)
2. SEVEN MATERIALS: is every surface one of the section 2 materials, in its own swatches?
3. NUMBERS: does the audit tool report at least 60% calm faces, the loud set under 3%, gloss 0?
   (`node e2e/tools/tavstyle-tiles.mjs <dir> <port> <id>` then `node e2e/tools/tavstyle-sheet.mjs metrics <dir>`)
4. NEXT TO THE CHAIR: put its tile beside the wooden chair, the bar and the stove (the three reference pieces, on
   docs/art-sheets/tavern-style-18dec/audit-on-*.png). Same wood, same roundness, same thickness of parts, same matte light?
5. CANDLE TEST: at night in the real tavern it is not the brightest or the coldest thing on screen (a flame is).
6. STANDS RIGHT: it stays inside its cells and under the wall top, wall pieces stay within their depth, it has feet or a fixing.
7. SEASON OFF: with the season layer off it still looks finished, and with it on nothing of the season passes through it.

## 5. Pieces from elsewhere (crypt, lake, mine, farm, fair prizes, rare finds, sweets)

The player owns pieces with a story from another place. They stay (items are never removed) and they keep their story SHAPE, but in
the tavern they are built from the tavern's materials:
- At least half of the surface is section 2 wood, plaster, stone or iron. The story colour is ONE accent, at most a quarter.
- Crypt: bone is cream and sand, cloth is plum, iron is dusk; one small cold glow (cyan or lime, under 5%) is the fantasy touch.
- Lake: driftwood, rope, net, pewter fish, shells in cream and sand with a blush of rose under 10%; sea glass is dark navy or pine.
- Mine: iron, oak props, a lamp; ore glints small.
- Fair prizes (claw): toys are WOOL AND WOOD: felt and knitted plush in dull dyes (matte), painted wooden toys in crimson, forest,
  navy, gold and cream. No primary plastic colours, no stickers (a wall charm is cut tin or painted wood on a nail).
- Sweets (the candy line): OWNER OPEN (AUDIT.md section 7). Proposal: the same ids become the CONFECTIONER'S set: honey, gingerbread,
  boiled-sugar jars and marzipan in gold, tan, cream and crimson, matte, on oak.
- RANK ("rare things must look rare"): today rare pieces carry a sky trim and ultra rare an orchid trim. In the tavern rank shows
  by RICHNESS, not by a neon line: rare = brass studs or a brass band and one pewter part; ultra rare = gilt edges and one small
  gem or enamel in a dye colour; legendary = one small glow and a slow motion. The rank COLOUR stays in the UI (slot border, name).
  OWNER OPEN (it changes how L18 "rare must look rare" is drawn).

## 6. The season layer (garlands, lights, wreaths)

The season is a COAT the tavern puts on, never a change of the tavern.
- WHAT IT MAY ADD: a garland along the wall plate (y 1.95 to 2.25), a wreath on a door and over the hearth, a sprig and a candle on
  the tables, a candle on a window sill, a ribbon on a post, snow on the outside sills and the chimney, one hanging star or lantern
  per room bay. Nothing on the floor grid, nothing lower than 1.9 on a wall except door wreaths and sill candles.
- WHAT IT MAY NOT DO: recolour or replace a floor, wall, piece or light; add a real light; add a colour outside the base swatches.
  Each festival has ONE accent pair on top of the base: Midwinter = pine and forest green with crimson ribbon, cream berries and
  butter lights; spring = forest with cream and gold blossom (rose under 10%); harvest = gold wheat with rust apples; autumn = rust,
  orange and gold leaves. Lights are small butter points (0.05 or less), never coloured bulbs.
- IT GIVES WAY: a season part yields to every placed piece and to the fixed shell (hearth hood, stove pipe, windows, doors, back
  bar, the tavern sign) through the same boxes the shell uses (room/shell/shellKit.ts YieldBatch). The audit found today's garland
  passing through the stove, tall pieces and high wall pieces: that is a bug under this rule.
- IT IS REMOVABLE: one module per place (today tavern/winterGarland3d.ts and the table candles), driven by the festival frame
  (seasons.json / squareFestivals.json, `?season=`), display only: no item, no save field, no rule. Budget: at most 2 draw calls and
  3,000 triangles per room; it lowers with the wall cut-away. Turning it off leaves no gap, no mark and no leftover colour.
- Season FURNITURE the player owns (the midwinter_* pieces) is ordinary furniture: it passes the section 4 test like anything else.

## 7. Floors and walls

The room shell follows PLAN-TAVERN-LOOK-10DEC section 4. Under this guide: floor and wall styles a player unlocked always stay
usable; a style that fails the swatches is restyled in place under its own id (same pattern, tavern swatches), never removed.
The fixed back-room floors follow the hall: warm stone for the kitchen and the brewhouse, cool slate only in the cellar.
