// BUILT AHEAD: a model built in small steps is the same as one built at once, and the list and the memory stay small.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { FURNITURE_TYPES } from '@pixel-hotel/shared';
import { furnitureAhead, furnitureModel } from '../models.ts';
import { dropUnused, instance, instanceAhead } from './common.ts';
import { aheadList, PREBUILD_MAX, runSlice } from './prebuild.ts';
import { loadPlaygroundFurniture } from './playgroundFurniture.ts';

await loadPlaygroundFurniture();

/** Every mesh of a model with its material and all its numbers. */
function print(g: THREE.Object3D): string[] {
  const out: string[] = [];
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const look = (geo: THREE.BufferGeometry): string => Object.keys(geo.attributes).sort().map((k) => {
      let h = 0;
      const a = new Uint8Array((geo.attributes[k] as THREE.BufferAttribute).array.buffer as ArrayBuffer);
      for (const v of a) h = (Math.imul(h, 31) + v) | 0;
      return `${k}:${a.length}:${h}`;
    }).join();
    const m = o.material as THREE.MeshStandardMaterial;
    out.push([look(o.geometry), o.geometry.userData.lite ? look(o.geometry.userData.lite) : '-', m.type, m.color?.getHex(), m.roughness, m.vertexColors, o.matrix.elements.join()].join('|'));
  });
  return out;
}

describe('models built ahead (prebuild.ts)', () => {
  it('step by step gives exactly the model that is built at once, for every piece of furniture', () => {
    expect(FURNITURE_TYPES.length).toBeGreaterThan(200);
    for (const t of FURNITURE_TYPES) {
      const id = t.id;
      const steps = furnitureAhead(id)!;
      while (!runSlice(steps, () => 0));
      expect(furnitureAhead(id), id).toBeNull();
      const ahead = print(furnitureModel(id, t.w, t.d));
      // The same type under another key: a size in text that is the same number.
      const now = print(furnitureModel(id, `${t.w}.0` as unknown as number, t.d));
      expect(ahead, id).toEqual(now);
    }
  }, 240000);

  it('asked for halfway, the rest is done at once', () => {
    const build = (g: THREE.Group): void => void g.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()));
    const steps = instanceAhead('test:half', build)!;
    steps.next();
    expect(instance('test:half', build).children).toHaveLength(1);
    expect(instanceAhead('test:half', build)).toBeNull();
  });

  it('lets go of what nobody used, and keeps what was', () => {
    let built = 0;
    const build = (g: THREE.Group): void => void (built++, g.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial())));
    for (const k of ['test:a', 'test:b']) while (!runSlice(instanceAhead(k, build)!, () => 1));
    instance('test:a', build);
    dropUnused(new Set());
    instance('test:a', build);
    expect(built).toBe(2);
    instance('test:b', build);
    expect(built).toBe(3);
  });

  it('a builder that fails ahead of time is built the plain way at its first use', () => {
    let bad = true;
    const build = (): void => { if (bad) throw new Error('x'); };
    expect(() => runSlice(instanceAhead('test:bad', build)!, () => 1)).toThrow();
    bad = false;
    expect(instance('test:bad', build)).toBeInstanceOf(THREE.Group);
  });

  it('the hotbar first, then the newest, each type once, never more than the limit', () => {
    const bag = [{ typeId: 'chair', uid: 1 }, { typeId: 'stove', uid: 2 }, { typeId: 'chair', uid: 3 }, { typeId: 'rug', uid: 4 }];
    expect(aheadList(bag, [null, 'stove', 'dirt'])).toEqual(['stove', 'rug', 'chair']);
    expect(aheadList(Array.from({ length: 60 }, (_, i) => ({ typeId: `t${i}`, uid: i })), [])).toHaveLength(PREBUILD_MAX);
  });
});
