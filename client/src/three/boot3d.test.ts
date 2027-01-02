// FIRST LOAD (coder 20 Dec): the 3D page starts with the small boot3d.ts and fetches the game (main.ts) by a dynamic import, so the
// title shows before the game's code is in. A static import of main.ts (or the page pointing at main.ts again) would quietly undo that.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { posterHtml, stylesAfterPicture } from '../../startPicture.ts';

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

  it('no Three.js and no 3D title in the start script: they come in behind the game', () => {
    for (const f of ['./boot3d.ts', './title/titleFlow.ts', './title/titlePlan.ts', './title/titleSound.ts', './charMaker/earlyMaker3d.ts', './core/buttonSpring3d.ts', './core/quality3d.ts', './core/qualityStage3d.ts']) {
      expect(read(f), f).not.toMatch(/^import (?!type).*from '(three|[^']*(title3d|kit)\.ts)'/m);
    }
    expect(read('./main.ts')).not.toMatch(/from '[^']*(title3d|photo3d|farmScene)\.ts'/);
  });

  it('the files the moving title used to bring along are fetched once the game is in', () => {
    expect(read('./boot3d.ts')).toMatch(/game\.then\(\(\) => \{\s*gameIn\(\);\s*if \(!titleSkipped\(\)\) fetchNext\(\);/);
  });

  it('Play takes taps inside the start picture, which takes none itself (the photo title)', () => {
    expect(read('../../three.html')).toMatch(/#boot-splash \{[^}]*pointer-events: none/);
    expect(read('./title/title3d.css')).toMatch(/\.title3d-play \{[^}]*pointer-events: auto/);
  });

  it('starts drawing without a furniture download barrier and listens for both replacements', () => {
    const main = read('./main.ts');
    expect(main).not.toMatch(/loadPlaygroundFurniture|loadShowpiece|LATE_FURNITURE_MS/);
    for (const event of ['onPlaygroundFurniture', 'onShowpiece']) expect(main).toContain(event + '(() => view.redrawLate())');
  });

  it('the shared rules package is free of import side effects (the bundler keeps only the rules a chunk uses)', () => {
    const pkg = JSON.parse(read('../../../shared/package.json')) as { sideEffects?: unknown };
    expect(pkg.sideEffects).toBe(false);
  });
});

describe('the start picture (26 Dec)', () => {
  const assets = fileURLToPath(new URL('../assets', import.meta.url));

  it('stands in the page itself, before any script or style sheet has to come in', () => {
    const built = '<head>\n  <link rel="stylesheet" crossorigin href="./assets/a.css">\n</head>';
    const page = stylesAfterPicture(posterHtml(read('../../three.html').replace('</head>', () => built.slice(7)), assets));
    const splash = page.indexOf('id="boot-splash"');
    expect(splash).toBeGreaterThan(0);
    expect(page.slice(0, splash).match(/data:image\/webp;base64,/g)).toHaveLength(3); // the town in summer and in snow, and the title's scene
    expect(page.slice(0, splash)).not.toContain('rel="stylesheet"');
    expect(page.match(/rel="stylesheet"/g)).toHaveLength(2); // style.css and the built one, both after the picture
    expect(page.indexOf('a.css')).toBeGreaterThan(splash);
    expect(page).not.toContain('<!--start-picture');
  });

  it('offers Play before the module and leaves the wide pictures to the wide layout', () => {
    const page = posterHtml(read('../../three.html'), assets);
    expect(page).toContain('<button id="boot-play"');
    expect(page).toContain('play.onclick=()=>{play.disabled=true}');
    expect(page.indexOf('play.onclick=')).toBeLessThan(page.indexOf('src="./src/three/boot3d.ts"'));
    expect(page.match(/data:image\/webp;base64,/g)).toHaveLength(3);
    const wide = page.slice(page.indexOf('@media (min-aspect-ratio: 5/4)'), page.indexOf('@keyframes boot-dot'));
    for (const f of ['poster_wide', 'town_wide', 'town_wide_snow']) expect(wide).toContain(`${f}.webp`);
  });

  it('knows the season before it paints', () => {
    const page = posterHtml(read('../../three.html'), assets);
    expect(page.indexOf("toggle('snow-month'")).toBeLessThan(page.indexOf('id="boot-splash"'));
    expect(page).toContain('.snow-month{--town:');
  });

  it('stays small: a phone waits for the whole page before its scripts run', () => {
    expect(posterHtml(read('../../three.html'), assets).length).toBeLessThan(90_000);
  });

  it('the title brings no sound code, error card or save rules along: they load behind it', () => {
    for (const f of ['./boot3d.ts', './title/titleFlow.ts', './title/title3d.ts', './title/titleSound.ts', './title/introText.ts', './core/webglCheck.ts']) {
      expect(read(f), f).not.toMatch(/from '[^']*(audio3d|bootError|introCopy|safeLoad)\.ts'/);
    }
  });
});
