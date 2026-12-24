// The reward chest in the real game: a catch card per rank and an opened chest per tier, 360 x 780 and 1280 x 800.
// node e2e/tools/playui-24dec.mjs <port> <outdir>
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const [port = '5931', out = 'tools/out/playui'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
for (const [w, h] of [[360, 780], [1280, 800]]) {
  const touch = w < 700;
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 })).newPage();
  page.on('pageerror', (e) => console.log('pageerror', String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  await page.goto(`http://127.0.0.1:${port}/three.html?notitle&e2e&stage=0`);
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.surprise, null, { timeout: 60000 });
  await page.waitForTimeout(3500);
  for (const [tier, source] of [['bronze', 'mine_pouch'], ['silver', 'fish_chest'], ['gold', 'fish_chest'], ['diamond', 'mine_pouch']]) {
    await page.evaluate(([t, s]) => window.__ph3d.surprise.test(t, s), [tier, source]);
    await page.waitForFunction(() => window.__ph3d.surprise.showing, null, { timeout: 20000 });
    await page.waitForFunction(() => document.querySelector('.surprise-card:not([hidden])'), null, { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${out}/chest-${tier}-${w}.png` });
    if (tier === 'diamond') { await page.evaluate(() => document.querySelector('.surprise-card .sc-btn')?.click()); await page.waitForTimeout(300); await page.screenshot({ path: `${out}/chest-odds-${w}.png` }); }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(700);
  }
  // The catch card's own markup (catchShow3d.ts) per rank.
  for (const rank of ['common', 'rare', 'ultra_rare', 'legendary']) {
    await page.evaluate((r) => {
      document.querySelector('.catch-show')?.remove();
      const d = document.createElement('div');
      d.className = `ui-panel catch-show rk-card-${r}`;
      d.style.setProperty('--rank-color', { common: '#733e39', rare: '#0099db', ultra_rare: '#b55088', legendary: '#feae34' }[r]);
      const icon = document.querySelector('.hotbar img')?.src ?? '';
      d.innerHTML = `<div class="catch-pic"><img alt="" src="/src/assets/sprites/icons/stripe_pike.png"></div><div class="catch-words"><div class="catch-rank">${{ common: 'Common', rare: 'Rare - new record!', ultra_rare: 'Ultra rare - first catch!', legendary: 'LEGENDARY! - first catch!' }[r]}</div><div class="catch-name">Moonscale eel</div><div class="catch-stats"><span class="catch-stars">★★☆ </span>88 cm · 1.2 kg</div></div><button class="btn catch-tavern">To tavern</button><div class="catch-more"><div class="catch-extra">New in your Book (2 of 22 here)</div><div class="catch-supper">Cook now: Grilled perch</div></div><button class="btn primary catch-again">Cast again</button>`;
      document.querySelector('#ui').append(d);
      void icon;
    }, rank);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${out}/catch-${rank}-${w}.png` });
  }
}
await browser.close();
