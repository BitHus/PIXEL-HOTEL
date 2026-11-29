import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  // Relative asset paths so the build runs on any web address.
  base: './',
  server: { host: true },
  // Sprite PNGs stay real files in dist (no data: URLs): docs/PLAN-SPRITES.md.
  // three.html = the 3D preview (owner 29 Nov: show progress live); the 2D game stays index.html.
  build: {
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        three: resolve(__dirname, 'three.html'),
      },
    },
  },
});
