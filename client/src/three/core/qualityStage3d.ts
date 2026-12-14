// QUALITY CONTROL (ROADMAP 2.9; decisions in core/quality3d.ts): reads the device pref (localStorage ph3d:quality, or ?quality= in the
// URL for a test run), the device hints and the startup probe, and tells the stage (core/stage.ts) what to apply. One per page; the
// Settings row (game/settingsRows3d.ts) reaches it through activeQuality(). Device setting only, never in the save. No game rules.
import {
  type DeviceHints,
  PROBE_FRAMES,
  PROBE_SKIP,
  QUALITY,
  QUALITY_AUTO_ENABLED,
  type QualityPref,
  type QualitySettings,
  type QualityTier,
  parseQualityPref,
  startTier,
  tierAfterProbe,
} from './quality3d.ts';
import { pageSearch } from '../../api/pageQuery.ts';

const KEY = 'ph3d:quality';

export interface QualityControl {
  readonly pref: QualityPref;
  readonly tier: QualityTier;
  readonly settings: QualitySettings;
  /** The antialias the WebGL context was made with (a change needs a reload). */
  readonly contextAntialias: boolean;
  setPref(p: QualityPref): void;
  /** Called with the new settings whenever the tier changes (the Settings row, the probe). */
  onChange(f: (s: QualitySettings, tier: QualityTier) => void): void;
  /** Every drawn room frame: the startup probe (Auto only) measures the first frames and may step the tier down once. */
  probeFrame(now: number): void;
}

function readHints(): DeviceHints {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  return {
    dpr: window.devicePixelRatio || 1,
    width: window.innerWidth,
    height: window.innerHeight,
    touch: coarse,
    memoryGB: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
    cores: typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency > 0 ? nav.hardwareConcurrency : null,
  };
}

function readPref(): { pref: QualityPref; fromUrl: boolean } {
  try {
    const url = parseQualityPref(new URLSearchParams(pageSearch()).get('quality'));
    if (url) return { pref: url, fromUrl: true };
    return { pref: parseQualityPref(localStorage.getItem(KEY)) ?? 'auto', fromUrl: false };
  } catch {
    return { pref: 'auto', fromUrl: false };
  }
}

let active: QualityControl | null = null;
/** The page's quality control (null before the stage exists). */
export const activeQuality = (): QualityControl | null => active;

export function createQualityControl(): QualityControl {
  const hints = readHints();
  let { pref } = readPref();
  let tier = startTier(pref, hints);
  const contextAntialias = QUALITY[tier].antialias;
  const hooks: ((s: QualitySettings, t: QualityTier) => void)[] = [];
  const set = (t: QualityTier): void => {
    if (t === tier) return;
    tier = t;
    for (const f of hooks) f(QUALITY[tier], tier);
  };
  // The probe: skip PROBE_SKIP frames (shader compiles, intro), then collect PROBE_FRAMES deltas; a hidden tab's long gaps are left out.
  // Test runs (?e2e) never probe: a software-rendered headless browser is slow, and a test wants the same tier every run.
  let probeDone = !QUALITY_AUTO_ENABLED || pref !== 'auto' || new URLSearchParams(pageSearch()).has('e2e');
  let seen = 0;
  let last = 0;
  const deltas: number[] = [];
  const control: QualityControl = {
    get pref() {
      return pref;
    },
    get tier() {
      return tier;
    },
    get settings() {
      return QUALITY[tier];
    },
    contextAntialias,
    setPref(p) {
      pref = p;
      try {
        localStorage.setItem(KEY, p);
      } catch {
        // Not saved: the choice still holds for this visit.
      }
      probeDone = true; // a player's choice is never overruled by the probe
      set(startTier(p, readHints()));
    },
    onChange(f) {
      hooks.push(f);
    },
    probeFrame(now) {
      if (probeDone) return;
      const d = last ? now - last : 0;
      last = now;
      if (++seen <= PROBE_SKIP || d <= 0 || d > 250 || document.hidden) return;
      deltas.push(d);
      if (deltas.length < PROBE_FRAMES) return;
      probeDone = true;
      set(tierAfterProbe(tier, deltas));
    },
  };
  active = control;
  return control;
}
