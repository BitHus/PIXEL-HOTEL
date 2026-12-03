import { describe, expect, it } from 'vitest';
import {
  BARD_SCALES,
  bardAdvance,
  bardBeatMs,
  bardBeats,
  bardBestLine,
  bardCrowd,
  bardCueAt,
  bardEndLine,
  bardLeadIn,
  bardPerfectSong,
  bardPoints,
  bardSongMs,
  bardStepHz,
  bardTally,
  bardTap,
  bardTune,
  bardTuneProblems,
  bardTunes,
  bardWindowEnd,
  judge,
  newBardRun,
  recordBardBest,
  type BardBeat,
  type BardRun,
} from './bardBeat.ts';
import {
  BARD_APPROACH_MS,
  BARD_CLAP_STREAK,
  BARD_GOOD_MS,
  BARD_HUM_STREAK,
  BARD_LATE_SLACK_MS,
  BARD_LEAD_IN_BEATS,
  BARD_PERFECT_MS,
  BARD_SCORE_GOOD,
  BARD_SCORE_PERFECT,
  BARD_STREAK_BONUS,
  BARD_STREAK_BONUS_MAX,
} from './config/bardBeat.ts';

const beatsAt = (...ms: number[]): BardBeat[] => ms.map((m) => ({ ms: m, step: 0, hz: 440, lenMs: 400 }));

describe('bard tunes (data)', () => {
  it('has a few tunes with unique ids and names', () => {
    const tunes = bardTunes();
    expect(tunes.length).toBeGreaterThanOrEqual(3);
    expect(new Set(tunes.map((t) => t.id)).size).toBe(tunes.length);
    expect(new Set(tunes.map((t) => t.name)).size).toBe(tunes.length);
    for (const t of tunes) expect(t.name.length).toBeLessThanOrEqual(20);
  });

  it('every tune is calm, in beat order and its tap windows never overlap', () => {
    for (const t of bardTunes()) expect(bardTuneProblems(t)).toEqual([]);
  });

  it('every tune is short: 12 to 24 notes, under 30 s with the count-in', () => {
    for (const t of bardTunes()) {
      expect(t.notes.length).toBeGreaterThanOrEqual(12);
      expect(t.notes.length).toBeLessThanOrEqual(24);
      expect(bardSongMs(bardBeats(t))).toBeLessThan(30000);
    }
  });

  it('no two tunes share a melody', () => {
    const keys = bardTunes().map((t) => t.notes.map((n) => `${n[1]}:${n[2]}`).join(','));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('finds a tune by id', () => {
    expect(bardTune('hearth_hum')?.name).toBe('Hearth Hum');
    expect(bardTune('nope')).toBeNull();
  });

  it('flags a tune that is too fast or too dense', () => {
    const t = { ...bardTunes()[0]!, id: 'x', bpm: 200 };
    expect(bardTuneProblems(t).length).toBeGreaterThan(0);
    const dense = { ...bardTunes()[0]!, id: 'y', notes: [[0, 0, 1], [0.25, 1, 1]] as const };
    expect(bardTuneProblems(dense).some((p) => p.includes('apart'))).toBe(true);
  });
});

describe('pitch and clock', () => {
  it('turns scale steps into pitches', () => {
    expect(bardStepHz(69, 'major', 0)).toBeCloseTo(440, 6);
    expect(bardStepHz(69, 'major', 7)).toBeCloseTo(880, 6);
    expect(bardStepHz(69, 'major', -7)).toBeCloseTo(220, 6);
    expect(bardStepHz(69, 'major', 2)).toBeCloseTo(440 * 2 ** (4 / 12), 6);
    expect(bardStepHz(69, 'major', -1)).toBeCloseTo(440 * 2 ** (-1 / 12), 6);
    expect(bardStepHz(60, 'pentatonic', 5)).toBeCloseTo(bardStepHz(60, 'pentatonic', 0) * 2, 6);
    for (const s of Object.values(BARD_SCALES)) expect([...s]).toEqual([...s].sort((a, b) => a - b));
  });

  it('lays a tune on the clock after the count-in', () => {
    const t = bardTunes()[0]!;
    const b = bardBeatMs(t);
    const beats = bardBeats(t);
    expect(beats.length).toBe(t.notes.length);
    expect(beats[0]!.ms).toBeCloseTo((BARD_LEAD_IN_BEATS + t.notes[0]![0]) * b, 6);
    expect(beats[0]!.lenMs).toBeCloseTo(t.notes[0]![2] * b, 6);
    expect(bardLeadIn(t)).toEqual(Array.from({ length: BARD_LEAD_IN_BEATS }, (_, i) => i * b));
    expect(bardSongMs(beats)).toBeGreaterThan(beats[beats.length - 1]!.ms);
    expect(bardSongMs([])).toBe(0);
  });

  it('is deterministic', () => {
    const t = bardTunes()[1]!;
    expect(bardBeats(t)).toEqual(bardBeats(t));
  });

  it('places a cue on its way to the ring', () => {
    expect(bardCueAt(5000, 5000)).toBe(1);
    expect(bardCueAt(5000, 5000 - BARD_APPROACH_MS)).toBe(0);
    expect(bardCueAt(5000, 5000 - BARD_APPROACH_MS / 2)).toBeCloseTo(0.5, 6);
    expect(bardCueAt(5000, 5100)).toBeGreaterThan(1);
    expect(bardCueAt(5000, 0)).toBeLessThan(0);
  });
});

describe('judge', () => {
  it('perfect on the beat and inside the perfect window', () => {
    expect(judge(1000, 1000)).toBe('perfect');
    expect(judge(1000 - BARD_PERFECT_MS, 1000)).toBe('perfect');
    expect(judge(1000 + BARD_PERFECT_MS, 1000)).toBe('perfect');
  });

  it('good outside perfect, inside the good window', () => {
    expect(judge(1000 - BARD_PERFECT_MS - 1, 1000)).toBe('good');
    expect(judge(1000 - BARD_GOOD_MS, 1000)).toBe('good');
  });

  it('miss outside the windows', () => {
    expect(judge(1000 - BARD_GOOD_MS - 1, 1000)).toBe('miss');
    expect(judge(1000 + BARD_GOOD_MS + BARD_LATE_SLACK_MS + 1, 1000)).toBe('miss');
  });

  it('is latency tolerant: the late side is wider than the early side', () => {
    expect(BARD_LATE_SLACK_MS).toBeGreaterThan(0);
    expect(judge(1000 + BARD_PERFECT_MS + BARD_LATE_SLACK_MS, 1000)).toBe('perfect');
    expect(judge(1000 - BARD_PERFECT_MS - BARD_LATE_SLACK_MS, 1000)).not.toBe('perfect');
    expect(judge(1000 + BARD_GOOD_MS + BARD_LATE_SLACK_MS, 1000)).toBe('good');
    expect(judge(1000 - BARD_GOOD_MS - BARD_LATE_SLACK_MS, 1000)).toBe('miss');
    expect(bardWindowEnd(1000)).toBe(1000 + BARD_GOOD_MS + BARD_LATE_SLACK_MS);
  });

  it('the windows are generous but ordered', () => {
    expect(BARD_PERFECT_MS).toBeGreaterThanOrEqual(50);
    expect(BARD_GOOD_MS).toBeGreaterThan(BARD_PERFECT_MS);
  });
});

describe('run: streak and score', () => {
  it('scores hits with a capped streak bonus', () => {
    expect(bardPoints('miss', 9)).toBe(0);
    expect(bardPoints('perfect', 0)).toBe(BARD_SCORE_PERFECT);
    expect(bardPoints('good', 0)).toBe(BARD_SCORE_GOOD);
    expect(bardPoints('good', 2)).toBe(BARD_SCORE_GOOD + 2 * BARD_STREAK_BONUS);
    expect(bardPoints('perfect', 999)).toBe(BARD_SCORE_PERFECT + BARD_STREAK_BONUS_MAX);
  });

  it('a tap on each beat builds the streak and ends the song', () => {
    const beats = beatsAt(1000, 2000, 3000);
    let run: BardRun = newBardRun(beats);
    const a = bardTap(run, beats, 1010);
    expect(a.judge).toBe('perfect');
    expect(a.index).toBe(0);
    run = a.run;
    const b = bardTap(run, beats, 2000 + BARD_PERFECT_MS + BARD_LATE_SLACK_MS + 5);
    expect(b.judge).toBe('good');
    run = b.run;
    expect(run.streak).toBe(2);
    expect(run.over).toBe(false);
    run = bardTap(run, beats, 3000).run;
    expect(run.streak).toBe(3);
    expect(run.bestStreak).toBe(3);
    expect(run.over).toBe(true);
    expect(run.score).toBe(BARD_SCORE_PERFECT + (BARD_SCORE_GOOD + BARD_STREAK_BONUS) + (BARD_SCORE_PERFECT + 2 * BARD_STREAK_BONUS));
    expect(bardTally(run)).toEqual({ perfect: 2, good: 1, miss: 0, total: 3 });
    expect(bardPerfectSong(run)).toBe(false);
  });

  it('a beat that passes untapped is a miss and ends the streak, the best streak stays', () => {
    const beats = beatsAt(1000, 2000, 3000, 4000);
    let run = newBardRun(beats);
    run = bardTap(run, beats, 1000).run;
    run = bardTap(run, beats, 2000).run;
    expect(run.streak).toBe(2);
    run = bardAdvance(run, beats, bardWindowEnd(3000)); // the window is still open at its end
    expect(run.marks[2]).toBeNull();
    run = bardAdvance(run, beats, bardWindowEnd(3000) + 1);
    expect(run.marks[2]).toBe('miss');
    expect(run.streak).toBe(0);
    expect(run.bestStreak).toBe(2);
    run = bardTap(run, beats, 4000).run;
    expect(run.streak).toBe(1);
    expect(run.over).toBe(true);
  });

  it('a stray tap scores nothing, takes no note, and ends the streak', () => {
    const beats = beatsAt(1000, 2000);
    let run = bardTap(newBardRun(beats), beats, 1000).run;
    const s = bardTap(run, beats, 1500);
    expect(s.judge).toBe('stray');
    expect(s.index).toBe(-1);
    expect(s.run.score).toBe(run.score);
    expect(s.run.streak).toBe(0);
    expect(s.run.marks[1]).toBeNull();
    run = bardTap(s.run, beats, 2000).run;
    expect(run.marks[1]).toBe('perfect');
  });

  it('a tap after a beat was lost goes to the next beat, never to the lost one', () => {
    const beats = beatsAt(1000, 1000 + 2 * BARD_GOOD_MS + BARD_LATE_SLACK_MS);
    const r = bardTap(newBardRun(beats), beats, beats[1]!.ms - BARD_GOOD_MS + 1);
    // Beat 0's window closed just before this tap, so it is a miss and the tap is beat 1's (early, good).
    expect(r.index).toBe(1);
    expect(r.judge).toBe('good');
    expect(r.run.marks[0]).toBe('miss');
    const late = bardTap(newBardRun(beats), beats, beats[1]!.ms);
    expect(late.index).toBe(1);
    expect(late.run.marks[0]).toBe('miss');
  });

  it('mashing never keeps a streak', () => {
    const t = bardTunes()[0]!;
    const beats = bardBeats(t);
    let run = newBardRun(beats);
    for (let ms = 0; ms < bardSongMs(beats) + 500; ms += 60) run = bardTap(run, beats, ms).run;
    run = bardAdvance(run, beats, bardSongMs(beats) + 1000);
    expect(run.over).toBe(true);
    expect(run.bestStreak).toBeLessThanOrEqual(2);
  });

  it('a perfect song: every note of every tune tapped on the beat', () => {
    for (const t of bardTunes()) {
      const beats = bardBeats(t);
      let run = newBardRun(beats);
      for (const b of beats) run = bardTap(run, beats, b.ms).run;
      expect(bardPerfectSong(run)).toBe(true);
      expect(run.bestStreak).toBe(beats.length);
      expect(bardEndLine(run, 0, true)).toContain('perfect song');
    }
  });

  it('taps after the song is over change nothing', () => {
    const beats = beatsAt(1000);
    const run = bardTap(newBardRun(beats), beats, 1000).run;
    const after = bardTap(run, beats, 1010);
    expect(after.judge).toBe('stray');
    expect(after.run).toEqual(run);
    expect(newBardRun([]).over).toBe(true);
  });

  it('never mutates the run it was given', () => {
    const beats = beatsAt(1000, 2000);
    const run = newBardRun(beats);
    const copy = JSON.parse(JSON.stringify(run));
    bardTap(run, beats, 1000);
    bardAdvance(run, beats, 9999);
    expect(run).toEqual(copy);
  });
});

describe('crowd, best and lines', () => {
  it('guests hum on a good streak and clap on a long one', () => {
    expect(bardCrowd(0)).toBe('none');
    expect(bardCrowd(BARD_HUM_STREAK - 1)).toBe('none');
    expect(bardCrowd(BARD_HUM_STREAK)).toBe('hum');
    expect(bardCrowd(BARD_CLAP_STREAK - 1)).toBe('hum');
    expect(bardCrowd(BARD_CLAP_STREAK)).toBe('clap');
    expect(BARD_CLAP_STREAK).toBeGreaterThan(BARD_HUM_STREAK);
  });

  it('records a best streak only when it beats the old one', () => {
    expect(recordBardBest(0, 0)).toEqual({ best: 0, isNewBest: false });
    expect(recordBardBest(0, 3)).toEqual({ best: 3, isNewBest: true });
    expect(recordBardBest(5, 5)).toEqual({ best: 5, isNewBest: false });
    expect(recordBardBest(5, 9)).toEqual({ best: 9, isNewBest: true });
  });

  it('writes the chalk and end lines', () => {
    expect(bardBestLine(0)).toBe('No song yet. Play one!');
    expect(bardBestLine(1)).toBe('Best streak: 1 note');
    expect(bardBestLine(12)).toBe('Best streak: 12 notes');
    const beats = beatsAt(1000, 2000, 3000);
    const none = bardAdvance(newBardRun(beats), beats, 99999);
    expect(bardEndLine(none, 4, false)).toContain('try again');
    let run = bardTap(newBardRun(beats), beats, 1000).run;
    run = bardAdvance(run, beats, 99999);
    expect(bardEndLine(run, 4, false)).toBe('1 of 3 notes, best streak 1. Your best is 4.');
    expect(bardEndLine(run, 1, true)).toBe('1 of 3 notes, best streak 1. A new best!');
  });
});
