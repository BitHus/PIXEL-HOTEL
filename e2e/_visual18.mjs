// Visual checks 18 Dec (artist): ONE browser, phone viewport. node e2e/_visual18.mjs <tag> <scenes,comma> [port] [WxH]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const TAG = process.argv[2] || 'a';
const SCENES = (process.argv[3] || 'tavern').split(',');
const PORT = process.argv[4] || '5491';
const [W, H] = (process.argv[5] || '412x915').split('x').map(Number);
const OUT = 'docs/art-sheets/visual-18dec';
mkdirSync(OUT, { recursive: true });
const EXTRA = process.env.Q || '';
const BASE = `http://localhost:${PORT}/three.html?e2e&stage=0${EXTRA}`;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const log = [];
page.on('pageerror', (e) => log.push('pageerror ' + String(e).slice(0, 200)));
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const shot = (n) => page.screenshot({ path: `${OUT}/${TAG}-${n}.png`, scale: 'css' });
const wait = (ms) => page.waitForTimeout(ms);
const dismiss = async () => {
  for (const t of ['Continue', 'Thanks', 'Got it', 'OK', 'Keep mine']) {
    const l = page.locator(`button:visible:has-text("${t}")`).first();
    if (await l.count()) { await l.tap().catch(() => {}); await wait(700); }
  }
};
const editSave = (fn) => page.evaluate((src) => {
  const k = Object.keys(localStorage).find((x) => x.startsWith('ph3d:') && /save\.v\d+$/.test(x));
  const j = JSON.parse(localStorage.getItem(k));
  // eslint-disable-next-line no-new-func
  new Function('s', src)(j.state);
  localStorage.setItem(k, JSON.stringify(j));
}, fn);
await page.goto(BASE); await wait(5000);
if (await page.getByLabel('Display name').count()) {
  await page.getByLabel('Display name').fill('Tess');
  await page.getByText(/Next: your room|Open my tavern|Start/).first().click().catch(() => {});
  await wait(800);
  await page.getByText('Open my tavern').click().catch(() => {});
}
await wait(6000);
await editSave(process.env.SAVE || 's.player.level = 12; s.player.xp = 99999; s.player.gems = 5000;');
await page.goto(BASE); await wait(7000); await dismiss();
const P = () => 'window.__ph3d';
for (const scene of SCENES) {
  try {
    if (scene === 'tavern') {
      await shot('tavern-open');
      await page.locator('.hang-board').first().tap(); await wait(1500); await dismiss();
      await shot('tavern-closing'); await wait(9000);
      await shot('tavern-closed'); await wait(15000);
      await shot('tavern-closed2');
      await page.locator('.hang-board').first().tap(); await wait(2500); await dismiss();
      await shot('tavern-reopen');
    } else if (scene === 'serve') {
      // Let guests come and get served for a while (tip jar, friend lines).
      for (let i = 0; i < 6; i++) { await wait(10000); await shot(`serve-${i}`); }
    } else if (scene === 'lake' || scene === 'hotel' || scene === 'farm' || scene === 'cellar') {
      const kind = scene === 'lake' ? 'lakeside' : scene;
      await page.evaluate((k) => window.__ph3d.places.openKind(k, true), kind); await wait(5000); await dismiss();
      await shot(`${scene}-a`);
      for (const [x, y, n] of [[W * 0.5, H * 0.3, 'b'], [W * 0.75, H * 0.45, 'c']]) { await page.touchscreen.tap(x, y); await wait(3000); await shot(`${scene}-${n}`); }
    } else if (scene === 'square') {
      await page.evaluate(() => window.__ph3d.places.square()?.enter('castle')); await wait(7000); await dismiss();
      await shot('square-a');
      if (process.env.SQWALK) { const [x, y] = process.env.SQWALK.split(',').map(Number); await page.touchscreen.tap(W * x, H * y); await wait(3500); }
      const btn = page.locator('.sn3d-throw:visible').first();
      if (await btn.count()) {
        const bb = await btn.boundingBox();
        await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.mouse.down(); await wait(400); await shot('square-charge0'); await wait(500);
        console.log('snow', await page.evaluate(() => { let g = null; const ph = window.__ph3d; const roots = [ph.stage.scene]; for (const r of roots) r.traverse((o) => { if (o.name === 'square-snow-play') g = o; }); if (!g) return 'no group'; const d = g.children[2]; const m = new d.matrix.constructor(); d.getMatrixAt(0, m); const p = new d.position.constructor().setFromMatrixPosition(m); const w = g.getWorldPosition(new d.position.constructor()); return JSON.stringify({ vis: d.visible, gvis: g.visible, parent: g.parent && g.parent.type, dot0: p.toArray(), gpos: w.toArray(), me: ph.me.c.root ? ph.me.c.root.position.toArray() : null }); }));
        await shot('square-charge'); await page.mouse.up(); await wait(250); await shot('square-throw'); await wait(500); await shot('square-splat');
      } else console.log('no snow button');
    } else if (['crypt', 'mine'].includes(scene)) {
      await page.evaluate((p) => { void window.__ph3d[p].askEnter(); }, scene); await wait(1200);
      await page.getByRole('button', { name: /^(Enter|Go)/ }).first().click().catch(() => console.log('no enter', scene));
      await wait(4500); await dismiss();
      await shot(`${scene}-a`);
      for (const [x, y, n] of [[W * 0.5, H * 0.3, 'b'], [W * 0.2, H * 0.55, 'c'], [W * 0.8, H * 0.35, 'd']]) { await page.touchscreen.tap(x, y); await wait(2600); await shot(`${scene}-${n}`); }
    } else if (scene === 'crypt3') {
      await page.evaluate(() => { void window.__ph3d.crypt.askEnter(); }); await wait(1200);
      await page.getByRole('button', { name: /^(Enter|Go)/ }).first().click().catch(() => console.log('no enter'));
      await wait(4000); await dismiss();
      for (let i = 0; i < 2; i++) {
        console.log('deeper', await page.evaluate(async () => { const a = window.__ph3d.api; a.state.run.status = 'exit_choice'; const u = await a.dungeonInput({ t: 'choose_exit', choice: 'deeper' }); return a.state.run.floor + ' ' + (u ? 'ok' : 'null'); }));
        await wait(5000); await dismiss();
      }
      await shot('crypt3-a');
      console.log('boss', await page.evaluate(() => { const r = window.__ph3d.api.state.run; const b = r.enemies.find((e) => e.boss || e.kind === 'bone_king' || e.type === 'bone_king'); if (!b) return 'no boss ' + r.enemies.map((e) => e.kind || e.type).join(','); r.player.x = b.x; r.player.y = b.y + 96; return 'moved ' + b.x + ',' + b.y; }));
      await wait(3000); await shot('crypt3-b'); await wait(3000); await shot('crypt3-c'); await wait(3000); await shot('crypt3-d');
      for (const hp of [41, 21]) {
        await page.evaluate(async (hp) => { const a = window.__ph3d.api; const r = a.state.run; const bb = r.enemies.find((e) => e.boss); if (bb) { bb.hp = hp; r.player.hp = r.player.maxHp; } await a.dungeonInput({ t: 'attack', id: bb?.id, hold: true }); }, hp);
        for (let i = 0; i < 4; i++) { await wait(900); await shot(`crypt3-p${hp}-${i}`); }
        await page.evaluate(() => window.__ph3d.api.dungeonInput({ t: 'attack_release' }));
      }
    } else if (scene === 'realm') {
      await page.evaluate(() => window.__ph3d.realm.enter?.()); await wait(7000); await dismiss();
      await shot('realm-a');
      for (const [x, y, n] of JSON.parse(process.env.RWALK || '[]')) { await page.touchscreen.tap(W * x, H * y); await wait(3500); await shot(`realm-${n}`); }
      if (process.env.REVAL) console.log('reval', await page.evaluate(process.env.REVAL));
    } else if (scene === 'd9') {
      await page.evaluate((k) => window.__ph3d.places.openKind(k, true), 'hotel'); await wait(4500); await dismiss();
      const spots = JSON.parse(process.env.SPOTS || '[]');
      const res = await page.evaluate(async (spots) => {
        const api = window.__ph3d.api; const out = [];
        for (const [uid, x, y, f] of spots) {
          const r = await api.placeItem(uid, { center: { x, y }, facing: f || 'down', snap: true });
          out.push(uid + ':' + (r ? 'ok' : 'no'));
        }
        return out;
      }, spots);
      console.log('d9', res);
      await page.evaluate((k) => window.__ph3d.places.openKind(k, true), 'hotel'); await wait(4500); await dismiss();
      if (process.env.WALK) { const [wx, wy] = process.env.WALK.split(',').map(Number); await page.touchscreen.tap(W * wx, H * wy); await wait(3500); }
      if (process.env.ZOOM) { await page.evaluate((z) => window.__ph3d.rig.zoomBy(z), Number(process.env.ZOOM)); await wait(1200); }
      await shot('d9-room');
      if (process.env.DEVAL) console.log('deval', await page.evaluate(process.env.DEVAL));
      for (const [uid] of spots) {
        const pt = await page.evaluate((uid) => {
          const ph = window.__ph3d; const m = ph.view.models.get(uid); if (!m) return null;
          const T = m.model.position.clone(); const bx = new (Object.getPrototypeOf(T).constructor)();
          m.model.updateWorldMatrix(true, true);
          const box = { min: null };
          // centre of the model's world bounds
          let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
          m.model.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); mn = [Math.min(mn[0], bb.min.x), Math.min(mn[1], bb.min.y), Math.min(mn[2], bb.min.z)]; mx = [Math.max(mx[0], bb.max.x), Math.max(mx[1], bb.max.y), Math.max(mx[2], bb.max.z)]; } });
          bx.set((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2);
          bx.project(ph.rig.camera);
          void box;
          return { x: (bx.x + 1) / 2 * innerWidth, y: (1 - bx.y) / 2 * innerHeight };
        }, uid);
        if (!pt || pt.x < 20 || pt.x > W - 20 || pt.y < 80 || pt.y > H - 130 || (pt.x > W - 75 && pt.y < 250)) { console.log('skip', uid, JSON.stringify(pt)); continue; }
        await page.touchscreen.tap(pt.x, pt.y); await wait(450); await shot(`d9-${uid}-a`); await wait(700); await shot(`d9-${uid}-b`); await wait(1500);
      }
    } else if (scene === 'eval') {
      console.log('eval', await page.evaluate(process.env.EVAL));
    }
  } catch (e) { console.log('scene fail', scene, String(e).slice(0, 300)); }
}
void P;
console.log('errors', log);
await b.close();
