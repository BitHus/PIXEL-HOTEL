import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHover3d } from './hover3d.ts';

vi.mock('./hover3d.css', () => ({}));

function node() {
  const classes = new Set<string>();
  const on = new Map<string, (e: unknown) => void>();
  return {
    hidden: false,
    textContent: '',
    style: { transform: '' },
    classes,
    classList: { toggle: (c: string, v: boolean) => void (v ? classes.add(c) : classes.delete(c)) },
    setAttribute: () => {},
    addEventListener: (t: string, f: (e: unknown) => void) => void on.set(t, f),
    fire: (t: string, e: unknown = {}) => on.get(t)?.(e),
  };
}

describe('PC hover', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('a mouse over a thing shows its word and a hand; a finger, a drag or leaving show nothing', () => {
    const tag = node();
    const canvas = node();
    vi.stubGlobal('document', { createElement: () => tag });
    let thing: string | null = 'Talk';
    const h = createHover3d({ ui: { append: () => {} } as unknown as HTMLElement, canvas: canvas as unknown as HTMLElement, word: () => thing });
    const move = (over: object = {}) => canvas.fire('pointermove', { pointerType: 'mouse', buttons: 0, clientX: 10, clientY: 20, ...over });
    move();
    expect([tag.hidden, tag.textContent, canvas.classes.has('hover-use')]).toEqual([false, 'Talk', true]);
    thing = null; // the thing moved away under a resting mouse
    h.tick(performance.now() + 500);
    expect([tag.hidden, canvas.classes.has('hover-use')]).toEqual([true, false]);
    thing = 'Buy';
    move({ pointerType: 'touch' });
    expect(tag.hidden).toBe(true);
    move({ buttons: 1 });
    expect(tag.hidden).toBe(true);
    move();
    canvas.fire('pointerleave');
    expect(tag.hidden).toBe(true);
  });
});
