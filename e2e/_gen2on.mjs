// REALM GEN 2 ON (coder, 3 Dec): headless, ?world=one&stats. A NEW game walks through the garden door onto its gen 2 island; an OLD save
// (a gen 1 realm already in the state) enters its gen 1 land unchanged. For each: console errors, the realm's generator, trees and pieces
// drawn, and the worst draw calls / triangles while the camera turns round (budget 120 calls / 90k tris). One shot per run.
// Usage: node e2e/_gen2on.mjs <port> <outdir> <gen1realm.json> [W] [H]   (dev server: npx vite --port <port> in client/)
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5487';
const outDir = process.argv[3] ?? '.';
const g1 = JSON.parse(readFileSync(process.argv[4], 'utf8'));
const W = Number(process.argv[5] ?? 412);
const H = Number(process.argv[6] ?? 915);
const url = `http://localhost:${port}/three.html?notitle&e2e&world=one&stats`;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = 0;
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${extra ? `: ${extra}` : ''}`);
  if (!ok) failed++;
};

async function run(label, oldSave) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  await page.goto(url);
  await page.waitForTimeout(3000);
  const click = async (sel) => {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(800);
  };
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await click('button:has-text("Next: your room")');
  await click('button:has-text("Open my tavern")');
  await page.waitForTimeout(3000);
  await click('button:has-text("Thanks")');
  if (oldSave) {
    // An OLD save: its realm was made by gen 1 (saved before the switch); the API saves it and the page is reloaded from that save.
    await page.evaluate((realm) => {
      const a = window.__ph3d.api;
      a.commit({ ...a.state, realm });
    }, g1);
    await page.waitForTimeout(500);
    await page.reload();
    await page.waitForTimeout(4000);
    await click('button:has-text("Thanks")');
    await click('button:has-text("Continue")');
  }
  await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
  await page.waitForTimeout(6000);
  const info = await page.evaluate(() => {
    const r = window.__ph3d.realm;
    return { active: r.active, gen: r.e2e?.grid?.gen, size: r.e2e?.grid?.size, trees: r.e2e?.trees?.().trees, pieces: r.e2e?.pieces?.() };
  });
  check(`${label}: realm active`, info.active === true, JSON.stringify(info));
  check(`${label}: generator`, info.gen === (oldSave ? 1 : 2), `gen ${info.gen}`);
  let worst = { calls: 0, triangles: 0 };
  for (let k = 0; k < 8; k++) {
    await page.keyboard.down('z');
    await page.waitForTimeout(350);
    await page.keyboard.up('z');
    await page.waitForTimeout(500);
    const s = await page.evaluate(() => window.__ph3d.realm.stats());
    if (s.calls > worst.calls) worst.calls = s.calls;
    if (s.triangles > worst.triangles) worst.triangles = s.triangles;
  }
  const top = await page.evaluate(() => {
    const groups = new Map();
    window.__ph3d.realm.scene.traverseVisible((o) => {
      if (!o.isMesh) return;
      const g = o.geometry;
      const tris = ((g.index ? g.index.count : (g.attributes.position?.count ?? 0)) / 3) * (o.isInstancedMesh ? o.count : 1);
      let key = g.type;
      for (let p = o; p; p = p.parent) if (p.name) { key = `${p.name} (${g.type})`; break; }
      const e = groups.get(key) ?? { key, tris: 0, meshes: 0, cast: 0 };
      e.tris += tris;
      e.meshes++;
      if (o.castShadow) e.cast++;
      groups.set(key, e);
    });
    return [...groups.values()].sort((a, b) => b.tris - a.tris).slice(0, 8).map((e) => `${e.key}: ${Math.round(e.tris)} tris, ${e.meshes} meshes, ${e.cast} cast`);
  });
  console.log(`     ${label} scene: ${top.join(' | ')}`);
  check(`${label}: draw calls <= 120`, worst.calls <= 120, `${worst.calls}`);
  check(`${label}: triangles <= 90k`, worst.triangles <= 90_000, `${worst.triangles}`);
  await page.screenshot({ path: `${outDir}/${label}-${W}x${H}.png` });
  check(`${label}: 0 console errors`, errors.length === 0, errors.slice(0, 5).join(' | '));
  await ctx.close();
}

for (let i = 0; i < Number(process.env.NEW_RUNS ?? 1); i++) await run(i ? `new${i}` : 'new', false);
await run('old', true);
await browser.close();
console.log(failed ? `${failed} FAILED` : 'ALL OK');
process.exit(failed ? 1 : 0);
