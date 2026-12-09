// LAND PLATE S1 + S2 (?plate=1): your land as the studded plate at 412 x 915, its cost (draw calls / triangles, cap 120 / 90k), and the proof
// that the trial never writes the device save. node e2e/tools/land-plate.mjs [port=5384]  -> docs/art-sheets/land-plate/*.png
// (dev server: npx vite --port 5384 --strictPort in client/)
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
const port = process.argv[2] || '5384';
const OUT = fileURLToPath(new URL('../../docs/art-sheets/land-plate', import.meta.url));
mkdirSync(OUT, { recursive: true });
const W = 412, H = 915;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const log = [];
const errors = [];
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push('pageerror ' + String(e).slice(0, 200)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  if (location.protocol === 'about:') return;
  localStorage.setItem('ph3d:updateLettersOff', '1');
  // The device's save keys as the trial page found them, before any game code ran.
  if (location.search.includes('plate=1')) {
    const o = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/save/i.test(k)) o[k] = localStorage.getItem(k); }
    window.__snap0 = JSON.stringify(o);
  }
});
const wait = (ms) => page.waitForTimeout(ms);

async function boot(q) {
  await page.goto(`http://localhost:${port}/three.html?e2e&notitle&stage=0&hour=12${q}`);
  await wait(4000);
  const nm = page.getByLabel('Display name').or(page.getByPlaceholder('Your name'));
  if (await nm.count()) {
    await nm.first().fill('Tess');
    await page.getByText('Next: your room').click();
    await page.getByText('Open my tavern').click();
  }
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 60000 });
  await wait(4000);
}
async function enter() {
  for (let tries = 0; tries < 5; tries++) {
    await page.evaluate(() => window.__ph3d.realm.enter()).catch(() => {});
    await wait(4000);
    if (await page.evaluate(() => !!window.__ph3d?.realm.active).catch(() => false)) break;
  }
  await page.evaluate(() => window.__ph3d.realm.e2e.arrivalSkip?.()).catch(() => {});
  await wait(2500);
}
const saveText = () => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/save/i.test(k)) o[k] = localStorage.getItem(k); } return JSON.stringify(o); });
const stats = () => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(window.__ph3d.realm.stats())))));
const shot = async (name) => { await page.screenshot({ path: `${OUT}/${name}.png` }); log.push(`shot ${name}`); };

// BEFORE: the same save's land without the trial (gen 2 island).
await boot('');
await enter();
const gen0 = await page.evaluate(() => window.__ph3d.realm.e2e.grid?.gen);
log.push(`before: gen ${gen0}`, `before cost ${JSON.stringify(await stats())}`);
await shot('before-land-412');
await page.evaluate(() => window.__ph3d.realm.leave());
await wait(1500);
await page.goto('about:blank');

// THE TRIAL.
await boot('&plate=1&world=one');
const saved0 = await page.evaluate(() => window.__snap0);
await enter();
const g = await page.evaluate(() => { const gr = window.__ph3d.realm.e2e.grid; return gr && { gen: gr.gen, x0: gr.x0, z0: gr.z0, size: gr.size }; });
log.push(`trial grid ${JSON.stringify(g)}`, `feet ${JSON.stringify(await page.evaluate(() => window.__ph3d.realm.e2e.feet))}`);
const s1 = await stats();
log.push(`trial cost arrival zoom ${JSON.stringify(s1)}`);
await shot('plate-day-412');
await page.evaluate(() => window.__ph3d.realm.zoom(0.55));
await wait(1500);
const s2 = await stats();
log.push(`trial cost zoomed out ${JSON.stringify(s2)}`);
await shot('plate-wide-412');
await page.evaluate(() => window.__ph3d.realm.zoom(0.6));
await wait(1500);
const s3 = await stats();
log.push(`trial cost widest ${JSON.stringify(s3)}`);
await shot('plate-widest-412');
await page.evaluate(() => window.__ph3d.realm.zoom(1 / (0.55 * 0.6)));
// Night (the room's night toggle drives the land's sky without the sky clock).
await page.evaluate(() => window.__ph3d.stage.setNight?.(true));
await wait(1500);
await shot('plate-night-412');
await page.evaluate(() => window.__ph3d.stage.setNight?.(false));
await page.evaluate(() => window.__ph3d.realm.leave());
await wait(1500);
const saved1 = await saveText();
log.push(`device save unchanged by the trial: ${saved0 === saved1} (${saved0.length} chars)`);
// A reload without the flag is the real land again.
await boot('');
await enter();
log.push(`after reload: gen ${await page.evaluate(() => window.__ph3d.realm.e2e.grid?.gen)}`);
log.push(`errors ${errors.length}: ${errors.slice(0, 5).join(' | ')}`);
writeFileSync(`${OUT}/log.txt`, log.join('\n') + '\n');
console.log(log.join('\n'));
await b.close();
