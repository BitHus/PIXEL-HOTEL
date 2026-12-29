// ONE COMMAND FROM A MESHY OR BLENDER FILE TO THE GAME (29 Dec). Blender (headless) makes one light GLB per set, this writes the furniture and order rows,
// and says what is left to do by hand. Example of a spec: art-src/models/colour-sets.json. Next: npm run model-review, npm run model-icons.
//   npm run model-import -- <spec.json> [set ...]      only what changed since last time; --all = everything; --rows = only the rows, no Blender
// A spec: src (folder of the raw files), picture (px, 640), furniture + recipes (the two JSON files to write), sets { <set id>: { file, pieces } }.
// A piece, in this order of need:
//   node          its name in the file (leave out when the file holds one thing)      file   when it has a file of its own
//   dolls | high | wide | deep   ONE size: height in dolls, or in cells               tris   most triangles (small 500 to 800, big 1000 to 1200)
//   wall          hangs on the wall                                                  onTop  may stand on a table
//   name, rank, icon [shape, colour ...], color (palette number of the stand-in box), inputs { material: n }, use + light for a lamp
//   what it repairs: straight [x, y, z degrees], slim [from this share of its depth, what is left], level (foot and lid), mirror (front share, twice)
//   what lives: glow { hue [from, to], full, light, x y z [from, to] }, turn { cut 'y<.355', axle [x, y, z], lid }, flames [[x, y, z]], wicks n,
//                 shine [middle x, y, z, radius] for a glass ball
//   (shares of its own box: x left to right, y front to back, z up)
// By itself: middle on the origin, feet on the floor or back on the wall, loose crumbs off, one picture, colours lighter for candlelight (tone [.72, 1.1]).
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { waitForTurn } from './queue.mjs';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..');
const args = process.argv.slice(2);
const flag = (n) => args.includes(`--${n}`);
const [file, ...only] = args.filter((a) => !a.startsWith('--'));
if (!file) {
  console.log('npm run model-import -- <spec.json> [set ...] [--all] [--rows]   (the words of a spec: top of tools/model-import.mjs)');
  process.exit(2);
}
const spec = JSON.parse(readFileSync(resolve(ROOT, file), 'utf8'));
const faults = [];
const RANKS = { common: [8, 2], rare: [25, 3], ultra_rare: [60, 4], legendary: [120, 6] }; // baseValue, appeal
for (const [set, { file: whole, pieces }] of Object.entries(spec.sets)) {
  for (const [id, p] of Object.entries(pieces)) {
    if (!/^[a-z][a-z0-9_]*$/.test(id)) faults.push(`${id}: an id has only small letters, numbers and _`);
    if (['dolls', 'high', 'wide', 'deep'].filter((k) => p[k]).length !== 1) faults.push(`${id}: give one size (dolls, high, wide or deep)`);
    if (!p.tris) faults.push(`${id}: tris is missing`);
    if (!RANKS[p.rank]) faults.push(`${id}: no rank ${p.rank}`);
    if (!existsSync(spec.src + (p.file ?? whole))) faults.push(`${set}: no file ${spec.src}${p.file ?? whole}`);
  }
}
if (faults.length) {
  console.error([...new Set(faults)].join('\n'));
  process.exit(2);
}

// What came out last time (sizes) and from what: a set that did not change is not built again.
const memo = resolve(ROOT, spec.furniture ? `${file.replace(/\.json$/, '')}.built.json` : 'tools/out/built.json');
const built = existsSync(memo) ? JSON.parse(readFileSync(memo, 'utf8')) : {};
const script = resolve(ROOT, 'tools/blender/import_models.py');
const LOOKS = ['name', 'rank', 'icon', 'color', 'inputs', 'use', 'light', 'onTop'];
const print = (set) => {
  const { file: whole, pieces } = spec.sets[set];
  const shape = Object.entries(pieces).map(([id, p]) => [id, Object.fromEntries(Object.entries(p).filter(([k]) => !LOOKS.includes(k))), statSync(spec.src + (p.file ?? whole)).size]);
  return createHash('sha1').update(JSON.stringify([shape, spec.picture, spec.tone, spec.quality, spec.pack])).update(readFileSync(script, 'utf8').replaceAll('\r', '')).digest('hex').slice(0, 12);
};
const models = resolve(ROOT, 'client/src/assets/models');
const todo = flag('rows') ? [] : Object.keys(spec.sets).filter((s) => (only.length ? only.includes(s) : flag('all') || built[s]?.print !== print(s) || !existsSync(`${models}/set-${s}.glb`)));

function blender() {
  if (process.env.BLENDER) return process.env.BLENDER;
  const dir = 'C:/Program Files/Blender Foundation';
  const v = existsSync(dir) ? readdirSync(dir).filter((d) => existsSync(`${dir}/${d}/blender.exe`)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).pop() : null;
  return v ? `${dir}/${v}/blender.exe` : 'blender';
}
let bad = 0;
if (todo.length) {
  waitForTurn();
  const lines = [];
  const code = await new Promise((done) => {
    const p = spawn(blender(), ['-b', '--threads', '4', '--python-exit-code', '3', '--python', script, '--', resolve(ROOT, file), models, ...todo]);
    let rest = '';
    let all = '';
    const take = (d) => {
      all = (all + d).slice(-6000);
      const l = (rest + d).split(/\r?\n/);
      rest = l.pop();
      for (const s of l.filter((x) => x.startsWith('IMPORT '))) {
        lines.push(s.slice(7));
        if (!s.startsWith('IMPORT PIECE')) console.log(s.slice(7));
      }
    };
    p.stdout.on('data', take);
    p.stderr.on('data', take);
    p.on('error', (e) => { console.error(String(e)); done(9); });
    p.on('close', (c) => { if (c) console.error(all); done(c); });
  });
  if (code) process.exit(2);
  for (const set of todo) built[set] = { print: print(set), kb: Math.round(statSync(`${models}/set-${set}.glb`).size / 1024), pieces: {} };
  for (const l of lines.filter((x) => x.startsWith('PIECE '))) {
    const p = JSON.parse(l.slice(6));
    const set = todo.find((s) => spec.sets[s].pieces[p.id]);
    built[set].pieces[p.id] = { size: p.size, top: p.top, tris: p.tris, flames: p.flames };
  }
  bad = lines.filter((l) => l.startsWith('FAULT')).length;
  writeFileSync(memo, `${JSON.stringify(built, null, 1)}\n`);
}

// The rows of the shop and the Workshop, from the sizes that really came out.
const furniture = [];
const recipes = [];
for (const [set, { pieces }] of Object.entries(spec.sets)) {
  const ids = Object.keys(pieces);
  for (const [id, p] of Object.entries(pieces)) {
    const m = built[set]?.pieces[id];
    if (!m) continue;
    const [w, d] = m.size;
    const cells = (q) => Math.ceil(q - 0.02) * 32;
    const [tw, td] = p.wall ? [cells(w), 4] : [cells(w), cells(d)];
    const bw = Math.min(tw, Math.round(w * 32));
    const bd = Math.min(td, Math.round(d * 32));
    const box = p.wall ? { dx: -(bw >> 1), dy: 0, w: bw, d: 4, z: 8, h: Math.round(m.top * 32) - 8, color: p.color } : { dx: -(bw >> 1), dy: -((td - bd) >> 1), w: bw, d: bd, z: 0, h: Math.round(m.top * 32), color: p.color };
    const height = -box.dy + box.z + box.h + box.d;
    const free = p.wall || (tw === 32 && td === 32 && (p.onTop || height <= 49)); // shared/src/placeFreeRule.ts
    const [baseValue, appeal] = RANKS[p.rank];
    furniture.push({
      category: 'home_furniture', theme: 'tavern', placeIn: 'both', blocks: !p.wall, sittable: false, surface: false, onSurface: !!p.onTop, wall: !!p.wall, ...(free ? { placeFree: true } : {}),
      facings: free ? ['down'] : ['down', 'right', 'up', 'left'], standPoint: { dx: 0, dy: 24 }, seats: [], inCatalog: false,
      id, name: p.name, appeal, w: tw, d: td, height, ...(p.use ? { use: p.use } : {}), ...(p.light ? { light: p.light } : {}), baseValue, rank: p.rank,
      icon: { shape: p.icon[0], colors: p.icon.slice(1) }, art: { boxes: [box] }, ...(p.onTop ? { freeOnSurface: true } : {}),
    });
    const last = id === ids.at(-1);
    recipes.push({ id, makes: id, makesKind: 'furniture', station: 'order', ...(last && ids.length > 2 ? { needsSet: ids.length - 1 } : {}), inputs: p.inputs });
  }
}
const write = (path, rows) => {
  if (!path || !rows.length) return;
  mkdirSync(dirname(resolve(ROOT, path)), { recursive: true });
  writeFileSync(resolve(ROOT, path), `[\n${rows.map((r) => `  ${JSON.stringify(r)}`).join(',\n')}\n]\n`);
};
write(spec.furniture, furniture);
write(spec.recipes, recipes);

// The size table, and what no tool may decide for you.
const all = Object.entries(spec.sets).flatMap(([s, { pieces }]) => Object.keys(pieces).map((id) => [id, built[s]?.pieces[id]]));
for (const [id, m] of all) if (m) console.log(`${id.padEnd(24)} ${(m.top / 1.3).toFixed(2)} dolls | w ${m.size[0].toFixed(2)} d ${m.size[1].toFixed(2)} h ${m.size[2].toFixed(2)} | ${Object.entries(m.tris).map(([k, n]) => `${k.replace('_', '')} ${n}`).join(', ')}${m.flames ? `, flames ${m.flames}` : ''}`);
console.log(Object.entries(built).map(([s, b]) => `set-${s}.glb ${b.kb} KB`).join(', '));
const read = (f) => readFileSync(resolve(ROOT, f), 'utf8');
const more = read('shared/src/moreItems.ts');
const left = [];
for (const [s, { pieces }] of Object.entries(spec.sets)) {
  const lost = Object.keys(pieces).filter((id) => !more.includes(`'${id}'`));
  if (lost.length) left.push(`shared/src/moreItems.ts   export const ${s.toUpperCase()}_PIECES: readonly string[] = [${Object.keys(pieces).map((id) => `'${id}'`).join(', ')}];\n                          ITEM_SETS + ItemSet.id: { id: '${s}', name: '...', text: '...', source: 'Order at the Workshop', pieces: ${s.toUpperCase()}_PIECES },`);
}
for (const [f, path] of [['shared/src/furniture.ts', spec.furniture], ['shared/src/crafting.ts', spec.recipes]]) if (path && !read(f).includes(path.split('/').pop())) left.push(`${f}   import and spread ${path}`);
const save = read('shared/src/saveIds.test.ts');
const ver = /SAVE_VERSION = (\d+)/.exec(read('shared/src/config/player.ts'))?.[1];
if (left.length) left.push(`SAVE ${ver} + 1: config/player.ts, save.ts (no-op migration), saveIds.test.ts (fingerprint + a load test)${save.includes(`${ver}:`) ? '' : ' (this version has no fingerprint yet)'}`);
const moves = Object.values(spec.sets).flatMap(({ pieces }) => Object.entries(pieces)).filter(([id, p]) => p.turn && !read('client/src/three/models/showpieces.ts').includes(id)).map(([id]) => id);
if (moves.length) left.push(`client/src/three/models/showpieces.ts   MOVES: how ${moves.join(', ')} moves`);
console.log(left.length ? `\nBY HAND:\n${left.join('\n')}` : '\nNothing left to register.');
console.log(`Next: npm run model-review -- --spec=${file}   then   npm run model-icons -- --spec=${file}`);
process.exit(bad ? 1 : 0);
