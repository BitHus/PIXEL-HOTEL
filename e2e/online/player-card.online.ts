// F8 PLAYER CARD (docs/PLAN-NEXT-8DEC.md job 4): the production build (VITE_CLOUD_SAVE=1 + VITE_SERVER_URL, like tools/deploy.sh)
// against the real server (PB_OPEN=1). Two browser contexts (412x915 and 360x780) make a new game, go online through the UI, stand
// on the castle square; each TAPS the other's figure (a real mouse tap at the figure's screen point) and the corner card shows the
// doll, the public name, the renown title, worn pieces and achievements; Wave, Mute, Report (reasons) work; Visit room is 'Door
// closed' until A opens the door, then B visits A's room from the card. Shots: docs/art-sheets/player-card/. Run:
// npx playwright test -c playwright.online.config.ts player-card
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { startServer, type TestServer } from './harness.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const VITE = join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
const SHOTS = join(ROOT, 'docs', 'art-sheets', 'player-card');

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
  const vport = (await portFree(5355)) ? 5355 : await freePort();
  const origin = `http://localhost:${vport}`;
  srv = await startServer({ PB_WS: '1', PB_PRESENCE: '1', PB_OPEN: '1', PB_INVITE: '', PB_ORIGINS: origin });
  outDir = mkdtempSync(join(tmpdir(), 'pb-card-dist-'));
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

async function newPlayer(browser: Browser, name: string, viewport: { width: number; height: number }): Promise<Page> {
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
  return page;
}

async function toSquare(p: Page): Promise<void> {
  await p.evaluate(async () => {
    const sq = (window as unknown as { __ph3d: Ph3dHook }).__ph3d.places.square();
    if (sq && !sq.inSquare) await sq.enter();
  });
  await expect.poll(() => joinedOf(p), { timeout: 30_000 }).toBe('square');
}

/** Walks a few cells inward (both arrive on the same spot). */
async function stepAside(page: Page, dx: number): Promise<void> {
  await page.evaluate(async (dx) => {
    const h = (window as unknown as { __ph3d: Ph3dHook }).__ph3d;
    const path = await h.api.walk({ x: h.me.pos.x + dx, y: h.me.pos.y - 96 });
    if (path && path.length > 1) h.me.follow(path, null, true);
  }, dx);
}

/** A real tap on the other player's figure: its chest projected to the screen, clicked with the mouse. */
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

const card = (page: Page) => page.locator('.pc3d-card');

test('player card: tap the other player on the square; doll, name, rank, worn, achievements; Wave, Mute, Report, Visit', async ({ browser }) => {
  test.setTimeout(300_000);
  const a = await newPlayer(browser, 'Annie', { width: 412, height: 915 });
  const b = await newPlayer(browser, 'Bertus', { width: 360, height: 780 });
  await toSquare(a);
  await toSquare(b);
  await expect.poll(() => drawnOf(a), { timeout: 15_000 }).toBe(1);
  await expect.poll(() => drawnOf(b), { timeout: 15_000 }).toBe(1);
  await stepAside(a, -64);
  await stepAside(b, 64);
  await a.waitForTimeout(2500);

  // A taps B: the card with B's public name (never the username), renown title, worn pieces; the profile fills in.
  await tapOther(a);
  await expect(card(a)).toBeVisible({ timeout: 5000 });
  await expect(a.locator('.pc3d-name')).toHaveText('Bertus Inn');
  await expect(a.locator('.pc3d-title')).toHaveText(/^Renown: New tavern/, { timeout: 8000 });
  await expect(a.locator('.pc3d-piece').first()).toBeVisible();
  await expect(a.locator('.pc3d-visit')).toHaveText('Door closed');
  // The username and display name are both 'Bertus': nothing but the public name 'Bertus Inn' may name him.
  await expect(a.locator('.pc3d-feats')).toContainText('Book', { timeout: 8000 });
  expect((await card(a).innerText()).replaceAll('Bertus Inn', '')).not.toContain('Bertus');
  await a.waitForTimeout(1200);
  await a.screenshot({ path: join(SHOTS, 'card-a-412x915.png') });

  // B taps A at 360x780.
  await tapOther(b);
  await expect(card(b)).toBeVisible({ timeout: 5000 });
  await expect(b.locator('.pc3d-name')).toHaveText('Annie Inn');
  await expect(b.locator('.pc3d-title')).toHaveText(/^Renown: /, { timeout: 8000 });
  await b.waitForTimeout(1200);
  await b.screenshot({ path: join(SHOTS, 'card-b-360x780.png') });

  // Wave (the own avatar waves, sent to the space), Mute -> Unmute (server mute_state), Report shows the reasons.
  await a.locator('.pc3d-wave').click();
  await a.locator('.pc3d-mute').click();
  await expect(a.locator('.pc3d-mute')).toHaveText('Unmute', { timeout: 5000 });
  await a.locator('.pc3d-mute').click();
  await expect(a.locator('.pc3d-mute')).toHaveText('Mute', { timeout: 5000 });
  await a.locator('.pc3d-report').click();
  await expect(a.locator('.pc3d-kinds')).toContainText('Why?');
  await a.screenshot({ path: join(SHOTS, 'card-a-report-412x915.png') });
  await a.locator('.pc3d-kinds').getByRole('button', { name: 'Spam' }).click();
  await expect(a.locator('.pc3d-report')).toHaveText('Reported', { timeout: 5000 });
  await a.locator('.pc3d-close').click();
  await expect(card(a)).toBeHidden();

  // A opens the door of the own room (Online card), comes back to the square; B's card then offers Visit room and it works.
  await b.locator('.pc3d-close').click();
  await a.evaluate(() => (window as unknown as { __ph3d: Ph3dHook }).__ph3d.places.openSuite());
  await menuTile(a, /^Online: meet other players/);
  await a.locator('.online-visit [data-door="open"]').click();
  await expect(a.locator('.online-visit-door-now')).toHaveText('(open now)', { timeout: 10_000 });
  await a.locator('.online-visit-x').click();
  await toSquare(a);
  await expect.poll(() => drawnOf(b), { timeout: 15_000 }).toBe(1);
  await stepAside(a, -64);
  await b.waitForTimeout(2500);
  await tapOther(b);
  await expect(b.locator('.pc3d-visit')).toHaveText('Visit room', { timeout: 8000 });
  await b.screenshot({ path: join(SHOTS, 'card-b-visit-open-360x780.png') });
  await b.locator('.pc3d-visit').click();
  await expect.poll(() => joinedOf(b), { timeout: 30_000 }).toBe('room:annie inn');
  await expect(card(b)).toBeHidden();
});
