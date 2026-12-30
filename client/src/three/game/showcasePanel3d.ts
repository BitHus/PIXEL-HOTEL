// C5 SHOWCASE PANEL (docs/PLAN-WAVE-C.md C5): a tap on a Curio Shelf or a Catch Wall in play mode opens this panel.
// Shelf: three slots on top (tap one to pick it), the bag things below (tap = put ONE on that slot; a thing already there goes back).
// Catch wall: the record it shows, 'Hang my biggest', then your other records (completed round first, then heaviest). One tap each way, one GameAPI call per tap
// (getShowcase / setShown); the panel redraws from what comes back. No rules here (shared/src/showcase.ts).
import { guardPanelPress } from '../../ui/panelPress.ts';
import type * as THREE from 'three';
import { getCatchType, getFurnitureType, isMaterialId, showKindOf, type FurnitureItem, type GameAPI, type ShowChoice, type ShowcaseView } from '@pixel-hotel/shared';
import { el, textButton } from '../../ui/dom.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import { rankClassOf } from '../../ui/rank.ts';
import type { Toast } from '../../ui/toast.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { threeCasts } from './threeCasts.ts';
import './showcasePanel3d.css';
import { EMPTY_LINES } from '../../ui/emptyLines.ts';

export interface ShowcasePanelHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  toast: Toast;
  view: RoomView3d;
  /** The GameAPI answered with new items (a thing went on or off): the room, build mode and the bag follow (main.ts itemsChanged). */
  itemsChanged(items: FurnitureItem[]): void;
  /** A soft click on a change (optional). */
  sfx?(): void;
}

export interface ShowcasePanel3d {
  /** A play-mode tap: true when it hit a showcase piece (the panel opens). */
  tap(ray: THREE.Raycaster): boolean;
  open(uid: number): void;
}

function icon(id: string): HTMLElement {
  const box = el('span', 'showcase-icon');
  if (isMaterialId(id)) {
    const img = el('img');
    img.src = materialIconUrl(id);
    img.alt = '';
    box.append(img);
  }
  return box;
}

export function setupShowcasePanel3d(h: ShowcasePanelHooks): ShowcasePanel3d {
  const shell = panelShell(h.ui, 'showcase-panel', 'Showcase');
  guardPanelPress(shell.el);
  h.panels.add('showcase', shell.el);
  let uid: number | null = null;
  let slot = 0;
  let busy = false;

  const draw = (v: ShowcaseView): void => {
    shell.title.textContent = getFurnitureType(v.typeId).name;
    shell.body.replaceChildren();
    if (v.visit) return drawVisit(v);
    if (v.kind === 'trophy') return drawTrophy(v);
    if (v.kind === 'items' || v.kind === 'jewel' || v.kind === 'bug') {
      if (v.kind === 'jewel' || v.kind === 'bug') return drawPlinth(v);
      shell.body.append(el('div', 'panel-info', 'Pick a ledge, then a thing from your bag. It waits here, out of the bag, until you take it off or pick the shelf up.'));
      const row = el('div', 'showcase-slots');
      v.slots.forEach((s, i) => {
        const b = el('button', `showcase-slot${i === slot ? ' on' : ''}${s ? ` ${rankClassOf(s.rank)}` : ''}`);
        b.type = 'button';
        b.setAttribute('aria-pressed', String(i === slot));
        b.append(s ? icon(s.id) : el('span', 'showcase-icon empty'), el('span', 'showcase-name', s ? s.name : 'Empty'));
        b.addEventListener('click', () => {
          slot = i;
          draw(v);
        });
        row.append(b);
      });
      shell.body.append(row);
      if (v.slots[slot]) {
        const off = el('button', 'btn showcase-off', 'Take off');
        off.type = 'button';
        off.addEventListener('click', () => set(slot, null));
        shell.body.append(off);
      }
      shell.body.append(el('h3', '', 'From your bag'));
      shell.body.append(choiceList(v.choices, (c) => set(slot, c.id), EMPTY_LINES.showcase));
    } else {
      drawCatch(v);
    }
  };

  // CATCH WALL (25 Dec): one line (what hangs there), one big button (your longest record), then your other records. The Three casts round of
  // this outing puts its fish on top and says so in that fish's own row, so no second text is needed.
  const drawCatch = (v: ShowcaseView): void => {
    const p = v.plaque;
    if (p) shell.body.append(el('div', `showcase-record ${rankClassOf(p.rank)}`, `${p.name}: ${p.line}`));
    const big = v.biggest && v.biggest.id !== p?.id ? v.biggest : null;
    if (big) {
      const b = el('button', 'btn primary showcase-biggest', 'Hang my biggest');
      b.type = 'button';
      b.append(el('span', 'showcase-count', `${big.name}, ${big.cm} cm`));
      b.addEventListener('click', () => set(0, big.id));
      shell.body.append(b);
    }
    if (p) shell.body.append(textButton('Take down', () => set(0, null), 'showcase-off'));
    const round = threeCasts.round;
    const mark = round?.done && round.best > 0 ? round : null;
    const rows = v.choices.filter((c) => c.id !== p?.id && c.id !== big?.id).map((c) => (c.id === mark?.target.id ? { ...c, line: `Three casts ${mark.best} cm, best ${c.line}` } : c));
    rows.sort((a, b) => Number(b.id === mark?.target.id) - Number(a.id === mark?.target.id));
    if (rows.length) shell.body.append(el('h3', '', p ? 'Hang another' : 'Your records'), choiceList(rows, (c) => set(0, c.id), ''));
    else if (!p) shell.body.append(el('div', 'panel-info', 'No fish records yet. Catch one at the lake.'));
  };

  // THE WALL TROPHY (30 Dec): your best of this kind against the longest there is. Nothing goes on or off it.
  const drawTrophy = (v: ShowcaseView): void => {
    const p = v.plaque;
    const max = p ? getCatchType(p.id).maxCm : undefined;
    if (p) shell.body.append(el('div', `showcase-record ${rankClassOf(p.rank)}`, `${p.name}: ${p.line}`));
    shell.body.append(el('div', 'panel-info', p && max && p.cm >= max ? `As long as they get: ${max} cm.` : `The longest are ${max} cm. Land a longer one and this trophy grows with it.`));
  };

  // SHOWCASES FOR VISITORS (19 Dec): someone else's shelf or plaque on a visit: what it shows, look only (no bag, no buttons).
  const drawVisit = (v: ShowcaseView): void => {
    if (v.kind === 'items' || v.kind === 'jewel' || v.kind === 'bug') {
      const row = el('div', 'showcase-slots');
      for (const s of v.slots) {
        const b = el('div', `showcase-slot${s ? ` ${rankClassOf(s.rank)}` : ''}`);
        b.append(s ? icon(s.id) : el('span', 'showcase-icon empty'), el('span', 'showcase-name', s ? s.name : 'Empty'));
        row.append(b);
      }
      shell.body.append(row);
      if (!v.slots.some((s) => s)) shell.body.append(el('div', 'panel-info', 'Nothing on show yet.'));
    } else {
      const p = v.plaque;
      shell.body.append(p ? el('div', `showcase-record ${rankClassOf(p.rank)}`, `${p.name}: ${p.line}`) : el('div', 'panel-info', 'No fish on this wall yet.'));
    }
    shell.body.append(el('div', 'panel-info', 'On show in this room. Look only.'));
  };

  // A single socket needs no slot picker. Swapping the same kind would be refused, even with spares in the bag.
  const drawPlinth = (v: ShowcaseView): void => {
    const shown = v.slots[0];
    const choices = v.choices.filter(c => c.id !== shown?.id);
    const row = el('div', 'plinth-display');
    row.setAttribute('role', 'status');
    row.append(shown ? icon(shown.id) : el('span', 'showcase-icon empty'));
    const label = el('div', 'plinth-label');
    label.append(el('span', 'showcase-count', 'On display'), el('strong', shown ? rankClassOf(shown.rank) : '', shown?.name ?? 'Empty'));
    row.append(label);
    if (shown) row.append(textButton('To bag', () => set(0, null), 'showcase-off'));
    shell.body.append(row);
    if (shown && !choices.length) return;
    const jar = v.kind === 'bug';
    shell.body.append(el('div', 'panel-info', shown
      ? `Swap ${jar ? 'insects' : 'jewels'} to send ${shown.name} back to your bag.`
      : `Your ${jar ? 'insect' : 'jewel'} stays yours. Take it back any time.`));
    if (!choices.length) {
      shell.body.append(el('div', 'panel-info', jar ? 'Net an insect in the mine first.' : 'Make a jewel block at the carpentry bench.'));
      return;
    }
    shell.body.append(el('h3', '', 'From your bag'), choiceList(choices, c => set(0, c.id), '', shown ? 'Swap' : 'Display'));
  };

  const choiceList = (choices: readonly ShowChoice[], pick: (c: ShowChoice) => void, empty: string, action?: string): HTMLElement => {
    if (choices.length === 0) return el('div', 'panel-info', empty);
    const list = el('div', 'showcase-choices');
    for (const c of choices) {
      const b = el('button', `showcase-choice ${rankClassOf(c.rank)}`);
      b.type = 'button';
      b.append(icon(c.id), el('span', 'showcase-name', c.name), el('span', 'showcase-count', c.line ?? (c.count !== undefined ? `x${c.count}` : '')));
      if (action) b.append(el('span', 'plinth-action', action));
      b.addEventListener('click', () => pick(c));
      list.append(b);
    }
    return list;
  };

  const set = (s: number, id: string | null): void => {
    if (uid === null || busy) return;
    busy = true;
    void h.api
      .setShown(uid, s, id)
      .then((r) => {
        if (!r) return void h.toast('That cannot go there now.');
        h.sfx?.();
        h.itemsChanged(r.items);
        draw(r.view);
      })
      .finally(() => {
        busy = false;
      });
  };

  const open = (u: number): void => {
    void h.api.getShowcase(u).then((v) => {
      if (!v) return;
      if (uid !== u) slot = Math.max(0, v.slots.findIndex((s) => s === null));
      uid = u;
      draw(v);
      h.panels.show('showcase');
    });
  };

  return {
    tap(ray) {
      const item = h.view.pick(ray);
      if (!item || !showKindOf(item.typeId)) return false;
      open(item.uid);
      return true;
    },
    open,
  };
}
