// THE REEL ON 60 PICTURES A SECOND (25 Dec): the rule (shared/src/fishing.ts) moves in ticks of FISH_TICK_MS; this keeps the last ticks with
// their own time and reads them back one tick later, so the box, the fish and the meters glide at one speed whatever the frame rate does. The
// old way (blend over 50 ms from when a tick happened to arrive) waited and jumped. Pure: the time comes in (session time, never a clock).
import { FISH_TICK_MS } from '@pixel-hotel/shared';

/** What the reel shows: bar units (0..FISH_BAR), the catch meter (0..FISH_REEL_FULL) and the line's tension (0..1). */
export interface ReelLook {
  fishPos: number;
  boxPos: number;
  boxSize: number;
  fill: number;
  tension: number;
}

export function createReelTrack() {
  let marks: { ms: number; v: ReelLook }[] = [];
  return {
    clear(): void {
      marks = [];
    },
    /** The state after the tick at `ms` (FishSession.timeMs). The same tick again only replaces it. */
    push(ms: number, v: ReelLook): void {
      if (marks.at(-1)?.ms === ms) marks.pop();
      marks.push({ ms, v });
      if (marks.length > 8) marks.shift();
    },
    /** The look at session time `nowMs` (timeMs + carryMs + the time not stepped yet), one tick behind; null = nothing yet. */
    at(nowMs: number): ReelLook | null {
      const want = nowMs - FISH_TICK_MS;
      const last = marks.at(-1);
      if (!last) return null;
      for (let i = marks.length - 1; i > 0; i--) {
        const [a, b] = [marks[i - 1]!, marks[i]!];
        if (want < a.ms) continue;
        const k = Math.min(1, (want - a.ms) / (b.ms - a.ms));
        const mix = (x: number, y: number): number => x + (y - x) * k;
        return { fishPos: mix(a.v.fishPos, b.v.fishPos), boxPos: mix(a.v.boxPos, b.v.boxPos), boxSize: b.v.boxSize, fill: mix(a.v.fill, b.v.fill), tension: mix(a.v.tension, b.v.tension) };
      }
      return marks[0]!.v;
    },
  };
}
