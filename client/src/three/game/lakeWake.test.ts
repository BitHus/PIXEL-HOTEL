import { afterEach, expect, it, vi } from 'vitest';
import { Part, asEl } from '../../ui/testDom.ts';
import { createFishTouch } from './fishTouch3d.ts';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function fishing() {
  vi.stubGlobal('document', { createElement: (tag: string) => new Part(tag) });
  vi.stubGlobal('window', Object.assign(new EventTarget(), { clearTimeout, setTimeout: () => 1 }));
  for (const name of ['Image', 'HTMLInputElement', 'HTMLTextAreaElement', 'HTMLElement']) vi.stubGlobal(name, Part);
  const changes: boolean[] = [];
  const bar = createFishTouch(asEl(new Part()), { onHold: on => changes.push(on), onStop() {} });
  bar.show(true);
  bar.set('bite');
  const finger = (type: string, pointerId: number) => bar.el.dispatchEvent(Object.assign(new Event(type), { pointerId }));
  const space = (type: string) => window.dispatchEvent(Object.assign(new Event(type), { key: ' ' }));
  return { bar, finger, space, changes };
}

it.each(['pointerup', 'pointercancel', 'lostpointercapture'])('only the reeling thumb can end a grip via %s', end => {
  const { finger, changes } = fishing();
  finger('pointerdown', 1);
  finger('pointerdown', 2);
  finger(end, 2);
  expect(changes).toEqual([true]);
  finger(end, 1);
  finger('lostpointercapture', 1);
  expect(changes).toEqual([true, false]);
});

it('keeps winding until the last of Space, water and panel lets go', () => {
  const { bar, finger, space, changes } = fishing();
  finger('pointerdown', 1);
  space('keydown');
  space('keyup');
  expect(changes).toEqual([true]);
  bar.water(true);
  finger('pointerup', 1);
  expect(changes).toEqual([true]);
  bar.water(false);
  bar.water(true);
  finger('pointerdown', 2);
  bar.water(false);
  expect(changes).toEqual([true, false, true]);
  finger('pointerup', 2);
  expect(changes).toEqual([true, false, true, false]);
});

it('forgets grips on blur and between casts', () => {
  const { bar, finger, changes } = fishing();
  finger('pointerdown', 1);
  window.dispatchEvent(new Event('blur'));
  finger('pointerdown', 2);
  bar.water(true);
  bar.show(false);
  bar.show(true);
  finger('pointerdown', 3); // still waiting
  bar.set('bite');
  finger('pointerdown', 4);
  finger('pointerup', 4);
  expect(changes).toEqual([true, false, true, false, true, false]);
});
