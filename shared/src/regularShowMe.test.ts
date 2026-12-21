// BIG-TAV-2 SHOW ME: a place regular asks to see a find of their world, looks, gives a lead, signs the guest book (regularShowMe.ts).
import { describe, expect, it } from 'vitest';
import data from '../data/regularShowMe.json';
import { REGULAR_SHOW_ME_MIN_VISITS } from './config.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { getMaterialType } from './materials.ts';
import { regularKey, regularOf, REGULARS } from './regulars.ts';
import { findToShow, guestBookKey, missingFind, SHOW_ME_REGULARS, showMeFacts, showMeKey, showMeLead, showMeShelfValid, showMeStep } from './regularShowMe.ts';
import { STAGE_IDS, type StageId } from './staging.ts';
import { withAle } from './tavernTest.ts';
import type { MaterialId } from './types.ts';

const DAY = 86_400_000;
const T0 = 20_400 * DAY + 19 * 3_600_000; // an evening
const ALL: readonly StageId[] = STAGE_IDS;
const D = (data as unknown as { regulars: Record<string, { place: string; ask: string; look: string[]; lead: string; allFound: string; book: string; shelf: string[]; leads: Record<string, string> }> }).regulars;

function known(visits = REGULAR_SHOW_ME_MIN_VISITS): GameState {
  const s = withAle();
  const seen = { ...s.player.seen };
  for (const id of SHOW_ME_REGULARS) seen[regularKey(id)] = { count: visits, firstSeenAt: 0 };
  return { ...s, player: { ...s.player, seen } };
}
const give = (s: GameState, item: string, at = 0, n = 1): GameState => applyChange(s, { reason: 'debug', materials: { [item]: n } as Partial<Record<MaterialId, number>> }, at)!;
const reg = (id: string) => regularOf(id)!;
const bag = (s: GameState) => s.player.materials;

describe('BIG-TAV-2 show me: data', () => {
  it('one set per place regular; every shelf id is a real material with a lead; lines short, no counters, no money words', () => {
    expect([...SHOW_ME_REGULARS].sort()).toEqual(REGULARS.filter((r) => r.place).map((r) => r.id).sort());
    for (const [id, d] of Object.entries(D)) {
      expect(STAGE_IDS as readonly string[]).toContain(d.place);
      expect(showMeShelfValid(id), id).toBe(true);
      expect(new Set(d.shelf).size, `${id} shelf unique`).toBe(d.shelf.length);
      for (const item of d.shelf) expect(showMeLead(id, item, {}), `${id} ${item} lead`).not.toBe('');
      for (const l of [d.ask, ...d.look, d.lead, d.allFound, d.book, ...Object.values(d.leads)]) {
        expect(l.length, l).toBeLessThanOrEqual(96);
        expect(l, 'no counters').not.toMatch(/\d+\s*\/\s*\d+/);
        expect(l.toLowerCase(), 'no money').not.toMatch(/\b(gems?|gold coins?|coins?)\b/);
      }
    }
  });

  it("Fenna's crop leads: the seed stall when it sells the seed, else one splice seed", () => {
    expect(showMeLead('fenna_dibble', 'turnip')).toContain('Seed Barrow');
    expect(showMeLead('fenna_dibble', 'pumpkin')).toMatch(/Seed Barrow|splicing/);
    expect(showMeLead('nell_brackwater', 'mudfin')).toBe('Meadow water: mudfins in the reeds.');
  });
});

describe('BIG-TAV-2 show me: the moment', () => {
  it('first sit = the ask (nothing in the bag needed); a second sit the same day says nothing', () => {
    const r = showMeStep(known(), reg('brannoc_flint'), T0, ALL)!;
    expect(r.text).toBe(D.brannoc_flint!.ask);
    expect(r.state.player.seen[showMeKey('brannoc_flint')]?.count).toBe(1);
    expect(showMeStep(give(r.state, 'coal'), reg('brannoc_flint'), T0 + 3_600_000, ALL)).toBeNull();
  });

  it('an open ask waits quietly without a find, and never expires', () => {
    let s = showMeStep(known(), reg('odo_lantry'), T0, ALL)!.state;
    for (let d = 1; d < 30; d++) expect(showMeStep(s, reg('odo_lantry'), T0 + d * DAY, ALL), `day ${d}`).toBeNull();
    s = give(s, 'bat_wing', T0 + 30 * DAY);
    const r = showMeStep(s, reg('odo_lantry'), T0 + 31 * DAY, ALL)!;
    expect(r.text).toContain('Bat wing');
  });

  it('a find in the bag: they look (nothing leaves the bag, no money), lead to the first never-found thing, sign the guest book', () => {
    let s = showMeStep(known(), reg('brannoc_flint'), T0, ALL)!.state;
    s = give(give(s, 'coal', 1), 'iron_ore', 2);
    const r = showMeStep(s, reg('brannoc_flint'), T0 + DAY, ALL)!;
    expect(r.text).toContain('Iron ore'); // the newest find
    expect(r.text).toContain('Still no copper ore?');
    expect(r.text).toContain(D.brannoc_flint!.leads.copper_ore!);
    expect(r.text).toContain('guest book');
    expect(bag(r.state)).toEqual(bag(s));
    expect(r.state.player.wallet).toEqual(s.player.wallet);
    expect(r.state.ledger).toEqual(s.ledger);
    expect(r.state.player.seen[guestBookKey('brannoc_flint')]?.count).toBe(1);
    expect(r.state.player.seen[showMeKey('brannoc_flint')]?.count).toBe(0);
  });

  it('after a show: no new find = the ask again (once, then quiet); a find made since = shown at once', () => {
    let s = showMeStep(known(), reg('nell_brackwater'), T0, ALL)!.state;
    s = give(s, 'mudfin', T0 + 1);
    s = showMeStep(s, reg('nell_brackwater'), T0 + DAY, ALL)!.state;
    const again = showMeStep(s, reg('nell_brackwater'), T0 + 2 * DAY, ALL)!;
    expect(again.text).toBe(D.nell_brackwater!.ask);
    expect(showMeStep(again.state, reg('nell_brackwater'), T0 + 3 * DAY, ALL)).toBeNull();
    const later = give(s, 'glowgill', T0 + DAY + 5);
    const shown = showMeStep(later, reg('nell_brackwater'), T0 + 2 * DAY, ALL)!;
    expect(shown.text).toContain('Glowgill');
    expect(shown.state.player.seen[guestBookKey('nell_brackwater')]?.count).toBe(2);
  });

  it('every find of their world found = the all-found line instead of a lead', () => {
    let s = showMeStep(known(), reg('brannoc_flint'), T0, ALL)!.state;
    for (const id of D.brannoc_flint!.shelf) s = give(s, id, 1);
    expect(missingFind('brannoc_flint', s.player.seen)).toBeNull();
    const r = showMeStep(s, reg('brannoc_flint'), T0 + DAY, ALL)!;
    expect(r.text).toContain(D.brannoc_flint!.allFound);
  });

  it('the newest find wins, then the higher rank', () => {
    let s = give(give(known(), 'slime_gel', 5), 'kings_heart', 5);
    expect(findToShow('odo_lantry', s)).toBe('kings_heart');
    s = give(s, 'bone_dust', 9);
    expect(findToShow('odo_lantry', s)).toBe('bone_dust');
    expect(getMaterialType('kings_heart' as MaterialId).rank).toBe('legendary');
  });

  it('gates: too few visits, place not open, not a place regular = nothing', () => {
    expect(showMeStep(known(REGULAR_SHOW_ME_MIN_VISITS - 1), reg('brannoc_flint'), T0, ALL)).toBeNull();
    expect(showMeStep(known(), reg('brannoc_flint'), T0, ALL.filter((x) => x !== 'mine'))).toBeNull();
    for (const r of REGULARS.filter((x) => !x.place)) expect(showMeStep(known(), r, T0, ALL)).toBeNull();
  });

  it('Book facts: wants to see while asked, guest book signatures after', () => {
    let s = showMeStep(known(), reg('fenna_dibble'), T0, ALL)!.state;
    expect(showMeFacts(s.player.seen, 'fenna_dibble')).toEqual([{ label: 'Wants to see', value: 'a crop you grew' }]);
    s = showMeStep(give(s, 'turnip', T0 + 1), reg('fenna_dibble'), T0 + DAY, ALL)!.state;
    expect(showMeFacts(s.player.seen, 'fenna_dibble')).toEqual([{ label: 'Guest book', value: 'Signed once' }]);
    expect(showMeFacts(s.player.seen, 'old_gorran')).toEqual([]);
  });
});
