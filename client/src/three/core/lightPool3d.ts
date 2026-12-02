// LIGHT POOL (ROADMAP 4.6 / 2.9, CP5; docs/PERF-2DEC.md): on Medium and Low every PointLight of the room scene (ceiling lamps, the
// hearth fire, candle and torch flames, lit blocks, the night glow) is HIDDEN for good and a fixed pool of N PointLights takes the place
// of the N that light the view most (intensity x nearness to the middle of the view). The scene's light count never changes while you
// play (a changed count recompiles every lit shader = a hitch), and the per-pixel cost stays N lights however many lamps and candles
// the player places; a light at intensity 0 (a lamp switched off by day, an unlit block) no longer costs anything. A slot that moves to
// another light fades out and in (FADE_S), so nothing pops. The owners of the hidden lights keep animating them (flicker, night): the
// slots copy intensity, colour and position every frame. Shadow-casting lights are never pooled. Pure helpers first; no game rules.
import * as THREE from 'three';

export interface PoolSource<K> {
  key: K;
  x: number;
  z: number;
  intensity: number;
  /** PointLight.distance (0 = endless). */
  range: number;
}

/** How much a light matters to the view: its intensity, fading to a floor of 5% at range + 2 units from the focus; 0 when it is off. */
export function lightScore(s: PoolSource<unknown>, fx: number, fz: number): number {
  if (s.intensity <= 0.01) return 0;
  const d = Math.hypot(s.x - fx, s.z - fz);
  const reach = (s.range > 0 ? s.range : 12) + 2;
  return s.intensity * Math.max(0.05, 1 - d / reach);
}

/** The keys of the n lights that matter most to the view (lights that are off never count), best first. */
export function topKeys<K>(sources: readonly PoolSource<K>[], fx: number, fz: number, n: number): K[] {
  if (n <= 0) return [];
  return sources
    .map((s) => ({ k: s.key, v: lightScore(s, fx, fz) }))
    .filter((s) => s.v > 0)
    .sort((a, b) => b.v - a.v)
    .slice(0, n)
    .map((s) => s.k);
}

/**
 * Stable slot assignment: a slot keeps its source while that source is still wanted; freed slots take the wanted sources no slot has yet
 * (in wanted order); a slot with nothing left gets null. Returns the next slot list (same length as `slots`).
 */
export function assignSlots<K extends object | string | number>(slots: readonly (K | null)[], wanted: readonly K[]): (K | null)[] {
  const want = new Set<K>(wanted);
  const next: (K | null)[] = slots.map((k) => (k !== null && want.has(k) ? k : null));
  const taken = new Set<K>(next.filter((k): k is K => k !== null));
  const free = wanted.filter((k) => !taken.has(k));
  for (let i = 0; i < next.length && free.length; i++) if (next[i] === null) next[i] = free.shift()!;
  return next;
}

/** Seconds a slot takes to fade out (and in again) when it moves to another light. */
export const FADE_S = 0.25;
/** The ranking is redone every frame (a handful of lights): a light its owner shows again is hidden before the draw, so the count never blinks. */
const POOL = 'lightPool';
const KEEP_BONUS = 1.25;

interface Slot {
  light: THREE.PointLight;
  /** The scene light it stands in for (hidden), or null. */
  src: THREE.PointLight | null;
  /** The light it moves to once faded out. */
  want: THREE.PointLight | null;
  w: number;
}

export class LightPool3d {
  private slots: Slot[] = [];
  /** Scene lights hidden by the pool (shown again when the pool turns off). */
  private hidden = new Set<THREE.PointLight>();
  private last = 0;
  private readonly at = new THREE.Vector3();

  constructor(private readonly scene: THREE.Scene) {}

  get size(): number {
    return this.slots.length;
  }

  /** 0 = off (every light shows again). Changing the size changes the light count once (one recompile). */
  setSize(n: number): void {
    if (n === this.slots.length) return;
    for (const s of this.slots) s.light.removeFromParent();
    this.slots = [];
    if (n <= 0) {
      for (const l of this.hidden) l.visible = true;
      this.hidden.clear();
      return;
    }
    for (let i = 0; i < n; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 4, 1.6);
      light.name = POOL;
      this.scene.add(light);
      this.slots.push({ light, src: null, want: null, w: 0 });
    }
  }

  /** Every frame before the draw (world matrices are current): focus = the ground point in the middle of the view; now in ms. */
  update(fx: number, fz: number, now: number): void {
    if (!this.slots.length) return;
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.pick(fx, fz);
    for (const s of this.slots) {
      if (s.want !== s.src) {
        s.w = Math.max(0, s.w - dt / FADE_S);
        if (s.w === 0) s.src = s.want;
      } else if (s.src) s.w = Math.min(1, s.w + dt / FADE_S);
      const src = s.src;
      if (!src) {
        s.light.intensity = 0;
        continue;
      }
      src.getWorldPosition(this.at);
      s.light.position.copy(this.at);
      s.light.color.copy(src.color);
      s.light.distance = src.distance;
      s.light.decay = src.decay;
      s.light.intensity = src.intensity * s.w;
    }
  }

  private pick(fx: number, fz: number): void {
    const sources: PoolSource<THREE.PointLight>[] = [];
    const seen = new Set<THREE.PointLight>();
    const kept = new Set(this.slots.map((s) => s.want));
    this.scene.traverse((o) => {
      if (!(o instanceof THREE.PointLight) || o.name === POOL || o.castShadow) return;
      // A light its owner hid before the pool saw it stays out; one the owner shows again (visible = on) is hidden again.
      if (!o.visible && !this.hidden.has(o)) return;
      o.visible = false;
      this.hidden.add(o);
      seen.add(o);
      o.getWorldPosition(this.at);
      // HYSTERESIS: a light that has a slot counts 25% more, so two near-equal lights never swap slots back and forth.
      sources.push({ key: o, x: this.at.x, z: this.at.z, intensity: o.intensity * (kept.has(o) ? KEEP_BONUS : 1), range: o.distance });
    });
    // Lights that left the scene (a model picked up, a room redrawn) are forgotten.
    for (const l of this.hidden) if (!seen.has(l)) this.hidden.delete(l);
    const next = assignSlots(
      this.slots.map((s) => s.want),
      topKeys(sources, fx, fz, this.slots.length),
    );
    for (const [i, s] of this.slots.entries()) s.want = next[i] ?? null;
  }
}
