// 3D SMOKE (19 Dec): the build serves the 3D game as `/`; the title (character maker) shows, a new game opens the tavern, no console errors.
import { expect, test } from '@playwright/test';
import { newGame3d } from './helpers';

test('3D title loads and a new game opens the tavern without console errors', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/?e2e');
  await expect(page.getByLabel('Display name')).toBeVisible({ timeout: 30000 });
  await page.screenshot({ path: 'test-results/title.png' });
  await newGame3d(page);
  await expect(page.locator('canvas').first()).toBeVisible();
  expect(errors.filter((e) => !/WebGL|GPU stall|ReadPixels|favicon/i.test(e))).toEqual([]);
});
