// HUD 27 DEC: the play tester's eight 'ugly or unclear' points as a new player on a phone. node e2e/tools/hud-27dec.mjs <port> <outDir> [parts]
// parts (comma list): start (hearth, frog, brew step), met, places (globe + Midwinter per place), label, bag
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const PORT = process.argv[2] ?? '5477';
const OUT = process.argv[3] ?? 'test-results/hud27';
const PARTS = (process.argv[4] ?? 'start,places,met,label,bag').split(',');
const [W, H] = (process.env.VP ?? '360x780').split('x').map(Number);
const phone = W < 700;
mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
async function open(query, guideOff) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 300)));
  await page.routeWebSocket(/ws|socket/, () => {});
  await page.addInitScript((off) => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    if (off) localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  }, guideOff);
  await page.goto(`http://127.0.0.1:${PORT}/three.html?notitle&e2e&${query}`, { timeout: 120000 });
  const go = page.locator('button:has-text("Open my tavern")').first();
  await go.waitFor({ timeout: 120000 });
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await page.waitForTimeout(500);
  await go.dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.view?.room?.kind === 'shop', null, { timeout: 120000 });
  await page.waitForTimeout(3000);
  return page;
}
const shot = async (page, n) => { await page.screenshot({ path: `${OUT}/${W}-${n}.png` }); };
const box = (page) => page.evaluate(() => {
  const r = (e) => { if (!e || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return null; const q = e.getBoundingClientRect(); return [q.left, q.top, q.width, q.height].map(Math.round).join(','); };
  return { worlds: r(document.querySelector('.hud3d-col [aria-label^="Worlds"]')), midwinter: r(document.querySelector('.mw-pill')), build: r(document.querySelector('.hud3d-col .hud3d-slot > *')) };
});
if (PARTS.includes('start')) {
  const page = await open('story=1', false);
  const wait = (ms) => page.waitForTimeout(ms);
  const next = async () => { const n = page.locator('.g2-next:visible'); if (await n.count()) { await n.dispatchEvent('click'); await wait(700); return true; } return false; };
  const talk = async (name) => { for (let i = 0; i < 24 && !(await page.locator('.g2-next:visible').count()); i++) await wait(250); await wait(900); await shot(page, name); while (await next()); await wait(500); };
  const tapAt = (p) => page.touchscreen.tap(p.x, p.y).catch(() => page.mouse.click(p.x, p.y));
  while (await next());
  await wait(800);
  await tapAt(await page.evaluate(() => { const m = window.__ph3d.me.c.root.position.clone(); m.x += 2; return window.__ph3d.rig.toScreen(m); }));
  await wait(2600);
  await page.keyboard.down('c'); await wait(700); await page.keyboard.up('c');
  for (let i = 0; i < 24 && !(await page.locator('.g2-next:visible').count()); i++) await wait(250);
  await wait(4000); await talk('a1-ember'); await wait(1500); await shot(page, 'a2-cold-hearth');
  const hearthPx = () => page.evaluate(() => { const w = window.__ph3d.view.world.hearthAt; const v = window.__ph3d.me.c.root.position.clone(); v.set(w.x, 0.7, w.z); return window.__ph3d.rig.toScreen(v); });
  const hp = await hearthPx(); console.log('hearth px', JSON.stringify(hp));
  await tapAt({ x: Math.max(6, hp.x), y: hp.y }); await wait(1200);
  await talk('a3-lit'); await wait(1200);
  const chip = page.locator('.orders-strip:not([hidden]) .orders-chip').first();
  for (let i = 0; i < 60 && !(await chip.count()); i++) await wait(500);
  const frogAt = () => page.evaluate(() => { const g = window.__ph3d; let f = null; g.stage.scene.traverse((o) => { if (o.name === 'guide-frog') f = o; }); const m = g.me.c.root.position; const y = g.rig.yaw; const dx = f.position.x - m.x, dz = f.position.z - m.z; return { frog: [f.position.x, f.position.z].map((v) => +v.toFixed(2)), me: [m.x, m.z].map((v) => +v.toFixed(2)), front: +(dx * Math.sin(y) + dz * Math.cos(y)).toFixed(2), side: +(dx * Math.cos(y) - dz * Math.sin(y)).toFixed(2) }; });
  for (let i = 0; i < 6; i++) { console.log('frog by the hearth', JSON.stringify(await frogAt())); await wait(700); }
  await shot(page, 'a4-guest');
  const chipIs = async (st) => { for (let i = 0; i < 60; i++) { if ((await chip.count()) && (await chip.getAttribute('data-state').catch(() => null)) === st) return true; await wait(250); } return false; };
  await chip.dispatchEvent('click'); console.log('pouring', await chipIs('pouring'));
  await page.mouse.move(W / 2, H * 0.55); await page.mouse.down(); await wait(1300); await page.mouse.up();
  console.log('ready', await chipIs('ready')); await chip.dispatchEvent('click').catch(() => {});
  let lit = false;
  // From the served guest on: a picture every 700 ms with what the card says, where the barrel is and what points at it.
  for (let i = 0; i < (PARTS.includes('short') ? 0 : 40); i++) {
    await wait(700);
    await next();
    const s = await page.evaluate(() => {
      const g = window.__ph3d; const it = g.api.state.items.find((x) => x.typeId === 'brewing_barrel' && x.roomId === g.view.room.id);
      let frog = null; g.stage.scene.traverse((o) => { if (o.name === 'guide-frog') frog = o; });
      const v = g.me.c.root.position.clone(); const me = g.rig.toScreen(v.clone().setY(v.y + 0.8));
      const f = frog?.visible ? g.rig.toScreen(frog.position.clone().setY(frog.position.y + 0.5)) : null;
      const bar = it ? g.rig.toScreen(v.clone().set(it.x / 32, 1, it.y / 32)) : null;
      const vis = (e) => !!e && e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
      const R = (p) => p && [Math.round(p.x), Math.round(p.y)].join(',');
      return { say: document.querySelector('.g2:not([hidden]) .g2-sentence')?.textContent ?? null, talking: document.querySelector('#ui').classList.contains('g2-talking'), step: JSON.parse(localStorage.getItem('ph3d:pixel-hotel.guide-v2')).done.at(-1), me: R(me), frog: R(f), barrel: R(bar),
        edge: vis(document.querySelector('.guide-pointer.edge')), marks: [...document.querySelectorAll('.world-marks > *')].filter(vis).map((e) => e.className).slice(0, 4) };
    });
    if (/barrel/i.test(s.say ?? '')) lit = true;
    if (lit || i % 4 === 0) { console.log(`b${i}`, JSON.stringify(s)); await shot(page, `b${String(i).padStart(2, '0')}`); }
    if (lit && i > 30) break;
  }
  await page.context().close();
}
if (PARTS.includes('places') || PARTS.includes('met') || PARTS.includes('bag') || PARTS.includes('label')) {
  const page = await open('stage=0', true);
  const wait = (ms) => page.waitForTimeout(ms);
  const go = async (id, fn) => {
    await page.evaluate(fn).catch((e) => console.log(id, 'failed', String(e).slice(0, 160)));
    await wait(6000);
    console.log(id, JSON.stringify(await box(page)));
    await shot(page, `p-${id}`);
  };
  if (PARTS.includes('places')) {
    console.log('tavern', JSON.stringify(await box(page))); await shot(page, 'p-tavern');
    await go('land', () => void window.__ph3d.places.goPlace('realm'));
    if (!(await page.evaluate(() => document.body.classList.contains('in-realm3d')))) await go('land', () => void window.__ph3d.realm.enter());
    await go('square', () => void window.__ph3d.places.startOnSquare());
    await go('beach', () => void window.__ph3d.places.enterBeach());
    await go('hall', () => void window.__ph3d.places.enterCastle());
    await go('park', () => void window.__ph3d.places.enterPark());
    await go('room', () => void window.__ph3d.places.openKind('hotel'));
    await go('tavern-again', () => void window.__ph3d.places.openKind('shop'));
  }
  if (PARTS.includes('met')) {
    // Opened once: gone in the tavern, a quiet disc on the square.
    await page.locator('.mw-pill').dispatchEvent('click'); await wait(900); await shot(page, 'm1-card');
    await page.keyboard.press('Escape'); await wait(700);
    console.log('met, tavern', JSON.stringify(await box(page)));
    await go('square', () => void window.__ph3d.places.startOnSquare());
    console.log('met, glow', await page.evaluate(() => { const c = getComputedStyle(document.querySelector('.mw-pill')); return `${c.animationName} ${c.boxShadow}`; })); await shot(page, 'm2-square');
  }
  if (PARTS.includes('label')) {
    // The place's name on arriving, and the held block's name beside the round buttons.
    const over = (sel, others) => page.evaluate(([a, o]) => { const v = (e) => !!e && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }); const m = document.querySelector(a); if (!v(m)) return 'hidden'; const b = m.getBoundingClientRect(); return { box: [b.left, b.top, b.right, b.bottom].map(Math.round), over: [...document.querySelectorAll(o)].filter(v).filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && Math.min(r.right, b.right) > Math.max(r.left, b.left) && Math.min(r.bottom, b.bottom) > Math.max(r.top, b.top); }).map((e) => e.className) }; }, [sel, others]);
    await page.evaluate(() => void window.__ph3d.places.startOnSquare());
    await page.waitForSelector('.place-ribbon.on', { timeout: 30000 }); await wait(500);
    console.log('name', JSON.stringify(await over('.place-ribbon-words', '.g2, .hb3d > button, .hud3d-top > *, .hud3d-col button, .hotbar'))); await shot(page, 'l1-name');
    console.log('name over a run', await page.evaluate(() => { document.body.classList.add('in-mine3d'); const v = getComputedStyle(document.querySelector('.place-ribbon-words')).visibility; document.body.classList.remove('in-mine3d'); return v; }));
    await go('land', () => void window.__ph3d.places.goPlace('realm'));
    await page.evaluate(async () => { const g = window.__ph3d; const s = g.api.state; const p = s.player; g.api.commit({ ...s, player: { ...p, materials: { ...p.materials, dirt: 19 } } }); await g.inventory.refresh(); });
    await wait(600);
    await page.locator('.hotbar-bag').first().dispatchEvent('click'); await wait(900);
    await page.locator('.inv3d-cell[data-id="dirt"]').first().dispatchEvent('click'); await wait(500);
    // Off the bar, then into its last cell (the tester's case).
    await page.locator('.inv3d-slot').first().dispatchEvent('click'); await wait(500);
    await page.locator('.inv3d-cell[data-id="dirt"]').first().dispatchEvent('click'); await wait(300);
    await page.locator('.inv3d-slot[data-slot="5"]').dispatchEvent('click'); await wait(500);
    await page.keyboard.press('Escape'); await wait(900);
    const at = await page.evaluate(() => { const s = [...document.querySelectorAll('.hotbar-slot')]; return s.findIndex((e) => !e.classList.contains('is-empty')); });
    await page.keyboard.press(String((at + 1) % 6 + 1)); await wait(300); await page.keyboard.press(String(at + 1)); await wait(500);
    console.log('plate', at, JSON.stringify(await over('.hotbar-name', '.hb3d > button'))); await shot(page, 'l2-plate');
  }
  if (PARTS.includes('bag')) {
    // Six kinds the bag never held before, as after a first evening.
    await page.evaluate(async () => { const g = window.__ph3d; const s = g.api.state; const p = s.player; g.api.commit({ ...s, player: { ...p, materials: { ...p.materials, wheat: 3, iron_ore: 2, carrot: 2, stone: 5, clay: 4, trout: 1 } } }); await g.inventory.refresh(); });
    await wait(900);
    await page.evaluate(() => window.__ph3d.inventory?.open?.());
    await wait(900);
    if (!(await page.locator('.inv3d-grid:visible').count())) { await page.locator('.hotbar-bag').first().dispatchEvent('click'); await wait(900); }
    const n = () => page.evaluate(() => [document.querySelectorAll('.inv3d-new').length, document.querySelectorAll('.inv3d-cell').length]);
    console.log('bag first', JSON.stringify(await n())); await shot(page, 'c1-bag');
    await page.keyboard.press('Escape'); await wait(900);
    await page.locator('.hotbar-bag').first().dispatchEvent('click'); await wait(900);
    console.log('bag second', JSON.stringify(await n())); await shot(page, 'c2-bag-again');
  }
}
await b.close();
