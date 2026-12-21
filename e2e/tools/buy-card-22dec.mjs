// DEV: R21-GT-3, the one card order for everything you buy: stall rows, catalog cards + info bar, the feast stall and every confirm card.
// Usage: PORT=5817 OUT=<folder> W=360 H=780 node e2e/tools/buy-card-22dec.mjs <tag>   (a dev server must run on PORT)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const tag = process.argv[2] ?? 'before';
const PORT = process.env.PORT ?? '5817';
const OUT = process.env.OUT ?? 'test-results/buycard';
const W = Number(process.env.W ?? 360);
const H = Number(process.env.H ?? 780);
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: W < 700, deviceScaleFactor: W < 700 ? 2 : 1 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.error('pageerror', e.message));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&season=midwinter&stage=0`);
await page.waitForFunction(() => window.__ph3d || document.querySelector('input'), null, { timeout: 120000 });
await page.waitForTimeout(3000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
const open = page.locator('button:has-text("Open my tavern")').first();
if (await open.count()) await open.dispatchEvent('click');
await page.waitForFunction(() => window.__ph3d?.places, null, { timeout: 120000 });
await page.waitForTimeout(5000);

const shot = async (n) => {
  await page.waitForTimeout(700);
  // software WebGL sometimes drops its context: that notice is not part of the card
  await page.addStyleTag({ content: '#graphics-paused { display: none !important; }' });
  await page.screenshot({ path: `${OUT}/${tag}-${W}-${n}.png` });
};
/** Boxes inside the card that stick out of it, overlap each other, or buttons under 44 px. */
const audit = async (n, root, parts) => {
  const r = await page.evaluate(([sel, partSel]) => {
    const out = [];
    for (const box of document.querySelectorAll(sel)) {
      if (!box.offsetParent) continue;
      const b = box.getBoundingClientRect();
      const kids = [...box.querySelectorAll(partSel)].filter((k) => k.getClientRects().length > 0);
      const rects = kids.map((k) => [k.className.split(' ')[0], k.getBoundingClientRect()]);
      for (const [c, k] of rects) if (k.left < b.left - 1 || k.right > b.right + 1) out.push(`${c} sticks out`);
      for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
        if (kids[i].contains(kids[j]) || kids[j].contains(kids[i])) continue;
        const [p, q] = [rects[i][1], rects[j][1]];
        const w = Math.min(p.right, q.right) - Math.max(p.left, q.left);
        const h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
        if (w > 1 && h > 1) out.push(`${rects[i][0]} x ${rects[j][0]} (${Math.round(w)}x${Math.round(h)}) in "${box.textContent.slice(0, 24)}"`);
      }
      for (const k of box.querySelectorAll('button')) {
        const s = k.getBoundingClientRect();
        if (s.width > 0 && s.height < 43.5) out.push(`button "${k.textContent}" ${Math.round(s.height)} px`);
      }
    }
    return out;
  }, [root, parts]);
  console.log(n, r.length ? JSON.stringify([...new Set(r)].slice(0, 12)) : 'ok');
};
const CARD = '.shop-card-icon, .shop-card-name, .catalog-price, .shop-card-own, .shop-card-short, .shop-card-buy, .shop-card-owned, .stall-from';
const CONFIRM = '.confirm-icon, .catalog-name, .buy-rank, .catalog-sub, .buy-where, .catalog-price, .buy-have, .slip, .confirm-buttons button';
const confirmShot = async (n) => {
  const ok = await page.waitForSelector('.confirm-panel', { timeout: 5000 }).then(() => true, () => false);
  if (!ok) return console.log(n, 'NO CONFIRM CARD');
  await shot(n);
  await audit(n, '.confirm-panel', CONFIRM);
  const cut = await page.evaluate(() => {
    const w = document.querySelector('.confirm-what');
    return [w.clientHeight, w.scrollHeight, [...document.querySelector('.confirm-panel').innerText.split('\n')].join(' | ')];
  });
  console.log('   ', cut[0] < cut[1] ? `SCROLLS ${cut[0]}/${cut[1]}` : 'fits', cut[2]);
  await page.locator('.confirm-buttons .quiet').dispatchEvent('click');
  await page.waitForTimeout(300);
};

// one bar piece in the bag next to the six that stand in the tavern: the longest "Have 7 (6 placed)"
await page.evaluate(() => window.__ph3d.api.buyCatalog('bar'));
// the feast stall
await page.evaluate(() => window.dispatchEvent(new CustomEvent('pb-hub-event', { detail: 'midwinter' })));
await shot('01-feast');
await page.evaluate(() => { const b = document.querySelector('.mw-stall-buy'); b.disabled = false; b.click(); });
await confirmShot('02-feast-confirm');
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

// the catalog
const openCat = async (path) => {
  await page.evaluate(() => { const p = document.querySelector('.catalog-panel'); if (!p?.offsetParent) document.querySelector('button[aria-label="Catalog"]')?.click(); });
  await page.waitForTimeout(700);
  await page.evaluate((t) => window.dispatchEvent(new CustomEvent('catalog-tab', { detail: t })), path);
  await page.waitForTimeout(700);
};
let i = 3;
for (const [tab, id] of [['shop', 'stool'], ['home', 'chair'], ['decor', null], ['blocks', null], ['seeds', null], ['clothes', null], ['packs', null]]) {
  await openCat(tab);
  // A group page: step into its first tile.
  await page.evaluate(() => { if (!document.querySelector('.catalog-panel .hub-card')) document.querySelector('.catalog-panel .hub-tile')?.click(); });
  await page.waitForTimeout(500);
  await page.evaluate((want) => {
    const c = (want && document.querySelector(`.catalog-panel .hub-card[data-id="${want}"]`)) || document.querySelector('.catalog-panel .hub-card:not(.owned)');
    c?.click();
    c?.scrollIntoView({ block: 'center' });
  }, id);
  const n = String(i++).padStart(2, '0');
  await shot(`${n}-cat-${tab}`);
  await audit(`cat-${tab}`, '.catalog-panel .hub-card', CARD);
  await page.evaluate(() => { const b = document.querySelector('.catalog-panel .hub-info-act') ?? document.querySelector('.catalog-panel .pack-open'); if (b) { b.disabled = false; b.click(); } });
  await confirmShot(`${n}-cat-${tab}-confirm`);
}
await page.keyboard.press('Escape');
await page.evaluate(() => document.querySelector('.catalog-panel .panel-close')?.click());

// the stalls
await page.evaluate(() => window.__ph3d.places.square().enter());
await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 60000 });
await page.waitForTimeout(2500);
i = 20;
for (const id of ['seed_barrow', 'plank_peg', 'chip_chisel', 'loose_thread', 'square_anvil', 'odd_shelf', 'parcel_counter', 'hook_kettle', 'bolt_bobbin']) {
  await page.evaluate((s) => window.__ph3d.places.square().talk(s), id);
  await page.waitForFunction(() => document.querySelector('.stall-panel')?.offsetParent, null, { timeout: 40000 }).catch(() => {});
  const n = String(i++).padStart(2, '0');
  await shot(`${n}-stall-${id}`);
  await audit(`stall-${id}`, '.stall-panel .shop-card', CARD);
  await page.evaluate(() => { const b = document.querySelector('.stall-panel .shop-card:not(.stall-pack):not(:disabled)') ?? document.querySelector('.stall-panel .pack-open'); if (b) { b.disabled = false; b.click(); } });
  await confirmShot(`${n}-stall-${id}-confirm`);
  await page.evaluate(() => document.querySelector('.stall-panel .panel-close')?.click());
  await page.waitForTimeout(400);
}
await browser.close();
