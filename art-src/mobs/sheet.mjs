// Puts the renders on labelled sheets: node art-src/mobs/sheet.mjs <shots.json> <renderdir> <outdir>
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const [shotsFile, renders, outdir] = process.argv.slice(2);
const { shots, stats } = JSON.parse(readFileSync(shotsFile, 'utf8'));
mkdirSync(outdir, { recursive: true });
const BG = '#181425';
const MINE = ['cave_slime', 'cave_bat', 'pebble_mite', 'rock_worm', 'glint_beetle'];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const text = (x, y, s, size, fill = '#ffffff', anchor = 'start', weight = 600) =>
  `<text x="${x}" y="${y}" font-family="Segoe UI, Arial" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(s)}</text>`;
const file = (s) => join(renders, `${s.id}.png`);
const by = (sheet) => shots.filter((s) => s.sheet === sheet);

async function compose(name, width, height, tiles, labels) {
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${labels.join('')}</svg>`);
  await sharp({ create: { width, height, channels: 4, background: BG } }).composite([...tiles, { input: svg, left: 0, top: 0 }]).png().toFile(join(outdir, name));
  console.log(join(outdir, name), width, 'x', height);
}

// sheet.png: every mob, idle beside wind-up. phone.png: the same at about phone size.
const main = by('main');
if (main.length) {
  const T = 360, COLS = 4, HEAD = 46, GAP = 14, TOP = 70;
  const tiles = [], labels = [text(GAP, 44, 'PocketBarrel blocky mobs: idle (left) and full wind-up (right). Game camera angle, Blender lights (not the game renderer).', 28)];
  const pairs = [];
  for (let i = 0; i < main.length; i += 2) pairs.push([main[i], main[i + 1]]);
  for (const [n, pair] of pairs.entries()) {
    const x = GAP + (n % COLS) * (T * 2 + GAP), y = TOP + Math.floor(n / COLS) * (T + HEAD + GAP);
    const mine = MINE.includes(pair[0].kind);
    labels.push(text(x + 10, y + 32, pair[0].name, 27, mine ? '#2ce8f5' : pair[0].kind === 'bone_king' ? '#feae34' : '#ead4aa'));
    labels.push(text(x + T * 2 - 10, y + 31, `${mine ? 'mine' : 'crypt'} | ${stats[pair[0].kind]} tris`, 18, '#8b9bb4', 'end', 400));
    pair.forEach((s, j) => tiles.push({ input: file(s), left: x + j * T, top: y + HEAD }));
    labels.push(`<rect x="${x + T - 1}" y="${y + HEAD}" width="3" height="${T}" fill="${BG}"/>`);
  }
  await compose('sheet.png', GAP + COLS * (T * 2 + GAP), TOP + Math.ceil(pairs.length / COLS) * (T + HEAD + GAP), tiles, labels);

  // About 51 px per cell, as the crypt shows them on a 360 px wide phone.
  const P = Math.round(3.45 * 51), PC = 8;
  const small = [], plabels = [text(10, 28, 'About phone size (51 px per cell): idle row, wind-up row under it', 18)];
  for (const [n, pair] of pairs.entries()) {
    const x = 10 + (n % PC) * (P + 6), y = 44 + Math.floor(n / PC) * (P * 2 + 34);
    plabels.push(text(x + P / 2, y + 15, pair[0].name, 14, '#ead4aa', 'middle'));
    for (const [j, s] of pair.entries()) small.push({ input: await sharp(file(s)).resize(P, P).toBuffer(), left: x, top: y + 22 + j * P });
  }
  await compose('phone.png', 20 + PC * (P + 6), 44 + Math.ceil(pairs.length / PC) * (P * 2 + 34), small, plabels);
}

async function grid(name, list, cols, T, title) {
  if (!list.length) return;
  const HEAD = 30, GAP = 6, TOP = 46;
  const tiles = [], labels = [text(GAP, 32, title, 22)];
  for (const [n, s] of list.entries()) {
    const x = GAP + (n % cols) * (T + GAP), y = TOP + Math.floor(n / cols) * (T + HEAD + GAP);
    labels.push(text(x + T / 2, y + 22, `${s.name}: ${s.label}`, 16, '#ead4aa', 'middle'));
    tiles.push({ input: await sharp(file(s)).resize(T, T).toBuffer(), left: x, top: y + HEAD });
  }
  await compose(name, GAP + cols * (T + GAP), TOP + Math.ceil(list.length / cols) * (T + HEAD + GAP), tiles, labels);
}

await grid('elite.png', by('elite'), 4, 360, 'Ember-touched elites: orange outline and rising embers');
await grid('forms.png', by('forms'), 4, 360, 'Hidden, asleep, dazed and small forms');
const motion = by('motion');
await grid('motion-a.png', motion.slice(0, 40), 5, 270, 'Motion, part 1: half wind-up, moving, hurt, death');
await grid('motion-b.png', motion.slice(40), 5, 270, 'Motion, part 2: half wind-up, moving, hurt, death');
