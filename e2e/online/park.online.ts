// L2e S2 TOWN PARK ONLINE: the production build (VITE_CLOUD_SAVE=1 + VITE_SERVER_URL) against the real server (PB_OPEN, PB_PARK,
// PB_CHAT, PB_WATCH). Two accounts (412x915, 360x780) meet in the park, sit on a bench by a real tap (the other sees it, its townsfolk
// keep off that seat, a tap on the same bench takes the other seat), chat, the player card with mute and report; a third context without
// an account WATCHES the park (no names); PB_PARK switched off on the server = out of the park quietly, the square still works.
// Shots: docs/art-sheets/park-online/. Run: npx playwright test -c playwright.online.config.ts park
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { startServer, type TestServer } from './harness.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const VITE = join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
const SHOTS = join(ROOT, 'docs', 'art-sheets', 'park-online');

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
  const vport = (await portFree(5370)) ? 5370 : await freePort();
  const origin = `http://localhost:${vport}`;
  srv = await startServer({ PB_WS: '1', PB_PRESENCE: '1', PB_OPEN: '1', PB_PARK: '1', PB_CHAT: '1', PB_WATCH: '1', PB_INVITE: '', PB_ORIGINS: origin });
  outDir = mkdtempSync(join(tmpdir(), 'pb-park-dist-'));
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
interface Avatar { sid: number; name: string; x: number; y: number; self: boolean; seated: boolean; seat: { uid: number; index: number } | null }
interface OnlineHook {
  joined: string | null;
  watching: string | null;
  store: { avatars(now: number): Avatar[] };
  remote: { drawn: number; headOf(sid: number): { x: number; y: number; z: number } | null };
}
interface Ph3dHook {
  api: { walk(to: { x: number; y: number }): Promise<{ x: number; y: number }[] | null> };
  me: { pos: { x: number; y: number }; c: { seated: boolean }; follow(path: { x: number; y: number }[], then: (() => void) | null, ring?: boolean): void };
  places: { enterPark(): Promise<void>; square(): { inSquare: boolean; enter(): Promise<void> } | null };
  lake: { parkSeatOwners(): readonly number[] | null };
  rig: { toScreen(p: Vec): { x: number; y: number } };
  stage: { scene: { position: Vec } };
  chatBus: { lines: { kind: string; who?: string; text: string }[] };
}
const joinedOf = (page: Page) => page.evaluate(() => (window as unknown as { __phOnline?: OnlineHook }).__phOnline?.joined ?? null);
const watchingOf = (page: Page) => page.evaluate(() => (window as unknown as { __phOnline?: OnlineHook }).__phOnline?.watching ?? null);
const drawnOf = (page: Page) => page.evaluate(() => (window as unknown as { __phOnline: OnlineHook }).__phOnline.remote.drawn);
const othersOf = (page: Page) => page.evaluate(() => (window as unknown as { __phOnline: OnlineHook }).__phOnline.store.avatars(performance.now()).filter((a) => !a.self));
const ownersOf = (page: Page) => page.evaluate(() => (window as unknown as { __ph3d: Ph3dHook }).__ph3d.lake.parkSeatOwners());
const seatedOf = (page: Page) => page.evaluate(() => (window as unknown as { __ph3d: Ph3dHook }).__ph3d.me.c.seated);
const logOf = (page: Page) => page.evaluate(() => (window as unknown as { __ph3d: Ph3dHook }).__ph3d.chatBus.lines.map((l) => `${l.kind}|${l.who ?? ''}|${l.text}`));

async function menuTile(page: Page, name: RegExp): Promise<void> {
  await page.getByRole('button', { name: 'Menu (M)' }).click();
  await page.getByRole('button', { name }).first().click();
}

async function newGame(browser: Browser, name: string, viewport: { width: number; height: number }): Promise<Page> {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  await page.addInitScript(() => localStorage.setItem('updateLettersOff', '1'));
  await page.goto(`${clientUrl}?e2e&notitle&stage=0`);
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

async function enterPark(p: Page): Promise<void> {
  await p.evaluate(async () => (window as unknown as { __ph3d: Ph3dHook }).__ph3d.places.enterPark());
}

async function toSquare(p: Page): Promise<void> {
  await p.evaluate(async () => {
    const sq = (window as unknown as { __ph3d: Ph3dHook }).__ph3d.places.square();
    if (sq && !sq.inSquare) await sq.enter();
  });
}

/** A world point (units) on this page's screen (CSS px). */
async function screenOf(page: Page, x: number, y: number, z: number): Promise<{ x: number; y: number }> {
  return page.evaluate(([x, y, z]) => {
    const h = (window as unknown as { __ph3d: Ph3dHook }).__ph3d;
    return h.rig.toScreen(h.stage.scene.position.clone().set(x!, y!, z!));
  }, [x, y, z]);
}

/** A real tap on the other player's figure (its chest projected to the screen). */
async function tapOther(page: Page): Promise<void> {
  const at = await page.evaluate(() => {
    const o = (window as unknown as { __phOnline: OnlineHook }).__phOnline;
    const h = (window as unknown as { __ph3d: Ph3dHook }).__ph3d;
    const other = o.store.avatars(performance.now()).find((a) => !a.self);
    const head = other ? o.remote.headOf(other.sid) : null;
    if (!head) return null;
    return h.rig.toScreen(h.stage.scene.position.clone().set(head.x, head.y * 0.6, head.z));
  });
  expect(at).not.toBeNull();
  await page.mouse.click(at!.x, at!.y);
}

async function say(page: Page, text: string): Promise<void> {
  const input = page.getByLabel('Chat line');
  if (!(await input.isVisible())) await page.locator('.ch3d-handle').click();
  await expect(input).toBeVisible({ timeout: 5000 });
  await input.fill(text);
  await input.press('Enter');
  const agree = page.getByRole('button', { name: 'I agree' });
  if (await agree.isVisible({ timeout: 800 }).catch(() => false)) await agree.click();
}

/** The five park benches' tap box middles (shared parkBenches for the 18 x 12 cell lakeside: x, 0.5, z). */
const BENCHES = [
  { x: 5.0, z: 12.47, yaw: Math.PI },
  { x: 14.5, z: 12.47, yaw: Math.PI },
  { x: 9.5, z: -0.55, yaw: 0 },
  { x: 14.0, z: -0.55, yaw: 0 },
  { x: -0.6, z: 4.6, yaw: Math.PI / 2 },
];
const REMOTE = -3;
const ME = -2;

/** A real tap on a bench this page shows on screen (away from the top HUD and the bottom bar), both seats free here if `free`. */
async function tapBench(page: Page, only: number | null, free: boolean, side: 0 | 1 | null = null): Promise<number> {
  const vp = page.viewportSize()!;
  const owners = (await ownersOf(page)) ?? [];
  for (let i = 0; i < BENCHES.length; i++) {
    if (only !== null && i !== only) continue;
    if (free && (owners[i * 2] !== -1 || owners[i * 2 + 1] !== -1)) continue;
    // side = tap the end of that seat (0 left, 1 right in bench space), away from a sitter on the other seat.
    const b = BENCHES[i]!;
    const dx = side === null ? 0 : side === 0 ? -0.6 : 0.6;
    const at = await screenOf(page, b.x + dx * Math.cos(b.yaw), 0.5, b.z - dx * Math.sin(b.yaw));
    if (at.x < 30 || at.x > vp.width - 30 || at.y < 180 || at.y > vp.height - 140) continue;
    await page.mouse.click(at.x, at.y);
    return i;
  }
  return -1;
}

test('town park online: meet, bench seats, chat, card, watch, switch off', async ({ browser }) => {
  test.setTimeout(420_000);
  const a = await newGame(browser, 'Annie', { width: 412, height: 915 });
  await goOnline(a, 'Annie');
  const b = await newGame(browser, 'Bertus', { width: 360, height: 780 });
  await goOnline(b, 'Bertus');

  // 1. Both walk into the park: the client joins 'park' only because /api/health lists PB_PARK.
  await enterPark(a);
  await enterPark(b);
  await expect.poll(() => joinedOf(a), { timeout: 30_000 }).toBe('park');
  await expect.poll(() => joinedOf(b), { timeout: 30_000 }).toBe('park');
  await expect.poll(() => drawnOf(a), { timeout: 15_000 }).toBe(1);
  await expect.poll(() => drawnOf(b), { timeout: 15_000 }).toBe(1);
  expect((await othersOf(a))[0]!.name).toBe('Bertus Inn');
  await a.waitForTimeout(1500);
  await a.screenshot({ path: join(SHOTS, 'park-meet-a-412x915.png') });

  // 2. A real tap on a bench Annie sees (both seats free there): she walks over and sits; Bertus sees her seated on a FIXED seat
  // (uid 0) and his townsfolk keep off that seat (REMOTE).
  const bench = await tapBench(a, null, true);
  expect(bench, 'a free bench on screen').toBeGreaterThanOrEqual(0);
  await expect.poll(() => seatedOf(a), { timeout: 20_000 }).toBe(true);
  const aSeat = (await ownersOf(a))!.indexOf(ME);
  expect(Math.floor(aSeat / 2)).toBe(bench);
  await expect.poll(async () => (await othersOf(b))[0]?.seat ?? null, { timeout: 15_000 }).toEqual({ uid: 0, index: aSeat });
  await expect.poll(async () => (await ownersOf(b))?.[aSeat], { timeout: 5000 }).toBe(REMOTE);
  await a.waitForTimeout(1500);
  await a.screenshot({ path: join(SHOTS, 'park-bench-a-412x915.png') });

  // 3. Bertus walks over and taps the same bench: never Annie's seat. The other seat if it is free for him, else 'This bench is full'.
  await b.evaluate(async () => {
    const o = (window as unknown as { __phOnline: OnlineHook }).__phOnline;
    const h = (window as unknown as { __ph3d: Ph3dHook }).__ph3d;
    const other = o.store.avatars(performance.now()).find((x) => !x.self)!;
    const path = await h.api.walk({ x: other.x + 48, y: other.y });
    if (path && path.length > 1) h.me.follow(path, null, true);
  });
  await b.waitForTimeout(5000);
  const otherSeat = aSeat ^ 1;
  const freeForB = (await ownersOf(b))![otherSeat] === -1;
  expect(await tapBench(b, bench, false, (otherSeat % 2) as 0 | 1), 'the bench on Bertus screen').toBe(bench);
  if (freeForB) {
    await expect.poll(() => seatedOf(b), { timeout: 20_000 }).toBe(true);
    expect((await ownersOf(b))![aSeat]).toBe(REMOTE);
    expect((await ownersOf(b))![otherSeat]).toBe(ME);
    await expect.poll(async () => (await othersOf(a))[0]?.seat ?? null, { timeout: 15_000 }).toEqual({ uid: 0, index: otherSeat });
    await expect.poll(async () => (await ownersOf(a))?.[otherSeat], { timeout: 5000 }).toBe(REMOTE);
    await a.waitForTimeout(1500);
    await a.screenshot({ path: join(SHOTS, 'park-bench-both-a-412x915.png') });
  } else {
    await b.waitForTimeout(2000);
    expect(await seatedOf(b)).toBe(false);
    console.log('the other seat was taken by a townsfolk on B: bench full');
  }
  await b.screenshot({ path: join(SHOTS, 'park-bench-b-360x780.png') });

  // 4. Chat as in the square: a line reaches the other as a log line by public name.
  await expect(a.locator('.ch3d-handle')).toBeVisible({ timeout: 10_000 });
  await say(a, 'nice ducks today');
  await expect.poll(async () => (await logOf(b)).some((l) => l === 'say|Annie Inn|nice ducks today'), { timeout: 8000 }).toBe(true);
  await b.screenshot({ path: join(SHOTS, 'park-chat-b-360x780.png') });
  await b.keyboard.press('Escape');

  // 5. Bertus gets up and steps away (the server walks him off the seat through its stand cell; Annie sees the seat free again),
  // then the player card with Mute and Report by a tap on Annie on her bench.
  await b.evaluate(async () => {
    const h = (window as unknown as { __ph3d: Ph3dHook }).__ph3d;
    const path = await h.api.walk({ x: h.me.pos.x + 64, y: h.me.pos.y - 96 });
    if (path && path.length > 1) h.me.follow(path, null, true);
  });
  await expect.poll(() => seatedOf(b), { timeout: 10_000 }).toBe(false);
  await expect.poll(async () => (await othersOf(a))[0]?.seat ?? null, { timeout: 15_000 }).toBe(null);
  await expect.poll(async () => (await ownersOf(a))?.[otherSeat], { timeout: 5000 }).not.toBe(REMOTE);
  await b.waitForTimeout(2500);
  await tapOther(b);
  await expect(b.locator('.pc3d-card')).toBeVisible({ timeout: 5000 });
  await expect(b.locator('.pc3d-title')).toHaveText(/^Renown: /, { timeout: 8000 });
  await b.locator('.pc3d-mute').click();
  await expect(b.locator('.pc3d-mute')).toHaveText('Unmute', { timeout: 5000 });
  await a.waitForTimeout(1700);
  await say(a, 'can you hear me');
  await a.waitForTimeout(2000);
  expect((await logOf(b)).some((l) => l.endsWith('|can you hear me'))).toBe(false);
  await b.locator('.pc3d-report').click();
  await b.locator('.pc3d-kinds').getByRole('button', { name: 'Rude' }).click();
  await expect(b.locator('.pc3d-report')).toHaveText('Reported', { timeout: 5000 });
  const rep = srv.admin('reports');
  expect(rep.code).toBe(0);
  expect(rep.out).toContain('chat:rude');
  expect(rep.out).toContain('nice ducks today');
  await b.screenshot({ path: join(SHOTS, 'park-card-b-360x780.png') });
  await b.locator('.pc3d-close').click();

  // 6. A third device without an account WATCHES the park: two figures, no names, never a member.
  const c = await newGame(browser, 'Cara', { width: 360, height: 780 });
  await enterPark(c);
  await expect.poll(() => watchingOf(c), { timeout: 90_000, intervals: [1000] }).toBe('park');
  await expect.poll(() => drawnOf(c), { timeout: 15_000 }).toBe(2);
  expect((await othersOf(c)).map((o) => o.name)).toEqual(['', '']);
  expect((await othersOf(a)).length).toBe(1);
  await c.waitForTimeout(1500);
  await c.screenshot({ path: join(SHOTS, 'park-watch-c-360x780.png') });
  await c.context().close();

  // 7. Leaving the park leaves the space: Annie back on the square, Bertus no longer sees her.
  await toSquare(a);
  await expect.poll(() => joinedOf(a), { timeout: 30_000 }).toBe('square');
  await expect.poll(() => drawnOf(b), { timeout: 15_000 }).toBe(0);
  await expect.poll(async () => (await ownersOf(b))?.[0], { timeout: 5000 }).not.toBe(REMOTE);

  // 8. The server switches PB_PARK off: Bertus is out of the park quietly (no toast loop) and stays solo there; the square still works.
  expect(srv.admin('flag', 'PB_PARK', 'off').code).toBe(0);
  await expect.poll(() => joinedOf(b), { timeout: 20_000 }).toBe(null);
  await b.waitForTimeout(6000);
  expect(await joinedOf(b)).toBe(null);
  await toSquare(b);
  await expect.poll(() => joinedOf(b), { timeout: 30_000 }).toBe('square');
  await expect.poll(() => drawnOf(b), { timeout: 15_000 }).toBe(1);
  await a.context().close();
  await b.context().close();
});
