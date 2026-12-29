// SOUTH BEACH offline: the drawn place agrees with its data and stays within the frame's budget.
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { BEACH_TIDE_MS, beachBlocked, beachTide, beachTideSpots, SOUTH_BEACH, SOUTH_BEACH_TOWER_H, southBeachRoom, TOWER } from '@pixel-hotel/shared';
import { feetY, groundY, HIGH_SHORE, SEA_HIGH, SEA_LOWEST, seaY } from './beachLand.ts';
import { BUILT, FISH_STALL, towerWall } from './beachModels.ts';
import { palm } from './palm3d.ts';
import { buildSouthBeachWorld, snowTops } from './beachScene3d.ts';
import { createBeachThings } from './beachThings3d.ts';
import { STALL_BODY, STALL_TRIS } from '../outdoors/fishStall3d.ts';
import { findLanding } from '../square/shoreWave.ts';

it('every solid of the data is a built thing', () => {
  expect([...BUILT].sort()).toEqual([...new Set(SOUTH_BEACH.solids.map((s) => s.id))].sort());
});

it('the fish stall stands inside its own cells', () => {
  const s = SOUTH_BEACH.solids.find((o) => o.id === 'fishstall') as { c: number; row: number; w: number; h: number };
  const [x, z] = [FISH_STALL.x + STALL_BODY.x, FISH_STALL.z + STALL_BODY.z];
  expect([x - STALL_BODY.hw >= s.c - 0.1, x + STALL_BODY.hw <= s.c + s.w + 0.1, z - STALL_BODY.hd >= s.row - 0.2, z + STALL_BODY.hd <= s.row + s.h + 0.2]).toEqual([true, true, true, true]);
});

it('feet stand on the drawn ground wherever there is sand, on the pier and on the tower', () => {
  for (let x = 2; x < 94; x += 1.3) for (let z = 2; z < 20; z += 1.1) {
    if (beachBlocked(Math.floor(x), Math.floor(z), false)) continue;
    const [f, g] = [feetY(x, z), groundY(x, z)];
    if (f < SOUTH_BEACH_TOWER_H && f > 0 && Math.hypot(x - SOUTH_BEACH.tower.x, z - SOUTH_BEACH.tower.y) > 6.5) expect(Math.abs(f - g)).toBeLessThan(0.05);
  }
  expect(feetY(SOUTH_BEACH.bottle.x, SOUTH_BEACH.bottle.y)).toBe(0);
  expect(feetY(SOUTH_BEACH.tower.x + 1.4, SOUTH_BEACH.tower.y)).toBeCloseTo(SOUTH_BEACH_TOWER_H, 3);
  expect([seaY(0), seaY(1)]).toEqual([SEA_LOWEST, SEA_HIGH]);
});

it('the wall round the lighthouse terrace is one closed ring, open only at the doorway', () => {
  const g = towerWall();
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
  const { x, y } = SOUTH_BEACH.tower;
  const down = new THREE.Vector3(0, -1, 0);
  for (let u = 0.5; u < 360; u += 1) {
    const a = ((TOWER.footDeg - u) * Math.PI) / 180;
    const [cx, cz] = [Math.cos(a), Math.sin(a)];
    const top = new THREE.Raycaster(new THREE.Vector3(x + cx * 3.18, 20, y + cz * 3.18), down).intersectObject(mesh)[0]?.point.y ?? 0;
    // From outside, half way up the wall: something stands there, whichever side you look from.
    const front = new THREE.Raycaster(new THREE.Vector3(x + cx * 9, SOUTH_BEACH_TOWER_H + 0.25, y + cz * 9), new THREE.Vector3(-cx, 0, -cz), 0, 6.2).intersectObject(mesh).length > 0;
    const door = u > TOWER.door0 && u < TOWER.door1;
    expect([u, top > SOUTH_BEACH_TOWER_H + 0.5, front]).toEqual([u, !door, !door]);
  }
  g.dispose();
});

it.each([true, false])('snow %s: the whole shore stays under 160k triangles in one mesh a chunk, and cleans up', (snow) => {
  const world = buildSouthBeachWorld(southBeachRoom(), snow);
  let tris = 0;
  let meshes = 0;
  world.group.traverseVisible((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    meshes++;
    const n = (o.geometry.index?.count ?? o.geometry.getAttribute('position')?.count ?? 0) / 3;
    tris += n * (o instanceof THREE.InstancedMesh ? o.count : 1);
    const p = o.geometry.getAttribute('position');
    for (let i = 0; i < p.array.length; i += 97) expect(Number.isFinite(p.array[i])).toBe(true);
  });
  // The fish stall and the smoked fish come in from their file (at most this much, outdoors/fishStall3d.test.ts).
  expect(tris + STALL_TRIS + 500 + 8 * 240).toBeLessThan(160_000);
  expect(meshes).toBeLessThan(75);
  const scene = new THREE.Scene();
  scene.add(world.group);
  world.animate(1);
  expect(() => scene.remove(world.group)).not.toThrow();
});

it('a find washes up with a wave, rests at its spot and is gone once taken; the bottle lies on the deck', () => {
  const scene = new THREE.Scene();
  const things = createBeachThings(scene, 'turtle');
  const wave = beachTide({}, 12345678 * 1000);
  const start = (wave.id * BEACH_TIDE_MS) / 1000;
  const spots = beachTideSpots(wave.id);
  things.setFinds(wave.slots.map((slot) => ({ slot, item: wave.items[slot]!, x: spots[slot]![0], z: spots[slot]![1] })), start);
  things.update(0.1, 1, start);
  expect(things.resting(start)).toHaveLength(0);
  const rest = Math.max(...wave.slots.map((s) => findLanding(HIGH_SHORE, start, s, spots[s]![0], spots[s]![1]).restS)) + 0.5;
  things.update(0.1, 1, rest);
  expect(things.resting(rest)).toHaveLength(wave.slots.length);
  things.dropFind(wave.slots[0]!);
  expect(things.resting(rest)).toHaveLength(wave.slots.length - 1);
  expect(things.where('bottle')!.y).toBe(0);
  things.dispose();
  expect(scene.children).toHaveLength(0);
});

it('P24-5: winter lies on a whole roof, never on half of it', () => {
  const g = new THREE.PlaneGeometry(5.1, 2.6).rotateX(-Math.PI / 2 + 0.57).toNonIndexed();
  for (let at = 0; at < 12; at += 0.7) {
    const one = g.clone().translate(at, 2, -9);
    one.setAttribute('color', new THREE.BufferAttribute(new Float32Array(one.getAttribute('position').count * 3), 3));
    snowTops(one);
    expect(Math.min(...one.getAttribute('color').array)).toBeGreaterThan(0.5);
  }
  // A small plank is white or bare as one piece.
  for (let at = 0; at < 30; at += 0.31) {
    const one = new THREE.PlaneGeometry(0.9, 0.4).rotateX(-Math.PI / 2).toNonIndexed().translate(at, 1, -9);
    one.setAttribute('color', new THREE.BufferAttribute(new Float32Array(18), 3));
    snowTops(one);
    expect(new Set(one.getAttribute('color').array.filter((_, i) => i % 3 === 0)).size).toBe(1);
  }
});

it('a palm is 3 high, stands in the sand, stays under 1,800 triangles, and the snowfall of the shore leaves its green alone', () => {
  for (const snow of [false, true]) {
    const root = new THREE.Group();
    const crown = palm(root, 5, 0, 5, 1, 0.7, snow);
    const box = new THREE.Box3().setFromObject(root);
    expect(box.min.y).toBeLessThan(0);
    expect(box.max.y).toBeGreaterThan(2.5);
    expect(box.max.y).toBeLessThan(3.2);
    let tris = 0;
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      tris += o.geometry.index!.count / 3;
      const p = o.geometry.getAttribute('position');
      const v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) if (v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).y > crown.y + 0.1) expect(Math.hypot(v.x - crown.x, v.z - crown.z)).toBeLessThan(crown.r);
    });
    expect(tris).toBeLessThan(1800);
  }
  const g = new THREE.PlaneGeometry(0.4, 0.4).rotateX(-Math.PI / 2).toNonIndexed().translate(4, 2, 9);
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(18), 3));
  snowTops(g, [{ x: 4, y: 2, z: 9, r: 1.6 }]);
  expect(Math.max(...g.getAttribute('color').array)).toBe(0);
});
