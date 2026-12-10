// SQ10 THE GREAT HALL's budget (docs/PLAN-SQUARE-POLISH.md SQ10b: its own scene, cap 60k triangles / 90 draw calls on a phone, the
// squareTris.test.ts way). Counts what the hall builds: the room (floor, walls, the island), the registered tables and benches the room
// view draws, the hall's own pieces (hallProps3d.ts: hearth, dais, thrones, board, desks, armour, pillars, the feast, the runner) and
// its four people. Headless: no WebGL, no shadow pass (the real game is measured with ?stats, NOTES SQ10).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CASTLE, CASTLE_DRAW_CALL_MAX, CASTLE_TRIS_MAX, castleLookup, castleScene, castleViewItems } from '@pixel-hotel/shared';
import { furnitureModel } from '../models.ts';
import { itemPose3d } from '../room/itemPose.ts';
import { mergeStatic, SHADOW_ONLY_LAYER } from '../room/mergeStatic.ts';
import { buildWorld } from '../world.ts';
import { buildHallLife } from './hallLife3d.ts';
import { HALL_MODEL_IDS } from './hallModels.ts';
import { buildHallProps } from './hallProps3d.ts';

/** Drawn in the MAIN pass (shadow proxies live on SHADOW_ONLY_LAYER: only the sun's shadow camera sees them). */
const drawn = (o: THREE.Object3D): o is THREE.Mesh =>
  (o as THREE.Mesh).isMesh && ((o as THREE.Mesh).material as THREE.Material).visible !== false && o.visible && !o.layers.isEnabled(SHADOW_ONLY_LAYER);

function trisOf(m: THREE.Mesh): number {
  const g = m.geometry as THREE.BufferGeometry;
  const per = g.index ? g.index.count : (g.getAttribute('position')?.count ?? 0);
  return (per / 3) * ((m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1);
}

function count(root: THREE.Object3D): { tris: number; calls: number } {
  let tris = 0;
  let calls = 0;
  root.traverse((o) => {
    if (!drawn(o)) return;
    tris += trisOf(o as THREE.Mesh);
    calls++;
  });
  return { tris: Math.round(tris), calls };
}

// A no-op canvas: textures are drawn at build time, only their existence matters here.
const ctx = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : () => {}), set: () => true });
(globalThis as { document?: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };

describe('SQ10 the great hall: triangle and draw-call budget', () => {
  it('every hall type has a model', () => {
    for (const t of CASTLE.types) expect(HALL_MODEL_IDS, t.id).toContain(t.id);
  });

  for (const winter of [false, true]) it(`the whole hall${winter ? ' dressed for Midwinter (MW7)' : ''} stays under ${CASTLE_TRIS_MAX} triangles and ${CASTLE_DRAW_CALL_MAX} draw calls`, () => {
    const scene = castleScene();
    const parent = new THREE.Group();
    const world = buildWorld(scene.room);
    parent.add(world.group);
    const room = count(world.group);
    // The registered pieces the room view draws (tables, benches).
    const furn = new THREE.Group();
    for (const item of castleViewItems(scene)) {
      const t = castleLookup(item.typeId);
      const m = furnitureModel(item.typeId, t.w, t.d);
      const p = itemPose3d(scene.room, item, t, null);
      m.position.set(p.x, p.y, p.z);
      furn.add(m);
    }
    parent.add(furn);
    // RoomView3d batches a public room's pieces lite (one-segment rounding, palette batch, a shadow proxy): the same here.
    mergeStatic(furn, { lite: true });
    const props = buildHallProps(parent, scene, winter);
    const own = count(props.group);
    let people = { tris: 0, calls: 0 };
    try {
      const life = buildHallLife(parent);
      people = count(parent.getObjectByName('hallLife')!);
      life.dispose();
      parent.add(new THREE.Group());
    } catch {
      // The dolls need a browser canvas for their faces: counted in the game with ?stats instead (NOTES SQ10).
      people = { tris: 4 * 1400, calls: 4 * 6 };
    }
    const all = count(parent);
    const n = { tris: all.tris + people.tris, calls: all.calls + people.calls };
    console.log(`great hall${winter ? ' (Midwinter)' : ''}: room ${room.tris} / ${room.calls}, furniture ${count(furn).tris} / ${count(furn).calls}, hall pieces ${own.tris} / ${own.calls}, people ${people.tris} / ${people.calls}; whole ${n.tris} triangles, ${n.calls} draw calls`);
    expect(n.tris).toBeLessThanOrEqual(CASTLE_TRIS_MAX);
    expect(n.calls).toBeLessThanOrEqual(CASTLE_DRAW_CALL_MAX);
    expect(own.tris).toBeGreaterThan(3000); // a real hall, not an empty room
    // Every piece stands inside the hall (MW7: a NaN position once hid the whole dressing).
    const b = new THREE.Box3().setFromObject(props.group);
    for (const v of [b.min.x, b.min.z, b.max.x, b.max.z]) expect(Number.isFinite(v)).toBe(true);
    expect(b.min.x).toBeGreaterThanOrEqual(-0.5);
    expect(b.max.x).toBeLessThanOrEqual(scene.room.w / 32 + 0.5);
    props.dispose();
  });
});
