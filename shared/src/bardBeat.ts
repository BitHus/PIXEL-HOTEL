// F4 BARD'S BEAT (ROADMAP 2.16d): a short, calm rhythm game in the tavern. PURE: no clock, no rng, no DOM; the client passes the time of every tap
// (ms since the song started). A tune is data (shared/data/bardTunes.json: tempo + notes as scale steps, original melodies only); every note is one tap.
// SKILL ONLY: nothing here touches the GameState, the ledger or a save; the best streak is a device pref (client prefs.bardBeatBest).
import tuneData from '../data/bardTunes.json';
import {
  BARD_APPROACH_MS,
  BARD_BPM_MAX,
  BARD_BPM_MIN,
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

/** Scale name -> the semitones of one octave. A step past the end goes up an octave, a negative step down. */
export const BARD_SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  pentatonic: [0, 2, 4, 7, 9],
} as const;
export type BardScale = keyof typeof BARD_SCALES;

export interface BardTune {
  id: string;
  name: string;
  /** Beats a minute. */
  bpm: number;
  /** MIDI note of scale step 0. */
  root: number;
  scale: BardScale;
  /** [beat, scale step, length in beats], in beat order. */
  notes: readonly (readonly [number, number, number])[];
  /** A9: the travelling bard teaches this tune (bardVisit.ts): it shows in Bard's Beat only once learned. */
  taught?: true;
}

/** One note of a song on the clock: when to tap and what sounds. */
export interface BardBeat {
  /** The beat's time, ms since the song started (the count-in comes first). */
  ms: number;
  step: number;
  hz: number;
  /** How long the note rings, ms. */
  lenMs: number;
}

export type BardJudge = 'perfect' | 'good' | 'miss';

export interface BardRun {
  /** One entry per beat of the song; null = not judged yet. */
  marks: readonly (BardJudge | null)[];
  streak: number;
  bestStreak: number;
  score: number;
  /** Every beat is judged. */
  over: boolean;
}

const isScale = (s: unknown): s is BardScale => typeof s === 'string' && s in BARD_SCALES;

/** The tunes, in menu order. Bad rows of the data are dropped (the test keeps the file clean). */
export function bardTunes(): BardTune[] {
  const out: BardTune[] = [];
  for (const t of (tuneData as { tunes: unknown[] }).tunes as Record<string, unknown>[]) {
    if (typeof t.id !== 'string' || typeof t.name !== 'string' || typeof t.bpm !== 'number' || typeof t.root !== 'number' || !isScale(t.scale) || !Array.isArray(t.notes)) continue;
    const notes = (t.notes as unknown[]).filter((n): n is [number, number, number] => Array.isArray(n) && n.length === 3 && n.every((v) => typeof v === 'number' && Number.isFinite(v)));
    if (notes.length === 0) continue;
    out.push({ id: t.id, name: t.name, bpm: t.bpm, root: t.root, scale: t.scale, notes, ...(t.taught === true ? { taught: true as const } : {}) });
  }
  return out;
}

export function bardTune(id: string): BardTune | null {
  return bardTunes().find((t) => t.id === id) ?? null;
}

/** Scale step -> pitch in Hz (equal temperament, A4 = 440). Step 0 = the root; steps wrap by octaves both ways. */
export function bardStepHz(root: number, scale: BardScale, step: number): number {
  const s = BARD_SCALES[scale];
  const n = s.length;
  const oct = Math.floor(step / n);
  const semi = s[step - oct * n]!;
  return 440 * 2 ** ((root + oct * 12 + semi - 69) / 12);
}

/** One beat of a tune in ms. */
export function bardBeatMs(tune: BardTune): number {
  return 60000 / tune.bpm;
}

/** A tune laid on the clock: the count-in (BARD_LEAD_IN_BEATS) first, then every note. */
export function bardBeats(tune: BardTune, leadInBeats: number = BARD_LEAD_IN_BEATS): BardBeat[] {
  const b = bardBeatMs(tune);
  return tune.notes.map(([beat, step, len]) => ({ ms: (leadInBeats + beat) * b, step, hz: bardStepHz(tune.root, tune.scale, step), lenMs: len * b }));
}

/** The count-in tick times of a tune, ms since the song started. */
export function bardLeadIn(tune: BardTune, leadInBeats: number = BARD_LEAD_IN_BEATS): number[] {
  const b = bardBeatMs(tune);
  return Array.from({ length: leadInBeats }, (_, i) => i * b);
}

/** When the song is over: the last note has rung out and its window has closed. */
export function bardSongMs(beats: readonly BardBeat[]): number {
  const last = beats[beats.length - 1];
  return last ? last.ms + Math.max(last.lenMs, BARD_GOOD_MS + BARD_LATE_SLACK_MS) : 0;
}

/**
 * THE JUDGE: a tap at `tapMs` against a beat at `beatMs`. Early side: BARD_PERFECT_MS / BARD_GOOD_MS. The LATE side of both windows is
 * BARD_LATE_SLACK_MS wider (screen, speaker and finger all run late, never early).
 */
export function judge(tapMs: number, beatMs: number): BardJudge {
  const d = tapMs - beatMs;
  if (d >= -BARD_PERFECT_MS && d <= BARD_PERFECT_MS + BARD_LATE_SLACK_MS) return 'perfect';
  if (d >= -BARD_GOOD_MS && d <= BARD_GOOD_MS + BARD_LATE_SLACK_MS) return 'good';
  return 'miss';
}

/** The last moment a tap still counts for a beat. */
export function bardWindowEnd(beatMs: number): number {
  return beatMs + BARD_GOOD_MS + BARD_LATE_SLACK_MS;
}

/** Points of one hit: the base plus a bonus that grows with the streak BEFORE this hit, capped. */
export function bardPoints(j: BardJudge, streakBefore: number): number {
  if (j === 'miss') return 0;
  const base = j === 'perfect' ? BARD_SCORE_PERFECT : BARD_SCORE_GOOD;
  return base + Math.min(BARD_STREAK_BONUS_MAX, Math.max(0, streakBefore) * BARD_STREAK_BONUS);
}

export function newBardRun(beats: readonly BardBeat[]): BardRun {
  return { marks: beats.map(() => null), streak: 0, bestStreak: 0, score: 0, over: beats.length === 0 };
}

function withMark(run: BardRun, i: number, j: BardJudge): BardRun {
  const marks = run.marks.slice();
  marks[i] = j;
  const hit = j !== 'miss';
  const streak = hit ? run.streak + 1 : 0;
  return { marks, streak, bestStreak: Math.max(run.bestStreak, streak), score: run.score + bardPoints(j, run.streak), over: marks.every((m) => m !== null) };
}

/** Time passes: every beat whose window closed without a tap is a miss (the streak ends). Call it every frame and before a tap. */
export function bardAdvance(run: BardRun, beats: readonly BardBeat[], nowMs: number): BardRun {
  let r = run;
  for (let i = 0; i < beats.length; i++) if (r.marks[i] === null && nowMs > bardWindowEnd(beats[i]!.ms)) r = withMark(r, i, 'miss');
  return r;
}

export interface BardTapResult {
  run: BardRun;
  /** 'stray' = the tap was near no open beat: nothing is scored, but the streak ends (mashing never keeps a streak). */
  judge: BardJudge | 'stray';
  /** The beat the tap hit, or -1. */
  index: number;
}

/** One tap at `tapMs`: it takes the first open beat whose window holds it. */
export function bardTap(run: BardRun, beats: readonly BardBeat[], tapMs: number): BardTapResult {
  const r = bardAdvance(run, beats, tapMs);
  if (r.over) return { run: r, judge: 'stray', index: -1 };
  for (let i = 0; i < beats.length; i++) {
    if (r.marks[i] !== null) continue;
    const j = judge(tapMs, beats[i]!.ms);
    if (j !== 'miss') return { run: withMark(r, i, j), judge: j, index: i };
    break; // beats are in time order: the first open one is the only candidate
  }
  return { run: { ...r, streak: 0 }, judge: 'stray', index: -1 };
}

export interface BardTally {
  perfect: number;
  good: number;
  miss: number;
  total: number;
}

export function bardTally(run: BardRun): BardTally {
  const t: BardTally = { perfect: 0, good: 0, miss: 0, total: run.marks.length };
  for (const m of run.marks) if (m) t[m] += 1;
  return t;
}

/** A PERFECT SONG: the run is over and every note was a perfect tap. */
export function bardPerfectSong(run: BardRun): boolean {
  return run.over && run.marks.length > 0 && run.marks.every((m) => m === 'perfect');
}

/** What seated guests do at this streak (look only): nothing, hum along, or clap. */
export function bardCrowd(streak: number): 'none' | 'hum' | 'clap' {
  return streak >= BARD_CLAP_STREAK ? 'clap' : streak >= BARD_HUM_STREAK ? 'hum' : 'none';
}

/** Where a cue is on its way to the ring: 0 = just entered the lane, 1 = on the beat, over 1 = past it. Under 0 = not in the lane yet. */
export function bardCueAt(beatMs: number, nowMs: number, approachMs: number = BARD_APPROACH_MS): number {
  return 1 - (beatMs - nowMs) / approachMs;
}

/** Records a streak: the new best and whether it beat the old one (a streak of 0 is no best). */
export function recordBardBest(best: number, streak: number): { best: number; isNewBest: boolean } {
  return streak > best ? { best: streak, isNewBest: true } : { best, isNewBest: false };
}

/** The chalk line in the panel and the Menu row. */
export function bardBestLine(best: number): string {
  return best > 0 ? `Best streak: ${best} note${best === 1 ? '' : 's'}` : 'No song yet. Play one!';
}

/** The words under the lane when a song ends. */
export function bardEndLine(run: BardRun, best: number, isNewBest: boolean): string {
  const t = bardTally(run);
  if (bardPerfectSong(run)) return `A perfect song! All ${t.total} notes.`;
  const hit = t.perfect + t.good;
  if (hit === 0) return 'The tune got away. Watch the ring and try again!';
  const head = `${hit} of ${t.total} notes, best streak ${run.bestStreak}.`;
  return isNewBest ? `${head} A new best!` : `${head} Your best is ${best}.`;
}

/** The tunes must keep these promises (the test runs it on the data): calm tempo, beat order, windows that never overlap. Returns the problems. */
export function bardTuneProblems(t: BardTune): string[] {
  const out: string[] = [];
  if (t.bpm < BARD_BPM_MIN || t.bpm > BARD_BPM_MAX) out.push(`${t.id}: bpm ${t.bpm} outside ${BARD_BPM_MIN}-${BARD_BPM_MAX}`);
  const minGap = 2 * BARD_GOOD_MS + BARD_LATE_SLACK_MS;
  const beats = bardBeats(t);
  for (let i = 1; i < beats.length; i++) {
    const gap = beats[i]!.ms - beats[i - 1]!.ms;
    if (gap <= 0) out.push(`${t.id}: note ${i} is not after note ${i - 1}`);
    else if (gap < minGap) out.push(`${t.id}: notes ${i - 1} and ${i} are ${Math.round(gap)} ms apart (under ${minGap})`);
  }
  for (const [beat, step, len] of t.notes) {
    if (beat < 0 || len <= 0) out.push(`${t.id}: bad note at beat ${beat}`);
    if (!Number.isInteger(step)) out.push(`${t.id}: step ${step} is not whole`);
  }
  return out;
}
