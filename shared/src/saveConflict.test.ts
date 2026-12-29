import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { newestSide, planSync, pullAction, restampSave } from './saveConflict.ts';

describe('planSync', () => {
  it('handles missing saves and ties', () => {
    expect(planSync(null, null, null)).toBe('none');
    expect(planSync(5, null, null)).toBe('upload');
    expect(planSync(null, 5, null)).toBe('download');
    expect(planSync(5, 5, 3)).toBe('none');
  });
  it('asks when two different saves have no shared past', () => {
    expect(planSync(9, 5, null)).toBe('ask');
    expect(planSync(5, 9, null)).toBe('ask');
  });
  it('takes the only side that changed since the last sync', () => {
    expect(planSync(9, 5, 5)).toBe('upload');
    expect(planSync(5, 9, 5)).toBe('download');
  });
  it('27 DEC: a local save below the last sync was played on a slow clock: never offered away', () => {
    expect(planSync(3, 5, 5)).toBe('upload');
    expect(planSync(3, 9, 5)).toBe('ask');
    expect(pullAction(3, 5, 5)).toBe('none');
  });
  it('asks when both changed', () => {
    expect(planSync(9, 7, 5)).toBe('ask');
    expect(planSync(7, 9, 5)).toBe('ask');
  });
  it('asks whenever the cloud moved backwards, even on a tie', () => {
    expect(planSync(400, 200, 300)).toBe('ask');
    expect(planSync(4, 3, 5)).toBe('ask');
    expect(planSync(3, 4, 5)).toBe('ask');
    expect(planSync(3, 3, 5)).toBe('ask');
  });
});

describe('pullAction (O1: on start / on return, never a silent load)', () => {
  it('offers the cloud save only when the cloud alone moved on', () => {
    expect(pullAction(5, 9, 5)).toBe('offer_load');
    expect(pullAction(null, 9, null)).toBe('offer_load'); // a new game on this device, the account has a save: still only an offer
  });
  it('both moved on, or no shared past = the two-sided choice', () => {
    expect(pullAction(7, 9, 5)).toBe('conflict');
    expect(pullAction(9, 7, 5)).toBe('conflict');
    expect(pullAction(9, 5, null)).toBe('conflict');
  });
  it('nothing to ask when equal, when only this device moved on, or with no cloud save', () => {
    expect(pullAction(5, 5, 5)).toBe('none');
    expect(pullAction(9, 5, 5)).toBe('none');
    expect(pullAction(9, null, null)).toBe('none');
    expect(pullAction(null, null, null)).toBe('none');
  });
  it('property: an offer to load is only ever made when the cloud changed since the last sync and this device did not', () => {
    fc.assert(
      fc.property(fc.option(fc.integer({ min: 1, max: 50 })), fc.option(fc.integer({ min: 1, max: 50 })), fc.option(fc.integer({ min: 1, max: 50 })), (l, r, s) => {
        const a = pullAction(l, r, s);
        if (a !== 'offer_load') return true;
        if (r === null) return false;
        if (l === null) return true;
        return s !== null && l <= s && r !== l; // this device did not move past the last sync
      }),
    );
  });
});

describe('newestSide and restampSave', () => {
  it('names the newer side', () => {
    expect(newestSide(9, 5)).toBe('local');
    expect(newestSide(5, 9)).toBe('cloud');
  });
  it('raises savedAt above the cloud save and keeps the rest', () => {
    const out = JSON.parse(restampSave(JSON.stringify({ version: 40, savedAt: 100, state: { a: 1 } }), 500, 200)!);
    expect(out).toEqual({ version: 40, savedAt: 501, state: { a: 1 } });
    expect(JSON.parse(restampSave(JSON.stringify({ savedAt: 100 }), 50, 900)!).savedAt).toBe(900);
  });
  it('refuses text that is not JSON', () => {
    expect(restampSave('nope', 1, 2)).toBeNull();
  });
});
