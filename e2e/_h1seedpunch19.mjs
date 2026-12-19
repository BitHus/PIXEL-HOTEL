// TESTER 19 DEC LIVE H1 probe: on the guide's 'punch' step with turnip seeds in hand, the land's Action button says Punch and punches
// the marked block. node e2e/_h1seedpunch19.mjs port W H outdir
import { chromium } from 'playwright';
const [port = '5291', Ws = '412', Hs = '915', OUT = '.'] = process.argv.slice(2);
const W = +Ws, H = +Hs;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
await ctx.routeWebSocket(/.*/, (ws) => ws.close());
await ctx.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  const k = 'ph3d:pixel-hotel.guide-v2';
  const g = JSON.parse(localStorage.getItem(k) ?? 'null');
  if (g && !sessionStorage.getItem('h1')) {
    g.done = [...new Set([...(g.done ?? []), 'walk', 'turn', 'enter_tavern', 'pour', 'brew', 'land_walk', 'plant_turnip'])];
    localStorage.setItem(k, JSON.stringify(g));
    sessionStorage.setItem('h1', '1');
  }
});
const page = await ctx.newPage();
const e = (f, a) => page.evaluate(f, a);
const boot = async () => {
  await page.waitForTimeout(4000);
  if (await page.getByLabel('Display name').count()) {
    await page.getByLabel('Display name').fill('Tess');
    await page.getByText('Open my tavern').click();
  }
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 60000 });
  await page.waitForTimeout(5000);
};
await page.goto(`http://localhost:${port}/three.html?e2e&square=0`);
await boot();
await page.reload();
await boot();
console.log('guide', await e(() => localStorage.getItem('ph3d:pixel-hotel.guide-v2')));
await e(() => window.__ph3d.realm.askEnter());
await page.waitForTimeout(9000);
await e(() => window.__ph3d.realm.e2e?.arrivalSkip?.());
await page.waitForTimeout(1500);
console.log('buy', JSON.stringify(await e(() => window.__ph3d.api.buySeeds('turnip_seed', 2))));
const slot = await e(async () => JSON.stringify((await window.__ph3d.api.getInventory()).seeds ?? null));
console.log('turnip slot', slot);
await e(() => window.__ph3d.blocks.select('turnip_seed'));
await page.waitForTimeout(1500);
const read = () => e(() => ({ label: document.querySelector('.rl3d-act .rl3d-label')?.textContent, tool: window.__ph3d.realm.e2e?.tool?.() ?? window.__ph3d.blocks.selected ?? null, none: document.querySelector('.rl3d-act')?.classList.contains('none'), mark: window.__ph3d.realm.e2e?.landMark?.(), card: document.querySelector('.g2-text')?.textContent }));
console.log('before walk', JSON.stringify(await read()));
// walk next to the mark: tap its screen point
const m = await e(() => { const r = window.__ph3d.realm.e2e; const c = r.landMark?.()?.cell; if (!c) return null; const s = r.screenOf(c.x, c.y, c.z, [0, 1, 0]); return [s.x, s.y]; });
console.log('mark at', m);
// walk onto the column beside the mark (tap the mark's top: with seeds a tap out of reach walks closer)
if (m) { await page.touchscreen.tap(m[0], m[1] + 30); await page.waitForTimeout(3000); }
console.log('near', JSON.stringify(await read()));
const before = await e(() => { const r = window.__ph3d.realm.e2e; const c = r.landMark?.()?.cell; return c ? r.kindAt(c.x, c.y, c.z) : null; });
for (let i = 0; i < 8; i++) { await e(() => document.querySelector('.rl3d-act')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await page.waitForTimeout(200); await e(() => document.querySelector('.rl3d-act')?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))); await page.waitForTimeout(450); }
console.log('mark kind before', before, 'guide', await e(() => JSON.parse(localStorage.getItem('ph3d:pixel-hotel.guide-v2')).done.includes('punch')), JSON.stringify(await read()));
await page.screenshot({ path: `${OUT}/h1-${W}-a.png` });
await b.close();
