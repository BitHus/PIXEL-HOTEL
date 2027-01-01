// THE STARTING TOWN speech bubbles (castle square): a small pool (TOWN_BUBBLES_MAX) of sprites over the heads of townsfolk and sellers, each
// ONE draw call with its own canvas texture redrawn when it is reused. A bubble follows its figure and stays for the reading pace of its text
// (shared readingMs). The oldest bubble is reused when the pool is full. No rules here (who says what is shared townLife.ts).
import * as THREE from 'three';
import { boardFont } from '../tavern/boardFont.ts';
import { readingMs, SQUARE_BUBBLE_TEXT_PX_MIN, TOWN_BUBBLES_MAX } from '@pixel-hotel/shared';
import { setBubblesUp } from '../people/bubbleUp.ts';
import { LINE_HUSH_MAX_MS } from '../tavern/lineTurn.ts';

/** Characters per bubble line (the lines in townLines.json are at most 70, so at most 3 lines). */
export const BUBBLE_LINE_CHARS = 26;

/** Word-wraps a line for a bubble: whole words, at most `max` characters a line (a longer word gets a line of its own). */
export function wrapBubble(text: string, max = BUBBLE_LINE_CHARS): string[] {
  const out: string[] = [];
  let cur = '';
  for (const w of text.split(/\s+/).filter(Boolean)) {
    if (cur === '') cur = w;
    else if (cur.length + 1 + w.length <= max) cur += ` ${w}`;
    else {
      out.push(cur);
      cur = w;
    }
  }
  if (cur !== '') out.push(cur);
  return out;
}

/** Above a figure's feet (world units): over the head and its hair. */
const BUBBLE_Y = 2.35;
/** Canvas px (3x for crisp text) per world unit. */
const PX_PER_UNIT = 135;
const S = 3;
const LINE_H = 12 * S;
const CHAR_W = 6 * S;
const PAD = 5 * S;
const TAIL = 5 * S;
const FADE_MS = 180;
/** The bubble text's height in world units (the canvas font, 10 * S px, at PX_PER_UNIT). */
export const BUBBLE_TEXT_UNITS = (10 * S) / PX_PER_UNIT;
/** SQ2: the bubbles fade out over this many screen px of text height under SQUARE_BUBBLE_TEXT_PX_MIN (no pop at the threshold). */
const TEXT_FADE_PX = 1.5;

/** The bubble text's height on screen (CSS px) for an orthographic view `viewUnits` world units tall on a `screenH` px screen at `zoom`. */
export function bubbleTextPx(zoom: number, viewUnits: number, screenH: number): number {
  return viewUnits > 0 ? (BUBBLE_TEXT_UNITS * screenH * zoom) / viewUnits : 0;
}

/** P24-3 (24 Dec): a shown bubble's words are at least this tall on screen (CSS px); at 360 px wide they drew about 7 px, too small to read. */
export const BUBBLE_READ_PX = 13;
/** How much a bubble grows so its words, `textPx` tall by themselves, reach BUBBLE_READ_PX (never smaller than it is). */
export function bubbleGrow(textPx: number, read: number = BUBBLE_READ_PX): number {
  return textPx > 0 ? Math.max(1, read / textPx) : 1;
}

/** SQ2 (S-21): how much of a bubble shows when its text draws `textPx` tall: 1 from SQUARE_BUBBLE_TEXT_PX_MIN up, 0 a band under it. */
export function bubbleZoomAlpha(textPx: number, min: number = SQUARE_BUBBLE_TEXT_PX_MIN): number {
  if (textPx >= min) return 1;
  return Math.max(0, 1 - (min - textPx) / TEXT_FADE_PX);
}

/** CALM PLACES 20 DEC: one said line's timing (ms on the bubbles' clock). `from` > now = waiting for its turn; `direct` = a line you
 *  asked for (a tap on a figure, a seller greeting you): it never waits. */
export interface BubbleTurn {
  from: number;
  until: number;
  said: number;
  read: number;
  direct: boolean;
}

/** CALM PLACES 20 DEC (owner 20 Dec "too much happens on the screen"): ONE text at a time in the town places on a phone. Every line but a
 *  direct one waits while `hushed` (a toast shows or the guide card is open); with `one` (a phone) a line also waits while another one
 *  is up; a direct line takes the stage (a line already up steps back and is read in full after it). A waiting line starts its full
 *  reading time when it gets its turn; one that waited longer than LINE_HUSH_MAX_MS is dropped (null). Pure; same order as `turns`. */
export function bubbleTurns(turns: readonly BubbleTurn[], now: number, hushed: boolean, one: boolean): (BubbleTurn | null)[] {
  const out: (BubbleTurn | null)[] = turns.map((t) => t);
  // Direct lines first (newest first among them), then the others oldest first: the one that has the stage keeps it.
  const order = turns
    .map((t, i) => i)
    .sort((a, b) => {
      const x = turns[a]!;
      const y = turns[b]!;
      if (x.direct !== y.direct) return x.direct ? -1 : 1;
      return x.direct ? y.said - x.said : x.from - y.from || x.said - y.said;
    });
  let stage = false;
  for (const i of order) {
    const t = turns[i]!;
    const blocked = t.direct ? one && stage : hushed || (one && stage);
    if (blocked) {
      if (now - t.said > LINE_HUSH_MAX_MS) {
        out[i] = null;
        continue;
      }
      if (t.from <= now) out[i] = { ...t, from: now + 1, until: now + 1 + t.read };
      continue;
    }
    if (t.from <= now) stage = true;
  }
  return out;
}

/** FISHING 26 DEC: a line goes out or a catch comes up: a bubble that is up fades at once and one still waiting never comes, so none hangs
 *  over the doll and the bobber. When it ends. Pure. */
export function lineOutUntil(b: { from: number; until: number }, now: number): number {
  return b.from > now ? now : Math.min(b.until, now + FADE_MS);
}

/** CALM PLACES 20 DEC: the widest screen (CSS px) that counts as a phone for one bubble at a time (the HUD's phone width). */
export const ONE_BUBBLE_MAX_W = 680;

interface Bubble {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  tex: THREE.CanvasTexture;
  canvas: HTMLCanvasElement;
  target: THREE.Object3D | null;
  from: number;
  until: number;
  /** The time fade (in and out); the zoom fade multiplies it when it is drawn. */
  alpha: number;
  /** CALM PLACES 20 DEC: a line is held (shown or waiting its turn); when it was said, its reading time, a direct line. */
  live: boolean;
  said: number;
  read: number;
  direct: boolean;
  /** The words shown and where the tail is drawn (0..1 of the width), so the tail can follow the speaker. */
  text: string;
  tail: number;
  /** The bubble's own size in world units (the sprite is scaled down from it when it would be wider than the screen). */
  bw: number;
  bh: number;
}

export interface TownBubbles {
  /** Shows a line over a figure (its root). `now` = performance-style ms. `direct` = a line the player asked for (a tap): it never waits
   *  behind a toast or another figure's line (CALM PLACES 20 DEC). */
  say(target: THREE.Object3D, text: string, now: number, direct?: boolean): void;
  /** True while this figure has a bubble up (or one waiting its turn). */
  talking(target: THREE.Object3D): boolean;
  /** True only while its words can be read now. */
  saying(target: THREE.Object3D): boolean;
  update(now: number): void;
  dispose(): void;
}

function draw(b: Bubble, text: string, tail = 0.5): { w: number; h: number } {
  const lines = wrapBubble(text);
  const longest = Math.max(...lines.map((l) => l.length), 4);
  const w = longest * CHAR_W + PAD * 2;
  const h = lines.length * LINE_H + PAD * 2 + TAIL;
  b.text = text;
  b.tail = tail;
  b.canvas.width = w;
  b.canvas.height = h;
  const g = b.canvas.getContext('2d');
  if (g) {
    g.clearRect(0, 0, w, h);
    const bh = h - TAIL;
    // Warm parchment with a dark warm outline (Endesga 32: #ead4aa fill, #3e2731 ink), a small tail under the speaker (`tail` of the width).
    const tx = Math.round((w * tail) / S) * S;
    g.fillStyle = '#3e2731';
    g.fillRect(S, 0, w - 2 * S, bh);
    g.fillRect(0, S, w, bh - 2 * S);
    g.fillRect(tx - 3 * S, bh - S, 6 * S, TAIL - S);
    g.fillStyle = '#ead4aa';
    g.fillRect(2 * S, S, w - 4 * S, bh - 2 * S);
    g.fillRect(S, 2 * S, w - 2 * S, bh - 4 * S);
    g.fillRect(tx - 2 * S, bh - 2 * S, 4 * S, TAIL - S);
    g.fillStyle = '#3e2731';
    g.font = `${10 * S}px ${boardFont()}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    lines.forEach((l, i) => g.fillText(l, w / 2, PAD + LINE_H * i + LINE_H / 2, w - 2 * PAD));
  }
  b.tex.dispose();
  b.tex = new THREE.CanvasTexture(b.canvas);
  b.tex.colorSpace = THREE.SRGBColorSpace;
  b.tex.minFilter = THREE.LinearFilter;
  b.tex.magFilter = THREE.LinearFilter;
  b.tex.generateMipmaps = false;
  b.mat.map = b.tex;
  b.mat.needsUpdate = true;
  return { w, h };
}

/** The top band (CSS px from the top: the top bar and the guide card) bubbles keep out of while the guide shows. */
export const BUBBLE_GUIDE_BAND_PX = 140;
/** A bubble whose top is at `topY` CSS px: 1 below the band, fading to 0 over 24 px into it. */
export function bubbleBandAlpha(topY: number, band: number = BUBBLE_GUIDE_BAND_PX): number {
  return Math.max(0, Math.min(1, (topY - band + 24) / 24));
}

/** NB5: the sprite's anchor (0..1 across the bubble; 0.5 = centred over the head) that keeps a bubble `width` px wide inside a
 *  `screen` px wide view when its figure stands at `x`. A figure off the screen keeps the centred bubble (it is hidden, bubbleOnScreen).
 *  Tester 19 Dec D: `right` = the px kept free at the right edge (the HUD column next to the bubble); when the bubble does not fit
 *  with it, the plain margin. The anchor is exact (no clamp): the tail is drawn at bubbleTailX of it, so it points at the speaker. */
export function bubbleAnchorX(x: number, width: number, screen: number, margin = 6, right = margin): number {
  if (!(width > 0) || x < 0 || x > screen || width + 2 * margin > screen) return 0.5;
  const r = width + margin + right > screen ? margin : right;
  const left = Math.max(margin, Math.min(screen - r - width, x - width / 2));
  return (x - left) / width;
}

/** Where the tail sits on a bubble (0..1 of its width) for an anchor: under the speaker, kept on the bubble's straight bottom edge. */
export function bubbleTailX(anchor: number): number {
  return Math.max(0.08, Math.min(0.92, anchor));
}

/** Tester 19 Dec D: a figure off the left or right edge shows no bubble (it would be cut at the edge, its tail pointing at nothing). */
export function bubbleOnScreen(x: number, screen: number): boolean {
  return x >= 0 && x <= screen;
}

/** Tail positions are snapped to steps of this (0..1) so a walking figure redraws its bubble only now and then. */
const TAIL_STEP = 0.04;

/** DB-5: the top bar (player chip, coin pill, Menu; CSS px from the top) a bubble never hides under. */
export const BUBBLE_TOP_BAR_PX = 64;
/** DB-5: how far (0..1 of its own height) a bubble `hPx` tall whose top would sit at `topY` CSS px drops below its anchor so its top clears
 *  `band`: 0 = over the head as always; at most 1 (the bubble then hangs from the head down over the figure, never further). */
export function bubbleDrop(topY: number, hPx: number, band: number = BUBBLE_TOP_BAR_PX): number {
  if (!(hPx > 0)) return 0;
  return Math.max(0, Math.min(1, (band - topY) / hPx));
}

const topV = new THREE.Vector3();

export function createTownBubbles(parent: THREE.Object3D): TownBubbles {
  const group = new THREE.Group();
  parent.add(group);
  const pool: Bubble[] = [];
  for (let i = 0; i < TOWN_BUBBLES_MAX; i++) {
    const canvas = document.createElement('canvas');
    const tex = new THREE.CanvasTexture(canvas);
    // Never hidden by an awning or a doll; drawn last (one draw call each, only while shown).
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false });
    const sprite = new THREE.Sprite(mat);
    sprite.center.set(0.5, 0);
    sprite.renderOrder = 30;
    sprite.visible = false;
    group.add(sprite);
    const b: Bubble = { sprite, mat, tex, canvas, target: null, from: 0, until: 0, alpha: 0, live: false, said: 0, read: 0, direct: false, text: '', tail: 0.5, bw: 0, bh: 0 };
    // SQ2: zoomed far out the text is unreadably small: the bubble fades by its text's size on screen, read from the drawing camera and
    // the canvas at draw time (no hook to wire; a perspective camera keeps it shown).
    sprite.onBeforeRender = (renderer, _s, camera) => {
      const o = camera as THREE.OrthographicCamera;
      const px = o.isOrthographicCamera ? bubbleTextPx(o.zoom, o.top - o.bottom, renderer.domElement.clientHeight) : SQUARE_BUBBLE_TEXT_PX_MIN;
      // FIRST MINUTES (owner 8 Dec): while the first-steps guide shows (#ui.g2-on), a bubble never sits in the top band over the guide
      // card and the top bar: it fades as its top enters the band (bubbleBandAlpha).
      let band = 1;
      // DB-5: a bubble whose top would sit under the top bar (the coin pill) drops below its anchor (sprite.center.y) until it clears it.
      let drop = 0;
      if (o.isOrthographicCamera) {
        const el = renderer.domElement;
        topV.copy(sprite.position).project(camera);
        const hPx = (sprite.scale.y * el.clientHeight * o.zoom) / (o.top - o.bottom);
        const anchorY = ((1 - topV.y) / 2) * el.clientHeight;
        drop = bubbleDrop(anchorY - hPx, hPx);
        sprite.center.y = drop;
        if (document.getElementById('ui')?.classList.contains('g2-on')) band = bubbleBandAlpha(anchorY - hPx * (1 - drop));
      } else if (document.getElementById('ui')?.classList.contains('g2-on')) {
        topV.copy(sprite.position);
        topV.y += sprite.scale.y;
        topV.project(camera);
        band = bubbleBandAlpha(((1 - topV.y) / 2) * renderer.domElement.clientHeight);
      }
      let edge = 1;
      // NB5: a bubble at the screen edge slides inward instead of being cut; its tail moves along so it still points at the speaker
      // (tester 19 Dec D), it keeps clear of the HUD's right column beside it, and a speaker off the screen shows none.
      if (o.isOrthographicCamera && renderer.getRenderTarget() === null) {
        const el = renderer.domElement;
        // Zoomed far in a bubble could be wider than the screen: it shrinks to fit (seen from the next frame on).
        const ppu = (el.clientHeight * o.zoom) / (o.top - o.bottom);
        const fit = b.bw > 0 ? Math.min(bubbleGrow(px), (el.clientWidth - 12) / (b.bw * ppu)) : 1; // P24-3: never smaller than you can read
        if (b.bw > 0 && Math.abs(sprite.scale.x - b.bw * fit) > 1e-6) sprite.scale.set(b.bw * fit, b.bh * fit, 1);
        topV.copy(sprite.position).project(camera);
        const x = ((topV.x + 1) / 2) * el.clientWidth;
        const hPx = (sprite.scale.y * el.clientHeight * o.zoom) / (o.top - o.bottom);
        const anchorY = ((1 - topV.y) / 2) * el.clientHeight;
        const top = anchorY - hPx * (1 - drop);
        const col = document.querySelector<HTMLElement>('#ui .hud3d-col');
        const cr = col?.getBoundingClientRect();
        const right = cr && cr.height > 0 && cr.top < top + hPx && cr.bottom > top ? el.clientWidth - cr.left + 4 : 6;
        const anchor = bubbleAnchorX(x, (sprite.scale.x * el.clientHeight * o.zoom) / (o.top - o.bottom), el.clientWidth, 6, right);
        sprite.center.x = anchor;
        if (!bubbleOnScreen(x, el.clientWidth)) edge = 0;
        const tail = Math.round(bubbleTailX(anchor) / TAIL_STEP) * TAIL_STEP;
        if (b.text && Math.abs(tail - b.tail) > 1e-6) draw(b, b.text, tail);
      }
      mat.opacity = b.alpha * bubbleZoomAlpha(px) * band * edge;
    };
    pool.push(b);
  }

  function place(b: Bubble): void {
    if (!b.target) return;
    b.target.updateWorldMatrix(true, false);
    b.sprite.position.setFromMatrixPosition(b.target.matrixWorld);
    b.sprite.position.y += BUBBLE_Y;
  }

  return {
    say(target, text, now, direct = false) {
      // The figure's own bubble first, then a free one, then the oldest.
      const b = pool.find((x) => x.target === target) ?? pool.find((x) => !x.live) ?? [...pool].sort((x, y) => x.said - y.said)[0]!;
      const { w, h } = draw(b, text);
      b.bw = w / PX_PER_UNIT;
      b.bh = h / PX_PER_UNIT;
      b.sprite.scale.set(b.bw, b.bh, 1);
      b.target = target;
      b.from = now;
      b.read = readingMs(text);
      b.until = now + b.read;
      b.said = now;
      b.direct = direct;
      b.live = true;
      b.sprite.visible = true;
      b.alpha = 0;
      b.mat.opacity = 0;
      place(b);
    },
    talking: (target) => pool.some((b) => b.target === target && b.live),
    saying: (target) => pool.some((b) => b.target === target && b.live && b.sprite.visible),
    update(now) {
      const away = pool.some((b) => b.live) && !!document.querySelector('#ui:is(.fishing, .catch-on)');
      for (const b of pool) {
        if (away && b.live) b.until = lineOutUntil(b, now);
        if (b.live && now >= b.until) {
          b.live = false;
          b.sprite.visible = false;
          b.target = null;
        }
      }
      // CALM PLACES 20 DEC: one text at a time (a toast or the open guide card first; on a phone one bubble at once).
      const live = pool.filter((b) => b.live);
      if (live.length > 0) {
        const ui = document.getElementById('ui');
        // COMING HOME: the frog greets first, then the sellers. P24-3: the place's name on arrival goes first too.
        const home = (ui?.classList.contains('home-due') ?? false) || document.body.classList.contains('place-arriving');
        // FIRST MINUTES 1 JAN: ambient chatter also waits for the guide's card (the pill included) and an open New card.
        const card = !!ui && (ui.classList.contains('g2-on') || ui.querySelector('.g2.open:not([hidden]), .stage3d:not([hidden]) .stage3d-ok:not([hidden])') !== null);
        const hushed = !!ui && (home || card || ui.classList.contains('toast-lane'));
        const turns = bubbleTurns(home ? live.map((b) => ({ ...b, direct: false })) : live, now, hushed, innerWidth <= ONE_BUBBLE_MAX_W);
        live.forEach((b, i) => {
          const t = turns[i];
          if (t === null || t === undefined) {
            b.live = false;
            b.sprite.visible = false;
            b.target = null;
          } else {
            b.from = t.from;
            b.until = t.until;
          }
        });
      }
      for (const b of pool) {
        if (!b.live) continue;
        // Waiting its turn: hidden (no draw), still held (talking() stays true, so its speaker does not start another line).
        b.sprite.visible = b.from <= now;
        if (!b.sprite.visible) continue;
        b.alpha = Math.min(1, (now - b.from) / FADE_MS, (b.until - now) / FADE_MS);
        place(b);
      }
      setBubblesUp(pool.filter((b) => b.sprite.visible).length);
    },
    dispose() {
      setBubblesUp(0);
      group.removeFromParent();
      for (const b of pool) {
        b.tex.dispose();
        b.mat.dispose();
      }
    },
  };
}
