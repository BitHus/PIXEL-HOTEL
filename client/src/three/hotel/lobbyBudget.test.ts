// HOTEL 13 DEC: the GRAND HOTEL LOBBY's phone budget (90k triangles, the castle square's cap; draw calls held where they are now), like
// the tavern's gate (tavern/tavernBudget.test.ts). The lobby as the game draws it: the room view (building + registered furniture, lean
// merge), the hotel's own pieces (hotelScene3d.ts), the lobby figures and the player. Counts the main pass in the WORST camera window
// (the avatar on any floor cell, 12 turns of the free camera, the widest phone zoom core/firstView3d.ts PHONE_ROOM_ZOOM 1.05 on an
// upright 360 x 780 phone) AND the sun's shadow pass (every caster: the sun's box holds the whole lobby). The dolls are skinned (people/,
// a browser draws them): they count by measured allowances, only those inside the window (lobbyLife3d.ts culls the rest, padded bounds).
// Headless: no WebGL, a no-op canvas.
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { BUILD_CELL, LOBBY_LIFE, lobbyScene } from '@pixel-hotel/shared';
import { U } from '../kit.ts';
import { readFileSync } from 'node:fs';
import { DOWN_CULL_NY, LEAN_SUN, SHADOW_ONLY_LAYER } from '../room/mergeStatic.ts';
import { RoomView3d } from '../room/roomView.ts';
import { trisInView } from '../room/tiles.ts';
import { DOLL_CULL_PAD, frustumOf, windowCamera } from '../square/squareQuadrants.ts';
import { fullestDoll, HELD_CALLS, startDoll, THROUGH_DRAWS } from '../people/blocky/dollCost.ts';
import { buildHotelProps } from './hotelScene3d.ts';
import { viewItemsOf } from './publicGuard.ts';

const ctx = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };

/** The phone budget (the castle square's, the great hall's and the tavern's cap). */
const TRIS_MAX = 90_000;
/** Draw calls: the cap of the other phone places, and the lobby's own guard (13 Dec: worst window 102; 412 x 915 arrival 99 -> 95). */
const CALLS_MAX = 120;
const CALLS_GUARD = 105;
/**
 * Measured per lobby figure (412 x 915, 13 Dec, renderer per mesh): the 9 figures are 9 skinned dolls of 1,199 to 1,845 triangles (13,369
 * together) + small held props, 23 calls, main pass only (they cast no shadow). The 8 heaviest average 1,521: rounded up.
 */
const FIGURE = { calls: 3, tris: 1_550 };
/** The player's real doll in the fullest outfit (body + shadow, something in the hand), as in the tavern's gate; drawn again as if something hid it. */
const DOLL = fullestDoll();
const PLAYER = { calls: DOLL.calls + HELD_CALLS + THROUGH_DRAWS, tris: DOLL.body * (1 + THROUGH_DRAWS) + DOLL.shadow };
/** Live extras: the merged contact shadows, a spark burst, a chat bubble, the tap ring, the arrival glow. */
const LIVE = { calls: 6, tris: 1_000 };

function trisOf(m: THREE.Mesh): number {
  const g = m.geometry as THREE.BufferGeometry;
  const per = g.index ? g.index.count : (g.getAttribute('position')?.count ?? 0);
  return (per / 3) * ((m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1);
}

/** The lobby built as the game builds it (room view + hotel pieces) under one scene. */
function buildLobby(): { scene: THREE.Scene; view: RoomView3d } {
  const s = lobbyScene();
  const scene = new THREE.Scene();
  const view = new RoomView3d(scene, s.room, viewItemsOf(s));
  buildHotelProps(scene, s);
  scene.updateMatrixWorld(true);
  return { scene, view };
}

describe('HOTEL 13 DEC the Grand Hotel lobby stays inside the phone budget', () => {
  afterEach(() => void vi.useRealTimers());
  // 27 Dec: the hotel garden lies round the lobby and dresses for the season.
  it.each(['2026-12-27', '2027-04-15', '2027-07-15', '2027-10-15'])(`the lobby at its worst camera window stays under ${TRIS_MAX} triangles and ${CALLS_GUARD} draw calls (main + shadow pass), garden of %s`, (day) => {
    vi.setSystemTime(new Date(`${day}T12:00:00Z`));
    const { scene, view } = buildLobby();
    const room = view.room;
    const main: THREE.Mesh[] = [];
    let shadowCalls = 0;
    let shadowTris = 0;
    scene.traverseVisible((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if (!o.layers.isEnabled(SHADOW_ONLY_LAYER) && (m.material as THREE.Material).visible !== false) main.push(m);
      if (m.castShadow) {
        shadowCalls++;
        shadowTris += trisOf(m);
      }
    });
    // Where the figures stand (the porter anywhere on his round): a padded ball like cullDolls'.
    const spot = (c: number, r: number): THREE.Vector3 => new THREE.Vector3(((c + 0.5) * BUILD_CELL) / U, 0.7, ((r + 0.5) * BUILD_CELL) / U);
    const still = [...LOBBY_LIFE.staff.map((f) => spot(f.col, f.row)), ...LOBBY_LIFE.pairs.flatMap((p) => [spot(p.a.col, p.a.row), spot(p.b.col, p.b.row)])];
    const porter = LOBBY_LIFE.porter.route.map(([c, r]) => spot(c, r));
    const ball = (at: THREE.Vector3): THREE.Sphere => new THREE.Sphere(at, 0.9 + DOLL_CULL_PAD);
    let worst = { calls: 0, tris: 0, mainCalls: 0, mainTris: 0, figures: 0 };
    for (let c = 0; c < room.w / 32; c++)
      for (let r = 0; r < room.h / 32; r++)
        for (let i = 0; i < 12; i++) {
          const f = frustumOf(windowCamera({ x: c + 0.5, z: r + 0.5 }, Math.PI / 4 + (i * Math.PI) / 6, 1.05, 360 / 780));
          let mainCalls = 0;
          let mainTris = 0;
          for (const m of main) {
            if (m.frustumCulled && !f.intersectsObject(m)) continue;
            mainCalls++;
            mainTris += (m as THREE.BatchedMesh).isBatchedMesh ? trisInView(m as THREE.BatchedMesh, f) : trisOf(m); // a batch leaves out its tiles outside the view
          }
          const figures = still.filter((p) => f.intersectsSphere(ball(p))).length + (porter.some((p) => f.intersectsSphere(ball(p))) ? 1 : 0);
          const calls = mainCalls + shadowCalls + figures * FIGURE.calls + PLAYER.calls + LIVE.calls;
          const tris = mainTris + shadowTris + figures * FIGURE.tris + PLAYER.tris + LIVE.tris;
          if (tris > worst.tris) worst = { ...worst, tris, mainTris, figures };
          if (calls > worst.calls) worst = { ...worst, calls, mainCalls };
        }
    console.log(
      `lobby worst window: main ${worst.mainCalls} calls / ${worst.mainTris} tris; shadow ${shadowCalls} calls / ${shadowTris} tris; figures ${worst.figures} x ${FIGURE.tris}; ` +
        `whole ${worst.calls} calls; with the start doll ${worst.tris - PLAYER.tris + startDoll().body + startDoll().shadow}, the fullest ${worst.tris - PLAYER.tris + DOLL.body + DOLL.shadow}, the fullest drawn again behind something ${worst.tris} triangles`,
    );
    expect(worst.tris).toBeLessThanOrEqual(TRIS_MAX);
    expect(worst.calls).toBeLessThanOrEqual(CALLS_GUARD);
    expect(CALLS_GUARD).toBeLessThanOrEqual(CALLS_MAX);
  });

  it('the lean merge keeps the picture: every drawn batch keeps its colours, and no face the camera can see points steeply down', () => {
    const { scene, view } = buildLobby();
    // The lean batches: the room view's furniture batches and the hotel's own pieces (the building is world.ts: not lean).
    const v = view as unknown as { batchFloor: THREE.Group; batchTall: THREE.Group; batchWall: Record<string, THREE.Group> };
    const lean = [v.batchFloor, v.batchTall, ...Object.values(v.batchWall), scene.getObjectByName('hotelProps')!];
    const n = new THREE.Vector3();
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    let faces = 0;
    for (const root of lean) root.traverseVisible((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || o.layers.isEnabled(SHADOW_ONLY_LAYER) || (m.material as THREE.Material).side !== THREE.FrontSide || o.userData.dynamic) return;
      if (!(m.material as THREE.MeshStandardMaterial).vertexColors) return;
      const pos = (m.geometry as THREE.BufferGeometry).attributes.position as THREE.BufferAttribute;
      if (m.geometry.index) return;
      for (let t = 0; t < pos.count; t += 3) {
        a.fromBufferAttribute(pos, t).applyMatrix4(m.matrixWorld);
        b.fromBufferAttribute(pos, t + 1).applyMatrix4(m.matrixWorld);
        c.fromBufferAttribute(pos, t + 2).applyMatrix4(m.matrixWorld);
        n.crossVectors(b.clone().sub(a), c.clone().sub(a));
        if (n.lengthSq() < 1e-14) continue;
        faces++;
        expect(n.normalize().y).toBeGreaterThanOrEqual(DOWN_CULL_NY - 1e-6);
      }
      expect((m.geometry as THREE.BufferGeometry).attributes.color, 'a palette batch keeps its vertex colours').toBeDefined();
    });
    expect(faces).toBeGreaterThan(1000);
  });

  it('the lean shadow trim reads the stage sun: core/stage.ts SUN_OFFSET and the centre height main.ts gives it', () => {
    // A stand-in keeps only the faces turned away from LEAN_SUN: if the sun ever turns, this must move with it (or shadows get holes).
    const stage = readFileSync(new URL('../core/stage.ts', import.meta.url), 'utf8');
    const main = readFileSync(new URL('../main.ts', import.meta.url), 'utf8');
    expect(stage).toContain('const SUN_OFFSET = { x: -14, y: 24 - centre.y, z: 10 };');
    expect(main).toContain('createStage(host, new THREE.Vector3(room.w / U / 2, 0.6, room.h / U / 2))');
    expect(LEAN_SUN.clone().sub(new THREE.Vector3(-14, 23.4, 10).normalize()).length()).toBeLessThan(1e-9);
  });
});
