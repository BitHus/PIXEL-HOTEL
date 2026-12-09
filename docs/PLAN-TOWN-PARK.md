# PLAN TOWN PARK (L2e, owner YES 8 Dec, OWNER-DECISIONS L20)

Owner: "lake and woods is almost unnecessary now, make it a park or something" (4 Dec); 8 Dec: YES, the lake moves into a TOWN PARK next to
the castle square, and the shared BIG CATCH happens there (PLAN-NEXT-8DEC job 7). Patterns only, our own art.

## The idea
The lakeside room (kind 'lakeside', LakesideState, the 8 trees, the pier, fish.json, bait, fish records) IS the park. Nothing in the save
moves or changes: the park is the same room with the same rules (CLAUDE.md 10d), dressed as a town park and reached ON FOOT from the square
by its WEST ROAD (town.exits west, `to: 'park'`), like the carnival's east road. The park's south gate walks you back onto the square.
No SAVE bump in any slice below unless named.

## STATUS 9 Dec
S1 ON for everyone (TOWN_PARK_ENABLED true, ?park=0 off), texts say Town park, a park sign on the square's west road board. S2 LOOK built:
townsfolk stroll and sit, ducks, the player sits on the benches (NOTES L2e TOWN PARK ON + slice 2). S2 ONLINE and S3 not built.
S2 ONLINE BUILT 9 Dec (server flag PB_PARK OFF; NOTES L2e TOWN PARK S2 ONLINE; proof e2e/online/park.online.ts). It was: the park as a SHARED space like the square: (1) server: 'park' in the live space list (the
square's presence path in server/src/ws: space id, cap, idle drop, the same public-name rule and PB_WATCH watch-only), positions validated
against the lakeside walk grid (shared buildWalkGrid of the lakeside room; seats = parkPlan seats, a 'sit' state with a seat index); (2)
client: the park joins the live spaces (online presence client: enter / leave on enterPark / leavePark, the place key 'lakeside' while the
park is on), other players drawn with the square's remote dolls and the player card; a remote sitter takes the seat (parkLife3d claim must
learn remote owners), fishing / chopping stay solo (no shared trees or fish yet); (3) budget: remote dolls count against the park's
calls (S2 look = 135-141 calls at 412x915). A two-browser proof like e2e/online/live-real.online.ts.

## STATUS 8 Dec
S1 BUILT behind TOWN_PARK_ENABLED = false (manager wrap-up); try it with ?park=1. To switch on: set the flag true AND change the texts back to the park: stalls.json west exit label 'Town park', staging.json lake card (title Town park, how: walk out by the west road), guideV2.json squareTravel.lakeside (walk to the town park). Open in S1: a park sign at the square's west road (squareWorld3d exit post; square tris cap), benches cannot be sat on (S2), not seen on a real phone.

## Slices
- S1 WALK IN, SAME RULES (this batch). The west road opens (`to: 'park'`, label 'Town park') when the park is on AND the staged-discovery
  step 'lake' is open; stepping onto it (armed like the carnival road) opens the park; its south gate (the room's door cells) walks back to
  the square three cells in from the west road. Park dressing (look only, outside the walk area or on the door path): a stone-and-timber
  gate with a 'Castle Square' board and two lanterns, a gravel path from the gate to the pier, benches facing the pond, lamp posts that glow
  at night, low hedges and flower beds along the edge; merged to a few draw calls. Names: Travel pin, ribbon, staging card, guide line say
  'Town park'; the Travel pin sits next to the square. Shared water look (WT1) unchanged. Flag TOWN_PARK_ENABLED + `?park=0/1`
  (shared/src/townPark.ts parkOnOf). Pure rules in shared/src/townPark.ts + test; townExits / townExitWalk / townMap take `park`.
- S2 PARK LIFE + ONLINE. Townsfolk stroll the gravel path and sit on the benches (squareLife pattern, look only), ducks; the park becomes a
  SHARED space online (live presence like the square: a signed-in account with a public name is seen there; watch-only for the rest);
  benches sittable (seat data in the park dressing, a nav blocker change in shared lakeside rules = test the cast spots and tree stands).
- S3 THE BIG CATCH (PLAN-NEXT-8DEC job 7). Every fish landed today fills one shared meter on the square board; when full the Old One rises
  in the park pond for 10 minutes, everyone at the water reels into one bar, all who took part get the same keepsake + a card line.
  shared bigCatch.ts + test, solo fallback (NPC anglers), server space event. No gems, no gold, nothing lost by missing it.
- S4 SEAMLESS (optional, after S2). The park joins the square's own map west of the wall (no fade), only if the triangle budget allows
  (the square sits at its cap; PG9).

## Risks
- Staged discovery: a new save must not reach the park before the 'lake' step: the road stays a grey 'later' road until then.
- The lakeside room has no inn doors (innDoors.test): the gate is a client trigger on the door cells, not an inn door.
- Budget: the lake was 128 calls / 34.9k tris (WT1); the dressing must stay a handful of calls.
