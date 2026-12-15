# RESEARCH: kitchen, brewhouse and bar polish (15 Dec)

For: ROADMAP 'OWNER DECIDED 14 DEC' KITCHEN = option 2 (hall, kitchen room right, brewhouse nook left, free bar). Layout itself = docs/PLAN-KITCHEN-15DEC.md (artist, not touched here) + client/src/three/tavern/kitchenMock.ts. This file is only about how the three corners should LOOK, SOUND and READ once they are apart. Patterns only, original art.

## 0. How this was made (trust level)
- Read: PLAN-DEPTH-14DEC (kitchen options), KEUZE-14DEC, the three mock pictures in docs/art-sheets/kitchen-14dec, RESEARCH-TRAVELLERS-REST-CUBIC, RESEARCH-DEEP-TRAVELLERS-REST, RESEARCH-MEDIA-TRAVELLERS-REST, tavernBudget.test.ts, the audio and fx file lists. Nothing run, no browser, nothing heard.
- Web this session: 3 searches, 3 fetches. Thin. One wiki page and one walkthrough opened; the Kitfox coziness article refused (403).
- Marks: [web] = opened this session. [prior] = from our earlier research docs. [memory] = remembered from the games, NOT checked; treat as a pattern idea, not a fact about that game.
- Sources [web]: https://travellersrest.wiki.gg/wiki/Tavern ; https://intoindiegames.com/walkthroughs/tavern-keeper-tavern-build-walkthrough/ ; https://gamepur.com/?p=467031 (snippet) ; https://gameplay.tips/guides/8015-travellers-rest.html (snippet).

## 1. What the games do

### Travellers Rest
- Fixed anchors, free rest: only the entrance, the cellar door and the staircase are fixed; everything else is built around them. The bar is an L-shaped counter; it carries the bar menu, a TAP (carbonated drinks) and a KEG (everything else). [web]
- Two floor allowances: DINING tiles and CRAFTING tiles, each growing with reputation (65 to 169 dining, 80 to 198 crafting); stations must stand in the crafting zone and pull from a chest there. [prior] The crafting room is "at the back of the tavern" and opens with reputation. [web snippet]
- The back room is a different MATERIAL: the guest floor is warm wood, the work floor stone or tile, and the stations line the walls with the middle left open to walk. [memory]
- The cellar is its own place behind a fixed door: ageing barrels and shelves. [web] The brewing chain is visible as machines in a row (malting -> tank / barrel -> cellar -> tap or keg). [prior]
- Light is a job and a mood: fireplace lit in the evening, candles burn out and are replaced; from outside the windows glow warm at night. [prior][web]
- A later patch moved the bar so guests do NOT order in front of the taps: the tap side is staff side. [prior]
- Stations show their state on themselves (a working station moves or smokes, a ready one shows its product) so you read the room without a panel. [memory]

### Tavern Keeper (rooms as zones)
- Kitchen sits BETWEEN storeroom and taproom, or on a short path to both. Taproom is the biggest room and sits at the entrance. Storeroom near where goods arrive and kept cool (no heat source beside it). Quiet rooms in corners. Welcome mat at each entrance. Decorate the high-traffic room first. Most light is open flame: balance brightness and warmth. [web]

### Habbo
- No rules for zones: players zone by LOOK. A change of floor pattern, a rug as a "room inside the room", a low divider or a row of plants, and a counter with the staff behind it. A bar reads as a bar because of the shelf of bottles BEHIND the counter and stools IN FRONT. [memory, in line with RESEARCH-HABBO]
- One-way gates and "staff only" by a hip-high gate, not a wall: you still see in. [memory]

### Cubic Castles
- Everything is a block, so purpose comes from 2 or 3 signature blocks per corner (oven block, barrel block, sign block) and from the floor block. Low walls (half height) keep the camera view open from above. [memory, in line with RESEARCH-CUBIC-CASTLES]

### Other cozy kitchen / tavern games (Overcooked, Bear and Breakfast, Ale and Tale, Dave the Diver's sushi bar)
- Overcooked: the PASS (hatch) is the brightest, most central object; the floor in front of it is kept empty; each station has one loud cue (sizzle, chop, ding) and a visible progress state. [memory]
- Dave the Diver: the counter is the stage; cooking happens behind it in view of the guests; a served dish gets a short "present" moment. [memory]
- General cozy rule: sounds come from things in the world (fire, pot, mugs), not from the UI; they get louder as you walk to them. [web snippet of the Kitfox article; the page itself did not open]

## 2. The patterns (what is worth taking)
1. ONE MATERIAL PER ZONE. Hall = warm wood. Kitchen = pale stone tile. Brewhouse = something third (dark cobble or packed earth, cooler). The eye sorts rooms by floor first, wall second, props third.
2. THREE SIGNATURE PROPS PER CORNER, readable as silhouettes at phone size. Kitchen: hood + stove with fire, hanging pans / herbs, a chopping block. Brewhouse: one BIG copper or oak vat, stacked casks, a hop / grain sack. Bar: back shelf of bottles and mugs, tap handles, a lamp over the register.
3. ONE LIGHT COLOUR PER ZONE. Hall amber candle. Kitchen hotter orange-red, flickering, low. Brewhouse cooler: one lantern plus a pale window or a green-gold glow off the vat. Bar = the brightest warm pool in the hall (it is the stage).
4. STAFF SIDE BY LOW THINGS, NOT WALLS. Hip-high rail, a swing gate, a mat change. From our steep camera a full wall hides the station behind it.
5. THE FLOW IS A LINE YOU CAN SEE: store -> prep -> cook -> PASS -> guest, and vat -> cask -> tap -> guest. Stations stand in that order along the walls; the middle is the lane; the lane ends at the hatch / the tap.
6. THE PASS IS THE HERO. A lit shelf where finished plates stand in view; guests and player both see "food is ready" from across the hall.
7. STATE ON THE OBJECT: idle (dark, still), working (fire, steam, bubbling, lid rattle), ready (a short puff + a ding + the product standing on it). No text needed.
8. SMALL LOOPS, FEW AT ONCE: flame flicker, steam column, one drip at the tap, a swinging sign or ladle, lantern sway. Two or three per screen; more reads as noise on a phone.
9. SOUND BY PLACE: a bed per zone that fades in by distance (kitchen sizzle + pot, brewhouse bubble + drip + wood creak, bar murmur + clink), plus one-shots tied to the state changes of rule 7.
10. KEEP HEAT AND COOL APART: cellar door and casks on the cool brewhouse side, fire on the kitchen side. It also makes the two back rooms look different at a glance.

## 3. Reading of our mock (docs/art-sheets/kitchen-14dec, pictures only)
- Works already: hall wood vs kitchen pale tile is clear; the hatch with its red awning reads as a pass; the free bar with stools reads as a bar; the kitchen glows hotter than the hall.
- The two back rooms look like twins: both have the same brick hood and chimney, the same terracotta floor and the same orange light. At 360 px the brewhouse reads as "a second, smaller kitchen with a barrel in it".
- The brewhouse has one small barrel as its only brewing sign; the oven arch beside it says "bakery".
- The staff strip behind the bar has no mark of its own (same planks as the hall); the rails are thin posts.
- Nothing shows the route kitchen -> hatch -> hall or brewhouse -> taps.
- The hall fireplace (left wall) is good and far from the kitchen fire: keep that split, it gives the hall its own warm anchor.

## 4. What we already have (do not build twice)
- fx/flame3d.ts (flames), core/particles3d.ts, tavern/tavernFx3d.ts, tableCandles3d.ts, lanternGlass3d.ts; stove steam puffs exist (FIXLIST 2 Dec).
- Audio: audio/ambience3d.ts + ambienceBed (tavern rumble, hearth hum, murmur by guests), cues3d.ts (pour gurgle, clink, ka-ching, hearth crackle), soundZone3d.ts + ZoneHold (zone beds, built for the land: the pattern fits indoors).
- Floor style kitchen_tiles; kitchenZone(room); stationTimer.ts; serviceTags3d.ts.
- Budget: tavernBudget.test.ts, 120 calls / 90k triangles, about 1.4k triangles of room left. So: textures, vertex colour, light colour, reused sprites and sound are nearly free; new meshes must be counted, merged into the static batch and kept out of the shadow pass.

## 5. Ranked: 10 polish items for our tavern
Rank = how much it helps a phone player tell the three corners apart and see the flow, per unit of work and triangles. Tri numbers are estimates, to be measured with tavernBudget.test.ts.

1. THREE FLOORS (S, 0 tris). Hall keeps the wood. Kitchen keeps kitchen_tiles. Brewhouse gets a third floor: dark, cool cobble (new 64 x 64 texture, Endesga 32). The staff strip behind the bar gets a worn, darker plank variant or a long runner mat. Build: one texture + a per-zone floor pick in the room floor builder; no save (look only, like kitchen_tiles today).
2. ONE LIGHT PER ZONE (S, 0 tris). No new real lights (shader cost): tint the existing baked / vertex light per zone. Kitchen hot orange-red with flicker tied to the stove being lit; brewhouse cooler and dimmer with one lantern pool and a faint green-gold glow sprite at the vat; bar the brightest amber pool. Keep the approved indoor look: this is a tint per zone, not a new lighting model. Build: zone tint table in the lighting module + 2 glow sprites.
3. BREWHOUSE GETS ITS OWN FACE (M, about 400 tris). Remove the brick hood and oven arch from the brewhouse side. Add ONE big vat (8-sided, copper band, lid, a pipe to the wall) as the room's silhouette, casks stacked 2 + 1 on the wall by the cellar door, one grain sack. All static, merged, no shadow casters except the vat. This is the single biggest "these are two different rooms" fix.
4. THE PASS AS HERO (S-M, about 150 tris). The serving hatch becomes a lit shelf: a warm strip of light under the awning, finished plates standing on it (already baked models, carryModels3d), a small bell. When a batch is ready: bell ding + a short steam puff + the shelf light pulses once. Build: light strip quad, bell (about 40 tris), wire to the cook-ready event.
5. STATION STATES ON THE OBJECT (M, 0-100 tris). Stove: idle dark / cooking = flame3d + steam column + lid rattle (2-frame nudge) / ready = puff + ding. Barrel or vat: brewing = slow bubbles over the lid + a soft glow, ready = a foam cap and one drip. Tap: one drip every few seconds while loaded, none when empty (an empty tap reads empty). Reuse particles3d and flame3d; cap live particles (for example 24 in the whole tavern).
6. KITCHEN SIGNATURE PROPS (S, about 250 tris). A rail of 3 hanging pans and 2 herb bundles on the back wall (flat prisms, wall items so they cost no floor), a chopping block with a cleaver on the prep table, a wood pile by the stove. Pans sway 2 degrees when the player walks past (one shared rotation, no per-pan update).
7. BACK BAR (S-M, about 250 tris or 2 tris as a texture). Guests face it all evening. Cheapest: one textured wall panel behind the staff strip with bottles, mugs and a small keg painted on (2 tris), plus real tap handles and one hanging lamp over the register. If the budget allows later, swap the panel for a real shelf. KEUZE item 16 already asks for a back bar.
8. STAFF EDGE YOU CAN READ (S, about 120 tris). Replace the thin posts with a hip-high rail in the bar's wood and ONE swing gate per opening that swings as the player passes (rotate, ease back; sound: a soft creak). A mat change at each gate. Guests never cross (rule exists); now it also looks that way.
9. ZONE SOUND INDOORS (M, 0 tris). Reuse the soundZone + ZoneHold pattern with three indoor zones from the zone map: kitchen bed (low sizzle, pot burble, only while cooking; quiet embers when idle), brewhouse bed (slow bubble, drip, wood creak), hall bed as today (murmur, hearth). Crossfade 0.8 s as today. One-shots: bell at the pass, gate creak, cask thunk when a brew is collected, pan clank on batch start. Stay under the 12-voice limiter. Nobody has heard the current mix yet: the owner has to listen (KEUZE item 20).
10. THE WORN LANE (S, 0 tris). A lighter, scuffed strip in the floor texture from stove -> hatch and from vat -> gate -> taps (decal in the floor texture or vertex colour, not a mesh). It quietly draws the prep -> cook -> serve line and tells the builder which cells to keep free. Optional with it: in build mode the lane cells get the faint tint the kitchen zone uses today.

Triangle sum if all are built with real meshes: about 1.2k-1.3k of the 1.4k left. If that is too tight: items 1, 2, 9, 10 cost nothing; 7 as a texture; then 3 and 4 first, 6 and 8 after the room is trimmed.

Left out on purpose: staff NPCs who cook or carry (KEUZE: automats take the game away), candles that burn out (chore), a storeroom as a fourth room, a stirring minigame (KEUZE doubt list, owner picks), new rules of any kind. Everything above is look and sound only: no shared/ change, no SAVE bump.

## 6. Open
- Not checked on the web: TR's exact floor / wall choices per zone, its station animations, Habbo and Cubic Castles examples (all [memory]). A second pass with the wiki's Cooking / Brewing / Construction pages and a few tavern-tour screenshots would firm up section 1.
- All triangle numbers are estimates; measure after the mock (kitchenMock3d) becomes real geometry.
- Light tints and the sound mix need one owner look and listen on a phone.
