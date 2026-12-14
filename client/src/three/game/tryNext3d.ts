// GP3-1 TRY NEXT (3D): a Menu tile (no HUD button, owner rule) opens a small card with the 3 nearest unfinished goals from different
// loops. Every goal has a one-line why and a Go button: it opens the right panel, or says where to tap when the thing stands in the
// tavern. The ranking is shared/src/tryNext.ts (pure); this file only reads the GameAPI views and draws.
import { bookFacts, gearFacts, supplyGoal, tryNext, type GameAPI, type TryNextGoal } from '@pixel-hotel/shared';
import { stageOpen } from './stageStore.ts';
import { el } from '../../ui/dom.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import type { HudIcon } from '../core/hudIcons.ts';
import './tryNext3d.css';

export interface TryNext3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  toast: Toast;
  addToMenu(icon: HudIcon, label: string, title: string, on: () => void): HTMLButtonElement;
  /** Opens the tavern's commission board. */
  openCommissions(): void;
}

export function setupTryNext3d(h: TryNext3dHooks) {
  const { api, panels, toast } = h;
  const shell = panelShell(h.ui, 'trynext-panel', 'Try next');
  const intro = el('div', 'catalog-sub', 'Three things you could do right now. No rush: pick the one that feels good.');
  const list = el('div', 'tn-list');
  shell.body.append(intro, list);
  panels.add('trynext', shell.el);
  h.addToMenu('tryNext', 'Try next', 'Try next: three things you could do now', () => open());
  // LF6: while the guide shows, Try next is a button inside the guide card (game/guideCard3d.ts); its Menu tile steps aside.
  window.addEventListener('trynext-open', () => open());
  // LF6: 'First steps' left the Menu; the replay is a quiet button at the foot of this card (progress3d.ts hears 'guide-replay').
  const replay = el('button', 'btn small tn-replay', 'Replay the first steps');
  replay.type = 'button';
  replay.addEventListener('click', () => {
    panels.close();
    window.dispatchEvent(new CustomEvent('guide-replay'));
  });
  shell.strip.append(replay);

  const go = (g: TryNextGoal): void => {
    if (g.go === 'commissions') h.openCommissions();
    else if (g.go === 'tavern') {
      panels.close();
      toast(g.loop === 'brew' ? 'Tap your brewing barrel in the tavern.' : 'Tap your stove in the tavern.');
    } else if (g.go === 'travel') {
      panels.show('travel');
      toast('Your plants wait in the farm: pick it on the map.');
    } else if (g.go === 'land') {
      // T14-2: seeds in the bag, the land open: the travel map, then the Your land pin.
      panels.show('travel');
      toast('Pick Your land on the map, then plant your seeds.');
    } else if (g.go === 'square') {
      // T14-2: the Seed Barrow stands on the castle square, out of the tavern's front door.
      panels.close();
      toast("The Seed Barrow on the castle square sells seeds: out of your tavern's front door.");
    } else if (g.go === 'forge') window.dispatchEvent(new CustomEvent('forge-open')); // T13B-7: the Workshop on its Forge tab (progress3d.ts)
    else panels.show(g.go);
  };

  async function refresh(): Promise<void> {
    const tz = new Date().getTimezoneOffset();
    const [p, inv, t, farm, board, quests, stage] = await Promise.all([api.getPlayer(), api.getInventory(), api.getTavern(), api.getFarm(), api.getCommissionBoard(tz), api.getQuestBoard(tz), api.getStaging()]);
    const goals = tryNext({
      now: t.at,
      commissions: board,
      brews: t.brews,
      cooks: t.cooks,
      farm,
      quests: [...quests.daily, ...(quests.event?.rows ?? [])],
      book: bookFacts(p),
      gear: gearFacts(p.gear, inv.materials as Record<string, number | undefined>),
      // T13C-3: a staged save never gets a goal for a place the Menu still hides (the Book, the Workshop, the board).
      open: stage.staged ? stage.open : undefined,
      // T14-2: the crop the next brew lacks and where it comes from (the Seed Barrow, or seeds already in the bag).
      supply: supplyGoal(inv.materials, stageOpen('land')),
    });
    // T13C-3: the header counts what is there ("Three things" over one or two).
    intro.textContent = `${goals.length === 1 ? 'One thing' : goals.length === 2 ? 'Two things' : 'Three things'} you could do right now. No rush: pick the one that feels good.`;
    intro.hidden = goals.length === 0;
    if (goals.length === 0) {
      list.replaceChildren(el('div', 'catalog-sub', 'Nothing waits right now. Explore, plant a seed or pour a drink: the next goal shows up here.'));
      return;
    }
    list.replaceChildren(
      ...goals.map((g) => {
        const row = el('div', 'tn-row');
        const text = el('div', 'tn-text');
        text.append(el('div', 'tn-title', g.title), el('div', 'tn-why', g.why));
        const b = el('button', 'btn small tn-go', 'Go');
        b.type = 'button';
        b.setAttribute('aria-label', `Go: ${g.title}`);
        b.addEventListener('click', () => go(g));
        row.append(text, b);
        return row;
      }),
    );
  }

  function open(): void {
    void refresh().then(() => panels.show('trynext'));
  }
  return { open, refresh };
}
