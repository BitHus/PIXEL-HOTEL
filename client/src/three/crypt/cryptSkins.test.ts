import { expect, it } from 'vitest';
import { Box3, SkinnedMesh } from 'three';
import { createMob } from '../mobs/createMob.ts';
import { HIT } from '../mobs/mobKit.ts';
import { cryptSkins } from './cryptSkins.ts';
import { FoeRim3d } from './foeRim3d.ts';

it.each(['bog_slime', 'ash_bowman'] as const)('%s keeps one animated skin and an independent pose', kind => {
  const mob = createMob(kind, { standout: true }, cryptSkins[kind]);
  const peer = createMob(kind, {}, cryptSkins[kind]);
  const body = mob.root.getObjectByProperty('isSkinnedMesh', true) as SkinnedMesh;
  const other = peer.root.getObjectByProperty('isSkinnedMesh', true) as SkinnedMesh;
  expect(body.geometry).toBe(other.geometry);
  expect(body.skeleton).not.toBe(other.skeleton);
  expect(body.geometry.index!.count / 3).toBeLessThanOrEqual(2500);
  const bounds = () => {
    mob.root.updateMatrixWorld(true);
    return new Box3().setFromObject(body, true);
  };
  const start = bounds();
  expect(start.max.y).toBeCloseTo(mob.height, 0);
  mob.update({ t: 0.1, move: 1 });
  expect(bounds().equals(start)).toBe(false);
  mob.update({ t: 1, strike: HIT });
  expect(bounds().equals(start)).toBe(false);
  const rim = new FoeRim3d(mob.root);
  rim.update(1, 1, false);
  expect((body.getObjectByName('foe-rim') as SkinnedMesh).skeleton).toBe(body.skeleton);
  rim.dispose();
  mob.update({ t: 2, death: 0.86 });
  expect(bounds().max.y).toBeLessThan(start.max.y);
  mob.update({ t: 0 });
  expect(bounds().max.distanceTo(start.max)).toBeLessThan(0.001);
  mob.dispose();
  peer.dispose();
});
