// EV3-1 MIDWINTER LIGHTS (3D): the event's progress card, opened from a Menu tile (no new HUD button: owner rule hud-owner-rules-hard).
// The tile shows only while the event runs (15 Dec - 5 Jan, or ?season=midwinter) or while a finished card waits to be taken. The card
// lists the three tasks, the festive recipe and the FIXED reward (limited pieces, earned in play only, never sold; no countdown, CLAUDE.md
// 13). Every number comes from api.getMidwinter(); the rules are shared/src/events/midwinter.ts.
import { announceEvent } from '../core/eventPennant3d.ts';
import { getDrinkType, getFurnitureType, getMaterialType, type GameAPI, type MidwinterTask, type MidwinterView } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import type { HudIcon } from '../core/hudIcons.ts';
import './midwinter3d.css';

export interface Midwinter3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  toast: Toast;
  addToMenu(icon: HudIcon, label: string, title: string, on: () => void): HTMLButtonElement;
  /** The bag changed (the reward came in). */
  bagChanged?(): void;
}

/** The plain words of a task (pure, tested through the card). */
export function midwinterTaskText(t: MidwinterTask): string {
  if (t.id === 'serve') return `Serve something warm to ${t.need} guests (warm drinks and hot dishes count)`;
  if (t.id === 'lanterns') return `Light the ${t.need} lanterns by your realm doorstep (walk up, tap)`;
  return 'Fell a tree in your realm for a pine bough';
}

const dateText = (ms: number): string => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function setupMidwinter3d(h: Midwinter3dHooks) {
  const { api, panels, toast } = h;
  const shell = panelShell(h.ui, 'midwinter-panel', 'Midwinter Lights');
  const intro = el('div', 'catalog-sub mw-intro');
  const tasks = el('div', 'mw-tasks');
  const recipe = el('div', 'catalog-sub mw-recipe');
  const reward = el('div', 'renown-card mw-reward');
  const take = el('button', 'btn primary mw-take', 'Take the reward');
  take.type = 'button';
  shell.body.append(intro, tasks, recipe, reward, take);
  panels.add('midwinter', shell.el);
  const tile = h.addToMenu('midwinter', 'Midwinter', 'Midwinter Lights: the winter festival card', () => open());
  tile.style.display = 'none';

  const draw = (v: MidwinterView): void => {
    const shown = v.enabled && (v.open || v.canClaim);
    tile.style.display = shown ? '' : 'none';
    if (v.enabled && v.open) announceEvent({ kind: 'season', key: v.label, text: `${v.label} has begun` });
    // The end day is the last day IN the window (endMs is the first ms after it).
    intro.textContent = `A calm winter festival, ${dateText(v.startMs)} to ${dateText(v.endMs - 1)}. No rush and nothing to buy: do it at your own pace.`;
    tasks.replaceChildren(
      ...v.tasks.map((t) => {
        const row = el('div', `mw-task${t.done ? ' done' : ''}`);
        row.append(el('span', 'mw-mark', t.done ? '✓' : '•'), el('span', 'mw-text', midwinterTaskText(t)), el('span', 'mw-count', `${t.have} / ${t.need}`));
        return row;
      }),
    );
    const drinks = v.recipes.map((id) => {
      const d = getDrinkType(id as never);
      const ins = Object.entries(d.inputs).map(([m, n]) => `${n} ${getMaterialType(m as never).name.toLowerCase()}`).join(' + ');
      return `${d.name} (${ins})`;
    });
    recipe.textContent = drinks.length > 0 ? `Festive recipe at the brewing barrel while the festival runs: ${drinks.join(', ')}. Every realm tree you fell now gives a pine bough.` : '';
    const names = [...v.rewards.furniture.map((id) => getFurnitureType(id).name), ...Object.entries(v.rewards.materials).map(([id, n]) => `${n > 1 ? `${n} x ` : ''}${getMaterialType(id as never).name}`)];
    reward.replaceChildren(
      el('div', 'catalog-name', `Reward: ${names.join(' + ')}`),
      el('div', 'renown-unlock', `${v.label}: limited pieces, earned in play only and never sold. They stay in your bag.`),
    );
    take.disabled = !v.canClaim;
    take.textContent = v.claimed ? 'Reward taken' : v.done ? 'Take the reward' : 'Finish the three tasks first';
  };

  async function refresh(): Promise<MidwinterView> {
    const v = await api.getMidwinter();
    draw(v);
    return v;
  }

  function open(): void {
    void refresh().then(() => panels.show('midwinter'));
  }

  take.addEventListener('click', () =>
    void api.claimMidwinter().then(async (r) => {
      if (!r) {
        toast('Finish the three Midwinter tasks first.');
      } else {
        toast('The Midwinter lantern string and your 2026 stamp are in your bag. Happy Midwinter!');
        h.bagChanged?.();
      }
      await refresh();
    }),
  );

  void refresh();
  // The window can open or close while the game runs (a calm check, no countdown shown).
  setInterval(() => void refresh(), 60_000);

  return { open, refresh };
}
