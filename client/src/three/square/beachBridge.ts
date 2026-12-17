import type { CameraRig } from '../core/cameraRig.ts';
import type * as THREE from 'three';
import type { GameAPI } from '@pixel-hotel/shared';
import type { Panels } from '../../ui/panels.ts';
import { el, textButton } from '../../ui/dom.ts';
import type { Look } from '../people/look3d.ts';

type Frame = (r: THREE.WebGLRenderer, dt: number, t: number, rig: CameraRig, night: boolean) => void;
export let beachFrame: Frame | null = null;

/** Keep the square mounted behind a solo trip. Use its renderer and the normal panel input lock. */
export function setupBeach(ui: HTMLElement, panels: Panels, api: GameAPI, look: () => Look, bagChanged: () => void, tavern: () => void) {
  const panel = el('div', 'shore-trip');
  panel.setAttribute('aria-label', 'South Beach');
  ui.append(panel);
  const closeHost = el('div');
  let generation = 0;
  let dispose: (() => void) | null = null;
  panels.add('beach', panel, () => {
    const current = ++generation;
    panel.replaceChildren(textButton('Back to town', () => panels.close()));
    void import('./beachPlay3d.ts').then(({ playBeach }) => {
      if (current !== generation || panels.open !== 'beach') return;
      const trip = playBeach(panel, api, look(), () => panels.close(), () => {
        if (current !== generation || panels.open !== 'beach') return;
        panels.close();
        tavern();
      }, bagChanged);
      beachFrame = (renderer, dt, t, rig, night) => {
        const paused = ui.classList.contains('inv3d-on') || !!ui.querySelector('.confirm-shade');
        if (panel.inert !== paused) {
          panel.inert = paused;
          if (!paused) trip.resume(look());
        }
        trip.frame(renderer, dt, t, rig, night);
      };
      dispose = trip.dispose;
    }).catch(() => {
      if (current === generation) panel.append(el('span', '', 'Beach unavailable. Try again.'));
    });
  }, () => {
    generation++;
    beachFrame = null;
    dispose?.();
    if (dispose) bagChanged();
    dispose = null;
    panel.inert = false;
    panel.replaceChildren();
    panel.hidden = true;
  }, closeHost);
  return () => panels.show('beach');
}
