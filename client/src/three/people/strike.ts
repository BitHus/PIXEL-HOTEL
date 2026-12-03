// O20 TOOL STRIKE TIMING (pure, no three.js): one strike of a tool (pickaxe, axe, shovel) or the fist = WIND-UP (raise over the
// shoulder, eases out) -> STRIKE (fast, eases in) -> IMPACT (hold + a small recoil; the crack / chip effect plays at its start) ->
// RETURN (back to the hold pose). The whole strike fits the tool's cooldown, so a held press loops strike after strike with no
// pop back to idle between hits (the return ends in the pose the next wind-up starts from).

/** The full-length phases (ms): 410 ms in all. Shorter cooldowns squeeze wind-up and return first. */
export const STRIKE_FULL = { windup: 120, strike: 80, impact: 60, back: 150 } as const;
/** The strike and impact never go below these (ms), so the hit always reads. */
const STRIKE_MIN = 60;
const IMPACT_MIN = 40;
/** Reduced motion: one short nudge of this length (ms), at this share of the full swing. */
export const STRIKE_NUDGE_MS = 160;
export const STRIKE_NUDGE_AMP = 0.22;

export interface StrikeTiming {
  windup: number;
  strike: number;
  impact: number;
  back: number;
  /** Sum of the four (ms) = the length asked for (never more). */
  total: number;
  /** Ms from the start to the impact (wind-up + strike): when the effect should show. */
  hitMs: number;
}

export type StrikePhase = 'windup' | 'strike' | 'impact' | 'back' | 'done';

/** The four phases fitted into `totalMs` (a tool's cooldown: blocks 250, rock and tree 400). */
export function strikeTiming(totalMs: number): StrikeTiming {
  const full = STRIKE_FULL.windup + STRIKE_FULL.strike + STRIKE_FULL.impact + STRIKE_FULL.back;
  const total = Math.max(STRIKE_MIN + IMPACT_MIN + 20, Math.min(full, totalMs));
  const s = total / full;
  const strike = Math.max(STRIKE_MIN, Math.round(STRIKE_FULL.strike * s));
  const impact = Math.max(IMPACT_MIN, Math.round(STRIKE_FULL.impact * s));
  const rest = total - strike - impact;
  const windup = Math.round((rest * STRIKE_FULL.windup) / (STRIKE_FULL.windup + STRIKE_FULL.back));
  const back = rest - windup;
  return { windup, strike, impact, back, total, hitMs: windup + strike };
}

/** The share of the strike (0..1) at which the tool lands. */
export function strikeHitFraction(t: StrikeTiming): number {
  return t.hitMs / t.total;
}

/** Which phase `ms` after the start falls in, and how far through it (k 0..1, not eased). */
export function strikePhase(ms: number, t: StrikeTiming): { phase: StrikePhase; k: number } {
  if (ms < 0) return { phase: 'windup', k: 0 };
  let at = ms;
  for (const phase of ['windup', 'strike', 'impact', 'back'] as const) {
    const d = t[phase];
    if (at < d) return { phase, k: d > 0 ? at / d : 1 };
    at -= d;
  }
  return { phase: 'done', k: 1 };
}

const smooth = (k: number): number => k * k * (3 - 2 * k);
/** Eases per phase: wind-up eases out (a quick lift that settles at the top), the strike eases IN (accelerates into the hit),
 * the impact is a short recoil, the return is smooth. */
export function strikeEase(phase: StrikePhase, k: number): number {
  const c = Math.min(1, Math.max(0, k));
  if (phase === 'windup') return 1 - (1 - c) * (1 - c);
  if (phase === 'strike') return c * c * c;
  return smooth(c);
}

/** Waits until the impact (ms from now); 0 or less = at once. For a hit flow: start the strike, await this, then show the effect. */
export function waitImpact(ms: number): Promise<void> {
  return ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve();
}
