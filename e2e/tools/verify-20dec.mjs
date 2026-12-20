// VERIFY 20 DEC (coder): the never-seen 19-20 Dec things at 412 x 915 (dowsing lantern, Sevenfold + settings at the bench, mine pocket
// with critters, precious ask on the land, World map square glow + garden peek, jewel plinth via the bench).
// Usage: node e2e/tools/verify-20dec.mjs <port> <scenario> [outDir]   scenarios: dowse-mine, dowse-land, bench, place, pocket, map, plinth
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5461';
const scen = process.argv[3] ?? 'dowse-mine';
const out = process.argv[4] ?? 'docs/art-sheets/verify-20dec';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, deviceScaleFactor: 1, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
await page.routeWebSocket(/.*/, () => {});
const wait = (ms) => page.waitForTimeout(ms);
const shot = (n) => page.screenshot({ path: `${out}/${scen}-${n}.png` });
const click = async (sel) => {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await wait(700);
};
const dismiss = async () => {
  for (const t of ['Continue', 'Thanks', 'Got it', 'OK', 'Keep mine', 'Not now']) {
    const l = page.locator(`button:visible:has-text("${t}")`).first();
    if (await l.count()) { await l.dispatchEvent('click').catch(() => {}); await wait(500); }
  }
};
const stage = scen === 'map' ? '' : '&stage=0';
await page.goto(`http://localhost:${port}/three.html?notitle&e2e${stage}`);
await wait(2500);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
await click('button:has-text("Open my tavern")');
await wait(3500);
await dismiss();
const give = (m) => page.evaluate((m) => {
  const p = window.__ph3d.api.state.player;
  for (const [k, v] of Object.entries(m)) p.materials[k] = (p.materials[k] ?? 0) + v;
  const a = window.__ph3d.api;
  a.commit({ ...a.state, player: { ...p, materials: { ...p.materials } } });
  void window.__ph3d.inventory.refresh?.();
}, m);
const toasts = () => page.evaluate(() => [...document.querySelectorAll('.toast, .toast3d, [class*="toast"]')].map((e) => e.textContent?.trim()).filter(Boolean).slice(0, 4));

async function toMine(depth = 4) {
  await page.evaluate((seed) => {
    const a = window.__ph3d.api;
    a.state.player.level = 3;
    a.state.player.mineDeepest = 8;
    if (seed) {
      const real = a.rng;
      let once = true;
      Object.defineProperty(a, 'rng', { configurable: true, writable: true, value: () => (once ? ((once = false), (seed - 0.5) / (2 ** 31 - 1)) : real()) });
    }
    void window.__ph3d.mine.askEnter();
  }, Number(process.env.SEED ?? 0));
  await wait(800);
  await click(`.mine-lift-btn[data-depth="${depth}"]`);
  await click('.confirm-yes');
  await wait(3500);
}
async function toLand() {
  await page.evaluate(() => window.__ph3d.places.openKind('shop', true));
  await wait(4000);
  await dismiss();
  await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
  await wait(7000);
  await dismiss();
}

if (scen === 'dowse-mine') {
  await give({ dowsing_lantern: 1 });
  await toMine(Number(process.env.DEPTH ?? 7));
  await wait(2500);
  await shot('1-arrive');
  const near = await page.evaluate(() => {
    const r = window.__ph3d.api.state.run;
    const cols = r.map.cols;
    const cell = r.dig.rare.find((c) => r.dig.kinds[c]);
    if (cell == null) return null;
    return { kind: r.dig.kinds[cell], c: cell % cols, r: Math.floor(cell / cols) };
  });
  console.log('rare', JSON.stringify(near), JSON.stringify(await page.evaluate(() => { const r = window.__ph3d.api.state.run; return { depth: r.dig.depth, rares: r.dig.rare.length, pocket: !!r.dig.hollow, mobs: r.enemies?.length }; })));
  if (near) {
    await page.evaluate(([c, r]) => {
      const p = window.__ph3d.api.state.run.player;
      const map = window.__ph3d.api.state.run.map;
      const dig = window.__ph3d.api.state.run.dig;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [2, 0], [0, 2]]) {
        const k = dig.kinds[(r + dr) * map.cols + c + dc];
        if (!k) { p.x = (c + dc) * 32 + 16; p.y = (r + dr) * 32 + 16; p.path = []; return; }
      }
      p.x = (c + 2) * 32 + 16; p.y = r * 32 + 16; p.path = [];
    }, [near.c, near.r]);
    await wait(3000);
    console.log('reading', JSON.stringify(await page.evaluate(() => window.__ph3d.dowsing?.reading())));
    console.log('toasts', JSON.stringify(await toasts()));
    await shot('2-near');
  }
}
if (scen === 'dowse-land') {
  await give({ dowsing_lantern: 1 });
  await toLand();
  await wait(2500);
  console.log('reading', JSON.stringify(await page.evaluate(() => window.__ph3d.dowsing?.reading())));
  await shot('1-land');
}
if (scen === 'bench' || scen === 'plinth') {
  const mats = scen === 'bench'
    ? { cinderheart: 1, honeyknot: 1, sunvault: 1, gold_nugget: 80, tarnwater: 1, fernlight: 1, stillfrost: 1, diamond: 4, hearthstar: 1, crystal: 50, lantern_block: 1 }
    : { marble: 4, gold_nugget: 2, crystal: 1, cinderheart: 1 };
  await page.evaluate(() => { window.__ph3d.api.state.player.level = 12; });
  await give(mats);
  await wait(1500);
  console.log('after give', await page.evaluate(async () => { const a = window.__ph3d.api; const p = await a.getPlayer(); return JSON.stringify({ st: a.state.player.materials.crystal, gp: p.materials.crystal, hs: p.materials.hearthstar }); }));

  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Workshop')?.click());
  await wait(1200);
  await page.evaluate(() => [...document.querySelectorAll('button, [role="tab"]')].find((b) => b.offsetParent && /Carpentry/.test(b.textContent ?? ''))?.click());
  await wait(1200);
  await shot('1-carpentry');
  const ids = scen === 'bench' ? ['Sunward setting', 'Moonward setting', 'Sevenfold', 'Dowsing lantern'] : ['Jewel Plinth'];
  for (const id of ids) {
    const found = await page.evaluate((id) => {
      const rows = [...document.querySelectorAll('.catalog-row')].filter((r) => r.offsetParent);
      const row = rows.find((r) => r.querySelector('.catalog-name')?.textContent?.trim().toLowerCase() === id.toLowerCase()) ?? null;
      if (!row) return rows.slice(0, 60).map((r) => r.querySelector('.catalog-name')?.textContent).join(' | ');
      row.scrollIntoView({ block: 'center' });
      return 'ok';
    }, id);
    console.log(id, found);
    await wait(500);
    await shot(`2-${id}`);
    await page.evaluate((id) => {
      const row = [...document.querySelectorAll('.catalog-row')].filter((r) => r.offsetParent).find((r) => r.querySelector('.catalog-name')?.textContent?.trim().toLowerCase() === id.toLowerCase());
      const btn = row && [...row.querySelectorAll('button')].find((b) => /Craft/.test(b.textContent ?? ''));
      btn?.click();
    }, id);
    await wait(900);
    await dismiss();
    await shot(`3-${id}-made`);
    console.log(id, 'bag', await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(window.__ph3d.api.state.player.materials).filter(([k]) => /setting|sevenfold|dowsing|plinth|hearthstar/.test(k))))), 'items', await page.evaluate(() => JSON.stringify(window.__ph3d.api.state.items?.filter?.((x) => /plinth/.test(x.typeId)))));
  }
}
if (scen === 'place') {
  await give({ sevenfold: 1, cinderheart: 1 });
  const avatarAt = () => page.evaluate(() => {
    const ph = window.__ph3d;
    const p = ph.me.c.root.position.clone();
    p.project(ph.rig.camera);
    return { x: Math.round(((p.x + 1) * innerWidth) / 2), y: Math.round(((1 - p.y) * innerHeight) / 2) };
  });
  const askText = () => page.evaluate(() => [...document.querySelectorAll('.confirm-yes')].filter((b) => b.offsetParent).map((b) => b.closest('[class*="panel"], [class*="card"], [role="dialog"]')?.textContent?.slice(0, 200)).join(' || '));
  // (a) the tavern: a precious block in a room asks first
  await page.evaluate(() => window.__ph3d.places.openKind('hotel', true));
  await wait(5000);
  await dismiss();
  console.log('room', await page.evaluate(() => window.__ph3d.view.room.kind));
  console.log('room pick', await page.evaluate(() => window.__ph3d.inventory.pickMaterial('sevenfold')));
  await wait(600);
  let a = await avatarAt();
  for (const [dx, dy] of [[0, 50], [50, 30], [-50, 30], [60, -20], [-60, -20]]) {
    await page.touchscreen.tap(a.x + dx, a.y + dy);
    await wait(2500);
    const t = await askText();
    console.log('room ask', dx, dy, t);
    if (t) break;
  }
  await shot('1-room-ask');
  await click('.confirm-yes');
  await wait(2500);
  await shot('2-room-placed');
  console.log('room blocks', await page.evaluate(() => JSON.stringify(Object.entries(window.__ph3d.view.room.blocks ?? {}).filter(([, v]) => JSON.stringify(v).includes('sevenfold')))));
  // (b) the land: the same ask
  await toLand();
  await give({ sevenfold: 1 });
  await wait(500);
  console.log('land pick', await page.evaluate(() => window.__ph3d.inventory.pickMaterial('sevenfold')));
  await wait(600);
  const c = await page.evaluate(() => window.__ph3d.realm.e2e.cell);
  let target = null;
  for (const [dx, dz] of [[2, 0], [0, 2], [-2, 0], [0, -2], [1, 1]]) {
    const k = await page.evaluate(([x, y, z]) => [window.__ph3d.realm.e2e.kindAt(x, y - 1, z), window.__ph3d.realm.e2e.kindAt(x, y, z)], [c.x + dx, c.y, c.z + dz]);
    if (k[0] !== 'air' && k[1] === 'air') { target = { x: c.x + dx, y: c.y - 1, z: c.z + dz }; break; }
  }
  console.log('target', JSON.stringify(target));
  if (target) {
    const s = await page.evaluate((t) => window.__ph3d.realm.e2e.screenOf(t.x, t.y, t.z, [0, 1, 0]), target);
    await page.touchscreen.tap(Math.round(s.x), Math.round(s.y));
    await wait(1500);
    console.log('land ask', await askText());
    await shot('3-land-ask');
    await click('.confirm-yes');
    await wait(3000);
    console.log('placed', await page.evaluate((t) => window.__ph3d.realm.e2e.kindAt(t.x, t.y + 1, t.z), target));
    await shot('4-land-placed');
  }
}
if (scen === 'map') {
  // the guide on its 'square' step (every step before it done), in the tavern: the World map pulses Castle Square
  const ids = ['walk', 'turn', 'enter_tavern', 'pour', 'brew', 'land_walk', 'plant_turnip', 'punch', 'pickup_place', 'first_seed', 'plant_dirt', 'harvest_land', 'stone_seed', 'splice_first', 'harvest_clay', 'splice_rich_soil', 'splice_turnip', 'splice_sapling', 'splice_planks', 'collect_brew', 'load_tap', 'cook', 'fishing', 'home', 'spend_gems', 'decorate'];
  await page.evaluate((done) => localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: true, legacyDone: false, done, skipped: [], bonus: [], turnStep: true, barrelSteps: true, landSteps: true })), ids);
  await page.reload();
  await wait(9000);
  await dismiss();
  await page.evaluate(() => window.__ph3d.places.openKind('hotel', true));
  await wait(5000);
  await dismiss();
  await shot('1-hotel');
  console.log('buttons', await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => b.getAttribute('aria-label') || b.textContent?.trim().slice(0, 20)).join(' | ')));
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.offsetParent && /World|Map|Travel/i.test(b.getAttribute('aria-label') ?? ''))?.click());
  await wait(1800);
  await shot('2-map');
  console.log('glow', await page.evaluate(() => [...document.querySelectorAll('[class*="glow"], [class*="pulse"], .guide-pin')].filter((e) => e.offsetParent).map((e) => `${e.className}:${e.textContent?.slice(0, 30)}`).join(' | ')));
}
if (scen === 'peek') {
  // the garden-door peek: the guide on land_walk in the tavern shows the off-screen garden door
  const ids = ['walk', 'turn', 'enter_tavern', 'pour', 'brew'];
  await page.evaluate((done) => localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: true, legacyDone: false, done, skipped: [], bonus: [], turnStep: true, barrelSteps: true, landSteps: true })), ids);
  await page.reload();
  await wait(9000);
  await dismiss();
  await wait(3000);
  await shot('1-peek');
  console.log('avatar', JSON.stringify(await page.evaluate(() => { const ph = window.__ph3d; const p = ph.me.c.root.position; return { at: [p.x, p.z], scr: ph.rig.toScreen(p.clone()), room: ph.view.room.kind }; })));
  await page.touchscreen.tap(206, 300);
  await wait(3000);
  await shot('2-after-tap');
}
if (scen === 'harvest') {
  // CLARITY 3 + 4: a ripe turnip with turnip seeds in hand is harvested (button Punch), its drops fly in from the edge of reach
  await toLand();
  await give({ turnip_seed: 4 });
  const c = await page.evaluate(() => window.__ph3d.realm.e2e.cell);
  let host = null;
  for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1], [2, 0], [0, 2]]) {
    const k = await page.evaluate(([x, y, z]) => [window.__ph3d.realm.e2e.kindAt(x, y - 1, z), window.__ph3d.realm.e2e.kindAt(x, y, z)], [c.x + dx, c.y, c.z + dz]);
    if (/grass|dirt/.test(k[0]) && k[1] === 'air') { host = { x: c.x + dx, y: c.y - 1, z: c.z + dz }; break; }
  }
  console.log('host', JSON.stringify(host));
  const r = await page.evaluate((h) => window.__ph3d.api.realmPlant(h, 'turnip_seed'), host);
  console.log('planted', r?.kind);
  await page.evaluate(() => {
    const a = window.__ph3d.api;
    for (const p of Object.values(a.state.realm.plants)) p.readyAt = a.now() - 1;
  });
  await page.evaluate(() => window.__ph3d.api.commit({ ...window.__ph3d.api.state }));
  await toLand(); // re-enter: the land view reads its plants on entry
  console.log('feet back', JSON.stringify(await page.evaluate(() => window.__ph3d.realm.e2e.cell)), JSON.stringify(c));
  console.log('pick seed', await page.evaluate(() => window.__ph3d.inventory.pickMaterial('turnip_seed')));
  await wait(1500);
  const label = () => page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.offsetParent && /Punch|Plant|Place/.test(b.textContent ?? '')).map((b) => b.textContent?.trim()).join(','));
  console.log('label', await label());
  await shot('1-ripe-seed-in-hand');
  const before = await page.evaluate(() => window.__ph3d.api.state.player.materials.turnip ?? 0);
  const s = await page.evaluate((h) => window.__ph3d.realm.e2e.screenOf(h.x, h.y + 1, h.z, [0, 1, 0], 0.3), host);
  await page.touchscreen.tap(Math.round(s.x), Math.round(s.y - 6));
  await wait(6000);
  const after = await page.evaluate(() => window.__ph3d.api.state.player.materials.turnip ?? 0);
  console.log('turnip', before, '->', after, 'plants left', await page.evaluate(() => Object.keys(window.__ph3d.api.state.realm.plants).length), 'drops', await page.evaluate(() => window.__ph3d.api.state.realm.drops.length));
  console.log('toasts', JSON.stringify((await toasts()).map((t) => t.slice(0, 100))));
  await shot('2-after');
}
if (scen === 'pocket') {
  await toMine(4);
  const info = await page.evaluate(() => {
    const r = window.__ph3d.api.state.run;
    return { cols: r.map.cols, h: r.dig.hollow, enemies: r.enemies.map((e) => ({ id: e.id, kind: e.kind, x: Math.round(e.x), y: Math.round(e.y), hp: e.hp })) };
  });
  console.log('info', JSON.stringify(info));
  const cols = info.cols;
  const cc = info.h.chest % cols;
  const cr = Math.floor(info.h.chest / cols);
  // the player just south-east of the chest, every critter brought to the nook's mouth (2-3 cells away)
  await page.evaluate(([x, y, cc, cr]) => {
    const r = window.__ph3d.api.state.run;
    Object.assign(r.player, { x, y, path: [] });
    r.enemies.forEach((e, i) => { e.x = (cc + 3 + (i % 2)) * 32 + 16; e.y = (cr + 1 + i) * 32 + 16; });
  }, [(cc + 1) * 32 + 16, (cr + 1) * 32 + 16, cc, cr]);
  await wait(1500);
  await shot('1-critters');
  console.log('map', await page.evaluate(() => { const ph = window.__ph3d; const p = ph.me.c.root.position; const r = ph.api.state.run.player; const s = ph.rig.toScreen(p.clone()); return JSON.stringify({ root: [p.x, p.y, p.z], px: [r.x / 32, r.y / 32], scr: s }); }));
  const screenOfCell = (cell) => page.evaluate(([c, r]) => {
    const ph = window.__ph3d;
    // the mine's own camera is not ph.rig: map by the offset from the avatar (seen at 183, 462 on screen)
    const v = ph.me.c.root.position.clone().set(c + 0.5, 0.3, r + 0.5);
    const a = ph.rig.toScreen(ph.me.c.root.position.clone());
    const s = ph.rig.toScreen(v);
    return { x: 183 + s.x - a.x, y: 462 + s.y - a.y };
  }, [cell % cols, Math.floor(cell / cols)]);
  for (let k = 0; k < 6; k++) {
    const next = await page.evaluate(() => {
      const r = window.__ph3d.api.state.run;
      const h = r.dig.hollow;
      if (h.open) return null;
      const lit = h.lanterns.map((c) => r.dig.kinds[c] === 'lantern_lit');
      const n = lit.length;
      let best = null;
      for (let mask = 1; mask < 1 << n; mask++) {
        const s = lit.slice();
        const taps = [];
        for (let i = 0; i < n; i++) if (mask & (1 << i)) { for (const j of [i - 1, i, i + 1]) s[(j + n) % n] = !s[(j + n) % n]; taps.push(i); }
        if (s.every(Boolean) && (!best || taps.length < best.length)) best = taps;
      }
      return best ? h.lanterns[best[0]] : null;
    });
    if (next == null) break;
    const s = await screenOfCell(next);
    const before = await page.evaluate(() => { const r = window.__ph3d.api.state.run; return r.dig.hollow.lanterns.map((c) => r.dig.kinds[c]).join(','); });
    await page.touchscreen.tap(Math.round(s.x), Math.round(s.y));
    await wait(1600);
    const after = await page.evaluate(() => { const r = window.__ph3d.api.state.run; return { l: r.dig.hollow.lanterns.map((c) => r.dig.kinds[c]).join(','), hp: r.player.hp, en: r.enemies.map((e) => `${e.kind}@${Math.round(e.x / 32)},${Math.round(e.y / 32)} hp${e.hp}`).join(' ') }; });
    console.log('tap', next, JSON.stringify(s), before, '->', JSON.stringify(after));
    await shot(`2-tap-${k}`);
  }
  console.log('toasts', JSON.stringify((await toasts()).map((t) => t.slice(0, 120))));
}
console.log('errors', errors.length, errors.slice(0, 4).join(' | '));
if (process.env.HOLD) await wait(Number(process.env.HOLD));
await b.close();
