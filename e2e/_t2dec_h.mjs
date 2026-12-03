// TESTER 2 DEC LATE part H: trees in My realm by real touches: arrive, chop a tree down, pick the drops, plant a sapling, walk into a
// trunk with the stick, jump into a trunk with the stick held.
import { launch, newPlayer, hudDump, touch, VIEWS, log } from './_t2dec_lib.mjs';
const browser = await launch();
const only = process.argv[2];
for (const [key, w, h] of VIEWS.filter((v) => !only || v[0] === only)) {
  const { ctx, page, shot } = await newPlayer(browser, key + 'h', w, h, '?e2e&world=one');
  await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
  await page.waitForTimeout(4000);
  await shot('90-arrive');
  const feet = () => page.evaluate(() => { const f = window.__ph3d.realm.e2e.feet; return [+f.x.toFixed(2), +f.y.toFixed(2), +f.z.toFixed(2)]; });
  const trees = () => page.evaluate(() => window.__ph3d.realm.e2e.trees().list.map((t) => ({ key: t.key, x: t.x, y: t.y, z: t.z, kind: t.kind, stage: t.stage, hits: t.hits })));
  const list = await trees();
  const f0 = await feet();
  const d = (t, f) => Math.hypot(t.x + 0.5 - f[0], t.z + 0.5 - f[2]);
  list.sort((a, b) => d(a, f0) - d(b, f0));
  console.log(key, 'feet', JSON.stringify(f0), 'trees', list.length, JSON.stringify(list.slice(0, 5).map((t) => [t.kind, t.stage, +d(t, f0).toFixed(1), t.y])));
  const scr = (x, y, z, up = 0.5) => page.evaluate(([x, y, z, up]) => { const s = window.__ph3d.realm.e2e.screenOf(x, y, z, [0, 0, 0], up); return { x: s.x, y: s.y }; }, [x, y, z, up]);
  const pulse = async (dx, dy, ms) => { const o = { x: 100, y: h - 220 }; await touch(page, [o, { x: o.x + dx, y: o.y + dy }], { steps: 3, holdMs: ms }); await page.waitForTimeout(500); };
  // From the arrival spot: away from the land door first (screen left), then the stick's world axes (measured: right = +x -z, up = -x -z).
  const active = () => page.evaluate(() => window.__ph3d.realm.active);
  await pulse(-60, 0, 500);
  console.log(key, 'after stick left from arrival: realm', await active(), JSON.stringify(await feet()));
  const R = [1, -1], U = [-1, -1];
  // stick drive toward a world point, up to n pulses (world axes of the stick measured above)
  const drive = async (tx, tz, stopAt, n = 14) => {
    for (let i = 0; i < n; i++) {
      const f = await feet();
      const ex = tx - f[0], ez = tz - f[2], dist = Math.hypot(ex, ez);
      if (dist <= stopAt || !(await active())) return f;
      const r = (ex * R[0] + ez * R[1]) / Math.hypot(...R), u = (ex * U[0] + ez * U[1]) / Math.hypot(...U), L = Math.hypot(r, u) || 1;
      await pulse((r / L) * 60, (-u / L) * 60, Math.min(450, 60 + dist * 120));
    }
    return feet();
  };
  const grown = list.filter((t) => t.stage === 'grown');
  const T = grown.find((t) => Math.abs(t.y - f0[1]) <= 1) ?? grown[0];
  console.log(key, 'target', JSON.stringify(T), 'drive ->', JSON.stringify(await drive(T.x + 0.5, T.z + 0.5, 2.6)));
  await page.waitForTimeout(800);
  await shot('91-near-tree');
  const bag = () => page.evaluate(() => { return [...document.querySelectorAll('#ui .inv3d-cell')].map((c) => c.getAttribute('aria-label') || c.title).join(';'); });
  console.log(key, 'realm active', await active()); console.log(key, 'bag before', await bag());
  let taps = 0, state = null;
  for (; taps < 22; taps++) {
    const s = await scr(T.x, T.y + 1, T.z, 0.7);
    if (s.x < 5 || s.x > w - 5 || s.y < 60 || s.y > h - 80) { console.log(key, 'tree off screen', JSON.stringify(s)); break; }
    await page.touchscreen.tap(s.x, s.y);
    await page.waitForTimeout(taps === 0 ? 120 : 600);
    if (taps === 1) await shot('92-chopping');
    state = (await trees()).find((t) => t.key === T.key) ?? null;
    if (taps < 3 || !state || state.stage !== 'grown') console.log(key, 'tap', taps + 1, JSON.stringify(state && [state.stage, state.hits]), 'feet', JSON.stringify(await feet()));
    if (!state || state.stage !== 'grown') break;
  }
  await page.waitForTimeout(250);
  await shot('93-falling');
  await page.waitForTimeout(1200);
  await shot('94-felled');
  console.log(key, 'after fell', JSON.stringify(state), 'drops', await page.evaluate(() => JSON.stringify(window.__ph3d.realm.e2e.drops()).slice(0, 500)));
  await drive(T.x + 1.6, T.z + 1.6, 0.8, 6);
  await page.waitForTimeout(2500);
  await shot('95-picked');
  console.log(key, 'bag after', await bag());
  console.log(key, 'hotbar', await page.evaluate(() => [...document.querySelectorAll('#ui .hotbar-slot')].map((b) => b.getAttribute('aria-label') || b.title).join(' | ')));
  // plant a sapling if one is in the hotbar (else pick it from the bag drawer)
  let sap = page.locator('#ui .hotbar-slot[aria-label*="apling" i], #ui .hotbar-slot[title*="apling" i]').first();
  if (await sap.count()) {
    await sap.tap(); await page.waitForTimeout(500);
  } else {
    await page.locator('#ui .hotbar-bag').tap(); await page.waitForTimeout(900);
    await shot('96-bag');
    const cell = page.locator('#ui [title*="apling" i]:visible, #ui [aria-label*="apling" i]:visible').first();
    if (await cell.count()) { await cell.tap(); await page.waitForTimeout(600); await shot('96-bag-sapling'); } else console.log(key, 'no sapling in bag');
  }
  console.log(key, 'tool', await page.evaluate(() => String(window.__ph3d.realm.e2e.tool)), 'drawer buttons', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('#ui .inv3d-sheet button, #ui [class*=inv3d] button')].filter((b) => b.getBoundingClientRect().width && b.textContent.trim()).map((b) => b.textContent.trim()).slice(0, 20))));
  const sh = await hudDump(page);
  console.log(key, sh.filter((s) => /slot|inv|drop|use|hotbar/i.test(s)).slice(0, 20).join('\n '));
  await ctx.close();
}
await browser.close();
console.log('LOG\n' + [...new Set(log)].join('\n'));
