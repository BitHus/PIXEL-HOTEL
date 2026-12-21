// DEV: R21-PW-D a pack opens box by box, R21-PW-E a rare made thing's moment. Shots at 360 x 780 and 1000 x 700.
// Usage (dev server running): PORT=5881 OUT=<dir> node e2e/tools/pack-boxes-22dec.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5881';
const OUT = process.env.OUT ?? 'test-results/pack-boxes';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const F = (kind, id, name, rank, isNew = false, copies = 0) => ({ kind, id, name, rank, isNew, copies });
const BLOCKS = [F('material', 'dirt', 'Dirt block', 'common'), F('material', 'glass', 'Glass block', 'rare'), F('material', 'dirt', 'Dirt block', 'common'), F('material', 'quartz', 'Quartz block', 'ultra_rare'), F('material', 'hearthstar', 'Hearthstar block', 'legendary')];
const CLOTHES = [F('clothing', 'jerkin', 'Jerkin', 'rare', true, 1), F('clothing', 'tunic', 'Tunic', 'rare', false, 2), F('clothing', 'jerkin', 'Jerkin', 'rare', false, 2)];

for (const [tag, vp, reduced] of [['phone', { width: 360, height: 780 }, false], ['desktop', { width: 1000, height: 700 }, false], ['reduced', { width: 360, height: 780 }, true]]) {
  const page = await (await browser.newContext({ viewport: vp, hasTouch: tag !== 'desktop', deviceScaleFactor: 2, reducedMotion: reduced ? 'reduce' : 'no-preference' })).newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  page.on('console', (m) => m.type() === 'error' && console.error('console', m.text().slice(0, 300)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&stage=0`);
  const go = page.locator('button:has-text("Open my tavern")').first();
  await go.waitFor({ timeout: 90000 });
  await page.locator('input[type="text"], input:not([type])').first().fill('Tess');
  await go.dispatchEvent('click');
  await page.screenshot({ path: `${OUT}/${tag}-0-boot.png` });
  await page.waitForFunction(() => window.__ph3d?.surprise, null, { timeout: 90000 }).catch(async (e) => { await page.screenshot({ path: `${OUT}/${tag}-0-fail.png` }); throw e; });
  await page.waitForTimeout(3000);
  const show = (title, finds) => page.evaluate(async ({ title, finds }) => {
    const [{ openPackBoxes }, { gainIconUrl }] = await Promise.all([import('/src/ui/packBoxes.ts'), import('/src/ui/itemIcon.ts')]);
    window.__pbxDone = false;
    void openPackBoxes(document.getElementById('ui'), { title, finds, iconOf: (f) => gainIconUrl(f.id, f.rank) }).then(() => (window.__pbxDone = true));
  }, { title, finds });
  const fits = async (what) => {
    const r = await page.evaluate(() => {
      const p = document.querySelector('.pbx').getBoundingClientRect();
      const small = [...document.querySelectorAll('.pbx button')].map((b) => b.getBoundingClientRect()).filter((b) => b.width < 44 || b.height < 44).length;
      return { in: p.left >= 0 && p.top >= 0 && p.right <= innerWidth && p.bottom <= innerHeight, h: Math.round(p.height), small };
    });
    console.log(tag, what, JSON.stringify(r));
  };

  // 5 block parcels: closed, one by one, open all.
  await show('Common Blocks pack', BLOCKS);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${tag}-1-closed.png` });
  await fits('closed');
  if (!reduced) {
    await page.locator('.pbx-box').nth(0).click();
    await page.waitForTimeout(700);
    await page.locator('.pbx-box').nth(3).click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${OUT}/${tag}-2-wiggle-gold.png` });
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${OUT}/${tag}-3-two-open.png` });
    await page.locator('.pbx-btn').click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${OUT}/${tag}-4-open-all-sparks.png` });
    await page.waitForTimeout(1200);
  }
  await page.screenshot({ path: `${OUT}/${tag}-5-all-open.png` });
  await fits('all open');
  console.log(tag, 'buttons:', await page.locator('.pbx button:not(.pbx-box)').allInnerTexts(), '| rows:', (await page.locator('.pbx-row').allInnerTexts()).map((t) => t.replace(/\n/g, ' ')).join(' / '));
  await page.locator('.pbx-done').click();
  console.log(tag, 'closed after Done:', await page.evaluate(() => window.__pbxDone && !document.querySelector('.pbx')));

  // 3 clothes parcels: NEW and Spare.
  await show('Rare Clothes pack', CLOTHES);
  await page.waitForTimeout(300);
  if (!reduced) {
    await page.screenshot({ path: `${OUT}/${tag}-6-clothes-closed.png` });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(900);
  }
  await page.screenshot({ path: `${OUT}/${tag}-7-clothes-open.png` });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);

  // The real flow: gems in, the confirm sheet, the parcels of a real roll.
  await page.evaluate(async () => {
    const { api, toast } = window.__ph3d;
    api.state = { ...api.state, player: { ...api.state.player, wallet: { ...api.state.player.wallet, gems: 5000 } } };
    const [{ createPackFlow }, shared] = await Promise.all([import('/src/ui/packOpening.ts'), import('/@id/@pixel-hotel/shared')]);
    const ui = document.getElementById('ui');
    const pack = shared.getPack('rare_blocks');
    if (!pack) throw new Error('no pack');
    window.__flow = createPackFlow({ ui, api, popups: { show() {} }, toast, wear() {}, refresh: async () => {} });
    void window.__flow.open(pack);
  }).catch((e) => console.log(tag, 'real flow not started:', e.message.split('\n')[0]));
  await page.waitForTimeout(500);
  if (await page.locator('.confirm-panel button:has-text("Open")').count()) {
    await page.screenshot({ path: `${OUT}/${tag}-8-real-confirm.png` });
    const before = await page.evaluate(() => window.__ph3d.api.state.player.wallet.gems);
    await page.locator('.confirm-panel button:has-text("Open")').click();
    await page.waitForSelector('.pbx');
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/${tag}-9-real-parcels.png` });
    console.log(tag, 'real: gems', before, '->', await page.evaluate(() => window.__ph3d.api.state.player.wallet.gems), 'parcels', await page.locator('.pbx-box').count(), 'ledger', await page.evaluate(() => window.__ph3d.api.state.ledger.at(-1).reason));
    if (!reduced) await page.locator('.pbx-btn').click();
    await page.waitForTimeout(1300);
    await page.screenshot({ path: `${OUT}/${tag}-10-real-open.png` });
    await page.locator('.pbx-done').click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${OUT}/${tag}-11-real-after.png` });
  }

  // R21-PW-E: a made rare thing.
  for (const [n, id, nm, rank] of [['12', 'quartz', 'Quartz block', 'ultra_rare'], ['13', 'hearthstar', 'Hearthstar block', 'legendary']]) {
    await page.evaluate(async ({ id, nm, rank }) => {
      const [{ showMade }, { gainIconUrl }] = await Promise.all([import('/src/ui/packBoxes.ts'), import('/src/ui/itemIcon.ts')]);
      void showMade(document.getElementById('ui'), { name: nm, rank, icon: gainIconUrl(id, rank), line: 'It is in your bag.' });
    }, { id, nm, rank });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${OUT}/${tag}-${n}-made-${rank}.png` });
    await fits('made');
    await page.locator('.pbx-done').click();
  }
  await page.context().close();
}
await browser.close();
