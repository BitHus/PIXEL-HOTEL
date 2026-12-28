// CRYPT 10 DEC BOSS BAR (draw only): the boss of the floor (the Bone King on round 2's last floor) as a HUD bar, once it is on
// screen. Reads the run, changes nothing.
import type { DungeonRun, EnemyKind } from '@pixel-hotel/shared';
import { bossLookOf } from './bossLook.ts';

/** The enemy kinds that get the boss bar, with their shown name. */
export const BOSS_NAMES: Partial<Record<EnemyKind, string>> = { bone_king: 'The Bone King' };

/** The living boss as { name, frac } when `shown(id)` says it is drawn on screen; else null. */
export function bossBar(run: Pick<DungeonRun, 'enemies'> & Partial<Pick<DungeonRun, 'seed' | 'watcher'>>, shown: (id: number) => boolean): { id: number; name: string; frac: number } | null {
  for (const e of run.enemies) {
    const name = e.kind === 'bone_king' ? bossLookOf(run).name : BOSS_NAMES[e.kind]; // 24 Dec: he may be drawn as The Last Pour
    if (!name || e.hp <= 0 || !shown(e.id)) continue;
    return { id: e.id, name, frac: Math.max(0, Math.min(1, e.hp / e.maxHp)) };
  }
  return null;
}
