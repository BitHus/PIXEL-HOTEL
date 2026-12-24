import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FURNITURE_TYPES, MATERIAL_TYPES, SAVE_VERSION, applyChange, arrangeState, createNewPlayer, deviceSecretFromBytes, toSaveText } from '@pixel-hotel/shared';
import { openDb, type Db } from './db.ts';
import { createGuest } from './guests.ts';
import { getSave, getSaveMeta, putSave } from './saves.ts';

const NOW = 1_800_000_000_000;
const textAt = (at: number, version = SAVE_VERSION, gold = 100): string => {
  const s = createNewPlayer(undefined, 0);
  s.player.wallet.gold = gold;
  const file = JSON.parse(toSaveText(s, at)) as { version: number };
  file.version = version;
  return JSON.stringify(file);
};

describe('OLD CLIENT GUARD: a lower save version never replaces a newer one', () => {
  let db: Db;
  let id: number;
  beforeEach(() => {
    db = openDb(':memory:');
    const r = createGuest(db, { device: deviceSecretFromBytes(Array.from({ length: 32 }, (_, i) => (i * 7) & 255)) as string, age13: undefined }, { needAge: false, max: 100 }, NOW);
    if (!r.ok) throw new Error(r.error);
    id = r.accountId;
  });
  afterEach(() => db.close());

  it('an older build (version - 1) with a LATER time is refused as newer_on_server; the newer save stays', () => {
    expect(putSave(db, id, textAt(NOW - 5000, SAVE_VERSION, 300), NOW, 2).ok).toBe(true);
    const old = putSave(db, id, textAt(NOW - 1000, SAVE_VERSION - 1, 5), NOW, 2);
    expect(old).toMatchObject({ ok: false, error: 'newer_on_server', current: { version: SAVE_VERSION, savedAt: NOW - 5000 } });
    expect(getSaveMeta(db, id)).toEqual({ revision: 1, version: SAVE_VERSION, savedAt: NOW - 5000 });
    expect(JSON.parse(getSave(db, id)!.text).state.player.wallet.gold).toBe(300);
  });

  it('a bag with every kind in the game is stored and comes back whole (owner 24 Dec: the bag has no limit)', () => {
    const full = arrangeState(applyChange(createNewPlayer(undefined, 0), { reason: 'debug', materials: Object.fromEntries(MATERIAL_TYPES.map((m) => [m.id, 3])), addFurniture: FURNITURE_TYPES.map((f) => f.id) }, 1)!);
    const text = toSaveText(full, NOW - 1000);
    expect(text.length).toBeLessThan(500_000); // half of PB_SAVE_MAX_BYTES
    expect(putSave(db, id, text, NOW, 2).ok).toBe(true);
    const back = JSON.parse(getSave(db, id)!.text).state;
    expect(back.player.materials).toEqual(full.player.materials);
    expect(back.items).toHaveLength(full.items.length);
    expect(back.bag).toEqual(full.bag);
  });

  it('an older version is still taken when the stored one is not newer (first upload, same or lower version)', () => {
    expect(putSave(db, id, textAt(NOW - 5000, SAVE_VERSION - 1), NOW, 2).ok).toBe(true);
    expect(putSave(db, id, textAt(NOW - 4000, SAVE_VERSION - 1), NOW, 2).ok).toBe(true);
    expect(putSave(db, id, textAt(NOW - 3000, SAVE_VERSION), NOW, 2).ok).toBe(true);
    expect(getSaveMeta(db, id)?.version).toBe(SAVE_VERSION);
  });
});
