// TESTER 27b, 27 Dec (pixel-hotel-team/speeltest-27dec/LIJST.md): these fail until the game is fixed.
// Own preview: PB_URL=http://127.0.0.1:5127 npx playwright test --config e2e/speeltest27b.config.ts
import { expect, test, type Page } from '@playwright/test';

type Hook = any;

async function fresh(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  });
  await page.goto('/?e2e&stage=0&hour=12');
  await page.getByLabel('Display name').fill('Tester');
  await page.locator('.cm3d-go').click();
  await page.waitForFunction(() => (window as Hook).__ph3d?.api?.state?.playerCreated, null, { timeout: 60_000 });
  await page.waitForTimeout(3000);
}

test('1. the bag shows a sword only when you own one', async ({ page }) => {
  test.setTimeout(90_000);
  await fresh(page);
  expect(await page.evaluate(() => (window as Hook).__ph3d.api.state.player.gear)).not.toContain('basic_sword');
  await page.locator('.hotbar-bag').tap();
  await expect(page.locator('.inv3d-cell').first()).toBeVisible();
  await expect(page.locator('.inv3d-cell[title*="sword" i], .inv3d-cell[aria-label*="sword" i]')).toHaveCount(0);
});

test('2. empty taps with ale in the bag: something on the screen keeps saying so', async ({ page }) => {
  test.setTimeout(150_000);
  await fresh(page);
  await page.evaluate(() => {
    const a = (window as Hook).__ph3d.api, s = a.state;
    a.commit({ ...s, tavern: { ...s.tavern, taps: [], guests: [] }, player: { ...s.player, materials: { ...s.player.materials, root_ale: 7 } } });
  });
  await page.waitForTimeout(45_000);
  expect(await page.evaluate(() => (window as Hook).__ph3d.api.state.tavern.guests.length), 'nobody comes').toBe(0);
  await expect(page.getByText(/refill|ran out|taps? (is|are) empty|fill (the|your) taps?/i).filter({ visible: true }).first()).toBeVisible({ timeout: 1000 });
});
