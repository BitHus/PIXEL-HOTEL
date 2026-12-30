// THE DOORS OF THE MINE AND THE CRYPT (30 Dec 2026: off your land, into the park's wood; woods/parkWays3d.ts). On a phone screen: a tap on each walks to
// its doorstep and asks, 'not now' leaves you there, a run ends back in the park, a locked door says why; and the land has neither: its old cells
// are ground you can build on. Pictures from four sides with 'look'.
// Usage: node e2e/tools/waydown.mjs <port> <outdir> [play|look] [hour] [extra url]   (dev server: npx vite --port <port> in client/)
import { chromium } from 'playwright';

const [port = '5488', out = '.', mode = 'play', hour = '12', more = ''] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let failed = 0;
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${extra ? `: ${extra}` : ''}`);
  if (!ok) failed++;
};
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: 'block' });
await ctx.routeWebSocket(/.*/, (ws) => ws.close());
await ctx.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('pb_realm_arrival', '{"seen":true,"day":-1}');
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && !/websocket|Vite|ERR_FAILED/i.test(m.text()) && errors.push(m.text()));
const wait = (ms) => page.waitForTimeout(ms);
await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&notitle&hour=${hour}&weather=clear${more}`);
const name = page.getByLabel('Display name');
await Promise.race([name.waitFor({ timeout: 90000 }), page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 })]).catch(() => {});
if (await name.count()) {
  await name.fill('Robin');
  for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) { await page.getByText(t).first().click(); await wait(900); }
}
await page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 });
await wait(2500);
const level = (n) => page.evaluate((n) => { const a = window.__ph3d.api; a.commit({ ...a.state, player: { ...a.state.player, level: n } }); }, n);
await level(5);
if (mode !== 'look') await page.evaluate(async () => { const a = window.__ph3d.api; for (const t of ['basic_pickaxe', 'basic_sword']) await a.forge(t); });
const park = async () => {
  await page.evaluate(() => window.__ph3d.places.enterPark());
  await wait(5000);
};
/** Walks to a point (cells) and waits until the doll stands. */
const walk = async (x, z) => {
  await page.evaluate(async ([x, z]) => {
    const p = window.__ph3d;
    const path = await p.api.walk({ x: x * 32, y: z * 32 });
    if (path) p.me.follow(path, null, false);
  }, [x, z]);
  await wait(500);
  await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 60000 }).catch(() => {});
  await wait(900);
};
const at = () => page.evaluate(() => { const p = window.__ph3d.me.pos; return [p.x / 32, p.y / 32]; });
const tap = async (x, y, z, ms = 5000) => {
  const q = await page.evaluate(([x, y, z]) => { const v = window.__ph3d.rig.toScreen(window.__ph3d.me.c.root.position.clone().set(x, y, z)); return { x: v.x, y: v.y }; }, [x, y, z]);
  await page.touchscreen.tap(q.x, q.y);
  await wait(ms);
};
const buttons = () => page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.checkVisibility({ visibilityProperty: true, opacityProperty: true })).map((b) => b.textContent.trim()).filter(Boolean).join(' | '));
const cancel = async () => {
  for (const t of ['Cancel', 'Not now', 'Stay', 'Back', '✗', 'Close']) {
    const l = page.getByRole('button', { name: t, exact: true });
    if (await l.count()) { await l.first().click(); await wait(700); return true; }
  }
  return false;
};
const WAYS = { mine: { near: [40, 20.5], hit: [39.6, 1.6, 17], stand: [39, 41, 17, 18], place: 'mine' }, crypt: { near: [12.5, 50.6], hit: [12, 1.6, 47], stand: [11, 13, 48, 49], place: 'crypt' } };
await park();
if (mode === 'look') {
  for (const [w, d] of Object.entries(WAYS)) {
    await walk(...d.near);
    for (let q = 0; q < 4; q++) {
      await page.screenshot({ path: `${out}/way-${w}-${hour}${more ? '-x' : ''}-${q * 90}.png` });
      await page.evaluate(() => window.__ph3d.rig.faceYaw(window.__ph3d.rig.yaw + Math.PI / 2));
      await wait(700);
    }
  }
} else {
  for (const [w, d] of Object.entries(WAYS).filter(([w]) => !process.env.WAY || w === process.env.WAY)) {
    await level(1);
    await walk(...d.near);
    if (w === 'mine') {
      await tap(...d.hit, 0);
      await page.waitForFunction(() => /level \d of 3/i.test(document.body.innerText), null, { timeout: 7000 }).catch(() => {});
      await page.screenshot({ path: `${out}/way-mine-shut.png` });
      check('the mine is shut below its level and says so', /level \d of 3/i.test(await page.evaluate(() => document.body.innerText)) && !(await page.evaluate(() => window.__ph3d.mine.active)));
      await walk(...d.near);
    }
    await level(5);
    await page.screenshot({ path: `${out}/way-${w}-front.png` });
    await tap(...d.hit);
    const [x, z] = await at();
    check(`a tap on the ${w} walks to its doorstep`, x >= d.stand[0] && x <= d.stand[1] && z >= d.stand[2] && z <= d.stand[3], `${x.toFixed(1)},${z.toFixed(1)}`);
    const asked = await buttons();
    check(`the ${w} asks`, /cancel|not now|take it|hold/i.test(asked), asked.slice(0, 160));
    await page.screenshot({ path: `${out}/way-${w}-ask.png` });
    // The tool first (one tap on the message's button), then the question itself.
    // At the mine that same tap goes straight in, so there 'not now' = leave the message be.
    const hold = page.locator('button:has-text("Hold sword"), button:has-text("Take it")').first();
    if (w === 'crypt' && (await hold.count())) { await hold.dispatchEvent('click'); await wait(1800); }
    await page.screenshot({ path: `${out}/way-${w}-question.png` });
    check('not now leaves you in the park', (w === 'mine' || (await cancel())) && (await page.evaluate((k) => !window.__ph3d[k].active && window.__ph3d.view.room.shape === 'park', d.place)));
    await tap(...d.hit, 2500);
    check('a second tap asks again', /✗|cancel|not now|hold|take it/i.test(await buttons()), (await buttons()).slice(0, 160));
    for (const sel of ['button:has-text("Take it")', 'button:has-text("Hold pickaxe"), button:has-text("Hold sword")', '.mine-lift-btn[data-depth="1"]', '.crypt-run', '.confirm-yes']) {
      const l = page.locator(sel).first();
      if (await l.count()) await l.dispatchEvent('click');
      await wait(1300);
    }
    await wait(4000);
    check(`the ${w} starts`, await page.evaluate((k) => !!window.__ph3d[k].active, d.place));
    await page.screenshot({ path: `${out}/way-${w}-in.png` });
    const back = page.locator(w === 'crypt' ? '.run3d-crypt .run-abandon' : '.run3d-mine .run-leave:not(.run-abandon)'); // both runs keep their own hidden pair on the page: never .first()
    console.log('ways out', (await buttons()).slice(0, 200));
    if (await back.count()) await back.first().dispatchEvent('click');
    await wait(1500);
    console.log('then', (await buttons()).slice(0, 200));
    await page.screenshot({ path: `${out}/way-${w}-leave.png` });
    const sure = page.getByRole('button', { name: 'Abandon', exact: true });
    if (await sure.count()) await sure.last().click();
    await wait(4000);
    console.log('end', (await buttons()).slice(0, 200));
    await page.screenshot({ path: `${out}/way-${w}-end.png` });
    for (const sel of ['.confirm-yes', '.crypt-end-go', 'button:has-text("Back to")']) { const l = page.locator(sel).first(); if (await l.count()) await l.dispatchEvent('click'); await wait(2500); }
    await wait(3000);
    check(`the ${w} ends in the park again`, await page.evaluate((k) => !window.__ph3d[k].active && window.__ph3d.view.room.shape === 'park', d.place), JSON.stringify(await at()));
    await page.screenshot({ path: `${out}/way-${w}-back.png` });
    if (!(await page.evaluate(() => window.__ph3d.view.room.shape === 'park'))) await park();
  }
  // The land: none of it, and its cells are the player's.
  for (const gen of [1, 2]) {
    const free = await page.evaluate(async (gen) => {
      const m = await import('/@id/@pixel-hotel/shared');
      const a = window.__ph3d.api;
      const realm = m.newRealm(23757, undefined, gen);
      const g = m.decodeRealm(realm);
      const p = m.tavernPlot(g).shaft;
      a.commit({ ...a.state, realm: { ...realm, spawn: { x: p.x0 + 1, y: m.topSolid(g, p.x0 + 1, p.z0 + 4) + 1, z: p.z0 + 4 } } });
      let ok = 0;
      for (let z = 0; z < p.d; z++) for (let x = 0; x < p.w; x++) if (m.realmPlaceProblem(realm, g, { x: p.x0 + x, y: m.topSolid(g, p.x0 + x, p.z0 + z) + 1, z: p.z0 + z }, null) === null) ok++;
      return `${ok}/${p.w * p.d}`;
    }, gen);
    check(`gen ${gen}: every old cell takes a block`, free.split('/')[0] === free.split('/')[1], free);
    await page.evaluate(() => window.__ph3d.places.goPlace('realm'));
    await page.waitForFunction(() => window.__ph3d.realm.active, null, { timeout: 30000 }).catch(() => {});
    await wait(5000);
    check(`gen ${gen}: the land has no way down`, await page.evaluate(() => window.__ph3d.realm.active && window.__shaft === undefined));
    await page.screenshot({ path: `${out}/land-${gen}.png` });
    await page.evaluate(() => window.__ph3d.places.enterPark());
    await wait(5000);
  }
}
check('no page errors', errors.length === 0, errors.slice(0, 4).join(' | ').slice(0, 600));
console.log(failed ? `${failed} FAILED` : 'all ok');
await browser.close();
process.exit(failed ? 1 : 0);
