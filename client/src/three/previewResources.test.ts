import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { BarLooks3d } from './tavern/barLooks3d.ts';
import { clearPile } from './tavern/claw3d.ts';
import { ThumbCache } from './charMaker/thumbs3d.ts';
import { buildCoin } from './crypt/cryptModels.ts';

it('releases old gauges and bottles on rebuild and hide, keeping the shared materials', () => {
  const scene = new THREE.Scene();
  const bar = new BarLooks3d(scene, {
    items: [{ uid: 7, typeId: 'tap_stand', facing: 'down' }, { uid: 8, typeId: 'bar', facing: 'down' }],
    centreOf: () => ({ x: 0, y: 0 }),
  } as never);
  const sync = (mugs: number) => bar.sync({ taps: [{ standUid: 7, slot: 0, drink: 'root_ale', mugs }] }, [{ id: 'root_ale', on: true }] as never[]);
  const materialDisposed = vi.fn();
  const materials = new Set<THREE.Material>();
  const watch = () => {
    const calls: ReturnType<typeof vi.fn>[] = [];
    scene.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      const disposed = vi.fn();
      o.geometry.addEventListener('dispose', disposed);
      o.material.addEventListener('dispose', materialDisposed);
      materials.add(o.material);
      calls.push(disposed);
    });
    expect(calls).toHaveLength(6);
    return calls;
  };
  sync(9);
  const first = watch();
  sync(9);
  first.forEach(fn => expect(fn).not.toHaveBeenCalled());
  sync(8);
  first.forEach(fn => expect(fn).toHaveBeenCalledOnce());
  const next = watch();
  bar.setVisible(false);
  next.forEach(fn => expect(fn).toHaveBeenCalledOnce());
  materials.forEach(m => m.removeEventListener('dispose', materialDisposed));
  expect(materialDisposed).not.toHaveBeenCalled();
});

it('clears nested claw rings and filler buffers while preserving shared furniture and filler materials', () => {
  const mesh = () => new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
  const prize = mesh();
  const rings = [mesh(), mesh()];
  const fill = new THREE.InstancedMesh(new THREE.SphereGeometry(), new THREE.MeshBasicMaterial(), 1);
  const pile = new THREE.Group().add(new THREE.Group().add(prize, ...rings), fill);
  const watch = (resource: { dispose(): void }) => vi.spyOn(resource, 'dispose');
  const shared = [prize.geometry, prize.material, fill.material].map(watch);
  const calls = [fill, fill.geometry, ...rings.flatMap(r => [r.geometry, r.material])].map(watch);
  clearPile(pile, rings);
  expect(pile.children).toHaveLength(0);
  expect(rings).toHaveLength(0);
  calls.forEach(fn => expect(fn).toHaveBeenCalledOnce());
  shared.forEach(fn => expect(fn).not.toHaveBeenCalled());
});

it('keeps the most recently viewed clothing pictures within the cache limit', () => {
  const cache = new ThumbCache(2);
  cache.set('a', 'first');
  cache.set('b', 'second');
  expect(cache.get('a')).toBe('first');
  cache.set('c', 'third');
  expect(cache.get('b')).toBeUndefined();
  expect(cache.get('a')).toBe('first');
  expect(cache.get('c')).toBe('third');
});

it('crypt coins move independently and share the same buffers and material', () => {
  const a = buildCoin();
  const b = buildCoin();
  a.position.x = 2;
  expect(b.position.x).toBe(0);
  const first = a.children[0] as THREE.Mesh;
  const second = b.children[0] as THREE.Mesh;
  expect(first).not.toBe(second);
  expect(first.geometry).toBe(second.geometry);
  expect(first.material).toBe(second.material);
});
