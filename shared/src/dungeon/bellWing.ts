// D17 prototype. A bell by a side arch offers a sealed chamber, separate from the floor graph.
// Reuse a brazier, statue and basin as touch targets. Only dispatch a touch after verifying
// proximity. The player's run clock drives the chase, so pause never burns escape time.
import type { DungeonRun } from './run.ts';

type Run = Pick<DungeonRun, 'place' | 'daily' | 'floor' | 'maxFloors' | 'seed' | 'status' | 'timeMs'>;
export type Altar = 'brazier' | 'statue' | 'basin';
export type WingExit = 'kiln' | 'gallery' | 'bridge';
const exits: Record<Altar, WingExit> = { brazier: 'kiln', statue: 'gallery', basin: 'bridge' };
const doors: readonly WingExit[] = ['kiln', 'gallery', 'bridge'];
export const WING_LIMIT_MS = 45_000;
export const WING_BEAT_MS = 2_000;
export const WING_CHASE_MS = 12_000;
export const WING_RISK = 'Light all three altars. Return to the bell before the shade. Retreat forfeits the wing trophy.';

type End = 'retreated' | 'timeout' | 'defeat' | 'disconnect' | 'escaped';
type Phase = 'offer' | 'circuit' | 'chase' | 'home' | End;
export interface BellWing {
  seed: number;
  floor: number;
  phase: Phase;
  lit: readonly Altar[];
  deadline: number;
  clock: number;
}
export type WingAction = 'enter' | 'retreat' | 'disconnect' | 'tick' | 'bell'
  | { light: Altar } | { cross: WingExit };

export function offerWing(run: Run): BellWing | null {
  if (run.place !== 'crypt' || run.daily || run.status !== 'active' || run.floor >= run.maxFloors) return null;
  return { seed: run.seed, floor: run.floor, phase: 'offer', lit: [], deadline: 0, clock: run.timeMs };
}

// First flame lures the shade to one exit. Second opens the long way around.
// Last opens the short crossing, which the shade sweeps every other two seconds.
// Both crossings end at the same bell. No wrong turn can close the retreat action.
export function wingDoors(w: BellWing) {
  const [first, second, last] = w.lit;
  const sweep = w.phase === 'chase' && Math.floor((w.deadline - w.clock - 1) / WING_BEAT_MS) % 2 === 0;
  return doors.map(door => {
    const route = first && exits[first] === door ? 'guarded'
      : second && exits[second] === door ? 'long'
      : last && exits[last] === door ? 'short' : 'locked';
    const open = w.phase === 'chase' && (route === 'long' || (route === 'short' && !sweep));
    return { door, route, open };
  });
}

// Slot owned by one floor session, initialized once. A trophy here is a single transition
// signal, not a ledger operation. Durable awards must be deduplicated by run settlement.
export function stepWing(w: BellWing, run: Run, action: WingAction): { state: BellWing; trophy: boolean } {
  const unchanged = { state: w, trophy: false };
  if (w.phase !== 'offer' && w.phase !== 'circuit' && w.phase !== 'chase' && w.phase !== 'home') return unchanged;
  const clock = Math.max(run.timeMs, w.clock);
  const end = (phase: End) => ({ state: { ...w, phase, clock }, trophy: phase === 'escaped' });
  if (run.seed !== w.seed || run.floor !== w.floor || run.place !== 'crypt' || run.daily || action === 'disconnect') return end('disconnect');
  if (run.status === 'dead') return end('defeat');
  if (run.status !== 'active' || action === 'retreat') return end('retreated');
  if (w.phase === 'offer') {
    if (action !== 'enter') return unchanged;
    return { state: { ...w, phase: 'circuit', clock, deadline: clock + WING_LIMIT_MS }, trophy: false };
  }
  if (clock >= w.deadline) return end('timeout');
  const state = clock === w.clock ? w : { ...w, clock };
  if (w.phase === 'circuit' && typeof action === 'object' && 'light' in action && !w.lit.includes(action.light)) {
    const lit = [...w.lit, action.light];
    if (lit.length < 3) return { state: { ...state, lit }, trophy: false };
    return { state: { ...state, lit, phase: 'chase', deadline: Math.min(w.deadline, clock + WING_CHASE_MS) }, trophy: false };
  }
  if (w.phase === 'chase' && typeof action === 'object' && 'cross' in action) {
    const gate = wingDoors(state).find(g => g.door === action.cross);
    if (gate?.open) return { state: { ...state, phase: 'home' }, trophy: false };
  }
  if (w.phase === 'home' && action === 'bell') return end('escaped');
  return { state, trophy: false };
}
