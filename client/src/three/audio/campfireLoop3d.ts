// D19 CAMPFIRE CRACKLE LOOP: the toy campfire blocks (blocks3d fireCells) are heard by DISTANCE. campfireLevel (PURE, campfireLoop3d.test.ts)
// gives 0..1 from the nearest fire; CampfireLoop is one quiet looping roar (seamless noise through a low filter with a slow flicker swell),
// connected to the effects master (Sound off and the volume slider apply); audio3d.campfire adds the crackle pops on top at the same level.
// The loop exists only while a fire is heard: stop() fades it out and frees it.
import { seamlessNoise } from '../../audio/ambienceMix.ts';

/** Full loudness within this many cells of a fire, silent beyond FIRE_FAR (cells). */
export const FIRE_NEAR = 1.5;
export const FIRE_FAR = 8;
/** The roar's gain at level 1 (before the Ambience slider). Quiet: a fire is company, not noise. */
export const FIRE_LOOP_GAIN = 0.035;
/** Crackle pops: gap range in ms at full level (farther = fewer: the gap grows as the level falls). */
export const FIRE_POP_GAP_MS: readonly [number, number] = [180, 900];

/** 0..1 by the distance from (x, z) to the nearest fire centre (c + 0.5, r + 0.5), smooth falloff (squared) between NEAR and FAR. */
export function campfireLevel(fires: readonly { c: number; r: number }[], x: number, z: number): number {
  let best = Infinity;
  for (const f of fires) best = Math.min(best, Math.hypot(f.c + 0.5 - x, f.r + 0.5 - z));
  if (best <= FIRE_NEAR) return 1;
  if (best >= FIRE_FAR) return 0;
  const k = 1 - (best - FIRE_NEAR) / (FIRE_FAR - FIRE_NEAR);
  return k * k;
}

/** The next crackle gap (ms) at `level` (> 0): at level 1 the base range, at lower levels up to 3x longer. */
export function popGapMs(level: number, rng: () => number): number {
  const [lo, hi] = FIRE_POP_GAP_MS;
  return (lo + rng() * (hi - lo)) * (1 + 2 * (1 - Math.max(0, Math.min(1, level))));
}

const LOOP_S = 4;
const GLIDE_S = 0.3;
const LEAVE_S = 0.15;

interface Running {
  ctx: AudioContext;
  level: GainNode;
  nodes: AudioScheduledSourceNode[];
}

export class CampfireLoop {
  private run: Running | null = null;
  private noise: AudioBuffer | null = null;

  /** The roar glides to `gain` (already scaled: level x Ambience factor x FIRE_LOOP_GAIN). */
  set(ctx: AudioContext, master: GainNode, gain: number): void {
    const run = this.run ?? (this.run = this.start(ctx, master));
    run.level.gain.setTargetAtTime(gain, ctx.currentTime, GLIDE_S);
  }

  running(): boolean {
    return this.run !== null;
  }

  /** Fades out and frees the sources; safe when nothing runs. */
  stop(): void {
    const run = this.run;
    if (!run) return;
    this.run = null;
    const now = run.ctx.currentTime;
    run.level.gain.setTargetAtTime(0, now, LEAVE_S);
    for (const n of run.nodes) n.stop(now + LEAVE_S * 6);
  }

  private start(ctx: AudioContext, master: GainNode): Running {
    if (!this.noise) {
      const n = Math.floor(ctx.sampleRate * LOOP_S);
      this.noise = ctx.createBuffer(1, n, ctx.sampleRate);
      this.noise.getChannelData(0).set(seamlessNoise(n, ctx.sampleRate, Math.random));
    }
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 420;
    low.Q.value = 0.9;
    const level = ctx.createGain();
    level.gain.value = 0;
    // A slow uneven flicker of the roar (two LFOs that never line up).
    const swell = ctx.createGain();
    swell.gain.value = 0.8;
    src.connect(low).connect(swell).connect(level).connect(master);
    src.start();
    const nodes: AudioScheduledSourceNode[] = [src];
    for (const [hz, depth] of [[0.7, 0.18], [1.9, 0.1]] as const) {
      const osc = ctx.createOscillator();
      osc.frequency.value = hz;
      const d = ctx.createGain();
      d.gain.value = depth;
      osc.connect(d).connect(swell.gain);
      osc.start();
      nodes.push(osc);
    }
    return { ctx, level, nodes };
  }
}
