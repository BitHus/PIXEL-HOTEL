# PLAN: more play in fishing, mine, crypt, blocks; new kitchen / bar layout (owner 14 Dec)

Planner study, filed by the manager (condensed). Read from code, nothing run or seen. S = one session, M = two, L = three or more.
Every number is a proposal. Cheapest extra play: features already built but off (NEW_MOBS, DODGE_ENEMIES, BIG_CATCH, WATERING, QUALITY, GIANT, CARNIVAL, REALM_FOLK).

## Fishing
Today: tap water, wait 2-8 s, tap the dip, hold the reel; 10-15 s a catch, 75% common. No choices: the catch is rolled at the cast, the cast position means nothing, a miss costs nothing, fish.json place/weather/hour rules only run in realm water.
- F1 (S-M) Hot spots that move every 10 min (featured fish, shorter wait); shallow vs deep favour different families. New shared/src/fishSpots.ts, lakeLayout.ts, realm/pondFish.ts, lakesideApi.ts, game/lakePlay3d.ts, fishWater3d.ts.
- F2 (S) Perfect strike (first 200 ms: reel starts at 45), 3 catches without a miss halve the next wait. fishing.ts, config/lakeside.ts, ui/fishBar.ts.
- F3 (M) Families fight differently; line tension that can snap.
- F4 (S-M) Size stars per species + a wanted board at the park angler (decor or bait, no gems).
- F5 (S) Worms from breaking dirt / soil = bait.
- F6 (L) Bigger lake, second pier, reeds, deep hole, rowboat (likely SAVE).
- F7 (S) Big Catch on (server).

## Mine
Today: hold on rocks at a 400 ms beat until the hidden ladder shows; one verb, little danger, nothing to decide.
- M1 (S) Pick rhythm: a timed tap counts double (still one block). Changes ore per hour: CAVE_ORE_BAND owner OK.
- M2 (S-M) Inside the rock: geode, gas pocket, fossil, buried crate.
- M3 (M) Depth bands with own looks; deep rock drops marble, quartz, obsidian blocks.
- M4 (M) Cracked walls with a vault. M5 (S-M) Ore cart banks the bag every third depth. M6 (M) Cave creatures (mole, glow beetle, ore golem).

## Crypt
Today: 3 floors, 2-3 taps per enemy, only chests and exit can be used, one-attack boss, no run choices.
- C1 (S) Switch on the four built enemies (every stat still PROPOSAL; sim says more deaths without dodging).
- C2 (S-M) Shrine: pick 1 of 2 boons for the run (never gold or gems).
- C3 (S-M) Smash crates and urns. C4 (S-M) Traps with a warning. C5 (M) Rune gate: 3 keys for the stairs. C6 (M) Bone King phases. C7 (L) Below the King.

## Blocks and small things
64 blocks, only 4 do something (song, spring, bell, lantern).
1. Toy blocks (S each, no SAVE bump): door, switch for lanterns, campfire to sit at, bird feeder, kickable ball, sign (needs server chat filter).
2. Shapes (M each): slab, fence, window pane.
3. Small things: skip stones, feed the ducks, shake a tree, water a flower bed.
4. Switch on watering / quality / giant crops. 5. Cross-links: worms (F5), mine blocks (M3).

## Kitchen / bar (owner picks)
Today: hall 18 x 10 + one kitchen annex 7 x 6 (9 x 6, 11 x 6 at levels 2, 3) holding bar, taps, barrel, stove, hatch: about 35 cells, one a corridor.

Legend: `.` hall, `k` kitchen, `w` brewhouse, `=` bar, `R` register, `T` taps, `B` barrel, `S` stove, `P` prep, `H` hatch, `o` stool, `C/U/G/D` cellar / suite / garden / front door.

### Option 1: wide back room (S-M, low risk)
One 12 x 6 strip, brewing left, bar and taps in the mouth, cooking right. Still one room.
```
   kkkkkCCkkkkk
   kBB......kSS
   kk.......kPP
   kk.......kHH
   k..........k
   k==R=T====.k
.UU.....oo.....GG.
..................
```
Rules: annex size only. SAVE 56, floor only grows.

### Option 2: hall, kitchen, brewhouse (L, medium-high risk; planner's pick)
Kitchen is its own room right, brewhouse its own nook left (cellar door), the bar with taps stands free in the hall. Optional free tap wall (new pour rule).
```
          kkkkkGGk
wCCww     kSSkPPkk
wBBww     kkkkkkkk
wwwww     kkkkkkkk
wwwww     kkkkkkkk
wwwww     kHHkkkkk
.....UU###........
..................
.....=R=T==.......
.....oooooo.......
```
Rules: section 5 annex + kitchen zone become two back rooms. SAVE 56 moves items; safer: move the shape only, then a card 'Rearrange for me / Keep mine'. Triangles now 75k of 90k. Guide targets and first view change too.

### Option 3: one big hall, you zone it (L, high risk in rules)
Plain 18 x 16; kitchen = the floor you paint with kitchen tiles; every station loose incl. a tap wall. Items do not move; 'Master kitchen' skill needs a new effect.

For all: SAVE bump means server first. Recommended method for option 2: a box mock in the live scene (PLAN-TAVERN-LOOK-10DEC) before any migration.

## Build first
1. F1 + F2 (no SAVE, no server, behind a kill switch, numbers OWNER OPEN). After the fishing line fix.
2. C1 + C2 (owner numbers, one browser look).
3. M1 + M2.
Kitchen waits for the owner's pick.
