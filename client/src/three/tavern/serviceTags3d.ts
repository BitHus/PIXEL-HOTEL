// 3D service tags (RESEARCH-VISUAL VS 7): a small hanging tag over a station that needs the player: a ready stove (the dish and how many),
// a low or dry tap stand (the drink and mugs left), an empty serving hatch. HTML chips placed over the world each frame, pointer-events
// none (a tap goes through to the world). They never repeat the order bubbles: guests keep their tiny marker, orders live in the strip.
import type * as THREE from 'three';
import type { MaterialId } from '@pixel-hotel/shared';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { pixelIconUrl } from '../../ui/pixelIcons.ts';
import { edgeArea } from '../core/freeArea.ts';
import { edgeChips, EDGE_CHIP_MAX, type EdgeTarget } from './edgeChips3d.ts';
import type { ServiceTag, TagKind } from './tavernLooks.ts';

const BORDER: Record<ServiceTag['level'], string> = { ready: '#feae34', low: '#f77622', empty: '#e43b44' };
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
  el: HTMLElement;
  tag: ServiceTag;
  top: THREE.Vector3;
}

export class ServiceTags3d {
  private readonly layer: HTMLElement;
  private live = new Map<string, Live>();
  private shown = true;
  /** The pool of arrow chips for stations that are off the screen (OFF-SCREEN TAG EDGE). */
  private readonly edges: HTMLElement[] = [];

  constructor(
    ui: HTMLElement,
    private readonly toScreen: (p: THREE.Vector3) => { x: number; y: number },
    private readonly topOf: (uid: number) => THREE.Vector3 | null,
  ) {
    this.layer = document.createElement('div');
    this.layer.className = 'service-tags';
    this.layer.style.cssText = 'position:absolute;inset:0;z-index:12;pointer-events:none;overflow:hidden';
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

  /** The tags that should be up now (call after a refresh and about once a second). Existing chips are updated, others added or removed. */
  setTags(tags: readonly ServiceTag[]): void {
    const keep = new Set<string>();
    for (const tag of tags) {
      const key = `${tag.kind}:${tag.uid}`;
      keep.add(key);
      const top = this.topOf(tag.uid);
      if (!top) continue;
      const had = this.live.get(key);
      const el = had?.el ?? this.make();
      this.fill(el, tag);
      if (!had) this.layer.appendChild(el);
      this.live.set(key, { el, tag, top: top.clone() });
    }
    for (const [key, l] of [...this.live]) {
      if (keep.has(key)) continue;
      l.el.remove();
      this.live.delete(key);
    }
  }

  /** An arrow chip: the tag's icon in a round plate and a small arrow on the side that points at the station. */
  private makeEdge(): HTMLElement {
    const el = document.createElement('div');
    el.className = 'service-edge';
    el.style.cssText = 'position:absolute;left:0;top:0;display:none;width:40px;height:40px;will-change:transform';
    const plate = document.createElement('div');
    plate.style.cssText = 'position:absolute;inset:4px;background:#181425;border:2px solid #f6ca9f;border-radius:50%;box-shadow:0 2px 0 #0008;display:flex;align-items:center;justify-content:center';
    const img = document.createElement('img');
    img.style.cssText = 'width:20px;height:20px;image-rendering:pixelated';
    img.alt = '';
    plate.appendChild(img);
    const arrow = document.createElement('div');
    arrow.className = 'service-edge-arrow';
    arrow.style.cssText = 'position:absolute;inset:0;pointer-events:none';
    const tip = document.createElement('div');
    tip.style.cssText = 'position:absolute;right:-3px;top:50%;margin-top:-6px;width:0;height:0;border:6px solid transparent;border-right:0;border-left:9px solid #f6ca9f';
    arrow.appendChild(tip);
    el.append(plate, arrow);
    return el;
  }

  private make(): HTMLElement {
    const el = document.createElement('div');
    el.className = 'service-tag';
    el.style.cssText =
      'position:absolute;left:0;top:0;display:none;min-width:44px;padding:3px 5px 4px;background:#181425;border:2px solid #f6ca9f;border-radius:6px;' +
      'box-shadow:0 2px 0 #0008;font:700 11px/1 var(--font);color:#fff;text-align:center;will-change:transform';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:3px;min-height:24px';
    const img = document.createElement('img');
    img.style.cssText = 'width:24px;height:24px;image-rendering:pixelated';
    img.alt = '';
    const n = document.createElement('span');
    row.append(img, n);
    const bar = document.createElement('div');
    bar.style.cssText = 'height:4px;margin-top:3px;background:#3a2c3a;border-radius:2px;overflow:hidden';
    const bf = document.createElement('div');
    bf.style.cssText = 'height:100%;width:0';
    bar.appendChild(bf);
    // The little hook that points at the station.
    const tip = document.createElement('div');
    tip.style.cssText = 'position:absolute;left:50%;bottom:-7px;width:0;height:0;margin-left:-5px;border:5px solid transparent;border-bottom:0;border-top-color:#181425';
    el.append(row, bar, tip);
    return el;
  }

  private fill(el: HTMLElement, tag: ServiceTag): void {
    el.style.borderColor = BORDER[tag.level];
    el.title = LABEL[tag.kind][tag.level];
    el.setAttribute('aria-label', LABEL[tag.kind][tag.level]);
    const img = el.querySelector('img')!;
    const src = tag.item ? materialIconUrl(tag.item as MaterialId) : FALLBACK[tag.kind]();
    if (img.getAttribute('src') !== src) img.setAttribute('src', src);
    el.querySelector('span')!.textContent = tag.count > 0 ? `${tag.kind === 'stove' ? 'x' : ''}${tag.count}` : tag.level === 'empty' ? '0' : '';
    const bf = el.querySelector<HTMLElement>('div > div > div')!;
    bf.style.width = `${Math.round(tag.frac * 100)}%`;
    bf.style.background = BORDER[tag.level];
  }

  /** Every frame: put each chip over its station; a station off the screen gets an arrow chip at the edge of the free area instead. */
  update(t: number, w: number, h: number): void {
    if (!this.shown) return;
    const away: EdgeTarget[] = [];
    const iconOf = new Map<string, { src: string; color: string; label: string }>();
    for (const [key, { el, tag, top }] of this.live) {
      const bob = tag.level === 'ready' ? Math.sin(t * 4) * 2 : 0;
      // The ready gem bobs 0.45 above the machine: the tag hangs above that.
      const s = this.toScreen(top);
      const x = s.x;
      const y = s.y - (tag.level === 'ready' ? 56 : 16) + bob;
      const on = x > 24 && x < w - 24 && y > 40 && y < h - 20;
      // STATION TIMER (owner 3 Dec): on screen a stove shows only its round ring (tavernFx3d), no chip and no digits; off screen it keeps the edge arrow.
      el.style.display = on && tag.kind !== 'stove' ? '' : 'none';
      if (on) el.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-100%)`;
      else {
        away.push({ key, level: tag.level, x, y: s.y });
        iconOf.set(key, { src: el.querySelector('img')!.getAttribute('src') ?? '', color: BORDER[tag.level], label: el.title });
      }
    }
    const chips = edgeChips(away, edgeArea(w, h), () => false);
    this.edges.forEach((e, i) => {
      const c = chips[i];
      if (!c) {
        e.style.display = 'none';
        return;
      }
      const info = iconOf.get(c.key)!;
      e.style.display = '';
      e.style.transform = `translate(${Math.round(c.x - 20)}px,${Math.round(c.y - 20)}px)`;
      const img = e.querySelector('img')!;
      if (img.getAttribute('src') !== info.src) img.setAttribute('src', info.src);
      const plate = e.firstElementChild as HTMLElement;
      plate.style.borderColor = info.color;
      (e.querySelector('.service-edge-arrow') as HTMLElement).style.transform = `rotate(${c.angle}rad)`;
      (e.querySelector('.service-edge-arrow > div') as HTMLElement).style.borderLeftColor = info.color;
      e.setAttribute('aria-label', `${info.label} (off screen)`);
    });
  }

  clear(): void {
    for (const l of this.live.values()) l.el.remove();
    this.live.clear();
    for (const e of this.edges) e.style.display = 'none';
  }
}
