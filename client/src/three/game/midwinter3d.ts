// EV3-1 MIDWINTER LIGHTS (3D): the event's progress card, opened from a Menu tile (no new HUD button: owner rule hud-owner-rules-hard).
// The tile shows only while the event runs (15 Dec - 5 Jan, or ?season=midwinter), while a finished card waits to be taken, or in the
// week after it (to 12 Jan) while you have tickets left: then the card is the stall alone. The card
// lists the three tasks, the festive recipe and the FIXED reward (limited pieces, earned in play only, never sold; no countdown, CLAUDE.md
// 13). Every number comes from api.getMidwinter(); the rules are shared/src/events/midwinter.ts.
import { announceEvent } from '../core/eventPennant3d.ts';
import { claimSeason, seasonRun, seasonShown } from '../core/seasonOnce.ts';
import {
  MIDWINTER_STREAK_BONUS, MIDWINTER_STREAK_EVERY, MIDWINTER_STREAK_GAP_MS,
  clothingCount,
  getDrinkType,
  getFurnitureType,
  getMaterialType,
  type GameAPI,
  type MidwinterStallProblem,
  type MidwinterStallView,
  type MidwinterTask,
  type MidwinterView,
} from '@pixel-hotel/shared';
import { haveShort, haveText, kindLine } from '../../ui/buyFacts.ts';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import { WHERE } from '../../ui/catalogPanel.ts';
import { el } from '../../ui/dom.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import type { HudIcon } from '../core/hudIcons.ts';
import { clothingIconUrl, furnitureIconUrl } from '../../ui/itemIcon.ts';
import { eventDaysLeft, eventTopLine, setEventTopLine } from './eventTop.ts';
import { dateText, endedLine, endsSoonLine, localEnd, stallEndsSoonLine } from './midwinterWords.ts';
import { firstWinterDecor, midwinterGoal } from './midwinterGoal.ts';
import { warmTaskOpen } from '../tavern/warmRecipe.ts';
import './midwinter3d.css';

export interface Midwinter3dHooks {
  warmRoute?(): { name: string; run(): void } | undefined;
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
  if (t.id === 'lanterns') return `Light the ${t.need} lanterns by your tavern door on Your land (walk up, tap)`;
  return 'Fell a tree on Your land for a pine bough';
}

/** MW3: the card line while a new save's land is not open yet ('' = nothing waits). Pure. BIG-ALL-6 (19 Dec): it stands right above
 * the tasks it is about (it was the last words of the long intro at the very bottom of the card) and says first what works now. */
export function midwinterLandLine(w: MidwinterView['landWaits']): string {
  if (!w) return '';
  return `Serving and the stall work now. The lantern and pine bough tasks wait for Your land: it opens at ${w.need} tavern renown (you have ${w.renown}).`;
}

/** MW8: the one-time warnings (device keys + the event's year, so each says it once a year). */
const WARN_KEY = 'pb-midwinter-warned';
const ENDED_KEY = 'pb-midwinter-ended';
const STALL_WARN_KEY = 'pb-midwinter-stall-warned';
/** HUD 27 DEC: the card was opened once on this device: the disc stops glowing and stays on the square, where the stall is. */
const MET_KEY = 'pb-midwinter-met';
function once(key: string): boolean {
  try {
    if (localStorage.getItem(key) === '1') return false;
    localStorage.setItem(key, '1');
  } catch {
    // no storage: say it this session only
  }
  return true;
}

export function setupMidwinter3d(h: Midwinter3dHooks) {
  const { api, panels, toast } = h;
  const shell = panelShell(h.ui, 'midwinter-panel', 'Midwinter Lights');
  const intro = el('div', 'catalog-sub mw-intro');
  const tasks = el('div', 'mw-tasks');
  // BIG-ALL-6: a new save's 'Your land opens at ...' line, right above the tasks (empty and hidden once the land is open).
  const land = el('div', 'catalog-sub mw-land');
  const recipe = el('div', 'catalog-sub mw-recipe');
  const reward = el('div', 'renown-card mw-reward');
  const take = el('button', 'btn primary mw-take', 'Take the reward');
  take.type = 'button';
  // EV3: the event stall (tickets from serving, limited decor; no earn cap on screen, the stall's stock is the limit).
  const stall = el('div', 'renown-card mw-stall');
  // BIG-ALL-6: the prizes come first (the top line, the reward and the stall), then the tasks, the recipe and the long intro.
  const top = el('div', 'mw-top');
  top.setAttribute('role', 'status');
  const showDecor = el('button', 'btn mw-show-decor');
  showDecor.type = 'button';
  showDecor.hidden = true;
  // SHOP VIEW 21 DEC: the stall (prices and Trade buttons) comes right after the top line so no scroll is needed on a phone; the reward
  // card goes first only while it is ready to take. The tasks, the recipe and the intro follow.
  const layout = (ready: boolean): void => shell.body.append(...[top, showDecor, ...(ready ? [reward, take] : []), stall, ...(ready ? [] : [reward, take]), land, tasks, recipe, intro]);
  layout(false);
  panels.add('midwinter', shell.el, () => { if (!showDecor.hidden) shell.body.scrollTop = 0; });
  const tile = h.addToMenu('midwinter', 'Midwinter', 'Midwinter Lights: the winter festival card', () => open());
  tile.style.display = 'none';

  // SHOP VIEW 21 DEC (owner phone feedback): Midwinter was easy to miss. While the festival runs (and its stall is open) ONE glowing pill hangs
  // under the top bar at the right, in the tavern, the square and the rest of the town; a tap opens the card with the stall first.
  // TESTER 22 DEC #1: it lay over the column's first button and took no taps (#ui children are pointer-events none). It now hangs UNDER the
  // corner stack (Build, Catalog, Worlds), as its last child and out of its flow, so it leaves with it and covers no button.
  // It hides under a panel, a pennant or a New card, and in the realm, the mine and the crypt (midwinter3d.css).
  const pill = el('button', 'mw-pill');
  pill.type = 'button';
  pill.hidden = true;
  const pillDays = el('span', 'mw-pill-days');
  pill.append(el('span', 'mw-pill-icon'), el('span', 'mw-pill-words', 'Midwinter'), pillDays);
  pill.addEventListener('click', () => open());
  let year = 0;
  let metYear = -1;
  /** Opened this event year already? No storage: it glows until it is opened this session. */
  const met = (): boolean => {
    try {
      return metYear === year || localStorage.getItem(`${MET_KEY}-${year}`) === '1';
    } catch {
      return false;
    }
  };
  (h.ui.querySelector('.hud3d-col') ?? h.ui).append(pill);

  let wasOpen: boolean | null = null;
  const draw = (v: MidwinterView, s: MidwinterStallView): void => {
    year = new Date(v.startMs).getUTCFullYear();
    pill.classList.toggle('mw-met', met());
    // MW3: a new staged save sees the tile once its land is open (before that only the lantern + bough tasks could not be done).
    const shown = v.enabled && (((v.open || v.canClaim) && v.landWaits === null) || s.leftover);
    tile.style.display = shown ? '' : 'none';
    if (v.enabled && v.open && v.landWaits === null) {
      const run = seasonRun('midwinter', v.startMs);
      if (claimSeason(run)) announceEvent({ kind: 'season', key: v.label, text: `${v.label} has begun`, onShown: () => seasonShown(run) });
    }
    // MW8: one warning in the last day, the end in the player's own time.
    if (v.endsSoon && v.landWaits === null && once(`${WARN_KEY}-${year}`))
      toast(endsSoonLine(v.endMs, s.endMs));
    if (s.endsSoon && s.leftover && once(`${STALL_WARN_KEY}-${year}`)) toast(stallEndsSoonLine(s.endMs));
    // MW4: the event closed while the game ran (or this is the first look after it): say once what happens to the leftovers.
    else if (v.ended && (s.leftover || (v.landWaits === null && (wasOpen === true || v.canClaim || v.tasks.some((t) => t.have > 0)))) && once(`${ENDED_KEY}-${year}`)) toast(endedLine(s));
    wasOpen = v.open;
    // The end day is the last day IN the window (endMs is the first ms after it).
    const landLine = midwinterLandLine(v.landWaits);
    land.textContent = v.ended ? '' : landLine;
    land.style.display = land.textContent ? '' : 'none';
    if (v.ended) {
      intro.textContent = `${v.canClaim ? 'Your reward is waiting: take it above. ' : ''}${endedLine(s)}`;
    } else {
      const soon = v.endsSoon ? ` It ends ${localEnd(v.endMs)} (your time).` : '';
      intro.textContent = `A calm winter festival, ${dateText(v.startMs)} to ${dateText(v.endMs - 1)}.${soon} The stall takes your tickets until ${dateText(s.endMs - 1)}. No rush and nothing sold for gems or money: do it at your own pace.`;
    }
    tasks.replaceChildren(
      ...v.tasks.map((t) => {
        const recipe = t.id === 'serve' && warmTaskOpen(v) ? h.warmRoute?.() : undefined;
        if (recipe) {
          const action = el('button', 'mw-task mw-warm-recipe');
          action.type = 'button';
          const text = el('span', 'mw-text', 'Serve warm drinks or hot dishes');
          text.append(el('span', 'mw-warm-link', 'Stove: ' + recipe.name));
          action.append(el('span', 'mw-mark'), text, el('span', 'mw-count', `${t.have} / ${t.need}`));
          action.addEventListener('click', recipe.run);
          return action;
        }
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
    recipe.textContent = drinks.length > 0 && v.open ? `Festive recipe at the brewing barrel while the festival runs: ${drinks.join(', ')}. Every tree you fell on Your land now gives a pine bough.` : '';
    const names = [...v.rewards.furniture.map((id) => getFurnitureType(id).name), ...Object.entries(v.rewards.materials).map(([id, n]) => `${n > 1 ? `${n} x ` : ''}${getMaterialType(id as never).name}`)];
    reward.replaceChildren(
      el('div', 'catalog-name', `Reward: ${names.join(' + ')}`),
      el('div', 'renown-unlock', `${v.rewardLabel}: limited pieces, earned in play only and never sold. They stay in your bag.`),
    );
    // The event chest (events/midwinterChest.ts): one line, gone once it is opened.
    if (v.chest === 'waits') reward.append(el('div', 'renown-unlock mw-chest', 'Your Midwinter chest waits beside the Midwinter stall on the square.'));
    else if (v.chest === 'later') reward.append(el('div', 'renown-unlock mw-chest', 'All three tasks done: a Midwinter chest too, beside the Midwinter stall on the square.'));
    layout(v.canClaim || v.chest === 'waits'); // the chest line stays in view after the reward is taken
    // After the end an unfinished card cannot be finished any more: only the stall (and a reward that waits) is left on it.
    const past = v.ended && !v.open && !v.canClaim;
    for (const part of [tasks, reward, take]) part.style.display = past ? 'none' : '';
    take.disabled = !v.canClaim;
    take.textContent = v.canClaim ? 'Take the reward' : v.claimed ? 'Reward taken' : 'Finish the three tasks first';
  };

  /** R21-GT-3: what you have of a stall piece, in the bag (or wardrobe) and standing in your rooms. */
  let haveOf: (id: string, kind: 'furniture' | 'clothing') => [number, number] = () => [0, 0];
  const readHave = async (): Promise<void> => {
    const [inv, placed, p] = await Promise.all([api.getInventory(), api.getPlacedCounts(), api.getPlayer()]);
    haveOf = (id, kind) => (kind === 'clothing' ? [clothingCount(p, id), 0] : [inv.furniture.filter((f) => f.typeId === id).length, placed[id] ?? 0]);
  };

  let goalId: string | undefined;
  const drawStall = (s: MidwinterStallView): void => {
    showDecor.hidden = true;
    showDecor.onclick = null;
    stall.style.display = s.open ? '' : 'none';
    if (!s.open) return;
    const head = el('div', 'catalog-name', `${s.seller.name}'s ${s.seller.role.toLowerCase()}`);
    // The long how-to-earn words sit UNDER the rows now (the rows are what you came for).
    const line = el('div', 'catalog-sub mw-stall-line', !s.earning ? `The festival is over, so orders earn no tickets now. The stall trades what you have left until ${localEnd(s.endMs)} (your time).` : `"${s.seller.line}" Every order earns a ticket. Warm orders earn more. Serve ${MIDWINTER_STREAK_EVERY} in a row for ${MIDWINTER_STREAK_BONUS} extra tickets. Leave at most ${MIDWINTER_STREAK_GAP_MS / 1000}s between orders.`);
    const have = el('div', 'catalog-sub mw-stall-tickets', `Midwinter tickets: ${s.tickets}`);
    const hint = el('div', 'catalog-sub mw-stall-line mw-stall-hint', 'Tap a piece to set your goal.');
    const note = el('div', 'mw-goal-note');
    note.setAttribute('role', 'status');
    const fill = el('span', 'mw-goal-fill');
    const track = el('div', 'mw-goal-track');
    track.append(fill);
    const message = el('span');
    note.append(track, message);
    const rows = s.rows.map((r) => {
      const row = el('div', `mw-task mw-stall-row${r.left === 0 ? ' done' : ''}`);
      const pick = el('button', 'mw-goal-pick');
      pick.type = 'button';
      pick.disabled = r.left === 0;
      const icon = el('img');
      icon.alt = '';
      icon.src = r.kind === 'clothing' ? clothingIconUrl(r.id) : furnitureIconUrl(r.id, r.rank);
      const label = el('span', 'mw-text', r.name);
      label.append(el('span', 'mw-count', `${r.left} left`));
      const have = haveShort(...haveOf(r.id, r.kind === 'clothing' ? 'clothing' : 'furniture'));
      if (have) label.append(el('span', 'mw-have', have));
      pick.append(icon, label);
      pick.addEventListener('click', () => { audio3d.day('stall'); select(r.id); });
      // The price first, the action under it: the same right column as a stall row (R21-GT-3).
      const buy = el('button', 'btn mw-stall-buy');
      if (r.left === 0) buy.textContent = 'Taken';
      else buy.append(el('span', 'mw-price', `${r.price} tickets`), el('span', 'mw-do', 'Trade'));
      buy.type = 'button';
      buy.disabled = !r.canBuy;
      buy.setAttribute('aria-label', `${r.name}, ${r.left === 0 ? 'taken' : `${r.price} tickets`}${have ? `, ${have.toLowerCase()}` : ''}`);
      buy.addEventListener('click', () => void buyRow(r.id, r.name, r.price, r.kind));
      row.append(pick, buy);
      return { id: r.id, row, pick };
    });

    function select(id?: string): void {
      const goal = midwinterGoal(s, id);
      goalId = goal?.id;
      if (!goal) {
        hint.textContent = 'You have traded for every piece at the stall.';
        return;
      }
      for (const item of rows) {
        const active = item.id === goal.id;
        item.pick.setAttribute('aria-pressed', String(active));
        if (active) item.row.append(note);
      }
      fill.style.width = `${goal.progress * 100}%`;
      message.textContent = goal.text;
    }

    select(goalId);
    const piece = firstWinterDecor(s);
    const target = piece && rows.find(item => item.id === piece.id);
    if (piece && target) {
      showDecor.textContent = `Show ${piece.name} · ${piece.price} tickets`;
      showDecor.hidden = false;
      showDecor.onclick = () => {
        // The name and the price remain separate controls. Holding Enter must not select or buy.
        target.row.tabIndex = -1;
        target.row.focus({ preventScroll: true });
        target.row.scrollIntoView({ block: 'center' });
      };
    }
    const headRow = el('div', 'mw-stall-headrow');
    headRow.append(head, have);
    stall.replaceChildren(headRow, hint, ...rows.map(item => item.row), line, el('div', 'renown-unlock', `${s.label}: limited pieces for tickets only, never for gems or money.`));
  };

  const STALL_SAYS: Record<MidwinterStallProblem, string> = {
    closed: 'The Midwinter stall is closed.',
    unknown: 'That is not at the Midwinter stall.',
    sold_out: 'You already have every one the stall had for you.',
    tickets: 'Not enough Midwinter tickets yet: serve a few more guests.',
  };

  async function buyRow(id: string, name: string, price: number, kind: 'furniture' | 'clothing' = 'furniture'): Promise<void> {
    const wear = kind === 'clothing';
    const ok = await confirmBuy(h.ui, {
      name,
      detail: 'A limited festival piece, for Midwinter tickets.',
      price: null,
      otherPrice: `${price} tickets`,
      image: wear ? clothingIconUrl(id) : furnitureIconUrl(id),
      yes: 'Trade',
      cls: 'buy-sheet',
      facts: {
        id,
        kind: kindLine(id, wear ? 'Clothes' : 'Furniture'),
        where: wear ? 'Goes into your wardrobe. Double-tap it in your bag to wear it.' : `Goes into your bag. For ${WHERE[getFurnitureType(id).placeIn]}.`,
        have: haveText(...haveOf(id, kind)),
      },
    });
    if (ok !== true) return;
    const r = await api.buyMidwinterStall(id);
    if (r.ok) {
      toast(kind === 'clothing' ? `${name} is in your wardrobe.` : `${name} is in your bag.`);
      h.bagChanged?.();
    } else toast(r.problem === 'tickets' && !(await api.getMidwinterStall()).earning ? 'Not enough Midwinter tickets for this piece.' : STALL_SAYS[r.problem]);
    await refresh();
  }

  async function refresh(): Promise<MidwinterView> {
    const [v, s] = await Promise.all([api.getMidwinter(), api.getMidwinterStall(), readHave()]);
    draw(v, s);
    drawStall(s);
    // The event's days while tickets are earned; after it the stall's days, only with tickets left and something to buy.
    const endMs = s.earning ? v.endMs : s.endMs;
    const live = s.earning ? !v.ended : s.leftover;
    const days = live && (s.earning || s.rows.some((r) => r.left > 0)) ? eventDaysLeft(endMs, Date.now()) : 0;
    pill.hidden = days === 0;
    pillDays.textContent = days === 1 ? 'last day' : `${days} days`;
    pill.setAttribute('aria-label', `${s.earning ? 'Midwinter Lights' : 'Midwinter stall'}: ${days === 1 ? 'last day' : `${days} days left`}. Open the stall and the card`);
    const line = !live ? '' : eventTopLine({ open: s.open, earning: s.earning, endMs, tickets: s.tickets, rows: s.rows }, Date.now());
    top.textContent = line;
    top.style.display = line ? '' : 'none';
    setEventTopLine('midwinter', line);
    return v;
  }

  function open(): void {
    pill.classList.add('mw-met');
    metYear = year;
    try {
      localStorage.setItem(`${MET_KEY}-${year}`, '1');
    } catch {
      // no storage: met this session only
    }
    void refresh().then(() => panels.show('midwinter'));
  }

  take.addEventListener('click', () =>
    void api.claimMidwinter().then(async (r) => {
      if (!r) {
        toast('Finish the three Midwinter tasks first.');
      } else {
        toast(`${[...r.furniture.map((id) => getFurnitureType(id).name), ...Object.keys(r.materials).map((id) => getMaterialType(id as never).name)].join(' and ')} in your bag!`);
        h.bagChanged?.();
      }
      await refresh();
    }),
  );

  void refresh();
  // UI-HUB: the Catalog hub's season tile opens this card (game/catalog3d.ts HUB_EVENT_OPEN; the literal avoids an import cycle).
  window.addEventListener('pb-hub-event', (e) => {
    if ((e as CustomEvent<string>).detail === 'midwinter') open();
  });
  // The window can open or close while the game runs (a calm check, no countdown shown).
  setInterval(() => void refresh(), 60_000);

  return { open, refresh };
}
