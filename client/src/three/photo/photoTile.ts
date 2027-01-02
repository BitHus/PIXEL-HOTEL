// PHOTO MODE'S MENU TILE (2 Jan): the overlay, the shot and the snapshots (photo3d.ts) come in at the first tap on it. No rules here.
import { PLACE_LOAD_FAILED } from '../core/lazyPart.ts';
import type { Photo3d, Photo3dHooks } from './photo3d.ts';

export const PHOTO_LOAD_FAILED = PLACE_LOAD_FAILED.replace('That place', 'The camera');

type PhotoCode = { setupPhoto3d(h: Photo3dHooks): Photo3d };

export interface PhotoTileHooks extends Photo3dHooks {
  addToMenu(icon: 'photo', label: string, title: string, on: () => void): HTMLButtonElement;
}

export function addPhotoMode(h: PhotoTileHooks, code: () => Promise<PhotoCode> = () => import('./photo3d.ts')): void {
  let coming: Promise<Photo3d> | null = null;
  const open = async (): Promise<void> => {
    try {
      coming ??= code().then((c) => c.setupPhoto3d(h));
      (await coming).open();
    } catch {
      coming = null; // the next tap asks again
      h.toast(PHOTO_LOAD_FAILED);
    }
  };
  h.addToMenu('photo', 'Photo', 'Photo: hide the screen furniture and take a picture of your place', () => void open());
}
