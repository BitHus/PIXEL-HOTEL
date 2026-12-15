# PLAN: kitchen, brewhouse and bar apart (15 Dec, artist; ROADMAP 'OWNER DECIDED 14 DEC' KITCHEN = option 2)

FIRST STEP ONLY: a BOX MOCK in the live 3D tavern, dev / local hosts only. Nothing in the game moves, no rule, no save, no SAVE bump.
Owner feedback 15 Dec ("like the idea, needs more polish, study how other games do it") is folded in below and in the mock.

## How to see it
- Dev server (`npm run dev`), open `/three.html?kitmock` (= option 2, apart) or `/three.html?kitmock=compact` (= option 1).
  The word works only on the dev server and local hosts (api/pageQuery.ts), so pocketbarrel.com and GitHub Pages never show it.
- While the tavern is on screen the real room and the guests are hidden and the mock boxes stand on the same cells (18 x 16:
  6 back rows + the 10 hall rows). The avatar still walks the REAL room's grid (look only): walk through a mock wall = expected.
  Every other scene object (guests, garland, claw, marks) hides too; after leaving the tavern with the word on, reload the page.
- Cost measured (412, night): today 84 calls / 57.8k tris, mock apart 23 / 24.9k, compact 22 / 23.4k (the mock replaces the room).
- Code: client/src/three/tavern/kitchenMock.ts (the two layouts as character maps + the route check, pure, tested in
  kitchenMock.test.ts), kitchenMock3d.ts (the boxes), one hook in tavernLife3d.ts (`?kitmock`).
- Shots: docs/art-sheets/kitchen-15dec/ (before / apart / compact; `-game` = the opening view, `-overview` = zoomed out,
  `-kitchen` / `-brew` close-ups at 412, `-wide` = laptop plan view). Script e2e/_kit15_shoot.mjs (throwaway, not committed).

## What we took from which game (patterns only, original art; evidence in docs/RESEARCH-KITCHEN-POLISH-15DEC.md)
- TRAVELLERS REST: the work rooms are a DIFFERENT FLOOR from the guest floor (wood for guests, stone / tile for work) and the
  stations line the walls with the walking middle left open; the cellar sits behind its own door; the tap side of the bar is staff
  side (guests order in front, never walk behind); every corner has its own warm light; the brew chain stands as machines in a row.
  -> three floors, stations along the walls, cellar door on the brewhouse, staff strip behind the bar, one light tint per zone,
  sacks -> vat -> casks -> taps in a row.
- TAVERN KEEPER: the kitchen sits on a short path between store and taproom; goods come in near the store; the taproom is the
  big room at the entrance. -> the garden door (crops come in) opens straight into the kitchen pantry; the hall is the big room
  at the front door; the hatch is the kitchen's end nearest the taps.
- HABBO: zones are made by LOOK, not by walls: a floor change, a runner mat, a low divider, a counter with staff behind it; a bar
  reads as a bar by stools in front and a shelf behind. -> the staff strip has its own runner floor, the staff edge is a hip-high
  rail with a swing gate (you still see in), not a wall.
- CUBIC CASTLES: purpose from 2 or 3 signature blocks per corner + the floor block; half-height walls keep the camera view open.
  -> each corner has its signature props (kitchen: stove with hood + prep + pantry; brewhouse: one big vat + stacked casks + grain
  sack, no hood; bar: taps + register), all walls in the mock are half height.
- OVERCOOKED (cooking-game pattern): THE PASS IS THE HERO, the brightest object with the floor before it kept free.
  -> the hatch is a lit shelf with plates and the brightest pool in the back.

## The two layouts (row 0 = back; `.` hall, `s` staff strip, `w` brewhouse, `k` kitchen; things in kitchenMock.ts)
OPTION 2 APART (owner pick, RECOMMENDED):
```
               GG       G garden door (crops in)
ABB        SSPP AA      brewhouse: A sacks, B vat | kitchen: S stove + hood, P prep, A pantry
C  KK                   C cellar door, K casks (cool side)
   gg     HHg           g gates (brewhouse, kitchen door), H the PASS (hatch)
  |ssssssssss|          staff strip, rails + swing gate on the right
  |ssssssssss g
U  |=R=TT====           the bar: R register, T taps; U hotel room door on the west wall
F  tables  ...          F fireplace on the west wall = the hall's own warm anchor, far from the kitchen fire
        DD              front door
```
OPTION 1 COMPACT (for comparison): one 12 x 6 back room, brewing left, cooking right, the bar along its mouth (today's shape, wider).

## Paths (proven by kitchenMock.test.ts: every route has a way, guests never reach stove, vat or hatch)
Steps (4-way cells) per trip, from the tap spot behind the bar:

| trip | apart | compact |
|---|---|---|
| guest: front door -> far table | 7 | 9 |
| you: front door -> behind the taps | 18 | 21 |
| you: taps -> far table (serve) | 14 | 15 |
| you: taps -> brewing vat | 10 | 4 |
| you: taps -> serving hatch | 4 | 6 |
| you: taps -> stove | 10 | 6 |
| you: stove -> serving hatch (cook lane) | 3 | 4 |
| you: brewing vat -> taps (brew lane) | 11 | 7 |
| you: taps -> cellar door | 11 | 5 |
| you: taps -> garden door | 15 | 10 |

Read: the serving loop (taps <-> hatch <-> tables, the trips made every minute) is as short or shorter apart; the brewing and
cellar trips (a few times an hour) get longer. That is the trade the owner asked for: the rooms are really apart, the busy loop
stays tight. The worn lanes in the mock floor are exactly these routes.

## Polish in the mock (research items 1, 2, 3, 4, 8, 10)
1. Three floors: hall warm planks, kitchen pale tile checker, brewhouse dark cool cobble; the staff strip a red runner mat.
2. One light TINT per zone, no new real lights: flat glow pools on the floor (kitchen hot orange, brewhouse pale green-gold at the
   vat, hall amber over the tables, the bar the brightest pool, the pass a bright strip).
3. The brewhouse has its own face: one big copper vat, casks lying stacked by the cellar door, a grain sack; no hood, no fire.
4. The pass is the hero: lit shelf, plates standing on it, red awning.
8. The staff edge: hip-high rail with a top bar, a swing gate (leaf half open), a mat change at the gates.
10. Worn lanes: lighter strips on the floor from stove -> hatch, vat -> taps, taps -> tables, door -> tables.

## Notes only (research items 5, 6, 7, 9; for the real build, not in the mock)
- 5 State on the object: stove idle dark / cooking flame + steam / ready puff + ding; vat bubbles while brewing; one tap drip
  while loaded. Reuse flame3d, particles3d; cap live particles.
- 6 Kitchen wall props: rail of hanging pans + herb bundles, chopping block, wood pile.
- 7 Back bar: one textured wall panel of bottles / mugs behind the staff strip (2 tris), a lamp over the register.
- 9 Sound by zone: soundZone + ZoneHold pattern indoors (kitchen sizzle, brewhouse bubble + drip, hall murmur), bell at the pass,
  gate creak.
- Budget: tavernBudget.test.ts leaves about 1.4k triangles; items 1, 2, 9, 10 cost nothing, 7 as a texture; 3 and 4 first.

## Recommendation
Build OPTION 2 APART as in the mock. It is the owner's pick, the busy serving loop stays as short as today or shorter, guests
can never walk into either back room, and the three corners read apart at phone size by floor, light and signature props
(Travellers Rest's main trick). Option 1 is cheaper (annex size only) but stays one room: the brewhouse and kitchen still read as
one strip, which is the complaint we are fixing.

Order for the real build (each its own batch, server first where a SAVE bump is needed):
1. Shape: roomShapes.json gets the brewhouse nook and the kitchen room (levels 2, 3 grow the hall and the kitchen); the kitchen
   zone rule (section 5, kitchenZone) becomes 'kitchen room + brewhouse + staff strip'. SAVE 56 moves only the SHAPE, then a
   card 'Rearrange for me / Keep mine' (PLAN-DEPTH-14DEC); no item moves without the player's yes.
2. Looks 1-4, 8, 10 above as real art (floor textures, vat, pass, rail + gate), inside the triangle budget. BUILT 15 Dec (room/shell/apartShell.ts; NOTES KITCHEN APART step 2).
3. Guide (guideV2.json: brew, collect, load, cook steps), first view, staged discovery and the e2e first-hour walk updated in
   the same batch as 1 (CLAUDE.md TUTORIAL rule).
4. Notes 5, 6, 7, 9.

## Open (owner)
- Look at the mock on the dev server or the shots, say yes / change before step 1.
- The cellar door moves to the brewhouse west wall and the hotel room door to the hall west wall: OK?
- Brewing trips get longer (vat 4 -> 10 steps compared with compact): OK, or a second tap wall later (PLAN-DEPTH 'free tap wall')?
