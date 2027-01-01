// Sounds made in code with the Web Audio API (atmosphere step): no files. Quiet by default. The
// audio context is only made after the first tap or key (browsers do not allow sound before).

import type { Rank } from '@pixel-hotel/shared';
import { Music, type MusicGrid } from './music.ts';
import type { TrackId } from './musicData.ts';
import { volumeGain } from './sequencer.ts';
import { baseParts } from './baseSounds.ts';
import { AmbienceBed } from './ambienceBed.ts';
import type { BedScene, BedWeather, SoundZone } from './ambienceMix.ts';

export type SoundName = 'step' | 'coin' | 'bell' | 'pop' | 'click' | 'hit' | 'hurt' | 'clink' | 'murmur' | 'pour' | 'pourTick' | 'kill' | 'chestOpen' | 'windup' | 'levelUp' | 'stairs' | 'found' | 'cast' | 'splash' | 'reelTick' | 'rustle' | 'door' | 'arrive' | 'ready' | 'collect' | 'uiOpen' | 'uiClose' | 'serve' | 'bite' | 'confirm' | 'error' | 'scoop' | 'pourWater';

/** The same sound is never started twice within this many ms. */
export const MIN_GAP_MS: Record<SoundName, number> = { step: 120, coin: 60, bell: 6000, pop: 60, click: 40, hit: 50, hurt: 80, clink: 120, murmur: 12000, pour: 600, pourTick: 80, kill: 70, chestOpen: 300, windup: 250, levelUp: 1000, stairs: 500, found: 90, cast: 300, splash: 150, reelTick: 90, rustle: 120, door: 400, arrive: 1500, ready: 2500, collect: 120, uiOpen: 120, uiClose: 120, serve: 200, bite: 400, confirm: 150, error: 200, scoop: 250, pourWater: 500 };

type Wave = OscillatorType;

/** One piece of a built sound: a note (pitch slides f0 to f1) or a filtered noise burst. `a` = seconds it takes to swell to full (none = at
 *  once, a blow); wind, surf, talk and rushing air need one, or they start with a hard "pff". */
export type SoundPart =
  | { t: 'tone'; wave: OscillatorType; f0: number; f1: number; s: number; g: number; delay?: number; a?: number }
  | { t: 'hiss'; s: number; g: number; filter: BiquadFilterType; freq: number; a?: number };

/** The rise of a part without `a`: too short to hear as a swell, long enough not to click. */
export const TONE_ATTACK_S = 0.005;
export const HISS_ATTACK_S = 0.003;
/** Ambience and the barrel organ have their own output (GELUID34): the level effects had at the old default, whatever 'Sound fx' says. */
export const AMBIENCE_BUS_GAIN = 0.35 * 0.35;
/** The safety limiter over the effects (before the volume slider): it only works when a busy moment stacks up. */
export const LIMITER = { threshold: -12, ratio: 8 } as const;
/** A compressor node raises everything by its own make-up gain (0.6 of what it takes off a full-scale signal); this takes that back. */
export function limiterTrim(threshold: number, ratio: number): number {
  return 10 ** ((0.6 * threshold * (1 - 1 / ratio)) / 20);
}
/** 'fx' follows the Sound fx slider. 'amb' and 'organ' do not: their callers set the loudness by the Ambience or Music slider, and their own
 *  output shuts at Ambience off / 0 or Music 0, so what is already scheduled (bells, a bar of the organ) goes quiet too. */
export type SoundBus = 'fx' | 'amb' | 'organ';

/** The shared noise, seconds: longer than a gust, so nobody hears it come round. */
const NOISE_S = 4;

export class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private fxIn: AudioNode | null = null;
  private amb: GainNode | null = null;
  private organ: GainNode | null = null;
  private ambienceOn = true;
  private ambienceVolume: number;
  private musicVolume: number;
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
    this.ambienceVolume = ambienceVolume;
    this.musicVolume = musicVolume;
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
        this.amb = this.ctx.createGain();
        this.amb.connect(this.ctx.destination);
        this.organ = this.ctx.createGain();
        this.organ.connect(this.ctx.destination);
        this.fxIn = this.limited(this.ctx, this.master);
        this.applyVolume(true);
        // White noise, reused by every noisy sound.
        const n = Math.floor(this.ctx.sampleRate * NOISE_S);
        this.noise = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
        const data = this.noise.getChannelData(0);
        for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
        this.music.attach(this.ctx, this.noise);
        this.bed.attach(this.ctx, this.amb);
      }
      this.wake();
      this.syncAmbience(); // an ambience asked for before the first tap starts now
    } catch {
      // No sound on this device: the game goes on silently.
      this.ctx = null;
    }
  }

  /** The effects go through a limiter; a device without one plays them straight. */
  private limited(ctx: AudioContext, master: GainNode): AudioNode {
    if (!ctx.createDynamicsCompressor) return master;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = LIMITER.threshold;
    comp.knee.value = 0;
    comp.ratio.value = LIMITER.ratio;
    comp.attack.value = 0.003;
    comp.release.value = 0.15;
    const trim = ctx.createGain();
    trim.gain.value = limiterTrim(LIMITER.threshold, LIMITER.ratio);
    comp.connect(trim).connect(master);
    return comp;
  }

  /** SQ8: the running context and the ambience output, for loops made elsewhere (three/audio/townBed.ts). Null before the first tap or with sound off. */
  output(): { ctx: AudioContext; master: GainNode } | null {
    return this.ctx && this.amb && this.enabled ? { ctx: this.ctx, master: this.amb } : null;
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
    this.ambienceVolume = Math.max(0, Math.min(1, v));
    this.bed.setVolume(this.ambienceVolume);
    this.applyVolume();
  }

  /** Settings > Sound 'Ambience' on / off. */
  setAmbienceOn(on: boolean): void {
    this.ambienceOn = on;
    this.applyVolume();
  }

  /** The beds follow Sound on/off and the Ambience slider, never Sound fx. */
  private syncAmbience(): void {
    this.bed.set(this.bedScene, this.crowd, this.bedNight, this.enabled, this.bedZone, this.bedWeather);
  }

  /** Only the travelling bard shares the barrel organ's music output. Game cues stay on effects. */
  playTune(notes: readonly (readonly [number, number])[], bus: 'fx' | 'organ' = 'fx'): void {
    const ctx = this.ctx;
    const out = bus === 'organ' ? this.organ : this.fxIn ?? this.master;
    const volume = bus === 'organ' ? this.musicVolume : this.volume;
    if (!ctx || !out || !this.enabled || volume <= 0 || ctx.state !== 'running') return;
    let at = 0;
    for (const [hz, ms] of notes) {
      this.tone(out, 'triangle', hz, hz, (ms / 1000) * 1.1, 0.06, at, 0.02);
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
  setMusicVolume(v: number, backing = 1): void {
    this.musicVolume = v;
    this.music.setVolume(v * backing);
    this.applyVolume();
  }

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    this.applyVolume();
    this.syncAmbience();
  }

  private applyVolume(initial = false): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const set = (node: GainNode | null, level: number): void => {
      if (!node) return;
      if (initial) node.gain.value = level;
      else node.gain.setTargetAtTime(level, now, 0.03);
    };
    set(this.master, volumeGain(this.enabled, this.volume));
    set(this.amb, this.enabled && this.ambienceOn && this.ambienceVolume > 0 ? AMBIENCE_BUS_GAIN : 0);
    // Keep the old curve up to the default, then spread the remaining headroom over 40–100%.
    const v = this.musicVolume;
    const level = v <= 0.4 ? volumeGain(true, v / 0.4) : Math.min(1.6, 1 + (v - 0.4));
    set(this.organ, this.enabled ? AMBIENCE_BUS_GAIN * level : 0);
  }

  /** `rank` only matters for 'found': a rank-pitched ping, rarer = higher. */
  play(name: SoundName, rank: Rank = 'common', pitch = 0): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.enabled || this.volume <= 0 || ctx.state !== 'running') return;
    const nowMs = ctx.currentTime * 1000;
    if (nowMs - (this.last.get(name) ?? -1e9) < MIN_GAP_MS[name]) return;
    this.last.set(name, nowMs);
    if (name === 'step') this.stepFlip = !this.stepFlip;
    this.playParts(baseParts(name, rank, pitch, this.stepFlip));
  }

  /** B5: plays a list of tones and noise bursts built elsewhere (three/audio/blockVoice.ts); the caller throttles. */
  playParts(parts: readonly SoundPart[], bus: SoundBus = 'fx'): void {
    const ctx = this.ctx;
    const out = bus === 'amb' ? this.amb : bus === 'organ' ? this.organ : this.fxIn;
    if (!ctx || !out || !this.enabled || (bus === 'fx' && this.volume <= 0) || ctx.state !== 'running') return;
    for (const p of parts) {
      if (p.t === 'tone') this.tone(out, p.wave, p.f0, p.f1, p.s, p.g, p.delay ?? 0, p.a);
      else this.hiss(out, p.s, p.g, p.filter, p.freq, p.a);
    }
  }

  /** One note that fades out; the pitch slides from f0 to f1. */
  private tone(out: AudioNode, wave: Wave, f0: number, f1: number, seconds: number, gain: number, delay = 0, attack = TONE_ATTACK_S): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, t + seconds);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  /** A short burst of filtered noise. */
  private hiss(out: AudioNode, seconds: number, gain: number, filter: BiquadFilterType, freq: number, attack = Math.min(HISS_ATTACK_S, seconds / 4)): void {
    const ctx = this.ctx;
    if (!ctx || !this.noise) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true; // it starts anywhere in the buffer and may run past the end
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random() * NOISE_S, seconds + 0.02);
  }
}
