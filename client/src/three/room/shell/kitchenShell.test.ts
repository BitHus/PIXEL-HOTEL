// TAVERN LOOK 13 DEC slice 1: the kitchen shell never takes a cell (plan S2), keeps off the cellar door, stays cheap, and steps aside for
// wall items (S3). Headless: no WebGL needed (geometry only).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createRoom, roomAnnex } from '@pixel-hotel/shared';
import { innDoorCells } from '../doorCells.ts';
import { buildKitchenShell, FOOT_H, HEARTH_SPILL, kitchenLayout, RAIL_MIN, type AnnexUnits } from './kitchenShell.ts';
import { SHELL_DEPTH } from './shellKit.ts';
import { shellOnFrom } from './shellFlags.ts';

const SHAPES = ['square_shop', 'long', 'l_shape', 'plus', 'wide_hall'];

function annexOf(shape: string, level: 1 | 2 | 3): { a: AnnexUnits; doors: number[] } {
  const room = createRoom(1, 'shop', level, 1, shape);
  const r = roomAnnex(room)!;
  const a = { x0: r.x / 32, z0: r.y / 32, x1: (r.x + r.w) / 32, z1: (r.y + r.h) / 32 };
  const doors = [...innDoorCells(room)].map((k) => k.split(',').map(Number)).filter(([, row]) => row === a.z0).map(([c]) => c!);
  return { a, doors };
}

function build(a: AnnexUnits, doors: number[]) {
  const parts = { north: new THREE.Group(), west: new THREE.Group(), east: new THREE.Group(), stat: new THREE.Group(), glass: new THREE.MeshStandardMaterial() };
  const k = buildKitchenShell(a, kitchenLayout(a, doors), parts);
  return { k, parts };
}

function meshesOf(root: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) out.push(o);
  });
  return out;
}

const trisOf = (m: THREE.Mesh): number => {
  const g = m.geometry as THREE.BufferGeometry;
  return (g.index ? g.index.count : g.getAttribute('position').count) / 3;
};

describe('TAVERN LOOK kitchen shell', () => {
  it('the hearth never stands in a door column and stays inside the annex; the start tavern gets hearth + pot rail', () => {
    for (const shape of SHAPES)
      for (const level of [1, 2, 3] as const) {
        const { a, doors } = annexOf(shape, level);
        const lay = kitchenLayout(a, doors);
        for (const c of lay.hearth) {
          expect(doors, `${shape} ${level}`).not.toContain(c);
          expect(c >= a.x0 && c < a.x1, `${shape} ${level}`).toBe(true);
        }
        if (lay.rail) {
          expect(lay.rail[1] - lay.rail[0]).toBeGreaterThanOrEqual(RAIL_MIN - 1e-9);
          for (const d of doors) expect(lay.rail[1] <= d || lay.rail[0] >= d + 1, `${shape} ${level} rail`).toBe(true);
          for (const c of lay.hearth) expect(lay.rail[1] <= c || lay.rail[0] >= c + 1, `${shape} ${level} rail/hearth`).toBe(true);
        }
      }
    const start = annexOf('square_shop', 1);
    const lay = kitchenLayout(start.a, start.doors);
    expect(lay.hearth.length).toBe(3);
    expect(lay.rail).not.toBeNull();
  });

  it('never takes a cell: every part is in the wall, outward, or above head height (S2)', () => {
    for (const shape of SHAPES)
      for (const level of [1, 2, 3] as const) {
        const { a, doors } = annexOf(shape, level);
        const { parts } = build(a, doors);
        const b = new THREE.Box3();
        for (const [g, inward] of [[parts.north, (bb: THREE.Box3) => bb.max.z - a.z0], [parts.west, (bb: THREE.Box3) => bb.max.x - a.x0]] as const)
          for (const m of meshesOf(g)) {
            b.setFromObject(m);
            if (b.min.y >= 1.9) continue; // hung high (a ham, the hood's top course)
            expect(inward(b), `${shape} ${level} ${JSON.stringify((m.geometry as THREE.BufferGeometry & { parameters?: unknown }).parameters)} y${b.min.y.toFixed(2)}`).toBeLessThanOrEqual(SHELL_DEPTH + 1e-6);
          }
        // The mouth posts stand on the corners, the kerb is a floor decal under 2 cm.
        for (const m of meshesOf(parts.stat)) {
          b.setFromObject(m);
          expect(b.max.y).toBeLessThan(0.02);
        }
      }
  });

  it('stays cheap: plain palette colours only, under 4,500 triangles, two flames, one light', () => {
    const { a, doors } = annexOf('square_shop', 1);
    const { k, parts } = build(a, doors);
    let tris = 0;
    for (const g of [parts.north, parts.west, parts.east, parts.stat])
      for (const m of meshesOf(g)) {
        tris += trisOf(m);
        const mat = m.material as THREE.MeshStandardMaterial;
        if (mat !== parts.glass) expect(mat.emissive.getHex(), 'no new glowing material').toBe(0);
        expect(mat.transparent).toBe(false);
      }
    console.log(`kitchen shell: ${tris} triangles`);
    expect(tris).toBeLessThan(4500);
    expect(k.flames.length).toBe(2);
    let lights = 0;
    parts.stat.traverse((o) => {
      if (o instanceof THREE.PointLight) lights++;
    });
    expect(lights).toBe(1);
  });

  it('shelves and pans step aside for a wall item in front of them and come back (S3); a cut-away wall folds its props', () => {
    const { a, doors } = annexOf('square_shop', 1);
    const { k } = build(a, doors);
    const into = new THREE.Group();
    expect(k.yields.finish(into)).not.toBeNull();
    const boxes = k.yields.boxes;
    expect(boxes.length).toBeGreaterThan(4);
    // A banner on the west wall in front of the lower shelf (x just inside the wall, around z 2.6).
    const banner = { minX: a.x0, maxX: a.x0 + 0.15, minY: 0.9, maxY: 1.7, minZ: 2.3, maxZ: 2.9 };
    expect(k.yields.yieldTo([banner])).toBeGreaterThan(0);
    expect(k.yields.hiddenCount).toBeGreaterThan(0);
    expect(k.yields.yieldTo([])).toBe(0);
    expect(k.yields.hiddenCount).toBe(0);
    k.yields.setLowered('west', true);
    const westHidden = k.yields.hiddenCount;
    expect(westHidden).toBeGreaterThan(0);
    expect(westHidden).toBeLessThan(boxes.length); // the north wall's pans stay
    k.yields.setLowered('west', false);
    expect(k.yields.hiddenCount).toBe(0);
  });

  it('T13C-1: the hearth (mantel included) never stands over a wall item on its wall; no items = the old layout', () => {
    for (const shape of SHAPES)
      for (const level of [1, 2, 3] as const) {
        const { a, doors } = annexOf(shape, level);
        expect(kitchenLayout(a, doors, []), `${shape} ${level}`).toEqual(kitchenLayout(a, doors));
        for (let x = a.x0; x < a.x1; x += 0.25)
          for (const w of [0.75, 1, 1.25, 2]) {
            const span: [number, number] = [x, x + w];
            const lay = kitchenLayout(a, doors, [span]);
            if (!lay.hearth.length) continue;
            const h0 = lay.hearth[0]! - HEARTH_SPILL;
            const h1 = lay.hearth[2]! + 1 + HEARTH_SPILL;
            expect(span[1] <= h0 + 1e-9 || span[0] >= h1 - 1e-9, `${shape} ${level} item ${span} hearth ${lay.hearth}`).toBe(true);
            for (const c of lay.hearth) expect(doors).not.toContain(c);
          }
      }
  });

  it('K1: nothing of the oven leaves the wall line, and its foot stands inside the wall and under FOOT_H', () => {
    for (const shape of SHAPES) {
      const { a, doors } = annexOf(shape, 1);
      const p = { north: new THREE.Group(), west: new THREE.Group(), east: new THREE.Group(), stat: new THREE.Group(), foot: new THREE.Group(), glass: new THREE.MeshStandardMaterial() };
      buildKitchenShell(a, { ...kitchenLayout(a, doors), hearth: [] }, p);
      p.west.updateMatrixWorld(true);
      expect(new THREE.Box3().setFromObject(p.west).min.x, shape).toBeGreaterThanOrEqual(a.x0 - 0.21);
      const foot = new THREE.Box3().setFromObject(p.foot);
      expect(foot.isEmpty()).toBe(false);
      expect(foot.min.x).toBeGreaterThanOrEqual(a.x0 - 0.2);
      expect(foot.max.x).toBeLessThanOrEqual(a.x0 + SHELL_DEPTH);
      expect(foot.max.y).toBeLessThanOrEqual(FOOT_H + 0.011);
    }
  });

  it('?shell=0 turns the shell off', () => {
    expect(shellOnFrom('')).toBe(true);
    expect(shellOnFrom('?shell=0')).toBe(false);
    expect(shellOnFrom('?e2e&shell=off')).toBe(false);
    expect(shellOnFrom('?shell=1')).toBe(true);
  });
});
