// QUALITY CONTROL (ROADMAP 2.9; decisions in core/quality3d.ts): reads the device pref (localStorage ph3d:quality, or ?quality= in the
// URL for a test run) and the startup probe, and tells the stage (core/stage.ts) what to apply. One per page; the
// Settings row (game/settingsRows3d.ts) reaches it through activeQuality(). Device setting only, never in the save. No game rules.
import {
  BEAT_FRAMES,
  bestRound,
  type DeviceHints,
  PROBE_FRAMES,
  PROBE_GAP_MS,
  PROBE_ROUNDS,
  PROBE_SKIP,
  QUALITY,
  QUALITY_AUTO_ENABLED,
  type QualityPref,
  type QualitySettings,
  type QualityTier,
  parseQualityPref,
  rememberedText,
  rememberedTier,
  screenHeld,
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
  /** The world is covered and not drawn (core/unseenSwap3d.ts): a lower tier the probe found is put on now, so nobody sees the lights change. */
  applyFound(): Promise<void>;
  /** Every drawn room frame: the probe (Auto only) measures frames and may find a lower tier. Only ever down: High, Medium, Low, never back. */
  probeFrame(now: number): void;
  /** A frame the game left undrawn on purpose (a full panel, a cover): the time over it is no frame time. */
  probeSkip(): void;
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

/** How long the screen's own beat may take to count (ms): a hidden tab beats not at all. */
const BEAT_MAX_MS = 900;
/** The screen's own beat while nothing is drawn: the gaps between animation frames (few or none when it takes too long). */
export function screenBeat(): Promise<number[]> {
  return new Promise((done) => {
    const gaps: number[] = [];
    let last = 0;
    const timer = setTimeout(() => done(gaps), BEAT_MAX_MS);
    const beat = (now: number): void => {
      if (last) gaps.push(now - last);
      last = now;
      if (gaps.length < BEAT_FRAMES) return void requestAnimationFrame(beat);
      clearTimeout(timer);
      done(gaps);
    };
    requestAnimationFrame(beat);
  });
}

export function createQualityControl(autoOn = QUALITY_AUTO_ENABLED, beat = screenBeat): QualityControl {
  const asked = readPref();
  let pref = asked.pref;
  // Test runs (?e2e, a browser driven by a tool) stay on High and never probe: a software-rendered headless browser is slow, and a test wants the same
  // tier every run. ?quality=auto asks for the measuring itself.
  const tool = navigator.webdriver === true && !(asked.fromUrl && pref === 'auto');
  const auto = autoOn && !tool && !new URLSearchParams(pageSearch()).has('e2e');
  let found = auto ? readFound() : null;
  let tier = startTier(pref, found);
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
  let probeDone = !auto || pref !== 'auto' || found === 'high' || found === 'low';
  let started = false;
  let waiting: QualityTier | null = null;
  let seen = 0;
  let last = 0;
  let rounds: number[][] = [[]];
  const keep = (t: QualityTier): void => {
    found = t;
    try {
      localStorage.setItem(FOUND_KEY, rememberedText(t, Date.now()));
    } catch {
      // Not remembered: measured again at the next start.
    }
  };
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
      set(startTier(p, found));
    },
    onChange(f) {
      hooks.push(f);
    },
    startProbe() {
      started = true;
      seen = 0;
      last = 0;
    },
    async applyFound() {
      if (waiting === 'medium') {
        // Around 30 pictures a second: too slow, or only held there by a battery saver? The bare screen tells.
        const gaps = await beat();
        if (gaps.length < BEAT_FRAMES || waiting !== 'medium') return; // not sure, or the player chose meanwhile
        if (screenHeld(gaps)) return void (waiting = null); // not remembered: the next start measures again
        keep('medium');
        probeDone = false; // Medium may still prove too heavy: measured once more, in the lighter picture
        rounds = [[]];
        seen = 0;
      }
      if (waiting) set(waiting);
      waiting = null;
    },
    probeSkip() {
      last = 0;
    },
    probeFrame(now) {
      if (probeDone || !started) return;
      const d = last ? now - last : 0;
      last = now;
      if (++seen <= PROBE_SKIP || d <= 0 || d > PROBE_GAP_MS || document.hidden) return;
      const round = rounds[rounds.length - 1]!;
      round.push(d);
      if (round.length < PROBE_FRAMES) return;
      if (rounds.length < PROBE_ROUNDS) return void rounds.push([]);
      probeDone = true;
      const next = tierAfterProbe(tier, bestRound(rounds));
      if (next !== tier) waiting = next;
      if (next !== 'medium') keep(next); // Medium is only sure after applyFound
    },
  };
  active = control;
  return control;
}
