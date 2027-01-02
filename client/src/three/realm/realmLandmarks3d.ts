// Natural discoveries and their flower markers share a single batch. Their cards follow the
// saved discovery state. Terrain changes clear the decoration without clearing the player's progress.
import * as THREE from 'three';
import { type GameAPI, LANDMARK_FIND_RADIUS, type RealmGrid, realmLandmarks, type RealmState, SHOWPIECES_ON_OWN_LAND, topSolid } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import type { Screen } from '../core/input.ts';
import { activeQuality } from '../core/qualityStage3d.ts';
import { BoxBatch, softBoxGeometry } from './boxBatch.ts';
import {
  LANDMARK_CARD_AWAY,
  LANDMARK_PART_TRIS,
  LANDMARK_NEAR,
  LANDMARK_PARTS_MAX,
  LANDMARK_RECHECK_MS,
  type LandmarkEntry,
  landmarkCard,
  markerParts,
  pickLandmarkOnScreen,
  planLandmarks,
  plotAway,
  popScale,
} from './landmarkPlan.ts';
import { createRealmPieceTap3d } from './realmPieceTap3d.ts';
import './realmLandmarks3d.css';
import { pageSearch } from '../../api/pageQuery.ts';

/** G2-2 (ROADMAP G2-2 ISLAND LOOKS): the landmark dressing, markers and card are part of the land's look now, ON by default; the owner's
 * ?life=0 (every lively-world flag forced off) still hides them. The find rule (shared landmarks.ts) was always on. */
export function landmarksOn(query: string | null = readLifeQuery()): boolean {
  return query !== '0';
}

function readLifeQuery(): string | null {
  try {
    return new URLSearchParams(pageSearch()).get('life');
  } catch {
    return null;
  }
}

export interface RealmLandmarksHooks {
  approach?(x: number, y: number, z: number): void;
  api: GameAPI;
  parent: THREE.Object3D;
  /** The HUD root the card lives in (#ui). */
  ui: HTMLElement;
  /** World point -> CSS px (the realm camera). */
  toScreen(p: THREE.Vector3): { x: number; y: number };
  /** The land while the avatar is on it, else null (the layer notices a new land, a changed stamp and the leave by itself). */
  grid(): RealmGrid | null;
  realm?(): RealmState | null;
  /** Feature on (default: landmarksOn(), G2-2: on unless ?life=0). */
  on?: boolean;
}

interface Live {
  e: LandmarkEntry;
  box: THREE.Box3;
  visible: boolean;
}

const IDENTITY = new THREE.Matrix4();
/** How often the found map is asked while an unfound landmark is near (ms). */
const FOUND_POLL_MS = 1500;
/** The card keeps this far from the screen edges and the top bar (CSS px). */
const CARD_EDGE = 8;
const CARD_TOP = 64;

export function createRealmLandmarks3d(h: RealmLandmarksHooks) {
  const on = h.on ?? landmarksOn();
  const group = new THREE.Group();
  group.name = 'realmLandmarks';
  group.visible = on;
  h.parent.add(group);
  const batch = new BoxBatch(group, LANDMARK_PARTS_MAX, 'landmarks', 0.85, softBoxGeometry());

  let grid: RealmGrid | null = null;
  let live: Live[] = [];
  let found: Readonly<Record<string, number>> = {};
  let lastCheck = -Infinity;
  let lastFound = -Infinity;
  let asking = false;
  let drawn = false;
  /** The landmark whose card is open (its rule id), and the last tap for the pop. */
  let openId: string | null = null;
  let pop: { id: string; at: number } | null = null;
  const model = new THREE.Matrix4();
  const back = new THREE.Matrix4();
  const v = new THREE.Vector3();

  // The tap card (HTML). Text only through textContent.
  const card = el('div', 'rl3d-landmark ui-panel');
  card.hidden = true;
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', 'Landmark');
  const title = el('h2', 'rl3d-landmark-title plate');
  const line = el('p', 'rl3d-landmark-line');
  const status = el('p', 'rl3d-landmark-status');
  const close = el('button', 'btn rl3d-landmark-close', 'Close');
  close.type = 'button';
  close.addEventListener('click', () => shut());
  const head = el('div', 'rl3d-landmark-head');
  head.append(title, close);
  const approach = el('button', 'btn', 'Walk closer');
  approach.type = 'button';
  approach.addEventListener('click', () => {
    const target = live.find((l) => l.e.spot.def.id === openId);
    if (!target || !grid) return;
    const plot = target.e.spot.plot;
    const x = Math.floor(plot.x0 + plot.w / 2);
    const z = Math.floor(plot.z0 + plot.d / 2);
    h.approach?.(x, topSolid(grid, x, z) + 1, z);
    shut();
  });
  card.append(head, line, status, approach);
  if (on) h.ui.append(card);
  const keys = (ev: KeyboardEvent): void => {
    if (ev.key === 'Escape' && openId !== null) shut();
  };
  if (on) addEventListener('keydown', keys);
  // G2-2: the island pieces' tap card (reeds) rides on this layer: same card look, same press path.
  const pieceTap = on ? createRealmPieceTap3d({ ui: h.ui, toScreen: h.toScreen, grid: h.grid }) : null;

  function shut(): void {
    openId = null;
    card.hidden = true;
  }

  function fillCard(L: Live): void {
    const isFound = found[L.e.spot.def.id] !== undefined;
    const c = landmarkCard(L.e.spot.def, isFound);
    title.textContent = c.title;
    line.textContent = c.line;
    status.textContent = c.status;
    approach.hidden = !h.approach || isFound || L.e.spot.def.spot === 'path';
    card.classList.toggle('found', isFound);
  }

  function placeCard(L: Live): void {
    const p = h.toScreen(v.set(L.e.tap.x, (L.e.dressing?.top ?? L.e.tap.y + 0.6) + 0.2, L.e.tap.z));
    const w = card.offsetWidth || 260;
    const ht = card.offsetHeight || 120;
    const x = Math.min(Math.max(p.x, w / 2 + CARD_EDGE), Math.max(w / 2 + CARD_EDGE, innerWidth - w / 2 - CARD_EDGE));
    const y = Math.min(Math.max(p.y, ht + CARD_TOP), Math.max(ht + CARD_TOP, innerHeight - CARD_EDGE));
    card.style.left = `${Math.round(x)}px`;
    card.style.top = `${Math.round(y)}px`;
  }

  /** The layer of the grid as it is now (a dug stamp loses its dressing, a marker leaves a built column). */
  function plan(): void {
    lastCheck = performance.now();
    if (!grid) {
      live = [];
      return;
    }
    const spots = SHOWPIECES_ON_OWN_LAND.landmarks ? realmLandmarks(grid.gen, grid.seed) : []; // off: only the piece cards (reeds) stay
    live = planLandmarks(grid, spots, h.realm?.()).map((e) => ({
      e,
      box: new THREE.Box3(new THREE.Vector3(e.box.x0, e.box.y0, e.box.z0), new THREE.Vector3(e.box.x1, e.box.y1, e.box.z1)),
      visible: false,
    }));
    if (openId !== null && !live.some((L) => L.e.spot.def.id === openId)) shut();
  }

  async function loadFound(): Promise<void> {
    if (asking) return;
    asking = true;
    lastFound = performance.now();
    try {
      const marks = (await h.api.getRealm()).realm.landmarks ?? {};
      if (!h.grid()) return; // left meanwhile
      found = marks;
      const L = live.find((x) => x.e.spot.def.id === openId);
      if (L) fillCard(L);
    } finally {
      asking = false;
    }
  }

  function empty(): void {
    if (!drawn) return;
    batch.begin();
    batch.end();
    drawn = false;
  }

  /** Leaving the land (or the flag is off): nothing drawn, no card. */
  function clear(): void {
    grid = null;
    live = [];
    found = {};
    pop = null;
    shut();
    pieceTap?.clear();
    empty();
  }

  return {
    group,
    /**
     * A press near a landmark on screen opens its card (only while the avatar stands near it). True = the press is taken. A press on
     * the landmark whose card is already open is NOT taken (the block under the finger is punched or walked to as always).
     */
    press(p: Screen, feet: { x: number; z: number }): boolean {
      if (!on) return false;
      if (!grid || live.length === 0) return pieceTap?.press(p, feet) ?? false;
      const pts = live.map((L) => {
        const c = h.toScreen(v.set(L.e.tap.x, L.e.tap.y, L.e.tap.z));
        return { x: c.x, y: c.y, shown: L.visible && plotAway(L.e.spot.plot, feet.x, feet.z) <= LANDMARK_NEAR };
      });
      let i = pickLandmarkOnScreen(pts, p);
      if (i < 0) {
        // The marker flower counts as its landmark too.
        const mk = live.map((L, k) => {
          const m = L.e.marker;
          if (!m) return { x: 0, y: 0, shown: false };
          const c = h.toScreen(v.set(m.x + 0.5, m.y + 0.55, m.z + 0.5));
          return { x: c.x, y: c.y, shown: pts[k]!.shown };
        });
        i = pickLandmarkOnScreen(mk, p);
      }
      if (i < 0) {
        const picked = pieceTap?.press(p, feet) ?? false;
        if (picked) shut();
        return picked;
      }
      pieceTap?.clear();
      const L = live[i]!;
      const id = L.e.spot.def.id;
      if (openId === id) return false;
      openId = id;
      pop = { id, at: performance.now() };
      fillCard(L);
      card.hidden = false;
      placeCard(L);
      void loadFound();
      return true;
    },
    /**
     * Once a frame. `feet` = the avatar; `needs` = the realm's view test; `still` = reduced motion. Notices a new land, the leave and
     * (every LANDMARK_RECHECK_MS) changed stamps by itself.
     */
    update(feet: { x: number; z: number }, needs: ((box: THREE.Box3, casts: boolean) => boolean) | null, still: boolean): void {
      if (!on) return;
      const g = h.grid();
      pieceTap?.update(g ? feet : null);
      if (g !== grid) {
        if (!g) return clear();
        grid = g;
        found = {};
        plan();
        if (live.length > 0) void loadFound();
      }
      if (!grid) return;
      const now = performance.now();
      if (now - lastCheck >= LANDMARK_RECHECK_MS) plan();
      // Found is asked while an unfound landmark is close enough to be found by the next steps.
      if (now - lastFound >= FOUND_POLL_MS && live.some((L) => found[L.e.spot.def.id] === undefined && plotAway(L.e.spot.plot, feet.x, feet.z) <= LANDMARK_FIND_RADIUS + 2)) void loadFound();

      const low = activeQuality()?.tier === 'low';
      if (pop && now - pop.at >= 400) pop = null;
      let any = false;
      batch.begin();
      for (const L of live) {
        L.visible = !low && (L.e.marker !== null || L.e.dressing !== null) && (!needs || needs(L.box, false));
        if (!L.visible) continue;
        any = true;
        const d = L.e.dressing;
        const isFound = found[L.e.spot.def.id] !== undefined;
        let m = IDENTITY;
        const k = pop && pop.id === L.e.spot.def.id ? popScale(now - pop.at, still) : 1;
        if (d && k !== 1) {
          // Scale around the model's base point: T(base) * S(k) * T(-base).
          model.makeTranslation(d.base.x, d.base.y, d.base.z).scale(v.set(k, k, k)).multiply(back.makeTranslation(-d.base.x, -d.base.y, -d.base.z));
          m = model;
        }
        if (d) {
          for (const pt of d.parts) batch.part(m, pt, pt.lift ?? 1);
        }
        if (L.e.marker) for (const pt of markerParts(L.e.marker, isFound)) batch.part(IDENTITY, pt, pt.lift ?? 1);
      }
      if (any || drawn) batch.end();
      drawn = any;

      if (openId !== null) {
        const L = live.find((x) => x.e.spot.def.id === openId);
        if (!L || !L.visible || plotAway(L.e.spot.plot, feet.x, feet.z) > LANDMARK_CARD_AWAY) shut();
        else placeCard(L);
      }
    },
    clear,
    /** e2e / perf: flag, landmarks of this land, in view, instances, triangles, draw calls, the open card, each landmark's state. */
    stats(): {
      on: boolean;
      landmarks: number;
      shown: number;
      parts: number;
      tris: number;
      calls: number;
      card: string | null;
      /** G2-2: the open piece card's kind. */
      piece: string | null;
      spots: { id: string; x: number; y: number; z: number; found: boolean; dressed: boolean; marker: boolean; visible: boolean }[];
    } {
      return {
        on,
        landmarks: live.length,
        shown: live.filter((L) => L.visible).length,
        parts: batch.count,
        tris: batch.count * LANDMARK_PART_TRIS,
        calls: on ? batch.calls : 0,
        card: openId,
        piece: pieceTap?.open ?? null,
        spots: live.map((L) => ({ id: L.e.spot.def.id, x: L.e.tap.x, y: L.e.tap.y, z: L.e.tap.z, found: found[L.e.spot.def.id] !== undefined, dressed: L.e.dressing !== null, marker: L.e.marker !== null, visible: L.visible })),
      };
    },
    dispose(): void {
      clear();
      removeEventListener('keydown', keys);
      card.remove();
      pieceTap?.dispose();
      batch.dispose();
      group.removeFromParent();
    },
  };
}

export type RealmLandmarks3d = ReturnType<typeof createRealmLandmarks3d>;
