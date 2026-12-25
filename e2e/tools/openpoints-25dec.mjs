// BEFORE / AFTER of the open points of 25 Dec: the square's lamps on snow, the crypt's candlesticks, the park's doll behind a tree, the land's
// ground decals, and the mine's clock under 'Are you stuck?'.
//   node e2e/tools/openpoints-25dec.mjs <port of your dev server> <outDir> [--only=square,crypt,park,land,mine] [--date=2027-06-15]
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const [port, out, ...rest] = process.argv.slice(2);
const only = rest.find((a) => a.startsWith('--only='))?.slice(7).split(',');
const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replaceAll('\\', '/').replace(/\/$/, '');
const date = rest.find((a) => a.startsWith('--date='))?.slice(7);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });

async function open(hour) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  await ctx.routeWebSocket(/.*/, (ws) => ws.close());
  await ctx.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
    let a = 7; // the same dice every time
    Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  });
  if (date) await ctx.addInitScript((d) => {
    const O = Date;
    const k = O.parse(d) - O.now();
    window.Date = class extends O { constructor(...a) { if (a.length) super(...a); else super(O.now() + k); } static now() { return O.now() + k; } };
  }, `${date}T10:00:00Z`);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGE ERROR', String(e).slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error' && /shader|webgl/i.test(m.text())) console.log('GL', m.text().slice(0, 600)); });
  page.setDefaultTimeout(90000);
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&quality=high&weather=clear&hour=${hour}`, { timeout: 120000 });
  await page.getByLabel('Display name').fill('Robin');
  for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t, { exact: true }).count()) {
    await page.getByText(t, { exact: true }).first().click();
    await page.waitForTimeout(700);
  }
  await page.waitForFunction(() => window.__ph3d?.view?.room?.kind === 'shop');
  await page.evaluate(() => {
    const { api } = window.__ph3d;
    const s = api.state;
    api.commit({ ...s, player: { ...s.player, staged: false, level: 20 } });
  });
  await page.waitForTimeout(2500);
  return { page, ctx };
}
const bare = (page) => page.addStyleTag({ content: '#ui{visibility:hidden!important}#ui *{visibility:hidden!important}' });
const answer = async (page, sels) => {
  for (const s of sels) {
    await page.waitForTimeout(900);
    const l = page.locator(s).first();
    if (await l.count()) await l.dispatchEvent('click');
  }
};

const LOOKS = {
  async square() {
    const { page, ctx } = await open(22);
    await page.evaluate(() => void window.__ph3d.places.square()?.enter('tavern'));
    await page.waitForTimeout(6000);
    await bare(page);
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${out}/square.png` });
    await ctx.close();
  },
  async crypt() {
    const { page, ctx } = await open(21);
    await page.evaluate(() => void window.__ph3d.crypt.askEnter());
    await answer(page, Array(4).fill('[data-run="random"], .confirm-yes, .confirm-take'));
    await page.waitForFunction(() => window.__ph3d.crypt.active);
    // A plain floor without foes, the doll beside a candlestick.
    console.log('crypt', await page.evaluate(async (root) => {
      const { generateFloor } = await import(`/@fs/${root}/shared/src/dungeon/generate.ts`);
      const { floorMoodOf } = await import(`/@fs/${root}/shared/src/dungeon/floorMood.ts`);
      const st = window.__ph3d.api.state;
      for (let seed = 1; seed < 4000; seed++) {
        if (floorMoodOf(seed, 1).id !== 'old_crypt') continue;
        const plan = generateFloor(seed, 1, 2);
        const { map } = plan;
        const d = (map.decor ?? []).find((p) => /candle/.test(p.kind) && map.blocks[(p.r + 1) * map.cols + p.c] === 'floor' && map.blocks[(p.r + 2) * map.cols + p.c + 1] === 'floor');
        if (!d) continue;
        st.run = { ...st.run, daily: undefined, seed, floor: 1, map: { ...map, n: 91 }, chests: [], enemies: [], drops: [], packs: [], smash: undefined, traps: undefined, landmark: undefined, shrine: undefined, player: { ...st.run.player, hp: 400, maxHp: 400, path: [], x: (d.c + 1.5) * 32, y: (d.r + 2.5) * 32 } };
        return `seed ${seed}, ${d.kind} at ${d.c},${d.r}`;
      }
      return 'no candlestick found';
    }, ROOT));
    await page.waitForTimeout(3500);
    await bare(page);
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${out}/crypt.png` });
    await ctx.close();
  },
  async park() {
    const { page, ctx } = await open(12);
    await page.evaluate(() => void window.__ph3d.places.enterPark());
    await page.waitForTimeout(6000);
    // Behind a tree you chop, as the camera sees it: the free cell furthest up the picture beside it.
    for (const n of [0, 1]) {
      console.log('park', await page.evaluate(async ([root, n]) => {
        const { WOODS_NODES } = await import(`/@fs/${root}/shared/src/woodsLayout.ts`).catch(() => import(`/@fs/${root}/shared/src/index.ts`));
        const { woodsBlocked } = await import(`/@fs/${root}/shared/src/index.ts`);
        const { me, rig } = window.__ph3d;
        const g = rig.ground();
        const free = (x, z) => !woodsBlocked(Math.floor(x), Math.floor(z));
        const list = WOODS_NODES.filter((t) => t.kind === 'tree').map((t) => ({ x: t.x / 32 - g.x * 1.35, z: t.y / 32 - g.z * 1.35 })).filter((p) => free(p.x, p.z));
        const p = list[Math.floor((list.length - 1) * (n ? 0.6 : 0.2))];
        me.c.stop();
        me.c.pos = { x: p.x * 32, y: p.z * 32 };
        rig.jumpTo?.(p);
        return `${list.length} spots, at ${p.x.toFixed(1)},${p.z.toFixed(1)}`;
      }, [ROOT, n]));
      await page.waitForTimeout(2500);
      if (!n) await bare(page);
      await page.waitForTimeout(200);
      await page.screenshot({ path: `${out}/park-${n}.png` });
    }
    await ctx.close();
  },
  async land() {
    const { page, ctx } = await open(12);
    // An island land (gen 2), the doll on its moor: the fullest 9 x 9 cells of heath with sand beside it.
    console.log('land', await page.evaluate(async (root) => {
      const { decodeRealm, getCell, newRealmTerrain, topSolid } = await import(`/@fs/${root}/shared/src/index.ts`);
      const { api } = window.__ph3d;
      const terrain = newRealmTerrain(7, undefined, 2);
      const g = decodeRealm(terrain);
      const kind = (x, z) => { const y = topSolid(g, x, z); return y < 0 ? '' : g.palette[getCell(g, x, y, z)]; };
      let best = null;
      for (let x = g.x0 + 6; x < g.x0 + g.size - 6; x++) for (let z = g.z0 + 6; z < g.z0 + g.size - 6; z++) {
        if (kind(x, z) !== 't:heath') continue;
        let n = 0;
        for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) n += kind(x + i, z + j) === 't:heath' ? 1 : 0;
        if (!best || n > best.n) best = { x, z, n, y: topSolid(g, x, z) + 1 };
      }
      const s = api.state;
      api.commit({ ...s, realm: { ...s.realm, ...terrain, plants: {}, cracks: {}, drops: [], spawn: { x: best.x, y: best.y, z: best.z } } });
      return JSON.stringify(best);
    }, ROOT));
    await page.evaluate(() => void window.__ph3d.places.goPlace('realm'));
    await page.waitForFunction(() => window.__ph3d.realm.active);
    await page.waitForTimeout(6000);
    await bare(page);
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${out}/land.png` });
    await ctx.close();
  },
  async mine() {
    const { page, ctx } = await open(12);
    await page.evaluate(() => void window.__ph3d.mine.askEnter());
    await answer(page, ['.confirm-take, button:has-text("Take it")', '.mine-lift-btn[data-depth="1"]', '.confirm-yes']);
    await page.waitForFunction(() => window.__ph3d.mine.active);
    await page.waitForTimeout(3000);
    const clock = () => page.evaluate(() => { const r = window.__ph3d.mine.run; return Math.round(r.timeMs + r.carryMs); });
    const over = async (what) => {
      const a = await clock();
      await page.waitForTimeout(2000);
      console.log('mine', what, 'run clock moved', (await clock()) - a, 'ms in 2 s');
    };
    await over('playing:');
    await page.locator('.run-stuck:visible, .run-stuck').last().dispatchEvent('click');
    await page.getByText('Are you stuck?').waitFor();
    await page.waitForTimeout(300);
    await over('question open:');
    await page.screenshot({ path: `${out}/mine.png` });
    await page.getByText('Stay here').last().dispatchEvent('click');
    await page.waitForTimeout(300);
    await over('after Stay here:');
    await ctx.close();
  },
};
for (const [name, look] of Object.entries(LOOKS)) {
  if (only && !only.includes(name)) continue;
  try {
    await look();
    console.log('ok', name);
  } catch (e) {
    console.log('ERR', name, String(e).split('\n').slice(0, 3).join(' | ').slice(0, 400));
  }
}
await browser.close();
