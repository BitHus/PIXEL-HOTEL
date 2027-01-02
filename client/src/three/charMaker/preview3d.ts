// 3D character maker: the big live preview. The chunky avatar (people/ rig, the same Character as in the game) stands on a
// round plank stage in warm candle light; drag or swipe sideways (or the turn buttons) to turn it, it turns slowly by itself when
// left alone. Its own small WebGL renderer, made and disposed with the screen. No game rules here.
import * as THREE from 'three';
import { DOLL_LIGHT } from '../core/dollLight.ts';
import { frameDue } from '../core/framePace.ts';
import { QUALITY } from '../core/quality3d.ts';
import { activeQuality } from '../core/qualityStage3d.ts';
import type { AvatarLook } from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { hex } from '../kit.ts';
import { lookOf } from '../people/look3d.ts';
import { makerRoom } from './makerRoom3d.ts';

/** Slow auto-turn (radians per second) and how long a manual turn pauses it (ms). */
const AUTO_TURN = 0.35;
const PAUSE_MS = 3500;
/** One turn-button press (a quarter view), eased. */
const STEP = Math.PI / 4;
/** A swipe lets go with speed: the figure turns on as if it kept that speed for this long (ms), at most a turn and a bit. */
const FLING_MS = 260;
const FLING_MAX = Math.PI * 2.2;
/** The close view (`fit`, world units): room over the bare head at least, the tallest hat, the widest wings, the floor under the feet,
 *  and how much bigger a wing looks when it swings to the camera. */
const FIT_TOP_MIN = 1.5;
const FIT_TOP_MAX = 2.1;
const FIT_REACH_MAX = 1.5;
/** The close view faces you and only sways this far (radians): never by itself round to the back, where wings hide the doll. */
const FIT_SWAY = 0.45;
const FIT_SWAY_SPEED = 0.6;
const FIT_FLOOR = 0.14;
const FIT_NEAR = 1.12;

export interface LookPreview {
  readonly el: HTMLElement;
  setLook(look: AvatarLook): void;
  /** -1 / 1: a step left or right. */
  turn(d: number): void;
  /** A small happy gesture (Surprise me, a finished pick). */
  cheer(): void;
  dispose(): void;
}

/** `zoom`: how much of the figure fills the view (1 = full body with a little floor). The big one ('cm3d-big') gets a tavern room round
 *  the stage on a wide screen; its canvas then also runs on behind the panel (charMaker3d.css), with the doll centred beside it.
 *  `fit` (the Wardrobe): as close as the clothes allow instead of `zoom`; a tall hat or wide wings make the camera step back. */
export function createLookPreview(cls: string, look: AvatarLook, zoom = 1, fit = false): LookPreview {
  const host = document.createElement('div');
  host.className = `cm3d-preview ${cls}`.trim();
  // The game's own quality (core/quality3d.ts); High, and the maker before the game stands, as it always was.
  const q = activeQuality()?.settings ?? QUALITY.high;
  const renderer = new THREE.WebGLRenderer({ antialias: q.antialias, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, q.maxPixelRatio));
  renderer.shadowMap.enabled = q.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const canvas = renderer.domElement;
  canvas.className = 'cm3d-canvas';
  canvas.style.touchAction = 'none';
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(DOLL_LIGHT.sky, DOLL_LIGHT.ground, 1.5));
  const key = new THREE.DirectionalLight(DOLL_LIGHT.key, 2.6);
  key.position.set(-2.2, 4, 3);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(Math.min(1024, q.shadowMapSize));
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 3, bottom: -1, near: 0.5, far: 12 });
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.02;
  const rim = new THREE.PointLight('#ffe0c4', 4, 6, 1.4);
  rim.position.set(1.6, 1.8, -1.4);
  const fill = new THREE.PointLight(hex('sky'), 1.5, 6, 1.6);
  fill.position.set(2, 1, 2.2);
  scene.add(key, rim, fill);

  // The stage: a round plank floor with a darker rim (chunky, like the game's models).
  const stage = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.12, 40), new THREE.MeshStandardMaterial({ color: hex('oak'), roughness: 0.9 }));
  top.position.y = -0.06;
  top.receiveShadow = true;
  const rimRing = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.06, 0.16, 40), new THREE.MeshStandardMaterial({ color: hex('walnut'), roughness: 0.95 }));
  rimRing.position.y = -0.1;
  stage.add(rimRing, top);
  for (let i = -3; i <= 3; i++) {
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.005, Math.sqrt(Math.max(0, 0.9 * 0.9 - (i * 0.25) ** 2)) * 2), new THREE.MeshBasicMaterial({ color: hex('rust') }));
    seam.position.set(i * 0.25, 0.002, 0);
    stage.add(seam);
  }
  scene.add(stage);

  const turntable = new THREE.Group();
  scene.add(turntable);
  const c = new Character(lookOf(look), { x: 0, y: 0 }, 0, 7);
  turntable.add(c.root);
  c.root.traverse((o) => (o.castShadow = true));

  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
  const aim = new THREE.Vector3(0, 0.6, 0);
  let room: ReturnType<typeof makerRoom> | null = null;
  // `fit`: what the figure needs (top, and the half width while it turns) and the view the camera eases to.
  const need = { top: 0, reach: 0 };
  let viewH = 0;
  const measure = (): void => {
    const box = new THREE.Box3();
    const part = new THREE.Box3();
    turntable.rotation.y = 0;
    turntable.updateMatrixWorld(true);
    c.root.traverseVisible((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const g = o.geometry as THREE.BufferGeometry;
      if (!g.boundingBox) g.computeBoundingBox();
      box.union(part.copy(g.boundingBox!).applyMatrix4(o.matrixWorld));
    });
    need.top = Math.min(FIT_TOP_MAX, Math.max(FIT_TOP_MIN, box.max.y + 0.12));
    need.reach = Math.min(FIT_REACH_MAX, Math.max(-box.min.x, box.max.x));
  };
  const place = (ease = 1): void => {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) renderer.setSize(w, h, false);
    // The part of the canvas beside the panel (on a phone and in the small panels: all of it).
    const free = Math.min(w, Math.max(1, host.parentElement?.clientWidth ?? w));
    const wide = cls === 'cm3d-big' && w > free;
    if (wide) room ??= makerRoom(scene);
    room?.setVisible(wide);
    camera.aspect = w / h;
    if (wide) camera.setViewOffset(w, h, (w - free) / 2, 0, w, h);
    else camera.clearViewOffset();
    // Fit the figure (about 1.9 units tall with a hat) in height, and the stage in width on narrow views.
    let fitH = 2.7 / zoom;
    const fitW = fit ? 0 : 2.3 / zoom;
    if (fit) {
      const goalH = Math.max(need.top + FIT_FLOOR, (need.reach * 2 * FIT_NEAR * h) / w);
      viewH = viewH === 0 ? goalH : viewH + (goalH - viewH) * ease;
      fitH = viewH;
      aim.y = viewH / 2 - FIT_FLOOR;
    }
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const distH = fitH / 2 / Math.tan(vfov / 2);
    const distW = fitW / 2 / Math.tan(vfov / 2) / (free / h);
    const dist = Math.max(distH, distW);
    camera.position.set(0, aim.y + dist * 0.28, dist);
    camera.lookAt(aim);
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(() => place());
  ro.observe(host);

  // Turning: drag sideways, the buttons, or slowly by itself.
  let yaw = fit ? -0.25 : -0.5;
  let goal = yaw;
  let pausedUntil = performance.now() + 1500;
  let drag: { id: number; x: number; yaw: number; atX: number; at: number; speed: number } | null = null;
  const perPx = (): number => (Math.PI * 2) / Math.max(120, Math.min(host.clientWidth, 260));
  canvas.addEventListener('pointerdown', (e) => {
    drag = { id: e.pointerId, x: e.clientX, yaw: goal, atX: e.clientX, at: e.timeStamp, speed: 0 };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    goal = drag.yaw + (e.clientX - drag.x) * perPx();
    const dt = e.timeStamp - drag.at;
    if (dt > 0) drag = { ...drag, atX: e.clientX, at: e.timeStamp, speed: drag.speed * 0.4 + ((e.clientX - drag.atX) / dt) * 0.6 };
    pausedUntil = performance.now() + PAUSE_MS;
  });
  const up = (e: PointerEvent): void => {
    if (drag?.id !== e.pointerId) return;
    // A finger that stood still before it let go does not fling.
    const fling = e.type === 'pointerup' && e.timeStamp - drag.at < 80 ? drag.speed * FLING_MS * perPx() : 0;
    goal += Math.max(-FLING_MAX, Math.min(FLING_MAX, fling));
    pausedUntil = performance.now() + PAUSE_MS;
    drag = null;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);

  const capped = matchMedia('(pointer: coarse)').matches; // FRAME CAP (core/framePace.ts), like the game
  let last = performance.now();
  let t = 0;
  renderer.setAnimationLoop((now: number) => {
    if (capped && !frameDue(now, last)) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    if (!drag && now > pausedUntil) {
      if (fit) {
        // Back to the front the short way (also after a swipe), then a slow sway.
        const front = Math.sin(t * FIT_SWAY_SPEED) * FIT_SWAY;
        const off = THREE.MathUtils.euclideanModulo(front - goal + Math.PI, Math.PI * 2) - Math.PI;
        goal += Math.max(-1.6 * dt, Math.min(1.6 * dt, off));
      } else goal += AUTO_TURN * dt;
    }
    yaw += (goal - yaw) * Math.min(1, dt * (drag ? 18 : 7));
    turntable.rotation.y = yaw;
    c.update(dt, t);
    if (fit) place(Math.min(1, dt * 6));
    renderer.render(scene, camera);
  });
  if (fit) measure();
  place();
  window.setTimeout(() => c.gesture('wave', 1400), 400);

  return {
    el: host,
    setLook(next) {
      c.setLook(lookOf(next));
      if (fit) measure();
      c.root.traverse((o) => (o.castShadow = true));
    },
    turn(d) {
      goal = Math.round(goal / STEP) * STEP + d * STEP;
      pausedUntil = performance.now() + PAUSE_MS;
    },
    cheer() {
      c.gesture('cheer', 900);
      c.setMood('happy');
      window.setTimeout(() => c.setMood('neutral'), 1200);
    },
    dispose() {
      ro.disconnect();
      room?.dispose();
      c.dispose();
      renderer.setAnimationLoop(null);
      renderer.dispose();
      renderer.forceContextLoss();
      host.remove();
    },
  };
}
