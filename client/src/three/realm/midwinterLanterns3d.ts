// EV3-1 MIDWINTER LIGHTS in the realm (3D): the three event lanterns near the doorstep (spots and lit state from api.getMidwinter(), the
// rule is shared/src/events/midwinter.ts). Low crystal flowers glow gold when lit.
// Tap one: lit = a toast; out of reach = walk next to it first, then light it (api.lightMidwinterLantern). While the event
// is closed nothing is drawn. Effects Light (Settings) or reduced motion: no point lights and no flicker (only the glowing glass).
import * as THREE from 'three';
import { REALM_GEN_WORLD, paletteColor, standable, topSolid, type GameAPI, type MidwinterView, type PaletteName, type RealmCell, type RealmGrid } from '@pixel-hotel/shared';
import type { Toast } from '../../ui/toast.ts';
import type { Screen } from '../core/input.ts';
import { ball, cyl } from '../kit.ts';

export interface MidwinterLanternHooks {
  api: GameAPI;
  scene: THREE.Scene;
  camera(): THREE.Camera;
  grid(): RealmGrid | null;
  toast: Toast;
  /** Walk to a stand cell; true on arrival. */
  walkArrive(goal: RealmCell): Promise<boolean>;
  /** Face the avatar toward a point (x, z in blocks). */
  faceTo(x: number, z: number): void;
  /** Point lights and flicker allowed (Effects Full and no reduced motion). */
  fancy(): boolean;
  /** The warm lantern colour of the season (palette name). */
  lightColor(): PaletteName;
  /** A lantern was lit (the card may refresh). */
  changed?(): void;
}

interface Lantern {
  group: THREE.Group;
  glass: THREE.MeshStandardMaterial;
  light: THREE.PointLight | null;
  lit: boolean;
  spot: { x: number; z: number };
}

const WORDS: Record<string, string> = {
  closed: 'The Midwinter lanterns wait for the festival.',
  outside: 'Walk onto Your land first.',
  unknown: 'This lantern is not part of the festival.',
};

function buildLantern(glass: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  g.name = 'midwinter-lantern';
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.33;
    const leaf = ball(g, 0.23, i % 2 ? 'forest' : 'pine', Math.sin(a) * 0.21, 0.09, Math.cos(a) * 0.21, 0);
    leaf.scale.set(0.52, 0.35, 1.13);
    leaf.rotation.set(-0.3, a, 0, 'YXZ');
  }
  // Faceted buds, each with a snowy point. The broad glowing centres share one material.
  for (const [x, z, height, radius, lean] of [
    [-0.22, 0.05, 0.31, 0.125, 0.39], [0.2, 0.14, 0.25, 0.13, -0.48], [0, -0.08, 0.48, 0.19, -0.06],
  ] as const) {
    const bud = new THREE.Group();
    bud.position.set(x, 0.06, z);
    bud.rotation.z = lean;
    g.add(bud);
    cyl(bud, radius, radius * 0.56, height, glass, 0, 0, 0, 5);
    cyl(bud, 0, radius, radius * 0.9, 'white', 0, height, 0, 5);
  }
  return g;
}

export function midwinterLightLine(lit: number, total: number): string {
  const next = lit >= total ? 'Task complete! Check Menu > Midwinter.' : 'Tap another blue crystal flower.';
  return `Midwinter lights ${lit} of ${total}. ${next}`;
}

export function createMidwinterLanterns3d(h: MidwinterLanternHooks) {
  const lanterns: Lantern[] = [];
  const ray = new THREE.Raycaster();
  // An interrupted walk never resolves. A new press must always be able to take over.
  let intent = 0;
  let view: MidwinterView | null = null;

  function clear(): void {
    intent++;
    for (const l of lanterns) {
      h.scene.remove(l.group);
      l.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      l.glass.dispose();
    }
    lanterns.length = 0;
  }

  function setLit(l: Lantern, lit: boolean): void {
    l.lit = lit;
    const warm = paletteColor(h.lightColor());
    l.glass.color.set(lit ? warm : paletteColor('sky'));
    l.glass.emissive.set(lit ? warm : paletteColor('cyan'));
    l.glass.emissiveIntensity = lit ? 1.6 : 0.3;
    if (lit && h.fancy() && !l.light) {
      l.light = new THREE.PointLight(warm, 4, 6, 1.6);
      l.light.position.set(0, 0.62, 0);
      l.group.add(l.light);
    }
    if ((!lit || !h.fancy()) && l.light) {
      l.group.remove(l.light);
      l.light = null;
    }
  }

  /** The ground y of a lantern column (the top solid block + 1). */
  function groundY(g: RealmGrid, x: number, z: number): number {
    return topSolid(g, x, z) + 1;
  }

  /** Re-reads the event and (re)places the lanterns on the current land. */
  async function sync(): Promise<void> {
    view = await h.api.getMidwinter();
    const g = h.grid();
    if (!view.open || !g || g.gen === REALM_GEN_WORLD) { // OWN WORLDS: the festival is at home
      clear();
      return;
    }
    if (lanterns.length !== view.lanterns.length) {
      clear();
      for (const s of view.lanterns) {
        const glass = new THREE.MeshStandardMaterial({ roughness: 0.4 });
        const group = buildLantern(glass);
        h.scene.add(group);
        lanterns.push({ group, glass, light: null, lit: false, spot: { x: s.x, z: s.z } });
      }
    }
    view.lanterns.forEach((s, i) => {
      const l = lanterns[i]!;
      l.spot = { x: s.x, z: s.z };
      l.group.position.set(s.x + 0.5, groundY(g, s.x, s.z), s.z + 0.5);
      setLit(l, s.lit);
    });
  }

  /** A stand cell next to the lantern column (a free cell with a solid one under it), nearest first. */
  function standBeside(g: RealmGrid, s: { x: number; z: number }): RealmCell | null {
    for (const [dx, dz] of [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
      const x = s.x + dx;
      const z = s.z + dz;
      const y = topSolid(g, x, z) + 1;
      if (y > 0 && standable(g, x, y, z)) return { x, y, z };
    }
    return null;
  }

  async function light(i: number, retry: boolean, request: number): Promise<void> {
    const l = lanterns[i];
    if (!l) return;
    if (l.lit) {
      h.toast(midwinterLightLine(lanterns.filter((lamp) => lamp.lit).length, lanterns.length));
      return;
    }
    const r = await h.api.lightMidwinterLantern(i);
    if (lanterns[i] !== l) return;
    if (r.ok) {
      h.faceTo(l.spot.x + 0.5, l.spot.z + 0.5);
      setLit(l, true);
      h.toast(midwinterLightLine(r.lit, lanterns.length));
      h.changed?.();
      return;
    }
    if (request !== intent) return;
    if (r.problem === 'lit') {
      setLit(l, true);
      h.toast(midwinterLightLine(lanterns.filter((lamp) => lamp.lit).length, lanterns.length));
      return;
    }
    if (r.problem === 'reach' && retry) {
      const g = h.grid();
      const goal = g ? standBeside(g, l.spot) : null;
      const arrived = goal && await h.walkArrive(goal);
      if (request !== intent) return;
      if (arrived) return light(i, false, request);
      h.toast('Walk up to the lantern to light it.');
      return;
    }
    h.toast(WORDS[r.problem] ?? 'Walk up to the lantern to light it.');
  }

  return {
    sync,
    /** A press on a lantern lights it (true = the press is taken). */
    press(at: Screen, block: RealmCell | null, forgive = false): boolean {
      if (lanterns.length === 0) return false;
      let i = -1;
      if (!forgive) {
        ray.setFromCamera(new THREE.Vector2((at.x / innerWidth) * 2 - 1, -(at.y / innerHeight) * 2 + 1), h.camera());
        // Use the same visible cell as the block picker, so cut-away blocks stay transparent.
        let nearest = Infinity;
        if (block) {
          const min = new THREE.Vector3(block.x, block.y, block.z);
          const box = new THREE.Box3(min, min.clone().addScalar(1));
          const face = ray.ray.intersectBox(box, new THREE.Vector3());
          if (face) nearest = ray.ray.origin.distanceTo(face);
        }
        lanterns.forEach((lamp, index) => {
          const hit = ray.intersectObject(lamp.group, true)[0];
          if (hit && hit.distance < nearest) {
            nearest = hit.distance;
            i = index;
          }
        });
      } else {
        let nearest = 22;
        lanterns.forEach((lamp, index) => {
          const point = lamp.group.position.clone();
          point.y += 0.3;
          point.project(h.camera());
          if (Math.abs(point.z) > 1) return;
          const d = Math.hypot((point.x + 1) * innerWidth / 2 - at.x, (1 - point.y) * innerHeight / 2 - at.y);
          if (d < nearest) {
            nearest = d;
            i = index;
          }
        });
      }
      if (i < 0) return false;
      void light(i, true, ++intent);
      return true;
    },
    /** A soft flicker of the lit lights (only with fancy effects). */
    update(t: number): void {
      if (!h.fancy()) return;
      lanterns.forEach((l, i) => {
        if (l.light) l.light.intensity = 4 * (0.9 + 0.1 * Math.sin(t * 7.3 + i * 2.1) * Math.sin(t * 3.1 + i));
      });
    },
    reset: clear,
    /** For the e2e hook. */
    get list(): { x: number; z: number; lit: boolean; y: number }[] {
      return lanterns.map((l) => ({ ...l.spot, lit: l.lit, y: l.group.position.y }));
    },
    get open(): boolean {
      return view?.open ?? false;
    },
  };
}

export type MidwinterLanterns3d = ReturnType<typeof createMidwinterLanterns3d>;
