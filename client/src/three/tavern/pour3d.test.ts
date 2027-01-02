import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { PourControlHooks } from '../../game/pourControl.ts';
import type { Pour3dHooks } from './pour3d.ts';

const seen = vi.hoisted(() => ({ control: null as unknown }));
vi.mock('../../game/pourControl.ts', () => ({ createPourControl: (h: unknown) => { seen.control = h; return {}; } }));
vi.mock('../audio/audio3d.ts', () => ({ audio3d: {} }));
// The advice toast is shown once ever (hintOnce); this test is about the first time.
vi.mock('../core/hintOnce.ts', () => ({ firstHint: () => true }));
const part = (): object => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, append() {}, prepend() {}, setAttribute() {}, addEventListener() {} });
vi.mock('./closePanel.ts', () => ({ createClosePanel: () => ({ box: part(), cue: part(), panel: part(), hold: part(), back: part(), slot: part() }) }));

beforeEach(() => {
  vi.stubGlobal('document', { createElement: part });
  vi.stubGlobal('addEventListener', () => {});
});
afterEach(() => vi.unstubAllGlobals());

it('a quick tap acts on the room only while you see the room, never through the close look at the tap', async () => {
  const { createPour3d } = await import('./pour3d.ts');
  let close = false;
  const toast = vi.fn();
  const pour = createPour3d(part() as HTMLElement, { closeLook: () => close, toast } as unknown as Pour3dHooks);
  const room = vi.fn(() => true);
  pour.setPassTap(room);
  const tap = (): boolean | undefined => (seen.control as PourControlHooks).passTap?.({ x: 180, y: 630 });
  expect(tap()).toBe(true);
  close = true;
  expect(tap()).toBe(false);
  expect(room).toHaveBeenCalledTimes(1);
  (seen.control as PourControlHooks).onTapAway?.();
  expect(toast).not.toHaveBeenCalled(); // the line under the glass says it
  close = false;
  (seen.control as PourControlHooks).onTapAway?.();
  expect(toast).toHaveBeenCalledTimes(1);
});
