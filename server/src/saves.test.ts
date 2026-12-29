import { randomBytes } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FURNITURE_TYPES, MATERIAL_TYPES, LEVEL_TOTAL_XP, SAVE_VERSION, applyChange, arrangeState, claimLevelGifts, createNewPlayer, deviceSecretFromBytes, readSave, toSaveText } from '@pixel-hotel/shared';
import { openDb, type Db } from './db.ts';
import { createGuest } from './guests.ts';
import { BACKUP_BYTES_MAX, backupsOverWeight, backupsToDrop, getSave, getSaveMeta, listBackups, putSave as store, saveStateError } from './saves.ts';

// Sequential fixture writes have the last acknowledged revision.
const putSave = (db: Db, id: number, text: string, now: number, keep: number, spread = true) =>
  store(db, id, text, now, keep, spread, getSaveMeta(db, id)?.proof);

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

  it('a rollback binary cannot replace an existing save on the migrated database', () => {
    const first = textAt(NOW - 1);
    expect(store(db, id, first, NOW, 2).ok).toBe(true);
    const before = getSaveMeta(db, id)!;
    const insert = 'INSERT INTO saves (account_id, revision, version, saved_at, blob) VALUES (?, 2, 1, 0, ?)';
    const legacy = insert + ' ON CONFLICT(account_id) DO UPDATE SET revision = excluded.revision, version = excluded.version, saved_at = excluded.saved_at, blob = excluded.blob';
    for (const sql of [legacy, insert.replace('INSERT', 'INSERT OR REPLACE')]) {
      expect(() => db.prepare(sql).run(id, Buffer.from('old'))).toThrow('save revision required');
    }
    expect(() => db.prepare('UPDATE saves SET saved_at = 0 WHERE account_id = ?').run(id)).toThrow('save revision required');
    expect(getSave(db, id)).toEqual({ text: first, meta: before });
    expect(store(db, id, textAt(NOW), NOW, 2, true, before.proof).ok).toBe(true);
  });

  it('a restored database can repeat both the revision number and time without reusing the proof', () => {
    expect(store(db, id, textAt(1), NOW, 2).ok).toBe(true);
    const base = getSaveMeta(db, id)!;
    db.exec('SAVEPOINT restore');
    expect(store(db, id, textAt(2), NOW, 2, true, base.proof).ok).toBe(true);
    const lost = getSaveMeta(db, id)!;
    db.exec('ROLLBACK TO restore; RELEASE restore');
    const other = textAt(2, SAVE_VERSION, 200);
    expect(store(db, id, other, NOW, 2, true, base.proof).ok).toBe(true);
    expect(getSaveMeta(db, id)).toMatchObject({ revision: lost.revision, savedAt: lost.savedAt });
    expect(getSaveMeta(db, id)?.proof).not.toBe(lost.proof);
    expect(store(db, id, textAt(3), NOW, 2, true, lost.proof)).toMatchObject({ ok: false, error: 'newer_on_server' });
    expect(getSave(db, id)?.text).toBe(other);
  });

  it('distinguishes excessive counts from damage for cloud uploads', () => {
    for (const [version, limit] of [[76, 3000], [77, 10000]] as const) {
      const file = (n: number) => JSON.stringify({ version, state: { items: Array(n).fill({}) } });
      expect(saveStateError(file(limit + 1))).toBe('too_large');
      expect(saveStateError(file(limit))).toBe('bad_state');
    }
    expect(saveStateError(JSON.stringify({ state: { rooms: [{ w: 1_000_000, h: 1 }] } }))).toBe('bad_state');
  });

  it('charges heavy reads for CPU work, excluding time stalled on the host', () => {
    const clock = vi.spyOn(performance, 'now');
    const cpu = vi.spyOn(process, 'cpuUsage');
    try {
      for (const user of [20_000, 260_000]) {
        const text = textAt(NOW - 300_000 + user);
        clock.mockReturnValueOnce(0).mockReturnValueOnce(500);
        cpu.mockReturnValueOnce({ user: 0, system: 0 }).mockReturnValueOnce({ user, system: 0 });
        const result = putSave(db, id, text, NOW, 2);
        expect(result.ok).toBe(true);
        expect(result.ok && !!result.heavy).toBe(user > 250_000);
      }
    } finally {
      cpu.mockRestore();
      clock.mockRestore();
    }
  });

  it('an older build (version - 1) with a LATER time is refused as newer_on_server; the newer save stays', () => {
    expect(putSave(db, id, textAt(NOW - 5000, SAVE_VERSION, 300), NOW, 2).ok).toBe(true);
    const old = putSave(db, id, textAt(NOW - 1000, SAVE_VERSION - 1, 5), NOW, 2);
    expect(old).toMatchObject({ ok: false, error: 'newer_on_server', current: { version: SAVE_VERSION, savedAt: NOW - 5000 } });
    expect(getSaveMeta(db, id)).toEqual({ proof: expect.any(String), revision: 1, version: SAVE_VERSION, savedAt: NOW - 5000 });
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

  it('SAVE 79 to 85: a full level 100 save on the server loads whole, comes back with the hearth and the Hearthkeeper set, and 79 to 84 never replaces it', () => {
    const base = createNewPlayer(undefined, 0);
    const grown = { ...base, player: { ...base.player, level: 100, xp: LEVEL_TOTAL_XP[99]!, dog: { name: 'Bramble', day: 2, digs: 1, at: 5 } } };
    const old = arrangeState(applyChange(grown, { reason: 'debug', materials: Object.fromEntries(MATERIAL_TYPES.map((m) => [m.id, 3])), addFurniture: FURNITURE_TYPES.map((f) => f.id).filter((f) => f !== 'great_hearth') }, 1)!);
    const at = (version: number, savedAt: number): string => JSON.stringify({ ...(JSON.parse(toSaveText(old, savedAt)) as object), version });
    expect(putSave(db, id, at(79, NOW - 5000), NOW, 2).ok).toBe(true);
    const read = readSave(getSave(db, id)!.text);
    expect(read).toMatchObject({ ok: true, migrated: true, dropped: 0 });
    if (!read.ok) return;
    expect(read.state).toEqual(old);
    const got = claimLevelGifts(read.state, 2)!;
    expect(putSave(db, id, toSaveText(got, NOW - 4000), NOW, 2).ok).toBe(true);
    for (const v of [79, 80, 81, 82, 83, 84]) expect(putSave(db, id, at(v, NOW - 1000), NOW, 2)).toMatchObject({ ok: false, error: 'newer_on_server' });
    const back = readSave(getSave(db, id)!.text);
    expect(back).toMatchObject({ ok: true, migrated: false, dropped: 0 });
    expect(back.ok && back.state).toEqual(got);
    expect(got.items.filter((i) => i.typeId === 'great_hearth')).toHaveLength(1);
    for (const c of ['boots', 'shirt', 'hat', 'mantle']) expect(got.player.wardrobe[`hearthkeeper_${c}`], c).toBe(1);
  });

  it('an older version is still taken when the stored one is not newer (first upload, same or lower version)', () => {
    expect(putSave(db, id, textAt(NOW - 5000, SAVE_VERSION - 1), NOW, 2).ok).toBe(true);
    expect(putSave(db, id, textAt(NOW - 4000, SAVE_VERSION - 1), NOW, 2).ok).toBe(true);
    expect(putSave(db, id, textAt(NOW - 3000, SAVE_VERSION), NOW, 2).ok).toBe(true);
    expect(getSaveMeta(db, id)?.version).toBe(SAVE_VERSION);
  });
});

describe('27 DEC: the backups are spread over time (ten uploads in a row used to push out every older one)', () => {
  const HOUR = 3_600_000;
  const DAY = 24 * HOUR;
  let db: Db;
  let id: number;
  beforeEach(() => {
    db = openDb(':memory:');
    const r = createGuest(db, { device: deviceSecretFromBytes(Array.from({ length: 32 }, (_, i) => (i * 7) & 255)) as string, age13: undefined }, { needAge: false, max: 100 }, NOW);
    if (!r.ok) throw new Error(r.error);
    id = r.accountId;
  });
  afterEach(() => db.close());
  const ages = (now: number): number[] => listBackups(db, id).map((b) => now - b.savedAt);

  // REVIEW 647: not only that a backup exists, but that the right game comes out of it.
  const goldOf = (text: string): number => (JSON.parse(text) as { state: { player: { wallet: { gold: number } } } }).state.player.wallet.gold;
  const rows = () => db.prepare('SELECT revision, version, saved_at, blob FROM save_backups WHERE account_id = ? ORDER BY revision').all(id) as { revision: number; saved_at: number; blob: Buffer }[];
  it('each backup decompresses to its original save', () => {
    const sent = Array.from({ length: 6 }, (_, i) => textAt(NOW + i * 5000, SAVE_VERSION, 100 + i));
    sent.forEach((text, i) => expect(putSave(db, id, text, NOW + i * 5000, 10).ok).toBe(true));
    expect(rows().map((r) => gunzipSync(r.blob).toString('utf8'))).toEqual(sent.slice(0, -1));
    expect(rows().map((r) => r.saved_at)).toEqual(sent.slice(0, -1).map((_, i) => NOW + i * 5000));
    expect(goldOf(getSave(db, id)!.text)).toBe(105);
  });
  it('failed save replacement preserves current save and all backups', () => {
    for (let i = 0; i < 4; i++) expect(putSave(db, id, textAt(NOW + i * 5000, SAVE_VERSION, 100 + i), NOW + i * 5000, 2, false).ok).toBe(true);
    const before = { rows: rows(), meta: getSaveMeta(db, id), text: getSave(db, id)!.text };
    expect(before.rows).toHaveLength(2); // the next one pushes a backup out, so a half write would show
    db.exec("CREATE TRIGGER broken BEFORE UPDATE ON saves BEGIN SELECT RAISE(ABORT, 'disk'); END");
    const next = textAt(NOW + 60_000, SAVE_VERSION, 900);
    expect(() => putSave(db, id, next, NOW + 60_000, 2, false)).toThrow('disk');
    expect({ rows: rows(), meta: getSaveMeta(db, id), text: getSave(db, id)!.text }).toEqual(before);
    db.exec('DROP TRIGGER broken');
    expect(putSave(db, id, next, NOW + 60_000, 2, false).ok).toBe(true);
    expect(goldOf(getSave(db, id)!.text)).toBe(900);
  });

  it('a busy minute keeps the last hour, yesterday and last week', () => {
    const now = NOW + 40 * DAY + HOUR / 2;
    for (const back of [30 * DAY, 9 * DAY, DAY, 2 * HOUR]) expect(putSave(db, id, textAt(now - back), now - back, 10).ok).toBe(true);
    for (let i = 0; i < 30; i++) expect(putSave(db, id, textAt(now + i * 5000), now + i * 5000, 10).ok).toBe(true);
    expect(ages(now).slice(-4)).toEqual([2 * HOUR, DAY, 9 * DAY, 30 * DAY]);
    expect(listBackups(db, id)).toHaveLength(14); // the 10 newest and those 4
  });
  it('rows of the old rule stay, and coming back after a year drops nothing', () => {
    for (let i = 0; i < 11; i++) putSave(db, id, textAt(NOW + i * 5000), NOW + i * 5000, 10);
    const before = listBackups(db, id).map((b) => b.revision);
    const later = NOW + 365 * DAY;
    for (let i = 0; i < 12; i++) putSave(db, id, textAt(later + i * 5000), later + i * 5000, 10);
    expect(listBackups(db, id).map((b) => b.revision)).toContain(11);
    expect(before).toHaveLength(10);
  });
  it('the rule: always the newest ones, at most 24 hours, 14 days and 8 weeks more', () => {
    let rows: { revision: number; savedAt: number }[] = [];
    for (let k = 1; k <= 6000; k++) {
      rows = [{ revision: k, savedAt: NOW + k * 20 * 60_000 }, ...rows];
      const gone = new Set(backupsToDrop(rows, 10));
      rows = rows.filter((r) => !gone.has(r.revision));
    }
    const now = rows[0]!.savedAt;
    expect(rows.slice(0, 10).map((r) => r.revision)).toEqual(Array.from({ length: 10 }, (_, i) => 6000 - i));
    expect(rows.length).toBeLessThanOrEqual(10 + 24 + 14 + 8);
    for (const age of [3 * HOUR, 20 * HOUR]) expect(rows.some((r) => Math.abs(now - r.savedAt - age) <= HOUR)).toBe(true);
    for (const days of [2, 7, 12]) expect(rows.some((r) => Math.abs(now - r.savedAt - days * DAY) <= DAY)).toBe(true);
    for (const weeks of [3, 6]) expect(rows.some((r) => Math.abs(now - r.savedAt - weeks * 7 * DAY) <= 7 * DAY)).toBe(true);
  });
  it('D4: heavy backups stay under 10 MB together: the newest 3 and the older days before the last minutes', () => {
    const rows = Array.from({ length: 14 }, (_, i) => ({ revision: 14 - i, bytes: 10 }));
    expect(backupsOverWeight(rows, 10, 140)).toEqual([]);
    expect(backupsOverWeight(rows, 10, 90)).toEqual([9, 8, 7, 6, 5]); // 14 13 12, then 4 3 2 1, then 11 10
    expect(backupsOverWeight(rows, 10, 5)).toEqual([4, 3, 2, 1, 11, 10, 9, 8, 7, 6, 5]);
    expect(backupsOverWeight(rows.slice(0, 3), 2, 5)).toEqual([]);
    // For real: noise of 900 kB that cannot be zipped, an upload every hour (the times a client may make up).
    const start = NOW + 100 * DAY;
    for (let i = 0; i < 24; i++) {
      const file = { ...(JSON.parse(textAt(start + i * HOUR)) as object), noise: randomBytes(675_000).toString('base64') };
      expect(putSave(db, id, JSON.stringify(file), start + i * HOUR, 10).ok).toBe(true);
    }
    const bytes = (db.prepare('SELECT SUM(LENGTH(blob)) AS n FROM save_backups WHERE account_id = ?').get(id) as { n: number }).n;
    expect(bytes).toBeLessThanOrEqual(BACKUP_BYTES_MAX);
    expect(bytes).toBeGreaterThan(BACKUP_BYTES_MAX / 2);
    expect(listBackups(db, id).slice(0, 3).map((b) => b.savedAt)).toEqual([22, 21, 20].map((h) => start + h * HOUR));
  });
});
