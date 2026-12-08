// CHAT PROOF (ui, 8 Dec; before PB_CHAT is switched on live) + ONLINE POLISH shots. The PRODUCTION build (VITE_CLOUD_SAVE=1 +
// VITE_SERVER_URL, like tools/deploy.sh) against the real server with PB_CHAT=1 (plus PB_OPEN, PB_WATCH, PB_GIFTS for the polish
// shots). Two browser contexts: A 412x915 (mouse), B 360x780 (touch phone). Proves: the chat bar shows in a live space, a typed line
// reaches the other as a bubble AND a log line, the word / link filter refuses (local and on the server; the other never sees it),
// slow mode, mute (a muted player's lines never arrive), report (it shows in `adminCli reports` with the line), the bar is compact on
// the phone and covers no control. Then the polished cards: player card, gift picker / confirm / box, watch offer + account hint.
// Shots: docs/art-sheets/online-polish/. Run: npx playwright test -c playwright.online.config.ts chat-proof
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { startServer, type TestServer } from './harness.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const VITE = join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
const SHOTS = join(ROOT, 'docs', 'art-sheets', 'online-polish');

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
  const vport = (await portFree(5340)) ? 5340 : await freePort();
  const origin = `http://localhost:${vport}`;
  srv = await startServer({ PB_WS: '1', PB_PRESENCE: '1', PB_OPEN: '1', PB_CHAT: '1', PB_WATCH: '1', PB_GIFTS: '1', PB_INVITE: '', PB_ORIGINS: origin });
  outDir = mkdtempSync(join(tmpdir(), 'pb-chat-dist-'));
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
  await settle(srv?.stop() ?? Promise.resolve(), 10_000);
  try {
    if (outDir) rmSync(outDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  } catch {
    // the preview may still hold a file
  }
});

interface Vec { x: number; y: number; z: number; clone(): Vec; set(x: number, y: number, z: number): Vec }
interface OnlineHook {
  joined: string | null;
  watching: string | null;
  chatOn: boolean;
  socket: { chat(text: string): void };
  store: { avatars(now: number): { sid: number; name: string; self: boolean }[] };
  remote: { drawn: number; headOf(sid: number): { x: number; y: number; z: number } | null };
}
interface Ph3dHook {
  api: { walk(to: { x: number; y: number }): Promise<{ x: number; y: number }[] | null> };
  me: { pos: { x: number; y: number }; follow(path: { x: number; y: number }[], then: (() => void) | null, ring?: boolean): void };
  places: { square(): { inSquare: boolean; enter(): Promise<void> } | null };
  rig: { toScreen(p: Vec): { x: number; y: number } };
  stage: { scene: { position: Vec } };
  chatBus: { lines: readonly { kind: string; who?: string; text: string }[] };
}
/** Runs fn on the page's online hook (window.__phOnline). */
const on = <T>(page: Page, fn: (o: OnlineHook) => T) =>
  page.evaluate((src) => new Function('o', `return (${src})(o)`)((window as unknown as { __phOnline: unknown }).__phOnline), fn.toString()) as Promise<T>;
const joinedOf = (page: Page) => page.evaluate(() => (window as unknown as { __phOnline?: OnlineHook }).__phOnline?.joined ?? null);
const drawnOf = (page: Page) => page.evaluate(() => (window as unknown as { __phOnline: OnlineHook }).__phOnline.remote.drawn);
const logOf = (page: Page) => page.evaluate(() => (window as unknown as { __ph3d: Ph3dHook }).__ph3d.chatBus.lines.map((l) => `${l.kind}|${l.who ?? ''}|${l.text}`));

async function menuTile(page: Page, name: RegExp): Promise<void> {
  await page.getByRole('button', { name: 'Menu (M)' }).click();
  await page.getByRole('button', { name }).first().click();
}

async function newGame(browser: Browser, name: string, viewport: { width: number; height: number }, touch = false): Promise<Page> {
  const ctx = await browser.newContext({ viewport, hasTouch: touch });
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

async function toSquare(p: Page): Promise<void> {
  await p.evaluate(async () => {
    const sq = (window as unknown as { __ph3d: Ph3dHook }).__ph3d.places.square();
    if (sq && !sq.inSquare) await sq.enter();
  });
  await expect.poll(() => joinedOf(p), { timeout: 30_000 }).toBe('square');
}

async function stepAside(page: Page, dx: number): Promise<void> {
  await page.evaluate(async (dx) => {
    const h = (window as unknown as { __ph3d: Ph3dHook }).__ph3d;
    const path = await h.api.walk({ x: h.me.pos.x + dx, y: h.me.pos.y - 96 });
    if (path && path.length > 1) h.me.follow(path, null, true);
  }, dx);
}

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

/** Types a line in the chat drawer (opens it by the handle; answers the house rules once if asked). */
async function say(page: Page, text: string): Promise<void> {
  const input = page.getByLabel('Chat line');
  if (!(await input.isVisible())) await page.locator('.ch3d-handle').click();
  await expect(input).toBeVisible({ timeout: 5000 });
  await input.fill(text);
  await input.press('Enter');
  const agree = page.getByRole('button', { name: 'I agree' });
  if (await agree.isVisible({ timeout: 800 }).catch(() => false)) await agree.click();
}

type Box = { x: number; y: number; width: number; height: number } | null;
const overlap = (a: Box, b: Box): boolean =>
  !!a && !!b && a.width > 0 && b.width > 0 && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
async function rect(page: Page, sel: string): Promise<Box> {
  const l = page.locator(sel).first();
  if ((await l.count()) === 0 || !(await l.isVisible())) return null;
  return l.boundingBox();
}

test('chat proof: send, bubbles, log, filter, slow mode, mute, report (admin), compact bar; then the polished cards', async ({ browser }) => {
  test.setTimeout(420_000);
  const a = await newGame(browser, 'Annie', { width: 412, height: 915 });
  const b = await newGame(browser, 'Bertus', { width: 360, height: 780 }, true);
  // Before any account: the chat bar is not there (solo play has no chat).
  await expect(b.locator('.ch3d-handle')).toBeHidden();
  await goOnline(a, 'Annie');
  await goOnline(b, 'Bertus');
  await toSquare(a);
  await toSquare(b);
  await expect.poll(() => drawnOf(a), { timeout: 15_000 }).toBe(1);
  await expect.poll(() => drawnOf(b), { timeout: 15_000 }).toBe(1);

  // 1. The bar shows in the live space while the server has PB_CHAT (the bug: it was decided once at start and stayed hidden).
  await expect.poll(() => on(a, (o) => o.chatOn), { timeout: 10_000 }).toBe(true);
  await expect(a.locator('.ch3d-handle')).toBeVisible({ timeout: 5000 });
  await expect(b.locator('.ch3d-handle')).toBeVisible({ timeout: 5000 });
  await stepAside(a, -64);
  await stepAside(b, 64);
  await a.waitForTimeout(2500);

  // 2. Compact bar on the phone: the closed handle covers no HUD control (chip, top bar, hotbar, compass, menu).
  const handleB = await rect(b, '.ch3d-handle');
  expect(handleB).not.toBeNull();
  expect(handleB!.height).toBeLessThanOrEqual(48);
  for (const sel of ['.hud3d-info', '.hud3d-top', '.inv3d-hotrow', '.rot3d', '.g2.ui-panel']) {
    expect(overlap(handleB, await rect(b, sel)), `handle over ${sel}`).toBe(false);
  }
  await b.screenshot({ path: join(SHOTS, 'chat-bar-closed-b-360x780.png') });

  // 3. A says hello: B gets a bubble over A's head and a log line with A's PUBLIC name.
  await say(a, 'hello from the fountain');
  await expect(b.locator('.online-chat-bubble')).toHaveText('hello from the fountain', { timeout: 8000 });
  await b.screenshot({ path: join(SHOTS, 'chat-bubble-b-360x780.png') });
  await expect.poll(async () => (await logOf(b)).some((l) => l === 'say|Annie Inn|hello from the fountain'), { timeout: 5000 }).toBe(true);
  // B answers through the touch UI (tap the handle, type, Enter).
  await b.locator('.ch3d-handle').tap();
  await expect(b.getByLabel('Chat line')).toBeVisible({ timeout: 5000 });
  await say(b, 'hi Annie, nice hat');
  await expect.poll(async () => (await logOf(a)).some((l) => l === 'say|Bertus Inn|hi Annie, nice hat'), { timeout: 8000 }).toBe(true);
  await b.screenshot({ path: join(SHOTS, 'chat-open-b-360x780.png') });
  // The open sheet still leaves the hotbar and the compass free.
  const sheetB = await rect(b, '.ch3d-body');
  for (const sel of ['.inv3d-hotrow', '.rot3d']) expect(overlap(sheetB, await rect(b, sel)), `sheet over ${sel}`).toBe(false);
  await b.keyboard.press('Escape');

  // 4. Word / link filter: the client refuses a link before it leaves (hint in the drawer); a line sent past the client straight to
  //    the server is refused there (A gets 'That line cannot be sent.'); B never sees either.
  await say(a, 'come see www.example.com');
  await expect(a.locator('.ch3d-hint')).toBeVisible({ timeout: 3000 });
  await a.screenshot({ path: join(SHOTS, 'chat-filter-local-a-412x915.png') });
  await a.getByLabel('Chat line').fill('');
  await a.waitForTimeout(1700);
  await on(a, (o) => o.socket.chat('my site is evil dot com'));
  await expect.poll(async () => (await logOf(a)).some((l) => l === 'system||That line cannot be sent.'), { timeout: 5000 }).toBe(true);
  await b.waitForTimeout(1000);
  expect((await logOf(b)).some((l) => l.includes('example') || l.includes('evil'))).toBe(false);

  // 5. Slow mode: two lines inside 1.5 s -> the second is refused ('Slow down a little.'), B gets only the first.
  await a.waitForTimeout(1700);
  await on(a, (o) => {
    o.socket.chat('quick one');
    o.socket.chat('quick two');
  });
  await expect.poll(async () => (await logOf(a)).some((l) => l === 'system||Slow down a little.'), { timeout: 5000 }).toBe(true);
  await expect.poll(async () => (await logOf(b)).some((l) => l.endsWith('|quick one')), { timeout: 5000 }).toBe(true);
  await b.waitForTimeout(800);
  expect((await logOf(b)).some((l) => l.endsWith('|quick two'))).toBe(false);

  // 6. Mute: B mutes A from the player card; A's next line never reaches B (no bubble, no log line).
  await tapOther(b);
  await expect(b.locator('.pc3d-card')).toBeVisible({ timeout: 5000 });
  await expect(b.locator('.pc3d-title')).toHaveText(/^Renown: /, { timeout: 8000 });
  await b.waitForTimeout(1000);
  await b.screenshot({ path: join(SHOTS, 'card-b-360x780.png') });
  // The card stays clear of the player chip (no overlap with the level badge).
  expect(overlap(await rect(b, '.pc3d-card'), await rect(b, '.hud3d-info'))).toBe(false);
  expect(overlap(await rect(b, '.pc3d-card'), await rect(b, '.hud3d-lv'))).toBe(false);
  await b.locator('.pc3d-mute').click();
  await expect(b.locator('.pc3d-mute')).toHaveText('Unmute', { timeout: 5000 });
  await a.waitForTimeout(1700);
  await say(a, 'can you hear me now');
  await a.waitForTimeout(2000);
  expect((await logOf(b)).some((l) => l.endsWith('|can you hear me now'))).toBe(false);
  await expect(b.locator('.online-chat-bubble')).toHaveCount(0);

  // 7. Report: B reports A as rude; the card says Reported, B gets the thank-you, and the report is in `adminCli reports` with A's line.
  await b.locator('.pc3d-report').click();
  await expect(b.locator('.pc3d-kinds')).toContainText('Why?');
  await b.screenshot({ path: join(SHOTS, 'card-report-b-360x780.png') });
  await b.locator('.pc3d-kinds').getByRole('button', { name: 'Rude' }).click();
  await expect(b.locator('.pc3d-report')).toHaveText('Reported', { timeout: 5000 });
  const rep = srv.admin('reports');
  expect(rep.code).toBe(0);
  expect(rep.out).toContain('chat:rude');
  expect(rep.out).toContain('hello from the fountain');
  expect(rep.out).toContain('1 NEW reports');
  console.log(`ADMIN REPORTS:\n${rep.out}`);
  // Unmute again: A's lines come back.
  await b.locator('.pc3d-mute').click();
  await expect(b.locator('.pc3d-mute')).toHaveText('Mute', { timeout: 5000 });
  await b.locator('.pc3d-close').click();
  await a.waitForTimeout(1700);
  await say(a, 'back again');
  await expect.poll(async () => (await logOf(b)).some((l) => l.endsWith('|back again')), { timeout: 8000 }).toBe(true);

  // 8. The player card on A (412) and the gift picker / confirm with real icons + rank frames; B's gift box.
  await a.keyboard.press('Escape');
  await tapOther(a);
  await expect(a.locator('.pc3d-card')).toBeVisible({ timeout: 5000 });
  await expect(a.locator('.pc3d-feats')).toContainText('Book', { timeout: 8000 });
  await a.waitForTimeout(1000);
  await a.screenshot({ path: join(SHOTS, 'card-a-412x915.png') });
  await a.locator('.pc3d-gift').click();
  await expect(a.locator('.gf3d-panel')).toBeVisible({ timeout: 10_000 });
  await expect(a.locator('.gf3d-pick .slot-icon').first()).toBeVisible();
  await a.screenshot({ path: join(SHOTS, 'gift-pick-a-412x915.png') });
  await a.getByRole('button', { name: 'Turnip', exact: true }).click();
  await expect(a.locator('.gf3d-line')).toHaveText('Turnip to Bertus Inn');
  await a.screenshot({ path: join(SHOTS, 'gift-confirm-a-412x915.png') });
  await a.locator('.gf3d-send').click();
  await expect(a.locator('.gf3d-panel')).toHaveCount(0, { timeout: 10_000 });
  await menuTile(b, /^Gifts: open or refuse/);
  await expect(b.locator('.gf3d-panel')).toBeVisible({ timeout: 10_000 });
  await expect(b.locator('.gf3d-line')).toHaveText('From Annie Inn: Turnip');
  await b.screenshot({ path: join(SHOTS, 'gift-box-b-360x780.png') });
  // Every button in the online cards is at least 44 px high.
  for (const h of await b.locator('.gf3d-panel .btn').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))) expect(h).toBeGreaterThanOrEqual(44);
  await b.locator('.gf3d-open').click();
  await expect(b.locator('.gf3d-row')).toHaveCount(0, { timeout: 10_000 });
});

test('watch offer below the guide line; the account hint when picking a name (360x780)', async ({ browser }) => {
  test.setTimeout(300_000);
  const a = await newGame(browser, 'Corra', { width: 412, height: 915 });
  await goOnline(a, 'Corra');
  await toSquare(a);
  const c = await newGame(browser, 'Dirk', { width: 360, height: 780 }, true);
  await c.evaluate(async () => {
    const sq = (window as unknown as { __ph3d: Ph3dHook }).__ph3d.places.square();
    if (sq && !sq.inSquare) await sq.enter();
  });
  await expect.poll(() => on(c, (o) => o.watching), { timeout: 30_000 }).toBe('square');
  await expect(c.locator('.wo3d-offer')).toBeVisible({ timeout: 15_000 });
  await c.waitForTimeout(800);
  await c.screenshot({ path: join(SHOTS, 'watch-offer-c-360x780.png') });
  // The offer covers neither the player chip nor the guide card.
  for (const sel of ['.hud3d-info', '.hud3d-lv', '.g2.ui-panel', '.hud3d-top']) expect(overlap(await rect(c, '.wo3d-offer'), await rect(c, sel)), `offer over ${sel}`).toBe(false);
  // No chat bar for a watcher.
  await expect(c.locator('.ch3d-handle')).toBeHidden();
  await c.locator('.wo3d-pick').click();
  await expect(c.getByLabel('Account name')).toBeVisible({ timeout: 10_000 });
  await c.waitForTimeout(600);
  await c.screenshot({ path: join(SHOTS, 'account-hint-c-360x780.png') });
});
