// D19 T1: the Web Audio side of roomMusic.ts. It reads the step grid of the jig that is playing (Sound.musicGrid) and schedules its notes
// into that track's own bus, so the Music slider, Sound off, the sting ducking and the room crossfade all apply by themselves: no jig
// (another place, music at 0, sound off) = no layer. A 100 ms look-ahead timer that runs only while the room has someone to play for.
import { TRACKS } from '../../audio/musicData.ts';
import { noteHz } from '../../audio/sequencer.ts';
import type { MusicGrid } from '../../audio/music.ts';
import { ROOM_PARTS, roomNotes, roomPartsFor, type RoomNote, type RoomPart } from './roomMusic.ts';

const TICK_MS = 100;
const LOOKAHEAD_S = 0.4;
/** A part fades in and out over about three of these (seconds). */
const FADE_TC = 1.2;
/** Peak per note: well under the jig's own voices (about 0.05). */
const PEAK: Record<RoomPart, number> = { lute: 0.018, tambourine: 0.012, fiddle: 0.022 };
/** Reverb send of the layer. */
const REVERB = 0.3;

export class RoomMusicPlayer {
  private parts: ReadonlySet<RoomPart> = new Set();
  private crowd = 0;
  /** 0..1: quieter in the back rooms. */
  private level = 1;
  private timer = 0;
  private bus: GainNode | null = null;
  private gains = new Map<RoomPart, GainNode>();
  private next = 0;

  constructor(private readonly grid: () => MusicGrid | null) {}

  /** Every frame: the crowd in the tavern (0..1), null outside it. */
  update(crowd: number | null, level = 1): void {
    this.crowd = crowd ?? 0;
    this.level = level;
    if (crowd === null) this.stop();
    else if (!this.timer && roomPartsFor(this.crowd, this.parts).size > 0) this.timer = window.setInterval(() => this.tick(), TICK_MS);
  }

  private stop(): void {
    if (this.timer) window.clearInterval(this.timer);
    this.timer = 0;
    this.parts = new Set();
    // Notes already scheduled ring out under the old track's crossfade; the gains go down with them.
    for (const g of this.gains.values()) g.gain.setTargetAtTime(0, g.context.currentTime, 0.2);
    this.gains.clear();
    this.bus = null;
  }

  private tick(): void {
    const g = this.grid();
    if (!g || g.id !== 'tavern' || g.ctx.state !== 'running') return;
    const now = g.ctx.currentTime;
    if (g.bus !== this.bus) this.build(g);
    this.parts = roomPartsFor(this.crowd, this.parts);
    for (const p of ROOM_PARTS) this.gains.get(p)!.gain.setTargetAtTime(this.parts.has(p) ? this.level : 0, now, FADE_TC);
    const nowStep = Math.floor((now - g.t0) / g.stepS);
    if (this.next <= nowStep) this.next = nowStep + 1;
    const to = Math.floor((now + LOOKAHEAD_S - g.t0) / g.stepS) + 1;
    if (to <= this.next) return;
    for (const n of roomNotes(TRACKS.tavern, this.next, to)) if (this.parts.has(n.part)) this.play(g, n);
    this.next = to;
  }

  private build(g: MusicGrid): void {
    this.bus = g.bus;
    this.next = 0;
    this.gains.clear();
    const send = g.ctx.createGain();
    send.gain.value = REVERB;
    send.connect(g.revBus);
    for (const p of ROOM_PARTS) {
      const n = g.ctx.createGain();
      n.gain.value = 0;
      n.connect(g.bus);
      n.connect(send);
      this.gains.set(p, n);
    }
  }

  private play(g: MusicGrid, n: RoomNote): void {
    const out = this.gains.get(n.part)!;
    const t = Math.max(g.ctx.currentTime, g.t0 + n.step * g.stepS);
    const peak = PEAK[n.part] * n.vel;
    if (n.part === 'tambourine') return jingle(g, out, t, peak);
    const dur = n.len * g.stepS;
    n.notes.forEach((name, i) => {
      const hz = noteHz(name);
      if (hz === null) return;
      if (n.part === 'lute') pluck(g.ctx, out, hz, t + i * 0.035, peak);
      else bow(g.ctx, out, hz, t, dur, peak);
    });
  }
}

/** A soft gut-string pluck: triangle through a falling lowpass, quick decay. */
function pluck(ctx: AudioContext, out: AudioNode, hz: number, t: number, peak: number): void {
  const o = ctx.createOscillator();
  o.type = 'triangle';
  o.frequency.value = hz;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(2600, t);
  f.frequency.setTargetAtTime(700, t, 0.12);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.006);
  g.gain.setTargetAtTime(0.0001, t + 0.006, 0.18);
  o.connect(f).connect(g).connect(out);
  o.start(t);
  o.stop(t + 1.1);
}

/** A quiet bowed note: a dark sawtooth with a slow swell and a little vibrato. */
function bow(ctx: AudioContext, out: AudioNode, hz: number, t: number, dur: number, peak: number): void {
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.value = hz;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 5;
  const depth = ctx.createGain();
  depth.gain.value = 6;
  lfo.connect(depth).connect(o.detune);
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 1400;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak * 0.6, t + dur * 0.4);
  g.gain.setTargetAtTime(0.0001, t + dur * 0.85, 0.08);
  o.connect(f).connect(g).connect(out);
  for (const n of [o, lfo]) {
    n.start(t);
    n.stop(t + dur + 0.5);
  }
}

/** The tambourine: a very short high band of noise. */
function jingle(g: MusicGrid, out: AudioNode, t: number, peak: number): void {
  const src = g.ctx.createBufferSource();
  src.buffer = g.noise;
  const f = g.ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 6500;
  f.Q.value = 1.5;
  const gain = g.ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(peak, t + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  src.connect(f).connect(gain).connect(out);
  src.start(t, Math.random() * 0.3, 0.12);
}
