// TRUE COLOUR GUARD (owner 25 Dec: models must never look yellow). Hangs a white, a grey and a wooden ball at 25 spots round the middle of the view in the REAL
// game, draws one frame and reads what colour they get; the same balls under the neutral white light of the model viewer (shots/shotKit.ts) are
// the truth. Per place and hour: b = yellow (+) or blue (-) of the white ball in CIELAB, a = red (+) or green (-), L = how light it is.
//   node tools/true-colour.mjs <port of your dev server> <outDir> [--only=beach,land] [--hours=12,18.5,22] [--date=2027-06-15] [--check]
// Writes <place>-<hour>[-date].png (without buttons) and numbers.json; --check exits 1 when a place is over LIMIT.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const [port, out, ...rest] = process.argv.slice(2);
if (!port || !out) {
  console.error('usage: node tools/true-colour.mjs <port> <outDir> [--only=a,b] [--hours=12,22] [--date=YYYY-MM-DD] [--check]');
  process.exit(2);
}
const opt = (n) => rest.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? '';
const HOURS = { tavern: [21], tavernday: [12], kitchen: [21], cellar: [21], room: [21], roomday: [12], lobby: [21], hall: [12, 21], mine1: [12], mine4: [12], mine7: [12], mine9: [12], crypt: [21], square: [12, 18.5, 22], beach: [12, 18.5, 22], park: [12, 18.5, 22], land: [12, 18.5, 22], carnival: [12, 18.5, 22] };
const only = opt('only').split(',').filter(Boolean);
const hours = opt('hours').split(',').filter(Boolean).map(Number);
const date = opt('date');
/** The most yellow the white ball may be: the median of the spots, so the light over everything; one spot under a lamp may be warmer. */
const LIMIT = { tavern: 6, cellar: 5, crypt: 6, other: 6 };
/** The most red (or pink): blue sky light under gold lamps does that. The tavern and its kitchen keep their approved candlelight. */
const RED = { tavern: 9, kitchen: 9, mine9: 8, other: 6 };
const ROOT = fileURLToPath(new URL('..', import.meta.url)).replaceAll('\\', '/').replace(/\/$/, '');
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const numbers = [];
let bad = 0;

async function visit(place, hour) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  await ctx.routeWebSocket(/.*/, (ws) => ws.close());
  await ctx.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  });
  // the same dice every time: the same land, and the crypt floor set below
  await ctx.addInitScript(() => {
    let a = 7;
    window.__dice = () => void (a = 7);
    Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  });
  if (date) await ctx.addInitScript((d) => {
    const O = Date;
    const k = O.parse(d) - O.now();
    window.Date = class extends O { constructor(...a) { if (a.length) super(...a); else super(O.now() + k); } static now() { return O.now() + k; } };
  }, `${date}T10:00:00Z`);
  const page = await ctx.newPage();
  page.setDefaultTimeout(90000);
  const ready = () => page.waitForFunction(() => window.__ph3d?.view?.room?.kind === 'shop');
  await page.goto(`http://localhost:${port}/three.html?e2e&stage=0&quality=high&weather=clear&hour=${hour}`, { timeout: 120000 });
  await page.getByLabel('Display name').fill('Robin');
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.__dice());
  for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t, { exact: true }).count()) {
    await page.getByText(t, { exact: true }).first().click();
    await page.waitForTimeout(700);
  }
  await ready();
  await page.evaluate(async (p) => {
    const { api } = window.__ph3d;
    const s = api.state;
    api.commit({ ...s, player: { ...s.player, staged: false, level: 20, wallet: { ...s.player.wallet, gems: 90000 } } });
    if (p === 'cellar') await api.buildCellar();
  }, place);
  if (place === 'cellar') {
    await page.waitForTimeout(800);
    await page.reload();
    await ready();
  }
  await page.waitForTimeout(2500);
  await page.evaluate((p) => {
    const { places, crypt } = window.__ph3d;
    if (p === 'square') void places.square()?.enter('tavern');
    if (p === 'park') void places.enterPark();
    if (p === 'beach') void places.enterBeach();
    if (p === 'carnival') void places.enterCarnival();
    if (p === 'land') void places.goPlace('realm');
    if (p === 'cellar') void places.walkToDoor('tavern_to_cellar');
    if (p === 'crypt') void crypt.askEnter();
    if (p === 'hall') void places.enterCastle();
    if (p.startsWith('room')) void places.goPlace('hotel');
    if (p === 'kitchen') {
      const { me, view } = window.__ph3d;
      const s = view.items.find((i) => i.typeId === 'stove');
      void window.__ph3d.api.walk({ x: s.x, y: s.y + 48 }).then((path) => me.follow(path ?? []));
    }
    if (p.endsWith('day')) window.__ph3d.stage.setNight(false);
  }, place);
  if (place === 'lobby') {
    await page.locator('button:has-text("Worlds"), [aria-label*="Worlds"]').first().dispatchEvent('click');
    await page.waitForTimeout(900);
    await page.locator('.tm-row:has-text("Grand Hotel")').first().dispatchEvent('click');
  }
  // the mine: a depth of each band, by the plain start (no shaft)
  if (place.startsWith('mine')) await page.evaluate(async ({ depth, root }) => {
    const { api, mine } = window.__ph3d;
    const s = api.state;
    api.state = { ...s, run: null, player: { ...s.player, mineDeepest: 10, gear: [...new Set([...s.player.gear, 'basic_pickaxe', 'pickaxe'])] } };
    await api.mineStart(1);
    const { newCaveRun } = await import(`/@fs/${root}/shared/src/dungeon/run.ts`);
    const p = api.state.player;
    const run = newCaveRun({ seed: 7, xp: p.xp, gear: p.gear, potions: 0, depth });
    api.state = { ...api.state, run };
    run.enemies = [];
    await mine.enter(run, false);
  }, { depth: Number(place.slice(4)), root: ROOT });
  if (place === 'crypt') for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(900);
    const l = page.locator('[data-run="random"], .confirm-yes, .confirm-take').first();
    if (await l.count()) await l.dispatchEvent('click');
  }
  if (place === 'cellar') await page.waitForFunction(() => window.__ph3d.view.room.kind === 'cellar');
  if (place === 'land') await page.waitForFunction(() => window.__ph3d.realm.active);
  if (place === 'crypt') await page.waitForFunction(() => window.__ph3d.crypt.active);
  if (place.startsWith('mine')) await page.waitForFunction(() => window.__ph3d.mine.active);
  if (place.startsWith('room')) await page.waitForFunction(() => window.__ph3d.view.room.kind === 'hotel');
  if (place === 'lobby' || place === 'hall') await page.waitForFunction(() => window.__ph3d.places.dataPlaceIn());
  // A fixed floor of the green mood, the strongest colour the crypt has, without foes.
  if (place === 'crypt') await page.evaluate(async (root) => {
    const { generateFloor } = await import(`/@fs/${root}/shared/src/dungeon/generate.ts`);
    const { floorMoodOf } = await import(`/@fs/${root}/shared/src/dungeon/floorMood.ts`);
    let seed = 1;
    while (floorMoodOf(seed, 1).id !== 'glowcap_hollow') seed++;
    const st = window.__ph3d.api.state;
    const plan = generateFloor(seed, 1, st.run.round);
    const q = plan.map.rooms[0];
    st.run = { ...st.run, daily: undefined, seed, floor: 1, map: { ...plan.map, n: 91 }, chests: plan.chests, enemies: [], drops: [], packs: [], smash: undefined, traps: undefined, landmark: undefined, shrine: undefined, player: { ...st.run.player, hp: 400, maxHp: 400, path: [], x: (q.x + q.w / 2) * 32, y: (q.y + q.h / 2) * 32 } };
  }, ROOT);
  await page.waitForTimeout(place === 'crypt' ? 3500 : place === 'beach' ? 9000 : 5500);
  const got = await page.evaluate(measure);
  await page.addStyleTag({ content: '#ui{visibility:hidden!important}#ui *{visibility:hidden!important}' });
  await page.waitForTimeout(150);
  const name = `${place}-${hour}${date ? `-${date}` : ''}`;
  await page.screenshot({ path: `${out}/${name}.png` });
  await ctx.close();
  return { place, hour, date: date || 'today', ...got };
}

/** Runs in the page. */
async function measure() {
  const { stage, me } = window.__ph3d;
  const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/deps\/three\.js/.test(n));
  const T = await import(url);
  let scene = me.c.root;
  while (scene.parent) scene = scene.parent;
  const r = stage.renderer;
  const COLOURS = { white: '#e6e6e6', grey: '#8b8b8b', wood: '#8a5a3c' };
  const geo = new T.SphereGeometry(0.34, 24, 16);
  const mats = Object.values(COLOURS).map((color) => new T.MeshStandardMaterial({ color, roughness: 0.9, depthTest: false, depthWrite: false, transparent: true, fog: false }));
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lab = ([R, G, B]) => {
    const [x, y, z] = [(0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.9505, 0.2126 * R + 0.7152 * G + 0.0722 * B, (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.089].map((t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116));
    return { L: 116 * y - 16, a: 500 * (x - y), b: 200 * (y - z) };
  };
  const gl = r.getContext();
  const v = new T.Vector3();
  const size = new T.Vector2();
  /** Mean colour of the middle of a ball as the player sees it. */
  const read = (ball, cam) => {
    r.getDrawingBufferSize(size);
    ball.getWorldPosition(v);
    const edge = v.clone().add(new T.Vector3(0, 0.25, 0).applyQuaternion(cam.getWorldQuaternion(new T.Quaternion())));
    v.project(cam);
    edge.project(cam);
    const [cx, cy] = [(v.x * 0.5 + 0.5) * size.x, (v.y * 0.5 + 0.5) * size.y];
    const rad = Math.max(1, Math.floor(Math.abs(edge.y - v.y) * 0.5 * size.y * 0.7));
    if (cx < rad || cy < rad || cx > size.x - rad || cy > size.y - rad) return null;
    const n = rad * 2 + 1;
    const px = new Uint8Array(n * n * 4);
    gl.readPixels(Math.round(cx - rad), Math.round(cy - rad), n, n, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const sum = [0, 0, 0];
    for (let i = 0; i < px.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += lin(px[i + k] / 255);
    return lab(sum.map((s) => s / (n * n)));
  };
  // the camera of this place
  const before = scene.onBeforeRender;
  const cam = await new Promise((ok) => {
    scene.onBeforeRender = function (a, b, c, ...more) {
      if (c.layers) ok(c);
      return before.call(this, a, b, c, ...more);
    };
  });
  scene.onBeforeRender = before;
  // round the middle of the view, on the doll's ground
  const feet = me.c.root.getWorldPosition(new T.Vector3());
  const look = cam.getWorldDirection(new T.Vector3());
  const from = cam.getWorldPosition(new T.Vector3());
  const at = from.addScaledVector(look, (feet.y - from.y) / look.y);
  const spots = [];
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) spots.push([at.x + i * 1.7, at.y + 0.9, at.z + j * 1.7]);
  const group = new T.Group();
  scene.add(group);
  const result = mats.map((mat) => {
    group.clear();
    const balls = spots.map((p) => {
      const m = new T.Mesh(geo, mat);
      m.position.set(...p);
      m.renderOrder = 9999;
      group.add(m);
      return m;
    });
    scene.updateMatrixWorld(true);
    r.render(scene, cam);
    return balls.map((b) => read(b, cam)).filter(Boolean);
  });
  scene.remove(group);
  // the neutral model viewer: white light, no tone mapping
  const studio = new T.Scene();
  studio.background = new T.Color('#c9cdd2');
  const key = new T.DirectionalLight('#ffffff', 2.2);
  key.position.set(-0.7, 1.2, 0.7);
  studio.add(new T.HemisphereLight('#ffffff', '#8d9096', 1.7), key);
  const [tone, expo] = [r.toneMapping, r.toneMappingExposure];
  r.toneMapping = T.NoToneMapping;
  r.getDrawingBufferSize(size);
  const wide = size.x / size.y;
  const eye = new T.OrthographicCamera(-wide, wide, 1, -1, 0.1, 50);
  eye.position.set(0, 8, 10);
  eye.lookAt(0, 0, 0);
  const truth = mats.map((mat) => {
    const m = new T.Mesh(geo, mat);
    studio.add(m);
    studio.updateMatrixWorld(true);
    eye.updateMatrixWorld(true);
    r.render(studio, eye);
    const c = read(m, eye);
    studio.remove(m);
    return c;
  });
  r.toneMapping = tone;
  r.toneMappingExposure = expo;
  r.render(scene, cam);
  // the whole picture as the player sees it
  const all = new Uint8Array(size.x * size.y * 4);
  gl.readPixels(0, 0, size.x, size.y, gl.RGBA, gl.UNSIGNED_BYTE, all);
  const sum = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < all.length; i += 4 * 97, n++) for (let k = 0; k < 3; k++) sum[k] += lin(all[i + k] / 255);
  const mid = (list, k) => [...list].map((c) => c[k]).sort((x, y) => x - y)[list.length >> 1];
  const r1 = (x) => Math.round(x * 10) / 10;
  const three = (c) => ({ L: r1(c.L), a: r1(c.a), b: r1(c.b) });
  const names = Object.keys(COLOURS);
  const row = { picture: three(lab(sum.map((s) => s / n))), worst: r1(Math.max(...result[0].map((c) => c.b))) };
  names.forEach((k, i) => (row[k] = { ...three({ L: mid(result[i], 'L'), a: mid(result[i], 'a'), b: mid(result[i], 'b') }), true: three(truth[i]) }));
  return row;
}

for (const place of Object.keys(HOURS).filter((p) => !only.length || only.includes(p)))
  for (const hour of hours.length ? hours : HOURS[place]) {
    try {
      const row = await visit(place, hour);
      numbers.push(row);
      const over = row.white.b > (LIMIT[place] ?? LIMIT.other) || row.white.a > (RED[place] ?? RED.other);
      if (over) bad++;
      console.log(`${place} ${hour}`.padEnd(15), `white L${row.white.L} a${row.white.a} b${row.white.b} (worst b${row.worst})  grey b${row.grey.b}  wood a${row.wood.a} b${row.wood.b} (true a${row.wood.true.a} b${row.wood.true.b})  picture L${row.picture.L} b${row.picture.b}`, over ? 'TOO YELLOW OR RED' : '');
    } catch (e) {
      bad++;
      console.log('NOT MEASURED', place, hour, String(e).split('\n')[0].slice(0, 200));
    }
  }
writeFileSync(`${out}/numbers${date ? `-${date}` : ''}.json`, JSON.stringify(numbers, null, 1));
await browser.close();
if (rest.includes('--check') && bad) process.exit(1);
