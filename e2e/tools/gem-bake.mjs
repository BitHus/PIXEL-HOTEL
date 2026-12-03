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
const DIR = 'art-src/ui-icons/gem-r3';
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

// SHEET: rows R2 gem (before) / R3 gem / R3 small / R3 pile / small denominations 5..500 / pink material; per background NIGHT, INK,
// wood, cream: 18, 24, 28, 32, 96 px. Small sizes come from the file the game ships (64 / 48 / 32 px) shrunk like a browser at 1x.
const BGS = ['#262b44', '#181425', '#733e39', '#ead4aa'];
const SIZES = [18, 24, 28, 32, 96];
const tmp = fs.mkdtempSync(`${DIR}/sheet-`);
const R2 = 'art-src/ui-icons/gem-r2';
const rows = [
  (s) => (s > 64 ? `${R2}/gem-128.png` : `${R2}/gem-64.png`),
  (s) => (s > 64 ? `${DIR}/gem-128.png` : `${DIR}/gem-64.png`),
  (s) => (s > 48 ? `${DIR}/gem-small-1-128.png` : `${DIR}/gem-small-1-48.png`),
  (s) => (s > 64 ? `${DIR}/gems-128.png` : `${DIR}/gems-64.png`),
  'denoms',
  (s) => (s > 32 ? `${DIR}/gem-pink-128.png` : `${DIR}/gem-pink-32.png`),
];
const tile = (bg, src, s, f) =>
  execFileSync('magick', ['-size', '112x112', `xc:${bg}`, '(', src, '-filter', 'Triangle', '-resize', `${s}x${s}`, ')', '-gravity', 'center', '-composite', f]);
const rowFiles = rows.map((pick, r) => {
  const tiles = [];
  for (const bg of BGS) {
    for (const s of SIZES) {
      const f = `${tmp}/t${r}-${tiles.length}.png`;
      if (pick === 'denoms') {
        // the four bigger chip gems side by side at 22 px (96 column: 48 px)
        const n = s === 96 ? 40 : 22;
        const parts = [5, 25, 100, 500].map((d) => ['(', `${DIR}/gem-small-${d}-48.png`, '-filter', 'Triangle', '-resize', `${n}x${n}`, ')']).flat();
        execFileSync('magick', ['-size', '112x112', `xc:${bg}`, '(', ...parts, '-background', 'none', s === 96 ? '-append' : '+append', '-resize', '108x108>', ')', '-gravity', 'center', '-composite', f]);
      } else tile(bg, pick(s), s, f);
      tiles.push(f);
    }
  }
  const f = `${tmp}/row${r}.png`;
  execFileSync('magick', [...tiles, '+append', f]);
  return f;
});
execFileSync('magick', [...rowFiles, '-append', '+repage', 'docs/art-sheets/gem-r3.png']);
fs.rmSync(tmp, { recursive: true, force: true });
console.log('sheet -> docs/art-sheets/gem-r3.png');
