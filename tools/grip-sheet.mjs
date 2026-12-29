// HOW EVERY TOOL SITS IN THE HAND (client/src/three/shots/gripSheet.ts): the real doll close by, from 0 / 90 / 180 / 270 degrees, standing, walking
// and using it. For a before and after picture: run it in both trees with the same arguments.
//   npm run grip-sheet -- --swings fight_boar_spear   (weapons: at rest and their three slashes)
//   npm run grip-sheet -- pickaxe axe_steel worn:hatchet   --light=day|tavern|crypt|studio   --size=<px a tile>   --out=<png>
import { writeFileSync } from 'node:fs';
import { outFile, png, readArgs, run, shotsPage } from './shot-lib.mjs';

const { flags, names } = readArgs(['light', 'size', 'out', 'swings']);
if (!names.length) {
  console.log('npm run grip-sheet -- <held id> [<held id> ...]   (ids: HELD_IDS in client/src/three/people/look3d.ts)');
  process.exit(2);
}
await run(async () => {
  const p = await shotsPage();
  const file = outFile(flags, `grip-${names.join('-').replace(/\W+/g, '-')}.png`);
  writeFileSync(file, png(await p.call(flags.swings ? 'swingSheet' : 'gripSheet', names, flags.light ?? 'day', Number(flags.size ?? 170))));
  console.log(file);
  if (p.errors.length) console.log('page errors:', p.errors.slice(0, 3).join(' | '));
  return p.errors.length ? 1 : 0;
});
