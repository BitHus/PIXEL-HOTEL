import { describe, expect, it } from 'vitest';
import { ORDER } from './gameMenu3d.ts';

describe('BIG-ALL-6 Menu order', () => {
  it('the event tile leads the Menu grid; Settings stays last', () => {
    expect(ORDER[0]).toBe('midwinter');
    expect(ORDER[ORDER.length - 1]).toBe('settings');
    expect(new Set(ORDER).size).toBe(ORDER.length);
  });
});
