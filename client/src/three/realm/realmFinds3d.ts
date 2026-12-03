// LW3 DAILY WILD FINDS in the realm (3D; docs/PLAN-LIVELY-WORLDS-4DEC.md LW3; rule shared/src/realm/dailyFinds.ts, API realmFindsApi.ts).
// Today's open finds (api.getRealmFinds) stand on their ground block (y + 1): a glint in a dug spot, a washed-up crate, a nest with eggs,
// each a few boxes (realmFindsPlan.ts FIND_MODELS) with one floating sparkle, ALL drawn by ONE InstancedMesh (1 draw call, no shadows).
// Culled by the find's column chunk with the realm's view test; reduced motion = no bob, no twinkle. A press near one on screen (a TAP: no
// hold repeat) asks api.realmDailyFind: 'walk' walks there and asks once more on arrival, 'found' says the haul (toast + gain popups) and
// the bundle pops as ordinary realm drops. Asked again after a dig, every FINDS_POLL_MS and at the UTC day change. Draw + call only.
// Behind DAILY_FINDS_ENABLED or ?life=1 (client/src/api/lifeFlags.ts); off = nothing drawn, nothing asked.
import * as THREE from 'three';
import { getFurnitureType, getMaterialType, REALM_CHUNK, utcDay, type DailyFindView, type GameAPI, type GainList, type MaterialId, type RealmCell, type RealmFindResult } from '@pixel-hotel/shared';
import { lifeFlags } from '../../api/lifeFlags.ts';
import type { Toast } from '../../ui/toast.ts';
import type { Screen } from '../core/input.ts';
import { hex } from '../kit.ts';
import { FIND_MODELS, FIND_PARTS_MAX, findPhase, findPose, findRefusal, findsDue, FINDS_BUDGET, foundLine, pickFindOnScreen } from './realmFindsPlan.ts';

export interface RealmFindsHooks {
  api: GameAPI;
  parent: THREE.Object3D;
  toast: Toast;
  /** World point -> CSS px (the realm camera). */
  toScreen(p: THREE.Vector3): { x: number; y: number };
  /** The API clock (ms): the UTC day of the finds. */
  now(): number;
  /** Follow a walk path; `arrived` runs on arrival. */
  follow(path: RealmCell[], arrived: () => void): void;
  /** Face the avatar toward a point (blocks). */
  faceTo(x: number, z: number): void;
  /** After a dig: the dig sound, gain popups, drops poked, the bag redrawn. */
  dug(gains: GainList): void;
  /** False once the realm was left (an answer that comes late draws nothing). */
  active(): boolean;
  /** Feature on (default: lifeFlags().finds). */
  on?: boolean;
}

/** The chunk box a find is culled with (its column chunk, a little above the ground). */
function chunkBox(x: number, y: number, z: number): THREE.Box3 {
  const cx = Math.floor(x / REALM_CHUNK);
  const cz = Math.floor(z / REALM_CHUNK);
  return new THREE.Box3(new THREE.Vector3(cx * REALM_CHUNK, y, cz * REALM_CHUNK), new THREE.Vector3((cx + 1) * REALM_CHUNK, y + 2, (cz + 1) * REALM_CHUNK));
}

interface Shown {
  view: DailyFindView;
  phase: number;
  box: THREE.Box3;
  visible: boolean;
}

export function createRealmFinds3d(h: RealmFindsHooks) {
  const on = h.on ?? lifeFlags().finds;
  const group = new THREE.Group();
  group.name = 'realmFinds';
  h.parent.add(group);
  const cap = FINDS_BUDGET.finds * FIND_PARTS_MAX;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0); // bottom-centre anchor: a part's y is where it sits
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), cap);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false; // culled per find chunk below
  mesh.count = 0;
  mesh.visible = false;
  mesh.setColorAt(0, new THREE.Color(1, 1, 1)); // makes instanceColor
  group.add(mesh);
  group.visible = on;

  let shown: Shown[] = [];
  let lastPoll = -Infinity;
  let lastDay = -1;
  let busy = false;
  let loading = false;
  /** The spot last dug and when (performance ms): a held Action right after a dig must not punch the ground under it. */
  let lastDug: { id: string; at: number } | null = null;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pos = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const col = new THREE.Color();
  const mid = new THREE.Vector3();

  async function load(): Promise<void> {
    if (!on || loading) return;
    loading = true;
    try {
      const list = await h.api.getRealmFinds();
      lastPoll = performance.now();
      lastDay = utcDay(h.now());
      set(h.active() ? list : []);
    } finally {
      loading = false;
    }
  }

  function set(list: readonly DailyFindView[]): void {
    shown = list.slice(0, FINDS_BUDGET.finds).map((view) => ({ view, phase: findPhase(view.spot.id), box: chunkBox(view.spot.x, view.spot.y, view.spot.z), visible: false }));
  }

  function at(cell: { x: number; z: number }): Shown | undefined {
    return shown.find((s) => s.view.spot.x === cell.x && s.view.spot.z === cell.z);
  }

  async function dig(s: Shown, retry: boolean): Promise<void> {
    const sp = s.view.spot;
    const r: RealmFindResult = await h.api.realmDailyFind({ x: sp.x, y: sp.y, z: sp.z });
    if (!h.active()) return;
    switch (r.kind) {
      case 'found': {
        lastDug = { id: sp.id, at: performance.now() };
        h.faceTo(sp.x + 0.5, sp.z + 0.5);
        const decor = r.decor ? getFurnitureType(r.decor).name : null;
        h.toast(foundLine(r.name, r.items, (id) => getMaterialType(id as MaterialId).name, decor));
        h.dug(r.gains);
        await load();
        break;
      }
      case 'walk':
        if (retry) h.follow(r.path, () => void run(s, false));
        else h.toast(findRefusal('reach')!);
        break;
      case 'refused': {
        const w = findRefusal(r.problem);
        if (w) h.toast(w);
        await load();
        break;
      }
    }
  }

  function run(s: Shown, retry: boolean): Promise<void> {
    if (busy) return Promise.resolve();
    busy = true;
    return dig(s, retry).finally(() => (busy = false));
  }

  return {
    group,
    load,
    /** A press near a find on screen digs it (walks there first when far). True = the press is taken (a tap: no hold repeat). */
    press(p: Screen): boolean {
      if (!on || shown.length === 0 || busy) return false;
      const pts = shown.map((s) => {
        const sp = s.view.spot;
        const c = h.toScreen(mid.set(sp.x + 0.5, sp.y + 1.3, sp.z + 0.5));
        return { x: c.x, y: c.y, shown: s.visible };
      });
      const i = pickFindOnScreen(pts, p);
      if (i < 0) return false;
      void run(shown[i]!, true);
      return true;
    },
    /** LW5 guide glint: walk to today's open find with this id and dig it (as a tap on it). False = not open now. */
    goTo(id: string): boolean {
      const s = shown.find((x) => x.view.spot.id === id);
      if (!on || !s || busy) return false;
      void run(s, true);
      return true;
    },
    /**
     * A punch on a cell (the Action button / E): true = it was a find's column and is taken. A repeat (`quiet`) on the column just dug
     * is swallowed for 2 s (a held Action must not break the ground the find lay on); other repeats pass.
     */
    punch(cell: RealmCell, quiet: boolean): boolean {
      if (!on) return false;
      const s = at(cell);
      if (quiet) return !s && !!lastDug && lastDug.id === `${cell.x},${cell.z}` && performance.now() - lastDug.at < 2000;
      if (!s || (cell.y !== s.view.spot.y && cell.y !== s.view.spot.y + 1) || busy) return false;
      void run(s, true);
      return true;
    },
    /** Once a frame: poll, cull, move. `needs` = the realm's view test; `still` = reduced motion. */
    update(t: number, needs: ((box: THREE.Box3, casts: boolean) => boolean) | null, still: boolean): void {
      if (!on) return;
      if (findsDue(lastPoll, performance.now(), lastDay, utcDay(h.now()))) {
        lastPoll = performance.now(); // one ask at a time, even while it is out
        void load();
      }
      let n = 0;
      for (const s of shown) {
        s.visible = !needs || needs(s.box, false);
        if (!s.visible) continue;
        const sp = s.view.spot;
        const pose = findPose(t, s.phase, still);
        for (const pt of FIND_MODELS[sp.kind]) {
          if (n >= cap) break;
          const spark = pt.spark === true;
          const k = spark ? pose.spark : 1;
          e.set(0, pt.ry + (spark ? pose.spin : 0), pt.rz);
          pos.set(sp.x + 0.5 + pt.x, sp.y + 1 + pt.y + (spark ? pose.bob * 3 : pose.bob), sp.z + 0.5 + pt.z);
          m4.compose(pos, q.setFromEuler(e), sc.set(pt.sx * k, pt.sy * k, pt.sz * k));
          mesh.setMatrixAt(n, m4);
          col.set(hex(pt.pal));
          if (spark) col.multiplyScalar(1.6); // brighter than the lit world: reads as a glint
          mesh.setColorAt(n, col);
          n++;
        }
      }
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    /** Leaving the realm: nothing shown until the next load. */
    clear(): void {
      shown = [];
      lastDug = null;
      lastPoll = -Infinity;
      mesh.count = 0;
      mesh.visible = false;
    },
    /** e2e / perf: flag, finds known, finds drawn, instances, draw calls, the spots. */
    stats(): { on: boolean; finds: number; shown: number; parts: number; calls: number; spots: { id: string; kind: string; x: number; y: number; z: number }[] } {
      return {
        on,
        finds: shown.length,
        shown: shown.filter((s) => s.visible).length,
        parts: mesh.count,
        calls: mesh.visible ? 1 : 0,
        spots: shown.map((s) => ({ id: s.view.spot.id, kind: s.view.spot.kind, x: s.view.spot.x, y: s.view.spot.y, z: s.view.spot.z })),
      };
    },
  };
}

export type RealmFinds3d = ReturnType<typeof createRealmFinds3d>;
