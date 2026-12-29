// THE FISH UP CLOSE (Fish Book, 29 Dec 2026): one species large in its own small view, to be turned with a finger, the two buttons or the arrow
// keys, and it stays as you leave it. It swims in place; a tap makes it dart. 'shadow' = not caught yet: the same real shape without its
// colours. 'gold' = the prize of a full page. The view keeps its own copies of the shared model (fx/fishModels3d.ts), so freeing a fish here
// never touches the one on the wall. One renderer for as long as the game runs; it draws only while the view is on screen.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { audio3d } from '../audio/audio3d.ts';
import { DOLL_LIGHT } from '../core/dollLight.ts';
import { frameDue } from '../core/framePace.ts';
import { FISH_LONG, fishModel, loadFish } from '../fx/fishModels3d.ts';
import type { FishLook, FishViewer } from '../../ui/bookFish.ts';

/** Most tilt to back or belly (radians), one button press, and how it first shows itself. */
const PITCH_MAX = 1.1;
const STEP = Math.PI / 4;
const START_YAW = -0.35;
const ENTER_YAW = -2.4;
/** Kept after a swipe lets go (ms of the speed it had). */
const FLING_MS = 160;
const TAP_PX = 8;
const DART_S = 0.9;

export function createFishViewer(): FishViewer {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const canvas = renderer.domElement;
  canvas.className = 'fish-canvas';
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(DOLL_LIGHT.sky, DOLL_LIGHT.ground, 1.9));
  const key = new THREE.DirectionalLight(DOLL_LIGHT.key, 2.2);
  key.position.set(-1.5, 3, 3);
  scene.add(key);
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 20);
  const turn = new THREE.Group();
  scene.add(turn);

  /** What gold mirrors: a plain lit room, made the first time a fish is seen in gold. */
  let room: THREE.Texture | null = null;
  const mirror = (): THREE.Texture => {
    if (!room) {
      const pm = new THREE.PMREMGenerator(renderer);
      room = pm.fromScene(new RoomEnvironment(), 0.03).texture;
      pm.dispose();
    }
    return room;
  };

  const swim = { value: 0 };
  const bend = { value: 0 };
  let mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial | THREE.MeshBasicMaterial> | null = null;
  let tall = 1;
  let wanted = '';

  const drop = (): void => {
    if (!mesh) return;
    turn.remove(mesh);
    mesh.geometry.dispose();
    (mesh.material as THREE.MeshStandardMaterial).map?.dispose();
    mesh.material.dispose();
    mesh = null;
  };
  const put = (id: string, look: FishLook): void => {
    const own = fishModel(id);
    if (!own) return;
    drop();
    const geo = own.geo.clone();
    geo.center();
    tall = geo.boundingBox!.max.y - geo.boundingBox!.min.y;
    let mat: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
    if (look === 'shadow') mat = new THREE.MeshBasicMaterial({ color: '#0d1a2e', toneMapped: false });
    else {
      mat = (own.mat as THREE.MeshStandardMaterial).clone();
      const map = (mat as THREE.MeshStandardMaterial).map?.clone();
      if (map) (mat as THREE.MeshStandardMaterial).map = map;
      if (look === 'gold') {
        Object.assign(mat, { roughness: 0.3, metalness: 1, envMap: mirror(), envMapIntensity: 1.1 });
        geo.computeVertexNormals(); // metal shows its real shape (the shared normals are evened out for paint)
      }
    }
    mat.onBeforeCompile = (s) => {
      s.uniforms.uSwim = swim;
      s.uniforms.uBend = bend;
      // Head to -x: the bend grows from the gills to the tail.
      s.vertexShader = `uniform float uSwim;\nuniform float uBend;\n${s.vertexShader}`.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        { float k = clamp(position.x / ${FISH_LONG.toFixed(2)} + 0.62, 0.0, 1.2); transformed.z += sin(position.x * 3.2 - uSwim) * uBend * k * k; }`,
      );
      if (look === 'gold') {
        // Its own drawing stays: dark scales become deep gold, light ones bright gold.
        s.fragmentShader = s.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          { float l = smoothstep(0.02, 0.7, dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)));
            diffuseColor.rgb = mix(vec3(0.34, 0.09, 0.008), vec3(1.0, 0.50, 0.06), l); }`,
        );
      }
    };
    mat.customProgramCacheKey = () => `fishbook-${look}`;
    mesh = new THREE.Mesh(geo, mat);
    turn.add(mesh);
    fit();
  };

  let w = 0;
  let h = 0;
  const fit = (): void => {
    const box = canvas.parentElement;
    if (!box || !box.clientWidth || !box.clientHeight) return;
    if (box.clientWidth !== w || box.clientHeight !== h) {
      w = box.clientWidth;
      h = box.clientHeight;
      renderer.setSize(w, h, false);
    }
    camera.aspect = w / h;
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const deep = FISH_LONG / 2; // its nose comes this much nearer when it turns to you
    camera.position.set(0, 0, Math.max((FISH_LONG * 0.58) / (half * camera.aspect), (tall * 0.62) / half) + deep * 0.35);
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(fit);

  let yaw = START_YAW;
  let pitch = 0;
  let goalYaw = START_YAW;
  let goalPitch = 0;
  let dart = 0;
  let drag: { id: number; x: number; y: number; yaw: number; pitch: number; far: boolean; atX: number; at: number; speed: number } | null = null;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const perPx = (): number => Math.PI / Math.max(140, w * 0.6);
  const tilt = (v: number): number => Math.max(-PITCH_MAX, Math.min(PITCH_MAX, v));
  const poke = (): void => {
    if (dart > 0 || !mesh) return;
    dart = DART_S;
    audio3d.sfx('splash');
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (drag) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: goalYaw, pitch: goalPitch, far: false, atX: e.clientX, at: e.timeStamp, speed: 0 };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.far && Math.hypot(dx, dy) < TAP_PX) return;
    drag.far = true;
    goalYaw = drag.yaw + dx * perPx();
    goalPitch = tilt(drag.pitch + dy * perPx());
    const dt = e.timeStamp - drag.at;
    if (dt > 0) {
      drag.speed = drag.speed * 0.4 + ((e.clientX - drag.atX) / dt) * 0.6;
      drag.atX = e.clientX;
      drag.at = e.timeStamp;
    }
  });
  const up = (e: PointerEvent): void => {
    if (drag?.id !== e.pointerId) return;
    if (e.type === 'pointerup') {
      if (!drag.far) poke();
      else if (e.timeStamp - drag.at < 80) goalYaw += Math.max(-Math.PI, Math.min(Math.PI, drag.speed * FLING_MS * perPx()));
    }
    drag = null;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('keydown', (e) => {
    const step = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key];
    if (step) {
      goalYaw += step[0] * STEP;
      goalPitch = tilt(goalPitch + step[1] * (STEP / 2));
    } else if (e.key === ' ' || e.key === 'Enter') poke();
    else return;
    e.preventDefault();
    e.stopPropagation(); // the arrows walk the doll otherwise
  });

  const capped = matchMedia('(pointer: coarse)').matches;
  let last = 0;
  const frame = (now: number): void => {
    if (!canvas.isConnected || canvas.offsetParent === null) return stop(); // the Book was closed
    if (capped && !frameDue(now, last)) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    dart = Math.max(0, dart - dt);
    const go = dart / DART_S;
    swim.value += dt * (3.2 + go * 22);
    bend.value = calm ? 0 : 0.05 + go * 0.07;
    yaw += (goalYaw - yaw) * Math.min(1, dt * (drag ? 20 : 6));
    pitch += (goalPitch - pitch) * Math.min(1, dt * (drag ? 20 : 6));
    turn.rotation.set(pitch, yaw, 0);
    if (mesh) {
      mesh.position.x = calm ? 0 : -Math.sin(go * Math.PI) * 0.16;
      mesh.position.y = calm ? 0 : Math.sin(now / 900) * 0.018 + Math.sin(go * Math.PI) * 0.05;
    }
    renderer.render(scene, camera);
  };
  const stop = (): void => {
    renderer.setAnimationLoop(null);
    ro.disconnect();
    wanted = '';
    drop();
  };

  return {
    async show(host, id, look, enter) {
      wanted = `${id}|${look}`;
      const mine = wanted;
      if (canvas.parentElement !== host) host.append(canvas);
      canvas.setAttribute('aria-label', look === 'shadow' ? 'The shape of a fish not caught yet' : 'The fish; drag or use the arrow keys to turn it');
      if (enter) {
        drop();
        renderer.clear();
        goalYaw = START_YAW;
        goalPitch = pitch = 0;
        yaw = calm ? START_YAW : ENTER_YAW;
      }
      await loadFish(id);
      if (wanted !== mine) return false;
      put(id, look);
      ro.disconnect();
      ro.observe(host);
      last = performance.now();
      renderer.setAnimationLoop(frame);
      return mesh !== null;
    },
    turn(d) {
      goalYaw = Math.round((goalYaw - START_YAW) / STEP) * STEP + START_YAW + d * STEP;
    },
    stop,
  };
}
