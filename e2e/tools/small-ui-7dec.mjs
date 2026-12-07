// UI 7 Dec SMALL line: the dark-floor crypt look + twist chip, today's seam on the mine lift, a ghost refused on the door mat, and
// today's crypt offered at the land's shaft-house door. Dev server (cd client; npx vite --port <port>), then
// node e2e/tools/small-ui-7dec.mjs [port=5345] [W=412] [H=915] [parts=crypt,lift,mat,shaft] -> docs/art-sheets/small-ui-7dec/<W>-*.png
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const port = process.argv[2] ?? '5345';
const W = Number(process.argv[3] ?? 412);
const H = Number(process.argv[4] ?? 915);
const parts = (process.argv[5] ?? 'crypt,lift,mat,shaft').split(',');
const OUT = fileURLToPath(new URL('../../docs/art-sheets/small-ui-7dec', import.meta.url));
mkdirSync(OUT, { recursive: true });
// SHARED=<path to shared/src> when the dev server runs another copy of the tree.
const FS = `/@fs/${(process.env.SHARED ?? fileURLToPath(new URL('../../shared/src', import.meta.url))).split(String.fromCharCode(92)).join('/')}`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [];

async function boot(query) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.routeWebSocket(/^(?!.*localhost).*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e${query}`);
  await page.waitForTimeout(4000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if ((await nm.count()) && (await nm.isVisible())) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(800);
  }
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 60000 });
  await page.waitForTimeout(5000);
  return { ctx, page };
}
const shot = (page, name) => page.screenshot({ path: `${OUT}/${W}-${name}.png`, scale: 'css' });

if (parts.includes('crypt')) {
  for (const twist of ['dark_floor', 'bat_roost', null]) {
    const { ctx, page } = await boot('&square=0');
    await page.evaluate(async (twist) => {
      const a = window.__ph3d.api;
      const run = await a.dungeonStart([], { daily: twist !== null });
      if (twist) run.daily.twist = twist;
      await window.__ph3d.crypt.enter(run, false);
    }, twist);
    await page.waitForTimeout(3500);
    await shot(page, `crypt-${twist ?? 'random'}`);
    console.log('crypt', twist, 'calls', await page.evaluate(() => window.__ph3d.crypt.calls()), 'chip', await page.evaluate(() => document.querySelector('.crypt3d-twist:not([hidden])')?.textContent ?? null));
    await ctx.close();
  }
}

if (parts.includes('lift')) {
  const { ctx, page } = await boot('&square=0');
  await page.evaluate(() => {
    const p = window.__ph3d.api.state.player;
    p.level = 3;
    p.mineDeepest = 8;
  });
  const seen = new Set();
  // Walk the days until the seam sits on a lift depth (4 or 7), once per ore.
  for (let k = 0; k < 40 && seen.size < 2; k++) {
    const kind = await page.evaluate(async ({ k, FS }) => {
      const { seamAt } = await import(`${FS}/dungeon/mineSeam.ts`);
      window.__now0 ??= Date.now.bind(Date);
      const s = seamAt(window.__now0() + k * 86400000);
      return s && (s.depth === 4 || s.depth === 7) ? s.kind : null;
    }, { k, FS });
    if (!kind || seen.has(kind)) continue;
    seen.add(kind);
    await page.evaluate((k) => {
      Date.now = () => window.__now0() + k * 86400000;
      void window.__ph3d.mine.askEnter();
    }, k);
    await page.waitForSelector('.mine-lift-btn.seam', { timeout: 8000 });
    await page.waitForTimeout(500);
    await shot(page, `lift-${kind}`);
    console.log('lift', kind, await page.evaluate(() => JSON.stringify([...document.querySelectorAll('.mine-lift-btn')].map((b) => [b.textContent, Math.round(b.getBoundingClientRect().height)]))));
    await page.keyboard.press('Escape');
    await page.evaluate(() => (Date.now = window.__now0));
    await page.waitForTimeout(500);
  }
  await ctx.close();
}

if (parts.includes('mat')) {
  const { ctx, page } = await boot('&square=0');
  const ok = await page.evaluate(async (FS) => {
    const { doorZoneRect } = await import(`${FS}/room.ts`);
    const g = window.__ph3d;
    const items = g.api.state.items;
    const uid = Math.max(0, ...items.map((i) => i.uid)) + 1;
    items.push({ uid, typeId: 'bar_stool', ownerId: items[0]?.ownerId ?? 1, roomId: null, x: 0, y: 0, facing: 'down', onItemUid: null });
    g.build.setItems([...items]);
    const started = g.build.startPlacing('bar_stool');
    const z = doorZoneRect(g.view.room);
    g.build.placer.moveTo({ x: z.x + z.w / 2 - 16, y: z.y + z.h / 2 });
    return { started, valid: g.build.placer.valid };
  }, FS);
  await page.waitForTimeout(2200);
  console.log('mat', JSON.stringify(ok), 'tag', await page.evaluate(() => [...document.querySelectorAll('.ghost-tag')].filter((e) => e.style.display !== 'none').map((e) => `${e.textContent} @ ${e.style.left},${e.style.top}`).join(' | ')));
  await shot(page, 'mat-ghost');
  await ctx.close();
}

if (parts.includes('shaft')) {
  const { ctx, page } = await boot('&world=one');
  await page.evaluate(() => window.__ph3d.places.backToTavern());
  await page.waitForTimeout(3000);
  console.log('shaft: useDoor', await page.evaluate(() => Promise.race([window.__ph3d.places.useDoor('tavern_to_garden'), new Promise((ok) => setTimeout(() => ok('slow'), 20000))])));
  console.log('shaft state', await page.evaluate(() => JSON.stringify({ room: window.__ph3d.view.room.kind, realm: window.__ph3d.realm.active, plan: !!window.__shaft?.plan, hook: !!window.__shaft })));
  await page.waitForFunction(() => window.__ph3d.realm.active && !!window.__shaft?.plan, null, { timeout: 30000 });
  await page.waitForTimeout(2500);
  const plan = await page.evaluate(() => window.__shaft.plan);
  // The walk there is long and seed dependent (e2e/tools/w7shaft.mjs walks it): here the door's own trigger gets the avatar's feet
  // in the crypt door, which runs the same code as stepping into it.
  await page.evaluate((d) => {
    const s = window.__shaft;
    s.sync({ scene: s.mesh.parent, grid: window.__ph3d.realm.e2e.grid, cut: null, feet: { x: d.x + 0.5, y: d.y, z: d.z + 0.5 }, dt: 0.016 });
  }, plan.cryptDoor);
  await page.waitForTimeout(1500);
  const card = await page.locator('.daily-crypt').count();
  if (card) {
    await shot(page, 'shaft-door');
    const box = await page.evaluate(() => {
      const r = document.querySelector('.confirm-panel').getBoundingClientRect();
      const y = document.querySelector('.confirm-yes').getBoundingClientRect();
      return { panel: [Math.round(r.top), Math.round(r.bottom)], enterBottom: Math.round(y.bottom), view: innerHeight };
    });
    console.log('shaft card', JSON.stringify(box));
    await page.locator('.daily-crypt-btn[data-run="daily"]').dispatchEvent('click');
    await page.locator('.confirm-yes').dispatchEvent('click');
    await page.waitForTimeout(3500);
    console.log('shaft run', await page.evaluate(() => JSON.stringify({ daily: window.__ph3d.api.state.run?.daily ?? null, crypt: window.__ph3d.crypt.active, realm: window.__ph3d.realm.active })));
    await shot(page, 'shaft-in');
  } else console.log('shaft: no daily card');
  await ctx.close();
}

console.log('errors', errors.length ? errors.slice(0, 8).join('\n') : 'none');
await browser.close();
