// node e2e/_wardrobe19.mjs <outdir> <tag> <w> <h> [port]: 19 Dec spares view + mine gear line in the wardrobe.
import { chromium } from 'playwright';
const [out, tag, w, h, port = '5488'] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const log = [];
page.on('pageerror', (e) => log.push('pageerror ' + String(e).slice(0, 300)));
const shot = (n) => page.screenshot({ path: `${out}/${tag}-${n}.png`, scale: 'css' });
const url = `http://localhost:${port}/three.html?e2e&notitle&stage=0`;
await page.goto(url);
await page.waitForTimeout(6000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (let i = 0; i < 4; i++) {
  const l = page.locator('button:visible').filter({ hasText: /Open my tavern|Next: your room|Thanks|Skip the guide|No, I am new|I'm new|New here/i }).first();
  if (await l.count()) { await l.tap(); await page.waitForTimeout(2500); }
}
await page.waitForTimeout(3000);
await page.evaluate(() => {
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!/save/i.test(k) || /backup/i.test(k)) continue;
    try {
      const v = JSON.parse(localStorage.getItem(k));
      if (!v.state) continue;
      v.state.player.wardrobe = { ...(v.state.player.wardrobe ?? {}), glowcap_helm: 2, padded_mine_coat: 1, surefoot_boots: 1, tunic: 3, feather_cap: 2 };
      v.state.player.look = { ...v.state.player.look, hat: 'glowcap_helm', outer: 'padded_mine_coat' };
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  }
});
await page.reload();
await page.waitForTimeout(9000);
const cont = page.locator('button:visible').filter({ hasText: /Continue/ }).first();
if (await cont.count()) { await cont.tap(); await page.waitForTimeout(6000); }
const open = async () => {
  await page.evaluate(() => document.querySelector('#ui button[aria-label="Menu (M)"]')?.click());
  await page.waitForTimeout(800);
  await page.evaluate(() => [...document.querySelectorAll('#ui button')].find((e) => /^Wardrobe/.test((e.getAttribute('aria-label') ?? e.textContent ?? '').trim()))?.click());
  await page.waitForTimeout(2500);
};
await open();
await shot('1-open');
const m = await page.evaluate(() => ({
  mine: document.querySelector('.wd3d-mine')?.textContent,
  views: [...document.querySelectorAll('.wd3d-view')].map((e) => [e.textContent, Math.round(e.getBoundingClientRect().height), Math.round(e.getBoundingClientRect().right)]),
  vw: innerWidth,
}));
console.log(JSON.stringify(m));
const sp = page.locator('.wd3d-view').nth(1);
if (await sp.count()) { await sp.tap(); await page.waitForTimeout(1200); }
await shot('2-spares');
console.log(JSON.stringify(await page.evaluate(() => ({ cells: [...document.querySelectorAll('.wd3d-cell')].map((e) => e.getAttribute('aria-label')), info: document.querySelector('.wd3d-side .wd3d-info')?.textContent }))));
await page.locator('.wd3d-view').first().tap();
await page.waitForTimeout(800);
const boots = page.locator('.wd3d-cell[data-id="surefoot_boots"]').first();
if (await boots.count()) { await boots.tap(); await page.waitForTimeout(1800); }
await shot('3-boots');
console.log(JSON.stringify(await page.evaluate(() => ({ info: document.querySelector('.wd3d-side .wd3d-info')?.textContent, mine: document.querySelector('.wd3d-mine')?.textContent }))));
console.log('errors', log.length, log.slice(0, 4));
await b.close();
