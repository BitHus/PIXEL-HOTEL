// THE PARK'S WOOD, the things you use: the trees you chop, the ore rocks and the wild patches, as instanced meshes (one draw call a
// kind), with their moving looks: a shake per hit, the fall away from the axe, a stump, a young tree as it grows back, rubble, an empty
// bush, and a burst of chips or leaves. Shows what the GameAPI said (WoodsNodeView); no rules here.
import * as THREE from 'three';
import { WOODS, WOODS_NODES, woodsRegrowMs, type Point, type WoodsNode, type WoodsNodeView } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { type WoodKind, woodGeometry, woodHash } from '../outdoors/woodlandKit.ts';
import { leafMask, NODE_CUT_R, SNOW_NODES, SNOW_TREES, woodsMaterial, type WoodsView } from './woodsScene.ts';
import { seasonGreens, snowUps } from './woodsSeason.ts';
import { inCutHole } from './woodsLand.ts';
import { chopTreeGeometry, herbGeometry, mushroomGeometry, oreRockGeometry, rubbleGeometry, stumpGeometry } from './woodsModels.ts';

const SHAKE_MS = 320;
const FALL_MS = 950;
const GROW_MS = 700;
/** A stump shows a young tree for the last part of its rest. */
const YOUNG_PART = 0.4;
const CHIPS = 28;
const TREE_KINDS = ['round', 'tall', 'birch', 'spruce'] as const satisfies readonly WoodKind[];
/** How high and wide a thing is to a finger (cells): [half width, height]. */
const REACH: Record<WoodsNode['kind'], readonly [number, number]> = { tree: [0.62, 2.7], rock: [0.62, 0.95], patch: [0.5, 0.8] };

type Look = 'whole' | 'young' | 'gone';
interface Item {
  node: WoodsNode;
  whole: { mesh: THREE.InstancedMesh; i: number };
  gone: { mesh: THREE.InstancedMesh; i: number };
  yaw: number;
  size: number;
  look: Look;
  /** performance.now() when it is whole again. */
  backAt: number;
  shake: number;
  fall: number;
  fallDir: number;
  grow: number;
}

export interface WoodsNodes3d {
  set(list: readonly WoodsNodeView[]): void;
  /** The thing under the ray (its index in WOODS_NODES), or null; things opened by the see-through hole let the tap through. */
  pick(ray: THREE.Raycaster, me: Point): number | null;
  ready(i: number): boolean;
  hit(i: number, done: boolean, from: Point): void;
  update(dtMs: number): void;
  dispose(): void;
}

export function createWoodsNodes(view: WoodsView): WoodsNodes3d {
  const group = new THREE.Group();
  group.name = 'woods-nodes';
  view.group.add(group);
  const snow = view.dress.snow;
  const leaves = woodsMaterial(view.uniforms, { sway: 0.03, hole: NODE_CUT_R, leafy: true, ...(snow ? { snow: SNOW_TREES } : {}) });
  const solid = woodsMaterial(view.uniforms, { sway: 0, hole: NODE_CUT_R, ...(snow ? { snow: SNOW_NODES } : {}) });
  const geos: THREE.BufferGeometry[] = [];
  /** A tree or bush in the town's season (spruces stay green). */
  const wood = (kind: WoodKind): THREE.BufferGeometry => {
    const g = kind === 'round' || kind === 'tall' ? chopTreeGeometry(kind) : woodGeometry(kind, 1);
    g.setAttribute('aLeaf', new THREE.Float32BufferAttribute(leafMask(g.getAttribute('color').array), 1));
    if (kind === 'spruce') return g;
    const col = Array.from(g.getAttribute('color').array);
    seasonGreens(col, 0, view.dress);
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };
  const pool = new Map<string, { nodes: number[]; geo: () => THREE.BufferGeometry; m: THREE.Material }>();
  const want = (key: string, i: number, geo: () => THREE.BufferGeometry, m: THREE.Material): string => {
    const p = pool.get(key) ?? { nodes: [], geo, m };
    p.nodes.push(i);
    pool.set(key, p);
    return key;
  };
  const keys = WOODS_NODES.map((n, i): [string, string] => {
    if (n.kind === 'tree') {
      const north = n.y < WOODS.river.mid * 32;
      const h = woodHash(i, 5, 2);
      const kind = north ? (h < 0.45 ? 'spruce' : h < 0.75 ? 'tall' : 'birch') : h < 0.45 ? 'round' : h < 0.75 ? 'birch' : 'tall';
      return [want(`tree-${kind}`, i, () => wood(kind as (typeof TREE_KINDS)[number]), leaves), want('stump', i, stumpGeometry, solid)];
    }
    if (n.kind === 'rock') return [want('rock', i, oreRockGeometry, solid), want('rubble', i, rubbleGeometry, solid)];
    if (n.forage === 'berry') return [want('berry', i, () => wood('berry'), leaves), want('bush', i, () => wood('bush'), leaves)];
    if (n.forage === 'mushroom') return [want('mushroom', i, () => mushroomGeometry(), solid), want('mushroom-0', i, () => mushroomGeometry(true), solid)];
    return [want('herb', i, () => herbGeometry(), leaves), want('herb-0', i, () => herbGeometry(true), leaves)];
  });
  const meshes = new Map<string, THREE.InstancedMesh>();
  for (const [key, p] of pool) {
    const g = p.geo();
    if (p.m === leaves && !g.getAttribute('aLeaf')) g.setAttribute('aLeaf', new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count), 1));
    if (snow) g.setAttribute('aUp', new THREE.Float32BufferAttribute(snowUps(g.getAttribute('normal').array, g.getAttribute('color').array, key === 'tree-spruce'), 1));
    geos.push(g);
    const mesh = new THREE.InstancedMesh(g, p.m, p.nodes.length);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = `woods-${key}`;
    // The instances lie all over the wood: the bounding sphere of the first look would be wrong after a change.
    mesh.frustumCulled = false;
    meshes.set(key, mesh);
    group.add(mesh);
  }
  const at = (key: string, i: number): { mesh: THREE.InstancedMesh; i: number } => ({ mesh: meshes.get(key)!, i: pool.get(key)!.nodes.indexOf(i) });
  const items: Item[] = WOODS_NODES.map((node, i) => ({
    node, whole: at(keys[i]![0], i), gone: at(keys[i]![1], i), yaw: woodHash(i, 1, 1) * 6.28,
    size: node.kind === 'tree' ? 0.95 + woodHash(i, 2, 1) * 0.2 : node.kind === 'rock' ? 1 + woodHash(i, 2, 1) * 0.2 : node.forage === 'berry' ? 0.95 : 1.15,
    look: 'whole', backAt: 0, shake: 0, fall: 0, fallDir: 0, grow: 0,
  }));

  const mx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const turn = new THREE.Quaternion();
  const axis = new THREE.Vector3();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const put = (slot: Item['whole'], it: Item, size: number, tilt = 0, dir = 0): void => {
    turn.setFromAxisAngle(UP, it.yaw);
    axis.set(Math.cos(dir), 0, -Math.sin(dir));
    q.setFromAxisAngle(axis, tilt).multiply(turn);
    slot.mesh.setMatrixAt(slot.i, mx.compose(v.set(it.node.x / 32, 0, it.node.y / 32), q, sc.setScalar(Math.max(0.0001, size))));
    slot.mesh.instanceMatrix.needsUpdate = true;
  };
  const draw = (it: Item): void => {
    const s = it.size;
    if (it.fall > 0) {
      const k = 1 - it.fall / FALL_MS;
      const down = Math.min(1, (k / 0.62) ** 2.4);
      const settle = k > 0.62 ? Math.sin(((k - 0.62) / 0.38) * Math.PI * 2) * 0.03 * (1 - k) * 4 : 0;
      put(it.whole, it, s * (k > 0.8 ? 1 - ((k - 0.8) / 0.2) ** 2 : 1), down * 1.46 + settle, it.fallDir);
      put(it.gone, it, 1);
      return;
    }
    const wobble = it.shake > 0 ? Math.sin((it.shake / SHAKE_MS) * Math.PI * 5) * 0.07 * (it.shake / SHAKE_MS) : 0;
    if (it.look === 'whole') {
      const g = it.grow > 0 ? 1 - it.grow / GROW_MS : 1;
      put(it.whole, it, s * (g < 1 ? 0.35 + 0.65 * (1 - (1 - g) ** 3) : 1) * (it.node.kind === 'rock' ? 1 + wobble * 0.5 : 1), it.node.kind === 'rock' ? 0 : wobble, it.fallDir);
      put(it.gone, it, 0);
    } else {
      put(it.whole, it, it.look === 'young' ? s * 0.34 : 0);
      put(it.gone, it, it.node.kind === 'patch' ? s : it.look === 'young' ? 0.8 : 1);
    }
  };

  // Chips, leaves and stone bits: one small instanced burst.
  const chipGeo = new THREE.TetrahedronGeometry(0.075, 0);
  const chipMat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  const chips = new THREE.InstancedMesh(chipGeo, chipMat, CHIPS);
  chips.frustumCulled = false;
  chips.name = 'woods-chips';
  const bits = Array.from({ length: CHIPS }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), spin: 0 }));
  mx.makeScale(0, 0, 0);
  for (let i = 0; i < CHIPS; i++) {
    chips.setMatrixAt(i, mx);
    chips.setColorAt(i, new THREE.Color(hex('tan')));
  }
  chips.visible = false;
  group.add(chips);
  let next = 0;
  const burst = (it: Item, n: number, cols: readonly string[], y: number, up: number): void => {
    for (let k = 0; k < n; k++) {
      const b = bits[next]!;
      const a = Math.random() * 6.28;
      b.life = 520 + Math.random() * 260;
      b.p.set(it.node.x / 32 + Math.cos(a) * 0.25, y + Math.random() * 0.3, it.node.y / 32 + Math.sin(a) * 0.25);
      b.v.set(Math.cos(a) * (0.8 + Math.random()), up + Math.random() * 1.4, Math.sin(a) * (0.8 + Math.random()));
      b.spin = a;
      chips.setColorAt(next, new THREE.Color(cols[k % cols.length]!));
      next = (next + 1) % CHIPS;
    }
    if (chips.instanceColor) chips.instanceColor.needsUpdate = true;
    chips.visible = true;
  };
  // Under snow a hit shakes some of it off.
  const colsOf = (n: WoodsNode): string[] =>
    n.kind === 'tree' ? [...(snow ? [hex('white')] : []), hex('tan'), hex('oak'), hex('green'), hex('sand')] : n.kind === 'rock' ? [hex('steel'), hex('silver'), hex('slate'), hex('orange')] : [hex('green'), hex('lime'), n.forage === 'berry' ? hex('sky') : hex('sand')];

  const lookNow = (it: Item): Look => {
    const left = it.backAt - performance.now();
    return left <= 0 ? 'whole' : it.node.kind === 'tree' && left < woodsRegrowMs('tree') * YOUNG_PART ? 'young' : 'gone';
  };
  for (const it of items) draw(it);
  const box = new THREE.Box3();
  const hitAt = new THREE.Vector3();
  const dir = view.uniforms.uToCam.value;
  let since = 0;
  /** Each kind is one mesh over the whole park: it is drawn (and throws a shadow) only while one of its things is near the view. */
  const cull = (): void => {
    const c = view.centre;
    for (const m of meshes.values()) m.visible = false;
    for (const it of items) {
      if (Math.hypot(it.node.x / 32 - c.x, it.node.y / 32 - c.z) > c.r) continue;
      if (it.look !== 'gone' || it.fall > 0) it.whole.mesh.visible = true;
      if (it.look !== 'whole' || it.fall > 0) it.gone.mesh.visible = true;
    }
  };

  return {
    set(list) {
      const now = performance.now();
      list.forEach((n, i) => {
        const it = items[i];
        if (!it || it.node.id !== n.id) return;
        it.backAt = n.leftMs > 0 ? now + n.leftMs : 0;
        it.look = lookNow(it);
        draw(it);
      });
    },
    pick(ray, me) {
      let best: number | null = null;
      let bestD = Infinity;
      const flat = Math.hypot(dir.x, dir.z) || 1;
      items.forEach((it, i) => {
        const [r, h0] = REACH[it.node.kind];
        const h = it.look === 'whole' ? h0 : 0.5;
        const [x, z] = [it.node.x / 32, it.node.y / 32];
        box.min.set(x - r, 0, z - r);
        box.max.set(x + r, h, z + r);
        const p = ray.ray.intersectBox(box, hitAt);
        if (!p) return;
        // A tree the see-through hole has opened lets the tap through (only its foot still counts).
        if (it.node.kind === 'tree' && p.y > 0.6 && inCutHole(it.node, me, Math.atan2(dir.x, dir.z), dir.y / flat, NODE_CUT_R, p.y)) return;
        const d = p.distanceToSquared(ray.ray.origin);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      return best;
    },
    ready: (i) => items[i]?.look === 'whole' && items[i]?.fall === 0,
    hit(i, done, from) {
      const it = items[i];
      if (!it) return;
      it.fallDir = Math.atan2(it.node.x - from.x, it.node.y - from.y);
      const cols = colsOf(it.node);
      if (!done) {
        it.shake = SHAKE_MS;
        burst(it, 5, cols.slice(0, it.node.kind === 'tree' ? 2 : 3), it.node.kind === 'tree' ? 0.45 : 0.35, 1.1);
        return;
      }
      it.backAt = performance.now() + woodsRegrowMs(it.node.kind);
      it.look = lookNow(it);
      if (it.node.kind === 'tree') it.fall = FALL_MS;
      burst(it, it.node.kind === 'patch' ? 7 : 14, cols, it.node.kind === 'tree' ? 0.6 : 0.25, 1.6);
      draw(it);
    },
    update(dtMs) {
      cull();
      since += dtMs;
      const check = since > 1000;
      if (check) since = 0;
      for (const it of items) {
        if (it.shake > 0 || it.fall > 0 || it.grow > 0) {
          it.shake = Math.max(0, it.shake - dtMs);
          it.fall = Math.max(0, it.fall - dtMs);
          it.grow = Math.max(0, it.grow - dtMs);
          draw(it);
        }
        if (!check || it.look === 'whole') continue;
        const look = lookNow(it);
        if (look === it.look) continue;
        if (look === 'whole') it.grow = GROW_MS;
        it.look = look;
        draw(it);
      }
      if (!chips.visible) return;
      let live = false;
      const dt = Math.min(0.05, dtMs / 1000);
      bits.forEach((b, i) => {
        if (b.life <= 0) return;
        b.life -= dtMs;
        b.v.y -= 7 * dt;
        b.p.addScaledVector(b.v, dt);
        if (b.p.y < 0.04) {
          b.p.y = 0.04;
          b.v.multiplyScalar(0.3);
        }
        b.spin += dt * 9;
        q.setFromAxisAngle(axis.set(0.6, 0.6, 0.5).normalize(), b.spin);
        chips.setMatrixAt(i, mx.compose(b.p, q, sc.setScalar(b.life > 0 ? Math.min(1, b.life / 200) : 0)));
        live ||= b.life > 0;
      });
      chips.instanceMatrix.needsUpdate = true;
      chips.visible = live;
    },
    dispose() {
      group.removeFromParent();
      for (const g of [...geos, chipGeo]) g.dispose();
      for (const m of [leaves, solid, chipMat]) m.dispose();
      for (const m of [...meshes.values(), chips]) m.dispose();
    },
  };
}
