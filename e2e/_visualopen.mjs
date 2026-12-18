// OPEN VISUALS 18 Dec (coder): seeded setups for the NOT SEEN visual checks. ONE browser, phone viewport.
// node e2e/_visualopen.mjs <tag> <scenes,comma> [port] [WxH]; env Q = extra URL words (e.g. '&hour=19').
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const TAG = process.argv[2] || 'a';
const SCENES = (process.argv[3] || 'realm').split(',');
const PORT = process.argv[4] || '5497';
const [W, H] = (process.argv[5] || '412x915').split('x').map(Number);
const OUT = 'docs/art-sheets/visual-open-18dec';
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
const ev = async (src) => { const r = await page.evaluate(src).catch((e) => 'ERR ' + String(e).slice(0, 300)); console.log('eval', typeof r === 'string' ? r : JSON.stringify(r)); return r; };
for (const scene of SCENES) {
  try {
    if (scene === 'realm') {
      await page.evaluate(() => window.__ph3d.realm.enter?.()); await wait(7000); await dismiss();
      if (process.env.RPRE) { await ev(process.env.RPRE); await wait(2500); }
      await shot('realm-a');
      if (process.env.REVAL) await ev(process.env.REVAL);
    } else if (scene === 'crypt3') {
      await page.evaluate(() => { void window.__ph3d.crypt.askEnter(); }); await wait(1200);
      await page.getByRole('button', { name: /^(Enter|Go)/ }).first().click().catch(() => console.log('no enter'));
      await wait(4000); await dismiss();
      for (let i = 0; i < 2; i++) {
        console.log('deeper', await page.evaluate(async () => { const a = window.__ph3d.api; a.state.run.status = 'exit_choice'; const u = await a.dungeonInput({ t: 'choose_exit', choice: 'deeper' }); return a.state.run.floor + ' ' + (u ? 'ok' : 'null'); }));
        await wait(5000); await dismiss();
      }
      console.log('boss', await page.evaluate(() => { const r = window.__ph3d.api.state.run; const b = r.enemies.find((e) => e.kind === 'bone_king'); if (!b) return 'no boss'; r.player.x = b.x; r.player.y = b.y + 36; r.player.maxHp = 999; r.player.hp = 999; return 'phases ' + r.bossPhases + ' hp ' + b.hp + '/' + b.maxHp; }));
      await wait(2500); await shot('crypt3-a');
      for (const [share, tag] of [[2 / 3, 'p2'], [1 / 3, 'p3']]) {
        console.log(tag, await page.evaluate(async (share) => {
          const a = window.__ph3d.api; const r = a.state.run; const bb = r.enemies.find((e) => e.kind === 'bone_king');
          if (!bb) return 'gone';
          bb.hp = Math.floor(bb.maxHp * share) + 2; r.player.hp = r.player.maxHp;
          r.player.x = bb.x; r.player.y = bb.y + 36;
          return 'set ' + bb.hp;
        }, share));
        await page.keyboard.down('f'); await wait(120); await page.keyboard.up('f');
        for (let i = 0; i < 6; i++) {
          await wait(i < 3 ? 350 : 1200); await shot(`crypt3-${tag}-${i}`);
          if (i === 5) {
            const kp = await page.evaluate(() => { const c = window.__ph3d.crypt; const r = window.__ph3d.api.state.run; const bb = r.enemies.find((e) => e.kind === 'bone_king'); if (!bb || !c.camera) return null; let v = null; c.scene.traverse((o) => { if (!v && o.position) v = o.position.clone(); }); v.set(bb.x / 32, 0.5, bb.y / 32).project(c.camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; });
            console.log('king screen', JSON.stringify(kp));
            if (kp) await page.screenshot({ path: `${OUT}/${TAG}-crypt3-${tag}-zoom.png`, clip: { x: Math.max(0, kp.x - 110), y: Math.max(0, kp.y - 140), width: 220, height: 220 } });
          }
          if (i === 5) console.log(tag + ' debris', await page.evaluate(() => { let g = null; (window.__ph3d.crypt.scene ?? window.__ph3d.stage.scene).traverse((o) => { if (o.name === 'crypt-boss-fx') g = o; }); if (!g) return 'no fx'; const r = window.__ph3d.api.state.run; const bb = r.enemies.find((e) => e.kind === 'bone_king'); const out = g.children.filter((c) => !c.isInstancedMesh).map((c) => { const box = new (c.position.constructor)(); const b3 = { min: [9e9, 9e9, 9e9], max: [-9e9, -9e9, -9e9] }; c.updateWorldMatrix(true, true); c.traverse((m) => { if (m.isMesh) { m.geometry.computeBoundingBox(); const bb2 = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld); for (let k = 0; k < 3; k++) { const ax = 'xyz'[k]; b3.min[k] = Math.min(b3.min[k], bb2.min[ax]); b3.max[k] = Math.max(b3.max[k], bb2.max[ax]); } } }); void box; return { p: c.position.toArray().map((v) => +v.toFixed(2)), ymin: +b3.min[1].toFixed(2), ymax: +b3.max[1].toFixed(2), vis: c.visible }; }); return JSON.stringify({ king: bb ? [bb.x / 32, bb.y / 32] : null, out }); }));
          if (i === 2) console.log(tag + ' state', await page.evaluate(() => { const r = window.__ph3d.api.state.run; const bb = r.enemies.find((e) => e.kind === 'bone_king'); return bb ? JSON.stringify({ hp: bb.hp, boss: bb.boss }) : 'gone'; }));
        }
      }
    } else if (scene === 'eyes') {
      await page.evaluate(() => { void window.__ph3d.crypt.askEnter(); }); await wait(1200);
      await page.getByRole('button', { name: /^(Enter|Go)/ }).first().click().catch(() => console.log('no enter'));
      await wait(4500); await dismiss();
      const tries = await page.evaluate(() => {
        const r = window.__ph3d.api.state.run; const m = r.map; const B = 32; const out = [];
        const fl = (c, rr) => c >= 0 && rr >= 0 && c < m.cols && rr < m.rows && m.blocks[rr * m.cols + c] === 'floor';
        const p = r.enemies.find((q) => q.hp > 0 && !q.mimic && q.kind === 'skeleton') ?? r.player;
        for (let rr = 0; rr < m.rows; rr++) for (let c = 0; c < m.cols; c++) {
          if (!fl(c, rr)) continue;
          const x = (c + 0.5) * B, y = (rr + 0.5) * B; const d = Math.hypot(x - p.x, y - p.y);
          if (d > 236 && d < 410) out.push({ x, y, d });
        }
        out.sort((a, b) => ((a.x * 7 + a.y * 13) % 97) - ((b.x * 7 + b.y * 13) % 97));
        return out;
      });
      console.log('eye spots', tries.length);
      const eid = await page.evaluate(() => { const r = window.__ph3d.api.state.run; r.player.maxHp = 999; r.player.hp = 999; const e = r.enemies.find((q) => q.hp > 0 && !q.mimic && q.kind === (window.__EYEKIND || 'skeleton')) ?? r.enemies.find((q) => q.hp > 0 && !q.mimic && q.kind !== 'bone_king'); return e ? e.id : null; });
      let shotN = 0;
      for (const t of tries.slice(0, 80)) {
        await page.evaluate(([t, id]) => { const r = window.__ph3d.api.state.run; if (window.__EYEMOVE) { const e = r.enemies.find((q) => q.id === id); e.x = t.x; e.y = t.y; e.awake = true; } else { r.player.x = t.x; r.player.y = t.y; } }, [t, eid]);
        if (!process.env.EYEMOVE) await wait(900);
        await wait(500);
        const n = await page.evaluate(() => { let c = 0; window.__ph3d.crypt.scene.traverse((o) => { if (o.isInstancedMesh && o.material && o.material.color && o.material.color.getHexString() === 'feae34') c = o.count; }); return c; });
        if (!n) continue;
        const px = await page.evaluate(() => { const c = window.__ph3d.crypt; let im = null; c.scene.traverse((o) => { if (o.isInstancedMesh && o.material?.color?.getHexString() === 'feae34') im = o; }); const M = new (im.matrixWorld.constructor)(); const out = []; for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, M); const v = new (c.camera.position.constructor)().setFromMatrixPosition(M).applyMatrix4(im.matrixWorld); v.project(c.camera); out.push({ x: Math.round((v.x + 1) / 2 * innerWidth), y: Math.round((1 - v.y) / 2 * innerHeight) }); } return out; });
        console.log('eye px', JSON.stringify(px));
        console.log('near', await page.evaluate(() => { const c = window.__ph3d.crypt; const r = window.__ph3d.api.state.run; const vis = []; c.scene.traverse((o) => { if (o.isInstancedMesh) return; if (o.userData && o.userData.enemyId !== undefined) vis.push([o.userData.enemyId, o.visible]); }); return JSON.stringify({ p: [r.player.x / 32, r.player.y / 32], en: r.enemies.filter((e) => e.hp > 0).map((e) => [e.id, e.kind, +(e.x / 32).toFixed(1), +(e.y / 32).toFixed(1), Math.round(Math.hypot(e.x - r.player.x, e.y - r.player.y)), e.awake]) }); }));
        if (px.some((p) => p.x > 30 && p.x < W - 30 && p.y > 60 && p.y < H - 40)) {
          await shot(`eyes-${shotN}`);
          await page.screenshot({ path: `${OUT}/${TAG}-eyes-${shotN}-zoom.png`, clip: { x: Math.max(0, px[0].x - 60), y: Math.max(0, px[0].y - 60), width: 120, height: 120 } });
          shotN++; if (shotN >= 2) break;
        }
      }
    } else if (scene === 'eval') {
      await ev(process.env.EVAL);
    } else if (scene === 'shot') {
      await shot(process.env.SHOT || 'x');
    } else if (scene.startsWith('wait')) {
      await wait(Number(scene.slice(4)) || 1000);
    }
  } catch (e) { console.log('scene fail', scene, String(e).slice(0, 300)); }
}
console.log('errors', log);
await b.close();
