import { describe, expect, it } from 'vitest';
import { PREFS_KEY, SOUND_DEFAULT_VOLUME } from '@pixel-hotel/shared';
import { DEFAULT_PREFS, LEGACY_FIND_EFFECTS_KEY, loadPrefs, parsePrefs, reduceShakeOn, savePrefs } from './prefs.ts';
import { memoryStorage } from './saveStorage.ts';

describe('prefs', () => {
  it('defaults: sound on and quiet, lighting on, build grid on', () => {
    expect(parsePrefs(null)).toEqual({ sound: true, volume: SOUND_DEFAULT_VOLUME, musicVolume: 0.4, ambienceVolume: 0.6, lighting: true, cellGrid: true, popups: true, nameTags: true, doorHintSeen: false, reduceEffects: false, hintsSeen: [], bigTaps: null, reduceShake: null, findEffects: true, gemTink: true, pickup: 'all', moveWith: null, controls: null, leftHand: false, stickHintDone: false, stickHintRuns: 0, mugTowerBest: 0, barrelBowlingBest: 0, bardBeatBest: 0, dartsBest: 0, dartsWeek: -1, dartsWeekBest: 0, quickBreak: false, sweep: true, cameraSnap: false, fishCamera: true, nameplates: 'near', autoCarry: false });
    expect(SOUND_DEFAULT_VOLUME).toBeLessThanOrEqual(0.5);
  });
  it('damaged or odd text gives the defaults', () => {
    expect(parsePrefs('{not json')).toEqual(DEFAULT_PREFS);
    expect(parsePrefs('"hello"')).toEqual(DEFAULT_PREFS);
    expect(parsePrefs('{"sound":"yes","volume":"loud","lighting":1,"cellGrid":"on"}')).toEqual(DEFAULT_PREFS);
  });
  it('reads and clamps the music volume', () => {
    expect(parsePrefs('{"musicVolume":0.7}').musicVolume).toBe(0.7);
    expect(parsePrefs('{"musicVolume":9}').musicVolume).toBe(1);
    expect(parsePrefs('{"ambienceVolume":0.2}').ambienceVolume).toBe(0.2);
    expect(parsePrefs('{"ambienceVolume":-3}').ambienceVolume).toBe(0);
    expect(parsePrefs('{}').musicVolume).toBe(0.4);
  });
  it('keeps valid values (popups can be switched off) and clamps the volume', () => {
    expect(parsePrefs('{"popups":false}').popups).toBe(false);
    expect(parsePrefs('{"sound":false,"volume":0.8,"lighting":false,"cellGrid":false}')).toEqual({ sound: false, volume: 0.8, musicVolume: 0.4, ambienceVolume: 0.6, lighting: false, cellGrid: false, popups: true, nameTags: true, doorHintSeen: false, reduceEffects: false, hintsSeen: [], bigTaps: null, reduceShake: null, findEffects: true, gemTink: true, pickup: 'all', moveWith: null, controls: null, leftHand: false, stickHintDone: false, stickHintRuns: 0, mugTowerBest: 0, barrelBowlingBest: 0, bardBeatBest: 0, dartsBest: 0, dartsWeek: -1, dartsWeekBest: 0, quickBreak: false, sweep: true, cameraSnap: false, fishCamera: true, nameplates: 'near', autoCarry: false });
    expect(parsePrefs('{"nameTags":false,"doorHintSeen":true}')).toMatchObject({ nameTags: false, doorHintSeen: true });
    expect(parsePrefs('{"nameTags":"no","doorHintSeen":1}')).toMatchObject({ nameTags: true, doorHintSeen: false, reduceEffects: false, hintsSeen: [], bigTaps: null, reduceShake: null, pickup: 'all' });
    expect(parsePrefs('{"volume":7}').volume).toBe(1);
    expect(parsePrefs('{"volume":-1}').volume).toBe(0);
  });
  it('reduceEffects is off by default and reads a stored boolean only', () => {
    expect(DEFAULT_PREFS.reduceEffects).toBe(false);
    expect(parsePrefs('{"reduceEffects":true}').reduceEffects).toBe(true);
    expect(parsePrefs('{"reduceEffects":"yes"}').reduceEffects).toBe(false);
  });
  it('the old followCamera pref is dropped: old saves (free look or locked) read and save without it (camera always locked, 19 Nov)', () => {
    expect(parsePrefs('{"followCamera":false}')).toEqual(DEFAULT_PREFS);
    expect('followCamera' in DEFAULT_PREFS).toBe(false);
  });
  it('big tap targets: not chosen = null (on for touch), a stored choice reads back', () => {
    expect(DEFAULT_PREFS.bigTaps).toBeNull();
    expect(DEFAULT_PREFS.autoCarry).toBe(false); // SERVING LOOP 4 DEC: one-tap carry is a trial, off by default
    expect(parsePrefs('{"autoCarry":true}').autoCarry).toBe(true);
    expect(parsePrefs('{"autoCarry":"yes"}').autoCarry).toBe(false);
    expect(parsePrefs('{"bigTaps":false}').bigTaps).toBe(false);
    expect(parsePrefs('{"bigTaps":"x"}').bigTaps).toBeNull();
  });
  it('ST3-3 names mode: default Near, a stored choice wins, junk falls back', () => {
    expect(parsePrefs(null).nameplates).toBe('near');
    expect(parsePrefs('{"nameplates":"off"}').nameplates).toBe('off');
    expect(parsePrefs('{"nameplates":"x"}').nameplates).toBe('near');
  });
  it('saves and loads through the storage', () => {
    const s = memoryStorage();
    savePrefs(s, { sound: false, volume: 0.2, musicVolume: 0.4, ambienceVolume: 0.6, lighting: false, cellGrid: false, popups: false, nameTags: false, doorHintSeen: true, reduceEffects: true, hintsSeen: ['stove'], bigTaps: true, reduceShake: true, findEffects: false, gemTink: false, pickup: 'all', moveWith: 'joystick', controls: null, leftHand: false, stickHintDone: false, stickHintRuns: 0, mugTowerBest: 7, barrelBowlingBest: 31, bardBeatBest: 14, dartsBest: 96, dartsWeek: 2910, dartsWeekBest: 70, quickBreak: true, sweep: false, cameraSnap: false, fishCamera: true, nameplates: 'all', autoCarry: true });
    expect(s.data.has(PREFS_KEY)).toBe(true);
    expect(loadPrefs(s)).toEqual({ sound: false, volume: 0.2, musicVolume: 0.4, ambienceVolume: 0.6, lighting: false, cellGrid: false, popups: false, nameTags: false, doorHintSeen: true, reduceEffects: true, hintsSeen: ['stove'], bigTaps: true, reduceShake: true, findEffects: false, gemTink: false, pickup: 'all', moveWith: 'joystick', controls: null, leftHand: false, stickHintDone: false, stickHintRuns: 0, mugTowerBest: 7, barrelBowlingBest: 31, bardBeatBest: 14, dartsBest: 96, dartsWeek: 2910, dartsWeekBest: 70, quickBreak: true, sweep: false, cameraSnap: false, fishCamera: true, nameplates: 'all', autoCarry: true });
  });
  it('J4 reduce shake: a stored choice wins, else it follows reduced motion', () => {
    expect(reduceShakeOn(null, true)).toBe(true);
    expect(reduceShakeOn(null, false)).toBe(false);
    expect(reduceShakeOn(false, true)).toBe(false);
    expect(parsePrefs('{"reduceShake":true}').reduceShake).toBe(true);
  });
  it('G4 gemTink (Settings Gem tinks) is on by default and reads a stored boolean only', () => {
    expect(DEFAULT_PREFS.gemTink).toBe(true);
    expect(parsePrefs('{"gemTink":false}').gemTink).toBe(false);
    expect(parsePrefs('{"gemTink":"off"}').gemTink).toBe(true);
  });
  it('findEffects is on by default and reads a stored boolean only', () => {
    expect(DEFAULT_PREFS.findEffects).toBe(true);
    expect(parsePrefs('{"findEffects":false}').findEffects).toBe(false);
    expect(parsePrefs('{"findEffects":"off"}').findEffects).toBe(true);
  });
  it('the old pb_find_effects key moves into prefs once, then goes away', () => {
    const off = memoryStorage({ [LEGACY_FIND_EFFECTS_KEY]: 'off' });
    expect(loadPrefs(off).findEffects).toBe(false);
    expect(off.data.has(LEGACY_FIND_EFFECTS_KEY)).toBe(false);
    expect(loadPrefs(off).findEffects).toBe(false);

    const on = memoryStorage({ [LEGACY_FIND_EFFECTS_KEY]: 'on' });
    expect(loadPrefs(on).findEffects).toBe(true);
    expect(on.data.has(LEGACY_FIND_EFFECTS_KEY)).toBe(false);
  });
  it('a stored findEffects value wins over the old key', () => {
    const s = memoryStorage({ [PREFS_KEY]: '{"findEffects":true}', [LEGACY_FIND_EFFECTS_KEY]: 'off' });
    expect(loadPrefs(s).findEffects).toBe(true);
  });

  it('MUG TOWER best: an optional whole number, bad values become 0', () => {
    expect(parsePrefs('{"mugTowerBest":12.9}').mugTowerBest).toBe(12);
    expect(parsePrefs('{"mugTowerBest":-3}').mugTowerBest).toBe(0);
    expect(parsePrefs('{"mugTowerBest":"x"}').mugTowerBest).toBe(0);
    expect(parsePrefs('{"sound":false}').mugTowerBest).toBe(0);
    expect(parsePrefs('{"barrelBowlingBest":30.7}').barrelBowlingBest).toBe(30);
    expect(parsePrefs('{"barrelBowlingBest":-1}').barrelBowlingBest).toBe(0);
    expect(parsePrefs('{"barrelBowlingBest":"x"}').barrelBowlingBest).toBe(0);
    expect(parsePrefs('{"bardBeatBest":9.6}').bardBeatBest).toBe(9);
    expect(parsePrefs('{"bardBeatBest":-2}').bardBeatBest).toBe(0);
    expect(parsePrefs('{"bardBeatBest":"x"}').bardBeatBest).toBe(0);
    expect(parsePrefs('{"sound":false}').bardBeatBest).toBe(0);
    // FUN 19 Dec: the darts bests are whole numbers in range; a missing week is -1.
    expect(parsePrefs('{"dartsBest":120.7,"dartsWeek":2910.2,"dartsWeekBest":5000}')).toMatchObject({ dartsBest: 120, dartsWeek: 2910, dartsWeekBest: 999 });
    expect(parsePrefs('{"dartsBest":"x","dartsWeek":-9}')).toMatchObject({ dartsBest: 0, dartsWeek: -1, dartsWeekBest: 0 });
  });
});

describe('FREE ROTATION pref', () => {
  it('Camera is Free (false) by default and reads a stored boolean only', () => {
    expect(DEFAULT_PREFS.cameraSnap).toBe(false);
    expect(parsePrefs('{"fishCamera":false}').fishCamera).toBe(false); // F1: on unless switched off
    expect(parsePrefs('{"cameraSnap":true}').cameraSnap).toBe(true);
    expect(parsePrefs('{"cameraSnap":"yes"}').cameraSnap).toBe(false);
  });
});

describe('TWO THUMBS prefs', () => {
  it('controls keeps thumbs; leftHand and the hint state are read safely', () => {
    const p = parsePrefs('{"controls":"thumbs","leftHand":true,"stickHintDone":true,"stickHintRuns":9}');
    expect([p.controls, p.leftHand, p.stickHintDone, p.stickHintRuns]).toEqual(['thumbs', true, true, 3]);
    const q = parsePrefs('{"controls":"junk","leftHand":"yes","stickHintRuns":-2}');
    expect([q.controls, q.leftHand, q.stickHintDone, q.stickHintRuns]).toEqual([null, false, false, 0]);
  });
});
