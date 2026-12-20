// FIRST LOAD (coder 20 Dec): the 3D page starts with the small boot3d.ts and fetches the game (main.ts) by a dynamic import, so the
// title shows before the game's code is in. A static import of main.ts (or the page pointing at main.ts again) would quietly undo that.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const read = (rel: string): string => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

describe('first load split', () => {
  it('three.html starts the boot script, not the game', () => {
    const html = read('../../three.html');
    expect(html).toContain('src="./src/three/boot3d.ts"');
    expect(html).not.toContain('src="./src/three/main.ts"');
  });

  it('boot3d.ts loads the game only by a dynamic import', () => {
    const boot = read('./boot3d.ts');
    expect(boot).toMatch(/import\('\.\/main\.ts'\)/);
    expect(boot).not.toMatch(/from '\.\/main\.ts'/);
    expect(boot).not.toMatch(/^import '\.\/main\.ts'/m);
  });

  it('the shared rules package is free of import side effects (the bundler keeps only the rules a chunk uses)', () => {
    const pkg = JSON.parse(read('../../../shared/package.json')) as { sideEffects?: unknown };
    expect(pkg.sideEffects).toBe(false);
  });
});
