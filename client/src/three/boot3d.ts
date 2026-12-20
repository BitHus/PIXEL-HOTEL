// FIRST LOAD (coder 20 Dec, docs/NOTES.md FIRST LOAD): the 3D page's start script. It loads only what the title needs, shows the title,
// and fetches the game (main.ts and everything it wires) in the background while the player looks at the title. main.ts is unchanged:
// it repeats the same start calls (each runs once) and its runTitle3d() gets the title already on screen. A phone sees the title
// seconds sooner; the game code arrives during the title. Play tapped before the game code is in: the start-up look (three.html's
// night blue + candle dots) shows under the title's warm fade until it is.
import '../api/previewStorageInstall.ts';
// The UI skin and its fonts first, as in main.ts: the title's Play button and line use the game font (var(--font), ui.css).
import './styles3d.ts';
import { browserStorage } from '../api/saveStorage.ts';
import { audio3d } from './audio/audio3d.ts';
import { showBootError, webglAvailable } from './core/bootError.ts';
import { installButtonSpring } from './core/buttonSpring3d.ts';
import { prefixedStorage } from './core/storage3d.ts';
import { runTitle3d } from './title/title3d.ts';

let gameIn = false;
let waitDots: HTMLElement | null = null;

if (webglAvailable()) {
  // The same three calls as main.ts before its title (Play springs and buzzes; the title music wakes on the first tap).
  installButtonSpring();
  audio3d.start();
  audio3d.setPlace('title');
  runTitle3d()
    .then(() => {
      if (gameIn) return;
      waitDots = document.createElement('div');
      waitDots.id = 'boot-splash';
      waitDots.setAttribute('aria-hidden', 'true');
      waitDots.append(document.createElement('i'), document.createElement('i'), document.createElement('i'));
      document.body.appendChild(waitDots);
    })
    // A title that cannot start: main.ts gets the same failed promise and shows its error card.
    .catch(() => undefined);
}
import('./main.ts')
  .then(() => {
    gameIn = true;
    waitDots?.remove();
  })
  .catch((e: unknown) => {
    console.error('The game could not load', e);
    waitDots?.remove();
    showBootError(prefixedStorage(browserStorage()));
  });
