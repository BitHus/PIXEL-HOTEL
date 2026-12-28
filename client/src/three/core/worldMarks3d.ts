// WORLD MARK FAMILY, the drawing (owner 4 Dec): every floating mark of the 3D world as ONE small HTML layer over the canvas (crisp at
// any zoom, a fixed CSS px size, pointer-events none: a tap goes through to the world; the 44 px touch box is tap forgiveness, see
// worldMarkStore.placedMarks). Rules, looks and tokens: worldMarks.ts (pure). Look: worldMarks.css. No game rules here.
import type * as THREE from 'three';
import type { MaterialId } from '@pixel-hotel/shared';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { setSmallIcon } from '../../ui/sharpIcon.ts';
import { reducedMotion } from './particles3d.ts';
import { setPlacedMarks } from './worldMarkStore.ts';
import { MARK, markMotion, markOpacity, markSize, patienceStep, placeMark, type MarkLook, type PlacedMark, type Rect, type WorldMark } from './worldMarks.ts';
import './worldMarks.css';

/** One mark to draw this frame: where the top of its thing is (world units) and how far the avatar stands (world px, null = unknown). */
export interface MarkSpot {
  mark: WorldMark;
  top: THREE.Vector3;
  distPx: number | null;
}

/** The HUD pieces nothing floats under: the top bar (taken as a full-width band), the hanging lantern, the corner stack, the compass. */
const HUD_BAND = '.hud3d-top';
const HUD_BOXES = ['.hud3d-sign', '.hud3d-col', '.rot3d-compass'];
const HUD_READ_MS = 500;

const S = MARK.size;
const R = (S - MARK.stroke) / 2 - MARK.outline;
const C = 2 * Math.PI * R;
const TICK = (size: number, w: number): string => {
  const k = size / 20;
  return `<path class="wm-check" stroke-width="${w}" d="M${5.6 * k} ${10.4 * k} L${8.8 * k} ${13.6 * k} L${14.6 * k} ${6.8 * k}"/>`;
};
// SV1 the order's patience rim: an ink ring ON the disc edge with an arc over it that drains clockwise from the top (worldMarks.orderMark).
const PS = MARK.orderRim;
const PR = PS / 2 - MARK.rimStroke / 2 - MARK.outline;
const PC = 2 * Math.PI * PR;
const PAT =
  `<svg class="wm-pat" width="${PS}" height="${PS}" viewBox="0 0 ${PS} ${PS}"><circle class="wm-pat-rim" cx="${PS / 2}" cy="${PS / 2}" r="${PR}" stroke-width="${MARK.rimStroke + 2 * MARK.outline}"/>` +
  `<circle class="wm-pat-arc" cx="${PS / 2}" cy="${PS / 2}" r="${PR}" stroke-width="${MARK.rimStroke}" stroke-dasharray="${PC} ${PC}" transform="rotate(-90 ${PS / 2} ${PS / 2})"/></svg>`;
const INNER: Record<MarkLook, string> = {
  ring:
    `<svg width="${S}" height="${S}" viewBox="0 0 ${S} ${S}"><circle class="wm-rim" cx="${S / 2}" cy="${S / 2}" r="${R}" stroke-width="${MARK.stroke + 2 * MARK.outline}"/>` +
    `<circle class="wm-track" cx="${S / 2}" cy="${S / 2}" r="${R}" stroke-width="${MARK.stroke}"/>` +
    `<circle class="wm-arc" cx="${S / 2}" cy="${S / 2}" r="${R}" stroke-width="${MARK.stroke}" stroke-dasharray="0 ${C}" transform="rotate(-90 ${S / 2} ${S / 2})"/></svg>`,
  tick: `<svg width="${S}" height="${S}" viewBox="0 0 ${S} ${S}"><circle class="wm-disc" cx="${S / 2}" cy="${S / 2}" r="${S / 2 - MARK.outline / 2}" stroke-width="${MARK.outline}"/>${TICK(S, 2.4)}</svg>`,
  dot: `<span class="wm-pip"></span><span class="wm-num"></span>`,
  order: `${PAT}<img alt=""><svg class="wm-badge" width="11" height="11" viewBox="0 0 11 11"><circle class="wm-disc" cx="5.5" cy="5.5" r="4.9" stroke-width="1.2"/>${TICK(11, 1.6)}</svg>`,
  pointer:
    `<svg width="${S}" height="${S + 4}" viewBox="0 0 20 24" aria-hidden="true">` +
    `<path class="wm-drop" stroke-width="2" d="M5 2H15V10H19L10 22.5L1 10H5Z"/>` +
    `<path fill="${MARK.color.guideShade}" d="M12 3H14V11H17L10 20.7V17L13 13H12Z"/>` +
    `<path fill="${MARK.color.guideShine}" d="M6 3H12V5H8V9H6ZM4 11H9L6 13Z"/></svg>`,
};

// Same ink, gold and check as the ordinary ready tick. Only the outside shape changes.
const kitchenTicks = {
  pot: `<svg width="${S}" height="${S}" viewBox="0 0 20 20"><path class="wm-disc" stroke-width="${MARK.outline}" stroke-linejoin="round" d="M8 4V2H12V4L17 5V7H19V10H17V14Q17 18 13 18H7Q3 18 3 14V10H1V7H3V5Z"/><g transform="translate(1.5 2.5)">${TICK(17, 2.2)}</g></svg>`,
  mug: `<svg width="${S}" height="${S}" viewBox="0 0 20 20"><path class="wm-disc" stroke-width="${MARK.outline}" stroke-linejoin="round" fill-rule="evenodd" d="M1 2H14V5H17Q19 5 19 7V13Q19 15 17 15H14V18H1ZM13.5 8V12H16.5V8Z"/><g transform="translate(-1 1.5)">${TICK(17, 2.2)}</g></svg>`,
};

interface Rec {
  el: HTMLElement;
  inner: HTMLElement;
  look: MarkLook;
  /** What is written in the DOM now (so a frame only writes changes). */
  key: string;
  label: string;
  motion: string;
  motionUntil: number;
  ready: boolean;
  opacity: number;
  shown: boolean;
  seen: boolean;
}

export class WorldMarks3d {
  readonly layer: HTMLElement;
  private readonly recs = new Map<string, Rec>();
  private shown = true;
  private hud: Rect[] = [];
  private hudAt = -Infinity;
  private placed: PlacedMark[] = [];

  constructor(
    ui: HTMLElement,
    private readonly toScreen: (p: THREE.Vector3) => { x: number; y: number },
    /** False for a second, decorative layer (FV1 plant rings): it must not replace the tavern's tap-forgiveness list. */
    private readonly publish = true,
  ) {
    this.layer = document.createElement('div');
    this.layer.className = 'world-marks';
    const st = this.layer.style;
    st.setProperty('--wm-ink', MARK.color.ink);
    st.setProperty('--wm-busy', MARK.color.busy);
    st.setProperty('--wm-ready', MARK.color.ready);
    st.setProperty('--wm-guide', MARK.color.guide);
    st.setProperty('--wm-guide-rim', MARK.color.guideRim);
    st.setProperty('--wm-warn', MARK.color.warn);
    st.setProperty('--wm-plain', MARK.color.plain);
    st.setProperty('--wm-track-alpha', String(MARK.color.trackAlpha));
    st.setProperty('--wm-rim-alpha', String(MARK.color.rimAlpha));
    st.setProperty('--wm-dot', `${MARK.dot}px`);
    st.setProperty('--wm-order', `${MARK.order}px`);
    st.setProperty('--wm-order-rim', `${MARK.orderRim}px`);
    st.setProperty('--wm-outline', `${MARK.outline}px`);
    st.setProperty('--wm-pulse-ms', `${MARK.pulseMs}ms`);
    st.setProperty('--wm-bob-ms', `${MARK.bobMs}ms`);
    ui.appendChild(this.layer);
  }

  setVisible(on: boolean): void {
    this.shown = on;
    this.layer.style.display = on ? '' : 'none';
    if (!on) {
      this.placed = [];
      if (this.publish) setPlacedMarks(this.placed);
    }
  }

  /** The HUD rectangles now (read from the DOM twice a second: the HUD moves only on a resize or a panel). */
  private readHud(now: number, w: number): void {
    if (now - this.hudAt < HUD_READ_MS) return;
    this.hudAt = now;
    const out: Rect[] = [];
    const band = document.querySelector<HTMLElement>(HUD_BAND);
    if (band && band.offsetParent !== null) out.push({ x: 0, y: 0, w, h: band.getBoundingClientRect().bottom });
    for (const sel of HUD_BOXES) {
      for (const el of document.querySelectorAll<HTMLElement>(sel)) {
        if (el.offsetParent === null) continue;
        const b = el.getBoundingClientRect();
        if (b.width > 0 && b.height > 0) out.push({ x: b.left, y: b.top, w: b.width, h: b.height });
      }
    }
    this.hud = out;
  }

  private make(look: MarkLook): Rec {
    const el = document.createElement('div');
    const inner = document.createElement('div');
    inner.className = 'wm-in';
    if (look !== 'tick') inner.innerHTML = INNER[look];
    el.appendChild(inner);
    el.setAttribute('role', 'img');
    this.layer.appendChild(el);
    return { el, inner, look, key: '', label: '', motion: 'none', motionUntil: 0, ready: false, opacity: 1, shown: false, seen: true };
  }

  /** Writes the mark's look into its element (only what changed). */
  private write(r: Rec, m: WorldMark, now: number): void {
    const pat = m.patience === undefined ? null : patienceStep(m.patience);
    const key = `${m.look}|${m.fill === undefined ? '' : Math.round(m.fill * 200)}|${m.hollow ? 1 : 0}|${m.warn ? 1 : 0}|${m.count ?? ''}|${m.icon ?? m.vessel ?? ''}|${m.served ? 1 : 0}|${m.next ? 1 : 0}|${pat ?? ''}`;
    if (key !== r.key) {
      r.key = key;
      r.el.className = `wm wm-${m.look}${m.hollow ? ' wm-hollow' : ''}${m.warn ? ' wm-warn' : ''}${m.served ? ' wm-served' : ''}${m.next ? ' wm-next' : ''}${pat === null ? '' : ' wm-pat-on'}${r.motion !== 'none' ? ` wm-${r.motion}` : ''}`;
      if (m.look === 'ring') r.inner.querySelector('.wm-arc')!.setAttribute('stroke-dasharray', `${((m.fill ?? 0) * C).toFixed(2)} ${C.toFixed(2)}`);
      else if (m.look === 'tick') r.inner.innerHTML = m.vessel ? kitchenTicks[m.vessel] : INNER.tick;
      else if (m.look === 'dot') {
        r.inner.querySelector('.wm-num')!.textContent = m.count === null || m.count === undefined ? '' : String(m.count);
        const pip = r.inner.querySelector<HTMLElement>('.wm-pip')!;
        pip.classList.toggle('wm-dish', !!m.icon);
        pip.style.backgroundImage = m.icon ? `url("${materialIconUrl(m.icon as MaterialId)}")` : '';
      } else if (m.look === 'order') {
        const img = r.inner.querySelector('img')!;
        const src = m.icon ? materialIconUrl(m.icon as MaterialId) : '';
        setSmallIcon(img, src, 22);
        if (pat !== null) r.inner.querySelector('.wm-pat-arc')!.setAttribute('stroke-dasharray', `${((pat / 100) * PC).toFixed(2)} ${PC.toFixed(2)}`);
      }
    }
    if (m.label !== r.label) {
      r.label = m.label;
      r.el.title = m.label;
      r.el.setAttribute('aria-label', m.label);
    }
    // Motion: the ONE pulse starts when the mark turns ready and its class goes again after it; the guide bobs; reduced motion = none.
    const motion = markMotion(m, reducedMotion());
    const ready = m.tier === 'ready';
    let want: string = motion === 'bob' ? 'bob' : 'none';
    if (motion === 'pulse-once') {
      if (ready && !r.ready) r.motionUntil = now + MARK.pulseMs + 80;
      if (now < r.motionUntil) want = 'pulse-once';
    }
    r.ready = ready;
    if (want !== r.motion) {
      if (r.motion !== 'none') r.el.classList.remove(`wm-${r.motion}`);
      if (want !== 'none') r.el.classList.add(`wm-${want}`);
      r.motion = want;
    }
  }

  /** Every frame: the marks to draw now (already one per thing: worldMarks.oneMarkPerThing), in a screen of w x h CSS px. */
  frame(spots: readonly MarkSpot[], w: number, h: number, head?: { x: number; y: number; radius: number }): void {
    if (!this.shown) return;
    const now = performance.now();
    this.readHud(now, w);
    for (const r of this.recs.values()) r.seen = false;
    const placed: PlacedMark[] = [];
    const screen = { w, h };
    for (const { mark, top, distPx } of spots) {
      let r = this.recs.get(mark.thing);
      if (r && r.look !== mark.look) {
        r.el.remove();
        this.recs.delete(mark.thing);
        r = undefined;
      }
      if (!r) {
        r = this.make(mark.look);
        this.recs.set(mark.thing, r);
      }
      r.seen = true;
      this.write(r, mark, now);
      const size = markSize(mark);
      const anchor = this.toScreen(top);
      let at = placeMark(anchor, size, screen, this.hud);
      // Move only the guest disc, before publishing its centre to the touch picker.
      if (at && head && mark.look === 'order') {
        const clearance = head.radius + size.w / 2 + 2;
        const dy = at.y - head.y;
        if (Math.hypot(at.x - head.x, dy) < clearance) {
          const dx = Math.sqrt(clearance ** 2 - dy ** 2) * (at.x < head.x - 1 ? -1 : 1);
          for (const x of [head.x + dx, head.x - dx]) {
            if (Math.abs(x - anchor.x) > MARK.touch) continue;
            const candidate = placeMark({ x, y: anchor.y }, size, screen, this.hud);
            if (!candidate || placed.some(p => Math.hypot(candidate.x - p.x, candidate.y - p.y) < size.w)) continue;
            at = candidate;
            break;
          }
        }
        // A neighbouring stool may now need a small nudge in the same direction.
        for (const other of placed) {
          if (!other.thing.startsWith('guest:')) continue;
          const gap = size.w + 6;
          if (Math.hypot(at.x - other.x, at.y - other.y) >= gap) continue;
          const dx = Math.sqrt(gap ** 2 - (at.y - other.y) ** 2) * (at.x < other.x ? -1 : 1);
          for (const x of [other.x + dx, other.x - dx]) {
            if (Math.abs(x - anchor.x) > MARK.touch) continue;
            const candidate = placeMark({ x, y: anchor.y }, size, screen, this.hud);
            if (!candidate || Math.hypot(candidate.x - head.x, candidate.y - head.y) < clearance) continue;
            if (placed.some(p => Math.hypot(candidate.x - p.x, candidate.y - p.y) < size.w)) continue;
            at = candidate;
            break;
          }
        }
      }
      if (!at) {
        if (r.shown) {
          r.el.style.display = 'none';
          r.shown = false;
        }
        continue;
      }
      if (!r.shown) {
        r.el.style.display = 'block';
        r.shown = true;
      }
      r.el.style.transform = `translate(${Math.round(at.x)}px,${Math.round(at.y)}px) translate(-50%,-50%)`;
      const op = markOpacity(mark, distPx);
      if (op !== r.opacity) {
        r.opacity = op;
        r.el.style.opacity = op === 1 ? '' : String(op);
      }
      placed.push({ thing: mark.thing, x: at.x, y: at.y, tappable: mark.tappable });
    }
    for (const [thing, r] of this.recs) {
      if (r.seen) continue;
      r.el.remove();
      this.recs.delete(thing);
    }
    this.placed = placed;
    if (this.publish) setPlacedMarks(placed);
  }

  /** True when this thing's mark is drawn now (not hidden under the HUD or off the screen). */
  isShown(thing: string): boolean {
    return this.recs.get(thing)?.shown ?? false;
  }

  clear(): void {
    for (const r of this.recs.values()) r.el.remove();
    this.recs.clear();
    this.placed = [];
    if (this.publish) setPlacedMarks(this.placed);
  }
}
