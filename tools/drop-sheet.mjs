// GROUND DROPS BEFORE AND AFTER: per item its bag picture, old | new from four sides, without colour, and in the light of the tavern and the crypt; below it
// the look-alikes in a row without colour, and all of them at phone size (1 px = 1 CSS px, shown 2x).
//   node tools/drop-sheet.mjs <item> ... [--row=a,b,c] [--old=<commit>] [--out=<png>]
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { oldTree, outFile, png, readArgs, ROOT, run, shotsPage } from './shot-lib.mjs';

const { flags, names } = readArgs(['old', 'out', 'row']);
const S = 210;
const HALF = 0.3;
const PPU = 780 / 14;
await run(async () => {
  const shots = async (page) => {
    const one = async (o) => page.call('dropShot', { yaw: 0, size: S, half: HALF, light: 'studio', ...o });
    const out = { rows: [], tris: [] };
    for (const id of names) {
      const row = [];
      for (const yaw of [0, 90, 180, 270]) row.push(await one({ items: [id], yaw }));
      row.push(await one({ items: [id], yaw: 35, grey: true }), await one({ items: [id], light: 'tavern' }), await one({ items: [id], light: 'crypt' }));
      out.rows.push(row.map((r) => png(r.png)));
      out.tris.push(`${row[0].tris} driehoeken, ${row[0].calls} tekenopdrachten (met ring)`);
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
    text(fresh.tris[k], 8, y + S * 2 - 24, 10);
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
