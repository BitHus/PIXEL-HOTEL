// The cocker in the real game at 360 x 780: tavern, square (Maud's corner and at your heels), park, own land; before (its file blocked = the
// small dog) and after, frame strips of its poses, and a film of a walk. Own server. node e2e/tools/dog-28dec.mjs [new,old] [square,tavern,park,land,film]
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const out = 'tools/out/hond/';
mkdirSync(out, { recursive: true });
const kinds = (process.argv[2] ?? 'new,old').split(',');
const parts = (process.argv[3] ?? 'tavern,corner,square,park,film').split(',');
const vite = await createServer({ root: 'client', server: { host: '127.0.0.1', port: 5647, strictPort: true, hmr: false }, logLevel: 'error' });
await vite.listen();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  for (const kind of kinds) {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
    await ctx.routeWebSocket(/.*/, (ws) => ws.close());
    if (kind === 'old') await ctx.route(/pet-cocker[^/]*\.glb(?!\?url)/, (r) => (r.request().url().includes('?import') ? r.continue() : r.abort()));
    await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.log(kind, 'PAGE ERROR', String(e).slice(0, 300)));
    page.on('console', (m) => (/\[dog\]/.test(m.text()) || (m.type() === 'error' && /shader|webgl|dog/i.test(m.text()))) && console.log(kind, m.type(), m.text().slice(0, 300)));
    const wait = (ms) => page.waitForTimeout(ms);
    await page.goto('http://127.0.0.1:5647/three.html?e2e&stage=0&hour=12&weather=clear', { timeout: 120000 });
    const name = page.getByLabel('Display name');
    await Promise.race([name.waitFor({ timeout: 90000 }), page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 })]).catch(() => {});
    if (await name.count()) {
      await name.fill('Robin');
      for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) { await page.getByText(t).first().click().catch(() => {}); await wait(900); }
    }
    await page.waitForFunction(() => window.__ph3d?.dog, null, { timeout: 90000 });
    await wait(2500);
    const adopt = () => page.evaluate(async () => {
      const h = window.__ph3d; const s = h.api.state;
      h.api.commit({ ...s, player: { ...s.player, dog: { name: 'Maple', day: 0, digs: 0, at: 0 } } });
      h.dog.onPlayer(await h.api.getPlayer());
    });
    const state = () => page.evaluate(() => { const d = window.__ph3d.dog.state; const m = window.__ph3d.me.c.root.position; return { ...d, me: [m.x, m.z] }; });
    const shot = async (n) => { await page.screenshot({ path: `${out}${kind}-${n}.png` }); console.log(kind, n, JSON.stringify(await state())); };
    const go = async (key, ms) => { await page.keyboard.down(key); await wait(ms); await page.keyboard.up(key); };
    /** The dog alone, big, `n` pictures `gap` ms apart. */
    const strip = async (n, count, gap) => {
      for (let i = 0; i < count; i++) {
        const p = await page.evaluate(() => { const h = window.__ph3d; const d = h.dog.state; const v = h.me.c.root.position.clone(); v.set(d.x, d.y + 0.45, d.z); return h.rig.toScreen(v); });
        const clip = { x: Math.max(0, Math.min(230, p.x - 65)), y: Math.max(0, Math.min(650, p.y - 65)), width: 130, height: 130 };
        await page.screenshot({ path: `${out}${kind}-${n}-${i}.png`, clip });
        await wait(gap);
      }
    };
    const near = async (steps) => { await page.mouse.move(180, 390); for (let i = 0; i < steps; i++) { await page.mouse.wheel(0, -120); await wait(60); } await wait(900); };
    if (parts.includes('tavern')) {
      await adopt();
      // The longest frame while the file comes in and the dog changes skin.
      const slow = page.evaluate(() => new Promise((done) => { const gaps = []; let last = performance.now(); const end = last + 7000; const f = (n) => { gaps.push(Math.round(n - last)); last = n; if (n < end) requestAnimationFrame(f); else done([...gaps].sort((a, b) => b - a).slice(0, 6).map((g) => `${g}@${gaps.indexOf(g)}`)); }; requestAnimationFrame(f); }));
      console.log(kind, 'longest frames (ms)', JSON.stringify(await slow));
      await wait(3000);
      await shot('tavern');
      await strip('tavern-near', 2, 500);
    }
    if (parts.includes('corner')) {
      await page.evaluate(() => window.__ph3d.places.square()?.enter('tavern'));
      await wait(6000);
      await shot('corner');
    }
    await adopt();
    if (parts.includes('square')) {
      await page.evaluate(() => window.__ph3d.places.square()?.enter('tavern'));
      await wait(5000);
      await go('s', 900);
      await shot('square-stop');
      await wait(4500);
      await shot('square-sit');
    }
    if (parts.includes('park')) {
      await page.evaluate(() => window.__ph3d.places.goPlace('lakeside'));
      await wait(6000);
      await go('w', 900);
      await wait(4000);
      await shot('park-sit');
      await page.evaluate(() => window.__ph3d.dog.digSoon());
      await page.waitForFunction(() => window.__ph3d.dog.state.digging, null, { timeout: 6000 }).catch(() => console.log('no dig'));
      await strip('dig', 10, 200);
    }
    if (parts.includes('land')) {
      await page.evaluate(() => window.__ph3d.places.goPlace('realm'));
      await wait(6000);
      await shot('land');
    }
    if (parts.includes('film') && kind === 'new') {
      if (!parts.includes('park')) { await page.evaluate(() => window.__ph3d.places.goPlace('lakeside')); await wait(6000); }
      await near(5);
      const cdp = await ctx.newCDPSession(page);
      const frames = [];
      cdp.on('Page.screencastFrame', (f) => { frames.push([f.metadata.timestamp, f.data]); void cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); });
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 720, maxHeight: 1560 });
      await wait(400); await go('w', 1300); await go('d', 700); await go('s', 600); await go('a', 1000); await wait(500); await go('w', 500);
      await wait(7000);
      await cdp.send('Page.stopScreencast');
      const dir = `${out}film/`;
      rmSync(dir, { recursive: true, force: true });
      mkdirSync(dir);
      let list = '';
      frames.forEach(([t, data], i) => { writeFileSync(`${dir}${i}.jpg`, Buffer.from(data, 'base64')); list += `file '${i}.jpg'\nduration ${Math.max(0.001, (frames[i + 1]?.[0] ?? t + 0.03) - t).toFixed(4)}\n`; });
      writeFileSync(`${dir}list.txt`, list);
      console.log('film frames', frames.length, 'seconds', (frames.at(-1)[0] - frames[0][0]).toFixed(1));
      spawnSync('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', `${dir}list.txt`, '-vf', 'fps=30,scale=720:-2', '-c:v', 'libx264', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${out}film.mp4`]);
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  await vite.close();
}
process.exit(0);
