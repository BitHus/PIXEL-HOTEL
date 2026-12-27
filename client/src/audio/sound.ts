// Sounds made in code with the Web Audio API (atmosphere step): no files. Quiet by default. The
// audio context is only made after the first tap or key (browsers do not allow sound before).

import type { Rank } from '@pixel-hotel/shared';
import { Music, type MusicGrid } from './music.ts';
import type { TrackId } from './musicData.ts';
import { volumeGain } from './sequencer.ts';
import { AmbienceBed } from './ambienceBed.ts';
import type { BedScene, BedWeather, SoundZone } from './ambienceMix.ts';

export type SoundName = 'step' | 'coin' | 'bell' | 'pop' | 'click' | 'hit' | 'hurt' | 'clink' | 'murmur' | 'pour' | 'pourTick' | 'kill' | 'chestOpen' | 'windup' | 'levelUp' | 'stairs' | 'found' | 'cast' | 'splash' | 'reelTick' | 'rustle' | 'door' | 'arrive' | 'ready' | 'collect' | 'uiOpen' | 'uiClose' | 'serve' | 'bite' | 'confirm' | 'error' | 'scoop' | 'pourWater';

/** The ping of a find, by rank: the rarer, the higher (G5, B5, E6, G6). */
const FOUND_HZ: Record<Rank, number> = { common: 784, rare: 988, ultra_rare: 1319, legendary: 1568 };

/** The same sound is never started twice within this many ms. */
export const MIN_GAP_MS: Record<SoundName, number> = { step: 120, coin: 60, bell: 6000, pop: 60, click: 40, hit: 50, hurt: 80, clink: 120, murmur: 12000, pour: 600, pourTick: 80, kill: 70, chestOpen: 300, windup: 250, levelUp: 1000, stairs: 500, found: 90, cast: 300, splash: 150, reelTick: 90, rustle: 120, door: 400, arrive: 1500, ready: 2500, collect: 120, uiOpen: 120, uiClose: 120, serve: 200, bite: 400, confirm: 150, error: 200, scoop: 250, pourWater: 500 };

type Wave = OscillatorType;

/** One piece of a built sound: a note (pitch slides f0 to f1) or a filtered noise burst. */
export type SoundPart =
  | { t: 'tone'; wave: OscillatorType; f0: number; f1: number; s: number; g: number; delay?: number }
  | { t: 'hiss'; s: number; g: number; filter: BiquadFilterType; freq: number };

export class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private readonly last = new Map<SoundName, number>();
  private stepFlip = false;
  private bedScene: BedScene | null = null;
  private bedNight = false;
  private bedZone: SoundZone | null = null;
  private bedWeather: BedWeather | null = null;
  private crowd = 0;
  private readonly bed = new AmbienceBed();
  private readonly music = new Music();

  constructor(
    private enabled: boolean,
    private volume: number,
    musicVolume = 0.4,
    ambienceVolume = 0.6,
  ) {
    this.bed.setVolume(ambienceVolume);
    this.music.setEnabled(enabled);
    this.music.setVolume(musicVolume);
  }

  /** Call from the first tap or key press: makes (or wakes) the audio context. */
  unlock(): void {
    try {
      if (!this.ctx) {
        const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return;
        this.ctx = new Ctx();
        this.master = this.ctx.createGain();
        this.master.connect(this.ctx.destination);
        this.applyVolume();
        // Half a second of white noise, reused by every noisy sound.
        const n = Math.floor(this.ctx.sampleRate / 2);
        this.noise = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
        const data = this.noise.getChannelData(0);
        for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
        this.music.attach(this.ctx, this.noise);
        this.bed.attach(this.ctx, this.master);
      }
      this.wake();
      this.syncAmbience(); // an ambience asked for before the first tap starts now
    } catch {
      // No sound on this device: the game goes on silently.
      this.ctx = null;
    }
  }

  /** SQ8: the running context and the effects master, for loops made elsewhere (three/audio/townBed.ts). Null before the first tap or with sound off. */
  output(): { ctx: AudioContext; master: GainNode } | null {
    return this.ctx && this.master && this.enabled && this.volume > 0 ? { ctx: this.ctx, master: this.master } : null;
  }

  /** Unlocks on the first tap or key anywhere. */
  listenForFirstTap(): void {
    const go = (): void => this.unlock();
    window.addEventListener('pointerdown', go, { capture: true, passive: true });
    window.addEventListener('keydown', go, { capture: true, passive: true });
    // A hidden tab goes quiet (and costs nothing); it wakes when you are back.
    document.addEventListener('visibilitychange', () => {
      const ctx = this.ctx;
      if (!ctx) return;
      if (document.hidden) void ctx.suspend();
      else this.wake(true); // the pause of a moment ago may still be on its way
    });
  }

  /** Any stopped context, also iOS 'interrupted' (a phone call, Siri). Refused without a tap: the next tap tries again. */
  private wake(always = false): void {
    if (this.ctx && (always || this.ctx.state !== 'running') && this.ctx.state !== 'closed') void Promise.resolve(this.ctx.resume()).catch(() => undefined);
  }

  /**
   * The ambient bed of a place (AU-1, rebuilt for I3 in ambienceBed.ts): 'tavern' = room rumble, hearth hum and a murmur that grows with `crowd` (0 to 1);
   * 'outdoor' = soft wind (and a faint air hiss by day). Looping, synthesised, crossfades 0.8 s when the place changes, off with `null`, with sound off
   * or at Ambience 0. Safe to call before the first tap: it starts on unlock.
   */
  setAmbience(scene: BedScene | null, crowd = 0, night = false, zone: SoundZone | null = null, weather: BedWeather | null = null): void {
    this.bedScene = scene;
    this.bedWeather = weather;
    this.bedZone = zone;
    this.crowd = Math.max(0, Math.min(1, crowd));
    this.bedNight = night;
    this.syncAmbience();
  }

  /** The Ambience slider 0 to 1 (0 = off). */
  setAmbienceVolume(v: number): void {
    this.bed.setVolume(Math.max(0, Math.min(1, v)));
  }

  /** The beds follow the sound setting: sound off = no bed at all. */
  private syncAmbience(): void {
    this.bed.set(this.bedScene, this.crowd, this.bedNight, this.enabled && this.volume > 0, this.bedZone, this.bedWeather);
  }

  /** A short tune (step 9g-2): notes of [Hz, ms], soft triangle tones, one after the other. Follows the sound setting. */
  playTune(notes: readonly (readonly [number, number])[]): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.enabled || this.volume <= 0 || ctx.state !== 'running') return;
    let at = 0;
    for (const [hz, ms] of notes) {
      this.tone('triangle', hz, hz, (ms / 1000) * 1.1, 0.08, at, 0.02);
      at += ms / 1000;
    }
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    this.music.setEnabled(on);
    this.applyVolume();
    this.syncAmbience();
  }

  /** Music for a place (AU-2): a TrackId from sequencer.ts trackFor(), or null for none. Crossfades; starts after the first tap. */
  setMusic(id: TrackId | null, fadeS?: number): void {
    this.music.play(id, fadeS);
  }

  /** D19 T1: the step grid of the music playing now (null = none). */
  musicGrid(): MusicGrid | null {
    return this.music.grid();
  }

  /** Music volume 0 to 1 (its own slider); `setVolume` stays the sound-effects volume. */
  setMusicVolume(v: number): void {
    this.music.setVolume(v);
  }

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    this.applyVolume();
    this.syncAmbience();
  }

  private applyVolume(): void {
    // Squared: the slider feels even to the ear.
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(volumeGain(this.enabled, this.volume), this.ctx.currentTime, 0.03);
  }

  /** `rank` only matters for 'found': a rank-pitched ping, rarer = higher. */
  play(name: SoundName, rank: Rank = 'common', pitch = 0): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.enabled || this.volume <= 0 || ctx.state !== 'running') return;
    const nowMs = ctx.currentTime * 1000;
    if (nowMs - (this.last.get(name) ?? -1e9) < MIN_GAP_MS[name]) return;
    this.last.set(name, nowMs);
    switch (name) {
      case 'step':
        this.stepFlip = !this.stepFlip;
        this.hiss(0.05, 0.1, 'lowpass', this.stepFlip ? 420 : 520);
        break;
      case 'coin':
        this.tone('triangle', 1320, 1320, 0.07, 0.16);
        this.tone('triangle', 1760, 1760, 0.12, 0.16, 0.07);
        break;
      case 'bell':
        // A soft two-note door chime: low, quiet, with a slow start (the old bell was high and sharp).
        this.tone('sine', 659, 659, 0.9, 0.045, 0, 0.06);
        this.tone('sine', 880, 880, 1.1, 0.035, 0.16, 0.06);
        break;
      case 'pop':
        this.tone('sine', 280, 620, 0.1, 0.24);
        break;
      case 'click':
        this.tone('triangle', 880, 620, 0.035, 0.1);
        break;
      case 'hit':
        this.hiss(0.06, 0.2, 'bandpass', 1800);
        // J4: `pitch` 0..1 = how far the block is dug: the tick rises per hit (0 = the old sound).
        this.tone('square', 170 * (1 + 0.6 * pitch), 90 * (1 + 0.6 * pitch), 0.07, 0.08);
        break;
      case 'clink':
        // A mug set down: two quick glassy notes.
        this.tone('triangle', 2093, 2093, 0.09, 0.07);
        this.tone('triangle', 2637, 2637, 0.14, 0.05, 0.05);
        break;
      case 'pour':
        // Beer from a tap: a soft rushing hiss for the pour, a low gurgle under it.
        this.hiss(0.7, 0.07, 'bandpass', 1400);
        this.tone('sine', 220, 150, 0.7, 0.04);
        break;
      case 'pourTick': {
        // G2: one glug while the tap is held; `pitch` 0..1 is the fill, so the sound rises as the mug fills.
        const hz = 180 + 520 * Math.max(0, Math.min(1, pitch));
        this.tone('sine', hz, hz * 1.15, 0.09, 0.05);
        this.hiss(0.08, 0.03, 'bandpass', 1400);
        break;
      }
      case 'murmur':
        // Soft talk in the room: a slow swell of low, muffled noise.
        this.hiss(1.4, 0.05, 'lowpass', 380);
        break;
      case 'hurt':
        // `pitch` above 0 = the 3D game: softer, and 0.9 to 1.1 of the pitch so a row of blows varies (0 = the old 2D sound).
        this.tone('sawtooth', 300 * (pitch > 0 ? 0.9 + 0.2 * pitch : 1), 110 * (pitch > 0 ? 0.9 + 0.2 * pitch : 1), 0.2, pitch > 0 ? 0.065 : 0.12);
        this.hiss(0.1, pitch > 0 ? 0.08 : 0.12, 'lowpass', 900);
        break;
      case 'kill':
        // A dull burst: a low thump that drops, and a soft rush of noise.
        this.tone('square', 220, 60, 0.14, 0.09);
        this.hiss(0.1, 0.1, 'lowpass', 700);
        break;
      case 'chestOpen':
        // A creaking lid, then a small sparkle.
        this.tone('sawtooth', 120, 230, 0.22, 0.045);
        this.tone('triangle', 1047, 1568, 0.2, 0.07, 0.2);
        break;
      case 'windup':
        // A rising warning growl.
        this.tone('sawtooth', 170, 340, 0.28, 0.045);
        break;
      case 'levelUp':
        // A bright four-note run.
        [523, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, f, 0.22, 0.09, i * 0.09));
        break;
      case 'stairs':
        // Steps going down: a falling note and a soft scuff.
        this.tone('sine', 330, 165, 0.35, 0.08);
        this.hiss(0.12, 0.06, 'lowpass', 500);
        break;
      case 'cast':
        // A rod swish: a quick falling hiss.
        this.hiss(0.18, 0.08, 'bandpass', 2400);
        this.tone('sine', 520, 260, 0.12, 0.04);
        break;
      case 'splash':
        this.hiss(0.22, 0.1, 'bandpass', 1100);
        this.tone('sine', 420, 180, 0.12, 0.05);
        break;
      case 'scoop':
        // R9 bucket scoop: a soft dip ("bloop"), a short wet hiss and one small drip as it lifts out.
        this.tone('sine', 300, 560, 0.1, 0.06);
        this.hiss(0.16, 0.035, 'lowpass', 1300);
        this.tone('sine', 760, 430, 0.09, 0.03, 0.12);
        break;
      case 'pourWater':
        // R9 bucket pour: a gentle stream (soft band hiss) with a few low gurgles, ending in one small splash.
        this.hiss(0.45, 0.045, 'bandpass', 1900);
        [0, 0.09, 0.18, 0.27].forEach((d, i) => this.tone('sine', 250 + i * 30, 330 + i * 20, 0.1, 0.028, d));
        this.tone('sine', 520, 220, 0.14, 0.04, 0.36);
        break;
      case 'reelTick': {
        const hz = 440 + 760 * Math.max(0, Math.min(1, pitch));
        this.tone('triangle', hz, hz, 0.05, 0.07);
        break;
      }
      case 'rustle':
        this.hiss(0.16, 0.07, 'highpass', 3000);
        break;
      case 'door':
        // A wooden door: a low creak that slides, then a soft thud.
        this.tone('sawtooth', 140, 190, 0.18, 0.03);
        this.tone('sine', 90, 55, 0.14, 0.09, 0.16);
        this.hiss(0.08, 0.05, 'lowpass', 500);
        break;
      case 'arrive':
        // A guest comes in: the latch, then the soft door chime.
        this.hiss(0.05, 0.05, 'bandpass', 1500);
        this.tone('sine', 659, 659, 0.8, 0.04, 0.08, 0.05);
        this.tone('sine', 988, 988, 0.9, 0.03, 0.22, 0.05);
        break;
      case 'ready':
        // A batch or brew is ready: a warm two-note "ding-ding".
        this.tone('triangle', 784, 784, 0.25, 0.07);
        this.tone('triangle', 1175, 1175, 0.4, 0.07, 0.14);
        break;
      case 'collect':
        // Taking something from a stove or barrel: a rising pop and a clink.
        this.tone('sine', 330, 700, 0.09, 0.2);
        this.tone('triangle', 1568, 1568, 0.12, 0.06, 0.07);
        break;
      case 'uiOpen':
        this.tone('triangle', 520, 780, 0.07, 0.07);
        break;
      case 'uiClose':
        this.tone('triangle', 700, 440, 0.07, 0.06);
        break;
      case 'serve':
        // A mug handed over: a soft thunk and a bright clink.
        this.tone('sine', 200, 120, 0.08, 0.1);
        this.tone('triangle', 2093, 2093, 0.1, 0.05, 0.05);
        break;
      case 'bite':
        // A fish on the line: two quick high blips.
        this.tone('square', 1175, 1175, 0.06, 0.05);
        this.tone('square', 1568, 1568, 0.09, 0.05, 0.08);
        break;
      case 'confirm':
        this.tone('triangle', 660, 660, 0.07, 0.07);
        this.tone('triangle', 990, 990, 0.12, 0.07, 0.07);
        break;
      case 'error':
        this.tone('square', 220, 160, 0.14, 0.05);
        break;
      case 'found':
        this.tone('triangle', FOUND_HZ[rank], FOUND_HZ[rank], 0.16, 0.08);
        if (rank === 'ultra_rare' || rank === 'legendary') this.tone('triangle', FOUND_HZ[rank] * 1.5, FOUND_HZ[rank] * 1.5, 0.22, 0.06, 0.08);
        break;
    }
  }

  /** B5: plays a list of tones and noise bursts built elsewhere (three/audio/blockVoice.ts); the caller throttles. */
  playParts(parts: readonly SoundPart[]): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.enabled || this.volume <= 0 || ctx.state !== 'running') return;
    for (const p of parts) {
      if (p.t === 'tone') this.tone(p.wave, p.f0, p.f1, p.s, p.g, p.delay ?? 0);
      else this.hiss(p.s, p.g, p.filter, p.freq);
    }
  }

  /** One note that fades out; the pitch slides from f0 to f1. */
  private tone(wave: Wave, f0: number, f1: number, seconds: number, gain: number, delay = 0, attack = 0.005): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, t + seconds);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  /** A short burst of filtered noise. */
  private hiss(seconds: number, gain: number, filter: BiquadFilterType, freq: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noise) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = seconds > 0.2; // the buffer is half a second and starts up to 0.3 s in: without a loop a wave or a gust was cut off
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random() * 0.3, seconds + 0.02);
  }
}
