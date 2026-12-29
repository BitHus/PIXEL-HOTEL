import { build, defineConfig, type Plugin } from 'vite';
import { resolve } from 'node:path';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { posterHtml, stylesAfterPicture } from './startPicture.ts';
import { BLOCKY_DOLL_VARIANT } from './src/three/people/blocky/flag.ts';
import { VERSION_FILE, buildIdOf, versionInfoOf } from './src/pwa/pwaRules.ts';

// Owner 29 Nov: the 3D game replaces the 2D one. The build serves three.html as the start page
// (index.html) and the frozen 2D game under an unlisted name, for the team only.
// Dev server unchanged: / = 2D, /three.html = 3D.
export const TEAM_2D_PAGE = 'team-2d.html';
function threeIsHome(): Plugin {
  return {
    name: 'three-is-home',
    apply: 'build',
    enforce: 'post',
    closeBundle() {
      const dir = resolve(__dirname, "dist");
      const two = resolve(dir, "index.html");
      const three = resolve(dir, "three.html");
      if (!existsSync(two) || !existsSync(three)) return;
      renameSync(two, resolve(dir, TEAM_2D_PAGE));
      renameSync(three, two);
    },
  };
}

// THE START PICTURE (26 Dec): three.html carries a picture of the title inside itself and the style sheets come after it, so the browser
// paints it as soon as the page itself is in (startPicture.ts).
function posterPage(): Plugin {
  return {
    name: 'poster-page',
    transformIndexHtml: {
      order: 'post',
      handler: (html, ctx) => (ctx.filename.replace(/\\/g, '/').endsWith('/three.html') ? stylesAfterPicture(posterHtml(html, resolve(__dirname, 'src/assets'))) : html),
    },
  };
}

// A1 INSTALLABLE APP (PWA, NOTES "PWA"): after the pages are written, builds src/pwa/sw.ts to dist/sw.js (one classic script) with
// the build id and the precache list filled in. The list = the start page + everything the 3D page can load (its chunks, also the
// lazy ones, their styles, fonts and pictures), so an installed game runs offline and a running game never misses a file of its own
// version after a deploy. The id is a hash of those hashed names + the start page: the same build gives a byte-identical sw.js.
// The 2D team page and voxel.html are not precached. The manifest and icons are plain files in public/.
function pwaWorker(): Plugin {
  let files: string[] = [];
  return {
    name: 'pwa-worker',
    apply: 'build',
    enforce: 'post',
    writeBundle(_options, bundle) {
      const entry = Object.values(bundle).find((c) => c.type === 'chunk' && c.isEntry && (c.facadeModuleId ?? '').replace(/\\/g, '/').endsWith('/three.html'));
      if (!entry) return;
      const seen = new Set<string>();
      const walk = (name: string): void => {
        if (seen.has(name)) return;
        seen.add(name);
        const c = bundle[name];
        if (!c || c.type !== 'chunk') return;
        for (const n of [...c.imports, ...c.dynamicImports]) walk(n);
        const meta = (c as { viteMetadata?: { importedAssets?: Set<string>; importedCss?: Set<string> } }).viteMetadata;
        for (const n of [...(meta?.importedAssets ?? []), ...(meta?.importedCss ?? [])]) seen.add(n);
      };
      walk(entry.fileName);
      // the detailed doll's cloth picture (180 KB): only while that doll is the live one
      const unused = (n: string): boolean => (BLOCKY_DOLL_VARIANT as string) !== 'E' && n.includes('doll-detail');
      files = [...seen].filter((n) => bundle[n] !== undefined && !unused(n)).sort();
    },
    async closeBundle() {
      const dir = resolve(__dirname, 'dist');
      const home = resolve(dir, 'index.html'); // three.html, renamed by three-is-home (listed before this plugin)
      if (files.length === 0 || !existsSync(home)) return;
      const html = readFileSync(home, 'utf8');
      // The files the start page itself names (favicons, preloads, styles) join the list.
      const named = [...html.matchAll(/(?:href|src)="\.\/(assets\/[^"]+)"/g)].map((m) => m[1]!);
      const precache = ['', ...new Set([...files, ...named])].sort();
      const id = buildIdOf([...precache, html]);
      writeFileSync(home, html.replace('</head>', `<meta name="pb-build" content="${id}"></head>`));
      await build({
        configFile: false,
        root: __dirname,
        publicDir: false,
        logLevel: 'warn',
        define: { __PWA_BUILD_ID__: JSON.stringify(id), __PWA_PRECACHE__: JSON.stringify(precache) },
        build: {
          outDir: dir,
          emptyOutDir: false,
          copyPublicDir: false,
          lib: { entry: resolve(__dirname, 'src/pwa/sw.ts'), formats: ['iife'], name: 'pocketbarrelSw', fileName: () => 'sw.js' },
        },
      });
      // U1: version.json beside sw.js = the build id + the newest Quill letters; the 'New version' chip names the newest one.
      const letters = (JSON.parse(readFileSync(resolve(__dirname, '../shared/data/updateLetters.json'), 'utf8')) as { letters: { id: string; title: string }[] }).letters;
      writeFileSync(resolve(dir, VERSION_FILE), `${JSON.stringify(versionInfoOf(id, letters))}\n`);
      console.log(`pwa: sw.js build ${id}, ${precache.length} files to precache`);
    },
  };
}

export default defineConfig({
  // Relative asset paths so the build runs on any web address.
  base: './',
  server: { host: true },
  plugins: [posterPage(), threeIsHome(), pwaWorker()],
  // Sprite PNGs stay real files in dist (no data: URLs): docs/PLAN-SPRITES.md.
  build: {
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        three: resolve(__dirname, 'three.html'),
        voxel: resolve(__dirname, 'voxel.html'),
      },
    },
  },
});
