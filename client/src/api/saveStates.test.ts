// SAVE STATES (1 Jan): every state a device can be in when the game opens, as one table, each played on over several starts.
// What has to hold (T = a save text, byte for byte):
//   primary save ok       -> it opens, whatever else lies there; it becomes the backup once the game started
//   primary damaged       -> T is copied before the key is written; the backup opens, else the newest old save that works, else a new game
//   primary missing       -> the newest version opens (an update of the game is this state), else the backup, else a new game
//   backup damaged        -> (does not read, or reads but cannot start) T is copied before the key is written, and never in the place of
//                            the primary's copy; when that copy fails the backup stays as it is, and playing still saves
//   backup of a newer game-> never touched
//   recovery slots full   -> the first two stay; only the last is used again
//   old save, saved BEFORE the one that opened -> its progress went along: may be cleaned up, the newest one stays
//   old save, saved AFTER it -> may be another game (played on in an old page): never opened unasked, never removed, also after
//                            a crash during the start, a restart and the next update
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createNewPlayer, SAVE_BACKUP_KEY, SAVE_VERSION, saveKey, toSaveText } from '@pixel-hotel/shared';
import { presentSaveKeys } from './epoch.ts';
import { LocalGameAPI } from './localGameAPI.ts';
import { damagedKeys } from './safeLoad.ts';
import { memoryStorage, type SaveStorage } from './saveStorage.ts';

beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {}));

const V = SAVE_VERSION;
const base = { ...createNewPlayer(undefined, 1), playerCreated: true };
/** A game that is told apart by its gems. */
const game = (gems: number, savedAt: number, version = V): string => {
  const file = JSON.parse(toSaveText({ ...base, player: { ...base.player, wallet: { ...base.player.wallet, gems } } }, savedAt));
  return JSON.stringify({ ...file, version });
};
/** Reads fine, but cannot start. */
const unstartable = (gems: number, savedAt: number): string => {
  const file = JSON.parse(game(gems, savedAt));
  file.state.tavern.roomId = 999;
  return JSON.stringify(file);
};
const gemsIn = (raw: string | null): number | null => (raw === null ? null : JSON.parse(raw).state.player.wallet.gems);

const PRIMARY = { ok: game(100, 1000), damaged: '{primary', unstartable: unstartable(101, 1000), missing: null };
const BACKUP = { ok: game(90, 900), damaged: '{backup', unstartable: unstartable(91, 900), newer: game(95, 950, V + 1), missing: null };
const SLOTS = { free: 0, 'two full': 2, full: 3 };
/** Old saves by how many versions back. Gems 10 x that number. */
const OLD: Record<string, Record<number, string>> = {
  none: {},
  'all before': { 1: game(10, 800, V - 1), 2: game(20, 700, V - 2), 3: game(30, 600, V - 3) },
  'the newest later': { 1: game(10, 2000, V - 1), 2: game(20, 700, V - 2) },
  'a lower one later': { 1: game(10, 800, V - 1), 2: game(20, 2000, V - 2), 3: game(30, 600, V - 3) },
  'two later': { 1: game(10, 3000, V - 1), 2: game(20, 2000, V - 2), 3: game(30, 600, V - 3) },
  'damaged, then later': { 1: '{old', 2: game(20, 2000, V - 2), 3: game(30, 600, V - 3) },
};

interface Row { primary: keyof typeof PRIMARY; backup: keyof typeof BACKUP; slots: keyof typeof SLOTS; old: string; crash: boolean }
const rows: Row[] = [];
for (const primary of Object.keys(PRIMARY) as Row['primary'][])
  for (const backup of Object.keys(BACKUP) as Row['backup'][])
    for (const slots of Object.keys(SLOTS) as Row['slots'][])
      for (const old of Object.keys(OLD)) for (const crash of [false, true]) rows.push({ primary, backup, slots, old, crash });

const device = (r: Row) => {
  const data: Record<string, string> = {};
  if (PRIMARY[r.primary] !== null) data[saveKey()] = PRIMARY[r.primary]!;
  if (BACKUP[r.backup] !== null) data[SAVE_BACKUP_KEY] = BACKUP[r.backup]!;
  damagedKeys().slice(0, SLOTS[r.slots]).forEach((k, i) => (data[k] = `copy ${i}`));
  for (const [back, text] of Object.entries(OLD[r.old]!)) data[saveKey(V - Number(back))] = text;
  return memoryStorage(data);
};
/** Which game must open: gems, or null for a new game. */
const expected = (r: Row): number | null => {
  const olds = Object.values(OLD[r.old]!).filter((t) => t.startsWith('{"')).map(gemsIn);
  if (r.primary === 'ok') return 100;
  // An update of the game: the newest old version is the primary, when it reads.
  if (r.primary === 'missing' && OLD[r.old]![1]?.startsWith('{"')) return 10;
  return r.backup === 'ok' ? 90 : olds[0] ?? null;
};
const savedAtOf = (gems: number | null): number => ({ 100: 1000, 90: 900, 10: 0, 20: 0 })[gems ?? -1] ?? -1;

describe('every state of the saves on a device', () => {
  it.each(rows)('primary $primary, backup $backup, slots $slots, old saves: $old, crash at the first start: $crash', (r) => {
    const st = device(r);
    const before = new Map(st.data);
    const held = (): string[] => Object.values(presentSaveKeys(st));
    const want = expected(r);
    const openedAt = want === 10 || want === 20 ? JSON.parse(OLD[r.old]![want / 10]!).savedAt : savedAtOf(want);
    let clock = 5000;
    for (let n = 0; n < 4; n++) {
      const { api } = LocalGameAPI.open(st, () => (clock += 1000), () => 0.5);
      if (want === null) expect(api.state.playerCreated).toBe(false);
      else expect(api.state.player.wallet.gems).toBe(want);
      if (n > 0 || !r.crash) api.confirmStarted();
      api.halt();

      // Nothing that could not be opened is lost.
      for (const k of [saveKey(), SAVE_BACKUP_KEY]) {
        const text = before.get(k);
        if (text !== undefined && (text.startsWith('{p') || text.startsWith('{b') || text.includes('"roomId":999'))) expect(held()).toContain(text);
      }
      if (r.backup === 'newer') expect(st.get(SAVE_BACKUP_KEY)).toBe(BACKUP.newer);
      // The first two copies always stay.
      for (const k of damagedKeys().slice(0, Math.min(2, SLOTS[r.slots]))) expect(st.get(k)).toBe(before.get(k));
      // An old save from after the game that opened, or a damaged one, stays where it is.
      for (const [back, text] of Object.entries(OLD[r.old]!)) {
        const at = text.startsWith('{"') ? (JSON.parse(text).savedAt as number) : Infinity;
        if (at > openedAt) expect(st.get(saveKey(V - Number(back)))).toBe(text);
      }
    }
    if (want !== null && r.backup !== 'newer') expect(gemsIn(st.get(SAVE_BACKUP_KEY))).toBe(want);
  });

  it('old saves from before the opened one are still cleaned up, the newest stays', () => {
    const st = device({ primary: 'ok', backup: 'ok', slots: 'free', old: 'all before', crash: false });
    LocalGameAPI.open(st, () => 5000).api.confirmStarted();
    expect([1, 2, 3].map((n) => st.get(saveKey(V - n)) !== null)).toEqual([true, false, false]);
  });

  it('the next updates of the game do not remove a later old save either', () => {
    // First start on a version: a page two versions back had played on.
    const st = memoryStorage({ [saveKey()]: game(100, 1000), [saveKey(V - 1)]: game(10, 800, V - 1), [saveKey(V - 3)]: game(30, 2000, V - 3) });
    LocalGameAPI.open(st, () => 5000).api.confirmStarted();
    // The update: what was the current save is an old one now, played on long after.
    st.remove(saveKey());
    st.set(saveKey(V - 1), game(100, 9000, V - 1));
    for (const now of [10_000, 11_000]) {
      const { api } = LocalGameAPI.open(st, () => now);
      expect(api.state.player.wallet.gems).toBe(100);
      api.confirmStarted();
      expect(st.get(saveKey(V - 3))).toBe(game(30, 2000, V - 3));
    }
  });

  it.each([
    ['the primary opens', { [saveKey()]: game(100, 1000) }, 100],
    ['an old save opens', { [saveKey(V - 1)]: '{old', [saveKey(V - 2)]: game(20, 2000, V - 2) }, 20],
  ])('no room for a copy, %s: a backup that cannot start is never written over, and the game still saves', (_, saves, gems) => {
    for (const bad of [BACKUP.unstartable, BACKUP.damaged]) {
      const m = memoryStorage({ ...saves, [SAVE_BACKUP_KEY]: bad });
      const full: SaveStorage = { ...m, set: (k, v) => !k.includes('.damaged') && m.set(k, v) };
      for (const now of [5000, 6000, 7000]) {
        const { api } = LocalGameAPI.open(full, () => now);
        api.confirmStarted();
        expect(m.get(SAVE_BACKUP_KEY)).toBe(bad);
        expect(api.save()).toBe(true);
        expect(gemsIn(m.get(saveKey()))).toBe(gems);
        api.newGame(); // needs a copy of the current game first: refused
        expect(gemsIn(m.get(saveKey()))).toBe(gems);
        api.halt();
      }
    }
  });

  it('a storage that takes nothing new removes no later old save', () => {
    const later = game(20, 2000, V - 2);
    const m = memoryStorage({ [saveKey()]: game(100, 1000), [SAVE_BACKUP_KEY]: game(90, 900), [saveKey(V - 1)]: game(10, 800, V - 1), [saveKey(V - 2)]: later });
    const full: SaveStorage = { ...m, set: (k, v) => m.data.has(k) && m.set(k, v) };
    for (const now of [5000, 6000, 7000]) LocalGameAPI.open(full, () => now).api.confirmStarted();
    expect(m.get(saveKey(V - 2))).toBe(later);
  });
});
