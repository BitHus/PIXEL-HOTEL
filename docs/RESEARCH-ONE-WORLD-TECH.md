# RESEARCH: ONE BIG SEEDED WORLD PER PLAYER, TECHNICAL FEASIBILITY ON PHONES (2 Dec 2026)

Owner question (2 Dec): could each player have ONE big random seeded world, with the plot, farm, water and fishing, trees and the tavern all together and all editable, while the lobby and events stay separate?
This file covers the technical side only: Samsung S24-class phones, Three.js in the browser, the shared/ pure-rules architecture, GameAPI, saves in localStorage now and on a server later.
Read for this: shared/src/realm/* (grid, terrain, codec, pond, plots, plants, drops, state), client/src/three/realm/* (realmChunks, realmMesher, realmPlants3d), shared/src/config/realm.ts, docs/PLAN-REALM-B1.md, PLAN-WORLD-BLEND.md, PLAN-ONE-WORLD.md, PLAN-ONLINE-3D.md, PERF-2DEC.md, server/src/config.ts.
No code was changed. The measurement scripts are in the scratchpad (see section 1); they are easy to redo.

## 0. SHORT ANSWER
- YES, it can be done on a phone if the world is a **128 x 128 column land** (4x today's maximum, 64 chunks), streamed by distance, with the mesher running in a Web Worker.
- The **tavern, cellar and suite interiors stay separate scenes** behind a door with a fast preloaded fade. Measured, the tavern interior alone costs 8-10x the whole realm (see 1c).
- The save already stores only edits, and that is the strongest part of what exists: about 27 KB after 40 hours of heavy building. The save does not limit the world size. What limits it is meshing time and GPU memory.
- Two blockers need fixing first:
  - The terrain generator depends on REALM_MAX. A bigger world therefore needs a new generator version (gen 2), and gen-1 lands keep 64.
  - The grid holds the whole footprint as one array, and decoding and meshing happen in one block on the main thread.

## 1. CURRENT LIMITS (measured on this PC, 2 Dec)

### 1a. Data (shared/src/realm)
| Item | Value | Source |
|---|---|---|
| World footprint | REALM_MAX 64 x 64 columns, REALM_H 25 (y 0 bedrock, grass top y 8, build to y 24) | config/realm.ts |
| Playable window | REALM_START_SIZE 24, grows centred up to 64 | grid.ts realmWindow |
| Chunk | 16 x 25 x 16 = 6,400 cells (one column chunk for the full height) | REALM_CHUNK |
| Grid in memory | Uint8Array over the FULL footprint = 102,400 bytes (1 byte per cell, palette index) | grid.ts newGrid |
| Palette | at most 254 kinds per realm (append-only; 255 = water) | grid.ts kindIndex |
| Decode the whole 64 x 64 realm | 4.5 ms warm, 38 ms cold (first call, JIT). Base chunk generation 0.3 ms per chunk | codec.ts decodeRealm |

### 1b. Meshing (client/src/three/realm/realmMesher.ts, Node on the PC)
| Item | Value |
|---|---|
| Mesh one chunk | median 3.9 ms, p95 6.6 ms on the PC. A phone is about 3-4x slower: **12-25 ms per chunk**, a visible hitch whenever more than one chunk is rebuilt in a frame |
| Untouched terrain | 64 x 64 = 28.8k vertices / 14.4k triangles in total; worst chunk 2,568 vertices (hills) |
| After 40 h of heavy building (simulation, 1c) | 148k vertices in total; worst chunk 10.6k vertices |
| Vertex format | position, normal and colour as Float32 x 3, uv as Float32 x 2, Uint32 index: about 50 bytes per vertex. Built through JS `number[]` push (8 bytes per number while building, then copied) |
| GPU memory per chunk | about 125 KB untouched, up to about 530 KB when heavily built |
| Draw calls | 1 solid + 1 lava per live chunk, + pond 1. Shadow casting on |
| Face culling | yes (faces only toward air). No greedy merge: per-vertex AO, tone jitter and lips make every face unique |

### 1c. Live 3D (e2e/tools/perf3d.mjs, private dev port, GPU ANGLE, 5 s idle, `?world=one`)
| Place | Draw calls | Triangles | Lights | Frame p50 / p95 |
|---|---|---|---|---|
| realm 24 x 24 + tavern front + shaft house, phone view @2 | 21 | 12.4k | 1 point + sun | 0.3 / 0.6 ms |
| realm, PC view @1 | 23 | 12.2k | same | 0.9 / 1.4 ms |
| TAVERN interior (the walk phase went through the back door), phone @2 | 173 | 177k | 10 point + sun | 0.8 / 1.0 ms |
| tavern interior, PC @1 | 239 | 192k | 10 point + sun | 3.4 / 4.4 ms |
SwiftShader (the stand-in for a weak GPU, PERF-2DEC): realm 44 ms against tavern 250-300 ms per frame at phone size.
JS heap with the realm open: 76-94 MB (the whole game).

### 1d. Save size: the edit-only diff (codec.ts, run-length encoded against the seeded base, per chunk)
Simulation: about 600 edits per hour by an active builder (hollow houses with roofs, 3 x 3 dug holes, scattered decor). JSON size of realm.chunks:
| Played | Edits | Diff size |
|---|---|---|
| 1 h | 615 | 1.6 KB |
| 2 h | 1,298 | 2.6 KB |
| 5 h | 3,309 | 5.8 KB |
| 10 h | 6,464 | 9.9 KB |
| 20 h | 12,993 | 16.5 KB |
| 40 h | 25,831 | 26.6 KB |
| worst case: every cell of 64 x 64 random | - | 95 KB |
That is about 1 byte per edit, because builds are runs of the same block. Plants (cap 120) add about 7 KB and drops (cap 40) about 6 KB.
Limits:
- localStorage: about 5 MB per origin, strings only, synchronous. The whole GameState is written after every change.
- The cloud upload cap is PB_SAVE_MAX_BYTES 1 MB.
- The realm is **not** the save-size risk. The ledger and the whole-state JSON.stringify on every punch are.

## 2. RECOMMENDED WORLD SIZE AND STREAMING DESIGN

### 2a. Size
| Option | Chunks | Grid RAM | Mesh everything at once (phone) | GPU memory untouched / heavily built | Verdict |
|---|---|---|---|---|---|
| 64 x 64 (today) | 16 | 0.1 MB | about 0.3 s | 2 MB / 8 MB | fine, but too small for "everything together" |
| **128 x 128** | 64 | 0.4 MB | about 1-1.5 s (so stream it) | 8 MB / 30 MB | **recommended maximum** |
| 192 x 192 | 144 | 0.9 MB | about 3 s | 18 MB / 70 MB | possible later, only with streaming + LOD |
| 256 x 256 | 256 | 1.6 MB | about 4-6 s | 32 MB / 130 MB | no: memory on heavy builds, long walks, empty land |

- What 128 x 128 holds:
  - tavern plot 9 x 5 plus a yard, farm fields about 24 x 16, a pond or small lake about 12 x 10 (fishing), a forest of about 40 trees, the shaft house, and free build land
  - all in about 1 minute of walking edge to edge at 4 blocks/s
- Start window: about 40 x 40 (it holds tavern, farm, pond and a grove). The land grows with W10 land buying to 128.
- Height: keep 25 for now. 32 (dig 12, build 20) costs about 28% more cells and is fine later.

### 2b. Data layout (shared)
- Replace the one footprint array with a **chunk map**: `Map<chunkKey, Uint8Array(6400)>`, decoded lazily the first time it is read. getCell keeps its signature, so the rules do not change.
- Air above the window, and terrain outside it, come from baseCell without being stored.
- A full decode stops being needed. Load = spawn chunk + ring 1 (9 chunks, under 5 ms).
- The diff format (codec.ts) stays exactly as it is. It is already per chunk, and untouched chunks have no entry.

### 2c. Streaming (three)
- **Live radius**: chunks within 3 chunks (48 blocks) of the avatar are meshed and drawn. The fixed-tilt camera shows about 25-40 blocks across, so the live set is about 25-37 chunks.
- **Unload** beyond radius + 1 (hysteresis): dispose the geometry and keep the decoded cells (6.4 KB each).
- **Fog**: scene.fog ends at about 40 blocks and camera.far sits just past it. Beyond the fog, nothing is drawn (Three.js already culls each chunk mesh against the frustum by its bounding sphere).
- **Order**: the chunk under the avatar first, then by distance, with chunks in front of the camera first.
- **Budget**: at most **1 chunk geometry upload per frame**, and the main thread does no meshing.
- **Edits**: the touched chunk (+ its neighbour, touchedChunks) goes to the front of the worker queue. A punch shows its effect within 1-2 frames.

## 3. MESH STRATEGY
1. **Web Worker mesher, now**. realmMesher.ts is already pure (no three.js in meshChunk). The worker:
   - receives the chunk's cells plus a 1-cell border (18 x 25 x 18, 8 KB), the palette flags and the look table
   - returns the vertex buffers as **transferable ArrayBuffers** (zero copy)
   - the main thread only builds a BufferGeometry
   - this removes the 12-25 ms phone hitch entirely
2. **Typed arrays + packed vertex format**, now:
   - preallocated Float32Array / Uint16Array instead of `number[]`
   - colour and normal as normalized Uint8 (3 + 3 bytes), position as Float32 or Int16
   - result: about 20-24 bytes per vertex instead of about 50 (memory -55%, build about 2x faster)
3. **Greedy meshing: no, for now.**
   - The look (per-vertex AO, tone jitter per block, the dark lip on drop edges, the bevel atlas tile per block) makes neighbouring faces different, so greedy merging would save little and would change the approved look.
   - The face count is already low: about 900 triangles per untouched chunk.
   - Revisit only for **distant chunks** (an LOD ring, item 4) where AO and bevel cannot be seen.
4. **LOD**:
   - near ring (r <= 2): the full mesh
   - far ring (3-4, only if we go beyond 128): a top-surface-only greedy mesh without AO, shadows off
   - nothing past the fog
5. **Shadows**:
   - only chunks within about 24 blocks of the avatar cast into the sun map (castShadow per chunk)
   - the sun shadow follows the avatar with a small frustum
   - read the PERF-2DEC quality tier (Medium 1024 / Low none). The realm does not read the tier yet; that hook is open.
6. **Instancing for repeated props**:
   - trees, bushes, crops, fences-as-props and drops become InstancedMesh per kind and stage (1 draw call per kind for the whole world)
   - plants today are individual meshes (realmPlants3d), and 120 plants + 40 trees as single meshes would add 150+ draw calls
   - BatchedMesh is not worth it: it falls back to one draw call per object when multi-draw is missing on a device, and users report CPU costs with it. Merged chunks + InstancedMesh is the proven pair.
7. **Materials**: keep ONE solid atlas material + lava + water. New block looks go into the atlas or the vertex colours, never into a new material per kind. The cut-away tube shader stays: it costs fill rate, so keep its radius small.

## 4. SAVE FORMAT
- **Keep the diff codec**: it measures about 1 byte per edit, 27 KB after 40 h, and a worst case of about 380 KB at 128 x 128 (4x the 95 KB at 64 x 64, so still under the 1 MB cloud cap). The 300 KB test in PLAN-REALM-B1 has to become 500 KB at 128.
- **Gen 2 terrain is required for a bigger world**, because terrain.ts gen 1 uses REALM_MAX in `MID` and in the lava pocket placement. Raising REALM_MAX would move terrain the player has already seen.
  - Gen 2 takes the size per realm (a stored `max`).
  - Existing realms keep gen 1 and 64. A migration may offer "move to a new land" or simply widen only gen-2 lands.
  - Make gen 2 **engine-independent**: integer hashing only; no Math.cos / sin / hypot (gen 1 uses them in featuresOf and in its distance tests). Use squared distances and integer angle tables. The server and other browsers must make bit-identical terrain, or visits and server validation will disagree.
- **Storage**: move the 3D save from localStorage to **IndexedDB** (through the one storage interface, CLAUDE.md 2):
  - one record for the GameState without realm chunks, one record per realm chunk
  - writes only for dirty chunks, debounced to about 1 s
  - call navigator.storage.persist()
  - why: localStorage is synchronous, limited to 5 MB per origin, and today stringifies the whole state on every punch
  - the backup / SAFE LOAD rules move along with it
- **Server (step 10 / O-slices)**:
  - table `realm_chunks(player_id, cx, cz, diff TEXT, v INT)` + `realms(player_id, gen, seed, max, size, palette JSON)`
  - a cloud PUT sends only changed chunks
  - a visit sends seed + gen + palette + the diffs (10-30 KB typical) and the visitor regenerates the base locally
  - a live edit later = one small message `{cx,cz,x,y,z,idx}` of about 20 bytes, checked by the shared rules on the server

## 5. TAVERN INTERIOR: A ROOM OR IN THE WORLD
| | A. Room behind a door (today + W2 front) | B. Interior built into the voxel world |
|---|---|---|
| Frame cost outdoors | the front only: 1-3 draw calls, about 0.6k triangles | +173-239 draw calls, +177-192k triangles, +10 point lights, sun shadow over about 114 casters (measured): 8-10x the realm itself |
| Rules | unchanged: guest nav on the 32 px cell grid, bar, kitchen annex, seats, serving | rewrite: guests on the voxel grid, bar pieces and furniture as voxel-world entities, staff zones in 3D, an interior/exterior light split |
| Editing | furniture in the room (build mode), blocks outside | one system, but blocks fight furniture (PLAN-BLOCKS-CUBIC 1.3) |
| Work | done; polish = preload + fade at most 0.3 s | L to XL, months; every tested tavern rule is touched |
| Phone risk | low | high: 10 lights and shadows outdoors, see-through walls need cut-away for the roof and walls |
- **Recommendation: A.** The world becomes "everything together" outside: plot, fields, pond, trees, the tavern front, the shaft house.
- The tavern stays an interior scene that is **preloaded while you stand within about 8 blocks of the door**, so the fade feels instant.
- Optional later: windows that show a cheap baked picture of the land, and a roof that can be seen from outside.
- This is the PLAN-WORLD-BLEND answer, now backed by measured numbers.

## 6. MIGRATION FROM THE SEPARATE ROOMS
| Room | Into the world | Effort |
|---|---|---|
| Farm (room kind 'farm') | FARM PLOT on gen-2 land, next to the tavern. Soil cells become dirt / rich-soil blocks at the same relative spots. Plants keep plantedAt, seeds and splice state (re-keyed to their host "x,y,z"). Farm room blocks become realm blocks in the plot (no stack-3 limit outside). Anything that does not fit goes to the bag. The cap stays REALM_PLANT_CAP, raised to cover the farm's 80 plus 120 = 200, under a balance gate. | M, shared (W5 + W-P), one SAVE bump with a test |
| Lakeside (trees, pond) | The LAKE becomes a gen-2 water body (water kind R_WATER, not saved, part of the base like the W6 pond). Fishing uses the W6 cast-spot rules with the fish/hour gate. The 8 trees become seeded tree spots (regrow timer per spot, InstancedMesh). The lakeside trip retires only on the owner's word (Q103). | M, shared + three |
| Hotel suite | Stays a room. Its door sits in a building on the land, or upstairs in the tavern (REVIEW C5). | S |
| Tavern + cellar | Stay rooms (section 5); the front is on the land (W1/W2 done). | none |
| Room blocks (hotel, tavern) | To the bag (W-P, SAVE 54). | S |
| Old gen-1 realm (24-64) | Option 1: keep it, and the land grows only to 64 (simple). Option 2 (recommended): on the "big world" release, re-seed a gen-2 land and stamp the player's gen-1 edits into the same place around the tavern plot (both are diffs in absolute coordinates; stamped chunks get a 64 offset). Nothing is lost: what cannot be stamped goes to the bag. | M, shared, with a test |

## 7. PHONE PERF BUDGET (S24 class; Medium tier = pixel ratio 1.5, 1024 shadow; target 60 fps = 16.6 ms)
| Item | Budget outdoors | Today (24 x 24) | At 128 x 128 with the design above |
|---|---|---|---|
| Draw calls (incl. the shadow pass) | at most 120 | 21 | about 37 chunks x 1-2 + about 10 instanced kinds + props: 60-90 |
| Triangles drawn | at most 250k | 12k | 40-150k (heavy building) |
| Point lights | at most 4 pooled (lightPool3d) | 1 | 4 |
| Chunk mesh on the main thread | 0 ms (worker) | 4 ms PC per chunk (12-25 phone) | 0; geometry upload at most 1.5 ms per frame |
| Chunks uploaded per frame | at most 1 | all at entry | 1 |
| GPU memory, world | at most 40 MB | about 2 MB | 8-30 MB (packed vertices: about half) |
| JS heap, whole game | at most 150 MB | 76-94 MB | +1 MB grid, +5 MB caches |
| Entry time to the first frame | at most 300 ms | about 50 ms | spawn + ring 1 = 9 chunks in the worker, about 100 ms |
| Save write per edit | at most 5 ms, debounced | whole-state stringify per change | one chunk record (6-30 KB) at most once a second |
| Shadow map | 1024, about 24-block frustum near the avatar | whole land | near ring only |
Check on the device: Settings > Debug stats + Copy on the S24 (PERF-2DEC), plus a new realm row with chunks live / meshed / queue length.

## 8. RISKS
1. **Generator coupling**: gen 1 depends on REALM_MAX, so any size change needs gen 2 and a migration. Mitigation: freeze gen 1 with its golden hash, and give gen 2 a stored max with integer maths.
2. **Determinism across engines** (server, other browsers): float trig in the generator. Mitigation: integer-only gen 2, plus a golden hash test run in Node AND in a browser e2e.
3. **Phone hitches** when meshing on the main thread (12-25 ms per chunk). Mitigation: the worker in the first slice, before the world grows.
4. **GPU memory after hundreds of hours of building** (worst chunk 10.6k vertices after 40 h). Mitigation: packed vertices, unloading outside the radius, a per-chunk vertex cap warning in Debug.
5. **localStorage**: 5 MB, synchronous, whole-state writes. Mitigation: IndexedDB per chunk before 128 ships; keep a localStorage fallback for the SAFE LOAD backup.
6. **Plant and tree counts**: individual meshes multiply draw calls. Mitigation: InstancedMesh per kind and stage.
7. **Interior in the world** (if chosen anyway): about 10x the frame cost. Mitigation: stay with door pairs (section 5).
8. **Save bump chain** (54 room blocks out, 55 farm to land, 56 gen 2): each needs a server redeploy (PLAN-ONLINE-3D O1). Ship them together where possible.
9. **Empty big land feels dead**. Not a tech risk, but 128 needs content: seeded trees, wild patches (G6), rocks.

## 9. SLICE PLAN (S under a day, M a few days, L a week+)
| # | Slice | Size | Layer, owner file area | Depends on |
|---|---|---|---|---|
| OW1 | Worker mesher + typed / packed vertex arrays (same look, same tests; realmMesher.test passes byte-equal colours) | M | three: client/src/three/realm/realmMesher.ts, realmChunks.ts, new realmMeshWorker.ts | none |
| OW2 | Chunk map grid with lazy decode (getCell API unchanged) + a decode benchmark test | S-M | shared: shared/src/realm/grid.ts, codec.ts | none |
| OW3 | Streaming by distance: live radius, unload, upload budget, fog/far, near-only shadow casters, quality tier hook | M | three: realmChunks.ts, realm3d.ts, realmCamera.ts | OW1, OW2 |
| OW4 | InstancedMesh for plants, trees and drops | S-M | three: realmPlants3d.ts, realmDrops3d.ts | none |
| OW5 | IndexedDB storage adapter (per-chunk records, debounce, persist, SAFE LOAD backup) | M | client: storage interface + three/core/storage3d.ts; shared/src/save.ts untouched | none |
| OW6 | Gen 2 terrain: stored max, integer maths, layout = tavern plot + farm plot + lake + forest + hills; golden hash in Node + browser | M | shared: shared/src/realm/terrain2.ts, plots.ts, pond.ts, config/realm.ts | owner OK on the size |
| OW7 | SAVE bump: gen-1 to gen-2 stamp migration (W-P SAVE 54/55 alongside: room blocks out, farm to land) | M | shared: save.ts, shared/src/realm/*, farm migration | OW6, W5 |
| OW8 | Lake fishing + seeded trees on the land (W6 rules widened, tree regrow per spot); lakeside retire on the owner's word | M | shared + three | OW6 |
| OW9 | Interior preload at the door (tavern, cellar, suite), fade at most 0.3 s | S | three: game/places3d.ts, rooms3d.ts | none |
| OW10 | Server per-chunk realm storage + realm visit view (O9) | L | server: server/src/*, shared/src/net | O1-O5, OW5 |
Order: OW1, OW2, OW4, OW9 can run side by side (they touch different files). Then OW3, then OW5, then OW6, then OW7, then OW8. OW10 waits for the online plan.
Each slice: npm run check green; e2e/tools/perf3d.mjs realm row before and after (use a build, not the dev server).

## 10. SOURCES (web, 2 Dec)
- Three.js forum, BatchedMesh vs merged meshes: https://discourse.threejs.org/t/how-to-choose-between-instancedmesh-and-batchedmesh/81221 , https://discourse.threejs.org/t/significant-performance-drop-and-high-cpu-usage-with-batchedmesh/67324 , docs https://threejs.org/docs/pages/BatchedMesh.html , multi-draw fallback https://github.com/mrdoob/three.js/pull/28404
- Greedy meshing with AO is a known pain (voxeljs-next notes; workers for chunk generation): https://cdn.jsdelivr.net/npm/voxeljs-next@0.0.15/README.md ; WASM greedy + per-vertex AO for Three.js: https://github.com/lachyfs/urath ; binary greedy meshing reference: https://github.com/remorses/binary-greedy-meshing
- Browser storage limits (localStorage about 5 MB and synchronous; IndexedDB quota a share of the disk; persist()): https://web.dev/articles/storage-for-the-web , https://developer.mozilla.org/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
- Not found online: official Growtopia or Cubic Castles world-size numbers (searched; none authoritative).
