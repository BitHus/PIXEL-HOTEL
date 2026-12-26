// RT4 CRYPT FLOOR MOODS: the floating particles of a floor's mood (dust, drips, spores, snow, embers; cryptMood.ts MOTE_SPECS) in a
// box around the avatar. ONE THREE.Points (1 draw call, no triangles), square pixel motes; they wrap around the box so they never run
// out. Reduced motion: they hang still. Draw only.
import * as THREE from 'three';
import type { MoteKind } from '@pixel-hotel/shared';
import { MOTE_SPECS } from './cryptMood.ts';

const MAX = 64;
/** Half width (x, z) and height of the box the motes live in (units). */
const HALF = 6;
const TOP = 3.2;

export class CryptMotes3d {
  private readonly pos = new Float32Array(MAX * 3);
  private readonly phase = new Float32Array(MAX);
  private readonly geo = new THREE.BufferGeometry();
  private readonly mat = new THREE.PointsMaterial({ size: 0.06, transparent: true, depthWrite: false, opacity: 0.5, fog: true });
  readonly points: THREE.Points;
  private kind: MoteKind = 'dust';
  private count = 0;

  constructor(parent: THREE.Object3D) {
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
    parent.add(this.points);
  }

  /** A new floor's mood: its particles, scattered around `at` (units). */
  setKind(kind: MoteKind, at: { x: number; z: number }): void {
    const s = MOTE_SPECS[kind];
    this.kind = kind;
    this.count = Math.min(MAX, s.count);
    this.mat.color.set(s.color);
    this.mat.size = s.size;
    this.mat.opacity = s.opacity;
    this.mat.blending = kind === 'embers' || kind === 'spores' || kind === 'sparks' ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.mat.needsUpdate = true;
    for (let i = 0; i < this.count; i++) {
      // A fixed spread (golden-ratio steps): no Math.random, the same floor looks the same.
      const a = (i * 0.618034) % 1;
      const b = (i * 0.414214 + 0.3) % 1;
      const c = (i * 0.732051 + 0.6) % 1;
      this.pos[i * 3] = at.x + (a * 2 - 1) * HALF;
      this.pos[i * 3 + 1] = b * TOP;
      this.pos[i * 3 + 2] = at.z + (c * 2 - 1) * HALF;
      this.phase[i] = a * Math.PI * 2;
    }
    this.geo.setDrawRange(0, this.count);
    this.geo.attributes.position!.needsUpdate = true;
  }

  /** Per frame: drift, sway and wrap around the box that follows the avatar. */
  update(dtS: number, t: number, at: { x: number; z: number }, still: boolean): void {
    const s = MOTE_SPECS[this.kind];
    const dt = still ? 0 : Math.min(0.1, dtS);
    for (let i = 0; i < this.count; i++) {
      const j = i * 3;
      let x = this.pos[j]!;
      let y = this.pos[j + 1]! - s.fall * dt;
      let z = this.pos[j + 2]!;
      if (!still && s.sway > 0) {
        x += Math.sin(t * 0.9 + this.phase[i]!) * s.sway * dt;
        z += Math.cos(t * 0.7 + this.phase[i]!) * s.sway * dt;
      }
      if (y < 0) y += TOP;
      else if (y > TOP) y -= TOP;
      if (x < at.x - HALF) x += HALF * 2;
      else if (x > at.x + HALF) x -= HALF * 2;
      if (z < at.z - HALF) z += HALF * 2;
      else if (z > at.z + HALF) z -= HALF * 2;
      this.pos[j] = x;
      this.pos[j + 1] = y;
      this.pos[j + 2] = z;
    }
    this.geo.attributes.position!.needsUpdate = true;
  }
}
