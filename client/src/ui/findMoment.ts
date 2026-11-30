// FIND MOMENT (owner 30 Nov, docs/RESEARCH-DROPS-RARITY.md ideas 2 and 3): a rare or better find gets a short moment.
// rare = a soft chime + a small silver sparkle; ultra rare = a brighter chime + a gold sparkle; legendary = the LEGENDARY banner
// (gainPopups/bigFind) + a 0.25 s slow-down of the scene animation + a rainbow burst. Common stays silent.
// DRAW ONLY: the slow-down is a factor the 3D frame loop multiplies its animation dt by (findSlowScale); rules, the shop clock
// and input never wait for it. The sound goes through a hook the 3D audio module installs (ui/ never imports three/).
// Settings 'Find effects' (device pref, default on) and prefers-reduced-motion (no slow-down, no burst; the chime stays).

import type { Rank } from '@pixel-hotel/shared';
import { loadPrefs, savePrefs } from '../api/prefs.ts';
import { browserStorage } from '../api/saveStorage.ts';
import { el } from './dom.ts';

/** How long the legendary slow-down lasts (ms) and how slow the scene runs during it. */
export const FIND_SLOW_MS = 250;
export const FIND_SLOW_FACTOR = 0.2;
/** Minimum gap between two moments of the same or lower rank (ms): a pile of finds is one moment, not a barrage. */
export const FIND_GAP_MS = 350;

let soundHook: ((rank: Rank) => void) | null = null;
let slowUntil = 0;
let lastAt = -Infinity;
let lastRank = 0;
let enabledNow: boolean | null = null;

const ORDER: Rank[] = ['common', 'rare', 'ultra_rare', 'legendary'];

/** The 3D audio module installs the chime player here. */
export function setFindSound(f: (rank: Rank) => void): void {
  soundHook = f;
}

/** Device pref 'Find effects' (api/prefs.ts findEffects, default on). Read once and cached; storage errors never throw. */
export function findEffectsOn(): boolean {
  if (enabledNow !== null) return enabledNow;
  enabledNow = loadPrefs(browserStorage()).findEffects;
  return enabledNow;
}

/** Sets the device pref. Callers that hold their own Prefs object (the 3D audio menu) must also set its findEffects. */
export function setFindEffects(on: boolean): void {
  enabledNow = on;
  const storage = browserStorage();
  const prefs = loadPrefs(storage);
  prefs.findEffects = on;
  savePrefs(storage, prefs);
}

export function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Is this rank worth a moment (rare and above)? */
export function isFindRank(rank: Rank): boolean {
  return rank !== 'common';
}

/** Pure: the animation speed factor at `now` (1 normally, FIND_SLOW_FACTOR during a legendary slow-down). */
export function slowFactor(now: number, until: number): number {
  return now < until ? FIND_SLOW_FACTOR : 1;
}

/** The factor the frame loop multiplies its animation dt by (draw only). */
export function findSlowScale(now: number = performance.now()): number {
  return slowFactor(now, slowUntil);
}

/** Pure rate limit: may a moment of rank index `r` play now? A higher rank always may. */
export function findAllowed(r: number, now: number, lastTime: number, lastR: number): boolean {
  return r > lastR || now - lastTime >= FIND_GAP_MS;
}

/** The burst's look per rank: particle count and colours (rainbow for legendary). */
export const BURST: Record<'rare' | 'ultra_rare' | 'legendary', { n: number; colors: readonly string[] }> = {
  rare: { n: 6, colors: ['#e8eef6', '#b4becb', '#ffffff'] },
  ultra_rare: { n: 9, colors: ['#ffd23f', '#fff0a0', '#f0a30a'] },
  legendary: { n: 16, colors: ['#ff4d4d', '#ffb020', '#f6e84a', '#4ade80', '#38bdf8', '#a78bfa', '#f472b6'] },
};

/** Plays the sound and the slow-down for the best find rank; returns the rank to burst (or null: nothing to draw). */
export function findMoment(rank: Rank, now: number = performance.now()): Rank | null {
  if (!isFindRank(rank) || !findEffectsOn()) return null;
  const r = ORDER.indexOf(rank);
  if (!findAllowed(r, now, lastAt, lastRank)) return null;
  lastAt = now;
  lastRank = r;
  soundHook?.(rank);
  if (reducedMotion()) return null;
  if (rank === 'legendary') slowUntil = now + FIND_SLOW_MS;
  return rank;
}

/** A short burst of little squares around a screen point (CSS px) inside `layer`; removes itself. Pointer-transparent. */
export function spawnBurst(layer: HTMLElement, at: { x: number; y: number }, rank: Rank): void {
  if (rank === 'common') return;
  const spec = BURST[rank];
  const box = el('div', `find-burst find-burst-${rank}`);
  box.style.left = `${Math.round(at.x)}px`;
  box.style.top = `${Math.round(at.y)}px`;
  for (let i = 0; i < spec.n; i++) {
    const a = (i / spec.n) * Math.PI * 2 + (i % 2) * 0.3;
    const d = 26 + (i % 3) * 12;
    const p = el('span', 'find-spark');
    p.style.setProperty('--dx', `${Math.round(Math.cos(a) * d)}px`);
    p.style.setProperty('--dy', `${Math.round(Math.sin(a) * d - 8)}px`);
    p.style.background = spec.colors[i % spec.colors.length]!;
    box.append(p);
  }
  layer.appendChild(box);
  window.setTimeout(() => box.remove(), 1000);
}
