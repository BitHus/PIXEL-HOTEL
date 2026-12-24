// ONE SHEET PER MODEL (client/src/three/shots/modelShot.ts): 8 angles, clay, raking light, old beside new, phone size, bag icon, the light of
// tavern / day / crypt, numbers with their limits, glow check and the model-check result.
//   npm run model-shot -- furniture:chair                                   family:id as in model-check (furniture mob fish tool dish drink)
//   ... --sheet=C:/.../blad.png --crop=100,4,520,196 [--views=front,side,back]     the outline over the drawing + overlap (one crop, views side by side, no text in it)
//   ... --file=client/src/three/x.ts --fn=buildX [--args='["id",1]'] [--base=floor|wall|none]     any other factory ("$g" = a group to fill)
//   --old=<commit>|none (default: the version before the last change of this model)   --light=tavern|day|crypt   --zoom=<phone zoom: tavern 0.7, else 1>   --budget=tris,calls,ms   --out=<png>
// Exit code 1 = something in red or orange, 2 = it could not be made.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { outFile, png, readArgs, ROOT, run, shotsPage } from './shot-lib.mjs';

const { flags, names } = readArgs(['sheet', 'crop', 'views', 'file', 'fn', 'args', 'base', 'old', 'light', 'zoom', 'budget', 'out']);
if (names.length !== 1 && !flags.file) {
  console.log('npm run model-shot -- <family:id> [--sheet=<png> --crop=x,y,w,h]   (one model at a time; more options: top of tools/model-shot.mjs)');
  process.exit(2);
}
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const tryGit = (...a) => {
  try {
    return git(...a);
  } catch {
    return '';
  }
};
/** Limits as the model tests have them (mobs.test.ts, bedchamber.test.ts and its family, toolTiers3d.test.ts); the ms are this tool's own (they swing by about 50 from run to run). */
const BUDGET = { furniture: [2400, 10, 300], mob: [1500, 40, 500], tool: [500, 4, 100], fish: [1500, 6, 150], dish: [800, 6, 100], drink: [800, 6, 100] };
const BOSS = { 'mob:bone_king': [3000, 40, 600], 'mob:last_pour': [6500, 40, 600] };

const ref = flags.file
  ? { file: `/${resolve(flags.file).replaceAll('\\', '/').split('/client/').pop()}`, fn: flags.fn, args: JSON.parse(flags.args ?? '[]'), base: flags.base }
  : { model: names[0] };
const [family, id] = (names[0] ?? ':').split(':');
const name = flags.file ? flags.fn : names[0];
const light = flags.light ?? (family === 'mob' ? 'crypt' : 'tavern');
const zoom = Number(flags.zoom ?? (light === 'tavern' ? 0.7 : 1));

/** The tree of an old commit under tools/out, with today's shots pages in it. The newest three stay. */
function oldTree(sha) {
  const all = resolve(ROOT, 'tools/out/shot-old');
  const dir = resolve(all, sha);
  if (!existsSync(resolve(dir, 'client/src'))) {
    mkdirSync(dir, { recursive: true });
    const tar = execFileSync('git', ['archive', sha, 'client/src', 'shared/src', 'shared/data', 'shared/package.json'], { cwd: ROOT, maxBuffer: 1 << 28 });
    execFileSync('tar', ['-xf', '-'], { cwd: dir, input: tar });
    for (const f of readdirSync(all).filter((d) => d !== sha).slice(0, -2)) rmSync(resolve(all, f), { recursive: true, force: true });
  }
  for (const f of ['client/three-shots.html', 'client/src/three/shots', 'client/src/three/models/geometryCheck.ts', 'client/src/three/models/geometryFamilies.ts']) cpSync(resolve(ROOT, f), resolve(dir, f), { recursive: true });
  return dir;
}

/** The commits to try as "the version before": what is committed now if the file has open changes, then before the last change of this function. */
function before(trace) {
  if (flags.old === 'none') return [];
  if (flags.old) return [flags.old];
  const out = [];
  for (const { file, fn } of trace.slice(0, 1)) {
    if (tryGit('status', '--porcelain', '--', file)) out.push('HEAD');
    const line = [`:function ${fn}[(<]:${file}`, `:const ${fn}[: ]:${file}`].map((q) => tryGit('log', '-s', '--format=%h', '-L', q)).find(Boolean) || tryGit('log', '--format=%h', '--', file);
    for (const sha of line.split('\n').filter(Boolean).slice(0, 2)) out.push(`${sha}^`);
  }
  return out.map((r) => tryGit('rev-parse', '--short', '--verify', r)).filter(Boolean);
}

await run(async () => {
  const at = Date.now();
  const p = await shotsPage();
  const cdp = await p.page.context().newCDPSession(p.page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const buildMs = await p.call('modelBuild', ref);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await p.go();
  const trace = await p.call('modelTrace', ref);
  const { frame, print } = await p.call('modelFrame', ref);

  let old;
  let note = '';
  for (const sha of before(trace)) {
    try {
      const q = await shotsPage(oldTree(sha));
      const shot = await q.call('modelOld', ref, frame, light, zoom, sha);
      await q.page.close();
      if (shot.print === print) {
        note = `zelfde vorm en kleur als ${sha}`;
        continue;
      }
      old = shot;
      note = '';
      break;
    } catch (e) {
      note = `oude versie ${sha} lukt niet: ${String(e.message).split('\n')[0].slice(0, 90)}`;
    }
  }
  if (!old && !note) note = 'geen vorige versie gevonden (--old=<commit>)';

  let crop;
  if (flags.sheet) {
    const src = sharp(resolve(flags.sheet));
    if (flags.crop) {
      const [left, top, width, height] = flags.crop.split(',').map(Number);
      src.extract({ left, top, width, height });
    }
    crop = `data:image/png;base64,${(await src.flatten({ background: '#ffffff' }).png().toBuffer()).toString('base64')}`;
  }

  // The icon the bag shows now, and the same icon baked from the model as it is (fx/iconBake.ts, nothing is written).
  const icons = [];
  if (id) {
    const file = resolve(ROOT, `client/src/assets/sprites/icons/${id}.png`);
    if (existsSync(file)) icons.push({ name: 'tasicoon nu', url: `data:image/png;base64,${readFileSync(file).toString('base64')}` });
    const q = await p.page.context().newPage();
    await q.goto(`${p.base}three-icons.html?${family === 'furniture' ? `set=furnall&ids=${id}` : `only=${encodeURIComponent(`icons/${id}.png`)}`}`);
    const baked = await q.waitForFunction(() => globalThis.__icons, null, { timeout: 60000 }).then((h) => h.jsonValue(), () => ({}));
    for (const sizes of Object.values(baked).slice(0, 1)) {
      const s = Object.keys(sizes).map(Number).sort((a, b) => a - b)[0];
      icons.push({ name: 'nieuw gebakken', url: sizes[s] });
    }
    await q.close();
  }

  const [tris, calls, ms] = flags.budget ? flags.budget.split(',').map(Number) : (BOSS[name] ?? BUDGET[family] ?? BUDGET.furniture);
  const r = await p.call('modelSheet', { ref, name, buildMs, light, zoom, budget: { tris, calls, ms }, crop, views: (flags.views ?? 'front,side,back').split(','), icons, old, note });
  const file = outFile(flags, `model-${name.replace(/\W+/g, '-')}.png`);
  writeFileSync(file, png(r.png));
  for (const l of r.lines) console.log(l.text);
  if (p.errors.length) console.log('page errors:', p.errors.slice(0, 3).join(' | '));
  console.log(`\n${file}   (${((Date.now() - at) / 1000).toFixed(0)} s)`);
  return r.bad ? 1 : 0;
});
