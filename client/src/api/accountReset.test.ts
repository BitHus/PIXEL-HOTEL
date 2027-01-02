import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GUIDE_V2_KEY, SAVE_BACKUP_KEY, WORLD_EPOCH, createNewPlayer, saveKey, toSaveText } from '@pixel-hotel/shared';
import {
  FIRST_HOUR_KEYS, RAW_FIRST_HOUR_KEYS, RESET_WORD, resetForNewGame, resetNext, resetStart, resetWordOk, type ResetState,
} from './accountReset.ts';
import { CLOUD_AGE_OK_KEY, CLOUD_DEVICE_KEY, CLOUD_GUEST_OFF_KEY, CLOUD_LASTSYNC_KEY, CLOUD_LASTSYNC_USER_KEY, CLOUD_SESSION_KEY } from './cloudSave.ts';
import { EPOCH_KEY, PLAYER_RESET_NOTE, archiveKeys, presentSaveKeys, restoreArchive, takeResetNote, type SaveArchive } from './epoch.ts';
import { memoryStorage } from './saveStorage.ts';

const T = 1_766_000_000_000;

function playedDevice(signedIn: boolean): ReturnType<typeof memoryStorage> {
  const st = createNewPlayer(undefined, T - 1000);
  st.playerCreated = true;
  st.player.name = 'Keeper';
  return memoryStorage({
    [saveKey()]: toSaveText(st, T - 500),
    [SAVE_BACKUP_KEY]: toSaveText(st, T - 900),
    [EPOCH_KEY]: String(WORLD_EPOCH),
    [GUIDE_V2_KEY]: '{"active":false,"legacyDone":false,"done":["walk"],"skipped":[],"bonus":[]}',
    'pixel-hotel.stage-seen': 'mine,crypt',
    'pixel-hotel.prefs': '{"sound":false}',
    hotelPicture: 'legacy',
    'hotelPicture:v2': 'photo',
    [CLOUD_AGE_OK_KEY]: '1',
    [CLOUD_DEVICE_KEY]: 'secret',
    ...(signedIn ? { [CLOUD_SESSION_KEY]: '{"token":"t","username":"keeper"}', [CLOUD_LASTSYNC_KEY]: String(T - 500), [CLOUD_LASTSYNC_USER_KEY]: 'keeper' } : {}),
  });
}

describe('reset confirm flow (pure)', () => {
  it('needs Continue, then the typed word, before it says yes', () => {
    let s: ResetState = resetStart();
    expect(resetNext(s, { t: 'yes', typed: RESET_WORD })).toBe(s); // no yes at step 1
    s = resetNext(s, { t: 'next' });
    expect(s.step).toBe('confirm');
    expect(resetNext(s, { t: 'yes', typed: '' })).toBe(s);
    expect(resetNext(s, { t: 'yes', typed: 'reste' })).toBe(s);
    expect(resetNext(s, { t: 'back' })).toEqual({ step: 'explain', confirmed: false });
    expect(resetNext(s, { t: 'yes', typed: ' reset ' })).toEqual({ step: 'closed', confirmed: true });
  });
  it('cancel at any step keeps the game; a closed sheet stays closed', () => {
    const closed = resetNext(resetStart(), { t: 'cancel' });
    expect(closed).toEqual({ step: 'closed', confirmed: false });
    expect(resetNext(closed, { t: 'next' })).toBe(closed);
    const c = resetNext(resetNext(resetStart(), { t: 'next' }), { t: 'cancel' });
    expect(c.confirmed).toBe(false);
  });
  it('matches the word in any case only', () => {
    expect(resetWordOk('RESET')).toBe(true);
    expect(resetWordOk('Reset')).toBe(true);
    expect(resetWordOk('RESETS')).toBe(false);
  });
});

describe('resetForNewGame', () => {
  it('archives the whole save first (nothing lost), clears the first-hour marks, keeps prefs, leaves a player note', () => {
    const s = playedDevice(false);
    const raw = memoryStorage({ pb_shape_hint: '1', pb_realm_arrival: '{}', unrelated: 'x' });
    const before = presentSaveKeys(s);
    const r = resetForNewGame(s, raw, T);
    expect(r.ok).toBe(true);
    expect(r.signedOut).toBe(false);
    expect(presentSaveKeys(s)).toEqual({});
    const a = JSON.parse(s.get(r.archivedTo as string) as string) as SaveArchive;
    expect(a.keys).toEqual(before);
    expect(a.reason).toBe('player-reset');
    expect(a.fromEpoch).toBe(a.toEpoch);
    expect(archiveKeys(s)).toEqual([r.archivedTo]);
    expect(s.get(GUIDE_V2_KEY)).toBeNull();
    expect(s.get('pixel-hotel.stage-seen')).toBeNull();
    expect(s.get('hotelPicture')).toBeNull();
    expect(s.get('hotelPicture:v2')).toBeNull();
    expect(s.get('pixel-hotel.prefs')).toBe('{"sound":false}');
    expect(s.get(EPOCH_KEY)).toBe(String(WORLD_EPOCH));
    expect(raw.get('pb_shape_hint')).toBeNull();
    expect(raw.get('unrelated')).toBe('x');
    expect(s.get(CLOUD_GUEST_OFF_KEY)).toBeNull(); // not signed in: the guest choice is not touched
    expect(takeResetNote(s)).toBe(PLAYER_RESET_NOTE);
    expect(takeResetNote(s)).toBeNull();
  });

  it('signed in: signs this device out, keeps the guest secret and age tick, sends nothing', () => {
    const s = playedDevice(true);
    const r = resetForNewGame(s, null, T);
    expect(r).toMatchObject({ ok: true, signedOut: true });
    expect(s.get(CLOUD_SESSION_KEY)).toBeNull();
    expect(s.get(CLOUD_LASTSYNC_KEY)).toBeNull();
    expect(s.get(CLOUD_LASTSYNC_USER_KEY)).toBeNull();
    expect(s.get(CLOUD_GUEST_OFF_KEY)).toBe('1');
    expect(s.get(CLOUD_DEVICE_KEY)).toBe('secret');
    expect(s.get(CLOUD_AGE_OK_KEY)).toBe('1');
  });

  it('a refused archive changes nothing', () => {
    const s = playedDevice(true);
    const snapshot = presentSaveKeys(s);
    const full = { get: s.get, remove: s.remove, set: (k: string, v: string) => (k.startsWith('ph-archive') ? false : s.set(k, v)) };
    expect(resetForNewGame(full, null, T)).toEqual({ ok: false, signedOut: false });
    expect(presentSaveKeys(s)).toEqual(snapshot);
    expect(s.get(CLOUD_SESSION_KEY)).not.toBeNull();
    expect(s.get('hotelPicture:v2')).toBe('photo');
    expect(s.get(GUIDE_V2_KEY)).not.toBeNull();
  });

  it('the dev restore brings the reset game back', () => {
    const s = playedDevice(false);
    const before = presentSaveKeys(s);
    resetForNewGame(s, null, T);
    s.set(saveKey(), '{"version":1,"savedAt":5,"state":{}}'); // the fresh game
    expect(restoreArchive(s, T + 10)).toBe(true);
    expect(presentSaveKeys(s)).toEqual(before);
  });

  it('a device with no save still resets its marks (no archive)', () => {
    const s = memoryStorage({ [GUIDE_V2_KEY]: '{}' });
    const r = resetForNewGame(s, null, T);
    expect(r).toEqual({ ok: true, signedOut: false });
    expect(s.get(GUIDE_V2_KEY)).toBeNull();
  });
});

describe('first-hour key list', () => {
  // The literal keys must still be the ones the 3D files use (a renamed key would silently survive a reset).
  const src = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');
  const all = [
    src('../three/game/progress3d.ts'), src('../three/game/staging3d.ts'), src('../three/game/ownRoomSeen.ts'), src('../three/game/stepTimings3d.ts'), src('../three/game/welcomeBack3d.ts'),
    src('../three/game/oldHand3d.ts'), src('../three/tavern/guestNotice3d.ts'), src('../three/tavern/layoutOffer3d.ts'), src('../three/game/hotelShapePicker3d.ts'),
    src('../three/crypt/crypt3d.ts'), src('../three/mine/mine3d.ts'),
    src('../three/realm/realmArrivalPlan.ts'), src('../three/realm/realmArrival3d.ts'), src('../three/realm/landTodayCard3d.ts'),
  ].join('\n');
  it.each([...FIRST_HOUR_KEYS.filter((k) => !k.startsWith('pixel-hotel.guide-v2') && !k.startsWith('pixel-hotel.first-ten') && !k.includes('guide-first-seed') && !k.includes('land-deed') && !k.includes('start-trial') && !k.includes('frog-tour')), ...RAW_FIRST_HOUR_KEYS])('%s is used in the 3D code', (k) => {
    expect(all).toContain(`'${k}'`);
  });
});
