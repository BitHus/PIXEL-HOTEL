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

const SMALL: ReadonlySet<EnemyKind> = new Set<EnemyKind>(['bat', 'ooze_bit', 'bite_book', 'glint_beetle', 'pebble_mite']);
const BIG: ReadonlySet<EnemyKind> = new Set<EnemyKind>(['bone_king', 'tomb_ram', 'lid_warden', 'rock_worm']);
/** 1 JAN: how high a foe's wind-up sounds (audio fight 'wind'): 1 = a big one, low; 3 = a small one, high. */
export function windPitch(kind: EnemyKind): 1 | 2 | 3 {
  return BIG.has(kind) ? 1 : SMALL.has(kind) ? 3 : 2;
}
