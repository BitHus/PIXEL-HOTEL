import { describe, expect, it } from 'vitest';
import { bardLook } from './bard3d.ts';

describe('A9 travelling bard look', () => {
  it('is the square busker with the lute in his hand (so he strums while standing), a hat on the bare head', () => {
    const look = bardLook();
    expect(look.hand).toBe('lute');
    expect(look.held).toBeUndefined();
    expect(look.hat).toBeTruthy();
  });
});
