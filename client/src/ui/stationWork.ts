// THE STATIONS AS OBJECTS (24 Dec, sheets ui-screens, activity-ui and v3-kok): the stove, the brewing corner and the forge stand drawn at the top
// of their panel in every state: waiting (stationHead, the first choices on a board beside it) and at work or ready (stationWork). Look only
// (stationPicture.ts, styles: activityUi.css); the panels keep their own buttons, texts and rules.
import type { MaterialId } from '@pixel-hotel/shared';
import { el } from './dom.ts';
import { materialIconUrl } from './itemIcon.ts';
import { headPicture, stationPicture } from './stationPicture.ts';

const image = (src: string): HTMLImageElement => {
  const i = el('img');
  i.src = src;
  i.alt = '';
  i.draggable = false;
  return i;
};

/** The top of the panel while the station waits: the drawn station and, beside it, what you set or start first. */
export function stationHead(kind: 'stove' | 'barrel', ...parts: HTMLElement[]): HTMLElement {
  const head = el('div', `station-head station-${kind}`);
  const side = el('div', 'station-side');
  side.append(...parts);
  head.append(headPicture[kind]({ item: null, pct: 0, ready: false }), side);
  return head;
}

/** The smithy at the top of the forge tab: the whole scene, its words on the board under it. */
export function forgeHead(title: string, text: string): HTMLElement {
  const box = el('div', 'cook-state station-work station-forge');
  const stage = el('div', 'station-stage');
  stage.append(stationPicture.forge({ item: null, pct: 0, ready: false }));
  const front = el('div', 'station-front');
  front.append(el('h3', '', title), el('div', 'panel-info', text));
  box.append(stage, front);
  return box;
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
    crops.append(...o.inputs.map((id) => image(materialIconUrl(id))));
    stage.append(crops);
  }
  const front = el('div', 'station-front');
  front.append(el('div', 'catalog-name', o.title), ...o.lines, ...(o.action ? [o.action] : []));
  box.append(stage, front);
  return box;
}
