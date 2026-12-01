// SAFE LOAD (1 Dec 2026): the screen shown when the 3D game cannot start (never a blank page). Plain DOM with its own styles, so it
// works whatever failed. It offers: try again, load the automatic backup, download the save, and (asked twice) a new game. The save
// that is replaced is always copied away first (api/safeLoad.ts replaceSave); when that fails, nothing changes.

import { createNewPlayer, SAVE_BACKUP_KEY, toSaveText } from '@pixel-hotel/shared';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { canUseBackup, replaceSave, savedText } from '../../api/safeLoad.ts';

export const BOOT_ERROR_TITLE = 'The game could not start';
export const BOOT_ERROR_TEXT = 'Something went wrong while opening your game. Your save is still on this device. Try again first.';
const NOT_CHANGED = 'That did not work: there is no room to keep your current save, or storage is blocked. Nothing was changed.';

export function showBootError(storage: SaveStorage, parent: HTMLElement = document.body): void {
  const screen = document.createElement('div');
  screen.id = 'boot-error';
  screen.setAttribute('role', 'alert');
  screen.style.cssText = 'position:fixed;inset:0;z-index:1000;overflow:auto;display:flex;background:#181425;color:#ead4aa;font-family:var(--font, system-ui),sans-serif;pointer-events:auto';
  const box = document.createElement('div');
  box.style.cssText = 'margin:auto;max-width:420px;width:100%;box-sizing:border-box;padding:24px 16px;display:flex;flex-direction:column;gap:12px;text-align:center';
  const line = (tag: 'h1' | 'p', text: string): HTMLElement => {
    const e = document.createElement(tag);
    e.textContent = text;
    e.style.cssText = `margin:0;font-size:${tag === 'h1' ? 22 : 16}px;line-height:1.4`;
    return e;
  };
  const status = line('p', '');
  const button = (text: string, on: (b: HTMLButtonElement) => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.style.cssText = 'min-height:48px;padding:8px 12px;border:2px solid #b86f50;border-radius:8px;background:#3e2731;color:#ead4aa;font:inherit;font-size:16px;cursor:pointer';
    b.addEventListener('click', () => on(b));
    return b;
  };
  const swapTo = (text: string): void => {
    if (replaceSave(storage, text)) location.reload();
    else status.textContent = NOT_CHANGED;
  };
  box.append(line('h1', BOOT_ERROR_TITLE), line('p', BOOT_ERROR_TEXT), button('Try again', () => location.reload()));
  if (canUseBackup(storage)) box.append(button('Load the automatic backup', () => swapTo(storage.get(SAVE_BACKUP_KEY)!)));
  if (savedText(storage) !== null) {
    box.append(
      button('Download my save', () => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([savedText(storage) ?? ''], { type: 'application/json' }));
        a.download = 'pocketbarrel-save.json';
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }),
    );
    let sure = false;
    box.append(
      button('Start a new game', (b) => {
        if (!sure) {
          sure = true;
          b.textContent = 'Tap again for a new game (the old save is kept)';
          return;
        }
        swapTo(toSaveText(createNewPlayer(undefined, Date.now()), Date.now()));
      }),
    );
  }
  box.append(status);
  screen.append(box);
  parent.append(screen);
}

// NO WEBGL (code-health slice 6, 1.4): the card when the browser cannot draw the 3D game at all. The save is untouched.
export const NO_WEBGL_TITLE = 'This device cannot draw the game';
export const NO_WEBGL_TEXT = 'The game needs WebGL, and this browser does not offer it right now. Your save is safe. Try another browser, turn on hardware acceleration, or try again.';

/** True when a WebGL context can be made (a throwaway canvas). */
export function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') ?? c.getContext('webgl');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}

export function showNoWebgl(parent: HTMLElement = document.body): void {
  const screen = document.createElement('div');
  screen.id = 'no-webgl';
  screen.setAttribute('role', 'alert');
  screen.style.cssText = 'position:fixed;inset:0;z-index:1000;overflow:auto;display:flex;background:#181425;color:#ead4aa;font-family:var(--font, system-ui),sans-serif;pointer-events:auto';
  const box = document.createElement('div');
  box.style.cssText = 'margin:auto;max-width:420px;width:100%;box-sizing:border-box;padding:24px 16px;display:flex;flex-direction:column;gap:12px;text-align:center';
  const h = document.createElement('h1');
  h.textContent = NO_WEBGL_TITLE;
  h.style.cssText = 'margin:0;font-size:22px;line-height:1.4';
  const p = document.createElement('p');
  p.textContent = NO_WEBGL_TEXT;
  p.style.cssText = 'margin:0;font-size:16px;line-height:1.4';
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = 'Try again';
  b.style.cssText = 'min-height:48px;padding:8px 12px;border:2px solid #b86f50;border-radius:8px;background:#3e2731;color:#ead4aa;font:inherit;font-size:16px;cursor:pointer';
  b.addEventListener('click', () => location.reload());
  box.append(h, p, b);
  screen.append(box);
  parent.append(screen);
}
