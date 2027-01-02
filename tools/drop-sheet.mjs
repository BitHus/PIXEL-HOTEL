// GROUND DROPS BEFORE AND AFTER: per item its bag picture, old | new from four sides, without colour, and in the light of the tavern and the crypt; below it
// the look-alikes in a row without colour, and all of them at phone size (1 px = 1 CSS px, shown 2x).
//   node tools/drop-sheet.mjs <item> ... [--row=a,b,c] [--old=<commit>] [--out=<png>] [--compact=<columns>]
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { oldTree, outFile, png, readArgs, ROOT, run, shotsPage } from './shot-lib.mjs';

const { flags, names } = readArgs(['old', 'out', 'row', 'compact']);
const S = 210;
const HALF = 0.3;
const PPU = 780 / 14;
// --compact=<columns>: many items on one sheet; per item its bag picture, the old drop, the new one from three sides and at phone size in the tavern.
const compact = async () => {
  const C = 150;
  const cols = Number(flags.compact) || 2;
  const W1 = 70 + C * 4 + 110;
  const H1 = C + 24;
  const bits = [];
  const text = (t, x, y, s = 16) => bits.push({ input: Buffer.from(`<svg width="300" height="${s + 8}"><text x="0" y="${s + 2}" font-family="Arial" font-size="${s}" fill="#222">${t}</text></svg>`), left: x, top: y });
  const pages = [await shotsPage(oldTree(flags.old ?? 'HEAD')), await shotsPage()];
  const shot = async (page, id, o) => png((await page.call('dropShot', { items: [id], yaw: 35, size: C, half: HALF, light: 'studio', ...o })).png);
  const rows = Math.ceil(names.length / cols);
  for (const [k, id] of names.entries()) {
    const x = (k % cols) * W1;
    const y = Math.floor(k / cols) * H1;
    text(id, x + 8, y + 4);
    bits.push({ input: await sharp(readFileSync(resolve(ROOT, `client/src/assets/sprites/icons/${id}.png`))).resize(64, 64, { kernel: 'nearest', fit: 'inside' }).png().toBuffer(), left: x + 4, top: y + 60 });
    bits.push({ input: await shot(pages[0], id, {}), left: x + 70, top: y + 20 });
    for (const [i, yaw] of [35, 155, 275].entries()) bits.push({ input: await shot(pages[1], id, { yaw }), left: x + 80 + C * (i + 1), top: y + 20 });
    const small = await shot(pages[1], id, { light: 'tavern', size: 90, scale: 1.5, half: 45 / PPU });
    bits.push({ input: await sharp(small).resize({ height: 100 }).png().toBuffer(), left: x + W1 - 104, top: y + 50 });
  }
  for (let c = 0; c < cols; c++) { text('OUD', c * W1 + 120, 4, 13); text('NIEUW', c * W1 + 250, 4, 13); }
  if (pages[1].errors.length) console.log('page errors:', pages[1].errors.slice(0, 3));
  const f = outFile(flags, 'drop-sheet.png');
  await sharp({ create: { width: cols * W1, height: rows * H1, channels: 3, background: '#e6e6e6' } }).composite(bits).png().toFile(f);
  console.log(f);
};
await run(async () => {
  if (flags.compact) return compact();
  const shots = async (page) => {
    const one = async (o) => page.call('dropShot', { yaw: 0, size: S, half: HALF, light: 'studio', ...o });
    const out = { rows: [], tris: [] };
    for (const id of names) {
      const row = [];
      for (const yaw of [0, 90, 180, 270]) row.push(await one({ items: [id], yaw }));
      row.push(await one({ items: [id], yaw: 35, grey: true }), await one({ items: [id], light: 'tavern' }), await one({ items: [id], light: 'crypt' }));
      out.rows.push(row.map((r) => png(r.png)));
      out.tris.push(`${row[0].tris} driehoeken`);
    }
    const like = String(flags.row ?? names.join(',')).split(',');
    out.like = [];
    for (const yaw of [0, 120, 240]) out.like.push(png((await one({ items: like, yaw, grey: true, gap: 0.5, size: 104, half: 0.33 })).png));
    out.phone = [];
    for (const light of ['tavern', 'day', 'crypt']) out.phone.push(await sharp(png((await one({ items: like, light, gap: 0.68, scale: 1.5, size: 90, half: 45 / PPU })).png)).resize({ height: 180, kernel: 'nearest' }).png().toBuffer());
    return out;
  };
  const now = await shotsPage();
  const fresh = await shots(now);
  if (now.errors.length) console.log('page errors:', now.errors.slice(0, 3));
  const was = await shots(await shotsPage(oldTree(flags.old ?? '6c1c49109')));
  const bits = [];
  const text = (t, x, y, s = 15) => bits.push({ input: Buffer.from(`<svg width="1000" height="${s + 8}"><text x="0" y="${s + 2}" font-family="Arial" font-size="${s}" fill="#222">${t}</text></svg>`), left: x, top: y });
  const X = 190;
  const W = X + S * 7 + 20;
  ['0°', '90°', '180°', '270°', 'zonder kleur', 'herberg, avond', 'crypte'].forEach((t, i) => text(t, X + i * S + 6, 8));
  let y = 34;
  for (const [k, id] of names.entries()) {
    bits.push({ input: await sharp(readFileSync(resolve(ROOT, `client/src/assets/sprites/icons/${id}.png`))).resize(128, 128, { kernel: 'nearest', fit: 'inside' }).png().toBuffer(), left: 24, top: y + 40 });
    text(id, 24, y + 8, 20);
    text('OUD', 130, y + S - 30);
    text('NIEUW', 130, y + S + 10);
    [was, fresh].forEach((t, j) => t.rows[k].forEach((b, i) => bits.push({ input: b, left: X + i * S, top: y + j * S })));
    text(fresh.tris[k], 8, y + S * 2 - 24, 14);
    y += S * 2 + 12;
  }
  text(`zonder kleur, naast elkaar: ${String(flags.row ?? names).replaceAll(',', ', ')}`, 10, y);
  y += 26;
  for (const [t, set] of [['OUD', was], ['NIEUW', fresh]]) {
    for (const key of ['like', 'phone']) {
      let x = 70;
      let h = 0;
      if (key === 'like') text(t, 8, y + 40);
      else text('telefoon', 4, y + 80, 13);
      for (const b of set[key]) {
        const m = await sharp(b).metadata();
        if (x + m.width > W) { x = 70; y += m.height + 4; }
        bits.push({ input: b, left: x, top: y });
        x += m.width + 6;
        h = m.height;
      }
      y += h + 6;
    }
  }
  const f = outFile(flags, 'drop-sheet.png');
  await sharp({ create: { width: W, height: y + 8, channels: 3, background: '#e6e6e6' } }).composite(bits).png().toFile(f);
  console.log(f, fresh.tris);
});
