// WHAT STANDS IN YOUR WORLDS BY ITSELF: one picture of every such thing on the home island and on the five wild kinds (dev server, local save).
//   node e2e/tools/world-audit-02jan.mjs <port> <outDir> [home seed] [wild seed base] [home|wild|all] [before]     wild seed = base * 5 + kind index
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port, out, homeSeed = '34', base = '3', part = 'all', before = ''] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const KINDS = ['island', 'valley', 'marsh', 'heights', 'dunes'];
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 1000, height: 800 }, serviceWorkers: 'block' });
await ctx.routeWebSocket(/.*/, (ws) => (ws.url().includes(`:${port}`) ? ws.connectToServer() : ws.close()));
// 'before': the switches of showpieces.ts on, in this browser only (the source stays as it is).
if (before) await ctx.route(/config\/showpieces\.ts/, async (r) => { const a = await r.fetch(); await r.fulfill({ response: a, body: (await a.text()).replace(/: false/g, ': true').replace(/:false/g, ':true') }); });
await ctx.addInitScript((home) => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));

  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!/save/.test(k)) continue;
    const text = localStorage.getItem(k);
    if (!text?.startsWith('{')) continue; // the tab mark is no save
    const s = JSON.parse(text);
    const r = s?.state?.realm;
    if (!r) continue;
    const fresh = (gen, seed) => ({ gen, seed, size: 96, palette: [], chunks: {}, plants: {}, cracks: {}, drops: [], spawn: null });
    if (r.seed !== home) {
      s.state.realm = { ...fresh(2, home), palette: r.palette };
      delete s.state.player.seen['land:open-coast'];
    }

    localStorage.setItem(k, JSON.stringify(s));
  }
}, Number(homeSeed));
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 200)));
const wait = (ms) => page.waitForTimeout(ms);
const url = `http://127.0.0.1:${port}/three.html?e2e&stage=0&hour=13&weather=clear`;
await page.goto(url, { timeout: 120000 });
await page.getByLabel('Display name').fill('Robin', { timeout: 120000 });
await page.getByText('Open my tavern', { exact: true }).click();
await wait(6000);
await page.reload();

async function enter(id) {
  await page.waitForFunction(() => !!window.__ph3d?.realm, null, { timeout: 120000 });
  for (let i = 0; i < 8; i++) {
    await page.evaluate((n) => window.__ph3d.realm.enter(n), id).catch((e) => console.log('enter', String(e).slice(0, 120)));
    await wait(4000);
    if (await page.evaluate(() => !!window.__ph3d.realm.active)) break;
  }
  await page.evaluate(() => window.__ph3d.realm.e2e.arrivalSkip?.());
  await wait(1500);
}
const hideUi = (on) => page.evaluate((v) => (document.querySelector('#ui').style.visibility = v ? 'hidden' : ''), on);
/** Walks beside the thing and cuts it out of the screen. */
async function shot(name, p, { zoom = 1, up = 1, w = 480, h = 400, off = [2, 2] } = {}) {
  await page.evaluate(([x, y, z]) => Promise.race([window.__ph3d.realm.e2e.walkNear(x, y, z), new Promise((ok) => setTimeout(ok, 30000))]), [p.x + off[0], p.y, p.z + off[1]]);
  await page.evaluate((f) => window.__ph3d.realm.zoom(f), zoom);
  await wait(1500);
  const at = await page.evaluate(([x, y, z, u]) => window.__ph3d.realm.e2e.screenOf(x, y + u, z, [0, 0, 0]), [Math.floor(p.x), p.y, Math.floor(p.z), up]);
  const clip = { x: Math.max(0, Math.min(1000 - w, at.x - w / 2)), y: Math.max(0, Math.min(800 - h, at.y - h / 2)), width: w, height: h };
  await hideUi(true);
  await page.screenshot({ path: `${out}/${name}.png`, clip });
  await hideUi(false);
  await page.evaluate((f) => window.__ph3d.realm.zoom(1 / f), zoom);
  const far = await page.evaluate((q) => { const f = window.__ph3d.realm.e2e.feet; return Math.round(Math.hypot(f.x - q.x, f.z - q.z)); }, p);
  console.log(name, 'feet', far, 'away');
}
const state = () => page.evaluate(async () => {
  const S = await import('/@fs/C:/Users/ajren/pb-agent-vindplaatsen/shared/src/index.ts');
  const e = window.__ph3d.realm.e2e;
  const g = e.grid;
  const wild = await window.__ph3d.api.getRealmWild();
  const home = g.gen === 2 ? S.world2(g.seed) : null;
  const w4 = g.gen === 4 ? S.world4(g.seed) : null;
  const trees = e.trees().list;
  return {
    gen: g.gen, seed: g.seed, feet: e.feet, landmarks: e.landmarks().spots, wonder: e.wonder(), solids: g.trunks?.size ?? 0, arrival: e.arrival(),
    spots: S.realmLandmarks(g.gen, g.seed).map((l) => ({ id: l.def.id, x: l.plot.x0 + (l.plot.w >> 1), z: l.plot.z0 + (l.plot.d >> 1), y: S.topSolid(g, l.plot.x0 + (l.plot.w >> 1), l.plot.z0 + (l.plot.d >> 1)) + 1 })),
    wild: wild?.finds ?? [], ring: wild?.ring ?? null, finds: await window.__ph3d.api.getRealmFinds(), lanterns: e.lanterns().map((l) => l.spot ?? l),
    glimmers: S.lanternSpots(g.gen, g.seed), forage: await window.__ph3d.api.getRealmForage(), sites: home?.sites ?? [], giants: trees.filter((t) => t.giant),
    landmark: w4 ? { x: w4.landmark.x, y: Math.min(...w4.landmark.cells.map((c) => c.y)), z: w4.landmark.z } : null, find: w4?.find ?? null, critters: e.critters(), life: e.life(),
  };
});

let s;
if (part !== 'wild') {
await enter(0);
s = await state();
console.log(JSON.stringify({ gen: s.gen, seed: s.seed, landmarks: s.landmarks, giants: s.giants.length, finds: s.finds, critters: s.critters, life: s.life, ring: s.ring, lanterns: s.lanterns }));
await page.screenshot({ path: `${out}/home-arrival-ui.png` });
await shot('home-arrival', s.feet, { zoom: 0.8, w: 700, h: 560, off: [0, 0] });
for (const l of s.spots) await shot(`home-${l.id}`, l, { zoom: l.id === 'hollow_oak' ? 1 : 1.4, up: l.id === 'hollow_oak' ? 2 : 0.5, off: l.id === 'hollow_oak' ? [3, 3] : [2, 1] });
const vent = s.sites.find((x) => x.kind === 'lava_vent');
if (vent) await shot('home-lava_vent', { x: vent.plot.x0 + 1, y: 1 + (await page.evaluate(([x, z]) => { const e = window.__ph3d.realm.e2e; let y = 20; while (y > 0 && e.kindAt(x, y, z) === 'air') y--; return y; }, [vent.plot.x0 + 1, vent.plot.z0 + 1])), z: vent.plot.z0 + 1 }, { zoom: 1.2, off: [4, 4] });
if (s.ring) { const r = s.ring.at ?? s.ring; await shot('home-ring', { x: r.x, y: r.y + 1, z: r.z }, { zoom: 1.2, off: [3, 3], up: 0 }); }
for (const k of new Set(s.wild.map((f) => f.spot.kind))) { const f = s.wild.find((x) => x.spot.kind === k); await shot(`home-wild-${k}`, { ...f.spot, y: f.spot.y + 1 }, { zoom: 1.6, off: [1, 1], up: 0, w: 320, h: 260 }); }
for (const f of s.finds) await shot(`home-find-${f.spot.kind}`, { ...f.spot, y: f.spot.y + 1 }, { zoom: 1.6, off: [1, 1], up: 0, w: 320, h: 260 });
if (s.lanterns[0]) { const l = s.lanterns[0]; await shot('home-lantern', { x: l.x, y: s.feet.y ?? 8, z: l.z }, { zoom: 1.6, off: [1, 1], up: 0.5, w: 320, h: 260 }); }
if (s.glimmers[0]) await shot('home-glimmer', { ...s.glimmers[0], y: s.glimmers[0].y + 1 }, { zoom: 1.6, off: [4, 4], up: 0.5, w: 320, h: 260 });
const fo = (s.forage ?? []).find((f) => f.ready);
if (fo) { const c = fo.spot; await shot('home-forage', { x: c.x, y: c.y + 1, z: c.z }, { zoom: 1.6, off: [1, 1], up: 0, w: 320, h: 260 }); }
console.log('forage sample', JSON.stringify(fo), 'wild sample', JSON.stringify(s.wild[0]));
}

for (let n = 0; n < 5 && part !== 'home'; n++) {
  // A wild world of this kind through the save: written by the API's own shape (newRealm), so nothing is guessed here.
  await page.evaluate(() => window.__ph3d.realm.leave?.(true)).catch(() => {});
  await page.evaluate(async ([id, seed]) => {
    const S = await import('/@fs/C:/Users/ajren/pb-agent-vindplaatsen/shared/src/index.ts');
    const api = window.__ph3d.api;
    const st = api.snapshot();
    api.commit({ ...st, worlds: { wild: { id, realm: S.newRealm(seed, undefined, 4), foundAt: 1 }, kept: [], nextId: id + 1, sought: id } });
  }, [n + 1, Number(base) * 5 + n]);
  await page.waitForFunction(() => !!window.__ph3d?.realm, null, { timeout: 120000 });
  await enter(n + 1);
  s = await state();
  console.log(JSON.stringify({ kind: KINDS[n], gen: s.gen, seed: s.seed, wonder: s.wonder, solids: s.solids, critters: s.critters }));
  await page.screenshot({ path: `${out}/wild-${KINDS[n]}-arrival-ui.png` });
  await shot(`wild-${KINDS[n]}-landmark`, s.landmark, { zoom: 0.62, up: 4, w: 560, h: 480, off: [6, 6] });
  await shot(`wild-${KINDS[n]}-find`, { ...s.find, y: s.find.y + 1 }, { zoom: 1.1, up: 0, off: [2, 2], w: 400, h: 330 });
}
await b.close();
