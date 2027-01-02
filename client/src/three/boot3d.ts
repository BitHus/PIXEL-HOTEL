// FIRST LOAD (coder 20 Dec, 2nd round 26 Dec, docs/NOTES.md FIRST LOAD): the 3D page's start script. three.html already shows a picture of the
// title (no script needed); this small one (no Three.js in it, 2 Jan) asks for the game first (main.ts and everything it wires), then for the
// sound and, where that holds nothing up, the moving 3D title (title/titleFlow.ts). main.ts repeats the same start calls (each runs once)
// and its runTitle3d() gets the title already on screen. Play tapped before the game code is in: the title stays, with the candle dots.
import '../api/previewStorageInstall.ts';
// The UI skin and its fonts first, as in main.ts: the title's Play button and line use the game font (var(--font), ui.css).
import './styles3d.ts';
import { pageSearch } from '../api/pageQuery.ts';
import { browserStorage } from '../api/saveStorage.ts';
import { openEarlyMaker } from './charMaker/earlyMaker3d.ts';
import { installButtonSpring } from './core/buttonSpring3d.ts';
import { freshDevice } from './core/freshDevice.ts';
import { prefixedStorage } from './core/storage3d.ts';
import { webglAvailable } from './core/webglCheck.ts';
import { runTitle3d, titleSkipped } from './title/titleFlow.ts';
import { loadTitleSound } from './title/titleSound.ts';

let gameIn: () => void = () => {};
const ready = new Promise<void>((ok) => (gameIn = ok));

// The game is asked for BEFORE the title: on a slow line what is asked first comes in first.
// The error card first: it must be there when the big download fails.
const card = import('./core/bootError.ts').catch(() => null);
// FIRST LOAD 6 (28 Dec): on a device without a save the character maker's code comes before the rest, and Play waits only for that. The game
// comes in while the player picks clothes; main.ts still checks the save itself (charMaker/earlyMaker3d.ts). Without that code: the usual start.
const ui = document.getElementById('ui');
const maker = ui && webglAvailable() && !titleSkipped() && freshDevice(() => window.localStorage, pageSearch()) ? import('./charMaker/charMaker3d.ts').catch(() => null) : null;
const game = maker ? maker.then(() => import('./main.ts')) : import('./main.ts');
loadTitleSound().catch(() => undefined); // main.ts brings the same sound code: without it that load fails too and shows the card

if (webglAvailable()) {
  installButtonSpring(); // Play springs and buzzes, as in main.ts
  let makerCode: Awaited<typeof maker> = null;
  const playable: Promise<unknown> = maker ? maker.then<unknown>((code) => (makerCode = code) ?? ready) : ready;
  // A title that cannot start: main.ts gets the same failed promise and shows its error card.
  runTitle3d(document.body, playable).then(() => {
    if (makerCode && ui) openEarlyMaker(makerCode.runCharMaker3d, ui);
  }).catch(() => undefined);
}
// The doll's fabric and the guide frog, which the moving title brings along: after the photo title they come in now, while the phone builds the
// first room and the line is free (FIRST LOAD 7). Already here = the browser's own copy.
const nextFiles = [new URL('./people/rugged/doll-detail.webp', import.meta.url).href, new URL('../assets/models/guide-frog.glb', import.meta.url).href];
const fetchNext = (): void => nextFiles.forEach((url) => void fetch(url, { priority: 'low' }).catch(() => undefined));

game.then(() => {
  gameIn();
  if (!titleSkipped()) fetchNext();
}).catch(async (e: unknown) => {
  console.error('The game could not load', e);
  const errors = await card;
  if (errors) errors.showBootError(prefixedStorage(browserStorage()));
  else plainCard();
});

/** The line dropped before even the error card was in: the plainest card, with nothing to load. The save is untouched. */
function plainCard(): void {
  const box = document.createElement('div');
  box.id = 'boot-error';
  box.setAttribute('role', 'alert');
  box.style.cssText = 'position:fixed;inset:0;z-index:1000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;background:#181425;color:#ead4aa;font:16px/1.4 system-ui,sans-serif;text-align:center';
  const p = document.createElement('p');
  p.textContent = 'The game could not load. Check your connection and try again. Your save is safe.';
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = 'Try again';
  b.style.cssText = 'min-height:48px;padding:8px 24px;border:2px solid #b86f50;border-radius:8px;background:#3e2731;color:#ead4aa;font:inherit';
  b.addEventListener('click', () => location.reload());
  box.append(p, b);
  document.body.append(box);
}
