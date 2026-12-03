# ART DIRECTION: ISLAND LOOKS (lane A, G2-2) - PARKED (3 Dec 2026)
Status: written by Fable (3 Dec), NOT built. PARKED because the owner said the random block world "doesn't fit" (3 Dec): the world direction is being rethought first. Reuse the parts that still fit a redesigned land (trees, landmarks, found-marker, tap card). Rules: docs/STYLE-GUIDE-FIVE.md (R1 no world outline, R4 ramps, R5 saturation, R8 rounded, R10 matte), docs/ART-FURNITURE-3D.md (CH1-CH8), docs/ART-STYLE.md.

## Facts found (3 Dec)
- Giant crown: LEAF.giant is already pine/forest/green; open: TreeSpot.giant never reaches the view (draws as an oak). Willow falls back to oak art.
- Landmarks are BLOCK STAMPS of the shipped gen 2 generator (shared/src/realm/gen2/world.ts; do not edit, a change = gen 3): well 3x3, standing_stones 5x5, ruined_mill 5x5, watch_ruin 3x3, cairn, gate. Landmark models are DRESSING MESHES over the stamps, never replacements. Rules exist for 5 landmarks (shared/data/landmarks.json); watch_ruin and cairn have no rule entry.
- Phone budget has no headroom: worst view 69,816 tris / 70 calls (PERF-2DEC G2-1). New art must be near net zero.

## Mood
Warm late afternoon, candy-bright toy meadow, the open opposite of the dark amber tavern; must survive the night preset. Three layers: TERRAIN light/warm/calm (saturation < 55%), TREES darker saturated greens (rhythm), LANDMARKS cool pale stone with ONE warm accent each (crimson cloth, gold flame, cyan rune). Nothing black (walnut for wood, dusk for stone, pine for leaves). Accents together < 10% of the view.

## Items (size in blocks, tri budget, accent)
1. GIANT TREE: broad anvil crown of 5 blobs, 4.2 x 4.0 x 5.2, <= 600 tris, two-step crown (lower pine/forest/green, top forest/green/lime), accents rust/butter leaves + crimson toadstools. Gold crown rejected (reads as loot).
2. WILLOW (new art kind): leaning short trunk, low dome, 6 hanging drapes with butter tips, 2.4 x 2.2 x 2.9, <= 590 tris; drape tips sway most (still under reduced motion).
3. OLD WELL: stone lip, two posts, steep two-slope thatch roof, windlass + brass-banded bucket, 3.2 x 3.2 x 4.4, <= 500. Gift today null; proposal clay_jug.
4. RUINED MILL: broken windmill, 2 whole sails + 2 stubs, millstones, 5.4 x 5.4 x 7.0, <= 900; gift spice_bundle.
5. STANDING STONES: four leaning menhirs with rounded caps + mossy skirts around an altar, rune plates in cyan (faint night glow), 5 x 5 x 3.8, <= 500; gift candle_stand.
6. HOLLOW OAK: giant tree + hollow with butter eyes + antler bough, inside the same 600 tris; gift antler_mount.
7. WATCH RUIN: round tower stump, 2 crenels, pole with crimson pennant, 3.3 x 3.3 x 6.2, <= 600; proposal gift banner_stand.
8. CAIRN: 5 rounded stones, hanging lantern, 2.6 x 2.6 x 4.2, <= 350; proposal gift hanging_lantern.
9. FOUND-MARKER: stone + short pole + pennant; flag up = found (gold pennant + plaque), <= 120 tris per state; must NOT look like the lantern-hunt lamp.
10. TAP CARD: tap a piece or landmark opens the EXISTING item card (ui/itemCard.ts), no new HUD button, no outline ring; the piece pops 1.0 -> 1.08 -> 1.0 in 150 ms. Redo the 4 island pieces chunkier (lantern post, woodpile, reeds, flower patch), whole set <= 3.0-3.5k tris.

## Pitfalls
Black blobs at night; stone-on-stone grey mush (caps one step lighter, moss between); cube corners poking through caps (overhang 0.04-0.1); coplanar faces with block stamps; parts under 0.12 thick; noise (pebbles, tufts); gold creep; willow that reads as a sick oak; giant hiding the path (lower scale to 1.35, never thin the trunk); three different "found" languages; shadow budget (only trees cast); copying a real monument or a reference game; judging only in the dark gallery (sign off on the real island at 360x780).

## Budget cut order if over 70k / 70
1. pieces to 3.0k; 2. well roof thatch rows 3 -> 2; 3. tell the lead.

## Task order and verification (summary)
Artist: trees.ts willow + giant; models/landmarks.ts (landmarkGeometry per kind, found/not found); realmPieces3d redo; dev gallery ?landmarks=1; sheets. Coder: pass TreeSpot.giant + willow to realmTrees3d; realm/realmLandmarks3d.ts (one mesh per site, culled, hidden when the stamp is dug); tap ray -> item card. Verify: sheet docs/art-sheets/island-looks-r1.png (day + night, 64 px per block), silhouette row, pixel-critic >= 12/16, landmarks.test.ts, coplanar guard, phone shots 412x915 + 360x780, e2e/_g2cull.mjs budget table in PERF-2DEC.md, owner look. Open for the lead: gifts for well/watch ruin/cairn, whether the giant can be chopped, landmark placement vs PLAN-WORLD-GAMEPLAY.
