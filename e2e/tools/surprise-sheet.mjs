// SURPRISE LADDER V0 sheet: docs/art-sheets/surprise-ladder-v0.png: pouch, chest, geode in four tiers: closed, grey, open, then 44 and 28 px in
// colour and grey, beside the currency gems and rare blocks. Usage: node e2e/tools/surprise-sheet.mjs   (first, with a dev server on <port>:
// node e2e/tools/icon-bake.mjs --live --only=surprise <port> ; node e2e/tools/icon-bake.mjs --set=surpriseopen <port>)
import fs from 'fs';
import { execFileSync } from 'child_process';
const DIR = 'art-src/ui-icons/charms-r1';
const BG = '#262b44';
const tmp = fs.mkdtempSync('art-src/ui-icons/sheet-');
const im = (...a) => execFileSync('magick', a);
let n = 0;
const tile = (src, s, grey, w) => {
  const f = `${tmp}/${n++}.png`;
  im('-size', `${w}x136`, `xc:${BG}`, '(', src, '-resize', `${s}x${s}`, ')', '-gravity', 'center', '-composite', ...(grey ? ['-colorspace', 'Gray'] : []), '-colorspace', 'sRGB', '-type', 'TrueColor', f);
  return f;
};
const row = (files) => { const f = `${tmp}/row${n++}.png`; im(...files, '+append', f); return f; };
const TIERS = ['bronze', 'silver', 'gold', 'diamond'];
const rows = ['pouch', 'chest', 'geode'].map((c) => {
  const shut = TIERS.map((t) => `${DIR}/ui__icons__surprise_${c}_${t}-128.png`);
  const open = TIERS.map((t) => `${DIR}/review__surprise_${c}_${t}_open-128.png`);
  return row([...shut.map((f) => tile(f, 128, false, 136)), ...shut.map((f) => tile(f, 128, true, 136)), ...open.map((f) => tile(f, 128, false, 136)),
    ...[44, 28].flatMap((s) => [false, true].flatMap((g) => shut.map((f) => tile(f, s, g, s + 8))))]);
});
const gems = [1, 5, 10, 50, 100].map((d) => (d === 1 ? 'client/src/assets/ui/icons/gem-small.png' : `client/src/assets/ui/icons/gem-small-${d}.png`)).filter((f) => fs.existsSync(f));
const blocks = ['stone', 'amber_block', 'cinder_block', 'quartz', 'obsidian', 'hearthstar', 'moonwell'].map((b) => `art-src/ui-icons/r13-blocks/${b}-96.png`);
rows.push(row([...gems.map((f) => tile(f, 48, false, 72)), ...blocks.map((f) => tile(f, 96, false, 112)), ...TIERS.map((t) => tile(`${DIR}/ui__icons__surprise_chest_${t}-96.png`, 96, false, 112))]));
im(...rows, '-background', BG, '-append', 'docs/art-sheets/surprise-ladder-v0.png');
fs.rmSync(tmp, { recursive: true });
console.log('docs/art-sheets/surprise-ladder-v0.png');
