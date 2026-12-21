// TOOLS 21 DEC packages B + C, one short look at 360x780. Dev server first: node e2e/_tools21b.mjs <port> <outdir>
import { chromium } from 'playwright';
const [port = '5397', OUT = '.'] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
await ctx.routeWebSocket(/.*/, (ws) => ws.close());
await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 300)));
const wait = (ms) => page.waitForTimeout(ms);
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png`, scale: 'css' });
await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&square=0`);
const name = page.getByLabel('Display name');
await name.waitFor({ timeout: 60000 }).catch(() => undefined);
if (await name.count()) {
  await name.fill('Tess');
  for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) { await page.getByText(t).first().tap().catch(() => undefined); await wait(800); }
}
await page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 });
await page.evaluate(() => document.getElementById('ui').classList.add('bag-used'));
await wait(3000);
const state = () => page.evaluate(() => { const g = window.__ph3d; return { room: g.view?.room.kind, held: g.me.c.held, gear: g.api.state.player.gear, bar: g.api.state.player.hotbar ?? g.api.state.hotbar, slots: [...document.querySelectorAll('.hotbar-slot')].map((s) => (s.dataset.tipItem ?? '-') + (s.classList.contains('selected') ? '*' : '')), toast: document.querySelector('.toast')?.textContent }; });
const say = async (n) => console.log(n, JSON.stringify(await state()));
await say('start');
await page.evaluate(() => window.__ph3d.places.openKind('lakeside'));
await wait(3500);
await say('park, no rod');
// The nearest water: ask the lake for a cast by a real tap on the water, searched from the middle of the screen.
const tapUntil = async (ok) => { for (const [x, y] of [[180, 330], [250, 330], [110, 330], [180, 260], [250, 260], [300, 380], [60, 380], [180, 210]]) { await page.touchscreen.tap(x, y); await wait(1200); if (await ok()) return [x, y]; } return null; };
const at = await tapUntil(async () => (await page.getByText('Take it').count()) > 0);
console.log('hint at', at);
if (at) { await page.locator('.toast-action').tap({ timeout: 3000 }); await wait(1200); }
await say('took rod'); await shot('2-rod-in-hand');
await page.evaluate(() => window.__ph3d.places.openKind('shop')); await wait(3500);
await say('tavern (hand empty, bar as before)');
await page.locator('.hotbar-bag').tap(); await wait(900);
const cell = page.locator('.inv3d-cell[data-id="starter_rod"]');
await cell.tap(); await wait(120); await cell.tap(); await wait(700);
await shot('3-card-in-tavern'); console.log('card:', await page.locator('.item-card').innerText().catch(() => 'NONE'));
await page.getByRole('button', { name: 'Go there' }).tap(); await wait(4500);
await say('went there'); await shot('4-back-in-park');
await page.evaluate(() => { window.__ph3d.api.state.player.level = 3; });
await page.evaluate(() => void (window.__ph3d.mine.askEnter())); await wait(900);
await page.locator('.toast-action').tap({ timeout: 3000 }); await wait(1200);
await say('took pickaxe'); await shot('6-mine-question');
const enter = page.getByRole('button', { name: 'Enter', exact: true });
if (await enter.count()) { await enter.tap(); await wait(4500); await say('in the mine'); await shot('7-mine'); }
await b.close();
