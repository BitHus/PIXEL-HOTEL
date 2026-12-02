import { describe, expect, it } from 'vitest';
import { SONG_CHANCE, SONG_CHECK_MS, SONG_HUSH_CALM_MS, SONG_MIN_SEATED, SONG_MS, SONG_NIGHT_CHANCE, SONG_RENOWN, SONG_TABLE_MAX, SONG_TIP } from './config.ts';
import type { GameState } from './gameState.ts';
import { guestLook } from './guestLook.ts';
import { endSongs, hushSong, joinSong, maybeStartSong, nightSongLine, singerOf, songChance, songView, tableMates } from './song.ts';
import type { Guest, TavernSeat } from './tavern.ts';
import { startNight } from './tavernNight.ts';
import { withAle } from './tavernTest.ts';

function guest(id: number, phase: Guest['phase'], seat: { uid: number; index: number } | null, extra: Partial<Guest> = {}): Guest {
  return {
    id, kind: 'chatty', look: guestLook(id), x: 0, y: 0, facing: 'down', path: [], speed: 72, phase, groupId: id, seat, seated: seat !== null, tolerance: 1, waitMs: 10_000,
    order: phase === 'eat' || phase === 'order' ? { item: 'root_ale', price: 9, coins: 10 } : null, patienceMs: 30_000, warned: false, talkInMs: 5000, sipInMs: 5000, reaction: null, ...extra,
  };
}

/** Table 100 has seats (10, 0..3), table 200 has seat (20, 0). */
const SEATS: TavernSeat[] = [
  ...[0, 1, 2, 3].map((index) => ({ uid: 10, index, x: 0, y: 0, facing: 'down' as const, tableUid: 100, spot: { x: 0, y: 0 } })),
  ...[0, 1].map((index) => ({ uid: 11, index, x: 0, y: 0, facing: 'down' as const, tableUid: 100, spot: { x: 0, y: 0 } })),
  { uid: 20, index: 0, x: 0, y: 0, facing: 'down' as const, tableUid: 200, spot: { x: 0, y: 0 } },
];

function withGuests(guests: Guest[]): GameState {
  const s = withAle();
  return { ...s, tavern: { ...s.tavern, guests } };
}

/** Three eaters at table 100, one waiting guest at table 200. */
function busy(): GameState {
  return withGuests([guest(-1, 'eat', { uid: 10, index: 0 }), guest(-2, 'eat', { uid: 10, index: 1 }), guest(-3, 'eat', { uid: 10, index: 2 }), guest(-4, 'order', { uid: 20, index: 0 })]);
}

const always = () => 0;
const never = () => 0.99;

describe('C6 the singer starts', () => {
  it('no song under SONG_MIN_SEATED seated guests, none while away, at most one check per SONG_CHECK_MS', () => {
    const few = withGuests([guest(-1, 'eat', { uid: 10, index: 0 }), guest(-2, 'eat', { uid: 10, index: 1 })]);
    expect(SONG_MIN_SEATED).toBe(3);
    expect(maybeStartSong(few, 1000, always, true).singer).toBeNull();
    expect(maybeStartSong(busy(), 1000, always, false).singer).toBeNull();
    const first = maybeStartSong(busy(), 1000, never, true);
    expect(first.singer).toBeNull();
    expect(first.state.tavern.songCheckAt).toBe(1000 + SONG_CHECK_MS);
    // Not due yet: nothing happens, even with a sure roll.
    expect(maybeStartSong(first.state, 1000 + SONG_CHECK_MS - 1, always, true).singer).toBeNull();
    expect(maybeStartSong(first.state, 1000 + SONG_CHECK_MS, always, true).singer).not.toBeNull();
  });

  it('only an eating table guest sings, one song at a time, for SONG_MS', () => {
    const r = maybeStartSong(busy(), 0, always, true);
    const singer = r.state.tavern.guests.find((g) => g.id === r.singer)!;
    expect(singer.phase).toBe('eat');
    expect(singer.song).toEqual({ untilMs: SONG_MS, state: 'singing' });
    // A second song never starts while one runs.
    const again = maybeStartSong(r.state, SONG_CHECK_MS, always, true);
    expect(again.singer).toBeNull();
    expect(again.state.tavern.guests.filter((g) => g.song)).toHaveLength(1);
  });

  it('a sing-along character (the tipsy bard) sings first', () => {
    const s = withGuests([guest(-1, 'eat', { uid: 10, index: 0 }), guest(-2, 'eat', { uid: 10, index: 1 }, { odd: 'tipsy_bard' }), guest(-3, 'eat', { uid: 10, index: 2 })]);
    expect(maybeStartSong(s, 0, always, true).singer).toBe(-2);
  });

  it('a tavern night sings more', () => {
    const s = busy();
    expect(songChance(s.tavern)).toBe(SONG_CHANCE);
    const night = startNight(s, 0, 5);
    if (!('state' in night)) throw new Error(night.refused);
    expect(songChance(night.state.tavern)).toBe(SONG_NIGHT_CHANCE);
  });
});

describe('C6 join, hush, ignore', () => {
  const sung = (): GameState => maybeStartSong(busy(), 0, always, true).state;

  it('join pays exactly SONG_TIP on the singer order and SONG_RENOWN per table guest, once', () => {
    const s = sung();
    const singer = singerOf(s.tavern)!;
    const before = s.tavern.renown;
    const r = joinSong(s, singer.id, 1000, SEATS);
    if ('refused' in r) throw new Error(r.refused);
    expect(r.mates).toHaveLength(3); // the three eaters at table 100, not the guest at table 200
    expect(r.renown).toBe(3 * SONG_RENOWN);
    expect(r.state.tavern.renown).toBe(before + 3 * SONG_RENOWN);
    const after = r.state.tavern.guests.find((g) => g.id === singer.id)!;
    expect(after.order!.coins).toBe(singer.order!.coins + SONG_TIP);
    expect(after.order!.tip).toBe(SONG_TIP);
    expect(after.song!.state).toBe('joined');
    // Once: a second join is refused, nothing more.
    expect(joinSong(r.state, singer.id, 2000, SEATS)).toEqual({ refused: 'over' });
    // Gems and gold of the wallet never change on a join (the tip is in the coins the guest leaves).
    expect(r.state.player.wallet).toEqual(s.player.wallet);
  });

  it('at most SONG_TABLE_MAX guests of the table count', () => {
    const many = withGuests([0, 1, 2, 3].map((k) => guest(-1 - k, 'eat', { uid: 10, index: k })).concat([0, 1].map((k) => guest(-5 - k, 'eat', { uid: 11, index: k }))));
    expect(tableMates(many.tavern, many.tavern.guests[0]!, SEATS)).toHaveLength(SONG_TABLE_MAX);
  });

  it('hush calms every waiting guest once, no renown, no tip; the song ends', () => {
    const s = sung();
    const singer = singerOf(s.tavern)!;
    const r = hushSong(s, singer.id, 500);
    if ('refused' in r) throw new Error(r.refused);
    expect(r.calmed).toEqual([-4]);
    const waiting = r.state.tavern.guests.find((g) => g.id === -4)!;
    expect(waiting.patienceMs).toBe(30_000 + SONG_HUSH_CALM_MS);
    expect(r.state.tavern.renown).toBe(s.tavern.renown);
    expect(r.state.tavern.guests.find((g) => g.id === singer.id)!.order).toEqual(singer.order);
    expect(hushSong(r.state, singer.id, 600)).toEqual({ refused: 'over' });
    expect(endSongs(r.state, 500).state.tavern.guests.some((g) => g.song)).toBe(false);
  });

  it('an ignored song ends by itself and changes nothing else', () => {
    const s = sung();
    expect(endSongs(s, SONG_MS - 1).ended).toEqual([]);
    const r = endSongs(s, SONG_MS);
    expect(r.ended).toHaveLength(1);
    const strip = (st: GameState) => st.tavern.guests.map(({ song: _s, ...g }) => g);
    expect(strip(r.state)).toEqual(strip(busy()));
    expect(r.state.tavern.renown).toBe(busy().tavern.renown);
    expect(joinSong(s, singerOf(s.tavern)!.id, SONG_MS, SEATS)).toEqual({ refused: 'over' });
  });

  it('a singer who stops eating stops singing; no song = refused', () => {
    const s = sung();
    const id = singerOf(s.tavern)!.id;
    const left: GameState = { ...s, tavern: { ...s.tavern, guests: s.tavern.guests.map((g) => (g.id === id ? { ...g, phase: 'leave' as const } : g)) } };
    expect(endSongs(left, 100).ended).toEqual([id]);
    expect(joinSong(busy(), -1, 0, SEATS)).toEqual({ refused: 'no_song' });
    expect(hushSong(busy(), -1, 0)).toEqual({ refused: 'no_song' });
  });

  it('a join on a night counts for the card; the view offers Join and Hush only while singing', () => {
    const s = sung();
    const night = startNight(s, 0, 5);
    if (!('state' in night)) throw new Error(night.refused);
    const ns = night.state;
    const id = singerOf(ns.tavern)!.id;
    expect(songView(ns.tavern, 0)).toEqual({ guestId: id, state: 'singing', leftMs: SONG_MS, canAnswer: true });
    const r = joinSong(ns, id, 10, SEATS);
    if ('refused' in r) throw new Error(r.refused);
    expect(r.state.tavern.night!.songs).toBe(1);
    expect(songView(r.state.tavern, 10)!.canAnswer).toBe(false);
    expect(nightSongLine(2)).toBe('You joined 2 songs');
    expect(nightSongLine(1)).toBe('You joined 1 song');
    expect(nightSongLine(0)).toBeNull();
  });

  it('a notable who wishes for a song has it once a song is joined', () => {
    const s = withGuests([guest(-1, 'eat', { uid: 10, index: 0 }), guest(-2, 'eat', { uid: 10, index: 1 }), guest(-3, 'order', { uid: 20, index: 0 }, { visitor: { kind: 'notable', id: 'fenwick_drabble', seatTier: 0, wish: 'song' } }), guest(-5, 'eat', { uid: 10, index: 2 })]);
    const r0 = maybeStartSong(s, 0, always, true);
    const r = joinSong(r0.state, r0.singer!, 1, SEATS);
    if ('refused' in r) throw new Error(r.refused);
    expect(r.state.tavern.guests.find((g) => g.id === -3)!.visitor!.sang).toBe(true);
  });
});
