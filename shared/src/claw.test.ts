import { describe, expect, it } from 'vitest';
import {
  CLAW_PRIZES,
  addClawTokens,
  clawGrab,
  clawPileSeed,
  clawTries,
  clawView,
  ensurePile,
  gripRadius,
  layoutPile,
  nudgeTowardChute,
  playClaw,
  type ClawPile,
} from './claw.ts';
import {
  CLAW_BLOCK_R,
  CLAW_CASE_D,
  CLAW_CASE_W,
  CLAW_CHUTE,
  CLAW_CHUTE_R,
  CLAW_FREE_PER_DAY,
  CLAW_GRIP_R,
  CLAW_HELP_R,
  CLAW_NUDGE,
  CLAW_PILE_GAP,
  CLAW_SPECIAL_AFTER_FINDS,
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
const withTokens = (s: GameState, tokens: number): GameState => ({ ...s, tavern: { ...s.tavern, claw: { ...s.tavern.claw, tokens } } });

describe('claw data', () => {
  it('16 original decor prizes over all four ranks; real furniture, not in the catalog, bound (noDrop)', () => {
    expect(CLAW_PRIZES.length).toBe(16);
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
  it('a grab at any prize centre of a laid-out pile always grabs it (never blocked by the spacing)', () => {
    for (let seed = 0; seed < 20; seed++) {
      const p = layoutPile(DAY, true, seededRng(seed));
      for (const x of p.prizes) expect(clawGrab(p, { x: x.x, z: x.z }).outcome).toEqual({ kind: 'grab', slot: x.slot, id: x.id });
    }
    expect(CLAW_PILE_GAP).toBeGreaterThan(CLAW_BLOCK_R);
  });
});

describe('the grab is skill, not chance', () => {
  it('grip radius per rank: bigger for common, smaller for legendary; inside = a grab that holds', () => {
    expect(CLAW_GRIP_R.common).toBeGreaterThan(CLAW_GRIP_R.rare);
    expect(CLAW_GRIP_R.rare).toBeGreaterThan(CLAW_GRIP_R.ultra_rare);
    expect(CLAW_GRIP_R.ultra_rare).toBeGreaterThan(CLAW_GRIP_R.legendary);
    const p = pileOf([['claw_mini_mug', 3, 1], ['claw_plush_owl', 1.5, 0.8]]);
    expect(clawGrab(p, { x: 3 + CLAW_GRIP_R.common - 0.01, z: 1 }).outcome.kind).toBe('grab');
    expect(clawGrab(p, { x: 1.5 + CLAW_GRIP_R.common - 0.01, z: 0.8 }).outcome.kind).not.toBe('grab'); // same offset misses the legendary
    const r = clawGrab(p, { x: 3, z: 1 });
    expect(r.pile.prizes.map((x) => x.id)).toEqual(['claw_plush_owl']);
  });
  it('the same aim on the same pile is always the same result', () => {
    const p = layoutPile(DAY, false, seededRng(7));
    for (let i = 0; i < 30; i++) {
      const aim = { x: (i * 0.37) % CLAW_CASE_W, z: (i * 0.23) % CLAW_CASE_D };
      expect(clawGrab(p, aim)).toEqual(clawGrab(p, aim));
    }
  });
  it('a neighbour touching a prong blocks the grab: a near miss that nudges the prize toward the chute', () => {
    const p = pileOf([['claw_mini_mug', 3, 1], ['claw_plush_frog', 3.6, 1]]);
    const r = clawGrab(p, { x: 3.3, z: 1 }); // in the mug's grip, 0.3 from the frog
    expect(r.outcome.kind).toBe('nudge');
    if (r.outcome.kind === 'nudge') {
      expect(r.outcome.blocked).toBe(true);
      expect(r.outcome.misses).toBe(1);
    }
  });
  it('a near miss slides the prize CLAW_NUDGE toward the chute; a far miss touches nothing', () => {
    const p = pileOf([['claw_mini_mug', 3, 1]]);
    const r = clawGrab(p, { x: 3 + CLAW_GRIP_R.common * 1.3, z: 1 });
    expect(r.outcome.kind).toBe('nudge');
    const moved = r.pile.prizes[0]!;
    expect(Math.hypot(moved.x - 3, moved.z - 1)).toBeCloseTo(CLAW_NUDGE, 1);
    expect(Math.hypot(moved.x - CLAW_CHUTE.x, moved.z - CLAW_CHUTE.z)).toBeLessThan(Math.hypot(3 - CLAW_CHUTE.x, 1 - CLAW_CHUTE.z));
    expect(clawGrab(p, { x: 0.2, z: 0.2 }).outcome).toEqual({ kind: 'empty' });
  });
  it('a prize nudged into the chute falls in (won)', () => {
    const near = { x: CLAW_CHUTE.x + CLAW_CHUTE_R + 0.1, z: CLAW_CHUTE.z };
    const p = pileOf([['claw_mini_mug', near.x, near.z], ['claw_plush_frog', 3.6, 0.5]]);
    const r = clawGrab(p, { x: near.x + 0.6, z: near.z });
    expect(r.outcome.kind).toBe('chute');
    expect(r.pile.prizes.map((x) => x.id)).toEqual(['claw_plush_frog']);
    expect(nudgeTowardChute(CLAW_CHUTE)).toEqual({ x: CLAW_CHUTE.x, z: CLAW_CHUTE.z });
  });
  it('after 2 misses on the same prize its grip radius grows by CLAW_HELP_R (said: helped)', () => {
    let p = pileOf([['claw_plush_owl', 3, 1]]);
    expect(gripRadius(p.prizes[0]!)).toBe(CLAW_GRIP_R.legendary);
    p = clawGrab(p, { x: 3.35, z: 1 }).pile;
    const r2 = clawGrab(p, { x: p.prizes[0]!.x + 0.35, z: p.prizes[0]!.z });
    expect(r2.outcome.kind === 'nudge' && r2.outcome.helped).toBe(true);
    expect(gripRadius(r2.pile.prizes[0]!)).toBeCloseTo(CLAW_GRIP_R.legendary + CLAW_HELP_R);
  });
});

describe('tries and tokens', () => {
  it('3 free tries a day first, then tokens; no tries = refused; the prize goes to the bag through the ledger (claw) and the Book', () => {
    let s = ensurePile(fresh(), DAY);
    expect(clawTries(s, DAY)).toEqual({ free: CLAW_FREE_PER_DAY, tokens: 0 });
    const gems = s.player.wallet.gems;
    const target = s.tavern.claw.pile!.prizes[0]!;
    const r = playClaw(s, { x: target.x, z: target.z }, DAY, 5);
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
      const x = playClaw(s, { x: 0.1, z: 0.1 }, DAY, 6);
      if ('refused' in x) throw new Error(x.refused);
      s = x.state;
    }
    expect(playClaw(s, { x: 0.1, z: 0.1 }, DAY, 7)).toEqual({ refused: 'no_tries' });
    s = withTokens(s, 2);
    const t = playClaw(s, { x: 0.1, z: 0.1 }, DAY, 8);
    expect('refused' in t ? t.refused : t.paidWith).toBe('token');
    if (!('refused' in t)) expect(t.state.tavern.claw.tokens).toBe(1);
    // a new day: 3 free tries again and a new pile; a clock moved back does not refill
    expect(clawTries(s, '2026-12-02').free).toBe(CLAW_FREE_PER_DAY);
    expect(clawTries(s, '2026-11-30').free).toBe(0);
    expect(ensurePile(s, '2026-12-02').tavern.claw.pile!.day).toBe('2026-12-02');
  });
  it('a bad aim is refused and nothing is spent', () => {
    expect(playClaw(fresh(), { x: Number.NaN, z: 1 }, DAY, 0)).toEqual({ refused: 'bad_aim' });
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
