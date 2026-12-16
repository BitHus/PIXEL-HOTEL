import { describe, expect, it } from 'vitest';
import { BEACH_OFFERS, BEACH_TIDE_MS, beachAction, beachTide } from './beach.ts';
import { carnivalPool } from './carnivalPrizes.ts';
import { getClothing, hatCatalogPrice, lookAllowed } from './clothing.ts';
import { useItem } from './itemUse.ts';
import { ownedClothing } from './wardrobe.ts';
import { gainsSince } from './gains.ts';
import { applyChange } from './ledger.ts';
import { arrangeState, createNewPlayer } from './newPlayer.ts';
import { readSave, toSaveText } from './save.ts';
import { ledgerMaterials } from './testState.ts';

const start = () => createNewPlayer(undefined, 0);

describe('beach finds', () => {
  it('keeps individual spots claimed across reloads, rejects stale taps and skips missed tides', () => {
    const before = start();
    const at = BEACH_TIDE_MS - 1;
    const tide = beachTide(before.player.seen, at);
    expect(tide).toEqual(beachTide(before.player.seen, 0));
    expect(tide).toMatchObject({ id: 0, slots: [0, 1, 2, 3], nextAt: BEACH_TIDE_MS });
    const taken = beachAction(before, 'beach:take:0:1', at)!;
    expect(gainsSince(before, taken)).toMatchObject([{ itemId: tide.items[1], count: 1 }]);
    const save = readSave(toSaveText(arrangeState(taken), at));
    if (!save.ok) throw new Error(save.problem);
    const after = save.state;
    expect(beachTide(after.player.seen, at)).toEqual({ ...tide, slots: [0, 2, 3] });
    expect(beachAction(after, 'beach:take:0:1', at)).toBeNull();
    expect(beachAction(after, 'beach:take:0:2', tide.nextAt)).toBeNull();
    expect(beachTide(after.player.seen, tide.nextAt).slots).toEqual(tide.slots);
    expect(beachTide(after.player.seen, 50 * BEACH_TIDE_MS).slots).toEqual(tide.slots);
  });

  it('always supplies a first-tide trade and never adds money or uses a hotbar slot', () => {
    const before = start();
    let s = before;
    for (const at of [0, BEACH_TIDE_MS]) {
      const tide = beachTide(s.player.seen, at);
      expect([...tide.items].sort()).toEqual(['cork_float', 'driftwood', 'old_boot', 'shell']);
      for (const slot of tide.slots) s = arrangeState(beachAction(s, `beach:take:${tide.id}:${slot}`, at)!);
      expect(beachTide(s.player.seen, at)).toMatchObject({ active: false, slots: [] });
      expect(Object.keys(s.player.seen).filter(k => k.startsWith('beach:'))).toHaveLength(4);
      s = arrangeState(beachAction(s, 'beach:swap:boot_planter', at)!);
      expect(s.player.wallet).toEqual(before.player.wallet);
      expect(s.hotbar).toEqual(before.hotbar);
      expect(s.player.materials).toEqual(ledgerMaterials(s));
      expect(s.player.biggest).toEqual(before.player.biggest);
    }
    expect(beachAction(s, 'beach:take:0:1', 0)).toBeNull();
  });

  it.each(BEACH_OFFERS)('swaps exactly the listed materials for one $result in the bag', ({ kind, result, cost }) => {
    const s = start();
    const action = `beach:swap:${result}`;
    expect(beachAction(s, action, 0)).toBeNull();
    const paid = applyChange(s, { reason: 'debug', materials: cost }, 1)!;
    const next = beachAction(paid, action, 2)!;
    expect(next.player.materials).toEqual(s.player.materials);
    expect(next.player.wallet).toEqual(s.player.wallet);
    if (kind === 'clothing') {
      expect(next.player.wardrobe[result]).toBe(1);
      expect(next.items).toEqual(paid.items);
    } else {
      expect(next.items.slice(paid.items.length)).toMatchObject([{ typeId: result, roomId: null }]);
    }
    expect(gainsSince(paid, next)).toMatchObject([{ itemId: result, count: 1 }]);
    expect(beachAction(next, action, 3)).toBeNull();
  });

  it('makes a wearable cap in two tides and rejects a repeat even after saving with enough for two', () => {
    const id = 'sailor_cap';
    const action = 'beach:swap:sailor_cap';
    expect(getClothing(id)).toMatchObject({ slot: 'hat', source: 'beach', pack: false, hides: 'front' });
    expect(getClothing(id)?.tailor).not.toBe(true);
    expect(hatCatalogPrice(id)).toBeNull();
    expect(carnivalPool('clothing', 'common')).not.toContain(id);
    let s = start();
    const look = { ...s.look, hat: id };
    expect(lookAllowed(look, ownedClothing(s.player))).toBe(false);
    for (let tide = 0; tide < 2; tide++) {
      const now = tide * BEACH_TIDE_MS;
      for (const slot of beachTide(s.player.seen, now).slots) {
        s = arrangeState(beachAction(s, 'beach:take:' + tide + ':' + slot, now)!);
      }
      if (tide === 0) expect(beachAction(s, action, now)).toBeNull();
    }
    const won = beachAction(s, action, BEACH_TIDE_MS)!;
    expect(won.ledger.at(-1)).toMatchObject({ materials: { driftwood: -2, cork_float: -2 }, clothing: { sailor_cap: 1 } });
    expect(lookAllowed(look, ownedClothing(won.player))).toBe(true);
    const spare = applyChange({ ...won, look }, { reason: 'debug', materials: { driftwood: 2, cork_float: 2 } }, BEACH_TIDE_MS)!;
    const save = readSave(toSaveText(arrangeState(spare), BEACH_TIDE_MS));
    if (!save.ok) throw new Error(save.problem);
    expect(save.state.look.hat).toBe(id);
    expect(beachAction(save.state, action, BEACH_TIDE_MS + 1)).toBeNull();
    expect(save.state.player.wardrobe[id]).toBe(1);
    expect(save.state.player.materials).toMatchObject({ driftwood: 2, cork_float: 2 });
  });

  it('trades one driftwood and shell for a chime that plays after placement', () => {
    const s = applyChange(start(), { reason: 'debug', materials: { driftwood: 1, shell: 1 } }, 1)!;
    const won = beachAction(s, 'beach:swap:shell_chime', 2)!;
    const chime = won.items.at(-1)!;
    expect(chime.typeId).toBe('shell_chime');
    expect(won.ledger.at(-1)?.materials).toEqual({ driftwood: -1, shell: -1 });
    expect(useItem(won, chime.uid, 0, () => 0)).toBeNull();
    const placed = { ...won, items: won.items.map(i => i.uid === chime.uid ? { ...i, roomId: won.tavern.roomId } : i) };
    expect(useItem(placed, chime.uid, 0, () => 0)?.result).toMatchObject({ kind: 'music', tune: 'shell_chime' });
  });

  it('rejects invalid slots, invented offers and client-specified rewards', () => {
    const s = start();
    for (const id of ['beach:take:0:-1', 'beach:take:0:4', 'beach:take:0:1:pearl', 'beach:swap:throne', 'boot_planter']) {
      expect(beachAction(s, id, 0)).toBeNull();
    }
  });
});
