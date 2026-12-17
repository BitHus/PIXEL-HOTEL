// HEARTH GLITCH 15 DEC (owner, live: 'the stones above the big fireplace glitch'): no two box parts of a hearth share a seen face plane
// with different colours (z-fighting flickers as the camera moves). The kitchen hearth's brick course and soot stain shared one; the great
// hall's jamb courses hung across its fire mouth. Headless: geometry only (coplanarFaces.ts).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createRoom, roomAnnex } from '@pixel-hotel/shared';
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

  it('the great hall hearth: no shared seen face planes, and the jambs carry their own stone courses (none across the fire mouth)', () => {
    const g = new THREE.Group();
    buildHallModelRaw(g, 'hall_hearth', 96, 32);
    const boxes = faceBoxes(g);
    expect(coplanarHits(boxes)).toEqual([]);
    // The jamb courses: 0.56 wide strips low on the jambs' fronts (y < 1.33); none may span the middle of the fire mouth.
    const jambCourses = boxes.filter((b) => Math.abs(b.max.x - b.min.x - 0.56) < 1e-3 && b.max.y < 1.33);
    expect(jambCourses.length).toBe(6);
    for (const b of jambCourses) expect(b.min.x > 0.5 || b.max.x < -0.5, `course at x ${b.min.x}..${b.max.x}`).toBe(true);
  });
});
