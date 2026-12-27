// THE TOWN MARKET (27 Dec): the castle square in the real game at 360 x 780 with a real touch.
//   node e2e/tools/market-town-27dec.mjs shots <port> <outDir> <tag> [--hours=12] [--only=heart,east] [--yaws=0,90,180,270] [--query=weather=clear] [--date=2027-07-15]
//   node e2e/tools/market-town-27dec.mjs taps  <port> <outDir>      taps every seller and its goods at four camera angles: the right panel must open
// Start your own dev server first. One headless browser with the GPU; it closes itself.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { chromium } = createRequire(root + '/')('playwright');
const [mode, port, out, ...rest] = process.argv.slice(2);
const flag = (n, d) => rest.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const tag = rest.find((a) => !a.startsWith('--')) ?? 'shot';
const YAWS = flag('yaws', '0,90,180,270').split(',').map(Number);
const only = flag('only', '').split(',').filter(Boolean);
const SPOTS = { heart: [17.5, 26.5], whole: [22.5, 24.5], quay: [8.5, 27.5], east: [31.5, 24], north: [18.5, 10.5], smith: [14.5, 17.5], sela: [38.5, 24.5], tilly: [32.5, 15.5] };
fs.mkdirSync(out, { recursive: true });

async function open(browser, hour) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('page error', e.message));
  await page.routeWebSocket(/.*/, (ws) => ws.close());
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  // --date=2027-07-15: the same town on another day (summer: no snow, no festival).
  if (flag('date', '')) await page.addInitScript((ms) => { const D = Date; const off = ms - D.now(); globalThis.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } }; }, Date.parse(`${flag('date', '')}T12:00:00`));
  await page.goto(`http://127.0.0.1:${port}/three.html?notitle&e2e&stage=0&hour=${hour}${flag('query', '') ? `&${flag('query', '')}` : ''}`, { timeout: 120_000 });
  const name = page.getByLabel('Display name');
  await Promise.race([name.waitFor({ timeout: 90_000 }), page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90_000 })]).catch(() => {});
  if (await name.count()) {
    await name.fill('Tess');
    for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) { await page.getByText(t).first().click().catch(() => {}); await page.waitForTimeout(900); }
  }
  await page.waitForFunction(() => window.__ph3d?.places?.square, null, { timeout: 90_000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.__ph3d.places.square().enter('tavern'));
  await page.waitForTimeout(6000);
  return { ctx, page };
}
const walk = async (page, c, r) => {
  const ok = await page.evaluate(([x, y]) => { const p = window.__ph3d; return p.api.walk({ x: x * 32, y: y * 32 }).then((pa) => { if (pa) p.me.follow(pa); return !!pa; }); }, [c, r]);
  if (!ok) console.log('NO WAY to', c, r);
  for (let i = 0; i < 80; i++) {
    await page.waitForTimeout(300);
    const at = await page.evaluate(() => window.__ph3d.me.pos);
    if (Math.hypot(at.x - c * 32, at.y - r * 32) < 30) break;
  }
  await page.waitForTimeout(700);
};
const view = (page, yaw, zoom) => page.evaluate(([y, z]) => {
  const r = window.__ph3d.rig;
  r.faceYaw(Math.PI / 4 + (y * Math.PI) / 180);
  if (z) r.zoomBy(z / (r.camera ?? window.__ph3d.stage.camera).zoom);
  r.snapNow();
}, [yaw, zoom]);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  if (mode === 'shots') {
    const numbers = {};
    for (const hour of flag('hours', '12').split(',')) {
      const { ctx, page } = await open(browser, hour);
      for (const [name, [c, r]] of Object.entries(SPOTS)) {
        if (only.length && !only.includes(name)) continue;
        await walk(page, c, r);
        for (const yaw of YAWS) {
          await view(page, yaw, name === 'whole' ? 0.54 : 0.95);
          await page.waitForTimeout(1500);
          const info = await page.evaluate(() => { const i = window.__ph3d.stage.renderer.info.render; return [i.triangles, i.calls]; });
          numbers[`h${hour}-${name}-${yaw}`] = info;
          await page.screenshot({ path: `${out}/${tag}-h${hour}-${name}-${yaw}.png` });
        }
      }
      await ctx.close();
    }
    fs.writeFileSync(`${out}/${tag}-numbers.json`, JSON.stringify(numbers, null, 1));
    console.log(JSON.stringify(numbers));
  } else if (mode === 'buy') {
    // Buying asks first: a tap on the first ware of three stalls opens the buy card and the purse stays as it was. And the town map.
    const { page } = await open(browser, 12);
    for (const id of ['tinker_rack', 'hook_kettle', 'plank_peg']) {
      const gems = () => page.evaluate(async () => (await window.__ph3d.api.getPlayer()).wallet.gems);
      const before = await gems();
      await page.evaluate((x) => void window.__ph3d.places.square().talk(x), id);
      await page.waitForSelector('.stall-panel .stall-shelf .shop-card', { state: 'visible', timeout: 40_000 });
      await page.waitForTimeout(600);
      await page.locator('.stall-panel .stall-shelf .shop-card').first().tap();
      await page.waitForSelector('.confirm-panel', { state: 'visible', timeout: 5000 });
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${out}/buy-${id}.png` });
      console.log(id, 'asks first', (await page.locator('.confirm-panel').innerText()).split('\n').slice(0, 3).join(' | '), 'gems', before, await gems());
      await page.evaluate(() => { document.querySelector('.confirm-panel .panel-close')?.click(); window.__ph3d.panels.close(); });
      await page.waitForTimeout(500);
    }
    await page.evaluate(() => window.__ph3d.places.square().openTownMap());
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}/town-map.png` });
  } else if (mode === 'taps') {
    // Every seller (head, chest) and its goods (spots spread over its real mesh), a real touch each, at four camera angles.
    const { page } = await open(browser, 12);
    const list = await page.evaluate(async (r) => {
      const sh = await import(`/@fs/${r}/shared/src/square.ts`);
      const ids = window.__ph3d.places.square().stallMeshes();
      return sh.STALLS.map((s) => ({ id: s.id, sign: s.sign, at: sh.sellerSpot(s), front: { x: sh.stallFront(s.id).x / 32, y: sh.stallFront(s.id).y / 32 }, up: s.face !== 'right', mesh: !!ids[s.id] }));
    }, root.replaceAll('\\', '/'));
    const ev = await page.evaluate(() => window.__ph3d.places.square().eventAt());
    if (ev) list.push({ id: 'event', sign: ev.name, at: ev.seller, front: { x: ev.front.x / 32, y: ev.front.y / 32 }, up: true, event: true });
    const bad = [];
    let n = 0;
    for (const s of list) {
      if (only.length && !only.includes(s.id)) continue;
      await walk(page, s.front.x + (s.up ? 0 : 0.5), s.front.y + (s.up ? 1 : 0));
      for (const yaw of YAWS) {
        await view(page, yaw, 0.95);
        await page.waitForTimeout(900);
        // The screen spots: the doll's head and chest, and goods from its own mesh, all in the free part of the screen.
        const spots = () => page.evaluate((s) => {
          const { rig, places } = window.__ph3d;
          const V = rig.camera.position.constructor;
          const on = (x, y, z) => { const p = rig.toScreen(new V(x, y, z)); return { x: Math.round(p.x), y: Math.round(p.y) }; };
          const free = (p) => p.x > 14 && p.x < 346 && p.y > 112 && p.y < 640 && document.elementFromPoint(p.x, p.y)?.tagName === 'CANVAS';
          const o = [{ what: 'head', ...on(s.at.x, s.at.up + 1.15, s.at.z) }, { what: 'chest', ...on(s.at.x, s.at.up + 0.55, s.at.z) }];
          const m = places.square().stallMeshes()[s.id];
          if (m) {
            const at = m.getWorldPosition(new V());
            const pos = m.geometry.getAttribute('position');
            const goods = [];
            for (let i = 0; i + 2 < pos.count; i += 3) {
              const mid = [0, 1, 2].reduce((a, k) => [a[0] + pos.getX(i + k) / 3, a[1] + pos.getY(i + k) / 3, a[2] + pos.getZ(i + k) / 3], [0, 0, 0]);
              if (mid[1] > 0.15) goods.push(on(at.x + mid[0], at.y + mid[1], at.z + mid[2]));
            }
            // Spread: left, right, top and bottom of what is on the screen.
            const seen = goods.filter(free).sort((a, b) => a.x - b.x);
            if (seen.length) for (const k of [0.08, 0.5, 0.92]) o.push({ what: `goods ${k}`, ...seen[Math.floor((seen.length - 1) * k)] });
          }
          // The smith's own work: the anvil and the coals open the forge itself (stallMarks.ts ANVIL, FIRE).
          if (s.id === 'square_anvil') o.push({ what: 'anvil', ...on(12 + 4.36, 0.7, 12 + 3.82) }, { what: 'fire', ...on(12 + 3.95, 0.95, 12 + 2.16) });
          return o.map((p) => ({ ...p, free: free(p) }));
        }, s);
        const names = (await spots()).map((x) => x.what);
        if (rest.includes('--shots')) await page.screenshot({ path: `${out}/tap-${s.id}-${yaw}.png` });
        for (const what of names) {
          const p = (await spots()).find((x) => x.what === what);
          if (!p?.free) { console.log('  not on the free screen', s.id, yaw, what); continue; }
          await page.touchscreen.tap(p.x, p.y);
          let got = '';
          for (let i = 0; i < 40 && !got; i++) {
            await page.waitForTimeout(150);
            got = await page.evaluate(() => { const o = window.__ph3d.panels.open; if (!o) return ''; const e = [...document.querySelectorAll('.ui-panel h2, .ui-panel .panel-title')].find((x) => x.offsetParent && x.getBoundingClientRect().width > 0); return `${o}:${e?.textContent ?? ''}`; });
          }
          n++;
          const right = got.includes(s.sign) || (s.id === 'square_anvil' && got.startsWith('forge')) || (s.event && got.startsWith('midwinter'));
          if (what === 'anvil' || what === 'fire') console.log('  forge', yaw, what, got);
          if (!right) { bad.push([s.id, yaw, what, p.x, p.y, got]); console.log('  WRONG', s.id, yaw, what, p.x, p.y, got || 'nothing'); await page.screenshot({ path: `${out}/wrong-${s.id}-${yaw}-${what.replace(' ', '')}.png` }); }
          // A new save's seed stall goes straight on to the buy card: that is "buying asks first"; close it too.
          await page.waitForTimeout(250);
          await page.evaluate(() => { document.querySelector('.confirm-panel .panel-close')?.click(); window.__ph3d.panels.close(); });
          await page.waitForTimeout(450);
        }
      }
      console.log(s.id, 'done');
    }
    console.log(`${n} taps, ${bad.length} wrong`, JSON.stringify(bad));
  }
} finally {
  await browser.close();
}
