// VEIN HEARTS (26 Dec): a big vein as you meet it in the real game: the colour trail, the heart from four sides, taken first (the rest
// crumbles, as a film strip) and dug last. Real floors (newCaveRun), real digs through the mine's own input.
// node e2e/tools/mine-heart-26dec.mjs <port> <outdir> [--kinds=copper,iron] [--sizes=coal,copper] [--dig=big|small] [--pc]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const port = process.argv[2] ?? '4889';
const out = process.argv[3] ?? 'test-results/mine-heart';
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
const pc = process.argv.includes('--pc');
mkdirSync(out, { recursive: true });
const DEPTH = { coal: 2, copper: 2, iron: 3, mithril: 6 };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [];
const ctx = await browser.newContext({ viewport: pc ? { width: 1280, height: 800 } : { width: 360, height: 780 }, hasTouch: !pc, isMobile: !pc, deviceScaleFactor: 1, serviceWorkers: 'block' });
await ctx.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => (m.type() === 'error' || /shader/i.test(m.text())) && errors.push(m.text()));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0&stage=0`);
await page.waitForFunction(() => !!window.__ph3d || !!document.querySelector('input'), null, { timeout: 120000 });
await page.waitForTimeout(2500);
await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
await page.getByText('Open my tavern', { exact: true }).click();
await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 60000 });
await page.waitForTimeout(1500);
await page.evaluate(() => { const a = window.__ph3d.api; a.state.player.level = 5; void window.__ph3d.mine.askEnter(); });
for (const sel of ['.confirm-take, button:has-text("Take it")', '.mine-lift-btn[data-depth="1"]', '.confirm-yes']) {
  await page.waitForTimeout(900);
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
}
await page.waitForFunction(() => window.__ph3d.mine.active, null, { timeout: 20000 });
await page.waitForTimeout(1500);
const root = process.cwd().replaceAll('\\', '/');
let n = 70;
/** (`off`: the same place as it was before hearts.) Puts a real floor with a heart of this kind in the run, the avatar `back` cells before the heart on its trail. */
const floor = (kind, back, off = false) => page.evaluate(async ({ kind, back, off, root, n, depth }) => {
  const { newCaveRun } = await import(/* @vite-ignore */ `/@fs/${root}/shared/src/dungeon/run.ts`);
  const r0 = window.__ph3d.api.state.run;
  for (let seed = 1; seed < 3000; seed++) {
    const r = newCaveRun({ seed, xp: 0, gear: ['steel_pickaxe'], potions: 0, depth });
    const h = r.dig.hearts.find((x) => x.kind === kind && x.trail.length === 9 && x.vein.length >= 6);
    if (!h) continue;
    const C = r.map.cols;
    const i = h.trail[h.trail.length - back];
    window.__heart = h;
    window.__ph3d.api.state.run = { ...r, enemies: [], dig: { ...r.dig, hazards: [], mobs: 0, ...(off ? { hearts: undefined } : {}) }, map: { ...r.map, n }, player: { ...r0.player, minesMithril: true, hitsPerSwing: 1, pickReadyAt: 0, pendingDig: false, targetDig: null, path: [], x: (i % C + 0.5) * 32, y: (Math.floor(i / C) + 0.5) * 32 } };
    return { seed, depth, h };
  }
  return null;
}, { kind, back, off, root, n: n++, depth: DEPTH[kind] ?? 5 });
const run = () => page.evaluate(() => { const r = window.__ph3d.api.state.run; return { bag: r.bag.slots.map((s) => `${s.id} ${s.qty}`), standing: window.__heart.vein.map((c) => r.dig.kinds[c]) }; });
const shot = async (name) => { await page.screenshot({ path: `${out}/${name}.png` }); console.log('shot', name); };
/** Holds the pickaxe on a cell until it is gone (the mine's own input, on its own beat). */
const dig = (cell) => page.evaluate(async (cell) => {
  const t0 = performance.now();
  for (;;) {
    const r = window.__ph3d.api.state.run;
    if (!r.dig.kinds[cell] || performance.now() - t0 > 12000) return Math.round(performance.now() - t0);
    if (!(r.player.pendingDig && r.player.targetDig === cell) && r.timeMs >= r.player.pickReadyAt - 100) window.__ph3d.mine.e2eInput({ t: 'click_dig', c: cell % r.map.cols, r: Math.floor(cell / r.map.cols) });
    await new Promise((ok) => setTimeout(ok, 40));
  }
}, cell);
// --sizes=copper,coal,...: a real floor where a small, a normal and a big node of that ore stand close together, from four sides.
for (const kind of arg('sizes', '').split(',').filter(Boolean)) {
  await page.evaluate((w) => { window.__want = w; }, arg('dig', 'big'));
  const got = await page.evaluate(async ({ kind, root, n }) => {
    const { newCaveRun } = await import(/* @vite-ignore */ `/@fs/${root}/shared/src/dungeon/run.ts`);
    const { oreSizeAt } = await import(/* @vite-ignore */ `/@fs/${root}/shared/src/dungeon/oreSize.ts`);
    const r0 = window.__ph3d.api.state.run;
    let best = null;
    for (let seed = 1; seed < 400; seed++) for (const depth of [4, 6, 8]) {
      const r = newCaveRun({ seed, xp: 0, gear: ['steel_pickaxe'], potions: 0, depth });
      const C = r.map.cols, k = r.dig.kinds;
      const mine = k.flatMap((x, i) => (x === kind && !r.dig.walls?.some((v) => v.trunk.includes(i)) ? [i] : []));
      if (mine.length < 4) continue;
      for (const c of mine) for (const at of [c - 1, c + 1, c - C, c + C]) {
        if (k[at] !== '') continue;
        const near = mine.filter((m) => Math.max(Math.abs((m % C) - (at % C)), Math.abs(Math.floor(m / C) - Math.floor(at / C))) <= 2);
        const sizes = new Set(near.map((m) => (r.dig.hearts.some((h) => h.cell === m) ? 'heart' : oreSizeAt(r.dig, m))));
        const score = sizes.size * 10 - near.length + ([at - 1, at + 1, at - C, at + C].some((m) => r.dig.sizes[m] === window.__want) ? 5 : 0);
        if (!best || score > best.score) best = { score, seed, depth, at, sizes: [...sizes], r };
      }
    }
    if (!best) return null;
    const { r, at } = best, C = r.map.cols;
    window.__ph3d.api.state.run = { ...r, enemies: [], dig: { ...r.dig, hazards: [], mobs: 0 }, map: { ...r.map, n }, player: { ...r0.player, minesMithril: true, pickReadyAt: 0, pendingDig: false, targetDig: null, path: [], x: (at % C + 0.5) * 32, y: (Math.floor(at / C) + 0.5) * 32 } };
    window.__near = [at - 1, at + 1, at - C, at + C].filter((c) => r.dig.kinds[c] === kind).sort((a, b) => (r.dig.sizes[b] === window.__want ? 1 : 0) - (r.dig.sizes[a] === window.__want ? 1 : 0));
    return { seed: best.seed, depth: best.depth, sizes: best.sizes, near: window.__near };
  }, { kind, root, n: n++ });
  console.log(kind, JSON.stringify(got));
  await page.waitForTimeout(2600);
  for (let i = 0; i < 4; i++) { await shot(`${kind}-sizes-${i * 90}`); await page.evaluate(() => window.__ph3d.mine.turn(1)); await page.waitForTimeout(900); }
  // One node dug: its name on the label, and the hits it took.
  if (got?.near.length) {
    const hits = page.evaluate((c) => new Promise((ok) => { let n = 0; const t = setInterval(() => { const d = window.__ph3d.api.state.run.dig; n = Math.max(n, d.hits[c] ?? 0); if (!d.kinds[c]) { clearInterval(t); ok(n + 1); } }, 15); setTimeout(() => ok(-1), 15000); }), got.near[0]);
    const done = dig(got.near[0]);
    await page.waitForTimeout(650);
    await shot(`${kind}-sizes-dig`);
    await done;
    console.log('hits', await hits);
  }
  console.log('calls', await page.evaluate(() => window.__ph3d.stage.renderer.info.render.calls), 'tris', await page.evaluate(() => window.__ph3d.stage.renderer.info.render.triangles));
}
for (const kind of arg('kinds', 'copper,iron').split(',').filter(Boolean)) {
  await floor(kind, 1, true);
  await page.waitForTimeout(2500);
  await shot(`${kind}-0-before`);
  const got = await floor(kind, 7);
  console.log(kind, JSON.stringify(got));
  if (!got) continue;
  await page.waitForTimeout(2500);
  await shot(`${kind}-1-trail`);
  await floor(kind, 1);
  await page.waitForTimeout(3000);
  await shot(`${kind}-2-heart-0`);
  for (let i = 1; i < 4; i++) { await page.evaluate(() => window.__ph3d.mine.turn(1)); await page.waitForTimeout(900); await shot(`${kind}-2-heart-${i * 90}`); }
  await page.evaluate(() => window.__ph3d.mine.turn(1));
  await page.waitForTimeout(900);
  console.log('calls', await page.evaluate(() => window.__ph3d.stage.renderer.info.render.calls));
  const first = dig(got.h.cell);
  await page.waitForTimeout(700);
  await shot(`${kind}-3-first-blow`);
  await page.waitForFunction((c) => !window.__ph3d.api.state.run.dig.kinds[c], got.h.cell, { polling: 10 });
  for (let i = 0; i < 10; i++) await page.screenshot({ path: `${out}/${kind}-4-crumble-${i}.png` });
  console.log('heart first: ms', await first);
  await page.waitForTimeout(1200);
  await shot(`${kind}-5-after`);
  console.log(JSON.stringify(await run()));
  // The neat way.
  await floor(kind, 1);
  await page.waitForTimeout(1500);
  const t0 = Date.now();
  for (let left = got.h.vein.filter((c) => c !== got.h.cell); left.length;) {
    const cell = await page.evaluate((left) => { const r = window.__ph3d.api.state.run, C = r.map.cols; return left.find((c) => [c - 1, c + 1, c - C, c + C].some((x) => r.dig.kinds[x] === '')); }, left);
    await dig(cell);
    left = left.filter((c) => c !== cell);
    if (left.length === 2) await shot(`${kind}-6-neat-half`);
  }
  await dig(got.h.cell);
  console.log('neat: ms', Date.now() - t0);
  await page.waitForTimeout(900);
  await shot(`${kind}-7-neat-done`);
  await page.waitForTimeout(1500);
  console.log(JSON.stringify(await run()));
}
console.log('errors', JSON.stringify([...new Set(errors)].slice(0, 6)));
await browser.close();
