// Doll sheet r2 composer: node e2e/tools/doll6.mjs  (reads r3d8-shots/, writes docs/art-sheets/dolls-r2.png)
import sharp from 'sharp';
const d = 'r3d8-shots/';
const W = 1900;
const esc = (s) => s.replace(/&/g, '&amp;');
const text = (s, x, y, size, c = '#ead4aa', w = 600) => `<text x="${x}" y="${y}" font-family="Segoe UI, Arial" font-size="${size}" font-weight="${w}" fill="${c}">${esc(s)}</text>`;
const layers = [];
let svg = '';
let y = 60;
svg += text('PocketBarrel  DOLL CHARACTERS r2 (polish): A cube head vs C toy. Heights derived, chunky hair, clothes in big 2-tone blocks', 20, 38, 26, '#fff', 700);
const head = (s, c = '#fee761') => { svg += text(s, 20, y + 28, 22, c, 700); y += 40; };
const img = async (f, o = {}) => {
  let s = sharp(d + f);
  if (o.crop) s = s.extract(o.crop);
  if (o.w) s = s.resize({ width: o.w, kernel: o.k ?? 'lanczos3' });
  const b = await s.toBuffer();
  const m = await sharp(b).metadata();
  return { b, w: m.width, h: m.height };
};
for (const v of ['A', 'C']) {
  head(v === 'A' ? 'A: cube head (1.2 cells, head 48%)  RECOMMENDED' : 'C: toy (1.17 cells, head 45%, block limbs, mitten hands)', v === 'A' ? '#fee761' : '#ead4aa');
  for (const r of ['dolls', 'scene']) {
    const i = await img(`r2-${v}-${r}.png`);
    layers.push({ input: i.b, left: 0, top: y });
    y += i.h;
  }
  y += 6;
}
head('Hair r2 (A then C): one shell that hugs the head + a cap + one chunky fringe; no side flaps', '#fff');
for (const v of ['A', 'C']) { const i = await img(`r2-${v}-hair.png`); layers.push({ input: i.b, left: 0, top: y }); y += i.h; }
head('Hats on the big head (A then C), every clothing hat + the long hair under it', '#fff');
for (const v of ['A', 'C']) { const i = await img(`r2-${v}-hat.png`); layers.push({ input: i.b, left: 0, top: y }); y += i.h; }
head('Tops, bottoms, outer on A (base guest: orange hair, plum tunic)', '#fff');
for (const r of ['top', 'bottoms', 'outer']) { const i = await img(`r2-A-${r}.png`, { crop: { left: 0, top: 0, width: 1900, height: 300 } }); layers.push({ input: i.b, left: 0, top: y }); y += i.h; }
head('Phone size (a figure is about 40-60 px): the outfits row, A then C', '#fff');
let x = 20;
for (const v of ['A', 'C']) {
  const i = await img(`r2-${v}-dolls.png`, { crop: { left: 40, top: 0, width: 1500, height: 330 }, w: 520 });
  layers.push({ input: i.b, left: x, top: y });
  x += 560;
}
y += 130;
head('In the real game tavern (desktop 1280 x 800): you on a bar stool, then guests seated at the table with their order markers and you on a chair (A left, C right)', '#fff');
x = 20;
for (const v of ['A', 'C']) {
  for (const [k, crop, w] of [['stool', { left: 560, top: 280, width: 300, height: 260 }, 360], ['chair', { left: 300, top: 120, width: 640, height: 420 }, 540]]) {
    const i = await img(`tav-${v}-d-${k}.png`, { crop, w });
    layers.push({ input: i.b, left: x, top: y });
    x += w + 12;
  }
}
y += 370;
head('Phone (390 x 800 at 2x, scaled down): A on the stool, A tray, C on the stool, C on a chair', '#fff');
x = 20;
for (const [v, ks] of [['A', ['stool', 'tray']], ['C', ['stool', 'chair']]]) {
  for (const k of ks) {
    const i = await img(`tav-${v}-p-${k}.png`, { w: 300 });
    layers.push({ input: i.b, left: x, top: y });
    x += 310;
  }
}
y += 630;
await sharp({ create: { width: W, height: y, channels: 4, background: '#3e2731' } })
  .composite([...layers, { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${y}">${svg}</svg>`), left: 0, top: 0 }])
  .png()
  .toFile('docs/art-sheets/dolls-r2.png');
console.log(W, y);
