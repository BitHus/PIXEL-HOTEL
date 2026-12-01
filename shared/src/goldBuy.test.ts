// ECON-1: gems are the everyday money, gold the rare trade money (bought one way, off by default), and the SAVE 45 migration.
import { describe, expect, it } from 'vitest';
import { GEM_DROP_MULT, GOLD_BUY_ENABLED, GOLD_PRICE_GEMS, SAVE_VERSION, START_GEMS } from './config.ts';
import type { GameState } from './gameState.ts';
import { buyGold, goldPriceGems } from './goldBuy.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { readSave } from './save.ts';
import { ledgerGems, ledgerGold } from './testState.ts';

const rich = (gems: number): GameState => applyChange(createNewPlayer(undefined, 0), { reason: 'debug', gems }, 1)!;

describe('ECON-1 wallet', () => {
  it('a new player starts with START_GEMS gems and no gold', () => {
    const s = createNewPlayer(undefined, 0);
    expect(s.player.wallet).toEqual({ gold: 0, gems: START_GEMS });
    expect(START_GEMS).toBe(100);
  });

  it('buying gold is off by default (until the server owns the wallet)', () => {
    expect(GOLD_BUY_ENABLED).toBe(false);
    expect(buyGold(rich(1000), 1, 2)).toBeNull();
  });

  it('1 gold costs GOLD_PRICE_GEMS gems, one way, through the ledger', () => {
    expect(GOLD_PRICE_GEMS).toBe(50);
    const s = buyGold(rich(1000), 3, 2, true)!;
    expect(s.player.wallet.gold).toBe(3);
    expect(s.player.wallet.gems).toBe(START_GEMS + 1000 - goldPriceGems(3));
    const e = s.ledger[s.ledger.length - 1]!;
    expect(e.reason).toBe('buy_gold');
    expect(ledgerGold(s)).toBe(s.player.wallet.gold);
    expect(ledgerGems(s)).toBe(s.player.wallet.gems);
  });

  it('refuses short gems, zero, negative and broken amounts', () => {
    const s = createNewPlayer(undefined, 0); // 100 gems = 2 gold
    expect(buyGold(s, 3, 1, true)).toBeNull();
    expect(buyGold(s, 2, 1, true)?.player.wallet).toEqual({ gold: 2, gems: 0 });
    for (const q of [0, -1, 1.5, Number.NaN]) expect(buyGold(s, q, 1, true)).toBeNull();
  });
});

describe('SAVE 45 migration (44 -> 45)', () => {
  it('gems = old gold + 4 x old gems, gold = 0, the ledger still adds up', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(50);
    let old = createNewPlayer(undefined, 0);
    // A version 44 wallet: 100 start gold as gold, plus 230 more gold and 12 gems earned (the ledger as the old rules wrote it).
    old = { ...old, player: { ...old.player, wallet: { gold: 330, gems: 12 } }, ledger: [{ ...old.ledger[0]!, goldDelta: 330, gemsDelta: 12 }] };
    const r = readSave(JSON.stringify({ version: 44, savedAt: 1, state: old }));
    expect(r.ok).toBe(true);
    const s = (r as { ok: true; state: GameState }).state;
    expect(s.player.wallet).toEqual({ gold: 0, gems: 330 + GEM_DROP_MULT * 12 });
    expect(s.ledger[s.ledger.length - 1]!.reason).toBe('econ_migrate');
    expect(ledgerGold(s)).toBe(0);
    expect(ledgerGems(s)).toBe(s.player.wallet.gems);
  });
});
