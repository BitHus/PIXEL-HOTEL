import { describe, expect, it } from 'vitest';
import { TRACKS } from '../../audio/musicData.ts';
import { chordNotes, parseChords } from '../../audio/musicForm.ts';
import { partPlaysInBar, roomNotes, roomPartsFor, ROOM_PARTS, type RoomPart } from './roomMusic.ts';

const tavern = TRACKS.tavern;
const none = new Set<RoomPart>();

describe('the room plays along (D19 T1)', () => {
  it('an empty room adds nothing; one, three and five guests each add a part', () => {
    expect([...roomPartsFor(0, none)]).toEqual([]);
    expect([...roomPartsFor(1 / 6, none)]).toEqual(['lute']);
    expect([...roomPartsFor(3 / 6, none)]).toEqual(['lute', 'tambourine']);
    expect([...roomPartsFor(5 / 6, none)]).toEqual([...ROOM_PARTS]);
  });

  it('a part stays through a small dip and leaves on a real one', () => {
    const full = roomPartsFor(1, none);
    expect(roomPartsFor(4 / 6, full).has('fiddle')).toBe(true);
    expect(roomPartsFor(3 / 6, full).has('fiddle')).toBe(false);
    expect(roomPartsFor(4 / 6, none).has('fiddle')).toBe(false);
    expect([...roomPartsFor(0, full)]).toEqual([]);
  });

  it('every pitch is a tone of the jig chord sounding at that step, over two loops', () => {
    const chords = parseChords(tavern);
    const spb = tavern.stepsPerBar;
    const notes = roomNotes(tavern, 0, tavern.bars * spb * 2);
    expect(notes.length).toBeGreaterThan(0);
    for (const n of notes) {
      const bar = chords[Math.floor(n.step / spb) % chords.length]!;
      const chord = bar[Math.floor(((n.step % spb) * bar.length) / spb)]!;
      for (const name of n.notes) expect(chordNotes(chord, 4)).toContain(name);
    }
  });

  it('the tambourine and the fiddle rest in part of the tune', () => {
    const spb = tavern.stepsPerBar;
    for (const n of roomNotes(tavern, 0, tavern.bars * spb)) expect(partPlaysInBar(n.part, Math.floor(n.step / spb))).toBe(true);
    expect(partPlaysInBar('tambourine', 0)).toBe(false);
    expect(partPlaysInBar('fiddle', 0)).toBe(false);
    expect(partPlaysInBar('fiddle', 4)).toBe(true);
  });

  it('windows join without doubles or gaps', () => {
    const whole = roomNotes(tavern, 0, 60);
    expect([...roomNotes(tavern, 0, 17), ...roomNotes(tavern, 17, 60)]).toEqual(whole);
  });
});
