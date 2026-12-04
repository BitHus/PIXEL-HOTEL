// 3D service tags, OFF-SCREEN part (RESEARCH-VISUAL VS 7; owner 4 Dec WORLD MARK FAMILY): a station that needs the player (a ready stove,
// a low or dry tap stand, an empty serving hatch) and is OFF the screen gets a small arrow disc at the edge of the free area. ON the screen
// the station's mark is the family's (tavernMarks.ts + core/worldMarks3d.ts): no hanging chip, no dark card. pointer-events none.
import type * as THREE from 'three';
import type { MaterialId } from '@pixel-hotel/shared';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { pixelIconUrl } from '../../ui/pixelIcons.ts';
import { edgeArea } from '../core/freeArea.ts';
import { edgeChips, EDGE_CHIP_MAX, type EdgeTarget } from './edgeChips3d.ts';
import type { ServiceTag, TagKind } from './tavernLooks.ts';

const FALLBACK: Record<TagKind, () => string> = {
  stove: () => pixelIconUrl('food'),
  hatch: () => pixelIconUrl('food'),
  tap: () => materialIconUrl('root_ale'),
};
const LABEL: Record<TagKind, Record<ServiceTag['level'], string>> = {
  stove: { ready: 'Dish ready', low: 'Dish ready', empty: 'Dish ready' },
  tap: { ready: 'Tap', low: 'Tap is low', empty: 'Tap is empty' },
  hatch: { ready: 'Hatch', low: 'Hatch is low', empty: 'Hatch is empty' },
};

interface Live {
  tag: ServiceTag;
  top: THREE.Vector3;
  src: string;
  label: string;
}

export class ServiceTags3d {
  private readonly layer: HTMLElement;
  private live = new Map<string, Live>();
  private shown = true;
  /** The pool of arrow chips for stations that are off the screen (OFF-SCREEN TAG EDGE). */
  private readonly edges: HTMLElement[] = [];

  constructor(
    /** The world mark layer (core/worldMarks3d.ts layer: the chips use its --wm-* tokens). */
    ui: HTMLElement,
    private readonly toScreen: (p: THREE.Vector3) => { x: number; y: number },
    private readonly topOf: (uid: number) => THREE.Vector3 | null,
  ) {
    this.layer = document.createElement('div');
    this.layer.className = 'service-tags';
    this.layer.style.cssText = 'position:absolute;inset:0;pointer-events:none';
    ui.appendChild(this.layer);
    for (let i = 0; i < EDGE_CHIP_MAX; i++) {
      const e = this.makeEdge();
      this.edges.push(e);
      this.layer.appendChild(e);
    }
  }

  setVisible(on: boolean): void {
    this.shown = on;
    this.layer.style.display = on ? '' : 'none';
  }

  /** The tags that are up now (call after a refresh and about once a second). */
  setTags(tags: readonly ServiceTag[]): void {
    const next = new Map<string, Live>();
    for (const tag of tags) {
      const top = this.topOf(tag.uid);
      if (!top) continue;
      const label = LABEL[tag.kind][tag.level];
      next.set(`${tag.kind}:${tag.uid}`, { tag, top: top.clone(), src: tag.item ? materialIconUrl(tag.item as MaterialId) : FALLBACK[tag.kind](), label });
    }
    this.live = next;
  }

  /** An arrow chip: the tag's icon in a small cream disc and a tiny arrow on the side that points at the station (worldMarks.css .wm-edge). */
  private makeEdge(): HTMLElement {
    const el = document.createElement('div');
    el.className = 'service-edge wm-edge';
    const plate = document.createElement('div');
    plate.className = 'wm-edge-plate';
    const img = document.createElement('img');
    img.alt = '';
    plate.appendChild(img);
    const arrow = document.createElement('div');
    arrow.className = 'service-edge-arrow wm-edge-arrow';
    arrow.appendChild(document.createElement('div'));
    el.append(plate, arrow);
    return el;
  }

  /** Every frame: a station off the screen gets an arrow chip at the edge of the free area. */
  update(_t: number, w: number, h: number): void {
    if (!this.shown) return;
    const away: EdgeTarget[] = [];
    for (const [key, { tag, top }] of this.live) {
      const s = this.toScreen(top);
      const on = s.x > 24 && s.x < w - 24 && s.y - 16 > 40 && s.y - 16 < h - 20;
      if (!on) away.push({ key, level: tag.level, x: s.x, y: s.y });
    }
    const chips = edgeChips(away, edgeArea(w, h), () => false);
    this.edges.forEach((e, i) => {
      const c = chips[i];
      if (!c) {
        e.style.display = 'none';
        return;
      }
      const info = this.live.get(c.key)!;
      e.style.display = 'block';
      e.style.transform = `translate(${Math.round(c.x - 14)}px,${Math.round(c.y - 14)}px)`;
      const img = e.querySelector('img')!;
      if (img.getAttribute('src') !== info.src) img.setAttribute('src', info.src);
      (e.querySelector('.service-edge-arrow') as HTMLElement).style.transform = `rotate(${c.angle}rad)`;
      e.setAttribute('aria-label', `${info.label} (off screen)`);
    });
  }

  clear(): void {
    this.live.clear();
    for (const e of this.edges) e.style.display = 'none';
  }
}
