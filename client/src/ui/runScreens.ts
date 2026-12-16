// The dungeon's screens (step 9): the Resume panel (a run loaded from a save, or the tab was
// hidden), the exit choice (Go deeper / Leave), and the death and leave summaries. All are
// centered panels in the frame style over a dim shade (like "Buy this?").

import { rankName } from './rank.ts';
import { getFurnitureType, getMaterialType, type RunBag, type RunResult } from '@pixel-hotel/shared';
import { el, textButton } from './dom.ts';
import { gemIconUrl } from './itemIcon.ts';
import { pixelIcon } from './pixelIcons.ts';
import { moneyWords } from './moneyWord.ts';

function modal(parent: HTMLElement, title: string, cls = ''): { shade: HTMLElement; box: HTMLElement } {
  const shade = el('div', 'confirm-shade run-shade');
  const box = el('div', `ui-panel confirm-panel run-panel ${cls}`.trim());
  box.setAttribute('role', 'dialog');
  box.append(el('h2', 'panel-title plate', title));
  shade.appendChild(box);
  parent.appendChild(shade);
  return { shade, box };
}

/** "Paused" with one Resume button. Resolves when tapped (or Enter / Space). */
export function showResume(parent: HTMLElement, text: string): Promise<void> {
  return new Promise((resolve) => {
    const { shade, box } = modal(parent, 'Paused');
    const done = (): void => {
      window.removeEventListener('keydown', onKey, true);
      shade.remove();
      resolve();
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      done();
    };
    const go = textButton('Resume', done, 'confirm-yes');
    box.append(el('div', 'panel-info', text), el('div', 'confirm-buttons', ''));
    box.lastElementChild?.append(go);
    window.addEventListener('keydown', onKey, true);
    go.focus();
  });
}

export type ExitAnswer = 'deeper' | 'leave' | 'stay';

/** The exit: Go deeper (the bag stays at risk) or Leave (bank the bag). 'stay' = not yet. */
export function exitDescription(place: 'mine' | 'crypt', floor: number, maxFloors: number): string {
  if (floor >= maxFloors) return `Leave the ${place} and bring your bag home.`;
  return `${place === 'mine' ? 'Depth' : 'Floor'} ${floor} of ${maxFloors}. Go deeper and your bag stays at risk. Leave to keep it safe.`;
}

export function showExitChoice(parent: HTMLElement, o: { place?: 'mine' | 'crypt'; floor: number; maxFloors: number; slots: number; gold: number; notes?: string[] }): Promise<ExitAnswer> {
  return new Promise((resolve) => {
    const deeper = o.floor < o.maxFloors;
    const { shade, box } = modal(parent, deeper ? 'Stairs down' : 'The way out');
    const finish = (a: ExitAnswer): void => {
      shade.remove();
      resolve(a);
    };
    const bag = o.slots === 0 && o.gold === 0 ? 'Your bag is empty.' : `In your bag: ${o.slots} ${o.slots === 1 ? 'slot' : 'slots'} and ${o.gold} ${moneyWords()}.`;
    box.append(
      el('div', 'panel-info', exitDescription(o.place ?? 'crypt', o.floor, o.maxFloors)),
      el('div', 'panel-info', bag),
    );
    // 3.1 TRIP LINE + HAUL VALUE: what this trip is for and what the bag is worth (three/core/tripCard3d.ts).
    for (const n of o.notes ?? []) box.append(el('div', 'panel-info run-trip-note', n));
    const row = el('div', 'confirm-buttons');
    row.append(textButton('Not yet', () => finish('stay')));
    if (deeper) row.append(textButton('Go deeper (risk it)', () => finish('deeper'), 'run-deeper'));
    const leave = textButton(deeper ? 'Leave (keep bag)' : 'Leave', () => finish('leave'), 'confirm-yes');
    row.append(leave);
    box.append(row);
    leave.focus();
  });
}

const KILLER: Record<string, string> = {
  slime: 'A slime',
  skeleton: 'A skeleton',
  bat: 'A bat',
  twin_ooze: 'A twin ooze',
  ooze_bit: 'A small ooze',
  bone_king: 'The Bone King',
  mimic: 'A mimic',
  ash_bowman: "An Ash Bowman's arrow",
  laser_sentinel: "A Laser Sentinel's beam",
  laser: 'A wall laser',
  wickling: "A Wickling's burst",
  tomb_ram: "A Tomb Ram's charge",
  spike_trap: 'A spike plate',
  dart_trap: 'A dart trap',
};

/** One line per bag slot kind: "7 Bone", "Skull lamp". */
export function bagLines(bag: RunBag): string[] {
  return bagItems(bag).map((l) => l.text);
}

/** The bag's lines with the item id of each (for its rank colour). */
export function bagItems(bag: RunBag): { id: string; text: string }[] {
  const materials = new Map<string, number>();
  const furniture = new Map<string, number>();
  for (const s of bag.slots) {
    if (s.kind === 'material') materials.set(s.id, (materials.get(s.id) ?? 0) + s.qty);
    else furniture.set(s.typeId, (furniture.get(s.typeId) ?? 0) + 1);
  }
  const lines = [...materials].map(([id, n]) => ({ id, text: `${n} ${getMaterialType(id as never).name}` }));
  for (const [id, n] of furniture) lines.push({ id, text: n > 1 ? `${n} x ${getFurnitureType(id).name}` : getFurnitureType(id).name });
  return lines;
}

/** The run combines overflow from all floors with ore lost on rescue. */
export function mineLossText(lost: RunBag): string {
  const count = lost.slots.reduce((sum, slot) => sum + (slot.kind === 'material' ? slot.qty : 1), 0);
  if (!count) return 'You kept everything in your bag.';
  return count === 1 ? '1 item lost or left behind.' : count + ' items lost or left behind.';
}

function list(title: string, bag: RunBag): HTMLElement {
  const box = el('div', 'run-list');
  box.append(el('div', 'run-list-title', title));
  const lines = bagItems(bag);
  if (bag.gold > 0) {
    const g = el('div', 'away-total');
    g.append(pixelIcon('coin'), el('span', '', `${bag.gold} ${moneyWords()}`));
    box.append(g);
  }
  if (bag.gems > 0) {
    const g = el('div', 'away-total run-gem-line');
    const img = el('img');
    img.src = gemIconUrl();
    img.alt = '';
    img.draggable = false;
    g.append(img, el('span', '', `${bag.gems} ${moneyWords()}`));
    box.append(g);
  }
  for (const l of lines) box.append(rankName('div', 'run-line', l.text, l.id));
  if (lines.length === 0 && bag.gold === 0 && bag.gems === 0) box.append(el('div', 'run-line', 'Nothing.'));
  return box;
}

/** The death or leave summary. Resolves when the player taps the button. `abandoned` = the player chose Abandon (a defeat by the rules, but not a fall). */
export function showRunResult(parent: HTMLElement, r: RunResult, backTo: string, abandoned = false, notes: string[] = []): Promise<void> {
  return new Promise((resolve) => {
    const dead = r.status === 'dead';
    const mine = r.place === 'mine';
    const title = mine
      ? dead
        ? 'You were carried out of the mine'
        : r.lanternOut
          ? 'Your lantern went out'
          : 'Back from the mine'
      : dead
        ? abandoned
          ? `You abandoned the run on floor ${r.floor}`
          : `You fell on floor ${r.floor}`
        : 'You made it out!';
    const { shade, box } = modal(parent, title, dead ? 'run-dead' : 'run-left');
    if (mine && dead) {
      box.append(el('div', 'panel-info', mineLossText(r.lost)));
      box.append(list('Brought home', r.banked));
      if (r.lost.slots.length) box.append(list('Lost or left behind', r.lost));
    } else if (dead) {
      if (r.lastHitBy && !abandoned) box.append(el('div', 'panel-info', `${KILLER[r.lastHitBy] ?? 'Something'} dealt the last hit.`));
      box.append(list('Lost', r.lost));
      if (r.banked.gold > 0 || r.banked.slots.length > 0) box.append(list('Kept', r.banked));
    } else {
      box.append(list('Brought home', r.banked));
      if (r.lost.slots.length > 0) box.append(list('Left behind (bag full)', r.lost));
    }
    for (const n of notes) box.append(el('div', 'panel-info run-trip-note', n));
    const xp = el('div', 'run-xp');
    const up = r.levelAfter > r.levelBefore ? ` (up from ${r.levelBefore}!)` : '';
    xp.textContent = `+${r.xpGained} xp. Level ${r.levelAfter}${up}`;
    box.append(xp);
    const row = el('div', 'confirm-buttons');
    const ok = textButton(`Back to the ${backTo}`, () => {
      shade.remove();
      resolve();
    }, 'confirm-yes primary');
    row.append(ok);
    box.append(row);
    ok.focus();
  });
}

/** A short white flash over the whole screen (level up). */
export function flashScreen(parent: HTMLElement, ms: number, variant?: 'hurt'): void {
  // ONE wash at a time: several hits in one tick used to stack their 0.7 yellow layers into a ~0.9 opaque yellow screen.
  if (parent.querySelector(':scope > .screen-flash')) return;
  const f = el('div', variant ? `screen-flash ${variant}` : 'screen-flash');
  f.style.setProperty('--flash-ms', `${ms}ms`);
  parent.appendChild(f);
  window.setTimeout(() => f.remove(), ms);
}
