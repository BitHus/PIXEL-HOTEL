import { describe, expect, it } from 'vitest';
import { createNewPlayer } from '../newPlayer.ts';
import {
  SAVE_PROMPT_GAP_MS, SAVE_PROMPT_LINES, SAVE_PROMPT_LONG_GAP_MS, SAVE_PROMPT_PATIENT_AFTER, parseSavePromptRecord, savePromptDue, savePromptFacts, savePromptReason, savePromptShown,
  type SavePromptFacts, type SavePromptRecord,
} from './savePrompt.ts';

const fresh: SavePromptFacts = { nightDone: false, packsOpened: 0, level: 1, busy: false };
const never: SavePromptRecord = { lastAt: 0, shown: 0 };
const NOW = 1_800_000_000_000;

describe('save prompt: when', () => {
  it('a brand new game is never asked', () => {
    expect(savePromptReason(fresh)).toBeNull();
    expect(savePromptDue(true, fresh, never, NOW)).toBeNull();
    expect(savePromptDue(true, { ...fresh, level: 2 }, never, NOW)).toBeNull();
  });
  it('the first night, the first pack or level 3 is a reason (in that order)', () => {
    expect(savePromptDue(true, { ...fresh, nightDone: true }, never, NOW)).toBe('night');
    expect(savePromptDue(true, { ...fresh, packsOpened: 1 }, never, NOW)).toBe('pack');
    expect(savePromptDue(true, { ...fresh, level: 3 }, never, NOW)).toBe('level');
    expect(savePromptDue(true, { nightDone: true, packsOpened: 4, level: 9, busy: false }, never, NOW)).toBe('night');
    for (const r of ['night', 'pack', 'level'] as const) expect(SAVE_PROMPT_LINES[r]).toMatch(/this device only/);
  });
  it('only a guest is asked (signed in or no session = never)', () => {
    expect(savePromptDue(false, { ...fresh, level: 30, nightDone: true, packsOpened: 9 }, never, NOW)).toBeNull();
  });
  it('never during a run or a running night', () => {
    expect(savePromptDue(true, { ...fresh, level: 5, busy: true }, never, NOW)).toBeNull();
  });
  it('at most once a day; after three times a week apart', () => {
    const f = { ...fresh, level: 3 };
    let rec = savePromptShown(never, NOW);
    expect(rec).toEqual({ lastAt: NOW, shown: 1 });
    expect(savePromptDue(true, f, rec, NOW + 1)).toBeNull();
    expect(savePromptDue(true, f, rec, NOW + SAVE_PROMPT_GAP_MS - 1)).toBeNull();
    expect(savePromptDue(true, f, rec, NOW + SAVE_PROMPT_GAP_MS)).toBe('level');
    for (let i = 1; i < SAVE_PROMPT_PATIENT_AFTER; i++) rec = savePromptShown(rec, NOW);
    expect(rec.shown).toBe(SAVE_PROMPT_PATIENT_AFTER);
    expect(savePromptDue(true, f, rec, NOW + SAVE_PROMPT_GAP_MS)).toBeNull();
    expect(savePromptDue(true, f, rec, NOW + SAVE_PROMPT_LONG_GAP_MS - 1)).toBeNull();
    expect(savePromptDue(true, f, rec, NOW + SAVE_PROMPT_LONG_GAP_MS)).toBe('level');
  });
  it('a device clock set back does not ask again', () => {
    expect(savePromptDue(true, { ...fresh, level: 3 }, { lastAt: NOW + 5_000, shown: 1 }, NOW)).toBeNull();
  });
});

describe('save prompt: the device record', () => {
  it('odd stored text = never shown', () => {
    for (const raw of [null, '', 'x', 'null', '[]', '{"lastAt":"a","shown":1}', '{"lastAt":1,"shown":-1}', '{"lastAt":1,"shown":1.5}']) expect(parseSavePromptRecord(raw)).toEqual(never);
    expect(parseSavePromptRecord(JSON.stringify({ lastAt: 5, shown: 2 }))).toEqual({ lastAt: 5, shown: 2 });
  });
});

describe('save prompt: facts from a save', () => {
  it('a new player has no reason and is not busy', () => {
    expect(savePromptFacts(createNewPlayer(undefined, 0))).toEqual(fresh);
  });
  it('reads the night, the packs, the level and the run', () => {
    const s = createNewPlayer(undefined, 0);
    const night = { startedAt: 1, leftMs: 1000, served: 0, gems: 0, tips: 0, extra: 0, perfect: 0, seats: {}, bestSeat: null };
    const running = { ...s, tavern: { ...s.tavern, night, nightRestUntil: 99 } };
    expect(savePromptFacts(running)).toMatchObject({ nightDone: false, busy: true });
    const over = { ...s, tavern: { ...s.tavern, night: { ...night, leftMs: 0, ended: 'done' as const }, nightRestUntil: 99 } };
    expect(savePromptFacts(over)).toMatchObject({ nightDone: true, busy: false });
    expect(savePromptFacts({ ...s, tavern: { ...s.tavern, nightRestUntil: 99 } }).nightDone).toBe(true);
    expect(savePromptFacts({ ...s, player: { ...s.player, level: 4, packsOpened: { seeds: 2, blocks: 1 } } })).toMatchObject({ level: 4, packsOpened: 3 });
    expect(savePromptFacts({ ...s, run: {} }).busy).toBe(true);
  });
  it('anything that is not a save gives no reason', () => {
    for (const v of [null, undefined, 5, 'x', {}, { player: null }, { tavern: 3 }]) expect(savePromptFacts(v)).toEqual(fresh);
  });
});
