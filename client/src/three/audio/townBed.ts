// SQ8 TOWN SOUND: the looping layers of the castle square (market murmur, breeze, fountain, canal, mill wheel, tavern door), one
// seamless noise loop through six filters. townMix.ts decides each layer's gain; here they only glide there. Sources exist only while
// the square is heard: stop() fades them out and frees them. Connected to the effects master, so Sound off and the volume slider apply.
import { seamlessNoise } from '../../audio/ambienceMix.ts';
import { TOWN_LOOPS, type TownLoop } from './townMix.ts';

const LOOP_S = 6;
/** Glide of a layer toward its new gain, and of the whole bed on leaving (time constants, seconds). */
const GLIDE_S = 0.25;
const LEAVE_S = 0.12;

interface LoopSpec {
  filter: BiquadFilterType;
  freq: number;
  q: number;
  /** Slow swell [Hz, depth 0..1]. */
  lfo?: readonly [number, number];
}

const SPECS: Record<TownLoop, LoopSpec> = {
  murmur: { filter: 'bandpass', freq: 520, q: 0.8, lfo: [0.3, 0.35] },
  breeze: { filter: 'bandpass', freq: 700, q: 0.6, lfo: [0.08, 0.4] },
  fountain: { filter: 'bandpass', freq: 2600, q: 0.5, lfo: [1.7, 0.12] },
  canal: { filter: 'lowpass', freq: 520, q: 0.8, lfo: [0.45, 0.5] },
  mill: { filter: 'lowpass', freq: 240, q: 1, lfo: [0.8, 0.55] },
  tavern: { filter: 'lowpass', freq: 330, q: 0.9, lfo: [0.5, 0.3] },
};

interface Running {
  ctx: AudioContext;
  out: GainNode;
  level: Map<TownLoop, GainNode>;
  nodes: AudioScheduledSourceNode[];
}

export class TownBed {
  private run: Running | null = null;
  private noise: AudioBuffer | null = null;

  /** Every layer glides to `targets` x `gain` (the Ambience slider's factor). */
  set(ctx: AudioContext, master: GainNode, targets: Record<TownLoop, number>, gain: number): void {
    const run = this.run ?? (this.run = this.start(ctx, master));
    for (const l of TOWN_LOOPS) run.level.get(l)?.gain.setTargetAtTime(targets[l] * gain, ctx.currentTime, GLIDE_S);
  }

  /** Fades out and frees every source; safe to call when nothing runs. */
  stop(): void {
    const run = this.run;
    if (!run) return;
    this.run = null;
    const now = run.ctx.currentTime;
    run.out.gain.setTargetAtTime(0, now, LEAVE_S);
    for (const n of run.nodes) n.stop(now + LEAVE_S * 6);
  }

  private start(ctx: AudioContext, master: GainNode): Running {
    if (!this.noise) {
      const n = Math.floor(ctx.sampleRate * LOOP_S);
      this.noise = ctx.createBuffer(1, n, ctx.sampleRate);
      this.noise.getChannelData(0).set(seamlessNoise(n, ctx.sampleRate, Math.random));
    }
    const out = ctx.createGain();
    out.connect(master);
    const run: Running = { ctx, out, level: new Map(), nodes: [] };
    TOWN_LOOPS.forEach((layer, i) => {
      const spec = SPECS[layer];
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = spec.filter;
      f.frequency.value = spec.freq;
      f.Q.value = spec.q;
      const level = ctx.createGain();
      level.gain.value = 0;
      const swell = ctx.createGain();
      src.connect(f).connect(level).connect(swell).connect(out);
      src.start(0, (LOOP_S / TOWN_LOOPS.length) * i); // each layer on its own part of the loop
      run.level.set(layer, level);
      run.nodes.push(src);
      if (spec.lfo) {
        const osc = ctx.createOscillator();
        osc.frequency.value = spec.lfo[0];
        const depth = ctx.createGain();
        depth.gain.value = spec.lfo[1];
        osc.connect(depth).connect(swell.gain);
        osc.start();
        run.nodes.push(osc);
      }
    });
    return run;
  }
}
