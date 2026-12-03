// THE STARTING TOWN speech bubbles (castle square): a small pool (TOWN_BUBBLES_MAX) of sprites over the heads of townsfolk and sellers, each
// ONE draw call with its own canvas texture redrawn when it is reused. A bubble follows its figure and stays for the reading pace of its text
// (shared readingMs). The oldest bubble is reused when the pool is full. No rules here (who says what is shared townLife.ts).
import * as THREE from 'three';
import { readingMs, TOWN_BUBBLES_MAX } from '@pixel-hotel/shared';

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
/** Canvas px (2x for crisp text) per world unit. */
const PX_PER_UNIT = 90;
const S = 2;
const LINE_H = 12 * S;
const CHAR_W = 6 * S;
const PAD = 5 * S;
const TAIL = 5 * S;
const FADE_MS = 180;

interface Bubble {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  tex: THREE.CanvasTexture;
  canvas: HTMLCanvasElement;
  target: THREE.Object3D | null;
  from: number;
  until: number;
}

export interface TownBubbles {
  /** Shows a line over a figure (its root). `now` = performance-style ms. */
  say(target: THREE.Object3D, text: string, now: number): void;
  /** True while this figure has a bubble up. */
  talking(target: THREE.Object3D): boolean;
  update(now: number): void;
  dispose(): void;
}

function draw(b: Bubble, text: string): { w: number; h: number } {
  const lines = wrapBubble(text);
  const longest = Math.max(...lines.map((l) => l.length), 4);
  const w = longest * CHAR_W + PAD * 2;
  const h = lines.length * LINE_H + PAD * 2 + TAIL;
  b.canvas.width = w;
  b.canvas.height = h;
  const g = b.canvas.getContext('2d');
  if (g) {
    g.clearRect(0, 0, w, h);
    const bh = h - TAIL;
    // Warm parchment with a dark warm outline (Endesga 32: #ead4aa fill, #3e2731 ink), a small tail at the bottom middle.
    g.fillStyle = '#3e2731';
    g.fillRect(S, 0, w - 2 * S, bh);
    g.fillRect(0, S, w, bh - 2 * S);
    g.fillRect(w / 2 - 3 * S, bh - S, 6 * S, TAIL - S);
    g.fillStyle = '#ead4aa';
    g.fillRect(2 * S, S, w - 4 * S, bh - 2 * S);
    g.fillRect(S, 2 * S, w - 2 * S, bh - 4 * S);
    g.fillRect(w / 2 - 2 * S, bh - 2 * S, 4 * S, TAIL - S);
    g.fillStyle = '#3e2731';
    g.font = `${10 * S}px 'Pixelify Sans', monospace`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    lines.forEach((l, i) => g.fillText(l, w / 2, PAD + LINE_H * i + LINE_H / 2));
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
    pool.push({ sprite, mat, tex, canvas, target: null, from: 0, until: 0 });
  }

  function place(b: Bubble): void {
    if (!b.target) return;
    b.target.updateWorldMatrix(true, false);
    b.sprite.position.setFromMatrixPosition(b.target.matrixWorld);
    b.sprite.position.y += BUBBLE_Y;
  }

  return {
    say(target, text, now) {
      // The figure's own bubble first, then a free one, then the oldest.
      const b = pool.find((x) => x.target === target) ?? pool.find((x) => !x.sprite.visible) ?? [...pool].sort((x, y) => x.from - y.from)[0]!;
      const { w, h } = draw(b, text);
      b.sprite.scale.set(w / PX_PER_UNIT, h / PX_PER_UNIT, 1);
      b.target = target;
      b.from = now;
      b.until = now + readingMs(text);
      b.sprite.visible = true;
      b.mat.opacity = 0;
      place(b);
    },
    talking: (target) => pool.some((b) => b.target === target && b.sprite.visible),
    update(now) {
      for (const b of pool) {
        if (!b.sprite.visible) continue;
        if (now >= b.until) {
          b.sprite.visible = false;
          b.target = null;
          continue;
        }
        b.mat.opacity = Math.min(1, (now - b.from) / FADE_MS, (b.until - now) / FADE_MS);
        place(b);
      }
    },
    dispose() {
      group.removeFromParent();
      for (const b of pool) {
        b.tex.dispose();
        b.mat.dispose();
      }
    },
  };
}
