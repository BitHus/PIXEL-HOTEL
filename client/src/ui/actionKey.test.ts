import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { actionKey, stepChoice } from './dom.ts';

class Button {
  visibility = 'visible';
  isConnected = true;
  disabled = false;
  hidden = false;
  matches() { return this.disabled; }
  closest() { return this.hidden ? this : null; }
  getClientRects() { return this.hidden ? [] : [{}]; }
  contains(other: unknown) { return this === other; }
  focus() { page.activeElement = this; }
  click = vi.fn();
}

const layers: Button[] = [];
const page = { activeElement: null as Button | null, querySelectorAll: () => layers };
function press(key: string, extra = {}) {
  return { key, preventDefault: vi.fn(), stopImmediatePropagation: vi.fn(), ...extra } as unknown as KeyboardEvent;
}
beforeEach(() => {
  layers.length = 0;
  page.activeElement = null;
  vi.stubGlobal('document', page);
  for (const type of ['HTMLElement', 'HTMLInputElement', 'HTMLTextAreaElement', 'HTMLSelectElement']) vi.stubGlobal(type, class {});
  vi.stubGlobal('getComputedStyle', (b: Button) => ({ visibility: b.visibility }));
});
afterEach(() => vi.unstubAllGlobals());

it('PC keys ignore typing, composing, repeats, browser shortcuts and covered or unavailable actions', () => {
  const b = new Button();
  const use = (extra = {}) => actionKey(press('r', extra), 'r', b as unknown as HTMLElement);
  expect(use()).toBe(true);
  for (const extra of [{ target: new HTMLInputElement() }, { target: new HTMLSelectElement() }, { isComposing: true },
    { repeat: true }, { ctrlKey: true }, { altKey: true }, { metaKey: true }, { shiftKey: true }, { defaultPrevented: true }]) {
    expect(use(extra)).toBe(false);
  }
  layers.push(new Button());
  expect(use()).toBe(false);
  // The folded inventory keeps a layout box on desktop.
  layers[0]!.visibility = 'hidden';
  expect(use()).toBe(true);
  layers[0]!.hidden = true;
  expect(use()).toBe(true);
  b.disabled = true;
  expect(use()).toBe(false);
  b.disabled = false;
  b.hidden = true;
  expect(use()).toBe(false);
});

it('PC keys move through available choices without travelling or activating a room', () => {
  const choices = [new Button(), new Button(), new Button()];
  choices[1]!.disabled = true;
  const panel = Object.assign(new Button(), { querySelectorAll: () => choices });
  const step = (key: string) => stepChoice(press(key), panel as unknown as HTMLElement, 'button');
  expect(step('ArrowDown')).toBe(choices[0]);
  expect(step('ArrowRight')).toBe(choices[2]);
  expect(step('ArrowDown')).toBe(choices[0]);
  expect(step('ArrowUp')).toBe(choices[2]);
  expect(step('Enter')).toBeUndefined();
  for (const button of choices) expect(button.click).not.toHaveBeenCalled();
});
