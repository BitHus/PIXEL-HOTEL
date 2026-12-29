// The picture over the sellers on a phone (360x780): walks to each seller and takes the bubble, now and with other pictures in it.
// node e2e/_winkel78.mjs <base url> <out dir>
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
const [base, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: 'block' });
await ctx.routeWebSocket(/.*/, (ws) => ws.close());
await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
const wait = (ms) => page.waitForTimeout(ms);
await page.goto(`${base}/three.html?e2e&stage=0&hour=12&carnival=1`, { timeout: 180000 });
await page.waitForSelector('.cm3d-go', { timeout: 90000 }).catch(() => {});
const name = page.getByLabel('Display name');
if (await name.count()) { await name.fill('Robin'); await page.getByText('Open my tavern').first().click().catch(() => {}); }
await page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 });
await wait(4000);
const OLD = '/src/assets/ui/icons/purse.png';
const OTHER = { b: '/src/assets/sprites/icons/market_stall.png', c: '/src/assets/sprites/icons/market_scales.png' };
const pos = {};
const PLACES = [['square', /^stall:/], ['beach', /^nella$/], ['carnival', /^booth:prizes$/]];
for (const [place, want] of PLACES) {
  await page.evaluate((p) => { const s = window.__ph3d.places; void (p === 'square' ? s.square()?.enter('tavern') : p === 'beach' ? s.enterBeach() : s.enterCarnival()); }, place);
  await wait(7000);
  const ids = await page.evaluate((re) => window.__ph3d.nearCue.all.filter((c) => new RegExp(re).test(c.id)).map((c) => c.id), want.source);
  console.log(place, ids.join(' '));
  for (const id of ids) {
    await page.evaluate((i) => { const h = window.__ph3d; const c = h.nearCue.all.find((x) => x.id === i); h.me.place ? h.me.place({ x: c.x * 32, y: c.z * 32 }) : h.me.follow([{ ...h.me.pos }, { x: c.x * 32, y: c.z * 32 }], null, true); }, id);
    let on = false;
    for (let i = 0; i < 60 && !on; i++) { await wait(300); on = await page.evaluate((x) => { const l = window.__ph3d.nearCue.lit; return l?.id === x && l.bubble; }, id); }
    if (!on) console.log('  no bubble', id, JSON.stringify(await page.evaluate(() => [window.__ph3d.nearCue.lit, window.__ph3d.me.pos])));
    await wait(700);
    const n = id.replace(/\W/g, '_');
    await page.screenshot({ path: `${out}/a-${n}.png` });
    if (on && ['stall:seed_barrow', 'stall:loose_thread', 'stall:hoop_stave'].includes(id)) {
      for (const [k, url] of Object.entries({ oud: OLD, ...OTHER })) {
        await page.evaluate(async (u) => { for (const m of document.querySelectorAll('.nc-bubble.on img')) { m.parentElement.style.setProperty('--nc', u.includes('purse') ? '36px' : '44px'); m.src = u; await m.decode().catch(() => {}); } }, url);
        await page.screenshot({ path: `${out}/${k}-${n}.png` });
        console.log('  ', k, await page.evaluate(() => { const r = document.querySelector('.nc-bubble.on')?.getBoundingClientRect(); return r ? [r.x, r.y] : null; }));
      }
    }
    pos[n] = await page.evaluate(() => { const r = document.querySelector('.nc-bubble.on')?.getBoundingClientRect(); return r ? [r.x + r.width / 2, r.y + r.height / 2] : null; });
    console.log('  ', id, on, JSON.stringify(await page.evaluate(() => { const r = document.querySelector('.nc-bubble.on')?.getBoundingClientRect(); return r && [r.x, r.y]; })));
  }
}
writeFileSync(`${out}/pos.json`, JSON.stringify(pos));
await b.close();
