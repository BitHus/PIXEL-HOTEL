// EVERY RUN ANOTHER MINE (26 Dec): real floors of different runs in the real game: every mood, every shape, every special floor, and the map of each floor.
// node e2e/tools/mine-runs-26dec.mjs <port> <outdir> [--only=isles,camp] [--pc] [--turn]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import sharp from 'sharp';
const port = process.argv[2] ?? '4889';
const out = process.argv[3] ?? 'test-results/mine-runs';
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');
const pc = process.argv.includes('--pc');
mkdirSync(out, { recursive: true });
const WANT = [
  { name: 'isles', shape: 'isles', mood: 'flooded', depth: 2 }, { name: 'cavern', shape: 'cavern', mood: 'mushroom', depth: 3 }, { name: 'warren', shape: 'warren', mood: 'dark', depth: 5 },
  { name: 'gallery', shape: 'gallery', mood: 'works', depth: 1 }, { name: 'ring', shape: 'ring', mood: 'crystal', depth: 7 }, { name: 'mixed', shape: 'mixed', mood: 'flooded', depth: 4 },
  { name: 'camp', special: 'camp', depth: 4 }, { name: 'nook', special: 'nook', depth: 3 }, { name: 'caps', special: 'caps', depth: 6 }, { name: 'dark', special: 'dark', depth: 2 },
].filter((w) => !only || only.includes(w.name));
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
for (const w of WANT) {
  const got = await page.evaluate(async ({ w, root, n }) => {
    const { newCaveRun } = await import(/* @vite-ignore */ `/@fs/${root}/shared/src/dungeon/run.ts`);
    const { mineMoodOf } = await import(/* @vite-ignore */ `/@fs/${root}/shared/src/dungeon/mineVariety.ts`);
    const r0 = window.__ph3d.api.state.run;
    for (let seed = 1; seed < 4000; seed++) {
      if (w.mood && mineMoodOf(seed) !== w.mood) continue;
      const r = newCaveRun({ seed, xp: 0, gear: ['steel_pickaxe'], potions: 0, depth: w.depth });
      const d = r.dig, C = r.map.cols;
      if ((w.shape && d.shape !== w.shape) || (w.special ? d.special?.id !== w.special : d.special)) continue;
      // Stand where the floor shows itself: beside the special, by the water, else the free cell with the most open floor round it.
      const goal = d.special?.cell;
      const near = (i, set) => { let k = 0; for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (set(i + y * C + x)) k++; return k; };
      const water = new Set(d.water ?? []);
      let best = -1, score = -1;
      d.kinds.forEach((k, i) => {
        if (k !== '') return;
        const at = goal !== undefined ? 1000 - 20 * Math.abs(Math.hypot((i % C) - (goal % C), Math.floor(i / C) - Math.floor(goal / C)) - 2) : near(i, (j) => d.kinds[j] !== 'bedrock') + (w.shape === 'isles' ? Math.min(25, near(i, (j) => water.has(j))) * 2 : 0);
        if (at > score) { score = at; best = i; }
      });
      const me = r.map.spawn;
      window.__ph3d.api.state.run = { ...r, enemies: [], map: { ...r.map, n }, player: { ...r0.player, pickReadyAt: 0, pendingDig: false, targetDig: null, path: [], x: (best % C + 0.5) * 32, y: (Math.floor(best / C) + 0.5) * 32 } };
      return { seed, mood: mineMoodOf(seed), shape: d.shape, day: d.day, special: d.special, map: d.kinds.map((k, i) => (i === d.ladder ? 'L' : water.has(i) ? '~' : k === 'bedrock' ? '#' : k === '' ? '.' : ['stone', 'dirt', 'clay'].includes(k) ? 'o' : '*')).join(''), spawn: Math.floor(me.y / 32) * C + Math.floor(me.x / 32) };
    }
    return null;
  }, { w, root, n: n++ });
  if (!got) { console.log('none', w.name); continue; }
  const { map, spawn, ...rest } = got;
  const col = { '#': [40, 38, 48], '.': [128, 126, 140], o: [92, 84, 80], '*': [240, 160, 60], '~': [40, 110, 190], L: [90, 220, 110] };
  await sharp(Buffer.from([...map].flatMap((ch, i) => (i === spawn ? [255, 255, 255] : col[ch]))), { raw: { width: 40, height: 40, channels: 3 } }).resize(360, 360, { kernel: 'nearest' }).png().toFile(`${out}/${w.name}-map.png`);
  await page.waitForTimeout(500);
  const line = await page.evaluate(() => document.querySelector('.toast')?.textContent?.slice(0, 120) ?? '');
  await page.waitForTimeout(2600);
  await page.screenshot({ path: `${out}/${w.name}.png` });
  if (process.argv.includes('--turn')) for (let i = 1; i < 4; i++) { await page.evaluate(() => window.__ph3d.mine.turn(1)); await page.waitForTimeout(1000); await page.screenshot({ path: `${out}/${w.name}-${i * 90}.png` }); }
  const info = await page.evaluate(() => window.__ph3d.stage.renderer.info.render);
  console.log(w.name, JSON.stringify(rest), 'line:', line, 'calls', info.calls, 'tris', info.triangles);
}
// The ladder's card of a varied visit: the two maps in words, on this screen.
await page.evaluate(() => { const a = window.__ph3d.api; a.state.run = { ...a.state.run, status: 'exit_choice' }; });
await page.waitForSelector('.shaft-panel', { timeout: 6000 }).then(() => page.waitForTimeout(500)).then(() => page.screenshot({ path: `${out}/card.png` })).catch(() => console.log('no shaft card'));
console.log('errors', JSON.stringify([...new Set(errors)].slice(0, 6)));
await browser.close();
