# RESEARCH: 3D phone performance, loading, code health (1 Dec 2026)

Read-only audit. Code state: the working tree about 06:00-06:15 on 1 Dec (K1 slices 5+6, SAVE 50, committed as fb39033 during the audit). A coder was editing, so line numbers may drift. No browser was opened.

How to read: **MEASURED** = I ran it (vite build into a temp folder, Node/tsx scripts on shared/ and client code). **CODE** = read in the source (installed three is 0.187.0). **GUESSED** = estimate, not verified. Paths are under `client/src/` unless they say otherwise. No fps, draw-call or phone number was measured here.

## 1. Loading and bundle

MEASURED (`vite build`, Vite 8.3.8):

| three.html first load | minified | gzip |
|---|---|---|
| Static JS (all modulepreloaded) | 2,363 kB | about 697 kB |
| CSS | 225 kB | about 43 kB |
| then `body.glb` + GLTFLoader | 43 + 46 kB | GLTFLoader 13 kB |

- Source-map attribution: three about 468 kB, **PixiJS with its small dependencies about 495 kB**, client/three about 410 kB, shared/src about 262 kB (JSON data is inlined on top of that), client/ui about 133 kB. render/ is 60 kB and the sprite URL table 49 kB.
- mine, crypt, mobs, outdoors, charMaker, title, lake play and catch show are about 139 kB minified, all static imports (`three/main.ts:25-62`).
- Chunk names mislead: the entry is `three-*.js`, the three library sits in `heightReads-*.js`, and PixiJS is partly in `spliceDialog-*.js` (567 kB). Three chunks are over 500 kB.
- dist holds 785 sprite/icon PNGs (786 kB). The manifest lists them for three.html because their URLs are bundled; they are not all fetched.

CODE:
- PixiJS enters the 3D game through `render/drawIcon.ts:7`, `render/spriteStore.ts:8`, `render/styleArt.ts:5` and `render/bareStyles.ts:4` (used for item icons and paint swatches).
- **Behaviour bug:** only `game/core.ts:61,83` (2D) calls `loadSprites()`. The 3D game never does, so `spriteUrl` always returns null there: PNGs in `assets/sprites/` (including `sprites/icons/`, which had uncommitted edits during the audit) never show in 3D item slots, which fall back to code art. `assets/ui/icons/` is a separate path (`ui/pixelIcons.ts:10`) and does work. Confirm by eye.
- `body.glb` is loaded and awaited before the first frame (`three/core/boot.ts:26`, `three/people/body3d.ts:124,133`) although `BLOCKY_CHARACTERS = true` and the blocky figure does not use it. The old figure code itself is almost fully tree-shaken (about 2 kB, MEASURED).
- 2D CSS ships in 3D: `ui.css` (4056 lines) and `skin.css` (3377) are shared. `ui/layout.ts:12` pulls in the 2D `title.css`.
- `client/vite.config.ts:11-18`: the `three-is-home` plugin always renames files in `client/dist`, whatever `--outDir` is. A temp build runs it against the real dist (harmless here: dist was already renamed, so it did nothing). `__dirname` also triggers a Vite 8 warning.

## 2. Runtime performance

### Draw calls, merging, instancing
- Good (CODE): static world and items merge per material (`three/room/mergeStatic.ts`, `roomView.ts:141`), furniture templates are cached and baked, blocks, mine, crypt and trees are instanced, each avatar is one skinned mesh, living tables are pooled.
- Earlier figures from the docs, NOT re-measured: tavern 2345 -> 216 calls (ROADMAP B), 31-55 in a tester run, mine about 30, crypt up to about 92 before material sharing (FIXLIST.md:6, 34). The budget is under about 150 calls and about 4 real lights (`docs/PLAN-3D-BUILD.md:172`).

### Lights and shadows (CODE)
- A new tavern already has **8 point lights before any lit furniture**: 3 lamps (`three/core/stage.ts:98`), the hearth (`world.ts:190`), and 4 block lights that exist even at intensity 0 (`blocks/blocks3d.ts:83`). Every lit furniture flame adds one more with no cap (`kit.ts:98`; many models pass light > 0). This breaks the 4-light budget.
- The point-light count is part of three's shader program key (`three.module.js:7429,7567`), and invisible subtrees are skipped (`:17698`). So the count changes, and shader variants can compile, when a lit item is placed, when back-wall items hide on a PC camera turn (`room/roomView.ts:126`), and when the night glow toggles `visible` (`tavern/night3d.ts:127,132`). GUESSED: a visible hitch on phones the first time each count appears.
- One 2048 x 2048 sun shadow, re-rendered every frame with all casters (`core/stage.ts:23-37`; no `shadowMap.autoUpdate` setting). People also have a contact shadow.
- DPR is `min(devicePixelRatio, 2)` with MSAA on (`stage.ts:23,49`). There is no quality tier, no "lighting off" level and no frame cap. The "Pixel look" toggle (1/3 DPR) is the only cheap mode.
- `compileAsync` is not used.

### Leaks and disposal
MEASURED (Node, 1 simulated tavern hour, open, nobody serving): **160 guests gave 160 unique figure geometries**, average 1538 triangles and 277 kB of attributes, **44.3 MB in total**. `blockyFigureOf` caches every look forever (`people/blocky/figure.ts:62-77`, "never dispose them"), and `guestLook(id)` varies by guest id. Served or busy play will differ. GUESSED: browsers upload all of it once each guest is drawn, so a long phone session can lose the tab or the context.

CODE (removed from the scene but never disposed; three's manual says removal frees nothing):
- Skeletons: `character.ts:73` (setLook) and `tavern/guests3d.ts:75` never call `skeleton.dispose()`, so the bone texture is not freed explicitly.
- Guest want markers build a new ball, item geometries and a material each time (`guests3d.ts:76,112-117`, `room/itemModel.ts:6-9`). The tray does the same (`people/ownAvatar.ts:93`).
- Kill poofs: new geometry and material per kill (`crypt/cryptMobs3d.ts:96,283`, `mine/mineMobs3d.ts:146,298`).
- Room drops: `dropModel` per drop, only `group.remove` (`game/roomDrops3d.ts:66,114,144`).
- InstancedMesh without `.dispose()`: `mine/mineMap3d.ts:187` (each depth), `blocks/blocks3d.ts:149` (on growth), the trees and fireflies in `world.ts:74,236` (`disposeGeometry`, `roomView.ts:21`, frees geometry only). GUESSED for the mine: up to about 0.2 MB of instance buffers per floor.
- Farm: a new grass CanvasTexture and material per build (`outdoors/farmScene.ts:94`). `disposeGeometry` frees neither. World glass and smoke materials are also new per build.
- Done well: kit flames are pruned (`dropFlames`), merged batches and glow copies are disposed, mobs have `dispose()`, and the preview, thumbnail and title renderers are disposed.

### Per frame and timers (CODE)
- Besides `setAnimationLoop` (`main.ts:578`) there are two more permanent rAF loops (`game/progress3d.ts:331-368, 466-493`). Each can call `getBoundingClientRect` while it points at a world target, and the first can run `querySelectorAll`.
- Polls run every 250 ms and 400 ms while a guide is active, each with `getPlayer`, `getInventory` and `getTavern` (structuredClone) (`progress3d.ts:315,461`). Quests refresh every 5 s.
- Per-frame allocations: `main.ts:604` plus the clone in `core/cameraRig.ts:135`; a new Pose per character (`people/pose3d.ts:129`); a new Set in `tavern/tavernLife3d.ts:317`; small objects in `cameraRig.update`. GUESSED: minor next to lights, shadows and leaks.
- Context loss: three itself listens for `webglcontextlost` (`three.module.js:16228`). The game has no handler of its own, no message and no test of recovery.

## 3. Code health

### Size (MEASURED, lines without tests)
shared/src 24.2k; client/src/three 24.4k (194 ts files counting tests); ui .ts 9.7k; render 6.4k; game 4.8k; dungeon 3.6k; voxel 2.5k; lakeside 2.4k; farm 0.6k.
Biggest: `game/tavernLife.ts` 844 (2D), `shared/balance.ts` 821, `dungeon/dungeonView.ts` 795 (2D), `lakeside/lakesideScreen.ts` 792 (2D), `ui/pixelIcons.ts` 786, `shared/dungeon/layout.ts` 731, `step.ts` 721, `api/tavernApi.ts` 660, `shared/save.ts` 648, `three/main.ts` 619, `people/parts3d.ts` 611 (only for the retired body). CLAUDE.md asks for small files.

### What 3D needs from the frozen 2D folders (MEASURED, static import graph from three/main.ts)
118 modules outside three/. Do NOT delete these with 2D:
- `api/` (15 files: LocalGameAPI and parts, prefs, storage).
- `audio/` (7), `fx/ease.ts` and `shake.ts`, `lakeside/lakeFeel.ts`, `dungeon/fog.ts`, `input/holdControl.ts`, `game/pourControl.ts`, `game/spliceDialog.ts`.
- `render/` (9 files: iconPixels, drawIcon, spriteStore, styleArt, bareStyles and helpers).
- `ui/`: most panels plus about 7k lines of CSS.

Duplicated as 2D/3D pairs (by purpose, not diffed): tavernLife, blockInput/blockPlay, tapForgive, the guide wiring (guideWorld, craftPanels/progress3d), the dungeon and mine screens, the lake screen. Rules stay shared, so the cost is wiring and UI. A move to `client/src/common/` would make retiring 2D safe.

### Saves
MEASURED:
- New save 5.2k characters. At the 2500-entry ledger trim (`shared/src/config/player.ts:59-60`) with small synthetic entries: **349k characters**; stringify 1.6-3.3 ms and read about 2 ms on this PC. GUESSED: several times slower on a phone.
- The idle simulated tavern hour made **1526 storage writes** (about one per 2.4 s), each a synchronous full-state write (`api/localGameAPI.ts:434`).
- Corrupt-save probes on `readSave`: a v13 save with `items:[null]` and a v43 save with `rooms:[null]` **throw** instead of returning a problem. At v50, a null block cell and a null guest **pass** the shape check.
- `LocalGameAPI.open` probes: bad JSON falls back to the backup (good). An unknown furniture type id, `tavern.guests:[null]` and `rooms:[null]` **throw out of open()**.

CODE:
- **The backup is destroyed first:** `localGameAPI.ts:116` (and `:129`) copy the raw save over the backup BEFORE the game is built from it. If building then throws, the last good backup is already gone. `main.ts:619` is `void start()` with no catch, so the player gets no message (GUESSED: a frozen or blank screen on every reload).
- `save()` ignores the false that `storage.set` returns (`saveStorage.ts:20-27`): a full or blocked storage loses progress silently.
- Old versioned keys are never removed (no remove of a save key anywhere in api/). Each SAVE_VERSION bump can leave another full copy. The 2D and `ph3d:` saves share one origin quota (MDN: about 5 MiB of localStorage per origin). GUESSED: reachable after several bumps with a full ledger.
- **Rollback risk:** an older build reads only its own and lower keys. After a deploy rollback it loads the stale lower-version key with no notice. `too_new` only fires for a high version stored under the current key.
- Migrations are a chain up to 49 -> 50 with `isGameState` as a shallow end check (`shared/src/save.ts:578-647`). Recommended: one stored real fixture per recent version, plus a fuzz test that `readSave` never throws (fast-check is already a dev dependency).

## 4. Current practice (web, 1 Dec 2026)
- Disposal: geometry, material, texture and skeleton need explicit `dispose()`; watch `renderer.info.memory`. https://threejs.org/manual/pages/how-to-dispose-of-objects.html
- `InstancedMesh.dispose()` when it is no longer used. https://threejs.org/docs/pages/InstancedMesh.html
- `compileAsync` avoids compile stutter; set the lights up first. https://threejs.org/docs/pages/Renderer.html (a fix for early resolve is discussed in https://github.com/mrdoob/three.js/pull/35378).
- Static shadows: `shadowMap.autoUpdate = false` plus `needsUpdate` only on change; not for per-frame updates of moving casters. https://discourse.threejs.org/t/how-to-render-shadow-map-one-time/7176
- WebGL: handle context loss and restore, budget VRAM yourself, offer quality levels, render a smaller backbuffer for speed. https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices
- Draw-call targets (community or vendor guidance, not three.js docs): about 100-200 on low-end mobile. https://developer.playcanvas.com/user-manual/optimization/guidelines/ . BatchedMesh could batch different shapes sharing a material; merging already covers our static case.
- Vite: split with `build.rolldownOptions.output.codeSplitting`; handle `vite:preloadError` (old chunks vanish after a redeploy), serve HTML with no-cache. https://vite.dev/guide/build.html , https://vite.dev/config/build-options , https://rolldown.rs/reference/OutputOptions.codeSplitting
- Storage: `setItem` throws QuotaExceededError; Safari can evict script storage after 7 days of browser use without interaction (with tracking prevention on). Keep export visible until server saves exist. https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria

## 5. Ranked fixes
All gains in fps, memory or load time are GUESSED unless a size above is quoted. Size: S = under half a day, M = about 1-2 days, L = more.

| # | Fix | Expected gain | Size | Risk |
|---|---|---|---|---|
| 1 | Safe load: catch throws in readSave and open; write the backup only after the game built; fall back to it; show a recovery screen with Export; add probe tests | Stops permanent loss or lock-out | S | Low |
| 2 | Bound avatar memory: ref-count or LRU the figure cache (or a pool of about 24 guest looks); `skeleton.dispose()` on removal and setLook | Stops measured growth of up to 44 MB per hour | S-M | Medium: never dispose a shared geometry in use; a pool changes guest variety |
| 3 | Dispose or pool the rest: markers, tray, poofs, drops, InstancedMesh, farm texture; check `renderer.info.memory` over 20 room swaps | Flat memory in long sessions | S | Low (spare shared geometry and materials) |
| 4 | Storage care: delete old version keys after a good migration (keep one backup); warn when set fails; detect newer-version keys and say so | No silent progress loss | S | Low-medium: migration must be proven first |
| 5 | Fixed light pool (about 4-6 PointLights moved to the nearest flames); never toggle `light.visible`; include block and night glow lights | Likely the biggest fragment-cost win; no light-count recompiles | M | Medium: the owner approved the indoor lighting look, compare screenshots |
| 6 | Stop loading body.glb (do it only when the flag is false) | -89 kB, earlier first frame | S | Very low (check tests and gallery pages) |
| 7 | Phone quality tier: DPR cap 1.5 and 1024 shadow on phones, a "Low" setting without shadows | At DPR 2 -> 1.5, about 44% fewer pixels (arithmetic) | S | Low; slightly softer picture |
| 8 | Shadows only on change (room or item edits); moving people use the contact shadow and stop casting | One whole scene pass saved on most frames | M | Medium: stale shadows if an update is missed; sways and cutaway must be handled |
| 9 | Take Pixi out of 3D (split pure canvas icon code from the Pixi wrappers) and load the PNG overrides as plain image URLs | About 495 kB minified less (about 150 kB gzip, GUESSED); real icons show in 3D | M | Medium: icon looks change; 2D must still build |
| 10 | Dynamic import for mine, crypt, lake, charMaker, title and outdoor scenes; add a `vite:preloadError` reload | Up to about 139 kB minified later | M | Medium: first-entry delay; resume of a saved run |
| 11 | Coalesce saves (about 500 ms); flush on `visibilitychange` and `pagehide` | Far fewer synchronous writes and less jank | S | Medium: a crash can lose the last half second |
| 12 | Error surface: catch around `start()`, WebGL-unavailable and context-lost messages; test with `WEBGL_lose_context` | No silent black screens | S | Low |
| 13 | Measure: Debug overlay with `renderer.info` (calls, triangles, geometries, textures, programs) and frame time; one run on the owner's phone; then `compileAsync` on room open | Turns the guesses here into numbers; do it before 5 and 8 | S | Low |
| 14 | One frame loop: fold the guide loops into it, cache rects, replace polls with events, reuse scratch vectors and sets | Small GC and layout saving | S-M | Low-medium: guide timing |
| 15 | Ahead of retiring 2D: move shared modules to `common/`, make the vite plugin use the real outDir, split the biggest live files, later delete 2D-only code and CSS | Maintainability, smaller CSS | L | Medium: after the switch-over only |

Suggested order: 1, 4 (data safety), 13, 2, 3, 6, 7, then 5 and 8, then 9 and 10.
