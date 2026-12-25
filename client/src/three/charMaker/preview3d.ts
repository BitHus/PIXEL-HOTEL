// 3D character maker: the big live preview. The chunky avatar (people/ rig, the same Character as in the game) stands on a
// round plank stage in warm candle light; drag sideways (or the turn buttons) to turn it, it turns slowly by itself when
// left alone. Its own small WebGL renderer, made and disposed with the screen. No game rules here.
import * as THREE from 'three';
import { DOLL_LIGHT } from '../core/dollLight.ts';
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
 *  the stage on a wide screen; its canvas then also runs on behind the panel (charMaker3d.css), with the doll centred beside it. */
export function createLookPreview(cls: string, look: AvatarLook, zoom = 1): LookPreview {
  const host = document.createElement('div');
  host.className = `cm3d-preview ${cls}`.trim();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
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
  key.shadow.mapSize.set(1024, 1024);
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
  const place = (): void => {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false);
    // The part of the canvas beside the panel (on a phone and in the small panels: all of it).
    const free = Math.min(w, Math.max(1, host.parentElement?.clientWidth ?? w));
    const wide = cls === 'cm3d-big' && w > free;
    if (wide) room ??= makerRoom(scene);
    room?.setVisible(wide);
    camera.aspect = w / h;
    if (wide) camera.setViewOffset(w, h, (w - free) / 2, 0, w, h);
    else camera.clearViewOffset();
    // Fit the figure (about 1.9 units tall with a hat) in height, and the stage in width on narrow views.
    const fitH = 2.7 / zoom;
    const fitW = 2.3 / zoom;
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const distH = fitH / 2 / Math.tan(vfov / 2);
    const distW = fitW / 2 / Math.tan(vfov / 2) / (free / h);
    const dist = Math.max(distH, distW);
    camera.position.set(0, aim.y + dist * 0.28, dist);
    camera.lookAt(aim);
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(place);
  ro.observe(host);

  // Turning: drag sideways, the buttons, or slowly by itself.
  let yaw = -0.5;
  let goal = yaw;
  let pausedUntil = performance.now() + 1500;
  let drag: { id: number; x: number; yaw: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    drag = { id: e.pointerId, x: e.clientX, yaw: goal };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    goal = drag.yaw + ((e.clientX - drag.x) / Math.max(120, host.clientWidth)) * Math.PI * 2;
    pausedUntil = performance.now() + PAUSE_MS;
  });
  const up = (e: PointerEvent): void => {
    if (drag?.id === e.pointerId) drag = null;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);

  let last = performance.now();
  let t = 0;
  renderer.setAnimationLoop((now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    if (!drag && now > pausedUntil) goal += AUTO_TURN * dt;
    yaw += (goal - yaw) * Math.min(1, dt * 10);
    turntable.rotation.y = yaw;
    c.update(dt, t);
    renderer.render(scene, camera);
  });
  place();
  window.setTimeout(() => c.gesture('wave', 1400), 400);

  return {
    el: host,
    setLook(next) {
      c.setLook(lookOf(next));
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
