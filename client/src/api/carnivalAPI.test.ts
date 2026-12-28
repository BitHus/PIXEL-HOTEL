// L2c THE CARNIVAL through the GameAPI: inert while the page flag is off; one ticket a round, a win = one token, one token = one prize roll.
import { describe, expect, it } from 'vitest';
import { applyChange, carnivalWinScore, ERRANDS, commissionPool, createNewPlayer, saveKey, toSaveText, type GameState } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

const SAT_NOON = Date.UTC(2026, 11, 5, 12);
const WED_MORNING = Date.UTC(2026, 11, 2, 10);

function bagOf(tickets: number, tokens = 0): GameState {
  const base = { ...createNewPlayer(undefined, 0), playerCreated: true };
  return applyChange(base, { reason: 'debug', materials: { carnival_ticket: tickets, carnival_token: tokens } }, 0)!;
}

function open(state: GameState, at: number, on: boolean) {
  const storage = memoryStorage({ [saveKey()]: toSaveText(state, 0) });
  const api = LocalGameAPI.open(storage, () => at, () => 0.5).api;
  api.carnivalOn = on;
  return api;
}

describe('GameAPI carnival', () => {
  it('flag off (the kill switch, ?carnival=0): no carnival, every call is refused and nothing changes', async () => {
    const api = open(bagOf(2, 1), SAT_NOON, false);
    // The page flag defaults to the shipped config (ON since 18 Dec, the small version) when the address says nothing.
    expect(LocalGameAPI.open(memoryStorage(), () => 0, () => 0.5).api.carnivalOn).toBe(true);
    const v = await api.getCarnival(0);
    expect(v.on).toBe(false);
    expect(await api.startCarnivalGame('darts')).toEqual({ ok: false, problem: 'off' });
    expect(await api.drawCarnivalPrize()).toEqual({ ok: false, problem: 'off' });
    expect(await api.finishCarnivalGame('darts', 999)).toEqual({ won: false, counted: false, gains: [] });
    const p = await api.getPlayer();
    expect(p.materials.carnival_ticket).toBe(2);
    expect(p.materials.carnival_token).toBe(1);
  });

  it('on and open: a round costs one ticket, a win gives one token, the token gives one prize; the wallet gold never moves', async () => {
    const api = open(bagOf(1), SAT_NOON, true);
    const before = await api.getPlayer();
    const v = await api.getCarnival(0);
    expect(v.gate.open).toBe(true);
    expect(v.odds.length).toBeGreaterThan(0);
    const s = await api.startCarnivalGame('mug_tower');
    expect(s).toEqual({ ok: true, game: 'mug_tower' });
    expect((await api.getPlayer()).materials.carnival_ticket ?? 0).toBe(0);
    // A second round cannot start while one runs, and the bag is empty anyway.
    expect(await api.startCarnivalGame('darts')).toEqual({ ok: false, problem: 'busy' });
    const f = await api.finishCarnivalGame('mug_tower', carnivalWinScore('mug_tower'));
    expect(f.won && f.counted).toBe(true);
    expect(f.gains.some((g) => g.itemId === 'carnival_token')).toBe(true);
    // The same score reported again counts for nothing: the round is over.
    expect((await api.finishCarnivalGame('mug_tower', 999)).counted).toBe(false);
    expect((await api.getPlayer()).materials.carnival_token).toBe(1);
    const d = await api.drawCarnivalPrize();
    expect(d.ok).toBe(true);
    const after = await api.getPlayer();
    expect(after.materials.carnival_token ?? 0).toBe(0);
    expect(after.wallet.gold).toBe(before.wallet.gold);
    if (d.ok && d.prize.kind === 'gems') expect(after.wallet.gems - before.wallet.gems).toBe(d.prize.qty);
    expect(await api.drawCarnivalPrize()).toEqual({ ok: false, problem: 'token' });
    expect(await api.startCarnivalGame('darts')).toEqual({ ok: false, problem: 'ticket' });
  });

  it('a lost round pays nothing and frees the booth', async () => {
    const api = open(bagOf(2), SAT_NOON, true);
    await api.startCarnivalGame('bowling');
    expect(await api.finishCarnivalGame('bowling', 0)).toEqual({ won: false, counted: true, gains: [] });
    expect((await api.startCarnivalGame('bowling')).ok).toBe(true);
  });

  it('the small version (KEUZE-14DEC 5) is open at every hour: a weekday morning plays too', async () => {
    const api = open(bagOf(1, 1), WED_MORNING, true);
    const v = await api.getCarnival(0);
    expect(v.gate).toMatchObject({ open: true, sign: 'Open' });
    expect((await api.startCarnivalGame('darts')).ok).toBe(true);
    expect((await api.drawCarnivalPrize()).ok).toBe(true);
  });
});

describe('GameAPI carnival tickets from the commission board and the errand (L14b)', () => {
  // The board open (renown rank 1) and a bag that holds whatever the board or the gate's asker wants.
  const ready = (): GameState => {
    const base = { ...createNewPlayer(undefined, 0), playerCreated: true };
    const s = { ...base, player: { ...base.player, level: 8 }, tavern: { ...base.tavern, renown: 150 } };
    const stock: Record<string, number> = { wood: 20, cloth: 20, turnip: 20, potato: 20, carrot: 20 };
    for (const p of commissionPool(8)) stock[p.id] = 20;
    for (const e of ERRANDS) for (const id of Object.keys(e.ask)) stock[id] = 20; // whoever is today's asker
    return applyChange(s, { reason: 'debug', materials: stock }, 0)!;
  };
  const tickets = async (api: LocalGameAPI): Promise<number> => ((await api.getPlayer()).materials as Record<string, number>).carnival_ticket ?? 0;

  it('flag off: a hand-in and an errand give no ticket and name none', async () => {
    const api = open(ready(), SAT_NOON, false);
    await api.getCommissionBoard(0);
    const all = await api.handInAllCommissions(0);
    expect(all.slots.length).toBeGreaterThan(0);
    expect(all.tickets).toBeUndefined();
    const e = (await api.getErrand())!;
    const r = (await api.handInErrand(e.id))!;
    expect(r.tickets).toBeUndefined();
    expect(await tickets(api)).toBe(0);
  });

  it('flag on: each hand-in and each errand adds its ticket, and the answer names it', async () => {
    const api = open(ready(), SAT_NOON, true);
    const board = await api.getCommissionBoard(0);
    const slot = board.cards.find((c) => c.refusal === null)!.slot;
    const one = await api.handInCommission(slot, 0);
    if ('refused' in one) throw new Error(one.refused);
    expect(one.tickets).toBe(1);
    expect(await tickets(api)).toBe(1);
    const e = (await api.getErrand())!;
    expect((await api.handInErrand(e.id))!.tickets).toBe(1);
    expect(await tickets(api)).toBe(2);
    expect(await api.handInErrand(e.id)).toBeNull();
    expect(await tickets(api)).toBe(2);
  });
});
