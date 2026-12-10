// CRYPT 10 DEC BOSS BAR (draw only): the boss of the floor (the Bone King on round 2's last floor) as a HUD bar, once it is on
// screen. Reads the run, changes nothing.
import type { DungeonRun, EnemyKind } from '@pixel-hotel/shared';

/** The enemy kinds that get the boss bar, with their shown name. */
export const BOSS_NAMES: Partial<Record<EnemyKind, string>> = { bone_king: 'The Bone King' };

/** The living boss as { name, frac } when `shown(id)` says it is drawn on screen; else null. */
export function bossBar(run: Pick<DungeonRun, 'enemies'>, shown: (id: number) => boolean): { id: number; name: string; frac: number } | null {
  for (const e of run.enemies) {
    const name = BOSS_NAMES[e.kind];
    if (!name || e.hp <= 0 || !shown(e.id)) continue;
    return { id: e.id, name, frac: Math.max(0, Math.min(1, e.hp / e.maxHp)) };
  }
  return null;
}
