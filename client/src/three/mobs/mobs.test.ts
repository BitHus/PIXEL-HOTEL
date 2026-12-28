import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createMob, CRYPT_MOBS, MINE_MOBS, MOB_KINDS, MOB_NAMES, type Mob, type MobPose } from './createMob.ts';

const CAP = 1500;
/** An elite adds its outline pass and embers on top. */
const ELITE_CAP = 2100;
const BOSS_CAP = 3000;
/** The Last Pour (24 Dec, from a design sheet): one of him on screen at a time, 22 draws like the king; the finish cuts his net finer in the cracks. */
const POUR_CAP = 6500;
const capOf = (kind: string): number => (kind === 'last_pour' ? POUR_CAP : kind === 'bone_king' ? BOSS_CAP : CAP);

function stats(mob: Mob): { tris: number; calls: number } {
  let tris = 0;
  let calls = 0;
  mob.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = o.geometry as THREE.BufferGeometry;
    tris += (g.index ? g.index.count : g.attributes.position!.count) / 3;
    calls++;
  });
  return { tris, calls };
}

/** Every number that places something, for "did it move" and "is it finite". */
function snapshot(mob: Mob): number[] {
  mob.root.updateMatrixWorld(true);
  const out: number[] = [];
  mob.root.traverse((o) => out.push(...o.matrixWorld.elements, o.visible ? 1 : 0));
  return out;
}

const POSES: Record<string, MobPose> = {
  idle: { t: 1.3 },
  walk: { t: 1.3, move: 1 },
  windup: { t: 1.3, windup: 1 },
  hurt: { t: 1.3, hurt: 1 },
  dying: { t: 1.3, death: 0.5 },
  dazed: { t: 1.3, dazed: 1 },
  hidden: { t: 1.3, hidden: 1, twitch: 1, windup: 0.8 },
};

describe('3D mobs', () => {
  it('the two small oozes keep their own colour, whichever was made first', () => {
    const colours = (seed: number): string => {
      const out: number[] = [];
      createMob('twin_ooze', { small: true, seed }).root.traverse((o) => {
        const c = o instanceof THREE.Mesh ? (o.geometry as THREE.BufferGeometry).attributes.color : undefined;
        if (c) out.push(...Array.from(c.array));
      });
      return out.map((n) => n.toFixed(2)).join();
    };
    const plum = colours(2);
    expect(colours(3)).not.toBe(plum);
    expect(colours(4)).toBe(plum);
  });
  it('has the roster of PLAN-CONTROLS-MOBS Part B: 10 crypt mobs + the Bone King + the L7 Laser Sentinel + The Last Pour, 5 mine critters', () => {
    expect(CRYPT_MOBS).toHaveLength(13);
    expect(MINE_MOBS).toHaveLength(5);
    expect(new Set(MOB_KINDS).size).toBe(18);
    for (const k of MOB_KINDS) expect(MOB_NAMES[k]).toBeTruthy();
  });

  for (const kind of MOB_KINDS) {
    it(`${kind}: builds under the triangle cap, plain and elite`, () => {
      const plain = stats(createMob(kind));
      const elite = stats(createMob(kind, { elite: true }));
      expect(plain.tris).toBeGreaterThan(200);
      expect(plain.tris).toBeLessThanOrEqual(capOf(kind));
      expect(elite.tris).toBeLessThanOrEqual(kind === 'bone_king' || kind === 'last_pour' ? capOf(kind) : ELITE_CAP);
      expect(elite.tris).toBeGreaterThan(plain.tris);
      expect(plain.calls).toBeLessThanOrEqual(40);
    });

    it(`${kind}: poses are finite, pure and change the picture`, () => {
      const mob = createMob(kind, { elite: true, seed: 3 });
      mob.update(POSES.idle!);
      const idle = snapshot(mob);
      for (const pose of Object.values(POSES)) {
        mob.update(pose);
        expect(snapshot(mob).every(Number.isFinite)).toBe(true);
      }
      for (const name of ['walk', 'windup', 'hurt', 'dying']) {
        mob.update(POSES[name]!);
        expect(snapshot(mob), name).not.toEqual(idle);
      }
      // No state is kept between frames.
      mob.update(POSES.idle!);
      expect(snapshot(mob)).toEqual(idle);
    });

    it(`${kind}: the wind-up reads, idle moves, hurt flashes, death ends with nothing`, () => {
      const mob = createMob(kind);
      const box = (pose: MobPose): THREE.Box3 => {
        mob.update(pose);
        mob.root.updateMatrixWorld(true);
        return new THREE.Box3().setFromObject(mob.root);
      };
      const a = box({ t: 1 });
      const b = box({ t: 1, windup: 1 });
      // The silhouette itself changes, not only the colour.
      expect(a.min.distanceTo(b.min) + a.max.distanceTo(b.max)).toBeGreaterThan(0.05);
      mob.update({ t: 1 });
      const still = snapshot(mob);
      mob.update({ t: 1.4 });
      expect(snapshot(mob)).not.toEqual(still);
      const glow = (): number => {
        let sum = 0;
        mob.root.traverse((o) => {
          if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial) sum += o.material.emissive.r;
        });
        return sum;
      };
      mob.update({ t: 1 });
      expect(glow()).toBe(0);
      mob.update({ t: 1, hurt: 1 });
      expect(glow()).toBeGreaterThan(0.5);
      mob.update({ t: 1, death: 1 });
      expect(mob.root.visible).toBe(false);
      mob.update({ t: 1 });
      expect(mob.root.visible).toBe(true);
      expect(mob.height).toBeGreaterThan(0.4);
      expect(mob.radius).toBeGreaterThan(0.2);
      mob.dispose();
    });

    it(`${kind}: stands on the floor and its height fits the model`, () => {
      const mob = createMob(kind);
      mob.root.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(mob.root);
      if (kind !== 'rock_worm') expect(b.min.y).toBeGreaterThan(-0.08);
      expect(b.max.y).toBeLessThan(mob.height + 0.35);
      expect(b.max.y).toBeGreaterThan(mob.height - 0.4);
    });
  }

  it('MOBS 22 DEC: a blow changes the pose of every crypt enemy that strikes, and the king has a pose per move', () => {
    for (const kind of CRYPT_MOBS) {
      const mob = createMob(kind);
      mob.update({ t: 1 });
      const still = snapshot(mob);
      mob.update({ t: 1, strike: 0.3 });
      expect(snapshot(mob), kind).not.toEqual(still);
      expect(snapshot(mob).every(Number.isFinite)).toBe(true);
      mob.update({ t: 1, strike: 1 });
      expect(snapshot(mob), kind).toEqual(still);
    }
    const king = createMob('bone_king');
    const acts = (['melee', 'slam', 'rain'] as const).map((act) => {
      king.update({ t: 1, windup: 1, act });
      return JSON.stringify(snapshot(king));
    });
    expect(new Set(acts).size).toBe(3);
    expect(king.deathS).toBeGreaterThan(createMob('rattlebones').deathS);
  });

  it('every baked colour is a real one (24 Dec: all mobs mix in-between shades now, so "one of the 32" no longer holds; names are checked by the Tint type)', () => {
    for (const kind of MOB_KINDS)
      createMob(kind, { elite: true }).root.traverse((o) => {
        const c = o instanceof THREE.Mesh ? (o.geometry as THREE.BufferGeometry).attributes.color : undefined;
        if (c) expect(Array.from(c.array).every((v) => v >= 0 && v <= 1.4), `${kind} ${o.name}`).toBe(true);
      });
  });

  it('PERF 19 Dec: the elite embers are ONE instanced draw of 9 bits that rise over time; the dazed stars one draw of 3', () => {
    const mob = createMob('rattlebones', { elite: true, seed: 2 });
    const embers = mob.root.getObjectByName('embers')!;
    expect(embers.children).toHaveLength(1);
    const m = embers.children[0] as THREE.InstancedMesh;
    expect(m).toBeInstanceOf(THREE.InstancedMesh);
    expect(m.count).toBe(9);
    const y = (i: number): number => {
      const a = new THREE.Matrix4();
      m.getMatrixAt(i, a);
      return new THREE.Vector3().setFromMatrixPosition(a).y;
    };
    mob.update({ t: 1 });
    const before = [0, 1, 2].map(y);
    mob.update({ t: 1.1 });
    expect([0, 1, 2].map(y)).not.toEqual(before);
    for (let i = 0; i < 9; i++) expect(y(i)).toBeGreaterThan(0);
    const stars = mob.root.getObjectByName('stars')!;
    expect(stars.children).toHaveLength(1);
    expect((stars.children[0] as THREE.InstancedMesh).count).toBe(3);
    mob.update({ t: 1, dazed: 1 });
    expect(stars.visible).toBe(true);
    mob.dispose();
  });

  it('the small Twin Ooze is smaller; the Bone King is the biggest', () => {
    const small = createMob('twin_ooze', { small: true });
    const big = createMob('twin_ooze');
    expect(small.radius).toBeLessThan(big.radius);
    expect(small.height).toBeLessThan(big.height);
    const king = createMob('bone_king');
    for (const kind of MOB_KINDS) if (kind !== 'bone_king') expect(createMob(kind).height).toBeLessThan(king.height);
  });

  it('every mob owns its materials (one can flash alone)', () => {
    const a = createMob('rattlebones');
    const b = createMob('rattlebones');
    a.update({ t: 0, hurt: 1 });
    b.update({ t: 0 });
    const first = (m: Mob): THREE.MeshStandardMaterial => {
      let out: THREE.MeshStandardMaterial | null = null;
      m.root.traverse((o) => {
        if (!out && o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial) out = o.material;
      });
      return out!;
    };
    expect(first(a)).not.toBe(first(b));
    expect(first(b).emissive.r).toBe(0);
  });
});
