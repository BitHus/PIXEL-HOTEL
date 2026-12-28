// PHONE QUALITY TIER (ROADMAP 2.9, CP7; docs/PERF-2DEC.md): High / Medium / Low graphics settings for the 3D renderer, picked
// automatically from device hints (pixel ratio, screen size, touch, memory and core hints) and a short startup frame-time probe,
// or chosen in Settings (Quality: Auto / High / Medium / Low, a DEVICE pref, never in the save). Pure decisions here; core/stage.ts
// applies them. High = the approved look exactly as before (pixel ratio up to 2, 2048 PCF sun shadow, every light).

export type QualityTier = 'high' | 'medium' | 'low';
export type QualityPref = 'auto' | QualityTier;

export interface QualitySettings {
  /** The renderer's pixel ratio is min(devicePixelRatio, this). */
  maxPixelRatio: number;
  /** MSAA; fixed when the WebGL context is made (a change applies after a reload). */
  antialias: boolean;
  /** The sun casts shadows. */
  shadows: boolean;
  /** Sun shadow map size (square). */
  shadowMapSize: number;
  /** 0 = every candle and torch flame keeps its own light; N = N pooled lights follow the flames nearest the view (core/lightPool3d.ts). */
  lightPool: number;
  /** 4.7: the sun's shadow map is redrawn at most every Nth frame (2 = 30 Hz at 60 fps), and at once after a change of room (core/stage.ts). */
  shadowEvery: number;
}
// Particles are not part of the tier: Settings > Effects already defaults to Light on a phone (core/particles3d.ts readEffects).

export const QUALITY: Record<QualityTier, QualitySettings> = {
  high: { maxPixelRatio: 2, antialias: true, shadows: true, shadowMapSize: 2048, lightPool: 0, shadowEvery: 1 },
  medium: { maxPixelRatio: 1.5, antialias: true, shadows: true, shadowMapSize: 1024, lightPool: 6, shadowEvery: 2 },
  low: { maxPixelRatio: 1, antialias: false, shadows: false, shadowMapSize: 512, lightPool: 4, shadowEvery: 2 },
};

/** 28 DEC: on a touch screen Auto draws High's shadow map every second frame: the same map, lights and sharpness (the approved look), about half
 *  the shadow work. High picked by hand stays High to the letter. */
export function settingsFor(tier: QualityTier, pref: QualityPref, touch: boolean): QualitySettings {
  const s = QUALITY[tier];
  return pref === 'auto' && touch && s.shadowEvery < 2 ? { ...s, shadowEvery: 2 } : s;
}

/** Should the shadow map be redrawn this frame? dirty = a caster changed since the last redraw; framesSince = frames since that redraw. */
export function shadowRedrawNow(dirty: boolean, framesSince: number, every: number): boolean {
  return dirty && framesSince >= Math.max(1, every);
}

export const QUALITY_TIERS: readonly QualityTier[] = ['high', 'medium', 'low'];
export const QUALITY_PREFS: readonly QualityPref[] = ['auto', 'high', 'medium', 'low'];
export const QUALITY_LABEL: Record<QualityPref, string> = { auto: 'Auto', high: 'High', medium: 'Medium', low: 'Low' };

export interface DeviceHints {
  /** window.devicePixelRatio. */
  dpr: number;
  /** CSS px. */
  width: number;
  height: number;
  /** A coarse pointer (phone, tablet). */
  touch: boolean;
  /** navigator.deviceMemory (GB, capped at 8 by the browser), null when unknown. */
  memoryGB: number | null;
  /** navigator.hardwareConcurrency, null when unknown. */
  cores: number | null;
}

/** The tier from hints alone: a PC is High; a phone or tablet is Medium (a full-DPR 3x phone screen is ~4x the pixels of 1.5x); a weak device is Low. */
export function tierFromHints(h: DeviceHints): QualityTier {
  const weakMemory = h.memoryGB !== null && h.memoryGB <= 2;
  const weakCpu = h.cores !== null && h.cores <= 2;
  if (weakMemory || weakCpu) return 'low';
  if (!h.touch) {
    // A big screen at a high pixel ratio (4K laptop) on a low-memory machine renders a lot of pixels: Medium.
    const devicePx = h.width * h.height * Math.min(h.dpr, 2) ** 2;
    if (h.memoryGB !== null && h.memoryGB <= 4 && devicePx > 4_000_000) return 'medium';
    return 'high';
  }
  if (h.memoryGB !== null && h.memoryGB <= 3) return 'low';
  if (h.cores !== null && h.cores <= 4 && h.memoryGB !== null) return 'low'; // Safari tells no memory and rounds the cores down: Medium, the probe decides
  return 'medium';
}

/** Probe thresholds: the median frame of the probe above STEP_MS (under ~40 fps) takes High to Medium, above DROP_MS (under ~22 fps) any tier to Low.
 *  Medium stays Medium in between: a phone that is held at 30 fps (battery saver) looks just like one that is a little too slow. */
export const PROBE_STEP_MS = 25;
export const PROBE_DROP_MS = 45;
/** Frames the probe skips (shader compiles, the intro) and then measures. */
export const PROBE_SKIP = 40;
export const PROBE_FRAMES = 90;

export function median(xs: readonly number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
}

/** The tier after the startup probe (frame deltas in ms). Never steps UP: the probe only rescues a struggling device. */
export function tierAfterProbe(tier: QualityTier, frameMs: readonly number[]): QualityTier {
  if (frameMs.length < 10) return tier;
  const m = median(frameMs);
  if (m > PROBE_DROP_MS) return 'low';
  if (m > PROBE_STEP_MS) return tier === 'high' ? 'medium' : tier;
  return tier;
}

/** Longer gaps between two drawn frames are no frame time: the world behind a full panel is drawn every 250 ms (core/framePace.ts REST_DRAW_MS). */
export const PROBE_GAP_MS = 200;
/** The probe starts this long after the places are in (ms). */
export const PROBE_START_MS = 2000;

/** What the probe found holds this long on this device: no new measuring, and not the same step down at every start. */
export const REMEMBER_MS = 7 * 24 * 3600 * 1000;
export const rememberedText = (tier: QualityTier, now: number): string => JSON.stringify({ tier, at: now });
/** The tier the probe found earlier; null = none, too old, from a clock ahead of this one, or not readable. */
export function rememberedTier(raw: string | null, now: number): QualityTier | null {
  try {
    const r = JSON.parse(raw ?? 'null') as { tier?: unknown; at?: unknown } | null;
    if (typeof r?.at !== 'number' || now < r.at || now - r.at > REMEMBER_MS) return null;
    return QUALITY_TIERS.find((t) => t === r.tier) ?? null;
  } catch {
    return null;
  }
}
/** The lighter of two tiers. */
export const lowerTier = (a: QualityTier, b: QualityTier): QualityTier => QUALITY_TIERS[Math.max(QUALITY_TIERS.indexOf(a), QUALITY_TIERS.indexOf(b))]!;

/** A pref string from storage or the URL; anything else = null. */
export function parseQualityPref(v: string | null | undefined): QualityPref | null {
  return v === 'auto' || v === 'high' || v === 'medium' || v === 'low' ? v : null;
}

/** Settings row order: Auto -> High -> Medium -> Low -> Auto. */
export function nextQualityPref(p: QualityPref): QualityPref {
  return QUALITY_PREFS[(QUALITY_PREFS.indexOf(p) + 1) % QUALITY_PREFS.length]!;
}

/**
 * FLAGS (2 Dec, default OFF until Medium / Low are judged on screen by the owner): with QUALITY_AUTO_ENABLED off, Auto = High on every
 * device (settingsFor above) and no probe (28 Dec, side by side in the tavern: Medium is softer and loses the thin floor lines; the game looks exactly as before; Medium / Low only when the player picks them in Settings). With
 * SHADOW_ON_CHANGE_ENABLED off the casters are not compared (core/shadowDirty3d.ts unused): High redraws the shadow every frame, Medium every 2nd.
 */
export const QUALITY_AUTO_ENABLED = false;
export const SHADOW_ON_CHANGE_ENABLED = false;

/** The tier in use: a fixed pref wins; Auto = the hints (the probe may lower it later), or High while the auto flag is off. */
export function startTier(pref: QualityPref, h: DeviceHints, auto = QUALITY_AUTO_ENABLED): QualityTier {
  if (pref !== 'auto') return pref;
  return auto ? tierFromHints(h) : 'high';
}

/** The settings row text: 'Quality: Auto (Medium)' or 'Quality: Low'. */
export function qualityRowLabel(pref: QualityPref, tier: QualityTier): string {
  return pref === 'auto' ? `Quality: Auto (${QUALITY_LABEL[tier]})` : `Quality: ${QUALITY_LABEL[pref]}`;
}
