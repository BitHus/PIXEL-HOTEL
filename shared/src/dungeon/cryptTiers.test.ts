import { describe, expect, it } from 'vitest';
import {
  addSeen, applyElders, bossNextMove, CRYPT_TIERS, CRYPT_TIERS_MAX, cryptTierCleared, cryptTierKey, cryptTierOpen, createNewPlayer, enemyKey, finishRun,
  floorThreat, generateFloor, getClothing, getFurnitureType, newRun, onFloor, RANKS, seededRng, slashLookOf, startRun, STAIRS_HEAL, step,
  TIER_KING_GUARDS, TIER_THREAT_MAX, topCryptTier, withKingGuards, type DungeonRun, type GameState,
} from '../index.ts';
import { stairsHealShare } from './shrine.ts';

const kinged = (cleared = 0): GameState => {
  const s = createNewPlayer(undefined, 0);
  let seen = addSeen(s.player.seen, enemyKey('bone_king'), 1, 1);
  for (let n = 1; n <= cleared; n++) seen = addSeen(seen, cryptTierKey(n), 1, 1);
  return { ...s, player: { ...s.player, seen } };
};
const start = (s: GameState, tier: number): DungeonRun => startRun(s, 7, 1, undefined, [], true, undefined, true, tier).run;
const won = (r: DungeonRun, status: 'left' | 'dead' = 'left'): DungeonRun => ({ ...r, status, bossDefeated: true, kills: { bone_king: 1 } });
const pieces = (s: GameState, t: (typeof CRYPT_TIERS)[number]): number =>
  t.prize.kind === 'clothing' ? (s.player.wardrobe[t.prize.id] ?? 0) : s.items.filter((i) => i.typeId === t.prize.id).length;

describe('crypt tiers', () => {
  it('open one by one: the king first, then the tier below', () => {
    expect(topCryptTier({})).toBe(0);
    for (let c = 0; c <= CRYPT_TIERS_MAX; c++) {
      const seen = kinged(c).player.seen;
      expect(topCryptTier(seen)).toBe(Math.min(CRYPT_TIERS_MAX, c + 1));
      for (let n = 1; n <= 5; n++) expect(cryptTierOpen(seen, n)).toBe(n <= c + 1);
    }
    for (const n of [0, 6, 1.5, Number.NaN]) expect(cryptTierOpen(kinged(5).player.seen, n)).toBe(false);
  });

  it('a closed tier starts an ordinary run', () => {
    const r = start(kinged(), 3);
    expect([r.tier, r.elderTier]).toEqual([undefined, undefined]);
    expect(start(kinged(2), 3)).toMatchObject({ tier: 3, elderTier: true });
  });

  it('pays every prize once, also when you fall after the king; every prize exists and the ranks only go up', () => {
    let s = kinged();
    let rank = -1;
    for (const t of CRYPT_TIERS) {
      const r = RANKS.indexOf(t.prize.kind === 'clothing' ? getClothing(t.prize.id)!.rank : getFurnitureType(t.prize.id).rank);
      expect(r).toBeGreaterThanOrEqual(rank);
      rank = r;
      const run = start(s, t.n);
      expect(pieces(finishRun(s, { ...run, status: 'left' }, 5)!, t)).toBe(0); // out without the king
      const paid = finishRun(s, won(run, 'dead'), 5)!;
      expect(pieces(paid, t)).toBe(1);
      expect(cryptTierCleared(paid.player.seen, t.n)).toBe(true);
      expect(paid.player.wallet).toEqual(s.player.wallet);
      expect(pieces(finishRun(paid, won(run), 6)!, t)).toBe(1);
      s = paid;
    }
  });

  it('an Elder crypt run saved before counts as tier I; an ordinary win pays no tier', () => {
    const s = kinged();
    const { tier: _, ...old } = start(s, 1);
    expect(cryptTierCleared(finishRun(s, won(old), 5)!.player.seen, 1)).toBe(true);
    expect(cryptTierCleared(finishRun(s, won(start(s, 0)), 5)!.player.seen, 1)).toBe(false);
  });

  it('the slash follows the highest tier that has one', () => {
    expect([0, 1, 2, 3, 4, 5].map((c) => slashLookOf(kinged(c).player.seen))).toEqual(['plain', 'plain', 'silver', 'silver', 'moon', 'ghost']);
  });

  it('II: half the stairs; III: more traps, still by the same safe rules', () => {
    expect(stairsHealShare({ tier: 1 })).toBe(STAIRS_HEAL);
    expect(stairsHealShare({ tier: 2 })).toBeCloseTo(STAIRS_HEAL / 2);
    let more = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const o = { seed, xp: 0, gear: [], potions: 0, life: true, elders: true, elderTier: true };
      const a = newRun({ ...o, tier: 2 }).traps!.items.length;
      const b = newRun({ ...o, tier: 3 }).traps!.items.length;
      expect(b).toBeGreaterThanOrEqual(a);
      more += b - a;
    }
    expect(more / 30).toBeGreaterThan(2);
  });

  it('IV: the king keeps no order, never the same blow twice, and all three come by', () => {
    for (const phase of [2, 3] as const) {
      const orders = new Set<string>();
      for (let seed = 1; seed <= 40; seed++) {
        const moves = Array.from({ length: 12 }, (_, n) => bossNextMove({ phase, n, staggerMs: 0, off: [] }, seed));
        moves.forEach((m, i) => i > 0 && expect(m).not.toBe(moves[i - 1]));
        expect(new Set(moves).size).toBe(3);
        orders.add(moves.slice(0, 5).join());
      }
      expect(orders.size).toBeGreaterThan(10);
    }
  });

  it('V: two elder guards stand beside the king on free floor, and only there', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const plan = generateFloor(seed, 3, 2, undefined, true);
      const guarded = withKingGuards(plan, 3, 5);
      const guards = guarded.enemies.slice(plan.enemies.length);
      expect(guards).toHaveLength(TIER_KING_GUARDS);
      for (const g of guards) expect([g.kind, g.elder, onFloor(plan.map, g)]).toEqual(['skeleton', true, true]);
      expect(new Set(guarded.enemies.map((e) => e.id)).size).toBe(guarded.enemies.length);
      expect(withKingGuards(plan, 3, 4)).toBe(plan);
      const first = generateFloor(seed, 1, 2);
      expect(withKingGuards(first, 1, 5)).toBe(first);
    }
  });

  it('the tier rides along to the king, guards and all', () => {
    let r = start(kinged(4), 5);
    for (const f of [2, 3]) r = step({ ...r, status: 'exit_choice', runes: undefined }, [{ t: 'choose_exit', choice: 'deeper' }], 0, seededRng(f));
    expect([r.floor, r.tier]).toEqual([3, 5]);
    const king = r.enemies.find((e) => e.kind === 'bone_king')!;
    expect(r.enemies.filter((e) => e.kind === 'skeleton' && e.elder && Math.hypot(e.x - king.x, e.y - king.y) < 60).length).toBeGreaterThanOrEqual(TIER_KING_GUARDS);
  });

  it(`GATE: the top tier's floors are at most ${TIER_THREAT_MAX}x as dangerous as ordinary ones`, () => {
    for (const n of [1, 2, 3]) {
      let plain = 0;
      let hard = 0;
      for (let seed = 1; seed <= 60; seed++) {
        const plan = generateFloor(seed, n, 2, undefined, true);
        plain += floorThreat(applyElders(plan, seed, n));
        hard += floorThreat(withKingGuards(applyElders(plan, seed, n, true), n, 5));
      }
      expect(hard / plain).toBeLessThanOrEqual(TIER_THREAT_MAX);
    }
  });
});
