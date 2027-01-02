// 2 JAN: a close look (pouring, the pan) reads only what can be seen, and still whitens the lamps the light pool keeps hidden.
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { seenOrLight } from './closeLook3d.ts';

it('skips hidden parts whole, but not a hidden lamp between things you see', () => {
  const scene = new THREE.Scene();
  const mk = <T extends THREE.Object3D>(o: T, name: string, parent: THREE.Object3D, visible = true): T => {
    o.name = name;
    o.visible = visible;
    parent.add(o);
    return o;
  };
  const shown = mk(new THREE.Group(), 'shown', scene);
  mk(new THREE.PointLight(), 'pooled', shown, false);
  const gone = mk(new THREE.Group(), 'gone', scene, false);
  mk(new THREE.PointLight(), 'dark', gone);
  const names: string[] = [];
  seenOrLight(scene, (o) => void names.push(o.name));
  expect(names).toEqual(['', 'shown', 'pooled']);
});
