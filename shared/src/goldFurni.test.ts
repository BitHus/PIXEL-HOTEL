import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { GOLD_FURNI_ENABLED, GOLD_FURNI_LADDER, GOLD_FURNI_MAX_QTY, GOLD_PRICE_GEMS } from './config.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import {
  GOLD_PIECES,
  bagPieces,
  exchangeFurniToGold,
  exchangeGoldToFurni,
  goldExchangeView,
  goldPieceGems,
  goldPieceValue,
  isGoldPiece,
  totalGoldValue,
} from './goldFurni.ts';
import { inspectCard } from './inspect.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { RANKS } from './ranks.ts';

const rich = (gold: number): GameState => applyChange(createNewPlayer(undefined, 1000), { reason: 'debug', gold }, 0)!;
const ON = true;

describe('gold as furniture: the data', () => {
  it('is off by default and the ladder rises with every step', () => {
    expect(GOLD_FURNI_ENABLED).toBe(false);
    for (let i = 1; i < GOLD_PIECES.length; i++) expect(GOLD_PIECES[i]!.gold).toBeGreaterThan(GOLD_PIECES[i - 1]!.gold);
    expect(GOLD_PIECES[0]).toEqual({ id: 'coin_bronze', gold: 1 });
  });

  it('every piece is a real furniture type: catalog false, tradeable, rank rises with value, baseValue = gold x the gold price', () => {
    let last = -1;
    for (const p of GOLD_PIECES) {
      const t = getFurnitureType(p.id);
      expect(t.inCatalog, p.id).toBe(false);
      expect(t.noDrop, p.id).toBeFalsy();
      expect(t.baseValue, p.id).toBe(p.gold * GOLD_PRICE_GEMS);
      expect(goldPieceGems(p.id)).toBe(t.baseValue);
      expect(t.appeal, p.id).toBeLessThanOrEqual(2);
      const r = RANKS.indexOf(t.rank);
      expect(r, p.id).toBeGreaterThanOrEqual(last);
      last = r;
    }
    expect(getFurnitureType('coin_bronze').freeOnSurface).toBe(true);
    expect(getFurnitureType('vault_chest').onSurface).toBe(false);
    expect(isGoldPiece('chair')).toBe(false);
    expect(isGoldPiece('toString')).toBe(false);
    expect(goldPieceValue('chair')).toBe(0);
  });

  it('the item card says what a piece is worth', () => {
    const card = inspectCard({ kind: 'item', id: 'coin_bag' })!;
    expect(card.lines[0]).toEqual({ label: 'Worth', text: '20 gold' });
    expect(inspectCard({ kind: 'item', id: 'chair' })!.lines.some((l) => l.label === 'Worth')).toBe(false);
  });
});

describe('gold as furniture: the exchange', () => {
  it('is refused while the switch is off (the game default)', () => {
    expect(exchangeGoldToFurni(rich(100), 'coin_silver', 1, 5)).toBeNull();
    expect(exchangeFurniToGold(rich(100), 'coin_silver', 1, 5)).toBeNull();
    expect(goldExchangeView(rich(100)).enabled).toBe(false);
  });

  it('mints pieces from wallet gold and melts them back, one exchange ledger entry each way, no fee', () => {
    const s0 = rich(100);
    const s1 = exchangeGoldToFurni(s0, 'coin_bag', 3, 5, ON)!;
    expect(s1.player.wallet.gold).toBe(40);
    expect(bagPieces(s1, 'coin_bag')).toHaveLength(3);
    const e1 = s1.ledger[s1.ledger.length - 1]!;
    expect(e1.reason).toBe('exchange');
    expect(e1.goldDelta).toBe(-60);
    expect(e1.furnitureUids).toHaveLength(3);
    const s2 = exchangeFurniToGold(s1, 'coin_bag', 2, 6, ON)!;
    expect(s2.player.wallet.gold).toBe(80);
    expect(bagPieces(s2, 'coin_bag')).toHaveLength(1);
    const e2 = s2.ledger[s2.ledger.length - 1]!;
    expect(e2.reason).toBe('exchange');
    expect(e2.goldDelta).toBe(40);
    expect(e2.removedUids).toHaveLength(2);
    // Nothing found, no xp: exchanging back and forth farms nothing.
    expect(s2.player.seen.coin_bag).toBeUndefined();
    expect(s2.player.xp).toBe(s0.player.xp);
    expect(s2.player.wallet.gems).toBe(s0.player.wallet.gems);
  });

  it('refuses short gold, too few pieces, bad numbers and other furniture', () => {
    const s = rich(30);
    expect(exchangeGoldToFurni(s, 'gold_ingot', 1, 5, ON)).toBeNull();
    expect(exchangeGoldToFurni(s, 'coin_bronze', 0, 5, ON)).toBeNull();
    expect(exchangeGoldToFurni(s, 'coin_bronze', 1.5, 5, ON)).toBeNull();
    expect(exchangeGoldToFurni(s, 'coin_bronze', GOLD_FURNI_MAX_QTY + 1, 5, ON)).toBeNull();
    expect(exchangeGoldToFurni(s, 'chair', 1, 5, ON)).toBeNull();
    expect(exchangeFurniToGold(s, 'coin_bronze', 1, 5, ON)).toBeNull();
    const minted = exchangeGoldToFurni(s, 'coin_bronze', 2, 5, ON)!;
    expect(exchangeFurniToGold(minted, 'coin_bronze', 3, 6, ON)).toBeNull();
  });

  it('only pieces in the bag melt: a placed piece must be picked up first, but still counts in the total', () => {
    const s1 = exchangeGoldToFurni(rich(10), 'coin_gold', 1, 5, ON)!;
    const uid = bagPieces(s1, 'coin_gold')[0]!;
    const placed: GameState = { ...s1, items: s1.items.map((i) => (i.uid === uid ? { ...i, roomId: 1, x: 48, y: 64 } : i)) };
    expect(exchangeFurniToGold(placed, 'coin_gold', 1, 6, ON)).toBeNull();
    expect(totalGoldValue(placed)).toBe(10);
  });

  it('the view lists every piece with what is in the bag and what the gold can mint', () => {
    const s = exchangeGoldToFurni(rich(260), 'gold_stack', 1, 5, ON)!;
    const v = goldExchangeView(s, ON);
    expect(v).toMatchObject({ enabled: true, gold: 60, total: 260 });
    expect(v.rows.find((r) => r.id === 'gold_stack')).toEqual({ id: 'gold_stack', gold: 200, inBag: 1, canMint: 0 });
    expect(v.rows.find((r) => r.id === 'coin_bronze')!.canMint).toBe(60);
    expect(v.rows.find((r) => r.id === 'coin_silver')!.canMint).toBe(12);
    expect(v.rows).toHaveLength(Object.keys(GOLD_FURNI_LADDER).length);
  });
});

describe('gold as furniture: conservation (property)', () => {
  const ids = GOLD_PIECES.map((p) => p.id);
  const op = fc.record({ mint: fc.boolean(), id: fc.constantFrom(...ids), qty: fc.integer({ min: -2, max: GOLD_FURNI_MAX_QTY + 2 }) });

  it('no exchange sequence changes the total gold, loses or duplicates value, or goes negative', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 5000 }), fc.array(op, { maxLength: 30 }), (start, ops) => {
        let s = rich(start);
        const total = totalGoldValue(s);
        let t = 10;
        for (const o of ops) {
          const next = o.mint ? exchangeGoldToFurni(s, o.id, o.qty, t++, ON) : exchangeFurniToGold(s, o.id, o.qty, t++, ON);
          if (next) {
            const moved = goldPieceValue(o.id) * o.qty;
            expect(next.player.wallet.gold).toBe(s.player.wallet.gold + (o.mint ? -moved : moved));
            s = next;
          }
          expect(totalGoldValue(s)).toBe(total);
          expect(s.player.wallet.gold).toBeGreaterThanOrEqual(0);
          expect(new Set(s.items.map((i) => i.uid)).size).toBe(s.items.length);
        }
        // Melt everything back: exactly the starting gold, no piece left.
        for (const id of ids) {
          let n = bagPieces(s, id).length;
          while (n > 0) {
            const q = Math.min(n, GOLD_FURNI_MAX_QTY);
            s = exchangeFurniToGold(s, id, q, t++, ON)!;
            n -= q;
          }
        }
        expect(s.player.wallet.gold).toBe(start);
        expect(s.items.some((i) => isGoldPiece(i.typeId))).toBe(false);
      }),
      { numRuns: 150 },
    );
  });
});
