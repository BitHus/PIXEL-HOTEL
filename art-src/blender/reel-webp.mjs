// The rendered layers of the fishing reel (build_reel.py) to client/src/assets/ui/painted/reel_*.webp, with the shadows a turning part throws on what
// lies under it: always down and to the right, whatever way it is turned. node art-src/blender/reel-webp.mjs <dir>
import sharp from 'sharp';
const dir = process.argv[2];
const OUT = 'client/src/assets/ui/painted/';
const save = async (img, name) => {
  const i = await img.webp({ quality: 88, alphaQuality: 95 }).toFile(`${OUT}reel_${name}.webp`);
  console.log(name, i.width, i.height, i.size);
};
/** The same shape in one dark colour, `soft` px blurred, `pad` px bigger all round. */
const dark = async (file, color, alpha, soft, pad = 0) => {
  const { data, info } = await sharp(file).extend({ top: pad, bottom: pad, left: pad, right: pad, background: '#0000' }).extractChannel(3).linear(alpha, 0).toBuffer({ resolveWithObject: true });
  const flat = sharp({ create: { width: info.width, height: info.height, channels: 3, background: color } }).joinChannel(data, { raw: undefined }).png();
  const buf = await flat.toBuffer();
  return soft ? sharp(buf).blur(soft) : sharp(buf);
};
await save(sharp(`${dir}/reel_base.png`), 'base');
await save(sharp(`${dir}/reel_front.png`), 'front');
await save(await dark(`${dir}/reel_front.png`, '#2c140c', 1, 0), 'edge');
await save(await dark(`${dir}/reel_front.png`, '#140a06', 0.6, 4), 'shade');
for (const [n, dx, dy, soft] of [['knob', 6, 10, 5], ['cap', 5, 9, 5]]) {
  const pad = 18;
  const under = await (await dark(`${dir}/reel_${n}.png`, '#140a06', 0.6, soft, pad)).toBuffer();
  const { width, height } = await sharp(under).metadata();
  const shade = await sharp({ create: { width: width + 40, height: height + 40, channels: 4, background: '#0000' } }).composite([{ input: under, left: 20 + dx, top: 20 + dy }]).png().toBuffer();
  const cut = await sharp(shade).extract({ left: 20, top: 20, width, height }).toBuffer();
  await save(sharp(cut).composite([{ input: `${dir}/reel_${n}.png`, left: pad, top: pad }]), n);
}
