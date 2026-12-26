// ST3-3 NAMEPLATES: the pure rule of WHICH plates show and how opaque (no three.js, no DOM, no clock: `now` is passed in).
// Own plate never (play), players fade 6 -> 12 cells, NPCs and guests only on approach (3 cells) or for a few seconds after a tap
// ('All' shows them like players), a talking person has a chat bubble instead, at most NAMEPLATE_MAX, nearest first.
import { NAMEPLATE_FADE_END, NAMEPLATE_FADE_START, NAMEPLATE_MAX, NAMEPLATE_NPC_NEAR, NAMEPLATE_TAP_MS, type NameplateMode } from '@pixel-hotel/shared';

export interface PlateSubject {
  id: string;
  kind: 'self' | 'player' | 'npc';
  name: string;
  /** Distance from the own avatar, in build cells. */
  dist: number;
  /** ms (caller's clock) of the last tap on this one, or null. */
  tappedAt?: number | null;
  /** True while a chat bubble hangs over them. */
  talking?: boolean;
}

export interface PlateShow {
  id: string;
  alpha: number;
}

/** 1 inside `start`, 0 at `end`, linear between. */
export function fadeAlpha(dist: number, start = NAMEPLATE_FADE_START, end = NAMEPLATE_FADE_END): number {
  if (dist <= start) return 1;
  if (dist >= end) return 0;
  return (end - dist) / (end - start);
}

/** The plates to draw now, nearest first, at most NAMEPLATE_MAX, each with its alpha (> 0). */
export function pickPlates(subjects: readonly PlateSubject[], mode: NameplateMode, now: number): PlateShow[] {
  if (mode === 'off') return [];
  const out: (PlateShow & { dist: number })[] = [];
  for (const s of subjects) {
    if (s.kind === 'self' || s.talking || s.name === '') continue;
    let alpha: number;
    if (s.kind === 'player' || mode === 'all') alpha = fadeAlpha(s.dist);
    else {
      const tapped = s.tappedAt != null && now - s.tappedAt >= 0 && now - s.tappedAt < NAMEPLATE_TAP_MS;
      alpha = tapped ? fadeAlpha(s.dist) : s.dist <= NAMEPLATE_NPC_NEAR ? 1 : 0;
    }
    if (alpha > 0.02) out.push({ id: s.id, alpha, dist: s.dist });
  }
  out.sort((a, b) => a.dist - b.dist || (a.id < b.id ? -1 : 1));
  // Between two stalls: only the nearest one tells its name (one text at a time, 26 Dec).
  const npc = new Set(subjects.filter((s) => s.kind === 'npc').map((s) => s.id));
  const first = out.find((o) => npc.has(o.id))?.id;
  return (mode === 'all' ? out : out.filter((o) => !npc.has(o.id) || o.id === first)).slice(0, NAMEPLATE_MAX).map(({ id, alpha }) => ({ id, alpha }));
}
