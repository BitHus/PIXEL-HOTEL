// D3 / F3 FISH FIGHT STYLES (owner 14 Dec: "every fish fights differently"; docs/PLAN-DEPTH-14DEC.md F3). Pure, no rng of its own.
//
//   A hooked fish fights in the style of its family (fish.json `family`):
//   - HEAVY (pond: perch, loach, carp, catfish): slow and steady; now and then a long PULL up the bar (strainMin..strainMax ms).
//   - DARTING (river: mudfin, minnow, dace, pike): quick, jinky; short DASHES either way.
//   - DIVING (deep: trout, eels, sturgeon, the old barbel): now and then PLUNGES to the far end of the bar, too fast to follow, then surges back.
//   During a strain move (pull / dash / dive) holding the box strains the line: the TENSION rises (FISH_FIGHT rise x rank x size);
//   letting go eases it (FISH_TENSION_EASE). Full tension = the line SNAPS (the fish escapes). So the skill is letting go at the
//   right moment: through a long pull, between dashes, the moment it dives. LET IT RUN: while let go during a strain move the catch
//   bar drains slower (FISH_SLACK_DRAIN), so letting it run is the right move, not a loss. Things (boot, shell...) have no style: no tension.
//   fishing.ts runs it; kill switch FISH_FIGHT_ENABLED (checked at the hook). The client shows the tension as the line colour only.
import { FISH_FIGHT, FISH_FIGHT_ENABLED, FISH_SLACK_DRAIN, FISH_TAP_STRAIN_S, FISH_TENSION_EASE, FISH_TENSION_EASE_HELD, FISH_TENSION_RANK } from './config.ts';
import { CATCH_TYPES } from './fish.ts';
import type { Rank } from './types.ts';

export type FightStyle = keyof typeof FISH_FIGHT;
export const FIGHT_STYLES: readonly FightStyle[] = ['heavy', 'dart', 'dive'];

/** The swim mood of each style's strain move (fishing.ts FishMood). */
export const STRAIN_MOOD = { heavy: 'pull', dart: 'burst', dive: 'dive' } as const satisfies Record<FightStyle, string>;

/**
 * The style of a catch id: pond first = heavy (the catfish too), any deep = dive (trout, eels, sturgeon, barbel), river = dart; a thing
 * or an unknown id = none (it fights as before, no tension).
 */
export function fightStyleOf(catchId: string): FightStyle | undefined {
  const c = CATCH_TYPES.find((x) => x.id === catchId);
  if (!c || c.kind !== 'fish' || !c.family?.length) return undefined;
  if (c.family[0] === 'pond') return 'heavy';
  if (c.family.includes('deep')) return 'dive';
  return 'dart';
}

/** The style a session gets at the hook (undefined while FISH_FIGHT_ENABLED is off). */
export function sessionFightStyle(catchId: string, enabled = FISH_FIGHT_ENABLED): FightStyle | undefined {
  return enabled ? fightStyleOf(catchId) : undefined;
}

/** True while the fish is in its style's strain move (holding now strains the line). */
export function straining(style: FightStyle | undefined, mood: string | undefined): boolean {
  return style !== undefined && mood === STRAIN_MOOD[style];
}

/** LET IT RUN: the drain factor of the catch bar: FISH_SLACK_DRAIN while the box is let go during a strain move, else 1. */
export function slackDrain(style: FightStyle | undefined, mood: string | undefined, held: boolean): number {
  return !held && straining(style, mood) ? FISH_SLACK_DRAIN : 1;
}

/** Tension per second while held through a strain move. `scale` = the Reel master skill (drainScale, absent = 1). */
export function tensionRise(style: FightStyle, rank: Rank, power = 1, scale = 1): number {
  return FISH_FIGHT[style].rise * FISH_TENSION_RANK[rank] * power * scale;
}

/** FISHING LADDER: how long (s) the line holds while you keep holding through a rare fish's long pull; `lineHold` = the rod's (gear.ts). */
export const pullHoldS = (lineHold = 1): number => lineHold / tensionRise('heavy', 'rare');

/** One tick of the line tension (0..1): up while held through a strain move, down otherwise (faster when let go). */
export function tensionStep(tension: number, o: { style: FightStyle; rank: Rank; mood: string | undefined; held: boolean; power?: number; scale?: number }, dtS: number): number {
  const up = o.held && straining(o.style, o.mood);
  const next = up ? tension + tensionRise(o.style, o.rank, o.power, o.scale) * dtS : tension - (o.held ? FISH_TENSION_EASE_HELD : FISH_TENSION_EASE) * dtS;
  return Math.max(0, Math.min(1, next));
}

/** A tap kick during a strain move strains the line a little (FISH_TAP_STRAIN_S of holding). */
export function tensionTap(tension: number, o: { style: FightStyle; rank: Rank; mood: string | undefined; power?: number; scale?: number }): number {
  if (!straining(o.style, o.mood)) return tension;
  return Math.min(1, tension + tensionRise(o.style, o.rank, o.power, o.scale) * FISH_TAP_STRAIN_S);
}
