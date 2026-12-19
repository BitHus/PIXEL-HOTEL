// TAVERN 19 DEC C: (1) a regular's name tag + line never touches the pour gauge (tagDodge.ts); (2) B4 two served regulars trade a line.
// node e2e/tools/tavern19c-check.mjs <port> <outdir> <width> <height>   (dev server: npx vite --port <port> --strictPort in client/).
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5393', out = 'docs/art-sheets/tavern-19dec-c', w = '412', h = '915'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(String(e)));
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

// (2) B4: Hob and Old Gorran both seated and served; they trade one line each.
await page.evaluate(() => {
  const api = window.__ph3d.api;
  const s = api.state;
  const t = s.tavern;
  const seats = s.items.filter((i) => i.roomId === t.roomId && /chair/.test(i.typeId)).slice(0, 2);
  const seen = { ...s.player.seen, 'regular:hob_wicket': { count: 3, firstSeenAt: 1 }, 'regular:old_gorran': { count: 2, firstSeenAt: 1 }, 'served:root_ale': { count: 5, firstSeenAt: 1 } };
  const me = window.__ph3d.me.pos;
  const g = (id, seat, regular) => ({ id, kind: 'browser', look: s.look, x: me.x + 40, y: me.y + 20, facing: 'up', path: [], speed: 72, phase: 'enter', groupId: id,
    seat: { uid: seat.uid, index: 0 }, seated: false, tolerance: 2, waitMs: 0, order: null, patienceMs: 120000, warned: false, talkInMs: 9000, sipInMs: 0, reaction: null, regular, chatted: true });
  api.commit({ ...s, player: { ...s.player, seen }, tavern: { ...t, serveQueue: [], guests: [g(-921, seats[0], 'hob_wicket'), g(-922, seats[1 % seats.length], 'old_gorran')], nextGuestInMs: 600000 } });
});
// They walk in and sit (chatted held so they do not talk yet), then are served (eat) and the hold is lifted: the chat fires next tick.
for (let i = 0; i < 150; i++) {
  await page.waitForTimeout(150);
  if (await page.evaluate(() => window.__ph3d.api.state.tavern.guests.filter((g) => g.phase === 'order').length >= 2)) break;
}
await page.evaluate(() => {
  const api = window.__ph3d.api;
  const s = api.state;
  api.commit({ ...s, tavern: { ...s.tavern, guests: s.tavern.guests.map(({ chatted, ...g }) => ({ ...g, phase: 'eat', waitMs: 60000, sipInMs: 90000, talkInMs: 90000, order: { item: 'root_ale', price: 5, coins: 5 } })) } });
});
for (let i = 0; i < 60; i++) {
  await page.waitForTimeout(100);
  if (await page.evaluate(() => window.__ph3d.api.state.tavern.guests.some((g) => g.chatted))) break;
}
const linesNow = () => page.evaluate(() => [...document.querySelectorAll('.regular-line')].map((e) => e.textContent));
await page.waitForTimeout(700);
await page.screenshot({ path: `${out}/b4-open-${w}.png` });
const opener = await linesNow();
for (let i = 0; i < 60; i++) {
  await page.waitForTimeout(200);
  const now = await linesNow();
  if (now.length > 0 && now.join() !== opener.join()) break;
}
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/b4-reply-${w}.png` });
const b4 = { chatted: await page.evaluate(() => window.__ph3d.api.state.tavern.guests.filter((g) => g.chatted).map((g) => g.regular)), opener, reply: await linesNow() };

// (1) The pour gauge over the tap stand, Hob on a bar stool right under it with the tester's line (412-24-hob).
const gauge = await page.evaluate(() => {
  const api = window.__ph3d.api;
  const s = api.state;
  const t = s.tavern;
  const stand = s.items.find((i) => i.roomId === t.roomId && /tap/.test(i.typeId));
  const stool = s.items.find((i) => i.roomId === t.roomId && /bar_stool/.test(i.typeId));
  const me = window.__ph3d.me.pos;
  const hob = { ...t.guests.find((g) => g.regular === 'hob_wicket'), id: -931, groupId: -931, x: me.x + 40, y: me.y + 20, path: [], phase: 'enter', seat: { uid: stool.uid, index: 0 }, seated: false,
    waitMs: 0, order: null, patienceMs: 120000, warned: false, talkInMs: 9000, sipInMs: 0, chatted: true };
  api.commit({ ...s, tavern: { ...t, guests: [hob] } });
  return { stand: stand.uid, stool: stool.uid, hob: hob.id };
});
for (let i = 0; i < 150; i++) {
  await page.waitForTimeout(150);
  if (await page.evaluate(() => window.__ph3d.api.state.tavern.guests.some((g) => g.phase === 'order' || g.phase === 'eat'))) break;
}
await page.waitForTimeout(3500);
await page.evaluate(({ stand, hob }) => {
  window.__ph3d.tavern.pour.wait(stand, 'root_ale', hob);
  window.__ph3d.tavern.regulars.say(hob, 'Empty! More ale for me.');
}, gauge);
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/gauge-tag-${w}.png` });
const measure = await page.evaluate(() => {
  const r = (e) => (e && !e.hidden && e.offsetParent !== null ? e.getBoundingClientRect() : null);
  const tag = [...document.querySelectorAll('.regular-tag')].find((e) => e.style.display !== 'none' && e.querySelector('.regular-line'));
  const rects = [r(document.querySelector('.pour3d-glass')), r(document.querySelector('.pour3d-cue'))].filter(Boolean);
  const t = r(tag);
  const gap = (a, b) => Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);
  return { tagShown: !!t, line: tag?.querySelector('.regular-line')?.textContent ?? null, gaps: t ? rects.map((x) => Math.round(gap(t, x))) : [], gaugeShown: rects.length };
});
await page.evaluate(() => window.__ph3d.tavern.pour.stop());
console.log(JSON.stringify({ b4, gauge, measure, errors: errors.slice(0, 5) }, null, 1));
await browser.close();
