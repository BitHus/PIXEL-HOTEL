// T15D-5: the tavern front's footprint is solid for the walk (the stick and the tap-walk), its lit door cell stays open.
import { describe, expect, it } from 'vitest';
import { decodeRealm } from './codec.ts';
import { frontDoorColumn, frontWallCells, withFrontWall } from './frontWall.ts';
import { inPlot, tavernPlot } from './plots.ts';
import { newRealm } from './state.ts';
import { topSolid } from './grid.ts';
import { bodyColumns, findRealmPath, moveStep, setRealmTrunks, standable } from './walk.ts';

const SEEDS = [1, 2, 3, 777, 9001, 424242];

describe('tavern front wall (T15D-5)', () => {
  it('blocks every footprint column but the door cell; the door cell stays standable next to the doorstep', () => {
    for (const seed of SEEDS) {
      const g = decodeRealm(newRealm(seed));
      const p = tavernPlot(g);
      const door = frontDoorColumn(g)!;
      expect(inPlot(p.tavern, door.x, door.z)).toBe(true);
      expect(Math.abs(door.z - p.door.z)).toBe(1); // the door cell touches the doorstep
      setRealmTrunks(g, frontWallCells(g));
      const dy = topSolid(g, door.x, door.z) + 1;
      expect(standable(g, door.x, dy, door.z), `seed ${seed} door`).toBe(true);
      for (let z = p.tavern.z0; z < p.tavern.z0 + p.tavern.d; z++)
        for (let x = p.tavern.x0; x < p.tavern.x0 + p.tavern.w; x++) {
          if (x === door.x && z === door.z) continue;
          const y = topSolid(g, x, z) + 1;
          expect(standable(g, x, y, z), `seed ${seed} ${x},${z}`).toBe(false);
        }
    }
  });

  it('a tap-walk into the house ends outside it, the door cell is reached, and the stick stops at the wall', () => {
    const g = decodeRealm(newRealm(1));
    setRealmTrunks(g, withFrontWall(new Set(), g));
    const p = tavernPlot(g);
    const door = frontDoorColumn(g)!;
    const step = { x: p.door.x, y: topSolid(g, p.door.x, p.door.z) + 1, z: p.door.z };
    const mid = { x: p.tavern.x0 + Math.floor(p.tavern.w / 2) + 1, z: p.tavern.z0 + Math.floor(p.tavern.d / 2) };
    const aim = { ...mid, y: topSolid(g, mid.x, mid.z) + 1 };
    const inside = findRealmPath(g, step, (c) => c.x === aim.x && c.z === aim.z, aim);
    expect(inside.reached).toBe(false);
    expect(inside.path.every((c) => !inPlot(p.tavern, c.x, c.z) || (c.x === door.x && c.z === door.z))).toBe(true);
    const toDoor = findRealmPath(g, step, (c) => c.x === door.x && c.z === door.z, { x: door.x, y: step.y, z: door.z });
    expect(toDoor.reached).toBe(true);
    // The stick, one column beside the door, pushing toward the house: it never gets in.
    const dz = Math.sign(door.z - p.door.z);
    let b = { x: p.door.x + 1.5, y: step.y, z: p.door.z + 0.5 };
    for (let i = 0; i < 40; i++) b = moveStep(g, b, 0, dz * 0.1);
    expect(bodyColumns(b.x, b.z).some(([x, z]) => inPlot(p.tavern, x, z))).toBe(false);
    expect(Math.abs(b.z - (p.door.z + 0.5))).toBeGreaterThan(0.1); // it did walk up to the wall
  });

  it('a gen 2 land has no front and no wall', () => {
    const g = decodeRealm(newRealm(5, undefined, 2));
    expect(frontDoorColumn(g)).toBeNull();
    expect(frontWallCells(g).size).toBe(0);
  });
});
