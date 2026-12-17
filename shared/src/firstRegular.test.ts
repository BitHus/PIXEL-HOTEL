// PLAN-TAVERN-FEEL Slice A: a new save meets its first regular for certain, right after the teaching serves (guests.ts arrival).
import { describe, expect, it } from 'vitest';
import { FIRST_GUESTS_PATIENT, NIGHT_MS, REGULAR_EVERY, SHOP_TICK_MS } from './config.ts';
import type { GameState } from './gameState.ts';
import { stepTavern } from './guests.ts';
import { applyChange } from './ledger.ts';
import { firstRegular, REGULARS, regularKey, regularOf, regularsMet } from './regulars.ts';
import { askHint } from './regularsStory.ts';
import { seededRng } from './rng.ts';
import type { Guest } from './tavern.ts';
import { refillTaps, serveAll, tavernWorld, tidy, withAle, withLongTable } from './tavernTest.ts';

const marked = REGULARS.filter((r) => r.first === true);

/** A new (staged) save that has served the teaching guests and met nobody, with root ale on the taps. */
function learnedSave(staged: boolean | 'old' = true): GameState {
  const s = refillTaps(applyChange(withLongTable(withAle()), { reason: 'debug', materials: { root_ale: 400 } }, 0)!, 0);
  const seen = { ...s.player.seen, 'served:root_ale': { count: FIRST_GUESTS_PATIENT, firstSeenAt: 0 } };
  return { ...s, player: { ...s.player, staged: staged === 'old' ? undefined : staged, seen } };
}

/** Steps the tavern (player here unless told, regulars on) and returns the regulars that came in, in order. */
function run(s: GameState, ms: number, opts: { here?: boolean; serve?: boolean; refill?: boolean } = {}): { state: GameState; came: Guest[] } {
  const rng = seededRng(11);
  const came = new Map<number, Guest>();
  for (let t = SHOP_TICK_MS; t <= ms; t += SHOP_TICK_MS) {
    const r = stepTavern(s, { ...tavernWorld(s, opts.here ?? true), regulars: true }, SHOP_TICK_MS, rng, t);
    for (const g of r.state.tavern.guests) if (g.regular && !came.has(g.id)) came.set(g.id, g);
    s = r.state;
    if (opts.serve !== false) s = tidy(serveAll(opts.refill === false ? s : refillTaps(s, t), rng), t);
  }
  return { state: s, came: [...came.values()] };
}

describe('Slice A data', () => {
  it('exactly one regular is marked first, and it is Hob (he drinks the starter root ale)', () => {
    expect(marked.map((r) => r.id)).toEqual(['hob_wicket']);
    expect(marked[0]!.favourite).toBe('root_ale');
  });
  it("Hob's first ask says where potatoes come from", () => {
    const hob = regularOf('hob_wicket')!;
    expect(hob.asks?.[0]).toBe('potato_stew');
    expect(askHint(hob, 'potato_stew')).toMatch(/land/i);
    expect(askHint(hob, 'potato_stew')).toMatch(/Seed Barrow/);
    expect(askHint(hob, 'carrot_cider')).toBeNull();
  });
  it('firstRegular: only with the favourite on offer and not inside already', () => {
    expect(firstRegular(['root_ale'], [])?.id).toBe('hob_wicket');
    expect(firstRegular(['root_ale_aged'], [])?.id).toBe('hob_wicket');
    expect(firstRegular(['roasted_turnip'], [])).toBeNull();
    expect(firstRegular(['root_ale'], ['hob_wicket'])).toBeNull();
  });
});

describe('Slice A in the live tavern', () => {
  it('the next arrival is Hob, alone, and he comes as the first regular only once', () => {
    const { state, came } = run(learnedSave(), NIGHT_MS);
    expect(came.length).toBeGreaterThan(0);
    expect(came[0]!.regular).toBe('hob_wicket');
    expect(came[0]!.groupId).toBe(came[0]!.id);
    // He is met; the forced arrival never repeats (later regulars come by the old rotation only).
    expect(regularsMet(state.player.seen)).toBeGreaterThan(0);
    for (const g of came.slice(1)) expect(Math.abs(g.id) % REGULAR_EVERY).toBe(0);
  });

  it('the forced Hob is the very first guest after the teaching serves', () => {
    const s = learnedSave();
    const startId = s.tavern.nextGuestId;
    const { came } = run(s, 60_000);
    expect(came[0]?.id).toBe(startId);
  });

  it('an old save (no staged field) keeps the old rotation: the same guests as without the rule', () => {
    const old = learnedSave('old');
    // Every regular of an old save comes by the old rule only: a lone guest whose id is a multiple of REGULAR_EVERY.
    for (const g of run(old, NIGHT_MS).came) expect(Math.abs(g.id) % REGULAR_EVERY).toBe(0);
  });

  it('never while the player is away, never while closed, never with the tap empty', () => {
    expect(run(learnedSave(), 60_000, { here: false }).came.find((g) => g.regular === 'hob_wicket' && g.id === learnedSave().tavern.nextGuestId)).toBeUndefined();
    const closed = learnedSave();
    expect(run({ ...closed, tavern: { ...closed.tavern, closed: true } }, 60_000).came).toEqual([]);
    const dry = learnedSave();
    const empty: GameState = { ...dry, tavern: { ...dry.tavern, taps: [] } };
    expect(run(empty, 60_000, { serve: false, refill: false }).came).toEqual([]);
  });

  it('a save that already met a regular is never sent Hob by force', () => {
    const s = learnedSave();
    const met: GameState = { ...s, player: { ...s.player, seen: { ...s.player.seen, [regularKey('maudie_fenn')]: { count: 1, firstSeenAt: 0 } } } };
    const { came } = run(met, 60_000);
    expect(came.find((g) => g.id === s.tavern.nextGuestId)).toBeUndefined();
  });
});
