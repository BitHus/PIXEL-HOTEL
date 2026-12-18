import { chromium } from 'playwright';
const PORT = process.argv[2] || '5611';
const OUT = 'C:/Users/ajren/pb-ui19-shots';
import fs from 'node:fs'; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const BASE = `http://127.0.0.1:${PORT}/three.html?e2e&stage=0`;
for (const [W, H] of [[360, 780], [412, 915]]) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 200)));
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  const shot = (n) => page.screenshot({ path: `${OUT}/${W}-${n}.png`, scale: 'css' });
  const dismiss = async () => { for (const t of ['Continue', 'Thanks', 'Got it', 'OK']) { const l = page.locator(`button:visible:has-text("${t}")`).first(); if (await l.count()) { await l.tap().catch(() => {}); await page.waitForTimeout(600); } } };
  await page.goto(BASE); await page.waitForTimeout(6000);
  if (await page.getByLabel('Display name').count()) { await page.getByLabel('Display name').fill('Tess'); await page.getByText('Open my tavern').click(); }
  await page.waitForTimeout(6000);
  await page.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.startsWith('ph3d:') && /save\.v\d+$/.test(x)); const j = JSON.parse(localStorage.getItem(k)); j.state.player.level = 12; j.state.player.xp = 99999; localStorage.setItem(k, JSON.stringify(j)); });
  await page.goto(BASE); await page.waitForTimeout(7000); await dismiss();
  await shot('tavern');
  for (const p of ['crypt', 'mine']) {
    await page.evaluate((p) => { void window.__ph3d[p].askEnter(); }, p); await page.waitForTimeout(1200);
    await shot(p + '-dialog');
    const m = await page.evaluate(() => { const e = document.querySelector('.confirm-panel'); if (!e) return null; const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: r.height, sh: e.scrollHeight, ch: e.clientHeight }; });
    console.log(W, p, JSON.stringify(m), 'vh', H);
    await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  }
  for (const id of ['bone', 'crystal', 'marble']) {
    await page.evaluate(async (id) => { const m = await import('/src/ui/itemCard.ts'); m.openItemCard(document.getElementById('ui'), id); }, id); await page.waitForTimeout(800);
    await shot('card-' + id);
    const m = await page.evaluate(() => { const e = document.querySelector('.item-card'); if (!e) return null; const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; });
    console.log(W, id, JSON.stringify(m));
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  }
  await ctx.close();
}
await b.close();
