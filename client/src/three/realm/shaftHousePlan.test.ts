import { describe, expect, it } from 'vitest';
import { MINE_UNLOCK_LEVEL, newRealm, protectedPlot, tavernPlot } from '@pixel-hotel/shared';
import { gridOf } from './realmSync.ts';
import { portalStep, PORTAL_USE_R } from './realmPortal.ts';
import { edgeCell, FACES, faceOpen, mineLockText, shaftPlan } from './shaftHousePlan.ts';
import { groundY } from './tavernFrontPlan.ts';

const SEEDS = [1, 2, 3, 12345, 777, 9001, 424242, 31337, 5, 99];

describe('shaft house plan (W7)', () => {
  it('stands on the shaft plot; both doors are on its edge, on different perpendicular faces', () => {
    for (const seed of SEEDS) {
      const g = gridOf(newRealm(seed));
      const p = shaftPlan(g);
      expect(p.plot).toEqual(tavernPlot(g).shaft);
      for (const d of [p.mineDoor, p.cryptDoor]) {
        expect(protectedPlot(g, d.x, d.z)).toBe('shaft');
        expect(d.y).toBe(Math.max(0, groundY(g, d.x, d.z)));
      }
      const m = FACES[p.mineFace];
      const c = FACES[p.cryptFace];
      expect(m.dx * c.dx + m.dz * c.dz).toBe(0);
      expect(p.baseY).toBe(p.mineDoor.y);
      expect(p.minY).toBeLessThanOrEqual(p.baseY);
    }
  });
  it('the doors open onto free land outside every plot (faceOpen) on these lands', () => {
    for (const seed of SEEDS) {
      const g = gridOf(newRealm(seed));
      const p = shaftPlan(g);
      const t = tavernPlot(g);
      expect(faceOpen(g, p.plot, p.mineFace, [t.tavern, t.pond])).toBe(true);
      const out = { x: p.mineDoor.x + FACES[p.mineFace].dx, z: p.mineDoor.z + FACES[p.mineFace].dz };
      expect(protectedPlot(g, out.x, out.z)).toBeNull();
    }
  });
  it('cryptSide is the hut-local side of the crypt face for every mine face', () => {
    for (const seed of SEEDS) {
      const p = shaftPlan(gridOf(newRealm(seed)));
      const yaw = FACES[p.mineFace].yaw;
      // local (side, 0) turned by yaw about y
      const x = p.cryptSide * Math.cos(yaw);
      const z = -p.cryptSide * Math.sin(yaw);
      expect(Math.round(x) + 0).toBe(FACES[p.cryptFace].dx);
      expect(Math.round(z) + 0).toBe(FACES[p.cryptFace].dz);
    }
  });
  it('edgeCell is the middle of the face row of a 3 x 3 plot', () => {
    const plot = { x0: 10, z0: 20, w: 3, d: 3 };
    expect(edgeCell(plot, 'south')).toEqual({ x: 11, z: 22 });
    expect(edgeCell(plot, 'north')).toEqual({ x: 11, z: 20 });
    expect(edgeCell(plot, 'east')).toEqual({ x: 12, z: 21 });
    expect(edgeCell(plot, 'west')).toEqual({ x: 10, z: 21 });
  });
  it('walking from outside into the mine door fires it once; the middle of the hut does not', () => {
    const g = gridOf(newRealm(12345));
    const p = shaftPlan(g);
    const F = FACES[p.mineFace];
    const d = p.mineDoor;
    const outside = { x: d.x + 0.5 + F.dx * 1.2, y: d.y, z: d.z + 0.5 + F.dz * 1.2 };
    expect(portalStep(true, outside, d).fire).toBe(false);
    const step = { x: d.x + 0.5 + F.dx * 0.6, y: d.y, z: d.z + 0.5 + F.dz * 0.6 };
    const st = portalStep(true, step, d);
    expect(st.fire).toBe(true);
    expect(portalStep(st.armed, step, d).fire).toBe(false);
    const mid = { x: d.x + 0.5 - F.dx, z: d.z + 0.5 - F.dz };
    expect(Math.hypot(mid.x - (p.cryptDoor.x + 0.5), mid.z - (p.cryptDoor.z + 0.5))).toBeGreaterThan(PORTAL_USE_R);
    expect(Math.hypot(mid.x - (d.x + 0.5), mid.z - (d.z + 0.5))).toBeGreaterThan(PORTAL_USE_R);
  });
  it('mine lock text matches the Travel card words', () => {
    expect(mineLockText(MINE_UNLOCK_LEVEL - 1)).toBe(`Level ${MINE_UNLOCK_LEVEL - 1} of ${MINE_UNLOCK_LEVEL}. Serve guests to level up.`);
    expect(mineLockText(MINE_UNLOCK_LEVEL)).toBeNull();
  });
});
