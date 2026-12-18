import { describe, expect, it } from 'vitest';
import { CARNIVAL_ALWAYS_OPEN, CARNIVAL_ENABLED, CARNIVAL_GEM_CAP, CARNIVAL_PET_IDS, CARNIVAL_TICKET_PER_QUEST } from './config.ts';
import { carnivalTicketRewardLine, carnivalTicketsForQuest, isCarnivalOpen, nextOpening } from './carnival.ts';
import { carnivalGems, carnivalOdds, carnivalPool, rollCarnivalPrize } from './carnivalPrizes.ts';
import { getMaterialType } from './materials.ts';
import { getClothing } from './clothing.ts';
import { getFurnitureType } from './furniture.ts';
import { seededRng } from './rng.ts';
import { lineBlocked } from './trade.ts';

const H = 3_600_000;
const D = 86_400_000;
// 2026-12-02 is a Wednesday, 12-05 Saturday, 12-07 Monday.
const wed = Date.UTC(2026, 11, 2);
const sat = Date.UTC(2026, 11, 5);
const mon = Date.UTC(2026, 11, 7);

describe('carnival opening hours', () => {
  it('the shipped config is the SMALL version (KEUZE-14DEC 5): on and open at every hour', () => {
    expect(CARNIVAL_ENABLED).toBe(true);
    expect(CARNIVAL_ALWAYS_OPEN).toBe(true);
    for (const t of [wed + 3 * H, wed + 12 * H, wed + 20 * H, mon + 5 * H, sat + 12 * H]) {
      expect(isCarnivalOpen(t)).toBe(true);
      expect(nextOpening(t)).toBe(t);
    }
    expect(carnivalTicketsForQuest()).toBe(CARNIVAL_TICKET_PER_QUEST);
  });
  it('the kill switch off makes everything inert', () => {
    expect(isCarnivalOpen(sat + 12 * H, false)).toBe(false);
    expect(isCarnivalOpen(wed + 20 * H, false)).toBe(false);
    expect(nextOpening(sat + 12 * H, false)).toBeNull();
    expect(carnivalTicketsForQuest(false)).toBe(0);
    expect(carnivalTicketRewardLine(false)).toBeNull();
    expect(rollCarnivalPrize(seededRng(1), false)).toBeNull();
  });
  it('with CARNIVAL_ALWAYS_OPEN false: open weekday evenings 18:00 to 23:00 only', () => {
    expect(isCarnivalOpen(wed + 17 * H + 59 * 60_000, true, false)).toBe(false);
    expect(isCarnivalOpen(wed + 18 * H, true, false)).toBe(true);
    expect(isCarnivalOpen(wed + 22 * H + 59 * 60_000, true, false)).toBe(true);
    expect(isCarnivalOpen(wed + 23 * H, true, false)).toBe(false);
    expect(isCarnivalOpen(wed + 3 * H, true, false)).toBe(false);
  });
  it('open all weekend, shut Monday daytime', () => {
    expect(isCarnivalOpen(sat + 3 * H, true, false)).toBe(true);
    expect(isCarnivalOpen(sat + D + 23 * H + 30 * 60_000, true, false)).toBe(true);
    expect(isCarnivalOpen(mon + 3 * H, true, false)).toBe(false);
    expect(isCarnivalOpen(mon + 18 * H, true, false)).toBe(true);
  });
  it('nextOpening: now while open, else the next start', () => {
    expect(nextOpening(wed + 19 * H, true, false)).toBe(wed + 19 * H);
    expect(nextOpening(wed + 10 * H, true, false)).toBe(wed + 18 * H);
    expect(nextOpening(wed + 23 * H, true, false)).toBe(wed + D + 18 * H);
    expect(nextOpening(sat - 30 * 60_000, true, false)).toBe(sat);
    expect(nextOpening(mon + 5 * H, true, false)).toBe(mon + 18 * H);
  });
  it('quest ticket line when on', () => {
    expect(carnivalTicketsForQuest(true)).toBe(CARNIVAL_TICKET_PER_QUEST);
    expect(carnivalTicketRewardLine(true)).toContain('carnival ticket');
  });
});

describe('carnival ticket item', () => {
  it('is a plain bag material, tradeable later (not bound)', () => {
    const m = getMaterialType('carnival_ticket');
    expect(m.noDrop).not.toBe(true);
    expect(lineBlocked({ kind: 'material', id: 'carnival_ticket', qty: 1 } as never)).toBeNull();
  });
});

describe('carnival prizes', () => {
  it('odds are data: ranks sum to 1, kinds sum to 1 per rank, legendary is the pet only', () => {
    const odds = carnivalOdds();
    expect(odds.reduce((a, r) => a + r.chance, 0)).toBeCloseTo(1, 9);
    for (const r of odds) expect(r.kinds.reduce((a, k) => a + k.chance, 0)).toBeCloseTo(1, 9);
    const leg = odds.find((o) => o.rank === 'legendary')!;
    expect(leg.kinds.map((k) => k.kind)).toEqual(['pet']);
    expect(leg.chance).toBeLessThan(0.01);
  });
  it('gems are tiny and capped', () => {
    for (const r of ['common', 'rare', 'ultra_rare', 'legendary'] as const) expect(carnivalGems(r)).toBeLessThanOrEqual(CARNIVAL_GEM_CAP);
  });
  it('pools hold real ids', () => {
    for (const r of ['common', 'rare', 'ultra_rare'] as const) {
      for (const id of carnivalPool('furniture', r)) expect(getFurnitureType(id)).toBeDefined();
      for (const id of carnivalPool('clothing', r)) expect(getClothing(id)).toBeDefined();
    }
    expect(carnivalPool('pet', 'legendary')).toEqual([...CARNIVAL_PET_IDS]);
    expect(carnivalPool('pet', 'common')).toEqual([]);
  });
  it('rolls are deterministic, valid, and follow rank odds roughly', () => {
    const a = seededRng(7);
    const b = seededRng(7);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 4000; i++) {
      const p = rollCarnivalPrize(a, true)!;
      expect(p).toEqual(rollCarnivalPrize(b, true));
      expect(p.qty).toBeGreaterThan(0);
      if (p.kind === 'gems') expect(p.qty).toBeLessThanOrEqual(CARNIVAL_GEM_CAP);
      if (p.kind === 'pet') expect(CARNIVAL_PET_IDS).toContain(p.id);
      if (p.rank === 'legendary') expect(p.kind).toBe('pet');
      counts[p.rank] = (counts[p.rank] ?? 0) + 1;
    }
    expect(counts.common! / 4000).toBeGreaterThan(0.65);
    expect(counts.common! / 4000).toBeLessThan(0.85);
  });
  it('rng extremes never throw', () => {
    expect(rollCarnivalPrize(() => 0, true)).not.toBeNull();
    expect(rollCarnivalPrize(() => 0.999999, true)).not.toBeNull();
  });
});
