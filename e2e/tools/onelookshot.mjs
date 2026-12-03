// ONE WORLD LOOK (ui lane U1/U2/U4, docs/ART-ONE-WORLD-LOOK.md): phone shots of HUD, Menu, Catalog, Bag and the name plate + toast case
// at 360x780 and 412x915. Usage: node e2e/tools/onelookshot.mjs <port> <outdir>   (dev server: npx vite --port <port> in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5231';
const out = process.argv[3] ?? 'test-results/onelook';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [w, h] of [
  [360, 780],
  [412, 915],
]) {
  const name = `${w}`;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
  await page.waitForTimeout(3000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(800);
  }
  await page.waitForTimeout(4000);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const S = (n) => page.screenshot({ path: `${out}/${name}-${n}.png` });
  const esc = async () => {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  };
  // HUD: pick the first hotbar slot that holds something so the name plate shows.
  // A new player has no stack in the hotbar: show the plate by hand over slot 2 (the layout is what is checked).
  const plate = () =>
    page.evaluate(() => {
      const p = document.querySelector('#ui .hotbar .hotbar-name');
      const s = document.querySelectorAll('#ui .hotbar .hotbar-slot')[1];
      if (!p || !s) return;
      p.textContent = 'Stone block x7';
      p.hidden = false;
      p.style.left = `${s.offsetLeft + s.offsetWidth / 2}px`;
    });
  await plate();
  await page.waitForTimeout(500);
  await S('01-hud');
  // Toast over the name plate (owner shot 45363).
  await page.evaluate(() => {
    const toast = document.querySelector('#ui .toast');
    if (!toast) return;
    toast.className = 'ui-hud toast toast-info';
    toast.innerHTML = '<span class="toast-text">Wait until the bobber goes under...</span>';
    toast.hidden = false;
  });
  await page.waitForTimeout(200);
  await S('02-toast');
  await page.evaluate(() => {
    const t = document.querySelector('#ui .toast');
    if (t) t.hidden = true;
  });
  await plate(); // it must never sit over an open panel
  await page.locator('#ui .gm3d-btn').first().dispatchEvent('click');
  await page.waitForTimeout(500);
  await S('03-menu');
  await esc();
  await plate();
  await page.locator('#ui button[aria-label^="Catalog"]').first().dispatchEvent('click');
  await page.waitForTimeout(800);
  await S('04-catalog');
  await esc();
  await page.keyboard.press('i');
  await page.waitForTimeout(800);
  await S('05-bag');
  // U5/U6: the Book (seeded: two found ores, the owner's shot ...55) and the Avatar panel's chip row.
  await page.keyboard.press('i');
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const a = window.__ph3d?.api;
    if (!a) return;
    const p = a.state.player;
    const t = Date.UTC(2026, 10, 30);
    const seen = { ...p.seen, copper_ore: { count: 9, firstSeenAt: t }, iron_ore: { count: 2, firstSeenAt: t }, wood: { count: 14, firstSeenAt: t } };
    a.state = { ...a.state, player: { ...p, seen } };
  });
  const tile = async (label) => {
    await page.locator('#ui .gm3d-btn').first().dispatchEvent('click');
    await page.waitForTimeout(400);
    await page.locator(`#ui .gm3d-tile[title^="${label}"], #ui .gm3d-tile:has-text("${label}")`).first().dispatchEvent('click');
    await page.waitForTimeout(800);
  };
  await tile('Book');
  await page.locator('#ui .panel:not([hidden]) .tab-btn[aria-label="Materials"]').first().dispatchEvent('click');
  await page.waitForTimeout(500);
  await S('06-book');
  await esc();
  await tile('Avatar');
  await S('07-avatar');
  await esc();
  const boxes = await page.evaluate(() =>
    ['.hud3d-pill', '.gm3d-btn', '.hotbar .slot', '.hotbar-name', '.toast', '.hud3d-col button', '.player-chip, .hud3d-chip']
      .map((sel) => {
        const e = [...document.querySelectorAll(`#ui ${sel}`)].find((x) => x.getBoundingClientRect().width > 0);
        if (!e) return `${sel} -`;
        const r = e.getBoundingClientRect();
        return `${sel} ${Math.round(r.width)}x${Math.round(r.height)} r=${getComputedStyle(e).borderRadius}`;
      })
      .join('\n '),
  );
  console.log(name, '\n', boxes);
  console.log(name, 'errors', errors.length, errors.slice(0, 3).join(' | '));
  await ctx.close();
}
await browser.close();
