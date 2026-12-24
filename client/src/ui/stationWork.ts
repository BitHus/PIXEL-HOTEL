// THE STATIONS AS OBJECTS (24 Dec, sheets ui-screens and activity-ui): the stove, the brewing barrel and the forge each show themselves at the
// top of their panel, and while they work the panel IS the station: the dish on the fire with a dial in the iron front, the barrel with its
// crops. Look only (styles: activityUi.css); the panels keep their own buttons, texts and rules.
import type { MaterialId } from '@pixel-hotel/shared';
import { el } from './dom.ts';
import { furnitureIconUrl, materialIconUrl } from './itemIcon.ts';

export type Station = 'stove' | 'barrel' | 'forge';
const PICTURE: Record<Station, string> = { stove: 'stove', barrel: 'brewing_barrel', forge: 'anvil' };

const image = (src: string, cls: string): HTMLImageElement => {
  const i = el('img', cls);
  i.src = src;
  i.alt = '';
  i.draggable = false;
  return i;
};

/** The station on its hearth. */
function standing(kind: Station): HTMLElement {
  const box = el('div', 'station-pic');
  box.append(image(furnitureIconUrl(PICTURE[kind]), 'station-img'));
  return box;
}

/** The top of the panel while the station waits: its picture and, beside it, what you set or start first. */
export function stationHead(kind: Station, ...parts: HTMLElement[]): HTMLElement {
  const head = el('div', `station-head station-${kind}`);
  const side = el('div', 'station-side');
  side.append(...parts);
  head.append(standing(kind), side);
  return head;
}

export interface StationWork {
  title: string;
  /** What is being made. */
  item: MaterialId;
  /** What went in (the barrel shows its crops). */
  inputs?: readonly MaterialId[];
  /** 0 to 100. */
  pct: number;
  /** The bar while it works; absent = ready. */
  bar?: HTMLElement;
  lines: readonly HTMLElement[];
  /** Collect, when ready. */
  action?: HTMLElement;
}

/** The station at work, or ready. */
export function stationWork(kind: 'stove' | 'barrel', o: StationWork): HTMLElement {
  const box = el('div', `cook-state station-work station-${kind}${o.bar ? '' : ' ready'}`);
  const stage = el('div', 'station-stage');
  if (kind === 'stove') {
    stage.append(image(materialIconUrl(o.item), 'station-dish'), el('div', 'station-hob'));
    const dial = el('div', 'station-dial');
    const needle = el('i', 'station-needle');
    needle.style.transform = `rotate(${Math.round(-75 + Math.max(0, Math.min(100, o.pct)) * 1.5)}deg)`;
    dial.append(needle);
    stage.append(dial);
  } else {
    const wells = el('div', 'station-wells');
    for (const id of o.inputs ?? []) {
      const well = el('span', 'station-well');
      well.append(image(materialIconUrl(id), ''));
      wells.append(well);
    }
    stage.append(standing('barrel'), wells);
  }
  const front = el('div', 'station-front');
  front.append(el('div', 'catalog-name', o.title), ...(o.bar ? [o.bar] : []), ...o.lines, ...(o.action ? [o.action] : []));
  box.append(stage, front);
  return box;
}
