// P24-1 to P24-6 (24 Dec) in the real game at 360 x 780. node e2e/tools/playfix-24dec.mjs <port> <outdir> [crypt,square,beach,cellar]  (VP=WxH)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const [port = '5487', out = 'tools/out/playfix/shots', only = 'crypt,square,beach,cellar'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const open = async (guide, summer) => {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('ERROR', String(e)));
  await page.routeWebSocket(/.*/, () => {});
  if (summer) await page.addInitScript(() => { const real = Date.now, d = Date.UTC(2026, 6, 15, 12) - real(); Date.now = () => real() + d; });
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  if (!guide) await page.addInitScript(() => localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] })));
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0&hour=17`);
  await page.waitForTimeout(4000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  const go = page.locator('button:has-text("Open my tavern")').first();
  if (await go.count()) await go.click().catch(() => {});
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  if (!guide) await page.evaluate(() => { const { api } = window.__ph3d, s = api.state; api.commit({ ...s, player: { ...s.player, staged: false, level: 20, wallet: { ...s.player.wallet, gems: 90000 } } }); });
  return page;
};
const shot = (page, n) => page.screenshot({ path: `${out}/${n}-${vw}.png` });
const box = (page, sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible').map((e) => { const r = e.getBoundingClientRect(); return [e.className.slice(0, 40), Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom), e.scrollWidth - e.clientWidth]; }), sel);

if (only.includes('crypt')) {
  const page = await open();
  await page.evaluate(() => void window.__ph3d.crypt.askEnter());
  await page.waitForTimeout(1200);
  await shot(page, 'p1-crypt-entry');
  console.log('P24-1 buttons', JSON.stringify(await box(page, '.crypt-entry .confirm-buttons .btn')), 'panel', JSON.stringify(await box(page, '.confirm-panel.crypt-entry')));
  for (let i = 0; i < 2; i++) { const y = page.locator('.confirm-yes').first(); if (await y.count()) await y.dispatchEvent('click'); await page.waitForTimeout(900); }
  await page.waitForFunction(() => window.__ph3d.crypt.active, null, { timeout: 20000 });
  await page.waitForTimeout(5000);
  const state = async (n) => console.log('P24-2', n, 'drawer', (await box(page, '.run-drawer')).length, 'discs', (await box(page, '.fb3d-btn')).length);
  const pill = page.locator('.run-bag-pill:visible');
  await state('shut');
  await pill.click(); await page.waitForTimeout(300);
  await state('open'); await shot(page, 'p2-bag-open');
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  await state('after Escape');
  await pill.click(); await page.waitForTimeout(200);
  await page.mouse.click(vw / 2, vh * 0.4); await page.waitForTimeout(200);
  await state('after a tap on the world'); await shot(page, 'p2-bag-shut');
  await page.context().close();
}
if (only.includes('square')) {
  const page = await open(true);
  await page.evaluate(() => void window.__ph3d.places.square().enter());
  // The guide's praise card is as tall as the frog's picture; a teaching step would hold the flag back.
  await page.evaluate(() => { const ui = document.getElementById('ui'), c = ui.classList, real = c.contains.bind(c); c.contains = (k) => k !== 'g2-teach' && real(k); document.querySelector('.g2').style.minHeight = '70px'; });
  // The flag of the day, asked for at the moment you arrive (as a new event does).
  await page.evaluate(async () => { const { announceEvent } = await import('/src/three/core/eventPennant3d.ts'); announceEvent({ kind: 'season', key: 'test', text: 'Midwinter Lights 2026 has begun' }); });
  await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 30000 });
  for (let i = 0; i < 34; i++) {
    const s = await page.evaluate(() => { const v = (q) => { const e = document.querySelector(q); return e && !e.hidden && e.getClientRects().length ? (({ top, bottom }) => [Math.round(top), Math.round(bottom)])(e.getBoundingClientRect()) : null; }; return { arriving: document.body.classList.contains('place-arriving'), flag: v('.evp3d'), flagText: document.querySelector('.evp3d')?.textContent, guide: v('.g2') }; });
    console.log('P24-3', i, JSON.stringify(s));
    if ([1, 3, 5, 7, 9, 12, 16, 20, 25, 30].includes(i)) await shot(page, `p3-square-${String(i).padStart(2, '0')}`);
    await page.waitForTimeout(500);
  }
  await page.context().close();
}
if (only.includes('beach')) for (const summer of [false, true]) {
  const page = await open(false, summer);
  await page.evaluate(() => void window.__ph3d.places.enterBeach());
  await page.waitForFunction(() => window.__ph3d.view.room.id === -130, null, { timeout: 30000 });
  await page.waitForTimeout(2500);
  for (let i = 0; i < 8; i++) {
    await shot(page, `p5-beach-${summer ? 'summer-' : ''}${i}`);
    await page.keyboard.down('c'); await page.waitForTimeout(450); await page.keyboard.up('c');
    await page.waitForTimeout(700);
  }
  await page.context().close();
}
if (only.includes('cellar')) {
  const page = await open();
  await page.evaluate(async () => { await window.__ph3d.api.buildCellar(); });
  await page.reload();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => void window.__ph3d.places.walkToDoor('tavern_to_cellar'));
  await page.waitForFunction(() => window.__ph3d.view.room.kind === 'cellar', null, { timeout: 20000 });
  await page.waitForTimeout(2000);
  await page.evaluate(() => window.__ph3d.panels.toggle?.('catalog') ?? window.__ph3d.panels.show?.('catalog'));
  await page.waitForTimeout(1500);
  await page.locator('.panel:not([hidden]) button', { hasText: 'Furniture' }).first().click();
  await page.waitForTimeout(900);
  await page.locator('.panel:not([hidden]) button', { hasText: /^\s*Tables/ }).first().click();
  await page.waitForTimeout(700);
  await page.locator('.panel:not([hidden])').getByText('Table', { exact: true }).first().click();
  await page.waitForTimeout(900);
  if (!(await page.locator('.confirm-panel').count())) await page.locator('.panel:not([hidden]) button', { hasText: /^Buy/ }).first().click().catch(() => {});
  await page.waitForTimeout(600);
  await shot(page, 'p6-card');
  console.log('P24-6 card', JSON.stringify(await page.locator('.confirm-panel').innerText()));
  await page.locator('.confirm-yes').first().click();
  await page.waitForTimeout(1500);
  await shot(page, 'p6-bought');
  console.log('P24-6 placing', await page.evaluate(() => window.__ph3d.build.placer.active), 'toast', JSON.stringify(await page.locator('.toast').allInnerTexts()));
  await page.context().close();
}
await browser.close();
