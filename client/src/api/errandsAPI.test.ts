// GP3-13 the errand at the square gate through the GameAPI.
import { describe, expect, it } from 'vitest';
import { applyChange, createNewPlayer, errandOffer, saveKey, toSaveText, type GameState, type MaterialId } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

const clock = (): number => 1000;
const base = (): GameState => ({ ...createNewPlayer(undefined, 0), playerCreated: true });

function open(state: GameState) {
  return LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(state, 0) }), clock, () => 0.5).api;
}

function withAsk(): GameState {
  const e = errandOffer(base().player.seen, clock())!;
  const mats: Partial<Record<MaterialId, number>> = {};
  for (const [m, n] of Object.entries(e.ask)) mats[m as MaterialId] = n ?? 0;
  return applyChange(base(), { reason: 'debug', materials: mats }, 0)!;
}

describe('GameAPI errand', () => {
  it("getErrand is read only and shows today's ask", async () => {
    const api = open(base());
    const before = JSON.stringify(api.snapshot());
    const v = (await api.getErrand())!;
    expect(v.id).toBe(errandOffer(base().player.seen, clock())!.id);
    expect(v.ask.length).toBeGreaterThan(0);
    expect(JSON.stringify(api.snapshot())).toBe(before);
  });

  it('is refused while the bag is short, and for another id', async () => {
    const api = open(base());
    const v = (await api.getErrand())!;
    if (!v.canHandIn) expect(await api.handInErrand(v.id)).toBeNull();
    const full = open(withAsk());
    expect(await full.handInErrand('nope')).toBeNull();
  });

  it('hands in once: the gift arrives and the next ask is another person', async () => {
    const api = open(withAsk());
    const v = (await api.getErrand())!;
    expect(v.canHandIn).toBe(true);
    const r = (await api.handInErrand(v.id))!;
    expect(r.thanks.length).toBeGreaterThan(0);
    expect(r.giftName.length).toBeGreaterThan(0);
    expect(await api.handInErrand(v.id)).toBeNull();
    const next = await api.getErrand();
    expect(next === null || next.id !== v.id).toBe(true);
  });
});
