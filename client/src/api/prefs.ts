// Device settings (atmosphere step): sound on/off, volume and lighting on/off. They are about
// this device, not the game, so they are kept next to the save (through the same SaveStorage
// interface) and not inside it.

import { AMBIENCE_DEFAULT_VOLUME, NAMEPLATE_DEFAULT_MODE, PREFS_KEY, SOUND_DEFAULT_VOLUME, type NameplateMode } from '@pixel-hotel/shared';
import type { SaveStorage } from './saveStorage.ts';

/** The music volume a new player starts with (0 to 1). */
export const MUSIC_DEFAULT_VOLUME = 0.4;

export interface Prefs {
  sound: boolean;
  /** 0 to 1. */
  volume: number;
  /** AU-2: music volume 0 to 1 (`volume` is the sound-effects volume). */
  musicVolume: number;
  /** I3: the Ambience slider 0 to 1 (place beds and ambient one-shots; 0 = off). */
  ambienceVolume: number;
  lighting: boolean;
  /** Show the faint cell grid while placing furniture and painting floors (step BG1). */
  cellGrid: boolean;
  /** Show what you got as small icons above the avatar's head (step BG3 B). */
  popups: boolean;
  /** Show the display name above each avatar (step 9g-1). */
  nameTags: boolean;
  /** True once the one-time Inn door hint toast was shown (step MB-3): it never shows again on this device. */
  doorHintSeen: boolean;
  /** Reduce effects (outdoors rework C11): no hit-stop, shake, particles, squash or other juice; damage numbers and sounds stay. */
  reduceEffects: boolean;
  // Owner 19 Nov: the old followCamera pref (Locked / Free look) is gone: the camera is always locked in play mode (Look around is a session toggle in More); a stored value is ignored.
  /** VG-1: keys of the one-time hint chips already shown (shared/src/hints.ts). */
  hintsSeen: string[];
  /** MISCLICK-PROOF: the Settings toggle 'Big tap targets'; null = not chosen yet (on for touch, off for a mouse: shared bigTapsOn). */
  bigTaps: boolean | null;
  /** J4: Settings 'Reduce shake'; null = not chosen (follows prefers-reduced-motion). */
  reduceShake: boolean | null;
  /** Settings 'Find effects': the chime, the small sparkle and the legendary slow-down and burst on a good find (findMoment.ts). */
  findEffects: boolean;
  /** G4 (21 Dec): Settings 'Gem tinks': the tiny tink per gem picked up (default on). */
  gemTink: boolean;
  /** PICKUP FILTER (idea 13): 'all' = the magnet takes every ground drop; 'rare' = Rare and better only (common ones are picked by walking onto them). */
  pickup: 'all' | 'rare';
  /** 3D STICK IN ROOMS: Settings 'Move with'; null = not chosen (Both everywhere since AUDIT 2 DEC: defaultMode). */
  moveWith: 'joystick' | 'tap' | 'both' | null;
  /** CONTROLS BY PLACE (trial): Settings 'Controls: By place / Same everywhere'; null = not chosen (Same everywhere; ?controls=place overrides). */
  controls: 'same' | 'place' | 'thumbs' | null;
  /** TWO THUMBS (?controls=thumbs): Settings 'Left-handed' = the stick on the right, the action buttons on the left (body.hand-left). */
  leftHand: boolean;
  /** TWO THUMBS: the first-time chevron hint is done (the stick was dragged 2 s in total, or 3 run entries showed it). */
  stickHintDone: boolean;
  /** TWO THUMBS: how many run entries showed the chevron hint (at most 3). */
  stickHintRuns: number;
  /** MUG TOWER: the best tower height (mugs) on this device; score only, 0 = none yet. */
  mugTowerBest: number;
  /** BARREL BOWLING: the best total (3 frames) on this device; score only, 0 = none yet. */
  barrelBowlingBest: number;
  /** BARD'S BEAT: the best streak (notes in a row) on this device; score only, 0 = none yet. */
  bardBeatBest: number;
  /** FUN 19 Dec THREE DARTS (carnival darts card): the best round total on this device; score only, 0 = none yet. */
  dartsBest: number;
  /** THREE DARTS: the week (cravings.ts weekIndexOf, Monday 00:00 UTC) of dartsWeekBest; -1 = none. */
  dartsWeek: number;
  /** THREE DARTS: the best round total of week dartsWeek; score only. */
  dartsWeekBest: number;
  /** REALM S4 QUICK BREAK (Settings, never paid): realm blocks break in half the hits (shared realmHardness quick). */
  quickBreak: boolean;
  /** GP3-5 TOOL SWEEPS (Settings 'Sweep: On / Off'): an iron or steel pickaxe also hits the line behind the block; false = one block per swing. */
  sweep: boolean;
  /** FREE ROTATION (owner 2 Dec): Settings 'Camera: Free / Snap to quarters'; false = Free (the default), true = a turn settles on a quarter view. */
  cameraSnap: boolean;
  /** F1 FISHING VIEW (Settings 'Fishing close-up: on / off', default on): the camera eases in on the angler and the bobber while a line is out. */
  fishCamera: boolean;
  /** ST3-3 NAMEPLATES: Settings > Controls 'Names: Near / All / Off' (default Near). */
  nameplates: NameplateMode;
  /** SERVING LOOP 4 DEC ONE-TAP CARRY (trial, Settings 'One-tap carry', same as ?autocarry=1): the poured mug goes straight to the guest it was for. Default off. */
  autoCarry: boolean;
}

/** The old device key of 'Find effects' (before it moved into prefs); read once as a fallback, then removed. */
export const LEGACY_FIND_EFFECTS_KEY = 'pb_find_effects';

export const DEFAULT_PREFS: Prefs = { sound: true, volume: SOUND_DEFAULT_VOLUME, musicVolume: MUSIC_DEFAULT_VOLUME, ambienceVolume: AMBIENCE_DEFAULT_VOLUME, lighting: true, cellGrid: true, popups: true, nameTags: true, doorHintSeen: false, reduceEffects: false, hintsSeen: [], bigTaps: null, reduceShake: null, findEffects: true, gemTink: true, pickup: 'all', moveWith: null, controls: null, leftHand: false, stickHintDone: false, stickHintRuns: 0, mugTowerBest: 0, barrelBowlingBest: 0, bardBeatBest: 0, dartsBest: 0, dartsWeek: -1, dartsWeekBest: 0, quickBreak: false, sweep: true, cameraSnap: false, fishCamera: true, nameplates: NAMEPLATE_DEFAULT_MODE, autoCarry: false };

/** J4: the effective Reduce shake: the player's choice, else on when the device asks for reduced motion. */
export function reduceShakeOn(pref: boolean | null, reducedMotion: boolean = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches): boolean {
  return pref ?? reducedMotion;
}

/** Reads stored settings; anything missing or wrong becomes the default. */
export function parsePrefs(text: string | null): Prefs {
  let raw: unknown = null;
  try {
    raw = text === null ? null : JSON.parse(text);
  } catch {
    raw = null;
  }
  const o = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const volume = typeof o.volume === 'number' && Number.isFinite(o.volume) ? Math.max(0, Math.min(1, o.volume)) : DEFAULT_PREFS.volume;
  return {
    sound: typeof o.sound === 'boolean' ? o.sound : DEFAULT_PREFS.sound,
    volume,
    musicVolume: typeof o.musicVolume === 'number' && Number.isFinite(o.musicVolume) ? Math.max(0, Math.min(1, o.musicVolume)) : DEFAULT_PREFS.musicVolume,
    ambienceVolume: typeof o.ambienceVolume === 'number' && Number.isFinite(o.ambienceVolume) ? Math.max(0, Math.min(1, o.ambienceVolume)) : DEFAULT_PREFS.ambienceVolume,
    lighting: typeof o.lighting === 'boolean' ? o.lighting : DEFAULT_PREFS.lighting,
    cellGrid: typeof o.cellGrid === 'boolean' ? o.cellGrid : DEFAULT_PREFS.cellGrid,
    popups: typeof o.popups === 'boolean' ? o.popups : DEFAULT_PREFS.popups,
    nameTags: typeof o.nameTags === 'boolean' ? o.nameTags : DEFAULT_PREFS.nameTags,
    doorHintSeen: typeof o.doorHintSeen === 'boolean' ? o.doorHintSeen : DEFAULT_PREFS.doorHintSeen,
    reduceEffects: typeof o.reduceEffects === 'boolean' ? o.reduceEffects : DEFAULT_PREFS.reduceEffects,
    hintsSeen: Array.isArray(o.hintsSeen) ? o.hintsSeen.filter((k): k is string => typeof k === 'string').slice(0, 64) : [],
    bigTaps: typeof o.bigTaps === 'boolean' ? o.bigTaps : null,
    reduceShake: typeof o.reduceShake === 'boolean' ? o.reduceShake : null,
    findEffects: typeof o.findEffects === 'boolean' ? o.findEffects : DEFAULT_PREFS.findEffects,
    gemTink: typeof o.gemTink === 'boolean' ? o.gemTink : DEFAULT_PREFS.gemTink,
    pickup: o.pickup === 'rare' ? 'rare' : 'all',
    mugTowerBest: typeof o.mugTowerBest === 'number' && Number.isFinite(o.mugTowerBest) ? Math.max(0, Math.min(999, Math.floor(o.mugTowerBest))) : 0,
    barrelBowlingBest: typeof o.barrelBowlingBest === 'number' && Number.isFinite(o.barrelBowlingBest) ? Math.max(0, Math.min(999, Math.floor(o.barrelBowlingBest))) : 0,
    bardBeatBest: typeof o.bardBeatBest === 'number' && Number.isFinite(o.bardBeatBest) ? Math.max(0, Math.min(999, Math.floor(o.bardBeatBest))) : 0,
    dartsBest: typeof o.dartsBest === 'number' && Number.isFinite(o.dartsBest) ? Math.max(0, Math.min(999, Math.floor(o.dartsBest))) : 0,
    dartsWeek: typeof o.dartsWeek === 'number' && Number.isFinite(o.dartsWeek) ? Math.max(-1, Math.floor(o.dartsWeek)) : -1,
    dartsWeekBest: typeof o.dartsWeekBest === 'number' && Number.isFinite(o.dartsWeekBest) ? Math.max(0, Math.min(999, Math.floor(o.dartsWeekBest))) : 0,
    controls: o.controls === 'same' || o.controls === 'place' || o.controls === 'thumbs' ? o.controls : null,
    leftHand: o.leftHand === true,
    stickHintDone: o.stickHintDone === true,
    stickHintRuns: typeof o.stickHintRuns === 'number' && Number.isFinite(o.stickHintRuns) ? Math.max(0, Math.min(3, Math.floor(o.stickHintRuns))) : 0,
    quickBreak: o.quickBreak === true,
    sweep: o.sweep !== false,
    cameraSnap: o.cameraSnap === true,
    fishCamera: o.fishCamera !== false,
    nameplates: o.nameplates === 'all' || o.nameplates === 'off' || o.nameplates === 'near' ? o.nameplates : DEFAULT_PREFS.nameplates,
    moveWith: o.moveWith === 'joystick' || o.moveWith === 'tap' || o.moveWith === 'both' ? o.moveWith : null,
    autoCarry: o.autoCarry === true,
  };
}

/** True when the stored text already holds this pref as a boolean (so the legacy key is not needed). */
function storedHasBoolean(text: string | null, key: keyof Prefs): boolean {
  try {
    const raw: unknown = text === null ? null : JSON.parse(text);
    return typeof raw === 'object' && raw !== null && typeof (raw as Record<string, unknown>)[key] === 'boolean';
  } catch {
    return false;
  }
}

export function loadPrefs(storage: SaveStorage): Prefs {
  const text = storage.get(PREFS_KEY);
  const prefs = parsePrefs(text);
  if (!storedHasBoolean(text, 'findEffects')) {
    // One-time move of the old 'pb_find_effects' key ('off' = off, anything else = on). The old key goes only once the new value is saved.
    const legacy = storage.get(LEGACY_FIND_EFFECTS_KEY);
    if (legacy !== null) {
      prefs.findEffects = legacy !== 'off';
      if (savePrefs(storage, prefs)) storage.remove(LEGACY_FIND_EFFECTS_KEY);
    }
  }
  return prefs;
}

/** Saves the prefs; returns false when the storage refused the write. */
export function savePrefs(storage: SaveStorage, prefs: Prefs): boolean {
  return storage.set(PREFS_KEY, JSON.stringify(prefs));
}
