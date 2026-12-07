import { describe, expect, it } from 'vitest';
import { TRADE_COUNTDOWN_MS, TRADE_DAILY_MAX, TRADE_IDLE_MS, TRADE_NEW_ACCOUNT_MS, TRADE_RELOCK_MS, TRADE_REQUEST_TTL_MS, TRADE_SLOTS } from './config.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { ledgerMaterials } from './testState.ts';
import {
  applyTrade,
  canReceive,
  lookalikeSwaps,
  normalizeOffer,
  offerDiff,
  requestTrade,
  tickTrade,
  tradeGate,
  tradeStep,
  validateOffer,
  valueGap,
  type TradeAction,
  type TradeLine,
  type TradeSession,
} from './trade.ts';

const A = 1;
const B = 2;

/** Runs actions in order (each at its own time); throws on a refused one. */
function run(s: TradeSession, steps: [TradeAction, number][]): TradeSession {
  for (const [a, at] of steps) {
    const r = tradeStep(s, a, at);
    if (!r.ok) throw new Error(`${a.t} by ${a.by} at ${at}: ${r.error}`);
    s = r.session;
  }
  return s;
}

const wood = (qty: number): TradeLine => ({ kind: 'material', id: 'wood', qty });
const cloth = (qty: number): TradeLine => ({ kind: 'material', id: 'cloth', qty });

/** Open window, both offers set, both locked at t=10000; countdown ends at 10000 + TRADE_COUNTDOWN_MS. */
function lockedTrade(offerA: TradeLine[] = [wood(2)], offerB: TradeLine[] = [cloth(1)]): TradeSession {
  return run(requestTrade(7, A, B, 0), [
    [{ t: 'accept_request', by: B }, 100],
    [{ t: 'set_offer', by: A, offer: offerA }, 200],
    [{ t: 'set_offer', by: B, offer: offerB }, 300],
    [{ t: 'lock', by: A }, 10_000],
    [{ t: 'lock', by: B }, 10_000],
  ]);
}

function doneTrade(offerA?: TradeLine[], offerB?: TradeLine[]): TradeSession {
  const t = 10_000 + TRADE_COUNTDOWN_MS;
  return run(lockedTrade(offerA, offerB), [
    [{ t: 'accept', by: A }, t],
    [{ t: 'accept', by: B }, t + 1],
  ]);
}

/** A new player with a given id and some extra things. */
function playerState(id: number, extra: Parameters<typeof applyChange>[1] = { reason: 'debug' }): GameState {
  const s = createNewPlayer(undefined, 0);
  const withId = { ...s, player: { ...s.player, id }, items: s.items.map((i) => ({ ...i, ownerId: id })) };
  return applyChange(withId, extra, 0)!;
}

describe('trade state machine', () => {
  it('request -> open -> offers -> both lock -> countdown -> confirm -> both accept -> done', () => {
    let s = requestTrade(1, A, B, 0);
    expect(s.phase).toBe('request');
    s = run(s, [[{ t: 'accept_request', by: B }, 50]]);
    expect(s.phase).toBe('open');
    s = run(s, [
      [{ t: 'set_offer', by: A, offer: [wood(1)] }, 100],
      [{ t: 'lock', by: A }, 100 + TRADE_RELOCK_MS],
    ]);
    expect(s.phase).toBe('open');
    expect(s.sides[0].locked).toBe(true);
    s = run(s, [[{ t: 'lock', by: B }, 5000]]);
    expect(s.phase).toBe('countdown');
    expect(s.countdownEndsAt).toBe(5000 + TRADE_COUNTDOWN_MS);
    expect(tradeStep(s, { t: 'accept', by: A }, 5001)).toEqual({ ok: false, error: 'countdown' });
    expect(tickTrade(s, 5000 + TRADE_COUNTDOWN_MS).phase).toBe('confirm');
    s = run(s, [[{ t: 'accept', by: A }, 9000]]);
    expect(s.phase).toBe('confirm');
    s = run(s, [[{ t: 'accept', by: B }, 9001]]);
    expect(s.phase).toBe('done');
    expect(tradeStep(s, { t: 'cancel', by: A }, 9002)).toEqual({ ok: false, error: 'wrong_phase' });
  });

  it('only the asked player opens the window; a decline or cancel closes it; strangers are refused', () => {
    const s = requestTrade(1, A, B, 0);
    expect(tradeStep(s, { t: 'accept_request', by: A }, 1)).toEqual({ ok: false, error: 'not_yours' });
    expect(tradeStep(s, { t: 'accept_request', by: 99 }, 1)).toEqual({ ok: false, error: 'not_in_trade' });
    const d = run(s, [[{ t: 'decline', by: B }, 1]]);
    expect([d.phase, d.cancelReason]).toEqual(['cancelled', 'declined']);
    const c = run(lockedTrade(), [[{ t: 'cancel', by: B }, 11_000]]);
    expect([c.phase, c.cancelReason]).toEqual(['cancelled', 'cancelled']);
  });

  it('ANY offer change unlocks both, clears accepts and stops the countdown', () => {
    const t = 10_000 + TRADE_COUNTDOWN_MS;
    let s = run(lockedTrade(), [[{ t: 'accept', by: A }, t]]);
    expect(s.sides[0].accepted).toBe(true);
    s = run(s, [[{ t: 'set_offer', by: B, offer: [cloth(2)] }, t + 10]]);
    expect(s.phase).toBe('open');
    expect(s.sides.map((x) => [x.locked, x.accepted])).toEqual([
      [false, false],
      [false, false],
    ]);
    expect(s.countdownEndsAt).toBeNull();
    expect(s.lastEdit).toMatchObject({ side: 1, added: [cloth(1)], removed: [] });
  });

  it('nobody can lock right after an edit (TRADE_RELOCK_MS), and an empty trade never locks', () => {
    const s = run(requestTrade(1, A, B, 0), [
      [{ t: 'accept_request', by: B }, 0],
      [{ t: 'set_offer', by: A, offer: [wood(1)] }, 1000],
    ]);
    expect(tradeStep(s, { t: 'lock', by: B }, 1000 + TRADE_RELOCK_MS - 1)).toEqual({ ok: false, error: 'too_soon' });
    expect(tradeStep(s, { t: 'lock', by: B }, 1000 + TRADE_RELOCK_MS).ok).toBe(true);
    const empty = run(requestTrade(1, A, B, 0), [[{ t: 'accept_request', by: B }, 0]]);
    expect(tradeStep(empty, { t: 'lock', by: A }, 99_999)).toEqual({ ok: false, error: 'empty' });
  });

  it('unlock by one side reopens the window for both (accepts cleared)', () => {
    const s = run(lockedTrade(), [[{ t: 'unlock', by: A }, 10_500]]);
    expect(s.phase).toBe('open');
    expect(s.sides.map((x) => x.locked)).toEqual([false, true]);
    expect(s.countdownEndsAt).toBeNull();
  });

  it('a request expires and an idle window closes', () => {
    expect(tickTrade(requestTrade(1, A, B, 0), TRADE_REQUEST_TTL_MS)).toMatchObject({ phase: 'cancelled', cancelReason: 'expired' });
    const open = run(requestTrade(1, A, B, 0), [[{ t: 'accept_request', by: B }, 10]]);
    expect(tickTrade(open, 10 + TRADE_IDLE_MS)).toMatchObject({ phase: 'cancelled', cancelReason: 'idle' });
  });

  it('look-alike swap (a reserve ale for a plain ale, same icon) is refused once anyone has locked', () => {
    const reserve: TradeLine = { kind: 'material', id: 'root_ale_reserve', qty: 1 };
    const plain: TradeLine = { kind: 'material', id: 'root_ale', qty: 1 };
    expect(lookalikeSwaps([plain], [reserve])).toHaveLength(1);
    expect(lookalikeSwaps([cloth(1)], [wood(1)])).toHaveLength(0);
    const s = lockedTrade([reserve]);
    expect(tradeStep(s, { t: 'set_offer', by: A, offer: [plain] }, 12_000)).toEqual({ ok: false, error: 'lookalike' });
    // Taking the item out is fine (the other side sees the change).
    expect(tradeStep(s, { t: 'set_offer', by: A, offer: [] }, 12_000).ok).toBe(true);
  });

  it('offers are normalized: stacks merge, a uid twice or too many lines is refused; diffs count parts of stacks', () => {
    expect(normalizeOffer([wood(1), cloth(2), wood(3)])).toEqual([cloth(2), wood(4)]);
    expect(normalizeOffer([wood(0)])).toBeNull();
    expect(normalizeOffer([wood(1.5)])).toBeNull();
    const f: TradeLine = { kind: 'furniture', uid: 5, typeId: 'chair' };
    expect(normalizeOffer([f, f])).toBeNull();
    const many = Array.from({ length: TRADE_SLOTS + 1 }, (_, i): TradeLine => ({ kind: 'furniture', uid: i, typeId: 'chair' }));
    expect(normalizeOffer(many)).toBeNull();
    expect(offerDiff([wood(4)], [wood(1), cloth(1)])).toEqual({ added: [cloth(1)], removed: [wood(3)] });
  });

  it('value gap: a gift, a big gap, or none (small trades never warn)', () => {
    expect(valueGap([wood(1)], []).gap).toBe('gift');
    expect(valueGap([wood(1)], [cloth(1)]).gap).toBe('none');
    expect(valueGap([{ kind: 'material', id: 'root_ale_reserve', qty: 12 }], [wood(1)]).gap).toBe('big');
  });
});

describe('trade validation', () => {
  it('refuses things not in the bag, bound (noDrop) items, legendary items and unknown ids', () => {
    const s = playerState(A, { reason: 'debug', materials: { wood: 3 }, addFurniture: ['claw_plush_mouse', 'chair'] });
    const plush = s.items.find((i) => i.typeId === 'claw_plush_mouse')!;
    const chair = s.items.find((i) => i.typeId === 'chair' && i.roomId === null)!;
    expect(validateOffer(s, [wood(3), { kind: 'furniture', uid: chair.uid, typeId: 'chair' }])).toEqual([]);
    const codes = (o: TradeLine[]) => validateOffer(s, o).map((p) => p.code);
    expect(codes([wood(99)])).toEqual(['not_owned']);
    expect(codes([{ kind: 'furniture', uid: plush.uid, typeId: plush.typeId }])).toEqual(['untradeable']);
    expect(codes([{ kind: 'furniture', uid: chair.uid, typeId: 'sofa' }])).toEqual(['not_owned']);
    expect(codes([{ kind: 'material', id: 'slime_crown', qty: 1 }])).toEqual(['rank_blocked']);
    expect(codes([{ kind: 'material', id: 'nope' as 'wood', qty: 1 }])).toEqual(['unknown_item']);
    // Placed furniture is not in the bag.
    const placed = s.items.find((i) => i.roomId !== null)!;
    expect(codes([{ kind: 'furniture', uid: placed.uid, typeId: placed.typeId }])).toEqual(['not_owned']);
  });

  it('EI-R1: every wardrobe copy is tradeable, the first one too, but never the worn copy ("Take it off first")', () => {
    const s = playerState(A, { reason: 'debug', addClothing: ['hoodie'] });
    const codes = (st: GameState, o: TradeLine[]) => validateOffer(st, o).map((p) => p.code);
    expect(s.look.top).not.toBe('hoodie');
    expect(codes(s, [{ kind: 'clothing', id: 'hoodie', qty: 1 }])).toEqual([]); // the only copy, not worn
    expect(codes(s, [{ kind: 'clothing', id: 'hoodie', qty: 2 }])).toEqual(['not_owned']);
    const wearing = { ...s, look: { ...s.look, top: 'hoodie' } };
    expect(codes(wearing, [{ kind: 'clothing', id: 'hoodie', qty: 1 }])).toEqual(['worn']);
    // A worn piece with a second copy: that one may go.
    expect(codes(wearing, [{ kind: 'clothing', id: s.look.bottoms, qty: 1 }])).toEqual(['worn']);
    const two = { ...wearing, player: { ...wearing.player, wardrobe: { ...wearing.player.wardrobe, hoodie: 2 } } };
    expect(codes(two, [{ kind: 'clothing', id: 'hoodie', qty: 1 }])).toEqual([]);
  });

  it('new accounts and the daily cap are gated', () => {
    const s = playerState(A);
    expect(tradeGate(s, 0, TRADE_NEW_ACCOUNT_MS - 1)).toBe('new_account');
    expect(tradeGate(s, 0, TRADE_NEW_ACCOUNT_MS)).toBeNull();
    const day = TRADE_NEW_ACCOUNT_MS + 1000;
    const busy = { ...s, ledger: [...s.ledger, ...Array.from({ length: TRADE_DAILY_MAX }, (_, i) => ({ id: 1000 + i, at: day, playerId: A, reason: 'trade' as const, goldDelta: 0 }))] };
    expect(tradeGate(busy, 0, day + 1)).toBe('daily_cap');
  });

  it('a full bag cannot take a new kind of material', () => {
    const s = playerState(B);
    const full = { ...s, player: { ...s.player, materials: Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`x${i}`, 1])) } };
    expect(canReceive(full, [wood(1)])).toBe(false);
    expect(canReceive(s, [wood(1)])).toBe(true);
  });
});

describe('applyTrade', () => {
  const setup = () => {
    const a = playerState(A, { reason: 'debug', materials: { wood: 5, turnip: 3 }, addFurniture: ['sofa'], addClothing: ['braids', 'braids'] });
    const b = playerState(B, { reason: 'debug', materials: { cloth: 4 }, addFurniture: ['lamp'] });
    const sofa = a.items.find((i) => i.typeId === 'sofa' && i.roomId === null)!;
    const lamp = b.items.find((i) => i.typeId === 'lamp' && i.roomId === null)!;
    const offerA: TradeLine[] = [wood(2), { kind: 'furniture', uid: sofa.uid, typeId: 'sofa' }, { kind: 'clothing', id: 'braids', qty: 1 }];
    const offerB: TradeLine[] = [cloth(3), { kind: 'furniture', uid: lamp.uid, typeId: 'lamp' }];
    return { a, b, sofa, lamp, s: doneTrade(offerA, offerB) };
  };

  it('swaps both offers with ONE trade ledger entry per side', () => {
    const { a, b, sofa, s } = setup();
    const r = applyTrade(a, b, s, 20_000)!;
    expect(r).not.toBeNull();
    const m = (x: GameState, id: 'wood' | 'cloth') => x.player.materials[id] ?? 0;
    expect([m(r.a, 'wood') - m(a, 'wood'), m(r.a, 'cloth') - m(a, 'cloth')]).toEqual([-2, 3]);
    expect([m(r.b, 'wood') - m(b, 'wood'), m(r.b, 'cloth') - m(b, 'cloth')]).toEqual([2, -3]);
    expect(r.a.items.some((i) => i.uid === sofa.uid)).toBe(false);
    expect(r.a.items.filter((i) => i.typeId === 'lamp' && i.roomId === null && i.ownerId === A)).toHaveLength(1);
    expect(r.b.items.filter((i) => i.typeId === 'sofa' && i.ownerId === B)).toHaveLength(1);
    expect(r.a.player.wardrobe.braids ?? 0).toBe((a.player.wardrobe.braids ?? 0) - 1);
    expect(r.b.player.wardrobe.braids ?? 0).toBe((b.player.wardrobe.braids ?? 0) + 1);
    for (const [before, after] of [
      [a, r.a],
      [b, r.b],
    ] as const) {
      const added = after.ledger.slice(before.ledger.length);
      expect(added.map((e) => e.reason)).toEqual(['trade']);
      expect(after.player.wallet).toEqual(before.player.wallet); // no gems or gold in v1
      expect(ledgerMaterials(after)).toEqual(after.player.materials);
    }
    // No Book finds and no xp from a trade.
    expect(r.b.player.seen).toEqual(b.player.seen);
    expect(r.b.player.xp).toBe(b.player.xp);
  });

  it('conserves every item across both players', () => {
    const { a, b, s } = setup();
    const r = applyTrade(a, b, s, 20_000)!;
    const totals = (x: GameState, y: GameState) => {
      const t = new Map<string, number>();
      const add = (k: string, n: number) => t.set(k, (t.get(k) ?? 0) + n);
      for (const st of [x, y]) {
        for (const [id, n] of Object.entries(st.player.materials)) add(`m:${id}`, n ?? 0);
        for (const i of st.items) add(`f:${i.typeId}`, 1);
        for (const [id, n] of Object.entries(st.player.wardrobe)) add(`c:${id}`, n);
      }
      return Object.fromEntries([...t].filter(([, n]) => n > 0).sort());
    };
    expect(totals(r.a, r.b)).toEqual(totals(a, b));
  });

  it('refuses a trade that is not done, wrong players, or an offer the giver no longer holds (nothing moves)', () => {
    const { a, b, s } = setup();
    expect(applyTrade(a, b, lockedTrade(), 20_000)).toBeNull();
    expect(applyTrade(b, a, s, 20_000)).toBeNull();
    const spent = applyChange(a, { reason: 'debug', materials: { wood: -8 } }, 1)!;
    expect(applyTrade(spent, b, s, 20_000)).toBeNull();
  });
});
