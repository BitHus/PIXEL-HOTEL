import { describe, expect, it } from 'vitest';
import type { RunView } from '@pixel-hotel/shared';
import { createRunDoor } from './savedRun.ts';

const setup = (saved: unknown, ready = true) => {
  const log: string[] = [];
  const door = createRunDoor({
    getRun: async () => saved as RunView | null,
    active: () => false,
    ready: async (p) => (log.push(`ready ${p}`), ready),
    open: async (p) => void log.push(`open ${p}`),
  });
  return { log, go: () => door(async () => void log.push('leave'), async () => void log.push('go')) };
};

describe('the way into a run', () => {
  it('no saved run: the usual way, and a double tap goes in once', async () => {
    const { log, go } = setup(null);
    await Promise.all([go(), go()]);
    expect(log).toEqual(['go']);
  });
  it('a run whose place did not load is opened again instead of refused', async () => {
    const { log, go } = setup({ run: { place: 'crypt' }, paused: false });
    await go();
    expect(log).toEqual(['ready crypt', 'leave', 'open crypt']);
  });
  it('still no line: you stay where you are and may try again', async () => {
    const { log, go } = setup({ run: { dig: {}, place: 'mine' }, paused: false }, false);
    await go();
    await go();
    expect(log).toEqual(['ready mine', 'ready mine']);
  });
});
