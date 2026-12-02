import sharp from 'sharp';
const d = 'r3d7-shots/';
const vars = [['off', 'OFF: old cosy three-head (variant B, 1.4 cells, head 36%)'], ['A', 'A: cube head (1.17 cells, head 53%)  RECOMMENDED'], ['B', 'B: bean (1.22 cells, head 46%, noodle limbs)'], ['C', 'C: toy (1.1 cells, head 47%, block limbs, mitten hands)']];
const W = 1500, ROW = 330, T = 44;
const esc = (s) => s.replace(/&/g, '&amp;');
const text = (s, x, y, size, c = '#ead4aa', w = 600) => `<text x="${x}" y="${y}" font-family="Segoe UI, Arial" font-size="${size}" font-weight="${w}" fill="${c}">${esc(s)}</text>`;
const layers = []; let svg = ''; let y = 70;
svg += text('PocketBarrel  DOLL CHARACTERS r1  (owner picks: constant BLOCKY_DOLL_VARIANT in people/blocky/proportions.ts)', 20, 36, 26, '#fff', 700);
for (const [v, label] of vars) {
  svg += text(label, 20, y + 28, 22, v === 'A' ? '#fee761' : '#ead4aa', 700);
  y += T;
  layers.push({ input: await sharp(d + `gal-${v}-dolls.png`).toBuffer(), left: 0, top: y }); y += ROW;
  layers.push({ input: await sharp(d + `gal-${v}-pose.png`).toBuffer(), left: 0, top: y }); y += ROW + 10;
}
// Phone size: the clothing row at 0.5 scale (about 60 px per figure), then 2x nearest.
svg += text('About phone size (a figure is about 60 px tall on a phone), the six outfits + guests, per variant: off / A / B / C', 20, y + 28, 20, '#fff', 700);
y += T;
let px = 20;
for (const [v] of vars) {
  const b = await sharp(d + `gal-${v}-dolls.png`).extract({ left: 60, top: 20, width: 1380, height: 250 }).resize({ width: 345 }).toBuffer();
  layers.push({ input: b, left: (vars.findIndex((a) => a[0] === v) % 4) * 372 + 8, top: y });
}
y += 80;
// Tavern in the game: off vs A with guests (desktop), crops around the table.
svg += text('In the tavern (real game, desktop): off, then A. Guest at the table, player at the door.', 20, y + 28, 20, '#fff', 700);
y += T;
for (const [i, v] of ['off', 'A'].entries()) {
  const b = await sharp(d + `tav-${v}-d-guests.png`).extract({ left: 250, top: 280, width: 500, height: 360 }).resize({ width: 600, kernel: 'nearest' }).toBuffer();
  layers.push({ input: b, left: 20 + i * 620, top: y });
}
y += 440;
await sharp({ create: { width: W, height: y, channels: 4, background: '#3e2731' } }).composite([...layers, { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${y}">${svg}</svg>`), left: 0, top: 0 }]).png().toFile('docs/art-sheets/dolls-r1.png');
console.log(W, y);
