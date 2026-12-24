// Owner 24 Dec: you can always take things. The bag has 36 slots per tab to start with and grows; no path refuses a new kind.
import { describe, expect, it } from 'vitest';
import { arrangeState, createNewPlayer } from './newPlayer.ts';
import { BAG_SLOTS } from './config.ts';
import { FURNITURE_TYPES } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { MATERIAL_TYPES } from './materials.ts';
import { receiveGift } from './net/gift.ts';
import { readSave, toSaveText } from './save.ts';
import { applyTrade, type TradeSession } from './trade.ts';

const NEW = ['wood', 'turnip'] as const;
/** Every kind there is except `without`, and one of every furniture. */
function everything(without: readonly string[] = []): GameState {
  const materials = Object.fromEntries(MATERIAL_TYPES.filter((m) => !without.includes(m.id)).map((m) => [m.id, 2]));
  const s = createNewPlayer(undefined, 0);
  const bare = { ...s, playerCreated: true, player: { ...s.player, materials: {} } };
  return arrangeState(applyChange(bare, { reason: 'debug', materials, addFurniture: FURNITURE_TYPES.map((f) => f.id) }, 1)!);
}

describe('the bag never refuses', () => {
  it('an opened gift of a new kind goes in', () => {
    const r = receiveGift(everything(NEW), 7, { kind: 'material', id: 'turnip' }, 5)!;
    expect(r.added).toBe(true);
    expect(r.state.player.materials.turnip).toBe(1);
  });

  it('a trade brings a new kind to both sides', () => {
    const as = (id: number, without: string): GameState => {
      const s = everything([without]);
      return { ...s, player: { ...s.player, id } };
    };
    const side = (playerId: number, id: 'wood' | 'turnip') => ({ playerId, offer: [{ kind: 'material' as const, id, qty: 1 }], locked: true, accepted: true });
    const session = { id: 1, phase: 'done', sides: [side(11, 'turnip'), side(12, 'wood')] } as unknown as TradeSession;
    const r = applyTrade(as(11, 'wood'), as(12, 'turnip'), session, 10)!;
    expect([r.a.player.materials.wood, r.a.player.materials.turnip]).toEqual([1, 1]);
    expect([r.b.player.materials.wood, r.b.player.materials.turnip]).toEqual([1, 1]);
  });

  it('a save with every kind in the bag comes back whole, each kind in one slot', () => {
    const s = everything();
    expect(MATERIAL_TYPES.length).toBeGreaterThan(BAG_SLOTS);
    const read = readSave(toSaveText(s, 5));
    if (!read.ok) throw new Error(read.problem);
    expect(read.state.player.materials).toEqual(s.player.materials);
    expect(read.state.items).toHaveLength(s.items.length);
    const again = arrangeState(read.state);
    expect(again.bag).toEqual(s.bag);
    const slots = [...again.hotbar, ...again.bag.materials, ...again.bag.furniture].filter((x) => x !== null);
    expect(new Set(slots).size).toBe(slots.length);
    for (const m of MATERIAL_TYPES) expect(slots).toContain(m.id);
    for (const f of FURNITURE_TYPES) expect(slots).toContain(f.id);
  });
});
