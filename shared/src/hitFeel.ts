// W-B5 DC12 INSTANT FEEL (pure, client-side prediction helpers; the rules in punch.ts / blocks stay authoritative).
// A press shows its thock / chips / crack at once from what the client already knows; if the API answers anything but a
// crack or a break, the client rolls the picture back. Presses during the swing or cooldown wait in a queue of at most
// HIT_QUEUE_MAX and fire when the cooldown is over. Nothing here changes a game outcome.
import { HIT_QUEUE_MAX } from './config/blocks.ts';

export interface HitPrediction {
  kind: 'cracked' | 'broken';
  hits: number;
  /** hits / hardness, 0..1 (1 when broken). */
  share: number;
}

/** What one more hit will most likely do: `hitsNow` hits are already on the block, `hardness` hits break it. Null = cannot predict. */
export function predictHit(hitsNow: number, hardness: number | null): HitPrediction | null {
  if (hardness === null || !Number.isFinite(hardness) || hardness < 1) return null;
  const hits = Math.max(0, Math.floor(hitsNow)) + 1;
  if (hits >= hardness) return { kind: 'broken', hits: hardness, share: 1 };
  return { kind: 'cracked', hits, share: hits / hardness };
}

/** A press that cannot fire now: queued + the new count while fewer than `max` wait, else it is dropped (the count stays). */
export function queueHit(pending: number, max = HIT_QUEUE_MAX): { pending: number; queued: boolean } {
  return pending < max ? { pending: pending + 1, queued: true } : { pending, queued: false };
}

/** Ms until the next hit may fire (0 = now), from the last accepted hit time and the cooldown. */
export function hitDueIn(lastHitMs: number | null, nowMs: number, cooldownMs: number): number {
  if (lastHitMs === null) return 0;
  return Math.max(0, lastHitMs + cooldownMs - nowMs);
}
