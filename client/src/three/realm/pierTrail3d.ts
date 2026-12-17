import * as THREE from 'three';
import type { RealmCell, RealmGrid } from '@pixel-hotel/shared';
import { beaconPier } from './beaconPier.ts';

type Route = { lantern: RealmCell; path: RealmCell[] };
const same = (a: RealmCell, b: RealmCell) => a.x === b.x && a.y === b.y && a.z === b.z;
const distance = (a: RealmCell, b: RealmCell) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Count actual grounded cells. A jump to the end or an approach from the sea can't finish the pier. */
export function pierProgress(path: readonly RealmCell[], next: number, at: RealmCell): number {
  if (next && same(path[next - 1]!, at)) return next;
  if (next < path.length && same(path[next]!, at)) return next + 1;
  return same(path[0]!, at) ? 1 : 0;
}

/** One quiet arrow per remaining stand spot, bright at the next footstep. No HUD or camera changes. */
export function createPierTrail(scene: THREE.Scene) {
  const shape = new THREE.Shape();
  shape.moveTo(-0.2, 0.13);
  shape.lineTo(0, -0.16);
  shape.lineTo(0.2, 0.13);
  shape.lineTo(0.18, 0.2);
  shape.lineTo(0, 0.06);
  shape.lineTo(-0.18, 0.2);
  shape.closePath();
  const geometry = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({ toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1 });
  let dots: THREE.InstancedMesh | null = null;
  let routes: Route[] = [];
  let active: Route | null = null;
  let next = 0;
  let last: RealmCell | null = null;

  function draw() {
    if (dots) dots.visible = false;
    if (!active || next === active.path.length) return;
    const path = active.path;
    if (!dots || dots.instanceMatrix.count < path.length) {
      if (dots) { scene.remove(dots); dots.dispose(); }
      dots = new THREE.InstancedMesh(geometry, material, path.length);
      dots.name = 'pierTrail';
      scene.add(dots);
    }
    dots.visible = true;
    dots.count = path.length - next;
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    for (let i = next; i < path.length; i++) {
      const c = path[i]!, to = path[i + 1] ?? active.lantern;
      const scale = i === next ? 1.15 : 0.67;
      matrix.makeRotationY(Math.atan2(to.x - c.x, to.z - c.z));
      matrix.scale(new THREE.Vector3(scale, 1, scale));
      matrix.setPosition(c.x + 0.5, c.y + 0.035, c.z + 0.5);
      dots.setMatrixAt(i - next, matrix);
      dots.setColorAt(i - next, color.setHex(i === next ? 0xffc143 : 0xfff1bf));
    }
    dots.instanceMatrix.needsUpdate = true;
    if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
    dots.computeBoundingSphere();
  }

  function hide() {
    last = active = null;
    next = 0;
    if (dots) dots.visible = false;
  }

  function sync(grid: RealmGrid, toys: readonly (RealmCell & { beacon?: boolean })[], flows?: (x: number, y: number, z: number) => boolean) {
    routes = [];
    for (const toy of toys) {
      if (!toy.beacon) continue;
      const lantern = { x: toy.x, y: toy.y, z: toy.z };
      const path = beaconPier(grid, lantern, flows);
      if (path) routes.push({ lantern, path });
    }
    if (active) {
      const old = active;
      const kept = routes.find(r => same(r.lantern, old.lantern) && r.path.length === old.path.length && r.path.every((p, i) => same(p, old.path[i]!)));
      if (kept) active = kept;
      else hide();
    }
    last = null;
  }

  function step(at: RealmCell, blocked: boolean): RealmCell | null {
    if (!routes.length) return null;
    if (blocked) { hide(); return null; }
    if (last && same(at, last)) return null;
    last = { ...at };
    const previous = active;
    const before = next;
    if (active) next = pierProgress(active.path, next, at);
    if (!next) {
      active = null;
      let nearest = 2.5;
      for (const route of routes) {
        const d = distance(at, route.path[0]!);
        if (d < nearest) { nearest = d; active = route; }
      }
      if (active) next = pierProgress(active.path, 0, at);
    }
    if (active === previous && next === before) return null;
    draw();
    return active && next === active.path.length ? active.lantern : null;
  }

  return {
    sync, step, clear() { hide(); routes = []; },
    inspect: () => active ? { path: active.path, next, done: next === active.path.length } : null,
  };
}
