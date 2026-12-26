// C2 + C3 (22 Dec): the pure parts of 'see what you fight' and 'calm screen'.
import { describe, expect, it } from 'vitest';
import { CAM_HOLD_S, CAM_IN_S, CAM_SHIFT_MAX, camK, FIGHT_CAM_OFF, fightOn, foeAsleep, foesNear, pairFar, stepFightCam, type FightCam } from './fightCam.ts';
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
  it('one of an awake pair past the close picture is counted; a loose foe, a sleeper and one far off are not', () => {
    const r = (o: object) => run([at(1, 60), at(2, 140), at(3, 150), at(4, 260)], { packs: [{ room: 1, ids: [1, 2, 4], duo: 'shield', woke: true, ...o }] });
    expect(pairFar(r({}), () => true).map((e) => e.id)).toEqual([2]);
    expect(pairFar(r({ woke: undefined }), () => true)).toEqual([]);
    expect(pairFar(r({ duo: undefined }), () => true)).toEqual([]);
  });
  it('the view gives its lean-in back and shifts further while it lasts', () => {
    let c: FightCam = { ...FIGHT_CAM_OFF };
    for (let i = 0; i < 60; i++) c = stepFightCam(c, 1 / 30, { x: 0, y: 0 }, [{ x: 60, y: 0 }], false, [{ x: 400, y: 0 }]);
    expect(c.wide).toBeGreaterThan(0.95);
    expect(c.x).toBeGreaterThan(CAM_SHIFT_MAX);
    for (let i = 0; i < 60; i++) c = stepFightCam(c, 1 / 30, { x: 0, y: 0 }, [{ x: 60, y: 0 }], false);
    expect(c.wide).toBeLessThan(0.05);
  });
});
