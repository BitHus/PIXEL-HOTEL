import { describe, expect, it } from 'vitest';
import {
  CLAW_PRIZES,
  addClawTokens,
  clawGrab,
  clawLanding,
  clawPileSeed,
  clawRailX,
  clawRailZ,
  clawSwing,
  clawTries,
  clawView,
  ensurePile,
  gripAt,
  idealInput,
  layoutPile,
  nudgeTowardChute,
  pingPong,
  playClaw,
  stageMs,
  winRadius,
  type ClawPile,
} from './claw.ts';
import { clawMashRate, clawWinRate, gaussian } from './clawSkill.ts';
import {
  CLAW_BLOCK_GRIP,
  CLAW_BLOCK_R,
  CLAW_CASE_D,
  CLAW_CASE_W,
  CLAW_CHUTE,
  CLAW_CHUTE_R,
  CLAW_FREE_PER_DAY,
  CLAW_HELP_GRIP,
  CLAW_HOLD,
  CLAW_NUDGE,
  CLAW_PILE_GAP,
  CLAW_REACH_R,
  CLAW_SPECIAL_AFTER_FINDS,
  CLAW_STAGE_MAX_MS,
  CLAW_SWEEP_X,
  CLAW_SWEEP_Z,
  CLAW_SWING_A,
  CLAW_SWING_MS,
  CLAW_TOKEN_CAP,
  SAVE_VERSION,
} from './config.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { createNewPlayer } from './newPlayer.ts';
import { seededRng } from './rng.ts';
import { MIGRATIONS, readSave, toSaveText } from './save.ts';
import { claimRank } from './renown.ts';
import { endNight, startNight, stepNight } from './tavernNight.ts';
import { NIGHT_MS } from './config.ts';

const DAY = '2026-12-01';
const fresh = (): GameState => createNewPlayer(undefined, 0);
const pileOf = (spots: [string, number, number][], misses = 0): ClawPile => ({
  day: DAY,
  special: false,
  prizes: spots.map(([id, x, z], slot) => ({ slot, id, x, z, misses })),
});
const MISS = { xMs: 0, zMs: 0, dropMs: 0 }; // lands in the back-left corner
const withTokens = (s: GameState, tokens: number): GameState => ({ ...s, tavern: { ...s.tavern, claw: { ...s.tavern.claw, tokens } } });

describe('claw data', () => {
  it('28 decor prizes (16 original + 12 MI-9 second shelf) over all four ranks; real furniture, not in the catalog, bound (noDrop)', () => {
    expect(CLAW_PRIZES.length).toBe(28);
    for (const r of ['common', 'rare', 'ultra_rare', 'legendary'] as const) expect(CLAW_PRIZES.some((p) => p.rank === r)).toBe(true);
    for (const p of CLAW_PRIZES) {
      const t = getFurnitureType(p.id);
      expect(t.inCatalog).toBe(false);
      expect(t.noDrop).toBe(true);
      expect(t.rank).toBe(p.rank);
      expect(t.wall).toBe(p.kind === 'wall');
      expect(t.onSurface).toBe(p.kind === 'surface');
    }
  });
  it('the cabinet is a 2 x 1 tavern piece in the catalog', () => {
    const t = getFurnitureType('claw_cabinet');
    expect([t.w, t.d, t.placeIn, t.inCatalog, t.claw]).toEqual([64, 32, 'shop', true, true]);
  });
});

describe('claw pile layout (rng = layout only)', () => {
  it('same day + player = the same pile; another day or player differs', () => {
    const a = layoutPile(DAY, false, seededRng(clawPileSeed(DAY, 1)));
    const b = layoutPile(DAY, false, seededRng(clawPileSeed(DAY, 1)));
    expect(a).toEqual(b);
    expect(layoutPile('2026-12-02', false, seededRng(clawPileSeed('2026-12-02', 1)))).not.toEqual(a);
    expect(clawPileSeed(DAY, 2)).not.toBe(clawPileSeed(DAY, 1));
  });
  it('6 prizes (3 common, 2 rare, 1 ultra rare), spaced, inside the case, clear of the chute; legendary only in the special pile', () => {
    for (let seed = 0; seed < 40; seed++) {
      const p = layoutPile(DAY, false, seededRng(seed));
      expect(p.prizes.length).toBe(6);
      const ranks = p.prizes.map((x) => CLAW_PRIZES.find((c) => c.id === x.id)!.rank);
      expect(ranks.filter((r) => r === 'common').length).toBe(3);
      expect(ranks.filter((r) => r === 'rare').length).toBe(2);
      expect(ranks.filter((r) => r === 'ultra_rare').length).toBe(1);
      expect(ranks).not.toContain('legendary');
      for (const a of p.prizes) {
        expect(a.x).toBeGreaterThan(0);
        expect(a.x).toBeLessThan(CLAW_CASE_W);
        expect(a.z).toBeGreaterThan(0);
        expect(a.z).toBeLessThan(CLAW_CASE_D);
        expect(Math.hypot(a.x - CLAW_CHUTE.x, a.z - CLAW_CHUTE.z)).toBeGreaterThan(CLAW_CHUTE_R);
        for (const b of p.prizes) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(CLAW_PILE_GAP - 1e-9);
      }
      const sp = layoutPile(DAY, true, seededRng(seed));
      expect(sp.prizes.length).toBe(7);
      expect(sp.prizes.filter((x) => CLAW_PRIZES.find((c) => c.id === x.id)!.rank === 'legendary').length).toBe(1);
    }
  });
  it('a landing at any prize centre of a laid-out pile always holds it (full grip, never blocked by the spacing)', () => {
    for (let seed = 0; seed < 20; seed++) {
      const p = layoutPile(DAY, true, seededRng(seed));
      for (const x of p.prizes) {
        const o = clawGrab(p, { x: x.x, z: x.z }).outcome;
        expect(o.kind).toBe('grab');
        if (o.kind === 'grab') expect([o.slot, o.grip, o.blocked]).toEqual([x.slot, 1, false]);
      }
    }
    expect(CLAW_PILE_GAP).toBeGreaterThan(CLAW_BLOCK_R);
  });
});

describe('the moving claw (clawMotion: three timed presses)', () => {
  it('stage 1 runs left to right and back, stage 2 back to front and back, at the config speeds', () => {
    expect(clawRailX(0)).toBe(0);
    expect(clawRailX(1000)).toBeCloseTo(CLAW_SWEEP_X);
    expect(clawRailX((CLAW_CASE_W / CLAW_SWEEP_X) * 1000)).toBeCloseTo(CLAW_CASE_W);
    expect(clawRailX((CLAW_CASE_W / CLAW_SWEEP_X) * 1500)).toBeCloseTo(CLAW_CASE_W / 2); // on the way back
    expect(clawRailX((CLAW_CASE_W / CLAW_SWEEP_X) * 2000)).toBeCloseTo(0);
    expect(clawRailZ(500)).toEqual({ pos: expect.closeTo(CLAW_SWEEP_Z / 2), dir: 1 });
    expect(clawRailZ((CLAW_CASE_D / CLAW_SWEEP_Z) * 1500).dir).toBe(-1);
    expect(pingPong(100, 0, 5)).toEqual({ pos: 0, dir: 1 });
  });
  it('the swing starts at full lag behind the motion, hangs straight every half period and slowly calms', () => {
    expect(clawSwing(0, 1)).toBeCloseTo(-CLAW_SWING_A);
    expect(clawSwing(0, -1)).toBeCloseTo(CLAW_SWING_A);
    expect(clawSwing(CLAW_SWING_MS / 4, 1)).toBeCloseTo(0, 6);
    expect(clawSwing((CLAW_SWING_MS * 3) / 4, 1)).toBeCloseTo(0, 6);
    const later = Math.abs(clawSwing(CLAW_SWING_MS * 4, 1));
    expect(later).toBeLessThan(CLAW_SWING_A);
    expect(later).toBeGreaterThan(CLAW_SWING_A * 0.3); // waiting helps a little, never fully
  });
  it('the landing is a pure function of the three press times; ideal times land on the target', () => {
    for (const [x, z] of [[0.5, 0.5], [2.5, 1.5], [4.4, 2.6]] as const) {
      const l = clawLanding(idealInput(x, z))!;
      expect(l.x).toBeCloseTo(x, 6);
      expect(l.z).toBeCloseTo(z, 6);
    }
    const inp = { xMs: 1234, zMs: 777, dropMs: 90 };
    expect(clawLanding(inp)).toEqual(clawLanding(inp));
    // dropping at once lands a full swing off (no free instant drop)
    const fast = clawLanding({ ...idealInput(2.5, 1.5), dropMs: 0 })!;
    expect(Math.abs(fast.z - 1.5)).toBeCloseTo(CLAW_SWING_A, 6);
  });
  it('bad inputs are null; times past the stage limit count as the limit; the landing stays in the case', () => {
    expect(clawLanding({ xMs: Number.NaN, zMs: 0, dropMs: 0 })).toBeNull();
    expect(clawLanding({ xMs: -1, zMs: 0, dropMs: 0 })).toBeNull();
    expect(clawLanding({ xMs: 0, zMs: Number.POSITIVE_INFINITY, dropMs: 0 })).toBeNull();
    expect(stageMs(CLAW_STAGE_MAX_MS * 5)).toBe(CLAW_STAGE_MAX_MS);
    expect(clawLanding({ xMs: 1e9, zMs: 0, dropMs: 0 })).toEqual(clawLanding({ xMs: CLAW_STAGE_MAX_MS, zMs: 0, dropMs: 0 }));
    for (let i = 0; i < 200; i++) {
      const l = clawLanding({ xMs: i * 47, zMs: i * 31, dropMs: i * 13 })!;
      expect(l.x).toBeGreaterThanOrEqual(0);
      expect(l.x).toBeLessThanOrEqual(CLAW_CASE_W);
      expect(l.z).toBeGreaterThanOrEqual(0);
      expect(l.z).toBeLessThanOrEqual(CLAW_CASE_D);
    }
  });
});

describe('the skill gate (OWNER OPEN numbers in config/claw.ts)', () => {
  const piles = Array.from({ length: 24 }, (_, d) => layoutPile(`2026-12-${d}`, d % 3 === 0, seededRng(clawPileSeed(`g${d}`, 1))));
  const rate = (spread: number): number => piles.reduce((a, p, d) => a + clawWinRate(p, spread, 250, seededRng(d + 1)), 0) / piles.length;
  it('a sharp player (15 ms timing spread) wins most tries', () => {
    expect(rate(15)).toBeGreaterThan(0.9);
  });
  it('a decent player (70 ms) wins about 1 in 3 (between 1 in 4 and 1 in 2)', () => {
    const r = rate(70);
    expect(r).toBeGreaterThan(0.25);
    expect(r).toBeLessThan(0.5);
  });
  it('better timing always wins more; pressing at random times almost never wins', () => {
    expect(rate(30)).toBeGreaterThan(rate(70));
    expect(rate(70)).toBeGreaterThan(rate(150));
    const mash = piles.reduce((a, p, d) => a + clawMashRate(p, 4000, 250, seededRng(d + 50)), 0) / piles.length;
    expect(mash).toBeLessThan(0.1);
  });
  it('gaussian noise is centred and about 1 wide', () => {
    const rng = seededRng(3);
    const xs = Array.from({ length: 4000 }, () => gaussian(rng));
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
    const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length);
    expect(Math.abs(mean)).toBeLessThan(0.06);
    expect(sd).toBeGreaterThan(0.94);
    expect(sd).toBeLessThan(1.06);
  });
});

describe('the grab is skill, not chance', () => {
  it('rarer prizes have a shorter reach and more weight: the win ring shrinks by rank; inside = held', () => {
    expect(CLAW_REACH_R.common).toBeGreaterThan(CLAW_REACH_R.rare);
    expect(CLAW_REACH_R.rare).toBeGreaterThan(CLAW_REACH_R.ultra_rare);
    expect(CLAW_REACH_R.ultra_rare).toBeGreaterThan(CLAW_REACH_R.legendary);
    expect(CLAW_HOLD.common).toBeLessThan(CLAW_HOLD.rare);
    expect(CLAW_HOLD.rare).toBeLessThan(CLAW_HOLD.ultra_rare);
    expect(CLAW_HOLD.ultra_rare).toBeLessThan(CLAW_HOLD.legendary);
    const mug = { slot: 0, id: 'claw_mini_mug', x: 3, z: 1, misses: 0 };
    const owl = { slot: 1, id: 'claw_plush_owl', x: 1.5, z: 0.8, misses: 0 };
    expect(winRadius(mug)).toBeGreaterThan(winRadius(owl));
    const p = pileOf([['claw_mini_mug', 3, 1], ['claw_plush_owl', 1.5, 0.8]]);
    const w = winRadius(mug);
    expect(clawGrab(p, { x: 3 + w - 0.01, z: 1 }).outcome.kind).toBe('grab');
    expect(clawGrab(p, { x: 1.5 + w - 0.01, z: 0.8 }).outcome.kind).not.toBe('grab'); // same offset slips off the legendary
    const r = clawGrab(p, { x: 3, z: 1 });
    expect(r.pile.prizes.map((x) => x.id)).toEqual(['claw_plush_owl']);
  });
  it('grip = 1 - distance / reach (the meter); below the weight it lifts and SLIPS: a nudge toward the chute', () => {
    const mug = { slot: 0, id: 'claw_mini_mug', x: 3, z: 1, misses: 0 };
    expect(gripAt(mug, { x: 3, z: 1 }, false)).toBe(1);
    expect(gripAt(mug, { x: 3 + CLAW_REACH_R.common / 2, z: 1 }, false)).toBe(0.5);
    expect(gripAt(mug, { x: 3 + CLAW_REACH_R.common, z: 1 }, false)).toBe(0);
    expect(gripAt(mug, { x: 3, z: 1 }, true)).toBe(CLAW_BLOCK_GRIP);
    const p = pileOf([['claw_mini_mug', 3, 1]]);
    const off = CLAW_REACH_R.common * (1 - CLAW_HOLD.common / 2); // grip = half the weight
    const o = clawGrab(p, { x: 3 + off, z: 1 }).outcome;
    expect(o.kind).toBe('nudge');
    if (o.kind === 'nudge') {
      expect(o.lifted).toBe(true);
      expect(o.grip).toBeLessThan(o.hold);
      expect(o.grip).toBeGreaterThan(0);
      expect(o.hold).toBe(CLAW_HOLD.common);
    }
  });
  it('the same aim on the same pile is always the same result', () => {
    const p = layoutPile(DAY, false, seededRng(7));
    for (let i = 0; i < 30; i++) {
      const aim = { x: (i * 0.37) % CLAW_CASE_W, z: (i * 0.23) % CLAW_CASE_D };
      expect(clawGrab(p, aim)).toEqual(clawGrab(p, aim));
    }
  });
  it('a neighbour under a prong lowers the grip: a centred landing that would hold now slips', () => {
    const p = pileOf([['claw_mini_mug', 3, 1], ['claw_plush_frog', 3.6, 1]]);
    const r = clawGrab(p, { x: 3.3, z: 1 }); // 0.3 from the mug, 0.3 from the frog
    expect(r.outcome.kind).toBe('nudge');
    if (r.outcome.kind === 'nudge') {
      expect(r.outcome.blocked).toBe(true);
      expect(r.outcome.misses).toBe(1);
    }
  });
  it('a prong edge (beyond the reach, within CLAW_NEAR_MULT) slides the prize CLAW_NUDGE toward the chute without lifting; a far miss touches nothing', () => {
    const p = pileOf([['claw_mini_mug', 3, 1]]);
    const r = clawGrab(p, { x: 3 + CLAW_REACH_R.common * 1.2, z: 1 });
    expect(r.outcome.kind).toBe('nudge');
    if (r.outcome.kind === 'nudge') expect([r.outcome.lifted, r.outcome.grip]).toEqual([false, 0]);
    const moved = r.pile.prizes[0]!;
    expect(Math.hypot(moved.x - 3, moved.z - 1)).toBeCloseTo(CLAW_NUDGE, 1);
    expect(Math.hypot(moved.x - CLAW_CHUTE.x, moved.z - CLAW_CHUTE.z)).toBeLessThan(Math.hypot(3 - CLAW_CHUTE.x, 1 - CLAW_CHUTE.z));
    expect(clawGrab(p, { x: 0.2, z: 0.2 }).outcome).toEqual({ kind: 'empty', land: { x: 0.2, z: 0.2 } });
    expect(clawGrab(p, { x: Number.NaN, z: 1 }).outcome.kind).toBe('empty');
  });
  it('a prize nudged into the chute falls in (won)', () => {
    const near = { x: CLAW_CHUTE.x + CLAW_CHUTE_R + 0.1, z: CLAW_CHUTE.z };
    const p = pileOf([['claw_mini_mug', near.x, near.z], ['claw_plush_frog', 3.6, 0.5]]);
    const r = clawGrab(p, { x: near.x + 0.6, z: near.z });
    expect(r.outcome.kind).toBe('chute');
    expect(r.pile.prizes.map((x) => x.id)).toEqual(['claw_plush_frog']);
    expect(nudgeTowardChute(CLAW_CHUTE)).toEqual({ x: CLAW_CHUTE.x, z: CLAW_CHUTE.z });
  });
  it('after 2 misses on the same prize the claw grips it CLAW_HELP_GRIP better and its win ring grows (said: helped)', () => {
    let p = pileOf([['claw_plush_owl', 3, 1]]);
    const before = winRadius(p.prizes[0]!);
    p = clawGrab(p, { x: 3.3, z: 1 }).pile;
    const r2 = clawGrab(p, { x: p.prizes[0]!.x + 0.3, z: p.prizes[0]!.z });
    expect(r2.outcome.kind === 'nudge' && r2.outcome.helped).toBe(true);
    expect(winRadius(r2.pile.prizes[0]!)).toBeCloseTo(CLAW_REACH_R.legendary * (1 - CLAW_HOLD.legendary + CLAW_HELP_GRIP), 2);
    expect(winRadius(r2.pile.prizes[0]!)).toBeGreaterThan(before);
  });
});

describe('tries and tokens', () => {
  it('3 free tries a day first, then tokens; no tries = refused; the prize goes to the bag through the ledger (claw) and the Book', () => {
    let s = ensurePile(fresh(), DAY);
    expect(clawTries(s, DAY)).toEqual({ free: CLAW_FREE_PER_DAY, tokens: 0 });
    const gems = s.player.wallet.gems;
    const target = s.tavern.claw.pile!.prizes[0]!;
    const r = playClaw(s, idealInput(target.x, target.z), DAY, 5);
    expect('refused' in r).toBe(false);
    if ('refused' in r) return;
    expect(r.prize).toBe(target.id);
    expect(r.paidWith).toBe('free');
    s = r.state;
    expect(s.items.some((i) => i.typeId === target.id && i.roomId === null)).toBe(true);
    expect(s.ledger.at(-1)!.reason).toBe('claw');
    expect(s.player.seen[target.id]).toBeDefined();
    expect(s.player.wallet.gems).toBe(gems);
    for (let i = 0; i < CLAW_FREE_PER_DAY - 1; i++) {
      const x = playClaw(s, MISS, DAY, 6);
      if ('refused' in x) throw new Error(x.refused);
      s = x.state;
    }
    expect(playClaw(s, MISS, DAY, 7)).toEqual({ refused: 'no_tries' });
    s = withTokens(s, 2);
    const t = playClaw(s, MISS, DAY, 8);
    expect('refused' in t ? t.refused : t.paidWith).toBe('token');
    if (!('refused' in t)) expect(t.state.tavern.claw.tokens).toBe(1);
    // a new day: 3 free tries again and a new pile; a clock moved back does not refill
    expect(clawTries(s, '2026-12-02').free).toBe(CLAW_FREE_PER_DAY);
    expect(clawTries(s, '2026-11-30').free).toBe(0);
    expect(ensurePile(s, '2026-12-02').tavern.claw.pile!.day).toBe('2026-12-02');
  });
  it('refuses yesterday’s aim without spending a try and respects the effective day after clock rollback', () => {
    const state = ensurePile(fresh(), DAY);
    const input = { ...MISS, pileDay: clawView(state, DAY).day };
    const next = '2026-12-02';
    expect(playClaw(state, input, next, 0)).toEqual({ refused: 'pile_changed' });
    const refreshed = ensurePile(state, next);
    expect(clawTries(refreshed, next).free).toBe(CLAW_FREE_PER_DAY);
    expect(playClaw(refreshed, { ...input, pileDay: next }, DAY, 0)).toMatchObject({ paidWith: 'free' });
  });
  it('a bad aim is refused and nothing is spent', () => {
    expect(playClaw(fresh(), { xMs: Number.NaN, zMs: 0, dropMs: 0 }, DAY, 0)).toEqual({ refused: 'bad_aim' });
    expect(playClaw(fresh(), { xMs: -5, zMs: 0, dropMs: 0 }, DAY, 0)).toEqual({ refused: 'bad_aim' });
  });
  it('tokens cap at 20 and never go down by earning', () => {
    let t = fresh().tavern;
    t = addClawTokens(t, 25);
    expect(t.claw.tokens).toBe(CLAW_TOKEN_CAP);
    expect(addClawTokens(t, 0)).toBe(t);
  });
  it('earned: 1 per renown rank collected', () => {
    const s = fresh();
    const r = claimRank({ ...s, tavern: { ...s.tavern, renown: 150 } }, 1, 0);
    expect('refused' in r ? -1 : r.state.tavern.claw.tokens).toBe(1);
  });
  it('earned: 1 per night card where someone paid; none for an empty night', () => {
    const s = fresh();
    const r = startNight(s, 0, 1);
    if ('refused' in r) throw new Error(r.refused);
    expect(endNight(r.state, 'left').tavern.claw.tokens).toBe(0);
    const served = { ...r.state, tavern: { ...r.state.tavern, night: { ...r.state.tavern.night!, served: 2 } } };
    expect(endNight(served, 'left').tavern.claw.tokens).toBe(1);
    expect(stepNight(served, NIGHT_MS, true).state.tavern.claw.tokens).toBe(1);
  });
  it('the special pile (legendary) opens at the Book milestone', () => {
    let s = fresh();
    expect(clawView(ensurePile(s, DAY), DAY).special).toBe(false);
    const seen = { ...s.player.seen };
    for (const p of CLAW_PRIZES.slice(0, CLAW_SPECIAL_AFTER_FINDS)) seen[p.id] = { n: 1, at: 0 } as never;
    s = { ...s, player: { ...s.player, seen } };
    const v = clawView(ensurePile(s, DAY), DAY);
    expect(v.special).toBe(true);
    expect(v.prizes.some((p) => p.rank === 'legendary')).toBe(true);
  });
});

describe('SAVE 51 migration (50 -> 51, the claw)', () => {
  it('an old save gets no tokens and no pile; a new save round-trips the pile', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(51);
    expect(typeof MIGRATIONS[50]).toBe('function');
    const s = fresh();
    const { claw: _c, ...old } = s.tavern;
    const r = readSave(JSON.stringify({ version: 50, savedAt: 1, state: { ...s, tavern: old } }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.state.tavern.claw).toEqual({ tokens: 0, freeDay: '', freeUsed: 0, pile: null });
      expect(r.migrated).toBe(true);
    }
    const full = ensurePile(s, DAY);
    const back = readSave(toSaveText(full, 1));
    expect(back.ok && back.state.tavern.claw).toEqual(full.tavern.claw);
  });
});
