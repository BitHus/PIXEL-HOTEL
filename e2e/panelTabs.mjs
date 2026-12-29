// PANEL TABS ON A PC (tester 29 Dec: the Workshop's Forge tab lay under the Worlds globe). Opens every panel at 1280, 1440 and 1920 px, opens
// each of its tabs and checks that a click on every tab and on Close lands on that button. Exit 1 when one is covered or off the screen.
// Run: cd client && npx vite --port 5488, then node e2e/panelTabs.mjs [baseUrl] [folder for Workshop shots]
import { chromium } from 'playwright';
const base = process.argv[2] ?? 'http://127.0.0.1:5488';
const out = process.argv[3];
let failed = 0;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
p.setDefaultTimeout(120000);
await p.routeWebSocket(/.*/, () => {});
await p.addInitScript(() => { localStorage.setItem('ph3d:updateLettersOff', '1'); localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] })); });
await p.goto(`${base}/three.html?e2e&stage=0&notitle&hour=14`, { timeout: 110000 });
await p.getByLabel('Display name').fill('Tess', { timeout: 100000 });
await p.getByText('Open my tavern', { exact: true }).dispatchEvent('click');
await p.waitForFunction(() => window.__ph3d?.view?.room.kind === 'shop', null, { timeout: 100000 });
await p.waitForTimeout(3000);
const names = ['catalog', 'workshop','book','quests','skills','stall','settings','worlds','room','taps','bag','avatar','cooking','brewing','townMap','travel','online','wardrobe','carnivalPrize','ledger','squareBoard','casks','stash'];
for (const [w, h] of [[1280,800],[1440,900],[1920,1080]]) {
  await p.setViewportSize({ width: w, height: h });
  await p.waitForTimeout(800);
  for (const n of names) {
    await p.evaluate((n) => { try { __ph3d.panels.close(); __ph3d.panels.show(n); } catch {} }, n);
    await p.waitForTimeout(1500); // the station sheets slide up first
    const count = await p.evaluate(() => __ph3d.panels.openEl?.querySelectorAll('.panel-tabs .tab-btn').length ?? -1);
    let bad = [];
    for (let i = 0; i < Math.max(count, 1); i++) {
      const r = await p.evaluate(async (i) => {
        const el = __ph3d.panels.openEl; if (!el) return ['no panel'];
        const t = el.querySelectorAll('.panel-tabs .tab-btn');
        t[i]?.click(); await new Promise(r => setTimeout(r, 350));
        const res = [];
        for (const [k, q] of [...t, el.querySelector('.panel-close')].entries()) {
          if (!q || q.hidden) continue; q.scrollIntoView({ block: 'nearest', inline: 'nearest' }); // a long row (the Book) scrolls
          const c = q.getBoundingClientRect(); if (!c.width) continue;
          for (const f of [0.15, 0.5, 0.85]) { const x = document.elementFromPoint(c.left + c.width * f, c.top + c.height * 0.5);
            if (!x || !(x === q || q.contains(x))) res.push(`open${i} tab${k}@${f} under ${x?.closest('button')?.title || x?.className || x?.tagName} at ${Math.round(c.left)},${Math.round(c.top)}`); }
        }
        return res;
      }, i);
      bad.push(...r);
      if (out && n === 'workshop' && (i === 0 || i === count - 1)) await p.screenshot({ path: `${out}/workshop-${w}-${i}.png` });
    }
    if (out && bad.length && count >= 0) await p.screenshot({ path: `${out}/${n}-${w}.png` });
    if (count >= 0) failed += bad.length;
    console.log(w, n, 'tabs', count, bad.length ? bad.slice(0, 8).join(' | ') : 'ok');
  }
}
await b.close(); process.exit(failed ? 1 : 0);
