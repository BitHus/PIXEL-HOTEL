// DEV: Dig while the stick is held still (28 Dec), real touches at 360 x 780 in a mine lane with rock on both sides: the doll has to walk on after
// the tap. Prints, per control style, the way walked before the tap, in the second after it, and whether the pickaxe swung.
// Usage: PORT=5877 OUT=<dir> [STYLES=same,same] [LOG=1] node e2e/tools/mine-dig-steer-28dec.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5877';
const OUT = process.env.OUT ?? 'test-results/mine-dig-steer';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
try {
  for (const style of (process.env.STYLES ?? 'place,thumbs,same').split(',')) {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    page.on('console', (m) => m.type() === 'error' && console.error('console', m.text().slice(0, 300)));
    page.on('pageerror', (e) => console.error('pageerror', e.message));
    await page.routeWebSocket(/.*/, () => {});
    await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&stage=0&controls=${style}`);
    await page.waitForTimeout(3000);
    const name = page.locator('input[type="text"], input:not([type])').first();
    if (await name.count()) await name.fill('Tess');
    const go = page.locator('button:has-text("Open my tavern")').first();
    if (await go.count()) await go.dispatchEvent('click');
    await page.waitForFunction(() => window.__ph3d?.mine, null, { timeout: 90000 }).catch(async (e) => { await page.screenshot({ path: `${OUT}/stuck.png` }); throw e; });
    await page.waitForTimeout(3000);
    await page.evaluate(async () => {
      const { api, mine } = window.__ph3d;
      api.state = { ...api.state, player: { ...api.state.player, level: 5, xp: Math.max(api.state.player.xp, 2000), equipped: { ...api.state.player.equipped, hand: 'pickaxe' }, gear: [...new Set([...api.state.player.gear, 'basic_pickaxe'])] } };
      const run = await api.mineStart(1);
      if (!run) throw new Error('no mine run');
      const { cols, rows } = run.map;
      const row = Math.floor(rows / 2);
      const blocks = run.map.blocks.slice();
      const kinds = run.dig.kinds.slice();
      for (let r = row - 1; r <= row + 1; r++) for (let c = 2; c < cols - 2; c++) {
        const i = r * cols + c;
        blocks[i] = r === row ? 'floor' : 'wall';
        kinds[i] = r === row ? '' : 'stone';
      }
      const px = 32; // DUNGEON_BLOCK
      Object.assign(run, { enemies: [], chests: [], map: { ...run.map, blocks } });
      run.dig = { ...run.dig, kinds, hazards: [], finds: {}, rev: run.dig.rev + 1 };
      Object.assign(run.player, { x: 3.5 * px, y: (row + 0.5) * px, path: [] });
      api.state = { ...api.state, run };
      await mine.enter(run, false);
    });
    await page.waitForTimeout(3000);
    const cdp = await ctx.newCDPSession(page);
    const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p) => ({ ...p, radiusX: 8, radiusY: 8 })) });
    const at = () => page.evaluate(() => { const r = window.__ph3d.mine.run; return { x: r.player.x, y: r.player.y, t: r.timeMs, ready: r.player.pickReadyAt }; });
    const box = await page.locator('.fb3d-attack[data-act="dig"]').boundingBox();
    const btn = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 2 };
    const s = { x: 70, y: 600, id: 1 };
    await page.evaluate(() => {
      const { api, mine } = window.__ph3d;
      const real = api.dungeonInput.bind(api);
      window.__sent = [];
      api.dungeonInput = async (i) => {
        const u = await real(i);
        const p = u?.run.player;
        window.__sent.push(`${Math.round(performance.now() % 100000)} ${i.t}${i.tap ? ' tap' : ''} t=${mine.run?.timeMs} pending=${p?.pendingDig} target=${p?.targetDig} ready=${p?.pickReadyAt} ev=${u?.run.events.map((e) => e.t)}`);
        return u;
      };
    });
    const a = await at();
    await send('touchStart', [s]);
    // The thumb points along the lane as the camera shows it.
    const dir = await page.evaluate(() => {
      const { mine, me } = window.__ph3d;
      const p = me.c.root.position;
      const q = (x) => { const v = p.clone().setX(p.x + x).project(mine.camera); return { x: v.x * innerWidth, y: -v.y * innerHeight }; };
      const [a, b] = [q(0), q(1)];
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
    });
    s.x += dir.x * 44;
    s.y += dir.y * 44;
    await send('touchMove', [s]);
    await page.waitForTimeout(700);
    const b = await at();
    await send('touchStart', [s, btn]);
    await page.waitForTimeout(80);
    await send('touchEnd', [btn]); // the listed finger lifts, the stick stays
    await page.waitForTimeout(150);
    const c = await at();
    const fingers = await page.evaluate(() => ({ stick: !document.querySelector('.st3d-base')?.hidden, dig: document.querySelector('.fb3d-attack[data-act="dig"]').classList.contains('down') }));
    await page.screenshot({ path: `${OUT}/${style}.png` });
    await page.waitForTimeout(1200);
    const d = await at();
    await send('touchEnd', []);
    const row = { style, before: Math.round(b.x - a.x), swung: d.ready > b.ready, after: Math.round(d.x - c.x), ms: d.t - c.t, ...fingers };
    console.log(JSON.stringify(row));
    if (process.env.LOG) console.log((await page.evaluate(() => { const i = window.__sent.findIndex((x) => x.includes('click_dig')); return window.__sent.slice(Math.max(0, i - 2), i + 5); })).join('\n'));
    if (row.after < 24) bad++;
    await ctx.close();
  }
} finally {
  await browser.close();
}
process.exit(bad ? 1 : 0);
