// DOORS D1 + D4 look check (coder 18 Dec, throwaway): node e2e/_doors18_shot.mjs <port> <WxH> [scenes]
// Shots into docs/art-sheets/doors-18dec/. Scenes: tavern, turn (tavern turned to its back wall), hotel, farm, cellar, square.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const PORT = process.argv[2] || '5617';
const [W, H] = (process.argv[3] || '412x915').split('x').map(Number);
const SCENES = (process.argv[4] || 'tavern,turn,hotel,farm,cellar,square').split(',');
const OUT = 'docs/art-sheets/doors-18dec';
mkdirSync(OUT, { recursive: true });
const BASE = `http://localhost:${PORT}/three.html?e2e&stage=0${process.env.Q || ''}`;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const log = [];
page.on('pageerror', (e) => log.push('pageerror ' + String(e).slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') log.push('console ' + m.text().slice(0, 300)); });
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const tag = `${W}`;
const innerW = W; const innerH = H;
const shot = (n) => page.screenshot({ path: `${OUT}/${tag}-${n}.png`, scale: 'css' });
const wait = (ms) => page.waitForTimeout(ms);
const dismiss = async () => {
  for (const t of ['Continue', 'Thanks', 'Got it', 'OK', 'Keep mine', 'Not now']) {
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
const mats = () => page.evaluate(() => { let n = 0; window.__ph3d.stage.scene.traverse((o) => { if (o.name === 'door-mats' && o.visible) n++; }); return n; });
for (const scene of SCENES) {
  try {
    if (scene === 'hide') {
      await page.evaluate(() => window.__ph3d.stage.scene.traverse((o) => { if (o.name === 'door-mats') o.material.visible = false; }));
      await wait(500); await shot('tavern-nomats');
      await page.evaluate(() => window.__ph3d.stage.scene.traverse((o) => { if (o.name === 'door-mats') o.material.visible = true; }));
    } else if (scene === 'where') {
      console.log(await page.evaluate(() => { const ph = window.__ph3d; const out = []; ph.stage.scene.traverse((o) => { if (o.userData.doorId) { const v = o.getWorldPosition(o.position.clone()); const w = v.clone(); v.project(ph.rig.camera); out.push(o.userData.doorId + ' ' + w.toArray().map((n) => n.toFixed(1)) + ' scr ' + Math.round((v.x + 1) * innerWidth / 2) + ',' + Math.round((1 - v.y) * innerHeight / 2) + ' vis ' + o.visible); } }); return out.join(' | '); }));
    } else if (scene.startsWith('at:')) {
      // at:x:z:name = free-look pan to a world point, then a shot.
      const [, wx, wz, name] = scene.split(':');
      for (let k = 0; k < 60; k++) {
        const at = await page.evaluate(([x, z]) => { const ph = window.__ph3d; const v = new ph.rig.camera.position.constructor(x, 0, z); v.project(ph.rig.camera); return { x: (v.x + 1) * innerWidth / 2, y: (1 - v.y) * innerHeight / 2 }; }, [Number(wx), Number(wz)]);
        const dx = at.x - innerW / 2; const dy = at.y - innerH / 2;
        if (Math.abs(dx) < 20 && Math.abs(dy) < 20) break;
        await page.evaluate(([x, y]) => window.__ph3d.rig.pan(x, y, true), [-Math.sign(dx) * Math.min(40, Math.abs(dx)), -Math.sign(dy) * Math.min(40, Math.abs(dy))]);
        await wait(60);
      }
      await wait(400); await shot(name);
    } else if (scene === 'garden') {
      // Free look over to the garden door (back wall, far right): pan until it is mid screen, shoot before the camera eases back.
      for (let k = 0; k < 40; k++) {
        const at = await page.evaluate(() => { const ph = window.__ph3d; let d = null; ph.stage.scene.traverse((o) => { if (o.userData.doorId === 'tavern_to_garden') d = o; }); const v = d.getWorldPosition(d.position.clone()); v.y = 1; v.project(ph.rig.camera); return { x: (v.x + 1) * innerWidth / 2, y: (1 - v.y) * innerHeight / 2 }; });
        const dx = at.x - innerW / 2; const dy = at.y - innerH / 2;
        if (Math.abs(dx) < 20 && Math.abs(dy) < 20) break;
        await page.evaluate(([x, y]) => window.__ph3d.rig.pan(x, y, true), [-Math.sign(dx) * Math.min(40, Math.abs(dx)), -Math.sign(dy) * Math.min(40, Math.abs(dy))]);
        await wait(60);
      }
      await wait(400); await shot('garden-arch');
    } else if (scene === 'tavern') {
      await shot('tavern'); console.log('tavern mats', await mats());
    } else if (scene === 'turn') {
      // Turn the view half round with the keyboard (Z / C turn the camera on a PC), to face the back and west walls.
      for (let i = 0; i < 6; i++) { await page.keyboard.down('z'); await wait(250); await page.keyboard.up('z'); }
      await wait(1200); await shot('tavern-turn');
      for (let i = 0; i < 12; i++) { await page.keyboard.down('c'); await wait(250); await page.keyboard.up('c'); }
      await wait(1200); await shot('tavern-turn2');
    } else if (['hotel', 'farm', 'cellar'].includes(scene)) {
      await page.evaluate((k) => window.__ph3d.places.openKind(k, true), scene); await wait(5000); await dismiss();
      await shot(scene); console.log(scene, 'mats', await mats());
    } else if (scene === 'square') {
      await page.evaluate(() => window.__ph3d.places.square()?.enter('tavern')); await wait(7000); await dismiss();
      await shot('square-tavern'); console.log('square mats', await mats());
    }
  } catch (e) { console.log('scene fail', scene, String(e).slice(0, 200)); }
}
console.log(log.join('\n') || 'no errors');
await b.close();
