// OPEN DOORS + GIFT LINE (PLAN-NEXT-8DEC job 6): the production build (VITE_CLOUD_SAVE=1 + VITE_SERVER_URL) against the real server
// (PB_OPEN=1, PB_DOORS=1, PB_GIFTS=1). Two browser contexts (412x915 and 360x780). Shots: docs/art-sheets/open-doors/. Run:
// npx playwright test -c playwright.online.config.ts open-doors -g 'open doors'   and   ... open-doors -g 'gifts waiting'
// (one test per run: the server lets 3 accounts register per IP an hour, the file needs 4).
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { startServer, type TestServer } from './harness.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const VITE = join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
const SHOTS = join(ROOT, 'docs', 'art-sheets', 'open-doors');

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
  const vport = (await portFree(5366)) ? 5366 : await freePort();
  const origin = `http://localhost:${vport}`;
  srv = await startServer({ PB_WS: '1', PB_PRESENCE: '1', PB_OPEN: '1', PB_DOORS: '1', PB_GIFTS: '1', PB_INVITE: '', PB_ORIGINS: origin });
  outDir = mkdtempSync(join(tmpdir(), 'pb-doors-dist-'));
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

interface DoorsHook {
  joined: string | null;
  visit: { key: string | null } | null;
  doorRows(): { name: string; inside: number }[];
  todayExtras(): { doorsOpen?: number; playersAround?: number };
  openDoors(): boolean;
}
const doorsOf = (page: Page) => page.evaluate(() => (window as unknown as { __phOnline: DoorsHook }).__phOnline.doorRows());

test('open doors: a listed room shows on the Today board and the Grand Hotel list; a tap walks in; a name-only door never shows', async ({ browser }) => {
  test.setTimeout(300_000);
  const a = await newGame(browser, 'Annie', { width: 412, height: 915 });
  await goOnline(a, 'Annie');
  const b = await newGame(browser, 'Bertus', { width: 360, height: 780 });
  await goOnline(b, 'Bertus');
  // A opens the door name-only first: never on the list.
  await menuTile(a, /^Online: meet other players/);
  await a.getByRole('button', { name: 'Open, name only' }).click();
  await expect(a.locator('.online-visit-door-now')).toHaveText('(open, name only)', { timeout: 10_000 });
  await a.locator('.online-visit .panel-close').click();
  await toSquare(a);
  await toSquare(b);
  await b.waitForTimeout(6000);
  await b.evaluate(() => (window as unknown as { __phOnline: DoorsHook }).__phOnline.openDoors());
  await expect(b.locator('.hotel-list')).toBeVisible();
  await expect.poll(() => doorsOf(b), { timeout: 15_000 }).toEqual([]);
  await expect(b.locator('.hotel-list .hotel-line')).toContainText('No player has an open door right now.');
  await b.screenshot({ path: join(SHOTS, 'doors-empty-b-360x780.png') });
  // A side panel like the others: Escape closes it, and the Menu never lies under it.
  await b.keyboard.press('Escape');
  await expect(b.locator('.hotel-list')).toBeHidden();
  await b.evaluate(() => (window as unknown as { __phOnline: DoorsHook }).__phOnline.openDoors());
  await b.keyboard.press('m');
  await expect(b.locator('.gm3d')).toBeVisible();
  await expect(b.locator('.hotel-list')).toBeHidden();
  await b.keyboard.press('m');
  // A puts the door on the list and goes home (the host is inside).
  await menuTile(a, /^Online: meet other players/);
  await a.getByRole('button', { name: 'Open, on the list' }).click();
  await expect(a.locator('.online-visit-door-now')).toHaveText('(open, on the list)', { timeout: 10_000 });
  await a.screenshot({ path: join(SHOTS, 'doors-card-a-412x915.png') });
  await a.locator('.online-visit .panel-close').click();
  await a.evaluate(async () => (window as unknown as { __ph3d: Ph3dHook }).__ph3d.places.openSuite());
  await expect.poll(() => joinedOf(a), { timeout: 30_000 }).toBe('room:annie inn');
  // B: the list (asked again when the card opens) has Annie Inn with 1 inside; the Today board shows the line and a row.
  await b.evaluate(() => (window as unknown as { __phOnline: DoorsHook }).__phOnline.openDoors());
  await expect.poll(() => doorsOf(b), { timeout: 20_000 }).toEqual([{ name: 'Annie Inn', inside: 1 }]);
  const player = b.locator('.hotel-list [data-room="player"]');
  await expect(player).toHaveCount(1);
  await expect(player.locator('strong')).toHaveText("Annie Inn's room");
  await expect(player.locator('.hotel-badge')).toHaveText('1');
  await b.screenshot({ path: join(SHOTS, 'doors-list-b-360x780.png') });
  await b.locator('.hotel-list .panel-close').click();
  // Nothing private in what B holds: only the public name and the count.
  const raw = JSON.stringify(await doorsOf(b));
  expect(raw).not.toMatch(/"Annie"|username|tavern|"sid"/i);
  await b.evaluate(async () => (window as unknown as { __ph3d: { places: { square(): { openToday(): Promise<void> } | null } } }).__ph3d.places.square()?.openToday());
  await expect(b.locator('.st-doors')).toBeVisible({ timeout: 10_000 });
  await expect(b.locator('.st-door').first()).toHaveText('Visit Annie Inn (1 inside)');
  await b.screenshot({ path: join(SHOTS, 'doors-today-board-b-360x780.png') });
  // Tap the row: B walks into Annie's room (the same visit as typing the name).
  await b.locator('.st-door').first().click();
  await expect.poll(() => b.evaluate(() => (window as unknown as { __phOnline: DoorsHook }).__phOnline.visit?.key ?? null), { timeout: 30_000 }).toBe('annie inn');
  await expect.poll(() => joinedOf(b), { timeout: 30_000 }).toBe('room:annie inn');
  await b.waitForTimeout(2000);
  await b.screenshot({ path: join(SHOTS, 'doors-visited-b-360x780.png') });
  // A closes the door: off the list (B is put out by the sweep, as before).
  await menuTile(a, /^Online: meet other players/);
  await a.getByRole('button', { name: 'Closed' }).click();
  await expect(a.locator('.online-visit-door-now')).toHaveText('(closed now)', { timeout: 10_000 });
  await a.context().close();
  await b.context().close();
});

test('gifts waiting: the Gifts tile shows a red dot', async ({ browser }) => {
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
  await tapOther(a);
  await expect(a.locator('.pc3d-card')).toBeVisible({ timeout: 5000 });
  await a.locator('.pc3d-gift').click();
  await a.getByRole('button', { name: 'Turnip', exact: true }).click();
  await a.locator('.gf3d-send').click();
  // B: the box is looked at every minute (GIFT_POLL_MS); waiting() answers what the last look saw.
  const waiting = () => b.evaluate(() => (window as unknown as { __phOnline: { gifts: { waiting(): Promise<number | null> } } }).__phOnline.gifts.waiting());
  await expect.poll(waiting, { timeout: 90_000, intervals: [2000] }).toBe(1);
  // The tile's dot is set (a NEW player under the guide focus, #ui.g2-focus, shows no red dots until the first guest is served).
  await expect(b.locator('.gm3d-tile[aria-label^="Gifts"] > .new-dot')).not.toHaveAttribute('hidden', /.*/, { timeout: 5000 });
  await expect(b.locator('.gm3d-tile[aria-label^="Gifts"] .gm3d-label')).toHaveText('Gifts (1)');
  await b.getByRole('button', { name: 'Menu (M)' }).click();
  await b.screenshot({ path: join(SHOTS, 'gift-dot-b-360x780.png') });
});
