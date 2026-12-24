import { expect, it, vi } from 'vitest';
import type { RoomHooks } from '../../ui/roomPanel.ts';
import { toastKind } from '../../ui/toast.ts';
import { toastCue } from '../audio/uiCues3d.ts';
import { cellarBuiltLine, setupRoom3d, type Room3dHooks } from './room3d.ts';

let panel: RoomHooks;
vi.mock('../../ui/roomPanel.ts', () => ({
  CELLAR_LEVEL_GAIN: { 1: 'Level 2', 2: 'Level 3' },
  createRoomPanel: (_ui: HTMLElement, hooks: RoomHooks) => {
    panel = hooks;
    return {};
  },
}));
vi.mock('../../ui/confirmBuy.ts', () => ({ confirmBuy: async () => true }));

it.each([
  ['shop', 2, 'Tavern upgraded to level 2!'],
  ['shop', 3, 'Tavern upgraded to level 3!'],
  ['cellar', 2, 'Cellar upgraded to level 2!'],
  ['cellar', 3, 'Cellar upgraded to level 3!'],
  ['hotel', 2, 'Upgraded to level 2!'],
  ['farm', 2, 'Upgraded to level 2!'],
] as const)('announces the %s upgrade to level %i with the level star and fanfare', async (kind, level, text) => {
  const toast = vi.fn();
  setupRoom3d({
    api: { upgradeRoom: async () => ({ id: 7, kind, level }) },
    room: () => ({ id: 7, kind, level: level - 1 }),
    panels: { add: vi.fn(), close: vi.fn() },
    addEntry: vi.fn(), openRoom: vi.fn(), refresh: vi.fn(), toast,
  } as unknown as Room3dHooks);
  await panel.upgrade(7);
  expect(toast).toHaveBeenCalledExactlyOnceWith(text);
  expect(toastKind(text)).toEqual({ icon: 'level', tone: 'good' });
  expect(toastCue(text)).toBe('fanfare');
});

it('the cellar toast names the door this tavern really has', () => {
  const base = { kind: 'shop', shape: 'square_shop', level: 1, annexAbove: true } as const;
  expect(cellarBuiltLine({ ...base, backRooms: 'apart', planV: 2 })).toContain('behind the bar');
  expect(cellarBuiltLine({ ...base, backRooms: 'apart' })).toContain('side wall of the brewhouse');
  expect(cellarBuiltLine(base)).toContain('back wall of the kitchen');
});
