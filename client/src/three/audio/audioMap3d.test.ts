import { describe, expect, it } from 'vitest';
import { HOTEL_LOBBY_ID, SQUARE_ROOM_ID, type Guest, type TavernClientEvent } from '@pixel-hotel/shared';
import { MIN_GAP_MS } from '../../audio/sound.ts';
import { TRACKS } from '../../audio/musicData.ts';
import { blockSfx, fishSfx, musicFor3d, roomSound, SFX3D, tavernSfx } from './audioMap3d.ts';

describe('3D audio mapping', () => {
  it('keeps the hotel score through the lift, with a separate lobby atmosphere', () => {
    const place = (id: number, shape?: string) => roomSound({ id, shape, kind: 'hotel' });
    expect(place(HOTEL_LOBBY_ID)).toBe('hotelLobby');
    expect(musicFor3d(place(HOTEL_LOBBY_ID))).toBe('hotel');
    for (const p of [place(1), place(-11, 'grand_landing'), place(-40, 'grand_room_guest')]) {
      expect(p).toBe('hotelRoom');
      expect(musicFor3d(p)).toBe('hotel');
    }
    expect(musicFor3d(place(SQUARE_ROOM_ID))).toBe('title');
    expect(musicFor3d('title')).toBe('title');
    expect(SFX3D.stairs.sound).toBe('stairs');
  });

  it('every 3D event names a real 2D sound', () => {
    for (const s of Object.values(SFX3D)) expect(MIN_GAP_MS[s.sound]).toBeGreaterThan(0);
  });

  it('every place has a real track', () => {
    for (const p of ['title', 'shop', 'hotel', 'farm', 'lakeside', 'cellar', 'mine', 'crypt', 'dungeon']) {
      const t = musicFor3d(p);
      expect(t, p).not.toBeNull();
      expect(TRACKS[t!]).toBeDefined();
    }
    expect(musicFor3d('crypt')).toBe('dungeon');
    expect(musicFor3d('shop')).toBe('tavern');
  });

  it('block and fishing results', () => {
    expect(blockSfx('placed')).toBe('place');
    expect(blockSfx('broken')).toBe('break');
    expect(blockSfx('harvested')).toBe('harvest');
    expect(blockSfx('walk')).toBeNull();
    expect(blockSfx('refused')).toBeNull();
    expect(fishSfx('bite')).toBe('bite');
    expect(fishSfx('early')).toBeNull();
  });

  it('tavern events: a new guest arrives only after the first guest list', () => {
    const ev = (ids: number[]): TavernClientEvent => ({ t: 'guests', guests: ids.map((id) => ({ id }) as Guest) });
    expect(tavernSfx(ev([1]), null)).toBeNull();
    expect(tavernSfx(ev([1, 2]), new Set([1]))).toBe('arrive');
    expect(tavernSfx(ev([1]), new Set())).toBe('arrive');
    expect(tavernSfx(ev([1]), new Set([1, 2]))).toBeNull();
    expect(tavernSfx({ t: 'poured', grade: 'perfect' }, null)).toBe('perfect');
    expect(tavernSfx({ t: 'poured', grade: 'over' }, null)).toBe('poured');
  });
});
