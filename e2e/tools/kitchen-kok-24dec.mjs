// The kitchen after sheet v3-kok (24 Dec): stove and brewing corner in the real tavern, at rest / at work / ready, from four sides, and at phone size.
// node e2e/tools/kitchen-kok-24dec.mjs <port> <outdir>
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5463', out = 'tools/out/kok'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
const errors = [];
const clip = { x: 0, y: 210, width: 360, height: 360 };
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
try {
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  // What the renderer really draws now (main + shadow pass), the phone's first view.
  console.log('triangles', await page.evaluate(async () => { const { stage } = window.__ph3d; const i = stage.renderer.info.render; const seen = []; for (let k = 0; k < 40; k++) { await new Promise((r) => requestAnimationFrame(r)); seen.push(i.triangles); } return `${Math.min(...seen)} .. ${Math.max(...seen)}, calls ${i.calls}`; }));
  const go = async (type) => {
    await page.evaluate(async (type) => {
      const { api, me } = window.__ph3d;
      const i = api.state.items.find((x) => x.typeId === type);
      const p = (await api.walk({ x: i.x + 20, y: i.y + 58 })) ?? (await api.walk({ x: i.x, y: i.y + 32 }));
      if (p) me.follow(p, null, false);
    }, type);
    await page.waitForTimeout(400);
    await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 25000 });
    await page.addStyleTag({ content: '#ui{opacity:0!important}' });
    await page.waitForTimeout(900);
  };
  /** The station in the middle of the picture, close by: measures where it stands on the screen and moves the view there. */
  const aim = (type) => page.evaluate(async (type) => {
    const { api, rig, view } = window.__ph3d;
    const m = view.model(api.state.items.find((x) => x.typeId === type).uid);
    const p = m.position.clone();
    m.getWorldPosition(p);
    p.y += 0.7;
    const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };
    const at = async (x, z) => { rig.setFocus(2.4, x, z); await frames(3); return { ...rig.toScreen(p) }; };
    let [x, z] = [0, 0];
    for (let k = 0; k < 3; k++) {
      const [o, a, b] = [await at(x, z), await at(x + 0.5, z), await at(x, z + 0.5)];
      const [ax, ay, bx, by] = [(a.x - o.x) * 2, (a.y - o.y) * 2, (b.x - o.x) * 2, (b.y - o.y) * 2];
      const d = ax * by - bx * ay;
      const [ex, ey] = [180 - o.x, 390 - o.y];
      x += (ex * by - bx * ey) / d;
      z += (ax * ey - ex * ay) / d;
    }
    await at(x, z);
  }, type);
  const set = (ready) => page.evaluate(async (ready) => {
    const { api, tavern } = window.__ph3d;
    const s = api.state;
    const uid = (t) => s.items.find((i) => i.typeId === t).uid;
    const at = Date.now() + (ready ? -5 : 60000);
    api.commit({ ...s, tavern: { ...s.tavern, cooks: ready === null ? [] : [{ stoveUid: uid('stove'), food: 'roasted_turnip', qty: 2, readyAt: at }], brews: ready === null ? [] : [{ barrelUid: uid('brewing_barrel'), drink: 'root_ale', readyAt: at }] } });
    await tavern.store.refresh();
  }, ready);
  for (const [n, type] of [['stove', 'stove'], ['brew', 'brewing_barrel']]) {
    await set(null);
    await go(type);
    for (const [name, r] of [['rest', null], ['work', false], ['ready', true]]) {
      await set(r);
      await page.waitForTimeout(2800);
      await aim(type);
      await page.screenshot({ path: `${out}/${n}-${name}.png`, clip });
    }
    await set(false);
    for (const y of [90, 180, 270]) {
      await page.evaluate(() => { const r = window.__ph3d.rig; r.rotate(Math.PI / 2); r.rotateEnd(); });
      await page.waitForTimeout(2000);
      await aim(type);
      await page.screenshot({ path: `${out}/${n}-work-${y}.png`, clip });
    }
    await page.evaluate(() => window.__ph3d.rig.resetYaw());
  }
  const top = await page.evaluate(() => { const l = window.__ph3d.view.group.getObjectByName('yardLand'); return l ? `${l.instanceCount} tiles, drawn ${l._multiDrawCount}` : 'no tiles'; });
  console.log(top, 'errors', errors.length, errors.slice(0, 3).join(' | '));
} finally { await browser.close(); }
