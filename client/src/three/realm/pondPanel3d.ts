// WG8 POND STOCKING (3D): the Menu tile "Pond" (no HUD button) opens a small card for the pond you stand at in your realm: the fish that
// swim in it (Take back) and the fish of your bag that could go in (Release). All rules are the GameAPI's (getPondStock / realmStock /
// realmUnstock, shared realm/pondStock.ts); this file only draws and words the refusals. The tile only shows once the realm has a bucket
// (the way to make ponds), and a tap outside the realm says where to stand. WG8b: one Garden view line (shared pondCharmLine: the appeal a
// made pond near the tavern door gives) and the pond renown toasts. Class hook for the artist: pp-garden.
import { getCatchType, pondCharmLine, REALM_FISH_MIN_SURFACE, stockExpansion, type GameAPI, type PondStockView, type RealmProblem } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import type { HudIcon } from '../core/hudIcons.ts';
import './pondPanel3d.css';
import { EMPTY_LINES } from '../../ui/emptyLines.ts';

export interface PondPanel3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  toast: Toast;
  addToMenu(icon: HudIcon, label: string, title: string, on: () => void): HTMLButtonElement;
  /** The bag changed (a fish left or came back). */
  bagChanged(): void;
}

/** Friendly words for why a fish cannot go in (the rows show them under a disabled Release). */
export const STOCK_WORDS: Readonly<Partial<Record<RealmProblem, string>>> = {
  not_fish: 'Only caught fish can be released (not the legendary ones).',
  wrong_water: 'A fish this rare needs a bigger pond.',
  pond_full: 'The pond holds as many kinds as it can.',
  already_stocked: 'Already swimming here.',
  not_stocked: 'That fish is not in this pond.',
  empty: 'You have none of that fish.',
  too_small: `Too small to hold fish: ${REALM_FISH_MIN_SURFACE} water squares or more.`,
  no_water: 'Stand at the edge of a pond first.',
  outside: 'Stand at the edge of a pond on your land.',
};

function stockNote(v: PondStockView, b: PondStockView['bag'][number]): string {
  if (!b.problem) return `x${b.count}`;
  if (b.problem === 'too_small' || b.problem === 'wrong_water' || b.problem === 'pond_full') {
    const need = stockExpansion(v, b.id);
    if (need) {
      const hints = [];
      if (need.surface) hints.push(`Add ${need.surface} water square${need.surface === 1 ? '' : 's'}.`);
      if (need.depth) hints.push(`Deepen one spot by ${need.depth} block${need.depth === 1 ? '' : 's'}.`);
      if (hints.length) return hints.join(' ');
    }
  }
  return STOCK_WORDS[b.problem] ?? '';
}

export function setupPondPanel3d(h: PondPanel3dHooks) {
  const { api, panels, toast } = h;
  const shell = panelShell(h.ui, 'pond-panel', 'Pond');
  const head = el('div', 'catalog-sub pp-head');
  const swim = el('div', 'pp-list');
  const bagList = el('div', 'pp-list');
  const garden = el('div', 'catalog-sub pp-garden');
  shell.body.append(head, garden, el('div', 'pp-sub', 'Swimming here'), swim, el('div', 'pp-sub', 'From your bag'), bagList);
  panels.add('pond', shell.el);
  const tile = h.addToMenu('pond', 'Pond', 'Pond: release caught fish into the pond you stand at', () => void open());
  tile.hidden = true;
  let busy = false;

  const nameOf = (id: string): string => getCatchType(id).name;

  const row = (id: string, right: HTMLElement, note = ''): HTMLElement => {
    const r = el('div', 'pp-row');
    const icon = el('img', 'pp-icon') as HTMLImageElement;
    icon.src = materialIconUrl(id as never);
    icon.alt = '';
    const text = el('div', 'pp-text');
    text.append(el('div', 'pp-name', nameOf(id)));
    if (note) text.append(el('div', 'pp-note', note));
    r.append(icon, text, right);
    return r;
  };

  const button = (label: string, aria: string, on: () => void, disabled = false): HTMLButtonElement => {
    const b = el('button', 'btn small pp-btn', label);
    b.type = 'button';
    b.setAttribute('aria-label', aria);
    b.disabled = disabled;
    b.addEventListener('click', on);
    return b;
  };

  async function act(fish: string, release: boolean, adrift = false): Promise<void> {
    if (busy) return;
    busy = true;
    try {
      const res = release ? await api.realmStock(fish) : await api.realmUnstock(fish, adrift);
      if (res.kind === 'refused') toast(STOCK_WORDS[res.problem] ?? 'That does not work here.');
      else {
        toast(release ? `${nameOf(fish)} swims off into the pond.${res.renown ? ` ${res.renown.text}` : ''}` : `${nameOf(fish)} is back in your bag.`);
        h.bagChanged();
      }
    } finally {
      busy = false;
    }
    await draw();
  }

  async function draw(): Promise<boolean> {
    const [v, tavern]: [PondStockView | null, Awaited<ReturnType<GameAPI['getTavern']>>] = await Promise.all([api.getPondStock(), api.getTavern()]);
    garden.textContent = tavern.garden ? pondCharmLine(tavern.garden) : '';
    if (!v) {
      head.textContent = `Stand at the edge of a pond (${REALM_FISH_MIN_SURFACE} water squares or more) on your land.`;
      swim.replaceChildren();
      bagList.replaceChildren();
      return false;
    }
    head.textContent = `${v.tier}, ${v.surface} squares: holds ${v.cap} kind${v.cap === 1 ? '' : 's'} (${v.kinds.length} now). Stocked fish bite more here; the catch per hour stays the same.`;
    const mine = v.kinds.map((id) => row(id, button('Take back', `Take ${nameOf(id)} back`, () => void act(id, false))));
    const adrift = v.adrift.map((id) => row(id, button('Take back', `Take ${nameOf(id)} back`, () => void act(id, false, true)), 'From a pond you drained'));
    swim.replaceChildren(...(mine.length + adrift.length > 0 ? [...mine, ...adrift] : [el('div', 'pp-empty', EMPTY_LINES.pondSwim)]));
    bagList.replaceChildren(
      ...(v.bag.length > 0
        ? v.bag.map((b) => row(b.id, button('Release', `Release ${nameOf(b.id)}`, () => void act(b.id, true), b.problem !== null), stockNote(v, b)))
        : [el('div', 'pp-empty', 'No fish in your bag. Catch some first.')]),
    );
    return true;
  }

  async function open(): Promise<void> {
    await draw();
    panels.show('pond');
  }

  // The tile follows the bucket: no bucket forged = no made ponds yet, so no tile.
  async function showTile(): Promise<void> {
    try {
      tile.hidden = !(await api.getRealmBucket()).owned;
    } catch {
      tile.hidden = true;
    }
  }
  void showTile();
  const timer = window.setInterval(() => void showTile(), 5000);
  return { open, refresh: showTile, dispose: () => window.clearInterval(timer) };
}
