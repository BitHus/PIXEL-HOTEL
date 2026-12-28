// GIANT CROPS + DISCOVERY CARD look (28 Dec). node e2e/tools/giants-look-28dec.mjs <port> <outDir> [models|game]   (one browser)
// models: the giant shapes in the crop gallery, four turns. game: 360 x 780, the giants on the land, then two real mix harvests.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5448', out = 'tools/out/giants', what = 'game'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const errors = [];
try {
  if (what === 'models') {
    const page = await browser.newPage({ viewport: { width: 1700, height: 480 } });
    page.on('pageerror', (e) => errors.push(String(e)));
    for (const turn of [0, 1, 2, 3]) {
      await page.goto(`http://localhost:${port}/three-models.html?crops=1&giants=1&zoom=64&gyaw=${turn * 1.57}`, { timeout: 240000 });
      await page.waitForTimeout(turn ? 2500 : 8000);
      await page.screenshot({ path: `${out}/models-${turn}.png` });
    }
  } else {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.routeWebSocket(/.*/, () => {});
    await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
    await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0&square=0&hour=11`, { timeout: 240000, waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(6000);
    const nm = page.locator('input[type="text"], input:not([type])').first();
    if (await nm.count()) await nm.fill('Tess');
    for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
      const l = page.locator(sel).first();
      if (await l.count()) await l.click().catch(() => {});
      await page.waitForTimeout(900);
    }
    for (let i = 0; i < 5; i++) {
      await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 120000 });
      await page.evaluate(() => window.__ph3d.realm.enter()).catch(() => {});
      await page.waitForTimeout(6000);
      if (await page.evaluate(() => !!window.__ph3d?.realm.active).catch(() => false)) break;
    }
    await page.evaluate(() => window.__ph3d.realm.e2e.arrivalSkip?.());
    const shot = async (n) => { await page.screenshot({ path: `${out}/${n}.png` }); console.log('shot', n); };
    // plants written straight into the test save: ripe 3 x 3 fields whose plant time makes the pure hash say yes
    const spots = await page.evaluate(async () => {
      const shared = await import('/@fs/C:/Users/ajren/pb-agent-boer48/shared/src/index.ts');
      const ph = window.__ph3d;
      const r = ph.realm.e2e;
      const f = r.cell;
      const top = (x, z) => { let y = f.y + 6; while (y > 0 && r.kindAt(x, y, z) === 'air') y--; return y; };
      const flat = [];
      const taken = [];
      const seeds = ['brown_cap_seed', 'glowcap_spore', 'berry_seed', 'butter_squash_seed', 'emberroot_seed', 'pumpkin_seed'];
      const cells = [];
      for (let d = 2; d < 22; d++) for (let dx = -d; dx <= d; dx++) for (let dz = -d; dz <= d; dz++) if (Math.max(Math.abs(dx), Math.abs(dz)) === d) cells.push([f.x + dx, f.z + dz]);
      const plants = {};
      const now = Date.now();
      for (const seed of seeds) {
        const c = cells.find(([x, z]) => {
          if (taken.some(([a, b]) => Math.abs(a - x) < 4 && Math.abs(b - z) < 4)) return false;
          const y = top(x, z);
          for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (top(x + i, z + j) !== y || !/grass|dirt/.test(r.kindAt(x + i, y, z + j))) return false;
          return true;
        });
        if (!c) continue;
        taken.push(c);
        const [x, z] = c;
        const y = top(x, z);
        for (let t = 0; t < 3000; t++) {
          const p = {};
          for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) p[`${x + i},${y},${z + j}`] = { seed, plantedAt: now - 9e7 - t, readyAt: now - 8e7 };
          if (shared.realmGiants(p, now).length) { Object.assign(plants, p); break; }
        }
        flat.push({ seed, x, y, z });
      }
      const s = ph.api.state;
      Object.assign(s.realm.plants, plants);
      await r.resync();
      return flat;
    });
    await page.waitForTimeout(1500);
    console.log('giants drawn', await page.evaluate(() => window.__ph3d.realm.e2e.giants()), JSON.stringify(spots));
    for (const g of spots) {
      await page.evaluate((c) => Promise.race([window.__ph3d.realm.e2e.walkNear(c.x + 2, c.y + 1, c.z + 2), new Promise((ok) => setTimeout(ok, 9000))]), g);
      await page.waitForTimeout(1600);
      await shot(`giant-${g.seed}`);
    }
    const last = spots.at(-2);
    if (last) {
      const kinds = [];
      for (let i = 0; i < 6; i++) {
        kinds.push(await page.evaluate((c) => window.__ph3d.realm.e2e.punch(c.x, c.y, c.z).then((q) => q?.kind ?? String(q)), last));
        await page.waitForTimeout(i === 4 ? 120 : 500);
        if (i === 4) await shot('burst');
      }
      console.log('punches', last.seed, kinds.join(' '));
    }
    // two real mix harvests: a block mix (dirt + turnip = clay blocks, the seed only by chance) without and with its seed, then a crop mix
    for (const [name, a, b, rnd] of [['blocks-only', 'dirt_seed', 'turnip_seed', 0.99], ['with-seed', 'dirt_seed', 'clay_seed', 0.01], ['crop', 'turnip_seed', 'carrot_seed', 0.5]]) {
      const res = await page.evaluate(async ([a, b, rnd]) => {
        const ph = window.__ph3d;
        const r = ph.realm.e2e;
        const f = r.cell;
        const s = ph.api.state;
        Object.assign(s.player.materials, { turnip_seed: 5, potato_seed: 5, dirt_seed: 5, carrot_seed: 3 });
        for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
          const [x, z] = [f.x + dx, f.z + dz];
          let y = f.y + 2;
          while (y > 0 && r.kindAt(x, y, z) === 'air') y--;
          const key = `${x},${y},${z}`;
          if (Math.abs(y - f.y) > 1 || s.realm.plants[key]) continue;
          s.realm.plants[key] = { seed: a, with: b, plantedAt: 0, readyAt: 1 };
          await r.resync();
          ph.api.rng = () => rnd;
          const q = await r.punch(x, y, z);
          return { kind: q?.kind, mix: q?.mix, recipe: q?.recipe };
        }
        return 'no spot';
      }, [a, b, rnd]);
      console.log(name, JSON.stringify(res));
      await page.waitForTimeout(1300);
      await shot(`card-${name}`);
      const card = await page.evaluate(() => {
        const c = document.querySelector('.splice-card');
        if (!c) return null;
        const q = c.getBoundingClientRect();
        return { text: c.innerText, x: q.x, w: q.width, h: q.height };
      });
      console.log('card', JSON.stringify(card));
      if (name === 'crop') {
        await page.locator('.mix-next').click({ timeout: 4000 }).catch((e) => console.log('no View mix', String(e).slice(0, 90)));
        await page.waitForTimeout(1500);
        await page.locator('.mix-idea').first().scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => console.log('no idea row'));
        await page.waitForTimeout(400);
        await shot('book');
      }
      await page.waitForTimeout(6000);
    }
  }
} finally {
  await browser.close();
}
console.log('errors', JSON.stringify(errors.slice(0, 5)));
