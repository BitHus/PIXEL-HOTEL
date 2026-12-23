// PURE (caskLife.test.ts): WHEN A CASK STIRS (24 Dec, build list 65). A ripening cask lets go of a bubble now and then, a young one often, an old one
// seldom; one that is as good as its rack makes it is silent and its plate catches the light instead. Time and rng come in; nothing is a rule.
import type { CaskTier } from '@pixel-hotel/shared';

export interface LivingCask {
  rackUid: number;
  slot: number;
  tier: CaskTier;
  best: boolean;
  /** When it was filled: another batch in the same place starts again. */
  startedAt: number;
}
/** 'turn' = it just reached its next stage while you were here. */
export type CaskStir = LivingCask & { kind: 'plop' | 'glint' | 'turn' };

/** Seconds between two stirs of one cask [min, max]. */
export const STIR_GAP_S: Record<CaskTier | 'best', readonly [number, number]> = { fresh: [4, 8], aged: [7, 13], vintage: [12, 20], reserve: [12, 20], best: [7, 12] };

export class CaskLife {
  private readonly at = new Map<string, { wait: number; tier: CaskTier; startedAt: number }>();

  clear(): void {
    this.at.clear();
  }

  tick(dt: number, casks: readonly LivingCask[], rng: () => number): CaskStir[] {
    const out: CaskStir[] = [];
    const seen = new Set<string>();
    for (const c of casks) {
      const key = `${c.rackUid}:${c.slot}`;
      seen.add(key);
      const [lo, hi] = STIR_GAP_S[c.best ? 'best' : c.tier];
      const old = this.at.get(key);
      if (!old || old.startedAt !== c.startedAt) {
        // The first one comes soon after you walk in.
        this.at.set(key, { wait: 0.6 + rng() * lo, tier: c.tier, startedAt: c.startedAt });
        continue;
      }
      if (old.tier !== c.tier) {
        old.tier = c.tier;
        old.wait = lo + rng() * (hi - lo);
        out.push({ ...c, kind: 'turn' });
        continue;
      }
      old.wait -= dt;
      if (old.wait > 0) continue;
      old.wait = lo + rng() * (hi - lo);
      out.push({ ...c, kind: c.best ? 'glint' : 'plop' });
    }
    for (const key of [...this.at.keys()]) if (!seen.has(key)) this.at.delete(key);
    return out;
  }
}

/** How loud a cask sounds from `d` cells away: all of it next to you, a quarter across the room, nothing far off. */
export function caskNear(d: number): number {
  return d >= 9 ? 0 : Math.min(1, 1.15 - d * 0.125);
}
