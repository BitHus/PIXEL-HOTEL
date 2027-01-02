// SMALL CRITTERS ON FILM (dev only; tools/bug-film.mjs): the real drawing code (mine/mineBugs3d.ts, outdoors/outdoorKit.ts) driven by the real rule
// (shared dungeon/mineBugs.ts bugTick, ten ticks a second), one kind at a time. Works in an old tree too, so a before and an after can lie side by side.
import * as THREE from 'three';
import { DUNGEON_BLOCK, getBug, type BugId, type DungeonRun } from '@pixel-hotel/shared';
import { bugTick } from '../../../../shared/src/dungeon/mineBugs.ts';
import { hex } from '../kit.ts';
import { MineBugs3d } from '../mine/mineBugs3d.ts';
import { Fireflies, Flyers } from '../outdoors/outdoorKit.ts';
import { renderer } from './shotKit.ts';

const U = DUNGEON_BLOCK;
const N = 9;

/** `secs` of one kind (an insect of the mine, or butterfly / dragonfly / firefly) as PNG data urls. `half` = world units from the middle to the edge. */
export function bugFilm(kind: string, secs: number, fps: number, size: number, half: number, from = 0): string[] {
  const scene = new THREE.Scene();
  const outdoors = ['butterfly', 'dragonfly', 'firefly'].includes(kind);
  const night = kind === 'firefly';
  scene.background = new THREE.Color(outdoors ? (night ? '#22304a' : '#6f9a52') : '#4a4652');
  const sun = new THREE.DirectionalLight('#ffffff', night ? 0.5 : 2.4);
  sun.position.set(6, 12, 7);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
  sun.shadow.mapSize.set(1024, 1024);
  sun.target.position.set(N / 2, 0, N / 2);
  scene.add(new THREE.HemisphereLight('#ffffff', '#8d9096', night ? 0.6 : 1.6), sun, sun.target);
  // Flags of half a cell: a ruler for the feet.
  const floor = new THREE.Group();
  const [a, b] = (outdoors ? (night ? ['#2c3f3a', '#293a37'] : ['#7aa55a', '#729c54']) : ['#77707f', '#6d6675']).map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 }));
  const flag = new THREE.PlaneGeometry(0.5, 0.5).rotateX(-Math.PI / 2);
  for (let x = 0; x < N * 2; x++) for (let z = 0; z < N * 2; z++) {
    const m = new THREE.Mesh(flag, (x + z) % 2 ? a : b);
    m.position.set(x / 2 + 0.25, 0, z / 2 + 0.25);
    m.receiveShadow = true;
    floor.add(m);
  }
  scene.add(floor);
  const cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 100);
  const mid = new THREE.Vector3(N / 2, outdoors ? 0.5 : 0.25, N / 2);
  cam.position.copy(mid).add(new THREE.Vector3(6, 8, 8).multiplyScalar(2));
  cam.lookAt(mid);
  const target = new THREE.WebGLRenderTarget(size, size, { samples: 4, colorSpace: THREE.SRGBColorSpace });
  const px = new Uint8Array(size * size * 4);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const shots: string[] = [];
  const shoot = (): void => {
    renderer.setRenderTarget(target);
    renderer.render(scene, cam);
    renderer.readRenderTargetPixels(target, 0, 0, size, size, px);
    renderer.setRenderTarget(null);
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) img.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
    ctx.putImageData(img, 0, 0);
    shots.push(canvas.toDataURL('image/png'));
  };
  const frames = Math.round(secs * fps);
  if (outdoors) {
    const home = [{ x: N / 2, z: N / 2 }];
    const f = night ? new Fireflies({ x0: N / 2 - 1.3, z0: N / 2 - 1.3, x1: N / 2 + 1.3, z1: N / 2 + 1.3 }, 7, 5) : new Flyers(home, [hex(kind === 'dragonfly' ? 'cyan' : 'orchid')], 1.3, kind === 'dragonfly' ? 0.5 : 0.8, kind as 'butterfly');
    scene.add(f.group);
    for (let i = 0; i < frames; i++) {
      f.update(from + i / fps);
      shoot();
    }
  } else {
    const id = kind as BugId;
    const move = getBug(id).move;
    const grid = { cols: N * 2, rows: N * 2, cell: U / 2, blocked: Array.from({ length: N * N * 4 }, () => false) };
    const bug = { id: 7, kind: id, x: (N / 2) * U, y: (N / 2) * U, act: 'rest', ms: 300, dx: 0.9, dy: 0.44, ...(move === 'fly' ? { home: { x: (N / 2) * U, y: (N / 2) * U }, ms: 200 } : {}) };
    const kinds: Record<number, string> = {};
    if (move === 'lead') {
      kinds[0] = 'iron';
      const way = [[5.4, 4.9], [4.9, 5.6], [3.7, 4.9], [4.4, 3.8], [5.4, 4.5], [4.6, 5.4]].map(([x, y]) => ({ x: x! * U, y: y! * U }));
      Object.assign(bug, { vein: 0, path: way, ms: 0 });
    }
    const run = { timeMs: 0, seed: 1, map: { cols: N, rows: N }, dig: { kinds, bugs: [bug] }, player: { x: 1.5 * U, y: 4.5 * U }, events: [] } as unknown as DungeonRun;
    const lit = new Set(Array.from({ length: N * N }, (_, i) => i));
    const view = new MineBugs3d(scene);
    let ticks = 0;
    // A visit has been going on for a while: the clock is not at zero.
    const eye = mid.clone();
    for (let i = 0; i < frames; i++) {
      const t = i / fps;
      while (ticks * 100 <= t * 1000) {
        run.timeMs = ticks * 100;
        // The shy ones are startled from alternating sides; the glow beetle stops halfway because you fell behind.
        const side = Math.floor(t / 1.9) % 2 ? 1 : -1;
        const b = run.dig!.bugs![0]!;
        if (move === 'shy') Object.assign(run.player, { x: b.x + side * 50, y: b.y + side * 18 });
        if (move === 'lead') Object.assign(run.player, t % 2.6 > 1.9 ? { x: -900, y: 0 } : { x: 3.5 * U, y: 4.5 * U });
        bugTick(run, grid, move === 'shy' ? 8 : 1);
        ticks++;
      }
      view.update(1 / fps, 180 + from + t, run, lit, { x: 3, z: 4.5 });
      // The camera goes along softly; the flags show how far it really went.
      const at = run.dig!.bugs![0]!;
      const k = move === 'fly' ? 0 : 1 - Math.exp(-3.5 / fps);
      const go = new THREE.Vector3((at.x / U - eye.x) * k, 0, (at.y / U - eye.z) * k);
      eye.add(go);
      cam.position.add(go);
      shoot();
    }
  }
  target.dispose();
  return shots;
}
