import { describe, expect, it } from 'vitest';
import { Box3, Mesh, MeshStandardMaterial, BoxGeometry, Group, Ray, Texture, Vector3 } from 'three';
import { thingCue } from '../core/cueShapes.ts';
import { STALL_SELLER, plainStall, withPicture } from './fishStall3d.ts';
import { nearerThing } from './fishmonger3d.ts';

describe('a tap by the fish stall', () => {
  // The stall at the origin, the finger's ray comes down from the front (+z).
  const from = new Vector3(0, 8, 10);
  const ray = new Ray(from, new Vector3(0, 1, 0.5).sub(from).normalize());
  const stallAt = 11.3;
  const tree = (z: number, x = 0) => thingCue('tree', x, z, 0.5, 1.7, 'axe', { quiet: true });
  it('a tree or a bench in front of the stall takes the tap, one behind it or beside it does not', () => {
    expect(nearerThing(ray, stallAt, [tree(1.2)], [])).toBe(true);
    expect(nearerThing(ray, stallAt, [tree(-0.5)], [])).toBe(false);
    expect(nearerThing(ray, stallAt, [tree(1.2, 3)], [])).toBe(false);
    expect(nearerThing(ray, stallAt, [], [{ x: 0, z: 1.2, hw: 0.8, hd: 0.8, h: 1.4 }])).toBe(true);
    expect(nearerThing(ray, stallAt, [], [])).toBe(false);
  });
});

describe('the stall when its file does not come', () => {
  it('a file without its picture counts as not loaded', () => {
    const mat = new MeshStandardMaterial();
    const m = new Mesh(new BoxGeometry(), mat);
    m.name = 'fish-stall';
    const scene = new Group().add(m);
    expect(() => withPicture(scene)).toThrow(/picture/);
    mat.map = new Texture();
    expect(withPicture(scene)).toBe(scene);
    expect(() => withPicture(new Group())).toThrow();
  });
  it('a plain stall stands there: a counter, a roof and the step under the seller, inside the same cells', () => {
    const g = plainStall();
    const box = new Box3().setFromObject(g);
    expect(box.min.y).toBeCloseTo(0);
    expect(box.max.y).toBeGreaterThan(2);
    expect(box.max.y).toBeLessThan(2.5);
    expect(Math.max(-box.min.x, box.max.x)).toBeLessThan(1.6);
    expect(Math.max(-box.min.z, box.max.z)).toBeLessThan(1.2);
    const down = new Ray(new Vector3(STALL_SELLER.x, 1, STALL_SELLER.z), new Vector3(0, -1, 0));
    const mesh = g.children[0] as Mesh;
    let top = -1;
    const p = mesh.geometry.getAttribute('position');
    const index = mesh.geometry.index!;
    const [a, b, c, hit] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    for (let i = 0; i < index.count; i += 3) {
      a.fromBufferAttribute(p as never, index.getX(i));
      b.fromBufferAttribute(p as never, index.getX(i + 1));
      c.fromBufferAttribute(p as never, index.getX(i + 2));
      if (down.intersectTriangle(a, b, c, true, hit)) top = Math.max(top, hit.y);
    }
    expect(top).toBeCloseTo(STALL_SELLER.step);
    expect((plainStall().children[0] as Mesh).geometry).toBe(mesh.geometry);
  });
});
