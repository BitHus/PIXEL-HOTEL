// THE STATIONS AS OBJECTS (24 Dec, sheets ui-screens and activity-ui): the stove, the brewing barrel and the forge each show themselves at the
// top of their panel, and while they work the panel IS the station, drawn close by (stationPicture.ts). Look only (styles: activityUi.css); the panels keep their own buttons, texts and rules.
import type { MaterialId } from '@pixel-hotel/shared';
import { el } from './dom.ts';
import { furnitureIconUrl, materialIconUrl } from './itemIcon.ts';
import { stationPicture } from './stationPicture.ts';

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
  /** What went in (the brewing corner shows its crops on the shelf). */
  inputs?: readonly MaterialId[];
  /** 0 to 100: the dial in the bricks, the glass in the vat. */
  pct: number;
  lines: readonly HTMLElement[];
  /** Collect: only when it is ready. */
  action?: HTMLElement;
}

/** The station at work, or ready: the drawn stove or brewing corner with its own meter, and the words under it. */
export function stationWork(kind: 'stove' | 'barrel', o: StationWork): HTMLElement {
  const ready = !!o.action;
  const box = el('div', `cook-state station-work station-${kind}${ready ? ' ready' : ''}`);
  const stage = el('div', 'station-stage');
  const picture = stationPicture[kind]({ item: o.item, pct: Math.max(0, Math.min(100, o.pct)), ready });
  stage.append(picture);
  if (o.inputs?.length) {
    const crops = el('div', 'station-crops');
    crops.append(...o.inputs.map((id) => image(materialIconUrl(id), '')));
    stage.append(crops);
  }
  const front = el('div', 'station-front');
  front.append(el('div', 'catalog-name', o.title), ...o.lines, ...(o.action ? [o.action] : []));
  box.append(stage, front);
  return box;
}
