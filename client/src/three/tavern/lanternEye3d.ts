// LANTERN EYE view (D-TR9): the lantern button (beside the OPEN sign, 44 px; PC key V) dims the room and cuts a warm spot round each thing
// that needs you, with a short label and the icon. Tap the button = on for LANTERN_SHOW_MS (tap again = off); HOLD the button or V =
// on while held. Everything is pointer-events none: a tap on a lit thing goes straight to the world, so the normal action runs (the
// same pick and tap forgiveness as without the view). Reduced motion: no fade, no pulse. Which things: lanternEye.ts (pure, tested).
import * as THREE from 'three';
import type { MaterialId } from '@pixel-hotel/shared';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { pixelIcon, pixelIconUrl, type IconName } from '../../ui/pixelIcons.ts';
import { U } from '../kit.ts';
import { HUD_ICON } from '../core/hudIcons.ts';
import { LANTERN_MAX, LANTERN_SHOW_MS, lanternMarks, type LanternKind, type LanternMark, type NeedsView } from './lanternEye.ts';
import type { ServiceTag } from './tavernLooks.ts';
import './lanternEye3d.css';

const PLAIN: Record<LanternKind, IconName> = { guest: 'frown', tap: 'potion', hatch: 'food', stove: 'food', barrel: 'potion', mess: 'coins' };
const HOLD_MS = 350;
const RING_R = 34;

export interface LanternHooks {
  ui: HTMLElement;
  toScreen(p: THREE.Vector3): { x: number; y: number };
  /** Where a mark hangs in the world (null = not there). */
  anchorOf(m: LanternMark): THREE.Vector3 | null;
  /** The current needs (the tavern's view and service tags are read by the caller). */
  read(): { view: NeedsView; tags: readonly ServiceTag[] };
  /** Called when the view turns on (a hook for a soft sound, optional). */
  onShow?(): void;
}

interface Chip {
  el: HTMLElement;
  img: HTMLImageElement;
  text: HTMLElement;
}

export function setupLanternEye3d(h: LanternHooks) {
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const layer = document.createElement('div');
  layer.className = 'lantern-eye';
  layer.hidden = true;
  const canvas = document.createElement('canvas');
  canvas.className = 'lantern-dim';
  const chipsEl = document.createElement('div');
  chipsEl.className = 'lantern-chips';
  layer.append(canvas, chipsEl);
  h.ui.appendChild(layer);

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'hud3d-pill lantern-btn';
  button.title = 'Lantern eye: show what needs you (key V)';
  button.setAttribute('aria-label', 'Lantern eye: show what needs you');
  button.setAttribute('aria-pressed', 'false');
  button.append(pixelIcon(HUD_ICON.lantern));

  const chips: Chip[] = [];
  for (let i = 0; i < LANTERN_MAX; i++) {
    const el = document.createElement('div');
    el.className = 'lantern-chip';
    el.style.display = 'none';
    const img = document.createElement('img');
    img.alt = '';
    const text = document.createElement('span');
    el.append(img, text);
    chipsEl.appendChild(el);
    chips.push({ el, img, text });
  }

  let on = false;
  let active = false;
  let timer = 0;
  let marks: LanternMark[] = [];
  let ctx: CanvasRenderingContext2D | null = null;
  let size = { w: 0, h: 0, dpr: 1 };

  const setOn = (v: boolean, timed: boolean): void => {
    window.clearTimeout(timer);
    if (v && !active) v = false;
    if (v && !on) h.onShow?.();
    on = v;
    layer.hidden = !v;
    layer.classList.toggle('still', reduced);
    button.classList.toggle('on', v);
    button.setAttribute('aria-pressed', String(v));
    if (v && timed) timer = window.setTimeout(() => setOn(false, false), LANTERN_SHOW_MS);
    if (v) refresh();
  };

  const refresh = (): void => {
    const { view, tags } = h.read();
    marks = lanternMarks(view, tags, Date.now());
  };

  // Button: a short tap toggles (timed), a HOLD shows while held.
  let downAt = 0;
  let wasOn = false;
  button.addEventListener('pointerdown', () => {
    downAt = performance.now();
    wasOn = on;
    if (!on) setOn(true, false);
  });
  const release = (): void => {
    if (!downAt) return;
    const held = performance.now() - downAt >= HOLD_MS;
    downAt = 0;
    if (held) setOn(false, false);
    else setOn(!wasOn, true);
  };
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', () => {
    downAt = 0;
    setOn(false, false);
  });
  button.addEventListener('contextmenu', (e) => e.preventDefault());

  // PC: V held = on while held; a quick press of V = timed, like the button.
  let keyAt = 0;
  const typing = (e: KeyboardEvent): boolean => {
    const t = e.target as HTMLElement | null;
    return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
  };
  window.addEventListener('keydown', (e) => {
    if ((e.key !== 'v' && e.key !== 'V') || e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
    keyAt = performance.now();
    wasOn = on;
    if (!on) setOn(true, false);
  });
  window.addEventListener('keyup', (e) => {
    if ((e.key !== 'v' && e.key !== 'V') || !keyAt) return;
    const held = performance.now() - keyAt >= HOLD_MS;
    keyAt = 0;
    if (held) setOn(false, false);
    else setOn(!wasOn, true);
  });

  function chipIcon(m: LanternMark): string {
    return m.item ? materialIconUrl(m.item as MaterialId) : pixelIconUrl(PLAIN[m.kind]);
  }

  return {
    button,
    /** True while the view is up. */
    get isOn(): boolean {
      return on;
    },
    /** The tavern is entered / left: the view only exists inside it. */
    setActive(v: boolean): void {
      active = v;
      button.hidden = !v;
      if (!v) setOn(false, false);
    },
    /** Every frame: the dim with a warm hole at each mark, and the labels. */
    update(t: number, w: number, hgt: number): void {
      if (!on) return;
      if (Math.floor(t * 2) !== Math.floor((t - 0.016) * 2)) refresh();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (size.w !== w || size.h !== hgt || size.dpr !== dpr) {
        size = { w, h: hgt, dpr };
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(hgt * dpr);
        ctx = canvas.getContext('2d');
      }
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, w, hgt);
      ctx.fillStyle = 'rgba(14, 10, 26, 0.62)';
      ctx.fillRect(0, 0, w, hgt);
      ctx.globalCompositeOperation = 'destination-out';
      const pulse = reduced ? 0 : Math.sin(t * 4) * 3;
      let n = 0;
      for (const m of marks) {
        const a = h.anchorOf(m);
        const chip = chips[n];
        if (!a || !chip) continue;
        const s = h.toScreen(a);
        if (s.x < -RING_R || s.x > w + RING_R || s.y < -RING_R || s.y > hgt + RING_R) continue;
        const r = RING_R + pulse;
        const g = ctx.createRadialGradient(s.x, s.y, r * 0.45, s.x, s.y, r);
        g.addColorStop(0, 'rgba(0,0,0,1)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
        ctx.fill();
        chip.el.style.display = '';
        chip.el.classList.toggle('craved', m.craved);
        chip.el.style.transform = `translate(${Math.round(Math.min(w - 8, Math.max(8, s.x)))}px,${Math.round(s.y + RING_R * 0.7)}px) translate(-50%,0)`;
        const src = chipIcon(m);
        if (chip.img.getAttribute('src') !== src) chip.img.setAttribute('src', src);
        chip.text.textContent = m.craved ? `${m.label} · craved` : m.label;
        n++;
      }
      for (; n < chips.length; n++) chips[n]!.el.style.display = 'none';
    },
  };
}

/** A mess spot in the world (its table top), for the anchor. */
export function messAnchor(x: number, y: number): THREE.Vector3 {
  return new THREE.Vector3(x / U, 1.0, y / U);
}
