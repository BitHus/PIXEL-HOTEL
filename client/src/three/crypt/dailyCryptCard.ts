// THE CRYPT DOOR CARD (RT2 choice; made calm 23 Dec after a blind playtest): one glance says how deep it goes, what you can win and what a
// fall costs; the price stands on the Enter button. One row per open run (the crypt / today's crypt / the Elder crypt), each with one short
// line; the long words (twist, shard ladder, elders, aim) wait behind "Details", the food behind "Pack food". Words: entryLines.ts and
// shared dungeon/dailyRun.ts dailyCryptLines; the start goes through GameAPI dungeonStart(lunch, { daily }). Used by crypt3d askEnter and
// the land's crypt steps.
import { DUNGEON_KEY_COST, FOOD_TYPES, bonusesOf, dailyCryptLines, elderTierOpen, lunchBoxMaxOf, type DungeonRun, type FoodId, type GameAPI } from '@pixel-hotel/shared';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import { el, textButton } from '../../ui/dom.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { createLunchPicker } from '../../ui/lunchPicker.ts';
import { CRYPT_ENTRY_LINES, ELDER_TIER_TITLE, dailyRowLine, defaultRun, elderEntryLine, elderTierLine, elderTierShort, enterLabel, type RunKind } from './entryLines.ts';
import { tripEntryLine } from '../core/tripCard3d.ts';
import './dailyCrypt3d.css';

interface RunRow {
  kind: RunKind;
  name: string;
  line: string;
  /** A picture of the extra prize (today's shard while it is still to earn). */
  prize?: string;
  /** What "Details" says while this run is picked. */
  details: string[];
}

/** The run rows: a tap picks one (gold outline). */
function runRows(rows: readonly RunRow[], first: RunKind, onPick: (row: RunRow) => void): HTMLElement {
  const box = el('div', 'crypt-runs');
  const buttons = rows.map((r) => {
    const b = el('button', 'btn crypt-run');
    b.type = 'button';
    b.dataset.run = r.kind;
    const words = el('span', 'crypt-run-words');
    words.append(el('span', 'crypt-run-name', r.name), el('span', 'crypt-run-line', r.line));
    b.append(words);
    if (r.prize) {
      const img = el('img', 'crypt-run-prize');
      img.src = r.prize;
      img.alt = '';
      img.draggable = false;
      b.append(img);
    }
    b.addEventListener('click', () => pick(r));
    return b;
  });
  const pick = (r: RunRow): void => {
    for (const b of buttons) {
      const on = b.dataset.run === r.kind;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    }
    onPick(r);
  };
  box.append(...buttons);
  pick(rows.find((r) => r.kind === first) ?? rows[0]!);
  return box;
}

/** Quiet buttons in one row, each with its own fold under it; one fold open at a time, all closed at first. */
function folds(items: readonly { label: string; body: HTMLElement }[]): HTMLElement {
  const box = el('div', 'crypt-more');
  const bar = el('div', 'crypt-more-bar');
  const buttons = items.map((it) => {
    const b = textButton(it.label, () => show(it.body.hidden ? it.body : null), 'crypt-more-btn');
    it.body.classList.add('crypt-more-body');
    return b;
  });
  const show = (open: HTMLElement | null): void => {
    items.forEach((it, i) => {
      it.body.hidden = it.body !== open;
      buttons[i]!.setAttribute('aria-expanded', String(it.body === open));
    });
    open?.scrollIntoView({ block: 'nearest' }); // a low screen: the card's middle scrolls
  };
  show(null);
  bar.append(...buttons);
  box.append(bar, ...items.map((it) => it.body));
  return box;
}

/**
 * The whole crypt door question with the run choice and the lunch box: null = the player said no; else the started run (or null from
 * the API, reported by the caller). `before` runs after the yes and before the start (the land leaves the realm there).
 */
export async function askCryptRun(api: GameAPI, ui: HTMLElement, before?: () => Promise<void>): Promise<{ run: DungeonRun | null } | null> {
  const p = await api.getPlayer();
  const view = await api.getDailyCrypt();
  const free = p.wallet.gems < DUNGEON_KEY_COST;
  const some = (...lines: (string | null)[]): string[] => lines.filter((l): l is string => !!l);
  const aim = tripEntryLine(p, 'crypt');
  const freeLine = free ? `Free, because you have less than ${DUNGEON_KEY_COST} gems.` : null;

  const rows: RunRow[] = [{ kind: 'random', name: 'The crypt', line: 'New rooms every time', details: some(freeLine, elderEntryLine(), aim) }];
  if (view.enabled) {
    const w = dailyCryptLines(view);
    rows.push({
      kind: 'daily',
      name: "Today's crypt",
      line: dailyRowLine(view),
      ...(view.claimed ? {} : { prize: materialIconUrl('crypt_shard') }),
      details: some(freeLine, w.twist, w.reward, `${w.ladder} ${w.next}`, aim),
    });
  }
  if (elderTierOpen(p.seen)) rows.push({ kind: 'elders', name: ELDER_TIER_TITLE, line: elderTierShort(), details: some(freeLine, elderTierLine(), aim) });

  const extra = el('div', 'crypt-entry-body');
  const facts = el('div', 'crypt-entry-lines');
  for (const l of CRYPT_ENTRY_LINES) {
    const row = el('div', 'crypt-entry-line');
    row.append(el('span', `crypt-entry-icon crypt-entry-${l.icon}`), el('span', '', l.text));
    facts.append(row);
  }
  let kind: RunKind = 'random';
  const details = el('div', 'crypt-details');
  const choice = runRows(rows, defaultRun(view, p.seen), (r) => {
    kind = r.kind;
    details.replaceChildren(...r.details.map((t) => el('div', '', t)));
  });
  const max = lunchBoxMaxOf(bonusesOf(p));
  const lunch = createLunchPicker(p.materials, max);
  const hasFood = FOOD_TYPES.some((f) => (p.materials[f.id] ?? 0) > 0);
  extra.append(facts, ...(rows.length > 1 ? [choice] : []), folds([{ label: 'Details', body: details }, { label: hasFood ? 'Pack food' : 'Lunch box', body: lunch.el }]));

  // The price is on the button itself (enterLabel), so the question has no price tag of its own.
  if (!(await confirmBuy(ui, { title: 'The crypt', name: '', detail: '', price: null, noPrice: true, yes: enterLabel(free), cls: 'crypt-entry', extra }))) return null;
  await before?.();
  const elderTier = (kind as RunKind) === 'elders';
  const run = await api.dungeonStart(lunch.chosen() as FoodId[], { daily: (kind as RunKind) === 'daily', ...(elderTier ? { elderTier } : {}) });
  return { run };
}
