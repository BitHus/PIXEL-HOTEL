// DOORS D5 + D9 + day mats look check (coder 18 Dec, throwaway): node e2e/_doors18b_shot.mjs <port> <WxH> <tag> [scenes]
// Shots into docs/art-sheets/doors-18dec/. Q env = extra query (e.g. '&hour=13' for day, '&hour=22' for night).
// Scenes: square (your tavern + Grand Hotel), gate (the castle gate), hall (its door out), park (the tree gate), land (tavern front), mine, crypt.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const PORT = process.argv[2] || '5631';
const [W, H] = (process.argv[3] || '412x915').split('x').map(Number);
const TAG = process.argv[4] || `${W}`;
const SCENES = (process.argv[5] || 'square,gate,hall,park,land,mine,crypt').split(',');
const OUT = 'docs/art-sheets/doors-18dec';
mkdirSync(OUT, { recursive: true });
const BASE = `http://localhost:${PORT}/three.html?e2e&stage=0&notitle${process.env.Q || ''}`;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const log = [];
page.on('pageerror', (e) => log.push('pageerror ' + String(e).slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') log.push('console ' + m.text().slice(0, 300)); });
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
await page.routeWebSocket(/.*/, () => {});
const shot = (n) => page.screenshot({ path: `${OUT}/${TAG}-${n}.png`, scale: 'css' });
const wait = (ms) => page.waitForTimeout(ms);
const dismiss = async () => {
  for (const t of ['Continue', 'Thanks', 'Got it', 'OK', 'Keep mine', 'Not now', 'Cancel']) {
    const l = page.locator(`button:visible:has-text("${t}")`).first();
    if (await l.count()) { await l.tap().catch(() => {}); await wait(600); }
  }
};
await page.goto(BASE); await wait(5000);
if (await page.getByLabel('Display name').count()) {
  await page.getByLabel('Display name').fill('Tess');
  await page.getByText(/Next: your room|Open my tavern|Start/).first().click().catch(() => {});
  await wait(800);
  await page.getByText('Open my tavern').click().catch(() => {});
}
await wait(7000); await dismiss();
// Free-look pan so a world point (x, z) is mid screen (rooms and the square).
const panTo = async (x, z) => {
  for (let k = 0; k < 60; k++) {
    const at = await page.evaluate(([x, z]) => { const ph = window.__ph3d; const v = new ph.rig.camera.position.constructor(x, 0, z); v.project(ph.rig.camera); return { x: (v.x + 1) * innerWidth / 2, y: (1 - v.y) * innerHeight / 2 }; }, [x, z]);
    const dx = at.x - W / 2; const dy = at.y - H / 2;
    if (Math.abs(dx) < 20 && Math.abs(dy) < 20) break;
    await page.evaluate(([x, y]) => window.__ph3d.rig.pan(x, y, true), [-Math.sign(dx) * Math.min(40, Math.abs(dx)), -Math.sign(dy) * Math.min(40, Math.abs(dy))]);
    await wait(60);
  }
  await wait(400);
};
const matsAt = () => page.evaluate(() => { const out = []; window.__ph3d.stage.scene.traverse((o) => { if (o.name === 'door-mats' && o.visible) { o.geometry.computeBoundingBox(); const c = o.geometry.boundingBox.getCenter(o.position.clone()); out.push(c.toArray().map((n) => +n.toFixed(1))); } }); return out; });
const walkTo = async (c, ms = 5000) => {
  const p = await page.evaluate((c) => window.__ph3d.realm.e2e.screenOf(c.x, c.y - 1, c.z, [0, 1, 0]), c);
  await page.mouse.move(p.x, p.y); await page.mouse.down(); await wait(60); await page.mouse.up(); await wait(ms);
};
const F = { south: [0, 1], east: [1, 0], west: [-1, 0], north: [0, -1] };
let inLand = false;
// The middle of each mat of the square's mat mesh (186 vertices a light mat), so the camera can be panned onto each one.
const matCentres = () => page.evaluate(() => { let m = null; window.__ph3d.stage.scene.traverse((o) => { if (o.name === 'door-mats' && o.visible) m = o; }); if (!m) return []; const p = m.geometry.getAttribute('position'); const out = []; for (let s = 0; s + 186 <= p.count; s += 186) { let x = 0; let z = 0; for (let i = s; i < s + 186; i++) { x += p.getX(i); z += p.getZ(i); } out.push([x / 186, z / 186]); } return out; });
const closeups = async (name) => {
  await page.evaluate(() => window.__ph3d.rig.zoomBy(2.2)); await wait(900);
  const cs = await matCentres();
  for (let i = 0; i < cs.length; i++) {
    await panTo(cs[i][0], cs[i][1]); await shot(`${name}-mat${i}`);
    if (process.env.OFF) {
      await page.evaluate(() => window.__ph3d.stage.scene.traverse((o) => { if (o.name === 'door-mats') o.visible = false; })); await wait(300);
      await shot(`${name}-mat${i}-off`);
      await page.evaluate(() => window.__ph3d.stage.scene.traverse((o) => { if (o.name === 'door-mats') o.visible = true; }));
    }
  }
  await page.evaluate(() => window.__ph3d.rig.zoomBy(1 / 2.2)); await wait(600);
};
for (const scene of SCENES) {
  try {
    if (scene === 'square') {
      await page.evaluate(() => window.__ph3d.places.square()?.enter('tavern')); await wait(7000); await dismiss();
      await shot('sq-tavern'); console.log('square mats', JSON.stringify(await matsAt()));
    } else if (scene === 'gate') {
      await page.evaluate(() => window.__ph3d.places.square()?.enter('castle')); await wait(6000); await dismiss();
      await shot('sq-castle-gate');
      await closeups('sq');
    } else if (scene === 'hall') {
      await page.evaluate(() => window.__ph3d.places.enterCastle?.()); await wait(7000); await dismiss();
      await shot('hall'); console.log('hall mats', JSON.stringify(await matsAt()));
      await closeups('hall');
    } else if (scene === 'park') {
      await page.evaluate(() => window.__ph3d.places.enterPark?.()); await wait(7000); await dismiss();
      console.log('park in', await page.evaluate(() => window.__ph3d.view.room.kind));
      await shot('park'); console.log('park mats', JSON.stringify(await matsAt()));
      await closeups('park');
      const cs = await matCentres();
      if (cs[0]) { await panTo(cs[0][0], cs[0][1] - 0.5); await shot('park-gate'); await page.evaluate(() => window.__ph3d.rig.zoomBy(0.7)); await wait(800); await panTo(cs[0][0], cs[0][1]); await shot('park-gate-far'); }
    } else if (scene === 'gen1') {
      // An older land (gen 1: the tavern front + the shaft house stand on it; new saves are gen 2 and have neither).
      const root = process.cwd().replace(/\\/g, '/');
      const r = await page.evaluate(async (root) => {
        const m = await import(`/@fs/${root}/shared/src/realm/state.ts`);
        for (const k of Object.keys(localStorage)) {
          const v = localStorage.getItem(k);
          if (!v || !v.includes('"realm":')) continue;
          const o = JSON.parse(v);
          const st = o.state ?? o;
          if (!st.realm) continue;
          st.realm = m.newRealm(st.realm.seed, undefined, 1);
          localStorage.setItem(k, JSON.stringify(o));
          return k;
        }
        return null;
      }, root);
      console.log('gen1 key', r);
      await page.evaluate(() => { window.onbeforeunload = null; });
      await page.reload(); await wait(9000); await dismiss();
    } else if (scene === 'land') {
      await page.evaluate(() => window.__ph3d.places.openKind('shop', true)); await wait(5000); await dismiss();
      await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden')); await wait(6000); await dismiss();
      inLand = await page.evaluate(() => window.__ph3d.realm.active);
      await page.evaluate(() => window.__ph3d.realm.zoom?.(0.8)); await wait(800);
      await shot('land-front'); console.log('land', inLand, JSON.stringify(await matsAt()));
    } else if (scene === 'mine' || scene === 'crypt') {
      if (!inLand) continue;
      const plan = await page.evaluate(() => window.__shaft?.plan ?? null);
      if (!plan) { console.log('no shaft plan'); continue; }
      const d = scene === 'mine' ? plan.mineDoor : plan.cryptDoor;
      const f = scene === 'mine' ? plan.mineFace : plan.cryptFace;
      await walkTo({ x: d.x + F[f][0] * 3, y: d.y, z: d.z + F[f][1] * 3 });
      await page.evaluate(() => window.__ph3d.realm.zoom?.(0.7)); await wait(800);
      await shot(`land-${scene}`);
      console.log(scene, JSON.stringify(d), f);
      await page.evaluate(() => window.__ph3d.realm.zoom?.(1.6)); await wait(800);
      for (let i = 0; i < 3; i++) { await page.keyboard.down('c'); await wait(250); await page.keyboard.up('c'); }
      await wait(1000); await shot(`land-${scene}-c`);
      for (let i = 0; i < 6; i++) { await page.keyboard.down('z'); await wait(250); await page.keyboard.up('z'); }
      await wait(1000); await shot(`land-${scene}-z`);
      for (let i = 0; i < 3; i++) { await page.keyboard.down('c'); await wait(250); await page.keyboard.up('c'); }
    }
  } catch (e) { console.log('scene fail', scene, String(e).slice(0, 200)); }
}
console.log(log.join('\n') || 'no errors');
await b.close();
