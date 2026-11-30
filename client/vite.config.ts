import { defineConfig, type Plugin } from 'vite';
import { resolve } from 'node:path';
import { existsSync, renameSync } from 'node:fs';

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

export default defineConfig({
  // Relative asset paths so the build runs on any web address.
  base: './',
  server: { host: true },
  plugins: [threeIsHome()],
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
