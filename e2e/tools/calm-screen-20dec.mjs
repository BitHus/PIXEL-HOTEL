// CALM SCREEN 20 DEC (owner phone shot tavern-clutter.jpeg: "too much happens on the screen"): the owner's moment in the tavern, a regular
// with an order waiting, a ticket toast and the regular's said line, shot at phone sizes.
// node e2e/tools/calm-screen-20dec.mjs <port> <outdir> <tag>   (dev server: npx vite --port <port> --strictPort in client/).
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5471', out = 'docs/art-sheets/calm-screen-20dec', tag = 'after'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const sizes = [[412, 915], [360, 780], [412, 720]];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const report = {};
for (const [w, h] of sizes) {
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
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
  await page.waitForTimeout(9000);
  // As the owner's phone: past the first serves (renown 60, everyday order strip), the guide at its decorate step ('Open your bag').
  await page.evaluate(() => {
    const done = 'walk turn enter_tavern pour brew land_walk plant_turnip punch harvest_land harvest_clay splice_rich_soil splice_turnip splice_sapling splice_planks collect_brew load_tap cook home'.split(' ');
    for (const key of Object.keys(localStorage)) {
      const raw = localStorage.getItem(key);
      if (!raw || raw[0] !== '{') continue;
      try {
        const o = JSON.parse(raw);
        if (typeof o?.state?.tavern?.renown === 'number') {
          o.state.tavern.renown = 60;
          o.state.player.level = 6;
          localStorage.setItem(key, JSON.stringify(o));
        }
        if (/guide.?v2/i.test(key)) localStorage.setItem(key, JSON.stringify({ ...o, active: true, done, skipped: [] }));
      } catch {}
    }
  });
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0`);
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
  await page.waitForTimeout(8000);
  for (const t of ['Thanks', 'Continue', 'Got it', 'Keep mine']) {
    const l = page.locator(`button:visible:has-text("${t}")`).first();
    if (await l.count()) await l.tap().catch(() => {});
  }
  await page.waitForTimeout(1000);
  if (await page.evaluate(() => window.__ph3d.places.square()?.inSquare ?? false)) {
    await page.evaluate(() => window.__ph3d.places.openKind('shop'));
    await page.waitForTimeout(6000);
  }
  // Hob Wicket (a known regular) on a stool at the bar, wanting a root ale.
  const hob = await page.evaluate(() => {
    const api = window.__ph3d.api;
    const s = api.state;
    const t = s.tavern;
    const stool = s.items.find((i) => i.roomId === t.roomId && /bar_stool|stool/.test(i.typeId));
    const seen = { ...s.player.seen, 'regular:hob_wicket': { count: 3, firstSeenAt: 1 }, 'served:root_ale': { count: 5, firstSeenAt: 1 } };
    const me = window.__ph3d.me.pos;
    const g = { id: -941, kind: 'browser', look: s.look, x: me.x + 40, y: me.y + 20, facing: 'up', path: [], speed: 72, phase: 'enter', groupId: -941,
      seat: { uid: stool.uid, index: 0 }, seated: false, tolerance: 2, waitMs: 0, order: null, patienceMs: 120000, warned: false, talkInMs: 90000, sipInMs: 0, reaction: null, regular: 'hob_wicket', chatted: true };
    api.commit({ ...s, player: { ...s.player, seen }, tavern: { ...t, serveQueue: [], guests: [g], nextGuestInMs: 600000 } });
    return g.id;
  });
  for (let i = 0; i < 150; i++) {
    await page.waitForTimeout(150);
    if (await page.evaluate(() => window.__ph3d.api.state.tavern.guests.some((g) => g.phase === 'order' && g.order))) break;
  }
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/${tag}-order-${w}x${h}.png` });
  // The moment: a ticket toast and the regular's line at once.
  await page.evaluate((id) => {
    window.__ph3d.toast('+1 Midwinter ticket.');
    window.__ph3d.tavern.regulars.say(id, 'The foam sits just right.');
  }, hob);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/${tag}-moment-${w}x${h}.png` });
  const look = await page.evaluate(() => {
    const vis = (e) => !!e && e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden' && Number(getComputedStyle(e).opacity) > 0.05;
    const line = [...document.querySelectorAll('.regular-line')].filter(vis).length;
    const toast = vis(document.querySelector('#ui .toast'));
    const col = [...document.querySelectorAll('#ui .hud3d-col:not(.run3d-corner) > *')].filter(vis).map((b) => b.getAttribute('aria-label') ?? b.className);
    const compass = vis(document.querySelector('.rot3d-compass'));
    const tray = vis(document.querySelector('.orders-tray'));
    const bell = !!document.querySelector('.hang-sign.bell-new');
    const small = [...document.querySelectorAll('#ui button')].filter(vis).map((b) => b.getBoundingClientRect()).filter((r) => r.width > 0 && (r.width < 44 || r.height < 44)).length;
    return { line, toast, col, compass, tray, bell, smallButtons: small };
  });
  // After the toast is read, the line comes.
  await page.waitForTimeout(4500);
  await page.screenshot({ path: `${out}/${tag}-after-toast-${w}x${h}.png` });
  if (w === 412 && h === 915) {
    // A turned view brings the compass back; a tap on it (the first view) sends it away again.
    await page.evaluate(() => { window.__ph3d.rig.rotate(0.7); window.__ph3d.rig.rotateEnd(); });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${out}/${tag}-turned-${w}x${h}.png` });
    report.turnedCompass = await page.evaluate(() => getComputedStyle(document.querySelector('.rot3d-compass')).opacity);
    await page.evaluate(() => window.__ph3d.rig.resetYaw());
    await page.waitForTimeout(1500);
    report.homeCompass = await page.evaluate(() => getComputedStyle(document.querySelector('.rot3d-compass')).opacity);
  }
  // Pouring (focus mode): the meter up, a mug on the tray, a toast and a said line at once.
  await page.evaluate((id) => {
    const api = window.__ph3d.api;
    const s = api.state;
    const stand = s.items.find((i) => i.roomId === s.tavern.roomId && /tap/.test(i.typeId));
    api.commit({ ...s, tavern: { ...s.tavern, tray: [{ item: 'root_ale' }] } });
    window.__ph3d.tavern.pour.wait(stand.uid, 'root_ale', id);
    window.__ph3d.toast('+1 Midwinter ticket.');
    window.__ph3d.tavern.regulars.say(id, 'Steady hand, now.');
  }, hob);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/${tag}-pour-${w}x${h}.png` });
  await page.evaluate(() => window.__ph3d.tavern.pour.stop());
  await page.waitForTimeout(400);
  const later = await page.evaluate(() => [...document.querySelectorAll('.regular-line')].filter((e) => e.offsetParent !== null).map((e) => e.textContent));
  report[`${w}x${h}`] = { look, later, errors: errors.slice(0, 5) };
  await ctx.close();
}
console.log(JSON.stringify(report, null, 1));
await browser.close();
