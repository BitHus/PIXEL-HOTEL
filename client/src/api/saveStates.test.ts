// SAVE STATES (1 Jan): every state a device can be in when the game opens, as one table, each played on over several starts.
// Closed 2 Jan: an old save written later than the game that opened stays (it is offered in Settings, safeLoad.ts LATER PLAY). That writes no
// extra save text, it only removes one less.
// What holds (T = a save text, byte for byte):
//   primary save ok       -> it opens, whatever else lies there; it becomes the backup once the game started
//   primary damaged       -> T is copied before the key is written; the backup opens, else the newest old save that works, else a new game
//   primary missing       -> the newest version opens (an update of the game is this state), else the backup, else a new game
//   backup damaged        -> T is copied before the key is written
//   backup of a newer game-> never touched
//   recovery slots full   -> the first two stay; only the last is used again
//   old saves             -> one that does not read and the newest one that reads stay
// KNOWN GAPS, left on purpose: closing them costs an extra save text in the storage, and on a nearly full device the running game then no
// longer fits, which is worse (tried and measured 1 Jan, branch claude/opslag-klein-01jan):
//   - primary AND backup damaged with at most one slot free: the backup's copy takes the place of the primary's;
//   - a backup that reads but cannot start is replaced without a copy when the primary is ok, or when there was no room for one.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createNewPlayer, SAVE_BACKUP_KEY, SAVE_VERSION, saveKey, toSaveText } from '@pixel-hotel/shared';
import { presentSaveKeys } from './epoch.ts';
import { LocalGameAPI } from './localGameAPI.ts';
import { damagedKeys } from './safeLoad.ts';
import { memoryStorage } from './saveStorage.ts';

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

describe('every state of the saves on a device', () => {
  it.each(rows)('primary $primary, backup $backup, slots $slots, old saves: $old, crash at the first start: $crash', (r) => {
    const st = device(r);
    const before = new Map(st.data);
    const held = (): string[] => Object.values(presentSaveKeys(st));
    const want = expected(r);
    let clock = 5000;
    for (let n = 0; n < 4; n++) {
      const { api } = LocalGameAPI.open(st, () => (clock += 1000), () => 0.5);
      if (want === null) expect(api.state.playerCreated).toBe(false);
      else expect(api.state.player.wallet.gems).toBe(want);
      if (n > 0 || !r.crash) api.confirmStarted();
      api.halt();

      // What could not be opened is kept (the first known gap aside).
      const bad = (k: string): string | undefined => [PRIMARY.damaged, PRIMARY.unstartable, BACKUP.damaged, BACKUP.unstartable].find((t) => t === before.get(k));
      const oneSlot = bad(SAVE_BACKUP_KEY) !== undefined && r.slots !== 'free';
      if (bad(saveKey()) && !oneSlot) expect(held()).toContain(bad(saveKey()));
      if (bad(SAVE_BACKUP_KEY) && (bad(saveKey()) || r.backup === 'damaged')) expect(held()).toContain(bad(SAVE_BACKUP_KEY));
      if (r.backup === 'newer') expect(st.get(SAVE_BACKUP_KEY)).toBe(BACKUP.newer);
      // The first two copies always stay.
      for (const k of damagedKeys().slice(0, Math.min(2, SLOTS[r.slots]))) expect(st.get(k)).toBe(before.get(k));
      // The newest old save that reads stays, and every one that does not.
      let newest = true;
      for (const back of [1, 2, 3]) {
        const text = OLD[r.old]![back];
        if (text === undefined) continue;
        const reads = text.startsWith('{"');
        if (!reads || newest) expect(st.get(saveKey(V - back))).toBe(text);
        if (reads) newest = false;
      }
    }
    if (want !== null && r.backup !== 'newer') expect(gemsIn(st.get(SAVE_BACKUP_KEY))).toBe(want);
  });

  it('old saves from before the opened one are still cleaned up, the newest stays', () => {
    const st = device({ primary: 'ok', backup: 'ok', slots: 'free', old: 'all before', crash: false });
    LocalGameAPI.open(st, () => 5000).api.confirmStarted();
    expect([1, 2, 3].map((n) => st.get(saveKey(V - n)) !== null)).toEqual([true, false, false]);
  });
});
