// OWN-4 (3D, 19 Dec): the start is deterministic: after a new game the canvas is revealed with a drawn room, never an empty dark screen.
import { expect, test } from '@playwright/test';
import { newGame3d } from './helpers';

test('after a new game the canvas is revealed with a drawn room (CPU x4)', async ({ page }) => {
  test.setTimeout(120_000);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await newGame3d(page);
  await expect(page.locator('#boot-veil')).toHaveCount(0, { timeout: 30000 });
  const opacity = await page.evaluate(() => getComputedStyle(document.querySelector('canvas')!).opacity);
  expect(opacity).toBe('1');
  const shot = await page.screenshot();
  const { PNG } = await import('pngjs');
  const png = PNG.sync.read(shot);
  const colours = new Set<number>();
  for (let i = 0; i < png.data.length; i += 4 * 97) colours.add((png.data[i]! << 16) | (png.data[i + 1]! << 8) | png.data[i + 2]!);
  expect(colours.size).toBeGreaterThan(12);
});
