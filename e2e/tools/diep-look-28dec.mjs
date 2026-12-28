// The first second of each fight, the ready light after a too early pull, the Glint Beetle and the cart line on the ladder card, on a phone.
//   node e2e/tools/diep-look-28dec.mjs <port> <outdir> [fish|mine]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port, out, only] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.routeWebSocket(/.*/, (ws) => ws.close());
  await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGE ERROR', String(e).slice(0, 300)));
  const wait = (ms) => page.waitForTimeout(ms);
  const S = (n) => page.screenshot({ path: `${out}/${n}.png` });
  const click = async (sel) => {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await wait(900);
  };
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0`, { timeout: 120000 });
  const name = page.getByLabel('Display name');
  await Promise.race([name.waitFor({ timeout: 90000 }), page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 })]).catch(() => {});
  if (await name.count()) await name.fill('Robin');
  await click('button:has-text("Next: your room")');
  await click('button:has-text("Open my tavern")');
  await page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 });
  await wait(2500);
  if (only !== 'mine') {
    await page.evaluate(() => {
      window.__ph3d.places.enterPark();
      const a = window.__ph3d.api;
      if (!a.state.player.gear.includes('basic_rod')) a.state = { ...a.state, player: { ...a.state.player, gear: [...a.state.player.gear, 'basic_rod'] } };
    });
    await wait(5000);
    await page.evaluate(async () => { const { api, me } = window.__ph3d; const p = await api.walk({ x: 272, y: 48 }); if (p) me.follow(p, null, false); });
    await wait(500);
    await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 30000 });
    await wait(1200);
    /** A real tap on the first open pond point the finger can reach (as fishplaces-26dec.mjs). */
    const cast = async () => {
      for (let round = 0; round < 3; round++) for (const [x, y] of [[330, 120], [300, 112], [360, 110], [300, 128], [400, 100]]) {
        const p = await page.evaluate(([a, b]) => { const { rig, me } = window.__ph3d; const v = me.c.root.position.clone(); v.set(a / 32, -0.14, b / 32); return rig.toScreen(v); }, [x, y]);
        if (p.x < 20 || p.x > 340 || p.y < 90 || p.y > 720) continue;
        await page.touchscreen.tap(p.x, p.y);
        await wait(500);
        await click('button:has-text("Hold rod")');
        if (await page.waitForFunction(() => window.__ph3d.lake.fishDebug()?.phase === 'wait', null, { timeout: 6000 }).then(() => true, () => false)) return wait(1100);
      }
      await S('nocast');
      throw new Error('no cast');
    };
    const press = () => page.evaluate(() => { window.__ph3d.lake.press(null, null, null); window.__ph3d.lake.release(); });
    for (const id of ['lantern_carp', 'stripe_pike', 'glass_sturgeon']) {
      await cast();
      await page.evaluate((c) => { const f = window.__ph3d.api.fish; Object.assign(f, { catchId: c, cm: 40, rank: 'common' }); delete f.chest; f.waitMs = Math.min(f.waitMs, 60); }, id);
      await page.waitForFunction(() => { const p = window.__ph3d.lake.fishDebug()?.phase; return p === 'bite' || !p; }, null, { timeout: 30000, polling: 'raf' });
      await press();
      await page.waitForFunction(() => window.__ph3d.lake.fishDebug()?.phase === 'reel', null, { timeout: 3000, polling: 'raf' });
      for (let i = 0; i < 4; i++) { await S(`${id}-${i}`); await wait(60); }
      console.log(id, await page.evaluate(() => window.__ph3d.lake.fishDebug()?.fight));
      await page.keyboard.press('Escape');
      await wait(900);
    }
    await cast();
    await page.evaluate(() => { window.__ph3d.api.fish.waitMs = 9000; });
    await press();
    await page.waitForFunction(() => !window.__ph3d.lake.fishDebug(), null, { polling: 'raf' });
    const t0 = Date.now();
    for (const [i, ms] of [[0, 450], [2, 830], [4, 1000], [6, 1500]]) { await wait(Math.max(0, ms - (Date.now() - t0))); await S(`early-${i}`); console.log('early', i, Date.now() - t0); }
    await wait(500);
    console.log('hand empty after', await page.evaluate(() => window.__ph3d.me.c.heldModel === null));
  }
  if (only !== 'fish') {
    await page.evaluate(() => {
      const a = window.__ph3d.api;
      a.state.player.level = 3;
      a.state.player.mineDeepest = 8;
      Object.defineProperty(a, 'rng', { configurable: true, writable: true, value: () => 1010.5 / (2 ** 31 - 1) });
      void window.__ph3d.mine.askEnter();
    });
    await wait(800);
    await click('.confirm-take, button:has-text("Take it")');
    await click('.mine-lift-btn[data-depth="4"]');
    await click('.confirm-yes');
    await page.waitForFunction(() => window.__ph3d.mine.active && window.__ph3d.mine.run, null, { timeout: 30000 });
    await wait(5500);
    console.log(JSON.stringify(await page.evaluate(() => {
      const r = window.__ph3d.mine.run;
      const p = r.player;
      r.enemies = [{ id: 9001, kind: 'glint_beetle', hp: 1, maxHp: 1, windupMs: 0, cooldownMs: 0, repathMs: 1e9, x: p.x + 38, y: p.y + 20, path: [], vein: r.dig.kinds.findIndex((k) => k === 'iron') }];
      return { floor: r.floor, at: [p.x, p.y], vein: r.enemies[0].vein, status: r.status };
    })));
    await wait(1500);
    await S('beetle-0');
    for (let i = 1; i < 4; i++) { await page.keyboard.down('c'); await wait(900); await page.keyboard.up('c'); await wait(500); await S(`beetle-${i}`); }
    for (const floor of [2, 8]) {
      await page.evaluate((f) => { const r = window.__ph3d.mine.run; r.floor = f; r.status = 'exit_choice'; }, floor);
      await wait(1500);
      await S(`card-${floor}`);
      console.log(floor, await page.evaluate(() => [document.querySelector('.stop-lines')?.innerText, ...[...document.querySelectorAll('button')].filter((b) => b.checkVisibility() && b.closest('[class*="panel"],[class*="card"]')).map((b) => { const q = b.getBoundingClientRect(); return `${b.textContent.slice(0, 20)} ${Math.round(q.top)}+${Math.round(q.height)}`; })].join(' | ')));
    }
  }
} finally {
  await browser.close();
}
