// Play test 28 Dec (second round, bundle d71500c29). These stay red until the faults are fixed (docs/FIXLIST.md, TESTER RUN 28 DEC B).
import { expect, test } from '@playwright/test';

test('a tap on a pet on the hotbar lets it out', async ({ page }) => {
  await page.goto('/three.html?e2e');
  await page.locator('input').first().fill('Proef');
  await page.getByText('Open my tavern').click();
  await page.waitForFunction(() => (window as any).__ph3d?.api?.snapshot().playerCreated, null, { timeout: 60_000 });
  await page.evaluate(() => {
    const api = (window as any).__ph3d.api;
    const s = api.snapshot();
    delete s.player.staged;
    s.player.level = 10;
    s.player.materials.pet_fox = 1;
    s.bag.materials[s.bag.materials.indexOf(null)] = 'pet_fox';
    api.commit(s);
  });
  await page.reload();
  await page.waitForFunction(() => (window as any).__ph3d?.api?.snapshot().player.materials.pet_fox === 1, null, { timeout: 60_000 });
  await page.waitForTimeout(3000);
  await page.keyboard.press('i');
  await page.locator('.inv3d-cell[data-id="pet_fox"]').click(); // one tap: onto the hotbar
  await page.keyboard.press('i'); // the bag closes
  await page.waitForTimeout(800);
  await page.locator('.hotbar [data-tip-item="pet_fox"]').click();
  await expect.poll(() => page.evaluate(() => (window as any).__ph3d.api.snapshot().player.companion), { timeout: 4000 }).toBe('pet_fox');
});
