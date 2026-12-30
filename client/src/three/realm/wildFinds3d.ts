// BIG-LAND-4 WILD FINDS in the realm (3D; rule shared/src/realm/wildFinds.ts, API realmWildApi.ts). The finds standing now
// (api.getRealmWild) grow on their ground block (y + 1): bushes, clover, flowers, reeds, cattails, pebbles, driftwood, pines, ferns,
// frosted stones and the rare golden clover, pearl shell and ice crystal (wildFindsPlan.ts WILD_MODELS). Only the nearest within WILD_SEE
// are drawn, ALL by ONE InstancedMesh (1 draw call, no shadows), with THE MUSHROOM RING's mushrooms in the same mesh: their caps glow and
// pulse while the avatar stands in the ring (ring(), from the drops step). A press near a find on screen, or a punch on its cell (the
// Action button / E / a tap on its ground), asks api.realmWildFind: 'walk' walks there and asks once more on arrival, 'taken' pops the
// find as a realm drop. No counter, no chore: a find is just there to take. Draw + call only.
import * as THREE from 'three';
import { getMaterialType, getWildFindDef, type Face, type GameAPI, type GainList, type MaterialId, type MushroomRing, type RealmCell, type RealmGrid, type RealmWildResult, type WildFindView } from '@pixel-hotel/shared';
import type { Toast } from '../../ui/toast.ts';
import type { Screen } from '../core/input.ts';
import { hex } from '../kit.ts';
import { finishMaterialLean } from '../models/finish.ts';
import { pearlShellGeo } from '../models/pearlShell.ts';
import { nearestFinds, type PlacedFind, placedFindsNear, pickWildOnScreen, RING_MUSHROOM, RING_MUSHROOMS_MAX, ringGlow, WILD_BUDGET, WILD_MODELS, WILD_PARTS_MAX, WILD_POLL_MS, WILD_SEE, wildPhase, wildPose, wildTakeLine } from './wildFindsPlan.ts';

export interface WildFindsHooks {
  api: GameAPI;
  parent: THREE.Object3D;
  toast: Toast;
  /** World point -> CSS px (the realm camera). */
  toScreen(p: THREE.Vector3): { x: number; y: number };
  /** The avatar's feet (blocks). */
  avatar(): { x: number; y: number; z: number };
  /** Follow a walk path; `arrived` runs on arrival. */
  follow(path: RealmCell[], arrived: () => void): void;
  faceTo(x: number, z: number): void;
  /** After a take: the sound, gain popups, drops poked, the bag redrawn; `rank` for a rare chime. */
  taken(gains: GainList, rank: string, at: { x: number; y: number; z: number }): void;
  /** The ring: the avatar stepped in (a soft chime and glow) or it left a gift (a sparkle burst there). */
  ringEvent(kind: 'in' | 'gift', at: { x: number; y: number; z: number }): void;
  /** False once the realm was left. */
  active(): boolean;
  /** BIG-LAND-4 (19 Dec): the land's grid, to draw PLACED finds as their models (null = none yet). */
  grid?(): RealmGrid | null;
}

interface Shown {
  view: WildFindView;
  phase: number;
}

const GLOW_K = 1.7;
const SPARK_K = 1.6;
/** The open side of a pearl shell looks at the camera's resting corner. */
const SHELL_TURN = Math.PI / 4;
const WHITE = new THREE.Color(1, 1, 1);

export function createWildFinds3d(h: WildFindsHooks) {
  const group = new THREE.Group();
  group.name = 'wildFinds';
  h.parent.add(group);
  const cap = WILD_BUDGET.shown * WILD_PARTS_MAX + RING_MUSHROOMS_MAX * RING_MUSHROOM.length;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0); // bottom-centre anchor: a part's y is where it sits
  // LAND GROUND 26 DEC: a part may run to a point (WildPart.tip): the box's upper four corners draw in, so stones and crystals cost no more
  const tips = new THREE.InstancedBufferAttribute(new Float32Array(cap).fill(1), 1);
  geo.setAttribute('aTip', tips);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, flatShading: true });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTip;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.xz *= mix(1.0, aTip, step(0.5, position.y));');
  };
  const mesh = new THREE.InstancedMesh(geo, mat, cap);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false; // a handful of near finds: the whole set is drawn or none
  mesh.count = 0;
  mesh.visible = false;
  mesh.setColorAt(0, new THREE.Color(1, 1, 1)); // makes instanceColor
  group.add(mesh);
  // PEARL SHELL (27 Dec): a shell with a real pearl, one mesh of its own that is made and drawn only while such a shell stands near.
  let shells: THREE.InstancedMesh | null = null;
  function putShells(at: readonly { id: string; x: number; y: number; z: number }[]): void {
    if (at.length && !shells) {
      shells = new THREE.InstancedMesh(pearlShellGeo(), finishMaterialLean(), WILD_BUDGET.shown);
      shells.frustumCulled = false;
      group.add(shells);
    }
    if (!shells) return;
    shells.visible = at.length > 0;
    shells.count = Math.min(at.length, WILD_BUDGET.shown);
    if (!at.length) return;
    at.slice(0, shells.count).forEach((s, i) => shells!.setMatrixAt(i, m4.compose(pos.set(s.x + 0.5, s.y, s.z + 0.5), q.setFromEuler(e.set(0, SHELL_TURN, 0)), sc.set(1, 1, 1))));
    shells.instanceMatrix.needsUpdate = true;
  }

  let all: WildFindView[] = [];
  let ring: MushroomRing | null = null;
  let firstRingPart = 0;
  let shown: Shown[] = [];
  /** Placed finds drawn (blocks on the land shown as their find model; never taken here: they break like any block). */
  let placed: PlacedFind[] = [];
  let placedAt: { x: number; z: number } | null = null;
  let lastPoll = -Infinity;
  let loading = false;
  let busy = false;
  let lit = 0;
  let inRing = false;
  let lastPick = -Infinity;
  /** The spot last taken and when (performance ms): a held Action right after a take must not punch the ground under it. */
  let lastTaken: { id: string; at: number } | null = null;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pos = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const col = new THREE.Color();
  const mid = new THREE.Vector3();

  async function load(): Promise<void> {
    if (loading) return;
    loading = true;
    try {
      const v = await h.api.getRealmWild();
      lastPoll = performance.now();
      all = h.active() ? v.finds : [];
      ring = h.active() ? v.ring : null;
      lastPick = -Infinity;
    } finally {
      loading = false;
    }
  }

  /** Re-picks the nearest finds (twice a second is plenty: the avatar walks 4 blocks a second). */
  function pick(): void {
    const me = h.avatar();
    const near = nearestFinds(all.map((v) => ({ v, x: v.spot.x, z: v.spot.z })), me);
    const keep = new Map(shown.map((s) => [s.view.spot.id, s]));
    shown = near.map((n) => keep.get(n.v.spot.id) ?? { view: n.v, phase: wildPhase(n.v.spot.id) });
    for (const s of shown) s.view = all.find((v) => v.spot.id === s.view.spot.id) ?? s.view;
    // Placed finds: re-read the grid when the land changed (poke) or the avatar walked 4 columns; they share the one budget.
    const g = h.grid?.() ?? null;
    if (!g) placed = [];
    else if (!placedAt || Math.abs(placedAt.x - me.x) >= 4 || Math.abs(placedAt.z - me.z) >= 4) {
      placedAt = { x: me.x, z: me.z };
      placed = placedFindsNear(g, me, WILD_SEE, WILD_BUDGET.shown);
    }
  }

  async function take(s: Shown, retry: boolean): Promise<void> {
    const sp = s.view.spot;
    const r: RealmWildResult = await h.api.realmWildFind({ x: sp.x, y: sp.y, z: sp.z });
    if (!h.active()) return;
    switch (r.kind) {
      case 'taken': {
        lastTaken = { id: sp.id, at: performance.now() };
        h.faceTo(sp.x + 0.5, sp.z + 0.5);
        const def = getWildFindDef(sp.kind);
        const extra = Object.keys(r.items).find((id) => id !== sp.kind) ?? null;
        const line = wildTakeLine(r.name, def.rank !== 'common', extra ? getMaterialType(extra as MaterialId).name : null);
        if (line) h.toast(line);
        all = all.filter((v) => v.spot.id !== sp.id);
        shown = shown.filter((x) => x.view.spot.id !== sp.id);
        h.taken(r.gains, def.rank, { x: sp.x + 0.5, y: sp.y + 1, z: sp.z + 0.5 });
        break;
      }
      case 'walk':
        if (retry) h.follow(r.path, () => void run(s, false));
        else h.toast('Walk up to it to take it.');
        break;
      case 'refused':
        if (r.problem === 'reach') h.toast('Walk up to it to take it.');
        await load();
        break;
    }
  }

  function run(s: Shown, retry: boolean): Promise<void> {
    if (busy) return Promise.resolve();
    busy = true;
    return take(s, retry).finally(() => (busy = false));
  }

  function put(n: number, pt: (typeof RING_MUSHROOM)[number], x: number, y: number, z: number, sway: number, k: number, bright: number): void {
    e.set(0, pt.ry, pt.rz + (pt.tip === undefined ? sway * (pt.y + pt.sy) * 0.6 : 0));
    tips.setX(n, pt.tip ?? 1);
    pos.set(x + pt.x, y + pt.y, z + pt.z);
    m4.compose(pos, q.setFromEuler(e), sc.set(pt.sx * k, pt.sy * k, pt.sz * k));
    mesh.setMatrixAt(n, m4);
    col.set(hex(pt.pal));
    if (pt.pale) col.lerp(WHITE, pt.pale);
    if (bright !== 1) col.multiplyScalar(bright);
    mesh.setColorAt(n, col);
  }

  return {
    group,
    load,
    /** A cap leads to the middle. Only the drops step rolls for a gift. */
    pressRing(at: Screen, behind?: { block: Face; camera: THREE.Camera }): boolean {
      const target = ring;
      if (!target) return false;
      const me = h.avatar();
      if (Math.hypot(target.x + 0.5 - me.x, target.z + 0.5 - me.z) > 24) return false;
      const caps = target.cells.slice(0, RING_MUSHROOMS_MAX).map((cell) => {
        const c = h.toScreen(mid.set(cell.x + 0.5, target.y + 1.2, cell.z + 0.5));
        return { x: c.x, y: c.y, shown: true };
      });
      if (pickWildOnScreen(caps, at, 22) < 0) return false;
      // With ground behind the cap, only the visible mushroom itself can take the tap.
      if (behind) {
        const { block, camera } = behind;
        const ray = new THREE.Raycaster();
        ray.setFromCamera(new THREE.Vector2(2 * at.x / innerWidth - 1, 1 - 2 * at.y / innerHeight), camera);
        const normal = new THREE.Vector3(...block.n);
        const face = new THREE.Vector3(block.x + 0.5, block.y + 0.5, block.z + 0.5).addScaledVector(normal, 0.5);
        ray.far = ray.ray.distanceToPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(normal, face)) ?? 0;
        mesh.computeBoundingSphere(); // instances move as the set of nearby finds changes
        const part = ray.intersectObject(mesh, false)[0]?.instanceId;
        if (part === undefined || part < firstRingPart) return false;
      }
      if (inRing) {
        h.toast('One chance for a Fairy cap each day. Try again tomorrow.');
        return true;
      }
      h.toast('Walk into the ring for a daily chance at a Fairy cap.');
      void h.api.realmWalk({ x: target.x, y: target.y + 1, z: target.z }).then((route) => {
        if (!h.active() || ring?.x !== target.x || ring.z !== target.z) return;
        if (!route) return h.toast('Clear a path to the middle of the mushroom ring.');
        h.follow(route.path, () => {
          if (!route.reached && !inRing) h.toast('Step into the middle of the ring.');
        });
      });
      return true;
    },
    /** A press near a find on screen takes it (walks there first when far). True = the press is taken. */
    press(at: Screen): boolean {
      if (shown.length === 0 || busy) return false;
      const pts = shown.map((s) => {
        const sp = s.view.spot;
        const c = h.toScreen(mid.set(sp.x + 0.5, sp.y + 1.25, sp.z + 0.5));
        return { x: c.x, y: c.y, shown: true };
      });
      const i = pickWildOnScreen(pts, at);
      if (i < 0) return false;
      void run(shown[i]!, true);
      return true;
    },
    /**
     * A punch on a cell (the Action button / E / a tap that hits its ground): true = it was a find's column and it is taken. A repeat
     * (`quiet`) on the column just taken is swallowed for 2 s (a held Action must not break the ground the find grew on).
     */
    punch(cell: RealmCell, quiet: boolean): boolean {
      const s = shown.find((x) => x.view.spot.x === cell.x && x.view.spot.z === cell.z) ?? null;
      if (quiet) return !s && !!lastTaken && lastTaken.id === `${cell.x},${cell.z}` && performance.now() - lastTaken.at < 2000;
      if (!s || (cell.y !== s.view.spot.y && cell.y !== s.view.spot.y + 1) || busy) return false;
      void run(s, true);
      return true;
    },
    /** The drops step's ring news: null = not in the ring; `gift` = what it left this step. */
    ring(v: { gift: string | null } | null): void {
      const was = inRing;
      inRing = v !== null;
      if (!ring) return;
      const at = { x: ring.x + 0.5, y: ring.y + 1, z: ring.z + 0.5 };
      if (inRing && !was) h.ringEvent('in', at);
      if (inRing && !was && !v?.gift) h.toast('Daily chance used. Try the mushroom ring again tomorrow.');
      if (v?.gift) h.ringEvent('gift', at);
    },
    /** The land changed (a block placed or broken): ask again soon (a built-over find vanishes, a dug one too). */
    poke(): void {
      lastPoll = -Infinity;
      placedAt = null;
      lastPick = -Infinity;
    },
    /** Once a frame: poll, pick the nearest, move. `still` = reduced motion. */
    update(t: number, still: boolean): void {
      const now = performance.now();
      if (now - lastPoll >= WILD_POLL_MS) {
        lastPoll = now; // one ask at a time, even while it is out
        void load();
      }
      if (now - lastPick >= 500) {
        lastPick = now;
        pick();
      }
      lit += ((inRing ? 1 : 0) - lit) * (still ? 1 : 0.08);
      let n = 0;
      for (const s of shown) {
        const sp = s.view.spot;
        const parts = WILD_MODELS[sp.kind];
        if (!parts) continue;
        const pose = wildPose(t, s.phase, still);
        for (const pt of parts) {
          if (n >= cap) break;
          if (pt.spark) {
            e.set(0, pt.ry + pose.spin, pt.rz);
            pos.set(sp.x + 0.5 + pt.x, sp.y + 1 + pt.y, sp.z + 0.5 + pt.z);
            m4.compose(pos, q.setFromEuler(e), sc.set(pt.sx * pose.spark, pt.sy * pose.spark, pt.sz * pose.spark));
            mesh.setMatrixAt(n, m4);
            mesh.setColorAt(n, col.set(hex(pt.pal)).multiplyScalar(SPARK_K));
            tips.setX(n, 1);
            n++;
            continue;
          }
          put(n++, pt, sp.x + 0.5, sp.y + 1, sp.z + 0.5, pose.sway, 1, pt.glow ? GLOW_K : 1);
        }
      }
      const room = Math.max(0, WILD_BUDGET.shown - shown.length);
      for (const f of placed.slice(0, room)) {
        const parts = WILD_MODELS[f.kind];
        if (!parts) continue;
        const pose = wildPose(t, wildPhase(f.id), still);
        for (const pt of parts) {
          if (n >= cap) break;
          if (pt.spark) {
            e.set(0, pt.ry + pose.spin, pt.rz);
            pos.set(f.x + 0.5 + pt.x, f.y + pt.y, f.z + 0.5 + pt.z);
            m4.compose(pos, q.setFromEuler(e), sc.set(pt.sx * pose.spark, pt.sy * pose.spark, pt.sz * pose.spark));
            mesh.setMatrixAt(n, m4);
            mesh.setColorAt(n, col.set(hex(pt.pal)).multiplyScalar(SPARK_K));
            tips.setX(n, 1);
            n++;
            continue;
          }
          put(n++, pt, f.x + 0.5, f.y, f.z + 0.5, pose.sway, 1, pt.glow ? GLOW_K : 1);
        }
      }
      putShells([...shown.filter((s) => s.view.spot.kind === 'pearl_shell').map(({ view: { spot: s } }) => ({ id: s.id, x: s.x, y: s.y + 1, z: s.z })), ...placed.slice(0, room).filter((f) => f.kind === 'pearl_shell')]);
      firstRingPart = n;
      if (ring) {
        const me = h.avatar();
        if (Math.hypot(ring.x + 0.5 - me.x, ring.z + 0.5 - me.z) <= 24) {
          const glow = ringGlow(t, lit, still);
          for (const c of ring.cells.slice(0, RING_MUSHROOMS_MAX)) {
            const k = 0.85 + 0.3 * ((wildPhase(`${c.x},${c.z}`) / (Math.PI * 2)) % 1);
            for (const pt of RING_MUSHROOM) if (n < cap) put(n++, pt, c.x + 0.5, ring.y + 1, c.z + 0.5, 0, k, pt.glow ? glow : 1);
          }
        }
      }
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = true;
      tips.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    /** Leaving the realm: nothing shown until the next load. */
    clear(): void {
      all = [];
      shown = [];
      placed = [];
      placedAt = null;
      ring = null;
      inRing = false;
      lit = 0;
      lastTaken = null;
      lastPoll = -Infinity;
      mesh.count = 0;
      mesh.visible = false;
      putShells([]);
    },
    /** e2e / perf: finds standing, drawn, instances, draw calls, the ring, the drawn spots. */
    stats(): { placed: { kind: string; x: number; y: number; z: number }[]; finds: number; shown: number; parts: number; calls: number; ring: MushroomRing | null; inRing: boolean; spots: { id: string; kind: string; x: number; y: number; z: number }[] } {
      return {
        placed: placed.map((f) => ({ kind: f.kind, x: f.x, y: f.y, z: f.z })),
        finds: all.length,
        shown: shown.length,
        parts: mesh.count,
        calls: (mesh.visible ? 1 : 0) + (shells?.visible ? 1 : 0),
        ring,
        inRing,
        spots: shown.map((s) => ({ id: s.view.spot.id, kind: s.view.spot.kind, x: s.view.spot.x, y: s.view.spot.y, z: s.view.spot.z })),
      };
    },
  };
}

export type WildFinds3d = ReturnType<typeof createWildFinds3d>;
