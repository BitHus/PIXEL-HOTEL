import { offerValue, requestTrade, tradeStep, TRADE_COUNTDOWN_MS, type TradeLine, type TradeSession } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { mirrorOffer, PARTNER_STOCK, TEST_PARTNER_ID, tradeStatus, tradeWarnings } from './tradePartner.ts';

const step = (s: TradeSession, a: Parameters<typeof tradeStep>[1], at: number): TradeSession => {
  const r = tradeStep(s, a, at);
  if (!r.ok) throw new Error(r.error);
  return r.session;
};

describe('trade test partner', () => {
  it('mirrors an offer with about the same value from its stock, nothing for nothing', () => {
    expect(mirrorOffer([])).toEqual([]);
    const mine: TradeLine[] = [{ kind: 'material', id: 'wood', qty: 6 }];
    const back = mirrorOffer(mine);
    expect(back.length).toBeGreaterThan(0);
    expect(offerValue(back)).toBeLessThanOrEqual(offerValue(mine) + Math.max(...PARTNER_STOCK.map((l) => offerValue([l.kind === 'furniture' ? l : { ...l, qty: 1 }]))));
    for (const l of back) {
      const s = PARTNER_STOCK.find((x) => x.kind === l.kind && (x.kind === 'furniture' ? l.kind === 'furniture' && x.uid === l.uid : l.kind !== 'furniture' && x.id === l.id));
      expect(s).toBeDefined();
      if (s && s.kind !== 'furniture' && l.kind !== 'furniture') expect(l.qty).toBeLessThanOrEqual(s.qty);
    }
  });

  it('status and warnings follow the phase', () => {
    let s = requestTrade(1, 5, TEST_PARTNER_ID, 0);
    expect(tradeStatus(s, 0, 0)).toMatch(/Waiting/);
    s = step(s, { t: 'accept_request', by: TEST_PARTNER_ID }, 0);
    s = step(s, { t: 'set_offer', by: 5, offer: [{ kind: 'material', id: 'wood', qty: 1 }] }, 0);
    expect(tradeWarnings(s, 0)).toEqual(['You get nothing back: this is a gift.']);
    s = step(s, { t: 'set_offer', by: TEST_PARTNER_ID, offer: [{ kind: 'material', id: 'cloth', qty: 1 }] }, 10);
    expect(tradeWarnings(s, 0)).toContain('They just changed their offer: check it again.');
    s = step(s, { t: 'lock', by: 5 }, 9000);
    s = step(s, { t: 'lock', by: TEST_PARTNER_ID }, 9000);
    expect(tradeStatus(s, 0, 9000)).toBe(`Both locked. Check both sides: Accept in ${TRADE_COUNTDOWN_MS / 1000}...`);
    s = step(s, { t: 'accept', by: 5 }, 9000 + TRADE_COUNTDOWN_MS);
    expect(tradeStatus(s, 0, 9000 + TRADE_COUNTDOWN_MS)).toBe('You accepted. Waiting for them.');
  });
});
