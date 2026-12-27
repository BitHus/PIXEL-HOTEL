// Shared by tools/model-shot.mjs and tools/anim-shot.mjs: arguments, one Vite server on 127.0.0.1 and one GPU browser, both closed at the end.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

export const ROOT = resolve(fileURLToPath(import.meta.url), '../..');
/** Results (git leaves tools/out alone). */
export const OUT = resolve(ROOT, 'tools/out/shots');
mkdirSync(OUT, { recursive: true });

/** --name=value or a bare --name (true); the rest in order. */
export function readArgs(known) {
  const flags = {};
  const names = [];
  for (const a of process.argv.slice(2)) {
    const m = /^--([a-z]+)(?:=(.*))?$/s.exec(a);
    if (!m) names.push(a);
    else if (known.includes(m[1])) flags[m[1]] = m[2] ?? true;
    else {
      console.error(`unknown option --${m[1]}; there is: ${known.map((k) => `--${k}`).join(' ')}`);
      process.exit(2);
    }
  }
  return { flags, names };
}

export function outFile(flags, fallback) {
  const f = resolve(flags.out ?? resolve(OUT, fallback));
  mkdirSync(dirname(f), { recursive: true });
  return f;
}

/** The tree of an old commit under tools/out, with today's shots pages in it. The newest three stay. */
export function oldTree(sha) {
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

const open = [];
let browser = null;
export async function closeAll() {
  await browser?.close();
  for (const v of open.splice(0)) await v.close();
}

/** Serves a tree (this one, or an old one under tools/out) and opens the shots page in it. */
export async function shotsPage(root = ROOT) {
  const vite = await createServer({
    root: resolve(root, 'client'),
    configFile: false,
    logLevel: 'error',
    // Dependencies of this tree only, no shared cache, no watching; an old tree uses its OWN shared rules.
    cacheDir: resolve(root, 'tools/out/vite-shots'),
    resolve: { alias: { '@pixel-hotel/shared': resolve(root, 'shared/src/index.ts') } },
    server: { host: '127.0.0.1', port: 5600, hmr: false, ws: false, watch: null, fs: { strict: false } },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  open.push(vite);
  await vite.listen();
  const base = vite.resolvedUrls.local[0];
  browser ??= await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 360, height: 780 } })).newPage();
  page.setDefaultTimeout(180000);
  const errors = [];
  page.on('pageerror', (e) => /Vite server|@vite/.test(`${e.message}${e.stack}`) || errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/WebSocket|@?vite/i.test(m.text()) && errors.push(m.text().slice(0, 600)));
  const go = async () => {
    await page.goto(`${base}three-shots.html?quality=high`, { waitUntil: 'load' });
    await page.waitForFunction(() => globalThis.__shots, null, { timeout: 120000 }).catch(() => {
      throw new Error(`the shots page did not start: ${errors.slice(0, 3).join(' | ')}`);
    });
  };
  await go();
  /** Runs one of the page's jobs (shots/shotsPage.ts). */
  const call = (name, ...args) => page.evaluate(([n, a]) => globalThis.__shots[n](...a), [name, args]);
  return { page, base, go, call, errors };
}

export async function run(main) {
  let code = 0;
  try {
    code = (await main()) ?? 0;
  } catch (e) {
    console.error(String(e.message ?? e).split('\n    at ')[0].replace(/^page\.evaluate: (Error: )?/, ''));
    code = 2;
  } finally {
    await closeAll();
  }
  process.exit(code);
}
export const png = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
