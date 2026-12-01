// Soft glow on the table seats a decor ghost would make comfier (seatGlowPlan.ts decides). One pooled flat ring + disc per seat, three shared
// materials (no lights, no shader recompile), a slow breath. Hidden when nothing is being placed.
import * as THREE from 'three';
import { U } from '../kit.ts';
import type { GlowSeat } from './seatGlowPlan.ts';

/** Per tier (0 faint hint, 1 Cosy, 2 Lovely): colour, base opacity, radius in units. */
const LOOK = [
  { color: 0xfee761, opacity: 0.16, r: 0.5 },
  { color: 0xfeae34, opacity: 0.34, r: 0.58 },
  { color: 0xff8a50, opacity: 0.55, r: 0.7 },
] as const;
const BREATH_S = 1.8;

const DISC = new THREE.CircleGeometry(1, 28);
const RING = new THREE.RingGeometry(0.82, 1, 28);

export class SeatGlow3d {
  private readonly group = new THREE.Group();
  private readonly pool: THREE.Group[] = [];
  private readonly mats = LOOK.map((l) => ({
    disc: new THREE.MeshBasicMaterial({ color: l.color, transparent: true, opacity: l.opacity * 0.55, depthWrite: false }),
    ring: new THREE.MeshBasicMaterial({ color: l.color, transparent: true, opacity: l.opacity, depthWrite: false }),
  }));
  private shown = 0;

  constructor(scene: THREE.Scene) {
    this.group.visible = false;
    scene.add(this.group);
  }

  /** The seats to light now (empty = off). */
  set(seats: readonly GlowSeat[]): void {
    this.shown = seats.length;
    while (this.pool.length < seats.length) {
      const g = new THREE.Group();
      for (const geo of [DISC, RING]) {
        const m = new THREE.Mesh(geo, this.mats[0]!.disc);
        m.rotation.x = -Math.PI / 2;
        m.renderOrder = 2;
        g.add(m);
      }
      this.pool.push(g);
      this.group.add(g);
    }
    this.pool.forEach((g, i) => {
      const s = seats[i];
      g.visible = !!s;
      if (!s) return;
      const mat = this.mats[s.tier]!;
      (g.children[0] as THREE.Mesh).material = mat.disc;
      (g.children[1] as THREE.Mesh).material = mat.ring;
      g.position.set(s.x / U, 0.03, s.y / U);
      g.scale.setScalar(LOOK[s.tier]!.r);
    });
    this.group.visible = seats.length > 0;
  }

  /** Every frame: a slow breath (opacity only). */
  update(seconds: number): void {
    if (this.shown === 0) return;
    const k = 0.8 + 0.2 * Math.sin((seconds / BREATH_S) * Math.PI * 2);
    this.mats.forEach((m, i) => {
      m.ring.opacity = LOOK[i]!.opacity * k;
      m.disc.opacity = LOOK[i]!.opacity * 0.55 * k;
    });
  }
}
