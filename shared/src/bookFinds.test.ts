import { describe, expect, it } from 'vitest';
import { bookFinds, findsTierChances } from './bookFinds.ts';
import { bookTotal } from './book.ts';
import { getClothing } from './clothing.ts';
import { VAULT_FROM_DEPTH } from './config.ts';
import { createNewPlayer } from './newPlayer.ts';
import { seededRng } from './rng.ts';
import { getSurpriseSource, SURPRISE_SOURCES, SURPRISE_THEMES, surpriseSetOn } from './surprise.ts';
import { grantSurprise } from './surpriseGrant.ts';

const fresh = () => createNewPlayer(undefined, 0);

describe('SURPRISE LADDER V7: the Book Finds page', () => {
  it('shows the containers in play per set: fishing chest, mine pouch and chest, crypt run chest, then the event chest (no set), and nothing from the tavern; all grey on a new game', () => {
    const page = bookFinds(fresh().player);
    expect(page.map((s) => [s.name, s.sources.map((x) => x.id)])).toEqual([
      ['Old Mooring', ['fish_chest']],
      ['Lodestar', ['mine_pouch', 'mine_chest']],
      ['Gravewarden', ['run_chest']],
      ['Midwinter Lights', ['event_chest']],
    ]);
    for (const s of page) {
      const on = surpriseSetOn(s.theme);
      expect(s.pieces).toHaveLength(on ? 5 : 0);
      expect(s.pieces.some((p) => p.found)).toBe(false);
      for (const src of s.sources) expect(src.tiers.map((t) => t.opened)).toEqual(on ? [0, 0, 0, 0] : [0]);
    }
  });

  it('a theme is on the page exactly when its pieces are clothes: nothing listed that nobody can find', () => {
    const shown = new Set(bookFinds(fresh().player).filter((s) => s.pieces.length > 0).map((s) => s.theme));
    for (const [id, t] of Object.entries(SURPRISE_THEMES)) for (const p of t.pieces) expect(getClothing(p.id) !== undefined, p.id).toBe(shown.has(id));
  });

  it('says where each piece is, from the same data as the roll', () => {
    const [fish, mine, crypt] = bookFinds(fresh().player);
    expect(fish!.pieces.map((p) => p.where)).toEqual(['Fishing chest, Bronze', 'Fishing chest, Silver or better', 'Fishing chest, Silver or better', 'Fishing chest, Gold or better', 'Fishing chest, Diamond']);
    expect(mine!.pieces[3]!.where).toBe('Mine pouch or chest, Gold or better');
    expect(crypt!.pieces[4]!.where).toBe('Crypt chest, Diamond');
    expect(getSurpriseSource('mine_chest').book!.where).toContain(`depth ${VAULT_FROM_DEPTH}`);
  });

  it('opening one fills its own tier only and shows its piece; the mode count stays', () => {
    const a = grantSurprise(fresh(), { source: 'mine_pouch', tier: 'bronze', first: true }, seededRng(1), 50).state;
    const b = grantSurprise(a, { source: 'mine_chest', tier: 'gold' }, seededRng(1), 60).state;
    const c = grantSurprise(b, { source: 'mine_chest', tier: 'gold' }, seededRng(2), 70).state;
    const mine = bookFinds(c.player)[1]!;
    expect(mine.sources[0]!.tiers.map((t) => t.opened)).toEqual([1, 0, 0, 0]);
    expect(mine.sources[1]!.tiers[2]).toEqual({ tier: 'gold', opened: 2, at: 60 });
    expect(mine.pieces[0]).toMatchObject({ id: 'grit_kerchief', found: true, at: 50 });
    expect(c.player.seen['surprise:mine']!.count).toBe(3);
  });

  it('a piece that left the wardrobe stays found; a worn copy without a seen entry counts too', () => {
    const p = fresh().player;
    const at = (x: Parameters<typeof bookFinds>[0]) => bookFinds(x)[0]!.pieces.find((q) => q.id === 'wader_boots')!.found;
    expect(at({ ...p, seen: { ...p.seen, wader_boots: { count: 1, firstSeenAt: 1 } } })).toBe(true);
    expect(at({ ...p, wardrobe: { ...p.wardrobe, wader_boots: 1 } })).toBe(true);
  });

  it('is no gem source: the opened marks do not move the Book percent', () => {
    const p = fresh().player;
    const seen = { ...p.seen, 'surprise:mine_chest:gold': { count: 5, firstSeenAt: 1 } };
    expect(bookTotal(seen, p.splicesFound)).toEqual(bookTotal(p.seen, p.splicesFound));
  });

  it('the tier chances are the real odds and add up; switched off = no page', () => {
    for (const s of SURPRISE_SOURCES.filter((x) => x.book)) {
      const per = (['bronze', 'silver', 'gold', 'diamond'] as const).map((t) => findsTierChances(s, t));
      per[0]!.forEach((_, i) => expect(per.reduce((a, l) => a + l[i]!.p, 0)).toBeCloseTo(1));
    }
    expect(findsTierChances(getSurpriseSource('mine_chest'), 'gold')).toEqual([{ label: 'Depth 4 to 7', p: 0.14 }, { label: 'Depth 8 to 10', p: 0.22 }]);
    expect(findsTierChances(getSurpriseSource('fish_chest'), 'silver')).toEqual([{ label: 'Chance', p: 0.28 }]);
    expect(findsTierChances(getSurpriseSource('run_chest'), 'diamond').at(-1)).toEqual({ label: 'Bone King beaten', p: 0.08 });
    expect(bookFinds(fresh().player, false)).toEqual([]);
  });
});
