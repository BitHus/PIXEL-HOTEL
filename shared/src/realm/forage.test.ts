// G6 WILD PATCHES: seeded spots, real-time regrow, the season picks the kind, only existing crops, never gems or gold.
import { describe, expect, it } from 'vitest';
import { FORAGE_REGROW_MS, FORAGE_SPOTS_MAX, FORAGE_SPOTS_MIN } from '../config/realmForage.ts';
import { getMaterialType } from '../materials.ts';
import type { MaterialId } from '../types.ts';
import { world2 } from './gen2/world.ts';
import { FORAGE_KINDS, FORAGE_SEASONS, forageKindOf, forageSeason, forageSpotAt, forageSpots, forageView, pickForage } from './forage.ts';
import { newRealm } from './state.ts';
import { realmKit } from './testKit.ts';

const seeds = Array.from({ length: 30 }, (_, i) => i * 7919 + 3);
const at = (m: number): number => Date.UTC(2026, m - 1, 15);

function island(seed: number) {
  const { s: s0 } = realmKit(undefined, 2);
  return { ...s0, realm: newRealm(seed, undefined, 2) };
}

describe('forage spots', () => {
  it('gen 1 has none; gen 2 gives 6-8 deterministic spots on wild grass and banks, outside the claim, apart from each other', () => {
    expect(forageSpots(1, 5)).toEqual([]);
    for (const seed of seeds) {
      const a = forageSpots(2, seed);
      expect(a.length, `seed ${seed}`).toBeGreaterThanOrEqual(FORAGE_SPOTS_MIN);
      expect(a.length).toBeLessThanOrEqual(FORAGE_SPOTS_MAX);
      expect(forageSpots(2, seed)).toEqual(a);
      const w = world2(seed);
      for (const p of a) {
        expect(p.x >= w.claim.x0 && p.x < w.claim.x0 + w.claim.w && p.z >= w.claim.z0 && p.z < w.claim.z0 + w.claim.d).toBe(false);
        expect(forageSpotAt(2, seed, { x: p.x, y: p.y + 1, z: p.z })?.id).toBe(p.id);
      }
      const mint = a.find(p => p.bank)!;
      expect(mint, String(seed)).toBeDefined();
      const i = mint.z * w.w + mint.x;
      expect([i - 1, i + 1, i - w.w, i + w.w].some(j => w.water[j]! > 0 && w.surface[j] !== 0)).toBe(true);
      for (const season of FORAGE_SEASONS) expect(forageKindOf(mint, season).item).toBe('river_mint');
      expect(new Set(a.map((p) => p.id)).size).toBe(a.length);
    }
  });
  it('different seeds place them differently', () => {
    expect(new Set(seeds.map((s) => forageSpots(2, s).map((p) => p.id).join('|'))).size).toBeGreaterThan(20);
  });
});

describe('forage kinds and seasons', () => {
  it('every kind is an existing crop; every month has a season; the season rotates which kind a slot grows', () => {
    for (const k of FORAGE_KINDS) expect(getMaterialType(k.item as MaterialId).id).toBe(k.item);
    for (let m = 1; m <= 12; m++) expect(FORAGE_SEASONS.filter((s) => s.months.includes(m)).length).toBe(1);
    expect(forageSeason(at(4)).id).toBe('spring');
    expect(forageSeason(at(1)).id).toBe('winter');
    const kinds = FORAGE_SEASONS.map((s) => forageKindOf({ slot: 0 }, s).id);
    expect(new Set(kinds).size).toBeGreaterThan(1);
    for (const s of FORAGE_SEASONS) expect(new Set([0, 1, 2].map((n) => forageKindOf({ slot: n }, s).id)).size).toBe(3);
  });
});

describe('picking', () => {
  it('pays bank mint once, even across a season change', () => {
    const s = island(3);
    const mint = forageView(s, at(5)).find(v => v.kind === 'mint')!;
    const t = Date.UTC(2026, 5, 1);
    const pick = pickForage(s, mint.spot, t - 1);
    expect(pick.ok && pick.state.player.materials.river_mint).toBe(1);
    if (pick.ok) expect(pickForage(pick.state, mint.spot, t).ok).toBe(false);
  });
  it('gives the patch crop only (no gems or gold), then the spot rests FORAGE_REGROW_MS and grows again', () => {
    const s = island(seeds[1]!);
    const spot = forageSpots(2, s.realm.seed)[0]!;
    const t0 = at(6);
    const r = pickForage(s, spot, t0);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.player.wallet).toEqual(s.player.wallet);
    expect(r.state.player.materials[r.item as MaterialId]).toBe((s.player.materials[r.item as MaterialId] ?? 0) + r.qty);
    expect(pickForage(r.state, spot, t0 + 1000)).toEqual({ ok: false, problem: 'unripe', leftMs: FORAGE_REGROW_MS - 1000 });
    expect(forageView(r.state, t0 + 1000).find((v) => v.spot.id === spot.id)?.ready).toBe(false);
    expect(pickForage(r.state, spot, t0 + FORAGE_REGROW_MS).ok).toBe(true);
  });
  it('a spot the seed did not place is refused; gen 1 refuses everything', () => {
    const s = island(seeds[1]!);
    expect(pickForage(s, { id: '0,0' }, 0)).toEqual({ ok: false, problem: 'no_patch' });
    const { s: g1 } = realmKit();
    expect(pickForage(g1, { id: '1,1' }, 0).ok).toBe(false);
  });
});
