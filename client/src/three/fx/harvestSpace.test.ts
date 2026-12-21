import { afterEach, expect, it, vi } from 'vitest';
import { createMoneyFly } from './moneyFly3d.ts';

vi.mock('../audio/audio3d.ts', () => ({ audio3d: { moneyIn: vi.fn() } }));
vi.mock('../core/haptics3d.ts', () => ({ haptic: vi.fn() }));
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

// Measured head, pill and turnip x3 centres in the 21 Dec harvest recordings.
it.each([
  [320, 740, 160, 368, 200, 323],
  [1280, 800, 640, 395, 1151, 320],
])('keeps the gem, +4 and turnip x3 distinct at %i px', (w, h, x, y, icon, cropY) => {
  vi.useFakeTimers();
  const nodes: Record<string, HTMLElement> = {};
  function node() {
    return { style: {}, isConnected: true, appendChild(n: HTMLElement) { nodes[n.className] = n; }, append() {} };
  }
  vi.stubGlobal('document', { hidden: false, createElement: node, body: node() });
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('innerWidth', w);
  vi.stubGlobal('innerHeight', h);
  vi.stubGlobal('requestAnimationFrame', (cb: () => void) => setTimeout(cb, 8));
  const target = { getBoundingClientRect: () => ({ left: icon - 22, top: 10, width: 76, height: 36 }) } as HTMLElement;
  const fly = createMoneyFly(() => target, { payJuice: true });
  fly.fly({ x, y }, 4, 0, { singlePiece: true });
  const centre = (n: HTMLElement) => {
    const [, cx, cy] = /translate\((-?\d+)px, (-?\d+)px\)/.exec(n.style.transform)!;
    return { x: Number(cx), y: Number(cy) };
  };
  let samples = 0;
  for (let t = 0; t < 1000; t += 8) {
    vi.advanceTimersByTime(8);
    const label = centre(nodes['money-pop']!);
    expect(Math.abs(label.x - x)).toBeGreaterThan(23 + 20);
    if (!fly.spritesInAir()) continue;
    const gem = centre(nodes['money-chip']!);
    // Include a rising crop (18px), a 26px high badge and the largest gem radius (17px).
    if (gem.y >= cropY - 48 && gem.y <= cropY + 25) expect(Math.abs(gem.x - x)).toBeGreaterThan(23 + 17);
    if (Math.abs(gem.y - label.y) <= 32) expect(Math.abs(gem.x - label.x)).toBeGreaterThan(20 + 17);
    samples++;
  }
  expect(samples).toBeGreaterThan(50);
  expect(fly.pending()).toBe(0);
});
