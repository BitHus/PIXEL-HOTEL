// LS3 (live smoke 8 Dec): the very first guest of a new tavern orders within FIRST_ORDER_AFTER_MS of sitting down; later guests keep
// GUEST_ORDER_AFTER_MIN_MS..MAX_MS.
import { describe, expect, it } from 'vitest';
import { CUSTOMER_FIRST_ID, FIRST_ORDER_AFTER_MS, GUEST_ORDER_AFTER_MIN_MS, SHOP_TICK_MS } from './config.ts';
import { stepTavern } from './guests.ts';
import { createNewPlayer } from './newPlayer.ts';
import { seededRng } from './rng.ts';
import { tavernWorld, withAle } from './tavernTest.ts';
import type { GameState } from './gameState.ts';

/** ms from sitting down ('settle') to ordering (or finding nothing on the menu), per guest id, over `ms` of tavern time. */
function orderDelays(s0: GameState, ms: number): Map<number, number> {
  let s = s0;
  const sat = new Map<number, number>();
  const out = new Map<number, number>();
  for (let t = SHOP_TICK_MS; t <= ms; t += SHOP_TICK_MS) {
    s = stepTavern(s, tavernWorld(s), SHOP_TICK_MS, seededRng(t), t).state;
    for (const g of s.tavern.guests) {
      if (g.phase === 'settle' && !sat.has(g.id)) sat.set(g.id, t);
      if ((g.phase === 'order' || g.phase === 'no_menu') && sat.has(g.id) && !out.has(g.id)) out.set(g.id, t - sat.get(g.id)!);
    }
  }
  return out;
}

describe('LS3: the first guest orders almost at once', () => {
  it('the first guest of a new tavern orders within FIRST_ORDER_AFTER_MS of sitting down', () => {
    const d = orderDelays(withAle(), 60_000);
    expect(d.has(CUSTOMER_FIRST_ID)).toBe(true);
    expect(d.get(CUSTOMER_FIRST_ID)!).toBeLessThanOrEqual(FIRST_ORDER_AFTER_MS + SHOP_TICK_MS);
  });
  it('a tavern with renown keeps the normal order time for its guests', () => {
    const s = withAle();
    const d = orderDelays({ ...s, tavern: { ...s.tavern, renown: 50 } }, 60_000);
    expect(d.size).toBeGreaterThan(0);
    for (const v of d.values()) expect(v).toBeGreaterThanOrEqual(GUEST_ORDER_AFTER_MIN_MS);
  });
});

describe('LS3: before the first serve nobody shrugs at a fair price', () => {
  it('a new player: the first guest orders the root ale on the tap (it used to refuse it and walk out) within 15 s', () => {
    let s = createNewPlayer(undefined, 0);
    let ordered: number | null = null;
    for (let t = SHOP_TICK_MS; t <= 30_000 && ordered === null; t += SHOP_TICK_MS) {
      const r = stepTavern(s, tavernWorld(s), SHOP_TICK_MS, seededRng(t), t);
      s = r.state;
      if (r.events.some((e) => e.t === 'refuse')) throw new Error(`a refusal at ${t}`);
      if (r.events.some((e) => e.t === 'order' && e.guestId === CUSTOMER_FIRST_ID)) ordered = t;
    }
    expect(ordered).not.toBeNull();
    expect(ordered!).toBeLessThanOrEqual(15_000);
  });
});
