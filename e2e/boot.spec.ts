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

// FIRST LOAD 2 (26 Dec, owner: "you must see something immediately").
test('the page shows the title picture before any script has come in', async ({ page }) => {
  await page.route('**/*.{js,css}', (r) => r.abort());
  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.locator('#boot-splash .start-pic')).toBeVisible();
  await page.waitForTimeout(500);
  const { PNG } = await import('pngjs');
  const png = PNG.sync.read(await page.screenshot());
  const colours = new Set<number>();
  for (let i = 0; i < png.data.length; i += 4 * 97) colours.add((png.data[i]! << 16) | (png.data[i + 1]! << 8) | png.data[i + 2]!);
  expect(colours.size).toBeGreaterThan(200);
});

test('Play before the game is in: the title stays in view, then the character maker opens', async ({ page, hasTouch }) => {
  let letIn: () => void = () => {};
  const held = new Promise<void>((ok) => (letIn = ok));
  // A new device waits only for the character maker (FIRST LOAD 6), a known one for the game: hold both.
  await page.route(/\/assets\/(main|charMaker3d)-[^/]*\.js/, async (r) => {
    await held;
    await r.continue();
  });
  await page.goto('/');
  await page.locator('.title3d-play').click({ force: true });
  await expect(page.getByText('Opening the door...')).toBeVisible();
  await page.waitForTimeout(2500);
  // FIRST LOAD 7: with a mouse always the moving title; a phone may have the start picture as its title (title/titlePlan.ts).
  await expect(page.locator(hasTouch ? '.title3d canvas, .title3d .start-pic' : '.title3d canvas').first()).toBeVisible();
  letIn();
  await expect(page.getByLabel('Display name')).toBeVisible({ timeout: 30000 });
  await expect(page.locator('.title3d')).toHaveCount(0);
});

test('the game code cannot load: the error card shows over the title', async ({ page }) => {
  await page.route('**/assets/main-*.js', (r) => r.abort());
  await page.goto('/');
  await expect(page.locator('#boot-error')).toBeVisible({ timeout: 30000 });
  await expect(page.getByText('Try again', { exact: true })).toBeVisible();
});
