// BAIT TRAY (owner 4 Dec: "the fishing thing with bait is very awkward in looks and play"): a small tackle tray above the hotbar,
// shown ONLY by fishable water between casts (rules baitRow.ts): a rod mark, ONE round bait slot (the dish's icon + a count badge, or
// an empty hook = no bait) and one plain line saying what the bait does (the real rule, shared/src/fishBait.ts: the next cast is a rare
// or better fish of the dish's family; the dish is used up) with the little icons of the fish it can bring. A tap on the slot opens a
// mini sheet of round slots (No bait + every bait dish in the bag); the choice is remembered on this device. Lantern Dark, 44 px
// touch targets, never over a panel (lakeBait3d.css). No rules here: what is bait comes from @pixel-hotel/shared.
import {
  baitEffectText,
  baitFishIds,
  baitOffers,
  defaultBait,
  FAMILY_FISH_WORDS,
  getCatchType,
  type BaitOffer,
  type MaterialId,
} from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { gainIconUrl } from '../../ui/itemIcon.ts';
import { goalCatch, goalComparison, goalHint, knownTargets, startGoal, weeklyFish, type FishGoal } from './fishGoal.ts';
import { baitTrayBottom } from './baitRow.ts';

/** The device key of the remembered bait (a dish id, '' = no bait). */
export const BAIT_PREF_KEY = 'pixel-hotel.bait';

const HOOK_SVG =
  '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 2v12a4 4 0 1 1-8 0v-2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M4 12l-2 2.5M4 12l2.4 1.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="2.6" r="1.6" fill="currentColor"/></svg>';
const ROD_SVG =
  '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3 21L20 4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="7" cy="17" r="2.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M20 4c1.5 3 1.5 7 0 11" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="1.6 1.6"/></svg>';

function readPref(): string | null {
  try {
    return localStorage.getItem(BAIT_PREF_KEY);
  } catch {
    return null;
  }
}
function writePref(dish: string): void {
  try {
    localStorage.setItem(BAIT_PREF_KEY, dish);
  } catch {
    // private mode: the choice lasts this session only
  }
}

export interface BaitTray {
  /** The bait for the next cast (null = none). */
  readonly pick: BaitOffer | null;
  /** Re-read the bag (after a catch, a cast, entering a place). */
  refresh(materials: Partial<Record<MaterialId, number>>): void;
  /** Show or hide (the caller applies baitTrayShown). */
  show(on: boolean): void;
  readonly shown: boolean;
  records(best: Readonly<Record<string, number>>): void;
  caught(id: string, cm: number | null, oldBest: number): void;
}

export function createBaitTray(ui: HTMLElement): BaitTray {
  let offers: BaitOffer[] = [];
  let bag: Partial<Record<MaterialId, number>> | undefined;
  let pick: BaitOffer | null = null;
  let memo: string | null = readPref(); // the remembered dish ('' = no bait); kept in memory too (private mode)
  let shown = false;

  const tray = el('div', 'ui-hud bait-tray');
  tray.hidden = true;
  const rod = el('span', 'bait-rod');
  rod.innerHTML = ROD_SVG;
  const slot = el('button', 'bait-slot');
  slot.type = 'button';
  const info = el('div', 'bait-info');
  const name = el('div', 'bait-name');
  const effect = el('div', 'bait-effect');
  const fish = el('div', 'bait-fish');
  info.append(name, effect, fish);
  let best: Readonly<Record<string, number>> = {};
  let goal: FishGoal | null = null;
  let weekly = weeklyFish(Date.now());
  const goalButton = el('button', 'bait-goal');
  goalButton.type = 'button';
  goalButton.setAttribute('aria-expanded', 'false');
  const targetIcon = el('img', 'bait-fish-icon');
  targetIcon.alt = '';
  goalButton.append(rod, targetIcon, el('span', '', 'Goal'));
  const progress = el('div', 'bait-progress');
  progress.id = 'bait-progress';
  progress.setAttribute('role', 'status');
  goalButton.setAttribute('aria-describedby', progress.id);
  info.append(progress);
  tray.append(slot, info, goalButton);
  const sheet = el('div', 'ui-hud bait-sheet');
  sheet.hidden = true;
  ui.append(tray, sheet);

  const place = (): void => {
    const bar = ui.querySelector<HTMLElement>('.hotbar');
    const r = bar?.getBoundingClientRect();
    const bottom = baitTrayBottom(window.innerHeight, r && r.height > 0 ? r.top : null);
    tray.style.bottom = `${bottom}px`;
    const offset = bottom + Math.max(58, tray.offsetHeight) + 8;
    ui.style.setProperty('--bait-toast-bottom', `${offset}px`);
    sheet.style.bottom = `${offset}px`;
    sheet.style.maxHeight = `min(46dvh, calc(100dvh - ${offset + 12}px))`;
  };
  window.addEventListener('resize', () => shown && place());

  const slotFace = (b: HTMLElement, o: BaitOffer | null): void => {
    b.replaceChildren();
    if (!o) {
      const hook = el('span', 'bait-hook');
      hook.innerHTML = HOOK_SVG;
      b.append(hook);
      return;
    }
    const img = el('img', 'bait-icon');
    img.src = gainIconUrl(o.dish);
    img.alt = '';
    b.append(img, el('span', 'bait-count', String(o.count)));
  };

  const drawGoal = (): void => {
    goalButton.classList.toggle('on', !!goal);
    const target = goal ? goal.species : weekly.id;
    rod.hidden = !!target;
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
    goalButton.setAttribute('aria-label', goal ? 'Change fishing goal' : 'Set fishing goal');
    if (shown) place();
  };

  const draw = (): void => {
    slotFace(slot, pick);
    slot.classList.toggle('empty', !pick);
    fish.replaceChildren();
    if (pick) {
      slot.setAttribute('aria-label', `Bait: ${pick.name}, ${pick.count} left. Tap to change.`);
      name.textContent = `${pick.name} on the hook`;
      effect.textContent = baitEffectText(pick.family);
      for (const id of baitFishIds(pick.family)) {
        const i = el('img', 'bait-fish-icon');
        i.src = gainIconUrl(id);
        i.alt = getCatchType(id).name;
        i.title = getCatchType(id).name;
        fish.append(i);
      }
    } else if (offers.length > 0) {
      name.textContent = 'No bait';
      effect.textContent = 'Tap the hook to add bait for rarer fish.';
      slot.setAttribute('aria-label', 'No bait. Tap to choose bait.');
    } else {
      name.textContent = 'No bait';
      effect.textContent = 'You can fish without bait.';
      slot.setAttribute('aria-label', `${effect.textContent} Tap for bait tips.`);
    }
    drawGoal();
  };

  const closeSheet = (): void => {
    sheet.hidden = true;
    slot.classList.remove('open');
    goalButton.setAttribute('aria-expanded', 'false');
  };
  const choose = (o: BaitOffer | null): void => {
    pick = o;
    memo = o ? o.dish : '';
    writePref(memo);
    closeSheet();
    draw();
  };
  const openGoals = (): void => {
    closeSheet();
    sheet.classList.add('bait-goals');
    sheet.replaceChildren(el('strong', '', 'Fishing goal'), el('div', 'bait-goal-note', 'Goals last this session. Fish vary by water.'));
    const option = (id: string, title: string, sub: string) => {
      const button = el('button', 'bait-target');
      button.type = 'button';
      if (id) {
        const icon = el('img', 'bait-icon');
        icon.src = gainIconUrl(id);
        icon.alt = '';
        button.append(icon);
      }
      const label = el('span', '', title);
      if (id === weekly.id) {
        button.classList.add('bait-weekly');
        label.prepend(el('small', '', `This week · Changes ${weekly.changes}`));
      }
      if (sub) label.append(el('small', '', sub));
      button.append(label);
      button.setAttribute('aria-pressed', String(goal?.species === id));
      button.addEventListener('click', () => {
        if (goal?.species !== id) goal = startGoal(id, best);
        closeSheet();
        drawGoal();
        goalButton.focus({ preventScroll: true });
      });
      sheet.append(button);
    };
    const record = (id: string) => best[id] ? ` · Best ${best[id]} cm` : '';
    option(weekly.id, weekly.name + record(weekly.id), goalHint(weekly.id, pick, bag));
    const known = knownTargets(best);
    option('', 'Any fish', known.length ? 'Count every fish you land.' : 'Catch a fish to add it below.');
    if (goal) {
      const clear = el('button', 'bait-target', `Clear goal · ${goal.catches} ${goal.catches === 1 ? 'catch' : 'catches'}`);
      clear.type = 'button';
      clear.addEventListener('click', () => {
        goal = null;
        closeSheet();
        drawGoal();
        goalButton.focus({ preventScroll: true });
      });
      sheet.append(clear);
    }
    for (const f of known) {
      if (f.id !== weekly.id) option(f.id, f.name + record(f.id), goalHint(f.id, pick, bag));
    }
    sheet.hidden = false;
    sheet.scrollTop = 0;
    goalButton.setAttribute('aria-expanded', 'true');
    place();
  };
  const openSheet = (): void => {
    closeSheet();
    sheet.classList.remove('bait-goals');
    sheet.replaceChildren();
    const opt = (o: BaitOffer | null): void => {
      const b = el('button', 'bait-slot bait-opt');
      b.type = 'button';
      slotFace(b, o);
      b.classList.toggle('empty', !o);
      b.classList.toggle('on', o ? pick?.dish === o.dish : !pick);
      b.setAttribute('aria-label', o ? `${o.name}: bait for ${FAMILY_FISH_WORDS[o.family]}` : 'No bait');
      b.title = o ? `${o.name}: ${FAMILY_FISH_WORDS[o.family]}` : 'No bait';
      b.addEventListener('click', () => choose(o));
      sheet.append(b);
    };
    opt(null);
    for (const o of offers) opt(o);
    if (offers.length === 0) sheet.append(el('div', 'bait-sheet-note', `Roasted turnip attracts ${FAMILY_FISH_WORDS.pond}.`));
    sheet.hidden = false;
    slot.classList.add('open');
  };
  const goalsOpen = () => !sheet.hidden && sheet.classList.contains('bait-goals');
  slot.addEventListener('click', () => sheet.hidden || goalsOpen() ? openSheet() : closeSheet());
  goalButton.addEventListener('click', () => goalsOpen() ? closeSheet() : openGoals());
  // A press anywhere else closes the sheet (it never blocks the room).
  window.addEventListener('pointerdown', (e) => {
    if (!sheet.hidden && !sheet.contains(e.target as Node) && !slot.contains(e.target as Node) && !goalButton.contains(e.target as Node)) closeSheet();
  }, true);

  return {
    get pick() {
      return pick;
    },
    get shown() {
      return shown;
    },
    refresh(materials) {
      bag = materials;
      offers = baitOffers(materials);
      // The remembered dish while the bag holds it (a used-up bait comes back by itself once you cook more).
      pick = defaultBait(offers, memo);
      draw();
      // The records refresh that follows redraws open goals with this bag.
      if (!sheet.hidden && !goalsOpen()) openSheet();
    },
    records(records) {
      best = records;
      if (goalsOpen()) openGoals();
    },
    caught(id, cm, oldBest) {
      if (!goal) return;
      goal = goalCatch(goal, id, cm, oldBest);
      drawGoal();
    },
    show(on) {
      // The bank check also covers players still fishing when the weekly pick changes.
      if (on && Date.now() >= weekly.endsAt) {
        weekly = weeklyFish(Date.now());
        drawGoal();
        if (goalsOpen()) openGoals();
      }
      if (on === shown) return;
      shown = on;
      tray.hidden = !on;
      if (on) place();
      else closeSheet();
    },
  };
}
