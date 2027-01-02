// F4 CELLAR RATS: the rolled round, the tap rule, the once-per-night gate, the one-mug loss and the no-faucet guarantee.

import { describe, expect, it } from 'vitest';
import { NIGHT_LAST_ROUND_MS, NIGHT_MS, RATS_AFTER_NIGHT_MS, RATS_COUNT, RATS_LANES, RATS_RUN_MS, RATS_SPAWN_SPREAD_MS } from './config.ts';
import { finishRats, ratProgress, ratsLine, ratsRefusal, ratsRoundMs, ratsSeed, ratsStatus, ratsThrough, rollRats, tapRat } from './cellarRats.ts';
import type { GameState } from './gameState.ts';
import { createNewPlayer } from './newPlayer.ts';
import { startNight } from './tavernNight.ts';

/** A night in progress (rung at 1000) with a cellar (a room id stands in), level 2, and two casks. */
function nightWithCellar(leftMs = NIGHT_MS - RATS_AFTER_NIGHT_MS - 1000): GameState {
  const s0 = createNewPlayer(undefined, 0);
  const started = startNight(s0, 1000, 3);
  if (!('state' in started)) throw new Error('night refused');
  const s = started.state;
  const farm = s.rooms.find((r) => r.kind === 'farm')!;
  const casks = [
    { rackUid: 9, slot: 0, drink: 'root_ale' as const, mugs: 3, startedAt: 0 },
    { rackUid: 9, slot: 1, drink: 'carrot_cider' as const, mugs: 1, startedAt: 0 },
  ];
  return { ...s, currentRoomId: farm.id, player: { ...s.player, level: 2, cellarRoomId: farm.id }, tavern: { ...s.tavern, casks, night: { ...s.tavern.night!, leftMs } } };
}

describe('rollRats', () => {
  it('is deterministic and inside the config bounds', () => {
    const a = rollRats(77);
    expect(rollRats(77)).toEqual(a);
    expect(rollRats(78)).not.toEqual(a);
    expect(a.rats.length).toBeGreaterThanOrEqual(RATS_COUNT[0]);
    expect(a.rats.length).toBeLessThanOrEqual(RATS_COUNT[1]);
    for (const seed of [1, 2, 3, 99, 12345]) {
      for (const r of rollRats(seed).rats) {
        expect(r.lane).toBeGreaterThanOrEqual(0);
        expect(r.lane).toBeLessThan(RATS_LANES);
        expect(r.spawnMs).toBeLessThanOrEqual(RATS_SPAWN_SPREAD_MS);
        expect(r.runMs).toBeGreaterThanOrEqual(RATS_RUN_MS[0]);
        expect(r.runMs).toBeLessThanOrEqual(RATS_RUN_MS[1]);
      }
    }
  });
  it('the seed follows the night (bell time) and the player', () => {
    const s = nightWithCellar();
    expect(ratsSeed(s)).toBe(ratsSeed(s));
    const later = { ...s, tavern: { ...s.tavern, night: { ...s.tavern.night!, startedAt: 5000 } } };
    expect(ratsSeed(later)).not.toBe(ratsSeed(s));
  });
});

describe('the round', () => {
  const round = rollRats(5);
  const end = ratsRoundMs(round);
  it('a rat is only tappable while it is out and before it reaches the kegs', () => {
    const r = round.rats[0]!;
    expect(ratProgress(r, r.spawnMs - 1)).toBeNull();
    expect(ratProgress(r, r.spawnMs)).toBe(0);
    expect(ratProgress(r, r.spawnMs + r.runMs + 500)).toBe(1);
    expect(tapRat(round, r.id, r.spawnMs - 1)).toBe(round);
    expect(tapRat(round, r.id, r.spawnMs + r.runMs)).toBe(round);
    const hit = tapRat(round, r.id, r.spawnMs + 10);
    expect(hit.rats[0]!.caughtMs).toBe(r.spawnMs + 10);
    expect(ratProgress(hit.rats[0]!, r.spawnMs + 20)).toBeNull();
    expect(tapRat(hit, r.id, r.spawnMs + 20)).toBe(hit);
  });
  it('catching every rat wins; one through loses once the rest are settled; running before', () => {
    let won = round;
    for (const r of round.rats) won = tapRat(won, r.id, r.spawnMs + 1);
    expect(ratsStatus(won, 0)).toBe('won');
    expect(ratsStatus(round, 0)).toBe('running');
    expect(ratsStatus(round, end)).toBe('lost');
    expect(ratsThrough(round, end)).toBe(round.rats.length);
    const missOne = round.rats.slice(1).reduce((r, rat) => tapRat(r, rat.id, rat.spawnMs + 1), round);
    expect(ratsStatus(missOne, end)).toBe('lost');
    expect(ratsThrough(missOne, end)).toBe(1);
  });
});

describe('ratsRefusal (once per night, cellar only, never at the start or the last round)', () => {
  it('allows a mid-night round with a cellar of level 2', () => {
    expect(ratsRefusal(nightWithCellar())).toBeNull();
  });
  it('refuses with no night, no cellar, low level, too early, last round, kill-switch aside, and after the round', () => {
    const s = nightWithCellar();
    expect(ratsRefusal(createNewPlayer(undefined, 0))).toBe('no_night');
    expect(ratsRefusal({ ...s, player: { ...s.player, cellarRoomId: undefined } })).toBe('no_cellar');
    expect(ratsRefusal({ ...s, player: { ...s.player, cellarRoomId: 9999 } })).toBe('no_cellar');
    expect(ratsRefusal({ ...s, player: { ...s.player, level: 1 } })).toBe('level');
    expect(ratsRefusal(nightWithCellar(NIGHT_MS - 10))).toBe('early');
    expect(ratsRefusal(nightWithCellar(NIGHT_LAST_ROUND_MS))).toBe('last_round');
    expect(ratsRefusal({ ...s, tavern: { ...s.tavern, night: { ...s.tavern.night!, rats: 'done' } } })).toBe('done');
  });
});

describe('finishRats', () => {
  const round = rollRats(5);
  const end = ratsRoundMs(round);
  it('refuses a round that still runs', () => {
    expect(finishRats(nightWithCellar(), round, 0, 9000)).toBeNull();
  });
  it('a win changes nothing but the done flag: no gems, gold, items, ledger entry or cask change', () => {
    const s = nightWithCellar();
    let won = round;
    for (const r of round.rats) won = tapRat(won, r.id, r.spawnMs + 1);
    const res = finishRats(s, won, 100, 9000)!;
    expect(res.outcome).toBe('won');
    expect(res.lost).toBeNull();
    expect(res.state.tavern.night!.rats).toBe('done');
    expect(res.state.player.wallet).toEqual(s.player.wallet);
    expect(res.state.player.materials).toEqual(s.player.materials);
    expect(res.state.ledger).toEqual(s.ledger);
    expect(res.state.tavern.casks).toEqual(s.tavern.casks);
    expect(finishRats(res.state, won, 100, 9100)).toBeNull();
  });
  it('a loss takes exactly ONE mug from ONE cask (the fullest), however many rats got through, through the ledger', () => {
    const s = nightWithCellar();
    expect(ratsThrough(round, end)).toBeGreaterThan(1);
    const res = finishRats(s, round, end, 9000)!;
    expect(res.outcome).toBe('lost');
    expect(res.lost).toEqual({ drink: 'root_ale', rackUid: 9, slot: 0 });
    const mugs = (g: GameState) => g.tavern.casks.reduce((n, c) => n + c.mugs, 0);
    expect(mugs(res.state)).toBe(mugs(s) - 1);
    expect(res.state.tavern.casks[0]!.mugs).toBe(2);
    expect(res.state.ledger.length).toBe(s.ledger.length + 1);
    expect(res.state.ledger.at(-1)).toMatchObject({ reason: 'rats', goldDelta: 0 });
    expect(res.state.ledger.at(-1)!.gemsDelta).toBeUndefined();
    expect(res.state.player.wallet).toEqual(s.player.wallet);
    expect(res.state.player.materials).toEqual(s.player.materials);
    expect(res.state.tavern.night!.rats).toBe('done');
    expect(finishRats(res.state, round, end, 9100)).toBeNull();
  });
  it('the last mug of a cask removes that cask; empty casks lose nothing', () => {
    const s = nightWithCellar();
    const one = { ...s, tavern: { ...s.tavern, casks: [{ rackUid: 9, slot: 1, drink: 'carrot_cider' as const, mugs: 1, startedAt: 0 }] } };
    expect(finishRats(one, round, end, 9000)!.state.tavern.casks).toEqual([]);
    const none = finishRats({ ...s, tavern: { ...s.tavern, casks: [] } }, round, end, 9000)!;
    expect(none.outcome).toBe('lost');
    expect(none.lost).toBeNull();
    expect(none.state.ledger).toEqual(s.ledger);
  });
});

describe('ratsLine', () => {
  it('says one mug, never more', () => {
    expect(ratsLine({ outcome: 'won', lost: null }, 'Root ale')).toMatch(/safe/);
    expect(ratsLine({ outcome: 'lost', lost: { drink: 'root_ale', rackUid: 1, slot: 0 } }, 'Root ale')).toMatch(/one mug of Root ale/);
  });
});
