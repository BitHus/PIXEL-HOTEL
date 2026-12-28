// THE OLD WORLD (28 Dec): the hall with the long, round and trestle tables, and the changed things of town, fair, beach, mine and crypt on a plain bench.
// node e2e/tools/sfeer-28dec.mjs <port> <outdir> <name>
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5959', out = 'tools/out/sfeer', name = 'new'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const errors = [];
const only = process.env.ONLY ?? 'bench,phone,pc';

if (only.includes('bench')) {
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 1000 } })).newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route('**/blank.html', (r) => r.fulfill({ contentType: 'text/html', body: '<body style="margin:0"></body>' }));
  await page.goto(`http://127.0.0.1:${port}/blank.html`);
  await page.evaluate(async () => {
    const THREE = await import('/node_modules/.vite/deps/three.js').catch(() => import('three'));
    const get = (f) => import(`/src/three/${f}.ts`);
    const [stalls, tents, kit, beach, cart, ball, crypt, carry] = await Promise.all([get('square/stallModels3d'), get('carnival/carnivalTents3d'), get('carnival/carnivalKit3d'), get('beach/beachModels'), get('mine/oreCart3d'), get('woods/parkBall'), get('crypt/cryptModels'), get('tavern/carryModels3d')]);
    const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    r.setSize(1400, 1000);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.setClearColor('#8d8a84');
    r.autoClear = false;
    document.body.append(r.domElement);
    const things = {
      tailor: (g) => stalls.buildStall(g, 'bolt_bobbin'),
      oddments: (g) => stalls.buildStall(g, Object.keys(stalls.STALL_MODELS).find((k) => String(stalls.STALL_MODELS[k].body).includes('orb'))),
      claw: (g) => tents.stall(g, { game: 'claw', col: 0, row: 0, tent: ['crimson', 'cream'], open: true }, false),
      lanterns: (g) => { for (const x of [-2.2, 2.2]) kit.post?.(g, x, 0, 2.5, 0.2); kit.bulbString(g, [-2.2, 2.4, 0], [2.2, 2.4, 0], 0.42, 1); },
      beach: (g) => { const q = new THREE.Group(); beach.cove(q, false); q.position.set(-35.2, 0, -20.6); g.add(q); },
      cart: (g) => { const c = new cart.OreCart3d(g); c.mesh.visible = true; g.scale.setScalar(1); },
      ball: (g) => { ball.createParkBall(g); const b = g.children[0]; b.position.set(0, 0.24, 0); b.rotation.set(0.4, 0.6, 0.2); },
      stairs: (g) => void crypt.buildStairs(g),
      ...Object.fromEntries(['potato_stew', 'carrot_soup', 'beet_stew', 'hearty_hotpot'].map((id) => [id, (g) => { const d = carry.carryModel(id); g.add(d); }])),
    };
    const W = 350, H = 333;
    window.__bad = [];
    Object.entries(things).forEach(([id, make], n) => {
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight('#ffffff', '#8a8078', 1.7));
      const sun = new THREE.DirectionalLight('#fff6e8', 2.2);
      sun.position.set(-3, 6, 4);
      scene.add(sun);
      const g = new THREE.Group();
      scene.add(g);
      try { make(g); } catch (e) { window.__bad.push(`${id}: ${e}`); }
      const box = new THREE.Box3();
      if (id === 'beach') box.set(new THREE.Vector3(-1.6, 0, -1.4), new THREE.Vector3(2, 2.4, 1.6)); else box.setFromObject(g);
      const s = box.getBoundingSphere(new THREE.Sphere());
      const cam = new THREE.PerspectiveCamera(30, W / H, 0.01, 200);
      cam.position.copy(s.center).add(new THREE.Vector3(0.55, 0.62, 1).normalize().multiplyScalar((s.radius * 0.92) / Math.sin((15 * Math.PI) / 180)));
      cam.lookAt(s.center);
      r.setViewport((n % 4) * W, 1000 - H * (Math.floor(n / 4) + 1), W, H);
      r.render(scene, cam);
    });
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${name}-bench.png` });
  console.log('bench', await page.evaluate(() => window.__bad));
  await page.close();
}

for (const [tag, w, h] of [['phone', 360, 780], ['pc', 1280, 800]].filter(([t]) => only.includes(t))) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1000, isMobile: w < 1000, deviceScaleFactor: 2 })).newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  });
  try {
    await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&hour=20`, { timeout: 120000 });
    await page.getByLabel('Display name').fill('Tess', { timeout: 90000 });
    await page.getByText('Open my tavern', { exact: true }).click();
    await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 120000 });
    await page.waitForTimeout(2500);
    const got = await page.evaluate(async () => {
      const { api, view, build, tavern: t } = window.__ph3d;
      const s = api.state;
      const roomId = s.tavern.roomId;
      const bar = s.items.filter((i) => i.roomId === roomId && i.typeId === 'bar');
      const row = Math.max(...bar.map((i) => i.y)) / 32;
      const keep = s.items.filter((i) => i.roomId !== roomId || !['chair', 'table', 'bench', 'rug', 'sofa', 'bar_stool'].includes(i.typeId));
      let uid = Math.max(...s.items.map((i) => i.uid)) + 1;
      const x0 = Math.min(...bar.map((i) => i.x)) / 32;
      const add = [['long_table', x0, row + 4], ['chair', x0 + 0.5, row + 5, 'up'], ['chair', x0 + 2.5, row + 5, 'up'], ['round_table', x0 + 5, row + 3], ['trestle_table', x0 + 4, row + 6], ['chair', x0 + 5, row + 7, 'up'], ['bar_stool', x0 + 1, row + 1, 'up'], ['bar_stool', x0 + 2, row + 1, 'up'], ['rug', x0 - 4, row + 3], ['sofa', x0 - 4, row + 5, 'down'], ['bench', x0 - 4, row + 2, 'down']]
        .map(([typeId, x, y, facing = 'down']) => ({ uid: uid++, typeId, ownerId: s.player.id, roomId, x: x * 32, y: y * 32, facing, onItemUid: null }));
      api.commit({ ...s, items: [...keep, ...add], nextUid: uid, tavern: { ...s.tavern, open: false, guests: [] } });
      const items = await api.getItems();
      view.setItems(items); build.setItems(items); t.itemsMoved();
      await t.store.refresh();
      return { row, x0 };
    });
    await page.waitForTimeout(1500);
    const at = await page.evaluate(([x, y]) => { const { rig, view } = window.__ph3d; const v = view.model(window.__ph3d.api.state.items.find((i) => i.typeId === 'bar').uid).position.clone(); return rig.toScreen(v.set(x, 0, y)); }, [got.x0 + 3.5, got.row + 2.4]);
    if (w < 1000) await page.touchscreen.tap(at.x, at.y); else await page.mouse.click(at.x, at.y);
    await page.waitForTimeout(5000);
    await page.screenshot({ path: `${out}/${name}-${tag}.png` });
    if (process.env.TURN && w > 1000) for (const y of [90, 180, 270]) {
      await page.keyboard.down('c'); await page.waitForTimeout(900); await page.keyboard.up('c'); await page.waitForTimeout(900);
      await page.screenshot({ path: `${out}/${name}-${tag}-${y}.png` });
    }
  } catch (e) { console.log('ERR', String(e).slice(0, 500)); await page.screenshot({ path: `${out}/${name}-${tag}-err.png` }).catch(() => {}); }
  await page.close();
}
console.log('errors', errors.length, errors.slice(0, 3).join(' | '));
await browser.close();
