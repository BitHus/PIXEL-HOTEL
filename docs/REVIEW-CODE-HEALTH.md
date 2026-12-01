# REVIEW: code health, phone performance, tests (tech lead, 1 Dec 2026; saved by the cloud manager)
Read-only review of ccr-d08412c1-dixcpo at 36f36c3, building on docs/RESEARCH-CODE-PERF.md and PLAN-BUILD-ORDER. MEASURED = measured, CODE = read in source, GUESSED = estimate. No test run, browser or phone numbers.

## 0. Perf items since this morning
- Done: 1.1 SAFE LOAD (api/safeLoad.ts, LocalGameAPI.confirmStarted, three/core/bootError.ts card, start().catch), 1.2 STORAGE CARE.
- Open: 1.3 export in the 3D menu; 1.4 webglcontextlost; 1.5 figure cache (people/blocky/figure.ts:62-79 caches every look forever, no skeleton.dispose); 1.6 no dispose() in mineMap3d, blocks3d, world, roomDrops3d, guests3d, farmScene; 1.7 no renderer.info overlay in rooms; 1.8 boot.ts:28 still awaits loadBody (and body3d.ts:133 loads at import); 2.9-2.11, 4.6-4.9.
- Bundle grew (MEASURED, three page): 2,396 kB min / 706 kB gzip JS (was 2,363 / 697); CSS 230 kB (44 gzip); spliceDialog chunk (PixiJS) 572 kB; heightReads (three) 683 kB.

## 1. Architecture vs the rules
- Shared purity: CLEAN (no Date.now / Math.random / DOM / three / Pixi in shared/src outside tests). Minor: test helpers tavernTest.ts, xpTest.ts, testState.ts, dungeon/testRun.ts sit among rule files: rename to *.fixture.ts.
- GameAPI boundary, 3 violations:
  1. The client sets a gem payout: guide V2 state lives in device storage (progress3d.ts:371-376 GUIDE_V2_KEY); the client computes gems and calls api.grantGuide(gems, seeds) (progress3d.ts:395, 412-414; api.ts:408; progressApi.ts:107) which accepts any amount. Harmless offline, a cheat hole with RemoteGameAPI, and cloud saves lose guide progress. Fix: GuideV2State into GameState (migration) + api.guideEvent(name) where the rule decides the gems.
  2. Rule inference in the client: guide v1/v2 derive events by diffing polled state (progress3d.ts:270-297 rise(), :436-466 pollV2): move to API events like api.onTavern.
  3. 3D uses the concrete LocalGameAPI: main.ts calls startClock (:96), pickupFilter (:97, :157), onSaveTrouble (:444), confirmStarted (:600), halt (:644); charMaker/avatar3d.ts:11 typed LocalGameAPI. Fix: a GameSession interface in shared/src/api.ts.
- Rule drift: three/main.ts is 646 lines (input routing :503-589, frame loop :595-639, first view :119-145), 23 commits since 29 Nov. CLAUDE.md is 335 lines (limit 250) and its STACK / FILE MAP still describe the 2D Pixi game.

## 2. Phone performance risks (ranked)
1. Fragment cost: DPR 2 + MSAA + a 2048 shadow re-rendered every frame + 8+ point lights (stage.ts:23,24,37,49; lights stage.ts:98 x3, world.ts:190, blocks3d.ts:94, kit.ts:98 per lit item, night3d.ts:66). GUESSED biggest fps cost; light count changes recompile shaders. Fix: 1.7 measure, then 2.9 (DPR 1.5, 1024 shadow, Low setting), 4.6 light pool, 4.7 shadows on change.
2. Memory growth: figure cache + undisposed meshes (study: up to 44 MB per idle hour). Fix: 1.5 LRU ~32 looks + skeleton.dispose; 1.6.
3. Synchronous full-state save on every tavern event (localGameAPI.ts:494-497 commit, from update() :453 every 100 ms tick with an event): 1526 writes per idle hour (study), GUESSED 10-15 ms each on a phone. Fix: 2.10 dirty flag + 500 ms coalesce + flush on visibilitychange/pagehide.
4. Bundle / first load: PixiJS ~495 kB enters through render/drawIcon.ts, spriteStore.ts, styleArt.ts, bareStyles.ts; mine, crypt, charMaker, title, lake imported statically (main.ts:26-61); voxel.html is a production input (vite.config.ts:38); body.glb + GLTFLoader awaited (boot.ts:28). Fix: 1.8, 4.8, 4.9.
5. Timers + extra rAF loops: shop clock 100 ms; setInterval 250 / 400 / 5000 ms (progress3d.ts:315, 469, 505), 1 s (tavernLife3d.ts:133); two permanent rAF loops in progress3d (:331, :475) with getBoundingClientRect/querySelectorAll; 3-4 structuredClones every 250/400 ms while a guide runs. Fix: 2.11 one frame loop, events.
6. Per-frame allocations: main.ts:626, :173, cameraRig.ts:135 (clone per toScreen), tavernLife3d.ts:326, pose3d.ts:129; 136 new Vector2/3 sites. Fix: scratch objects, toScreen(p, out).
7. Room scene kept alive during runs (main.ts:605-611). Measure renderer.info.memory in the mine after 1.7.

## 3. Tech debt
NOW: split three/main.ts (core/inputRouter3d.ts, core/frameLoop3d.ts, core/firstView3d.ts; fold 4 copies of "night glass + world.night" and 2 of backTo; target < 300 lines; it is the merge hotspot); retire guide v1 once v2 is default (halves the timers); extract three/runs/runShell3d.ts + runs/mobBase3d.ts from the mine/crypt twins (231 identical lines in mine3d/crypt3d, 147 in the mob files) BEFORE cave floors add a third copy.
LATER (after the 3D sign-off): delete the 2D client (~18.5k lines + team-2d page + 351 kB main-*.js) after moving what 3D imports into client/src/common/ (api/, audio/, fx/ease.ts, lakeside/lakeFeel.ts, dungeon/fog.ts, input/holdControl.ts, game/pourControl.ts, game/spliceDialog.ts, canvas icon part of render/); 2D-only rule modules (guideTrail, smooth, hints, punchMode, guideSpot, most of view.ts); ~11k lines of shared CSS; duplicated hashes and clamp -> shared/src/mathUtil.ts with golden tests first (hashes must stay bit-identical).

## 4. The flaky tests: cause + deterministic fix
1. shared/src/dungeon/layout.test.ts:259-271 "generation is fast" (and nav.test.ts:129-131): wall-clock asserts under parallel load. Fix: move to *.bench.ts (vitest bench, outside npm test); in the unit test assert a WORK budget (max placement retries <= N, zero legacy fallbacks over 300 seeds).
2. shared/src/dungeon/food.test.ts:102-115 glowcap ~5%: seeded, but the spore draw (step.ts:664) shares the rng stream with loot, so any earlier rng() call reshuffles it; also slow (2000 step() runs). Fix: own derived stream hash(run.seed, chest.id) (drops.ts pattern) pinned by a golden count; a stub-rng threshold test (0.049 yes, 0.051 no); one 500-draw statistical check on the pure roll.
3. client/src/api/safeLoad.test.ts:98-121 fuzz: unseeded fast-check (300 new cases each run) and slow full opens near the 30 s timeout. Fix: { seed: 20261201, numRuns: 60 } with FUZZ_RUNS override; a deterministic table test (each depth 1-2 key x 5 junk values); explicit timeouts; fuzz in a separate vitest project 'slow' with maxWorkers 2. Seed also saveRepair.test.ts:76-97, stackedBlocks.test.ts:39, drops.test.ts:37,99, guideTrail.test.ts:80, navHeights.test.ts:110, voxel/controls.test.ts.

## 5. Twelve slices (P = parallel-safe with feature work)
1. Deterministic tests (section 4) S, P (step.ts one line).
2. 1.8 do not wait for body.glb with BLOCKY_CHARACTERS (boot.ts, body3d.ts) S, P.
3. 1.7 measure overlay behind Debug (new core/debugStats3d.ts) S, P.
4. 1.5 bounded figure cache, LRU 32 + ref-count + skeleton.dispose (figure.ts, character.ts:73, guests3d.ts) S-M, P.
5. 2.10 coalesce saves (localGameAPI.ts:487-497) S, P with 3D work.
6. 1.4 + 1.3 context lost/restored card, WebGL-missing card, Export / Import in Menu > Settings (stage.ts, bootError.ts, gameMenu3d.ts, new core/saveFile3d.ts) S, P.
7. 1.6 dispose/pool the rest, check renderer.info.memory over 20 room swaps (after 4) S, P.
8. 2.11 one frame loop + no per-frame garbage (progress3d, main, cameraRig, tavernLife3d, pose3d) S-M, NOT parallel.
9. Split three/main.ts < 300 lines, right after 8, with a merge freeze M, NOT parallel.
10. 2.9 phone quality tier after 3's numbers (owner Q39) S, P.
11. 4.8 + 4.9 smaller first load (Pixi split, dynamic imports, preloadError, outDir, drop voxel.html from production) M, partly (after 9).
12. GameSession interface + guide V2 into GameState (api.guideEvent pays through the rule; SAVE bump) M, NOT parallel with shared/ save work.
Order: 1, 2, 3, 6 now in parallel; then 4, 5, 7; then 8 followed by 9; then 10 with S24 numbers; 11 and 12 next week. Lights/shadows (4.6, 4.7) after 3 and 10.
</content>
</invoke>
