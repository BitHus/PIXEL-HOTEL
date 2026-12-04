// GEM R3 bake: renders the 3D currency gems (client/three-gem.html, fx/gemIcon3d.ts + gemIconBake.ts) and saves the PNGs + the sheet
// docs/art-sheets/gem-r3.png.
// Usage: node e2e/tools/gem-bake.mjs [--live] [port] [turnDeg]   (needs `npx vite --port <port>` in client/; default 5393)
//   always: art-src/ui-icons/gem-r3/{gem,gems}-{32,48,64,128}.png, gem-small-<denom>-{24,48,128}.png, gem-pink-{32,128}.png
//   --live: also the game files ui/icons/gem.png + gems.png (64 px), ui/icons/gem-small.png (blue, 48 px) + gem-small-<5|25|100|500>.png,
//           sprites/icons/gems.png (32 px, currency) and sprites/icons/gem.png (32 px, the pink gem MATERIAL);
//           shown smooth by the GEM R2 rule at the end of ui/skin.css (it matches /gem- and /gem.)
import fs from 'fs';
import { execFileSync } from 'child_process';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const live = args.includes('--live');
const [port = '5393', turn = '20'] = args.filter((a) => !a.startsWith('--'));
const DIR = 'art-src/ui-icons/gem-gs2'; // GS2 (was gem-r3)
fs.mkdirSync(DIR, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 900, height: 300 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://localhost:${port}/three-gem.html?turn=${turn}`);
await page.waitForFunction(() => globalThis.__gem, null, { timeout: 60000 });
const gem = await page.evaluate(() => globalThis.__gem);
await browser.close();
if (errors.length) console.log('page errors', errors.slice(0, 3).join(' | '));
const save = (f, url) => fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
for (const [kind, name] of [['one', 'gem'], ['pile', 'gems']]) for (const [s, url] of Object.entries(gem[kind])) save(`${DIR}/${name}-${s}.png`, url);
for (const [d, bySize] of Object.entries(gem.small)) for (const [s, url] of Object.entries(bySize)) save(`${DIR}/gem-small-${d}-${s}.png`, url);
for (const [s, url] of Object.entries(gem.pink)) save(`${DIR}/gem-pink-${s}.png`, url);
if (live) {
  const UI = 'client/src/assets/ui/icons';
  fs.copyFileSync(`${DIR}/gem-64.png`, `${UI}/gem.png`);
  fs.copyFileSync(`${DIR}/gems-64.png`, `${UI}/gems.png`);
  for (const d of Object.keys(gem.small)) fs.copyFileSync(`${DIR}/gem-small-${d}-48.png`, d === '1' ? `${UI}/gem-small.png` : `${UI}/gem-small-${d}.png`);
  fs.copyFileSync(`${DIR}/gem-32.png`, 'client/src/assets/sprites/icons/gems.png'); // sprites/icons must stay 32 x 32 (spriteAssets.test)
  fs.copyFileSync(`${DIR}/gem-pink-32.png`, 'client/src/assets/sprites/icons/gem.png');
  console.log('live: ui/icons gem, gems, gem-small*, sprites/icons gems + gem (pink material)');
}

// GS2 SHEET docs/art-sheets/gem-gs2-before-after.png: per background (NIGHT, INK, wood, cream) a column of rows: the five denominations
// 1 / 5 / 25 / 100 / 500 BEFORE (gem-gs2/before) and AFTER at 24 px (the shipped 48 px file shrunk like a browser), AFTER at 24 px in
// GRAYSCALE (shape only), then the pill gem before / after + pile before / after at 28 px; every column x3 nearest so the eye sees the
// 24 px pixels. Bottom: the 3D drops (fx/gems3d.ts) before / after.
if (gem.drops) save(`${DIR}/drops.png`, gem.drops);
const BGS = ['#262b44', '#181425', '#733e39', '#ead4aa'];
const tmp = fs.mkdtempSync(`${DIR}/sheet-`);
const B = `${DIR}/before`;
const smallOf = (dir, d) => (dir === B ? (d === 1 ? `${B}/gem-small.png` : `${B}/gem-small-${d}.png`) : `${DIR}/gem-small-${d}-48.png`);
const m = (...a) => execFileSync('magick', a);
let n = 0;
const strip = (bg, files, px, gray = false) => {
  const f = `${tmp}/s${n++}.png`;
  const parts = files.flatMap((src) => [
    '(', '-size', `${px + 12}x${px + 12}`, `xc:${bg}`,
    '(', src, '-filter', 'Triangle', '-resize', `${px}x${px}`, ...(gray ? ['-colorspace', 'Gray', '-colorspace', 'sRGB'] : []), ')',
    '-gravity', 'center', '-composite', ')',
  ]);
  m(...parts, '+append', f);
  return f;
};
const D = [1, 5, 25, 100, 500];
const cols = [];
for (const bg of BGS) {
  const before = strip(bg, D.map((d) => smallOf(B, d)), 24);
  const after = strip(bg, D.map((d) => smallOf(DIR, d)), 24);
  const gray = strip(bg, D.map((d) => smallOf(DIR, d)), 24, true);
  const pill = strip(bg, [`${B}/gem.png`, `${DIR}/gem-64.png`, `${B}/gems.png`, `${DIR}/gems-64.png`], 28);
  const col = `${tmp}/c${n++}.png`;
  m(before, after, gray, pill, '-background', bg, '-gravity', 'west', '-append', col);
  const big = `${tmp}/b${n++}.png`;
  m(col, '-filter', 'Point', '-resize', '300%', big);
  cols.push(big);
}
const top = `${tmp}/top.png`;
m(...cols, '-background', '#000000', '+append', top);
const drops = `${tmp}/drops.png`;
m('(', `${B}/drops.png`, '-background', '#3a4466', '-flatten', ')', '(', `${DIR}/drops.png`, '-background', '#3a4466', '-flatten', ')', '+append', drops);
m(top, drops, '-background', '#000000', '-gravity', 'west', '-append', '+repage', 'docs/art-sheets/gem-gs2-before-after.png');
fs.rmSync(tmp, { recursive: true, force: true });
console.log('sheet -> docs/art-sheets/gem-gs2-before-after.png');
