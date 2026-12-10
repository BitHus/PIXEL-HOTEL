# PLAN-TAVERN-LOOK-10DEC: the tavern, kitchen and cellar look (art direction, 10 Dec 2026)

Owner 10 Dec: "the kitchen and cellar are not really nice, the whole tavern could use a rework."
This file is ART DIRECTION + build slices. Nothing is built. A builder (opus) follows it from cold.
Patterns only (Travellers Rest = the mood, never a copy); every shape, name and texture is our own.

Sheets: docs/art-sheets/tavern-rework-10dec/
- sheet-tavern.png = game view (HUD) | wide BEFORE | wide rough MOCK. sheet-kitchen.png = kitchen BEFORE | rough MOCK.
- before/ (5 shots, 412x915, new start layout), mock/ (before + mock pairs).
- Scripts (throwaway, never commit): e2e/_tavart_shoot.mjs (before shots), e2e/_tavart_mock.mjs (boots the real start tavern and
  overlays box meshes in the live scene; nothing in game code). Serve a build on port 5409 first
  (`npx vite build --outDir <tmp>` then `npx vite preview --outDir <tmp> --port 5409`; a dev server reloads under you while others edit).

HONEST LIMITS OF THIS ROUND
- SEEN: the new start tavern + kitchen annex at 412x915, night, production build (67 calls / 79k tris idle game view; 93-98 / 84-87k wide with a guest).
- NOT SEEN: a furnished tavern and the cellar. The save edit worked, but the page crashed twice on the second reload of the
  run (Chromium "Target crashed" on a busy PC), and I stopped at the usage warning. The cellar critique below is from the code
  (world.ts, styleLooks.json kindBare.cellar), not from a screenshot. There is NO cellar mock. Slice 0 fixes this first.
- The mock is boxes in one evening: it proves placement, scale and what does NOT work. It is not the target quality.

## 1. WHAT IS WRONG NOW (hard critique)

Where the look comes from: ONE function builds every indoor room: client/src/three/world.ts buildWorld (floor cells, wallPiece per
edge, front door, the tavern hearth, the island). Tavern, kitchen annex, hotel and cellar are the same box with other colours.

TAVERN (seen)
1. THE ROOM IS A BOX WITH A SKIRTING BOARD. Walls = a walnut band (0.75) + flat sand/tan plaster + one rail. No timber frame, no
   posts, no beams, no corner, no alcove. Nothing says "medieval building"; it reads as a modern room with wood panelling.
2. THE FLOOR IS 80% OF THE PICTURE AND IT IS ONE TEXTURE. A 64 px plank tile repeated over 18 x 10 cells, same value everywhere, lit
   red-brown. On a phone the start view is: planks, one table, planks. No worn path, no hearth stone, no rushes, no rug, no border.
3. LIGHT IS FLAT RED, NOT CANDLE POOLS. Three overhead point lights wash the whole floor the same orange-red; the blue night hemi
   fills the rest. There are no dark corners and no bright islands, so nothing draws the eye to the bar or the table.
   (The rig itself is approved: section 4 only ADDS local light, it does not touch stage.ts.)
4. THE HEARTH IS OFF-SCREEN AND OUTSIDE. The one great medieval piece stands outside the west wall; in the game view at start zoom
   it is not on screen at all. From inside you see a black slot with flames.
5. THE BAR IS THE ONLY RICH THING, and it has no back: behind it is the open kitchen floor and a bare wall. No bottle wall, no
   cask row, no mug rail (shell). The register and tap read small.
6. EMPTY CORNERS. All four corners and the whole south half are bare floor. The shell gives nothing for free.
7. WHAT IS TAPPABLE DOES NOT STAND OUT. Tap stand, register, barrel, stove and the two doors have the same value and saturation as
   the walls. The door frames are the same oak as the bar. Only the order bubble says "tap me".
8. WINDOWS are five identical glowing squares at one height; they glow at night as if lit from outside, with no shutters or sill
   props. Two kitchen/cellar doors look the same as the front wall doors.

KITCHEN ANNEX (seen)
9. IT IS NOT A KITCHEN, IT IS A BLUE FLOOR. kitchen_tiles = slate/steel/dusk: under the night hemi it turns saturated cold blue and
   fights the warm tavern (the coldest, most saturated area on screen, against STYLE-GUIDE-FIVE R5 and R6).
10. NO KITCHEN ARCHITECTURE. Same plaster walls as the bar room. No cooking hearth, no oven, no hood, no pot rail, no shelves, no
   hanging food. The only kitchen things are the player's stove and barrel, lost in a 7 x 6 room.
11. NO THRESHOLD. Planks meet tiles in a hard line under the bar; nothing frames the opening.

CELLAR (from code, not seen)
12. THE SAME BOX IN GREY-BLUE. world.ts: trim 'dusk', kindBare.cellar slate/dusk flagstones + slate/dusk/steel stone walls, a dusk
   door mat. It has WINDOWS? No: wallPieceHasWindow decides; check in slice 0. It has no vault, no arch, no damp, no big cask, no
   light of its own beyond the shared lamp rig (addLamps = three gold lights at fixed fractions, the same as the tavern).
13. All mood comes from the player's keg racks. An empty cellar (just bought, 300) is an empty stone box.

## 2. THE TARGET IN ONE PARAGRAPH

A timber-framed inn you look into like a doll's house: dark oak posts every three cells and a wall plate on cream daub walls, a
stone footing, and a floor that is worn where people walk. Light comes in POOLS: the hearth, a candle ring over the tables, sconces
between the windows, the glow of the cooking fire in the back; the corners fall off into warm dark. The kitchen is a different
building material: stone footing, a big cooking hearth with a brick hood built into the back wall, a bread oven, copper pans on a
rail, crocks on shelves, herbs and hams on hooks. The cellar is a low vault of rough stone: arched ribs along the walls, niches
with candles, one giant cask built into the end wall, a drain and a damp dark corner, wet stone that catches the candle.
Everything the player OWNS sits in front of this and stays the brightest, most saturated layer.

## 3. HARD RULES FOR THE SHELL (read before any slice)

S1 SHELL = FREE AND AUTOMATIC. Built by code from the Room (kind, shape, level, annex rect, door). No save field, no SAVE bump, no
   migration, no item, no price. Every player, every existing save, gets it on the next load.
S2 THE SHELL NEVER TAKES A CELL. It lives in three places only: (a) on or inside the wall thickness, at most 0.30 units into the
   room (today's rail is 0.26); (b) OUTWARD through a wall (like today's hearth: a niche behind the wall face); (c) above head
   height (y >= 1.9) hanging from a wall bracket. Nothing on the floor grid, nothing in the nav grid, nothing in npcGrid.
   No rule in shared/ changes. Never move, hide or remove a player's item, and never block where one could be placed.
S3 WALL ITEMS WIN. The back wall band (2 cells = y 0..2 units of wall face) belongs to the player's wall items (signs, shelves,
   banners). Shell wall props keep to: posts (0.22 wide, at fixed columns), the footing (y < 0.75), the strip above y 2.0, and
   outward niches. A shell prop that would sit behind a placed wall item is hidden for that span (builder: read the room's wall
   items once per sync; posts stay, shelves and pans yield). Floor-mounted furniture against a wall always stands in FRONT.
S4 NOTHING CROSSES THE FLOOR IN THE AIR. Proven in the mock: two tie beams across the room at y 2.45 read as black bars over the
   tables and hide guests and order bubbles (first mock run, removed). Beams exist only ALONG the back walls and as short hammer
   stubs (max 1.3 units out). A lintel across the kitchen opening also covers the staff behind the bar: no lintel there, only the
   two posts.
S5 CUT-AWAY. Every shell part belongs to the wall direction group it hangs on (world.ts dirGroup) so it lowers with the wall. Parts
   on a wall that can be lowered must look right at scale.y 0.12 (the mock chandelier chain does not: use bracket-hung only).
S6 PLAYER STYLES STILL WORK. floorStyle / wallStyle / floorCells painted by the player draw exactly as today. The shell frame
   (posts, plate, footing) sits OVER any wall style; floor wear is drawn only on the 'bare' floor look of that kind.
S7 THE APPROVED INDOOR LIGHT RIG STAYS (core/stage.ts hemi, sun, addLamps: do not edit). New light = emissive parts, flat additive
   pool discs (world.ts poolDisc exists) and at most 2 new real PointLights per room, no shadows, through the existing light pool
   on Medium / Low. Any change to stage.ts numbers = OWNER OPEN, show a before/after first.
S8 STATIC = MERGED. All shell parts go through room/mergeStatic.ts (one mesh per material and shadow flag). New materials: reuse
   kit.mat palette names; target at most 6 new materials per room. Flames through kit.flame only where they must flicker (cap 4
   new per room), the rest = static emissive.

## 4. MATERIALS, PALETTE, LIGHT PER ZONE (Endesga 32 names from shared/palette.ts)

| Zone | Floor | Walls | Frame / trim | Accents | Light |
|---|---|---|---|---|---|
| Bar room | planks walnut/ink (today) + WEAR: a lighter oak path door -> bar -> tables, darker ink near walls, 6-8 odd planks, knots | cream/sand daub, slightly uneven (2 tones per panel, never a flat stripe pair) | posts, plate, braces = walnut (NOT ink: black posts read as holes in the mock); footing = clay/rust brick 0.3 high under the walnut band | crimson, forest, one gold sign; iron = dusk | hearth pool (orange), candle ring pools (gold) over table zones, sconces; corners dark |
| Behind the bar | same planks, a darker strip | a shell BACK BAR on the wall behind the staff lane where a back wall exists: mug rail + 2 bottle shelves (y 1.1, 1.55, depth 0.26) | walnut | cream crocks, forest and crimson bottles, pewter (silver) | 2 small sconces = the bar is the second brightest place |
| Kitchen annex | WARM stone: tiles in tan/sand/clay (replaces slate/steel/dusk for the fixed kitchen_tiles look; cool greys go blue under the night hemi: seen in before AND in the mock's wainscot) | lower 0.8 = rough stone footing (sand/tan with clay mortar), above = cream limewash, soot stain (walnut, 40%) above the hearth | walnut posts at the opening and corners | copper (orange/gold), clay, cream, forest herbs, ham = peach/rose | the cooking fire is the key (orange, low, from the back wall), oven glow; no overhead wash |
| Cellar | flagstones, bigger and rougher: slate/dusk with clay-brown dirt in the joints, a darker wet patch + a drain grate | rough stone blocks, 2 sizes, moss (pine) low in two corners, lime streaks (silver) under the niches | stone ribs (steel) every 2-3 cells, oak (walnut) cask cradles | gold candle, crimson wax seal, green bottle glass | DARK: hemi reads as today, light = 3-4 candle niches + one lantern at the stair; pools small (r 1.5), the far corners nearly black |

VALUE ORDER (STYLE-GUIDE-FIVE R6, keep): floor darkest, shell one step up but LOW saturation (25-45%), player furniture a step
above the shell and more saturated, people and things you tap the brightest. Shell never uses a colour above 60% saturation except
flame, copper highlights and one banner.

LIGHT PLAN (all additive, S7)
- L1 POOL DISCS: flat additive discs on the floor (poolDisc, MeshBasic, vertex alpha, no depth write, y 0.012): hearth 2.6 r orange
  0.30; each table zone 1.8 r gold 0.18 (placed by the room's tables: read items of category table, max 4); door 1.4 r; kitchen
  fire 2.2 r orange 0.28. One merged draw call per colour (2). This alone breaks the flat red floor.
- L2 CORNER FALL-OFF: a dark vignette on the floor = one flat multiply-look quad per room corner (ink, alpha 0.0 -> 0.35 gradient,
  vertex colours), 1 draw call. Gives depth without touching the rig.
- L3 EMISSIVE: candle tips, sconce flames, fire bed, oven mouth, window glass (exists) = emissive materials, static.
- L4 REAL LIGHTS: +1 PointLight in the kitchen hearth (orange, 9, range 6, like the mock), +1 in the cellar lantern. The tavern
  hearth light exists. No others. Candle rings get NO real light (pool disc only).
- L5 DAY: discs fade to 30% by day (stage.onNight hook), emissive stays.

## 5. ARCHITECTURE KIT (all shell, all original, chunky and slightly crooked)

Build as small pure-ish builder functions that take a wall run (start, end, normal, group) and return nothing but meshes.
A1 TIMBER FRAME: post 0.22 x 2.3 at every third cell + every corner + both sides of doors; wall plate 0.28 x 0.26 on top (replaces
   today's top trim box); a diagonal brace (rotated box) in every second bay above y 1.2; a hammer stub 1.0-1.3 long on every
   second post with a small corbel. Mock: posts + plate + stubs already make the room read as a timber inn (sheet-tavern, right).
A2 FOOTING: 0.3 brick/stone course under the wall band, 2 colours, a few stones proud by 0.02.
A3 WINDOWS: keep wallPieceHasWindow positions (no rule change); new look: deeper reveal, a sill 0.1 proud with ONE of 4 sill
   props by index (jug, herb pot, candle stub, folded cloth), side shutters (forest or crimson, by room seed), lead cross.
A4 THE HEARTH TURNS INWARD: same place (west wall, doorZ - 2.6, outward niche), but a wide stone arch surround 2.4 wide on the
   INNER wall face (depth 0.28), a mantel beam with 3 pewter mugs and a candle, an iron crane with a cauldron inside the niche, a
   log pile in a wall niche beside it, and a flat hearth-stone slab ON the floor (y 0.012, 2.6 x 1.5, walkable, purely a
   floor decal: S2 ok, hidden under a painted floor cell: S6).
A5 DOORS: the kitchen is open (no door). Cellar and suite doors get their own frames: cellar = low stone arch with an iron-banded
   door and a hanging key; suite = carved oak with a small lantern. Builder: room/doors3d.ts owns door models; change look only.
A6 SCONCES AND CANDLE RINGS: iron sconce on every second post (static emissive flame). Candle ring ("wheel") = an iron wheel
   0.9 across with 4 candles, hung from a hammer stub by a short chain: so it hangs within 1.3 units of a back wall, never mid
   room (S4, S5).
A7 CEILING HINT (optional, owner look): NOT a ceiling. Only the wall plate + stubs. Do not add rafters.

KITCHEN (annex rect from roomAnnex(room); back walls = its north and west edges; all shell per S2)
K1 COOKING HEARTH on the annex north wall, centred: stone surround 3.4 wide x 1.7 high, opening 2.4 x 1.2 set OUTWARD 0.6 deep,
   fire bed (emissive + 2 kit flames), iron bar with a hanging cauldron, a spit with a roast; BRICK HOOD above stepping in three
   courses to a chimney (the mock's hood is the right mass; taper it and add a soot stain). Outside: a second chimney on the
   island side with smoke (reuse the smoke puffs: share the 9, do not add 9).
K2 BREAD OVEN right of the hearth: a domed stone front 1.2 wide, a dark mouth with an ember glow, a peel leaning in a wall bracket.
K3 POT RAIL left of the hearth at y 1.75: 5 copper pans and pots in 3 sizes, a ladle, a sieve (round shapes: cyl, not boxes).
K4 WEST WALL: two plank shelves (y 1.15, 1.6, depth 0.26) with crocks, jars, a cheese wheel, bowls; below them a row of pegs with
   two sacks, an onion string and a garlic braid (hung, depth <= 0.3). Yield to player wall items (S3).
K5 HANGING ROW along the wall plate of both back walls: hams, sausages, herb bundles, a dried fish (every 0.6-0.9, y 1.9-2.25).
K6 THRESHOLD: a flat stone kerb strip in the floor along the annex / main seam (decal height, walkable), and a post on each side of
   the opening. NO lintel (S4).
K7 FLOOR: kitchen tiles warm (section 4), larger slabs near the hearth, a soot-dark half ring in front of the fire, a straw scatter
   decal in one corner.
Staff-only tint, kitchen zone, prep bonus, stove rules: untouched.

CELLAR (kind 'cellar', 8x5 / 10x5 / 10x7 cells)
C1 VAULT RIBS: stone pilasters every 2-3 cells on the back walls with a springing arch between them drawn ON the wall (relief 0.12);
   the wall plate becomes a stone string course. Wall height stays (cut-away logic unchanged); the vault is suggested, not built.
C2 THE GREAT CASK: one giant barrel end (diameter 1.9) built OUTWARD into the back wall, left of centre, oak staves, iron hoops,
   a brass tap, a chalk mark; a drip + small puddle decal below. Level 2: a second, level 3: a third (shell grows with the room:
   a visible reward for the upgrade, no rule).
C3 CANDLE NICHES: arched niches 0.4 x 0.5 OUTWARD in the wall between ribs, each with a fat candle, wax runs, a lime streak below.
   3 at level 1, 4 at level 2-3. Light = L1 pool + emissive; ONE real light at the stair lantern.
C4 STAIR FOOT: the door side gets 2 stone steps drawn into the wall base and a hanging lantern on an iron hook.
C5 DAMP: moss low in two back corners, a wet floor decal (darker, roughness 0.35 so it catches the candle), a drain grate decal, a
   few cobwebs (flat alpha quads) high in corners, chains / an iron ring on one rib.
C6 WALL RACK (shell, high): a bottle rack relief above y 1.4 on one bay. Yields to player wall items.
C7 Windows: none in a cellar; if wallPieceHasWindow gives any for 'cellar', draw them as barred slits at the top (look only).
Keg racks, cask slots, rats, bowling: untouched; they stand in front.

## 6. READABILITY OF WHAT YOU TAP

T1 The shell stays in the low-saturation band (section 4); stations (tap stand, register, barrel, stove, hatch, keg rack) keep
   their brighter brass / copper. Do not add shell props that look like stations: NO shell barrel with a tap at floor level, no
   shell stove. The kitchen hearth and the great cask are in the WALL, behind the wall line, with no brass at hand height except
   the cask tap (keep it dull pewter).
T2 A small warm pool disc (L1, r 0.9, 0.15) under each working station (tap stand, stove, barrel) = "this is where things happen".
   Client only, by item type; no rule.
T3 Doors: each Inn door gets its own frame shape (A5) and a small lit lantern, so "a way out" reads before the label.
T4 Check at 412x915 and 360x780: order bubbles, name tags, the pour bar and seat glows are never behind a shell part (S4 covers it).

## 7. BUDGET (phone: 120 draw calls / 90k tris in the tavern)

Measured today (production build, 412x915, night): start tavern game view 67 calls / 79k tris; wide with one guest 93-98 calls /
84-87k tris. The TAVPERF coder is cutting this now: re-measure after their batch lands before slice 1.
Mock overlay cost (unmerged by colour, 14 materials, 2-5 lights): +13 to +31 calls, +1.3k to +3k tris. So the shell is cheap in
triangles and the risk is DRAW CALLS: each new material x shadow flag = 1 call, each kit flame = 1+.
Shell budget per room (hard cap for the builder, assert in a test like the existing perf dump):
- Tavern incl. kitchen: + 10 draw calls, + 9k tris (frame 2k, hearth 1.5k, kitchen 4k, windows/sconces 1.5k).
- Cellar: + 8 draw calls, + 6k tris.
How: reuse existing kit.mat materials (walnut, oak, clay, rust, sand, tan, cream, dusk, gold, orange already exist in the room =
0 new calls when merged into stat / dirGroup meshes); new ones only: copper, pewter, moss, soot (4). Round shapes: cyl 8 sides.
Small props (crocks, pans, hams) = merged static, never own meshes. Pool discs 2 calls, vignette 1. Flames: max +2 kit flames
(kitchen fire), all other flame tips static emissive. Low quality: drop K5, C5 cobwebs, sill props and the vignette (quality3d).
If the room is over budget after TAVPERF, slice 1 ships only with frame + pools and stops.

## 8. BUILD SLICES (opus builders; strongest first; each ends with before/after at 412x915 + 360x780, day and night, the perf
numbers, `npm run check`, a NEWS line; look only, no SAVE bump, no shared/ rule, flag per slice so the owner can compare)

Flag: client only, `?shell=0` turns the new shell off (old look) while slices land; default ON once the owner has seen slice 1.
Put it next to the other look flags (tavern/ideasFlags.ts is tavern life; make room/shellFlags.ts).

SLICE 0 (artist or tester, 1 h): SEE WHAT I DID NOT. Shoot a furnished tavern (levels 1 and 3) and the cellar (levels 1-3) with
  e2e/_tavart_shoot.mjs (fix: it crashes on the second reload; boot a fresh browser per scene and load the edited save through
  addInitScript) and add them to before/. Correct section 1 points 12-13 if the picture disagrees.

SLICE 1 (biggest change for the owner's words): KITCHEN. Files: NEW client/src/three/room/shell/kitchenShell.ts (K1-K6 builders,
  input = annex rect in units + the two back-wall dirGroups + stat group), NEW shell/shellKit.ts (post, shelf, hung prop, niche,
  arch-surround helpers; cyl-based pots), world.ts (call it where `tavern` is true, after the wall loop, before mergeStatic;
  about 10 lines), room/styleLooks.json (kitchen_tiles -> warm: e.g. ["tan","sand","clay"]; check styleLooks.test), NEW
  shell/kitchenShell.test.ts (no part inside the floor rect beyond 0.30; tri and material count caps). Wall-item yield (S3) in
  room/roomView.ts sync: one function shellYield(items) that toggles the yield groups' visibility.
  OWNER CHECK after this slice (before/after sheet): the kitchen_tiles colour change touches a fixed style look.

SLICE 2: TAVERN FRAME + LIGHT POOLS. Files: NEW shell/timberFrame.ts (A1, A2, A6), NEW shell/lightPools3d.ts (L1, L2, L5, T2; reads
  table and station items from the room view; rebuilt on item sync), world.ts wallPiece (today's `i % 3` pilaster and top trim are
  replaced by the frame: keep them under ?shell=0), core/stage.ts NOT touched. Test: lightPools plan is pure (positions from
  items) -> shell/lightPoolPlan.ts + test.

SLICE 3: THE HEARTH INWARD + WINDOWS + BACK BAR. Files: world.ts hearth block moved out to NEW shell/hearth3d.ts (A4; same position
  and the same fire light and smoke), shell/windows3d.ts (A3, replaces the window boxes in wallPiece), shell/backBar.ts (section 4
  "behind the bar": only on a back wall run that has the bar's staff lane in front of it; pure plan from modularBar staff spots +
  test), floor decals (hearth stone, plank wear): room/styleLooks.ts planks pattern gets a `wear` variant drawn for kindBare.shop
  only (bigger texture 128 px so the repeat is 4 x 4 cells, plus 2 path decals from door to bar).

SLICE 4: CELLAR. Files: NEW shell/cellarShell.ts (C1-C7), world.ts (cellar branch), styleLooks.json kindBare.cellar (rougher,
  dirt joints), stage addLamps is shared: do NOT edit; instead the cellar asks for dimmer lamps through a new optional argument
  ONLY if the owner agrees (OWNER OPEN O2), else keep and rely on pools + vignette. Level-scaled casks (C2).

SLICE 5: DOORS + POLISH. room/doors3d.ts (A5, T3), sill props, K5 hanging row variety by room seed, day pass, Low-quality cuts,
  Midwinter dressing check (the season garlands hang on the same wall plate: test with ?season=midwinter).

SLICE 6 (optional, after owner look): hotel room shell from the same kit (posts + plate + pools), so the suite matches.

## 9. OWNER OPEN

O1 kitchen_tiles (a fixed style) from cold slate to warm stone: needed for the look; shown in slice 1 before/after.
O2 Cellar darker than the approved rig allows (dimmer addLamps in the cellar only)? Default: no, pools and vignette only.
O3 The hearth: keep it at the west wall (default, no rule touched) or centre it on the back wall later (would need the back-wall
   band free there: a rule for wall items, so NOT in this plan).
O4 Shell on by default for existing saves at once (default yes: it is free and takes no cell) or first behind `?shell=1`.

## 10. PITFALLS FOUND WHILE MOCKING

- Cross beams and an opening lintel hide guests, bubbles and staff (S4). Chains from "nowhere" look wrong when a wall lowers (S5).
- Ink-dark timber reads as black holes at night; walnut holds. Cool greys turn blue under the night hemi; build stone from
  sand / tan / clay and keep slate for the cellar only.
- Box pots and box hams read as crates: small round props need cyl / ball (mock uses boxes; do not copy that).
- A dev server reloads mid-shot while other workers edit: always shoot a build.
- The camera start view crops the hearth and half the kitchen at 412 wide: judge every slice in the GAME view first, wide second.
