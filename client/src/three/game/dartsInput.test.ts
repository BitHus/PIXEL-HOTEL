import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Part, asEl } from '../../ui/testDom.ts';
import { createPanels } from '../../ui/panels.ts';
import { setupCarnivalDarts3d } from '../carnival/carnivalDarts3d.ts';
import { setupDartsSwipe3d } from './dartsSwipe3d.ts';

vi.mock('../audio/audio3d.ts', () => ({ audio3d: { sfx() {} } }));
vi.mock('../../ui/scrollFade.ts', () => ({ scrollFade() {} }));
vi.mock('../carnival/minigameBus.ts', () => ({ registerMinigame() {} }));

beforeEach(() => {
  vi.stubGlobal('document', { createElement: (tag: string) => new Part(tag), createElementNS: () => new Part() });
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function finger(target: Part, type: string, clientY = 0, pointerId = 1) {
  target.dispatchEvent(Object.assign(new Event(type), { pointerId, isPrimary: pointerId === 1, pointerType: 'touch', clientX: 0, clientY }));
}

function tavern() {
  const ui = new Part();
  const canvas = new Part();
  vi.stubGlobal('HTMLCanvasElement', Part);
  vi.stubGlobal('addEventListener', canvas.addEventListener.bind(canvas));
  vi.stubGlobal('innerWidth', 360);
  vi.stubGlobal('innerHeight', 780);
  const pick = vi.fn().mockReturnValue({});
  const throwAimed = vi.fn();
  const tapFallback = vi.fn();
  const cancelled = vi.fn();
  setupDartsSwipe3d({ ui: asEl(ui), rayAt: vi.fn(), pick, free: () => true, isBoard: () => true, throwAimed, tapFallback, cancelled });
  return { ui, canvas, pick, throwAimed, tapFallback, cancelled };
}

it('returning to the press point hides the meter and cancels the drag, while a fresh tap throws', () => {
  const { ui, canvas, throwAimed, tapFallback, cancelled } = tavern();
  finger(canvas, 'pointerdown');
  finger(canvas, 'pointermove', -140);
  expect(ui.children[0]?.hidden).toBe(false);
  finger(canvas, 'pointermove', -2);
  expect(ui.children[0]?.hidden).toBe(true);
  finger(canvas, 'pointerup');
  expect(throwAimed).not.toHaveBeenCalled();
  expect(tapFallback).not.toHaveBeenCalled();
  expect(cancelled).toHaveBeenCalledOnce();
  finger(canvas, 'pointerdown');
  finger(canvas, 'pointerup');
  expect(tapFallback).toHaveBeenCalledOnce();
});

it('leaves both touches to the camera when only the second touches the board', () => {
  const { canvas, pick, throwAimed } = tavern();
  pick.mockReturnValueOnce(null);
  const world = vi.fn();
  canvas.addEventListener('pointerdown', world);
  finger(canvas, 'pointerdown');
  finger(canvas, 'pointerdown', 0, 2);
  finger(canvas, 'pointerup', -140, 2);
  expect(world).toHaveBeenCalledTimes(2);
  expect(throwAimed).not.toHaveBeenCalled();
});

function carnival() {
  const ui = new Part();
  const panels = createPanels();
  const game = setupCarnivalDarts3d(asEl(ui), panels);
  game.open();
  const find = (cls: string) => ui.all().find(p => p.className === cls)!;
  return { panels, game, board: find('carn-board'), mark: find('carn-board-mark'), darts: find('carn-throws') };
}

it('removes the previous hit when a dart hits the wall', () => {
  const { board, mark, darts } = carnival();
  vi.spyOn(Math, 'random').mockReturnValue(0);
  finger(board, 'pointerdown');
  finger(board, 'pointerup', -140);
  expect(mark.hidden).toBe(false);
  finger(board, 'pointerdown');
  finger(board, 'pointerup', 30);
  expect(darts.textContent).toContain('(0)');
  expect(mark.hidden).toBe(true);
});

it('closing during aim cannot spend a dart in a reopened round', () => {
  const { board, panels, game, darts } = carnival();
  finger(board, 'pointerdown');
  panels.close();
  game.open();
  finger(board, 'pointerup', -140);
  expect(darts.children).toHaveLength(0);
  finger(board, 'pointerdown');
  finger(board, 'pointerup', -140);
  expect(darts.children).toHaveLength(1);
});
