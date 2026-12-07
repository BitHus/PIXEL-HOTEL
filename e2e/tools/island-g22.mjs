// G2-2 ISLAND LOOKS: your land at 412 x 915 by the giant tree, a willow, the landmarks and the island pieces (day, night, Midwinter).
// node e2e/tools/island-g22.mjs [port=5312] [tag=after]  -> docs/art-sheets/island-g22/<tag>-<shot>.png  (dev server: npx vite --port 5312 in client/)
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
const port = process.argv[2] || '5312';
const tag = process.argv[3] || 'after';
const only = process.argv[4] || '';
const extra = process.argv[5] || '';
const SEED = 34;
const OUT = fileURLToPath(new URL('../../docs/art-sheets/island-g22', import.meta.url));
mkdirSync(OUT, { recursive: true });
const W = 412, H = 915;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const log = [];

async function open(q) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => log.push('pageerror ' + String(e).slice(0, 200)));
  const wait = (ms) => page.waitForTimeout(ms);
  await page.goto(`http://localhost:${port}/three.html?e2e&hour=12${q}${extra}`);
  await wait(4000);
  const nm = page.getByLabel('Display name').or(page.getByPlaceholder('Your name'));
  if (await nm.count()) {
    await nm.first().fill('Tess');
    await page.getByText('Next: your room').click();
    await page.getByText('Open my tavern').click();
  }
  await wait(5000);
  const enter = async () => {
    for (let tries = 0; tries < 5; tries++) {
      await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 60000 });
      await page.evaluate(() => window.__ph3d.realm.enter()).catch(() => {});
      await wait(5000);
      if (await page.evaluate(() => !!window.__ph3d?.realm.active).catch(() => false)) break;
    }
  };
  await enter();
  // Seed 34: an island with the hollow oak (the giant), willows by the water and six landmarks. A fresh land of that seed, then reload.
  // At every page load (also a dev-server reload) before the game reads the save: a realm of another seed becomes a fresh SEED land.
  await page.addInitScript((seed) => {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!/save/.test(k)) continue;
      const s = JSON.parse(localStorage.getItem(k));
      const r = s?.state?.realm;
      if (!r || r.seed === seed) continue;
      s.state.realm = { gen: 2, seed, size: r.size, palette: r.palette, chunks: {}, plants: {}, cracks: {}, drops: [], spawn: null };
      localStorage.setItem(k, JSON.stringify(s));
    }
  }, SEED);
  await page.reload();
  await wait(6000);
  await enter();
  log.push(`seed now ${await page.evaluate(() => window.__ph3d.realm.e2e.grid?.seed)}`);
  await page.evaluate(() => window.__ph3d.realm.e2e.arrivalSkip?.()).catch(() => {});
  return { ctx, page, wait, enter };
}

const info = async (page) =>
  page.evaluate(() => {
    const e = window.__ph3d.realm.e2e;
    const t = e.trees();
    return { seed: e.grid?.seed, feet: e.feet, trees: t.list.map((x) => ({ x: x.x, y: x.y, z: x.z, kind: x.kind })), giants: t.list.filter((x) => x.giant).map((x) => ({ x: x.x, y: x.y, z: x.z })), landmarks: e.landmarks().spots, pieces: e.pieces() };
  });

async function shotNear(o, name, p, zoom, night) {
  for (let k = 0; k < 3; k++) {
    try {
      return await shotOnce(o.page, o.wait, name, p, zoom, night);
    } catch (e) {
      log.push(`retry ${name}: ${String(e).slice(0, 80)}`);
      await o.wait(4000);
      await o.enter();
    }
  }
}

async function shotOnce(page, wait, name, p, zoom, night) {
  await page.evaluate(async ([x, y, z]) => {
    await Promise.race([window.__ph3d.realm.e2e.walkNear(x, y, z), new Promise((r) => setTimeout(r, 25000))]);
  }, [p.x, p.y, p.z]);
  await page.evaluate(([zm, n]) => {
    window.__ph3d.stage.setNight(n);
    window.__ph3d.realm.zoom(zm);
  }, [zoom, night]);
  await wait(1800);
  if (!(await page.evaluate(() => !!window.__ph3d?.realm.active))) throw new Error('left the land (a reload)');
  const st = await page.evaluate(() => window.__ph3d.realm.stats());
  log.push(`${name}: calls ${st.calls} tris ${st.triangles}`);
  await page.screenshot({ path: `${OUT}/${tag}-${name}.png`, scale: 'css' });
}

// The nearest lantern post (else the woodpile): walk there, tap it (the landmark press path carries the piece card), shoot.
async function pieceShot(o) {
  const { page, wait } = o;
  try {
    await page.evaluate(() => window.__ph3d.stage.setNight(false));
    const p = await page.evaluate(async () => {
      const S = await import('/@fs/C:/Users/ajren/PIXEL-HOTEL/shared/src/index.ts');
      const e = window.__ph3d.realm.e2e;
      const f = e.feet;
      const list = S.realmPiecesStanding(e.grid).filter((q) => q.kind === 'lantern_post' || q.kind === 'woodpile');
      list.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'lantern_post' ? -1 : 1) || (a.x - f.x) ** 2 + (a.z - f.z) ** 2 - ((b.x - f.x) ** 2 + (b.z - f.z) ** 2));
      return list[0] ?? null;
    });
    if (!p) return log.push('no lantern post or woodpile');
    await page.evaluate(async ([x, y, z]) => {
      await Promise.race([window.__ph3d.realm.e2e.walkNear(x + 2, y, z + 2), new Promise((r) => setTimeout(r, 25000))]);
      window.__ph3d.realm.zoom(1.3);
    }, [p.x, p.y, p.z]);
    await wait(1500);
    const took = await page.evaluate(([x, y, z, k]) => {
      const e = window.__ph3d.realm.e2e;
      const s = e.screenOf(x, y + (k === 'lantern_post' ? 1 : 0), z, [0, 0, 0], 0.3);
      return { took: e.landmarkTap(s.x, s.y), card: e.landmarks().piece };
    }, [p.x, p.y, p.z, p.kind]);
    log.push(`piece tap ${p.kind}: ${JSON.stringify(took)}`);
    await wait(500);
    await page.screenshot({ path: `${OUT}/${tag}-plain-piece-card.png`, scale: 'css' });
  } catch (e) {
    log.push('piece shot failed ' + String(e).slice(0, 120));
  }
}

for (const [season, q] of [['plain', ''], ['mw', '&season=midwinter']]) {
  if (only && only !== 'all' && only !== season) continue;
  const o = await open(q);
  const { ctx, page, wait } = o;
  await wait(3000);
  const I = await info(page);
  if (season === 'plain') log.push(JSON.stringify({ seed: I.seed, trees: I.trees.length, giants: I.giants, willows: I.trees.filter((t) => t.kind === 'willow').length, landmarks: I.landmarks.map((l) => l.id), pieces: I.pieces }));
  await page.evaluate(() => window.__ph3d.realm.zoom(1.2));
  await wait(1500);
  await page.screenshot({ path: `${OUT}/${tag}-${season}-arrival.png`, scale: 'css' });
  const d2 = (a) => (a.x - I.feet.x) ** 2 + (a.z - I.feet.z) ** 2;
  const giant = (I.giants && I.giants[0]) || I.landmarks.find((l) => l.id === 'hollow_oak') || null;
  const willow = I.trees.filter((t) => t.kind === 'willow').sort((a, c) => d2(a) - d2(c))[0];
  const lms = I.landmarks.filter((l) => l.id !== 'hollow_oak').sort((a, c) => d2(a) - d2(c));
  if (giant) await shotNear(o, `${season}-giant`, giant, 0.9, false);
  if (willow) await shotNear(o, `${season}-willow`, willow, 1.3, false);
  for (const lm of season === 'plain' ? lms.slice(0, 3) : lms.slice(0, 1)) await shotNear(o, `${season}-lm-${lm.id}`, lm, 1.0, false);
  if (season === 'plain' && lms[0]) await shotNear(o, `${season}-lm-${lms[0].id}-night`, lms[0], 1.0, true);
  if (season === 'plain') await pieceShot(o);
  await ctx.close();
}
console.log(log.join('\n'));
await b.close();
