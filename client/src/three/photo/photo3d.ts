// I4 PHOTO MODE "MY PLACE" (owner IDEAS 3 DEC): a Menu tile (no HUD button) opens a photo overlay: the whole HUD hides, a thin frame, four
// framing presets, a shutter, a caption toggle, a close X and a Snapshots page. A shot is 2x the view as a PNG with an optional small
// card "<tavern name> · PocketBarrel"; Save downloads it, Share hands the file to the share sheet (else it downloads). The last 12 stay on
// this device (IndexedDB, works without it). Nothing is uploaded. No rules here (shared/src/photoMode.ts).
import type * as THREE from 'three';
import { defaultTavernName, type GameAPI, PHOTO_PRESETS, photoCaption, photoFileName, type PhotoPreset } from '@pixel-hotel/shared';
import { actionKey, el } from '../../ui/dom.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import { reducedMotion } from '../kit.ts';
import type { HudIcon } from '../core/hudIcons.ts';
import { createPhotoCapture } from './photoCapture.ts';
import { createPhotoStore, type Snapshot } from './photoStore.ts';
import './photo3d.css';

export interface Photo3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  toast: Toast;
  renderer: THREE.WebGLRenderer;
  /** The chunky low-resolution look is on (the shot keeps it). */
  pixel(): boolean;
  addToMenu(icon: HudIcon, label: string, title: string, on: () => void): HTMLButtonElement;
}

export interface Photo3d {
  readonly isOpen: boolean;
  open(): void;
  close(): void;
}

const CAPTION_KEY = 'pb3d.photoCaption';
const readCaption = (): boolean => {
  try {
    return localStorage.getItem(CAPTION_KEY) !== '0';
  } catch {
    return true;
  }
};
const writeCaption = (on: boolean): void => {
  try {
    localStorage.setItem(CAPTION_KEY, on ? '1' : '0');
  } catch {
    /* no storage: the toggle just is not remembered */
  }
};

function download(blob: Blob, name: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function setupPhoto3d(h: Photo3dHooks): Photo3d {
  const { api, toast } = h;
  const cap = createPhotoCapture(h.renderer);
  const store = createPhotoStore();
  let on = false;
  let captionOn = readCaption();
  let busy = false;
  let preset: PhotoPreset = 'current';
  let tavern = '';

  const root = el('div', 'photo-ui');
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Photo mode');
  const frame = el('div', 'photo-frame');
  const flash = el('div', 'photo-flash');
  const closeBtn = el('button', 'btn photo-x', '✗');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Close photo mode');
  const bar = el('div', 'photo-bar');
  const chips = el('div', 'photo-chips');
  const chipBtns = new Map<PhotoPreset, HTMLButtonElement>();
  for (const p of PHOTO_PRESETS) {
    const b = el('button', 'btn photo-chip', p.label);
    b.type = 'button';
    b.addEventListener('click', () => choose(p.id));
    chips.append(b);
    chipBtns.set(p.id, b);
  }
  const row = el('div', 'photo-row');
  const snapsBtn = el('button', 'btn photo-side', 'Snapshots');
  snapsBtn.type = 'button';
  const shutter = el('button', 'btn photo-shutter');
  shutter.type = 'button';
  shutter.title = 'Take the photo [P]';
  shutter.setAttribute('aria-label', 'Take the photo');
  shutter.append(el('span', 'photo-shutter-dot'));
  const capBtn = el('button', 'btn photo-side');
  capBtn.type = 'button';
  row.append(snapsBtn, shutter, capBtn);
  bar.append(chips, row);
  root.append(frame, closeBtn, bar, flash);

  // The shot card (after a shot, or from the Snapshots page): the picture, Save, Share, and Delete for a stored one.
  const cardBack = el('div', 'photo-back');
  cardBack.hidden = true;
  const card = el('div', 'ui-panel photo-card');
  const cardImg = el('img', 'photo-img');
  cardImg.alt = 'Your snapshot';
  const cardRow = el('div', 'photo-card-row');
  const saveBtn = el('button', 'btn primary photo-act', 'Save');
  const shareBtn = el('button', 'btn photo-act', 'Share');
  const delBtn = el('button', 'btn photo-act', 'Delete');
  const cardX = el('button', 'btn photo-act', 'Close');
  for (const b of [saveBtn, shareBtn, delBtn, cardX]) b.type = 'button';
  cardRow.append(saveBtn, shareBtn, delBtn, cardX);
  card.append(cardImg, cardRow);
  cardBack.append(card);

  // The Snapshots page.
  const pageBack = el('div', 'photo-back');
  pageBack.hidden = true;
  const page = el('div', 'ui-panel photo-page');
  const pageHead = el('div', 'photo-page-head');
  const pageTitle = el('h2', 'photo-page-title', 'Snapshots');
  const pageX = el('button', 'btn photo-act', 'Back');
  pageX.type = 'button';
  pageHead.append(pageTitle, pageX);
  const grid = el('div', 'photo-grid');
  const empty = el('p', 'catalog-sub photo-empty', 'No snapshots yet. Take one with the round button.');
  const note = el('p', 'catalog-sub photo-note');
  page.append(pageHead, grid, empty, note);
  pageBack.append(page);
  root.append(cardBack, pageBack);
  h.ui.append(root);

  let shown: Snapshot | null = null;
  let shownUrl = '';
  let stored = false;
  const urls: string[] = [];

  const setCaptionText = (): void => {
    capBtn.textContent = `Caption: ${captionOn ? 'on' : 'off'}`;
    capBtn.setAttribute('aria-pressed', String(captionOn));
  };
  setCaptionText();
  const choose = (p: PhotoPreset): void => {
    preset = p;
    cap.setPreset(p);
    for (const [id, b] of chipBtns) b.classList.toggle('on', id === p);
  };

  const showCard = (s: Snapshot, isStored: boolean): void => {
    if (shownUrl) URL.revokeObjectURL(shownUrl);
    shown = s;
    stored = isStored;
    shownUrl = URL.createObjectURL(s.blob);
    cardImg.src = shownUrl;
    delBtn.hidden = !isStored;
    cardBack.hidden = false;
  };
  const closeCard = (): void => {
    cardBack.hidden = true;
    shown = null;
    if (shownUrl) URL.revokeObjectURL(shownUrl);
    shownUrl = '';
    cardImg.removeAttribute('src');
  };

  const fileFor = (s: Snapshot): File => new File([s.blob], photoFileName(s.id), { type: 'image/png' });
  saveBtn.addEventListener('click', () => {
    if (!shown) return;
    download(shown.blob, photoFileName(shown.id));
    toast('Saved to your downloads.');
  });
  shareBtn.addEventListener('click', () => {
    if (!shown) return;
    const s = shown;
    const file = fileFor(s);
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (typeof nav.share === 'function' && nav.canShare?.({ files: [file] })) {
      nav.share({ files: [file], title: 'PocketBarrel' }).catch((e: unknown) => {
        if ((e as { name?: string })?.name !== 'AbortError') download(s.blob, file.name);
      });
    } else {
      download(s.blob, file.name);
      toast('Saved (no sharing here).');
    }
  });
  delBtn.addEventListener('click', () => {
    if (!shown || !stored) return;
    const id = shown.id;
    closeCard();
    void store.remove(id).then(() => (pageBack.hidden ? undefined : drawPage()));
  });
  cardX.addEventListener('click', closeCard);
  cardBack.addEventListener('pointerdown', (e) => {
    if (e.target === cardBack) closeCard();
  });

  const drawPage = async (): Promise<void> => {
    for (const u of urls.splice(0)) URL.revokeObjectURL(u);
    const list = await store.list();
    grid.replaceChildren(
      ...list.map((s) => {
        const b = el('button', 'btn photo-thumb');
        b.type = 'button';
        b.setAttribute('aria-label', `Snapshot from ${new Date(s.id).toLocaleString()}`);
        const img = el('img');
        const u = URL.createObjectURL(s.blob);
        urls.push(u);
        img.src = u;
        img.alt = '';
        b.append(img);
        b.addEventListener('click', () => showCard(s, true));
        return b;
      }),
    );
    empty.hidden = list.length > 0;
    note.textContent = store.memoryOnly ? 'This device cannot keep snapshots after you close the game. Save the ones you like.' : 'The last 12 stay on this device only. Nothing is uploaded.';
  };
  const openPage = (): void => {
    pageBack.hidden = false;
    void drawPage();
  };
  const closePage = (): void => {
    pageBack.hidden = true;
    for (const u of urls.splice(0)) URL.revokeObjectURL(u);
    grid.replaceChildren();
  };
  snapsBtn.addEventListener('click', openPage);
  pageX.addEventListener('click', closePage);
  pageBack.addEventListener('pointerdown', (e) => {
    if (e.target === pageBack) closePage();
  });

  capBtn.addEventListener('click', () => {
    captionOn = !captionOn;
    writeCaption(captionOn);
    setCaptionText();
  });

  shutter.addEventListener('click', () => {
    if (busy) return;
    busy = true;
    shutter.disabled = true;
    // One frame later so a press highlight is gone; the shot is drawn and copied in one task.
    requestAnimationFrame(() => {
      void (async () => {
        try {
          const r = await cap.shoot({ caption: captionOn ? photoCaption(tavern) : null, pixel: h.pixel() });
          if (!r) {
            toast('The photo did not work. Try again.');
            return;
          }
          if (!reducedMotion()) {
            flash.classList.remove('go');
            void flash.offsetWidth;
            flash.classList.add('go');
          }
          const s: Snapshot = { id: Date.now(), blob: r.blob, w: r.w, h: r.h, caption: captionOn };
          await store.add(s);
          if (on) showCard(s, true); // closed meanwhile: it waits under Snapshots
        } catch {
          toast('The photo did not work. Try again.');
        } finally {
          busy = false;
          shutter.disabled = false;
        }
      })();
    });
  });

  const close = (): void => {
    if (!on) return;
    on = false;
    closeCard();
    closePage();
    root.hidden = true;
    document.body.classList.remove('photo-mode');
    cap.open(false);
    preset = 'current';
  };
  const open = (): void => {
    if (on) return;
    on = true;
    h.panels.close();
    document.body.classList.add('photo-mode');
    root.hidden = false;
    cap.open(true);
    choose('current');
    void api.getPlayer().then((p) => {
      tavern = p.innName.trim() || defaultTavernName(p.name);
    }).catch(() => {
      tavern = '';
    });
    shutter.focus({ preventScroll: true });
  };
  closeBtn.addEventListener('click', close);
  window.addEventListener('keydown', (e) => {
    if (!on) return;
    if (cardBack.hidden && pageBack.hidden && actionKey(e, 'p', shutter)) return shutter.click();
    if (e.key !== 'Escape') return;
    e.stopImmediatePropagation();
    if (!cardBack.hidden) closeCard();
    else if (!pageBack.hidden) closePage();
    else close();
  }, true);

  h.addToMenu('photo', 'Photo', 'Photo: hide the screen furniture and take a picture of your place', open);
  return {
    get isOpen() {
      return on;
    },
    open,
    close,
  };
}
