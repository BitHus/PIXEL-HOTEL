import { afterEach, expect, it, vi } from 'vitest';
import { GEM_DENOMS } from '@pixel-hotel/shared';
import { Scene } from 'three';
import { gemCrystalUrl, gemLanding } from '../../ui/gemCrystal.ts';
import { createMoneyFly } from './moneyFly3d.ts';
import { GemLayer } from './gems3d.ts';

vi.mock('../audio/audio3d.ts', () => ({ audio3d: { moneyIn: vi.fn() } }));
vi.mock('../core/haptics3d.ts', () => ({ haptic: vi.fn() }));
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

function setup(reduced = false, payJuice = true) {
  vi.useFakeTimers();
  const chips: { background?: string; imageRendering?: string }[] = [];
  function element(tag: string) {
    const style = {};
    if (tag === 'i') chips.push(style);
    return { style, isConnected: true, appendChild() {}, append() {} };
  }
  vi.stubGlobal('document', { hidden: false, createElement: element, body: element('body') });
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
  vi.stubGlobal('innerWidth', 360);
  vi.stubGlobal('innerHeight', 780);
  vi.stubGlobal('requestAnimationFrame', (cb: () => void) => setTimeout(cb, 16));
  const target = { getBoundingClientRect: () => ({ left: 250, top: 10, width: 60, height: 36 }) } as HTMLElement;
  const fly = createMoneyFly(() => target, { payJuice });
  const image = { setAttribute: vi.fn() }, hop = vi.fn(), amounts: number[] = [];
  fly.onLand(gemLanding(image, () => {}, hop, () => reduced));
  fly.onLand(n => { if (n) amounts.push(n); });
  return { fly, image, hop, chips, amounts };
}
const head = { x: 150, y: 380 };

it.each(GEM_DENOMS)('uses the same translucent cut %i in the world, in flight and on landing', denom => {
  const layer = new GemLayer(new Scene());
  layer.begin();
  layer.gem(denom, 0, 0, 0, 0);
  layer.end(0);
  expect(layer.group.getObjectByName('gem' + denom)).toMatchObject({
    count: 1, material: { transparent: true, depthWrite: false, vertexColors: true },
  });
  // G2 fake glass: the inner layer (back faces) of the same cut draws under it
  expect(layer.group.getObjectByName('gemBack' + denom)).toMatchObject({ count: 1, visible: true });
  layer.dispose();
  const { fly, chips, image, amounts } = setup();
  fly.fly(head, denom);
  expect(chips).toHaveLength(1);
  expect(chips[0]?.background).toContain(gemCrystalUrl(denom));
  expect(chips[0]?.imageRendering).toBe('auto');
  vi.advanceTimersByTime(900);
  expect(amounts).toEqual([denom]);
  expect(image.setAttribute).toHaveBeenLastCalledWith('href', gemCrystalUrl(denom));
  vi.advanceTimersByTime(4500);
  expect(image.setAttribute).toHaveBeenLastCalledWith('href', gemCrystalUrl(1));
  expect(amounts).toEqual([denom]);
});

it('keeps the single harvest crystal through pickup, including a joined bill and a pooled reuse', () => {
  const { fly, chips, amounts } = setup();
  fly.fly(head, 8, 0, { singlePiece: true });
  fly.fly(head, 100);
  expect(chips).toHaveLength(2);
  expect(chips[0]?.background).toContain(gemCrystalUrl(5));
  expect(chips[1]?.background).toContain(gemCrystalUrl(100));
  vi.advanceTimersByTime(1800);
  expect(amounts).toEqual([8, 100]);
  fly.fly(head, 6);
  expect(chips[0]?.background).toContain(gemCrystalUrl(5));
  expect(chips[1]?.background).toContain(gemCrystalUrl(1));
  vi.advanceTimersByTime(4500);
  expect(amounts.reduce((a, n) => a + n, 0)).toEqual(114);
  expect(fly.pending()).toBe(0);
});

it('labels a ground pickup with the same cut without a table burst', () => {
  const { fly, chips, amounts } = setup(false, false);
  fly.fly(head, 120);
  expect(chips).toHaveLength(1);
  expect(chips[0]?.background).toContain(gemCrystalUrl(100));
  vi.advanceTimersByTime(1500);
  expect(amounts).toEqual([120]);
});

it('shows only the still incoming cut for reduced motion and never repeats a credit on recovery', () => {
  const { fly, chips, hop, amounts, image } = setup(true);
  fly.fly(head, 25);
  expect(chips).toHaveLength(0);
  expect(hop).not.toHaveBeenCalled();
  expect(amounts).toEqual([25]);
  expect(image.setAttribute).toHaveBeenLastCalledWith('href', gemCrystalUrl(25));
  vi.advanceTimersByTime(4500);
  expect(amounts).toEqual([25]);
  expect(image.setAttribute).toHaveBeenCalledTimes(2);
});

it('G4 arrive: a gem that reached the character pops the pill at once: no sprite flies, nothing pending, the stone shows', () => {
  const { fly, chips, hop, amounts, image } = setup();
  fly.arrive(50);
  expect(chips).toHaveLength(0);
  expect(fly.pending()).toBe(0);
  expect(amounts).toEqual([50]);
  expect(hop).toHaveBeenCalledWith(50);
  expect(image.setAttribute).toHaveBeenLastCalledWith('href', gemCrystalUrl(50));
  vi.advanceTimersByTime(600);
  expect(image.setAttribute).toHaveBeenLastCalledWith('href', gemCrystalUrl(1));
  fly.arrive(0.5);
  expect(amounts).toEqual([50]);
});
