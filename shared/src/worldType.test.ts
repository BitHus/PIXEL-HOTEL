// TW0 / R5-1 world type tag: pure rule, optional Room field (no SAVE bump).
import { describe, expect, it } from 'vitest';
import { SAVE_VERSION } from './config.ts';
import { createNewPlayer } from './newPlayer.ts';
import { readSave } from './save.ts';
import { WORLD_TYPES, WORLD_TYPE_NAMES, canTagRoom, isWorldType, setWorldType, worldTypeOf } from './worldType.ts';

const game = () => createNewPlayer(undefined, 0);
const hotelId = (s = game()) => s.rooms.find((r) => r.kind === 'hotel')!.id;

describe('world type tag (R5-1, TW0)', () => {
  it('has five types with names, trade first', () => {
    expect(WORLD_TYPES[0]).toBe('trade');
    for (const t of WORLD_TYPES) expect(WORLD_TYPE_NAMES[t].length).toBeGreaterThan(0);
    expect(isWorldType('trade')).toBe(true);
    expect(isWorldType('casino')).toBe(false);
    expect(isWorldType(3)).toBe(false);
  });
  it('a new game has no tag on any room', () => {
    for (const r of game().rooms) {
      expect('worldType' in r).toBe(false);
      expect(worldTypeOf(r)).toBeNull();
    }
  });
  it('only the suite (a visitable kind) can carry one', () => {
    const s = game();
    expect(canTagRoom({ kind: 'hotel' })).toBe(true);
    for (const k of ['shop', 'farm', 'lakeside', 'cellar'] as const) expect(canTagRoom({ kind: k })).toBe(false);
    const shop = s.rooms.find((r) => r.kind === 'shop')!;
    expect(setWorldType(s, shop.id, 'trade')).toBeNull();
    expect(worldTypeOf({ kind: 'shop', worldType: 'trade' })).toBeNull();
  });
  it('sets, changes and clears the tag on the suite, other rooms untouched', () => {
    const s = game();
    const id = hotelId(s);
    const a = setWorldType(s, id, 'trade')!;
    expect(worldTypeOf(a.rooms.find((r) => r.id === id)!)).toBe('trade');
    for (const r of a.rooms.filter((x) => x.id !== id)) expect(r).toBe(s.rooms.find((x) => x.id === r.id));
    const b = setWorldType(a, id, 'hangout')!;
    expect(worldTypeOf(b.rooms.find((r) => r.id === id)!)).toBe('hangout');
    const c = setWorldType(b, id, null)!;
    expect('worldType' in c.rooms.find((r) => r.id === id)!).toBe(false);
    expect(c.rooms).toEqual(s.rooms);
  });
  it('refuses an unknown room or type', () => {
    const s = game();
    expect(setWorldType(s, 9999, 'trade')).toBeNull();
    expect(setWorldType(s, hotelId(s), 'casino' as never)).toBeNull();
  });
  it('a bad stored value reads as no type', () => {
    expect(worldTypeOf({ kind: 'hotel', worldType: 'casino' as never })).toBeNull();
  });
  it('no SAVE bump: a tagged save and an old untagged save both load at the current version', () => {
    const s = setWorldType(game(), hotelId(), 'trade')!;
    const r = readSave(JSON.stringify({ version: SAVE_VERSION, savedAt: 1, state: s }));
    expect(r.ok).toBe(true);
    if (r.ok) expect(worldTypeOf(r.state.rooms.find((x) => x.kind === 'hotel')!)).toBe('trade');
    const old = readSave(JSON.stringify({ version: SAVE_VERSION, savedAt: 1, state: game() }));
    expect(old.ok).toBe(true);
    if (old.ok) expect(old.state.rooms.every((x) => worldTypeOf(x) === null)).toBe(true);
  });
});
