import { expect, it } from 'vitest';
import { Box3, SkinnedMesh, Vector3 } from 'three';
import { createMob } from '../mobs/createMob.ts';
import { HIT } from '../mobs/mobKit.ts';
import { cryptSkins } from './cryptSkins.ts';
import { FoeRim3d } from './foeRim3d.ts';

it.each(['bog_slime', 'ash_bowman', 'bite_book', 'ink_spirit'] as const)('%s keeps one animated skin and an independent pose', kind => {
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

it('LIBRARY FOES: the eyes can shut, and without its skin there is no such mob', () => {
  for (const kind of ['bite_book', 'ink_spirit'] as const) {
    const mob = createMob(kind, { standout: true }, cryptSkins[kind]);
    const lid = (mob.root.getObjectByProperty('isSkinnedMesh', true) as SkinnedMesh).geometry.getAttribute('aLid');
    const n = Array.from({ length: lid.count }, (_, i) => lid.getY(i)).filter((v) => v === 1).length;
    expect(n, kind).toBeGreaterThan(60);
    expect(n, kind).toBeLessThan(lid.count * 0.4);
    expect(() => createMob(kind)).toThrow();
  }
});

it('the book holds its mouth open through the whole flight and claps it shut after; asleep it lies shut on the floor', () => {
  const mob = createMob('bite_book', {}, cryptSkins.bite_book);
  const jaw = mob.root.getObjectByName('Kaak')!;
  const open = (): number => -jaw.rotation.x;
  mob.update({ t: 1 });
  const rest = open();
  for (let t = 1.05; t < 1.5; t += 0.05) mob.update({ t, rush: 1 });
  expect(open()).toBeGreaterThan(rest + 0.25);
  mob.update({ t: 1.55 });
  expect(open()).toBeLessThan(rest);
  mob.update({ t: 3, sleep: 1 });
  expect(Math.abs(open())).toBeLessThan(0.01);
  mob.root.updateMatrixWorld(true);
  const low = new Box3().setFromObject(mob.root.getObjectByProperty('isSkinnedMesh', true)!, true).min.y;
  expect(Math.abs(low)).toBeLessThan(0.06);
});

it("the ink comes down exactly on the rule's spot, at the rule's moment", () => {
  const mob = createMob('ink_spirit', {}, cryptSkins.ink_spirit);
  const blot = mob.root.getObjectByName('Spat')!;
  const at = (): Vector3 => {
    mob.root.updateMatrixWorld(true);
    return blot.getWorldPosition(new Vector3());
  };
  mob.update({ t: 1, windup: 0.3, reach: 3 });
  expect(blot.scale.x).toBeLessThan(0.01); // still in the quill
  mob.update({ t: 1.4, windup: 0.7, reach: 3 });
  expect(blot.scale.x).toBeGreaterThan(1);
  expect(at().y).toBeGreaterThan(0.6);
  mob.update({ t: 1.8, windup: 1, strike: HIT - 0.0001, reach: 3 });
  expect(at().z).toBeCloseTo(3, 1);
  expect(at().y).toBeLessThan(0.15);
  mob.update({ t: 1.9, strike: 0.5 });
  expect(blot.scale.x).toBeLessThan(0.01);
});
