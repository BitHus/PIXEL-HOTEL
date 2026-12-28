import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { bake } from '../square/squareBake.ts';
import { outOf, planYard, roadGap, sightTop, type YardRoom } from './yardPlan.ts';
import { yardPieces } from './yard3d.ts';

const hall = (w: number) => (c: number, r: number): boolean => c >= 0 && r >= 0 && c < w && (r >= 6 || c >= w - 8);
const ROOMS: [string, YardRoom][] = [
  ['tavern 1', { theme: 'village', w: 18, h: 16, doorX: 9, inside: hall(18) }],
  ['tavern 2', { theme: 'village', w: 22, h: 18, doorX: 11, inside: hall(22) }],
  ['tavern 3', { theme: 'village', w: 26, h: 20, doorX: 13, inside: hall(26) }],
  ['room 1', { theme: 'garden', w: 18, h: 12, doorX: 9, inside: () => true }],
  ['room 2', { theme: 'garden', w: 22, h: 15, doorX: 11, inside: () => true }],
  ['room 3', { theme: 'garden', w: 26, h: 18, doorX: 13, inside: () => true }],
  ['hotel lobby', { theme: 'garden', w: 18, h: 14, doorX: 9, inside: () => true }],
];

describe.each(ROOMS)('the yard of %s', (_n, room) => {
  const plan = planYard(room);
  const winter = yardPieces(plan, room, { snow: true, season: 'winter', festive: true });
  winter.updateMatrixWorld(true);
  const pieces = winter.children.filter((g) => g.name !== 'ground');

  it('never stands in front of the room, from any side', () => {
    const bad: string[] = [];
    const v = new THREE.Vector3();
    for (const g of pieces) {
      let worst = 0;
      g.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const pos = o.geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
          let out = outOf(v.x, v.z, room.w, room.h);
          // In the nook behind the bar the room's rectangle is open ground: the nearest floor cell counts there.
          if (out === 0 && !room.inside(Math.floor(v.x), Math.floor(v.z))) out = Math.min(6 - v.z, room.w - 8 - v.x);
          worst = Math.max(worst, v.y - sightTop(out));
        }
      });
      if (worst > 0.02) bad.push(`${g.name} ${worst.toFixed(2)}`);
    }
    expect(bad).toEqual([]);
  });

  it('keeps the front door, the lanes and the floor free', () => {
    const b = new THREE.Box3();
    const bad: string[] = [];
    const solid: [string, THREE.Box3][] = [];
    for (const g of pieces) {
      b.setFromObject(g, true);
      if (b.max.x > room.doorX - 1.3 && b.min.x < room.doorX + 1.3 && b.max.z > room.h && b.min.z < room.h + 6 && b.min.y < 1.9) bad.push(`${g.name} before the door`);
      for (let c = 0; c < room.w; c++) for (let r = 0; r < room.h; r++) if (room.inside(c, r) && b.min.x < c + 0.95 && b.max.x > c + 0.05 && b.min.z < r + 0.95 && b.max.z > r + 0.05) { bad.push(`${g.name} on the floor`); r = c = 99; }
      if (g.name.startsWith('home')) solid.push([g.name, b.clone()]);
    }
    for (const h of plan.homes) for (const [x, z] of [[h.col, h.row], [h.col + h.w, h.row], [h.col, h.row + h.d], [h.col + h.w, h.row + h.d], [h.col + h.w / 2, h.row + h.d / 2]] as const) if (roadGap(plan.roads, x, z) < 0.2) bad.push(`${h.name} on a lane`);
    const things = [...plan.trees, ...plan.props, ...plan.lamps];
    for (const t of things) if (roadGap(plan.roads, t.x, t.z) < 0.25) bad.push(`${JSON.stringify(t)} on a lane`);
    // Houses never run into each other, and no trunk, prop or lantern stands in one.
    const cut = (a: THREE.Box3): THREE.Box3 => a.clone().expandByScalar(-0.32);
    solid.forEach(([n, a], i) => solid.slice(i + 1).forEach(([m, q]) => { if (cut(a).intersectsBox(cut(q))) bad.push(`${n} in ${m}`); }));
    for (const t of things) for (const h of plan.homes) if (t.x > h.col - 0.2 && t.x < h.col + h.w + 0.2 && t.z > h.row - 0.2 && t.z < h.row + h.d + 0.2) bad.push(`${JSON.stringify(t)} in ${h.name}`);
    expect(bad).toEqual([]);
  });

  it('has grown trees only (owner 24 Dec: no mini trees)', () => {
    const b = new THREE.Box3();
    const small = pieces.filter((g) => g.name.startsWith('tree') && b.setFromObject(g, true).max.y < 3.2).map((g) => `${g.name} ${b.setFromObject(g, true).max.y.toFixed(2)}`);
    expect(small).toEqual([]);
  });

  it('is the same every time and stays small', () => {
    expect(JSON.stringify(planYard(room))).toBe(JSON.stringify(plan));
    const count: Record<string, number> = {};
    for (const g of winter.children) { const b = bake(g); const k = g.name.split(' ')[0]! + (g.name.startsWith('home Yard far') ? ' far' : ''); count[k] = (count[k] ?? 0) + ((b.solid?.getAttribute('position').count ?? 0) + (b.glow?.getAttribute('position').count ?? 0)) / 3; }
    expect(Object.values(count).reduce((a, n) => a + n, 0)).toBeLessThan(15_000);
  });
});
