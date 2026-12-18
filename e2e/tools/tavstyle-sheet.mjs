// BIG-TAV-0 ONE TAVERN STYLE (artist audit, 18 Dec): the numbers and the contact sheets.
//   node e2e/tools/tavstyle-sheet.mjs metrics <auditdir>              -> <auditdir>/metrics.json + a table on stdout
//   node e2e/tools/tavstyle-sheet.mjs sheets <auditdir> <outdir> [verdicts.json]
// metrics: per piece, the share of its surface in each material family, read from stats.json (tavstyle-tiles.mjs).
// sheets: labelled contact sheets of the tiles; with a verdicts file each tile gets a coloured frame and its mark
// (green ON-STYLE, gold RECOLOUR, red REMODEL) and the sheets are ordered worst first. Look tool, not a spec.
import sharp from 'sharp';
import fs from 'node:fs';
const [, , mode, dir, outDir, verdictFile] = process.argv;
const PAL = { 'be4a2f': 'rust', 'd77643': 'clay', 'ead4aa': 'cream', 'e4a672': 'sand', 'b86f50': 'oak', '733e39': 'walnut', '3e2731': 'outline', 'a22633': 'crimson', 'e43b44': 'red', 'f77622': 'orange', 'feae34': 'gold', 'fee761': 'butter', '63c74d': 'lime', '3e8948': 'green', '265c42': 'forest', '193c3e': 'pine', '124e89': 'navy', '0099db': 'sky', '2ce8f5': 'cyan', 'ffffff': 'white', 'c0cbdc': 'silver', '8b9bb4': 'steel', '5a6988': 'slate', '3a4466': 'dusk', '262b44': 'night', '181425': 'ink', 'ff0044': 'magenta', '68386c': 'plum', 'b55088': 'orchid', 'f6757a': 'rose', 'e8b796': 'skin', 'c28569': 'tan' };
// The tavern families of docs/ART-TAVERN-STYLE.md section 2.
export const FAMILY = {
  wood: ['walnut', 'oak', 'tan', 'sand'], plaster: ['cream'], brick: ['rust', 'clay'], iron: ['dusk', 'slate', 'steel', 'silver', 'night'],
  brass: ['gold', 'orange', 'butter'], cloth: ['crimson', 'forest', 'pine', 'navy', 'plum'], black: ['outline', 'ink'],
  loud: ['magenta', 'orchid', 'rose', 'cyan', 'sky', 'lime', 'red', 'white', 'green', 'skin'],
};
// A baked (vertex-coloured) or blended colour: the nearest palette colour when it is close (RGB distance under 48), else the hex itself.
const rgb = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
function nameOfHex(hx) {
  if (PAL[hx]) return PAL[hx];
  if (!/^[0-9a-f]{6}$/.test(hx)) return '#' + hx;
  const c = rgb(hx); let best = null, bd = 1e9;
  for (const k of Object.keys(PAL)) { const p = rgb(k); const d = Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2]); if (d < bd) { bd = d; best = PAL[k]; } }
  return bd < 48 ? best : '#' + hx;
}
const familyOf = (name) => Object.keys(FAMILY).find((f) => FAMILY[f].includes(name)) ?? 'offpalette';

function metricsOf(s) {
  const total = s.mats.reduce((a, m) => a + m.area, 0) || 1;
  const fam = {}; const col = {}; let gloss = 0, metal = 0, glow = 0, glass = 0;
  for (const m of s.mats) {
    const [hx, rough, met, gl, op] = m.k.split('|');
    const name = nameOfHex(hx); const share = m.area / total;
    col[name] = (col[name] ?? 0) + share;
    fam[familyOf(name)] = (fam[familyOf(name)] ?? 0) + share;
    if (Number(op) < 1) glass += share;
    else if (Number(gl) > 0) glow += share;
    else if (Number(met) >= 0.3) metal += share;
    else if (Number(rough) < 0.6) gloss += share;
  }
  const r = (v) => Math.round(v * 100);
  const cols = Object.entries(col).sort((a, b) => b[1] - a[1]);
  return { fam: Object.fromEntries(Object.entries(fam).map(([k, v]) => [k, r(v)])), top: cols.slice(0, 5).map(([n, v]) => `${n} ${r(v)}`), col: Object.fromEntries(cols.filter(([, v]) => v >= 0.005).map(([n, v]) => [n, Number((v * 100).toFixed(1))])), colours: cols.filter(([, v]) => v >= 0.03).length, gloss: r(gloss), metal: r(metal), glow: r(glow), glass: r(glass), tris: s.tris, size: s.size };
}

if (mode === 'metrics') {
  const { meta, stats } = JSON.parse(fs.readFileSync(`${dir}/stats.json`));
  const out = {};
  for (const id of Object.keys(stats)) if (!stats[id].error) out[id] = { ...meta[id], ...metricsOf(stats[id]) };
  fs.writeFileSync(`${dir}/metrics.json`, JSON.stringify(out, null, 1));
  const rows = Object.entries(out).map(([id, m]) => ({ id, ...m, loud: (m.fam.loud ?? 0) + (m.fam.offpalette ?? 0), cool: m.fam.iron ?? 0, black: m.fam.black ?? 0 }));
  rows.sort((a, b) => b.loud + b.gloss - (a.loud + a.gloss));
  for (const r of rows) console.log(`${r.id.padEnd(26)} ${String(r.theme).padEnd(9)} loud ${String(r.loud).padStart(3)} gloss ${String(r.gloss).padStart(3)} metal ${String(r.metal).padStart(3)} glow ${String(r.glow).padStart(3)} cool ${String(r.cool).padStart(3)} black ${String(r.black).padStart(3)} n${r.colours} | ${r.top.join(', ')}`);
}

if (mode === 'sheets') {
  const metrics = JSON.parse(fs.readFileSync(`${dir}/metrics.json`));
  const verdicts = verdictFile ? JSON.parse(fs.readFileSync(verdictFile)) : null;
  fs.mkdirSync(outDir, { recursive: true });
  const T = Number(process.env.TILE ?? 240), L = 40, pad = 6, cols = Number(process.env.COLS ?? 8), per = cols * Number(process.env.ROWS ?? 5);
  const MARK = { remodel: ['#e43b44', 'REMODEL'], recolour: ['#feae34', 'RECOLOUR'], on: ['#63c74d', 'ON-STYLE'] };
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  let groups;
  if (verdicts) {
    const order = ['remodel', 'recolour', 'on'];
    groups = order.map((v) => [v, Object.keys(metrics).filter((id) => (verdicts[id]?.v ?? 'on') === v).sort((a, b) => (verdicts[b]?.score ?? 0) - (verdicts[a]?.score ?? 0))]);
  } else {
    const by = {};
    for (const [id, m] of Object.entries(metrics)) (by[m.theme] ??= []).push(id);
    groups = Object.entries(by);
  }
  for (const [g, ids] of groups) {
    for (let p = 0; p * per < ids.length; p++) {
      const page = ids.slice(p * per, (p + 1) * per);
      const rows = Math.ceil(page.length / cols);
      const Wd = cols * (T + pad) + pad, Hd = rows * (T + L + pad) + pad + 34;
      const comps = [{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${Wd}" height="34"><text x="8" y="24" font-family="Arial" font-size="20" font-weight="bold" fill="#ead4aa">${esc(verdicts ? `TAVERN STYLE AUDIT 18 DEC: ${MARK[g][1]} (${ids.length}), sheet ${p + 1}` : `tavern pieces: theme ${g}, sheet ${p + 1}`)}</text></svg>`), left: 0, top: 0 }];
      page.forEach((id, i) => {
        const x = pad + (i % cols) * (T + pad), y = 34 + pad + Math.floor(i / cols) * (T + L + pad);
        const m = metrics[id]; const v = verdicts?.[id];
        if (fs.existsSync(`${dir}/tiles/${id}.png`)) comps.push({ input: `${dir}/tiles/${id}.png`, left: x, top: y + L });
        const colr = verdicts ? MARK[v?.v ?? 'on'][0] : '#5a6988';
        const sub = v?.why ? v.why : `loud ${(m.fam.loud ?? 0) + (m.fam.offpalette ?? 0)} gloss ${m.gloss} cool ${m.fam.iron ?? 0}`;
        comps.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${T}" height="${T + L}"><rect x="1.5" y="1.5" width="${T - 3}" height="${T + L - 3}" fill="none" stroke="${colr}" stroke-width="3"/><rect x="0" y="0" width="${T}" height="${L}" fill="#181425" stroke="${colr}" stroke-width="3"/><text x="6" y="16" font-family="Arial" font-size="14" font-weight="bold" fill="#fff6e0">${esc(id)}</text><text x="6" y="33" font-family="Arial" font-size="11.5" fill="${colr}">${esc(sub).slice(0, 44)}</text></svg>`), left: x, top: y });
      });
      const name = `${outDir}/${verdicts ? `audit-${g}` : `raw-${g}`}-${p + 1}.png`;
      await sharp({ create: { width: Wd, height: Hd, channels: 3, background: '#262b44' } }).composite(comps).png({ compressionLevel: 9 }).toFile(name);
      console.log(name, Wd, Hd, page.length);
    }
  }
}
