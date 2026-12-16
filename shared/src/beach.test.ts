import { describe, expect, it } from 'vitest';
import { BEACH_OFFERS, BEACH_TIDE_MS, beachAction, beachTide, stormBottleProgress, weeklyBeachOffer } from './beach.ts';
import { weekStartMs } from './cravings.ts';
import { carnivalPool } from './carnivalPrizes.ts';
import { getClothing, hatCatalogPrice, lookAllowed } from './clothing.ts';
import { useItem } from './itemUse.ts';
import { ownedClothing } from './wardrobe.ts';
import { gainsSince } from './gains.ts';
import { applyChange } from './ledger.ts';
import { arrangeState, createNewPlayer } from './newPlayer.ts';
import { readSave, toSaveText } from './save.ts';
import { ledgerMaterials } from './testState.ts';
import { MATERIAL_TYPES } from './materials.ts';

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
    const ready = result === 'beacon_bottle' ? beachAction(beachAction(s, 'beach:storm:shore', 0)!, 'beach:storm:lighthouse', 1)! : s;
    const paid = applyChange(ready, { reason: 'debug', materials: cost }, 1)!;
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

  it('keeps the storm trail across tides, charges only at Nella and rejects repeat claims after reload', () => {
    const shore = 'beach:storm:shore';
    const light = 'beach:storm:lighthouse';
    const swap = 'beach:swap:beacon_bottle';
    const initial = applyChange(start(), { reason: 'debug', materials: { shell: 2, driftwood: 2 } }, 0)!;
    const reload = (s: typeof initial, at: number) => {
      const read = readSave(toSaveText(arrangeState(s), at));
      if (!read.ok) throw new Error(read.problem);
      return read.state;
    };
    expect(stormBottleProgress(initial.player.seen)).toBe('shore');
    for (const action of [light, swap, 'beach:storm:done', 'beach:storm:nella']) expect(beachAction(initial, action, 0)).toBeNull();
    const found = reload(beachAction(initial, shore, 1)!, BEACH_TIDE_MS);
    expect(stormBottleProgress(found.player.seen)).toBe('lighthouse');
    expect(beachAction(found, shore, BEACH_TIDE_MS)).toBeNull();
    expect(beachAction(found, swap, BEACH_TIDE_MS)).toBeNull();
    const ready = reload(beachAction(found, light, BEACH_TIDE_MS)!, 2 * BEACH_TIDE_MS);
    expect(stormBottleProgress(ready.player.seen)).toBe('nella');
    expect(ready.player.materials).toEqual(initial.player.materials);
    expect(beachAction(ready, light, 2 * BEACH_TIDE_MS)).toBeNull();
    const traded = beachAction(ready, swap, 2 * BEACH_TIDE_MS)!;
    expect(traded.ledger.at(-1)).toMatchObject({ reason: 'craft', materials: { shell: -1, driftwood: -1 } });
    const after = reload(traded, 3 * BEACH_TIDE_MS);
    expect(stormBottleProgress(after.player.seen)).toBe('done');
    expect(after.player.materials).toMatchObject({ shell: 1, driftwood: 1 });
    expect(after.player.wallet).toEqual(initial.player.wallet);
    for (const action of [shore, light, swap]) expect(beachAction(after, action, 3 * BEACH_TIDE_MS)).toBeNull();
    expect(after.items.filter(i => i.typeId === 'beacon_bottle')).toHaveLength(1);
  });

  it('keeps a partial payment and the dry marker until both materials are available', () => {
    const found = beachAction(start(), 'beach:storm:shore', 0)!;
    const ready = beachAction(found, 'beach:storm:lighthouse', 0)!;
    const tide = beachTide(ready.player.seen, 0);
    const shell = beachAction(ready, 'beach:take:0:' + tide.items.indexOf('shell'), 1)!;
    const swap = 'beach:swap:beacon_bottle';
    expect(beachAction(shell, swap, 2)).toBeNull();
    expect(shell.player.materials.shell).toBe(1);
    expect(stormBottleProgress(shell.player.seen)).toBe('nella');
    const both = beachAction(shell, 'beach:take:0:' + tide.items.indexOf('driftwood'), 3)!;
    const won = beachAction(both, swap, 4)!;
    expect(won.player.materials).toEqual(ready.player.materials);
    expect(gainsSince(both, won)).toMatchObject([{ itemId: 'beacon_bottle', count: 1 }]);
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

  it('requires the finished story and the displayed Monday request, without spending on a stale offer', () => {
    const monday = weekStartMs(2970);
    const initial = applyChange(start(), { reason: 'debug', materials: { shell: 3, driftwood: 5, cork_float: 6 } }, monday)!;
    const shore = beachAction(initial, 'beach:storm:shore', monday)!;
    const light = beachAction(shore, 'beach:storm:lighthouse', monday)!;
    const stool = 'beach:swap:weekly:2970:rope_stool';
    for (const stage of [initial, shore, light]) {
      expect(weeklyBeachOffer(stage.player.seen, monday)).toBeNull();
      expect(beachAction(stage, stool, monday)).toBeNull();
    }
    const done = beachAction(light, 'beach:swap:beacon_bottle', monday)!;
    const resetAt = weekStartMs(2971);
    expect(weeklyBeachOffer(done.player.seen, resetAt - 1)).toEqual({
      week: 2970, result: 'rope_stool', cost: { driftwood: 2, cork_float: 2 }, action: stool, resetAt, claimed: false,
    });
    const lamp = 'beach:swap:weekly:2971:buoy_lamp';
    expect(beachAction(done, lamp, resetAt - 1)).toBeNull();
    expect(beachAction(done, stool, resetAt)).toBeNull();
    expect(beachAction(done, 'beach:swap:weekly:2971:rope_stool', resetAt)).toBeNull();
    expect(beachAction(done, 'beach:swap:buoy_lamp', resetAt)).toBeNull();
    expect(done.player.materials).toMatchObject({ shell: 2, driftwood: 4, cork_float: 6 });
    const traded = beachAction(done, stool, resetAt - 1)!;
    expect(traded.ledger.at(-1)).toMatchObject({ reason: 'craft', materials: { driftwood: -2, cork_float: -2 } });
    expect(gainsSince(done, traded)).toMatchObject([{ itemId: 'rope_stool', count: 1 }]);
    expect(beachAction(traded, stool, resetAt - 1)).toBeNull();
    expect(weeklyBeachOffer(traded.player.seen, resetAt)).toEqual({
      week: 2971, result: 'buoy_lamp', cost: { shell: 1, cork_float: 1 }, action: lamp, resetAt: weekStartMs(2972), claimed: false,
    });
    const lit = beachAction(traded, lamp, resetAt)!;
    expect(lit.ledger.at(-1)).toMatchObject({ reason: 'craft', materials: { shell: -1, cork_float: -1 } });
    expect(gainsSince(traded, lit)).toMatchObject([{ itemId: 'buoy_lamp', count: 1 }]);
    expect(lit.player.wallet).toEqual(initial.player.wallet);
    const save = readSave(toSaveText(arrangeState(lit), resetAt));
    if (!save.ok) throw new Error(save.problem);
    expect(weeklyBeachOffer(save.state.player.seen, resetAt)?.claimed).toBe(true);
    expect(beachAction(save.state, lamp, resetAt)).toBeNull();
    expect(beachAction(save.state, stool, monday)).toBeNull();
    expect(weeklyBeachOffer(save.state.player.seen, weekStartMs(2974))).toMatchObject({ result: 'rope_stool', claimed: false });
    expect(beachAction(save.state, stool, weekStartMs(2974))).toBeNull();
  });

  it('leaves a failed weekly swap available until the missing tide find is collected', () => {
    const now = weekStartMs(2971);
    const paid = applyChange(start(), { reason: 'debug', materials: { driftwood: 1, shell: 2 } }, now)!;
    const shore = beachAction(paid, 'beach:storm:shore', now)!;
    const light = beachAction(shore, 'beach:storm:lighthouse', now)!;
    const done = beachAction(light, 'beach:swap:beacon_bottle', now)!;
    const { action } = weeklyBeachOffer(done.player.seen, now)!;
    expect(beachAction(done, action, now)).toBeNull();
    expect(done.player.materials.shell).toBe(1);
    expect(weeklyBeachOffer(done.player.seen, now)?.claimed).toBe(false);
    const tide = beachTide(done.player.seen, now);
    const ready = beachAction(done, 'beach:take:' + tide.id + ':' + tide.items.indexOf('cork_float'), now)!;
    const won = beachAction(ready, action, now)!;
    expect(won.items.at(-1)?.typeId).toBe('buoy_lamp');
    expect(weeklyBeachOffer(won.player.seen, now)?.claimed).toBe(true);
  });

  it('makes a placeable pier kit from one tide without spending twice or creating a wallet reward', () => {
    const before = start();
    let state = before;
    const tide = beachTide(before.player.seen, 0);
    for (const slot of tide.slots) state = beachAction(state, 'beach:take:0:' + slot, 1)!;
    const swap = 'beach:swap:pier_kit';
    expect(beachAction(state, swap + ':99', 2)).toBeNull();
    const next = beachAction(state, swap, 2)!;
    expect(gainsSince(state, next)).toMatchObject([{ itemId: 'dock_planks', count: 3 }, { itemId: 'rope_post', count: 2 }]);
    expect(next.ledger.at(-1)?.materials).toEqual({ driftwood: -1, cork_float: -1, dock_planks: 3, rope_post: 2 });
    expect(next.player.materials).toEqual(ledgerMaterials(next));
    expect(next.player.wallet).toEqual(before.player.wallet);
    expect(next.hotbar).toEqual(before.hotbar);
    expect(stormBottleProgress(next.player.seen)).toBe('shore');
    expect(beachAction(next, swap, 3)).toBeNull();
  });

  it('rejects a kit that needs two new slots and allows it when both costs free a slot', () => {
    const state = start();
    for (const { id } of MATERIAL_TYPES) {
      if (id !== 'dock_planks' && id !== 'rope_post') state.player.materials[id] = 2;
    }
    const swap = 'beach:swap:pier_kit';
    expect(beachAction(state, swap, 0)).toBeNull();
    expect(state.player.materials.driftwood).toBe(2);
    state.player.materials.driftwood = 1;
    expect(beachAction(state, swap, 0)).toBeNull();
    state.player.materials.cork_float = 1;
    expect(beachAction(state, swap, 0)?.player.materials).toMatchObject({ dock_planks: 3, rope_post: 2 });
  });

  it('rejects invalid slots, invented offers and client-specified rewards', () => {
    const s = start();
    for (const id of ['beach:take:0:-1', 'beach:take:0:4', 'beach:take:0:1:pearl', 'beach:swap:throne', 'boot_planter']) {
      expect(beachAction(s, id, 0)).toBeNull();
    }
  });
});
