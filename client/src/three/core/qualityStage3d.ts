// QUALITY CONTROL (ROADMAP 2.9; decisions in core/quality3d.ts): reads the device pref (localStorage ph3d:quality, or ?quality= in the
// URL for a test run), the device hints and the startup probe, and tells the stage (core/stage.ts) what to apply. One per page; the
// Settings row (game/settingsRows3d.ts) reaches it through activeQuality(). Device setting only, never in the save. No game rules.
import {
  type DeviceHints,
  lowerTier,
  PROBE_FRAMES,
  PROBE_GAP_MS,
  PROBE_SKIP,
  QUALITY,
  QUALITY_AUTO_ENABLED,
  type QualityPref,
  type QualitySettings,
  type QualityTier,
  parseQualityPref,
  rememberedText,
  rememberedTier,
  settingsFor,
  startTier,
  tierAfterProbe,
} from './quality3d.ts';
import { pageSearch } from '../../api/pageQuery.ts';

const KEY = 'ph3d:quality';
/** What the probe found on this device (Auto only), with its date. */
const FOUND_KEY = 'ph3d:quality-auto';

export interface QualityControl {
  readonly pref: QualityPref;
  readonly tier: QualityTier;
  readonly settings: QualitySettings;
  /** The antialias the WebGL context was made with (a change needs a reload). */
  readonly contextAntialias: boolean;
  setPref(p: QualityPref): void;
  /** Called with the new settings whenever the tier changes (the Settings row, the probe). */
  onChange(f: (s: QualitySettings, tier: QualityTier) => void): void;
  /** The game is in and quiet: the probe may begin (main.ts). Nothing is measured before. */
  startProbe(): void;
  /** The world is covered (core/unseenSwap3d.ts): a lower tier the probe found is put on now, so nobody sees the lights change. */
  applyFound(): void;
  /** Every drawn room frame: the probe (Auto only) measures PROBE_FRAMES frames and may find a lower tier, once. */
  probeFrame(now: number): void;
}

export function readHints(): DeviceHints {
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

function readFound(): QualityTier | null {
  try {
    return rememberedTier(localStorage.getItem(FOUND_KEY), Date.now());
  } catch {
    return null;
  }
}

export function createQualityControl(autoOn = QUALITY_AUTO_ENABLED): QualityControl {
  // Test runs (?e2e) stay on High and never probe: a software-rendered headless browser is slow, and a test wants the same tier every run.
  const auto = autoOn && !new URLSearchParams(pageSearch()).has('e2e');
  const found = auto ? readFound() : null;
  const tierOf = (p: QualityPref): QualityTier => {
    const t = startTier(p, readHints(), auto);
    return p === 'auto' && found ? lowerTier(t, found) : t;
  };
  let { pref } = readPref();
  let tier = tierOf(pref);
  const { touch } = readHints();
  const contextAntialias = QUALITY[tier].antialias;
  const hooks: ((s: QualitySettings, t: QualityTier) => void)[] = [];
  const set = (t: QualityTier): void => {
    if (t === tier) return;
    tier = t;
    for (const f of hooks) f(settingsFor(tier, pref, touch), tier);
  };
  // The probe: from startProbe() on, skip PROBE_SKIP frames, then collect PROBE_FRAMES deltas; the gaps of a hidden tab or a full panel are left out.
  // What it finds waits for the next covered moment (applyFound), or for the next start.
  let probeDone = !auto || pref !== 'auto' || found !== null;
  let started = false;
  let waiting: QualityTier | null = null;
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
      return settingsFor(tier, pref, touch);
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
      waiting = null;
      set(tierOf(p));
    },
    onChange(f) {
      hooks.push(f);
    },
    startProbe() {
      started = true;
      seen = 0;
      last = 0;
    },
    applyFound() {
      if (waiting) set(waiting);
      waiting = null;
    },
    probeFrame(now) {
      if (probeDone || !started) return;
      const d = last ? now - last : 0;
      last = now;
      if (++seen <= PROBE_SKIP || d <= 0 || d > PROBE_GAP_MS || document.hidden) return;
      deltas.push(d);
      if (deltas.length < PROBE_FRAMES) return;
      probeDone = true;
      waiting = tierAfterProbe(tier, deltas);
      try {
        localStorage.setItem(FOUND_KEY, rememberedText(waiting, Date.now()));
      } catch {
        // Not remembered: measured again at the next start.
      }
    },
  };
  active = control;
  return control;
}
