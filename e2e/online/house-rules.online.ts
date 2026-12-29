// HOUSE RULES ON A PHONE (owner, 29 Dec: "I cannot accept the house rules"): a new account on a small touch screen, all by finger: Menu,
// Online, Create account, the public name, the rules. "I agree" must be on the screen and take the tap. Real server + Vite client.
import { spawn, type ChildProcess } from 'node:child_process';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { startServer, type TestServer } from './harness.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const PORT = 5797;
const origin = `http://localhost:${PORT}`;
let srv: TestServer;
let vite: ChildProcess | null = null;

test.beforeAll(async () => {
  test.setTimeout(120_000);
  srv = await startServer({ PB_WS: '1', PB_PRESENCE: '1', PB_OPEN: '1', PB_INVITE: '', PB_ORIGINS: origin });
  vite = spawn(process.execPath, [join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), '--port', String(PORT), '--strictPort'], {
    cwd: join(ROOT, 'client'),
    env: { ...process.env, VITE_CLOUD_SAVE: '1', VITE_SERVER_URL: srv.base },
    stdio: 'ignore',
  });
  await expect.poll(() => fetch(`${origin}/three.html`).then((r) => r.ok, () => false), { timeout: 60_000 }).toBe(true);
});
test.afterAll(async () => {
  vite?.kill();
  await srv?.stop().catch(() => {}); // Windows can hold the temp database a moment longer
});

test('a new account on a small phone can agree to the house rules', async ({ browser }) => {
  test.setTimeout(150_000);
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  await page.goto(`${origin}/three.html?e2e&notitle&stage=0`);
  await page.getByLabel('Display name').fill('Robin');
  await page.getByText('Open my tavern').click();
  await page.waitForFunction(() => '__ph3d' in window);
  await page.waitForTimeout(4000);
  await page.locator('[aria-label^="Menu"]:visible, button[title^="Menu"]:visible').first().tap();
  await page.locator('.gm3d-back button:visible', { hasText: 'Online' }).first().tap();
  await page.locator('.account-panel').getByLabel('Account name').fill('PhoneRobin');
  await page.locator('.account-panel').getByLabel('Password').fill('correct horse');
  await page.locator('.account-age').tap();
  await page.getByRole('button', { name: 'Create account' }).tap();
  await page.locator('.public-name-input').fill('Robin Rules');
  await page.getByRole('button', { name: 'Save name' }).tap();
  const agree = page.getByRole('button', { name: 'I agree' });
  await expect(agree).toBeInViewport({ ratio: 1 });
  // A finger on the button itself: no help from Playwright's own scrolling.
  const b = (await agree.boundingBox())!;
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  await expect(page.locator('.house-rules')).toHaveCount(0);
  await expect(page.locator('.public-name-card')).toHaveCount(0, { timeout: 10_000 });
  await ctx.close();
});
