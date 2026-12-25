// HEARTH GLITCH 15 DEC (owner, live: 'the stones above the big fireplace glitch'): no two box parts of a hearth share a seen face plane
// with different colours (z-fighting flickers as the camera moves). The kitchen hearth's brick course and soot stain shared one; the great
// hall's jamb courses hung across its fire mouth. Headless: geometry only (coplanarFaces.ts).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createRoom, roomAnnex } from '@pixel-hotel/shared';
import { DOLL, HEARTH } from '../castle/hallCraft.ts';
import { buildHallModelRaw } from '../castle/hallModels.ts';
import { coplanarHits, faceBoxes } from './coplanarFaces.ts';
import { innDoorCells } from './doorCells.ts';
import { buildKitchenShell, kitchenLayout } from './shell/kitchenShell.ts';

const SHAPES = ['square_shop', 'long', 'l_shape', 'plus', 'wide_hall'];

const slabAt = (g: THREE.Group, w: number, h: number, d: number, color: string, x: number, y: number, z: number): void => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color }));
  m.position.set(x, y + h / 2, z);
  g.add(m);
};

describe('coplanar faces (z-fighting) check', () => {
  it('finds two different colours on one seen face plane, never the same colour, an inset face or a covered patch', () => {
    const g = new THREE.Group();
    slabAt(g, 1, 1, 0.2, '#ff0000', 0, 0, 0); // front face z 0.1
    slabAt(g, 0.3, 0.2, 0.02, '#00ff00', 0, 0.4, 0.09); // front face z 0.1 too: fights
    expect(coplanarHits(faceBoxes(g)).length).toBe(1);
    const same = new THREE.Group();
    slabAt(same, 1, 1, 0.2, '#ff0000', 0, 0, 0);
    slabAt(same, 0.3, 0.2, 0.02, '#ff0000', 0, 0.4, 0.09);
    expect(coplanarHits(faceBoxes(same))).toEqual([]);
    const inset = new THREE.Group();
    slabAt(inset, 1, 1, 0.2, '#ff0000', 0, 0, 0);
    slabAt(inset, 0.3, 0.2, 0.02, '#00ff00', 0, 0.4, 0.08); // 1 cm behind: hidden, no fight
    expect(coplanarHits(faceBoxes(inset))).toEqual([]);
    slabAt(g, 0.5, 0.5, 0.05, '#0000ff', 0, 0.3, 0.12); // a box right in front covers the shared patch
    expect(coplanarHits(faceBoxes(g))).toEqual([]);
  });
});

describe('HEARTH GLITCH 15 DEC: the hearths have no z-fighting faces', () => {
  it('the kitchen cooking hearth (every tavern shape and level, open annex and apart kitchen): no shared seen face planes', () => {
    let built = 0;
    for (const shape of SHAPES)
      for (const level of [1, 2, 3] as const)
        for (const apart of [false, true]) {
          const room = createRoom(1, 'shop', level, 1, shape);
          const r = roomAnnex(room);
          if (!r) continue;
          const a = { x0: r.x / 32, z0: r.y / 32, x1: (r.x + r.w) / 32, z1: (r.y + r.h) / 32 };
          const doors = [...innDoorCells(room)].map((k) => k.split(',').map(Number)).filter(([, row]) => row === a.z0).map(([c]) => c!);
          const lay = kitchenLayout(a, doors);
          if (!lay.hearth.length) continue;
          const parts = { north: new THREE.Group(), west: new THREE.Group(), east: new THREE.Group(), stat: new THREE.Group(), glass: new THREE.MeshStandardMaterial(), apart };
          buildKitchenShell(a, lay, parts);
          const hits = coplanarHits(faceBoxes(parts.north));
          expect(hits, `${shape} ${level}${apart ? ' apart' : ''}: ${JSON.stringify(hits[0])}`).toEqual([]);
          built++;
        }
    expect(built).toBeGreaterThan(0);
  });

  it('the great hall hearth (sheet zaal, 25 Dec): its size, no shared seen face planes, and no block across the fire mouth', () => {
    const g = new THREE.Group();
    buildHallModelRaw(g, 'hall_hearth', 96, 32);
    const boxes = faceBoxes(g);
    expect(coplanarHits(boxes)).toEqual([]);
    const all = new THREE.Box3().setFromObject(g);
    expect(all.max.y / DOLL).toBeCloseTo(2.2, 1);
    // Inside its three cells and off the floor's other side.
    expect(Math.max(-all.min.x, all.max.x)).toBeLessThanOrEqual(1.5);
    expect(Math.max(-all.min.z, all.max.z)).toBeLessThanOrEqual(0.55);
    // Stone in front of the fire room (z over 0.1), over the irons and under the arch: none may cross the middle of the mouth.
    const across = boxes.filter((b) => b.max.z > 0.22 && b.min.y > 0.6 && b.max.y < HEARTH.crown - 0.05 && b.min.x < 0 && b.max.x > 0);
    expect(across).toEqual([]);
  });
});
