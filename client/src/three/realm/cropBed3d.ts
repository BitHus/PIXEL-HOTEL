import * as THREE from 'three';
import { isFoodSeed, parseRealmKey, type Plant, type RealmCell } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';

const soil = new THREE.Color(hex('walnut'));
const ridge = new THREE.Color(hex('oak'));
const plank = new THREE.Color(hex('sand'));
const endGrain = new THREE.Color(hex('cream'));
const wood = new THREE.Color(hex('oak')).lerp(soil, 0.35);
const bedMaterial = new THREE.MeshStandardMaterial({ vertexColors: true });

/** Flat, translucent insets on the soil. Reuse them across plantings. */
export function bedHighlights(scene: THREE.Scene) {
  const marks: THREE.Mesh[] = [];
  const geometry = new THREE.PlaneGeometry(0.82, 0.82).rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({ color: 0x54ffbc, transparent: true, opacity: 0.53, depthWrite: false });
  return (cells: readonly RealmCell[]) => {
    while (marks.length < cells.length) {
      const mark = new THREE.Mesh(geometry, material);
      scene.add(mark);
      marks.push(mark);
    }
    marks.forEach((mark, i) => {
      const c = cells[i];
      mark.visible = !!c;
      if (c) mark.position.set(c.x + 0.5, c.y + 1.03, c.z + 0.5);
    });
  };
}

/** One unpickable surface for the whole field. Shared edges disappear when the next crop goes in. */
export class CropBeds {
  private signature = '';
  private mesh: THREE.Mesh | null = null;
  constructor(private parent: THREE.Group) {}

  set(plants: Readonly<Record<string, Plant>>): void {
    const hosts = Object.keys(plants).filter(k => isFoodSeed(plants[k]!.seed)).sort();
    const sig = hosts.join('|');
    if (sig === this.signature) return;
    this.signature = sig;
    if (this.mesh) {
      this.mesh.removeFromParent();
      this.mesh.geometry.dispose();
      this.mesh = null;
    }
    if (!hosts.length) return;

    const cells = new Set(hosts);
    const xyz: number[] = [], rgb: number[] = [];
    for (const host of hosts) {
      const c = parseRealmKey(host);
      if (!c) continue;
      const { x, y, z } = c;
      const beyond = (dx: number, dz: number) => !cells.has([x + dx, y, z + dz].join(','));
      const west = beyond(-1, 0), east = beyond(1, 0), north = beyond(0, -1), south = beyond(0, 1);
      const top = y + 1;
      const face = (colour: THREE.Color, ...vertices: number[]) => {
        xyz.push(...vertices);
        for (let i = 0; i < 6; i++) rgb.push(colour.r, colour.g, colour.b);
      };
      const tile = (a: number, b: number, w: number, d: number, height: number, colour: THREE.Color) => {
        const l = x + a, r = l + w, t = z + b, end = t + d, h = top + height;
        face(colour, l,h,t, l,h,end, r,h,t, r,h,t, l,h,end, r,h,end);
      };
      // The ambient soil and low ridges sit below the wet patch. Turn the furrows with a single-file north/south row.
      tile(0, 0, 1, 1, 0.004, soil);
      const alongZ = west && east && (!north || !south);
      for (const offset of [0.105, 0.395, 0.685]) {
        if (alongZ) tile(offset, 0, 0.21, 1, 0.009, ridge);
        else tile(0, offset, 1, 0.21, 0.009, ridge);
      }
      // A low timber frame follows only the exposed edges. Cut posts hold its corners. Never extend onto another cell.
      const rail = (a: number, b: number, w: number, d: number, post = false) => {
        const height = post ? 0.225 : 0.115;
        const l = x + a, r = l + w, t = z + b, end = t + d, h = top + height;
        tile(a, b, w, d, height, post ? endGrain : plank);
        const wall = (x1: number, z1: number, x2: number, z2: number) =>
          face(post ? soil : wood, x1,top,z1, x2,top,z2, x2,h,z2, x1,top,z1, x2,h,z2, x1,h,z1);
        if (post || w < d) {
          wall(l, t, l, end);
          wall(r, end, r, t);
        }
        if (post || w > d) {
          wall(l, end, r, end);
          wall(r, t, l, t);
        }
        if (post) tile(a + 0.05, b + 0.05, 0.08, 0.08, height + 0.004, wood);
      };
      const peg = 0.18, edge = 0.11;
      for (const left of [true, false]) {
        if (left ? !west : !east) continue;
        const b = north ? peg : 0;
        rail(left ? 0 : 1 - edge, b, edge, 1 - b - (south ? peg : 0));
        if (north) rail(left ? 0 : 1 - peg, 0, peg, peg, true);
        if (south) rail(left ? 0 : 1 - peg, 1 - peg, peg, peg, true);
      }
      const a = west ? peg : 0;
      const width = 1 - a - (east ? peg : 0);
      if (north) rail(a, 0, width, edge);
      if (south) rail(a, 1 - edge, width, edge);
    }
    if (!xyz.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
    geo.computeVertexNormals();
    this.mesh = new THREE.Mesh(geo, bedMaterial);
    this.mesh.name = 'cropBeds';
    this.mesh.receiveShadow = true;
    this.parent.add(this.mesh);
  }
}
