import { afterEach, expect, it, vi } from 'vitest';
import { gemCrystalUrl, gemLanding } from './gemCrystal.ts';
import { pixelIconUrl } from './pixelIcons.ts';

afterEach(() => { vi.useRealTimers(); });

it('uses one resting cut on every currency surface and five cuts for incoming amounts', () => {
  for (const name of ['gem-small', 'payGem', 'gem', 'gems'] as const) expect(pixelIconUrl(name)).toBe(gemCrystalUrl(1));
  const amounts = [1,5,25,100,500];
  expect(new Set(amounts.map(gemCrystalUrl)).size).toBe(5);
  expect([4,24,99,499,999].map(gemCrystalUrl)).toEqual(amounts.map(gemCrystalUrl));
});

it('matches a visible green piece even if more was paid, then keeps the next red cut until its own return', () => {
  vi.useFakeTimers();
  const image = {setAttribute:vi.fn()}, sync = vi.fn(), hop = vi.fn();
  const land = gemLanding(image, sync, hop, () => false);
  land(100,5);
  expect(image.setAttribute).toHaveBeenLastCalledWith('href',gemCrystalUrl(5));
  vi.advanceTimersByTime(450);
  land(500,500);
  vi.advanceTimersByTime(200);
  expect(image.setAttribute).toHaveBeenLastCalledWith('href',gemCrystalUrl(500));
  vi.advanceTimersByTime(400);
  expect(image.setAttribute).toHaveBeenLastCalledWith('href',gemCrystalUrl(1));
  expect(sync).toHaveBeenCalledTimes(2);
});

it('uses a still cut with reduced motion and syncs once without pulsing on recovery', () => {
  vi.useFakeTimers();
  const image = {setAttribute:vi.fn()}, sync = vi.fn(), hop = vi.fn();
  const land = gemLanding(image, sync, hop, () => true);
  land(25);
  land(0);
  expect(sync).toHaveBeenCalledTimes(2);
  expect(hop).not.toHaveBeenCalled();
  expect(image.setAttribute).toHaveBeenCalledExactlyOnceWith('href',gemCrystalUrl(25));
  vi.runAllTimers();
  expect(image.setAttribute).toHaveBeenLastCalledWith('href',gemCrystalUrl());
  expect(sync).toHaveBeenCalledTimes(2);
});
