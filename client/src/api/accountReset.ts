// RESET ACCOUNT (owner 18 Dec: a red row at the very bottom of Settings, so the tutorial and the first hour can be played again).
// The pure part and the storage step; ui/resetAccountSheet.ts draws the two confirms, game/settingsRows3d.ts adds the row.
// Nothing is lost for good: the whole device save goes into ONE archive key first (api/epoch.ts archiveForPlayerReset, the GREAT RESET
// archive format, reason 'player-reset'; the dev word ?restorearchive brings it back). Then the device forgets its first-hour memory
// (guide, New cards, hints: device keys, not the save) and the page reloads into the normal NEW GAME flow (character maker, staged
// discovery, guide from step 1).
// CLOUD (signed in): this device is SIGNED OUT locally (session, last-sync time and owner dropped, the guest auto-start off). The cloud
// save on the server is NOT touched and nothing is sent: the fresh game can never be pushed over it silently, and a later sign-in with no
// shared sync time is a planSync 'ask' (the save choice), never a silent overwrite either way. The guest device secret stays (it is the
// only key to a guest's cloud save). No server call, no SAVE bump.
import { FIRST_TEN_KEY, FROG_TOUR_KEY, GUIDE_FIRST_SEED_KEY, GUIDE_V2_KEY, LAND_DEED_KEY, START_TRIAL_KEY } from '@pixel-hotel/shared';
import { CLOUD_ENDED_KEY, CLOUD_GUEST_OFF_KEY, CLOUD_LASTSYNC_KEY, CLOUD_LASTSYNC_USER_KEY, CLOUD_PROOF_KEY, CLOUD_OWNER_KEY, CLOUD_SENT_KEY, CLOUD_SESSION_KEY } from './cloudSave.ts';
import { EPOCH_NOTE_KEY, PLAYER_RESET_MARK, archiveForPlayerReset } from './epoch.ts';
import { clearHotelPicture } from './hotelPicture.ts';
import type { SaveStorage } from './saveStorage.ts';

/** The word the second step asks for (any case, spaces around ignored). */
export const RESET_WORD = 'RESET';

export const RESET_TEXT = {
  row: 'Reset account (new game)',
  rowHint: 'Start over from the very beginning on this device. All your progress here is lost; a copy is kept',
  title: 'Reset account',
  intro: 'This starts a brand new game on this device, from the character maker and the very first step.',
  goes: 'Gone from your game:',
  goesList: ['Your tavern, rooms, land and everything in them', 'Your bag, gems, clothes, renown, levels and the Book', 'The guide and every place you opened'],
  stays: 'Kept:',
  staysList: ['A copy of this game, set aside on this device (not playable from the menu)', 'Your settings (sound, controls, graphics)'],
  cloudNote: 'You are signed in: this device is signed out. Your cloud save stays on our server as it is, untouched.',
  next: 'Continue',
  cancel: 'Keep my game',
  confirmQuestion: 'Are you sure? All your progress in this game will be lost.',
  typeLabel: `Type ${RESET_WORD} to confirm`,
  yes: 'Reset and start over',
  back: 'Go back',
  failed: 'There is no room to keep a copy of your game, or storage is blocked. Nothing was changed.',
} as const;

export type ResetStep = 'explain' | 'confirm' | 'closed';
export interface ResetState {
  step: ResetStep;
  /** True once the player said yes with the word typed (the caller resets and reloads). */
  confirmed: boolean;
}
export type ResetEvent = { t: 'next' } | { t: 'back' } | { t: 'cancel' } | { t: 'yes'; typed: string };

export const resetStart = (): ResetState => ({ step: 'explain', confirmed: false });

/** The typed word matches (any case, outer spaces ignored). Pure. */
export function resetWordOk(typed: string): boolean {
  return typed.trim().toUpperCase() === RESET_WORD;
}

/** The two-step confirm. Pure: 'yes' counts only at the second step with the word typed; anything else keeps the game. */
export function resetNext(s: ResetState, e: ResetEvent): ResetState {
  if (s.step === 'closed') return s;
  if (e.t === 'cancel') return { step: 'closed', confirmed: false };
  if (s.step === 'explain') return e.t === 'next' ? { step: 'confirm', confirmed: false } : s;
  if (e.t === 'back') return { step: 'explain', confirmed: false };
  if (e.t === 'yes' && resetWordOk(e.typed)) return { step: 'closed', confirmed: true };
  return s;
}

/**
 * The device's first-hour memory in the 3D storage (prefixed): the guide (V2 and the old first-ten), its card and square marks, the
 * first-seed pity, the land deed card, the New cards, the bar-start trial, the step timings, the welcome-back clock.
 * Literal keys are guarded by accountReset.test.ts against their source files.
 */
export const FIRST_HOUR_KEYS: readonly string[] = [
  GUIDE_V2_KEY, FIRST_TEN_KEY, GUIDE_FIRST_SEED_KEY, LAND_DEED_KEY, START_TRIAL_KEY, FROG_TOUR_KEY,
  'pixel-hotel.guide-card-seen', 'pixel-hotel.guide-square-seen', 'pixel-hotel.stage-seen', 'pixel-hotel.stage-card-at',
  'stepTimings', 'lastSeenAt', 'pb_tavern_noticed_uid', 'pixel-hotel.cellar-door-offer-closed', 'pixel-hotel.guide-fish-said', 'pixel-hotel.own-room-seen', 'pixel-hotel.beach-seen',
  'pixel-hotel.crypt-said', 'pixel-hotel.mine-said',
];
/** First-hour marks kept in the plain browser storage (no 3D prefix): the hotel shape hint and the land arrival. */
export const RAW_FIRST_HOUR_KEYS: readonly string[] = ['pb_shape_hint', 'pb_realm_arrival', 'pb_realm_punchglow', 'pb_land_lastvisit'];
/** The cloud keys dropped (signed out on this device); CLOUD_DEVICE_KEY (guest secret) and the age-13 tick stay. */
export const RESET_CLOUD_KEYS: readonly string[] = [CLOUD_SESSION_KEY, CLOUD_LASTSYNC_KEY, CLOUD_LASTSYNC_USER_KEY, CLOUD_PROOF_KEY, CLOUD_OWNER_KEY, CLOUD_SENT_KEY, CLOUD_ENDED_KEY];

export interface ResetResult {
  ok: boolean;
  /** The archive key the old game went to (absent when there was no save). */
  archivedTo?: string;
  /** True when a cloud session was dropped. */
  signedOut: boolean;
}

/**
 * The storage step (the caller halts the game first and reloads after). `storage` = the 3D storage (save, cloud and first-hour keys),
 * `raw` = the plain browser storage (or null). A refused archive changes NOTHING (ok false).
 */
export function resetForNewGame(storage: SaveStorage, raw: SaveStorage | null, now: number): ResetResult {
  const a = archiveForPlayerReset(storage, now);
  if (a.failed) return { ok: false, signedOut: false };
  const signedOut = storage.get(CLOUD_SESSION_KEY) !== null;
  clearHotelPicture(storage);
  for (const k of RESET_CLOUD_KEYS) storage.remove(k);
  // Signed out means out: the device does not quietly start a guest and upload the fresh game (same as cloud logout).
  if (signedOut) storage.set(CLOUD_GUEST_OFF_KEY, '1');
  for (const k of FIRST_HOUR_KEYS) storage.remove(k);
  if (raw) for (const k of RAW_FIRST_HOUR_KEYS) raw.remove(k);
  storage.set(EPOCH_NOTE_KEY, PLAYER_RESET_MARK);
  return a.archivedTo ? { ok: true, archivedTo: a.archivedTo, signedOut } : { ok: true, signedOut };
}
