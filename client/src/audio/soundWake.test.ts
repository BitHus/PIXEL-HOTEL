// AUDIT 27 DEC: after a phone call iOS calls the sound 'interrupted', not 'suspended'; a tap must still wake it.
import { afterEach, expect, it, vi } from 'vitest';
import { Sound } from './sound.ts';

afterEach(() => vi.unstubAllGlobals());

it.each([['suspended', 1], ['interrupted', 1], ['running', 0], ['closed', 0]])('a tap on %s sound resumes it %i times, a refusal is quiet', async (state, times) => {
  const resume = vi.fn(() => Promise.reject(new Error('no tap')));
  const sound = new Sound(true, 1, 0, 0);
  const inside = sound as unknown as { ctx: unknown; syncAmbience(): void };
  inside.ctx = { state, resume };
  inside.syncAmbience = () => {};
  sound.unlock();
  await Promise.resolve();
  expect(resume).toHaveBeenCalledTimes(times);
});
