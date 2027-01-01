// NEAR CUE, the drawing: ONE soft ring on the ground and ONE small bubble over the thing (rules: nearCue.ts), the same in every place.
// The ring is a mesh in the scene (the thing stands on it, a wall hides it); the bubble and the '!' are HTML like the other world marks
// (worldMarks.css family: cream disc, ink rim), never under the HUD, never while something is open. Reduced motion: no pulse, no bob.
import * as THREE from 'three';
import { pixelIconUrl, type IconName } from '../../ui/pixelIcons.ts';
import { boxScreenRect } from '../game/tapForgivePick.ts';
import { reducedMotion } from './particles3d.ts';
import { bubbleAim, CUE, CUE_ICON, CUE_TOOL, CUE_WORD, createCueState, newsCues, readyCues, type BubbleSpot, type Cue, type CueAct } from './nearCue.ts';
import { guideTarget } from './worldMarkStore.ts';
import { distanceToRect, type Point, type Rect } from '@pixel-hotel/shared';
import { BUBBLE_TAIL, bubblePx, createCueBubble } from './cueBubble.ts';

/** The place on screen: its things and how it is drawn (a room, or a run with a scene of its own). */
export interface CueStage {
  key: string;
  scene: THREE.Object3D;
  toScreen(p: THREE.Vector3): Point;
  me: { x: number; z: number };
  walking: boolean;
  cues(): readonly Cue[];
}

export interface NearCueHooks {
  ui: HTMLElement;
  /** Where the player is now, or null (nothing is lit). */
  stage(): CueStage | null;
  /** Something is open, or the hands are full: nothing is lit. */
  busy(): boolean;
  /** True when the player has the tool. */
  has(tool: 'rod' | 'axe' | 'pickaxe'): boolean;
}

/** The list of things is read this often (ms): a stall opens, a tree grows back. */
const LIST_MS = 200;
const HUD_MS = 500;
/** What the bubble never covers. */
const HUD = '.hud3d-info, .hud3d-top, .hud3d-sign, .hud3d-col, .rot3d, .g2, .hotbar, .toast, .hb3d-room > .hb3d-main';
/** Room for the ring's soft edge around the thing (cells). */
const EDGE = 0.34;
const COLOR = 0xffe2a0;
const FLASH = 0xfff6dc;

const vert = 'varying vec2 vP; uniform vec2 uHalf; void main(){ vP = position.xz * (uHalf + vec2(' + EDGE.toFixed(2) + ')); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP.x, 0.0, vP.y, 1.0); }';
// A rounded box as a distance: a crisp warm line, a dark hair line outside it (snow, pale sand) and a soft glow both ways.
const frag = `varying vec2 vP; uniform vec2 uHalf; uniform vec3 uColor; uniform float uA;
void main(){
  float r = min(min(uHalf.x, uHalf.y), 0.42);
  vec2 q = abs(vP) - uHalf + r;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  float line = 1.0 - smoothstep(0.032, 0.062, abs(d));
  float dark = 1.0 - smoothstep(0.062, 0.12, abs(d));
  float glow = 0.42 * exp(-abs(d) * (d > 0.0 ? 13.0 : 6.5));
  float a = max(line, max(dark * 0.5, glow));
  vec3 c = mix(vec3(0.09, 0.05, 0.04), uColor, max(line, step(dark * 0.5, glow)));
  gl_FragColor = vec4(c, a * uA);
  #include <colorspace_fragment>
}`;

export function createNearCue3d(h: NearCueHooks) {
  const geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    uniforms: { uHalf: { value: new THREE.Vector2(0.5, 0.5) }, uColor: { value: new THREE.Color(COLOR) }, uA: { value: 0 } },
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const ring = new THREE.Mesh(geo, mat);
  ring.name = 'near-cue';
  ring.frustumCulled = false;
  ring.visible = false;
  ring.renderOrder = 2;

  const layer = document.createElement('div');
  layer.className = 'near-cues';
  layer.setAttribute('aria-hidden', 'true');
  const products = Array.from({ length: CUE.readyMax }, () => createCueBubble(layer));
  const news = Array.from({ length: CUE.newsMax }, () => {
    const el = document.createElement('div');
    el.className = 'nc-news';
    el.textContent = '!';
    layer.append(el);
    return el;
  });
  const bubble = createCueBubble(layer);
  h.ui.append(layer);

  const state = createCueState();
  const v = new THREE.Vector3();
  const color = new THREE.Color(COLOR);
  const flashColor = new THREE.Color(FLASH);
  let key = '';
  let list: readonly Cue[] = [];
  let listAt = -Infinity;
  let hud: Rect[] = [];
  let hudAt = -Infinity;
  let shown: Cue | null = null;
  let flashAt = -Infinity;
  let last = 0;
  let alpha = 0;
  let place: CueStage | null = null;
  /** Lit now and nothing is open: the hand button works on it. */
  let usable: Cue | null = null;
  /** The bubbles drawn this frame: a tap on one works its thing. */
  let spots: BubbleSpot[] = [];

  const readHud = (now: number): void => {
    if (now - hudAt < HUD_MS) return;
    hudAt = now;
    hud = [];
    for (const el of document.querySelectorAll<HTMLElement>(HUD)) {
      const b = el.getBoundingClientRect();
      if (b.width > 0 && b.height > 0 && b.width < innerWidth * 0.98) hud.push({ x: b.left - 4, y: b.top - 4, w: b.width + 8, h: b.height + 8 });
    }
  };
  /** Puts a mark with its tail on a point; beside a HUD button it steps aside a little; false = off the screen or still under the HUD. */
  const put = (el: HTMLElement, s: CueStage, c: Cue, size: number, lift: number): boolean => {
    const at = s.toScreen(v.set(c.over?.x ?? c.x, (c.y ?? 0) + c.top, c.over?.z ?? c.z));
    let x = at.x;
    let y = at.y - lift - size / 2;
    const r = size / 2 + 2;
    for (const b of hud) {
      if (!(x + r > b.x && x - r < b.x + b.w && y + r > b.y && y - r < b.y + b.h)) continue;
      const [dx, dy] = [[b.x - r - x, 0], [b.x + b.w + r - x, 0], [0, b.y - r - y], [0, b.y + b.h + r - y]].sort((p, q) => Math.abs(p[0]! + p[1]!) - Math.abs(q[0]! + q[1]!))[0]!;
      if (Math.abs(dx! + dy!) > CUE.asidePx) return false;
      x += dx!;
      y += dy!;
    }
    if (!(x > r && x < innerWidth - r && y > r && y < innerHeight - r)) return false;
    if (hud.some((b) => x + r > b.x && x - r < b.x + b.w && y + r > b.y && y - r < b.y + b.h)) return false;
    el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    spots.push({ x, y, size, aim: middle(s, c) });
    return true;
  };
  /** The middle of a thing on the screen: where a finger works it. */
  const middle = (s: CueStage, c: Cue): Point => {
    const b = c.body ?? { x: c.x, z: c.z, h: c.top };
    return s.toScreen(v.set(b.x, (c.y ?? 0) + b.h / 2, b.z));
  };
  const show = (el: HTMLElement, on: boolean): void => void el.classList.toggle('on', on);
  const hideAll = (): void => {
    bubble.show(false);
    for (const b of products) b.show(false);
    for (const n of news) show(n, false);
  };
  const refresh = (s: CueStage, now: number): void => {
    if (s.key !== key) {
      key = s.key;
      state.reset();
      listAt = -Infinity;
      shown = null;
      alpha = 0;
    }
    if (now - listAt >= LIST_MS) {
      listAt = now;
      list = s.cues();
    }
  };

  /** The thing of this place under a screen point, or null. */
  const under = (s: CueStage, at: Point): Cue | null => {
    let best: Cue | null = null;
    let near = Infinity;
    for (const c of list) {
      const b = c.body ?? { x: c.x, z: c.z, hw: c.hw, hd: c.hd, h: c.top };
      const y = c.y ?? 0;
      const r = boxScreenRect({ x: b.x - b.hw, y, z: b.z - b.hd }, { x: b.x + b.hw, y: y + b.h, z: b.z + b.hd }, (p) => s.toScreen(v.set(p.x, p.y, p.z)));
      if (!r) continue;
      const d = distanceToRect(at, r);
      if (d > CUE.tapPx) continue;
      // Boxes overlap in a tilted view: the one whose middle the finger is nearest to, measured in its own size.
      const score = d + Math.hypot((at.x - r.x - r.w / 2) / r.w, (at.y - r.y - r.h / 2) / r.h);
      if (score < near) [best, near] = [c, score];
    }
    return best;
  };
  const wordOf = (c: Cue): string => (c.ready && c.act !== 'open' ? 'Take' : CUE_WORD[c.act]);

  return {
    /** PC MOUSE: the word of the thing under the pointer (its bubble too), or null. It lights and chooses nothing. */
    hovered(at: Point): string | null {
      const s = h.stage();
      if (!s) return null;
      refresh(s, performance.now());
      const aim = bubbleAim(spots, at);
      const c = under(s, aim ?? at);
      return c ? wordOf(c) : null;
    },
    /** Once a frame, after the camera moved. */
    update(now: number): void {
      const dt = Math.min(100, now - last);
      last = now;
      place = h.stage();
      usable = null;
      spots = [];
      if (!place) {
        ring.visible = false;
        shown = null;
        alpha = 0;
        return hideAll();
      }
      if (ring.parent !== place.scene) place.scene.add(ring);
      refresh(place, now);
      const step = state.step(list, place.me, place.walking, now);
      const g = guideTarget();
      const guided = g !== null && Math.hypot(g.x - place.me.x, g.z - place.me.z) < CUE.guideNear;
      const lit = !step.chosen && (guided || h.busy()) ? null : step.lit;
      usable = lit && !step.chosen ? lit : null;
      const still = reducedMotion();
      // The ring fades out where it was before it moves to the next thing.
      const goal = lit && (!shown || shown.id === lit.id) ? 1 : 0;
      alpha = still ? goal : Math.max(0, Math.min(1, alpha + (goal ? dt / 140 : -dt / 110)));
      if (alpha === 0 || !shown) shown = lit;
      else if (lit && shown?.id === lit.id) shown = lit;
      ring.visible = shown !== null && alpha > 0;
      const flash = Math.max(0, 1 - (now - flashAt) / CUE.flashMs);
      if (ring.visible && shown) {
        ring.position.set(shown.x, (shown.y ?? 0) + 0.035, shown.z);
        const grow = still ? 0 : 0.16 * Math.sin(flash * Math.PI);
        mat.uniforms.uHalf!.value.set(shown.hw + grow, shown.hd + grow);
        mat.uniforms.uA!.value = alpha * (step.chosen ? 1 : 0.8 + (still ? 0 : 0.12 * Math.sin(now / 420)));
        mat.uniforms.uColor!.value.copy(color).lerp(flashColor, flash);
      }
      readHud(now);
      // On the way the ring alone says where to: the bubble has done its work.
      const say = lit && shown?.id === lit.id && !step.chosen ? lit : null;
      let on = false;
      if (say && !say.mute) {
        const tool = CUE_TOOL[say.act];
        bubble.set(say.ready ?? say.icon ?? pixelIconUrl(CUE_ICON[say.act]), !say.ready && tool !== undefined && !h.has(tool));
        on = put(bubble.el, place, say, bubblePx(), say.named ? 30 : BUBBLE_TAIL);
      }
      bubble.show(on);
      const done = h.busy() ? [] : readyCues(list, place.me, on ? (say?.id ?? null) : null);
      products.forEach((b, i) => {
        const c = done[i];
        if (c) b.set(c.ready!);
        b.show(!!c && put(b.el, place!, c, bubblePx(), BUBBLE_TAIL));
      });
      const fresh = h.busy() ? [] : newsCues(list, place.me, on ? (say?.id ?? null) : null);
      news.forEach((el, i) => {
        const c = fresh[i];
        show(el, !!c && put(el, place!, c, 22, 6));
      });
    },
    /** A tap: the thing under it flashes and stays lit until the doll is there. True = there was one. */
    tapped(at: Point): boolean {
      const now = performance.now();
      const s = h.stage();
      if (!s) return false;
      refresh(s, now);
      const best = under(s, at);
      if (!best) return false;
      state.choose(best.id, now);
      flashAt = now;
      if (shown?.id !== best.id) alpha = 0;
      return true;
    },
    /** A tap at this point is on a bubble: the point of its thing, else null. */
    bubbleAt: (at: Point): Point | null => bubbleAim(spots, at),
    /** THE HAND BUTTON: the word of the lit thing beside you and where it is on the screen (its middle), or null. */
    get use(): { word: string; icon: IconName | { url: string } | null; at: Point } | null {
      if (!usable || !place) return null;
      // A tool's own work shows the tool in your hand; everything else the picture of its bubble (the taps a mug, a finished dish itself).
      const own = usable.ready ?? usable.icon;
      return { word: wordOf(usable), icon: own ? { url: own } : CUE_TOOL[usable.act] ? null : CUE_ICON[usable.act], at: middle(place, usable) };
    },
    /** What is lit now (e2e). */
    get lit(): { id: string; act: CueAct; bubble: boolean } | null {
      return shown && ring.visible ? { id: shown.id, act: shown.act, bubble: bubble.el.classList.contains('on') } : null;
    },
    /** Every thing of the place on screen (e2e, the audit). */
    get all(): readonly Cue[] {
      return list;
    },
  };
}
export type NearCue3d = ReturnType<typeof createNearCue3d>;
