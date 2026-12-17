# PERF 17 DEC: breaking and planting at scale (coder, branch perf/scale)

Owner: punching blocks, plants and other actions must work at LARGE SCALE without lag (phones); on the land hold and drag must break
everything swept over (Growtopia / Pixel Worlds feel). Rules, numbers, SAVE shape and look unchanged.

## How it was measured
- STRESS LAND: `npx tsx tools/realm-scale.bench.ts 2 <save.json>` builds it through the real GameAPI: 10,924 placed blocks (2 layers
  on every island column), 120 plants (REALM_PLANT_CAP), 35 changed chunks, a full ledger (2,028 entries). Save text 276 KB, of which
  the LEDGER is 258 KB (93%); the realm itself only 17 KB.
- NODE (desktop, no throttle): the same script times one hit through the API (rule + commit + save text).
- BROWSER: `node e2e/_perf17.mjs <port> <save.json> <cpu rate> <s>`: headless Chromium (SwiftShader GL), 412 x 915, the stress save,
  CDP CPU throttling, a held mouse press that slides over a ring of 16 blocks around the feet for 12 s. Frames, long tasks, save
  writes, GameAPI time; PERF_PROFILE=<file> writes a CPU profile summary (self / total per function).
- Caveat: SwiftShader draws on the CPU, so p50 frame time is mostly the software renderer (about 33 ms at 1x, 50 ms at 4x) on
  this busy PC (other workers ran at the same time). Long tasks, spikes and the JS profile are the useful numbers.

## Before / after
| What | Before | After |
|---|---|---|
| toSaveText, stress save (node) | 5.0-6.6 ms | 0.20 ms |
| one hit through the API (rule + commit + write, node) | 4.87 ms | 0.60 ms |
| one place through the API (node) | 2.2-2.5 ms | 0.51 ms |
| save writes during a 12 s held sweep (browser 1x) | 45 | 19 |
| realmHit sync time per hit (browser 1x / 4x) | 1.8 / 8.2 ms | 0.37 / 2.1 ms |
| long tasks in 12 s (1x) | 14, max 112 ms | 3, max 83 ms |
| frames over 50 ms (1x) | 24 | 5 |
| 4x: frames over 100 ms / longest frame / longest task | 19 / 583 ms / 340 ms | 10 / 133 ms / 120 ms |
| 4x: p95 frame | 233 ms | 100 ms |
| 4x JS profile: closed panels redrawn per bag change | inventory refresh 2,165 ms (Workshop 1,018, Catalog 686, Book entries 376) | gone |

## What changed (all safe: same save text, same rules)
1. `shared/src/save.ts` toSaveText caches each LEDGER ENTRY's JSON by object (entries are never changed after applyChange). The text
   is byte-identical to JSON.stringify (shared/src/saveText.test.ts, incl. fast-check and a player name that mimics the slot).
2. `LocalGameAPI.commitSoon`: the hot repeated actions (realm hit / place / plant / harvest / chop hit / drops pickup; room block hits,
   places, room drops pickup) join the existing coalesced save (SAVE_COALESCE_MS 500, flushed on visibilitychange hidden, pagehide,
   beforeunload, export, import and every commit). A write is always the whole state: nothing can be doubled; at most 0.5 s is lost
   if a page dies without any hide event. Cloud sync reads the stored text after the flush (capture phase); an import flushes first and
   replaces the state, so an old pending write never lands over it (client/src/api/realmSaveCoalesce.test.ts).
3. `client/src/ui/lazyDraw.ts`: a HIDDEN panel (Workshop, Catalog hub, Quests) no longer rebuilds on every bag change; it redraws once
   when it shows (Panels dispatches 'panelshow' before onOpen; a hidden-attribute observer is the fallback). scrollFade and the tab row
   skip layout reads inside a hidden panel.
4. `shared/src/book.ts` bookEntries built once per tab (static data; it ran sourceOf for every entry on every bag change for the dot).
5. `client/src/ui/gainPopups.ts`: no layout reads per frame when no chip shows; bar height read once a second, chip widths once.

## Hold and sweep (owner 17 Dec)
- `client/src/three/realm/sweepQueue.ts` (pure, tested): a punch press on the land keeps a queue of the cells the finger passes; the block
  in work is finished first, then the next one, at the normal hit beat (one target at a time, rules unchanged). A passing drag never
  takes a PRECIOUS block (ultra rare, legendary) unless the press started on it, never a growing plant, never bedrock / y0 / lava; a RIPE
  plant is harvested and then done (its host block is not broken). Out of reach the avatar walks closer (realm3d sweepHit, follow on
  'walk'), the beat waits for the arrival; a cell that cannot be had is dropped. Queue cap 24. Mouse drag is the same path.
- TESTER 18 DEC: a passing drag leaves the land's own untouched ground alone (sweepQueue 'ground': the cell still holds the seed's kind);
  it digs ground only when the press itself started on ground. A press that starts on a ripe crop harvests it and stays a sweep.
- Placing / planting along a drag already existed (one block per new cell every 130 ms, one seed per free top); out of reach it skips
  (no walk). Drops: past ROOM_DROP_CAP the rest goes straight into the bag (realm/drops.ts 'overflow'), so nothing is lost.
- Rooms (tavern, hotel) unchanged; furniture is never broken.

## What stays slow / next steps
- The renderer itself (SwiftShader here; a real phone GPU will differ): needs a real phone check.
- Per frame: guide marks (progress3d v2FrameMarks), realmPlants3d.update and instancedParts.sync scan every frame; worth a dirty flag.
- realm3d refresh() after each hit re-sets toys / rares / pieces / life / critters / jumps over the whole grid (about 5 ms per hit at
  4x): limit to the changed chunks.
- DONE 17 Dec (branch fix/land-hold-perf): refresh() rescans toys and rare blocks only in the changed chunks (chunkScan.ts,
  realmRareSpotsChanged; 2.37 -> 0.06 ms per hit, `npx tsx tools/realm-refresh.bench.ts`); critters / fish jumps keep their pick on a hit;
  a place / plant drag out of reach walks closer and acts on arrival (realmInput3d farTarget / reachStep, realm3d reachFor).
- (was) Place / plant drag out of reach did not walk closer; trees in a sweep use the punch path (chop) and then the host block.
- `npm run bench` does not include realm-scale.bench.ts (it needs about 30 s); run it by hand after save or ledger changes.
