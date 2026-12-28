// The four Meshy beasts in the game: claims in the Book, the two dragons side by side from four sides, each pet walking, turning and resting.
// node e2e/tools/beasts-look-28dec.mjs <port> <outdir> [--film]     --film = one 360 x 780 video of the pets in the town (webm in <outdir>)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port, out] = process.argv.slice(2);
const film = process.argv.includes('--film');
mkdirSync(out, { recursive: true });
const PETS = ['pet_fox', 'pet_star_ray', 'pet_sky_serpent'];
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: film ? 1 : 2, hasTouch: true, isMobile: true, ...(film ? { recordVideo: { dir: out, size: { width: 360, height: 780 } } } : {}) });
  const page = await ctx.newPage();
  const t0 = Date.now();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.routeWebSocket(/.*/, (ws) => { if (ws.url().includes(`:${port}`)) ws.connectToServer(); });
  await page.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  });
  const url = `http://localhost:${port}/three.html?e2e&stage=0&notitle&hour=14`;
  const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
  const ready = async () => { await page.waitForFunction(() => window.__ph3d?.view?.room.kind === 'shop', null, { timeout: 90000 }); await page.waitForTimeout(3500); };
  const asked = new Set();
  page.on('request', (r) => /\.glb(\?t=\d+)?$/.test(r.url()) && asked.add(r.url().split('/').pop().split('?')[0]));
  const glbs = async () => { const l = [...asked]; asked.clear(); return l; };
  /** Walks there on its own feet (cells). */
  const goTo = async (x, y) => { await page.evaluate(([a, b]) => window.__ph3d.api.walk({ x: a * 32, y: b * 32 }).then((p) => p && window.__ph3d.me.follow(p, null, false)), [x, y]); await page.waitForTimeout(600); await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 15000 }).catch(() => console.log('still walking')); };
  const zoom = async (f) => { await page.evaluate((k) => window.__ph3d.rig.zoomEased(k), f); await page.waitForTimeout(700); };
  const out1 = async (id) => { await page.evaluate((x) => window.__ph3d.companion.toggle(x), id); await page.waitForFunction((x) => window.__ph3d.companion.shown?.id === x, id, { timeout: 20000 }); };
  await page.goto(url, { timeout: 110000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 90000 });
  await page.getByText('Open my tavern', { exact: true }).dispatchEvent('click');
  await ready();
  console.log('files at the start', (await glbs()).join(' '));
  console.log('claims', JSON.stringify(await page.evaluate(async (pets) => {
    const { api } = window.__ph3d;
    const s = api.state;
    const n = (count) => ({ count, firstSeenAt: 1 });
    const seen = { ...s.player.seen, 'crypttier:5': n(1), 'served:root_ale': n(2100), 'felled:tree': n(230), berry: n(120), gold_bar: n(41), 'elder:bat': n(26), starcore: n(1), hearthstar: n(1), moonwell: n(1), 'enemy:bone_king': n(12), northlight_char: n(1) };
    api.commit({ ...s, player: { ...s.player, mineDeepest: 10, level: 41, seen } });
    const early = await api.claimTrophy('pet_sky_serpent'); // 12 of 25 kings: refused
    const p = api.state.player;
    api.commit({ ...api.state, player: { ...p, seen: { ...p.seen, 'enemy:bone_king': n(25) } } });
    const rows = (await api.getTrophies()).filter((r) => r.kind === 'showpiece').map((r) => `${r.id} ${r.state}`);
    const took = [];
    for (const id of ['stone_dragon', ...pets]) took.push((await api.claimTrophy(id))?.typeId ?? null);
    return { early, rows, took };
  }, PETS)));
  if (film) {
    await page.evaluate(() => window.__ph3d.places.enterPark());
    await page.waitForTimeout(6000);
    await goTo(29.4, 7.5);
    await zoom(1.5);
    for (const id of PETS) {
      await out1(id);
      await page.waitForTimeout(700);
      console.log('film', id, ((Date.now() - t0) / 1000).toFixed(1));
      await goTo(26, 6); await goTo(30.5, 5.5); await goTo(28, 7); await goTo(29.4, 5.2);
      await page.waitForTimeout(id === 'pet_fox' ? 6500 : 13500);
      console.log('end', id, ((Date.now() - t0) / 1000).toFixed(1));
    }
  } else {
    await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /book/i.test(x.getAttribute('aria-label') ?? x.textContent)); b?.click(); });
    await page.waitForTimeout(800);
    if (!(await page.locator('.book-grid').isVisible().catch(() => false))) await page.keyboard.press('b');
    await page.waitForTimeout(800);
    await page.evaluate(() => [...document.querySelectorAll('button')].find((x) => /^\W*trophies/i.test(x.textContent.trim()) || /trophies/i.test(x.getAttribute('aria-label') ?? ''))?.click());
    await page.waitForTimeout(1200);
    await page.evaluate(() => { const r = [...document.querySelectorAll('.trophy-row')].find((x) => /Fire dragon/.test(x.textContent)); r?.click(); r?.scrollIntoView({ block: 'start' }); });
    await page.waitForTimeout(600);
    await shot('book');
    console.log('dragon', JSON.stringify(await page.evaluate(async () => {
      const { api, view } = window.__ph3d;
      const took = await api.claimTrophy('fire_dragon');
      const s = api.state;
      const uid = s.nextUid;
      const cx = view.room.w / 2; const cy = view.room.h / 2;
      const put = (typeId, x, y) => ({ ...s.items.find((i) => i.typeId === typeId), roomId: view.room.id, x, y, facing: 'down' });
      const items = [...s.items.filter((i) => !['stone_dragon', 'fire_dragon'].includes(i.typeId)).filter((i) => i.roomId !== view.room.id || Math.abs(i.x - cx) > 130 || Math.abs(i.y - cy) > 60), put('stone_dragon', cx - 50, cy - 16), put('fire_dragon', cx + 44, cy - 16)];
      api.commit({ ...s, nextUid: uid, items });
      api.flushSave();
      return took;
    })));
    await page.goto(url);
    await ready();
    console.log('files with dragons', (await glbs()).join(' '));
    const mid = await page.evaluate(() => [window.__ph3d.view.room.w / 64, window.__ph3d.view.room.h / 64]);
    await goTo(mid[0] + 1.4, mid[1] + 1.5);
    for (const i of [0, 1, 2, 3]) {
      await page.waitForTimeout(1200);
      await shot(`dragon-${i * 90}`);
      await page.evaluate(() => { const r = window.__ph3d.rig; r.faceYaw(r.yaw + Math.PI / 2); });
    }
    await goTo(mid[0], mid[1] + 1.7);
    await page.evaluate(() => { const r = window.__ph3d.rig; r.faceYaw(r.yaw - Math.PI / 2); });
    await page.waitForTimeout(1500);
    await shot('dragon-front');
    await page.evaluate(() => { const r = window.__ph3d.rig; r.faceYaw(r.yaw + Math.PI / 2); });
    await page.waitForTimeout(1200);
    await page.evaluate(() => window.__ph3d.companion.toggle('pet_fox'));
    await page.waitForTimeout(6000);
    await shot('tavern-fox');
    await page.keyboard.press('i'); await page.waitForTimeout(1500); await shot('bag'); await page.keyboard.press('Escape');
    await page.evaluate(() => window.__ph3d.companion.toggle('pet_fox'));
    await page.evaluate(() => window.__ph3d.places.enterPark());
    await page.waitForTimeout(6000);
    await goTo(29.4, 7.5);
    await zoom(1.5);
    for (const id of PETS) {
      await out1(id);
      console.log(id, (await glbs()).filter((f) => f.startsWith('pet')).join(' '));
      await goTo(26.5, 6.5); const go = goTo(30.5, 6.5); await page.waitForTimeout(650); await shot(`${id}-walk`); await go;
      await page.waitForTimeout(id === 'pet_fox' ? 5500 : 1200);
      for (const i of [0, 1, 2, 3]) {
        await shot(`${id}-rest-${i * 90}`);
        await page.evaluate(() => { const r = window.__ph3d.rig; r.faceYaw(r.yaw + Math.PI / 2); });
        await page.waitForTimeout(900);
      }
    }
  }
  console.log('errors', errors.length, errors.slice(0, 4).join(' | '));
  await ctx.close();
} finally {
  await browser.close();
}
