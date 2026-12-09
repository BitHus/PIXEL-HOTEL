// L2e TOWN PARK S1 check + S2 look: REAL TOUCH taps at 412x915 (no walk hooks): square -> west road -> park, fishing, woodcutting, the
// bait tray, back by the south gate; a NEW staged save (grey road) and an OLD save (no Player.staged: road open). Then S2 shots + the
// draw calls / triangles of the park (?park2=0 = no park life, for the before number). Writes docs/art-sheets/park-s2/.
// node e2e/tools/park-s2.mjs <port> [query]   (dev server: npx vite --port <port> --strictPort in client/)
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5362';
const extra = process.argv[3] ?? '';
const onlyC = process.env.ONLY_C === '1';
const tagC = process.env.TAG ?? 'after';
const out = 'docs/art-sheets/park-s2';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const report = { checks: {}, stats: {}, errors: [] };
const log = (...a) => console.log(...a);
const check = (k, v) => {
  report.checks[k] = v;
  log('CHECK', k, JSON.stringify(v));
};

async function measure(page) {
  return page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => {
    const ph = window.__ph3d;
    const r = ph.stage.renderer;
    r.render(ph.stage.scene, ph.rig.camera);
    ok({ calls: r.info.render.calls, tris: r.info.render.triangles });
  })));
}

async function start(query, ctxIn = null) {
  const ctx = ctxIn ?? (await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => report.errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && report.errors.push(m.text().slice(0, 200)));
  await page.routeWebSocket(/.*/, () => {});
  if (!ctxIn) {
    await page.addInitScript(() => {
      localStorage.setItem('ph3d:updateLettersOff', '1');
      let a = 11;
      Math.random = () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    });
  }
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&${query}${extra ? `&${extra}` : ''}`);
  await page.waitForTimeout(4000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess').catch(() => {});
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.click().catch(() => {});
    await page.waitForTimeout(900);
  }
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  return { ctx, page };
}

/** Screen point of a world px point (y = height in units), or null when behind the camera. */
async function screenOf(page, x, y, h = 0) {
  return page.evaluate(([x, y, h]) => {
    const ph = window.__ph3d;
    const cam = ph.rig.camera;
    const V = cam.position.constructor;
    const v = new V(x / 32, h, y / 32).project(cam);
    return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, z: v.z };
  }, [x, y, h]);
}

/** One real touch tap at a world point (clamped into the safe middle of the screen along the line from the avatar). */
async function tapWorld(page, x, y, h = 0) {
  const me = await page.evaluate(() => window.__ph3d.me.pos);
  const a = await screenOf(page, me.x, me.y);
  let s = await screenOf(page, x, y, h);
  const inside = (p) => p.x > 30 && p.x < 382 && p.y > 160 && p.y < 760 && p.z < 1;
  if (!inside(s)) {
    // Walk part of the way: the farthest point on the line that is on screen.
    for (let k = 0.9; k > 0.05; k -= 0.1) {
      const p = await screenOf(page, me.x + (x - me.x) * k, me.y + (y - me.y) * k, h);
      if (inside(p)) {
        s = p;
        break;
      }
    }
    if (!inside(s)) s = { x: Math.min(380, Math.max(32, a.x + (s.x - a.x) * 0.3)), y: Math.min(760, Math.max(170, a.y + (s.y - a.y) * 0.3)) };
  }
  await page.touchscreen.tap(Math.round(s.x), Math.round(s.y));
  return s;
}

const kindNow = (page) => page.evaluate(() => (window.__ph3d.places.square().inSquare ? 'square' : window.__ph3d.view.room.kind));

/** Taps toward a world point until `done` is true (or tries run out). */
async function tapWalk(page, x, y, done, tries = 30, waitMs = 1300) {
  for (let i = 0; i < tries; i++) {
    if (await done()) return i;
    await tapWorld(page, x, y);
    await page.waitForTimeout(waitMs);
  }
  return (await done()) ? tries : -1;
}

// ---------- A: a NEW staged save: the west road is grey ----------
if (!onlyC) {
  const { ctx, page } = await start('park=1');
  const st = await page.evaluate(async () => (await window.__ph3d.api.getStaging?.()) ?? null);
  check('new save staged / lake open', st ? [st.staged, st.open.includes('lake')] : 'no getStaging');
  await page.evaluate(() => window.__ph3d.places.square().enter());
  await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 20000 });
  await page.waitForTimeout(2000);
  await page.evaluate(() => window.__ph3d.places.square().openTownMap());
  await page.waitForTimeout(1200);
  const west = page.locator('[data-exit="west"]');
  check('new save west exit disabled', (await west.count()) ? await west.isDisabled() : 'no button');
  check('new save west exit text', (await west.count()) ? (await west.innerText()).replace(/\s+/g, ' ') : '');
  await page.screenshot({ path: `${out}/a-new-save-townmap.png` });
  await page.keyboard.press('Escape');
  await ctx.close();
}

// ---------- B: an OLD save (no Player.staged): walk by touch into the park and back ----------
if (!onlyC) {
  const { ctx, page } = await start('park=1');
  // Make it an old save: drop Player.staged from every stored save, reload.
  const dropped = await page.evaluate(() => {
    let n = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      const raw = localStorage.getItem(k);
      if (!raw || !raw.includes('"staged"')) continue;
      try {
        const j = JSON.parse(raw);
        if (j?.state?.player && 'staged' in j.state.player) {
          delete j.state.player.staged;
          localStorage.setItem(k, JSON.stringify(j));
          n++;
        }
      } catch {}
    }
    return n;
  });
  check('old save: staged field dropped from saves', dropped);
  await page.reload();
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
  await page.waitForTimeout(4000);
  await page.evaluate(() => window.__ph3d.places.square().enter());
  await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 20000 });
  await page.waitForTimeout(2500);
  // The west road (stalls.json town.exits west: col 0, row 22): Worlds (on the square = the town map) -> the west exit, both REAL taps.
  const tapEl = async (sel) => {
    const b = await page.locator(sel).first().boundingBox();
    if (!b) return false;
    await page.touchscreen.tap(Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2));
    return true;
  };
  const t0 = Date.now();
  // A fresh game still hides Worlds until the first serve (hudReveal): then the map opens by its hook, the exit is still a real tap.
  const hasWorlds = (await page.locator('[aria-label^="Worlds"]').count()) > 0 && (await page.locator('[aria-label^="Worlds"]').first().isVisible());
  const w1 = hasWorlds ? await tapEl('[aria-label^="Worlds"]') : (await page.evaluate(() => window.__ph3d.places.square().openTownMap()), 'hook');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/b-old-save-townmap.png` });
  const westText = await page.locator('[data-exit="west"]').first().getAttribute('aria-label').catch(() => null);
  check('old save: west exit aria-label', westText);
  // The map opens zoomed on you: zoom out (the '-' button) until the west road shows.
  for (let i = 0; i < 3; i++) {
    const minus = page.locator('.tw-zout').first();
    if (await minus.count()) await tapEl('.tw-zout');
    await page.waitForTimeout(400);
  }
  await page.screenshot({ path: `${out}/b-old-save-townmap-out.png` });
  const w2 = await tapEl('[data-exit="west"]');
  const p0 = await page.evaluate(() => ({ ...window.__ph3d.me.pos }));
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${out}/b-old-save-after-exit-tap.png` });
  check('old save: after the exit tap (pos then, pos 3 s later, panel)', [p0, await page.evaluate(() => window.__ph3d.me.pos), await page.evaluate(() => document.querySelector('.tw-exit') ? 'map open' : 'map closed')]);
  await page.waitForFunction(() => window.__ph3d.view.room.kind === 'lakeside' && !window.__ph3d.places.square().inSquare, null, { timeout: 60000 }).catch(() => {});
  check('old save: touch Worlds -> west exit -> park (tapped, kind, ms)', [w1, w2, await kindNow(page), Date.now() - t0]);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${out}/b-old-save-park-arrive.png` });
  const ribbon = await page.evaluate(() => document.body.innerText.includes('Town park'));
  check('park name shows (Town park in page text)', ribbon);

  // Woodcutting: tap a tree five times (real taps), count the wood.
  const woodBefore = await page.evaluate(async () => (await window.__ph3d.api.getState?.())?.player?.materials?.wood ?? null);
  const tree = await page.evaluate(async () => {
    const lv = await window.__ph3d.api.getLakeside();
    const me = window.__ph3d.me.pos;
    const i = lv.trees.map((t, i) => ({ t, i })).filter((o) => o.t.regrowInMs === null);
    return { n: lv.trees.length, me, trees: i.length };
  });
  check('lakeside trees standing', tree);
  // Tree anchors come from shared treeAnchor: ask the scene for the tree roots (userData.tree).
  const anchors = await page.evaluate(() => {
    const out = [];
    window.__ph3d.stage.scene.traverse((o) => {
      if (o.userData && typeof o.userData.tree === 'number') out.push({ i: o.userData.tree, x: o.position.x * 32, y: (o.position.z + 0.25) * 32 });
    });
    return out;
  });
  const me0 = await page.evaluate(() => window.__ph3d.me.pos);
  anchors.sort((a, b) => Math.hypot(a.x - me0.x, a.y - me0.y) - Math.hypot(b.x - me0.x, b.y - me0.y));
  const t = anchors[0];
  let chopped = 'no tree';
  if (t) {
    const bag = async () => page.evaluate(async () => {
      const inv = await window.__ph3d.api.getInventory();
      return inv.materials.wood ?? 0;
    });
    const before = await bag();
    for (let i = 0; i < 9; i++) {
      await tapWorld(page, t.x, t.y, 0.9);
      await page.waitForTimeout(i === 0 ? 2600 : 700);
    }
    await page.waitForTimeout(1500);
    chopped = { before, after: await bag(), tree: t.i };
  }
  check('woodcutting by taps (wood before/after)', chopped);
  void woodBefore;

  // Fishing: tap the water near the pier end; the line goes out (lake.fishing).
  const pickWater = () => page.evaluate(() => {
    const ph = window.__ph3d;
    const room = ph.view.room;
    const cands = [];
    for (let y = 16; y < room.h; y += 32) for (let x = 16; x < room.w; x += 32) if (ph.lake.waterAt({ x, y })) cands.push({ x, y });
    // Only water that is on screen (a real finger can reach it), far from any tree (a tree tap wins over the water).
    const cam = ph.rig.camera;
    const V = cam.position.constructor;
    const trees = [];
    ph.stage.scene.traverse((o) => typeof o.userData?.tree === 'number' && trees.push({ x: o.position.x * 32, y: (o.position.z + 0.25) * 32 }));
    const ok = cands.filter((c) => {
      const v = new V(c.x / 32, -0.14, c.y / 32).project(cam);
      const sx = (v.x + 1) / 2 * innerWidth;
      const sy = (1 - v.y) / 2 * innerHeight;
      return sx > 30 && sx < 382 && sy > 150 && sy < 760 && trees.every((t) => Math.hypot(t.x - c.x, t.y - c.y) > 36);
    });
    const me = ph.me.pos;
    ok.sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y));
    const pick = ok[1] ?? ok[0] ?? null;
    return pick ?? { far: cands.sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[3] ?? null };
  });
  let water = await pickWater();
  for (let i = 0; i < 4 && water?.far; i++) {
    await tapWorld(page, water.far.x, water.far.y, -0.14);
    await page.waitForTimeout(2500);
    if (await page.evaluate(() => window.__ph3d.lake.fishing)) { water = { x: water.far.x, y: water.far.y, castOnWalk: true }; break; }
    water = await pickWater();
  }
  if (water?.far !== undefined) water = null;
  let fishing = 'no water';
  if (water) {
    let seen = water.castOnWalk === true;
    let tries = 0;
    const toasts = [];
    for (; tries < 3 && !seen; tries++) {
      await tapWorld(page, water.x, water.y, -0.14);
      for (let i = 0; i < 12 && !seen; i++) {
        await page.waitForTimeout(250);
        seen = await page.evaluate(() => window.__ph3d.lake.fishing);
        const t = await page.evaluate(() => [...document.querySelectorAll('.toast, .ui-toast, [class*="toast-"]')].filter((e) => e.childElementCount === 0).map((e) => e.textContent?.trim().slice(0, 80)).filter(Boolean).join(' | '));
        if (t && !toasts.includes(t)) toasts.push(t);
      }
    }
    fishing = { lineOut: seen, tries, toasts, water };
    if (!seen) {
      fishing.diag = await page.evaluate(async (w) => {
        const ph = window.__ph3d;
        const plan = await ph.api.castAt(w);
        const s = plan ? await ph.api.fishStart() : null;
        return { plan: plan ? { spot: plan.spot, n: plan.path.length } : null, start: s ? Object.keys(s).slice(0, 6) : null, me: ph.me.pos };
      }, water);
    }
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}/b-park-fishing.png` });
    const bait = await page.evaluate(() => {
      const el = document.querySelector('.bait-row, .lake-bait, [class*="bait"]');
      return el ? { cls: el.className, shown: getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().height > 0 } : null;
    });
    fishing.baitTray = bait;
    // Reel by touch: press and hold when the bobber dips, a few rounds.
    for (let i = 0; i < 40; i++) {
      const f = await page.evaluate(() => window.__ph3d.lake.fishing);
      if (!f) break;
      await page.touchscreen.tap(206, 500);
      await page.waitForTimeout(400);
    }
    fishing.endedAfterTaps = !(await page.evaluate(() => window.__ph3d.lake.fishing));
  }
  check('fishing by touch', fishing);

  // Back by the south gate: tap the gate cells.
  const gate = await page.evaluate(() => {
    const room = window.__ph3d.view.room;
    return { x: room.w / 2, y: room.h - 16 };
  });
  const t1 = Date.now();
  const gTaps = await tapWalk(page, gate.x, gate.y, async () => (await kindNow(page)) === 'square', 20, 1300);
  check('park south gate -> square by touch (taps, ms)', [gTaps, Date.now() - t1]);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/b-back-on-square.png` });
  await ctx.close();
}

// ---------- C: S2 shots + cost (park on, life on or ?park2=0 via extra) ----------
{
  const { ctx, page } = await start('park=1&stage=0');
  await page.evaluate(() => window.__ph3d.places.enterPark());
  await page.waitForFunction(() => window.__ph3d.view.room.kind === 'lakeside' && !window.__ph3d.places.square().inSquare, null, { timeout: 30000 });
  await page.waitForTimeout(6000);
  await page.addStyleTag({ content: '#ui > *:not(canvas){visibility:hidden !important}' });
  const tag = tagC;
  for (const night of [false, true]) {
    await page.evaluate((n) => window.__ph3d.stage.setNight(n), night);
    await page.waitForTimeout(2500);
    const k = `${tag}-${night ? 'night' : 'day'}`;
    report.stats[k] = await measure(page);
    await page.screenshot({ path: `${out}/c-${k}.png` });
    log(k, JSON.stringify(report.stats[k]));
  }
  await page.evaluate(() => window.__ph3d.stage.setNight(false));
  await page.waitForTimeout(12000);
  report.stats[`${tag}-day-later`] = await measure(page);
  await page.screenshot({ path: `${out}/c-${tag}-day-later.png` });
  // A wide look (zoom out) for the whole park.
  await page.evaluate(() => window.__ph3d.rig?.zoomBy?.(0.7));
  await page.waitForTimeout(1500);
  report.stats[`${tag}-wide`] = await measure(page);
  await page.screenshot({ path: `${out}/c-${tag}-wide.png` });
  await page.evaluate(() => window.__ph3d.rig?.zoomBy?.(1 / 0.7));
  await page.waitForTimeout(1200);
  // S2: sit on a bench by a REAL tap (the bench nearest on screen), then up again with a floor tap.
  if (tag === 'after') {
    await page.addStyleTag({ content: '#ui > *:not(canvas){visibility:visible !important}' });
    const benches = [[5.0, 12.47], [14.5, 12.47], [9.5, -0.55], [14.0, -0.55], [-0.6, 4.6]];
    let sat = null;
    for (const [bx, bz] of benches) {
      const s = await screenOf(page, bx * 32, bz * 32, 0.45);
      if (!(s.x > 30 && s.x < 382 && s.y > 160 && s.y < 740)) continue;
      await page.touchscreen.tap(Math.round(s.x), Math.round(s.y));
      for (let i = 0; i < 24; i++) {
        await page.waitForTimeout(400);
        if (await page.evaluate(() => window.__ph3d.me.c.seated)) break;
      }
      sat = { bench: [bx, bz], seated: await page.evaluate(() => window.__ph3d.me.c.seated), pos: await page.evaluate(() => window.__ph3d.me.pos) };
      break;
    }
    check('S2 sit on a park bench by a real tap', sat ?? 'no bench on screen');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}/c-after-sitting.png` });
    // Up again: a tap on the floor walks off the bench.
    const me = await page.evaluate(() => window.__ph3d.me.pos);
    await tapWorld(page, 9 * 32, 8 * 32);
    await page.waitForTimeout(3000);
    check('S2 a floor tap gets up and walks (seated, pos before, pos after)', [await page.evaluate(() => window.__ph3d.me.c.seated), me, await page.evaluate(() => window.__ph3d.me.pos)]);
    // The townsfolk: how many are seen and what they do.
    check('S2 park folk (visible, seated)', await page.evaluate(() => {
      const g = window.__ph3d.stage.scene.getObjectByName('park-life');
      if (!g) return 'no park-life group';
      let shown = 0;
      g.children.forEach((c) => c.type === 'Group' && c.children.length && c.visible && shown++);
      return { groups: g.children.length, shown };
    }));
    // Back to the square by the gate hook: the west road with its park sign.
    await page.evaluate(() => window.__ph3d.places.leavePark()?.());
    await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 20000 });
    await page.waitForTimeout(4000);
    await page.screenshot({ path: `${out}/c-square-west-road-sign.png` });
  }
  await ctx.close();
}

writeFileSync(`${out}/report${extra.includes('park2=0') ? '-before' : ''}.json`, JSON.stringify(report, null, 2));
log('errors', report.errors.length, report.errors.slice(0, 8));
await browser.close();
