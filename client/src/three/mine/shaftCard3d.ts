// TWO SHAFTS: the question at the ladder (rules: shared/src/dungeon/mineShafts.ts; this file only asks). Two shaft mouths side by side, each
// with its picture, what it gives (green) and what it asks (amber); a tap on one goes down it. Your hp and the stop point's three lines (ui/stopLines.ts) stand above them, because they
// are what you choose by, and a shaft whose ore you are saving up for says so. Leave and Not yet stay under them.
import { getMineBlock, isCalmShaft, shaftWords, type GearId, type MineShaft, type ShaftId, type StopPoint } from '@pixel-hotel/shared';
import { el, textButton } from '../../ui/dom.ts';
import { furnitureIconUrl, gearIconUrl, materialIconUrl } from '../../ui/itemIcon.ts';
import { hpBar, stopLines } from '../../ui/stopLines.ts';
import { hex } from '../kit.ts';
import { shaftLook } from './shaftLook.ts';
import heart from '../../assets/ui/icons/heart.png';

export type ShaftAnswer = { choice: 'deeper'; shaft: ShaftId } | { choice: 'leave' | 'stay' };

function picture(s: MineShaft, depth: number): string {
  if (s.id === 'spring') return heart;
  if (s.id === 'works') return furnitureIconUrl('crate');
  if (s.id === 'rift') return materialIconUrl('crystal');
  if (s.id === 'grove') return materialIconUrl(depth >= 7 ? 'glowcap' : 'brown_cap');
  return materialIconUrl(getMineBlock(s.ore ?? 'iron').drop!.item);
}

export interface ShaftAsk {
  offers: readonly [MineShaft, MineShaft];
  /** The map each leads to, in a few words (null = an older visit). */
  maps?: readonly [string, string] | null;
  /** The depth they lead to. */
  depth: number;
  hp: number;
  maxHp: number;
  /** What you carry, what a fall costs, what is new down there. */
  stop: StopPoint;
  /** Trip goal, bag value and any completed ore pair. */
  notes: readonly string[];
  /** The forge piece a shaft's ore is for (null = none). */
  goal(s: MineShaft): { id: string; name: string } | null;
}

export function askShaft(ui: HTMLElement, o: ShaftAsk): Promise<ShaftAnswer> {
  return new Promise((resolve) => {
    const shade = el('div', 'confirm-shade run-shade');
    const box = el('div', 'ui-panel confirm-panel run-panel shaft-panel');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Two ways down');
    const finish = (a: ShaftAnswer): void => {
      shade.remove();
      resolve(a);
    };
    const row = el('div', 'shaft-row');
    for (const [i, s] of o.offers.entries()) {
      const map = o.maps?.[i];
      const w = shaftWords(s, o.depth);
      const b = textButton('', () => finish({ choice: 'deeper', shaft: s.id }), `shaft-btn ${isCalmShaft(s.id) ? 'calm' : 'bold'}`);
      b.dataset.shaft = s.id;
      b.style.setProperty('--shaft', hex(shaftLook(s).light));
      const mouth = el('span', 'shaft-mouth');
      const img = el('img');
      img.src = picture(s, o.depth);
      img.alt = '';
      img.draggable = false;
      mouth.append(img);
      b.append(mouth, el('strong', 'shaft-name', w.name), ...(map ? [el('span', 'shaft-map', map)] : []), el('span', 'shaft-gives', w.gives), el('span', 'shaft-asks', w.asks));
      const goal = o.goal(s);
      if (goal) {
        const tag = el('span', 'shaft-goal');
        const g = el('img');
        g.src = gearIconUrl(goal.id as GearId);
        g.alt = '';
        tag.append(g, el('span', '', `For your ${goal.name.toLowerCase()}`));
        b.append(tag);
      }
      b.setAttribute('aria-label', `${w.name}.${map ? ` ${map}.` : ''} ${w.gives}. ${w.asks}.${goal ? ` For your ${goal.name}.` : ''}`);
      row.append(b);
    }
    const foot = el('div', 'confirm-buttons shaft-foot');
    foot.append(textButton('Not yet', () => finish({ choice: 'stay' })), textButton('Leave (keep bag)', () => finish({ choice: 'leave' }), 'shaft-leave'));
    box.append(el('h2', 'panel-title plate', `Two ways to depth ${o.depth}`), hpBar(o.hp, o.maxHp, o.stop.heal), stopLines(o.stop, 'mine'), ...o.notes.map((n) => el('div', 'panel-info shaft-note', n)), row, foot);
    shade.append(box);
    ui.append(shade);
    row.querySelector('button')?.focus({ preventScroll: true });
  });
}
