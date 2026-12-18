// PURE (roomMusic.test.ts): D19 T1 THE ROOM PLAYS ALONG. A musical layer over the tavern jig that grows as the room fills: a lute strum
// (one guest), a tambourine (three), a second fiddle (five). Every note comes from the jig's own chords and sits on its step grid, so the
// layer can never clash with it. Parts join and leave with hysteresis (a guest getting up does not flap them) and each rests in part of the
// 16-bar tune, so it never wears. The Web Audio side is roomMusicPlayer.ts.
import { chordNotes, FORM_BARS, parseChords } from '../../audio/musicForm.ts';
import type { Track } from '../../audio/musicData.ts';

export type RoomPart = 'lute' | 'tambourine' | 'fiddle';
export const ROOM_PARTS: readonly RoomPart[] = ['lute', 'tambourine', 'fiddle'];

/** A part joins at crowd >= `on` and leaves below `off` (crowd 0..1 = audio3d crowd(): 6 seated guests = 1). */
export const ROOM_PART_CROWD: Record<RoomPart, { on: number; off: number }> = {
  lute: { on: 0.16, off: 0.08 },
  tambourine: { on: 0.49, off: 0.4 },
  fiddle: { on: 0.82, off: 0.65 },
};

/** The bars (0..15 of the form) a part plays in. */
export function partPlaysInBar(part: RoomPart, formBar: number): boolean {
  if (part === 'lute') return true;
  if (part === 'tambourine') return formBar >= 4; // the soft opening bars stay bare
  return formBar % 8 >= 4; // the fiddle answers in the second half of each 8-bar tune
}

/** The parts that play now, given those that played a moment ago. */
export function roomPartsFor(crowd: number, before: ReadonlySet<RoomPart>): Set<RoomPart> {
  const out = new Set<RoomPart>();
  for (const p of ROOM_PARTS) if (crowd >= (before.has(p) ? ROOM_PART_CROWD[p].off : ROOM_PART_CROWD[p].on)) out.add(p);
  return out;
}

export interface RoomNote {
  part: RoomPart;
  /** Absolute step of the looping grid. */
  step: number;
  /** Seconds-independent length in steps. */
  len: number;
  /** Pitch names, low to high (a strum rolls them); empty = the tambourine's jingle. */
  notes: string[];
  /** 0..1 accent. */
  vel: number;
}

/** The chord sounding at a step of the bar ("D+A" splits the bar). */
function chordAt(bar: readonly string[], inBar: number, stepsPerBar: number): string {
  return bar[Math.min(bar.length - 1, Math.floor((inBar * bar.length) / stepsPerBar))]!;
}

/** The layer's notes in the absolute steps [from, to) for every part (the player mutes the parts that are out). */
export function roomNotes(track: Track, from: number, to: number): RoomNote[] {
  const chords = parseChords(track);
  const spb = track.stepsPerBar;
  const beat = track.stepsPerBeat;
  const out: RoomNote[] = [];
  for (let step = Math.max(0, from); step < to; step++) {
    const absBar = Math.floor(step / spb);
    const formBar = absBar % FORM_BARS;
    const inBar = step % spb;
    const chord = chordAt(chords[absBar % chords.length]!, inBar, spb);
    // lute: a rolled chord on the first beat, a lighter two-note answer on the second beat of every other bar
    if (inBar === 0) out.push({ part: 'lute', step, len: beat, notes: chordNotes(chord, 4).slice(0, 3), vel: 1 });
    else if (inBar === beat && absBar % 2 === 1) out.push({ part: 'lute', step, len: beat, notes: chordNotes(chord, 4).slice(1, 3), vel: 0.6 });
    // tambourine: the jig's upbeats (the last step of each beat)
    if (inBar % beat === beat - 1 && partPlaysInBar('tambourine', formBar)) out.push({ part: 'tambourine', step, len: 1, notes: [], vel: inBar === spb - 1 ? 1 : 0.6 });
    // fiddle: one long chord tone per beat, third then fifth, so it moves with the harmony without a second tune
    if (inBar % beat === 0 && partPlaysInBar('fiddle', formBar)) {
      const t = chordNotes(chord, 4);
      out.push({ part: 'fiddle', step, len: beat, notes: [t[inBar === 0 ? 1 : 2]!], vel: inBar === 0 ? 1 : 0.8 });
    }
  }
  return out;
}
