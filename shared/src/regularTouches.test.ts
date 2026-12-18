// IDEAS B11 ASKED AFTER YOU (regularEvenings.ts askedAfterYou + awaySummary.ts) and IDEAS B5 THEY NOTICE (regularRemark.ts + guests.ts sit).
import { describe, expect, it } from 'vitest';
import remarks from '../data/regularRemarks.json';
import { awaySummary } from './awaySummary.ts';
import { getClothing, STARTER_WARDROBE } from './clothing.ts';
import { FIRST_GUESTS_PATIENT, REGULAR_EVENING_HOUR_UTC, REGULAR_REMARK_MIN_VISITS, SHOP_TICK_MS } from './config.ts';
import type { GameState } from './gameState.ts';
import { stepTavern, type TavernEvent } from './guests.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { askedAfterYou, askedAfterYouLine, regularsOn, weekdayOf } from './regularEvenings.ts';
import { fillPiece, remarkablePieces, wornNotedKey, wornRemark } from './regularRemark.ts';
import { regularKey } from './regulars.ts';
import { seededRng } from './rng.ts';
import { refillTaps, serveAll, tavernWorld, tidy, withAle, withLongTable } from './tavernTest.ts';
import type { SeenMap } from './types.ts';

const DAY = 86_400_000;
const H = 3_600_000;
const met = (...ids: string[]): SeenMap => Object.fromEntries(ids.map((id) => [regularKey(id), { count: 2, firstSeenAt: 0 }]));
// Monday 7 Dec 2026 00:00 UTC (a Monday: Hob, Tam and Bess have Monday as an evening).
const MON = Date.UTC(2026, 11, 7);
const EVE = REGULAR_EVENING_HOUR_UTC * H;

describe('B11 askedAfterYou', () => {
  it('the day is a Monday and Hob is one of its regulars', () => {
    expect(weekdayOf(MON)).toBe(1);
    expect(regularsOn(1, met('hob_wicket')).map((r) => r.id)).toEqual(['hob_wicket']);
  });

  it('names a met regular whose evening passed in the gap, never an unmet one, never an evening outside the gap', () => {
    const seen = met('hob_wicket');
    expect(askedAfterYou(seen, MON + 10 * H, MON + 20 * H)?.regular.id).toBe('hob_wicket');
    expect(askedAfterYou(seen, MON + 10 * H, MON + 20 * H)?.weekday).toBe(1);
    expect(askedAfterYou({}, MON + 10 * H, MON + 20 * H)).toBeNull(); // nobody met
    expect(askedAfterYou(seen, MON + 10 * H, MON + EVE - 1)).toBeNull(); // back before the evening
    expect(askedAfterYou(seen, MON + EVE, MON + 22 * H)).toBeNull(); // left at the evening itself: you were there
    expect(askedAfterYou(seen, MON + 20 * H, MON + 10 * H)).toBeNull(); // clock went back
  });

  it('takes the LATEST evening in the gap and looks back at most a week', () => {
    // Hob: Mon + Thu. Away from Monday morning to Friday noon: Thursday is the latest.
    const r = askedAfterYou(met('hob_wicket'), MON + 8 * H, MON + 4 * DAY + 12 * H);
    expect(r?.weekday).toBe(4);
    // A month away still names one regular, one line.
    expect(askedAfterYou(met('hob_wicket'), MON - 30 * DAY, MON + 20 * H)?.weekday).toBe(1);
  });

  it('several met regulars that evening: the same gap always names the same one, and it is one of them', () => {
    const seen = met('hob_wicket', 'tam_rook', 'bess_cobble');
    const a = askedAfterYou(seen, MON + 8 * H, MON + 20 * H);
    expect(['hob_wicket', 'tam_rook', 'bess_cobble']).toContain(a?.regular.id);
    expect(askedAfterYou(seen, MON + 9 * H, MON + 21 * H)?.regular.id).toBe(a?.regular.id);
  });

  it('the line is warm and plain', () => {
    expect(askedAfterYouLine('Hob Wicket', 4)).toBe('Hob Wicket came by on Thursday evening and asked after you.');
  });

  it('shows on the welcome back card as one line after the tavern lines, only for met regulars', () => {
    const s0 = createNewPlayer(undefined, 0);
    const s: GameState = { ...s0, player: { ...s0.player, seen: { ...s0.player.seen, ...met('hob_wicket') } } };
    const card = awaySummary(s, MON + 10 * H, MON + 21 * H);
    const lines = card.lines.filter((l) => l.kind === 'regular');
    expect(lines).toHaveLength(1);
    expect(lines[0]!.text).toBe('Hob Wicket came by on Monday evening and asked after you.');
    expect(lines[0]!.count).toBe(0);
    expect(awaySummary(s0, MON + 10 * H, MON + 21 * H).lines.some((l) => l.kind === 'regular')).toBe(false);
  });
});

describe('B5 wornRemark data', () => {
  it('three lines per rank, short enough for a bubble with the longest piece name, each with {piece}', () => {
    const lines = (remarks as unknown as { worn: Record<string, string[]> }).worn;
    expect(Object.keys(lines).sort()).toEqual(['legendary', 'rare', 'ultra_rare']);
    for (const list of Object.values(lines)) {
      expect(list).toHaveLength(3);
      for (const l of list) {
        expect(l).toContain('{piece}');
        expect(fillPiece(l, 'Wayfarer\'s cloak').length, l).toBeLessThanOrEqual(70);
      }
    }
  });
});

describe('B5 wornRemark rule', () => {
  const look = (p: Partial<GameState['look']>) => ({ top: 'tunic', bottoms: 'trousers', ...p });

  it('fillPiece uses an before a vowel', () => {
    expect(fillPiece('Is that a {piece}?', 'Ember robe')).toBe('Is that an Ember robe?');
    expect(fillPiece('A {piece}!', 'Gold crown')).toBe('A Gold crown!');
    expect(fillPiece('A real {piece}.', 'Ember robe')).toBe('A real Ember robe.');
  });

  it('never a common piece or a start piece (the rare tunic is a start piece)', () => {
    expect(STARTER_WARDROBE).toContain('tunic');
    expect(getClothing('tunic')?.rank).toBe('rare');
    expect(remarkablePieces('hob_wicket', look({}), {})).toEqual([]);
  });

  it('rarest first, the hat wins a tie', () => {
    const p = remarkablePieces('hob_wicket', look({ top: 'ember_robe', hat: 'gold_crown', outer: '' }), {});
    expect(p.map((x) => x.id)).toEqual(['gold_crown', 'ember_robe']);
    expect(remarkablePieces('hob_wicket', look({ top: 'wayfarer_cloak', hat: 'gold_crown' }), {}).map((x) => x.id)).toEqual(['gold_crown', 'wayfarer_cloak']);
  });

  it('only from REGULAR_REMARK_MIN_VISITS visits, once per regular per piece, marked in seen', () => {
    const l = look({ hat: 'gold_crown' });
    expect(wornRemark({ id: 'hob_wicket' }, l, {}, REGULAR_REMARK_MIN_VISITS - 1, 5)).toBeNull();
    const first = wornRemark({ id: 'hob_wicket' }, l, {}, REGULAR_REMARK_MIN_VISITS, 5)!;
    expect(first.text).toContain('Gold crown');
    expect(first.seen[wornNotedKey('hob_wicket', 'gold_crown')]).toEqual({ count: 1, firstSeenAt: 5 });
    expect(wornRemark({ id: 'hob_wicket' }, l, first.seen, 9, 6)).toBeNull();
    // Another regular still notices it.
    expect(wornRemark({ id: 'tam_rook' }, l, first.seen, 9, 6)?.text).toContain('Gold crown');
    // The next piece on a later visit.
    const both = look({ hat: 'gold_crown', top: 'ember_robe' });
    expect(wornRemark({ id: 'hob_wicket' }, both, first.seen, 9, 6)?.text).toContain('Ember robe');
  });
});

/** A save past the teaching serves, Hob met before (so he knows you), root ale on the taps, a long table. */
function knownSave(hat: string | null): GameState {
  const s = refillTaps(applyChange(withLongTable(withAle()), { reason: 'debug', materials: { root_ale: 400 } }, 0)!, 0);
  const seen = { ...s.player.seen, 'served:root_ale': { count: FIRST_GUESTS_PATIENT, firstSeenAt: 0 }, [regularKey('hob_wicket')]: { count: 3, firstSeenAt: 0 } };
  return { ...s, look: { ...s.look, hat: hat ?? '' }, player: { ...s.player, staged: true, seen } };
}

/** Steps the tavern until a regular has sat down; what regulars said and the state. */
function regularSits(s: GameState, ms = 240_000): { state: GameState; said: string[]; sat: boolean } {
  const rng = seededRng(11);
  const said: string[] = [];
  for (let t = SHOP_TICK_MS; t <= ms; t += SHOP_TICK_MS) {
    const r = stepTavern(s, { ...tavernWorld(s, true), regulars: true }, SHOP_TICK_MS, rng, t);
    s = r.state;
    const regIds = new Set(s.tavern.guests.filter((g) => g.regular).map((g) => g.id));
    for (const e of r.events as TavernEvent[]) if (e.t === 'say' && regIds.has(e.guestId)) said.push(e.text);
    if (s.tavern.guests.some((g) => g.regular && g.seated)) return { state: s, said, sat: true };
    s = tidy(serveAll(refillTaps(s, t), rng), t);
  }
  return { state: s, said, sat: false };
}

describe('B5 in the live tavern', () => {
  it('a regular who knows you remarks on your gold crown when sitting down, once, and nothing else changes', () => {
    const plain = regularSits(knownSave(null));
    expect(plain.sat).toBe(true);
    const r = regularSits(knownSave('gold_crown'));
    expect(r.sat).toBe(true);
    expect(r.said.some((t) => t.includes('Gold crown'))).toBe(true);
    expect(Object.keys(r.state.player.seen).some((k) => k.startsWith('worn_noted:') && k.endsWith(':gold_crown'))).toBe(true);
    expect(plain.said.some((t) => t.includes('Gold crown'))).toBe(false);
    // Words only: the wallet is the same as without the crown.
    expect(r.state.player.wallet.gems).toBe(plain.state.player.wallet.gems);
    expect(r.state.player.wallet.gold).toBe(plain.state.player.wallet.gold);
  });
});
