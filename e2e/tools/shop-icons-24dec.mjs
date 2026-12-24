// DEV: every place where something is bought or previewed, with a picture audit: what each <img> shows and whether its picture pixels are whole
// screen pixels. node e2e/tools/shop-icons-24dec.mjs <port> <outDir> <tag>   (your own dev server)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const [port, OUT, tag = 'before'] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: 'block' });
await ctx.routeWebSocket(/.*/, (ws) => ws.close());
await ctx.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const page = await ctx.newPage();
page.on('pageerror', (e) => console.error('pageerror', e.message));
await page.goto(`http://localhost:${port}/three.html?e2e&stage=0&hour=12&notitle`, { timeout: 120000 });
await page.getByLabel('Display name').fill('Tess', { timeout: 90000 });
await page.getByText('Open my tavern', { exact: true }).dispatchEvent('click');
await page.waitForFunction(() => window.__ph3d?.places, null, { timeout: 120000 });
await page.waitForTimeout(3000);
await page.evaluate(() => {
  const a = window.__ph3d.api, s = a.state;
  a.commit({ ...s, player: { ...s.player, wallet: { ...s.player.wallet, gems: 9000 }, level: 10, staged: false, materials: { ...s.player.materials, wood: 30, stone: 20, shell: 30, driftwood: 20 } } });
});

const audit = (root) => page.evaluate((sel) => {
  const seen = new Map();
  for (const img of document.querySelectorAll(`${sel} img`)) {
    const r = img.getBoundingClientRect();
    if (!r.width || !img.naturalWidth) continue;
    const cs = getComputedStyle(img);
    const scale = parseFloat(cs.scale) || 1;
    const bw = (img.offsetWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) * scale;
    const bh = (img.offsetHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)) * scale;
    const k = cs.objectFit === 'contain' ? Math.min(bw / img.naturalWidth, bh / img.naturalHeight) : bw / img.naturalWidth;
    const px = +(k * devicePixelRatio).toFixed(3);
    const src = img.src.startsWith('data:') ? 'code' : img.src.split('/').slice(-2).join('/').split('?')[0];
    const whole = Math.abs(px - Math.round(px)) < 0.02;
    const key = `${img.className || img.parentElement.className}|${img.naturalWidth}x${img.naturalHeight}|${px}|${cs.imageRendering}|${src.startsWith('code') ? 'code' : 'png'}`;
    const e = seen.get(key) ?? { n: 0, whole, ex: src };
    e.n++;
    seen.set(key, e);
  }
  return [...seen].map(([k, v]) => `${k} x${v.n}${v.whole ? '' : ' NOT-WHOLE'} ${v.ex}`);
}, root);
const shot = async (name, sel) => {
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/${tag}-${name}.png` });
  console.log(`== ${name}\n  ${(await audit(sel)).join('\n  ')}`);
};
const js = (f, a) => page.evaluate(f, a);
const click = async (sel) => { const l = page.locator(sel).filter({ visible: true }).first(); if (!(await l.count())) return false; await l.dispatchEvent('click'); await page.waitForTimeout(500); return true; };
const closeAll = async () => {
  for (let i = 0; i < 5; i++) {
    if (await click('.confirm-buttons .quiet')) continue;
    if (!(await click('.confirm-panel .panel-close, .panel:not([hidden]) .panel-close'))) break;
  }
};
const step = async (name, f) => { try { await f(); } catch (e) { console.log(`== ${name} FAILED ${e.message.split('\n')[0]}`); } await closeAll(); };

await step('catalog', async () => {
  await js(() => window.__ph3d.panels.show('catalog'));
  await shot('catalog', '.catalog-panel');
  for (const id of ['Packs', 'Furniture', 'Floors & walls', 'Blocks', 'Seeds', 'Hats', 'First buys']) {
    await js(() => window.__ph3d.panels.show('catalog'));
    if (!(await click(`.catalog-panel .hub-tile:has-text("${id}")`))) { console.log('no tile', id, await js(() => [...document.querySelectorAll('.catalog-panel .hub-tile')].map((e) => JSON.stringify(e.dataset) + e.textContent.slice(0, 20)))); continue; }
    await shot(`catalog-${id}`, '.catalog-panel');
    if (await click('.catalog-panel .shop-card:not(:disabled)')) { if (await page.locator('.confirm-panel').count()) await shot(`catalog-${id}-ask`, '.confirm-panel'); await click('.confirm-buttons .quiet'); }
    await closeAll();
  }
});
await step('midwinter', async () => {
  await js(() => window.__ph3d.panels.show('catalog'));
  await click('.catalog-panel .hub-tile:has-text("Midwinter")');
  await shot('midwinter', '.midwinter-panel');
});
await step('wardrobe', async () => { await js(() => window.__ph3d.panels.show('wardrobe')); await shot('wardrobe', '.panel:not([hidden])'); });
await step('square', async () => {
  await js(() => window.__ph3d.places.square().enter());
  await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 60000 });
  await page.waitForTimeout(2000);
});
for (const id of ['seed_barrow', 'plank_peg', 'chip_chisel', 'loose_thread', 'square_anvil', 'odd_shelf', 'parcel_counter', 'hook_kettle']) {
  await step(id, async () => {
    await js((s) => window.__ph3d.places.square().talk(s), id);
    await page.waitForSelector('.stall-head', { timeout: 30000 });
    await shot(`stall-${id}`, '.stall-panel');
    if (await click('.stall-panel .shop-card:not(:disabled):not(.stall-pack)')) {
      if (await page.locator('.confirm-panel').count()) await shot(`stall-${id}-ask`, '.confirm-panel');
      await click('.confirm-buttons .quiet');
    }
    if (await click('.stall-panel .stall-pack')) { await js(() => document.querySelector('.stall-packs')?.scrollIntoView({ block: 'start' })); await shot(`stall-${id}-pack`, '.stall-panel'); }
  });
}
await step('pack-buy', async () => {
  await js(() => window.__ph3d.places.square().talk('parcel_counter'));
  await page.waitForSelector('.stall-head', { timeout: 30000 });
  await click('.stall-panel .pack-card button.primary, .stall-panel .pack-card button:has-text("Buy"), .stall-panel .pack-card button:has-text("Open")');
  if (await page.locator('.confirm-panel').count()) { await shot('pack-ask', '.confirm-panel'); await click('.confirm-yes'); }
  await page.waitForTimeout(2500);
  await shot('pack-open', 'body');
});
await browser.close();
