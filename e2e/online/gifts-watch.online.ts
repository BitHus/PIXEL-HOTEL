// WATCH THE SQUARE + GIFTS (owner L20, 8 Dec): the production build (VITE_CLOUD_SAVE=1 + VITE_SERVER_URL) against the real server
// (PB_OPEN=1, PB_WATCH=1, PB_GIFTS=1). Two browser contexts (412x915 and 360x780). Shots: docs/art-sheets/gifts-watch/. Run:
// npx playwright test -c playwright.online.config.ts gifts-watch
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { startServer, type TestServer } from './harness.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const VITE = join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
const SHOTS = join(ROOT, 'docs', 'art-sheets', 'gifts-watch');

function portFree(port: number): Promise<boolean> {
  return new Promise((res) => {
    const s = createServer();
    s.once('error', () => res(false));
    s.listen(port, '127.0.0.1', () => s.close(() => res(true)));
  });
}
function freePort(): Promise<number> {
  return new Promise((res) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => {
      const port = (s.address() as { port: number }).port;
      s.close(() => res(port));
    });
  });
}

let srv: TestServer;
let preview: ChildProcess | null = null;
let outDir = '';
let clientUrl = '';

test.beforeAll(async () => {
  test.setTimeout(300_000);
  mkdirSync(SHOTS, { recursive: true });
  const vport = (await portFree(5356)) ? 5356 : await freePort();
  const origin = `http://localhost:${vport}`;
  srv = await startServer({ PB_WS: '1', PB_PRESENCE: '1', PB_OPEN: '1', PB_WATCH: '1', PB_GIFTS: '1', PB_INVITE: '', PB_ORIGINS: origin });
  outDir = mkdtempSync(join(tmpdir(), 'pb-gifts-dist-'));
  const env = { ...process.env, VITE_CLOUD_SAVE: '1', VITE_SERVER_URL: srv.base };
  delete (env as Record<string, string | undefined>).VITE_ONLINE_TEST;
  const b = spawnSync(process.execPath, [VITE, 'build', '--outDir', outDir, '--emptyOutDir'], { cwd: join(ROOT, 'client'), env, encoding: 'utf8' });
  if (b.status !== 0) throw new Error(`build failed: ${b.stdout}${b.stderr}`);
  preview = spawn(process.execPath, [VITE, 'preview', '--outDir', outDir, '--port', String(vport), '--strictPort'], { cwd: join(ROOT, 'client'), env, stdio: 'pipe' });
  clientUrl = `${origin}/three.html`;
  const until = Date.now() + 60_000;
  for (;;) {
    try {
      if ((await fetch(clientUrl)).ok) break;
    } catch {
      // not up yet
    }
    if (Date.now() > until) throw new Error('vite preview did not start');
    await new Promise((r) => setTimeout(r, 300));
  }
});
test.afterAll(async () => {
  test.setTimeout(90_000);
  preview?.kill();
  const settle = (p: Promise<unknown>, ms: number) => Promise.race([p.catch(() => {}), new Promise((r) => setTimeout(r, ms))]);
  for (let i = 0; i < 5; i++) {
    try {
      await settle(srv?.stop() ?? Promise.resolve(), 10_000);
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  try {
    if (outDir) rmSync(outDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  } catch {
    // the preview may still hold a file
  }
});

interface Vec { x: number; y: number; z: number; clone(): Vec; set(x: number, y: number, z: number): Vec }
interface OnlineHook {
  joined: string | null;
  store: { avatars(now: number): { sid: number; name: string; x: number; y: number; self: boolean }[] };
  remote: { drawn: number; headOf(sid: number): { x: number; y: number; z: number } | null };
  visit: { key: string | null } | null;
  card: { isOpen: boolean; sid: number | null };
}
interface Ph3dHook {
  api: { walk(to: { x: number; y: number }): Promise<{ x: number; y: number }[] | null> };
  me: { pos: { x: number; y: number }; follow(path: { x: number; y: number }[], then: (() => void) | null, ring?: boolean): void };
  places: { square(): { inSquare: boolean; enter(): Promise<void> } | null; openSuite(): Promise<void> };
  rig: { toScreen(p: Vec): { x: number; y: number } };
  stage: { scene: { position: Vec } };
}
const joinedOf = (page: Page) => page.evaluate(() => (window as unknown as { __phOnline?: OnlineHook }).__phOnline?.joined ?? null);
const drawnOf = (page: Page) => page.evaluate(() => (window as unknown as { __phOnline: OnlineHook }).__phOnline.remote.drawn);

async function menuTile(page: Page, name: RegExp): Promise<void> {
  await page.getByRole('button', { name: 'Menu (M)' }).click();
  await page.getByRole('button', { name }).first().click();
}


async function newGame(browser: Browser, name: string, viewport: { width: number; height: number }): Promise<Page> {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  await page.addInitScript(() => localStorage.setItem('updateLettersOff', '1'));
  await page.goto(`${clientUrl}?e2e&notitle`);
  const fresh = page.getByRole('button', { name: 'New game' });
  await expect(fresh.or(page.getByLabel('Display name')).first()).toBeVisible({ timeout: 60_000 });
  if (await fresh.isVisible()) await fresh.click();
  await page.getByLabel('Display name').fill(name);
  await page.getByText('Next: your room').click();
  await page.getByText('Open my tavern').click();
  await page.waitForTimeout(3000);
  return page;
}

async function goOnline(page: Page, name: string): Promise<void> {
  await menuTile(page, /^Online: meet other players/);
  await page.getByLabel('Account name').fill(name);
  await page.getByLabel('Password').fill('correct horse battery');
  await page.getByText('I am 13 or older').click();
  await page.getByRole('button', { name: 'Create account' }).click();
  const field = page.locator('.public-name-input');
  await expect(field).toBeVisible({ timeout: 15_000 });
  await field.fill(`${name} Inn`);
  await page.getByRole('button', { name: 'Save name' }).click();
  await page.getByRole('button', { name: 'I agree' }).click();
  await expect(field).toBeHidden({ timeout: 10_000 });
  await page.keyboard.press('Escape');
}

async function enterSquare(p: Page): Promise<void> {
  await p.evaluate(async () => {
    const sq = (window as unknown as { __ph3d: Ph3dHook }).__ph3d.places.square();
    if (sq && !sq.inSquare) await sq.enter();
  });
}

async function toSquare(p: Page): Promise<void> {
  await enterSquare(p);
  await expect.poll(() => joinedOf(p), { timeout: 30_000 }).toBe('square');
}

const watchingOf = (page: Page) => page.evaluate(() => (window as unknown as { __phOnline?: { watching: string | null } }).__phOnline?.watching ?? null);
const othersOf = (page: Page) =>
  page.evaluate(() => (window as unknown as { __phOnline: OnlineHook }).__phOnline.store.avatars(performance.now()).filter((a) => !a.self).length);

/** Walks a few cells inward. */
async function stepAside(page: Page, dx: number): Promise<void> {
  await page.evaluate(async (dx) => {
    const h = (window as unknown as { __ph3d: Ph3dHook }).__ph3d;
    const path = await h.api.walk({ x: h.me.pos.x + dx, y: h.me.pos.y - 96 });
    if (path && path.length > 1) h.me.follow(path, null, true);
  }, dx);
}

/** A real tap on the other player's figure (its chest projected to the screen). */
async function tapOther(page: Page): Promise<void> {
  const at = await page.evaluate(() => {
    const o = (window as unknown as { __phOnline: OnlineHook }).__phOnline;
    const h = (window as unknown as { __ph3d: Ph3dHook }).__ph3d;
    const other = o.store.avatars(performance.now()).find((a) => !a.self);
    const head = other ? o.remote.headOf(other.sid) : null;
    if (!head) return null;
    const v = h.stage.scene.position.clone().set(head.x, head.y * 0.6, head.z);
    return h.rig.toScreen(v);
  });
  expect(at).not.toBeNull();
  await page.mouse.click(at!.x, at!.y);
}

test('watch the square: no account sees the others read-only, invisible, no names, no card; one name offer', async ({ browser }) => {
  test.setTimeout(300_000);
  const a = await newGame(browser, 'Annie', { width: 412, height: 915 });
  await goOnline(a, 'Annie');
  await toSquare(a);
  await stepAside(a, -64);
  // B never makes an account: solo, but on the square it WATCHES.
  const b = await newGame(browser, 'Bertus', { width: 360, height: 780 });
  const soloBefore = await b.evaluate(() => localStorage.length);
  await enterSquare(b);
  await expect.poll(() => watchingOf(b), { timeout: 90_000 }).toBe('square');
  await expect.poll(() => drawnOf(b), { timeout: 15_000 }).toBe(1);
  expect(await joinedOf(b)).toBeNull();
  // B sees Annie without a name; Annie never sees B.
  const names = await b.evaluate(() => (window as unknown as { __phOnline: OnlineHook }).__phOnline.store.avatars(performance.now()).map((x) => x.name));
  expect(names).toEqual(['']);
  await a.waitForTimeout(1500);
  expect(await othersOf(a)).toBe(0);
  // The one offer, in place.
  await expect(b.locator('.wo3d-offer')).toBeVisible({ timeout: 10_000 });
  await expect(b.locator('.wo3d-offer')).toContainText('Pick a name so others can see you');
  await b.waitForTimeout(2500);
  await b.screenshot({ path: join(SHOTS, 'watch-b-360x780.png') });
  await a.screenshot({ path: join(SHOTS, 'watch-a-412x915.png') });
  await b.locator('.wo3d-later').click();
  await expect(b.locator('.wo3d-offer')).toBeHidden();
  // B taps Annie: no card (cannot tap-act); B walks: Annie still sees nobody.
  await tapOther(b);
  await b.waitForTimeout(800);
  await expect(b.locator('.pc3d-card')).toHaveCount(0);
  await stepAside(b, 64);
  await a.waitForTimeout(1500);
  expect(await othersOf(a)).toBe(0);
  // The solo save is never touched by watching (no cloud session, no new keys but the offer flag).
  const keys = await b.evaluate(() => Object.keys(localStorage));
  expect(keys.some((k) => k.includes('cloud-session'))).toBe(false);
  expect(keys.length).toBeLessThanOrEqual(soloBefore + 2);
  // Leaving the square stops watching; the offer never comes back on this device.
  await b.evaluate(async () => (window as unknown as { __ph3d: Ph3dHook }).__ph3d.places.openSuite());
  await expect.poll(() => watchingOf(b), { timeout: 10_000 }).toBeNull();
  await enterSquare(b);
  await expect.poll(() => drawnOf(b), { timeout: 90_000 }).toBe(1);
  await b.waitForTimeout(1000);
  await expect(b.locator('.wo3d-offer')).toHaveCount(0);
  await a.context().close();
  await b.context().close();
});

interface ApiHook {
  getPlayer(): Promise<{ materials: Record<string, number>; gifts?: { claimed: number[]; out: unknown[] } }>;
}
const turnips = (page: Page) =>
  page.evaluate(async () => ((await (window as unknown as { __ph3d: { api: ApiHook } }).__ph3d.api.getPlayer()).materials.turnip ?? 0));
const giftsOf = (page: Page) => page.evaluate(async () => (await (window as unknown as { __ph3d: { api: ApiHook } }).__ph3d.api.getPlayer()).gifts ?? null);

test('gifts: A sends B one turnip from the card; B opens it into the bag exactly once; the switch', async ({ browser }) => {
  test.setTimeout(300_000);
  const a = await newGame(browser, 'Gilda', { width: 412, height: 915 });
  await goOnline(a, 'Gilda');
  const b = await newGame(browser, 'Hobb', { width: 360, height: 780 });
  await goOnline(b, 'Hobb');
  await toSquare(a);
  await toSquare(b);
  await expect.poll(() => drawnOf(a), { timeout: 15_000 }).toBe(1);
  await stepAside(a, -64);
  await stepAside(b, 64);
  await a.waitForTimeout(2500);
  const aBefore = await turnips(a);
  const bBefore = await turnips(b);
  expect(aBefore).toBeGreaterThan(0);

  // A: card -> Gift -> picker -> Turnip -> Send.
  await tapOther(a);
  await expect(a.locator('.pc3d-card')).toBeVisible({ timeout: 5000 });
  await a.locator('.pc3d-gift').click();
  await expect(a.locator('.gf3d-panel')).toBeVisible({ timeout: 10_000 });
  await expect(a.getByRole('button', { name: 'Turnip', exact: true })).toBeVisible();
  // Rare things are never offered.
  await expect(a.locator('.gf3d-pick[data-rank="rare"]')).toHaveCount(0);
  await a.screenshot({ path: join(SHOTS, 'gift-pick-a-412x915.png') });
  await a.getByRole('button', { name: 'Turnip', exact: true }).click();
  await expect(a.locator('.gf3d-line')).toHaveText('Turnip to Hobb Inn');
  await a.locator('.gf3d-send').click();
  await expect.poll(() => giftsOf(a).then((g) => g?.out.length ?? 0), { timeout: 10_000 }).toBe(0);
  expect(await turnips(a)).toBe(aBefore - 1);
  // A second gift today is refused before anything leaves the bag.
  await tapOther(a);
  await a.locator('.pc3d-gift').click();
  await a.waitForTimeout(1500);
  await expect(a.locator('.gf3d-panel')).toHaveCount(0);
  expect(await turnips(a)).toBe(aBefore - 1);

  // B: Menu > Gifts -> the box -> Open: one turnip into the bag.
  await menuTile(b, /^Gifts: open or refuse/);
  await expect(b.locator('.gf3d-panel')).toBeVisible({ timeout: 10_000 });
  await expect(b.locator('.gf3d-line')).toHaveText('From Gilda Inn: Turnip');
  await b.screenshot({ path: join(SHOTS, 'gift-box-b-360x780.png') });
  await b.locator('.gf3d-open').click();
  await expect.poll(() => turnips(b), { timeout: 10_000 }).toBe(bBefore + 1);
  await expect(b.locator('.gf3d-row')).toHaveCount(0, { timeout: 10_000 });
  await b.screenshot({ path: join(SHOTS, 'gift-opened-b-360x780.png') });
  // Exactly once: the save remembers the id, the server box is empty after the acknowledgement.
  const claimed = (await giftsOf(b))?.claimed ?? [];
  expect(claimed).toHaveLength(1);
  await b.waitForTimeout(1500);
  expect(await b.evaluate(() => (window as unknown as { __phOnline: { gifts: { box: unknown[] } } }).__phOnline.gifts.box.length)).toBe(0);
  expect(await turnips(b)).toBe(bBefore + 1);

  // The switch: B turns gifts off; it shows Off.
  await b.locator('.gf3d-toggle').click();
  await expect(b.locator('.gf3d-switch')).toContainText('Off', { timeout: 5000 });
  await b.screenshot({ path: join(SHOTS, 'gift-switch-off-b-360x780.png') });
});
