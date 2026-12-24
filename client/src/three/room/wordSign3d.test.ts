import { describe, expect, it } from 'vitest';
import { clearOfColumn } from './wordSign3d.ts';

const col = { left: 304, top: 156, bottom: 258 };

describe('a word sign and the button column', () => {
  it('moves left just clear of the buttons, never more than its own width', () => {
    expect(clearOfColumn({ x: 320, y: 163, w: 86, h: 25 }, col)).toBe(65);
    expect(clearOfColumn({ x: 400, y: 163, w: 86, h: 25 }, col)).toBe(86);
  });
  it('stays on its door where no button is', () => {
    expect(clearOfColumn({ x: 200, y: 163, w: 86, h: 25 }, col)).toBe(0);
    expect(clearOfColumn({ x: 320, y: 400, w: 86, h: 25 }, col)).toBe(0);
    expect(clearOfColumn({ x: 320, y: 163, w: 86, h: 25 }, null)).toBe(0);
  });
});
