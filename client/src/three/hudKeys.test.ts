import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createBuildMode } from '../ui/buildMode.ts';
import { createPiecesList } from './build/piecesList3d.ts';
import type { Room } from '@pixel-hotel/shared';
import { asEl, Part } from '../ui/testDom.ts';
import { walkShortcut } from '../ui/walkShortcut.ts';
import { isMoveKey } from './core/moveMode.ts';
import { createRealmHud3d } from './realm/realmHud3d.ts';
import { createLiftSheet } from './hotel/lift3d.ts';
import { createMineHud3d } from './mine/mineHud3d.ts';

vi.mock('./core/handButton3d.ts', () => ({ handFace: () => ({ set() {} }), secondFace() {} }));
vi.mock('../ui/pixelIcons.ts', () => ({ pixelIcon: () => new Part() }));
vi.mock('../ui/itemIcon.ts', () => ({ materialIconUrl: () => '' }));
vi.mock('../ui/runBar.ts', () => ({ createRunBar: () => ({ el: new Part(), setHidden() {} }) }));
vi.mock('./core/runCorner3d.ts', () => ({ dockRunButtons() {}, oneRunMoney() {} }));
vi.mock('./core/runTopLane3d.ts', () => ({ runTopLane() {} }));

class Control extends Part {
  isConnected = true;
  matches() { return false; }
  closest() { return null; }
  getClientRects() { return this.hidden ? [] : [{}]; }
}

beforeEach(() => {
  const win = new EventTarget();
  vi.stubGlobal('window', win);
  vi.stubGlobal('addEventListener', win.addEventListener.bind(win));
  vi.stubGlobal('removeEventListener', win.removeEventListener.bind(win));
  vi.stubGlobal('requestAnimationFrame', (fn: () => void) => fn());
  for (const type of ['HTMLElement', 'HTMLInputElement', 'HTMLTextAreaElement', 'HTMLSelectElement']) vi.stubGlobal(type, class {});
  vi.stubGlobal('document', { body: new Part(), createElement: (tag: string) => new Control(tag),
    querySelector: () => null, querySelectorAll: () => [] });
  vi.stubGlobal('getComputedStyle', () => ({ visibility: 'visible' }));
});
afterEach(() => vi.unstubAllGlobals());

function press(key: string, code = '') {
  window.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { key, code }));
}

it.each([['q', 'KeyA', 'a', 'KeyQ'], ['z', 'KeyW', 'w', 'KeyZ']] as const)(
  'keeps %s on its physical shortcut when AZERTY uses the letter for walking',
  (key, move, neighbour, code) => {
    expect(isMoveKey(move)).toBe(true);
    expect(walkShortcut({ key, code: move })).not.toBe(key);
    expect(walkShortcut({ key: neighbour, code })).toBe(key);
    expect(walkShortcut({ key, code })).toBe(key);
  },
);

it('closes the pieces list before leaving build mode on a second Escape', () => {
  const ui = asEl(new Part());
  const pieces = createPiecesList(ui, {
    room: () => ({ id: 1 } as Room), items: () => [], wallCovered: () => false, select() {},
  });
  const build = createBuildMode(ui, { onChange: on => pieces.setBuild(on), escapeTaken: () => pieces.open });
  press('b');
  pieces.button.click();
  expect(pieces.open).toBe(true);
  press('Escape');
  expect(pieces.open).toBe(false);
  expect(build.on).toBe(true);
  press('Escape');
  expect(build.on).toBe(false);
});

it('keeps build and the mine entrance trail on separate keys even with both listeners active', () => {
  const ui = new Part();
  const build = createBuildMode(asEl(ui), { onChange() {}, escapeTaken: () => false });
  const mine = createMineHud3d(asEl(ui), { potion() {}, ropeUp() {}, stuck() {} });
  mine.show(true);
  const entry = ui.all().find(b => b.className === 'mine3d-entry')!;
  entry.hidden = false;
  const back = vi.fn();
  entry.addEventListener('click', back);
  press('B');
  expect(build.on).toBe(true);
  expect(back).not.toHaveBeenCalled();
  build.set(false);
  press('u');
  expect(back).toHaveBeenCalledTimes(1);
  expect(build.on).toBe(false);
  mine.show(false);
  press('u');
  expect(back).toHaveBeenCalledTimes(1);
});

it('reserves R and Space for the rod until fishing ends on the land', () => {
  let rod = true;
  const jump = vi.fn();
  const rotateRoof = vi.fn();
  const action = vi.fn();
  const realm = createRealmHud3d(asEl(new Part()), { holdingRod: () => rod, action, jump, rotateRoof });
  realm.show(true);
  realm.label('Place', true, 0);
  press('r', 'KeyR');
  press(' ', 'Space');
  expect(rotateRoof).not.toHaveBeenCalled();
  expect(jump).not.toHaveBeenCalled();
  press('e', 'KeyE');
  expect(action).toHaveBeenCalledWith(true);
  rod = false;
  press('r', 'KeyR');
  press(' ', 'Space');
  expect(rotateRoof).toHaveBeenCalledTimes(1);
  expect(jump).toHaveBeenCalledTimes(1);
});

it.each([1, 2] as const)('lift floor %i consumes its key before the hotbar', floor => {
  const pick = vi.fn();
  const lift = createLiftSheet(asEl(new Part()), pick);
  lift.open([{ id: floor, key: String(floor), label: 'Floor', sub: '', current: false }]);
  const hotbar = vi.fn();
  window.addEventListener('keydown', hotbar);
  press(String(floor));
  expect(pick).toHaveBeenCalledWith(floor);
  expect(hotbar).not.toHaveBeenCalled();
  press(String(floor));
  expect(hotbar).toHaveBeenCalledTimes(1);
});
