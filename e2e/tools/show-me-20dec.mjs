// BIG-TAV-2 SHOW ME (20 Dec) at 412x915: Brannoc (5 visits) asked long ago to see a mine find; today's world ask is done; the bag holds
// iron ore. He walks in, sits, looks at it in his speech bubble, gives a lead and signs the guest book; then the Book sheet.
// node e2e/tools/show-me-20dec.mjs <port> <outdir>   (dev server: npx vite --port <port> --strictPort in client/).
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5385';
const out = process.argv[3] ?? 'docs/art-sheets/show-me-20dec';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const errors = [];
// VP=WxH (default 412x915 touch); a width of 1000 or more = desktop with a mouse.
const [vw, vh] = (process.env.VP ?? '412x915').split('x').map(Number);
const touch = vw < 1000;
const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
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

// The guide finished (its teaching steps hush a regular's line), then reload so the game reads it.
await page.evaluate(() => localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] })));
await page.reload();
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
await page.waitForTimeout(4000);
const report = {};
report.seat = await page.evaluate(() => {
  const api = window.__ph3d.api;
  const s = api.state;
  const t = s.tavern;
  const seatItem = s.items.find((i) => i.roomId === t.roomId && /stool|bench|chair/.test(i.typeId) && !t.guests.some((g) => g.seat?.uid === i.uid));
  const me = window.__ph3d.me.pos;
  const now = Date.now();
  const seen = {
    ...s.player.seen,
    'regular:brannoc_flint': { count: 5, firstSeenAt: 1 },
    'show_me:brannoc_flint': { count: 1, firstSeenAt: now - 3 * 86400000 },
    'world_ask:brannoc_flint:copper_ore': { count: 0, firstSeenAt: now },
    coal: { count: 4, firstSeenAt: now - 5 * 86400000 },
    iron_ore: { count: 2, firstSeenAt: now - 86400000 },
  };
  const materials = { ...s.player.materials, coal: 4, iron_ore: 2 };
  const id = -9101;
  const g = {
    id, kind: 'browser', look: s.look, x: me.x + 40, y: me.y + 20, facing: 'up', path: [], speed: 72, phase: 'enter', groupId: id,
    seat: { uid: seatItem.uid, index: 0 }, seated: false, tolerance: 2, waitMs: 0, order: null, patienceMs: 120000, warned: false, talkInMs: 9000, sipInMs: 0, reaction: null, regular: 'brannoc_flint',
  };
  api.commit({ ...s, player: { ...s.player, seen, materials, staged: false }, tavern: { ...t, serveQueue: [], guests: [g] } });
  return seatItem.typeId;
});
const said = [];
for (let i = 0; i < 60; i++) {
  const t = await page.evaluate(() => [...document.querySelectorAll('.regular-line')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.textContent?.trim()).filter(Boolean));
  for (const x of t) if (!said.includes(x)) said.push(x);
  if (said.some((x) => /guest book/.test(x))) { await page.waitForTimeout(400); break; }
  await page.waitForTimeout(300);
}
await page.waitForTimeout(700);
report.guest = await page.evaluate(() => { const s = window.__ph3d.api.state; const g = s.tavern.guests.find((x) => x.id === -9101); return { g: g ? { phase: g.phase, seated: g.seated } : null, n: s.tavern.guests.length, now: Date.now() }; });
report.seenKeys = await page.evaluate(() => Object.keys(window.__ph3d.api.state.player.seen).filter((k) => /brannoc|show_me|guest_book/.test(k)));
await page.screenshot({ path: `${out}/1-brannoc-looks.png` });
report.said = said;
report.after = await page.evaluate(() => {
  const s = window.__ph3d.api.state;
  return { iron: s.player.materials.iron_ore, book: s.player.seen['guest_book:brannoc_flint'], ask: s.player.seen['show_me:brannoc_flint'] };
});
const tapSel = async (sel) => {
  const p = await page.evaluate((sel) => { const b = document.querySelector(sel); if (!b) return null; b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = b.getBoundingClientRect(); return r.width > 0 ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null; }, sel);
  if (p) { if (touch) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y); }
  await page.waitForTimeout(900);
  return !!p;
};
report.menu = await tapSel('.gm3d-btn');
report.book = await tapSel('.gm3d-tile[data-tile="book"]');
report.regularsTab = await tapSel('.tab-btn[aria-label="Regulars"]');
report.card = await page.evaluate(() => {
  const c = [...document.querySelectorAll('.book-regular:not(.unseen)')].find((x) => /Brannoc/.test(x.textContent ?? ''));
  if (!c) return null;
  c.setAttribute('data-shot', '1');
  return c.textContent;
});
report.open = await tapSel('[data-shot="1"]');
await page.screenshot({ path: `${out}/2-book-guest-book.png` });
report.facts = await page.evaluate(() => [...document.querySelectorAll('.book-fact, .fact-row, dt, dd')].map((e) => e.textContent?.trim()).filter(Boolean).slice(0, 30));
report.errors = errors;
console.log(JSON.stringify(report, null, 1));
await browser.close();
