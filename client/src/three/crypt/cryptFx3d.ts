// CRYPT 10 DEC FEEL (look only, no rule): (1) KILL SHARDS: a killed enemy bursts into chunky shards in its own colour that hop, tumble,
// bounce once and sink (ONE instanced mesh for every burst: 1 draw call, none while empty) plus a flat dust ring on the floor;
// (2) LIGHT PILLARS: a soft additive column + floor ring that rises and fades (an opened chest: gold, gilded = taller; a woken
// landmark: cool blue). A small pool (3), each piece hidden when idle (0 draw calls); (3) LOOT LIGHTS (R22-FIGHT-7): a drop above common
// stands in a pillar of its rank colour until you take it, rarer = taller (ONE instanced mesh for all: 1 draw call, 0 without). Never a new light (no shader recompiles).
import * as THREE from 'three';
import { rarityStyle, type EnemyKind, type Rank } from '@pixel-hotel/shared';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hex } from '../kit.ts';

/** Your own blow throws gold and white; a blow on you throws red (red = danger only). */
export const YOUR_SPARKS: readonly [string, string] = ['#fee761', '#ffffff'];
export const HURT_SPARKS: readonly [string, string] = ['#f6757a', '#e43b44'];
/** The most shards alive at once (older bursts give way). */
const SHARD_MAX = 72;
/** Shards per burst (the Bone King gets twice). */
const SHARDS_PER_KILL = 9;
const SHARD_LIFE_S = 0.85;
const GRAVITY = 14;
const RING_S = 0.42;
const PILLAR_S = 1.6;

/** The burst colours per enemy kind (two tones: body and a lighter chip). */
export const SHARD_TONES: Record<EnemyKind, readonly [string, string]> = {
  slime: [hex('lime'), hex('green')],
  twin_ooze: [hex('green'), hex('lime')],
  ooze_bit: [hex('lime'), hex('green')],
  skeleton: [hex('cream'), hex('silver')],
  bone_king: [hex('cream'), hex('gold')],
  bat: [hex('plum'), hex('orchid')],
  ash_bowman: [hex('steel'), hex('clay')],
  laser_sentinel: [hex('slate'), hex('red')],
  wickling: [hex('orange'), hex('butter')],
  tomb_ram: [hex('walnut'), hex('sand')],
  lid_warden: [hex('walnut'), hex('cream')],
  bell_keeper: [hex('forest'), hex('gold')],
  pebble_mite: [hex('slate'), hex('orange')],
  rock_worm: [hex('clay'), hex('sand')],
  glint_beetle: [hex('cyan'), hex('gold')],
  bite_book: [hex('crimson'), hex('cream')],
  ink_spirit: [hex('navy'), hex('dusk')],
};

/** The shard state at `age` s from a start velocity (units): ballistic, one damped bounce on the floor, then it sinks. Pure. */
export function shardAt(vx: number, vy: number, vz: number, age: number): { x: number; y: number; z: number; s: number } {
  const tHit = (2 * vy) / GRAVITY;
  let x = vx * age;
  let z = vz * age;
  let y: number;
  if (age <= tHit) y = vy * age - 0.5 * GRAVITY * age * age;
  else {
    const a = age - tHit;
    const vy2 = vy * 0.3;
    y = Math.max(0, vy2 * a - 0.5 * GRAVITY * a * a);
    x = vx * tHit + vx * 0.35 * a;
    z = vz * tHit + vz * 0.35 * a;
  }
  const k = age / SHARD_LIFE_S;
  const s = k < 0.7 ? 1 : Math.max(0, 1 - (k - 0.7) / 0.3);
  return { x, y, z, s };
}

interface Shard {
  ox: number;
  oy: number;
  oz: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  size: number;
  age: number;
  color: THREE.Color;
  /** D11 D2-ART: a splinter is a long thin shard (a crate's planks); 1 = a cube. */
  long: number;
}

/** D11 D2-ART: how a breakable bursts (pure, tested): a crate throws long splinters, an urn clay shards, a skull pile bone chips; all
 *  three give a dust puff in their own dust colour. */
export interface BurstStyle {
  splinters: boolean;
  /** Shards (reduced motion: 4). */
  count: number;
  /** Dust puff colour. */
  dust: string;
}

/** A dust puff ball: rises, swells and fades (ms-free: seconds). */
const PUFF_S = 0.7;
const PUFF_BALLS = 5;

/** A rare drop on the floor (units); `up` 0 to 1 = how far its pillar stands. */
export interface LootLight {
  x: number;
  z: number;
  rank: Rank;
  up: number;
}

const LOOT_LIGHT_MAX = 12;
/** Pillar height (units) per rank; while a fight is on every one stays FIGHT_H low, so no blow is hidden behind light. */
const LOOT_LIGHT_H: Record<Rank, number> = { common: 0, rare: 1.3, ultra_rare: 2.1, legendary: 3.1 };
const FIGHT_H = 0.6;

/** Pure: how high and how bright a drop's pillar stands. Common = none. */
export function lootLightLook(rank: Rank, up: number, fight: boolean): { h: number; glow: number } {
  const h = LOOT_LIGHT_H[rank] * up;
  return fight ? { h: Math.min(h, FIGHT_H), glow: 0.3 * up } : { h, glow: 0.42 * up };
}

/** C7: a rare or better drop holds the beat this long (s): the enemies freeze and the drop hangs before it hops. Never your doll. */
export const RARE_HOLD_S = 0.12;
export function rareHoldS(rank: Rank, reduced: boolean): number {
  return reduced || rank === 'common' ? 0 : RARE_HOLD_S;
}

/** C7: xp sparks: how long one flies, the wait between two, how many at once. */
export const XP_LIFE_S = 0.55;
const XP_STAGGER_S = 0.035;
const XP_MAX = 30;
/** Where they land: the doll's chest (units). */
const XP_TO_Y = 0.85;
const XP_COLOR = '#2ce8f5';

/** Sparks for a kill's xp: 3 to 6, none for no xp and none under reduced motion (the "+xp" tick says it). */
export function xpSparkCount(xp: number, reduced: boolean): number {
  return reduced || xp <= 0 ? 0 : Math.min(6, 3 + Math.floor(xp / 8));
}

/** Pure: a spark at share `k` (0 to 1) of its flight from the body to you (`to` = where you are NOW): first out to the side
 *  (`a` = its angle) and up, then faster and faster into your chest. */
export function xpSparkAt(from: { x: number; y: number; z: number }, to: { x: number; z: number }, a: number, k: number): { x: number; y: number; z: number } {
  const t = k * k;
  const out = Math.sin(Math.PI * k) * (1 - k) * 1.1;
  return {
    x: from.x + (to.x - from.x) * t + Math.cos(a) * out,
    y: from.y + (XP_TO_Y - from.y) * t + Math.sin(Math.PI * k) * 0.45,
    z: from.z + (to.z - from.z) * t + Math.sin(a) * out,
  };
}

interface Pillar {
  col: THREE.Mesh;
  ring: THREE.Mesh;
  age: number;
  life: number;
  tall: number;
}

/** A soft column: bright at the floor, black (= nothing, additive) at the top. Open ended. */
function pillarGeo(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.34, 0.46, 1, 14, 4, true).translate(0, 0.5, 0);
  const pos = g.getAttribute('position');
  const c = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const v = Math.max(0, 1 - pos.getY(i)) ** 1.6;
    c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = v;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

/** The loot pillar: a slimmer column with its floor ring in the same geometry, so both are one draw. */
function lootLightGeo(): THREE.BufferGeometry {
  const col = pillarGeo();
  col.scale(0.55, 1, 0.55);
  const ring = new THREE.RingGeometry(0.26, 0.42, 24).rotateX(-Math.PI / 2);
  ring.setAttribute('color', new THREE.BufferAttribute(new Float32Array(ring.getAttribute('position').count * 3).fill(0.8), 3));
  return mergeGeometries([col, ring])!;
}

export class CryptFx3d {
  /** 24 Dec: a fight is on: a light pillar stays low and thin, it stood as a gold wall over the doll. */
  fight = false;
  private readonly shards: Shard[] = [];
  private readonly mesh: THREE.InstancedMesh;
  private readonly lights: THREE.InstancedMesh;
  private readonly tint = new THREE.Color();
  private readonly motes: THREE.InstancedMesh;
  private readonly xps: { x: number; y: number; z: number; a: number; age: number }[] = [];
  private readonly dust: { mesh: THREE.Mesh; age: number; wide: number; glow: number }[] = [];
  private readonly pillars: Pillar[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly v = new THREE.Vector3();
  private readonly sc = new THREE.Vector3();
  private readonly dustGeo = new THREE.RingGeometry(0.2, 0.34, 20).rotateX(-Math.PI / 2);
  private readonly slamGeo = new THREE.RingGeometry(0.27, 0.34, 32).rotateX(-Math.PI / 2);
  private readonly puffGeo = new THREE.SphereGeometry(0.16, 7, 5);
  private readonly puffs: { mesh: THREE.Mesh; vx: number; vz: number; age: number }[] = [];

  constructor(private readonly parent: THREE.Object3D) {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), SHARD_MAX);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    parent.add(this.mesh);
    this.lights = new THREE.InstancedMesh(lootLightGeo(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false }), LOOT_LIGHT_MAX);
    this.lights.name = 'lootLights';
    this.lights.count = 0;
    this.lights.visible = false;
    this.lights.frustumCulled = false;
    this.lights.renderOrder = 3;
    this.lights.setColorAt(0, this.tint);
    parent.add(this.lights);
    // C7: the xp sparks: one unlit instanced mesh (1 draw call while they fly, none otherwise).
    this.motes = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.1), new THREE.MeshBasicMaterial({ color: XP_COLOR, fog: false, toneMapped: false }), XP_MAX);
    this.motes.name = 'xpSparks';
    this.motes.count = 0;
    this.motes.visible = false;
    this.motes.frustumCulled = false;
    parent.add(this.motes);
    const geo = pillarGeo();
    const ringGeo = new THREE.RingGeometry(0.3, 0.62, 28).rotateX(-Math.PI / 2);
    for (let i = 0; i < 3; i++) {
      const col = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      col.visible = ring.visible = false;
      col.renderOrder = ring.renderOrder = 3;
      parent.add(col, ring);
      this.pillars.push({ col, ring, age: 0, life: 0, tall: 1 });
    }
  }

  /** A kill: shards in the enemy's colours from its body (units), flung away from the blow (dx, dz). */
  kill(kind: EnemyKind | readonly [string, string], at: { x: number; y: number; z: number }, dx: number, dz: number, reduced: boolean, style?: BurstStyle): void {
    // D2 C3: a breakable passes its own two tones instead of an enemy kind (D11: and its burst style).
    const tones = typeof kind === 'string' ? (SHARD_TONES[kind] ?? [hex('silver'), hex('steel')]) : kind;
    const big = kind === 'bone_king';
    const n = reduced ? 4 : (style?.count ?? SHARDS_PER_KILL * (big ? 2 : 1));
    const d = Math.hypot(dx, dz) || 1;
    for (let i = 0; i < n; i++) {
      if (this.shards.length >= SHARD_MAX) this.shards.shift();
      const a = (i / n) * Math.PI * 2 + (i % 3) * 0.4;
      const out = 1.1 + (i % 4) * 0.35;
      this.shards.push({
        ox: at.x,
        oy: Math.max(0.2, at.y * 0.6),
        oz: at.z,
        vx: Math.cos(a) * out + (dx / d) * 1.2,
        vy: 2.6 + (i % 5) * 0.45,
        vz: Math.sin(a) * out + (dz / d) * 1.2,
        spin: 6 + (i % 4) * 3,
        size: (big ? 0.16 : 0.11) + (i % 3) * 0.03,
        age: 0,
        color: new THREE.Color(tones[i % 2]!),
        long: style?.splinters && i % 3 !== 2 ? 3.2 : 1,
      });
    }
    if (style) this.puff(at, style.dust, reduced);
    const ring = new THREE.Mesh(this.dustGeo, new THREE.MeshBasicMaterial({ color: tones[0], transparent: true, opacity: 0.55, depthWrite: false }));
    ring.position.set(at.x, 0.04, at.z);
    this.parent.add(ring);
    this.dust.push({ mesh: ring, age: 0, wide: 2.4, glow: 0.55 });
  }

  /** C1 FIGHT 2: hit sparks from the struck body (units): `n` small white and gold bits flung along the blow, in the shard pool
   *  (no extra draw call). Reduced motion: 2. */
  sparks(at: { x: number; y: number; z: number }, dx: number, dz: number, n: number, reduced: boolean, tones: readonly [string, string] = YOUR_SPARKS): void {
    const d = Math.hypot(dx, dz) || 1;
    const count = reduced ? Math.min(2, n) : n;
    for (let i = 0; i < count; i++) {
      if (this.shards.length >= SHARD_MAX) this.shards.shift();
      const a = (i / count) * Math.PI * 2 + i * 0.7;
      const out = 0.5 + (i % 3) * 0.3;
      this.shards.push({
        ox: at.x,
        oy: Math.max(0.3, at.y * 0.7),
        oz: at.z,
        vx: Math.cos(a) * out + (dx / d) * 1.9,
        vy: 1.6 + (i % 4) * 0.5,
        vz: Math.sin(a) * out + (dz / d) * 1.9,
        spin: 10 + (i % 3) * 4,
        size: 0.05 + (i % 2) * 0.02,
        age: 0,
        color: new THREE.Color(tones[i % 3 === 0 ? 0 : 1]),
        long: i % 2 === 0 ? 2.4 : 1,
      });
    }
  }

  /** 1 JAN: the combo's third blow comes down: a gold ring runs out over the floor and dust jumps up behind the foe (units). */
  slam(at: { x: number; z: number }, dx: number, dz: number, reduced: boolean): void {
    const ring = new THREE.Mesh(this.slamGeo, new THREE.MeshBasicMaterial({ color: YOUR_SPARKS[0], transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
    ring.position.set(at.x, 0.05, at.z);
    this.parent.add(ring);
    this.dust.push({ mesh: ring, age: 0, wide: reduced ? 1 : 3.6, glow: 0.9 });
    const d = Math.hypot(dx, dz) || 1;
    if (!reduced) this.puff({ x: at.x + (dx / d) * 0.35, z: at.z + (dz / d) * 0.35 }, '#c0cbdc', reduced);
  }

  /** C7: a kill's xp leaves the body (units) as small sparks that fly to you. */
  xp(at: { x: number; y: number; z: number }, amount: number, reduced: boolean): void {
    const n = xpSparkCount(amount, reduced);
    for (let i = 0; i < n; i++) {
      if (this.xps.length >= XP_MAX) this.xps.shift();
      this.xps.push({ x: at.x, y: Math.max(0.3, at.y * 0.7), z: at.z, a: (i / n) * Math.PI * 2 + 0.5, age: -i * XP_STAGGER_S });
    }
  }

  /** D11 D2-ART: a puff of dust at a floor point: a few soft balls that rise, swell and fade (one ball under reduced motion). */
  puff(at: { x: number; z: number }, color: string, reduced: boolean): void {
    const n = reduced ? 1 : PUFF_BALLS;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.3;
      const mesh = new THREE.Mesh(this.puffGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false }));
      mesh.position.set(at.x, 0.18, at.z);
      this.parent.add(mesh);
      this.puffs.push({ mesh, vx: Math.cos(a) * 0.7, vz: Math.sin(a) * 0.7, age: 0 });
    }
  }

  /** A light pillar at a floor point (units): gold for a chest (tall 1, gilded 1.4), cool for a landmark. */
  pillar(at: { x: number; z: number }, color: string, tall = 1): void {
    const p = this.pillars.reduce((a, b) => (a.life <= 0 ? a : b.life <= 0 ? b : a.age / a.life > b.age / b.life ? a : b));
    p.age = 0;
    p.life = PILLAR_S * (0.8 + tall * 0.2);
    p.tall = this.fight ? -0.7 : tall; // -0.7 = about 0.6 high
    (p.col.material as THREE.MeshBasicMaterial).color.set(color);
    (p.ring.material as THREE.MeshBasicMaterial).color.set(color);
    p.col.position.set(at.x, 0.02, at.z);
    p.ring.position.set(at.x, 0.05, at.z);
    p.col.visible = p.ring.visible = true;
  }

  /** The rare drops lying there now (asked every frame). */
  loot(drops: readonly LootLight[]): void {
    const n = Math.min(drops.length, LOOT_LIGHT_MAX);
    this.lights.count = n;
    this.lights.visible = n > 0;
    if (n === 0) return;
    for (let i = 0; i < n; i++) {
      const d = drops[i]!;
      const look = lootLightLook(d.rank, d.up, this.fight);
      this.m.makeScale(1, Math.max(0.01, look.h), 1).setPosition(d.x, 0.04, d.z);
      this.lights.setMatrixAt(i, this.m);
      this.lights.setColorAt(i, this.tint.set(rarityStyle(d.rank).color).multiplyScalar(look.glow)); // additive: darker = fainter
    }
    this.lights.instanceMatrix.needsUpdate = true;
    this.lights.instanceColor!.needsUpdate = true;
  }

  clear(): void {
    this.loot([]);
    this.xps.length = 0;
    this.motes.count = 0;
    this.motes.visible = false;
    this.shards.length = 0;
    this.mesh.count = 0;
    for (const d of this.dust) {
      (d.mesh.material as THREE.Material).dispose();
      this.parent.remove(d.mesh);
    }
    this.dust.length = 0;
    for (const p of this.puffs) {
      (p.mesh.material as THREE.Material).dispose();
      this.parent.remove(p.mesh);
    }
    this.puffs.length = 0;
    for (const p of this.pillars) {
      p.life = 0;
      p.col.visible = p.ring.visible = false;
    }
  }

  /** `you` = where your doll stands (units): the xp sparks home in on it. */
  update(dt: number, you: { x: number; z: number } = { x: 0, z: 0 }): void {
    let m = 0;
    for (let i = this.xps.length - 1; i >= 0; i--) {
      const s = this.xps[i]!;
      s.age += dt;
      if (s.age >= XP_LIFE_S) {
        this.xps.splice(i, 1);
        continue;
      }
      if (s.age < 0) continue;
      const k = s.age / XP_LIFE_S;
      const p = xpSparkAt(s, you, s.a, k);
      const sz = 1 - k * 0.5;
      this.m.makeScale(sz, sz, sz).setPosition(p.x, p.y, p.z);
      this.motes.setMatrixAt(m++, this.m);
    }
    this.motes.count = m;
    this.motes.visible = m > 0;
    if (m > 0) this.motes.instanceMatrix.needsUpdate = true;
    let n = 0;
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i]!;
      s.age += dt;
      if (s.age >= SHARD_LIFE_S) {
        this.shards.splice(i, 1);
        continue;
      }
      const p = shardAt(s.vx, s.vy, s.vz, s.age);
      this.v.set(s.ox + p.x, s.oy + p.y + s.size * 0.5, s.oz + p.z);
      this.e.set(s.age * s.spin, s.age * s.spin * 0.7, 0);
      this.q.setFromEuler(this.e);
      const sz = Math.max(0.001, s.size * p.s);
      this.sc.set(sz / Math.sqrt(s.long), sz / Math.sqrt(s.long), sz * s.long);
      this.m.compose(this.v, this.q, this.sc);
      this.mesh.setMatrixAt(n, this.m);
      this.mesh.setColorAt(n, s.color);
      n++;
    }
    this.mesh.count = n;
    if (n > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
    for (let i = this.dust.length - 1; i >= 0; i--) {
      const d = this.dust[i]!;
      d.age += dt;
      const k = d.age / RING_S;
      d.mesh.scale.setScalar(1 + (1 - (1 - k) ** 2) * d.wide);
      (d.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, d.glow * (1 - k));
      if (k >= 1) {
        (d.mesh.material as THREE.Material).dispose();
        this.parent.remove(d.mesh);
        this.dust.splice(i, 1);
      }
    }
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i]!;
      p.age += dt;
      const k = p.age / PUFF_S;
      if (k >= 1) {
        (p.mesh.material as THREE.Material).dispose();
        this.parent.remove(p.mesh);
        this.puffs.splice(i, 1);
        continue;
      }
      const out = 1 - (1 - k) * (1 - k);
      p.mesh.position.x += p.vx * dt * (1 - k);
      p.mesh.position.z += p.vz * dt * (1 - k);
      p.mesh.position.y = 0.18 + out * 0.55;
      p.mesh.scale.setScalar(1 + out * 1.6);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - k);
    }
    for (const p of this.pillars) {
      if (p.life <= 0) continue;
      p.age += dt;
      const k = p.age / p.life;
      if (k >= 1) {
        p.life = 0;
        p.col.visible = p.ring.visible = false;
        continue;
      }
      // Rises fast (0.15), holds, fades; the ring spreads.
      const up = Math.min(1, k / 0.15);
      const fade = k < 0.4 ? 1 : 1 - (k - 0.4) / 0.6;
      p.col.scale.set(1 - k * 0.25, (1.6 + p.tall * 1.4) * up, 1 - k * 0.25);
      (p.col.material as THREE.MeshBasicMaterial).opacity = (p.tall < 0 ? 0.4 : 0.75) * fade;
      p.ring.scale.setScalar(0.7 + k * 1.6);
      (p.ring.material as THREE.MeshBasicMaterial).opacity = 0.6 * fade;
    }
  }
}
