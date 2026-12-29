// The Stone Watcher's body: a small file, his fists down at the rule's moment and inside the red shapes, bent while he is stuck, down when he falls.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BOSS_ARMOR_PIECES, BOSS_SLAM_RADIUS_PX, DUNGEON_BLOCK, SWEEP_ARC_DEG, SWEEP_REACH_PX, type DungeonRun } from '@pixel-hotel/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { createMob, type Mob } from '../mobs/createMob.ts';
import { HIT, type MobBuilder } from '../mobs/mobKit.ts';
import { Boss3d } from './boss3d.ts';
import { bossLookOf } from './bossLook.ts';
import { armorJoint } from './crypt3Look.ts';
import { bossBar } from './cryptBeats.ts';
import { watcherSkin } from './watcherSkin.ts';

const FILE = new URL('../../assets/models/stone-watcher.glb', import.meta.url);
/** The crypt draws a fight2 enemy this much bigger (cryptMobs3d.ts FIGHT2_SCALE). */
const GAME = 1.15;
let skin: MobBuilder;

beforeAll(async () => {
  // Without its pictures: Node cannot decode them.
  const b = readFileSync(FILE);
  const len = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + len).toString()) as Record<string, unknown>;
  for (const k of ['images', 'textures', 'extensionsUsed', 'extensionsRequired']) delete j[k];
  j.materials = [{}, {}];
  let s = JSON.stringify(j);
  while (s.length % 4) s += ' ';
  const head = Buffer.from(b.subarray(0, 20));
  const rest = b.subarray(20 + len);
  head.writeUInt32LE(20 + s.length + rest.length, 8);
  head.writeUInt32LE(s.length, 12);
  skin = watcherSkin(await new GLTFLoader().parseAsync(new Uint8Array(Buffer.concat([head, Buffer.from(s), rest])).buffer, ''));
});

function make(): Mob {
  const m = createMob('stone_watcher', { standout: true }, skin);
  m.root.scale.setScalar(GAME);
  return m;
}
/** Every point of a part as it stands now (units, front = +z). */
function points(m: Mob, name = 'body'): THREE.Vector3[] {
  m.root.updateMatrixWorld(true);
  const o = m.root.getObjectByName(name) as THREE.SkinnedMesh;
  o.skeleton.update();
  return Array.from({ length: o.geometry.getAttribute('position').count }, (_, i) => o.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(o.matrixWorld));
}
const top = (m: Mob): number => Math.max(...points(m).map((v) => v.y));
/** Runs a whole blow up to its hit; `each` sees every picture. */
function blow(m: Mob, act: 'slam' | 'sweep', each?: (k: number) => void): number {
  let t = 1;
  for (let i = 0; i <= 20; i++) m.update({ t: (t += 0.045), windup: i / 20, act });
  for (let i = 1; i <= 8; i++) {
    m.update({ t: (t += 0.014), strike: (HIT * i) / 8 + (i === 8 ? 0.0001 : 0), act });
    each?.(i / 8);
  }
  return t;
}

describe('the Stone Watcher', () => {
  it('is a small file with six clips, and four draw calls', () => {
    expect(readFileSync(FILE).length).toBeLessThan(440_000);
    const m = make();
    const meshes: THREE.SkinnedMesh[] = [];
    m.root.traverse((o) => { if (o instanceof THREE.SkinnedMesh) meshes.push(o); });
    expect(meshes).toHaveLength(4);
    expect(meshes.reduce((n, o) => n + o.geometry.index!.count / 3, 0)).toBeLessThan(7200);
    expect(top(m)).toBeGreaterThan(1.8);
    expect(Math.min(...points(m).map((v) => v.y))).toBeGreaterThan(-0.05);
    expect(() => createMob('stone_watcher')).toThrow();
    m.dispose();
  });

  it('slam: both fists high at the end of the warning, on the floor when it counts, inside the red circle', () => {
    const m = make();
    const rest = top(m);
    m.update({ t: 1, windup: 0.5, act: 'slam' });
    for (let t = 1.1; t < 2; t += 0.05) m.update({ t, windup: 1, act: 'slam' });
    const high = points(m).filter((v) => v.y > rest * 1.3);
    expect(high.some((v) => v.x > 0.3) && high.some((v) => v.x < -0.3)).toBe(true);
    blow(m, 'slam');
    const down = points(m).filter((v) => v.y < 0.25 && v.z > 1);
    expect(down.some((v) => v.x > 0) && down.some((v) => v.x < 0)).toBe(true);
    for (const v of points(m)) expect(Math.hypot(v.x, v.z)).toBeLessThan(BOSS_SLAM_RADIUS_PX / DUNGEON_BLOCK);
    m.dispose();
  });

  it('sweep: one arm goes through the whole cone in front of him and reaches its edge, not far past it', () => {
    const m = make();
    const reach = SWEEP_REACH_PX / DUNGEON_BLOCK;
    const half = ((SWEEP_ARC_DEG / 2) * Math.PI) / 180;
    let far = 0;
    const seen: number[] = [];
    let t = blow(m, 'sweep', () => {
      const hand = points(m).filter((v) => v.y > 0.7).sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z))[0]!;
      const a = Math.atan2(hand.x, hand.z);
      if (Math.abs(a) < half) far = Math.max(far, Math.hypot(hand.x, hand.z));
      seen.push(a);
    });
    for (let s = HIT; s < 1; s += 0.03) {
      m.update({ t: (t += 0.02), strike: s, act: 'sweep' });
      for (const v of points(m)) if (v.y > 0.7 && v.z > 0 && Math.abs(Math.atan2(v.x, v.z)) < half) far = Math.max(far, Math.hypot(v.x, v.z));
    }
    expect(far).toBeGreaterThan(reach * 0.85);
    expect(far).toBeLessThan(reach * 1.15);
    m.dispose();
  });

  it('stuck he stays bent; free again he stands up within half a second', () => {
    const m = make();
    const rest = top(m);
    let t = blow(m, 'slam');
    for (let s = HIT; s < 1; s += 0.05) m.update({ t: (t += 0.035), strike: s, act: 'slam', dazed: 1 });
    for (let i = 0; i < 20; i++) m.update({ t: (t += 0.05), dazed: 1 });
    expect(top(m)).toBeLessThan(rest * 0.92);
    for (let i = 0; i < 12; i++) m.update({ t: (t += 0.05) });
    expect(top(m)).toBeGreaterThan(rest * 0.94);
    m.dispose();
  });

  it('a hit jolts him, also while he is stuck, and leaves nothing behind', () => {
    for (const dazed of [0, 1]) {
      const m = make();
      const peer = make();
      let worst = 0;
      for (let i = 0; i < 40; i++) {
        const t = 5 + i * 0.03;
        m.update({ t, dazed, hurt: i >= 5 && i < 12 ? 1 - (i - 5) / 7 : 0 });
        peer.update({ t, dazed });
        const [a, b] = [points(m), points(peer)];
        const off = Math.max(...a.map((v, k) => v.distanceTo(b[k]!)));
        if (i === 39) expect(off).toBeLessThan(0.02);
        worst = Math.max(worst, off);
      }
      expect(worst).toBeGreaterThan(0.2);
      m.dispose();
      peer.dispose();
    }
  });

  it('falls flat on the floor', () => {
    const m = make();
    const rest = top(m);
    for (let i = 1; i <= 30; i++) m.update({ t: 1 + i * 0.06, death: (0.83 * i) / 30 });
    expect(top(m)).toBeLessThan(rest * 0.6);
    expect(Math.min(...points(m).map((v) => v.y))).toBeGreaterThan(-0.08);
    m.dispose();
  });

  it.each([false, true])('rags and cloak lie flat inside the arena (reduced motion %s)', (reduced) => {
    const m = make();
    const scene = new THREE.Scene();
    scene.add(m.root);
    const arena = { x: 5, y: 5, w: 8, h: 8 };
    m.root.position.set(5.3, 0, 12.7);
    m.root.rotation.y = 0.7;
    const fx = new Boss3d(scene);
    const run = { enemies: [{ id: 1, kind: 'bone_king', windupMs: 0, boss: { phase: 3, n: 0, staggerMs: 0, off: [...BOSS_ARMOR_PIECES[2], ...BOSS_ARMOR_PIECES[3]] } }] } as unknown as DungeonRun;
    const hung = new THREE.Box3().setFromPoints(points(m, 'cloak'));
    fx.drop(m.root, BOSS_ARMOR_PIECES[2], reduced, arena);
    fx.drop(m.root, BOSS_ARMOR_PIECES[3], reduced, arena);
    const pieces = scene.getObjectByName('crypt-boss-fx')!.children.filter((o) => o instanceof THREE.Group);
    expect(pieces).toHaveLength(3);
    scene.updateMatrixWorld(true);
    const first = new THREE.Box3().setFromObject(pieces[2]!, true);
    if (!reduced) expect(first.getCenter(new THREE.Vector3()).distanceTo(hung.getCenter(new THREE.Vector3()))).toBeLessThan(0.1);
    for (let i = 0; i < 80; i++) fx.update(0.03, run, () => m.root);
    for (const p of ['pauldron_l', 'pauldron_r', 'breastplate']) expect(m.root.getObjectByName(armorJoint(p))!.visible).toBe(false);
    for (const o of pieces) {
      const box = new THREE.Box3().setFromObject(o, true);
      expect(box.min.y).toBeCloseTo(0.015, 2);
      expect(box.max.y).toBeLessThan(o === pieces[1] ? 0.85 : 0.15);
      expect(Math.min(box.min.x, box.min.z)).toBeGreaterThanOrEqual(5 - 1e-5);
      expect(Math.max(box.max.x, box.max.z)).toBeLessThanOrEqual(13 + 1e-5);
    }
    m.dispose();
  });

  it('the bar and the cards call him by his name, only on his own trips', () => {
    const enemies = [{ id: 2, kind: 'bone_king', hp: 30, maxHp: 60 }] as Parameters<typeof bossBar>[0]['enemies'];
    expect(bossBar({ enemies, seed: 4, watcher: true }, () => true)?.name).toBe('The Stone Watcher');
    expect(bossLookOf({ seed: 4 }).kind).not.toBe('stone_watcher');
  });
});
