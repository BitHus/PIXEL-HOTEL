// K1 slice 4 THE RENOWN LADDER (3D): a renown row in the bar's Menu panel (rank name + thin bar; tap = the Renown panel), the Renown panel
// (rank, bar, the next 3 unlocks: stacked on a phone, three cards in a row on PC) and the rank-up toast with Collect.
// Every number comes from the GameAPI (TavernView.renown, claimRenownRank); the rules are shared/src/renown.ts.
import { clawPouchFullText, firstGuestsPatient, getClothing, getFurnitureType, recipesOn, RENOWN_RANKS, type GameAPI, type RenownView } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import { tavernGoalLine, guestLimitLine, nextStepLine, rankUpText, RENOWN_HOW, renownBarLine, renownTitle } from './renownText.ts';
import type { TavernStore } from './tavernStore.ts';

export interface Renown3dHooks {
  api: GameAPI;
  store: TavernStore;
  panels: Panels;
  toast: Toast;
  /** The bag changed (a gift went in). */
  bagChanged?(): void;
  /** GUEST RAMP: the tavern's guest seats now (the guest line says when the seats are the limit). */
  seats?(): number;
}

const bar = (v: RenownView): HTMLElement => {
  const track = el('div', 'renown-bar');
  const fill = el('div', 'renown-fill');
  fill.style.width = `${Math.round(v.progress * 100)}%`;
  track.append(fill);
  return track;
};

export function setupRenown3d(ui: HTMLElement, h: Renown3dHooks) {
  const { api, store, panels, toast } = h;
  /** Ranks whose toast was shown this session (the toast comes back next session until collected; the panel has Collect too). */
  const toasted = new Set<number>();

  const shell = panelShell(ui, 'renown-panel', 'Renown');
  const head = el('div', 'renown-head');
  const cards = el('div', 'renown-cards');
  const how = el('div', 'catalog-sub renown-how', RENOWN_HOW);
  shell.body.append(head, cards, how);
  panels.add('renown', shell.el);

  async function collect(rank: number): Promise<void> {
    const r = await api.claimRenownRank(rank);
    if (!r) return toast('That rank cannot be collected yet.');
    const k = RENOWN_RANKS.find((x) => x.rank === rank);
    const wear = r.wear ? (getClothing(r.wear)?.name ?? r.wear) : null;
    const got = r.gift ? `Collected: ${getFurnitureType(r.gift).name} is in your bag.` : wear ? `Collected: ${wear} is in your wardrobe.` : `Rank ${rank}: ${k?.name ?? ''} collected.`;
    toast(r.tokensLost ? `${got} ${clawPouchFullText(r.tokensLost)}` : got); // AD7 #9: a full token pouch is said
    h.bagChanged?.();
    await store.refresh();
  }

  const draw = (): void => {
    const v = store.view.renown;
    const title = el('div', 'catalog-name', renownTitle(v));
    head.replaceChildren(title, bar(v), el('div', 'catalog-sub', renownBarLine(v)), el('div', 'catalog-sub', guestLimitLine(v, store.player.level, h.seats?.(), firstGuestsPatient(store.player.seen, v.renown))));
    const goal = tavernGoalLine(v.renown, store.view.signature?.name, store.view.house?.marks.some(m => m.id === 'full_house' && m.earned));
    if (goal) head.append(el('div', 'catalog-sub', goal));
    if (recipesOn()) {
      const next = el('div', 'catalog-sub');
      head.append(next);
      void api.getRecipes().then((r) => { next.textContent = nextStepLine(r.next); });
    }
    for (const rank of v.pending) {
      const row = el('div', 'renown-pending');
      const b = el('button', 'btn small', 'Collect');
      b.type = 'button';
      b.addEventListener('click', () => void collect(rank));
      row.append(el('span', 'catalog-sub', rankUpText(rank, v.guestBase)), b);
      head.append(row);
    }
    cards.replaceChildren(
      ...v.upcoming.map((u) => {
        const c = el('div', 'renown-card');
        c.append(el('div', 'catalog-name', `Rank ${u.rank}: ${u.name}`), el('div', 'catalog-sub', `${u.renown.toLocaleString('en-US')} renown`));
        // The unlock lines sit in one wrapper: stacked on a phone, run together on one or two lines on PC (hud3d.css).
        c.append(el('div', 'renown-unlocks'));
        for (const line of u.unlocks) c.lastElementChild!.append(el('span', 'renown-unlock', line));
        return c;
      }),
    );
    if (v.upcoming.length === 0) cards.append(el('div', 'catalog-sub', 'The top rank: your tavern is a landmark.'));
  };

  /** The renown row at the top of the bar's Menu panel (tavernPanels decorateMenu). */
  const decorateMenu = (panel: HTMLElement): void => {
    const list = panel.querySelector('.catalog-list');
    if (!list?.parentElement) return;
    let row = panel.querySelector<HTMLElement>('.renown-row');
    if (!row) {
      row = el('button', 'btn renown-row');
      (row as HTMLButtonElement).type = 'button';
      row.addEventListener('click', () => {
        draw();
        panels.show('renown');
      });
      list.parentElement.insertBefore(row, list);
    }
    const v = store.view.renown;
    row.replaceChildren(el('span', 'renown-row-name', `${renownTitle(v)}${v.pending.length > 0 ? ' (collect!)' : ''}`), bar(v));
  };

  store.onChange(() => {
    if (panels.open === 'renown') draw();
    // One toast for the highest new rank (several at once, e.g. after the SAVE 49 backfill, would only overwrite each other); the rest wait in the panel.
    const fresh = store.view.renown.pending.filter((r) => !toasted.has(r));
    if (fresh.length === 0) return;
    for (const r of fresh) toasted.add(r);
    const rank = fresh[fresh.length - 1]!;
    toast(rankUpText(rank, store.view.renown.guestBase), { label: 'Collect', run: () => void collect(rank) });
  });

  return {
    decorateMenu,
    open(): void {
      draw();
      panels.show('renown');
    },
  };
}
