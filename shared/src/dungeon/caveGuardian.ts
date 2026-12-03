// GP3-8 CAVE GUARDIAN (docs/RESEARCH-GAMEPLAY-3DEC.md): every CAVE_GUARDIAN_EVERY-th mine depth a skeleton with more hp stands by the ladder rock
// (caveGen.ts places it, DigState.guardian). While it lives the rock cannot be dug (mineStep). Three fixed phases by hp left: phase 2 and 3
// each call CAVE_GUARDIAN_ADDS slimes next to it (guardianStep, once per phase). Its reward is ONE roll of the existing skeleton loot table,
// dropped on the ground when it falls (step.ts kill): materials only, no gems, no gold (no new faucet). Pure: no clock, no random of its own.

import { CAVE_GUARDIAN_ADDS, CAVE_GUARDIAN_PHASE_AT } from '../config.ts';
import { makeEnemy } from './layoutCommon.ts';
import type { DungeonRun, Enemy } from './run.ts';

/** The phase (1..3) for the hp left: above 2/3 = 1, above 1/3 = 2, else 3. */
export function guardianPhase(hp: number, maxHp: number): 1 | 2 | 3 {
  const f = maxHp > 0 ? hp / maxHp : 0;
  return f > CAVE_GUARDIAN_PHASE_AT[0] ? 1 : f > CAVE_GUARDIAN_PHASE_AT[1] ? 2 : 3;
}

/** The living guardian of this floor, or undefined (none on this depth, or it fell). */
export function livingGuardian(r: DungeonRun): Enemy | undefined {
  const g = r.dig?.guardian;
  return g && !g.done ? r.enemies.find((e) => e.id === g.id) : undefined;
}

/** True while the ladder rock is shut by a living guardian. */
export const guardianBlocksLadder = (r: DungeonRun): boolean => livingGuardian(r) !== undefined;

/** Advances the guardian's phase from its hp; entering a new phase calls CAVE_GUARDIAN_ADDS slimes beside it (never in a wall). */
export function guardianStep(r: DungeonRun): void {
  const d = r.dig;
  const g = d?.guardian;
  const e = livingGuardian(r);
  if (!d || !g || !e) return;
  const next = guardianPhase(e.hp, e.maxHp);
  if (next === 1 || next <= g.phase) return;
  g.phase = next;
  let id = r.enemies.reduce((m, x) => Math.max(m, x.id), 0) + 1;
  for (let i = 0; i < CAVE_GUARDIAN_ADDS; i++) {
    const a = (i / CAVE_GUARDIAN_ADDS) * Math.PI * 2 + Math.PI / 4;
    const spots = [{ x: e.x + Math.cos(a) * 28, y: e.y + Math.sin(a) * 28 }, { x: e.x, y: e.y }];
    const at = spots.find((p) => r.map.blocks[Math.floor(p.y / 32) * r.map.cols + Math.floor(p.x / 32)] === 'floor') ?? spots[1]!;
    r.enemies.push({ ...makeEnemy(id++, 'slime', r.floor, at.x, at.y), cooldownMs: 600 });
  }
  r.events.push({ t: 'guardian_phase', phase: next });
}
