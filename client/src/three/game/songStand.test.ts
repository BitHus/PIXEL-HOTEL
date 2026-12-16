import { describe, expect, it } from 'vitest';
import { TUNES } from '@pixel-hotel/shared';
import { songStandMedley } from './songStand.ts';

const piece = (typeId: string, x: number, uid: number, roomId: number | null = 1) => ({ typeId, x, uid, roomId });

describe('song stand medley', () => {
  it('requires two distinct instruments in this room and leaves the applause bell for the player', () => {
    const items = [
      piece('hand_drum', 20, 1), piece('hand_drum', 40, 2), piece('applause_bell', 60, 3),
      piece('lute_stand', 80, 4, 2), piece('whistle_rack', 0, 5, null), piece('song_stand', 100, 6),
    ];
    const result = songStandMedley(items, 1);
    expect(result.notes).toEqual([]);
    expect(result.text).toContain('two different instruments');
  });

  it('plays four notes per instrument in the displayed order, taking the leftmost copy', () => {
    const items = [
      piece('hurdy_gurdy', 80, 1), piece('hand_drum', 100, 2), piece('whistle_rack', 60, 3),
      piece('lute_stand', 40, 4), piece('hand_drum', 20, 5),
    ];
    const result = songStandMedley(items, 1);
    expect(result.text).toContain('Drum → Lute → Whistle → Hurdy-gurdy');
    expect(result.notes).toEqual(['hand_drum', 'lute_air', 'whistle_reel', 'hurdy_drone'].flatMap(id => TUNES[id]!.slice(0, 4)));
    expect(items.map(i => i.uid)).toEqual([1, 2, 3, 4, 5]);
  });

  it('breaks ties consistently and follows a rearrangement', () => {
    const drum = piece('hand_drum', 40, 2);
    const lute = piece('lute_stand', 40, 1);
    expect(songStandMedley([drum, lute], 1).text).toContain('Lute → Drum');
    expect(songStandMedley([lute, { ...drum, x: 20 }], 1).text).toContain('Drum → Lute');
  });
});
