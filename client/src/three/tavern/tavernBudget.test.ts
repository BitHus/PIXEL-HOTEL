// TAVPERF 10 DEC: the TAVERN's phone budget (120 draw calls / 90k triangles, the castle square's cap, docs/PLAN-CASTLE-SQUARE.md) at its
// PEAK: the start tavern as the room view draws it, every seat busy (GUEST_MAX guests with a mug or a plate on the table), a leftover at
// every seat, and a full tray in the hands. Counts the main pass AND the sun's shadow pass (renderer.info counts both: a caster costs a
// call and its triangles twice). The people (skinned dolls) and the live bits (particles, contact shadows, sprites) need a browser:
// they count by measured allowances (NOTES TAVPERF: e2e/_tav10_after.mjs on a production build). Headless: no WebGL.
// Also: a mug or plate on the table / tray is BAKED (carryModels3d.ts) and the table layer is ONE merged batch (livingTables3d.ts),
// so the count of things on the tables cannot grow the draw calls again (before: 11 meshes x 2 passes per mug).
import { HEARTH_TRIS } from '../room/shell/hallHearth.ts';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { KitchenDishes3d } from './kitchenDishes3d.ts';
import { STASH_SLOTS, createNewPlayer, getRoomShape, OPENING_BEFORE_22DEC, TAVERN_FULL_ITEMS, type GameState, DRINK_TYPES, kitchenZone, tavernSeats, FOOD_TYPES, GUEST_MAX, TIER_DRINK_TYPES, type Guest, type MaterialId, type Mess } from '@pixel-hotel/shared';
import { SHADOW_ONLY_LAYER } from '../room/mergeStatic.ts';
import { frustumOf, windowCamera } from '../square/squareQuadrants.ts';
import { fullestDoll, heaviestGuest, HELD_CALLS, startDoll, PARTITION_DRAWS } from '../people/blocky/dollCost.ts';
import { RoomBatch } from '../room/roomBatch.ts';
import { RoomView3d } from '../room/roomView.ts';
import { trisInView } from '../room/tiles.ts';
import { StationWork3d } from '../room/stationWork3d.ts';
import { bakedCarryModel, carryModel, drawCalls, fillTray, setCarryEmpty, waiterTray } from './carryModels3d.ts';
import { LivingTables3d } from './livingTables3d.ts';
import { TavernMoments3d } from './moments3d.ts';

// A no-op canvas: textures are drawn at build time, only their existence matters here.
const ctx = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };

/** The phone budget (the castle square's and the great hall's cap). */
const CALLS_MAX = 120;
/** DRAW1 22 DEC: what the one-batch room reached at the peak (was 119-120); room for new looks, never back to the cap by accident. */
const CALLS_GUARD = 80;
const TRIS_MAX = 90_000;
/** A guest with something in the hand, main + shadow pass, rounded up from the heaviest of 200 (people/blocky/dollCost.ts; checked below). The player is counted apart. */
const PERSON = { calls: 5, tris: 2_250 };
/**
 * OPEN (TAVPERF 10 Dec): the THEORETICAL full house (every seat eating + a leftover at every seat + a full tray, the worst camera window,
 * every caster in the shadow pass) is about 99k triangles; the played peaks measure under 90k (NOTES TAVPERF). Until the room itself gets
 * lighter (walls ~21k, furniture batch ~11k, shadow proxies ~17k) this guard holds what was achieved so it cannot creep; lower it to
 * TRIS_MAX when the room is trimmed.
 */
// CELLAR 13 DEC: the tavern merges LEAN (world.ts, roomView.ts lite()): 98.6k -> 75.0k, so the guard is the phone cap again.
const TRIS_GUARD = TRIS_MAX;
/** Measured live extras at a busy moment (contact shadows, a sparkle pool, tags, the commission board's own meshes, glow sprites). */
const LIVE = { calls: 14, tris: 3_000 };

const ids = [...DRINK_TYPES, ...TIER_DRINK_TYPES, ...FOOD_TYPES].map((t) => t.id as MaterialId);

/** What a room batch draws (roomBatch.ts): its shown parts. One multi-draw = one call in renderer.info, the triangles are the parts the camera keeps. */
const partsOf = (m: THREE.Object3D) => (m.parent instanceof RoomBatch ? m.parent.drawnBy(m) : null);

/** The moving parts of the workstations: one batch, only its shown parts are drawn (room/stationWork3d.ts). */
let work: StationWork3d | null = null;

function trisOf(m: THREE.Mesh): number {
  if (work && m === work.drawn) return work.tris;
  const parts = partsOf(m);
  if (parts) return parts.reduce((n, p) => n + p.tris, 0);
  const g = m.geometry as THREE.BufferGeometry;
  const per = g.index ? g.index.count : (g.getAttribute('position')?.count ?? 0);
  return (per / 3) * ((m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1);
}

/** What the renderer draws for `root`: main-pass meshes (not shadow-only, material visible) and shadow casters, with triangles. */
function cost(root: THREE.Object3D): { calls: number; tris: number; main: number; shadow: number } {
  let main = 0;
  let shadow = 0;
  let tris = 0;
  root.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh && !(o as THREE.Points).isPoints) return;
    if (o.layers.mask === 0) return; // drawn by a batch instead
    const t = m.isMesh ? trisOf(m) : 0;
    if (!o.layers.isEnabled(SHADOW_ONLY_LAYER) && (m.material as THREE.Material).visible !== false) {
      main++;
      tris += t;
    }
    if (m.castShadow && (m.material as THREE.Material).visible) {
      shadow++;
      tris += t;
    }
  });
  return { calls: main + shadow, tris: Math.round(tris), main, shadow };
}

/** Triangles a camera sees of a model (visible meshes, not shadow-only). */
function seenTris(o: THREE.Object3D): number {
  let n = 0;
  o.traverseVisible((c) => {
    if ((c as THREE.Mesh).isMesh && !c.layers.isEnabled(SHADOW_ONLY_LAYER)) n += trisOf(c as THREE.Mesh);
  });
  return n;
}

const box = (o: THREE.Object3D): THREE.Box3 => {
  o.updateMatrixWorld(true);
  const b = new THREE.Box3();
  o.traverseVisible((c) => {
    if ((c as THREE.Mesh).isMesh && !c.layers.isEnabled(SHADOW_ONLY_LAYER)) b.expandByObject(c, true);
  });
  return b;
};

/** A new tavern (one chair, owner 22 Dec) after the player bought the seats the old opening came with. */
function filled(s: GameState): GameState {
  const at = getRoomShape('tavern_hall').apartHallStart!;
  const add = TAVERN_FULL_ITEMS.filter((i) => /^(chair|bar_stool)_/.test(i.key) && i.key !== 'chair_left');
  return { ...s, items: [...s.items, ...add.map((i, k) => ({ uid: 500 + k, typeId: i.typeId, ownerId: s.player.id, roomId: s.tavern.roomId, ...at[i.key]!, facing: i.facing, onItemUid: null }))] };
}

describe('TAVPERF the tavern stays inside the phone budget', () => {
  it('a baked mug or plate draws the same parts with at most 4 main calls and ONE shadow call', () => {
    for (const id of ids)
      for (const empty of [false, true]) {
        const src = carryModel(id);
        if (empty) setCarryEmpty(src, true);
        const b = bakedCarryModel(id, empty);
        const c = drawCalls(b);
        expect(c.main, `${id} ${empty}`).toBeLessThanOrEqual(4);
        expect(c.shadow, `${id} ${empty}`).toBe(1);
        // Nothing lost or added: the same triangles where the camera looks, in the same place.
        expect(seenTris(b), id).toBe(seenTris(src));
        const [s, t] = [box(src), box(b)];
        expect(t.min.distanceTo(s.min), id).toBeLessThan(1e-4);
        expect(t.max.distanceTo(s.max), id).toBeLessThan(1e-4);
      }
    expect(drawCalls(waiterTray())).toEqual({ main: 1, shadow: 1 });
  });

  it('a full table layer (every seat eating, a leftover at every seat) is one small batch', () => {
    const t = new LivingTables3d(new THREE.Scene());
    const n = GUEST_MAX;
    const guests = Array.from({ length: n }, (_v, i) => ({ id: i + 1, x: 64 + i * 40, y: 200, facing: 'down', seated: true, path: [], phase: 'eat', order: { item: ids[i * 3]! } }) as unknown as Guest);
    const mess = Array.from({ length: n }, (_v, i): Mess => ({ id: 100 + i, seatUid: 1, seatIndex: 0, x: 64 + i * 40, y: 260, coins: 0, gems: 0, dish: ids[i * 5 + 1]! }));
    t.sync(guests, mess);
    expect(t.count).toBe(2 * n);
    const c = cost(t.drawn);
    console.log(`table layer, ${2 * n} items: ${c.main} main + ${c.shadow} shadow calls, ${c.tris} triangles`);
    expect(c.main).toBeLessThanOrEqual(8);
    expect(c.shadow).toBeLessThanOrEqual(2);
    // A toast lifts one mug: the batch follows (fewer triangles), and puts it back.
    t.lift(1, true);
    expect(cost(t.drawn).tris).toBeLessThan(c.tris);
    t.lift(1, false);
    expect(cost(t.drawn).tris).toBe(c.tris);
  });

  for (const opening of ['before 22 Dec', 'new, filled'] as const) it(`the busiest start tavern (${opening}) stays under ${CALLS_MAX} draw calls (main + shadow pass), triangles held at the guard`, () => {
    const state = opening === 'new, filled' ? filled(createNewPlayer()) : createNewPlayer(OPENING_BEFORE_22DEC);
    const room = state.rooms.find((r) => r.id === state.player.shopRoomId)!;
    const scene = new THREE.Scene();
    const view = new RoomView3d(scene, room, state.items);
    // The owner's hearth is a file that comes in later (hallHearth.ts): one draw call of its own instead of the plain surround.
    const hearth = view.group.getObjectByName('hall-hearth')!;
    hearth.clear();
    const shape = new THREE.BoxGeometry(2.1, 2.44, 0.9).translate(0.1, 1.22, -0.15);
    shape.setIndex(Array.from({ length: HEARTH_TRIS * 3 }, (_, i) => i % 24));
    hearth.add(new THREE.Mesh(shape, new THREE.MeshStandardMaterial()));
    const stoveUid = view.items.find(i => i.typeId === 'stove')!.uid;
    const barrelUid = view.items.find(i => i.typeId === 'brewing_barrel')!.uid;
    const pieceUid = view.items.find(i => i.typeId === 'serving_hatch')!.uid;
    new KitchenDishes3d().sync(view, {
      roomId: room.id,
      brews: [{ barrelUid, drink: 'root_ale', readyAt: 1 }],
      cooks: [{ stoveUid, food: 'grilled_perch', qty: 1, readyAt: 1 }],
      stash: Array.from({ length: STASH_SLOTS }, (_, slot) => ({
        pieceUid, slot, dish: slot % 2 ? 'roasted_turnip' as const : 'grilled_perch' as const, plates: 1,
      })),
    }, 2);
    // Every station at work: lids off, foam, bubbles, the table chopping.
    work = new StationWork3d({
      view, sfx() {}, pouring: () => null,
      machines: () => new Map(view.items.map((i) => [i.uid, 'cooking'])),
      prepping: () => new Set(view.items.map((i) => i.uid)),
    });
    for (let t = 1; t < 30; t++) work.update(t * 100);
    expect(work.drawn?.visible).toBe(true);
    scene.updateMatrixWorld(true);
    // The room as the renderer draws it: the shadow pass sees every caster (the sun's 40-unit box holds the whole room), the main pass
    // only what the camera's frustum keeps. The WORST camera window: the avatar on any cell of the room, a turn of the free camera, the
    // widest phone zoom (core/firstView3d.ts PHONE_ROOM_ZOOM 1.05) on an upright phone (360 x 780).
    const all = cost(view.group);
    const meshes: THREE.Mesh[] = [];
    view.group.traverseVisible((o) => {
      if ((o as THREE.Mesh).isMesh && o.layers.mask !== 0 && !o.layers.isEnabled(SHADOW_ONLY_LAYER) && ((o as THREE.Mesh).material as THREE.Material).visible !== false) meshes.push(o as THREE.Mesh);
    });
    let worst = { main: 0, mainTris: 0 };
    for (let c = 0; c < room.w / 32; c++)
      for (let r = 0; r < room.h / 32; r++)
        for (let i = 0; i < 12; i++) {
          const f = frustumOf(windowCamera({ x: c + 0.5, z: r + 0.5 }, Math.PI / 4 + (i * Math.PI) / 6, 1.05, 360 / 780));
          let main = 0;
          let mainTris = 0;
          for (const m of meshes) {
            if (m.frustumCulled && !f.intersectsObject(m)) continue;
            const t = (m as THREE.BatchedMesh).isBatchedMesh ? trisInView(m as THREE.BatchedMesh, f) : trisOf(m); // a batch leaves out its pieces outside the view
            if (t === 0) continue;
            main++;
            mainTris += t;
          }
          worst = { main: Math.max(worst.main, main), mainTris: Math.max(worst.mainTris, mainTris) };
        }
    const shadowTris = all.tris - meshes.reduce((n, m) => n + trisOf(m), 0);
    const roomCost = { calls: worst.main + all.shadow, tris: Math.round(worst.mainTris + shadowTris), main: worst.main, shadow: all.shadow };
    const tables = new LivingTables3d(scene);
    // Every seat of the start tavern busy (guests never outnumber the seats; GUEST_MAX caps a bigger tavern).
    const n = Math.min(GUEST_MAX, tavernSeats(state.items, room.id, kitchenZone(room)).length);
    expect(n).toBeGreaterThanOrEqual(3);
    const guests = Array.from({ length: n }, (_v, i) => ({ id: i + 1, x: 64 + i * 40, y: 200, facing: 'down', seated: true, path: [], phase: 'eat', order: { item: ids[i * 3]! } }) as unknown as Guest);
    const mess = Array.from({ length: n }, (_v, i): Mess => ({ id: 100 + i, seatUid: 1, seatIndex: 0, x: 64 + i * 40, y: 260, coins: 0, gems: 0, dish: ids[i * 5 + 1]! }));
    tables.sync(guests, mess);
    const tray = new THREE.Group();
    tray.add(waiterTray());
    fillTray(tray, [ids[0]!, ids[1]!, ids[ids.length - 1]!]);
    scene.add(tray);
    const extra = cost(scene);
    // D26: the tip jar on the bar, full (moments3d.ts: glass + coins, no shadow); counted on its own, not as a table thing.
    const moments = new TavernMoments3d({ scene, room: view, ui: { prepend() {} } as unknown as HTMLElement });
    for (let i = 0; i < 20; i++) moments.onEvent({ t: 'coins', guestId: i, mess: { ...mess[0]!, tip: 1 } });
    for (let i = 0; i < 90; i++) moments.update(1 / 30, i / 30, true);
    const jar = cost(moments.parts.jar);
    expect(jar.calls).toBeLessThanOrEqual(2);
    const things = { calls: extra.calls - all.calls + roomCost.calls + jar.calls, tris: extra.tris - all.tris + roomCost.tris + jar.tris };
    const heavy = heaviestGuest();
    expect(heavy.body + heavy.shadow, 'a guest').toBeLessThanOrEqual(PERSON.tris);
    expect(heavy.calls + HELD_CALLS).toBeLessThanOrEqual(PERSON.calls);
    // The player's REAL doll (30 Dec), in the fullest outfit, and drawn again behind the partition (the start tavern has no cask rack).
    const [start, full] = [startDoll(), fullestDoll()];
    const rest = things.tris + n * PERSON.tris + LIVE.tris;
    const calls = things.calls + n * PERSON.calls + LIVE.calls + full.calls + HELD_CALLS + PARTITION_DRAWS;
    const tris = rest + full.body * (1 + PARTITION_DRAWS) + full.shadow;
    console.log(
      `tavern peak: room ${roomCost.main} + ${roomCost.shadow} calls / ${roomCost.tris} tris; tables + tray + tip jar ${things.calls - roomCost.calls} calls / ${things.tris - roomCost.tris} tris; ` +
        `guests ${n} x ${PERSON.tris} (heaviest ${heavy.body} + ${heavy.shadow}); live ${LIVE.calls} / ${LIVE.tris}; ` +
        `whole with the start doll (${start.body} + ${start.shadow}) ${rest + start.body + start.shadow}, the fullest (${full.body} + ${full.shadow}) ${rest + full.body + full.shadow}, the fullest behind the partition ${tris}; ${calls} calls`,
    );
    expect(calls).toBeLessThanOrEqual(CALLS_GUARD);
    expect(CALLS_GUARD).toBeLessThanOrEqual(CALLS_MAX);
    expect(tris).toBeLessThanOrEqual(TRIS_GUARD);
    expect(TRIS_GUARD).toBeGreaterThanOrEqual(TRIS_MAX);
    // The tables and the tray never cost more than a dozen calls, however many things lie on them.
    expect(things.calls - roomCost.calls - jar.calls).toBeLessThanOrEqual(16);
  });
});
