import { describe, expect, it } from 'vitest';
import { COLLECT_DOUBLE_TAP_MS, collectGuard } from './collectGuard.ts';

describe('collectGuard', () => {
  it('skips the second tap while busy and just after a collect, per piece', async () => {
    let now = 0;
    const g = collectGuard(() => now);
    const done: string[] = [];
    const job = (name: string, collected: boolean) => async () => {
      await Promise.resolve();
      done.push(name);
      return collected;
    };
    await Promise.all([g.run(1, job('take', true)), g.run(1, job('same moment', true)), g.run(2, job('other', false))]);
    now = 200;
    await g.run(1, job('double tap', false));
    await g.run(2, job('other again', false)); // nothing collected there: no wait
    now = COLLECT_DOUBLE_TAP_MS;
    await g.run(1, job('later', false));
    expect(done).toEqual(['take', 'other', 'other again', 'later']);
  });

  it('a job that fails opens the piece again', async () => {
    const g = collectGuard(() => 0);
    await expect(g.run(1, () => Promise.reject(new Error('no')))).rejects.toThrow('no');
    let ran = false;
    await g.run(1, async () => (ran = true));
    expect(ran).toBe(true);
  });
});
