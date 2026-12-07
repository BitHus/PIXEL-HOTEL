// FP1 SAVE 54 (owner 4 Dec): placed items may carry rot / wallSide / z. Old saves load unchanged; the new fields survive a save and a load.
import { describe, expect, it } from 'vitest';
import { SAVE_VERSION } from './config.ts';
import { MIGRATIONS, readSave, toSaveText } from './save.ts';
import { createNewPlayer } from './newPlayer.ts';
import { itemBlockers } from './furniture.ts';
import type { FurnitureItem } from './types.ts';

const fresh = createNewPlayer(undefined, 0);
const roomId = fresh.rooms.find((r) => r.kind === 'hotel')!.id;
const uid0 = Math.max(0, ...fresh.items.map((i) => i.uid)) + 1;
const it0 = (n: number, typeId: string, x: number, y: number, extra: Partial<FurnitureItem> = {}): FurnitureItem => ({ uid: uid0 + n, typeId, ownerId: fresh.player.id, roomId, x, y, facing: 'down', onItemUid: null, ...extra });

describe('SAVE 54 migration (53 -> 54, free placement)', () => {
  it('SAVE_VERSION is 54 or later and MIGRATIONS[53] exists', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(54);
    expect(typeof MIGRATIONS[53]).toBe('function');
  });

  it('a version 53 save loads with every piece exactly where it stood: lamps on cells, wall pieces on the back wall, decor on a table', () => {
    const table = it0(1, 'table', 224, 192);
    const old: FurnitureItem[] = [table, it0(2, 'lamp', 112, 128), it0(3, 'kings_banner', 484, 0), it0(4, 'candle_stand', 208, 192, { onItemUid: table.uid })];
    const state = { ...fresh, items: [...fresh.items, ...old] };
    const r = readSave(JSON.stringify({ version: 53, savedAt: 1, state }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migrated).toBe(true);
    expect(r.version).toBe(53);
    for (const o of old) {
      const now = r.state.items.find((i) => i.uid === o.uid)!;
      expect(now).toEqual(o);
      expect('rot' in now || 'wallSide' in now || 'z' in now).toBe(false);
    }
    // The old lamp on its cell no longer blocks walking (small decor never does); the table still does.
    expect(itemBlockers(r.state.items, roomId)).toHaveLength(1);
  });

  it('rot, wallSide and z survive saving and loading', () => {
    const items = [...fresh.items, it0(1, 'candle_stand', 101, 205, { rot: 45 }), it0(2, 'kings_banner', 576, 200, { wallSide: 'right', z: 4 })];
    const r = readSave(toSaveText({ ...fresh, items }, 5));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migrated).toBe(false);
    expect(r.state.items.find((i) => i.uid === uid0 + 1)).toMatchObject({ rot: 45, x: 101, y: 205 });
    expect(r.state.items.find((i) => i.uid === uid0 + 2)).toMatchObject({ wallSide: 'right', z: 4, x: 576, y: 200 });
  });
});
