// The dungeon's screens (step 9): the Resume panel (a run loaded from a save, or the tab was
// hidden), the exit choice (Go deeper / Leave), and the death and leave summaries. All are
// centered panels in the frame style over a dim shade (like "Buy this?").

import { rankName } from './rank.ts';
import { getClothing, getCryptTier, getFurnitureType, getMaterialType, tierPrizeText, type RunBag, type RunResult, type StopPoint, type TripProgress } from '@pixel-hotel/shared';
import { el, textButton } from './dom.ts';
import { clothingIconUrl, furnitureIconUrl, gemIconUrl } from './itemIcon.ts';
import { appendNotes } from './hintLine.ts';
import { hpBar, stopLines } from './stopLines.ts';
import { moneyText, moneyWords } from './moneyWord.ts';
import { bagTiles, cardFoot, closeCard, goalBar, tileRow } from './runCard.ts';

/** R22-FIGHT-7: the crypt's cards (ui/runCard.ts layout). Missing = the mine's and the 2D card, as they were. */
export interface CryptCard {
  /** The bag you carry, as pictures (the stairs). */
  bag?: RunBag;
  /** Part of the loot is safe already: the carry line says how much. */
  safe?: boolean;
  /** What the trip is for. */
  goal: TripProgress | null;
  /** The boss's name this trip (he has two looks). */
  boss?: string;
}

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

/** C5 RUNE GATE: the sealed stairs' line (keys still missing on this floor). */
export function sealedLine(got: number, need: number): string {
  const left = need - got;
  return `The stairs down are sealed. Find ${left} more rune ${left === 1 ? 'key' : 'keys'} (${got} of ${need}). Leaving is always open.`;
}

export function showExitChoice(parent: HTMLElement, o: { place?: 'mine' | 'crypt'; floor: number; maxFloors: number; slots: number; gold: number; bagLines?: string[]; notes?: string[]; sealed?: { got: number; need: number }; stop?: { point: StopPoint; hp: number; maxHp: number }; card?: CryptCard }): Promise<ExitAnswer> {
  return new Promise((resolve) => {
    const sealed = o.sealed && o.sealed.got < o.sealed.need ? o.sealed : null;
    const deeper = o.floor < o.maxFloors && !sealed;
    const { shade, box } = modal(parent, sealed ? 'Sealed stairs' : deeper ? 'Stairs down' : 'The way out');
    const finish = (a: ExitAnswer): void => {
      shade.remove();
      resolve(a);
    };
    const bag = o.slots === 0 && o.gold === 0 ? 'Your bag is empty.' : `In your bag: ${o.slots} ${o.slots === 1 ? 'slot' : 'slots'} and ${o.gold} ${moneyWords()}.`;
    // THE STOP POINT (3D): hp and three lines (carry, fall, deeper) say it all; the 2D card keeps its sentences.
    const place = o.place ?? 'crypt';
    const tiles = o.card?.bag ? bagTiles(o.card.bag) : [];
    if (tiles.length > 0) box.append(tileRow(tiles));
    if (o.stop) box.append(hpBar(o.stop.hp, o.stop.maxHp, o.stop.point.heal), ...(sealed ? [el('div', 'panel-info', sealedLine(sealed.got, sealed.need))] : []), stopLines(o.stop.point, place, tiles.length === 0 || o.card?.safe === true));
    else box.append(
      el('div', 'panel-info', sealed ? sealedLine(sealed.got, sealed.need) : exitDescription(place, o.floor, o.maxFloors)),
      ...(o.bagLines ?? [bag]).map(line => el('div', 'panel-info', line)),
    );
    // 3.1 TRIP LINE + HAUL VALUE: what this trip is for and what the bag is worth (three/core/tripCard3d.ts).
    if (o.card?.goal) box.append(goalBar(o.card.goal));
    appendNotes(box, o.notes ?? [], (n) => el('div', 'panel-info run-trip-note', n));
    if (o.card) {
      const small = [textButton('Not yet', () => finish('stay'))];
      if (deeper) small.push(textButton('Go deeper', () => finish('deeper'), 'run-deeper'));
      const out = textButton(o.floor < o.maxFloors ? 'Leave (keep bag)' : 'Leave', () => finish('leave'), 'confirm-yes primary');
      closeCard(box, cardFoot('confirm-buttons exit-buttons', small, out));
      out.focus();
      return;
    }
    const row = el('div', 'confirm-buttons exit-buttons');
    row.append(textButton('Not yet', () => finish('stay')));
    if (deeper) row.append(textButton('Go deeper (risk it)', () => finish('deeper'), 'run-deeper'));
    const leave = textButton(o.floor < o.maxFloors ? 'Leave (keep bag)' : 'Leave', () => finish('leave'), 'confirm-yes');
    row.append(leave);
    box.append(row);
    leave.focus();
  });
}

const KILLER: Record<string, string> = {
  slime: 'An Urnling',
  skeleton: 'A skeleton',
  bat: 'A bat',
  twin_ooze: 'A twin ooze',
  ooze_bit: 'A small ooze',
  bone_king: 'The Bone King',
  mimic: 'A mimic',
  ash_bowman: "A Gutterling's spit",
  laser_sentinel: "A Laser Sentinel's beam",
  laser: 'A wall laser',
  wickling: "A Wickling's burst",
  tomb_ram: "A Tomb Ram's charge",
  lid_warden: 'A Lid Warden',
  bell_keeper: 'A Bell Keeper',
  rock_worm: 'A Rock Worm',
  bite_book: 'A Biting Book',
  ink_spirit: "An Ink Spirit's blot",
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

function list(title: string, bag: RunBag, pictures = false): HTMLElement {
  const box = el('div', 'run-list');
  box.append(el('div', 'run-list-title', title));
  const tiles = pictures ? bagTiles(bag) : [];
  if (tiles.length > 0) {
    box.append(tileRow(tiles));
    return box;
  }
  const lines = bagItems(bag);
  // Match the single wallet credit issued by finishRun for both mining and crypt trips.
  const paid = bag.gold + bag.gems;
  if (paid > 0) {
    const g = el('div', 'away-total run-gem-line');
    const img = el('img');
    img.src = gemIconUrl();
    img.alt = '';
    img.draggable = false;
    g.append(img, el('span', '', moneyText(paid)));
    box.append(g);
  }
  for (const l of lines) box.append(rankName('div', 'run-line', l.text, l.id));
  if (lines.length === 0 && bag.gold === 0 && bag.gems === 0) box.append(el('div', 'run-line', 'Nothing.'));
  return box;
}

/** The death or leave summary. Resolves when the player taps the button. `abandoned` = the player chose Abandon (a defeat by the rules, but not a fall). */
export function showRunResult(parent: HTMLElement, r: RunResult, backTo: string, abandoned = false, notes: string[] = [], wearables: readonly string[] = [], card?: CryptCard): Promise<void> {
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
      if (r.lastHitBy && !abandoned) box.append(el('div', 'panel-info', `${(r.lastHitBy === 'bone_king' && card?.boss) || (KILLER[r.lastHitBy] ?? 'Something')} dealt the last hit.`));
      box.append(list('Lost', r.lost, !!card));
      if (r.banked.gold > 0 || r.banked.gems > 0 || r.banked.slots.length > 0) box.append(list('Kept', r.banked, !!card));
    } else {
      box.append(list('Brought home', r.banked, !!card));
      if (r.lost.slots.length > 0) box.append(list('Left behind (bag full)', r.lost, !!card));
    }
    if (!mine && wearables.length) {
      const row = el('div', 'confirm-what run-wearables');
      const names: string[] = [];
      for (const id of wearables) {
        const piece = getClothing(id);
        if (!piece) continue;
        const img = el('img');
        img.src = clothingIconUrl(id);
        img.alt = '';
        img.width = img.height = 36;
        row.append(img);
        names.push(piece.name);
      }
      const info = el('div', 'confirm-info');
      info.append(el('strong', '', 'Unlocked · ' + names.join(', ')), el('span', 'run-trip-note', 'Double-tap in your bag to wear.'));
      row.append(info);
      if (names.length) box.append(row);
    }
    const tier = r.tierCleared ? getCryptTier(r.tierCleared) : null;
    if (tier) {
      const row = el('div', 'confirm-what run-wearables run-tier-won');
      const img = el('img');
      img.src = tier.prize.kind === 'clothing' ? clothingIconUrl(tier.prize.id) : furnitureIconUrl(tier.prize.id);
      img.alt = '';
      img.width = img.height = 48;
      const info = el('div', 'confirm-info');
      info.append(el('strong', '', `Tier ${tier.mark} cleared`), el('span', 'run-trip-note', `${tierPrizeText(tier)}. In your bag at home.`));
      row.append(img, info);
      box.append(row);
    }
    if (card?.goal) box.append(goalBar(card.goal));
    appendNotes(box, notes, (n) => el('div', 'panel-info run-trip-note', n));
    const xp = el('div', 'run-xp');
    const up = r.levelAfter > r.levelBefore ? ` (up from ${r.levelBefore}!)` : '';
    xp.textContent = `+${r.xpGained} xp. Level ${r.levelAfter}${up}`;
    box.append(xp);
    const ok = textButton(`Back to the ${backTo}`, () => {
      shade.remove();
      resolve();
    }, 'confirm-yes primary');
    if (card) closeCard(box, cardFoot('confirm-buttons', [], ok));
    else {
      const row = el('div', 'confirm-buttons');
      row.append(ok);
      box.append(row);
    }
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
