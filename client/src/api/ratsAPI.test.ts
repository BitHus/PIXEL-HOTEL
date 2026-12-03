import { describe, expect, it } from 'vitest';
import { ratsApi } from './ratsApi.ts';

describe('cellar rats API', () => {
  it('hands out no round without a tavern night', async () => {
    const h = { state: { tavern: { night: undefined, casks: [] }, player: { id: 'p', level: 5 } } } as never;
    expect(await ratsApi.getCellarRatsRound(h)).toBeNull();
  });
});
