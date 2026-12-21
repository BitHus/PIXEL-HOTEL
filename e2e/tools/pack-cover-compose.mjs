// PACK COVERS R2 (artist 4 Dec): composes the shipped pack covers from the baked square subjects (fx/packCharms3d.ts, bake first:
// node e2e/tools/icon-bake.mjs --set=packs <port>, 320 px). ONE composition for every pack: a fixed 4:5 cover of 256 x 320 (2x the
// 128 x 160 card well; the hub tile, the buy sheet and the pop show the same file smaller, image-rendering auto). The subject is trimmed
// to what is drawn and fitted DOWN uniformly into the same box for every pack (never stretched, never scaled up: ART NO SQUEEZE),
// centred, standing high enough that the hub's name pill (lower 20% of a tile) does not hide it; a soft round glow in the pack's colour
// behind it (fades to clear, so the well's own wash shows at the edges) and a soft ground shadow under it.
// Usage: node e2e/tools/pack-cover-compose.mjs        (the pack covers: pack_<id>.png)
//        node e2e/tools/pack-cover-compose.mjs --hub  (F10: the catalog hub tile covers, fx/hubCharms3d.ts: hub_<tile>.png; bake --set=hub first)
import sharp from 'sharp';

const SRC = 'art-src/ui-icons/charms-r1';
const DEST = 'client/src/assets/ui/shop';
const W = 256;
const H = 320;
/** The subject box (same for every pack): x centred, y from BOX_TOP, at most BOX_W x BOX_H. */
const BOX_W = 236;
const BOX_H = 244;
const BOX_TOP = 22;
/** The glow colour per pack: the light end of the wash the card well and the hub tile already use (shop3d.css, hubTiles.css). */
const HUB = process.argv.includes('--hub');
const GLOW = HUB
  ? // F10: the light end of each hub tile's wash (hubTiles.css .hub-tint-*): wood, slate, moss, green, navy, ember
    { furniture: '#feae34', styles: '#c0cbdc', blocks: '#63c74d', seeds: '#63c74d', hats: '#0099db', first_buys: '#f77622' }
  : {
      random_blocks: '#feae34',
      rare_blocks: '#c0cbdc',
      basic_seeds: '#63c74d',
      rare_seeds: '#c0cbdc',
      common_clothes: '#0099db',
      rare_clothes: '#b55088',
    };
const KIND = HUB ? 'hub' : 'pack';

for (const [id, glow] of Object.entries(GLOW)) {
  const trimmed = await sharp(`${SRC}/ui__shop__${KIND}_${id}-320.png`).ensureAlpha().trim({ threshold: 1 }).toBuffer({ resolveWithObject: true });
  const { width: tw, height: th } = trimmed.info;
  const k = Math.min(1, BOX_W / tw, BOX_H / th);
  const sw = Math.round(tw * k);
  const sh = Math.round(th * k);
  const subject = await sharp(trimmed.data).resize(sw, sh, { kernel: 'lanczos3', fit: 'fill' }).toBuffer();
  const left = Math.round((W - sw) / 2);
  const top = BOX_TOP + Math.round((BOX_H - sh) / 2);
  const cy = top + sh / 2;
  const foot = top + sh - 6;
  const back = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <radialGradient id="g" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="${glow}" stop-opacity="0.6"/>
      <stop offset="0.55" stop-color="${glow}" stop-opacity="0.24"/>
      <stop offset="1" stop-color="${glow}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="s" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#181425" stop-opacity="0.45"/>
      <stop offset="1" stop-color="#181425" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle cx="${W / 2}" cy="${cy}" r="128" fill="url(#g)"/>
  <ellipse cx="${W / 2}" cy="${foot}" rx="${Math.round(sw * 0.46)}" ry="16" fill="url(#s)"/>
</svg>`);
  // fit 'fill' above is safe: sw / sh keep tw / th (one k for both sides); the check below fails loudly if a rounding ever skews it
  if (Math.abs(sw / sh - tw / th) > 0.02) throw new Error(`${id}: aspect would change`);
  await sharp(back).composite([{ input: subject, top, left }]).png({ compressionLevel: 9 }).toFile(`${DEST}/${KIND}_${id}.png`);
  console.log(`${KIND}_${id}.png ${W}x${H}: subject ${tw}x${th} -> ${sw}x${sh} at ${left},${top}`);
}
