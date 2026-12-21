import { expect, it } from 'vitest';
import { TOOL_NEED_TEXT } from '../three/game/toolTake3d.ts';
import { toastCue } from '../three/audio/uiCues3d.ts';
import { noDrinkText } from './tapsPanel.ts';
import { toastKind } from './toast.ts';

it('an empty tap points at the batch that waits, and only says brew when nothing does', () => {
  expect(noDrinkText(null)).toContain('Brew one');
  expect(noDrinkText({ drink: 'root_ale', ready: true })).toBe('Root ale is ready at the barrel. Collect it there, then load it here.');
  expect(noDrinkText({ drink: 'root_ale', ready: false })).toContain('still brewing');
});

it('a free tool on offer is a gift, never a red refusal', () => {
  for (const text of Object.values(TOOL_NEED_TEXT)) {
    expect(toastKind(text)).toEqual({ icon: 'bag', tone: 'good' });
    expect(toastCue(text)).toBe('good');
  }
  expect(toastKind('You need 3 more wood.').tone).toBe('warn');
});
