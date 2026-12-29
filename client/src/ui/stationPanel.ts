// THE KITCHEN CHAIN on screen (shared/stations.ts): one panel for the mill, the prep table and the oven. Waiting: how many, then a card per thing
// it makes, with its large picture, what goes in and where a missing ingredient comes from. At work: the picture, a bar and the time left. Ready: Collect.
import {
  bonusesOf, getMaterialType, maxWork, stationRecipe, stationRecipes, stoveBatchMaxOf, workInputs, workMs, workOf, workReadyInMs,
  type MaterialId, type Player, type StationKind, type StationRecipe, type Work,
} from '@pixel-hotel/shared';
import { bigPicture } from './bigIcon.ts';
import { cookTimeText, needChip, shortageLines, type RecipeInput } from './cookingPanel.ts';
import { el, textButton } from './dom.ts';
import { moneyText } from './moneyWord.ts';
import { panelShell } from './panelShell.ts';
import { rankName } from './rank.ts';
import './recipeGrid.css';
import './stationPanel.css';

export const STATION_WORDS: Readonly<Record<StationKind, { name: string; verb: string; doing: string; help: string }>> = {
  mill: { name: 'Hand mill', verb: 'Grind', doing: 'Grinding', help: 'Grain becomes flour, beets become sugar.' },
  prep: { name: 'Prep table', verb: 'Make', doing: 'Making', help: 'Make dough or roll krokets. In the kitchen, each prep table touching the stove adds 1 dish per batch, normally up to 2 extra.' },
  oven: { name: 'Bread oven', verb: 'Bake', doing: 'Baking', help: 'Dough becomes bread and sweet loaves.' },
};

/** What an ingredient is for: its next stop in the chain. */
const NEXT: Readonly<Record<string, string>> = { flour: 'For the prep table', sugar: 'For the bread oven', dough: 'For the bread oven', raw_kroket: 'For the stove' };

export interface StationPanelHooks {
  start(uid: number, recipe: StationRecipe, qty: number): void;
  collect(uid: number): void;
  ingredientHint(id: MaterialId): string | null;
}

export interface StationPanel {
  readonly el: HTMLElement;
  open(uid: number, kind: StationKind, recipe?: string): void;
  refresh(player: Player, works: readonly Work[]): void;
  /** Counts the time down (about once a second while the panel is open). */
  tick(): void;
}

export function createStationPanel(parent: HTMLElement, hooks: StationPanelHooks): StationPanel {
  const shell = panelShell(parent, 'workshop-panel station-panel', 'Hand mill');
  const top = el('div');
  const list = el('div', 'station-panel-list');
  shell.body.append(top, list);
  // The delayed click of the tap that opened the panel must never start a batch (you may stand at the station already): only a press that began on
  // the same button counts. Same guard as charMaker/dummyPanel3d.ts.
  let pressed: Element | null = null;
  shell.body.addEventListener('pointerdown', (e) => { pressed = e.target instanceof Element ? e.target.closest('button') : null; });
  shell.body.addEventListener('pointercancel', () => { pressed = null; });
  shell.body.addEventListener('click', (e) => {
    if (e.detail && e.target instanceof Element && e.target.closest('button') !== pressed) e.stopPropagation();
    pressed = null;
  }, true);
  let uid: number | null = null;
  let kind: StationKind = 'mill';
  let first: string | undefined;
  let player: Player | null = null;
  let works: readonly Work[] = [];
  let qty = 1;
  let shown = '';

  const card = (r: StationRecipe, p: Player): HTMLElement => {
    const skills = bonusesOf(p);
    const can = maxWork(p.materials, r, stoveBatchMaxOf(skills));
    const n = Math.min(qty, can);
    const type = getMaterialType(r.makes);
    const inputs: RecipeInput[] = (Object.entries(workInputs(r, n || 1)) as [MaterialId, number][]).map(([id, need]) => ({ id, need, have: p.materials[id] ?? 0 }));
    const c = el('div', `catalog-row recipe-card ${can ? 'ready' : 'cant'}`);
    c.dataset.work = r.id;
    const info = el('div', 'catalog-info');
    const owned = p.materials[r.makes] ?? 0;
    // Two ways to the same thing (flour of wheat or of barley): the grain is in the name.
    const name = stationRecipes(kind, p).some((x) => x.id !== r.id && x.makes === r.makes) ? `${type.name} from ${getMaterialType(inputs[0]!.id).name.toLowerCase()}` : type.name;
    const head = el('div', 'sp-name');
    head.append(rankName('div', 'catalog-name', owned ? `${name} (${owned})` : name, r.makes), el('span', 'recipe-time', cookTimeText(workMs(r, skills))));
    const needs = el('div', 'recipe-needs');
    needs.append(...inputs.map((i) => needChip(i.id, i.have, i.need)));
    info.append(head, needs, ...shortageLines(inputs, hooks.ingredientHint), el('div', 'catalog-sub', r.dish ? `${moneyText(type.baseValue)} each` : NEXT[r.makes] ?? ''));
    const words = STATION_WORDS[kind];
    const b = textButton(n > 1 ? `${words.verb} x${n}` : words.verb, () => { if (uid !== null) hooks.start(uid, r, n); }, can ? 'primary' : '');
    b.disabled = !can;
    c.append(bigPicture(r.makes), info, b);
    return c;
  };

  const render = (): void => {
    if (uid === null || !player) return;
    const words = STATION_WORDS[kind];
    const work = workOf(works, uid);
    const r = work && stationRecipe(work.recipe);
    if (work && r) {
      const left = workReadyInMs(work, Date.now());
      const key = `${uid}:${work.recipe}:${work.readyAt}:${left > 0}`;
      const time = left > 0 ? `${words.doing}: ready in ${cookTimeText(left)}` : 'Ready!';
      const pct = Math.max(0, Math.min(100, (1 - left / workMs(r, bonusesOf(player))) * 100));
      // Same batch, same state: only the clock moves, so a pressed Collect button is never swapped away.
      if (key !== shown) {
        const box = el('div', `sp-work${left > 0 ? '' : ' ready'}`);
        const bar = el('div', 'sp-bar');
        bar.append(el('i'));
        box.append(bigPicture(r.makes), el('div', 'catalog-name', `${work.qty} x ${getMaterialType(r.makes).name}`), bar, el('div', 'catalog-sub sp-time'));
        if (left > 0) box.append(el('div', 'catalog-sub', 'It goes on while the game is closed too.'));
        else box.append(textButton('Collect', () => { if (uid !== null) hooks.collect(uid); }, 'primary collect-btn'));
        top.replaceChildren(box);
        list.replaceChildren();
        shown = key;
      }
      top.querySelector('.sp-time')!.textContent = time;
      top.querySelector<HTMLElement>('.sp-bar > i')!.style.width = `${pct}%`;
      return;
    }
    shown = '';
    const max = stoveBatchMaxOf(bonusesOf(player));
    qty = Math.min(qty, max);
    const set = (n: number) => () => { qty = n; render(); };
    const step = el('div', 'sp-step');
    const minus = textButton('-', set(qty - 1));
    const plus = textButton('+', set(qty + 1));
    const most = textButton('Max', set(max));
    minus.disabled = qty <= 1;
    plus.disabled = most.disabled = qty >= max;
    minus.setAttribute('aria-label', 'One less');
    plus.setAttribute('aria-label', 'One more');
    step.append(minus, el('span', 'sp-qty', String(qty)), plus, most);
    const side = el('div', 'sp-side');
    side.append(el('div', 'catalog-sub', words.help), step);
    const head = el('div', 'sp-head');
    head.append(bigPicture(kind === 'mill' ? 'grain_mill' : `station_${kind}`), side);
    top.replaceChildren(head);
    const p = player;
    const all = stationRecipes(kind, p).sort((a, b) => Number(b.id === first) - Number(a.id === first) || Number(maxWork(p.materials, b, 1)) - Number(maxWork(p.materials, a, 1)));
    list.replaceChildren(...all.map((x) => card(x, p)));
  };

  return {
    el: shell.el,
    open(u, k, recipe) {
      if (u !== uid) qty = 1;
      uid = u;
      kind = k;
      first = recipe;
      shown = '';
      shell.title.textContent = STATION_WORDS[k].name;
      render();
      shell.body.scrollTop = 0;
    },
    refresh(p, w) { player = p; works = w; render(); },
    tick() { if (uid !== null && workOf(works, uid)) render(); },
  };
}
