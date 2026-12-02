// C6 THE LOUD SINGER (docs/PLAN-WAVE-C.md C6 rules A; owner Q80 2 Dec = yes: 1 gem tip + 3 renown per guest at the table). Pure: time and rng passed in.
//
// Now and then a guest who is eating starts to sing (Guest.song, runtime). The player may JOIN (the avatar cheers, the table claps: SONG_RENOWN renown
// for every guest at the singer's table, at most SONG_TABLE_MAX, and a SONG_TIP gem tip in the singer's own order) or HUSH (the room goes quiet:
// every guest waiting for an order gets SONG_HUSH_CALM_MS more patience). Either is fine; a song left alone simply ends after SONG_MS and changes
// nothing. A song never blocks serving, pouring or seating. The rng picks WHO and WHEN, never a reward. Checked every SONG_CHECK_MS while the player
// is in the tavern (TavernState.songCheckAt, optional). The gem gate: balanceFaucets.ts songGemsPerHourMax.

import {
  SONG_CHANCE,
  SONG_CHECK_MS,
  SONG_HUSH_CALM_MS,
  SONG_MIN_SEATED,
  SONG_MS,
  SONG_NIGHT_CHANCE,
  SONG_RENOWN,
  SONG_TABLE_MAX,
  SONG_TIP,
  SONG_TIP_GAP_MS,
} from './config.ts';
import type { GameState } from './gameState.ts';
import { oddKindOf } from './guestKinds.ts';
import { addRenown } from './renown.ts';
import { nightActive } from './tavernNight.ts';
import type { Guest, TavernSeat, TavernState } from './tavern.ts';
import type { Rng } from './types.ts';

export type SongState = 'singing' | 'joined' | 'hushed';

export interface GuestSong {
  /** The song ends at this time (ms). */
  untilMs: number;
  state: SongState;
}

/** The guest who sings now (one song at a time), or undefined. */
export function singerOf(t: Pick<TavernState, 'guests'>): Guest | undefined {
  return t.guests.find((g) => g.song !== undefined);
}

/** Seated guests (at a table or waiting in the door line on a bench do not count: only table seats). */
function seatedCount(guests: readonly Guest[]): number {
  return guests.filter((g) => g.seated && g.seat !== null && g.phase !== 'leave').length;
}

/** The chance a due check starts a song now (a tavern night sings more). */
export function songChance(t: TavernState): number {
  return nightActive(t) ? SONG_NIGHT_CHANCE : SONG_CHANCE;
}

/**
 * Checked by the client's tavern clock: at most once per SONG_CHECK_MS while the player is in the tavern, with at least SONG_MIN_SEATED seated
 * guests and no song running, a guest who is eating may start a song (chance songChance). A sing-along character (the tipsy bard, NC-1) or a
 * notable who wishes for a song goes first; else the rng picks one of the eaters. Returns the same state when nothing changed.
 */
export function maybeStartSong(state: GameState, at: number, rng: Rng, playerHere: boolean): { state: GameState; singer: number | null } {
  const t = state.tavern;
  if (!playerHere || at < (t.songCheckAt ?? 0)) return { state, singer: null };
  const checked: TavernState = { ...t, songCheckAt: at + SONG_CHECK_MS };
  const none = { state: { ...state, tavern: checked }, singer: null };
  if (singerOf(t) || seatedCount(t.guests) < SONG_MIN_SEATED) return none;
  const eaters = t.guests.filter((g) => g.phase === 'eat' && g.seated && g.kind2 !== 'bar');
  if (eaters.length === 0) return none;
  if (rng() >= songChance(t)) return none;
  const keen = eaters.filter((g) => oddKindOf(g.odd)?.sings === true || (g.visitor?.kind === 'notable' && g.visitor.wish === 'song'));
  const pool = keen.length > 0 ? keen : eaters;
  const singer = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))]!;
  const song: GuestSong = { untilMs: at + SONG_MS, state: 'singing' };
  return { state: { ...state, tavern: { ...checked, guests: t.guests.map((g) => (g.id === singer.id ? { ...g, song } : g)) } }, singer: singer.id };
}

/** Songs that are over (their time ran out, or the singer got up) end: the field goes. Returns the ids of the singers whose song ended. */
export function endSongs(state: GameState, at: number): { state: GameState; ended: number[] } {
  const t = state.tavern;
  const ended = t.guests.filter((g) => g.song && (at >= g.song.untilMs || g.phase !== 'eat')).map((g) => g.id);
  if (ended.length === 0) return { state, ended };
  const guests = t.guests.map((g) => {
    if (!ended.includes(g.id)) return g;
    const { song: _s, ...rest } = g;
    return rest;
  });
  return { state: { ...state, tavern: { ...t, guests } }, ended };
}

/** The guests at the singer's table (same table uid; the singer first), at most SONG_TABLE_MAX. */
export function tableMates(t: Pick<TavernState, 'guests'>, singer: Guest, seats: readonly TavernSeat[]): Guest[] {
  const tableOf = (g: Guest): number | undefined => (g.seat ? seats.find((k) => k.uid === g.seat!.uid && k.index === g.seat!.index)?.tableUid : undefined);
  const table = tableOf(singer);
  const others = table === undefined ? [] : t.guests.filter((g) => g.id !== singer.id && g.seated && g.phase !== 'leave' && tableOf(g) === table);
  return [singer, ...others].slice(0, SONG_TABLE_MAX);
}

export type SongRefusal = 'no_song' | 'over';

/**
 * JOIN the song: the avatar cheers, the table claps. SONG_RENOWN for every guest at the singer's table (at most SONG_TABLE_MAX), a SONG_TIP gem
 * tip in the singer's own order (at most once per SONG_TIP_GAP_MS; inside its coins, so the usual 'tavern' ledger entry banks it; also in the order's tip for the night card), and
 * every notable in the tavern who wished for a song has it. Once per song.
 */
export function joinSong(state: GameState, guestId: number, at: number, seats: readonly TavernSeat[]): { state: GameState; renown: number; tip: number; mates: number[] } | { refused: SongRefusal } {
  const t = state.tavern;
  const singer = t.guests.find((g) => g.id === guestId);
  if (!singer?.song) return { refused: 'no_song' };
  if (singer.song.state !== 'singing' || at >= singer.song.untilMs) return { refused: 'over' };
  const mates = tableMates(t, singer, seats);
  const renown = SONG_RENOWN * mates.length;
  // The tip at most once per SONG_TIP_GAP_MS (TavernState.songTipAt; the EC3 gate), the renown every time.
  const tip = singer.order && (t.songTipAt === undefined || at >= t.songTipAt + SONG_TIP_GAP_MS) ? SONG_TIP : 0;
  const guests = t.guests.map((g): Guest => {
    let n = g;
    if (g.id === singer.id) {
      n = { ...n, song: { ...singer.song!, state: 'joined' } };
      if (n.order && tip > 0) n = { ...n, order: { ...n.order, coins: n.order.coins + tip, tip: (n.order.tip ?? 0) + tip } };
    }
    if (n.visitor && n.seated) n = { ...n, visitor: { ...n.visitor, sang: true } };
    return n;
  });
  const night = t.night && t.night.ended === undefined ? { ...t.night, songs: (t.night.songs ?? 0) + 1 } : t.night;
  const tavern = addRenown({ ...t, guests, ...(night ? { night } : {}), ...(tip > 0 ? { songTipAt: at } : {}) }, renown);
  return { state: { ...state, tavern }, renown, tip, mates: mates.map((g) => g.id) };
}

/** HUSH the song: it ends now and every guest waiting for an order gets SONG_HUSH_CALM_MS more patience. No renown, no tip. Once per song. */
export function hushSong(state: GameState, guestId: number, at: number): { state: GameState; calmed: number[] } | { refused: SongRefusal } {
  const t = state.tavern;
  const singer = t.guests.find((g) => g.id === guestId);
  if (!singer?.song) return { refused: 'no_song' };
  if (singer.song.state !== 'singing' || at >= singer.song.untilMs) return { refused: 'over' };
  const calmed: number[] = [];
  const guests = t.guests.map((g): Guest => {
    let n = g;
    if (g.id === singer.id) n = { ...n, song: { untilMs: at, state: 'hushed' } };
    if (n.phase === 'order' && n.order) {
      calmed.push(n.id);
      n = { ...n, patienceMs: n.patienceMs + SONG_HUSH_CALM_MS };
    }
    return n;
  });
  return { state: { ...state, tavern: { ...t, guests } }, calmed };
}

/** The night card's line, e.g. "You joined 2 songs" (null when none). */
export function nightSongLine(songs: number | undefined): string | null {
  const n = songs ?? 0;
  return n > 0 ? `You joined ${n} song${n === 1 ? '' : 's'}` : null;
}

/** What the 3D song chip shows over the singer. */
export interface SongView {
  guestId: number;
  state: SongState;
  /** ms left (0 when over). */
  leftMs: number;
  /** Join and Hush are offered (only while 'singing'). */
  canAnswer: boolean;
}

export function songView(t: Pick<TavernState, 'guests'>, at: number): SongView | null {
  const g = singerOf(t);
  if (!g?.song) return null;
  const leftMs = Math.max(0, g.song.untilMs - at);
  return { guestId: g.id, state: g.song.state, leftMs, canAnswer: g.song.state === 'singing' && leftMs > 0 };
}
