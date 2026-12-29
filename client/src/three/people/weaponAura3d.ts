// RARE MUST LOOK RARE (owner 29 Dec): the light round an ultra rare or legendary weapon in the hand (fx/weaponParts.ts WEAPON_AURA): a soft glow behind
// the head, a few small motes that drift up from it, and a ribbon that follows the blade through every blow. Looks only. Common and rare weapons have
// none, so nobody else pays for it. Three draws: one disc, one instanced mote, one ribbon (only in a blow). Reduced motion: the glow, still motes, no ribbon.
import * as THREE from 'three';
import type { WeaponAuraSpec } from '../fx/weaponParts.ts';

const MOTES = 9;
const MOTE_S = 1.5;
const PAST = 14;
const SUB = 3;
export const RIBBON_S = 0.26;

const discs = new Map<string, THREE.BufferGeometry>();
/** A disc that fades softly from its middle to nothing, well before its rim (added light: black = nothing). */
function disc(color: string): THREE.BufferGeometry {
  let g = discs.get(color);
  if (!g) {
    g = new THREE.RingGeometry(0.001, 1, 24, 8);
    const at = g.getAttribute('position');
    const n = at.count;
    const c = new THREE.Color(color);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const f = Math.max(0, 1 - Math.hypot(at.getX(i), at.getY(i))) ** 3;
      col.set([c.r * f, c.g * f, c.b * f], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    discs.set(color, g);
  }
  return g;
}
const MOTE_GEO = new THREE.OctahedronGeometry(1, 0);
const hash = (n: number): number => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const cat = (a: number, b: number, c: number, d: number, k: number): number =>
  0.5 * (2 * b + (c - a) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (3 * b - a - 3 * c + d) * k * k * k);

const INV = new THREE.Matrix4();
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const V = new THREE.Vector3();
const S = new THREE.Vector3();

export class WeaponAura {
  private readonly group = new THREE.Group();
  private readonly halo: THREE.Mesh;
  private readonly motes: THREE.InstancedMesh;
  private readonly ribbon: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly middle = new THREE.Vector3();
  /** Where each mote was born (world), and in which round: it stays behind when the weapon moves on. */
  private readonly born = Array.from({ length: MOTES }, () => ({ round: -1, at: new THREE.Vector3() }));
  /** The blade's inner and outer end of the last moments: [x, y, z, x, y, z, time], newest last. */
  private past: number[][] = [];

  constructor(private readonly root: THREE.Object3D, private readonly spec: WeaponAuraSpec) {
    this.group.matrixAutoUpdate = false;
    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false } as const;
    this.halo = new THREE.Mesh(disc(spec.color), new THREE.MeshBasicMaterial({ ...add, vertexColors: true, opacity: 0.6 }));
    this.halo.onBeforeRender = (_r, _s, camera) => {
      camera.getWorldQuaternion(Q);
      V.set(0, 0, -0.3).applyQuaternion(Q).add(this.middle); // behind the weapon, so it keeps its own colours
      this.halo.matrixWorld.compose(V, Q, S.setScalar(spec.glow));
    };
    this.motes = new THREE.InstancedMesh(MOTE_GEO, new THREE.MeshBasicMaterial({ color: spec.color, fog: false }), MOTES);
    const n = ((PAST - 1) * SUB + 1) * 2;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
    g.setIndex(Array.from({ length: n / 2 - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
    this.ribbon = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.ribbon.renderOrder = 20;
    for (const m of [this.halo, this.motes, this.ribbon]) {
      m.frustumCulled = false;
      m.castShadow = false;
      this.group.add(m);
    }
    root.add(this.group);
  }

  /** After the pose: `held` = the model in the hand, `on` = it is to be seen, `blow` = a slash plays. */
  update(t: number, held: THREE.Object3D, on: boolean, blow: boolean, still: boolean): void {
    this.group.visible = on;
    if (!on) {
      this.past = [];
      return;
    }
    this.root.updateWorldMatrix(true, false);
    held.updateWorldMatrix(true, false);
    this.group.matrix.copy(INV.copy(this.root.matrixWorld).invert());
    this.group.matrixWorldNeedsUpdate = true;
    const { inner, outer, spread } = this.spec;
    this.middle.set((inner[0] + outer[0]) / 2, (inner[1] + outer[1]) / 2, 0).applyMatrix4(held.matrixWorld);
    this.born.forEach((b, i) => {
      const age = still ? 0.45 : t / MOTE_S + i / MOTES;
      const round = Math.floor(age);
      if (b.round !== round || still) {
        b.round = round;
        b.at.set((hash(i + round * 7.3) * 2 - 1) * spread, inner[1] + (outer[1] - inner[1]) * hash(i * 3.1 + round), (hash(i * 5.7 + round) * 2 - 1) * spread * 0.4).applyMatrix4(held.matrixWorld);
      }
      const k = age - round;
      V.copy(b.at);
      V.y += k * 0.3;
      V.x += Math.sin(k * 5 + i * 2) * 0.03;
      this.motes.setMatrixAt(i, M.compose(V, Q.identity(), S.setScalar((0.028 + 0.02 * hash(i * 9.7)) * Math.sin(Math.PI * k))));
    });
    this.motes.instanceMatrix.needsUpdate = true;
    this.trail(t, held, blow && !still);
  }

  private trail(t: number, held: THREE.Object3D, blow: boolean): void {
    const { inner, outer } = this.spec;
    if (blow) {
      const a = V.set(inner[0], inner[1], 0).applyMatrix4(held.matrixWorld).toArray();
      const b = V.set(outer[0], outer[1], 0).applyMatrix4(held.matrixWorld).toArray();
      this.past.push([...a, ...b, t]);
      if (this.past.length > PAST) this.past.shift();
    }
    while (this.past.length > 0 && t - this.past[0]![6]! > RIBBON_S) this.past.shift();
    const n = this.past.length;
    this.ribbon.visible = n > 1;
    if (n < 2) return;
    const g = this.ribbon.geometry;
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const col = g.getAttribute('color') as THREE.BufferAttribute;
    const c = RGB.set(this.spec.color);
    const d = DEEP.set(this.spec.deep);
    const last = (n - 1) * SUB;
    for (let i = 0; i <= last; i++) {
      const at = Math.min(n - 2, Math.floor(i / SUB));
      const k = i / SUB - at;
      const w = [Math.max(0, at - 1), at, at + 1, Math.min(n - 1, at + 2)].map((j) => this.past[j]!);
      const v = (j: number): number => cat(w[0]![j]!, w[1]![j]!, w[2]![j]!, w[3]![j]!, k);
      const fresh = Math.max(0, 1 - (t - (w[1]![6]! + (w[2]![6]! - w[1]![6]!) * k)) / RIBBON_S);
      pos.setXYZ(i * 2, v(0), v(1), v(2));
      pos.setXYZ(i * 2 + 1, v(3), v(4), v(5));
      col.setXYZW(i * 2, d.r, d.g, d.b, 0.35 * fresh);
      col.setXYZW(i * 2 + 1, c.r, c.g, c.b, 0.95 * fresh);
    }
    g.setDrawRange(0, last * 6);
    pos.needsUpdate = true;
    col.needsUpdate = true;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.ribbon.geometry.dispose();
    this.motes.dispose();
    for (const m of [this.halo, this.motes, this.ribbon]) (m.material as THREE.Material).dispose();
  }
}
const RGB = new THREE.Color();
const DEEP = new THREE.Color();
