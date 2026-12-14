# PLAN OUTER RING 13 DEC (FIXLIST CS-1): what lies outside the castle square's walls

Art direction only. No game code changed. Waiting for the owner's choice (A, B or C).

## Short summary

The owner (13 Dec): the ring outside the wall is not nice: roads that stop, a random row of houses against the wall, no detail.
Looked at with a wide camera (picture 1) that is exactly right:

- 22 normal-size houses stand in one row 2 cells off the wall, backs to the land, with nothing around them.
- The south road runs to a bridge and then fades; the west and east roads run off the picture; none of them reaches a place.
- The land is flat green with loose pale rectangles (fields), a few single trees, a far river that touches nothing.
- The west and east walls are only 1.1 high with a gap; the town does not read as walled from the sides.

Three mock pictures were made in the REAL game (same engine, same town, same camera angle, pulled back to show the whole ring;
the outer ring was swapped for a throwaway scene). Recommendation: **option A, a town in a landscape**, with the wall and gate
upgrades of the last section. It is the cheapest, it fits every place the game already has, and it fixes all three complaints.

## Pictures (docs/art-sheets/outer-ring-13dec/)

| File | What |
|---|---|
| `sheet-all.png` | all four side by side (half size) |
| `today-wide.png` | TODAY, wide camera, 1920 x 1000 |
| `option-A-landscape.png` | A: town in a landscape |
| `option-B-sea.png` | B: castle on a rock by the sea |
| `option-C-mountains.png` | C: castle in the mountains |
| `today-southgate.png`, `option-A-southgate.png`, `cmp-southgate.png` | today and A at the normal PLAY zoom, at the south gate |

Made with `node e2e/_ring_shot.mjs <today|A|B|C> [zoom] [cx] [cz] [name]` on an own dev server (port 5438); the mock scene is
`e2e/_ring_scene.mjs`. Both are throwaway: unbaked boxes and cones, nothing from them should be copied into the game as is.

## Option A: a town in a landscape (recommended)

No houses outside the wall. Every gate has a road and every road ends at a place the game already has.

- **Moat** all round, 3 cells wide, 5 to 9 cells off the wall; the town canal runs out under the south wall into it (today the
  canal just stops at the wall). Between wall and moat: a grass berm with flowers and bushes, nothing built.
- **South gate**: stone bridge, then the track to **your land**: fenced fields in crop colours, a wooden gate arch, hay bales,
  a scarecrow. South-west an orchard, south-east a sheep meadow behind a dry stone wall.
- **West gate**: wooden bridge, the road to the **town park** and its lake (pier, benches, willows, lamps); a side path climbs
  to the **windmill** on the north-west hill, with wheat fields and birches below it.
- **East gate**: stone bridge, the road into the **forest**; it forks to the **mine** (timber portal in a rock, rails, ore cart)
  and the **crypt** (a small mausoleum, gravestones, a dead tree, cold lamps). The forest gets denser away from the town.
- **Edges**: the land fades into mist; the far mountains and the castle on the hill that exist today can stay as pale shapes.
- Still to place: the fairground (carnival, built but off) sits beside the east road today; in A it gets a meadow between the
  moat and the forest edge.

Cost on a phone (estimate, baked the way the backdrop is baked today):

- Today's outer ring = 6,295 triangles (houses + backdrop, 12 meshes) + 1,995 (landscape, 4 meshes) = **8,290 triangles, 16 draw
  calls**, culled per side (measured in the running game).
- A = about **8,500 to 10,000 triangles in the same 16 meshes** (moat 350, three bridges 450, fields 300, about 220 pines at 16
  = 3,500, orchard and loose trees 900, park 500, windmill and hill 250, mine and crypt 600, flowers / bushes / fences 1,300).
  Net: about +0 to +1,700 triangles, 0 extra draw calls. Optional motion: turning sails (+1 call), moat water on the canal's
  water material (+1 call, about 300 triangles). The square's budget (90k / 120 calls) keeps its headroom.
- The mock itself is NOT a measure: it is unbaked (45k triangles, 2,800 calls).

Work size: **medium, 2 slices, about 1 to 1.5 days.**
1. Artist: remove the outskirt row (townOutskirts.ts), moat + berm, the three roads with bridges, the wall and gate upgrade.
2. Artist: the four destinations (fields, park lake, forest with mine and crypt, windmill hill), mist, snow / night / season
   variants through the existing kit (townLandscape3d.ts ScapeKit already has tint, haze and snow).
Coder (small): retire `townOutskirts.test.ts`, keep `landBlocked` for the new layout, update the triangle caps in
`squareTris.test.ts`, the town map (townMap3d) if the owner wants the moat on it. No rules, no SAVE.

## Option B: the castle on a rock by the sea

The town stands on a rock with cliffs; the sea lies 5 units lower on three sides, the castle guards the neck of land in the north.

- **South gate**: a great stair down the cliff to a **harbour**: quay, two jetties, fishing boats, crates, a red and white
  **lighthouse** on a rock. The canal leaves the rock as a waterfall.
- **West gate**: a stone viaduct to a green headland with the **park lake** and **your land**.
- **East gate**: a short bridge to a wild headland: pine wood, the **mine** in a crag, the **crypt** on the cliff.
- Sea stacks, surf at the foot of the cliffs, gulls, a far ship, sea mist.

Cost: about **9,000 to 11,000 triangles** (cliff blocks 3,000, harbour 900, viaducts 500, pines 2,400, rest 2,500 to 4,000) and
**+2 to +3 draw calls** (sea surface, surf, waterfall). Fine for a phone.

Work size: **large, 3 to 4 slices, most risk.** The land mesh must be cut to the rock (townLandGeometry), the sea needs its
own material for day, night and Midwinter (ice?), and the picture has height below the town, which nothing in the square has
today. It also changes the STORY of the world: the park, your land, the mine and the west road ("reached on foot") become
headlands across water, and the town park's own look (a meadow) would have to become a coast to match. The prettiest postcard,
the worst fit.

## Option C: the castle in the mountains

The town on a high shelf: a wall of snow peaks behind the castle, ranges on both flanks, pines everywhere.

- **South gate**: a high stone bridge over a **gorge** (the canal falls into it), **your land** as walled fields on the sunny
  shelf beyond, a track that winds down into valley mist.
- **West gate**: the road to the **park**, here a mountain tarn fed by a waterfall from the west range.
- **East gate**: the road forks to the **mine** adit in the mountain's foot and the **crypt** door under the cliff.
- Boulders, goats, snow patches on the north side.

Cost: about **8,500 to 9,500 triangles** (16 peaks at about 60 = 1,000, 300 pines 4,800, gorge and bridge 800, rest 2,000),
**+1 draw call** (waterfall). Nothing tall may stand south of the town (the camera looks from there); with a free camera turn a
peak can come between the camera and the town, so the peaks must stay 20+ cells off the walls.

Work size: **medium to large, 2 to 3 slices.** Mountains need their own snow and night variants; the gorge only reads as deep
if it gets real depth (the mock fakes it with flat bands, and it shows). Fits the mine well, fits "your land" (a flat green
land) and the park (a lake in a meadow) less well.

## Recommendation

**A.** Reasons:
1. It answers the owner's own words: nature instead of houses, and every road leads somewhere.
2. It matches the world as built: the park IS a lake in a meadow, your land IS fields, the mine and crypt exist. B and C make
   those places look wrong or need them redone.
3. Cheapest and safest: same meshes, same kit, same budget; no new height, no new water system.
4. It grows: a later place (a harbour, a second farm) is one more road.

A pinch of the others can go into A for free: C's snow peaks as the far, misty backdrop in the north (today's far mountains,
drawn better), and B's lighthouse and harbour kept as an idea for a later fishing place, not for this batch.

Owner choices still open: A / B / C; moat yes or no (A works without it: then a meadow berm and a ditch); where the fairground
goes; whether the moat shows on the town map.

## The wall and the gates (for every option)

Today: the north side has the castle wall and two towers; the south wall is 3.0 high with battlements and a plain arch; the
west and east walls are 1.1 high with a bare gap and a post. Proposed (about +1,200 triangles in the existing baked meshes,
0 draw calls):

1. **One wall all round.** West and east walls get the south wall's build: full height, stone courses, walkway lip, merlons.
   They are seen side-on, so they hide nothing in the first view; with a turned camera they fade like the south wall.
2. **Corner towers** at the south-west and south-east corners (the north pair already exists): round, plum cone roof, a flag.
3. **Three real gatehouses.** Two square towers, an arch between, a raised portcullis (teeth showing), lit lanterns, two
   banners in the colour of where the road goes: **green** west (park), **blue** east (forest, mine, crypt), **crimson**
   south (your land). The south gate also gets a drawbridge with chains when there is a moat. The mock shows only the banners
   and lamps, not the gatehouses.
4. **A signpost outside each gate** with the place's picture (tree, pickaxe, wheat), so the road says where it goes before
   you walk it.
5. **Roads that connect.** The town's flagstones run 2 to 3 cells out through the gate, then turn into the dirt track; the
   track's width matches the gate. No road ends in grass.
6. **Detail on the long faces**: a buttress every 6 cells, arrow slits, ivy and moss at the foot, a few hanging banners, wall
   torches in the night glow mesh; a **water gate** with an iron grate where the canal leaves.
7. **The foot of the wall stays free**: grass, flowers, bushes, a tree or two. Nothing built within 4 cells of the wall.

## Honest notes

- SEEN: the four wide pictures and the south gate pair, desktop 1920 x 1000, noon, summer, clear, first-view camera direction.
- NOT SEEN: phone shape (412 x 915), night, Midwinter snow, a turned camera, any frame rate. All triangle numbers for A, B and
  C are estimates from piece counts; only today's numbers are measured.
- The mocks do not show the wall upgrade (items 1 to 3, 5, 6 above) and keep the castle's yard in the north as it is.
- The B mock's cliffs are plain blocks and its north is cut short; the C mock's gorge is flat. A real build would do both better.

## C2 (owner chose C, 13 Dec late): castle in the mountains above a cove

Picture: `option-C2.png` (desktop wide, `node e2e/_ring_shot.mjs C2 0.2 24 4`; scene = optionC2 in e2e/_ring_scene.mjs, throwaway).
In it: three shaped ranges with snow caps behind and on both flanks, falling to the sea as rocky headlands; a rocky coast with a sandy cove, jetty and boats under the south gate; terraced fields with low walls (your land); the canal running out to the sea; tarn + waterfall and the mill west; mine and crypt in the rock east; full-height side walls, corner towers, three gatehouses with banners.
NOT DONE (usage stop): gate play-zoom shot, phone 412x915 shot, summer / snow variants (`C2snow` exists in the scene, never rendered), build slices and a measured phone budget. Rough estimate only: 30 peaks x about 80 = 2,400 triangles, about 300 instanced pines and 150 instanced rocks (2 draw calls), sea + foam +2 calls; total about 10k to 12k triangles.

### C3 (14 Dec, owner feedback on C2): waits for the owner's OK
Pictures: `option-C3.png` (desktop 1920 x 1000, `node e2e/_ring_shot3.mjs C3 0.15 24 0 option-C3`), `option-C3-phone.png` (412 x 915, `C3 0.088 6 10 option-C3-phone 412 915`), `option-C3-beach.png` (close view, `C3 0.5 22 51 option-C3-beach`). Scene = optionC3 in e2e/_ring_scene.mjs (throwaway; needs a dev server on 5438). option-C2.png is kept.
In it: (1) three LOWER ranges set FARTHER back (near green 7.5-9.5 high, middle 9-12.5, far 10-15, all behind the town), far ones pale blue, blue-white mist bands between each range, sky above; (2) GREEN slopes: the near range, foothills and flanks are mostly grass with pines on the slopes, rock only on the tops; (3) a WATERFALL west of the town, a white sheet with blue stripes off a rock cliff that faces the camera, foam pool, river into the tarn and on across the beach; (4) a DOCK under the south road: long plank pier, T-head, crane, crates, barrels, lanterns, three moored boats, a boathouse; (5) a BEACH across about 90% of the picture width (x -50 to 98) with dune grass, wet sand, surf, shallows, and washed-up driftwood, bottles (two with a note), shells, starfish, seaweed, an old boot, a crate, a barrel; the flank ranges step down to rocks and sea stacks at both ends of the beach.
Measured in the mock (not batched, not a game number): about 93k triangles and 6,000 meshes. ESTIMATE for a real build (instanced pines / rocks / beach things, merged peaks and mist): about 40 peaks x 80 = 3,200 triangles, about 500 instanced pines (1 call), 150 rocks (1 call), about 60 beach things (2-3 calls), sea + surf + sand + mist about 6 calls, dock + boats + boathouse merged 2 calls, waterfall 2 calls; total about 14k to 18k triangles and about 15 to 20 draw calls on top of today's square. Not measured on a phone.
Weak: the phone picture is half sky and sea (the ring is wide, a tall screen shows it small); washed-up things are only specks in the wide picture (clear in the beach close view); the middle range is lighter than the far one in places, so the depth reads mostly through the mist bands.
