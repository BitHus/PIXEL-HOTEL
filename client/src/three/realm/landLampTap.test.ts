// 28 DEC (play test): a tap on the way lantern sent the doll to the ground behind it, where it was painted over the post: it seemed to
// stand on top. A tap means the lantern's foot on your side, and the post is drawn after the doll.
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { createLandLamp3d, LAMP_LIGHT_Y } from './landLamp3d.ts';

const at = { x: 10, y: 5, z: 10 };
const aimAt = (p: THREE.Vector3, from: THREE.Vector3): THREE.Ray => new THREE.Ray(from, p.clone().sub(from).normalize());

it('a tap on the post or the lantern gives the cell at its foot on the side of the eye', () => {
  const scene = new THREE.Scene();
  const lamp = createLandLamp3d(scene, () => false);
  const eye = new THREE.Vector3(30, 25, 30);
  const post = new THREE.Vector3(10, 7.5, 10);
  expect(lamp.tapped(aimAt(post, eye))).toBeNull(); // not there yet
  lamp.place(at, { x: 14, z: 10 }, false);
  expect(lamp.tapped(aimAt(post, eye))?.cell).toEqual({ x: 10, y: 4, z: 10 });
  expect(lamp.tapped(aimAt(post, new THREE.Vector3(-10, 25, 30)))?.cell).toEqual({ x: 9, y: 4, z: 10 });
  expect(lamp.tapped(aimAt(new THREE.Vector3(10.82, 5 + LAMP_LIGHT_Y, 10), eye))?.cell).toEqual({ x: 10, y: 4, z: 10 });
  expect(lamp.tapped(aimAt(new THREE.Vector3(13, 5, 10), eye))).toBeNull();
  lamp.place(null, { x: 0, z: 0 }, false);
  expect(lamp.tapped(aimAt(post, eye))).toBeNull();
});

it('is drawn after the doll', () => {
  const scene = new THREE.Scene();
  createLandLamp3d(scene, () => false);
  for (const m of scene.children[0]!.children) if (m instanceof THREE.Mesh) expect(m.renderOrder).toBeGreaterThan(2);
});
