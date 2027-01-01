// The Cooking panel (step K1): opened by tapping a stove in the tavern. A stove cooks ONE batch at a time (1 to
// STOVE_BATCH_MAX dishes of one recipe) in real time. Empty: pick how many dishes (the stepper), then Cook on a recipe
// row (shared/data/food.json: what it does, the crops with how many you have, short ones in red, how long it takes).
// Cooking: what is on the stove and the time left. Ready: Collect (the dishes never reach the bag by themselves).
// Dishes stack in the bag, go on the menu and the stall, and into the dungeon in the lunch box.

import { splitHarvest } from './splitHarvest.ts';
import { lastHarvest } from './lastHarvest.ts';
import { cropWarning, showCropHint } from './showFirst.ts';
import { cropPair } from './cropPair.ts';
import { moneyText } from './moneyWord.ts';
import { rankName } from './rank.ts';
import {
  batchInputs, bonusesOf, recipeTastes, slotOfDish, stoveBatchMaxOf, cookMs, cookReadyInMs, getDrinkType, getFoodType, getMaterialType, maxBatchWith,
  cookYield, againCookQty, foundPairings, openRequest, regularVisits, REGULARS, REGULARS_ENABLED, type Cook, type DrinkId, type FoodEffect, type FoodType, type MaterialId, type Player,
} from '@pixel-hotel/shared';
import { el, textButton } from './dom.ts';
import { filterStoveRecipes, heldStoveCrops, isBaseFish, stoveRecipes } from './fishSupper.ts';
import { materialIconUrl } from './itemIcon.ts';
import { jumpToRecipe, showRecipeGrid } from './recipeJump.ts';
import './recipeGrid.css';
import { createAgainMemory, type AgainMemory } from './againMemory.ts';
import { counterBatch } from './counterShort.ts';
import { helpFold, iconBox, panelShell } from './panelShell.ts';
import { stationHead, stationWork } from './stationWork.ts';

export type RecipeInput = { id: MaterialId; have: number; need: number };

/** Include a choice of catches when the bag can fill a pie. Keep the existing crop order. */
export function stoveIngredients(bag: Player['materials'], recipes = stoveRecipes(bag)): MaterialId[] {
  const ingredients = heldStoveCrops(bag, recipes);
  for (const food of recipes.ready) {
    const slot = slotOfDish(food.id);
    if (slot?.template.family === 'fish') ingredients.push(slot.member as MaterialId);
  }
  return ingredients;
}

export function dishDescription(food: FoodType): string {
  const tastes = recipeTastes(food.id).join(' and ');
  const description = tastes ? tastes[0]!.toUpperCase() + tastes.slice(1) + '. ' : '';
  return description + foodEffectText(food.effect);
}

export function hasFishIngredient(inputs: readonly RecipeInput[]): boolean {
  return inputs.some(i => i.have > 0 && isBaseFish(i.id));
}

/** One line per dish, including only drinks the player has paired with it at a table. */
export function recipePairingHints(seen: Player['seen']): Map<string, string> {
  const hints = new Map<string, string>();
  for (const { dish, drink } of foundPairings(seen)) {
    const name = getMaterialType(drink as MaterialId).name;
    const prior = hints.get(dish);
    hints.set(dish, prior ? `${prior} or ${name}` : `Pairs with ${name}`);
  }
  return hints;
}

/** A regular's open request is a preference for a future visit, not a live order.
 * Only annotate recipes already visible after the stove's ingredient and variant filters. */
export function recipeRequestHints(seen: Player['seen'], visible: readonly FoodType[]): Map<string, string> {
  const hints = new Map<string, string>();
  if (!REGULARS_ENABLED || !visible.length) return hints;
  const dishes = new Set<string>(visible.map(food => food.id));
  const names = new Map<string, string[]>();
  for (const regular of REGULARS) {
    if (!regularVisits(seen, regular.id)) continue;
    const dish = openRequest(seen, regular);
    if (!dish || !dishes.has(dish)) continue;
    const asking = names.get(dish) ?? [];
    asking.push(regular.name);
    names.set(dish, asking);
  }
  for (const [dish, asking] of names) {
    const others = asking.length > 1 ? ' +' + (asking.length - 1) : '';
    hints.set(dish, 'Request from ' + asking[0] + others);
  }
  return hints;
}

export function recipeCraving(name: string): HTMLElement {
  const star = el('div', 'catalog-sub crave-star', '\u2605 Craved this week');
  star.dataset.recipe = name;
  star.style.color = 'var(--gold, #feae34)';
  return star;
}

/** The last batch of a stove: the dish and how many from the crops. */
export interface LastCook { food: string; qty: number }

export interface CookingHooks {
  availablePlates?(dish: FoodType['id']): number;
  eventDrinks?(): boolean;
  gardenWalk?(): (() => void) | null;
  /** How many of this dish the food counters can still take (tavern/counterShort.ts). */
  counterShort?(dish: FoodType['id']): number;
  barrelRecipe?(drink: DrinkId): (() => void) | undefined;
  craved?(id: FoodType['id']): boolean;
  /** Where a missing ingredient comes from, in a few words. */
  ingredientHint?(id: MaterialId): string | null;
  /** Start a batch of `qty` dishes on the open stove. */
  start(stoveUid: number, food: FoodType, qty: number, harvestDrink?: DrinkId): void;
  /** Collect the finished batch of the open stove. */
  collect(stoveUid: number): void;
  /** What each stove made last (absent = only what this panel saw). */
  again?: AgainMemory<LastCook>;
}

export interface CookingPanel {
  readonly el: HTMLElement;
  /** The stove the panel is about (set before showing it), or null. */
  open(stoveUid: number, ingredient?: MaterialId): void;
  focusRecipe(id: FoodType['id']): void;
  readonly stoveUid: number | null;
  refresh(player: Player): void;
  /** What cooks now (all stoves); call after anything changed. */
  setCooks(cooks: readonly Cook[]): void;
  /** The prep bonus of the open stove (step T1): extra dishes per batch from prep tables next to it in the kitchen annex. */
  setBonus(bonus: number): void;
  /** Counts the time down (call about once a second while the panel is open). */
  tick(): void;
}

/** A time left or needed as text: "20 s", "1 min", "2 min 5 s". */
export function cookTimeText(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  return s % 60 === 0 ? `${m} min` : `${m} min ${s % 60} s`;
}

/** What a food does in the dungeon, in words. */
export function foodEffectText(e: FoodEffect): string {
  switch (e.kind) {
    case 'heal':
      return `Heals ${e.amount} hp.`;
    case 'attack':
      return `+${e.amount} attack for the rest of the run.`;
    case 'max_hp':
      return `+${e.amount} max hp for the rest of the run.`;
    case 'attack_cooldown':
      return `Faster hits (every ${e.amount} ms) for the rest of the run.`;
  }
}

/** "Need 2 more turnip, 1 more carrot": the first words under a greyed Cook or Brew button. */
export function shortText(inputs: readonly RecipeInput[]): string {
  const miss = inputs.filter((i) => i.have < i.need).map((i) => `${i.need - i.have} more ${getMaterialType(i.id).name.toLowerCase()}`);
  return miss.length ? `Need ${miss.join(', ')}` : '';
}

/** Compare the requested batch against the bag. Prep tables add portions without costing ingredients. */
export function batchShortage(food: FoodType, materials: Player['materials'], requested: number): string {
  const full = Object.entries(batchInputs(food, requested)) as [MaterialId, number][];
  const gaps = full.map(([id, need]) => ({ id, need, have: materials[id] ?? 0 })).filter(i => i.have < i.need);
  if (!gaps.length || requested <= 1) return shortText(gaps);
  const items = gaps.map(i => (i.need - i.have) + ' x ' + getMaterialType(i.id).name);
  return 'For ' + requested + ' portions, add ' + items.join(', ');
}

/** Stove cards show the name too. Compact rows elsewhere keep the icon and count. */
export function needChip(id: MaterialId, have: number, need: number, showName = false): HTMLElement {
  const chip = el('span', have < need ? 'need short' : 'need ok');
  const img = el('img', 'need-icon');
  img.src = materialIconUrl(id);
  img.alt = '';
  const name = getMaterialType(id).name;
  chip.title = name;
  chip.setAttribute('role', 'img');
  chip.setAttribute('aria-label', `${name}: ${have} of ${need}`);
  chip.append(img);
  if (showName) chip.append(el('span', 'need-name', name));
  chip.append(el('span', '', `${have}/${need}`));
  return chip;
}

/** What is still missing and where to get it, one entry per place (two crops from the same stall share one). */
export function shortages(inputs: readonly RecipeInput[], where?: (id: MaterialId) => string | null): { need: string; from: string }[] {
  const places = new Map<string, string[]>();
  for (const i of inputs) {
    if (i.have >= i.need) continue;
    const from = where?.(i.id) ?? '';
    const names = places.get(from) ?? [];
    names.push(`${i.need - i.have} \u00d7 ${getMaterialType(i.id).name.toLowerCase()}`);
    places.set(from, names);
  }
  return [...places].map(([from, names]) => ({ need: `Need ${names.join(', ')}`, from }));
}

export function shortageLines(inputs: readonly RecipeInput[], where?: (id: MaterialId) => string | null): HTMLElement[] {
  return shortages(inputs, where).map(({ need, from }) => {
    const line = el('div', 'catalog-sub recipe-short');
    line.append(el('strong', '', need));
    if (from) line.append(el('span', '', from));
    return line;
  });
}

/** AGAIN: the last recipe in one tap. With too little in the bag the button waits, and the row says what is missing and where to get it. */
export function againRow(o: { label: string; cls: string; inputs: readonly RecipeInput[]; can: boolean; note?: string; hint?: string; where?: ((id: MaterialId) => string | null) | undefined; start(): void }): HTMLElement {
  const row = el('div', `again-row${o.can ? '' : ' short'}`);
  const b = textButton(o.label, o.start, `${o.can ? 'primary ' : ''}${o.cls}`);
  b.disabled = !o.can;
  if (o.hint) showCropHint(b, o.hint);
  const needs = el('div', 'recipe-needs');
  for (const i of o.inputs) needs.append(needChip(i.id, i.have, i.need));
  const say = el('div', 'again-say');
  if (!o.can) {
    // One place to get it all: say it. More places: the recipe cards below have them, a list here would push those off the phone.
    const one = shortages(o.inputs, o.where).length === 1;
    say.append(...shortageLines(o.inputs, one ? o.where : undefined));
  }
  else if (o.note) say.append(el('div', 'catalog-sub', o.note));
  const under = el('div', 'again-under');
  under.append(needs, say);
  row.append(b, under);
  return row;
}

/** The top of a recipe card: the dish or drink with the time it takes beside it. */
export function recipeHead(id: MaterialId, ms: number): HTMLElement {
  const head = el('div', 'recipe-head');
  const time = el('span', 'recipe-time', cookTimeText(ms));
  time.title = 'Time to make';
  head.append(iconBox(materialIconUrl(id)), time);
  return head;
}

export function createCookingPanel(parent: HTMLElement, hooks: CookingHooks): CookingPanel {
  const shell = panelShell(parent, 'workshop-panel cooking-panel', 'Stove');
  const panel = shell.el;
  const top = el('div', 'cook-top');
  const list = el('div', 'catalog-list recipe-grid');
  shell.body.append(top, list);
  let uid: number | null = null;
  let player: Player | null = null;
  let warning = cropWarning(undefined, {});
  let pairings = new Map<string, string>();
  let cooks: readonly Cook[] = [];
  let qty = 1;
  let crop: MaterialId | undefined;
  let targetRecipe: FoodType['id'] | undefined;
  let bonus = 0;
  /** GP3-2: the last batch seen on each stove (food + dishes from the crops), so Again can repeat it. */
  const lastBatch = hooks.again ?? createAgainMemory<LastCook>();
  const batchMax = (): number => stoveBatchMaxOf(bonusesOf(player ?? { skills: undefined }));

  /** What the Again button on top offers now: a card does not offer the same once more. */
  let again: { food: string; qty: number } | null = null;
  const row = (f: FoodType, p: Player, request?: string, stock?: { bag: number; hatch: number }, choice = ''): HTMLElement => {
    const skills = bonusesOf(p);
    const can = maxBatchWith(p.materials, f, stoveBatchMaxOf(skills));
    const can0 = can > 0;
    const n = Math.min(qty, can);
    const r = el('div', `catalog-row recipe-card${can0 ? ' ready' : ' cant'}`);
    r.dataset.food = f.id;
    const slot = recipeHead(f.id, cookMs(f, skills));
    const needs = el('div', 'recipe-needs');
    const inputs: RecipeInput[] = [];
    for (const [id, need] of Object.entries(batchInputs(f, n || 1)) as [MaterialId, number][]) {
      const have = p.materials[id] ?? 0;
      inputs.push({ id, have, need });
      needs.append(needChip(id, have, need, true));
    }
    // The grid already sorts cookable recipes first. Its first matching card gets the single shortcut.
    if (hasFishIngredient(inputs)) r.dataset.catchRecipe = f.name;
    const owned = p.materials[f.id] ?? 0;
    const info = el('div', 'catalog-info');
    info.append(rankName('div', 'catalog-name', !stock && owned > 0 ? `${f.name} (${owned})` : f.name, f.id));
    info.append(needs, ...shortageLines(inputs, hooks.ingredientHint));
    if (hooks.craved?.(f.id)) info.append(recipeCraving(f.name));
    if (request) info.append(el('div', 'catalog-sub recipe-request', request));
    if (stock) {
      const counts = el('div', 'catalog-sub', `Bag ${stock.bag} · Counter ${stock.hatch} left`);
      if (stock.bag || stock.hatch) counts.classList.add('cook-left');
      info.append(counts);
    }
    if (n < qty && (can0 || (crop && qty > 1))) info.append(el('div', 'catalog-sub cook-missing', batchShortage(f, p.materials, qty)));
    if (can0 && (bonus > 0 || n < qty)) {
      info.append(el('div', 'catalog-sub', `Makes ${cookYield({ qty: n, bonus })} for this batch${bonus ? ` (+${bonus} included)` : ''}.`));
    }
    const split = crop && can0 ? splitHarvest(f, p.materials, crop, n, hooks.eventDrinks?.() ?? false) : null;
    const start = (amount: number) => {
      if (uid !== null) hooks.start(uid, f, amount, split?.qty === amount ? split.drink : undefined);
    };
    const b = textButton(n > 1 ? `Cook x${n}` : 'Cook', () => start(n), can0 ? 'primary' : '');
    b.disabled = can < 1;
    const lastCrop = warning(f.inputs, n);
    showCropHint(b, lastCrop || choice);
    r.append(slot, info, b);
    // Reuse a smaller batch that already saves a drink. One alternative per card.
    const saveCrop = lastCrop && n > 1;
    const brew = split && getDrinkType(split.drink);
    const usesLast = split && brew && warning(f.inputs, split.qty, brew.inputs);
    const drink = brew ? 'Leaves enough for ' + brew.name + (usesLast ? ' or keep one for Fenna' : '') : '';
    if (split?.qty === n) info.append(el('div', 'catalog-sub cook-left', drink));
    const smaller = split && split.qty < n ? split.qty : saveCrop ? n - 1 : 0;
    if (smaller) {
      const alt = textButton('', () => start(smaller), 'cook-split');
      const plates = bonus ? ' (' + cookYield({ qty: smaller, bonus }) + ' total)' : '';
      const note = [split?.qty === smaller && drink, saveCrop && !usesLast && 'Keep one for Fenna'].filter(Boolean).join(' and ');
      alt.append(el('span', '', 'Cook x' + smaller + plates), el('span', '', note));
      r.append(alt);
    }
    // COOK FOR THE COUNTER (28 Dec): one tap for exactly what the counter lacks. One alternative per card, so not beside the one above.
    const short = smaller ? 0 : hooks.counterShort?.(f.id) ?? 0;
    const fill = counterBatch(short, bonus, can);
    if (fill && fill !== n && !(again?.food === f.id && again.qty === fill)) {
      const alt = textButton('', () => start(fill), 'cook-split cook-fill');
      const makes = cookYield({ qty: fill, bonus });
      alt.append(el('span', '', `Cook x${fill}${bonus ? ` (${makes} total)` : ''}`), el('span', '', makes >= short ? 'Cook enough for the counter' : `The food counter has room for ${short}`));
      showCropHint(alt, warning(f.inputs, fill) || choice);
      r.append(alt);
    }
    const pairing = pairings.get(f.id);
    if (pairing) r.append(el('div', 'catalog-sub recipe-pairing', pairing));
    const variant = slotOfDish(f.id);
    const premium = variant ? f.baseValue - variant.template.baseValue : 0;
    const ingredient = variant && premium > 0 ? getMaterialType(variant.member as MaterialId).name.toLowerCase() : '';
    r.append(
      el('div', 'catalog-sub', `${moneyText(f.baseValue)} each${ingredient ? `. Includes +${premium} for ${ingredient}.` : ''}`),
      el('div', 'catalog-sub', dishDescription(f)),
    );
    if (can < 1) b.title = shortText(inputs); // S-6: the lines above already say what is missing
    return r;
  };

  // Keep the pressed Collect button and keyboard focus through clock and bag refreshes.
  let readyKey: string | undefined;
  const render = (): void => {
    const mine = uid === null ? undefined : cooks.find((c) => c.stoveUid === uid);
    if (mine) {
      lastBatch.note(mine.stoveUid, `${mine.food}:${mine.readyAt}`, { food: mine.food, qty: mine.qty });
      const food = getFoodType(mine.food);
      const left = cookReadyInMs(mine, Date.now());
      const key = left > 0 ? undefined : `${mine.stoveUid}:${mine.food}:${mine.readyAt}:${mine.qty}:${mine.bonus ?? 0}`;
      if (key && key === readyKey) return;
      readyKey = key;
      const lines: HTMLElement[] = [];
      if ((mine.bonus ?? 0) > 0) lines.push(el('div', 'catalog-sub', `${mine.qty} from the crops and ${mine.bonus} from the prep table${mine.bonus === 1 ? '' : 's'}.`));
      const title = `${cookYield(mine)} x ${food.name}`;
      if (left > 0) {
        const pct = (1 - left / cookMs(food, player ? bonusesOf(player) : undefined)) * 100;
        lines.unshift(el('div', 'catalog-sub station-time', `Cooking: ready in ${cookTimeText(left)}`));
        lines.push(el('div', 'catalog-sub', 'It cooks while the game is closed too.'));
        top.replaceChildren(stationWork('stove', { title, item: food.id, pct, lines }));
      } else {
        lines.unshift(el('div', 'catalog-sub ready-text', 'Ready!'));
        const action = textButton('Collect', () => {
          if (key && key === readyKey) hooks.collect(mine.stoveUid);
        }, 'primary collect-btn');
        top.replaceChildren(stationWork('stove', { title, item: food.id, pct: 100, lines, action }));
      }
      list.replaceChildren();
      return;
    }
    readyKey = undefined;
    const recipes = stoveRecipes(player?.materials ?? {});
    const crops = player ? stoveIngredients(player.materials, recipes) : [];
    if (crop && !crops.includes(crop)) crop = undefined;
    const step = el('div', 'panel-info cook-batch');
    const minus = textButton('-', () => { qty = Math.max(1, qty - 1); render(); }, 'cook-step');
    const plus = textButton('+', () => { qty = Math.min(batchMax(), qty + 1); render(); }, 'cook-step');
    minus.disabled = qty <= 1;
    plus.disabled = qty >= batchMax();
    const maxBtn = textButton('Max', () => { qty = batchMax(); render(); }, 'cook-max');
    maxBtn.disabled = qty >= batchMax();
    step.append(minus, el('span', 'cook-qty', bonus > 0 ? `${qty} + ${bonus}` : String(qty)), plus, maxBtn);
    step.title = 'Dishes per batch';
    // GP3-2 Again: the same dish and count as the batch just collected, when the bag has the crops (never more than before).
    const last = lastBatch.last(uid);
    const againN = player ? againCookQty(player.materials, last, batchMax()) : 0;
    const lastFood = last && player ? getFoodType(last.food as FoodType['id']) : undefined;
    const showAgain = lastFood && (!crop || Object.hasOwn(lastFood.inputs, crop)) ? lastFood : undefined;
    again = showAgain && againN > 0 ? { food: showAgain.id, qty: againN } : null;
    // The long help is folded behind a small "?" so the recipes show first (TESTER RUN 2: 5 lines before the first recipe).
    const help = helpFold(bonus > 0 ? `Prep tables touching this stove add ${bonus} dish${bonus === 1 ? '' : 'es'} to every batch, free.` : 'In the kitchen, put a prep table flush against the stove for 1 extra dish per batch.', `One batch at a time, up to ${batchMax()} dishes. Tap the stove when ready.`);
    if (top.querySelector('.help-fold[open]')) help.setAttribute('open', '');
    const gardenFocused = panel.querySelector('.cook-garden:focus');
    const barrelFocused = panel.querySelector('.cook-barrel:focus');
    const prior = top.querySelector<HTMLElement>('.cook-crops');
    const scroll = prior?.scrollLeft ?? 0;
    const againQty = againN || Math.min(last?.qty ?? 1, batchMax());
    // In the first pass, above the rest: added later the browser would scroll the open recipe out of view.
    const againEl = showAgain && last && againRow({
      label: `Again: ${againQty} x ${showAgain.name}`, cls: 'cook-again', can: againN > 0, where: hooks.ingredientHint,
      inputs: (Object.entries(batchInputs(showAgain, againQty)) as [MaterialId, number][]).map(([id, need]) => ({ id, need, have: player?.materials[id] ?? 0 })),
      note: againN < last.qty ? batchShortage(showAgain, player?.materials ?? {}, Math.min(last.qty, batchMax())) : '',
      start: () => { if (uid !== null) hooks.start(uid, showAgain, againN); },
    });
    top.replaceChildren(...(againEl ? [againEl] : []), stationHead('stove', step, help));
    // A limit says itself: why + stops here.
    if (plus.disabled) top.append(el('div', 'catalog-sub cook-limit', `This stove takes ${batchMax()} dishes at once.${bonus > 0 ? ` The prep table adds ${bonus}, free.` : ''}`));
    const walk = hooks.gardenWalk?.();

    const p = player;
    if (!p) return showRecipeGrid(shell.body, top, list, []);
    if (crops.length) {
      const strip = el('div', 'cook-crops');
      strip.setAttribute('role', 'group');
      strip.setAttribute('aria-label', 'Cook with');
      strip.append(el('span', 'cook-with', 'Cook with'));
      const select = (id?: MaterialId): void => {
        targetRecipe = undefined;
        crop = id;
        render();
        shell.body.scrollTop = 0;
        const chosen = top.querySelector<HTMLButtonElement>('.cook-crops [aria-pressed=true]');
        chosen?.focus({ preventScroll: true });
        chosen?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      };
      const all = textButton('All recipes', () => select(), 'cook-all');
      all.setAttribute('aria-pressed', String(!crop));
      strip.append(all);
      for (const id of crops) {
        const name = getMaterialType(id).name;
        const b = textButton(name + ' (' + p.materials[id] + ')', () => select(crop === id ? undefined : id), 'cook-crop');
        b.dataset.crop = id;
        b.setAttribute('aria-pressed', String(crop === id));
        const icon = el('img');
        icon.alt = '';
        icon.src = materialIconUrl(id);
        b.prepend(icon);
        strip.append(b);
      }
      top.append(strip);
      strip.scrollLeft = scroll;
    }
    const brew = crop && hooks.barrelRecipe && lastHarvest(crop, p.materials);
    const visit = brew && hooks.barrelRecipe?.(brew);
    // Both repeat and recipe buttons spend the filtered crop. The cook skill can still spare it.
    const choice = visit && brew && crop
      ? 'Last ' + p.materials[crop] + ' x ' + getMaterialType(crop).name.toLowerCase() + '. Cook or brew ' + getDrinkType(brew).name + '.' : '';
    if (againEl && showAgain) showCropHint(againEl.querySelector('button')!, warning(showAgain.inputs, againN) || choice);
    if (visit && brew) {
      const button = textButton('Walk to barrel: ' + getDrinkType(brew).name, visit, 'recipe-jump cook-barrel');
      top.append(button);
      if (barrelFocused) button.focus({ preventScroll: true });
    }
    const { ready, missing } = filterStoveRecipes(recipes, crop);
    const visible = [...ready, ...missing];
    const requests = recipeRequestHints(p.seen, visible);
    const pair = cropPair(crop, visible, ready, requests, p.materials, hooks.availablePlates);
    const focused = list.querySelector<HTMLElement>('.recipe-card:focus')?.dataset.food;
    // Choose the catch shortcut in the original ready-first order before promoting a requested dish.
    const cards = visible.map(food => row(food, p, requests.get(food.id), pair.get(food.id), choice));
    // A recipe jump can leave the garden shortcut several screens above the player.
    // Keep a single route, including after seasonal recipes refresh the grid.
    const garden = walk && !crop ? textButton('', walk, 'cook-garden') : null;
    const placeGarden = (id: string | undefined) => {
      if (!garden) return;
      const food = visible.find(f => f.id === id);
      targetRecipe = food?.id;
      const card = food && Object.hasOwn(food.inputs, 'turnip') ? cards.find(c => c.dataset.food === id) : undefined;
      garden.textContent = card ? 'Walk to garden' : 'Walk to garden for turnips';
      garden.classList.toggle('primary', !!card);
      garden.classList.toggle('recipe-jump', !card);
      if (card) card.append(garden);
      else top.insertBefore(garden, top.querySelector('.recipe-jump'));
    };
    placeGarden(targetRecipe);
    if (pair.size) {
      const catchCard = cards.find(card => card.dataset.catchRecipe);
      for (const card of cards) if (card !== catchCard) delete card.dataset.catchRecipe;
      for (const id of [...pair.keys()].reverse()) {
        const index = cards.findIndex(card => card.dataset.food === id);
        if (index > 0) cards.unshift(...cards.splice(index, 1));
      }
      // A shortcut to the first card would push its Cook button below the phone viewport.
      if (catchCard && cards[0] === catchCard) delete catchCard.dataset.catchRecipe;
    }
    showRecipeGrid(shell.body, top, list, cards, card => placeGarden(card.dataset.food));
    if (gardenFocused && garden) garden.focus({ preventScroll: true });
    else if (focused) recipeCard(focused)?.focus({ preventScroll: true });
  };

  const recipeCard = (id: string) => {
    const card = list.querySelector<HTMLElement>(`[data-food="${id}"]`);
    if (card) card.tabIndex = -1;
    return card;
  };
  return {
    el: panel,
    focusRecipe(id) {
      targetRecipe = id;
      if (hooks.gardenWalk?.()) render();
      const card = recipeCard(id);
      if (card) jumpToRecipe(shell.body, card);
    },
    get stoveUid() { return uid; },
    open(u, ingredient) {
      targetRecipe = undefined;
      crop = ingredient;
      uid = u;
      render();
      // The host reveals a specific crop after showing the panel. All recipes is at the start.
      const strip = top.querySelector<HTMLElement>('.cook-crops');
      if (strip && !crop) strip.scrollLeft = 0;
      if (ingredient) shell.body.scrollTop = 0;
    },
    refresh(p) { player = p; pairings = recipePairingHints(p.seen); warning = cropWarning(p.seen, p.materials); render(); },
    setCooks(c) { cooks = c; render(); },
    setBonus(b) { bonus = b; render(); },
    tick() { if (uid !== null && cooks.some((c) => c.stoveUid === uid)) render(); },
  };
}
