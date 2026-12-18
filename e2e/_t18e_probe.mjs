// 18E probe (coder 18 Dec): new game on the dev server, then the land, the suite and the Skip guide at a phone size. node e2e/_t18e_probe.mjs <W> <H> <what>
import { chromium } from 'playwright';
const [W, H, what] = [Number(process.argv[2] ?? 412), Number(process.argv[3] ?? 915), process.argv[4] ?? 'land'];
const URL = process.env.URL ?? 'http://localhost:5291/three.html';
const OUT = process.env.OUT ?? '.';
const b = await chromium.launch({ args: ['--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const log = [];
page.on('pageerror', (e) => log.push(`pageerror ${String(e).slice(0, 200)}`));
page.on('console', (m) => m.type() === 'error' && log.push(m.text().slice(0, 200)));
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
await page.goto(`${URL}?e2e`);
await page.waitForTimeout(6000);
const name = page.getByLabel('Display name');
if (await name.count()) {
  await name.fill('Tess');
  await page.getByText('Open my tavern').click();
}
await page.waitForTimeout(9000);
const shot = (n) => page.screenshot({ path: `${OUT}/${W}-${n}.png`, scale: 'css' });
const classes = () => page.evaluate(() => document.getElementById('ui')?.className ?? '');
if (what === 'skip') {
  await shot('a-start');
  console.log('before', await classes());
  // Menu > Settings > First-hour guide > Skip the guide (real taps)
  await page.getByRole('button', { name: /^Menu/ }).first().tap();
  await page.waitForTimeout(600);
  await page.getByRole('button', { name: /^Settings/ }).first().tap();
  await page.waitForTimeout(600);
  await page.getByText(/First-hour guide/).first().tap();
  await page.waitForTimeout(600);
  await page.getByRole('button', { name: 'Skip the guide' }).tap();
  await page.waitForTimeout(800);
  console.log('after', await classes());
  const worlds = await page.evaluate(() => [...document.querySelectorAll('button')].filter((x) => /Worlds/i.test(x.getAttribute('aria-label') ?? '')).map((x) => getComputedStyle(x).visibility));
  console.log('worlds', worlds);
  await shot('b-skipped');
}
if (what === 'land') {
  await page.evaluate(() => void window.__ph3d.realm.askEnter());
  await page.waitForTimeout(1500);
  const ent = page.getByRole('button', { name: /Enter|Go|Visit/ }).first();
  if (await ent.count()) await ent.tap();
  await page.waitForTimeout(6000);
  await shot('land');
  for (let i = 0; i < 4; i++) {
    await page.touchscreen.tap(W / 2 - 40, H - 260);
    await page.waitForTimeout(2500);
  }
  await shot('land-south');
  const lone = await page.evaluate(async (root) => {
    const S = await import(`/@fs/${root}/client/src/three/realm/realmSync.ts`);
    const v = await window.__ph3d.api.getRealm();
    const g = S.gridOf(v.realm);
    const cell = (x, y, z) => { if (y < 0) return 1; if (y >= g.h || x < g.x0 || z < g.z0 || x >= g.x0 + g.size || z >= g.z0 + g.size) return 0; return g.cells[(y * g.d + z) * g.w + x]; };
    const solid = (x, y, z) => { const c = cell(x, y, z); return c !== 0 && (g.flags[c] & 1) !== 0; };
    const out = [`gen ${g.gen} win ${g.x0},${g.z0} size ${g.size} w ${g.w} d ${g.d} palette ${g.palette.join(',')}`];
    const counts = {};
    for (let y = 0; y < g.h; y++)
      for (let z = g.z0; z < g.z0 + g.size; z++)
        for (let x = g.x0; x < g.x0 + g.size; x++) {
          if (!solid(x, y, z) || solid(x, y + 1, z)) continue;
          const sides = [solid(x + 1, y, z), solid(x - 1, y, z), solid(x, y, z + 1), solid(x, y, z - 1)].filter(Boolean).length;
          if (sides > 0) continue;
          const k = g.palette[cell(x, y, z)];
          counts[k] = (counts[k] ?? 0) + 1;
          if (out.length < 40) out.push(`lone ${k} at ${x},${y},${z} below ${g.palette[cell(x, y - 1, z)]}`);
        }
    out.push(JSON.stringify(counts));
    const bed = [];
    for (let z = g.z0; z < g.z0 + g.size; z++) for (let x = g.x0; x < g.x0 + g.size; x++) if (cell(x, 0, z) === 1 && !solid(x, 1, z)) bed.push(`${x},${z}`);
    out.push(`bedrock tops at y0: ${bed.length} ${bed.slice(0, 20).join(' ')}`);
    return out;
  }, process.cwd().replace(/\\/g, '/'));
  console.log(lone.join('\n'));
  const pick = lone.map((l) => /lone (t:\w+) at (\d+),(\d+),(\d+)/.exec(l)).filter((m) => m && m[1] === (process.env.KIND ?? 't:granite'))[Number(process.env.IDX ?? 0)];
  if (pick) {
    const [x, y, z] = [Number(pick[2]), Number(pick[3]), Number(pick[4])];
    for (let i = 0; i < 14; i++) {
      const s = await page.evaluate(([x, y, z]) => window.__ph3d.realm.e2e.screenOf(x, y - 1, z + 3, [0, 1, 0]), [x, y, z]);
      const c = await page.evaluate(() => window.__ph3d.realm.e2e.cell);
      if (Math.abs(c.x - x) + Math.abs(c.z - (z + 3)) < 3) break;
      const tx = Math.max(60, Math.min(W - 60, s.x));
      const ty = Math.max(220, Math.min(H - 220, s.y));
      await page.touchscreen.tap(tx, ty);
      await page.waitForTimeout(2500);
    }
    console.log('body', JSON.stringify(await page.evaluate(async () => (await window.__ph3d.api.getRealm()).body)), 'target', x, y, z);
    await shot(`lone-${process.env.KIND ?? 'granite'}`);
    const what = await page.evaluate(async () => {
      const T = await import('/node_modules/three/build/three.module.js');
      const r = window.__ph3d.realm;
      const rc = new T.Raycaster();
      const out = [];
      for (const [x, y] of [[385, 690], [395, 670], [370, 700]]) {
        rc.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1), r.camera);
        const h = rc.intersectObjects(r.scene.children, true)[0];
        if (!h) { out.push('none'); continue; }
        const n = []; for (let p = h.object; p; p = p.parent) n.push(p.name || p.type);
        const c = { x: Math.floor(h.point.x - h.face.normal.x * 0.01), y: Math.floor(h.point.y - 0.01), z: Math.floor(h.point.z - h.face.normal.z * 0.01) };
        out.push(`${n.join('<')} ${h.object.geometry.type} p=${h.point.x.toFixed(2)},${h.point.y.toFixed(2)},${h.point.z.toFixed(2)} kind=${r.e2e.kindAt(c.x, c.y, c.z)} kindAbove=${r.e2e.kindAt(c.x, c.y + 1, c.z)}`);
      }
      return out;
    });
    console.log(what.join('\n'));
  }
  const pts = JSON.parse(process.env.PTS ?? '[]');
  const hits = await page.evaluate(async (pts) => {
    const T = await import('/node_modules/.vite/deps/three.js').catch(() => null);
    const r = window.__ph3d.realm;
    if (!T) return ['no three'];
    const rc = new T.Raycaster();
    const out = [];
    const cv = document.querySelector('canvas').getBoundingClientRect();
    for (const [x, y] of pts) {
      rc.setFromCamera({ x: ((x - cv.left) / cv.width) * 2 - 1, y: -((y - cv.top) / cv.height) * 2 + 1 }, r.camera);
      const h = rc.intersectObjects(r.scene.children, true).slice(0, 3);
      out.push(`${x},${y}: ` + h.map((i) => { const n = []; for (let p = i.object; p; p = p.parent) n.push(p.name || p.type); const m = Array.isArray(i.object.material) ? i.object.material[0] : i.object.material; return `${n.slice(0, 5).join('<')} ${i.object.geometry?.type} col=${m?.color?.getHexString?.()} inst=${i.instanceId ?? '-'} p=${i.point.x.toFixed(1)},${i.point.y.toFixed(1)},${i.point.z.toFixed(1)}`; }).join(' | '));
    }
    return out;
  }, pts);
  console.log(hits.join('\n'));
  const found = await page.evaluate(() => {
    const root = window.__ph3d.realm.scene;
    const out = [];
    const chain = (o) => { const n = []; for (let p = o; p; p = p.parent) n.push(p.name || p.type); return n.slice(0, 6).join('<'); };
    root?.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      const c = m?.color;
      if (!c) return;
      const lum = 0.3 * c.r + 0.5 * c.g + 0.2 * c.b;
      if (lum > 0.3 || c.b < c.r) return;
      const p = o.getWorldPosition(o.position.clone());
      out.push(`${chain(o)} ${o.geometry?.type} inst=${o.isInstancedMesh ? o.count : 0} col=${c.getHexString()} at ${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`);
    });
    return out;
  });
  console.log(found.join('\n'));
}
if (what === 'wardrobe') {
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('guide-skip-all')));
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /^Menu/ }).first().click();
  await page.waitForTimeout(600);
  await page.getByRole('button', { name: /Wardrobe/ }).first().click();
  await page.waitForTimeout(1500);
  console.log(await page.evaluate(() => {
    const f = document.querySelector('.wd3d .panel-frame');
    if (!f) return 'no panel';
    const out = [];
    for (let e = f; e && e.id !== 'ui'; e = e.parentElement) { const s = getComputedStyle(e); out.push(`${e.className}: bg=${s.backgroundColor} img=${s.backgroundImage.slice(0, 120)} op=${s.opacity} bf=${s.backdropFilter}`); }
    const b = f.querySelector('.panel-body');
    if (b) { const s = getComputedStyle(b); out.push(`body: bg=${s.backgroundColor} img=${s.backgroundImage.slice(0, 80)}`); }
    return out.join('\n');
  }));
  await page.locator('.wd3d .panel-body').evaluate((b) => { b.scrollTop = 400; });
  await page.waitForTimeout(400);
  await shot('wardrobe');
}
if (what === 'suite') {
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('guide-skip-all'))); await page.evaluate(() => void window.__ph3d.places.openSuite());
  await page.waitForTimeout(5000);
  await shot('suite');
}
console.log(log.join('\n'));
await b.close();
