// GUEST OF THE EVENING, ONE MISSED WISH (22 Dec): every regular known, a wish heard yesterday still open; shoots the Worlds lines, the card with
// its 'No hurry' row, gives both and lists every toast (none may repeat the story step). node e2e/tools/evening-wishes-22dec.mjs <port> <outdir>   (VP=WxH, default 360x780)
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
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await press(page.getByText('Open my tavern', { exact: true }));
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  await page.evaluate(async () => {
    window.__texts = [];
    new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) { const t = (n.textContent ?? '').trim(); if (/told you|keepsake|likes you|friend now/.test(t) && t.length < 200) window.__texts.push(`${n.parentElement?.className ?? ''} | ${t}`); } }).observe(document.body, { childList: true, subtree: true });
    const api = window.__ph3d.api;
    const s = api.state;
    const seen = { ...s.player.seen };
    for (const id of ['hob_wicket', 'maudie_fenn', 'tam_rook', 'bess_cobble', 'old_gorran', 'linnet_ash', 'brannoc_flint', 'nell_brackwater', 'odo_lantry', 'fenna_dibble']) seen[`regular:${id}`] = { count: 3, firstSeenAt: 1 };
    api.commit({ ...s, player: { ...s.player, seen, staged: false }, tavern: { ...s.tavern, open: false } });
    const v = await api.getEveningGuest();
    const [id, kind, item] = v.kind !== 'crop' ? ['fenna_dibble', 'crop', 'carrot'] : ['brannoc_flint', 'mine', 'copper_ore'];
    const t = api.state;
    api.commit({ ...t, player: { ...t.player, seen: { ...t.player.seen, [`evening_open:${id}:${kind}:${item}`]: { count: 1, firstSeenAt: Date.now() - 86400000 } } } });
  });
  report.view = await page.evaluate(() => window.__ph3d.api.getEveningGuest());
  await page.evaluate(() => window.__ph3d.panels?.show?.('travel'));
  if (!(await page.locator('.travel-map:visible').count())) {
    await press(page.locator('button[aria-label*="Worlds"]:visible, button[title*="Worlds"]:visible').first());
  }
  await page.locator('.travel-map .tm-row .tm-wish').first().waitFor();
  await page.waitForTimeout(700);
  report.worlds = await page.locator('.travel-map .tm-row').allInnerTexts();
  await page.screenshot({ path: `${out}/1-worlds-${vw}.png` });
  await page.locator('.travel-map .tm-row .tm-wish').last().scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${out}/2-worlds-rows-${vw}.png` });
  const pin = report.view.missed.kind === 'mine' ? 'mine' : 'realm';
  await press(page.locator(`.travel-map .tm-pin[data-pin="${pin}"]`));
  await page.waitForTimeout(200);
  report.pick = await page.locator('.travel-map .tm-pick').innerText();
  await page.screenshot({ path: `${out}/3-worlds-pick-${vw}.png` });
  await page.locator('.travel-map .panel-close:visible, .travel-map [aria-label="Close"]:visible').first().click();
  await page.waitForTimeout(500);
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
  await card.locator('.evening-missed .evening-give').waitFor();
  await page.waitForTimeout(600);
  await card.scrollIntoViewIfNeeded();
  report.cardText = await card.innerText();
  await page.screenshot({ path: `${out}/4-card-${vw}.png` });
  await page.evaluate(async () => {
    const api = window.__ph3d.api;
    const v = await api.getEveningGuest();
    const t = api.state;
    api.commit({ ...t, player: { ...t.player, materials: { ...t.player.materials, [v.item]: v.qty, [v.missed.item]: v.missed.qty } } });
  });
  await press(menu.locator('.regulars-fold > summary'));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  if (touch) await page.touchscreen.tap(register.x, register.y);
  else await page.mouse.click(register.x, register.y);
  await menu.waitFor();
  await press(menu.locator('.tab-btn[aria-label="Menu"]'));
  for (const fold of ['.menu-more', '.regulars-fold']) if (!(await menu.locator(fold + '[open]').count())) await press(menu.locator(fold + ' > summary'));
  await press(card.locator('.evening-missed .evening-give:enabled'));
  await card.locator('.evening-missed .evening-said').first().waitFor();
  await page.waitForTimeout(700);
  await card.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${out}/5-missed-given-${vw}.png` });
  await press(card.locator('.evening-today .evening-give:enabled'));
  await card.locator('.evening-today .evening-said').first().waitFor();
  await page.waitForTimeout(1500);
  await card.scrollIntoViewIfNeeded();
  report.after = await card.innerText();
  report.toasts = await page.evaluate(() => window.__texts);
  report.state = await page.evaluate(() => {
    const s = window.__ph3d.api.state;
    return { keys: Object.entries(s.player.seen).filter(([k]) => /evening|regular_story/.test(k)), ledger: s.ledger.slice(-2) };
  });
  await page.screenshot({ path: `${out}/6-both-given-${vw}.png` });
} catch (e) {
  report.fail = String(e);
  await page.screenshot({ path: `${out}/fail-${vw}.png` }).catch(() => {});
}
report.errors = errors;
console.log(JSON.stringify(report, null, 1));
await browser.close();
