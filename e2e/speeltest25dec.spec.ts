// TESTER RUN 25 Dec (pixel-hotel-team/SPEELTEST-25dec.md): these fail until the bugs are fixed.
// Against a running preview: PB_URL=http://127.0.0.1:4871 npx playwright test e2e/speeltest25dec.spec.ts --project=phone
import { expect, test, type Page } from '@playwright/test';

const BASE = process.env.PB_URL ?? '';
type Hook = any;

async function fresh(page: Page, query: string): Promise<void> {
  await page.goto(`${BASE}/?e2e&${query}`);
  await page.getByLabel('Display name').fill('Tester');
  await page.locator('.cm3d-go').click();
  await page.waitForFunction(() => (window as Hook).__ph3d?.api?.state?.playerCreated, null, { timeout: 60000 });
  await page.waitForTimeout(2500);
}

test('1. your land follows the clock: at noon it is day', async ({ page }) => {
  test.setTimeout(120000);
  await fresh(page, 'hour=12');
  // By way of the park: every change of place re-sends the stage's night (core/stage.ts setOpenAir / setLamplit), which the land takes for a choice.
  await page.evaluate(() => { (window as Hook).__ph3d.places.enterPark(); });
  await page.waitForTimeout(5000);
  await page.evaluate(() => { void (window as Hook).__ph3d.realm.askEnter(); });
  await page.waitForFunction(() => { const e = (window as Hook).__ph3d.realm.e2e; return (typeof e === 'function' ? e() : e).sky().state; }, null, { timeout: 30000 });
  const sky = await page.evaluate(() => { const e = (window as Hook).__ph3d.realm.e2e; return (typeof e === 'function' ? e() : e).sky(); });
  expect(sky.hour).toBe(12);
  expect(sky.nightForced, 'nobody switched the night on').toBe(false);
  expect(sky.state.phase).not.toBe('night');
});

test('2. the crypt stands still while "Abandon run?" is open', async ({ page }) => {
  test.setTimeout(120000);
  await fresh(page, 'hour=12&stage=0');
  await page.evaluate(() => {
    const a = (window as Hook).__ph3d.api;
    a.state = { ...a.state, player: { ...a.state.player, level: 9, wallet: { ...a.state.player.wallet, gems: 500 } } };
    void (window as Hook).__ph3d.crypt.askEnter();
  });
  await page.locator('.crypt-run').first().click();
  await page.waitForTimeout(5000);
  await page.locator('.run-abandon:visible').click();
  await page.locator('.confirm-yes:visible').waitFor();
  // The run's own clock (sleeping enemies stand still anyway, so their places prove nothing).
  const clock = (): Promise<number> => page.evaluate(() => (window as Hook).__ph3d.crypt.run.timeMs);
  const before = await clock();
  await page.waitForTimeout(3000);
  expect((await clock()) - before).toBeLessThan(200);
});
