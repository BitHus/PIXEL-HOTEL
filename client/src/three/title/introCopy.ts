// INTRO POLISH (ui 15 Dec): every word of the new-game path in one place (title -> character maker -> room -> arrival), short and
// warm, plus the pure timings of the arrival (camera glide, welcome line at reading pace). No DOM, no rules: tested in introCopy.test.ts.
import { readingMs } from '@pixel-hotel/shared';
import regularsData from '../../../../shared/data/regulars.json';

/** The words of the intro screens. Lines stay at most 8 words (FIRST HOUR rule), buttons at most 3. */
export const INTRO_TEXT = {
  titleTag: 'Your own cosy tavern awaits',
  play: 'Play',
  makerTitle: 'Make your character',
  step1: 'Step 1 of 2 · You',
  step2: 'Step 2 of 2 · Your room',
  nameLabel: 'Name',
  namePlaceholder: 'Your name',
  nameMissing: 'Pick a name first.',
  keepHint: 'The top and legs you pick are yours.',
  next: 'Next: your room',
  roomTitle: 'Pick your hotel room',
  roomSub: 'A room to build in later.',
  back: 'Back',
  go: 'Open my tavern',
} as const;

/** The regular who says the first warm line in the tavern (the first of regulars.json: Hob Wicket, the miller). */
export function welcomeSpeaker(): { name: string; role: string } {
  const r = (regularsData as { regulars: { name: string; role: string }[] }).regulars[0];
  return { name: r?.name ?? 'A regular', role: r?.role ?? '' };
}

/** Warm first lines; `{tavern}` = the tavern's name. Each at most 8 words with the name in. */
export const WELCOME_LINES: readonly string[] = [
  'Welcome to {tavern}! Smells like home already.',
  "So this is {tavern}! I'll be back.",
  '{tavern} is open! Save me a mug.',
];

/** The welcome line for this tavern; `pick` in 0..1 chooses the line (pass Math.random in the client). */
export function welcomeLine(tavern: string, pick: number): string {
  const i = Math.min(WELCOME_LINES.length - 1, Math.max(0, Math.floor(pick * WELCOME_LINES.length)));
  return (WELCOME_LINES[i] ?? WELCOME_LINES[0]!).replace('{tavern}', tavern);
}

/** How long the welcome bubble stays before it fades (reading pace, speaker name counted too), ms. */
export function welcomeMs(line: string): number {
  const s = welcomeSpeaker();
  return readingMs(`${s.name} ${line}`);
}

/** The arrival camera: start this much wider than the framed first view and glide in over `ms`; reduced motion = no glide. */
export interface ArrivalGlide {
  fromScale: number;
  ms: number;
  /** When the welcome bubble shows, ms after the arrival starts. */
  welcomeAtMs: number;
}
export const ARRIVAL_FROM_SCALE = 0.8;
export const ARRIVAL_GLIDE_MS = 1100;
export function arrivalGlide(reduced: boolean): ArrivalGlide {
  return reduced ? { fromScale: 1, ms: 0, welcomeAtMs: 400 } : { fromScale: ARRIVAL_FROM_SCALE, ms: ARRIVAL_GLIDE_MS, welcomeAtMs: ARRIVAL_GLIDE_MS + 200 };
}

/** The zoom scale (of the framed zoom) at `t` ms into the glide: ease-out cubic from fromScale to 1. */
export function glideScale(g: ArrivalGlide, t: number): number {
  if (g.ms <= 0 || t >= g.ms) return 1;
  const k = Math.max(0, t) / g.ms;
  const e = 1 - (1 - k) ** 3;
  return g.fromScale + (1 - g.fromScale) * e;
}
