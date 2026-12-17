// HIT LABEL (VS 14): ONE tiny HTML element (name + hit bar) that hangs over the block being broken, in the rooms and in the dig mine.
// show() on a hit, place() every frame with the target's projected screen point, it fades HIT_LABEL_FADE_MS after the last hit and
// hide() drops it at once (the block broke). Draws only: the numbers come from the shared rules' results.
import type { Rank } from '@pixel-hotel/shared';
import { applyRarity } from '../../ui/rarityName.ts';

export const HIT_LABEL_FADE_MS = 1200;

const CSS = `
.hit-label { position: fixed; left: 0; top: 0; z-index: 6; pointer-events: none; display: none; flex-direction: column; align-items: center; gap: 2px;
  font-family: var(--font); font-size: 12px; line-height: 14px; color: #fff; white-space: nowrap;
  text-shadow: 1px 0 #181425, -1px 0 #181425, 0 1px #181425, 0 -1px #181425; opacity: 0; transition: opacity 0.25s; will-change: transform; }
.hit-label.on { opacity: 1; }
.hit-label .rk-name:is(.rk-rare, .rk-ultra_rare, .rk-legendary) { text-shadow: none; }
.hit-label .hl-bar { width: 44px; height: 6px; background: #181425; border: 1px solid #181425; box-shadow: 0 0 0 1px #ffffff55; box-sizing: content-box; }
.hit-label .hl-fill { height: 100%; width: 0; background: #feae34; }
@media (min-width: 900px) { .hit-label { font-size: 14px; line-height: 16px; } .hit-label .hl-bar { width: 56px; height: 7px; } }
`;

export class HitLabel {
  private readonly el = document.createElement('div');
  private readonly nameEl = document.createElement('div');
  private readonly fill = document.createElement('div');
  private detailMargin = 0;
  private until = 0;
  private shown = false;
  private lastKey = '';

  constructor(parent: HTMLElement, private readonly detail?: HTMLElement) {
    if (!document.getElementById('hit-label-css')) {
      const st = document.createElement('style');
      st.id = 'hit-label-css';
      st.textContent = CSS;
      document.head.appendChild(st);
    }
    this.el.className = 'hit-label';
    const bar = document.createElement('div');
    bar.className = 'hl-bar';
    this.fill.className = 'hl-fill';
    bar.appendChild(this.fill);
    this.nameEl.className = 'hl-name';
    if (detail) this.el.append(detail);
    this.el.append(this.nameEl, bar);
    parent.appendChild(this.el);
  }

  /** A hit landed: name, hits done of needed, and a key that tells which block (restarts the fade). RARE BLOCKS (7 Dec): with a rank the
   *  name wears its rarity style (rare silver, ultra rare gold, legendary rainbow: ui/rarity.css). */
  show(key: string, name: string, hits: number, needed: number, nowMs: number, rank: Rank = 'common'): void {
    this.lastKey = key;
    this.until = nowMs + HIT_LABEL_FADE_MS;
    this.nameEl.textContent = name;
    applyRarity(this.nameEl, rank);
    this.fill.style.width = `${Math.round(Math.min(1, Math.max(0, hits / Math.max(1, needed))) * 100)}%`;
    this.shown = true;
    this.el.style.display = 'flex';
    this.el.classList.add('on');
    this.detailMargin = this.detail && !this.detail.hidden ? this.detail.offsetWidth / 2 + 5 : 0;
  }

  /** Which block the label is on (null when hidden). */
  get key(): string | null {
    return this.shown ? this.lastKey : null;
  }

  /** Every frame: follow the screen point (client px); fades out after the last hit. */
  place(sx: number, sy: number, nowMs: number): void {
    if (!this.shown) return;
    if (nowMs >= this.until + 250) return this.hide();
    if (nowMs >= this.until) this.el.classList.remove('on');
    if (this.detailMargin) {
      const margin = Math.min(innerWidth / 2, this.detailMargin);
      sx = Math.max(margin, Math.min(innerWidth - margin, sx));
    }
    this.el.style.transform = `translate(${Math.round(sx)}px, ${Math.round(sy)}px) translate(-50%, -100%)`;
  }

  hide(): void {
    if (!this.shown) return;
    this.shown = false;
    this.el.classList.remove('on');
    this.el.style.display = 'none';
  }

  dispose(): void {
    this.el.remove();
  }
}
