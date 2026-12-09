// Draws the legendary splice road (docs/PLAN-LEGENDARY-SPLICE.md) as SVG and PNG.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const require = createRequire('C:/Users/ajren/PIXEL-HOTEL/package.json');
const sharp = require('sharp');
const out = process.argv[2];
mkdirSync(out, { recursive: true });

const W = 1200, H = 990;
const RANK = { c: ['#5a6988', '#c0cbdc', 'common'], r: ['#124e89', '#2ce8f5', 'rare'], u: ['#68386c', '#b55088', 'ultra rare'], l: ['#9e2835', '#feae34', 'legendary'] };
const rowY = [900, 750, 600, 450, 300, 160];
const rowTime = ['basic seeds (they multiply)', 'splice 21 min', 'splice 21 min / 3 h', 'splice 3 h', 'splice 3 h  (NEW cores)', 'splice 12 h  (NEW legendary)'];
const N = {
  planks: [0, 330, 'Planks', 'c'], stone: [0, 530, 'Stone', 'c'], clay: [0, 730, 'Clay', 'c'], thatch: [0, 930, 'Thatch', 'c'],
  glass: [1, 480, 'Glass', 'r'], lantern: [1, 780, 'Lantern block', 'r'],
  amber: [2, 330, 'Amber block', 'r'], cinder: [2, 630, 'Cinder block', 'u'], frost: [2, 930, 'Frost brick', 'r'],
  lava: [3, 380, 'Lava glass', 'u'], obsidian: [3, 630, 'Obsidian', 'u'], quartz: [3, 880, 'Quartz', 'u'],
  sun: [4, 380, 'Sunstone', 'u', true], star: [4, 630, 'Starcore', 'u', true], tide: [4, 880, 'Tidestone', 'u', true],
  hearth: [5, 500, 'Hearthstar Block', 'l', true], moon: [5, 760, 'Moonwell Block', 'l', true],
};
const E = [
  ['hearth', 'sun', 'star'], ['moon', 'tide', 'star'],
  ['sun', 'lava', 'amber'], ['star', 'obsidian', 'quartz'], ['tide', 'frost', 'quartz'],
  ['lava', 'cinder', 'planks'], ['obsidian', 'cinder', 'stone'], ['quartz', 'cinder', 'glass'],
  ['amber', 'clay', 'glass'], ['cinder', 'glass', 'lantern'], ['frost', 'glass', 'thatch'],
  ['glass', 'planks', 'stone'], ['lantern', 'clay', 'thatch'],
];
const BW = 170, BH = 46;
const pos = (k) => ({ x: N[k][1], y: rowY[N[k][0]] });
let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
s += `<rect width="${W}" height="${H}" fill="#181425"/>`;
s += `<style>text{font-family:Verdana,Arial,sans-serif}</style>`;
s += `<text x="40" y="36" fill="#feae34" font-size="22" font-weight="bold">The legendary road (proposal)</text>`;
s += `<text x="40" y="60" fill="#c0cbdc" font-size="14">every step = exactly two seeds; the harvest gives ONE new seed; shared middle: Starcore, Quartz, Cinder</text>`;
for (let i = 0; i < 6; i++) {
  s += `<line x1="20" x2="${W - 20}" y1="${rowY[i] + 36}" y2="${rowY[i] + 36}" stroke="#262b44" stroke-width="1"/>`;
  s += `<text x="1180" y="${rowY[i] - 30}" fill="#8b9bb4" font-size="13" text-anchor="end">step ${i}: ${rowTime[i]}</text>`;
}
for (const [r, a, b] of E) {
  for (const p of [a, b]) {
    const A = pos(r), B = pos(p);
    const long = N[r][0] - N[p][0] > 1;
    const shared = ['star', 'quartz', 'cinder'].includes(p);
    s += `<path d="M${B.x} ${B.y - BH / 2} C ${B.x} ${(A.y + B.y) / 2}, ${A.x} ${(A.y + B.y) / 2}, ${A.x} ${A.y + BH / 2}" fill="none" stroke="${shared ? '#feae34' : long ? '#5a6988' : '#8b9bb4'}" stroke-width="${shared ? 3 : 2}" ${long ? 'stroke-dasharray="6 5"' : ''} opacity="0.9"/>`;
  }
}
for (const [k, v] of Object.entries(N)) {
  const { x, y } = pos(k);
  const [dark, light, rankName] = RANK[v[3]];
  const isNew = v[4];
  if (v[3] === 'l') s += `<rect x="${x - BW / 2 - 8}" y="${y - BH / 2 - 8}" width="${BW + 16}" height="${BH + 16}" rx="14" fill="none" stroke="#feae34" stroke-width="2" opacity="0.5"/>`;
  s += `<rect x="${x - BW / 2}" y="${y - BH / 2}" width="${BW}" height="${BH}" rx="10" fill="${dark}" stroke="${light}" stroke-width="${isNew ? 4 : 2}"/>`;
  s += `<text x="${x}" y="${y - 2}" fill="#ffffff" font-size="15" font-weight="bold" text-anchor="middle">${v[2]}</text>`;
  s += `<text x="${x}" y="${y + 15}" fill="${light}" font-size="11" text-anchor="middle">${rankName}${isNew ? '  NEW' : ''}${k === 'star' ? '  SHARED' : ''}</text>`;
}
// legend
const lx = 40, ly = 250;
s += `<text x="${lx}" y="${ly}" fill="#ffffff" font-size="13" font-weight="bold">Seeds per legendary</text>`;
const lines = ['Hearthstar: 18 splices,', '19 basic seeds', 'Moonwell: 19 splices,', '20 basic seeds', '', 'Fastest (alone): ~21.5 h', 'Casual (2 visits a day):', 'about 2.5 days', '', 'Pack: 0.2% a roll', '(about 1 in 100 packs)', '', 'gold line = shared part', 'dashed = long reach'];
lines.forEach((t, i) => (s += `<text x="${lx}" y="${ly + 22 + i * 19}" fill="#c0cbdc" font-size="13">${t}</text>`));
s += `</svg>`;
writeFileSync(`${out}/tree.svg`, s);
await sharp(Buffer.from(s)).png().toFile(`${out}/tree.png`);
console.log('ok');
