// Tries numbers of the forge's close view in one loaded game: node e2e/tools/forge-tune.mjs <port> <outdir> <variants.json>  ([{name, SMITH:{..}, VIEW:{..}, ...}], keys = exports of forgeShot.ts; ASIDE)
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [port, out, file] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh } })).newPage();
page.on('pageerror', (e) => console.log(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => { localStorage.setItem('ph3d:updateLettersOff', '1'); localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] })); });
try {
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&square=1&hour=12`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(1500);
  await page.evaluate(async () => { const { api } = window.__ph3d; const s = api.state; api.commit({ ...s, player: { ...s.player, materials: { copper_ore: 99 }, wallet: { ...s.player.wallet, gems: 900 } } }); dispatchEvent(new CustomEvent('pb-square-go')); });
  await page.waitForFunction(() => window.__ph3d.places.square()?.inSquare, null, { timeout: 30000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.__ph3d.forge.open());
  await page.waitForFunction(() => window.__ph3d.forge.scene.full, null, { timeout: 40000 });
  for (const v of JSON.parse(readFileSync(file, 'utf8'))) {
    await page.evaluate(async (v) => {
      const m = { ...(await import('/src/three/station/forgeShot.ts')), ...(await import('/src/three/station/forgeScene3d.ts')) };
      for (const [k, o] of Object.entries(v)) if (k !== 'name') Object.assign(m[k], o);
    }, v);
    await page.waitForTimeout(250);
    // Rest, raised, on the bar and just after, held still by a clock that stands.
    const strip = await page.evaluate(async () => {
      const src = window.__ph3d.stage.renderer.domElement;
      const cell = document.querySelector('.station-bag:not([hidden]) .sb-item');
      const h = Math.round(src.height * 0.76);
      const o = Object.assign(document.createElement('canvas'), { width: src.width * 4, height: h });
      const g = o.getContext('2d');
      const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
      const grab = (i) => g.drawImage(src, 0, 0, src.width, h, i * src.width, 0, src.width, h);
      const scene = window.__ph3d.forge.scene;
      await frame(); grab(0);
      let hi = -9, off = 0, done = 0;
      cell.click();
      for (let i = 0; i < 90 && done < 3; i++) {
        await frame();
        const s = scene.swing; off = Math.max(off, window.__ph3d.forge.off[0]);
        const y = s.fist[1];
        if (done === 0 && y < hi - 0.001 && hi > -8 && scene.bar.visible && s.up > 85) { grab(1); done = 1; }
        else if (done === 1 && scene.sparkT < 0.02) { grab(2); done = 2; }
        else if (done === 2 && scene.sparkT > 0.12) { grab(3); done = 3; }
        hi = Math.max(hi, y);
      }
      return [o.toDataURL('image/png'), off];
    });
    (await import('node:fs')).writeFileSync(`${out}/${v.name}.png`, Buffer.from(strip[0].split(',')[1], 'base64'));
    console.log(v.name, 'fist off', strip[1].toFixed(3));
    await page.waitForTimeout(1500);
  }
} finally { await browser.close(); }
