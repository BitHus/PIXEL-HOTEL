import { describe, expect, it } from 'vitest';
import { chatWorthyToast } from './chatWire3d.ts';

describe('chat bus wiring (CH-1)', () => {
  it('keeps save and device housekeeping out of the chat log', () => {
    expect(chatWorthyToast('Your save was updated to the new version of the game.')).toBe(false);
    expect(chatWorthyToast('Backup restored')).toBe(false);
  });
  it('still mirrors the big moments', () => {
    expect(chatWorthyToast('Level 5! New skill point')).toBe(true);
    expect(chatWorthyToast('The farm is open')).toBe(true);
  });
});
