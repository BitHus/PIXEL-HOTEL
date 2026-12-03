// I3 AMBIENT SOUND: the looping beds of a place, synthesised with WebAudio (no files). One seamless noise loop feeds five filtered layers
// (rumble, murmur, hearth, wind, air); a place only decides each layer's target gain (ambienceMix.bedTargets), and a change of place
// crossfades them over AMBIENCE_FADE_S. Slow LFOs breathe the murmur, hearth and wind. Cheap: 5 looping sources, 3 oscillators, no per-frame work.
import { AMBIENCE_FADE_S } from '@pixel-hotel/shared';
import { ambienceGain, bedTargets, BED_LAYERS, seamlessNoise, type BedLayer, type BedScene, type SoundZone, type BedWeather } from './ambienceMix.ts';

const LOOP_S = 6;
const SEAM_S = 1;

interface LayerSpec {
  filter: BiquadFilterType;
  freq: number;
  q: number;
  /** Slow LFO [Hz, depth 0..1 of the layer level], or none. */
  lfo?: readonly [number, number];
}

const LAYERS: Record<BedLayer, LayerSpec> = {
  rumble: { filter: 'lowpass', freq: 150, q: 0.7 },
  murmur: { filter: 'bandpass', freq: 480, q: 0.7, lfo: [0.35, 0.3] },
  hearth: { filter: 'lowpass', freq: 320, q: 0.7, lfo: [0.7, 0.35] },
  wind: { filter: 'bandpass', freq: 650, q: 0.6, lfo: [0.09, 0.4] },
  air: { filter: 'highpass', freq: 3500, q: 0.7 },
};

export class AmbienceBed {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private buffer: AudioBuffer | null = null;
  private level = new Map<BedLayer, GainNode>();
  private nodes: AudioScheduledSourceNode[] = [];
  private scene: BedScene | null = null;
  private crowd = 0;
  private night = false;
  private zone: SoundZone | null = null;
  private weather: BedWeather | null = null;
  private volume = 0.6;
  private active = false;
  private stopTimer = 0;

  /** Called once the audio context exists; `master` is the sound master gain (so Sound off silences the bed). */
  attach(ctx: AudioContext, master: GainNode): void {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(master);
    const n = Math.floor(ctx.sampleRate * LOOP_S);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    buf.getChannelData(0).set(seamlessNoise(n, Math.floor(ctx.sampleRate * SEAM_S), Math.random));
    this.buffer = buf;
  }

  /** The slider 0..1 (0 = off). */
  setVolume(v: number): void {
    this.volume = v;
    this.sync();
  }

  /** Place, crowd 0..1 and day or night; call whenever they change (cheap). `allowed` false (sound off) stops everything. */
  set(scene: BedScene | null, crowd: number, night: boolean, allowed: boolean, zone: SoundZone | null = null, weather: BedWeather | null = null): void {
    this.scene = allowed ? scene : null;
    this.weather = weather;
    this.zone = zone;
    this.crowd = crowd;
    this.night = night;
    this.sync();
  }

  private sync(): void {
    const ctx = this.ctx;
    if (!ctx || !this.out || !this.buffer) return;
    const gain = ambienceGain(this.volume);
    const want = this.scene !== null && gain > 0;
    const tc = AMBIENCE_FADE_S / 3;
    if (want) {
      if (this.stopTimer) {
        window.clearTimeout(this.stopTimer);
        this.stopTimer = 0;
      }
      if (!this.active) this.start();
      const t = bedTargets(this.scene, this.crowd, this.night, this.zone, this.weather);
      this.out.gain.setTargetAtTime(gain, ctx.currentTime, 0.05);
      for (const l of BED_LAYERS) this.level.get(l)?.gain.setTargetAtTime(t[l], ctx.currentTime, tc);
    } else if (this.active && !this.stopTimer) {
      // Fade every layer out, then free the sources.
      for (const l of BED_LAYERS) this.level.get(l)?.gain.setTargetAtTime(0, ctx.currentTime, tc);
      this.stopTimer = window.setTimeout(() => {
        this.stopTimer = 0;
        this.stop();
      }, AMBIENCE_FADE_S * 1500);
    }
  }

  private start(): void {
    const ctx = this.ctx;
    if (!ctx || !this.out || !this.buffer) return;
    this.active = true;
    BED_LAYERS.forEach((layer, i) => {
      const spec = LAYERS[layer];
      const src = ctx.createBufferSource();
      src.buffer = this.buffer;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = spec.filter;
      f.frequency.value = spec.freq;
      f.Q.value = spec.q;
      const level = ctx.createGain();
      level.gain.value = 0;
      const mod = ctx.createGain();
      mod.gain.value = 1;
      src.connect(f).connect(level).connect(mod).connect(this.out!);
      src.start(0, (LOOP_S / BED_LAYERS.length) * i); // each layer on its own part of the loop
      this.nodes.push(src);
      this.level.set(layer, level);
      if (spec.lfo) {
        const osc = ctx.createOscillator();
        osc.frequency.value = spec.lfo[0];
        const depth = ctx.createGain();
        depth.gain.value = spec.lfo[1];
        osc.connect(depth).connect(mod.gain);
        osc.start();
        this.nodes.push(osc);
      }
    });
  }

  private stop(): void {
    for (const n of this.nodes) {
      try {
        n.stop();
      } catch {
        // already stopped
      }
    }
    this.nodes = [];
    this.level.clear();
    this.active = false;
  }
}
