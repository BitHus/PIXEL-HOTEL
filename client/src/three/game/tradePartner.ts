// TRADE WINDOW test partner (debug only, ?tradetest): a local pretend trader that MIRRORS simple offers, so the 3D trade window can be tried
// before the server exists. Nothing it "gives" is real: the window never calls applyTrade on the real save (docs/PLAN-TRADE.md slice 1).
// Pure helpers (tested): the partner's stock, its mirrored offer, and the window's status and warning lines.
import { lineFacts, valueGap, type TradeLine, type TradeSession } from '@pixel-hotel/shared';
import { moneyWords } from '../../ui/moneyWord.ts';

/** The pretend partner's id (negative: never a real player). */
export const TEST_PARTNER_ID = -1;
export const TEST_PARTNER_NAME = 'Test pedlar';
/** How long the partner "thinks" before it answers an edit, a lock or an accept (ms). */
export const PARTNER_DELAY_MS = 700;

/** What the partner can offer (furniture uids are negative: pretend pieces). */
export const PARTNER_STOCK: readonly TradeLine[] = [
  { kind: 'material', id: 'wood', qty: 20 },
  { kind: 'material', id: 'cloth', qty: 10 },
  { kind: 'material', id: 'turnip', qty: 12 },
  { kind: 'material', id: 'root_ale', qty: 6 },
  { kind: 'material', id: 'root_ale_aged', qty: 2 },
  { kind: 'furniture', uid: -101, typeId: 'chair' },
  { kind: 'furniture', uid: -102, typeId: 'lamp' },
  { kind: 'furniture', uid: -103, typeId: 'sofa' },
];

const unitValue = (l: TradeLine): number => {
  const v = lineFacts(l)?.value ?? 0;
  return l.kind === 'furniture' ? v : v / l.qty;
};

/** The partner's answer to an offer: stock lines picked (dearest first) until about the same gem value; nothing for nothing. */
export function mirrorOffer(mine: readonly TradeLine[], stock: readonly TradeLine[] = PARTNER_STOCK): TradeLine[] {
  let left = valueGap(mine, []).mine;
  if (left <= 0) return [];
  const out: TradeLine[] = [];
  const sorted = [...stock].sort((a, b) => unitValue(b) - unitValue(a));
  for (const l of sorted) {
    const u = unitValue(l);
    if (u <= 0 || u > left) continue;
    if (l.kind === 'furniture') {
      out.push(l);
      left -= u;
    } else {
      const n = Math.min(l.qty, Math.floor(left / u));
      if (n > 0) {
        out.push({ ...l, qty: n });
        left -= n * u;
      }
    }
  }
  // Still short (a cheap offer): one unit of the cheapest thing.
  if (out.length === 0) {
    const cheap = [...sorted].reverse().find((l) => unitValue(l) > 0);
    if (cheap) out.push(cheap.kind === 'furniture' ? cheap : { ...cheap, qty: 1 });
  }
  return out;
}

/** The status line of the window for side `me`. */
export function tradeStatus(s: TradeSession, me: 0 | 1, at: number): string {
  const they = s.sides[me === 0 ? 1 : 0];
  const mine = s.sides[me];
  switch (s.phase) {
    case 'request':
      return 'Waiting for an answer...';
    case 'open':
      if (mine.locked) return 'You locked your offer. Waiting for them to lock.';
      if (they.locked) return 'They locked. Check their offer, then lock yours.';
      return 'Add items, then Lock. Any change unlocks both sides.';
    case 'countdown':
      return `Both locked. Check both sides: Accept in ${Math.max(1, Math.ceil(((s.countdownEndsAt ?? at) - at) / 1000))}...`;
    case 'confirm':
      if (mine.accepted) return 'You accepted. Waiting for them.';
      return they.accepted ? 'They accepted. Accept to trade.' : 'Accept to trade.';
    case 'done':
      return 'Trade done.';
    case 'cancelled':
      return s.cancelReason === 'declined' ? 'They said no.' : s.cancelReason === 'expired' ? 'No answer: the request ended.' : s.cancelReason === 'idle' ? 'The window closed (nobody did anything).' : 'Trade cancelled.';
  }
}

/** The warnings shown above the buttons (value gap, a change by the other side). */
export function tradeWarnings(s: TradeSession, me: 0 | 1): string[] {
  const out: string[] = [];
  const g = valueGap(s.sides[me].offer, s.sides[me === 0 ? 1 : 0].offer);
  if (g.gap === 'gift') out.push(s.sides[me].offer.length > 0 ? 'You get nothing back: this is a gift.' : 'They give this for nothing: are you sure it is not a trick?');
  else if (g.gap === 'big') out.push(`Big value gap: yours is worth ${g.mine} ${moneyWords()}, theirs ${g.theirs} ${moneyWords()}.`);
  const e = s.lastEdit;
  if (e && e.side !== me && s.phase === 'open' && !s.sides[me].locked) out.push('They just changed their offer: check it again.');
  return out;
}
