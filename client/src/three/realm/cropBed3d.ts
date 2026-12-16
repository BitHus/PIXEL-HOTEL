import * as THREE from 'three';
import { isFoodSeed, parseRealmKey, type Plant } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';

const soil = new THREE.Color(hex('walnut'));
const ridge = new THREE.Color(hex('oak'));
const plank = new THREE.Color(hex('tan'));
const wood = new THREE.Color(hex('clay'));
const bedMaterial = new THREE.MeshStandardMaterial({ vertexColors: true });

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
      const {x,y,z} = c;
      const tile = (a: number, b: number, w: number, d: number, height: number, colour: THREE.Color) => {
        const l = x + a, r = l + w, t = z + b, end = t + d, h = y + 1 + height;
        xyz.push(l,h,t, l,h,end, r,h,t, r,h,t, l,h,end, r,h,end);
        for (let i=0; i<6; i++) rgb.push(colour.r,colour.g,colour.b);
      };
      tile(0,0,1,1,0.004,soil);
      for (const d of [0.12,0.4,0.68]) tile(0,d,1,0.19,0.009,ridge);
      for (const side of [-1,1]) {
        if (!cells.has([x+side,y,z].join(','))) tile(side < 0 ? 0 : 0.92,0,0.08,1,0.026,wood);
        if (!cells.has([x,y,z+side].join(','))) tile(0,side < 0 ? 0 : 0.93,1,0.07,0.023,plank);
      }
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
