import { describe, expect, it } from 'vitest';
import { tavernAppeal } from './appeal.ts';
import { BLOCK_TYPES, getBlockType } from './blockTypes.ts';
import { BELL_CALM_MS, BELL_COOLDOWN_MS, SONG_NOTES_HZ } from './config.ts';
import type { GameState } from './gameState.ts';
import { createNewPlayer } from './newPlayer.ts';
import type { Room } from './room.ts';
import { allRecipes, poolResultSeeds } from './spliceRule.ts';
import type { Guest } from './tavern.ts';
import { bellCall, blockAppeal, noteHz, roomHasBell, roomSongNote, roomToyAt, songNote, toyUseOf } from './toyBlocks.ts';
import type { BlockId } from './types.ts';

const cell = (id: BlockId) => ({ id, hits: 0, hitAt: 0 });
const withBlocks = (room: Room, blocks: Record<string, BlockId[]>): Room => ({ ...room, blocks: Object.fromEntries(Object.entries(blocks).map(([k, ids]) => [k, ids.map(cell)])) });
const tavernOf = (s: GameState): Room => s.rooms.find((r) => r.id === s.tavern.roomId)!;
const withTavern = (s: GameState, room: Room): GameState => ({ ...s, rooms: s.rooms.map((r) => (r.id === room.id ? room : r)) });

describe('C3 toy blocks: data', () => {
  it('the four toys carry their use; nothing else does', () => {
    expect(toyUseOf('song_block')).toBe('song');
    expect(toyUseOf('spring_cushion')).toBe('spring');
    expect(toyUseOf('call_bell')).toBe('bell');
    expect(toyUseOf('lantern_block')).toBe('lantern');
    expect(toyUseOf('dirt')).toBeNull();
    expect(toyUseOf('not_a_block')).toBeNull();
    expect(toyUseOf('toy_door')).toBe('door');
    expect(toyUseOf('kick_ball')).toBe('ball');
    expect(toyUseOf('campfire_block')).toBe('campfire');
    expect(BLOCK_TYPES.filter((b) => b.use).map((b) => b.id).sort()).toEqual(['call_bell', 'campfire_block', 'kick_ball', 'lantern_block', 'song_block', 'spring_cushion', 'toy_door']);
  });

  it('the new toys come only from their special splices and never enter the frozen general pools', () => {
    for (const id of ['song_block', 'spring_cushion', 'call_bell', 'toy_door', 'kick_ball', 'campfire_block'] as const) {
      const t = getBlockType(id);
      expect(t.inCatalog).toBe(false);
      expect(t.spliceOnly).toBe(true);
      expect(t.noSplice).toBe(true);
      expect(poolResultSeeds()).not.toContain(`${id}_seed`);
      expect(allRecipes().some((r) => r.result === `${id}_seed`)).toBe(true);
    }
  });
});

describe('C3 song block notes', () => {
  it('height plus tile, wrapped to the 8 notes of the scale', () => {
    expect(songNote(0, null)).toBe(0);
    expect(songNote(2, null)).toBe(2);
    expect(songNote(0, 'planks')).toBe(1);
    expect(songNote(1, 'quartz')).toBe(0);
    expect(songNote(-1, null)).toBe(7);
    expect(songNote(12, 'dirt')).toBe(4);
    expect(noteHz(0)).toBe(SONG_NOTES_HZ[0]);
    expect(noteHz(99)).toBe(SONG_NOTES_HZ[7]);
    expect(noteHz(-3)).toBe(SONG_NOTES_HZ[0]);
  });

  it('rooms: the top block of a stack plays its stack level over the block under it', () => {
    const room = withBlocks(tavernOf(createNewPlayer()), { '1,1': ['song_block'], '2,1': ['stone', 'song_block'], '3,1': ['song_block', 'dirt'] });
    expect(roomSongNote(room, 1, 1)).toBe(0);
    expect(roomSongNote(room, 2, 1)).toBe(3); // level 1 + stone 2
    expect(roomSongNote(room, 3, 1)).toBeNull(); // covered by dirt
    expect(roomToyAt(room, 2, 1)).toBe('song');
    expect(roomToyAt(room, 3, 1)).toBeNull();
  });
});

describe('C3 appeal of toy blocks', () => {
  it('counts like decor: copies halve, plain blocks count nothing, the cap holds', () => {
    const s = createNewPlayer();
    const room = tavernOf(s);
    expect(blockAppeal(withBlocks(room, { '1,1': ['dirt'], '2,1': ['stone'] }))).toBe(0);
    expect(blockAppeal(withBlocks(room, { '1,1': ['lantern_block'] }))).toBe(3);
    expect(blockAppeal(withBlocks(room, { '1,1': ['lantern_block'], '2,1': ['lantern_block'], '3,1': ['song_block'] }))).toBe(3 + 1.5 + 1);
    const base = tavernAppeal(room, s.items);
    expect(tavernAppeal(withBlocks(room, { '1,1': ['lantern_block'] }), s.items)).toBe(Math.min(100, base + 3));
    const many = Object.fromEntries(Array.from({ length: 60 }, (_, i): [string, BlockId[]] => [`${i % 10},${Math.floor(i / 10)}`, ['lantern_block']]));
    expect(blockAppeal(withBlocks(room, many))).toBeLessThan(6);
    expect(tavernAppeal(withBlocks(room, many), s.items)).toBeLessThanOrEqual(100);
  });
});

describe('C3 call bell', () => {
  const guest = (id: number, patienceMs: number, extra: Partial<Guest> = {}): Guest =>
    ({ id, phase: 'order', seated: true, order: { item: 'root_ale' }, patienceMs, ...extra }) as unknown as Guest;
  const setup = (guests: Guest[], bell = true): GameState => {
    const s = createNewPlayer();
    const s2 = withTavern(s, withBlocks(tavernOf(s), bell ? { '1,1': ['stone', 'call_bell'] } : { '1,1': ['call_bell', 'stone'] }));
    return { ...s2, tavern: { ...s2.tavern, guests } };
  };

  it('needs a bell on top of a stack in the tavern', () => {
    expect(bellCall(setup([guest(1, 5000)], false), 0, -Infinity)).toEqual({ ok: false, problem: 'no_bell' });
    expect(roomHasBell(tavernOf(setup([])))).toBe(true);
  });

  it('calms the seated guest with the least patience, once per guest, and changes nothing else', () => {
    const s = setup([guest(1, 9000), guest(2, 3000), guest(3, 1000, { seated: false }), guest(4, 500, { phase: 'eat' })]);
    const r = bellCall(s, 10_000, -Infinity);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.guestId).toBe(2);
    const g2 = r.state.tavern.guests.find((g) => g.id === 2)!;
    expect(g2.patienceMs).toBe(3000 + BELL_CALM_MS);
    expect(g2.belled).toBe(true);
    expect({ ...r.state, tavern: { ...r.state.tavern, guests: s.tavern.guests } }).toEqual(s);
    expect(r.state.ledger).toBe(s.ledger);
    expect(r.state.player).toBe(s.player);
    // The next ring (after the cooldown) skips the belled guest.
    const r2 = bellCall(r.state, 10_000 + BELL_COOLDOWN_MS, 10_000);
    expect(r2.ok && r2.guestId).toBe(1);
  });

  it('a ring inside the cooldown is refused; no guest waiting = nothing changes', () => {
    const s = setup([guest(1, 4000)]);
    expect(bellCall(s, 1000, 0)).toEqual({ ok: false, problem: 'cooldown' });
    const empty = setup([]);
    const r = bellCall(empty, 0, -Infinity);
    expect(r).toEqual({ ok: true, state: empty, guestId: null });
  });
});
