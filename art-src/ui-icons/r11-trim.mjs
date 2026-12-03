// R11: fit a PixelLab icon that came out 33-35 px tall/wide into 32 px WITHOUT scaling: drop the rows (or columns) that repeat their neighbour
// most closely (a leg, a post, a plank face), never the 3 outer rows/columns, until it fits. Input = the slicer's 48 px draft (SLICE=48).
// node art-src/ui-icons/r11-trim.mjs <in48.png> <out32.png> [max=32]
import fs from 'fs';
import { PNG } from 'pngjs';

const [inF, outF, maxS = '32'] = process.argv.slice(2);
const MAX = +maxS;
const s = PNG.sync.read(fs.readFileSync(inF));
let W = s.width, H = s.height;
let px = []; // rows of [r,g,b,a]
for (let y = 0; y < H; y++) { const row = []; for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; row.push([...s.data.slice(i, i + 4)]); } px.push(row); }
// crop to the visible box
const vis = (p) => p[3] > 127;
const rowsVis = px.map((r) => r.some(vis));
px = px.slice(rowsVis.indexOf(true), rowsVis.lastIndexOf(true) + 1);
const colVis = px[0].map((_, x) => px.some((r) => vis(r[x])));
px = px.map((r) => r.slice(colVis.indexOf(true), colVis.lastIndexOf(true) + 1));
const diff = (a, b) => a.reduce((d, p, i) => d + (vis(p) !== vis(b[i]) ? 4 : vis(p) ? Math.abs(p[0] - b[i][0]) + Math.abs(p[1] - b[i][1]) + Math.abs(p[2] - b[i][2]) > 30 ? 1 : 0 : 0), 0);
const dropRow = () => { let best = -1, bd = Infinity; for (let y = 3; y < px.length - 3; y++) { const d = diff(px[y], px[y - 1]); if (d < bd) { bd = d; best = y; } } px.splice(best, 1); return bd; };
const transpose = () => { px = px[0].map((_, x) => px.map((r) => r[x])); };
while (px.length > MAX) console.log('drop row, cost', dropRow());
transpose();
while (px.length > MAX) console.log('drop col, cost', dropRow());
transpose();
const h = px.length, w = px[0].length;
const o = new PNG({ width: 32, height: 32 });
const dx = Math.floor((32 - w) / 2), dy = Math.floor((32 - h) / 2);
px.forEach((r, y) => r.forEach((p, x) => { if (vis(p)) o.data.set([p[0], p[1], p[2], 255], ((y + dy) * 32 + x + dx) * 4); }));
fs.writeFileSync(outF, PNG.sync.write(o));
console.log(outF, `${w}x${h}`);
