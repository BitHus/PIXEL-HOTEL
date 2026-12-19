# PERF 19 DEC: measure only (branch test/perf-19dec on bundle/19dec a0f1fd3f; no production code changed)

Coder, 19 Dec 2026. Method: `npm run build`, `vite preview` of client/dist (the build serves the 3D game as `/`), headless Chromium on this PC's GPU (ANGLE d3d11),
frames uncapped (no vsync), 360x780 at DPR 2 (phone) and 1280x800 at DPR 1 (PC). Tools: `e2e/tools/perf3d.mjs` (tavern, land, crypt, mine; for a build
use URL `/` instead of `/three.html`) and the new `e2e/tools/perf-19dec.mjs <port>` (square plain / ?season=midwinter, land with finds + poured water, crypt with elders).
Frame ms are GPU-machine numbers (counts matter, not feel); a real phone was NOT measured.

## 1. Budget tests (all green) and measured scenes

`npx vitest run`: 1054 files, 11903 tests green (2 min 20 s). The budget tests count geometry offline (main + shadow pass), the table counts `renderer.info` in the live game.

| scene (phone 360x780 @2 unless noted) | draw calls | triangles | programs | frame p50 / p95 ms | cap (test) | verdict |
|---|---|---|---|---|---|---|
| tavern idle (PC @1: 103 / 74.7k) | 98 | 73,450 | 31 | 1.8 / 3.1 | tavernBudget 120 calls, 90k tris | under |
| tavern walking | 97 | 73,450 | 32 | 2.6 / 3.6 | same | under |
| castle square, plain (at spawn) | 98 | 69,595 | 53 | 1.3 / 1.8 | squareTris whole 160 calls, phone window 63 calls / 45k room | under (test green; the live number includes the shadow pass and the whole view, not the test's window) |
| castle square ?season=midwinter | 97 | 69,593 | 53 | 1.2 / 2.2 | castleTris 60k / 90 (hall, winter variant tested) | under; NOTE equal to plain: the `season` word did not add visible geometry at spawn (the winter hall is covered by castleTris, not by this run) |
| land, bare (realm, in-world arrival) | 125 | 96,096 | 54 | 2.6 / 5.6 | no cap test for the realm | no cap |
| land + 24 placed finds | 126 | 96,640 | 54 | 3.1 / 3.7 | none | +1 call, +0.5k tris: finds are cheap |
| land + finds + 1 pour of poured water | 139 | 102,580 | 54 | 3.0 / 3.6 | none | +13 calls, +6k tris for the first poured water (watch when many pours exist; only 1 pour got through in this run). RE-MEASURED 19 Dec C at a FIXED view (e2e/tools/water-pour-perf-19dec.mjs, no walk to fill): one pour = +1 to +2 water calls (one per chunk the stream newly wets; the water is already ONE mesh per 16 x 16 chunk, one material) and about +77 quads (+150-300 tris); the rest of the +13 was the walk to the lake (another view) and the BUCKET IN HAND (4 parts + 4 shadow calls = 8, now 5: only its body casts a shadow, people/held3d.ts BODY_SHADOW_ONLY) |
| crypt floor + elder skeleton + elder slime beside plain foes | 108 | 12,806 | 70 | 8.4 / 17.8 | none (crypt budget = cryptMood tests) | triangles tiny; p95 17.8 ms is higher than the crypt in perf3d (3-4 ms): the elder embers / 4 enemies at once, not isolated, worth a second look on a phone |
| crypt phone / PC walk (perf3d) | 53-60 / 81-138 | 9.0k-9.8k / 11k-16.8k | 65-71 | 3.2-3.5 / 2.1-2.3 | none | fine (2 Dec: 28 / 76 calls, 6.6k / 10.5k tris: calls doubled, still small) |
| mine phone / PC (perf3d) | 31-33 | 3.8k-4.6k | 49 | 2.8-2.9 / 1.8 | none | fine |

Test caps (source): tavernBudget CALLS_MAX 120 / TRIS_MAX 90,000; lobbyBudget TRIS_MAX 90,000, CALLS_GUARD 105 (max 120); carnivalTris 25,000 / 30;
castleTris CASTLE_TRIS_MAX 60,000 / CASTLE_DRAW_CALL_MAX 90; squareTris CALLS_CAP 160, PHONE_CALLS_CAP 63, SQ3_PHONE_ROOM 45,000. Nothing is over a cap.

Against docs/PERF-2DEC.md (2 Dec, HEAD dbaa8b8): tavern 219 calls / 180k tris then -> 98 / 73k now (the tavern is no longer the worst place); realm 19 / 9.7k -> 125 / 96k
(the land is now the heaviest place by triangles: 96-103k and 125-139 draw calls vs the tavern 73k / 98; no cap test exists for it); crypt and mine grew in calls but stay small.
No scene took more than 3.5 ms at p50 on this GPU (SwiftShader / phone not run).

## 2. Production bundle (`npm run build`, JS only)

| build | JS files | JS raw | JS gzip | assets folder | biggest chunks (raw / gzip kB) |
|---|---|---|---|---|---|
| live ee017cc4 (17 Dec, rebuilt here) | 24 | 5,731 kB | 1,862 kB | 9.7 MB | three 2127/766, pageQuery 1215/378, main 682/211, realmFx 559/156, highlight 445/142 |
| this bundle a0f1fd3f | 24 | 6,142 kB | 1,987 kB | 10.7 MB | three 2309/826, pageQuery 1341/411, main 704/216, realmFx 595/167, highlight 484/154 |
| change | 0 | +411 kB (+7.2%) | +125 kB (+6.7%) | +1.0 MB | three +182/+60 (the biggest grower), pageQuery +126/+33, realmFx +36/+11, highlight +39/+12, main +22/+5 |

Notes: first load as perf3d counts it (decoded JS fetched by the page) is 4,998-5,006 kB, up from 2,601 kB on 2 Dec (not the same measure as the table: lazy chunks included).
Audio: synthesised in code, no audio files in dist (only 1 .glb, 43 kB); the audio / model code sits in the three chunk. The `three` chunk growing 182 kB raw is the models and stage code, not Three.js itself.
Vite warns that chunks over 500 kB exist (three, pageQuery, main, realmFx, highlight): not new.

## 3. Land atlas

`ATLAS_PAIRS` 2, `ATLAS_ROWS` 64 (realmMeshCore.ts, the splice S2 rule): the atlas is 256 x 4096 px (about 4 MB as RGBA on the GPU) and is already at the 4096 px height limit
that the code keeps for phones; it grows by adding PAIRS (width), so the splice S5 branch does not hit the height limit but each doubling of pairs doubles the texture to 8 / 16 MB.
Textures in the scene: 11-12, geometries 173 (land).

## 4. e2e smoke

`npm run e2e` starts a build + preview and does run offline here, but the specs are mostly 2D-era (e.g. smoke.spec.ts of 16 Nov waits for the 2D text "New game"; the build now serves the 3D game
as `/`): `smoke` and `boot` fail in this tree for that reason (2 of 2 failed, the title never shows "New game"). The full suite (53 specs) was started and did not finish in 10 minutes (several 2D-era
specs ran 5-10 min each before failing), so no e2e result is a regression signal; the 3D checks that count are the e2e/tools scripts used above (0 page errors in all 6 scenes of perf-19dec.mjs and all 16 perf3d runs).

## Not measured

A real phone (S24) or SwiftShader (CPU) frame times; the tavern at night / full guests with the pour tray in the live game (only the budget test covers the busiest tavern);
midwinter square with the winter dressing actually visible (see note); many pours of water; the mine with an elder; the realm on a phone-size tier (quality Medium / Low).
