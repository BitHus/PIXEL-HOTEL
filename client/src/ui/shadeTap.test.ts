import { expect, it } from 'vitest';
import { onShadeTap } from './dom.ts';

/** A press or click on the dim itself, or on something inside it. */
function fire(shade: EventTarget, type: string, inside = false): void {
  const e = new Event(type);
  if (inside) Object.defineProperty(e, 'target', { value: new EventTarget() });
  shade.dispatchEvent(e);
}
function setup(): { shade: EventTarget; closed: () => number } {
  const shade = new EventTarget();
  let n = 0;
  onShadeTap(shade as unknown as HTMLElement, () => n++);
  return { shade, closed: () => n };
}

it('closes on the click, never on the press (the click would land on the button below)', () => {
  const { shade, closed } = setup();
  fire(shade, 'pointerdown');
  expect(closed()).toBe(0);
  fire(shade, 'click');
  expect(closed()).toBe(1);
});
it('a click whose press came before the sheet opened does not close it', () => {
  const { shade, closed } = setup();
  fire(shade, 'click');
  expect(closed()).toBe(0);
});
it('a press that began on the sheet does not close it', () => {
  const { shade, closed } = setup();
  fire(shade, 'pointerdown', true);
  fire(shade, 'click');
  expect(closed()).toBe(0);
});
