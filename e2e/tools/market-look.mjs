// MARKET LOOK (vault 'Markt opnieuw' M0): the castle square's market in the real game, four camera angles, with the renderer's own
// triangle and draw call count per angle, and before / after contact sheets. Dev tool, not in the build.
//   node e2e/tools/market-look.mjs shoot <port> <outDir> <tag> [--hours=12,21] [--pc] [--views=whole,play,board,rows]
//   node e2e/tools/market-look.mjs sheet <outDir> <tagA> <tagB> [--hours=12,21] [--pc]
// shoot writes <outDir>/<tag>-<size>-h<hour>-<view>-yaw<deg>.png and <outDir>/<tag>-numbers.json (triangles / calls per shot).
// sheet writes <outDir>/sheet-<size>-h<hour>-<view>.png: tagA's four angles on the top row, tagB's under them.
// Start your own dev server first (npx vite --port <port> in client/). One headless browser, GPU (d3d11); it closes itself.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { chromium } = createRequire(root + '/')('playwright');
const [mode, ...rest] = process.argv.slice(2);
const flag = (n, d) => rest.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
const args = rest.filter((a) => !a.startsWith('--'));
const hours = flag('hours', '12,21').split(',');
const sizes = [[360, 780], ...(rest.includes('--pc') ? [[1280, 800]] : [])];
const VIEWS = { whole: ['whole', 'play'], board: ['board', 'boardclose'], rows: ['north', 'south'] };
const views = flag('views', 'whole,board,rows').split(',');
const YAWS = [0, 90, 180, 270];

if (mode === 'shoot') {
  const [port, out, tag] = args;
  if (!port || !out || !tag) throw new Error('usage: market-look.mjs shoot <port> <outDir> <tag>');
  fs.mkdirSync(out, { recursive: true });
  const numbers = {};
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
  try {
    for (const [w, h] of sizes)
      for (const hour of hours) {
        const phone = w === 360;
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 2 : 1, serviceWorkers: 'block' });
        const page = await ctx.newPage();
        page.on('pageerror', (e) => console.error('page error', e.message));
        await page.routeWebSocket(/.*/, () => {});
        await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
        await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0&hour=${hour}`, { timeout: 120_000 });
        await page.waitForTimeout(5000);
        const nm = page.locator('input[type="text"], input:not([type])').first();
        await nm.waitFor({ timeout: 60_000 }).catch(() => {}); // a slow first load: the form came after the 5 s
        if (await nm.count()) await nm.fill('Tess');
        for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
          const l = page.locator(sel).first();
          if (await l.count()) await l.click().catch(() => {});
          await page.waitForTimeout(900);
        }
        await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 120_000 });
        await page.waitForTimeout(3000);
        await page.evaluate(() => window.__ph3d.places.square().enter('tavern'));
        await page.waitForTimeout(7000);
        const base = await page.evaluate(() => window.__ph3d.rig.yaw);
        const zoomNow = () => page.evaluate(() => { const p = window.__ph3d; return (p.rig.camera ?? p.stage.camera).zoom; });
        const z0 = await zoomNow();
        const go = async (c, r) => {
          await page.evaluate(([x, y]) => { const p = window.__ph3d; return p.api.walk({ x: x * 32, y: y * 32 }).then((pa) => { if (pa) p.me.follow(pa); return !!pa; }); }, [c, r]);
          for (let i = 0; i < 60; i++) {
            await page.waitForTimeout(500);
            const at = await page.evaluate(() => window.__ph3d.me.pos);
            if (Math.hypot(at.x - c * 32, at.y - r * 32) < 40) break;
          }
          await page.waitForTimeout(700);
        };
        const yawShots = async (name, zoomF) => {
          const z = await zoomNow();
          await page.evaluate((f) => window.__ph3d.rig.zoomBy(f), (z0 * zoomF) / z);
          await page.waitForTimeout(600);
          for (const deg of YAWS) {
            await page.evaluate((y) => { const r = window.__ph3d.rig; r.faceYaw(y); r.snapNow(); }, base + (deg * Math.PI) / 180);
            await page.waitForTimeout(1500);
            const tri = await page.evaluate(() => { const i = window.__ph3d.stage.renderer.info.render; return [i.triangles, i.calls]; });
            const key = `${w}-h${hour}-${name}-yaw${deg}`;
            numbers[key] = { triangles: tri[0], calls: tri[1] };
            await page.screenshot({ path: `${out}/${tag}-${key}.png` });
            console.log(tag, key, tri.join(' / '));
          }
        };
        if (views.includes('whole')) { await go(24.5, 21); await yawShots('whole', 0.2); await yawShots('play', 1.6); }
        if (views.includes('board')) { await go(25.5, 27); await yawShots('board', 1.6); await yawShots('boardclose', 3.5); }
        if (views.includes('rows')) { await go(22, 10); await yawShots('north', 1.6); await go(23.5, 31); await yawShots('south', 1.6); }
        await ctx.close();
      }
  } finally {
    await browser.close();
  }
  fs.writeFileSync(`${out}/${tag}-numbers.json`, JSON.stringify(numbers, null, 1));
} else if (mode === 'sheet') {
  const [out, a, b] = args;
  if (!out || !a || !b) throw new Error('usage: market-look.mjs sheet <outDir> <tagA> <tagB>');
  const num = (t) => { try { return JSON.parse(fs.readFileSync(`${out}/${t}-numbers.json`, 'utf8')); } catch { return {}; } };
  const na = num(a);
  const nb = num(b);
  const browser = await chromium.launch();
  try {
    for (const [w, h] of sizes)
      for (const hour of hours)
        for (const name of views.flatMap((v) => VIEWS[v] ?? [])) {
          const cells = [];
          for (const [tag, n] of [[a, na], [b, nb]])
            for (const deg of YAWS) {
              const key = `${w}-h${hour}-${name}-yaw${deg}`;
              const f = `${out}/${tag}-${key}.png`;
              if (!fs.existsSync(f)) continue;
              const t = n[key] ? ` ${n[key].triangles} tris / ${n[key].calls} calls` : '';
              cells.push(`<div style="position:relative"><img src="data:image/png;base64,${fs.readFileSync(f).toString('base64')}" style="width:${w}px;display:block"><b style="position:absolute;left:4px;bottom:4px;background:#181425;color:#fee761;font:12px monospace;padding:2px 4px">${tag} ${deg}${t}</b></div>`);
            }
          if (cells.length === 0) continue;
          const page = await browser.newPage({ viewport: { width: 4 * w, height: 2 * h } });
          await page.setContent(`<body style="margin:0;background:#181425;display:grid;grid-template-columns:repeat(4,${w}px)">${cells.join('')}</body>`);
          await page.waitForTimeout(400);
          await page.screenshot({ path: `${out}/sheet-${w}-h${hour}-${name}.png`, fullPage: true });
          await page.close();
        }
  } finally {
    await browser.close();
  }
} else throw new Error('first argument: shoot or sheet');
