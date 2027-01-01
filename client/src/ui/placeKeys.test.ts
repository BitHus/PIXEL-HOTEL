// AUDIT 27 DEC: keys while placing and in build mode (real placeBar / buildMode, tiny DOM).
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createBuildMode } from './buildMode.ts';
import { createPlaceBar } from './placeBar.ts';
import { asEl, Part } from './testDom.ts';

vi.mock('./pixelIcons.ts', () => ({ pixelIcon: () => new Part() }));
let sheet: Part | null = null;
beforeEach(() => {
  sheet = null;
  for (const c of ['HTMLElement', 'HTMLInputElement', 'HTMLTextAreaElement']) vi.stubGlobal(c, class {});
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', { createElement: (tag: string) => new Part(tag), querySelector: () => sheet });
});
afterEach(() => vi.unstubAllGlobals());

function press(key: string, target: Part = new Part()): boolean {
  const e = Object.assign(new Event('keydown', { cancelable: true }), { key });
  Object.defineProperty(e, 'target', { value: target });
  return window.dispatchEvent(e);
}

it('Enter on a focused Cancel or Rotate is that button, elsewhere it places', () => {
  const ui = new Part();
  const done: string[] = [];
  const bar = createPlaceBar(asEl(ui), { onPlace: () => done.push('place'), onRotate: () => done.push('rotate'), onCancel: () => done.push('cancel'), docked: true });
  bar.update({ x: 0, y: 0, w: 1, h: 1 }, true);
  for (const word of ['Cancel', 'Rotate']) expect(press('Enter', ui.button(word)!)).toBe(true); // not used up: the browser clicks the button
  expect(press('Enter', Object.assign(new Part('button'), { tagName: 'BUTTON' }))).toBe(true);
  expect(done).toEqual([]);
  expect(press('Enter')).toBe(false);
  expect(done).toEqual(['place']);
});
it('does not rotate when another HUD already used R', () => {
  const onRotate = vi.fn();
  window.addEventListener('keydown', e => e.preventDefault(), { once: true });
  const bar = createPlaceBar(asEl(new Part()), { onPlace() {}, onRotate, onCancel() {}, docked: true });
  bar.update({ x: 0, y: 0, w: 1, h: 1 }, true);
  press('r');
  expect(onRotate).not.toHaveBeenCalled();
  press('r');
  expect(onRotate).toHaveBeenCalledTimes(1);
});
it('a mouse press on Rotate takes no focus, so the next Enter still places', () => {
  const ui = new Part();
  createPlaceBar(asEl(ui), { onPlace() {}, onRotate() {}, onCancel() {}, docked: true });
  expect(ui.button('Rotate')!.dispatchEvent(new Event('mousedown', { cancelable: true }))).toBe(false);
});
it('B and Escape leave build mode alone while a question is open', () => {
  const build = createBuildMode(asEl(new Part()), { onChange() {}, escapeTaken: () => false });
  sheet = new Part();
  press('b');
  expect(build.on).toBe(false);
  build.set(true);
  press('Escape');
  expect(build.on).toBe(true);
  sheet = null;
  press('Escape');
  expect(build.on).toBe(false);
});
