// LW5 ARRIVAL plan: the glide, the still shot, the signpost arms and spot, the first-day guide glint, the birds, the device memory.
import { describe, expect, it } from 'vitest';
import { dailyFinds, decodeRealm, getCell, newRealm, R_AIR, type RealmGrid, realmLandmarks, tavernPlot } from '@pixel-hotel/shared';
import { ARRIVAL, ARRIVAL_PERCH_Y, arrivalSpot, birdPerches, birdPose, glideFrom, glidePose, guideGlint, punchEdge, readArrival, SIGN_HUD_RIGHT, signArms, signCardX, signSpot, writeArrival } from './realmArrivalPlan.ts';
import { gatePlan, groundY } from './gardenGatePlan.ts';

/** A gen 2 land has no gate: its doorstep, which faces south. */
const doorstepOf = (g: RealmGrid): { x: number; y: number; z: number } => {
  const { x, z } = tavernPlot(g).door;
  return { x, y: groundY(g, x, z), z };
};

const SEEDS = [1, 7, 42, 4242, 90001];
const from = { x: 40, y: 8, z: 10 };
const to = { x: 10, y: 6, z: 30 };
const cheb = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z));

describe('LW5 arrival shot', () => {
  it('glides from the far point to the doorstep, wide to normal zoom, over in under 7 s', () => {
    const a = glidePose(0, from, to, false);
    expect(a.at).toEqual(from);
    expect(a.zoom).toBeCloseTo(ARRIVAL.wide);
    expect(a.done).toBe(false);
    const b = glidePose(ARRIVAL.glideMs, from, to, false);
    expect(b.at).toEqual(to);
    expect(b.zoom).toBe(1);
    expect(b.done).toBe(true);
    expect(ARRIVAL.glideMs).toBeLessThan(7000);
    let lastZ = 0;
    let lastD = Infinity;
    for (let ms = 0; ms <= ARRIVAL.glideMs; ms += 100) {
      const p = glidePose(ms, from, to, false);
      expect(p.zoom).toBeGreaterThanOrEqual(lastZ); // never zooms back out
      const d = Math.hypot(p.at.x - to.x, p.at.z - to.z);
      expect(d).toBeLessThanOrEqual(lastD + 1e-9); // always closer to the door
      lastZ = p.zoom;
      lastD = d;
    }
  });

  it('reduced motion: a still wide shot over the doorstep, then a cut (no pan, no zoom ease)', () => {
    for (const ms of [0, 500, 1999]) {
      const p = glidePose(ms, from, to, true);
      expect(p.at).toEqual(to);
      expect(p.zoom).toBe(ARRIVAL.wide);
      expect(p.done).toBe(false);
    }
    expect(glidePose(ARRIVAL.stillMs, from, to, true)).toEqual({ at: to, zoom: 1, done: true });
  });

  it('starts at the farthest landmark within reach, else straight out from the front', () => {
    for (const seed of SEEDS) {
      const g = decodeRealm(newRealm(seed, undefined, 2));
      const door = doorstepOf(g);
      const marks = realmLandmarks(g.gen, g.seed);
      const f = glideFrom(marks, door, 1);
      const d = Math.hypot(f.x - door.x, f.z - door.z);
      expect(d).toBeLessThanOrEqual(ARRIVAL.farMax);
      expect(d).toBeGreaterThan(5); // a glide, not a nudge
      expect(f.y).toBe(door.y);
    }
    expect(glideFrom([], { x: 5, y: 3, z: 5 }, -1)).toEqual({ x: 5, y: 3, z: 5 - ARRIVAL.fallbackFar });
  });
});

describe('LW5 signpost', () => {
  it('stands beside the doorstep on open ground and names up to 3 landmarks by direction (<= 40 characters)', () => {
    for (const seed of SEEDS) {
      const g = decodeRealm(newRealm(seed, undefined, 2));
      const door = doorstepOf(g);
      const at = signSpot(door, 1, (x, z) => groundY(g, x, z), (x, y, z) => getCell(g, x, y, z) === R_AIR);
      expect(at, `seed ${seed}`).not.toBeNull();
      expect(cheb(at!, door)).toBeLessThanOrEqual(3);
      expect(at!.x).not.toBe(door.x); // never on the door's own column (the road)
      const arms = signArms(realmLandmarks(g.gen, g.seed), at!);
      expect(arms.length).toBeGreaterThan(0);
      expect(arms.length).toBeLessThanOrEqual(ARRIVAL.arms);
      for (const a of arms) {
        expect(a.text.length).toBeLessThanOrEqual(ARRIVAL.armTextMax);
        expect(a.text).toMatch(/^[A-Z][a-z ]+, (north|south|east|west)(-(east|west))?$/);
        expect(Math.hypot(a.dx, a.dz)).toBeCloseTo(1);
      }
      expect(new Set(arms.map((a) => a.id)).size).toBe(arms.length);
      expect(signArms(realmLandmarks(g.gen, g.seed), at!)).toEqual(arms); // same seed, same sign
    }
  });

  it('a land without landmarks has no arms; a landmark by the post is left off', () => {
    const g1 = decodeRealm(newRealm(42, undefined, 1));
    expect(signArms(realmLandmarks(g1.gen, g1.seed), { x: 10, z: 10 })).toEqual([]);
    const near = { def: { id: 'old_well', name: 'The old well', spot: 'well' as const, gift: null, line: '' }, plot: { x0: 11, z0: 10, w: 1, d: 1 } };
    const far = { def: { id: 'ruined_mill', name: 'The ruined mill', spot: 'ruined_mill' as const, gift: null, line: '' }, plot: { x0: 30, z0: 10, w: 2, d: 2 } };
    const arms = signArms([near, far], { x: 10, z: 10 });
    expect(arms.map((a) => a.text)).toEqual(['Ruined mill, east']);
  });
});

describe('LW5 first find near the door (guide glint)', () => {
  const flat = (): number => 5;
  it('none when a find already lies within 10 columns, or when no find is open', () => {
    const door = { x: 50, y: 5, z: 50 };
    expect(guideGlint(door, [], flat)).toBeNull();
    expect(guideGlint(door, [{ id: 'a', x: 59, z: 41 }], flat)).toBeNull();
  });

  it('else a glint within 10 columns of the door toward the NEAREST find', () => {
    const door = { x: 50, y: 5, z: 50 };
    const g = guideGlint(
      door,
      [
        { id: 'far', x: 90, z: 50 },
        { id: 'near', x: 50, z: 70 },
      ],
      flat,
    );
    expect(g).not.toBeNull();
    expect(g!.findId).toBe('near');
    expect(g!.at).toEqual({ x: 50, y: 5, z: 56 });
    expect(guideGlint(door, [{ id: 'x', x: 50, z: 70 }], () => -1)).toBeNull(); // no ground there: no glint
  });

  it('on real islands, every day of a cycle: either a find within 10 of the door or a glint within 10', () => {
    for (const seed of SEEDS) {
      const g = decodeRealm(newRealm(seed, undefined, 2));
      const door = doorstepOf(g);
      for (let day = 20_000; day < 20_008; day++) {
        const finds = dailyFinds(2, seed, day).map((f) => ({ id: f.id, x: f.x, z: f.z }));
        if (finds.length === 0) continue;
        const near = finds.some((f) => cheb(f, door) <= ARRIVAL.firstFindR);
        const glint = guideGlint(door, finds, (x, z) => groundY(g, x, z));
        if (!near) {
          expect(glint, `seed ${seed} day ${day}`).not.toBeNull();
          expect(cheb(glint!.at, door)).toBeLessThanOrEqual(ARRIVAL.firstFindR);
        } else expect(glint).toBeNull();
      }
    }
  });
});

describe('LW5 birds', () => {
  const perches = birdPerches({ x: 20, y: 5, z: 20 }, 10.3, 16);
  it('perch on the fence, none in the open gate, lift off one after another, fly up and away, then are gone', () => {
    expect(perches).toHaveLength(ARRIVAL.birds);
    for (const p of perches) {
      expect(p.y).toBe(10.3);
      expect(Math.abs(p.x - 20.5)).toBeGreaterThan(0.9);
    }
    const p0 = perches[0]!;
    expect(birdPose(-1, 0, p0, 1, false)).toMatchObject({ ...p0, shown: true, flap: 0 });
    expect(birdPose(100, 2, perches[2]!, 1, false)).toMatchObject({ ...perches[2]!, shown: true }); // bird 2 waits 280 ms
    const mid = birdPose(1500, 0, p0, 1, false);
    expect(mid.y).toBeGreaterThan(p0.y + 1);
    expect(mid.z).toBeLessThan(p0.z); // away from a south-facing doorstep = north, over the gate
    expect(birdPose(ARRIVAL.birdFlyMs + 1, 0, p0, 1, false).shown).toBe(false);
  });

  it('reduced motion: perched, wings shut, never flaps', () => {
    for (const ms of [-1, 0, 500, 2000, 9000]) expect(birdPose(ms, 1, perches[1]!, 1, true)).toMatchObject({ ...perches[1]!, flap: 0, shown: true });
  });
});

describe('LW5 device memory', () => {
  it('round-trips; nothing = not seen; a broken note counts as seen (never replays)', () => {
    expect(readArrival(null)).toEqual({ seen: false, day: -1 });
    expect(readArrival(writeArrival({ seen: true, day: 20_123 }))).toEqual({ seen: true, day: 20_123 });
    expect(readArrival('{oops')).toEqual({ seen: true, day: -1 });
    expect(readArrival('{"seen":false,"day":"x"}')).toEqual({ seen: false, day: -1 });
  });
});

describe('F7a arrival spot', () => {
  it('uses the garden gate: its doorstep, side and fence', () => {
    const plan = gatePlan(decodeRealm(newRealm(42)))!;
    const s = arrivalSpot(plan, { x: 1, y: 2, z: 3 });
    expect(s?.doorstep).toEqual(plan.doorstep);
    expect(s?.side).toBe(plan.side);
    expect(s?.perch).toEqual({ y: plan.door.y + ARRIVAL_PERCH_Y, z: plan.door.z + 0.5 });
  });
  it('plays at the arrival cell without a gate (a new land): no fence, no birds', () => {
    expect(arrivalSpot(null, { x: 5, y: 7, z: 9 })).toEqual({ doorstep: { x: 5, y: 7, z: 9 }, side: 'south', perch: null });
    expect(arrivalSpot(null, null)).toBeNull();
  });
});

describe('I2a punchEdge', () => {
  // Flat grass, ground 5 (top block y 4); one dirt block at (14, 4, 10) beside a lower column (13, 10).
  const flat = (x: number, y: number, z: number): string => (y > 4 ? '' : y === 4 ? (x === 14 && z === 10 ? 'dirt' : 'grass') : 'stone');
  const door = { x: 10, y: 5, z: 10 };
  const ground = (x: number, z: number): number => (x === 13 && z === 10 ? 4 : 5);
  it('finds the dirt block whose side shows', () => {
    const k = (x: number, y: number, z: number): string => (x === 13 && z === 10 && y === 4 ? '' : flat(x, y, z));
    expect(punchEdge(door, k, ground)).toEqual({ x: 14, y: 4, z: 10 });
  });
  it('is null when nothing dirt or stone shows', () => {
    expect(punchEdge(door, (_x, y) => (y > 4 ? '' : 'grass'), () => 5)).toBeNull();
  });
  it('prefers dirt over a nearer stone', () => {
    const k = (x: number, y: number, z: number): string => {
      if (y === 4 && z === 10 && (x === 13 || x === 11)) return '';
      if (y === 4 && z === 10 && x === 12) return 'stone';
      return flat(x, y, z);
    };
    const g = (x: number, z: number): number => (z === 10 && (x === 13 || x === 11) ? 4 : 5);
    expect(punchEdge(door, k, g)).toEqual({ x: 14, y: 4, z: 10 });
  });
});

describe('signpost card clamp', () => {
  it('on a phone the card never runs under the right HUD column; on screen everywhere', () => {
    for (const vw of [360, 412]) {
      for (const cx of [-50, 0, 100, 300, vw - 10, vw + 80]) {
        const x = signCardX(cx, 150, vw);
        expect(x + 75).toBeLessThanOrEqual(vw - SIGN_HUD_RIGHT);
        expect(x - 75).toBeGreaterThanOrEqual(8);
      }
    }
    expect(signCardX(500, 150, 1000)).toBe(500); // desktop: where the post is
    expect(signCardX(995, 150, 1000)).toBe(1000 - 8 - 75);
  });
});
