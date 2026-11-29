// 3D outdoors: small shared pieces for the farm and the lakeside (a seeded hash, a round leafy tree, grass tufts, butterflies,
// fireflies). Code-made models only, colours from kit.ts. No rules here.
import * as THREE from 'three';
import { ball, box, cyl, hex, mat } from '../kit.ts';


/** A stable 0..1 hash of two integers (the same cell always gets the same tuft, flower, lily pad). */
export function hash2(a: number, b: number, salt = 0): number {
  let h = (a * 374761393 + b * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** A chunky round leafy tree (trunk + three crown blobs). y = 0 at its foot; about 2.3 units tall at s = 1. */
export function leafyTree(s = 1, tone = 0): THREE.Group {
  const t = new THREE.Group();
  cyl(t, 0.13 * s, 0.2 * s, 1.0 * s, 'walnut', 0, 0, 0, 7);
  cyl(t, 0.24 * s, 0.3 * s, 0.12 * s, 'walnut', 0, 0, 0, 7);
  const crown = new THREE.Group();
  crown.name = 'crown';
  const leaf = tone % 2 ? 'forest' : 'green';
  ball(crown, 0.62 * s, leaf, 0, 1.45 * s, 0, 1);
  ball(crown, 0.45 * s, 'forest', 0.38 * s, 1.2 * s, 0.2 * s, 1);
  ball(crown, 0.42 * s, tone % 3 ? 'lime' : 'green', -0.3 * s, 1.85 * s, -0.1 * s, 1);
  t.add(crown);
  return t;
}

/** Grass tufts as ONE instanced mesh: a few blades per given spot. */
export function tuftMesh(spots: readonly { x: number; z: number; k: number }[]): THREE.InstancedMesh {
  const geo = new THREE.ConeGeometry(0.05, 0.22, 4);
  geo.translate(0, 0.11, 0);
  const m = new THREE.InstancedMesh(geo, mat('green'), Math.max(1, spots.length * 3));
  const mx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  let i = 0;
  for (const s of spots) {
    for (let b = 0; b < 3; b++) {
      e.set((b - 1) * 0.35, s.k * 6, 0);
      q.setFromEuler(e);
      mx.compose(new THREE.Vector3(s.x + (b - 1) * 0.05, 0, s.z), q, new THREE.Vector3(1, 0.7 + s.k * 0.7, 1));
      m.setMatrixAt(i, mx);
      m.setColorAt(i, new THREE.Color(hex(b === 1 ? 'lime' : 'green')));
      i++;
    }
  }
  m.count = i;
  m.receiveShadow = true;
  return m;
}

/** Little flowers as ONE instanced mesh (a coloured blob on a stem height). */
export function flowerMesh(spots: readonly { x: number; z: number; k: number }[]): THREE.InstancedMesh {
  const geo = new THREE.IcosahedronGeometry(0.06, 0);
  const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.8 }), Math.max(1, spots.length));
  const colours = ['white', 'butter', 'orchid', 'sky', 'red'] as const;
  const mx = new THREE.Matrix4();
  spots.forEach((s, i) => {
    mx.makeTranslation(s.x, 0.14, s.z);
    m.setMatrixAt(i, mx);
    m.setColorAt(i, new THREE.Color(hex(colours[Math.floor(s.k * colours.length)]!)));
  });
  m.count = spots.length;
  return m;
}

interface Flyer {
  root: THREE.Group;
  wings: THREE.Mesh[];
  phase: number;
  home: THREE.Vector3;
  range: number;
}

/** Butterflies (day) or dragonflies wandering around a home point; update(t) flaps and moves them. */
export class Flyers {
  readonly group = new THREE.Group();
  private readonly list: Flyer[] = [];

  constructor(homes: readonly { x: number; z: number }[], colours: readonly string[], range = 2, height = 0.8) {
    const wingGeo = new THREE.PlaneGeometry(0.14, 0.1);
    wingGeo.translate(0.07, 0, 0);
    homes.forEach((h, i) => {
      const root = new THREE.Group();
      const m = new THREE.MeshStandardMaterial({ color: colours[i % colours.length], side: THREE.DoubleSide, roughness: 0.8 });
      const wings = [0, 1].map((w) => {
        const wing = new THREE.Mesh(wingGeo, m);
        wing.rotation.y = w ? Math.PI : 0;
        root.add(wing);
        return wing;
      });
      box(root, 0.03, 0.03, 0.12, 'outline', 0, -0.015, 0, 0);
      this.list.push({ root, wings, phase: i * 1.9, home: new THREE.Vector3(h.x, height, h.z), range });
      this.group.add(root);
    });
  }

  update(t: number): void {
    for (const f of this.list) {
      const a = t * 0.5 + f.phase;
      f.root.position.set(f.home.x + Math.sin(a) * f.range, f.home.y + Math.sin(t * 2.3 + f.phase) * 0.15, f.home.z + Math.sin(a * 1.3 + 1) * f.range * 0.7);
      f.root.rotation.y = Math.atan2(Math.cos(a), Math.cos(a * 1.3 + 1) * 1.3);
      const flap = Math.sin(t * 18 + f.phase) * 0.9;
      f.wings[0]!.rotation.z = flap;
      f.wings[1]!.rotation.z = -flap;
    }
  }
}

/** Fireflies: small glowing dots that drift and blink (shown at night). */
export class Fireflies {
  readonly group = new THREE.Group();
  private readonly dots: { m: THREE.Mesh; x: number; z: number; ph: number }[] = [];

  constructor(area: { x0: number; z0: number; x1: number; z1: number }, n: number, salt = 0) {
    const geo = new THREE.SphereGeometry(0.035, 6, 4);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, mat('butter', 3));
      const x = area.x0 + hash2(i, 1, salt) * (area.x1 - area.x0);
      const z = area.z0 + hash2(i, 2, salt) * (area.z1 - area.z0);
      this.dots.push({ m, x, z, ph: i * 2.1 });
      this.group.add(m);
    }
  }

  update(t: number): void {
    for (const d of this.dots) {
      d.m.position.set(d.x + Math.sin(t * 0.4 + d.ph) * 0.6, 0.5 + Math.sin(t * 0.9 + d.ph) * 0.3, d.z + Math.cos(t * 0.33 + d.ph) * 0.6);
      d.m.scale.setScalar(Math.max(0.05, Math.sin(t * 1.7 + d.ph)));
    }
  }
}
