// CRYPT FEEL (1 Jan): the same fight frame by frame at 360x780, on a stopped clock: a combo of three on a skeleton, a kill with its loot,
// a wind-up that lands on you. Each scene = pictures a fixed number of ms after the blow, so before and after can lie side by side.
//   node e2e/tools/crypt-feel-01jan.mjs <port> <outdir> [foe kind]      (dev server: npx vite --port <port> --strictPort in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port, out, foe = 'skeleton'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1.5, serviceWorkers: 'block' });
  await ctx.routeWebSocket(/.*/, (ws) => ws.close());
  await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGE ERROR', String(e).slice(0, 300)));
  await page.clock.install();
  const wait = (ms) => page.waitForTimeout(ms);
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0`, { timeout: 120000 });
  const name = page.getByLabel('Display name');
  await Promise.race([name.waitFor({ timeout: 90000 }), page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 })]).catch(() => {});
  if (await name.count()) await name.fill('Robin');
  const click = async (sel) => { const l = page.locator(sel).first(); if (await l.count()) await l.dispatchEvent('click'); await wait(900); };
  await click('button:has-text("Next: your room")');
  await click('button:has-text("Open my tavern")');
  await page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 });
  await wait(2500);
  await page.evaluate(async (root) => {
    const a = window.__ph3d.api;
    a.state.player.level = 6;
    Object.defineProperty(a, 'rng', { configurable: true, writable: true, value: () => 1010.5 / (2 ** 31 - 1) });
    const { BASIC_TOOL } = await import('/@fs/' + root + '/shared/src/toolNeed.ts');
    await a.forge(BASIC_TOOL.weapon);
    a.state.player.equipped = { ...(a.state.player.equipped ?? {}), hand: 'weapon' };
    void window.__ph3d.crypt.askEnter();
  }, process.cwd().replaceAll('\\', '/'));
  await wait(900);
  for (const s of ['button:has-text("Take it")', '[data-run="random"], .confirm-yes', '.confirm-yes', '.confirm-yes']) await click(s);
  await page.waitForFunction(() => window.__ph3d.crypt.active && window.__ph3d.crypt.run, null, { timeout: 30000 });
  await wait(6000);
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  const run = (ms) => page.clock.runFor(ms);
  const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });

  /** One foe beside you on open floor, everything else far away (test only). */
  const stage = (o) => page.evaluate(({ o, foe }) => {
    const r = window.__ph3d.crypt.run, { cols } = r.map, p = r.player;
    const shut = new Set((r.map.decor ?? []).filter((d) => d.solid).map((d) => d.r * cols + d.c));
    const open = (c, q) => r.map.blocks[q * cols + c] === 'floor' && !shut.has(q * cols + c);
    let best = null;
    for (let k = 0; k < r.map.blocks.length && !best; k++) {
      const c = k % cols, q = Math.floor(k / cols);
      if ([-2, -1, 0, 1, 2, 3].every((a) => [-2, -1, 0, 1, 2].every((b) => open(c + a, q + b)))) best = { c, r: q };
    }
    best ??= { c: Math.floor(p.x / 32), r: Math.floor(p.y / 32) };
    p.x = (best.c + 0.5) * 32; p.y = (best.r + 0.5) * 32; p.path = []; p.maxHp = 60; p.hp = 60; p.combo = undefined; p.attackCdMs = 0;
    r.packs = []; r.traps = []; r.drops = []; r.pickups = [];
    const e = { id: (window.__id = (window.__id ?? 9000) + 1), kind: foe, mimic: false, hp: o.hp, maxHp: Math.max(o.hp, 12), x: p.x + 34, y: p.y, windupMs: 0, cooldownMs: o.cd, path: [], repathMs: 0, awake: true };
    r.enemies = [e];
    return { foe: e.kind, at: best };
  }, { o, foe });
  const facts = () => page.evaluate(() => { const r = window.__ph3d.crypt.run, e = r.enemies[0]; return { hp: r.player.hp, foe: e && { kind: e.kind, hp: e.hp, wind: e.windupMs, x: +(e.x - r.player.x).toFixed(1), stagger: e.staggerMs } }; });
  const atk = page.locator('.fb3d-crypt .fb3d-attack');
  const tap = async () => { for (const t of ['pointerdown', 'pointerup']) await atk.dispatchEvent(t, { pointerId: 7, pointerType: 'touch', isPrimary: true }); };
  /** Runs in frames until `ok` holds on the run. */
  const until = async (fn, max = 120) => { for (let i = 0; i < max; i++) { if (await page.evaluate(fn)) return true; await run(16); } return false; };
  const strip = async (n, times) => { let was = 0; for (const t of times) { await run(t - was); was = t; await shot(`${n}-${String(t).padStart(3, '0')}`); } };
  const T = [16, 48, 80, 128, 192, 288];

  console.log(JSON.stringify(await stage({ hp: 90, cd: 9000 })));
  await run(1500);
  await shot('0-rest');
  for (const n of [1, 2, 3]) {
    const hp = (await facts()).foe.hp;
    await page.evaluate((h) => { window.__was = h; }, hp);
    await tap();
    await until(() => window.__ph3d.crypt.run.enemies[0].hp < window.__was);
    await strip(`hit${n}`, T);
    console.log('hit', n, JSON.stringify(await facts()));
    await run(110);
  }
  await run(1500);
  await stage({ hp: 1, cd: 9000 });
  await run(1200);
  await tap();
  await until(() => window.__ph3d.crypt.run.enemies.length === 0 || window.__ph3d.crypt.run.enemies[0].hp <= 0);
  await strip('kill', [...T, 400, 560]);
  await run(1500);
  await stage({ hp: 90, cd: 400 });
  await until(() => window.__ph3d.crypt.run.enemies[0].windupMs > 0);
  console.log('wind', JSON.stringify(await facts()));
  await strip('wind', [16, 160, 320, 480]);
  await until(() => window.__ph3d.crypt.run.player.hp < 60, 200);
  console.log('hurt', JSON.stringify(await facts()));
  await strip('hurt', [...T, 400]);
}
catch (e) { console.log('FAILED', String(e).slice(0, 600)); }
finally { await browser.close(); }
