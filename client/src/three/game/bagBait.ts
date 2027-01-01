// The bag and every fishing place share a single session choice. Never re-arm a dish after it runs out.
import { baitFishIds, baitOffers, getCatchType, getMaterialType, stillOffered, type BaitOffer, type FishBait, type MaterialId } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { gainIconUrl } from '../../ui/itemIcon.ts';
import { threeCasts, threeCastText } from './threeCasts.ts';
import { catchSupper } from './catchSupper.ts';
import { goalCatch, goalComparison, goalHint, goalHook, knownTargets, startGoal, weeklyFish, type FishGoal } from './fishGoal.ts';

let bag: Partial<Record<MaterialId, number>> = {};
let pick: BaitOffer | null = null;
/** The picked dish that ran out with the last cast: only that same dish coming back picks it again. */
let ranOut: BaitOffer | null = null;
let goal: FishGoal | null = null;
let best: Readonly<Record<string, number>> = {};

export function bagBait(): FishBait | undefined {
  return pick ? { dish: pick.dish, family: pick.family } : undefined;
}

export function setBagBait(choice: FishBait | null): void {
  pick = choice ? stillOffered(baitOffers(bag), choice) : null;
  ranOut = null;
}

export function refreshBagBait(materials: Partial<Record<MaterialId, number>>): FishBait | undefined {
  bag = materials;
  if (pick && (bag[pick.dish as MaterialId] ?? 0) <= 0) {
    ranOut = pick;
    pick = null;
  }
  return bagBait();
}

/** BAIT KEPT: the dish of this cast is back in the bag. When it was the last one, the choice comes back with it. */
export function baitReturned(dish: string): void {
  bag = { ...bag, [dish]: (bag[dish as MaterialId] ?? 0) + 1 };
  if (!pick && ranOut?.dish === dish) pick = ranOut;
  ranOut = null;
}

/** The line when the last portion of a bait goes into the water. */
export const lastBaitText = (dish: string): string => `Your last ${getMaterialType(dish as MaterialId).name} is on the hook.`;

export function setBagFishRecords(records: Readonly<Record<string, number>>): void {
  best = records;
}

export function recordBagCatch(id: string, cm: number | null, oldBest: number): void {
  if (cm !== null) catchSupper.caught(id);
  if (goal) goal = goalCatch(goal, id, cm, oldBest);
}

/** An inline picker with no floating HUD or global listeners. Redrawing the bag keeps the outing. */
export function createBagFishGoal(parent: HTMLElement, onHook: (dish: string | null) => void): void {
  const box = el('div', 'bag-fish-goal');
  const goalButton = el('button', 'bait-goal');
  goalButton.type = 'button';
  goalButton.setAttribute('aria-expanded', 'false');
  const targetIcon = el('img', 'bait-fish-icon');
  targetIcon.alt = '';
  const progress = el('span', 'bait-progress');
  progress.id = 'bait-progress';
  progress.setAttribute('role', 'status');
  goalButton.setAttribute('aria-describedby', progress.id);
  goalButton.append(targetIcon, el('span', '', 'Goal'), progress);
  const sheet = el('div', 'bait-goals');
  sheet.hidden = true;
  const hook = el('button', 'bait-hook');
  hook.type = 'button';
  box.append(goalButton, hook, sheet);
  parent.append(box);

  let weekly = weeklyFish(Date.now());
  const suggestion = () => {
    const round = threeCasts.round;
    if (round) return round.done || round.pending ? null : goalHook(round.target.id, pick, bag);
    if (catchSupper.step) {
      const needsPerch = catchSupper.step === 'catch' || (catchSupper.step === 'cook' && !bag.pebble_perch);
      return needsPerch ? goalHook('pebble_perch', pick, bag) : null;
    }
    return goal ? goalHook(goal.species, pick, bag) : null;
  };
  const drawGoal = (): void => {
    const round = threeCasts.round;
    goalButton.classList.toggle('on', !!goal || !!catchSupper.step || !!round);
    const target = round ? round.target.id : catchSupper.step ? 'grilled_perch' : goal ? goal.species : weekly.id;
    targetIcon.hidden = !target;
    if (target) targetIcon.src = gainIconUrl(target);
    progress.textContent = `This week · ${weekly.name}`;
    if (goal) {
      const label = goal.species ? getCatchType(goal.species).name : 'Any fish';
      progress.textContent = `${label} · ${goal.catches} caught`;
      if (goal.catches) {
        const last = goal.species ? 'Last' : getCatchType(goal.last).name;
        progress.append(el('span', 'bait-result', `${last} ${goal.cm} cm · Best ${goal.best} cm · ${goalComparison(goal)}`));
      } else if (goal.best) {
        progress.append(` · Best ${goal.best} cm`);
      }
      if (goal.species && pick && !baitFishIds(pick.family).includes(goal.species)) {
        progress.append(el('span', 'bait-warning', 'Remove bait for this fish.'));
      }
    }
    if (catchSupper.step) {
      progress.textContent = 'Catch supper';
      progress.append(el('span', 'bait-result', catchSupper.hint(bag, !!pick)));
    }
    if (round) {
      progress.textContent = round.target.name + (round.done ? ' - Round over' : ' - Three casts');
      progress.append(el('span', 'bait-result', threeCastText(round)));
      if (!round.done && pick && !baitFishIds(pick.family).includes(round.target.id)) {
        progress.append(el('span', 'bait-warning', 'Remove bait for this fish.'));
      }
    }
    const action = suggestion();
    hook.hidden = !action || !sheet.hidden;
    if (action) {
      const offer = action.offer;
      hook.textContent = offer ? `Use ${offer.name} · 1 per cast` : 'Fish without bait';
      if (offer) {
        const image = el('img', 'bait-fish-icon');
        image.src = gainIconUrl(offer.dish);
        image.alt = '';
        hook.prepend(image);
        const warning = progress.querySelector('.bait-warning');
        if (warning) warning.textContent = 'Current bait excludes this fish.';
      }
      hook.onclick = () => {
        if (!box.isConnected) return;
        const live = suggestion();
        if (!live || live.offer?.dish !== offer?.dish) return drawGoal();
        setBagBait(live.offer);
        onHook(live.offer?.dish ?? null);
      };
    }
    goalButton.setAttribute('aria-label', goal || catchSupper.step || round ? 'Change fishing goal' : 'Set fishing goal');
  };

  const closeSheet = (): void => {
    sheet.hidden = true;
    goalButton.setAttribute('aria-expanded', 'false');
  };
  goalButton.addEventListener('click', () => {
    if (!sheet.hidden) {
      closeSheet();
      return drawGoal();
    }
    weekly = weeklyFish(Date.now());
    drawGoal();
    sheet.replaceChildren(el('strong', '', 'Fishing goal'), el('div', 'bait-goal-note', 'Goals last this session. Fish vary by water.'));
    const option = (id: string, title: string, sub: string, mode: 'fish' | 'supper' | 'three' = 'fish') => {
      const button = el('button', 'bait-target');
      button.type = 'button';
      if (id) {
        const icon = el('img', 'bait-icon');
        icon.src = gainIconUrl(id);
        icon.alt = '';
        button.append(icon);
      }
      const label = el('span', '', title);
      if (mode === 'fish' && id === weekly.id) {
        button.classList.add('bait-weekly');
        label.prepend(el('small', '', `This week · Changes ${weekly.changes}`));
      }
      if (sub) label.append(el('small', '', sub));
      button.append(label);
      if (mode !== 'fish') button.dataset.goal = mode;
      const active = mode === 'three' ? !!threeCasts.round : mode === 'supper' ? !!catchSupper.step : goal?.species === id;
      button.setAttribute('aria-pressed', String(active));
      button.addEventListener('click', () => {
        if (mode !== 'three') threeCasts.clear();
        if (mode === 'three') {
          goal = null;
          catchSupper.step = null;
          if (!threeCasts.round || threeCasts.round.done) threeCasts.start(Date.now());
        } else if (mode === 'supper') {
          goal = null;
          if (!catchSupper.step || catchSupper.step === 'done') catchSupper.start();
        } else {
          catchSupper.step = null;
          if (goal?.species !== id) goal = startGoal(id, best);
        }
        closeSheet();
        drawGoal();
        goalButton.focus({ preventScroll: true });
        if (!hook.hidden) box.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
      });
      sheet.append(button);
    };
    const record = (id: string) => best[id] ? ` · Best ${best[id]} cm` : '';
    option(weekly.id, weekly.name + record(weekly.id), goalHint(weekly.id, pick, bag));
    option('grilled_perch', catchSupper.step === 'done' ? 'Catch supper again' : 'Catch supper',
      'Catch a Pebble perch, cook it with 1 turnip and serve it.', 'supper');
    const round = threeCasts.round;
    const target = round && !round.done ? round.target : weekly;
    option(target.id, round?.done ? 'Retry three casts' : 'Three casts',
      'Land the longest ' + target.name + ' in three casts. Misses and stops count.', 'three');
    const known = knownTargets(best);
    option('', 'Any fish', known.length ? 'Count every fish you land.' : 'Catch a fish to add it below.');
    if (goal || catchSupper.step || round) {
      const clear = el('button', 'bait-target', goal ? `Clear goal · ${goal.catches} ${goal.catches === 1 ? 'catch' : 'catches'}` : 'Clear goal');
      clear.type = 'button';
      clear.addEventListener('click', () => {
        threeCasts.clear();
        goal = null;
        catchSupper.step = null;
        closeSheet();
        drawGoal();
        goalButton.focus({ preventScroll: true });
      });
      sheet.append(clear);
    }
    for (const f of known) {
      if (f.id !== weekly.id) option(f.id, f.name + record(f.id), goalHint(f.id, pick, bag));
    }
    hook.hidden = true;
    sheet.hidden = false;
    sheet.scrollTop = 0;
    goalButton.setAttribute('aria-expanded', 'true');
    // The picker sits below the last bait. Keep its first choices visible even with a long list of records.
    const grid = box.closest('.inv3d-grid');
    const tall = grid && sheet.offsetHeight > grid.clientHeight;
    sheet.scrollIntoView({ block: tall ? 'start' : 'nearest', inline: 'nearest', behavior: 'instant' });
  });
  drawGoal();
}
