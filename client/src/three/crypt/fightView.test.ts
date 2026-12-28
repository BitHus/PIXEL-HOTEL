// C2 + C3 (22 Dec): the pure parts of 'see what you fight' and 'calm screen'.
import { describe, expect, it } from 'vitest';
import { CAM_HOLD_S, CAM_IN_S, CAM_SHIFT_MAX, camK, FIGHT_CAM_OFF, fightOn, foeAsleep, foesNear, CAM_PAIR_MARGIN, CAM_PAIR_ZOOM_MIN, easeFocus, framePair, pairNear, stepFightCam, type FightCam } from './fightCam.ts';
import { CALM_MS, GATE_MAX, PopupGate, SPACE_MS } from './popupGate.ts';
import { NOTCH_MAX, notchStep } from './foeBar3d.ts';
import { floatLift } from './cryptHud3d.ts';
import { GLOW_SELF, selfLight } from '../mobs/mobGlow.ts';
import { createMob, MOB_KINDS } from '../mobs/createMob.ts';

const foe = (id: number, x: number, o: object = {}) => ({ id, kind: 'skeleton', hp: 5, maxHp: 5, x, y: 0, windupMs: 0, awake: true, ...o }) as never;
const run = (enemies: never[], o: object = {}) => ({ player: { x: 0, y: 0 }, enemies, packs: [], ...o }) as never;
const all = () => true;

describe('C2 the fight camera', () => {
  const run1s = (c: FightCam, foes: { x: number; y: number }[], s: number, reduced = false): FightCam => {
    for (let t = 0; t < s; t += 0.02) c = stepFightCam(c, 0.02, { x: 0, y: 0 }, foes, reduced);
    return c;
  };
  it('leans in within CAM_IN_S, holds after the last foe, then goes all the way back', () => {
    let c = run1s({ ...FIGHT_CAM_OFF }, [{ x: 64, y: 0 }], CAM_IN_S + 0.1);
    expect(camK(c)).toBe(1);
    expect(c.x).toBeGreaterThan(0);
    c = run1s(c, [], CAM_HOLD_S - 0.2);
    expect(camK(c)).toBe(1);
    c = run1s(c, [], 6);
    expect(camK(c)).toBe(0);
    expect(Math.abs(c.x)).toBeLessThan(1e-3);
  });
  it('never shifts further than the cap, and stands still with reduced motion', () => {
    const c = run1s({ ...FIGHT_CAM_OFF }, [{ x: 900, y: 900 }], 5);
    expect(Math.hypot(c.x, c.z)).toBeLessThanOrEqual(CAM_SHIFT_MAX + 1e-9);
    expect(run1s({ ...FIGHT_CAM_OFF }, [{ x: 64, y: 0 }], 2, true)).toEqual(FIGHT_CAM_OFF);
  });
  it('a sleeping pack or a hidden foe is no fight; a blow on its way always is', () => {
    const asleep = run([foe(1, 40)], { packs: [{ room: 0, ids: [1] }] });
    expect(foeAsleep(asleep, foe(1, 40))).toBe(true);
    expect(fightOn(asleep, all)).toBe(false);
    expect(fightOn(run([foe(1, 40)]), all)).toBe(true);
    expect(fightOn(run([foe(1, 40)]), () => false)).toBe(false);
    expect(fightOn(run([foe(1, 40, { windupMs: 200 })]), () => false)).toBe(true);
    expect(foesNear(run([foe(1, 40), foe(2, 400)]), all, 96)).toHaveLength(1);
  });
});

describe('C3 the popup gate', () => {
  it('holds everything during a fight and gives it back one by one', () => {
    const g = new PopupGate();
    const out: string[] = [];
    g.say(() => out.push('now'), 0);
    expect(out).toEqual(['now']);
    g.update(10_000, true);
    g.say(() => out.push('a'), 10_000);
    g.say(() => out.push('b'), 10_100);
    g.update(12_000, true);
    expect(out).toEqual(['now']);
    g.update(13_000, false);
    g.update(13_000 + CALM_MS - 1, false);
    expect(out).toEqual(['now']);
    g.update(13_000 + CALM_MS, false);
    expect(out).toEqual(['now', 'a']);
    g.update(13_000 + CALM_MS + SPACE_MS - 1, false);
    expect(out).toHaveLength(2);
    g.update(13_000 + CALM_MS + SPACE_MS, false);
    expect(out).toEqual(['now', 'a', 'b']);
  });
  it('the first words of a run come one by one, also on a calm screen', () => {
    const g = new PopupGate();
    const out: string[] = [];
    g.later(() => out.push('name'), 0);
    g.later(() => out.push('how'), 0);
    g.update(16, false);
    g.update(32, false);
    expect(out).toEqual(['name']);
    g.update(16 + SPACE_MS, false);
    expect(out).toEqual(['name', 'how']);
  });
  it('drops what is out of date and keeps at most GATE_MAX', () => {
    const g = new PopupGate();
    const out: number[] = [];
    g.update(0, true);
    g.say(() => out.push(-1), 0, 100);
    g.update(500, false);
    g.update(5000, false);
    expect(out).toEqual([]);
    g.update(6000, true);
    for (let i = 0; i < GATE_MAX + 3; i++) g.say(() => out.push(i), 6000);
    expect(g.waiting).toBe(GATE_MAX);
    g.clear();
    expect(g.waiting).toBe(0);
  });
});

describe('C3 numbers and bars', () => {
  it('a float takes the lowest free line', () => {
    expect(floatLift([])).toBe(0);
    expect(floatLift([40])).toBe(0);
    const a = floatLift([5]);
    const b = floatLift([5, a]);
    expect(a - 5).toBeGreaterThanOrEqual(14);
    expect(b - a).toBeGreaterThanOrEqual(14);
  });
  it('one notch per plain hit, none for a one-hit foe or a comb', () => {
    expect(notchStep(12, 4, 4)).toBeCloseTo(1 / 3);
    expect(notchStep(4, 4, 6)).toBe(0);
    expect(notchStep((NOTCH_MAX + 1) * 5, 4, 6)).toBe(0);
    expect(notchStep(0, 4, 6)).toBe(0);
  });
});

describe('C2 the mob light and sleep', () => {
  it('more light of its own far from the torch, less asleep', () => {
    expect(selfLight(0, 0)).toBeCloseTo(GLOW_SELF.near);
    expect(selfLight(5, 0)).toBeCloseTo(GLOW_SELF.far);
    expect(selfLight(1, 1)).toBeLessThan(selfLight(1, 0));
  });
  it('every kind sleeps with a finite pose and wakes back into the same one', () => {
    for (const kind of MOB_KINDS) {
      const m = createMob(kind, { standout: true, seed: 2 });
      const snap = () => {
        const v: number[] = [];
        m.root.traverse((o) => v.push(...o.position.toArray(), o.rotation.x, o.rotation.y, o.rotation.z, ...o.scale.toArray()));
        return v;
      };
      m.update({ t: 1 });
      const up = snap();
      m.update({ t: 1, sleep: 1 });
      const down = snap();
      expect(down.every(Number.isFinite), kind).toBe(true);
      expect(down, kind).not.toEqual(up);
      m.update({ t: 1 });
      expect(snap(), kind).toEqual(up);
      m.dispose();
    }
  });
});

describe('SET PAIRS: the view holds both of a pair', () => {
  const at = (id: number, x: number) => ({ id, x, y: 0, hp: 5, kind: 'skeleton' }) as never;
  it('counts a pair that is near and in view, asleep too; not a loose foe, one far off or a cleared room', () => {
    const r = (o: object) => run([at(1, 60), at(2, 200), at(3, 150), at(4, 400)], { packs: [{ room: 1, ids: [1, 2, 4], duo: 'shield', ...o }] });
    expect(pairNear(r({}), () => true).map((e) => e.id)).toEqual([1, 2]);
    expect(pairNear(r({}), (id) => id !== 2).map((e) => e.id)).toEqual([1, 2]);
    expect(pairNear(r({}), () => false)).toEqual([]);
    expect(pairNear(r({ duo: undefined }), () => true)).toEqual([]);
    expect(pairNear(r({ cleared: true }), () => true)).toEqual([]);
  });
  it('player and pair fit from left to right from every side of the turn, and nothing moves that fits already', () => {
    const half = 3.4;
    for (let a = 0; a < 8; a++) {
      const right = { x: Math.cos((a * Math.PI) / 4), z: -Math.sin((a * Math.PI) / 4) };
      const foes = [{ x: -2, z: 1 }, { x: -4.5, z: 3 }];
      const f = framePair({ zoom: 1.46, x: -0.5, z: 0.3 }, foes, right, half);
      expect(f.zoom).toBeGreaterThanOrEqual(CAM_PAIR_ZOOM_MIN);
      for (const p of [{ x: 0, z: 0 }, ...foes]) expect(Math.abs((p.x - f.x) * right.x + (p.z - f.z) * right.z)).toBeLessThanOrEqual(half / f.zoom - CAM_PAIR_MARGIN + 1e-9);
    }
    const near = { zoom: 1, x: 0.1, z: 0 };
    expect(framePair(near, [{ x: 1, z: 0 }], { x: 1, z: 0 }, half)).toEqual(near);
    expect(framePair(near, [], { x: 1, z: 0 }, half)).toEqual(near);
  });
  it('counts the slack of the follow: a player off the middle is still framed with both', () => {
    const f = framePair({ zoom: 1, x: 0, z: 0 }, [{ x: 3, z: 0 }], { x: 1, z: 0 }, 3.4, 1.2);
    expect(4.2 - f.x).toBeLessThanOrEqual(3.4 - CAM_PAIR_MARGIN + 1e-9);
    expect(1.2 - f.x).toBeGreaterThan(-3.4 + CAM_PAIR_MARGIN - 1e-9);
  });
  it('goes there smoothly, and stays put with reduced motion', () => {
    let f = { zoom: 1, x: 0, z: 0 };
    f = easeFocus(f, { zoom: 0.8, x: 2, z: 0 }, 1 / 60, false);
    expect(f.x).toBeLessThan(0.2);
    for (let i = 0; i < 120; i++) f = easeFocus(f, { zoom: 0.8, x: 2, z: 0 }, 1 / 60, false);
    expect(f.x).toBeCloseTo(2, 1);
    expect(easeFocus(f, { zoom: 0.8, x: 2, z: 0 }, 1 / 60, true)).toEqual({ zoom: 1, x: 0, z: 0 });
  });
});
