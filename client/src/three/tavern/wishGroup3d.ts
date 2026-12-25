// A GROUP WITH A WISH (3D; rules shared/src/wishGroup.ts): a note on a small post left of the tavern's guest door while a group would like
// to come, and its card: their three faces, what they wrote, a row per wish with what is still to do, 'Let them come' and a quiet
// 'Another time'. Everything on it comes from the GameAPI. The note is fixed scenery like the commission board (no build cell).
// CALM: no toast and no Menu tile; a small disc over the note until the card was opened once, and again when everything is ready.
import * as THREE from 'three';
import { doorZoneRect, wishGroupLook, wishGroupOf, type GameAPI, type Room, type WishGroupView, type WishNeedView } from '@pixel-hotel/shared';
import type { TavernClientEvent } from '@pixel-hotel/shared';
import { el, textButton } from '../../ui/dom.ts';
import { furnitureIconUrl, materialIconUrl } from '../../ui/itemIcon.ts';
import { iconBox, panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import { holdToasts } from '../../ui/toastHold.ts';
import { disposeThumbs, thumbOf } from '../charMaker/thumbs3d.ts';
import type { WorldMark } from '../core/worldMarks.ts';
import { box, cyl, U } from '../kit.ts';
import { mergeStatic } from '../room/mergeStatic.ts';
import type { TavernStore } from './tavernStore.ts';
import { groupLine, groupRefusalText, needCount, needHint } from './wishGroupText.ts';
import './wishGroup3d.css';

/** The grass outside lies this far below the tavern floor (as commissions3d.ts). */
const GROUND = 0.65;
/** Cells between the doorway's left edge and the post. */
const DOOR_GAP = 0.7;
const NOTE_TOP = 1.12;
const THANKS_AFTER_MS = 2400;

/** A post with a small slanted roof and one curled note under it. Plain: no sign on it. */
function buildNotePost(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'wish-note';
  box(g, 0.13, 1.0 + GROUND, 0.13, 'oak', 0, -GROUND, 0);
  box(g, 0.32, 0.09, 0.32, 'tan', 0, -GROUND - 0.02, 0, 0.03);
  box(g, 0.46, 0.5, 0.06, 'walnut', 0, 0.44, 0.08);
  const roof = box(g, 0.6, 0.07, 0.26, 'rust', 0, 0.97, 0.07, 0.02);
  roof.rotation.x = 0.2;
  box(g, 0.36, 0.4, 0.025, 'cream', 0, 0.49, 0.12, 0.008).rotation.z = 0.05;
  const curl = cyl(g, 0.028, 0.028, 0.36, 'sand', 0.01, 0.49, 0.14, 8);
  curl.rotation.z = Math.PI / 2 + 0.05;
  cyl(g, 0.028, 0.028, 0.03, 'crimson', 0, 0.83, 0.14, 8).rotation.x = Math.PI / 2;
  mergeStatic(g, { lite: true });
  // The post is thin: a finger may land beside it.
  const hit = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.3, 0.6), new THREE.MeshBasicMaterial());
  hit.material.visible = false;
  hit.position.set(0, 0.55, 0.08);
  g.add(hit);
  return g;
}

export interface WishGroupHooks {
  api: GameAPI;
  store: TavernStore;
  panels: Panels;
  toast: Toast;
  scene: THREE.Scene;
  /** All served: these guests do this together. */
  celebrate(guestIds: readonly number[], gesture: 'cheer' | 'wave' | 'drum'): void;
}

export const WISH_MARK = 'door:1';

export function setupWishGroup3d(ui: HTMLElement, h: WishGroupHooks) {
  const { api, store, panels, toast } = h;
  const shell = panelShell(ui, 'wish-group-panel', 'A note at the door');
  const faces = el('div', 'wish-faces');
  const note = el('p', 'wish-note');
  const rows = el('div', 'catalog-list wish-rows');
  const line = el('div', 'catalog-sub wish-line');
  const come = textButton('Let them come', () => void invite(), 'wish-come');
  const later = textButton('Another time', () => void decline(), 'wish-later');
  shell.body.append(faces, note, rows, line, come, later);
  panels.add('wishGroup', shell.el);
  // Messages wait while the card is up, as with the map (places3d.ts).
  panels.onChange(() => holdToasts(shell, panels.open === 'wishGroup'));

  let view: WishGroupView | null = null;
  let room: Room | null = null;
  let post: THREE.Group | null = null;
  let key = '';
  let faceKey = '';
  let busy = false;
  let place: ((typeId: string) => unknown) | null = null;
  /** The groups whose card was opened: their note needs no disc any more. */
  const opened = new Set<string>();

  const row = (v: WishGroupView, n: WishNeedView): HTMLElement => {
    const r = el('div', `catalog-row wish-row${n.ok ? ' ok' : ''}`);
    r.append(iconBox(n.kind === 'wish' ? materialIconUrl(n.icon as Parameters<typeof materialIconUrl>[0]) : furnitureIconUrl(n.icon)));
    const info = el('div', 'catalog-info');
    info.append(el('strong', 'catalog-name', n.label));
    const hint = needHint(v, n);
    if (hint) info.append(el('span', 'catalog-sub', hint));
    r.append(info);
    const bag = n.bag;
    if (!n.ok && bag && place) {
      const b = textButton('Place', () => {
        panels.close();
        place?.(bag);
      }, 'small wish-place');
      r.append(b);
    } else r.append(el('span', 'wish-count', needCount(n)));
    return r;
  };

  const draw = (v: WishGroupView): void => {
    const next = JSON.stringify(v);
    if (next === key) return; // never replace a button under a finger
    key = next;
    const g = wishGroupOf(v.id)!;
    shell.title.textContent = v.name;
    note.textContent = v.here ? g.here : `"${v.note}"`;
    rows.hidden = v.here;
    rows.replaceChildren(...v.needs.map((n) => row(v, n)));
    line.textContent = groupLine(v);
    come.hidden = v.here || v.coming;
    come.disabled = !v.ready;
    if (faceKey === v.id) return;
    faceKey = v.id;
    try {
      faces.replaceChildren(...g.looks.map((_, k) => {
        const img = el('img', 'wish-face');
        img.alt = '';
        img.draggable = false;
        img.src = thumbOf(wishGroupLook(g, k), 'head');
        return img;
      }));
    } catch {
      faces.replaceChildren(); // no second WebGL context here: the card works without faces
    } finally {
      disposeThumbs();
    }
  };

  const drop = (): void => {
    if (!post) return;
    h.scene.remove(post);
    post.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    post = null;
  };
  /** The post stands there only while a note hangs on it. */
  const standNote = (): void => {
    const on = room !== null && view !== null && !view.here;
    if (!on) return drop();
    if (post) return;
    const dz = doorZoneRect(room!);
    post = buildNotePost();
    post.position.set(dz.x / U - DOOR_GAP, 0, (dz.y + dz.h) / U + 0.3);
    post.rotation.y = Math.PI / 4; // the note faces the first view (the barrels stand on its other side)
    h.scene.add(post);
  };

  async function refresh(): Promise<void> {
    view = await api.getWishGroup();
    standNote();
    if (panels.open !== 'wishGroup') return;
    if (view) draw(view);
    else panels.close();
  }

  async function invite(): Promise<void> {
    if (busy) return;
    busy = true;
    try {
      const name = view?.name ?? '';
      const r = await api.inviteWishGroup();
      if ('refused' in r) {
        await refresh();
        line.textContent = groupRefusalText(r.refused); // toasts wait while the card is open
        return;
      }
      panels.close();
      toast(r.waiting ? `${name} come in as soon as a table is free.` : `${name} are on their way.`);
      await refresh();
    } finally {
      busy = false;
    }
  }
  async function decline(): Promise<void> {
    if (busy) return;
    busy = true;
    try {
      if (await api.declineWishGroup()) toast('Another time, then. They will write again.');
      panels.close();
      await store.refresh();
    } finally {
      busy = false;
    }
  }

  store.onChange(() => {
    if (room) void refresh();
  });

  async function open(): Promise<void> {
    await refresh();
    if (!view) return;
    opened.add(view.id);
    draw(view);
    panels.show('wishGroup');
  }

  return {
    open: (): void => void open(),
    /** On entering the tavern; null = away. */
    enter(r: Room | null): void {
      drop();
      room = r;
      if (r) void refresh();
    },
    /** 'Place' on a row (the build mode is made after the tavern). */
    placeWith(f: (typeId: string) => unknown): void {
      place = f;
    },
    hit: (ray: THREE.Raycaster): boolean => post !== null && ray.intersectObject(post, true).length > 0,
    tap(ray: THREE.Raycaster): boolean {
      if (!this.hit(ray)) return false;
      this.open();
      return true;
    },
    /** The disc over the note: the thing they come for; with the tick once everything is ready. */
    mark(): { mark: WorldMark; top: THREE.Vector3 } | null {
      if (!post || !view || view.coming || (opened.has(view.id) && !view.ready)) return null;
      const icon = view.needs.find((n) => n.kind === 'wish')?.icon ?? null;
      return {
        mark: { thing: WISH_MARK, tier: 'info', look: 'order', icon, served: view.ready, tappable: false, label: `A note at the door: ${view.name}` },
        top: new THREE.Vector3(post.position.x, NOTE_TOP, post.position.z),
      };
    },
    onEvent(e: TavernClientEvent): void {
      if (e.t !== 'wish_group') return;
      const g = wishGroupOf(e.id);
      if (!g) return;
      // The serve itself may say something first (a ticket, a perfect pour): one text at a time.
      window.setTimeout(() => {
        h.celebrate(e.guestIds, g.gesture);
        toast(`${g.happy} +${e.renown} renown.`);
      }, THANKS_AFTER_MS);
    },
  };
}
