// C6 THE SINGER + NOTABLE GUESTS (+ GT9 botanist, FH3 house critic) in 3D: a name tag with a star over a named visitor, the Join / Hush chip over
// a singing guest (48 px buttons), toasts when a visitor leaves (signed the Visitors' Book, a notebook page, a review) and the "Visitors" fold in
// the bar's Menu panel (the chalk line, the 12 rows, the critic's review). No rules here: shared/src/song.ts, notables.ts, visitors.ts.
// Class hooks for the artist: visitor-tag, visitor-star, song-chip, song-join, song-hush, visitors-fold.
import type * as THREE from 'three';
import { visitorTag, type GameAPI, type TavernClientEvent, type VisitorsView } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import type { Toast } from '../../ui/toast.ts';
import type { TavernStore } from './tavernStore.ts';

export interface Visitors3dHooks {
  api: GameAPI;
  store: TavernStore;
  toast: Toast;
  toScreen(p: THREE.Vector3): { x: number; y: number };
  headOf(id: number): THREE.Vector3 | null;
}

const TAG_CSS = 'position:absolute;transform:translate(-50%,-100%);white-space:nowrap;font:inherit;font-size:11px;line-height:1;padding:2px 5px;border-radius:6px;background:rgba(24,20,37,0.78);color:#fee761;pointer-events:none';
const CHIP_CSS = 'position:absolute;transform:translate(-50%,-100%);display:flex;gap:6px;pointer-events:auto';
const BTN_CSS = 'min-width:48px;min-height:48px;padding:0 10px;border-radius:24px;border:0;font:inherit;font-size:13px;color:#fff;background:rgba(24,20,37,0.85);cursor:pointer';

/** The toast of a visitor who left (null = say nothing more than their bubble). */
export function visitorLeaveText(e: Extract<TavernClientEvent, { t: 'visitor' }>): string | null {
  if (e.kind === 'notable') return e.met ? `${e.name} signed your Visitors' Book (+${e.renown} renown)${e.gift ? '. A gift: the Visitors\' Book' : ''}` : null;
  if (e.kind === 'botanist') return e.hint ? `${e.name} left a page: ${e.hint.text}` : null;
  // WG8b: the Angler's fishing tip (or just the renown when every tip is told).
  if (e.kind === 'angler') return e.met ? `${e.name} (+${e.renown} renown) ${e.tip ? `told you: ${e.tip.text}` : 'says your fish is the best in the valley.'}` : null;
  return e.review ? `${e.name} wrote a review: ${'*'.repeat(e.review.stars)} "${e.review.quote}"` : null;
}

/** The fold's lines: the chalk line, the rows ("???" until met), the critic's review. */
export function visitorsFoldLines(v: VisitorsView): string[] {
  const met = v.rows.filter((r) => r.met).length;
  const lines: string[] = [];
  lines.push(v.chalk ?? `A notable visitor comes from renown rank ${v.fromRank}.`);
  for (const r of v.rows) lines.push(r.met ? `${r.name}, ${r.title}: "${r.signature}"` : r.thisWeek ? `${r.name} (this week): wants ${r.wish}` : '???');
  lines.push(...v.groups);
  if (v.critic) lines.push(`House critic: menu ${v.critic.menu}, comfort ${v.critic.comfort}, service ${v.critic.service}. "${v.critic.quote}"`);
  if (v.hints > 0) lines.push(`Botanist's pages: ${v.hints}`);
  if ((v.tips ?? 0) > 0) lines.push(`Angler's tips: ${v.tips}`);
  lines.unshift(`Visitors' Book (${met}/${v.rows.length})`);
  return lines;
}

export function setupVisitors3d(ui: HTMLElement, h: Visitors3dHooks) {
  const layer = el('div', 'visitor-tags');
  layer.style.cssText = 'position:absolute;inset:0;z-index:12;pointer-events:none;overflow:hidden';
  ui.append(layer);
  const tags = new Map<number, HTMLElement>();
  let chip: { id: number; node: HTMLElement } | null = null;

  const answer = async (id: number, join: boolean): Promise<void> => {
    if (join) {
      const r = await h.api.joinSong(id);
      if (r) h.toast(`You joined the song! +${r.renown} renown${r.tip > 0 ? `, +${r.tip} tip` : ''}`);
    } else {
      const r = await h.api.hushSong(id);
      if (r) h.toast(r.calmed.length > 0 ? 'Quiet. The waiting guests relax.' : 'The room goes quiet.');
    }
    await h.store.refresh();
  };

  const sync = (): void => {
    const here = h.store.view.guests.filter((g) => g.visitor && g.phase !== 'leave');
    const ids = new Set(here.map((g) => g.id));
    for (const [id, tag] of tags) {
      if (!ids.has(id)) {
        tag.remove();
        tags.delete(id);
      }
    }
    for (const g of here) {
      const info = visitorTag(g.visitor);
      if (!info || tags.has(g.id)) continue;
      const tag = el('div', `visitor-tag visitor-${info.kind}`);
      tag.style.cssText = TAG_CSS;
      tag.append(el('span', 'visitor-star', '* '), el('span', 'visitor-name', info.name));
      tags.set(g.id, tag);
      layer.append(tag);
    }
    const singer = h.store.view.guests.find((g) => g.song?.state === 'singing');
    if (chip && chip.id !== singer?.id) {
      chip.node.remove();
      chip = null;
    }
    if (singer && !chip) {
      const node = el('div', 'song-chip');
      node.style.cssText = CHIP_CSS;
      const join = el('button', 'song-join', 'Join');
      const hush = el('button', 'song-hush', 'Hush');
      join.style.cssText = BTN_CSS;
      hush.style.cssText = BTN_CSS;
      join.addEventListener('click', () => void answer(singer.id, true));
      hush.addEventListener('click', () => void answer(singer.id, false));
      node.append(join, hush);
      layer.append(node);
      chip = { id: singer.id, node };
    }
  };
  h.store.onChange(sync);
  sync();

  const decorateMenu = (panel: HTMLElement): void => {
    const list = panel.querySelector('.catalog-list');
    if (!list?.parentElement) return;
    let fold = panel.querySelector<HTMLDetailsElement>('details.visitors-fold');
    if (!fold) {
      fold = document.createElement('details');
      fold.className = 'menu-fold visitors-fold';
      fold.append(document.createElement('summary'), el('div', 'visitors-list'));
      list.parentElement.insertBefore(fold, list);
    }
    const f = fold;
    void h.api.getVisitors().then((v) => {
      const [title, ...rest] = visitorsFoldLines(v);
      f.querySelector('summary')!.textContent = title ?? '';
      f.querySelector('.visitors-list')!.replaceChildren(...rest.map((t) => el('div', 'catalog-sub visitor-row', t)));
    });
  };

  return {
    decorateMenu,
    onEvent(e: TavernClientEvent): void {
      if (e.t === 'visitor') {
        const text = visitorLeaveText(e);
        if (text) h.toast(text);
      }
      if (e.t === 'song') void h.store.refresh();
    },
    /** Every frame: tags and the chip follow the heads. */
    update(): void {
      const place = (id: number, node: HTMLElement, lift: number): void => {
        const head = h.headOf(id);
        if (!head) {
          node.style.display = 'none';
          return;
        }
        head.y += lift;
        const p = h.toScreen(head);
        node.style.display = '';
        node.style.left = `${Math.round(p.x)}px`;
        node.style.top = `${Math.round(p.y)}px`;
      };
      for (const [id, tag] of tags) place(id, tag, 0.35);
      if (chip) place(chip.id, chip.node, 0.6);
    },
  };
}
