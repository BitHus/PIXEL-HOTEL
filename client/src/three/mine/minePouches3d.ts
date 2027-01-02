// SURPRISE LADDER V3: the closed loot pouches lying in the mine (rules: shared dungeon/minePouch.ts). One carrier model per pouch
// (fx/surpriseCarrier3d.ts, its tier look): it waits inside the rock until the pickaxe lands, hops out like the ore (fx/lootPop.ts) and
// lies there with its glint. R21-CHEST-1c: the mine chest of a vault (GroundPouch.chest) is the chest model, standing in the open vault.
// A picked up one flies closed to the doll (SAVE 95: into the bag, opened later out of it).
import * as THREE from 'three';
import { DUNGEON_BLOCK, SURPRISE_TIER_RANK, type DungeonRun, type GroundPouch } from '@pixel-hotel/shared';
import { TIER_LOOK } from '../fx/surpriseOpen.ts';
import { lootPop } from '../fx/lootPop.ts';
import { type Carrier3d, createCarrier3d } from '../fx/surpriseCarrier3d.ts';

const U = DUNGEON_BLOCK;
/** The flight into the bag (s). */
const FLY_S = 0.32;

interface View {
  carrier: Carrier3d;
  /** s, the mine's clock. */
  born: number;
  fromH: number;
}

export class MinePouches3d {
  private readonly views = new Map<number, View>();
  private readonly flying = new Set<{ carrier: Carrier3d; from: THREE.Vector3; scale: number; at: number }>();
  private readonly held = new Map<number, { until: number; fromH: number }>();

  constructor(private readonly parent: THREE.Object3D) {}

  /** Pouch `id` stays in its rock until `until` (s), then hops out from `fromH` units high (under 0 = no hop: the vault's chest just stands there). */
  hold(id: number, until: number, fromH: number): void {
    this.held.set(id, { until, fromH });
  }

  clear(): void {
    for (const v of this.views.values()) v.carrier.dispose();
    for (const f of this.flying) f.carrier.dispose();
    this.flying.clear();
    this.views.clear();
    this.held.clear();
  }

  /** The closed pouch drawn nearest a screen point within `px` (CSS px), or null. */
  at(run: DungeonRun, toScreen: (p: THREE.Vector3) => { x: number; y: number }, at: { x: number; y: number }, px: number): GroundPouch | null {
    let best: GroundPouch | null = null;
    let bestD = px;
    for (const p of run.pouches?.ground ?? []) {
      if (!this.views.get(p.id)?.carrier.root.visible) continue;
      const s = toScreen(new THREE.Vector3(p.x / U, 0.25, p.y / U));
      const d = Math.hypot(s.x - at.x, s.y - at.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  /** Per frame; `t` in s, `seen` = the cells the player has seen. */
  update(run: DungeonRun, t: number, seen: ReadonlySet<number>, reduced: boolean): void {
    const ground = run.pouches?.ground ?? [];
    for (const [id, v] of this.views) {
      if (ground.some((p) => p.id === id)) continue;
      this.views.delete(id);
      const root = v.carrier.root;
      if (reduced || !root.visible) v.carrier.dispose();
      else this.flying.add({ carrier: v.carrier, from: root.position.clone(), scale: root.scale.x, at: t });
    }
    for (const f of this.flying) {
      const k = (t - f.at) / FLY_S;
      if (k >= 1) {
        f.carrier.dispose();
        this.flying.delete(f);
        continue;
      }
      const e = k * k * (3 - 2 * k);
      const { from } = f;
      f.carrier.root.position.set(from.x + (run.player.x / U - from.x) * e, from.y + (0.8 - from.y) * e + Math.sin(k * Math.PI) * 0.5, from.z + (run.player.y / U - from.z) * e);
      f.carrier.root.scale.setScalar(f.scale * (k > 0.6 ? 1 - (k - 0.6) * 1.9 : 1));
    }
    for (const p of ground) {
      let v = this.views.get(p.id);
      if (!v) {
        const hold = this.held.get(p.id);
        this.held.delete(p.id);
        // No hold = a saved visit that came back: it just lies there.
        v = { carrier: createCarrier3d(p.chest ? 'chest' : 'pouch', p.tier), born: hold?.until ?? -Infinity, fromH: hold?.fromH ?? 0 };
        this.views.set(p.id, v);
        this.parent.add(v.carrier.root);
      }
      const age = t - v.born;
      const root = v.carrier.root;
      root.visible = age >= 0 && seen.has(Math.floor(p.y / U) * run.map.cols + Math.floor(p.x / U));
      if (!root.visible) continue;
      const pop = v.fromH < 0 ? { lift: 0, scale: 1 } : lootPop(age, SURPRISE_TIER_RANK[p.tier], v.fromH, reduced);
      root.position.set(p.x / U, pop.lift, p.y / U);
      root.scale.setScalar(TIER_LOOK[p.tier].scale * pop.scale);
      v.carrier.lie(t * 1000, reduced);
    }
  }
}
