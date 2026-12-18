// BIG-TAV-0 ONE TAVERN STYLE (artist audit, 18 Dec): one tile per furniture type that can stand in the tavern, from the dev model
// gallery (the game's own models, camera and light), plus the material numbers of every piece (colour, area, roughness, metal, glow)
// read from the real model builders, plus one tile per floor and wall style from the real style textures.
// Usage: node e2e/tools/tavstyle-tiles.mjs <outdir> [port] [id,id,...]   (needs `npx vite --port <port>` in client/)
// Writes <outdir>/tiles/<id>.png, <outdir>/styles/<kind>-<id>.png, <outdir>/stats.json. Look tool, not a spec.
import { chromium } from 'playwright';
import fs from 'node:fs';
const out = process.argv[2];
const port = process.argv[3] ?? '5471';
const only = process.argv[4] ? process.argv[4].split(',') : null;
const TILE = Number(process.env.TILE ?? 240);
const root = new URL('../../shared/data/', import.meta.url);
const types = JSON.parse(fs.readFileSync(new URL('furniture.json', root)));
for (const f of fs.readdirSync(new URL('furniture/', root))) types.push(...JSON.parse(fs.readFileSync(new URL(`furniture/${f}`, root))));
const tavern = types.filter((t) => (t.placeIn === 'both' || t.placeIn === 'shop') && (!only || only.includes(t.id)));
fs.mkdirSync(`${out}/tiles`, { recursive: true });
fs.mkdirSync(`${out}/styles`, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: TILE, height: TILE }, deviceScaleFactor: 1 });
await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.hud,#labels{display:none!important}'; document.head.appendChild(st); }));
const errors = [];

// ---- material numbers, from the real builders (dev server modules) ----
const sp = await ctx.newPage();
sp.on('pageerror', (e) => errors.push(String(e)));
await sp.goto(`http://localhost:${port}/three-models.html?only=chair`);
await sp.waitForFunction(() => document.getElementById('count')?.textContent?.includes('triangles'), null, { timeout: 30000 });
const stats = await sp.evaluate(async (list) => {
  const M = await import('/src/three/models.ts');
  const res = {};
  for (const t of list) {
    let g;
    try { g = M.furnitureModel(t.id, t.w, t.d); } catch (e) { res[t.id] = { error: String(e) }; continue; }
    g.updateMatrixWorld(true);
    const mats = new Map();
    let tris = 0;
    const V = g.position.constructor; const a = new V(), b = new V(), c = new V(); const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    g.traverse((o) => {
      if (!o.isMesh) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      const pos = o.geometry.attributes.position; const idx = o.geometry.index; const n = idx ? idx.count : pos.count;
      const glow = m.emissive && m.emissiveIntensity > 0.01 && m.emissive.getHex() !== 0 ? Number(m.emissiveIntensity.toFixed(2)) : 0;
      const tail = [(m.roughness ?? 1).toFixed(2), (m.metalness ?? 0).toFixed(2), glow, m.transparent ? (m.opacity ?? 1).toFixed(2) : 1, m.map ? 'map' : '', m.vertexColors ? 'vc' : '', m.type].join('|');
      // A vertex-coloured (baked) mesh: each triangle's own colour = its mean vertex colour times the material colour (linear), as sRGB hex.
      const vcol = m.vertexColors ? o.geometry.attributes.color : null;
      const srgb = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
      const hx = (r, g2, b2) => [r, g2, b2].map((v) => srgb(Math.min(1, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
      const base = m.color ? m.color.getHexString() : 'none';
      for (let i = 0; i < n; i += 3) {
        const ia = idx ? idx.getX(i) : i, ib = idx ? idx.getX(i + 1) : i + 1, ic = idx ? idx.getX(i + 2) : i + 2;
        a.fromBufferAttribute(pos, ia).applyMatrix4(o.matrixWorld);
        b.fromBufferAttribute(pos, ib).applyMatrix4(o.matrixWorld);
        c.fromBufferAttribute(pos, ic).applyMatrix4(o.matrixWorld);
        for (const p of [a, b, c]) { lo[0] = Math.min(lo[0], p.x); lo[1] = Math.min(lo[1], p.y); lo[2] = Math.min(lo[2], p.z); hi[0] = Math.max(hi[0], p.x); hi[1] = Math.max(hi[1], p.y); hi[2] = Math.max(hi[2], p.z); }
        const area = b.sub(a).cross(c.sub(a)).length() / 2;
        const col = vcol && m.color ? hx(((vcol.getX(ia) + vcol.getX(ib) + vcol.getX(ic)) / 3) * m.color.r, ((vcol.getY(ia) + vcol.getY(ib) + vcol.getY(ic)) / 3) * m.color.g, ((vcol.getZ(ia) + vcol.getZ(ib) + vcol.getZ(ic)) / 3) * m.color.b) : base;
        const key = col + '|' + tail;
        mats.set(key, (mats.get(key) ?? 0) + area);
      }
      tris += n / 3;
    });
    res[t.id] = { tris, size: [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]].map((v) => Number(v.toFixed(2))), mats: [...mats].map(([k, area]) => ({ k, area: Number(area.toFixed(4)) })).sort((p, q) => q.area - p.area) };
  }
  return res;
}, tavern.map((t) => ({ id: t.id, w: t.w, d: t.d })));
const meta = Object.fromEntries(tavern.map((t) => [t.id, { name: t.name, theme: t.theme, category: t.category, placeIn: t.placeIn, wall: !!t.wall, onSurface: !!t.onSurface, rank: t.rank, inCatalog: t.inCatalog !== false, w: t.w, d: t.d, file: undefined }]));
fs.writeFileSync(`${out}/stats.json`, JSON.stringify({ meta, stats }, null, 1));
console.log('stats', Object.keys(stats).length, 'errors', Object.values(stats).filter((s) => s.error).length);

// ---- floor and wall style tiles (the real style textures) ----
const styles = await sp.evaluate(async () => {
  const S = await import('/src/three/room/styleLooks.ts');
  const r = [];
  for (const kind of ['floor', 'wall']) for (const id of S.lookIds(kind)) r.push({ kind, id, url: S.lookPreviewUrl(kind, id), look: S.lookFor(kind, id) });
  for (const room of ['shop', 'hotel', 'cellar']) for (const kind of ['floor', 'wall']) r.push({ kind, id: `bare@${room}`, url: null, look: S.lookFor(kind, 'bare', room) });
  return r;
});
for (const s of styles) if (s.url?.startsWith('data:image/png;base64,')) fs.writeFileSync(`${out}/styles/${s.kind}-${s.id}.png`, Buffer.from(s.url.slice(22), 'base64'));
fs.writeFileSync(`${out}/styles.json`, JSON.stringify(styles.map(({ kind, id, look }) => ({ kind, id, look })), null, 1));
console.log('styles', styles.length);
await sp.close();

// ---- tiles ----
if (process.env.NOTILES !== '1') {
  const ids = tavern.map((t) => t.id);
  const N = Number(process.env.PAGES ?? 3);
  let next = 0;
  await Promise.all(Array.from({ length: N }, async () => {
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    while (next < ids.length) {
      const id = ids[next++];
      for (let tries = 0; tries < 4; tries++) {
        try {
          await page.goto(`http://localhost:${port}/three-models.html?only=${id}&fit=1&night=${process.env.NIGHT ?? 0}`);
          await page.waitForFunction(() => document.getElementById('count')?.textContent?.includes('triangles'), null, { timeout: 15000 });
          await page.waitForTimeout(500);
          await page.screenshot({ path: `${out}/tiles/${id}.png`, timeout: 15000 });
          break;
        } catch (e) { if (tries === 3) console.log('FAILED', id, String(e).slice(0, 80)); await page.waitForTimeout(800); }
      }
    }
  }));
  console.log('tiles', ids.length);
}
console.log('errors', errors.length, errors.slice(0, 3).join(' | '));
await browser.close();
