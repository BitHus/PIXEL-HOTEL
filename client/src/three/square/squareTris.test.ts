// F7b: the castle square's triangle budget (docs/PLAN-CASTLE-SQUARE.md: 120 draw calls / 90k triangles). Counts the geometry the square
// builds (the baked town meshes, stalls, townsfolk, trees, the chimney smoke), plain and with the Midwinter dressing. Headless: no WebGL.
// TM3 (docs/PLAN-TOWN-MAP.md 3): the town is baked in quadrants, so the test also counts the WORST CAMERA WINDOW: for every walkable
// cell, at play zoom, over a turn of the free camera, the triangles and draw calls of the meshes the renderer's frustum culling keeps
// (the same THREE.Frustum.intersectsObject test, the camera of core/cameraRig.ts). The WHOLE-town caps stay as they were.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { applyChange, createNewPlayer, squareFestivalAt, squareGrid, squareScene, toSaveText, saveKey } from '@pixel-hotel/shared';
import { LocalGameAPI } from '../../api/localGameAPI.ts';
import { memoryStorage } from '../../api/saveStorage.ts';
import { inNoPass } from '../people/blocky/dollShadow.ts';
import { buildStalls } from './stalls3d.ts';
import { createDogCorner } from '../dog/dogCorner3d.ts';
import { buildSquareLife } from './squareLife3d.ts';
import { buildSquareWorld } from './squareWorld3d.ts';
import { setSquareFestival } from './squareFestival3d.ts';
import { frustumOf, LONG_SPAN, OUTSKIRTS, OUTSKIRTS_MARGIN, TOWN_COLS, TOWN_ROWS, windowCamera } from './squareQuadrants.ts';
import { BACKDROP_PARTS } from './townBackdrop3d.ts';
import { ringOn } from './outerRing3d.ts';
import type { Beast } from '../animals/beast3d.ts';
import { BeastRig } from '../animals/beastRig.ts';
import { readBeast } from '../animals/beastRig.testkit.ts';
import type { CastleModel } from './castleModel3d.ts';
import { readCastle } from './castleModel.testkit.ts';
import type { HotelModel } from './hotelModel3d.ts';
import { readHotel } from './hotelModel.testkit.ts';
import { bigRoadIds, lineCells, roadCells, squareRoom, TAPSTRAAT, withDogCorner } from '@pixel-hotel/shared';
import { spanZoomFloor } from '../core/isoCamera.ts';
import { squareZoomSpan } from '../outdoors/arrivalView.ts';

const drawn = (o: THREE.Object3D): o is THREE.Mesh => (o as THREE.Mesh).isMesh && !inNoPass(o) && ((o as THREE.Mesh).material as THREE.Material).visible !== false;
/** SQ3: the renderer skips an object that (or whose parent) is hidden (the tight box cull, the near / far switch). */
function shown(o: THREE.Object3D): boolean {
  if (inNoPass(o)) return false;
  for (let x: THREE.Object3D | null = o; x; x = x.parent) if (!x.visible) return false;
  return true;
}

function trisOf(m: THREE.Mesh, f?: THREE.Frustum): number {
  const b = m as THREE.BatchedMesh;
  if (b.isBatchedMesh) {
    // The animals' herd: every animal counts with its own skin; `f` = only the ones in this window (three culls a batch per animal).
    let n = 0;
    const ball = new THREE.Sphere();
    for (let i = 0; i < b.instanceCount; i++) {
      if (!b.getVisibleAt(i)) continue;
      const id = b.getGeometryIdAt(i);
      if (f && !f.intersectsSphere(b.getBoundingSphereAt(id, ball)!.applyMatrix4(b.getMatrixAt(i, new THREE.Matrix4())))) continue;
      n += b.getGeometryRangeAt(id)!.vertexCount / 3;
    }
    return n;
  }
  const g = m.geometry as THREE.BufferGeometry;
  const all = g.index ? g.index.count : (g.getAttribute('position')?.count ?? 0);
  const per = Math.max(0, Math.min(all, g.drawRange.start + g.drawRange.count) - g.drawRange.start); // the hotel leaves out the side that looks away
  return (per / 3) * ((m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1);
}

function triangles(root: THREE.Object3D): number {
  let n = 0;
  root.traverseVisible((o) => {
    if ((o as THREE.Mesh).isMesh && !inNoPass(o)) n += trisOf(o as THREE.Mesh);
  });
  return Math.round(n);
}

/** Draw calls of the square's own objects: every mesh that draws (the invisible tap boxes do not) and every Points object. */
function calls(root: THREE.Object3D): number {
  let n = 0;
  root.traverseVisible((o) => {
    if (drawn(o) || (o as THREE.Points).isPoints) n++;
  });
  return n;
}

/** What one camera window draws: the meshes the renderer's own frustum test keeps. */
function windowCount(meshes: readonly THREE.Mesh[], f: THREE.Frustum): { tris: number; calls: number } {
  let tris = 0;
  let n = 0;
  for (const m of meshes) {
    if (!shown(m)) continue;
    if (m.frustumCulled && !f.intersectsObject(m)) continue;
    tris += trisOf(m, f);
    n++;
  }
  return { tris: Math.round(tris), calls: n };
}

// The play zoom of the windows: zoom 1 = 14 units top to bottom (core/isoCamera.ts ISO_VIEW_H); a phone never sits below 1.05
// (core/firstView3d.ts PHONE_ROOM_ZOOM). Two screens: a phone held upright (360 x 780) and a 16:9 PC window.
const PLAY_ZOOM = 1;
const SCREENS = { phone: 360 / 780, pc: 16 / 9 } as const;
const YAWS = Array.from({ length: 12 }, (_v, i) => Math.PI / 4 + (i * Math.PI) / 6);

// A no-op canvas: textures are drawn at build time, only their existence matters here.
const ctx = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
(globalThis as { document?: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };

interface Built {
  parent: THREE.Group;
  world: THREE.Group;
  /** SQ3: what the game does each frame: the tight box cull by the camera (BOX NPCS 9 DEC: no near / far switch any more). */
  cull(cam: THREE.Camera): void;
  cutaway(camX: number, camZ: number, dt: number): void;
  tris: number;
  calls: number;
  worldCalls: number;
}

describe('castle square triangle budget', () => {
  /** Each square is built once and looked at by every test that asks for it: `worst` culls it anew for each camera window. */
  const built = new Map<string, Promise<Built>>();
  const build = (force: string | null, hour?: number, big = false, dog = false): Promise<Built> => {
    const key = `${force} ${hour} ${big} ${dog}`;
    const b = built.get(key) ?? make(force, hour, big, dog);
    built.set(key, b);
    return b;
  };
  const make = async (force: string | null, hour: number | undefined, big: boolean, dog: boolean): Promise<Built> => {
    const base = applyChange({ ...createNewPlayer(undefined, 0), playerCreated: true }, { reason: 'debug', gems: 500 }, 0)!;
    const api = LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(base, 0) }), () => 1000, () => 0.5).api;
    const festival = squareFestivalAt(Date.UTC(2026, 6, 15), force);
    setSquareFestival(festival);
    const parent = new THREE.Group();
    // W1b: `big` = the big world's room (the Tappoort, the road to the land bridge, the walkers on the Tapstraat).
    const world = buildSquareWorld(squareRoom(big));
    expect(world.openAir).toBe(true); // no tavern ceiling lamps over the town (24 DEC: a yellow patch in its north-west)
    parent.add(world.group);
    buildStalls(parent, { ...(await api.getSquare()), festival });
    // SQ9: the plaza's people by the hour (plazaHours.ts); no hour = no clock here = the honey day (midday, the busiest hour).
    buildSquareLife(parent, withDogCorner(squareScene(big), dog), 1, null, hour === undefined ? {} : { hour: () => hour });
    if (dog) createDogCorner({ api, ui: null as never, toast: () => {}, gems: () => 0, me: () => ({ x: 0, z: 0 }), here: () => false, changed: () => {} }, parent, festival !== null, { ...(await api.getDog()), corner: true }).update(0, 0);
    setSquareFestival(null);
    // 29 DEC: the animals from a file count too (in the game they step in after their download; nothing downloads here).
    const beasts: Beast[] = [];
    parent.traverse((o) => o.userData.beast && beasts.push(o.userData.beast as Beast));
    expect(beasts.map((x) => x.kind).sort()).toEqual(dog ? ['donkey', 'wolfhound'] : ['donkey']);
    for (const x of beasts) x.arrive(new BeastRig(await readBeast(x.kind), x.kind));
    (world.group.userData.castle as CastleModel).arrive(await readCastle()); // 29 DEC: and so do the castle and the Grand Hotel
    (world.group.userData.hotel as HotelModel).arrive(await readHotel());
    parent.updateMatrixWorld(true);
    return {
      parent,
      world: world.group,
      cull: (cam) => world.cull!(cam),
      cutaway: (x, z, dt) => world.cutaway!(x, z, dt),
      tris: triangles(parent),
      calls: calls(parent),
      worldCalls: calls(world.group),
    };
  };

  /** The worst window over every walkable cell and a full turn of the camera. */
  const worst = (b: Built, aspect: number, zoom = PLAY_ZOOM, every = 1, only?: ReadonlySet<string>): { tris: number; calls: number; at: string; maxCalls: number; dolls: number } => {
    // W0: `only` = just these cells ('c,r'), on the big world's grid (the walked roads of ?world=big, shared townRoads.ts).
    const grid = squareGrid(squareScene(!!only));
    let top = { tris: 0, calls: 0, at: '' };
    /** SQ3: the most draw calls of ANY window (not only of the one with the most triangles). */
    let maxCalls = 0;
    const meshes: THREE.Mesh[] = [];
    b.parent.traverse((o) => {
      if (drawn(o)) meshes.push(o);
    });
    let dolls = 0;
    for (let r = 0; r < grid.rows; r += every)
      for (let c = 0; c < grid.cols; c += every) {
        if (grid.blocked[r * grid.cols + c]) continue;
        if (only && !only.has(`${c},${r}`)) continue;
        for (const yaw of YAWS) {
          const cam = windowCamera({ x: c + 0.5, z: r + 0.5 }, yaw, zoom, aspect);
          // 29 DEC: as the game's frame loop does it: behind the castle its side is sunk and not drawn.
          b.cutaway(Math.sin(yaw), Math.cos(yaw), 10);
          b.cull(cam);
          for (const m of meshes) (m.userData.look as ((c: THREE.Camera) => void) | undefined)?.(cam); // the animals' herd picks its skins per camera
          const f = frustumOf(cam);
          const w = windowCount(meshes, f);
          if (w.tris > top.tris) top = { ...w, at: `cell ${c},${r} yaw ${Math.round((yaw * 180) / Math.PI)}` };
          maxCalls = Math.max(maxCalls, w.calls);
          dolls = Math.max(dolls, meshes.filter((m) => (m as THREE.SkinnedMesh).isSkinnedMesh && shown(m) && f.intersectsObject(m)).length);
        }
      }
    return { ...top, maxCalls, dolls };
  };

  it('plain and midwinter stay under the budget (whole town, worst camera window, draw calls)', async () => {
    const plain = await build(null);
    const winter = await build('midwinter');
    // The in-game ?stats count (docs/PLAN-CASTLE-SQUARE.md budget 90k) also holds the player, benches and shadow passes: about 35k above this
    // geometry count (tester 4 Dec night: 89.7k plain = 54.6k here, 95.8k Midwinter = 58.3k here). So 49.5k / 52k here = about 85k / 90k there.
    // TM6a+ TOWN CITY (docs/PLAN-TOWN-CITY.md 9): the WHOLE-town caps grew to 74k / 78k. The whole count is only ever drawn by a 16:9 PC
    // window in the middle of town; the phone's limit is the WORST WINDOW below (45k / 48k = about 80k / 83k in ?stats, under the 90k).
    expect(plain.tris).toBeLessThan(WHOLE_CAPS.plain);
    expect(winter.tris).toBeLessThan(WHOLE_CAPS.winter);

    // TM3: the worst camera window at play zoom. Measured 4 Dec (docs/PLAN-TOWN-MAP.md 3): phone 34.8k plain / 37.0k
    // Midwinter (looking down the north stall row), PC 48.5k / 50.7k (the middle of town: nearly everything).
    const w = {
      plainPhone: worst(plain, SCREENS.phone),
      plainPc: worst(plain, SCREENS.pc),
      winterPhone: worst(winter, SCREENS.phone),
      winterPc: worst(winter, SCREENS.pc),
    };
    console.info('square tris', { plain: plain.tris, winter: winter.tris, calls: plain.calls, winterCalls: winter.calls, worldCalls: plain.worldCalls, ...w });
    for (const x of Object.values(w)) expect(x.tris).toBeGreaterThan(0);
    expect(w.plainPhone.tris).toBeLessThan(WINDOW_CAPS.plainPhone);
    expect(w.plainPc.tris).toBeLessThan(WINDOW_CAPS.plainPc);
    expect(w.winterPhone.tris).toBeLessThan(WINDOW_CAPS.winterPhone);
    expect(w.winterPc.tris).toBeLessThan(WINDOW_CAPS.winterPc);
    // The culled window is a real cut on a phone (under three quarters of the whole town in the very worst spot: looking down a
    // whole row of stalls); a 16:9 PC window in the middle of town still sees nearly everything.
    expect(w.plainPhone.tris).toBeLessThan(plain.tris * 0.75);
    expect(w.plainPhone.calls).toBeLessThan(plain.calls - 10);

    // DRAW CALLS of the square's own objects (TM1 measured 71 the same way: world 12 + stalls 47 + townsfolk 12): TM2 + TM3 may add 3.
    // TOWN CITY: the house blocks and backdrop sides are meshes of their own (each culled alone), so the whole town may grow to CALLS_CAP;
    // the number that matters is the phone's worst window: at most 10 over the 53 of TM5.
    expect(plain.calls).toBeLessThanOrEqual(CALLS_CAP);
    expect(winter.calls).toBeLessThanOrEqual(CALLS_CAP);
    expect(w.plainPhone.calls).toBeLessThanOrEqual(PHONE_CALLS_CAP);
    expect(w.winterPhone.calls).toBeLessThanOrEqual(PHONE_CALLS_CAP);
    // SQ3 BUDGET ROOM (docs/PLAN-SQUARE-POLISH.md): the tight box cull, 4 x 4 town parts, far dolls (6-box figure past 14 cells), far
    // stall goods (6 biggest) and ONE instanced mesh for the dolls' contact shadows. Measured 4 Dec on the same tree, before -> after:
    // phone worst window plain 43.6k / 54 calls -> 36.4k / 54 (Midwinter 45.2k -> 38.0k), the most calls of ANY phone window 66 -> 58,
    // PC worst window 77.4k -> 62.1k, whole-town calls 119 -> 105. The room below is what SQ4-SQ9 may spend: a slice that needs more
    // raises SQ3_PHONE_ROOM here with its own number (never silently).
    expect(w.plainPhone.tris).toBeLessThan(SQ3_PHONE_ROOM);
    expect(w.plainPhone.maxCalls).toBeLessThanOrEqual(PHONE_CALLS_CAP);
    expect(w.winterPhone.maxCalls).toBeLessThanOrEqual(PHONE_CALLS_CAP);
  }, 120_000);

  // The other sums here leave Maud's corner out (it came later). Its draw calls (about 8) put the town over the CALL caps above: open point for
  // the market redesign, reported 27 Dec. The triangles do fit, with the dog in its own 820-triangle skin (animalFine).
  it('THE DOG 27 DEC: with Maud\'s corner and the fine dog the phone window keeps its triangles', async () => {
    const out: Record<string, unknown> = {};
    for (const [season, room, far] of [[null, SQ3_PHONE_ROOM, ZOOMED_OUT_CAPS.tris], ['midwinter', WINDOW_CAPS.winterPhone, ZOOMED_OUT_CAPS.winterTris]] as const) {
      const b = await build(season, 8, false, true); // 8:00 = the busiest hour
      const [phone, wide] = [worst(b, SCREENS.phone), worst(b, SCREENS.phone, spanZoomFloor(squareZoomSpan(), 360, 780), 3)];
      out[season ?? 'plain'] = { whole: b.tris, phone, wide };
      expect(b.tris).toBeLessThan(WHOLE_CAPS.winter);
      expect(phone.tris).toBeLessThan(room);
      expect(wide.tris).toBeLessThan(far);
    }
    console.info('square tris with the dog', JSON.stringify(out));
  }, 240_000);

  it('SQ9: the other hours of the plaza table (morning crier, evening busker + rim, dusk lamplighter, night guards) stay under the caps', async () => {
    for (const hour of [8, 17.5, 19.5, 23]) {
      const b = await build(null, hour);
      const phone = worst(b, SCREENS.phone);
      console.info('square tris hour', hour, { whole: b.tris, calls: b.calls, phone });
      expect(b.tris).toBeLessThan(WHOLE_CAPS.plain);
      expect(b.calls).toBeLessThanOrEqual(CALLS_CAP);
      expect(phone.tris).toBeLessThan(SQ3_PHONE_ROOM);
      expect(phone.maxCalls).toBeLessThanOrEqual(PHONE_CALLS_CAP);
    }
  }, 240_000);

  it('BOX NPCS 9 DEC: zoomed all the way out on a phone (412 x 915, 360 x 780) the worst window stays under the caps', async () => {
    const out: Record<string, unknown> = {};
    // TOWN 19 DEC B: also 8:00 (the busiest plain hour zoomed out, 59.6k) and 19:30 (the most calls, on the 82 cap), as the Midwinter test below.
    for (const hour of [undefined, 8, 17.5, 19.5]) {
      const b = await build(null, hour);
      for (const [name, sw, sh] of [['412x915', 412, 915], ['360x780', 360, 780]] as const) {
        const zoom = spanZoomFloor(squareZoomSpan(), sw, sh);
        const w = worst(b, sw / sh, zoom, 3);
        out[`${hour ?? 'midday'} ${name} z${zoom.toFixed(2)}`] = w;
        expect(w.tris).toBeLessThan(ZOOMED_OUT_CAPS.tris);
        expect(w.maxCalls).toBeLessThanOrEqual(ZOOMED_OUT_CAPS.calls);
      }
    }
    console.info('square zoomed out', out);
  }, 240_000);

  it('MIDWINTER BUDGET 19 DEC: zoomed all the way out with the Midwinter dressing and its stall, at the busy hours, the worst window stays under its cap', async () => {
    // The dressing (garlands, bulbs, snow caps, the dressed pine, the event booth and its seller) is baked into the town: zoomed all the way
    // out a phone sees most of it. Never tested before 19 Dec (owner open: 63.1k against the plain 60k).
    const out: Record<string, unknown> = {};
    for (const hour of [undefined, 8, 17.5, 19.5]) {
      const b = await build('midwinter', hour);
      for (const [name, sw, sh] of [['412x915', 412, 915], ['360x780', 360, 780]] as const) {
        const zoom = spanZoomFloor(squareZoomSpan(), sw, sh);
        const w = worst(b, sw / sh, zoom, 3);
        out[`${hour ?? 'midday'} ${name} z${zoom.toFixed(2)}`] = w;
        expect(w.tris).toBeLessThan(ZOOMED_OUT_CAPS.winterTris);
        expect(w.maxCalls).toBeLessThanOrEqual(ZOOMED_OUT_CAPS.calls);
      }
    }
    console.info('square zoomed out midwinter', out);
  }, 240_000);

  it('W0 BIG WORLD: standing on the walked roads (?world=big) the worst windows stay under the SAME caps as the town (no new geometry)', async () => {
    // The roads are the outer ring's own lines (ringPlan.ts ROADS from stalls.json town.roads): W1a adds walking, not geometry. A camera on
    // a road cell sees the ring bins (each culled alone) and the town's edge parts. Measured on this tree 21 Dec: see the console line.
    const road = new Set(bigRoadIds().flatMap((id) => roadCells(id).map(([c, r]) => `${c},${r}`)));
    // W1b: the Tapstraat's own cells inside the wall (past your door and under the Tappoort) count too.
    for (const k of lineCells(TAPSTRAAT.street.slice(TAPSTRAAT.doorAt), 2)) road.add(k);
    expect(road.size).toBeGreaterThan(20);
    const out: Record<string, unknown> = {};
    for (const hour of [undefined, 8]) {
      const b = await build(null, hour, true);
      const play = worst(b, SCREENS.phone, PLAY_ZOOM, 1, road);
      out[`${hour ?? 'midday'} phone play`] = play;
      expect(play.tris).toBeGreaterThan(0);
      expect(play.tris).toBeLessThan(SQ3_PHONE_ROOM);
      expect(play.maxCalls).toBeLessThanOrEqual(PHONE_CALLS_CAP);
      const zoom = spanZoomFloor(squareZoomSpan(), 360, 780);
      const far = worst(b, 360 / 780, zoom, 1, road);
      out[`${hour ?? 'midday'} 360x780 z${zoom.toFixed(2)}`] = far;
      expect(far.tris).toBeLessThan(ZOOMED_OUT_CAPS.tris);
      expect(far.maxCalls).toBeLessThanOrEqual(ZOOMED_OUT_CAPS.calls);
    }
    const w = await build('midwinter', undefined, true);
    const winter = worst(w, SCREENS.phone, PLAY_ZOOM, 1, road);
    out['midwinter phone play'] = winter;
    expect(winter.tris).toBeLessThan(WINDOW_CAPS.winterPhone);
    console.info('square tris on the roads (W0)', out);
  }, 240_000);

  it('TM3: the town is TOWN_COLS x TOWN_ROWS part meshes that stay inside their part, and one glow mesh', async () => {
    const b = await build('midwinter');
    const room = squareRoom();
    const w = room.w / 32;
    const h = room.h / 32;
    const named = (n: string): THREE.Mesh | undefined => b.world.children.find((o) => o.name === n) as THREE.Mesh | undefined;
    const quads = Array.from({ length: OUTSKIRTS }, (_v, q) => named(`town-q${q}`));
    let sum = 0;
    quads.forEach((m, q) => {
      expect(m, `part ${q}`).toBeDefined();
      expect(m!.castShadow).toBe(true);
      expect(m!.frustumCulled).toBe(true);
      const g = m!.geometry;
      g.computeBoundingBox();
      const bb = g.boundingBox!;
      // A baked piece goes whole to the part its middle is in: nothing reaches more than a few cells over the cut lines or the town's edge.
      const over = LONG_SPAN / 2 + 0.6;
      const col = q % TOWN_COLS;
      const row = Math.floor(q / TOWN_COLS);
      const x0 = col === 0 ? -OUTSKIRTS_MARGIN - over : (w * col) / TOWN_COLS - over;
      const x1 = col === TOWN_COLS - 1 ? w + OUTSKIRTS_MARGIN + over : (w * (col + 1)) / TOWN_COLS + over;
      const z0 = row === 0 ? -OUTSKIRTS_MARGIN - over : (h * row) / TOWN_ROWS - over;
      const z1 = row === TOWN_ROWS - 1 ? h + OUTSKIRTS_MARGIN + over : (h * (row + 1)) / TOWN_ROWS + over;
      expect(bb.min.x, `q${q} min x`).toBeGreaterThanOrEqual(x0);
      expect(bb.max.x, `q${q} max x`).toBeLessThanOrEqual(x1);
      expect(bb.min.z, `q${q} min z`).toBeGreaterThanOrEqual(z0);
      expect(bb.max.z, `q${q} max z`).toBeLessThanOrEqual(z1);
      sum += trisOf(m!);
    });
    // No part carries most of the town.
    for (const m of quads) expect(trisOf(m!)).toBeLessThan(sum * 0.3);
    // 29 DEC: with the ring round the town nothing is left for the outskirts mesh (the keep has its own file); the yard's things go with the north parts.
    expect(named('town-outskirts')).toBeUndefined();
    // TM6a NO PLATE: the land runs on past the walls (it is part of the outskirts mesh) and four backdrop sides stand round the town; none casts a shadow.
    const land = new THREE.Box3();
    for (const o of b.world.children) if (o.name.startsWith('town-ring-')) land.expandByObject(o);
    expect(land.max.x).toBeGreaterThan(w + 50);
    // CS-1 OUTER RING (outerRing3d.ts): the ring replaces the south, west and east sides; the north side (the castle's yard) stays.
    for (const side of ringOn() ? ['north'] : ['north', 'south', 'west', 'east']) {
      // Each side is cut in parts along its length (each culled alone); TM10 critic pass: near houses with doors and windows,
      // gardens, meadow patches (a whole side stays under 2.1k). Owner 4 Dec OUTSKIRTS: the miniature roofs became ONE row of normal-size
      // town houses (townOutskirts.ts, ~350 triangles each, 8 on the south side): a side stays under 3.2k; the whole town and the phone
      // window did not grow (10 houses left the inside: 81.8k -> 81.9k whole, phone 43.9k -> 44.0k).
      const parts = b.world.children.filter((o) => o.name.startsWith(`town-back-${side}-`)) as THREE.Mesh[];
      expect(parts.length, side).toBe(BACKDROP_PARTS);
      for (const m of parts) expect(m.castShadow).toBe(false);
      expect(parts.reduce((n, m) => n + trisOf(m), 0), side).toBeLessThan(3_200);
    }
    // Play test 28 Dec: seen from behind, the castle side sinks: every light that hangs on it goes out of sight too (a loose orange square in the snow).
    // 29 DEC: they are the last stretch of the one glow mesh (a draw call less), marked gone.
    const gone = named('town-glow')!.geometry.getAttribute('aGone').array as Float32Array;
    const out = (): number => gone.reduce((n, x) => n + x, 0);
    for (let i = 0; i < 200; i++) b.cutaway(0, 1, 0.05);
    const before = out();
    for (let i = 0; i < 200; i++) b.cutaway(0, -1, 0.05);
    expect(out()).toBeGreaterThan(before);
    expect(gone.at(-1)).toBe(1);
    for (let i = 0; i < 200; i++) b.cutaway(0, 1, 0.05);
    expect(gone.at(-1)).toBe(0);
    // No island: nothing of the town lies under the ground (the old plate's rim and underside went down to -6).
    b.world.updateMatrixWorld(true);
    const all = new THREE.Box3().setFromObject(b.world);
    expect(all.min.y).toBeGreaterThan(-1.2);
    expect(named('town-glow')).toBeDefined();
    expect(b.world.children.filter((o) => o.name === 'town-glow').length).toBe(1);
    // The chimney smoke: one instanced mesh, no shadows.
    const smoke = named('town-smoke') as THREE.InstancedMesh;
    expect(smoke.isInstancedMesh).toBe(true);
    expect(smoke.castShadow).toBe(false);
    expect(trisOf(smoke)).toBeLessThanOrEqual(480); // TM7: 19 chimneys x 3 puffs x 8
  });
});

/** TOWN CITY caps (docs/PLAN-TOWN-CITY.md 9), this test's own count. Whole town (= the PC window's cap): */
// Owner 4 Dec (critic list: hats on every doll, unique stalls, thick roofs, real water, less bare ground): the coordinator allowed a
// higher WHOLE-town cap as long as the PHONE worst window keeps its 45k / 48k. The whole count is a 16:9 PC window's load only.
// CS-1 OUTER RING C3 (14 Dec, owner OK; outerRing3d.ts, same tree, before -> after): mountains, falls, beach, dock and sea replace the
// backdrop's south / west / east sides and the old landscape. Whole town 77.7k -> 105.8k plain (110.2k at the busiest hour), 79.8k ->
// 104.4k Midwinter, calls 105 -> 151: the whole count is a far-zoomed 16:9 window's load (the ring is ~32-35k triangles in ~68 bins,
// each culled alone). The PHONE worst windows below grew +3.4k (play zoom) and +5k-6.2k / +9 calls (zoomed all the way out).
// VILLAGE IN NATURE 22 DEC (owner: forest, paths, trees): the wood round the walls (about 6k, never all in view) lifts the whole-town sum; the
// windows a player really sees grew by at most 2.5k at the farthest zoom (the forest casts no shadow, five houses and the wall towers paid the rest).
// THE CASTLE 29 DEC (the owner chose it from the sheet; castleModel3d.ts, 9.4k triangles for the 2k-3k of boxes it replaced): the SUM of the whole town
// grew to 120.9k, 125.1k with Maud's corner. No screen draws that sum: the worst PC window stays at 79k and keeps its cap of 120k (WINDOW_CAPS), and
// every phone cap below stayed as it was.
const WHOLE_CAPS = { plain: 126_000, winter: 126_000 };
/** Draw calls: the whole town (TM5 had 72) and the phone's worst window (TM5 had 53: at most +10). */
// 4 Dec critic pass: the backdrop sides are cut in three (each culled alone: the phone window lost 2.7k triangles and, with the
// dolls' contact shadows culled, 11 calls), and the town's static mesh is cut in nine parts + one mesh of long pieces (walls, canal bed), so the whole town may count 120.
// 4 Dec (landscape + night glow + critters merged): the whole town counts up to 130 (a 16:9 PC window draws it all); the PHONE window keeps its own cap below.
const CALLS_CAP = 164; // 22 Dec: the wood in 7 stretches, the windmill's sails and the castle lights are meshes of their own
const PHONE_CALLS_CAP = 65; // 22 Dec: + 1 measured (a stretch of the wood in view)
/** SQ3: the phone's worst plain window after the budget room (36.4k measured): the target was 38k or less. */
// SQ4 CASTLE FRONT (7 Dec, same tree, before -> after): whole 82,055 -> 81,350, phone worst 36,743 -> 36,587, calls 105 -> 105 (the gatehouse,
// keep and guest wing cost 1.27k; the old box keep, hotel door, wall banners, bunting and the Baker's house it replaced paid for it).
// SQ9 PLAZA LIFE BY THE HOUR (9 Dec, same tree, before -> after at the busiest hour, midday): whole 82,746 -> 84,622, phone worst 37,727 ->
// 37,228, most calls of any phone window 58 -> 59; the hour table keeps the dolls about as many as before (guards hold no sword by day).
// BOX NPCS 9 DEC (owner: no box people; same tree, before -> after): the 6-box far figures and the far stall bakes are gone (every doll on
// screen is the real doll, every stall shows all its goods) and the strollers went 5 -> 3 at midday (plazaHours.ts). Whole town 84,612 ->
// 81,630, calls 106 -> 104; phone worst window at play zoom midday 37,228 -> 37,910, evening 37,015 -> 39,359 (busker, rim sitters and the
// full stalls by the fountain), most calls of any phone window 59 -> 56. So the room grows by 2k (still well under the 45k phone cap).
// CS-1 OUTER RING (14 Dec): the phone's worst play-zoom window 36.8k -> 40.2k midday, 38.3k -> 43.1k at 8:00 (the busiest hours);
// most calls of any phone window 55 -> 59 (62 at 19:30). The room grows by 5k for the ring (manager budget: +18k / +20 calls).
const SQ3_PHONE_ROOM = 46_000; // 22 Dec: + 0.7k for the village green (trees, beds, gardens)
/** BOX NPCS 9 DEC: the worst window ZOOMED ALL THE WAY OUT on a phone (the square's zoom floor, SQ2 squareZoomSpan: zoom 0.54 at 412 x 915
 * and 360 x 780; a doll is then still ~32-38 CSS px tall, far too big for a box stand-in). Never tested before; with the box figures it
 * measured 47.9k-50.9k / at most 76 calls, now ~50.3k-52.2k / at most 70 calls. */
// CS-1 OUTER RING (14 Dec, before -> after, worst of midday / 17:30 at 412 x 915 and 360 x 780): 50.99k -> 57.19k, most calls 69 -> 78.
// MIDWINTER BUDGET 19 DEC (same tree, before -> after, worst of midday / 8:00 / 17:30 / 19:30, every cell): 63.2k -> 61.8k (the plain town's
// worst is 59.6k at 8:00). Paid by: the bake drops faces nobody sees (garland undersides, the bulbs' tops and undersides, snow cap
// undersides: squareBake.ts bakeHide), snowy flower beds lie under a white blanket like the plaza tubs, one dune blade of three pokes out of
// the snow, and the hills keep summer's layout under snow (no reshuffle). The rest is the booth seller (a doll, 1.5k) and the bulbs.
const ZOOMED_OUT_CAPS = { tris: 62_500, winterTris: 64_000, calls: 84 };
/** The worst camera window: the phone is the real limit. */
const WINDOW_CAPS = { plainPhone: 45_000, plainPc: 120_000, winterPhone: 48_000, winterPc: 120_000 };
