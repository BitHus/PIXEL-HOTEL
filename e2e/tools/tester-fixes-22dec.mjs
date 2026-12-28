// TESTER 22 DEC fixes, one look (phone or desktop): the Midwinter pill is tappable and covers no button; a held or quickly repeated reel
// press never hits the catch toast's button; the surprise card leaves at a new cast; rarity names in toasts; the gem pill after the cellar;
// the New card rules. node e2e/tools/tester-fixes-22dec.mjs <port> <outdir>   (VP=WxH, default 360x780)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5477';
const out = process.argv[3] ?? 'tools/out/tester-fixes-22dec';
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const errors = [];
const S = (page, n) => page.screenshot({ path: `${out}/${vw}-${n}.png` });
const open = async (query, guideOff = true) => {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript((off) => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    if (off) localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  }, guideOff);
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&${query}`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  const go = page.getByText('Open my tavern', { exact: true });
  await (touch ? go.tap() : go.click());
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  return page;
};
const patch = (page, p) => page.evaluate((q) => { const a = window.__ph3d.api; const s = a.state; a.commit({ ...s, tavern: { ...s.tavern, open: false, ...(q.tavern ?? {}) }, player: { ...s.player, ...(q.player ?? {}) } }); }, p);
/** The pill: is it hit at its own middle, and which visible buttons does its box touch? */
const pill = (page) => page.evaluate(() => {
  const m = document.querySelector('.mw-pill');
  const b = m.getBoundingClientRect();
  const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
  const seen = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width > 3;
  const over = [...document.querySelectorAll('#ui button, #ui .hud3d-info, #ui .stage3d')].filter((e) => !m.contains(e) && !e.contains(m) && seen(e)).filter((e) => { const r = e.getBoundingClientRect(); return Math.min(r.right, b.right) - Math.max(r.left, b.left) > 0.5 && Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 0.5; }).map((e) => e.className);
  const col = [...document.querySelectorAll('.hud3d-col .icon-btn')].filter(seen).map((e) => { const r = e.getBoundingClientRect(); const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return `${e.getAttribute('aria-label').slice(0, 8)}:${e.contains(h)}`; });
  return { shown: seen(m), box: [b.left, b.top, b.width, b.height].map(Math.round), tappable: m.contains(hit), over, col };
});
const report = {};
const step = async (name, fn) => { try { report[name] = await fn(); } catch (e) { report[name] = `FAIL ${String(e).slice(0, 300)}`; } };
try {
  let page = await open('stage=0');
  await page.waitForTimeout(1500);
  await step('pillTavern', async () => { const r = await pill(page); await S(page, 'pill-tavern'); return r; });
  await step('pillOpens', async () => {
    const l = page.locator('.mw-pill');
    await (touch ? l.tap({ timeout: 5000 }) : l.click({ timeout: 5000 }));
    await page.waitForTimeout(700);
    const open = await page.locator('.midwinter-panel:visible').count();
    await S(page, 'pill-open');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    return open === 1;
  });
  await step('rarityToasts', async () => {
    for (const rank of ['rare', 'ultra_rare', 'legendary']) {
      await page.evaluate((r) => window.__ph3d.toast(['Caught: ', { name: 'Moon catfish', rank: r }, ' 60 cm']), rank);
      await page.waitForTimeout(500);
      await page.locator('.toast').first().screenshot({ path: `${out}/${vw}-toast-${rank}.png` });
    }
    return page.evaluate(() => getComputedStyle(document.querySelector('.toast .rk-name')).textShadow);
  });
  await step('cellarGems', async () => {
    await page.evaluate(() => { const a = window.__ph3d.api; const s = a.state; const wallet = { ...s.player.wallet, gems: 1000 }; a.commit({ ...s, player: { ...s.player, level: 5, xp: 2000, wallet } }); });
    await page.evaluate(() => window.__ph3d.inventory.refresh());
    await page.waitForTimeout(2500);
    const before = await page.locator('.hud3d-gems .hud3d-pill-n').innerText();
    await page.evaluate(() => window.__ph3d.places.walkToDoor('tavern_to_cellar'));
    const yes = page.locator('.confirm-shade button', { hasText: 'Build' });
    await yes.waitFor({ timeout: 20000 });
    await yes.click();
    await page.waitForTimeout(900);
    await S(page, 'cellar-paid');
    return { before, after: await page.locator('.hud3d-gems .hud3d-pill-n').innerText(), wallet: await page.evaluate(() => window.__ph3d.api.state.player.wallet.gems), room: await page.evaluate(() => window.__ph3d.view.room.kind) };
  });
  await step('pillPark', async () => {
    await page.evaluate(() => { const a = window.__ph3d.api; const s = a.state; a.commit({ ...s, player: { ...s.player, gear: [...s.player.gear, 'basic_rod'] } }); });
    await page.evaluate(() => window.__ph3d.places.openKind('lakeside'));
    await page.waitForTimeout(4500);
    const r = await pill(page);
    await S(page, 'pill-park');
    return r;
  });
  const cast = () => page.evaluate(async () => {
    const { lake, api } = window.__ph3d;
    const ray = { intersectObjects: () => [], intersectObject: () => [], ray: { distanceSqToPoint: () => 1e9, intersectBox: () => null, intersectsBox: () => false } };
    for (let y = 176; y < 384; y += 32) for (let x = 304; x < 576; x += 32) if (lake.waterAt({ x, y }) && (await api.castAt({ x, y }))) { lake.tap(ray, { x, y }); return true; }
    return false;
  });
  const until = (w) => page.waitForFunction((p) => window.__ph3d.lake.fishDebug()?.phase === p, w, { timeout: 45000, polling: 'raf' });
  const reel = async () => { await cast(); await until('bite'); await page.evaluate(() => window.__ph3d.lake.press(null, { intersectObjects: () => [] }, null)); await until('reel'); await page.waitForTimeout(300); };
  const land = () => page.evaluate(() => { const t = setInterval(() => { const f = window.__ph3d.api.fish; if (f && f.phase === 'reel') window.__ph3d.api.fish = { ...f, fill: 99.9, boxPos: f.fishPos }; else clearInterval(t); }, 30); });
  await step('reelRelease', async () => {
    await reel();
    const pad = await page.evaluate(() => { const b = [...document.querySelectorAll('#ui *')].filter((e) => /Hold!/.test(e.textContent) && e.checkVisibility()).pop().getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
    await page.mouse.move(pad.x, pad.y);
    await page.mouse.down();
    await land();
    const act = page.locator('.toast .toast-action');
    await act.waitFor({ timeout: 15000 });
    await S(page, 'catch-held');
    const b = await act.boundingBox();
    const at = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    await page.waitForTimeout(1000);
    const deadWhileHeld = await act.getAttribute('aria-disabled');
    await page.mouse.move(at.x, at.y);
    await page.mouse.up();
    await page.waitForTimeout(150);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(500);
    const roomAfterPresses = await page.evaluate(() => window.__ph3d.view.room.kind);
    await page.waitForTimeout(500);
    const awake = (await act.getAttribute('aria-disabled')) === null;
    await S(page, 'catch-awake');
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(4500);
    return { pad, at, deadWhileHeld, roomAfterPresses, awake, roomAfterRealTap: await page.evaluate(() => window.__ph3d.view.room.kind) };
  });
  await step('surpriseCard', async () => {
    if ((await page.evaluate(() => window.__ph3d.view.room.kind)) !== 'lakeside') { await page.evaluate(() => window.__ph3d.places.openKind('lakeside')); await page.waitForTimeout(4500); }
    await page.evaluate(() => void (window.__ph3d.api.fishChestMemo = { tier: 'gold', left: 3, place: 'lake' }));
    await reel();
    const chest = await page.evaluate(() => window.__ph3d.lake.fishDebug()?.chest);
    await land();
    await page.waitForTimeout(3000);
    await S(page, 'chest-landed');
    if (chest !== 'gold') return { chest };
    await page.locator('.surprise-card').waitFor({ timeout: 20000 });
    await S(page, 'card');
    await cast();
    await page.waitForTimeout(300);
    const left = await page.locator('.surprise-card').count();
    await until('wait');
    await page.waitForTimeout(500);
    await S(page, 'card-cast');
    return { cardsAfterCast: left, during: await page.locator('.surprise-card').count() };
  });
  await page.context().close();

  // The square and the New cards: a staged save, its guide over.
  page = await open('stage=1');
  await step('newCard', async () => {
    await patch(page, { tavern: { renown: 150 }, player: { level: 3, xp: 700 } });
    const card = page.locator('.stage3d:visible');
    await card.waitFor({ timeout: 15000 });
    await page.waitForTimeout(400);
    const r = { title: await page.locator('.stage3d-title').innerText(), pill: await pill(page) };
    await S(page, 'newcard');
    return r;
  });
  await step('newCardVisitedPark', async () => {
    await page.evaluate(() => localStorage.setItem('ph3d:pixel-hotel.stage-card-at', '1'));
    await page.evaluate(() => window.__ph3d.places.openKind('lakeside'));
    await page.waitForTimeout(4500);
    return page.evaluate(() => Object.entries(localStorage).filter(([k]) => /stage-seen/.test(k)));
  });
  await step('pillSquare', async () => {
    await page.evaluate(() => window.__ph3d.places.square().enter());
    await page.waitForTimeout(5000);
    const ok = page.locator('.stage3d-ok:not(.stage3d-show):visible');
    const card = await ok.count() ? await page.locator('.stage3d-title').innerText() : null;
    if (card) await ok.click();
    await page.waitForTimeout(400);
    const r = await pill(page);
    await S(page, 'pill-square');
    return { inSquare: await page.evaluate(() => window.__ph3d.places.square().inSquare), card, ...r };
  });
  await page.context().close();

  // The guide still on: 3 served and enough renown, a step on its card: no New card.
  page = await open('stage=1', false);
  await step('guideStep', async () => {
    await patch(page, { tavern: { renown: 150 }, player: { level: 3, xp: 700, seen: { 'served:root_ale': { count: 9, firstSeenAt: 1 } } } });
    await page.evaluate(() => { const a = window.__ph3d.api; const s = a.state; a.commit({ ...s, tavern: { ...s.tavern, open: false, guests: [] } }); });
    await page.waitForTimeout(26000);
    await S(page, 'guide');
    return { guide: await page.evaluate(() => document.querySelector('.g2')?.innerText), card: await page.locator('.stage3d:visible').count() };
  });
} finally {
  console.log(JSON.stringify({ vp: `${vw}x${vh}`, ...report, errors }, null, 1));
  await browser.close();
}
