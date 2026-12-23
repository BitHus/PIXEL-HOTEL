// DEV: the stall shelf, the tavern's wall calendar ("This week") and the three small release faults of 23 Dec.
// Usage: node e2e/tools/shelf-week-23dec.mjs <port> <outDir> <tag> [stalls,tavern,letter,mine] [W] [H]   (your own dev server)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const [port, OUT, tag = 'after', parts = 'stalls,tavern,letter,mine', w = '360', h = '780'] = process.argv.slice(2);
const W = Number(w), H = Number(h), on = (p) => parts.split(',').includes(p);
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const boot = async (query, letters = false) => {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: W < 700, isMobile: W < 700, deviceScaleFactor: W < 700 ? 2 : 1, serviceWorkers: 'block' });
  await ctx.routeWebSocket(/.*/, (ws) => ws.close());
  if (!letters) await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.goto(`http://127.0.0.1:${port}/three.html?notitle&${query}`, { timeout: 120000 });
  await page.waitForFunction(() => window.__ph3d?.api || document.querySelector('input'), null, { timeout: 120000 });
  await page.waitForTimeout(2500);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  const open = page.locator('button:has-text("Open my tavern")').first();
  if (await open.count()) await open.dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.places, null, { timeout: 120000 });
  await page.waitForTimeout(4000);
  return page;
};
const shot = async (page, n) => { await page.waitForTimeout(700); await page.screenshot({ path: `${OUT}/${tag}-${W}-${n}.png` }); console.log('shot', n); };

if (on('stalls')) {
  const page = await boot('e2e&stage=0&hour=12');
  await page.evaluate(() => window.__ph3d.places.square().enter());
  await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  for (const id of ['seed_barrow', 'plank_peg', 'chip_chisel', 'loose_thread', 'square_anvil', 'odd_shelf', 'parcel_counter', 'hook_kettle']) {
    await page.evaluate((s) => window.__ph3d.places.square().talk(s), id);
    await page.waitForFunction(() => document.querySelector('.stall-panel')?.offsetParent && document.querySelector('.stall-head'), null, { timeout: 40000 }).catch(() => console.log('no panel', id));
    await shot(page, `stall-${id}`);
    console.log(id, JSON.stringify(await page.evaluate(() => {
      const b = document.querySelector('.stall-panel .panel-body');
      const f = b.getBoundingClientRect();
      const goods = [...b.querySelectorAll('.shop-card')];
      const bad = [];
      for (const g of goods) {
        const r = g.getBoundingClientRect();
        if (r.height < 44 || r.width < 44) bad.push(`small ${g.textContent}`);
        for (const k of g.children) { const q = k.getBoundingClientRect(); if (q.left < r.left - 1 || q.right > r.right + 1 || q.bottom > r.bottom + 1) bad.push(`${k.className} sticks out: ${g.textContent}`); }
        if (r.right > f.right + 1) bad.push(`out ${g.textContent}`);
      }
      const said = {};
      for (const e of b.querySelectorAll('p, .stall-line, .stall-wares, .stall-sub, .stall-from')) said[e.textContent] = (said[e.textContent] ?? 0) + 1;
      return { h: b.scrollHeight, screens: +(b.scrollHeight / b.clientHeight).toFixed(1), goods: goods.length, inFirstScreen: goods.filter((g) => g.getBoundingClientRect().bottom <= f.bottom).length, twice: Object.entries(said).filter(([, n]) => n > 1), bad: bad.slice(0, 5) };
    })));
    if (id === 'plank_peg') {
      const gems = () => page.evaluate(() => window.__ph3d.api.state.player.wallet.gems);
      const before = await gems();
      await page.locator('.stall-panel .shop-card:not(:disabled)').first().dispatchEvent('click');
      await page.waitForSelector('.confirm-panel', { timeout: 5000 });
      await shot(page, `stall-${id}-ask`);
      console.log('asks first, gems untouched:', before === (await gems()));
      await page.locator('.confirm-buttons .quiet').first().dispatchEvent('click');
    }
    await page.evaluate(() => document.querySelector('.stall-panel .panel-close')?.click());
    await page.waitForTimeout(300);
  }
  await page.context().close();
}
if (on('tavern')) {
  const page = await boot('e2e&stage=0&hour=20');
  for (const yaw of [0, 90, 180, 270]) {
    if (yaw) { await page.keyboard.down('c'); await page.waitForTimeout(900); await page.keyboard.up('c'); await page.waitForTimeout(700); }
    await shot(page, `tavern-${yaw}`);
  }
  // the real tap on the wall calendar, on a save where every weekly thing is open
  await page.evaluate(() => {
    const a = window.__ph3d.api, s = a.state;
    a.commit({ ...s, player: { ...s.player, staged: false, level: 10, seen: { ...s.player.seen, 'beach:storm': { count: 3, firstSeenAt: 0 } } }, tavern: { ...s.tavern, renown: 50000, notable: { id: 'marrow_finch', week: 1, met: false } } });
  });
  await page.keyboard.down('c'); await page.waitForTimeout(900); await page.keyboard.up('c'); await page.waitForTimeout(900);
  await page.evaluate(() => { const { api, me } = window.__ph3d; return api.walk({ x: 4.6 * 32, y: 7.6 * 32 }).then((p) => p && me.follow(p, () => {}, true)); });
  await page.waitForTimeout(5000);
  await shot(page, 'calendar');
  const spot = await page.evaluate(() => {
    const box = window.__ph3d.view?.world?.wallCalendar?.();
    if (!box) return null;
    const c = box.getCenter(box.min.clone()).project(window.__ph3d.camera ?? window.__ph3d.rig.camera);
    return { x: ((c.x + 1) / 2) * innerWidth, y: ((1 - c.y) / 2) * innerHeight };
  });
  console.log('calendar on screen at', JSON.stringify(spot));
  if (spot) await (W < 700 ? page.touchscreen.tap(spot.x, spot.y) : page.mouse.click(spot.x, spot.y));
  await page.waitForFunction(() => document.querySelector('.week-panel')?.offsetParent, null, { timeout: 4000 }).then(() => console.log('a tap opens This week'), () => console.log('NO WEEK PANEL'));
  await shot(page, 'week');
  await page.context().close();
}
if (on('letter')) {
  const page = await boot('e2e&stage=0&hour=12', true);
  const look = () => page.evaluate(() => { const e = document.querySelector('.letter-env'); return e ? getComputedStyle(e).visibility : 'no letter'; });
  await page.evaluate(() => document.querySelector('.letter-env')?.classList.remove('letter-env-await'));
  console.log('letter without a New card:', await look());
  await page.evaluate(() => {
    const c = document.querySelector('.stage3d');
    for (const [k, t] of [['title', 'Your land'], ['line', 'A plot of your own: blocks, seeds and crops for the bar.'], ['how', 'Out the garden door. Press Punch by a dirt block for seeds.']]) c.querySelector(`.stage3d-${k}`).textContent = t;
    c.hidden = false;
  });
  console.log('letter with a New card:', await look());
  await shot(page, 'letter');
  await page.context().close();
}
if (on('mine')) {
  const page = await boot('e2e&stage=0');
  await page.evaluate(() => { const a = window.__ph3d.api; const s = a.state; a.commit({ ...s, player: { ...s.player, level: Math.max(3, s.player.level) } }); void window.__ph3d.mine.askEnter(); });
  await page.waitForTimeout(900);
  for (const sel of ['.confirm-take, button:has-text("Take it")', '.mine-lift-btn[data-depth="1"]', '.confirm-yes']) { const l = page.locator(sel).first(); if (await l.count()) await l.dispatchEvent('click'); await page.waitForTimeout(700); }
  await page.waitForTimeout(5000);
  await page.locator('.run-bag-btn, .run-bar button[title^="Run bag"]').first().dispatchEvent('click');
  await page.locator('.run-stuck').filter({ visible: true }).first().dispatchEvent('click');
  await page.waitForSelector('.confirm-panel');
  await shot(page, 'mine-ask');
  const b = await page.locator('.run3d-mine .run-leave:visible').first().boundingBox();
  const climbs = () => page.evaluate(() => window.__ph3d.api.state.run?.player?.ropeUpAt ?? null);
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(600);
  console.log('tap on dimmed Climb out: question open', await page.locator('.confirm-panel').count(), 'climbing', await climbs());
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(600);
  console.log('second tap, nothing over it: climbing', await climbs());
  await page.context().close();
}
if (on('frog')) {
  const page = await boot('e2e&story=1');
  const card = () => page.evaluate(() => document.querySelector('.g2')?.innerText.replace(/\n/g, ' | ') ?? '');
  const until = async (re, ms) => { for (let t = 0; t < ms; t += 200) { if (re.test(await card())) return true; await page.waitForTimeout(200); } return false; };
  const next = async () => { const n = page.locator('.g2-next:visible'); if (!(await n.count())) return false; await n.tap().catch(() => {}); await page.waitForTimeout(700); return true; };
  while (await next());
  const p = await page.evaluate(() => { const m = window.__ph3d.me.c.root.position.clone(); m.x += 2; return window.__ph3d.rig.toScreen(m); });
  await page.touchscreen.tap(p.x, p.y);
  await page.waitForTimeout(2600);
  await page.keyboard.down('c'); await page.waitForTimeout(700); await page.keyboard.up('c');
  console.log('asks for the ember:', await until(/Wake it up/, 12000), '|', await card());
  await shot(page, 'frog-ask');
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('guide-v2', { detail: { name: 'hearth_lit' } })));
  await page.waitForTimeout(500);
  console.log('after lighting:', await card());
  console.log('then:', await until(/warm toes/, 9000), '|', await card());
  await shot(page, 'frog-lit');
  await page.context().close();
}
await browser.close();
