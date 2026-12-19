# OWNER OPEN, 19 Dec 2026 (one list, plain words)

Everything below comes from NEWS and NOTES of the 19 Dec batch (branch bundle/19dec, plus the two branches that are not in it). Nothing new is invented. "Advice" = the proposal already in the docs stays, unless I say different. All numbers are PROPOSALS: nothing is balanced for good until you say OK. None of these pays gems or gold, none needs a SAVE bump, except where it says so.

## 1. Eerst beslissen voor de release: tavern view A / B

The phone tavern first view. Two finished options; both are client framing only (no SAVE, no rule).

- Option A, side view (branch fix/tavern-view-19dec-b, T19-3): the whole room with both side walls, centred between top bar and hotbar. The tavern turns to a side view (fireplace wall at the back, long axis down the screen) at zoom 0.35. The avatar is about 80% of its old size (old view 0.44). The compass returns to it, your own turn is kept.
- Option B, front view (same branch, one constant away: TAVERN_TURN_YAWS [0] + ISO_ZOOM_MIN 0.3): door at the bottom centre, zoom 0.31. Whole room too, but the avatar is smaller.
- Earlier try (branch fix/tavern-view-19dec, T19-1 follow-up): close view, zoom about 0.46, bar + taps + register + barrel + door mat + avatar on screen; the stove side and the whole room are NOT in view (they would need 0.31 / 0.25: "the avatar a speck").
- Advice: A (whole room visible, avatar still readable). B only if A feels odd turned.
- Branch: fix/tavern-view-19dec-b (A, B). Not seen on a real phone.

## 2. Getallen om goed te keuren (in bundle/19dec)

All "PROPOSAL, OWNER OPEN" in NOTES. Advice for every row: approve as built (each has a test gate or a kill switch).

Drop chances
- M-G mine critters: a slime or bat in the mine drops ONE find with chance 0.3 (MINE_CRITTER_DROP_CHANCE). Slime: bone 3, crystal 1 (from depth 3). Bat: bone 2, crystal 2 (from depth 2). On a deep band depth the band block (marble, quartz, obsidian) joins. No gems. Kill switch MINE_CRITTERS_ENABLED. Branch feat/mine-19dec.
- BIG-LAND-4 wild finds (SAVE 65, 18 Dec): 90 finds at most, regrow 6 h (WILD_REGROW_MS), the mushroom ring gives a Fairy cap once a day with a chance (WILD_RING.chance in wildFinds.json). Branch: in the bundle.

Fittings and mine gear (costs and effects)
- M-C pick fittings, never a gem, gate +5% ore (measured +0.9%): Pry wedge (copper pick and up: 2 iron bar, 3 bone, 2 marble; crates and cracked walls need 2 fewer hits), Geode chisel (iron and up: 2 iron bar, 3 crystal, 2 quartz; a geode opens with 1 tap less), Beat grip (steel: 1 mithril bar, 2 crystal, 2 obsidian; the beat stays open 80 ms longer). Branch feat/depth-18dec-b (in the bundle).
- M-E mine gear, crafted at the Forge only, never in packs, gate +5% ore (measured +0.0%): Glowcap helm (copper bar 1, crystal 3, quartz 1; glint radius +1), Padded mine coat (iron bar 1, bone 5, marble 2; 1 less cave-in or gas hurt, never below 1), Surefoot boots (copper bar 2, bone 3, obsidian 2; the crack warning lasts 300 ms longer). Branches feat/mine-gear-19dec, feat/mine-19dec-b (words only).

Fishing
- F-C weekly weigh-in: marks bronze 40%, silver 70%, gold 90% of the fish's weight range. Prizes: 2 grilled perch, a fishing net, a mounted fish (week worth 92, gate under 100, never gems or gold). The fish is the same for everyone and changes every Monday. Branches feat/fish-19dec, feat/fish-19dec-b (talk lines only).
- F-E big escape: a fish at 70% or more of its range counts as "a big one" (FISH_BIG_ESCAPE_T 0.7); a PERFECT hook that still escaped gives the bait dish back. Branch feat/depth-18dec-b.

Crypt
- C-C elders (crypt floor 3 and deeper: one elder; double xp; its kind table always rolls): Moss Elder (slime hp x1.8, walks x1.5), Grave Elder (skeleton hp x1.6, rests x0.7 after a swing), Pale Elder (bat hp x1.6, never flutters), Tallow Elder (wickling hp x2, burst reach x1.25), Barrow Elder (ram hp x1.4, charge x1.3 = 291 px). All: +1 hit, same wind-up. Sim: deaths +5 points at most, value per run x1.003 (gate 1.15). Branches feat/crypt-depth-19dec, -b.
- Elder crypt (opt-in tier, opens after your first Bone King kill): elders on EVERY floor. No gate because it is harder on purpose; sim value x1.005 to x1.061. Branch feat/crypt-depth-19dec-c. Question for you: is "after the first Bone King" the right unlock?

Clothes
- MI-16: 9 pieces (chewing straw, dust goggles, moon mask, hobnail boots, steel sabatons, starstep boots, mason apron, herald sash, mason trowel). Values 20 / 60 / 200 by rank. Commons from the tailor at 60 gems; rares and ultra rares from clothes packs (odds unchanged). New set Master Builder. Names are also open. Branch feat/items-19dec.

Regulars and darts
- B5 / B8 regular touches: a regular notices a new rare block once per block type; a seated regular who has been served points out a waiting guest who called out, when 2 or more wait (REGULAR_HINT_MIN_WAITING 2) and the regular has 2 or more visits. Words only, no money. Branch feat/tavern-19dec-b.
- Darts weekly best and the booth "Your best" line: stored on the device only (prefs), no tokens change. Branch feat/fun-19dec.

Other "owner may change" texts: park talk lines (shared/data/townLines.json `park`, working text), weigh-in talk lines, the sound cues (seven synth cues, not heard yet). Branches feat/life-19dec, feat/sound-19dec.

## 3. Voor een tweede ronde met de server (nog niet in de bundle)

- SPLICE TREE S5 (branch feat/splice-19dec; SAVE 66 = old-client guard, so the SERVER DEPLOYS FIRST with tools/deploy.sh): 23 new blocks (20 rare works rimed / ember / gilded + 3 found agents). Numbers to approve: find chances rime 1.2% (wild rock open to the sky), live cinder 2% (rock beside lava), gilt 0.6% (deep vein y <= 2); they ride on the same terrain roll, so no other drop moves. Never multiply, in no pack. Ember and gilded are ultra rare = PRECIOUS (no pick-up, long press), and a room break of one rolls the LR1 gem line (10% x 6-10 gems). Supply is one found seed per splice, so tiny, but it is NOT in the gem sim: OWNER OPEN whether that gem line stays. Chequer is not built (its pairs are locked). Advice: ship with the chances as they are, keep the gem line, add it to the gem sim later.
- HOTEL SHOWCASES (branch feat/hotel-19dec; no SAVE, but the server sends 2 optional fields): visitors now see your Curio Shelf and Best-Catch Plaque (look only). Also fixes a bug: in someone else's room a showcase tap could open or change YOUR OWN shelf. Needs the server deploy to show anything (an old server just sends nothing); not tested with two real accounts online. Advice: ship with the server deploy; the bug fix is worth it alone.

## 4. Nog niet gezien op een echte telefoon

All checks so far were the dev server at 412x915 and 360x780, or only tests. Not seen or heard:
- Tavern view A / B (any real phone).
- Midwinter stall on the square: a Midwinter phone window is 46.3k triangles (cap 48k); zoomed all the way out it is 63.1k (the test does not cover that), so look at it.
- Water: the ledge fall of poured water; the water fade at night and under snow; the mug seen from the front (PK1).
- Forge panel with mine gear and fittings; mine and lake play for F-E, M-C, M-G.
- Clothes MI-16 in the wardrobe, tailor and pack panels (only the doll gallery was seen).
- Seven new sound cues: nothing heard yet.
- Park talk: a tap on a sitting stroller, long idle lines, reduced motion. Darts: a real week roll-over.
- Rug stack: furniture or an avatar on a pile of rugs still stands at floor height (legs sink up to about 0.2 unit); a rug edge hovers about 3 px.
- Regular lines (B5 / B8) on a real busy night.
- Elder crypt and elder names with real hands (the sim bot avoids fights).
- FIXLIST / NOTES say "not seen" for the rest of the 19 Dec batch too; the manager's tester pass covers the phone.

## 5. Added later on 19 Dec (all in bundle/19dec, no SAVE bump unless said)

Numbers and names to approve (advice for each: approve as built)
- Ranged elders (C-C D): Cinder Elder (Ash Bowman: hp x1.5, +1 arrow, rest 2200 -> 1540 ms) and Watcher Elder (Laser Sentinel: hp x1.4, +1 beam, beam and warning line 256 -> 320 px). They join floor 3's elder pick and the Elder crypt (tier value per run now about x1.07 to x1.12 in the sim, was x1.005 to x1.061). Advice: keep; the opt-in tier is harder on purpose.
- D24 player titles (14 names and thresholds in shared/data/titles.json, shown under the name on the player card). Derived only, no gems. They show for OTHER players only after the next server deploy. Advice: approve names; look at the thresholds once.
- Seam words (mine arrival line on today's seam floor, 'Tomorrow: an iron seam' on the result card), pier board at the park pier (one toast line), B4 table talk (two served regulars trade one opener and one reply, once per visit): words only. Advice: approve.

Choices with options
- DIGITS (the 6 reads as 8 at 14-15 px): only at device scale 1 to 1.5 (desktop at 100 / 125 %); real phones are fine. Options: (a) leave it, test on phone scale; (b) edit the font so the 6 has a 2-pixel notch (font asset change); (c) desktop-only digits at 100 % (smaller look, partial). Advice: (a) now, (b) if desktop players matter.
- Midwinter zoomed all the way out on a phone: 61.8k triangles against a 60k plain cap (guard test cap 62.5k; play zoom is fine, 43.9k). Options: a booth seller of 1.5k tris, or fewer garland bulbs. Advice: fewer bulbs, only if a real phone stutters at that zoom.
- Pouring water on open ground (should it run downhill like a spring?): today only a closed basin takes a pour. Advice: leave until the land is seen on a phone.
- FV10 scarecrow needs a SAVE bump. Advice: hold, bundle it with the next SAVE change.
- 45 old 2D-era e2e specs are skipped (kept, with a reason line). Advice: delete them; the 3D smoke and boot specs cover the start.

Thin margins and known gaps (no decision, just so you know)
- Plain castle square, zoomed out at 8:00: margin about 395 tris under 60k and 1 draw call under the cap. Any new square piece must pay for itself.
- Town park first view shows an empty band (min zoom 0.85 is why); not changed.
- Crypt: the first elder spawn shows a one-off shader-compile hitch (not reproduced in steady state).
- Land budget test counts terrain only; the full land (96k to 102.6k tris) needs a browser check (e2e/tools/perf-19dec.mjs).
