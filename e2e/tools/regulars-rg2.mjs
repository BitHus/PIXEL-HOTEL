// RG2 REGULARS + F5-1 THE USUAL: tap-through at 412x915 by REAL touch. A new save gets Hob Wicket at 3 hearts with 2 story steps told,
// then Hob walks in (own clothes, hearts over his head, story step 3 out loud), sits, orders "the usual" (no ticket). We tap him, pick
// WRONG (the ticket shows), then a second Hob visit picks RIGHT; then the Book's Regulars page.
// node e2e/tools/regulars-rg2.mjs <port> <outdir>   (dev server: npx vite --port <port> --strictPort in client/).
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5385';
const out = process.argv[3] ?? 'docs/art-sheets/regulars-rg2';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0`);
await page.waitForTimeout(4000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.click().catch(() => {});
  await page.waitForTimeout(900);
}
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
await page.waitForTimeout(3000);
const toasts = [];
const grabToasts = async () => {
  const t = await page.evaluate(() => [...document.querySelectorAll('.ui-hud.toast')].map((e) => e.textContent?.trim()).filter(Boolean));
  for (const x of t) if (!toasts.includes(x)) toasts.push(x);
};

/** Hob walks in through the door (phase 'enter', a free seat of the tavern), with this many visits and story steps told. */
const hobComes = (id, visits, told) =>
  page.evaluate(({ id, visits, told }) => {
    const api = window.__ph3d.api;
    const s = api.state;
    const t = s.tavern;
    const seatItem = s.items.find((i) => i.roomId === t.roomId && /stool|bench|chair/.test(i.typeId) && !t.guests.some((g) => g.seat?.uid === i.uid));
    const me = window.__ph3d.me.pos;
    const seen = { ...s.player.seen, 'regular:hob_wicket': { count: visits, firstSeenAt: 1 }, 'regular_story:hob_wicket': { count: told, firstSeenAt: 1 } };
    const g = {
      id, kind: 'browser', look: s.look, x: me.x + 40, y: me.y + 20, facing: 'up', path: [], speed: 72, phase: 'enter', groupId: id,
      seat: { uid: seatItem.uid, index: 0 }, seated: false, tolerance: 2, waitMs: 0, order: null, patienceMs: 120000, warned: false, talkInMs: 9000, sipInMs: 0, reaction: null, regular: 'hob_wicket',
    };
    api.commit({ ...s, player: { ...s.player, seen }, tavern: { ...t, serveQueue: [], guests: [g] } });
    return seatItem.typeId;
  }, { id, visits, told });

const hob = (id) => page.evaluate((id) => {
  const g = window.__ph3d.api.state.tavern.guests.find((x) => x.id === id);
  return g ? { phase: g.phase, item: g.order?.item ?? null, usual: g.order?.riddle?.usual ?? null, guess: g.order?.riddle?.guess ?? null, x: g.x, y: g.y, top: g.look.top, hat: g.look.hat ?? null } : null;
}, id);

const screenOf = (p, y) => page.evaluate(({ p, y }) => {
  const ph = window.__ph3d;
  const v = new (ph.rig.camera.position.constructor)(p.x / 32, y, p.y / 32).project(ph.rig.camera);
  return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
}, { p, y });

const report = {};
// Two things on the menu (sweetmead on tap 2), so there is something to remember.
report.menu2 = await page.evaluate(() => {
  const api = window.__ph3d.api;
  const s = api.state;
  const stand = s.items.find((i) => i.typeId === 'tap_stand');
  const taps = [...s.tavern.taps.filter((t) => !(t.standUid === stand.uid && t.slot === 1)), { standUid: stand.uid, slot: 1, drink: 'sweetmead', mugs: 8 }];
  api.commit({ ...s, tavern: { ...s.tavern, taps } });
  return taps.map((t) => `${t.drink} ${t.mugs}`);
});
await page.waitForTimeout(800);
report.seat = await hobComes(-9001, 12, 2);
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}/1-hob-walks-in.png` });
report.tagVsHob = await page.evaluate(() => { const t = document.querySelector('.regular-tag'); const r = t?.getBoundingClientRect(); return r ? { tagX: Math.round(r.x + r.width / 2), tagY: Math.round(r.bottom) } : null; });
report.hobScreen = await screenOf((await hob(-9001)) ?? { x: 0, y: 0 }, 1.6);
report.tagHearts = await page.evaluate(() => [...document.querySelectorAll('.regular-tag')].map((t) => ({ name: t.textContent, hearts: t.querySelectorAll('.regular-heart.full').length, shown: t.querySelector('.regular-hearts')?.style.display !== 'none' })));
report.storySaid = await page.evaluate(() => [...document.querySelectorAll('[class*="bubble"], [class*="speech"]')].map((e) => e.textContent?.trim()).filter(Boolean).slice(0, 4));
await grabToasts();
// Wait for the order.
for (let i = 0; i < 40; i++) {
  const h = await hob(-9001);
  if (h?.phase === 'order') break;
  await page.waitForTimeout(500);
}
report.order1 = await hob(-9001);
await page.screenshot({ path: `${out}/2-the-usual-no-ticket.png` });
report.chipTitle = await page.evaluate(() => document.querySelector('.orders-chip[data-guest="-9001"]')?.getAttribute('title') ?? null);
// Tap Hob (real touch on his body).
const h1 = await hob(-9001);
const pt = await screenOf(h1, 0.8);
await page.touchscreen.tap(pt.x, pt.y);
await page.waitForTimeout(1200);
report.sheetTitle = await page.evaluate(() => document.querySelector('.riddle-panel .panel-title')?.textContent ?? null);
report.choices = await page.evaluate(() => [...document.querySelectorAll('.riddle-choice')].map((b) => b.textContent?.trim()));
await page.screenshot({ path: `${out}/3-pick-from-memory.png` });
// Wrong pick: anything that is not root ale.
const wrong = await page.evaluate(() => {
  const b = [...document.querySelectorAll('.riddle-choice')].find((x) => !/root ale/i.test(x.textContent ?? ''));
  if (!b) return null;
  const r = b.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2, t: b.textContent };
});
if (wrong) {
  await page.touchscreen.tap(wrong.x, wrong.y);
  await page.waitForTimeout(900);
  await grabToasts();
  await page.screenshot({ path: `${out}/4-wrong-laugh-ticket.png` });
}
report.wrongPick = wrong?.t ?? null;
report.afterWrong = await hob(-9001);
report.pointsAfterWrong = await page.evaluate(() => window.__ph3d.api.state.player.seen['regular_usual:hob_wicket']?.count ?? 0);

// Second visit (a different guest id): pick RIGHT.
await page.evaluate(() => {
  const api = window.__ph3d.api;
  const s = api.state;
  api.commit({ ...s, tavern: { ...s.tavern, guests: s.tavern.guests.filter((g) => g.id !== -9001) } });
});
await page.waitForTimeout(600);
await hobComes(-9005, 13, 3);
for (let i = 0; i < 40; i++) {
  const h = await hob(-9005);
  if (h?.phase === 'order') break;
  await page.waitForTimeout(500);
}
report.order2 = await hob(-9005);
const chip2 = await page.evaluate(() => { const c = document.querySelector('.orders-chip[data-guest="-9005"]'); if (!c) return null; const r = c.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, verb: c.textContent }; });
report.chip2 = chip2?.verb ?? null;
if (chip2) await page.touchscreen.tap(chip2.x, chip2.y);
await page.waitForTimeout(1200);
const right = await page.evaluate(() => {
  const b = [...document.querySelectorAll('.riddle-choice')].find((x) => /root ale/i.test(x.textContent ?? ''));
  if (!b) return null;
  const r = b.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
});
if (right) {
  await page.touchscreen.tap(right.x, right.y);
  await page.waitForTimeout(900);
  await grabToasts();
  await page.screenshot({ path: `${out}/5-right-warm.png` });
}
report.afterRight = await hob(-9005);
report.pointsAfterRight = await page.evaluate(() => window.__ph3d.api.state.player.seen['regular_usual:hob_wicket']?.count ?? 0);
await page.waitForTimeout(1500);
await grabToasts();

// The Book: Menu -> Book -> Regulars tab -> Hob's card.
const tapText = async (re) => {
  const p = await page.evaluate((src) => {
    const re = new RegExp(src, 'i');
    const b = [...document.querySelectorAll('button, [role="button"], .menu-tile, .panel-tab, .book-card')].find((x) => re.test(x.textContent ?? '') && x.getBoundingClientRect().width > 0);
    if (!b) return null;
    const r = b.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, re.source);
  if (p) await page.touchscreen.tap(p.x, p.y);
  await page.waitForTimeout(800);
  return !!p;
};
const tapSel = async (sel) => {
  const p = await page.evaluate((sel) => { const b = document.querySelector(sel); if (!b) return null; b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = b.getBoundingClientRect(); return r.width > 0 ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null; }, sel);
  if (p) await page.touchscreen.tap(p.x, p.y);
  await page.waitForTimeout(900);
  return !!p;
};
report.menu = await tapSel('.gm3d-btn');
report.book = await tapSel('.gm3d-tile[data-tile="book"]');
report.regularsTab = await tapSel('.tab-btn[aria-label="Regulars"]');
await page.screenshot({ path: `${out}/6-book-regulars.png` });
report.card = await page.evaluate(() => document.querySelector('.book-regular:not(.unseen)')?.textContent ?? null);
report.hob = await tapSel('.book-regular:not(.unseen)');
await page.screenshot({ path: `${out}/7-book-hob.png` });
report.sheet = await page.evaluate(() => [...document.querySelectorAll('.regular-story')].map((e) => e.textContent));
report.toasts = toasts;
report.errors = errors;
console.log(JSON.stringify(report, null, 1));
await browser.close();
