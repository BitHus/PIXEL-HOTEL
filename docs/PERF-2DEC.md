# PERF 2 DEC: 3D measurement + phone quality tier (ROADMAP 2.9, 4.6, 4.7, 4.8)

Coder, 2 Dec 2026. Client only; no SAVE, GameAPI or rule change.

## How it was measured (repeatable)

- Script: `e2e/tools/perf3d.mjs <port> [none|auto|high|medium|low] [gpu|swiftshader] [places]`.
  Places: tavern, realm (`?world=one`, through the back door), crypt, mine. Views: 360x780 at DPR 2 (phone) and 1280x800 at DPR 1 (PC).
  10 s idle + 10 s walking (WASD held, a square), frames UNCAPPED (`--disable-gpu-vsync --disable-frame-rate-limit`), so a frame time is the real cost.
  Records: draw calls, triangles, programs, geometries, textures, lights (point / shadow-casting), JS heap, JS kB loaded, frame p50 / p95 / p99,
  `renderer.render()` CPU p50 / p95, the share of frames that redrew the sun shadow, and (JSON lines) the top triangle groups.
- Run it against a BUILD, never the dev server: other workers save files all the time and Vite reloads the page mid-run.
  This run: `git archive HEAD` (dbaa8b8) into a scratch folder, `vite build` with an alias to that folder's shared/, `vite preview` on a free port;
  "after" = the same tree plus this batch's files.
- GPU = this PC's desktop GPU through ANGLE: every place costs 1-3 ms, so it shows counts, not phone feel.
  SwiftShader = software rendering on the CPU: it scales with pixels x lights x shadow work, so it is the best stand-in for a weak phone GPU we have here.
  SwiftShader numbers move +-25% with machine load (other workers were running tests); compare rows of the same round.
- Not measured: a real Samsung S24 (the owner's phone). Settings > Debug stats + Copy gives the same counters there.

## Before (HEAD dbaa8b8, the game as it is live)

GPU:

| place | view | phase | px ratio | draw calls | triangles | programs | lights (point / shadow) | heap MB | frame p50 / p95 ms |
|---|---|---|---|---|---|---|---|---|---|
| tavern | phone @2 | idle | 2.00 | 219 | 180712 | 15 | 11 (10 / 1) | 47 | 2.3 / 14.4 |
| tavern | phone @2 | walk | 2.00 | 215 | 180408 | 15 | 11 (10 / 1) | 39 | 2.3 / 15.5 |
| tavern | pc @1 | idle | 1.00 | 260 | 183848 | 15 | 11 (10 / 1) | 60 | 2.6 / 13.4 |
| realm | phone @2 | idle | 2.00 | 19 | 9672 | 24 | 2 (1 / 1) | 45 | 0.4 / 0.9 |
| crypt | phone @2 | walk | 2.00 | 28 | 6642 | 27 | 7 (6 / 0) | 36 | 4.1 / 7.8 |
| crypt | pc @1 | walk | 1.00 | 76 | 10510 | 28 | 7 (6 / 0) | 38 | 1.3 / 3.4 |
| mine | phone @2 | idle | 2.00 | 17 | 3406 | 24 | 5 (5 / 0) | 35 | 1.5 / 2.5 |
| mine | pc @1 | walk | 1.00 | 31 | 5498 | 28 | 5 (5 / 0) | 45 | 1.2 / 2.9 |

SwiftShader (frame p50 / p95 ms): tavern phone 250 / 287 (idle), 261 / 344 (walk); tavern PC 224 / 238; realm phone 44 / 47;
crypt phone 43 / 51; crypt PC walk 89 / 109; mine phone 38 / 52; mine PC 22 / 26.

First load (three.html, the build): 2,601 kB JS decoded = 2.66 MB raw / 801 kB gzip in 14 files; PixiJS chunks (2D renderer, unused by the 3D page)
are about 85 kB gzip of that; the biggest chunks are realmFx 731 kB, spliceDialog 587 kB, src 550 kB, three 519 kB (raw).

## Worst offenders

1. THE TAVERN is 5-10x every other place: 200-280 draw calls, ~180k triangles, 10 point lights at once (3 ceiling lamps, the hearth fire,
   a candle, 4 lit-block lights at intensity 0 and the night glow at intensity 0: a light at intensity 0 still costs every lit pixel).
   SwiftShader: 250 ms a frame vs 40 ms in the crypt.
2. THE SUN SHADOW PASS in the tavern: 114 of 153 visible meshes cast shadows; the shadow pass is about half of all draw calls and ~80k of the
   180k triangles (visible meshes are ~99k triangles). Merged static BufferGeometry: 88k triangles in 68 meshes (58 cast).
3. PIXELS: a DPR 2-3 phone renders 4-9x the pixels of DPR 1; SwiftShader tavern phone DPR 2 -> 1.5 alone is about -45%.
4. FIRST LOAD: 800 kB gzip JS before the title, PixiJS included.
5. Crypt / mine / realm are fine (17-76 draw calls, under 11k triangles).

## What was built (after)

- `client/src/three/core/quality3d.ts` (pure, tests): tiers High / Medium / Low, `tierFromHints` (PC High, phone or tablet Medium,
  <= 3 GB or <= 4 cores phone / <= 2 GB or <= 2 cores anything Low), `tierAfterProbe` (median of 90 frames after 40: > 25 ms one down, > 45 ms Low,
  never up), `shadowRedrawNow`, row labels.
  - High = the approved look unchanged: pixel ratio up to 2, 2048 PCF sun shadow, every light, antialias.
  - Medium = pixel ratio 1.5, 1024 shadow, 6 pooled lights, sun shadow at most 30 Hz (only with the shadow flag on).
  - Low = pixel ratio 1, no sun shadow, 4 pooled lights, no antialias (antialias changes after a reload).
- `core/qualityStage3d.ts`: device pref `ph3d:quality` (never in the save), URL `?quality=` wins (tests), hints from navigator, the probe.
- `core/lightPool3d.ts` (tests): on Medium / Low every non-shadow PointLight of the ROOM scene is hidden for good and N pool lights copy
  position, colour, range and intensity of the N that matter most to the middle of the view (intensity x nearness, 25% keep bonus,
  0.25 s fade on a swap). The light count never changes (no shader recompiles); lights at intensity 0 cost nothing.
- `core/shadowDirty3d.ts` (tests): a signature of every visible caster (matrices, geometry + versions, instance matrices, skinned bones,
  shadow lights); the room's sun shadow redraws only when it changed.
- `core/stage.ts`: createStage makes the control (`stage.quality`), antialias from the tier, pixel ratio cap, sun shadow size / on,
  `scene.onBeforeRender` = probe + shadow gate + pool, `onAfterRender` gives the other scenes their automatic shadows back; `stage.shadowStats`.
- Settings > Effects: `Quality: Auto (High) / High / Medium / Low` (game/settingsRows3d.ts).

FLAGS, DEFAULT OFF (quality3d.ts), because Medium / Low were not judged on screen by the owner:
- `QUALITY_AUTO_ENABLED = false`: Auto = High on every device, no probe (28 Dec: on a touch screen its shadow map is drawn every second frame, settingsFor). The game looks exactly as before unless the player picks Medium or Low.
- `SHADOW_ON_CHANGE_ENABLED = false`: the sun shadow redraws every frame as before.
Turn both on after the owner has looked at Medium on the S24.

## After: tavern A/B (same round, back to back, SwiftShader, frame p50 ms; GPU counts in brackets)

| tier | phone 360x780 @2 idle | phone walk | PC 1280x800 idle | PC walk | draw calls phone | lights |
|---|---|---|---|---|---|---|
| before (round 2) | 309 | 259 | 221 | 224 | 216 | 10 point + sun shadow |
| High (round 2) | 319 | 302 | 208 | 211 | 206 | 10 point + sun shadow (same) |
| Medium (round 2) | 118 (-62%) | 107 (-59%) | 215 | 220 | 98 / 206 alternating (shadow 30 Hz) | 6 pooled + sun shadow |
| Low (round 2) | 30 (-90%) | 29 (-89%) | 73 (-67%) | 72 (-68%) | 95 | 4 pooled, no shadow |

Round 1 said the same (before 250 / 292, High 329 / 326, Medium 148 / 126, Low 45 / 46 on the phone view). High = before within the noise.
Medium on the PC view (DPR 1) gains little: there the pixels are the same and the cost is the remaining 6 lights + the shadow.
Other places at Medium (SwiftShader, pixel ratio 1.5 only): realm phone 60 -> 26 ms, crypt phone 64 -> 23 ms, mine phone 37 -> 17 ms
(High vs Medium in the same session).

Shadow on change (flag on, measured before it was flagged off): in the tavern 100% of frames still redraw on High, because the idle
avatar (and guests) breathe every frame and the candle flame cones cast shadows and flicker. It saves frames only where nothing with a shadow
moves. So the real win needs the split below.

## Not done / open

- A real S24 run (Debug stats on the phone), and the owner's eye on Medium vs High (shots were not taken: the session was wrapped up first).
- The realm has its own sun shadow (realm3d.ts, another worker): it does not read the tier yet. HOOK: read `activeQuality()?.settings`
  (core/qualityStage3d.ts) for `shadows` / `shadowMapSize`, and `onChange` for a live switch.
- Light presets (4.6 first half) not done. Particles are not part of the tier (Effects already defaults to Light on a phone).
- First load (4.8) only measured.

## G2-1 GEN 2 CHUNK CULLING (coder, 3 Dec)

One view test a frame (client/src/three/realm/realmCull.ts RealmView: frustum + fog distance HAZE.far + the sun-shadow sweep for casters)
hides terrain chunk meshes, water chunk meshes, island pieces, trees, plants and drops that cannot show. Hidden objects skip the sun
shadow pass too. Measured with `e2e/_g2cull.mjs <port> [W H DPR]` (SAVE= / LOAD= one game for the same seed; 12 camera spins per spot;
builds served by vite preview, before = the tree without this batch, after = with it; GPU counts, ANGLE). Budget 120 calls / 90k tris.

| seed | view | spot | before worst calls / tris | after worst calls / tris | after mean tris |
|---|---|---|---|---|---|
| A | phone 412x915 @2 | door, default zoom | 70 / 83,358 | 61 / 57,806 | 47,020 |
| A | phone | door, wide zoom (0.35) | 80 / 93,532 | 70 / 68,312 | 61,534 |
| A | phone | densest grove, default | 36 / 66,694 | 32 / 42,994 | 36,646 |
| A | phone | densest grove, wide | 59 / 91,086 | 54 / 64,712 | 55,795 |
| B | phone | door, default | 69 / 75,766 | 60 / 59,546 | 45,186 |
| B | phone | door, wide | 78 / 94,190 | 69 / 69,816 | 58,020 |
| B | phone | grove, default | 42 / 64,028 | 38 / 39,190 | 33,146 |
| B | phone | grove, wide | 68 / 90,130 | 59 / 67,006 | 51,205 |
| A | PC 1280x800 @1 | door, default | 71 / 91,254 | 63 / 70,688 | 55,198 |
| A | PC | door, wide | 119 / 129,258 | 109 / 123,886 | 121,458 |
| A | PC | grove, default | 41 / 82,410 | 41 / 55,710 | 47,969 |
| A | PC | grove, wide | 91 / 116,936 | 84 / 96,872 | 83,491 |

Phone: every spot now under 70k (was up to 94k, two spots over budget). PC at the widest zoom still shows nearly the whole island
(little to cull: OPEN, OW3 streaming / LOD). LOOK: `e2e/_g2cullshot.mjs` (reduced motion, ?cull=off vs on, 4 spots x 3 yaws,
pixelmatch 0.05): off/on differs by the same pixels as two off runs (13-218 px, the noise floor), so nothing visible changed.
`?cull=off` turns the test off (A/B); `?stats` shows chunk / water meshes shown and the boxes culled.

## Next 3 perf slices (proposal)

1. STATIC / DYNAMIC SHADOW SPLIT (4.7 for real): bake the static casters (walls, furniture, island) into the sun shadow map only on a build
   change; figures and other movers get a small second map or soft blob shadows. Candle flame cones should not cast shadows at all (kit.ts flame:
   castShadow = false). Expected: tavern draw calls ~-45% on every tier, no look change on High.
2. TAVERN GEOMETRY DIET: the 88k-triangle merged static group (island tufts, balls, 40-segment cylinders, per-brick hearth boxes) -> fewer
   segments, instanced tufts, one brick texture; target under 60k visible triangles. Remove intensity-0 lights from the scene (blocks3d lamp pool,
   night glow) on High too, or let the pool run with N = 10 on High.
3. SMALLER FIRST LOAD (4.8): keep PixiJS out of three.html (find the import chain into ui/ that pulls it), dynamic-import the realm fx, splice
   dialog and charMaker after the title; target under 500 kB gzip before Play.
