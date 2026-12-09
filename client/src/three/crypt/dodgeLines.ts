// L7 DODGE ENEMIES, the draw PLAN (pure, no three.js): what lies on the floor right now, from the run state. Each tell has its own
// SHAPE so it never reads by colour alone: the bowman's AIM line is DASHED (thin while it follows you, thick with a diamond head once
// locked), a beam's WARNING line is SOLID and thin with diamond beads that grows as it charges, a burning BEAM is a wide solid bar.
// Units = dungeon blocks (px / DUNGEON_BLOCK). No rule here: every position and time is read from shared/ (ranged.ts).
import { aimLineOf, beamCharge, DUNGEON_BLOCK, dungeonNavGrid, ramLaneOf, type DungeonRun } from '@pixel-hotel/shared';

export type DodgeLineKind = 'aim' | 'aim_locked' | 'warn' | 'fire';

export interface DodgeLine {
  kind: DodgeLineKind;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  /** 0..1: how far the aim / the charge is (1 = the arrow leaves / the beam burns). */
  k: number;
}

const U = DUNGEON_BLOCK;

/** Every aim line, warning line and burning beam of the run at its clock (units). `windup(e)` = the enemy's wind-up share 0..1. */
export function dodgeLines(run: DungeonRun, windup: (e: DungeonRun['enemies'][number]) => number): DodgeLine[] {
  const out: DodgeLine[] = [];
  const grid = dungeonNavGrid(run.map);
  for (const e of run.enemies) {
    // 3.2b: a pawing Tomb Ram shows its locked LANE as a warning line (solid, beads that grow) up to where its charge stops.
    if (e.kind === 'tomb_ram' && e.hp > 0 && e.windupMs > 0) {
      const lane = ramLaneOf(e, grid);
      if (lane) out.push({ kind: 'warn', x1: lane.x1 / U, z1: lane.y1 / U, x2: lane.x2 / U, z2: lane.y2 / U, k: windup(e) });
      continue;
    }
    // The sentinel's line is its beam (below); only the bowman has an aim line of its own.
    if (e.kind !== 'ash_bowman' || e.hp <= 0) continue;
    const l = aimLineOf(run, e, grid);
    if (l) out.push({ kind: e.aimLocked ? 'aim_locked' : 'aim', x1: l.x1 / U, z1: l.y1 / U, x2: l.x2 / U, z2: l.y2 / U, k: windup(e) });
  }
  const now = run.timeMs;
  for (const b of run.dodge?.beams ?? []) {
    const k = beamCharge(b, now);
    out.push({ kind: now >= b.fireAt ? 'fire' : 'warn', x1: b.x1 / U, z1: b.y1 / U, x2: b.x2 / U, z2: b.y2 / U, k });
  }
  return out;
}

/** The dashes of a dashed line of length `len`: [from, to] spans, `dash` long with `gap` between, shifted by `offset` (marching). */
export function dashSpans(len: number, dash: number, gap: number, offset = 0): [number, number][] {
  const out: [number, number][] = [];
  const period = dash + gap;
  if (len <= 0 || dash <= 0 || period <= 0) return out;
  const shift = ((offset % period) + period) % period;
  for (let a = shift - period; a < len; a += period) {
    const from = Math.max(0, a);
    const to = Math.min(len, a + dash);
    if (to - from > 1e-6) out.push([from, to]);
  }
  return out;
}

/** True when any point of the line (sampled every half block) lies on a lit block (row-major index r * cols + c). */
export function lineLit(l: Pick<DodgeLine, 'x1' | 'z1' | 'x2' | 'z2'>, lit: ReadonlySet<number>, cols: number): boolean {
  const len = Math.hypot(l.x2 - l.x1, l.z2 - l.z1);
  const n = Math.max(1, Math.ceil(len / 0.5));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (lit.has(Math.floor(l.z1 + (l.z2 - l.z1) * t) * cols + Math.floor(l.x1 + (l.x2 - l.x1) * t))) return true;
  }
  return false;
}

/** The sound cue of a run event (a tell is never colour only): which short tune plays, or null. Notes = [Hz, ms]. */
export type DodgeCue = 'aim_lock' | 'shot' | 'beam_warn' | 'beam_fire' | 'charge' | 'burst';
export const DODGE_CUES: Record<DodgeCue, readonly (readonly [number, number])[]> = {
  // The bow string creaks tight (two short high ticks), the arrow whistles down, the eye hums up, the beam cracks.
  aim_lock: [[932, 45], [932, 45]],
  shot: [[660, 50], [494, 60], [392, 70]],
  beam_warn: [[196, 110], [247, 110], [294, 150]],
  beam_fire: [[1568, 45], [1175, 45], [784, 110]],
  // 3.2b: the Tomb Ram's hooves drum off, a Wickling pops.
  charge: [[147, 60], [165, 60], [147, 60], [196, 90]],
  burst: [[523, 40], [1047, 40], [262, 120]],
};
