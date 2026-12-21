// THE SURPRISE LADDER V2 opening, one for every mode (vault 03 Ontwerp/Verrassingsladder.md 'De openingscomponent'). A mode hands over a
// container the rules already rolled and granted (open()); this draws wiggle, lid, sparks and the loot flying to the avatar, plays one
// sound, then shows the card (ui/surpriseCard.ts). Clock and queue: surpriseOpen.ts (pure). A tap skips wiggle and lid. One at a time;
// nothing starts, and no card shows, while `busy` (a pour, a fight, another panel). It changes no game state.
// For a container still lying in the world a mode uses createCarrier3d (surpriseCarrier3d.ts) and its lie() clock.
import * as THREE from 'three';
import { firstSurprise, getSurpriseSource, openSurprise, type Rank, SURPRISE_TIER_RANK, type SurpriseSourceId, type SurpriseTier, rarityStyle } from '@pixel-hotel/shared';
import type { OpenedSurprise, SurpriseCard } from '../../ui/surpriseCard.ts';
import { lootRank } from '../../ui/surpriseCardText.ts';
import { readableColor, itemColor } from '../core/itemColor.ts';
import { isCropModelId } from '../blocks/cropModels3d.ts';
import { disposeOwn } from '../core/disposeTree.ts';
import { dropChunk } from './dropShapes.ts';
import { type Carrier3d, createCarrier3d } from './surpriseCarrier3d.ts';
import { emptyQueue, enqueue, FLY_MS, flyDelay, nextUp, type OpenQueue, phaseAt, TIER_LOOK } from './surpriseOpen.ts';

export interface OpenRequest extends OpenedSurprise {
  /** World point of the container's foot; null = beside the avatar. */
  at: { x: number; y: number; z: number } | null;
  /** False once its place is gone (a run's next floor): it then opens beside the avatar. Missing = still there. */
  here?(): boolean;
  /** Left behind in a run (its floor or visit is gone): never during a run; all of them open as ONE card once the player is out. */
  later?: boolean;
}

export interface Surprise3dHooks {
  /** The scene the avatar stands in now (room, mine, crypt, land). */
  scene(): THREE.Object3D;
  /** The avatar's feet, world. */
  avatar(): { x: number; y: number; z: number };
  busy(): boolean;
  /** The run the player is in (mine or crypt visit), or null outside. A container only shows in the run it was opened in, or outside every run. */
  run?(): string | null;
  reduced(): boolean;
  sound(tier: SurpriseTier): void;
  card: SurpriseCard;
}

const SPARK_CAP = 18;
const SPARK_MS = 600;
/** Reduced motion: the open container stays this long under the card. */
const STILL_MS = 1200;
const TIER_ORDER: readonly SurpriseTier[] = ['bronze', 'silver', 'gold', 'diamond'];
const ORDER: Record<Rank, number> = { common: 0, rare: 1, ultra_rare: 2, legendary: 3 };

interface Show {
  all: OpenRequest[];
  at: { x: number; y: number; z: number };
  carrier: Carrier3d;
  scene: THREE.Object3D;
  start: number;
  opened: boolean;
  carded: boolean;
  sparkAt: number;
  loot: { id: string; obj: THREE.Object3D }[];
}

export function setupSurprise3d(h: Surprise3dHooks) {
  let queue: OpenQueue<OpenRequest> = emptyQueue();
  /** Waiting for the player to be out of every run: left behind, or opened in another place than the run going on now. */
  let home: OpenRequest[] = [];
  const openedIn = new WeakMap<OpenRequest, string | null>();
  /** The run the opening or card on screen belongs to. */
  let shownIn: string | null = null;
  const inRun = (): string | null => h.run?.() ?? null;
  let show: Show | null = null;
  let row: Carrier3d[] = [];
  let clock = 0;
  const sparkMat = new THREE.MeshBasicMaterial({ toneMapped: false, fog: false });
  const sparks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.045, 0), sparkMat, SPARK_CAP);
  sparks.frustumCulled = false;
  sparks.visible = false;
  const m4 = new THREE.Matrix4();

  const freeLoot = (l: Show['loot'][number]): void => {
    if (isCropModelId(l.id)) l.obj.removeFromParent(); // a crop's model is shared
    else disposeOwn(l.obj);
  };
  const endShow = (): void => {
    if (!show) return;
    show.carrier.dispose();
    show.loot.forEach(freeLoot);
    sparks.visible = false;
    sparks.removeFromParent();
    show = null;
  };

  const begin = (all: OpenRequest[], now: number): void => {
    const main = all[0]!;
    const carrier = createCarrier3d(main.carrier, main.tier);
    const me = h.avatar();
    const at = main.at && (main.here?.() ?? true) ? main.at : { x: me.x + 0.7, y: me.y, z: me.z + 0.3 };
    carrier.root.position.set(at.x, at.y, at.z);
    const scene = h.scene();
    scene.add(carrier.root);
    shownIn = openedIn.get(main) ?? null;
    show = { all, at, carrier, scene, start: now, opened: false, carded: false, sparkAt: 0, loot: [] };
  };

  const openLid = (s: Show, now: number, reduced: boolean): void => {
    s.opened = true;
    const main = s.all[0]!;
    h.sound(main.tier);
    if (reduced) return;
    // The best piece leaves last.
    for (const l of [...main.loot].sort((a, b) => ORDER[lootRank(a.item)] - ORDER[lootRank(b.item)])) {
      const obj = dropChunk(l.item, readableColor(itemColor(l.item, rarityStyle(lootRank(l.item)).color)));
      obj.visible = false;
      s.scene.add(obj);
      s.loot.push({ id: l.item, obj });
    }
    sparks.count = TIER_LOOK[main.tier].sparks;
    if (sparks.count > 0) {
      sparkMat.color.set(main.tier === 'diamond' ? '#ffffff' : rarityStyle(SURPRISE_TIER_RANK[main.tier]).color);
      s.sparkAt = now;
      sparks.visible = true;
      s.scene.add(sparks);
    }
  };

  const drawSparks = (s: Show, now: number): void => {
    if (!sparks.visible) return;
    const k = (now - s.sparkAt) / SPARK_MS;
    if (k >= 1) {
      sparks.visible = false;
      return;
    }
    const { x, y, z } = s.at;
    for (let i = 0; i < sparks.count; i++) {
      const a = (i / sparks.count) * Math.PI * 2 + (i % 3);
      const r = (0.25 + (i % 4) * 0.13) * (1 - (1 - k) ** 2);
      const up = s.carrier.mouth + (1.1 + (i % 3) * 0.4) * k - 1.5 * k * k;
      m4.makeScale(1 - k, 1 - k, 1 - k).setPosition(x + Math.cos(a) * r, y + up, z + Math.sin(a) * r);
      sparks.setMatrixAt(i, m4);
    }
    sparks.instanceMatrix.needsUpdate = true;
  };

  const drawFlight = (s: Show, ms: number): void => {
    const from = s.at;
    const to = h.avatar();
    const span = FLY_MS * 0.6;
    s.loot.forEach(({ obj }, i) => {
      const k = (ms - flyDelay(i, s.loot.length)) / span;
      obj.visible = k > 0 && k < 1;
      if (!obj.visible) return;
      const e = k * k * (3 - 2 * k);
      const y0 = from.y + s.carrier.mouth;
      obj.position.set(from.x + (to.x - from.x) * e, y0 + (to.y + 0.8 - y0) * e + Math.sin(k * Math.PI) * 0.7, from.z + (to.z - from.z) * e);
      obj.rotation.y = k * 5;
      obj.scale.setScalar(k > 0.75 ? 1 - (k - 0.75) * 2 : 1);
    });
  };

  const update = (now: number): void => {
    clock = now;
    for (const c of row) c.lie(now, h.reduced());
    if (!show && queue.waiting.length === 0 && home.length === 0 && !h.card.shown) return;
    const run = inRun();
    if (run !== null) {
      const away = (r: OpenRequest): boolean => (openedIn.get(r) ?? null) !== run;
      const all = [...queue.waiting, ...queue.folded];
      if (all.some(away)) {
        home.push(...all.filter(away));
        queue = all.filter((r) => !away(r)).reduce(enqueue<OpenRequest>, emptyQueue<OpenRequest>());
      }
    }
    // A card of another place hides and keeps its time until this run is over.
    const busy = h.busy() || (run !== null && (show !== null || h.card.shown) && shownIn !== run);
    h.card.update(now, busy);
    if (!show) {
      const up = nextUp(queue, busy, h.card.shown);
      queue = up.q;
      if (up.item) begin([up.item, ...up.extra], now);
      else if (run === null && home.length > 0 && !busy && !h.card.shown) {
        // The best one gives the show, the others come along on its card.
        const all = home.sort((a, b) => TIER_ORDER.indexOf(b.tier) - TIER_ORDER.indexOf(a.tier));
        home = [];
        begin(all, now);
      }
      if (!show) return;
    }
    const s: Show = show;
    const reduced = h.reduced();
    const tier = s.all[0]!.tier;
    const ms = now - s.start;
    const { phase, k } = phaseAt(tier, ms, reduced);
    if (phase === 'wiggle') return s.carrier.wiggle(ms);
    if (!s.opened) openLid(s, now, reduced);
    s.carrier.open(phase === 'open' ? k : 1);
    drawSparks(s, now);
    if (phase === 'open') return;
    // Leaving the place (a run ends, a door) mid-flight: straight to the card.
    const gone = h.scene() !== s.scene;
    if (phase === 'fly' && !gone) {
      drawFlight(s, k * FLY_MS);
      s.carrier.root.scale.setScalar(TIER_LOOK[tier].scale * (k > 0.7 ? Math.max(0.01, 1 - (k - 0.7) / 0.3) : 1));
      return;
    }
    if (!s.carded) {
      if (busy) {
        if (!reduced) s.carrier.root.visible = false;
        s.loot.forEach((l) => (l.obj.visible = false));
        return;
      }
      s.carded = true;
      h.card.show(s.all);
    }
    if (!reduced || gone || ms > STILL_MS || !h.card.shown) endShow();
  };

  /** A tap skips the wiggle and the lid (the loot still flies). It is never swallowed: play goes on under it. */
  const skip = (): void => {
    if (!show) return;
    const L = TIER_LOOK[show.all[0]!.tier];
    if (clock - show.start < L.wiggleMs + L.openMs) show.start = clock - (L.wiggleMs + L.openMs);
  };
  if (typeof window !== 'undefined') window.addEventListener('pointerdown', skip, { capture: true, passive: true });

  const open = (r: OpenRequest): void => {
    openedIn.set(r, inRun());
    if (r.later) home.push(r);
    else queue = enqueue(queue, r);
  };

  return {
    open,
    /** The player went on (a new cast): the card on screen leaves; what it told is in the bag already. */
    closeCard: (): void => h.card.close(),
    update,
    skip,
    get showing(): boolean {
      return show !== null || h.card.shown;
    },
    get waiting(): number {
      return queue.waiting.length + queue.folded.length + home.length;
    },
    /** DEV HOOK (__ph3d.surprise.test, dev server and local hosts only): opens a made-up container beside the avatar. Look only: nothing is granted. */
    test(tier: SurpriseTier = 'gold', source: SurpriseSourceId = 'mine_pouch', first = false): void {
      const src = getSurpriseSource(source);
      const p = h.avatar();
      const loot = first ? firstSurprise(src.mode).loot : openSurprise({ mode: src.mode, tier }, Math.random);
      open({
        mode: src.mode, tier: first ? 'bronze' : tier, carrier: src.carrier, theme: src.theme, loot, first,
        odds: src.tiers?.[0]?.odds ?? src.outcomes?.boss ?? null,
        had: { seen: (id) => id.length % 2 === 0, owned: (id) => id.length % 3 === 0 },
        at: { x: p.x + 1, y: p.y, z: p.z + 0.4 },
      });
    },
    /** DEV HOOK: the four tiers of one carrier side by side, lying closed; call with null to clear. */
    testRow(carrier: 'pouch' | 'chest' | 'geode' | null = 'chest'): void {
      row.forEach((c) => c.dispose());
      row = [];
      if (!carrier) return;
      const p = h.avatar();
      row = (['bronze', 'silver', 'gold', 'diamond'] as const).map((t, i) => {
        const c = createCarrier3d(carrier, t);
        c.root.position.set(p.x - 1.5 + i, p.y, p.z + 1);
        h.scene().add(c.root);
        return c;
      });
    },
    dispose(): void {
      endShow();
      row.forEach((c) => c.dispose());
      row = [];
      queue = emptyQueue();
      home = [];
      h.card.close();
      if (typeof window !== 'undefined') window.removeEventListener('pointerdown', skip, true);
      sparks.geometry.dispose();
      sparkMat.dispose();
      sparks.dispose();
    },
  };
}
export type Surprise3d = ReturnType<typeof setupSurprise3d>;
