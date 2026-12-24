// ONE MOTION ON A STRIP AND IN A FILM (client/src/three/shots/animShot.ts): 12 pictures from the front and the side on a still ruler, the measured
// faults (sliding feet, limbs through the body, floating, jumps, answer time, wind-up / hit / return) and a GIF of 360 x 780 for the owner.
//   npm run anim-shot -- mob:rattlebones attack        a mob: walk idle attack hurt death (the boss also slam rain)
//   npm run anim-shot -- doll walk                     the doll: walk stroll carry start idle sit pour cast angle reel punch chop swing slash1 slash2 slash3 wave eat dance1 ... [--tool=axe] [--ms=250] [--wear='{"bottoms":"skirt"}']
//   --light=tavern|day|crypt   --zoom=<phone zoom>   --nogif   --out=<png> (the GIF gets the same name)
// Exit code 1 = a fault in red, 2 = it could not be made.
import { statSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { outFile, png, readArgs, run, shotsPage } from './shot-lib.mjs';

const FPS = 25;
const { flags, names } = readArgs(['tool', 'wear', 'ms', 'light', 'zoom', 'nogif', 'out']);
if (names.length !== 2) {
  console.log('npm run anim-shot -- <doll | mob:kind> <motion>   (for example: mob:rattlebones attack; more: top of tools/anim-shot.mjs)');
  process.exit(2);
}
const ref = { model: names[0], move: names[1], tool: flags.tool, wear: flags.wear, ms: flags.ms };
const light = flags.light ?? (ref.model.startsWith('mob:') ? 'crypt' : 'tavern');

await run(async () => {
  const at = Date.now();
  const p = await shotsPage();
  const r = await p.call('animSheet', ref);
  const file = outFile(flags, `anim-${names.join('-').replace(/\W+/g, '-')}.png`);
  writeFileSync(file, png(r.png));
  for (const l of r.lines) console.log(l.text);
  console.log(`\n${file}`);
  if (!flags.nogif) {
    const frames = await p.call('animFilm', ref, light, Number(flags.zoom ?? (light === 'tavern' ? 0.7 : 1)), FPS);
    const gif = file.replace(/\.png$/, '.gif');
    await sharp(frames.map(png), { join: { animated: true } }).gif({ delay: frames.map(() => 1000 / FPS), loop: 0, colours: 96, dither: 0, effort: 6 }).toFile(gif);
    console.log(`${gif}   (${(frames.length / FPS).toFixed(1)} s, ${(statSync(gif).size / 1e6).toFixed(1)} MB)`);
  }
  if (p.errors.length) console.log('page errors:', p.errors.slice(0, 3).join(' | '));
  console.log(`${((Date.now() - at) / 1000).toFixed(0)} s`);
  return r.bad ? 1 : 0;
});
