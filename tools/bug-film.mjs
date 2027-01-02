// BEFORE AND AFTER OF THE SMALL CRITTERS: films each kind in this tree and in an old one, old above, new below.
//   node tools/bug-film.mjs --old=<commit> [kind ...]       -> tools/out/shots/bugs/<kind>-{old,new}-%03d.png, then ffmpeg makes the film
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { oldTree, OUT, png, readArgs, run, shotsPage } from './shot-lib.mjs';

const { flags, names } = readArgs(['old', 'fps', 'size']);
const FPS = Number(flags.fps ?? 30);
const SIZE = Number(flags.size ?? 300);
const LOOK = { butterfly: [16, 1.6, 0], dragonfly: [7, 1.6, 0], firefly: [8, 1.8, 0], frost_cricket: [6, 1.2, 0], cave_spider: [6, 1.2, 0], golden_scarab: [6, 1.2, 0], glow_beetle: [6, 0.9, 0], ember_firefly: [7, 1.2, 0], moon_moth: [7, 1.2, 0], lantern_worm: [7, 1, 0], stone_woodlouse: [6, 0.6, 0], mushroom_caterpillar: [6, 0.6, 0], crystal_snail: [6, 0.6, 0] };
const ALL = ['glow_beetle', 'cave_spider', 'golden_scarab', 'frost_cricket', 'stone_woodlouse', 'mushroom_caterpillar', 'crystal_snail', 'lantern_worm', 'moon_moth', 'ember_firefly', 'butterfly', 'dragonfly', 'firefly'];
const kinds = names.length ? names : ALL;
const dir = resolve(OUT, 'bugs');
mkdirSync(dir, { recursive: true });

await run(async () => {
  for (const which of flags.old ? ['new', 'old'] : ['new']) {
    const p = await shotsPage(which === 'old' ? oldTree(flags.old) : undefined);
    for (const k of kinds) {
      const [secs, half, from] = LOOK[k] ?? [6, 0.95, 0];
      const shots = await p.call('bugFilm', k, secs, FPS, SIZE, half, from);
      const out = resolve(dir, `${k}-${which}`);
      rmSync(out, { recursive: true, force: true });
      mkdirSync(out);
      shots.forEach((s, i) => writeFileSync(resolve(out, `${String(i).padStart(4, '0')}.png`), png(s)));
      console.log(k, which, shots.length);
    }
    if (p.errors.length) console.log('page errors:', p.errors.slice(0, 3).join(' | '));
  }
});
