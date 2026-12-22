import { describe, expect, it } from 'vitest';
import { letterRuns } from './nameBoard.ts';

describe('the name board over the hearth', () => {
  it('every letter and digit a display name may hold has a carved form', () => {
    for (const ch of "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'") expect(letterRuns(ch).runs.length, ch).toBeGreaterThan(0);
  });
  it('accents and a curly quote read as their plain letter; an empty name has no width', () => {
    expect(letterRuns('Zoé’s')).toEqual(letterRuns("ZOE'S"));
    expect(letterRuns('').width).toBe(0);
  });
});
