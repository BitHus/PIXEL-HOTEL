import { DUNGEON_BLOCK, newRun } from '@pixel-hotel/shared';
import { Group, type Mesh, type MeshStandardMaterial } from 'three';
import { expect, it, vi } from 'vitest';
import { CryptMobs3d } from './cryptMobs3d.ts';
import { GroundShade3d } from './groundShade3d.ts';
import { FoeRim3d } from './foeRim3d.ts';
import * as feel from './runFeel3d.ts';

it('keeps the incoming ring and outline in sync while the body holds still', () => {
  const scene = new Group();
  const mobs = new CryptMobs3d(scene, new GroundShade3d(scene));
  const r = newRun({ seed: 1, round: 2, xp: 0, gear: [], potions: 0, fight2: true });
  const e = { ...r.enemies[0]!, kind: 'slime' as const, windupMs: 0 };
  r.enemies = [e];
  const avatar = { x: e.x / DUNGEON_BLOCK, z: e.y / DUNGEON_BLOCK };
  const lit = new Set([Math.floor(avatar.z) * r.map.cols + Math.floor(avatar.x)]);
  const tells = vi.spyOn(feel, 'createWindTell');
  const rims = vi.spyOn(FoeRim3d.prototype, 'update');
  try {
    mobs.update(0.016, 1, r, lit, avatar);
    const ring = tells.mock.results[0]!.value.ground;
    const body = mobs.modelOf(e.id)!;
    const at = body.position.clone();
    expect(ring.visible).toBe(false);
    e.windupMs = 200;
    e.x += DUNGEON_BLOCK;
    mobs.update(0.016, 1.016, r, lit, avatar, { frozen: true });
    expect(body.position).toEqual(at);
    expect(ring.visible).toBe(true);
    expect(rims.mock.calls.at(-1)![0]).toBeGreaterThan(0);
    e.windupMs = 0;
    e.staggerMs = 50;
    mobs.update(0.016, 1.032, r, lit, avatar, { frozen: true });
    expect(ring.visible).toBe(false);
    expect(rims.mock.calls.at(-1)![0]).toBe(0);
  } finally {
    vi.restoreAllMocks();
    mobs.clear();
  }
});

/** One awake skeleton on the floor, the doll one cell to its left. */
function duel(kind: 'skeleton' | 'slime' = 'skeleton') {
  const scene = new Group();
  const mobs = new CryptMobs3d(scene, new GroundShade3d(scene));
  const r = newRun({ seed: 1, round: 2, xp: 0, gear: [], potions: 0, fight2: true });
  const { cols, blocks } = r.map;
  const cell = blocks.findIndex((_, k) => [-1, 0, 1, 2].every((d) => blocks[k + d] === 'floor' && !(r.map.decor ?? []).some((x) => x.r * cols + x.c === k + d)));
  const at = { x: (cell % cols) + 0.5, z: Math.floor(cell / cols) + 0.5 };
  const e = { ...r.enemies[0]!, kind, x: at.x * DUNGEON_BLOCK, y: at.z * DUNGEON_BLOCK, windupMs: 0, hp: 20, maxHp: 20, awake: true };
  r.enemies = [e];
  r.packs = [];
  r.pickups = [];
  const you = { x: at.x - 1, z: at.z };
  const lit = new Set(blocks.map((_, k) => k));
  let t = 1;
  const step = (frozen = false): void => mobs.update(0.016, (t += 0.016), r, lit, you, { frozen });
  step();
  return { mobs, r, e, at, you, step };
}

it('1 JAN: a struck foe takes the blow in the first picture, hangs in it, and only then flies', () => {
  const { mobs, e, you, step } = duel();
  const body = mobs.modelOf(e.id)!;
  const from = body.position.x;
  const flash = (): number => {
    let top = 0;
    body.traverse((o) => {
      const m = (o as Mesh).material as MeshStandardMaterial | undefined;
      if (o.userData.layer === 'lit' && m?.emissive) top = Math.max(top, m.emissive.r);
    });
    return top;
  };
  expect(flash()).toBe(0);
  mobs.hit(e.id, you);
  step(true);
  expect(body.position.x).toBeGreaterThan(from); // it was the rest pose until the hit-stop was over
  expect(flash()).toBeGreaterThan(0.45);
  const held = body.position.x;
  step(true);
  step(true);
  expect(body.position.x).toBe(held);
  const way = (): number => Math.max(...Array.from({ length: 24 }, () => (step(), body.position.x - from)));
  const plain = way();
  expect(plain).toBeGreaterThan(0.1);
  expect(flash()).toBe(0);
  mobs.hit(e.id, you, true);
  step(true);
  expect(way()).toBeGreaterThan(plain * 1.8);
  mobs.clear();
});

it('1 JAN: a killed foe holds through the stop, then falls away from you, and its gems hop out of it', () => {
  const { mobs, r, e, at, you, step } = duel();
  const body = mobs.modelOf(e.id)!;
  const sync = vi.spyOn(mobs.gemField, 'sync');
  const gemLift = (): number => sync.mock.calls.at(-1)![0][0]!.lift ?? 0;
  mobs.hit(e.id, you);
  mobs.kill(e.id, 0.07);
  r.enemies = [];
  r.pickups = [{ id: 5, x: e.x, y: e.y, qty: 3 } as (typeof r.pickups)[number]];
  step(true);
  expect(body.position.x - at.x).toBeLessThan(0.1);
  expect(gemLift()).toBeGreaterThan(0.3); // still in the body
  for (let i = 0; i < 14; i++) step();
  expect(body.position.x - at.x).toBeGreaterThan(0.3);
  for (let i = 0; i < 40; i++) step();
  expect(gemLift()).toBe(0);
  vi.restoreAllMocks();
  mobs.clear();
});

it('1 JAN: a foe pushed back by your blow keeps looking at you', () => {
  const { mobs, e, you, step } = duel();
  const body = mobs.modelOf(e.id)!;
  for (let i = 0; i < 90; i++) step();
  const toYou = -Math.PI / 2; // you stand on its -x side
  expect(Math.cos(body.rotation.y - toYou)).toBeGreaterThan(0.95);
  mobs.hit(e.id, you, true);
  for (let i = 0; i < 15; i++) {
    e.x += 1.5;
    step();
    expect(Math.cos(body.rotation.y - toYou)).toBeGreaterThan(0.95);
  }
  mobs.clear();
});
