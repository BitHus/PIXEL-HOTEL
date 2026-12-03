// WG4 + WG5 WATER IN 3D (coder, 2 Dec): headless check of the realm water mesh, the bucket and the cast at any water. ONE tab at a time.
// Usage: node e2e/_water.mjs <port> [gen2]   (a BUILD served on your own port: cd client && npx vite preview --port <port> --strictPort)
//   default: gen 1 land (the W6 pond): water meshes, a real tap on the pond casts (realmFish), the bucket scoops the pond, a dug
//            1-cell hole takes a pour (placed water on screen), a pour on open ground is refused with a toast.
//   gen2:    the saved realm is swapped for a gen 2 island BEFORE entering (REALM_GEN2_ENABLED stays false in code): water meshes,
//            draw calls, triangles and frame times (CPU x4 when THROTTLE=4).
// Shots go to r-water-shots/. Prints one JSON line per viewport.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const port = process.argv[2];
const gen2 = process.argv[3] === 'gen2';
const out = 'r-water-shots';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const views = [{ name: 'phone', width: 360, height: 780, dpr: 2, touch: true }, ...(process.env.PC ? [{ name: 'pc', width: 1280, height: 800, dpr: 1, touch: false }] : [])];
for (const v of views) {
  const ctx = await browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.dpr, hasTouch: v.touch, reducedMotion: process.env.REDUCED ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  if (process.env.THROTTLE) {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.THROTTLE) });
  }
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/?notitle&e2e&world=one`);
  await page.waitForTimeout(2500);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(700);
  }
  await page.waitForTimeout(3000);
  // A forged bucket (gear) and, for gen2, a fresh gen 2 island in place of the saved gen 1 land.
  await page.evaluate((g2) => {
    const api = window.__ph3d.api;
    if (!api.state.player.gear.includes('bucket')) api.state.player.gear.push('bucket');
    if (g2) {
      const base = ['air', 'bedrock', 't:stone', 't:dirt', 'grass', 'lava', 't:sand', 't:path', 't:tilled', 't:fence', 't:cobble', 't:planks', 't:thatch', 't:brick', 't:clay', 't:moss', 't:heath'];
      const r = api.state.realm;
      api.state.realm = { ...r, gen: 2, size: 96, palette: base, chunks: {}, plants: {}, spawn: null, water: undefined, trees: undefined, cracks: {}, drops: [] };
    }
  }, gen2);
  await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
  await page.waitForTimeout(4000);
  const res = { view: v.name, gen: gen2 ? 2 : 1 };
  const water = () => page.evaluate(() => window.__ph3d.realm.e2e.water());
  const toasts = () => page.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent.trim()).filter(Boolean));
  // Tap-walk toward a cell (floor taps at the screen edge, never on water) until its top face is well on screen; its screen point.
  const bring = async (t) => {
    let p = null;
    for (let i = 0; i < 14; i++) {
      p = await page.evaluate((c) => window.__ph3d.realm.e2e.screenOf(c.x, c.y, c.z, [0, 1, 0]), t);
      if (p.x > 40 && p.x < v.width - 40 && p.y > 150 && p.y < v.height - 230) break;
      const tx = Math.max(30, Math.min(v.width - 30, p.x));
      const ty = Math.max(140, Math.min(v.height - 220, p.y));
      const hitWater = await page.evaluate(([x, y]) => { const r = window.__ph3d.realm.e2e; const h = r.pick(x, y); return !!h && r.kindAt(h.x, h.y, h.z) === 'water'; }, [tx, ty]);
      if (hitWater) break;
      await page.mouse.click(tx, ty);
      await page.waitForTimeout(1800);
    }
    return { sx: p.x, sy: p.y };
  };
  res.enter = await water();
  res.stats = await page.evaluate(() => {
    const s = window.__ph3d.realm.stats();
    return { calls: s.calls, tris: s.triangles, mode: s.chunk?.mode };
  });
  // Frame times over 3 s (rAF deltas).
  res.frames = await page.evaluate(
    () =>
      new Promise((ok) => {
        const d = [];
        let last = performance.now();
        const t0 = last;
        const tick = (t) => {
          d.push(t - last);
          last = t;
          if (t - t0 < 3000) requestAnimationFrame(tick);
          else {
            d.sort((a, b) => a - b);
            ok({ n: d.length, p50: +d[Math.floor(d.length / 2)].toFixed(1), p95: +d[Math.floor(d.length * 0.95)].toFixed(1) });
          }
        };
        requestAnimationFrame(tick);
      }),
  );
  await page.screenshot({ path: `${out}/${v.name}-gen${res.gen}-enter.png` });
  if (!gen2) {
    // The nearest water cell's top face on screen (the W6 pond).
    const target = await page.evaluate(() => {
      const r = window.__ph3d.realm.e2e;
      const g = r.grid;
      const f = r.feet;
      let best = null;
      for (let z = g.z0; z < g.z0 + g.size; z++)
        for (let x = g.x0; x < g.x0 + g.size; x++)
          for (let y = g.h - 2; y > 0; y--) {
            const id = g.cells[(y * g.d + z) * g.w + x];
            if (id === 0) continue;
            if (id === 255 && g.cells[((y + 1) * g.d + z) * g.w + x] === 0) {
              const d = Math.hypot(x + 0.5 - f.x, z + 0.5 - f.z);
              if (!best || d < best.d) best = { x, y, z, d };
            }
            break;
          }
      if (!best) return null;
      const p = r.screenOf(best.x, best.y, best.z, [0, 1, 0]);
      return { ...best, sx: p.x, sy: p.y };
    });
    if (target) Object.assign(target, await bring(target));
    res.pond = target;
    if (target) {
      // 1) A real tap on the water: realmFish walks to a bank and casts with the lake's reel.
      await page.mouse.click(target.sx, target.sy);
      await page.waitForTimeout(3500);
      res.cast = await page.evaluate(() => {
        const f = window.__ph3d.api.fish;
        return f ? { phase: f.phase, catchId: f.catchId } : null;
      });
      await page.screenshot({ path: `${out}/${v.name}-cast.png` });
      res.castToasts = await toasts();
      // Bring the line in (Escape), then the bucket.
      await page.keyboard.press('Escape');
      await page.waitForTimeout(400);
      await page.locator('.rl3d-bucket').dispatchEvent('pointerdown');
      await page.waitForTimeout(200);
      const p2 = await page.evaluate((t) => window.__ph3d.realm.e2e.screenOf(t.x, t.y, t.z, [0, 1, 0]), target);
      await page.mouse.click(p2.x, p2.y);
      await page.waitForTimeout(2500);
      res.afterScoop = await water();
      // 2) Pour on open ground (no basin): refused with a toast.
      const ground = await page.evaluate(() => {
        const r = window.__ph3d.realm.e2e;
        const g = r.grid;
        const c = r.cell;
        for (const [dx, dz] of [[2, 0], [0, 2], [-2, 0], [0, -2], [1, 1]]) {
          const x = c.x + dx;
          const z = c.z + dz;
          for (let y = g.h - 2; y > 0; y--) {
            const id = g.cells[(y * g.d + z) * g.w + x];
            if (id === 0) continue;
            if (id === 255) break;
            const p = r.screenOf(x, y, z, [1, 0, 0]);
            return { x, y, z, sx: p.x, sy: p.y };
          }
        }
        return null;
      });
      if (ground) {
        await page.mouse.click(ground.sx, ground.sy);
        await page.waitForTimeout(1500);
        res.groundPour = { toasts: await toasts(), water: await water() };
      }
      // 3) Dig a 2 x 2 hole near the avatar (API hits), then pour into it with a real tap on a floor cell the camera sees: placed water.
      const hole = await page.evaluate(async () => {
        const api = window.__ph3d.api;
        const r = window.__ph3d.realm.e2e;
        const g = r.grid;
        const c = r.cell;
        const y = c.y - 1;
        const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
        const at = (x, z) => g.cells[(y * g.d + z) * g.w + x];
        const soil = (x, z) => at(x, z) === 4 || at(x, z) === 3;
        const solid = (x, z) => at(x, z) !== 0 && at(x, z) !== 255;
        for (let dz = -4; dz <= 3; dz++)
          for (let dx = -4; dx <= 3; dx++) {
            const x0 = c.x + dx;
            const z0 = c.z + dz;
            if (Math.abs(dx) < 1 && Math.abs(dz) < 1) continue;
            const cells = [[x0, z0], [x0 + 1, z0], [x0, z0 + 1], [x0 + 1, z0 + 1]];
            if (cells.some(([x, z]) => (x === c.x || x === c.x - 1 || x === c.x + 1) && (z === c.z || z === c.z - 1 || z === c.z + 1))) continue;
            if (!cells.every(([x, z]) => soil(x, z) && g.cells[((y + 1) * g.d + z) * g.w + x] === 0)) continue;
            let ring = true;
            for (let zz = z0 - 1; zz <= z0 + 2; zz++) for (let xx = x0 - 1; xx <= x0 + 2; xx++) if (!solid(xx, zz)) ring = false;
            if (!ring) continue;
            let first = true;
            let skip = false;
            for (const [x, z] of cells) {
              let res = null;
              for (let i = 0; i < 12; i++) {
                res = await api.realmHit({ x, y, z }, true);
                if (res.kind === 'broken' || (res.kind === 'refused' && res.problem !== 'cooldown')) break;
                await sleep(320);
              }
              if (res?.kind !== 'broken' && first) {
                skip = true;
                break;
              }
              if (res?.kind !== 'broken') return { x0, z0, y, failed: res?.kind ?? null, problem: res?.problem ?? null };
              first = false;
            }
            if (!skip) return { x0, z0, y };
          }
        return null;
      });
      res.hole = hole;
      if (hole && !hole.failed) {
        await page.evaluate(async () => {
          await window.__ph3d.realm.leave();
          await window.__ph3d.realm.enter();
        });
        await page.waitForTimeout(2500);
        await bring({ x: hole.x0, y: hole.y - 1, z: hole.z0 });
        await page.locator('.rl3d-bucket').dispatchEvent('pointerdown');
        await page.waitForTimeout(200);
        const ph = await page.evaluate((hl) => {
          const r = window.__ph3d.realm.e2e;
          for (const [x, z] of [[hl.x0, hl.z0], [hl.x0 + 1, hl.z0], [hl.x0, hl.z0 + 1], [hl.x0 + 1, hl.z0 + 1]]) {
            const p = r.screenOf(x, hl.y - 1, z, [0, 1, 0]);
            const h = r.pick(p.x, p.y);
            if (h && h.x === x && h.z === z && h.y === hl.y - 1 && h.n[1] === 1) return { sx: p.x, sy: p.y, x, z };
          }
          return null;
        }, hole);
        res.holeTap = ph;
        if (ph) {
          await page.mouse.click(ph.sx, ph.sy);
          await page.waitForTimeout(4000);
          res.pour = {
            kind: await page.evaluate(([x, y, z]) => window.__ph3d.realm.e2e.kindAt(x, y, z), [ph.x, hole.y, ph.z]),
            saved: await page.evaluate(() => window.__ph3d.api.state.realm.water ?? []),
            water: await water(),
            toasts: await toasts(),
          };
          if (res.pour.kind !== 'water') res.pour.around = await page.evaluate(async (hl) => { const g = window.__ph3d.realm.e2e.grid; const rows = []; for (const y of [hl.y - 1, hl.y, hl.y + 1]) for (let z = hl.z0 - 1; z <= hl.z0 + 2; z++) { let row = y + ':'; for (let x = hl.x0 - 1; x <= hl.x0 + 2; x++) row += ' ' + g.cells[(y * g.d + z) * g.w + x]; rows.push(row); } const direct = await window.__ph3d.api.realmBucket({ x: hl.x0, y: hl.y - 1, z: hl.z0, n: [0, 1, 0] }); rows.push(JSON.stringify(direct).slice(0, 200)); rows.push(JSON.stringify(window.__ph3d.api.realmBody ?? null)); return rows; }, hole);
          await page.screenshot({ path: `${out}/${v.name}-poured.png` });
        }
      }
    }
  }
  res.errors = errors.slice(0, 5);
  res.errorCount = errors.length;
  console.log(JSON.stringify(res));
  await ctx.close();
}
await browser.close();
