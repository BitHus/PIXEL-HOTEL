// GUEST OF THE EVENING (22 Dec): every regular known, the wish in the bag; opens the register's Menu > More > Regulars, shoots the card,
// taps 'Give to <name>' and shoots the thanks + story. node e2e/tools/evening-guest-22dec.mjs <port> <outdir>   (VP=WxH, default 360x780)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5391';
const out = process.argv[3] ?? 'tools/out/evening-guest';
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const press = (l) => (touch ? l.tap() : l.click());
const report = {};
try {
  await page.goto(`http://localhost:${port}/three.html?e2e&stage=0`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await press(page.getByText('Open my tavern', { exact: true }));
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  report.view = await page.evaluate(async () => {
    const api = window.__ph3d.api;
    const s = api.state;
    const seen = { ...s.player.seen };
    for (const id of ['hob_wicket', 'maudie_fenn', 'tam_rook', 'bess_cobble', 'old_gorran', 'linnet_ash', 'brannoc_flint', 'nell_brackwater', 'odo_lantry', 'fenna_dibble']) seen[`regular:${id}`] = { count: 3, firstSeenAt: 1 };
    api.commit({ ...s, player: { ...s.player, seen, staged: false }, tavern: { ...s.tavern, open: false } });
    const v = await api.getEveningGuest();
    if (v) { const t = api.state; api.commit({ ...t, player: { ...t.player, materials: { ...t.player.materials, [v.item]: v.qty } } }); }
    return api.getEveningGuest();
  });
  const menu = page.locator('.menu-panel:visible');
  const register = await page.evaluate(() => {
    const { view, rig } = window.__ph3d;
    const till = view.items.find((i) => i.typeId === 'register');
    const p = view.topOf(till.uid).clone();
    p.y -= 0.2;
    return rig.toScreen(p);
  });
  if (touch) await page.touchscreen.tap(register.x, register.y);
  else await page.mouse.click(register.x, register.y);
  await menu.waitFor();
  await press(menu.locator('.tab-btn[aria-label="Menu"]'));
  for (const fold of ['.menu-more', '.regulars-fold']) if (!(await menu.locator(fold + '[open]').count())) await press(menu.locator(fold + ' > summary'));
  const card = menu.locator('.evening-guest');
  await card.locator('.evening-give').waitFor();
  await page.waitForTimeout(800);
  await card.scrollIntoViewIfNeeded();
  report.cardText = await card.innerText();
  report.box = await card.boundingBox();
  await page.screenshot({ path: `${out}/1-wish-${vw}.png` });
  await press(card.locator('.evening-give'));
  await card.locator('.evening-said').first().waitFor();
  await page.waitForTimeout(600);
  report.after = await card.innerText();
  report.state = await page.evaluate(() => {
    const s = window.__ph3d.api.state;
    return { keys: Object.entries(s.player.seen).filter(([k]) => /evening|regular_story/.test(k)), ledger: s.ledger.at(-1) };
  });
  await page.screenshot({ path: `${out}/2-given-${vw}.png` });
} catch (e) {
  report.fail = String(e);
  await page.screenshot({ path: `${out}/fail-${vw}.png` }).catch(() => {});
}
report.errors = errors;
console.log(JSON.stringify(report, null, 1));
await browser.close();
