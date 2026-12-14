import { describe, expect, it } from 'vitest';
import { getClothing } from './clothing.ts';
import { ODD_GUEST_AT, ODD_GUEST_EVERY, SHOP_TICK_MS } from './config.ts';
import type { GameState } from './gameState.ts';
import { stepTavern, type TavernEvent } from './guests.ts';
import { ODD_KINDS, oddKindFor, oddKindOf, oddLine } from './guestKinds.ts';
import { applyChange } from './ledger.ts';
import { seededRng } from './rng.ts';
import { refillTaps, serveAll, tavernWorld, tidy, withAle, withLongTable } from './tavernTest.ts';

describe('NC-1 odd guests', () => {
  it('data: unique ids and looks, own short lines, one sing-along character', () => {
    expect(ODD_KINDS.length).toBeGreaterThanOrEqual(3);
    expect(new Set(ODD_KINDS.map((k) => k.id)).size).toBe(ODD_KINDS.length);
    expect(new Set(ODD_KINDS.map((k) => k.lookSeed)).size).toBe(ODD_KINDS.length);
    expect(ODD_KINDS.filter((k) => k.sings)).toHaveLength(1);
    for (const k of ODD_KINDS) for (const l of [...k.lines.arrive, ...k.lines.leave]) expect(l.length, l).toBeLessThanOrEqual(48);
  });

  it('D6: the three gag guests (warm, helmet, knit) wear only everyday clothes that exist', () => {
    expect(new Set(ODD_KINDS.map((k) => k.gag).filter(Boolean))).toEqual(new Set(['warm', 'helmet', 'knit']));
    for (const k of ODD_KINDS)
      for (const id of Object.values(k.dress ?? {})) {
        const c = getClothing(id);
        expect(c, `${k.id} ${id}`).toBeTruthy();
        expect(['common', 'rare'], `${k.id} ${id}`).toContain(c!.rank);
      }
  });

  it('deterministic by the id: only |id| % ODD_GUEST_EVERY === ODD_GUEST_AT, every kind takes a turn', () => {
    const ids = Array.from({ length: 200 }, (_, k) => -1 - k);
    for (const id of ids) expect(oddKindFor(id) !== null).toBe(Math.abs(id) % ODD_GUEST_EVERY === ODD_GUEST_AT);
    expect(new Set(ids.map((id) => oddKindFor(id)?.id).filter(Boolean))).toEqual(new Set(ODD_KINDS.map((k) => k.id)));
    expect(oddKindFor(-7)).toBe(oddKindFor(-7));
    const k = oddKindOf(ODD_KINDS[0]!.id)!;
    expect(oddLine(k, 'arrive', 4)).toBe(oddLine(k, 'arrive', 4));
  });

  it('in the live tavern they say their own lines and order and pay like anyone (cosmetic)', () => {
    let s: GameState = refillTaps(applyChange(withLongTable(withAle()), { reason: 'debug', materials: { root_ale: 400 } }, 0)!, 0);
    const rng = seededRng(5);
    const said: string[] = [];
    let odd = 0;
    for (let t = SHOP_TICK_MS; t <= 20 * 60_000; t += SHOP_TICK_MS) {
      const r = stepTavern(s, { ...tavernWorld(s), oddGuests: true }, SHOP_TICK_MS, rng, t);
      for (const e of r.events as TavernEvent[]) if (e.t === 'say') said.push(e.text);
      for (const g of r.state.tavern.guests) if (g.odd && g.order) odd++;
      s = tidy(serveAll(refillTaps(r.state, t), rng), t);
    }
    expect(odd).toBeGreaterThan(0);
    const lines = ODD_KINDS.flatMap((k) => [...k.lines.arrive, ...k.lines.leave]);
    expect(said.some((t) => lines.includes(t))).toBe(true);
  });
});
