import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { checkGeometry, type GeoCheck, type GeoOptions } from './geometryCheck.ts';
import { familyFindings, modelFindings } from './geometryFamilies.ts';

const RED = new THREE.MeshStandardMaterial({ color: '#c03030' });
const BLUE = new THREE.MeshStandardMaterial({ color: '#3030c0' });
const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material = RED): THREE.Mesh => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y + h / 2, z);
  return o;
};
const model = (...parts: THREE.Object3D[]): THREE.Group => new THREE.Group().add(...parts);
const kinds = (g: THREE.Object3D, o?: GeoOptions): GeoCheck[] => checkGeometry(g, o).map((f) => f.check);
const table = (): THREE.Mesh[] => [box(1, 0.1, 1, 0, 0.5, 0), box(0.1, 0.5, 0.1, 0.4, 0, 0.4), box(0.1, 0.5, 0.1, -0.4, 0, -0.4)];

describe('geometry check', () => {
  it('a joined model has no findings, wherever it stands', () => {
    const g = model(...table());
    expect(checkGeometry(g)).toEqual([]);
    g.position.set(5, 3, 1);
    g.rotation.y = 1;
    expect(checkGeometry(g)).toEqual([]);
  });

  it('finds a loose part, with its place and distance', () => {
    const [f, ...rest] = checkGeometry(model(...table(), box(0.1, 0.1, 0.1, 0.2, 0.8, 0)));
    expect(rest).toEqual([]);
    expect(f).toMatchObject({ check: 'floating', at: [0.2, 0.85, 0], size: 0.2 });
  });

  it('a near miss is a gap; crossing rods and a part inside another are joined', () => {
    expect(kinds(model(...table(), box(0.1, 0.1, 0.1, 0, 0.62, 0)))).toEqual(['gap']);
    const rod = (r: 'x' | 'z'): THREE.Mesh => {
      const o = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 6), RED);
      o.rotation[r] = Math.PI / 2;
      return o;
    };
    expect(kinds(model(rod('x'), rod('z')), { base: 'none' })).toEqual([]);
    expect(kinds(model(box(1, 1, 1, 0, 0, 0), box(0.2, 0.2, 0.2, 0, 0.4, 0)), { base: 'none' })).toEqual([]);
  });

  it('a leg that stops short of the floor or of the top', () => {
    expect(kinds(model(...table(), box(0.1, 0.485, 0.1, -0.4, 0.015, 0.4)))).toEqual(['gap']);
    expect(kinds(model(...table(), box(0.1, 0.47, 0.1, -0.4, 0, 0.4)))).toEqual(['gap']);
  });

  it('finds an open end you can look into, not one that is covered or double sided', () => {
    const tube = (m: THREE.Material = RED): THREE.Mesh => {
      const o = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.5, 12, 1, true), m);
      o.position.y = 0.25;
      return o;
    };
    expect(kinds(model(tube()))).toEqual(['hole']);
    expect(kinds(model(tube(), box(0.7, 0.1, 0.7, 0, 0.5, 0)))).toEqual([]);
    expect(kinds(model(tube(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }))))).toEqual([]);
  });

  it('a mirrored part is fine, an inside-out one is a hole', () => {
    const m = box(1, 1, 1, 0, 0, 0);
    m.scale.x = -1;
    expect(kinds(model(m))).toEqual([]);
    const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    g.setIndex([...g.index!.array].reverse());
    expect(kinds(model(new THREE.Mesh(g, RED)))).toContain('hole');
  });

  it('two colours in one visible plane fight; the same colour, a hidden plane and a 4 mm step do not', () => {
    const slab = box(1, 0.2, 1, 0, 0, 0);
    expect(kinds(model(slab, box(0.4, 0.1, 0.4, 0, 0.1, 0, BLUE)))).toEqual(['fight']);
    expect(kinds(model(slab, box(0.4, 0.1, 0.4, 0, 0.1, 0)))).toEqual([]);
    expect(kinds(model(slab, box(0.4, 0.1, 0.4, 0, 0.104, 0, BLUE)))).toEqual([]);
    expect(kinds(model(slab, box(0.4, 0.1, 0.4, 0, 0.1, 0, BLUE), box(1, 0.2, 1, 0, 0.2, 0)))).toEqual([]);
  });

  it('under the floor, hanging above it, and on a wall', () => {
    expect(kinds(model(box(1, 0.5, 1, 0, -0.1, 0)))).toEqual(['below']);
    expect(kinds(model(box(1, 0.5, 1, 0, 0.1, 0)))).toEqual(['lifted']);
    expect(kinds(model(box(1, 0.5, 0.1, 0, 0.6, 0)), { base: 'wall' })).toEqual([]);
  });

  it('the allow list takes away only what it names', () => {
    const g = model(...table(), box(0.1, 0.1, 0.1, 0.2, 0.8, 0), box(0.1, 0.1, 0.1, -0.2, 0.9, 0));
    expect(kinds(g, { allow: [{ check: 'floating', near: [0.2, 0.85, 0], why: 'test' }] })).toEqual(['floating']);
    expect(kinds(g, { allow: [{ check: 'floating', why: 'test' }] })).toEqual([]);
  });
});

describe('model families', () => {
  it('an unknown model is an error, not a clean one', () => expect(() => modelFindings('tool', 'nope')).toThrow());
  it('drinks have nothing loose, no holes and stand on the table', () => expect(familyFindings('drink', undefined, ['floating', 'hole', 'below', 'lifted'])).toEqual([]));
  it('dishes and fish have no loose parts far off, no flicker and nothing under the plate', () => {
    expect([...familyFindings('dish', undefined, ['floating', 'hole', 'fight', 'below', 'lifted']), ...familyFindings('fish', undefined, ['floating', 'fight'])]).toEqual([]);
  }, 90_000);
}, 30_000);
