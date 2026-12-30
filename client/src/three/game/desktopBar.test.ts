import { describe, expect, it } from 'vitest';
import { hotbarPutSlot } from '@pixel-hotel/shared';
import { desktopRow } from './desktopBar.ts';
import { hotbarKey } from '../../ui/hotbar.ts';
import { runSlots } from './runSlots.ts';

describe('3D hotbar on a mouse screen', () => {
  const saved = ['a', 'b', 'c', 'd', 'e', 'f'];
  it('ignores all nine shortcuts until both the menu and panels are closed', () => {
    const menu = { isOpen: true };
    const panels: { open: string | null } = { open: null };
    const overlays = { menu, panels };
    const shortcuts = () => Array.from({ length: 9 }, (_, i) =>
      hotbarKey(String(i + 1), 'Digit' + (i + 1), 9, overlays));
    expect(shortcuts()).toEqual(Array(9).fill(null));
    expect(hotbarKey('&', 'Digit1', 9, overlays)).toBeNull();
    menu.isOpen = false;
    panels.open = 'settings';
    expect(shortcuts()).toEqual(Array(9).fill(null));
    expect(hotbarKey('9', 'Numpad9', 9, overlays)).toBeNull();
    panels.open = null;
    expect(shortcuts()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });
  it('keeps the six saved stacks and binds the remaining keys to bag stacks in order', () => {
    const row = desktopRow(saved, ['g', 'h', 'i'], ['i', 'g', 'h']);
    expect(row).toEqual([...saved, 'g', 'h', 'i']);
    expect(saved).toHaveLength(6);
    for (let n = 1; n <= 9; n++) {
      expect(hotbarKey(String(n), 'Digit' + n, row.length)).toBe(n - 1);
      expect(hotbarKey(String(n), 'Numpad' + n, row.length)).toBe(n - 1);
    }
    expect(hotbarKey('&', 'Digit1', 9)).toBe(0);
    expect(hotbarKey('End', 'Numpad1', 9)).toBeNull();
    expect(hotbarKey('0', 'Digit0', 9)).toBeNull();
    expect(hotbarKey('7', 'Digit7', 6)).toBeNull();
  });
  it('leaves gaps for depleted or moved items and never duplicates a stack', () => {
    const row = desktopRow(saved, ['gone', 'a', 'g'], ['g']);
    expect(row.slice(6)).toEqual([null, null, 'g']);
    expect(desktopRow(saved, ['g', 'g'], ['g']).slice(6)).toEqual(['g', null, null]);
    expect(hotbarPutSlot(row, 'new', null)?.slot).toBe(6);
  });
  it('uses the extra positions for run tools and supplies without moving the saved ones', () => {
    const row = desktopRow(saved, [], []);
    expect(runSlots(row, { weapon: 'blade' }, 'crypt', () => null, ['@potion', '@food']))
      .toEqual([...saved, 'blade', '@potion', '@food']);
  });
});
