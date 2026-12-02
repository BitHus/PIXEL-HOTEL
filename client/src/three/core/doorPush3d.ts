// WG3 SEAMLESS DOOR (docs/PLAN-WORLD-GAMEPLAY.md 1.4; owner 2 Dec "suddenly you go from the tavern to a square block"): the push-through
// between two scenes that share the renderer (the tavern room and the land). No black fade: the frame on screen is copied into an overlay
// canvas the moment it is drawn, the swap happens under that copy (every in-between frame is hidden by it), the new scene draws two frames,
// then the copy swings away like a door and dissolves over DOOR_PUSH_MS, so the old and the new view cross-dissolve. Reduced motion: the
// copy goes at once (an instant cut, still never black). Pure parts (pushFrame, blackShare) are tested; no rules here.
import type * as THREE from 'three';
import { DOOR_PUSH_MS } from '@pixel-hotel/shared';

/** 'out' = leaving the tavern for the land, 'in' = walking back in (the door swings the other way). */
export type PushDir = 'out' | 'in';

/** The overlay at share k (0..1) of the push: opacity of the old view, its scale (the walk carries on through the door) and the door swing. */
export function pushFrame(k: number, dir: PushDir): { opacity: number; scale: number; swingDeg: number } {
  const t = Math.min(1, Math.max(0, k));
  const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2; // ease in-out
  return { opacity: 1 - e, scale: 1 + 0.06 * e, swingDeg: e === 0 ? 0 : (dir === 'out' ? -1 : 1) * 38 * e };
}

/** Share of RGBA samples that are (near) black: every channel at most `max`. Empty = 0. */
export function blackShare(rgba: ArrayLike<number>, max = 10): number {
  const n = Math.floor(rgba.length / 4);
  if (n === 0) return 0;
  let black = 0;
  for (let i = 0; i < n; i++) if (rgba[i * 4]! <= max && rgba[i * 4 + 1]! <= max && rgba[i * 4 + 2]! <= max) black++;
  return black / n;
}

/** One frame as the e2e probe saw it (?e2e only): the drawn scene black, the overlay up, its copy black. */
export interface PushProbeFrame {
  t: number;
  sceneBlack: boolean;
  overlay: number;
  copyBlack: boolean;
}

export interface DoorPush {
  /** Runs `swap` under a copy of the current view, then dissolves the copy. The swap's answer is returned (false = nothing changed). */
  run(swap: () => Promise<boolean>, dir: PushDir): Promise<boolean>;
  readonly busy: boolean;
  /** ?e2e: start / stop sampling every drawn frame (9 pixels) and read the frames. */
  probe: { on(): void; off(): PushProbeFrame[]; readonly pushes: number };
}

const SAMPLE_GRID = 3;

export function createDoorPush(renderer: THREE.WebGLRenderer, reduced: () => boolean): DoorPush {
  const canvas = renderer.domElement;
  const copy = document.createElement('canvas');
  copy.className = 'door-push';
  Object.assign(copy.style, { position: 'fixed', pointerEvents: 'none', zIndex: '0', display: 'none', transformOrigin: '50% 50%', willChange: 'opacity, transform' });
  canvas.after(copy);
  const ctx = copy.getContext('2d');

  let busy = false;
  let wantCopy: ((ok: boolean) => void) | null = null;
  const frameWaiters: { n: number; done: () => void }[] = [];
  let copyIsBlack = false;
  let overlayOpacity = 0;
  let probing: PushProbeFrame[] | null = null;
  let pushes = 0;
  const px = new Uint8Array(4);
  const samples = new Uint8Array(SAMPLE_GRID * SAMPLE_GRID * 4);

  /** The 9 sample points of a drawn frame (WebGL: read right after the draw, before the browser shows and clears it). */
  function sampleScene(): Uint8Array {
    const gl = renderer.getContext();
    const w = gl.drawingBufferWidth;
    const h = gl.drawingBufferHeight;
    for (let j = 0; j < SAMPLE_GRID; j++)
      for (let i = 0; i < SAMPLE_GRID; i++) {
        gl.readPixels(Math.floor(((i + 0.5) / SAMPLE_GRID) * w), Math.floor(((j + 0.5) / SAMPLE_GRID) * h), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        samples.set(px, (j * SAMPLE_GRID + i) * 4);
      }
    return samples;
  }

  function sampleCopy(): boolean {
    if (!ctx || copy.width === 0) return false;
    const out = new Uint8Array(SAMPLE_GRID * SAMPLE_GRID * 4);
    for (let j = 0; j < SAMPLE_GRID; j++)
      for (let i = 0; i < SAMPLE_GRID; i++) {
        const d = ctx.getImageData(Math.floor(((i + 0.5) / SAMPLE_GRID) * copy.width), Math.floor(((j + 0.5) / SAMPLE_GRID) * copy.height), 1, 1).data;
        out.set(d, (j * SAMPLE_GRID + i) * 4);
      }
    return blackShare(out) === 1;
  }

  // Every frame goes through renderer.render (the room, the land, the mine, the crypt): the copy is taken in the same task as the draw,
  // so the drawing buffer still holds it (no preserveDrawingBuffer cost on every frame).
  const draw = renderer.render.bind(renderer);
  renderer.render = (scene: THREE.Object3D, camera: THREE.Camera): void => {
    draw(scene, camera);
    if (renderer.getRenderTarget() !== null) return; // an off-screen draw (thumbnails): not the frame on screen
    if (wantCopy) {
      const done = wantCopy;
      wantCopy = null;
      let ok = false;
      if (ctx && canvas.width > 0 && canvas.height > 0) {
        if (copy.width !== canvas.width || copy.height !== canvas.height) {
          copy.width = canvas.width;
          copy.height = canvas.height;
        }
        ctx.drawImage(canvas, 0, 0);
        ok = true;
        copyIsBlack = probing ? sampleCopy() : false;
      }
      done(ok);
    }
    if (probing) probing.push({ t: performance.now(), sceneBlack: blackShare(sampleScene()) === 1, overlay: overlayOpacity, copyBlack: copyIsBlack });
    for (let i = frameWaiters.length - 1; i >= 0; i--) {
      const w = frameWaiters[i]!;
      if (--w.n <= 0) {
        frameWaiters.splice(i, 1);
        w.done();
      }
    }
  };

  /** Resolves after `n` drawn frames, or after `ms` when nothing draws (a lost context). */
  const frames = (n: number, ms = 400): Promise<void> =>
    new Promise((done) => {
      const w = { n, done };
      frameWaiters.push(w);
      window.setTimeout(() => {
        const i = frameWaiters.indexOf(w);
        if (i >= 0) frameWaiters.splice(i, 1);
        done();
      }, ms);
    });

  const takeCopy = (): Promise<boolean> =>
    new Promise((done) => {
      wantCopy = done;
      window.setTimeout(() => {
        if (wantCopy === done) {
          wantCopy = null;
          done(false);
        }
      }, 300);
    });

  function showCopy(): void {
    const r = canvas.getBoundingClientRect();
    Object.assign(copy.style, { display: 'block', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, opacity: '1', transform: 'none' });
    overlayOpacity = 1;
  }

  function hideCopy(): void {
    copy.style.display = 'none';
    overlayOpacity = 0;
  }

  /** The swing and dissolve, driven by requestAnimationFrame (the overlay is DOM: it needs no WebGL frame). */
  const dissolve = (dir: PushDir): Promise<void> =>
    new Promise((done) => {
      const t0 = performance.now();
      copy.style.transformOrigin = dir === 'out' ? '0% 50%' : '100% 50%';
      const step = (now: number): void => {
        const k = (now - t0) / DOOR_PUSH_MS;
        const f = pushFrame(k, dir);
        copy.style.opacity = f.opacity.toFixed(3);
        copy.style.transform = `perspective(900px) rotateY(${f.swingDeg.toFixed(2)}deg) scale(${f.scale.toFixed(4)})`;
        overlayOpacity = f.opacity;
        if (k >= 1) return done();
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });

  return {
    async run(swap, dir) {
      if (busy) return false;
      busy = true;
      pushes++;
      try {
        const copied = await takeCopy();
        if (copied) showCopy();
        let ok = false;
        try {
          ok = await swap();
        } finally {
          // The new scene draws under the copy before the copy moves (the first frame of a fresh scene may still compile).
          if (copied) await frames(2);
          if (copied && ok && !reduced()) await dissolve(dir);
          hideCopy();
        }
        return ok;
      } finally {
        busy = false;
      }
    },
    get busy() {
      return busy;
    },
    probe: {
      on() {
        probing = [];
      },
      off() {
        const out = probing ?? [];
        probing = null;
        return out;
      },
      get pushes() {
        return pushes;
      },
    },
  };
}
