// The geometry check from the command line (client/src/three/models/geometryCheck.ts): loose parts, holes, flicker, gaps, below the floor.
//   npm run model-check -- furniture:barrel dish mob:mimic     a model, or a whole family (furniture mob fish tool dish drink; all)
//   npm run model-check -- --file=client/src/three/x.ts --fn=buildX [--args='["id",1]'] [--base=floor|wall|none]     any factory
//     (it returns an Object3D or { root } / { group }, or fills the group it gets: write "$g" in --args at that place)
//   --only=hole,fight   --max=3 (lines per model, default 6)   --json
// Exit code 1 = findings, 2 = a model could not be built.
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { createServer } from 'vite';

const flags = {};
const names = [];
for (const a of process.argv.slice(2)) {
  const m = /^--([a-z]+)(?:=(.*))?$/s.exec(a);
  if (m) flags[m[1]] = m[2] ?? true;
  else names.push(a);
}
if (!names.length && !flags.file) {
  console.log('npm run model-check -- <family>[:id] ... | all | --file=<path> --fn=<name> [--args=<json>] [--base=floor|wall|none]');
  process.exit(2);
}
const root = resolve(fileURLToPath(import.meta.url), '../../client');
const vite = await createServer({ root, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
let bad = 0;
let broken = 0;
const json = [];
const show = (name, list, line) => {
  const found = flags.only ? list.filter((f) => flags.only.split(',').includes(f.check)) : list;
  if (!found.length) return;
  bad += found.length;
  if (flags.json) return void json.push({ model: name, findings: found });
  const max = Number(flags.max ?? 6);
  console.log(`\n${name}`);
  for (const f of found.slice(0, max)) console.log(`  ${line(f)}`);
  if (found.length > max) console.log(`  ... and ${found.length - max} more (--max=${found.length})`);
};
const attempt = (name, make) => {
  try {
    make();
  } catch (e) {
    broken++;
    console.error(`${name}: could not be built: ${e.message}`);
  }
};
let count = 0;
try {
  const { checkGeometry, findingLine } = await vite.ssrLoadModule('/src/three/models/geometryCheck.ts');
  if (flags.file) {
    const mod = await vite.ssrLoadModule(resolve(flags.file).replaceAll('\\', '/'));
    const { Group } = await vite.ssrLoadModule('three');
    const g = new Group();
    const args = JSON.parse(flags.args ?? '[]').map((a) => (a === '$g' ? g : a));
    count = 1;
    attempt(flags.fn, () => {
      if (typeof mod[flags.fn] !== 'function') throw new Error(`no export ${flags.fn}; there is: ${Object.keys(mod).join(', ')}`);
      const made = mod[flags.fn](...args);
      const model = [made, made?.root, made?.group, g].find((o) => o?.isObject3D);
      show(`${flags.fn}(${flags.args ?? ''})`, checkGeometry(model, { base: flags.base }), findingLine);
    });
  }
  if (names.length) {
    const { FAMILIES, modelFindings } = await vite.ssrLoadModule('/src/three/models/geometryFamilies.ts');
    for (const n of names.includes('all') ? Object.keys(FAMILIES) : names) {
      const [family, id] = n.split(':');
      if (!FAMILIES[family]) {
        broken++;
        console.error(`unknown family ${family}; there is: ${Object.keys(FAMILIES).join(' ')} (or use --file and --fn)`);
        continue;
      }
      for (const one of id ? [id] : FAMILIES[family].ids) {
        count++;
        attempt(`${family}:${one}`, () => show(`${family}:${one}`, modelFindings(family, one), findingLine));
      }
    }
  }
} finally {
  await vite.close();
}
if (flags.json) console.log(JSON.stringify(json, null, 1));
else console.log(`\n${count} model(s) checked, ${bad} finding(s)${broken ? `, ${broken} not built` : ''}`);
process.exit(broken ? 2 : bad ? 1 : 0);
