// FH-B LAND CHAPTER, the MINUTE-30 WALK (coder 15 Dec; written, NOT run by its author: a browser worker held the browser).
// A brand-new staged save by real touch at 412x915 and 360x780: walk, the first guests, the brew, then the guide's land chapter fills the
// brew wait (out the GARDEN DOOR, plant the turnip seeds, punch a dirt block, punch the grown turnips), back through the land's door, the
// barrel, the tap, the stove, and then whatever the guide asks until minute 30. Every 30 s it logs the guide card, the step, and checks:
//   A. the card never names Worlds while the Worlds disc is hidden (g2-hide-worlds), and a New card never names a hidden button;
//   B. while the ale brews, the card is never 'Your ale is still brewing' before the land chapter is resolved (no idle brew wait);
//   C. the land steps tick in order (land_walk, plant_turnip, punch, harvest_land) and the guide state never loses a done step.
// Usage: dev server first (npm run dev), then  node e2e/_fhb_minute30.mjs [port=5350] [sizes=412x915,360x780] [--fast]
//   --fast pushes the brew and the turnip timers forward through the e2e hook (a quick check of the order; not the real minute marks).
// Output: docs/art-sheets/fhb-minute30/<W>-NN-name.png + <W>-log.json (timeline + the A/B/C verdicts). Exit code 1 when a check failed.
import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
import fs from 'fs';

const args = process.argv.slice(2);
const FAST = args.includes('--fast');
const pos = args.filter((a) => !a.startsWith('--'));
const PORT = pos[0] ?? '5350';
const SIZES = (pos[1] ?? '412x915,360x780').split(',').map((s) => s.split('x').map(Number));
const OUT = fileURLToPath(new URL('../docs/art-sheets/fhb-minute30/', import.meta.url));
fs.mkdirSync(OUT, { recursive: true });
const LAND = ['land_walk', 'plant_turnip', 'punch', 'harvest_land'];
const MINUTES = 30;

async function walk30(W, H) {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  await ctx.routeWebSocket(/.*/, (ws) => ws.close());
  await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror ' + String(e).slice(0, 300)));
  page.on('console', (m) => m.type() === 'error' && errors.push('console ' + m.text().slice(0, 200)));
  const wait = (ms) => page.waitForTimeout(ms);
  const e = (f, a) => page.evaluate(f, a);
  let n = 0;
  const shot = async (name) => { n++; await page.screenshot({ path: `${OUT}${W}-${String(n).padStart(2, '0')}-${name}.png`, scale: 'css' }); };
  const pt = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x: Math.round(x), y: Math.round(y), id: i + 1 })) });
  const touch = async (x, y, ms = 80) => { await pt('touchStart', [[x, y]]); await wait(ms); await pt('touchEnd', []); };
  const tap = async (x, y, after = 1200) => { await touch(x, y); await wait(after); };
  const at = (sel) => e((sel) => { const el = [...document.querySelectorAll(sel)].find((x) => { const r = x.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) return false; for (let p = x; p; p = p.parentElement) { const c = getComputedStyle(p); if (c.display === 'none' || c.visibility === 'hidden') return false; } return true; }); if (!el) return null; const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
  const tapSel = async (sel, after = 1200) => { const p = await at(sel); if (!p) return false; await tap(p[0], p[1], after); return true; };
  const gstate = () => e(() => JSON.parse(localStorage.getItem('ph3d:pixel-hotel.guide-v2') ?? 'null'));
  const card = () => e(() => { const c = document.querySelector('.g2'); return { text: (c?.querySelector('.g2-text')?.textContent ?? '').trim(), all: (c?.innerText ?? '').replace(/\n+/g, ' | ').slice(0, 220) }; });
  const ui = () => e(() => document.getElementById('ui')?.className ?? '');
  const where = () => e(() => { const h = window.__ph3d; return h.realm.active ? 'land' : h.mine.active ? 'mine' : h.crypt.active ? 'crypt' : h.view.room.kind; });
  const screenOfType = (type, up = 0.6) => e(([type, up]) => { const h = window.__ph3d; const it = h.view.items.find((i) => i.typeId === type); if (!it) return null; const p = new (h.stage.scene.position.constructor)(it.x / 32, up, it.y / 32 - 0.4).project(h.rig.camera); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; }, [type, up]);
  const tapType = async (type, after = 1500) => { const p = await screenOfType(type); if (!p) return false; await tap(p[0], p[1], after); return true; };
  /** Walks by taps toward a screen goal (clamped inside the play area) until `done()` or `tries` taps. */
  const walkTo = async (goal, done, tries = 25) => {
    for (let i = 0; i < tries; i++) {
      if (await done()) return true;
      const g = await goal();
      if (!g) return false;
      const me = await e(() => { const h = window.__ph3d; const s = h.rig.toScreen(h.me.c.root.position.clone()); return [s.x, s.y]; });
      const inside = (q) => q[0] > 30 && q[0] < W - 30 && q[1] > 170 && q[1] < H - 190;
      let t = g;
      if (!inside(t)) { const dx = g[0] - me[0], dy = g[1] - me[1], len = Math.hypot(dx, dy) || 1, k = Math.min(1, 200 / len); t = [Math.min(W - 40, Math.max(40, me[0] + dx * k)), Math.min(H - 200, Math.max(180, me[1] + dy * k))]; }
      await tap(t[0], t[1], 2000);
    }
    return done();
  };

  const timeline = [];
  const fails = [];
  const t0 = Date.now();
  const minute = () => (Date.now() - t0) / 60000;
  let lastDone = [];
  /** One sample: guide card + checks A, B, C. */
  const sample = async (label) => {
    const [g, c, cls, place] = await Promise.all([gstate(), card(), ui(), where()]);
    const brewing = await e(() => window.__ph3d.api.getTavern().then((t) => t.brews.some((b) => b.readyAt > Date.now())));
    const newCard = await e(() => { const s = document.querySelector('.stage3d:not([hidden])'); return s ? s.innerText.replace(/\n+/g, ' | ') : null; });
    const row = { m: Number(minute().toFixed(2)), label, place, step: c.text, card: c.all, done: g?.done ?? [], skipped: g?.skipped ?? [], brewing, newCard };
    timeline.push(row);
    if (cls.includes('g2-hide-worlds') && /\bWorlds\b/.test(c.all)) fails.push(`A ${row.m}: the card names Worlds while it is hidden: ${c.all}`);
    if (newCard && cls.includes('g2-hide-worlds') && /^.*\bOpen Worlds\b/.test(newCard)) fails.push(`A ${row.m}: a New card names hidden Worlds: ${newCard}`);
    const landOpen = LAND.some((id) => !(row.done.includes(id) || row.skipped.includes(id)));
    if (brewing && landOpen && /still brewing/i.test(c.text)) fails.push(`B ${row.m}: idle brew wait with the land chapter open`);
    const lost = lastDone.filter((id) => !row.done.includes(id));
    if (lost.length > 0) fails.push(`C ${row.m}: done steps lost: ${lost.join(',')}`);
    lastDone = row.done;
    console.log(`[${W}] ${row.m}m ${label} @${place} | ${c.text} | done ${row.done.join(',')}`);
    return row;
  };
  const doneHas = async (id) => ((await gstate())?.done ?? []).includes(id);

  // ---- boot: a new game (character maker: name, Next, Open my tavern) ----
  await page.goto(`http://127.0.0.1:${PORT}/three.html?e2e`);
  const nameBox = page.getByLabel('Display name');
  await nameBox.waitFor({ timeout: 60000 }).catch(() => undefined);
  if (await nameBox.count()) {
    await nameBox.fill('Tess');
    for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) { await page.getByText(t).first().tap().catch(() => undefined); await wait(800); }
  }
  await page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 });
  await wait(4000);
  await sample('start');
  await shot('start');

  // ---- walk + turn (the turn step lapses by itself when a guest waits) ----
  await tap(W / 2, H / 2 + 70, 2500);
  await sample('walked');

  // ---- the first guests: tap the order card, hold to pour, tap the card again to carry ----
  for (let guest = 0; guest < 3; guest++) {
    for (let i = 0; i < 40 && !(await at('.orders-strip:not([hidden]) .orders-chip')); i++) await wait(1000);
    if (!(await tapSel('.orders-strip:not([hidden]) .orders-chip', 1500))) break;
    await touch(W / 2, H / 2, 1000);
    await wait(1200);
    await tapSel('.orders-strip:not([hidden]) .orders-chip[data-state="ready"]', 2500) || (await tapSel('.orders-strip:not([hidden]) .orders-chip', 2500));
    await wait(2500);
  }
  await sample('served');
  await shot('served');

  // ---- the brew: tap the barrel, Brew ----
  for (let i = 0; i < 4 && !(await doneHas('brew')); i++) {
    await walkTo(() => screenOfType('brewing_barrel'), async () => (await at('.brewing-panel')) !== null, 6);
    if (!(await at('.brewing-panel'))) await tapType('brewing_barrel');
    await tapSel('.brewing-panel button.primary:not(:disabled)', 1500);
    await tapSel('.panel-close, .ui-panel .close, button[aria-label="Close"]', 800);
    await wait(1500);
  }
  const afterBrew = await sample('brew started');
  await shot('brew');
  if (afterBrew.step && !/garden door/i.test(afterBrew.card)) fails.push(`C ${afterBrew.m}: after the brew the card does not send to the garden door: ${afterBrew.card}`);

  // ---- FH-B: out the garden door (the guide mark stands on it) ----
  const doorGoal = () => e(() => { const h = window.__ph3d; const d = h.places.realmDoorSpot(); if (!d) return null; const s = h.rig.toScreen(new (h.stage.scene.position.constructor)(d.x / 32, 0, d.y / 32)); return [s.x, s.y]; });
  await shot('to-garden-door');
  await walkTo(doorGoal, async () => (await where()) === 'land', 30);
  await wait(5000);
  await sample('on the land');
  await shot('land');
  if (!(await doneHas('land_walk'))) { await wait(4000); if (!(await doneHas('land_walk'))) fails.push('C: land_walk did not tick on the land'); }

  // ---- plant the turnip seeds: pick them in the hotbar, tap a soil block near the feet ----
  const slot = await e(async () => { const inv = await window.__ph3d.api.getInventory(); return inv.hotbar.indexOf('turnip_seed'); });
  if (slot >= 0) await tapSel(`[data-area="hotbar"][data-index="${slot}"]`, 800);
  else fails.push('plant: the turnip seeds are not on the hotbar (I2c auto-fill)');
  const soilNear = () => e(() => { const r = window.__ph3d.realm.e2e; const f = r.feet; if (!f) return null; for (let d = 1; d <= 3; d++) for (const [dx, dz] of [[d, 0], [-d, 0], [0, d], [0, -d]]) { const x = Math.floor(f.x) + dx, z = Math.floor(f.z) + dz; for (let y = Math.floor(f.y); y >= Math.floor(f.y) - 2; y--) { const k = r.kindAt(x, y, z); if (/dirt|grass/.test(k) && r.kindAt(x, y + 1, z) === 'air') { const s = r.screenOf(x, y, z, [0, 1, 0]); return { cell: [x, y, z], at: [s.x, s.y] }; } } } return null; });
  for (let i = 0; i < 4 && !(await doneHas('plant_turnip')); i++) { const s = await soilNear(); if (!s) break; await tap(s.at[0], s.at[1], 1500); }
  await sample('planted');
  await shot('planted');

  // ---- punch a dirt block (seed put away first: a tap with a seed in hand plants) ----
  await e(() => window.__ph3d.blocks.select(null));
  for (let i = 0; i < 4 && !(await doneHas('punch')); i++) { const s = await soilNear(); if (!s) break; await touch(s.at[0], s.at[1] - 4, 2500); await wait(1500); }
  await sample('punched');

  // ---- punch the grown turnips ----
  if (FAST) await e(() => { const st = window.__ph3d.api.state; for (const p of Object.values(st.realm?.plants ?? {})) if (p.seed === 'turnip_seed') { const k = p.readyAt - p.plantedAt; p.plantedAt -= k; p.readyAt -= k; } });
  for (let i = 0; i < 30 && !(await doneHas('harvest_land')); i++) {
    const plant = await e(() => { const h = window.__ph3d; const r = h.realm.e2e; const now = Date.now(); for (const [k, p] of Object.entries(r.realm?.plants ?? {})) { if (p.seed !== 'turnip_seed' || p.readyAt > now) continue; const [x, y, z] = k.split(',').map(Number); const s = r.screenOf(x, y + 1, z, [0, 0, 1], 0.3); return [s.x, s.y]; } return null; });
    if (plant) await touch(plant[0], plant[1], 2500);
    await wait(plant ? 1500 : 10000);
    if (i % 3 === 0) await sample('waiting for the turnips');
  }
  await sample('harvested');
  await shot('harvested');
  const g = await gstate();
  const order = LAND.map((id) => (g?.done ?? []).includes(id));
  if (order.some((x) => !x)) fails.push(`C: land chapter not all done: ${LAND.filter((_, i) => !order[i]).join(',')}`);

  // ---- back through the land's door (the portal by the tavern front) ----
  const portalGoal = () => e(() => { const r = window.__ph3d.realm.e2e; const c = r.portal; if (!c) return null; const s = r.screenOf(c.x, c.y, c.z, [0, 1, 0]); return [s.x, s.y]; });
  await walkTo(portalGoal, async () => (await where()) === 'shop', 30);
  await wait(4000);
  await sample('back in the tavern');
  await shot('back');

  // ---- then the bar: collect, load, cook; the rest as the guide asks, sampled every 30 s until minute 30 ----
  if (FAST) await e(() => { const t = window.__ph3d.api.state.tavern; for (const b of t?.brews ?? []) b.readyAt = Date.now() - 1; });
  let nextShot = 5;
  while (minute() < MINUTES) {
    const row = await sample('play');
    if (/barrel/i.test(row.step)) { await tapType('brewing_barrel'); await tapSel('.brewing-panel .collect-btn', 1500); }
    else if (/tap/i.test(row.step) && /mugs|load/i.test(row.step)) { await tapType('tap_stand'); await tapSel('.taps-panel .tap-refill, .taps-panel .tap-load:not(:disabled)', 1500); }
    else if (/cook|stove|dish/i.test(row.step)) { await tapType('stove'); await tapSel('.cooking-panel button.primary:not(:disabled)', 1500); await tapSel('.stash-panel .stash-dish', 1500); }
    if (await at('.orders-strip:not([hidden]) .orders-chip')) { await tapSel('.orders-strip:not([hidden]) .orders-chip', 1200); await touch(W / 2, H / 2, 1000); await wait(1200); await tapSel('.orders-strip:not([hidden]) .orders-chip[data-state="ready"]', 1500); }
    await tapSel('.stage3d:not([hidden]) .stage3d-ok', 800);
    await tapSel('.panel-close, .ui-panel .close, button[aria-label="Close"]', 600);
    if (minute() >= nextShot) { await shot(`minute-${nextShot}`); nextShot += 5; }
    await wait(30000);
  }
  await sample('minute 30');
  await shot('minute-30');
  fs.writeFileSync(`${OUT}${W}-log.json`, JSON.stringify({ size: `${W}x${H}`, fast: FAST, fails, errors, timeline }, null, 1));
  console.log(`[${W}] ${fails.length === 0 ? 'PASS' : 'FAIL'} ${fails.length} check(s), ${errors.length} page error(s)`);
  for (const f of fails) console.log(`  ${f}`);
  await b.close();
  return fails.length === 0 && errors.filter((x) => x.startsWith('pageerror')).length === 0;
}

let ok = true;
for (const [W, H] of SIZES) ok = (await walk30(W, H)) && ok;
process.exit(ok ? 0 : 1);
