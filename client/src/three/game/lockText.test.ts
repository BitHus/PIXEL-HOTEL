import { afterEach, describe, expect, it } from 'vitest';
import { MINE_UNLOCK_LEVEL, RENOWN_BASE, STAGE_LADDER } from '@pixel-hotel/shared';
import { levelLock, lockPart, mineLockText, renownLock, stageLock } from './lockText.ts';
import { setStageView, stageLockLine } from './stageStore.ts';

describe('lock words', () => {
  it('say what you have, what it takes and how to earn more', () => {
    expect(stageLock('worlds', { renown: 120, level: 1 })).toEqual({ hint: '120 of 280 renown', locked: `120 of 280 renown. Serve guests: ${RENOWN_BASE} or more each.` });
    expect(renownLock(980, 1000).hint).toBe('980 of 1,000 renown');
    expect(levelLock(1, 2).locked).toBe('Level 1 of 2. Serve guests to level up.');
  });
  it('name only what is still missing', () => {
    expect(stageLock('mine', { renown: 10, level: 1 }).locked).toBe('10 of 40 renown, level 1 of 3. Serve guests for both.');
    expect(stageLock('mine', { renown: 90, level: 2 }).locked).toBe('Level 2 of 3. Serve guests to level up.');
    expect(stageLock('mine', { renown: 10, level: 5 }).hint).toBe('10 of 40 renown');
  });
  it('the bar reads the first count; a line without one has no bar', () => {
    expect(lockPart('120 of 200 renown. Serve guests.')).toBeCloseTo(0.6);
    expect(lockPart('1,000 of 1,080 renown')).toBeCloseTo(1000 / 1080);
    expect(lockPart('Coming soon')).toBeNull();
  });
  it('every step of the ladder has a short line (a toast stays about 3 seconds)', () => {
    for (const s of STAGE_LADDER) expect(`${s.title}: ${stageLock(s.id, { renown: 0, level: 1 }).locked}`.split(' ').length).toBeLessThanOrEqual(16);
  });
});

describe('stageLockLine', () => {
  afterEach(() => setStageView(null));
  it('names the thing and the count while it is closed; null when open or for an older save', () => {
    const view = { staged: true, open: ['land' as const], next: null };
    setStageView(view, { renown: 120, level: 2 });
    expect(stageLockLine('castle')).toBe(`The great hall: 120 of 560 renown. Serve guests: ${RENOWN_BASE} or more each.`);
    expect(stageLockLine('land')).toBeNull();
    setStageView({ ...view, staged: false }, { renown: 0, level: 1 });
    expect(stageLockLine('castle')).toBeNull();
  });
});

describe('mine lock line', () => {
  it('says how far you are, and nothing once the mine is open', () => {
    expect(mineLockText(MINE_UNLOCK_LEVEL - 1)).toBe(`Level ${MINE_UNLOCK_LEVEL - 1} of ${MINE_UNLOCK_LEVEL}. Serve guests to level up.`);
    expect(mineLockText(MINE_UNLOCK_LEVEL)).toBeNull();
  });
});
