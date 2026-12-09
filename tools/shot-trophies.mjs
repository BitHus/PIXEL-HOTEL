// TP3 headless check (coder, 9 Dec): the Book's Trophies tab with the flag ON by default, at 412x915 and 360x780.
// Usage: start the client dev server (cd client && npx vite --port 5379 --strictPort), then: node tools/shot-trophies.mjs 5379 <out dir>
// Per size: a NEW staged game (the Trophies tab must be hidden, no rows), then ?stage=0 (all open, like an older save) with the fish set
// filled through the e2e hook: the list, the ready row, Take, the taken row. Prints tab state, row counts and every console error.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5379';
const out = process.argv[3] ?? 'trophy-shots';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] });

async function newGame(page, query) {
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e${query}`);
  await page.waitForTimeout(3000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(800);
  }
  await page.waitForTimeout(3500);
}

const openBook = async (page) => {
  await page.locator('.gm3d-tile[data-tile="book"]').first().dispatchEvent('click');
  await page.waitForTimeout(800);
};
const trophyTab = (page) => page.locator('.tab-btn[aria-label="Trophies"]').first();

for (const [name, w, h] of [['412x915', 412, 915], ['360x780', 360, 780]]) {
  // 1. A new staged game: the tab waits for its ladder step.
  {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await newGame(page, '');
    await openBook(page);
    const rows = await page.evaluate(async () => (await window.__ph3d.api.getTrophies()).length);
    const hidden = (await trophyTab(page).count()) === 0 || (await trophyTab(page).isHidden());
    console.log(name, 'staged new game: trophy tab hidden', hidden, 'rows', rows);
    await page.screenshot({ path: `${out}/staged-book-${name}.png` });
    if (errors.length) console.log(name, 'staged errors', errors);
    await ctx.close();
  }
  // 2. All open (?stage=0), the fish set filled: ready row, Take, taken.
  {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await newGame(page, '&stage=0');
    await page.evaluate(async () => {
      const t = await import('/@fs/C:/Users/ajren/PIXEL-HOTEL/shared/src/trophies.ts');
      const api = window.__ph3d.api;
      const s = api.state;
      const seen = { ...s.player.seen };
      for (const id of t.trophyMembers(t.getTrophySet('fish'))) seen[id] = { count: 1, firstSeenAt: 1 };
      api.commit({ ...s, player: { ...s.player, seen } });
    });
    await openBook(page);
    const tab = trophyTab(page);
    console.log(name, 'open: trophy tab visible', (await tab.count()) > 0 && (await tab.isVisible()));
    await tab.dispatchEvent('click');
    await page.waitForTimeout(800);
    const rows = await page.evaluate(async () => (await window.__ph3d.api.getTrophies()).map((r) => `${r.id}:${r.state}`));
    console.log(name, 'rows', rows.length, rows.slice(0, 4).join(' '));
    await page.screenshot({ path: `${out}/trophies-list-${name}.png` });
    // Overflow check: any element in the open panel wider than the screen.
    const wide = await page.evaluate((vw) => [...document.querySelectorAll('.trophy-list *')].filter((e) => e.getBoundingClientRect().right > vw + 1).map((e) => e.className).slice(0, 5), w);
    console.log(name, 'wider than screen', JSON.stringify(wide));
    const take = page.locator('.trophy-list button:has-text("Take")').first();
    if (await take.count()) {
      await take.dispatchEvent('click');
      await page.waitForTimeout(1200);
    }
    const after = await page.evaluate(async () => (await window.__ph3d.api.getTrophies()).find((r) => r.id === 'fish')?.state);
    const inBag = await page.evaluate(() => window.__ph3d.api.state.items.filter((i) => i.typeId === 'trophy_fish').length);
    console.log(name, 'after Take: fish', after, 'trophy_fish items', inBag, 'gems', await page.evaluate(() => window.__ph3d.api.state.player.wallet.gems));
    await page.screenshot({ path: `${out}/trophies-taken-${name}.png` });
    if (errors.length) console.log(name, 'open errors', errors);
    await ctx.close();
  }
}
await browser.close();
