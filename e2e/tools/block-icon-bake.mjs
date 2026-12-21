// BLOCK ICONS R13 bake: renders every block (client/three-blockicons.html, three/blocks/blockIconBake.ts) and saves PNGs + the sheet
// docs/art-sheets/block-icons-r1.png (old vs new, 32 px and 44 px as the game shows them, NIGHT / INK / wood backgrounds, one row per block).
// Usage: node e2e/tools/block-icon-bake.mjs [--live] [--soft=0.35] [port]   (needs `npx vite --port <port>` in client/; default 5393)
//   always: art-src/ui-icons/r13-blocks/<id>-{32,48,64,128}.png (smooth renders; 32 = the shipped game file) + <id>-32p.png (Endesga 32 snapped,
//           hard alpha, so the pixelated bag / hotbar shows clean flat faces and tools/check-palette.mjs passes)
//   B0: also <id>-96.png; --live --size=96 ships that (smooth, shown with image-rendering auto: ui/smoothIcons.ts)
//   --live: copies <id>-32.png (or with --snap <id>-32p.png) to client/src/assets/sprites/icons/<id>.png (same ids, 32 x 32: spriteAssets.test); the old files are kept
//           once in art-src/ui-icons/old/r13/ (the sheet's 'old' column)
import fs from 'fs';
import { execFileSync } from 'child_process';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';

const args = process.argv.slice(2);
const live = args.includes('--live');
const SIZE = (args.find((a) => a.startsWith('--size=')) ?? '--size=32').slice(7); // B0 (21 Dec): --size=96 ships the smooth 96 px icon (3 device px per css px)
const SHIP = args.includes("--snap") ? "32p" : SIZE; // the file shipped as the game icon: the smooth render (default, D2) or the palette-snapped one
const soft = (args.find((a) => a.startsWith('--soft=')) ?? '--soft=0.35').slice(7);
const ids = (args.find((a) => a.startsWith('--ids=')) ?? '').slice(6); // D16: --ids=a,b bakes (and with --live ships) only those blocks
const SHEET = (args.find((a) => a.startsWith('--sheet=')) ?? '--sheet=docs/art-sheets/block-icons-r1.png').slice(8);
const [port = '5393'] = args.filter((a) => !a.startsWith('--'));
const DIR = 'art-src/ui-icons/r13-blocks';
const OLD = 'art-src/ui-icons/old/r13';
const ICONS = 'client/src/assets/sprites/icons';
fs.mkdirSync(DIR, { recursive: true });
fs.mkdirSync(OLD, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://localhost:${port}/three-blockicons.html?soft=${soft}${ids ? `&ids=${ids}` : ''}`);
await page.waitForFunction(() => globalThis.__blockIcons, null, { timeout: 90000 });
const out = await page.evaluate(() => globalThis.__blockIcons);
await browser.close();
if (errors.length) console.log('page errors', errors.slice(0, 3).join(' | '));

// Endesga 32 from shared/palette.ts (the only hex list)
const PAL = [...fs.readFileSync('shared/src/palette.ts', 'utf8').matchAll(/#([0-9a-fA-F]{6})/g)].map((m) => [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)));
const nearest = (r, g, b) => {
  let best = PAL[0], bd = Infinity;
  for (const p of PAL) {
    const rm = (r + p[0]) / 2; // redmean distance: close to how the eye ranks colour steps
    const d = (2 + rm / 256) * (r - p[0]) ** 2 + 4 * (g - p[1]) ** 2 + (2 + (255 - rm) / 256) * (b - p[2]) ** 2;
    if (d < bd) { bd = d; best = p; }
  }
  return best;
};
function snap(file, to) {
  const p = PNG.sync.read(fs.readFileSync(file));
  for (let i = 0; i < p.data.length; i += 4) {
    if (p.data[i + 3] < 110) { p.data[i] = p.data[i + 1] = p.data[i + 2] = p.data[i + 3] = 0; continue; }
    const [r, g, b] = nearest(p.data[i], p.data[i + 1], p.data[i + 2]);
    p.data[i] = r; p.data[i + 1] = g; p.data[i + 2] = b; p.data[i + 3] = 255;
  }
  fs.writeFileSync(to, PNG.sync.write(p));
}

const save = (f, url) => fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
for (const id of out.ids) {
  for (const [s, url] of Object.entries(out.png[id])) save(`${DIR}/${id}-${s}.png`, url);
  snap(`${DIR}/${id}-32.png`, `${DIR}/${id}-32p.png`);
  if (fs.existsSync(`${ICONS}/${id}.png`) && !fs.existsSync(`${OLD}/${id}.png`)) fs.copyFileSync(`${ICONS}/${id}.png`, `${OLD}/${id}.png`);
  if (live) fs.copyFileSync(`${DIR}/${id}-${SHIP}.png`, `${ICONS}/${id}.png`);
}
console.log(`baked ${out.ids.length} blocks (soft ${out.soft})${live ? ', live -> sprites/icons' : ''}`);

// SHEET: a top strip (every new icon at 44 px on NIGHT, like a hotbar row), then one row per block: label, then per background
// (NIGHT, INK, wood) old 32 | new 32 | old 44 | new 44. 32 px = the file 1:1, 44 = the file shown pixelated (nearest) as the bag does.
const BGS = ['#262b44', '#181425', '#733e39'];
const T = 56;
const tmp = fs.mkdtempSync(`${DIR}/sheet-`);
const tile = (bg, src, s, f) => {
  if (!src || !fs.existsSync(src)) return execFileSync('magick', ['-size', `${T}x${T}`, `xc:${bg}`, f]);
  execFileSync('magick', ['-size', `${T}x${T}`, `xc:${bg}`, '(', src, '-filter', 'point', '-resize', `${s}x${s}`, ')', '-gravity', 'center', '-composite', f]);
};
const rows = [];
for (let k = 0; k < out.ids.length; k += 14) {
  for (const bg of ['#262b44', '#181425']) {
    const strip = `${tmp}/strip${k}${bg.slice(1)}.png`;
    const cells = out.ids.slice(k, k + 14).flatMap((id) => ['(', `${DIR}/${id}-${SHIP}.png`, '-filter', 'point', '-resize', '44x44', '-bordercolor', bg, '-border', '2', ')']);
    execFileSync('magick', ['-size', `${120 + 12 * T}x48`, `xc:${bg}`, '(', ...cells, '-background', bg, '+append', ')', '-gravity', 'west', '-geometry', '+120+0', '-composite', strip]);
    rows.push(strip);
  }
}
out.ids.forEach((id, r) => {
  const parts = [];
  const lab = `${tmp}/l${r}.png`;
  execFileSync('magick', ['-size', `120x${T}`, 'xc:#181425', '-fill', '#ead4aa', '-pointsize', '12', '-gravity', 'west', '-annotate', '+6-6', id, '-fill', '#8b9bb4', '-annotate', '+6+10', out.family[id] || '', lab]);
  parts.push(lab);
  for (const bg of BGS) {
    for (const [src, s] of [[`${OLD}/${id}.png`, 32], [`${DIR}/${id}-${SHIP}.png`, 32], [`${OLD}/${id}.png`, 44], [`${DIR}/${id}-${SHIP}.png`, 44]]) {
      const f = `${tmp}/t${r}-${parts.length}.png`;
      tile(bg, src, s, f);
      parts.push(f);
    }
  }
  const f = `${tmp}/row${r}.png`;
  execFileSync('magick', [...parts, '+append', f]);
  rows.push(f);
});
fs.mkdirSync(SHEET.slice(0, SHEET.lastIndexOf('/')), { recursive: true });
execFileSync('magick', [...rows, '-background', '#181425', '-append', '+repage', SHEET]);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`sheet -> ${SHEET}`);
