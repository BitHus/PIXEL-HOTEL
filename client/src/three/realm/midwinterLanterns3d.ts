// EV3-1 MIDWINTER LIGHTS in the realm (3D): the three event lanterns near the doorstep (spots and lit state from api.getMidwinter(), the
// rule is shared/src/events/midwinter.ts). Code-drawn: an oak post, an iron cap, a lantern box with a glass that glows warm once lit and a
// little snow cap. Tap one: lit = a toast; out of reach = walk next to it first, then light it (api.lightMidwinterLantern). While the event
// is closed nothing is drawn. Effects Light (Settings) or reduced motion: no point lights and no flicker (only the glowing glass).
import * as THREE from 'three';
import { paletteColor, standable, topSolid, type GameAPI, type MidwinterView, type PaletteName, type RealmCell, type RealmGrid } from '@pixel-hotel/shared';
import type { Toast } from '../../ui/toast.ts';
import type { Screen } from '../core/input.ts';
import { box, cyl, mat } from '../kit.ts';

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
  outside: 'Walk into your realm first.',
  unknown: 'This lantern is not part of the festival.',
};

function buildLantern(glass: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  g.name = 'midwinter-lantern';
  box(g, 0.12, 1.25, 0.12, 'oak', 0, 0, 0, 0.02);
  box(g, 0.34, 0.06, 0.34, 'walnut', 0, 0, 0, 0.02); // foot
  box(g, 0.3, 0.06, 0.3, 'night', 0, 1.25, 0, 0.02); // bottom plate
  box(g, 0.24, 0.3, 0.24, glass, 0, 1.31, 0, 0.03);
  for (const [x, z] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]] as const) box(g, 0.04, 0.3, 0.04, 'night', x, 1.31, z, 0.01);
  cyl(g, 0.04, 0.22, 0.12, 'night', 0, 1.61, 0, 8); // cap
  box(g, 0.26, 0.05, 0.26, 'white', 0, 1.7, 0, 0.02); // snow on the cap
  ball(g);
  return g;
}

/** The little ring on top (a hanger). */
function ball(g: THREE.Group): void {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.015, 6, 10), mat('night'));
  ring.position.set(0, 1.78, 0);
  g.add(ring);
}

export function createMidwinterLanterns3d(h: MidwinterLanternHooks) {
  const lanterns: Lantern[] = [];
  const ray = new THREE.Raycaster();
  let busy = false;
  let view: MidwinterView | null = null;

  function clear(): void {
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
    l.glass.color.set(lit ? warm : '#8b9bb4');
    l.glass.emissive.set(lit ? warm : '#000000');
    l.glass.emissiveIntensity = lit ? 1.6 : 0;
    if (lit && h.fancy() && !l.light) {
      l.light = new THREE.PointLight(warm, 4, 6, 1.6);
      l.light.position.set(0, 1.45, 0);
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
    if (!view.open || !g) {
      clear();
      return;
    }
    if (lanterns.length !== view.lanterns.length) {
      clear();
      for (const s of view.lanterns) {
        const glass = new THREE.MeshStandardMaterial({ color: '#8b9bb4', roughness: 0.4 });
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

  async function light(i: number, retry: boolean): Promise<void> {
    const l = lanterns[i];
    if (!l) return;
    if (l.lit) {
      h.toast('This lantern already glows.');
      return;
    }
    const r = await h.api.lightMidwinterLantern(i);
    if (r.ok) {
      h.faceTo(l.spot.x + 0.5, l.spot.z + 0.5);
      setLit(l, true);
      h.toast(r.lit >= lanterns.length ? 'All three Midwinter lanterns glow. See the Midwinter card in the Menu.' : `A Midwinter lantern glows (${r.lit} of ${lanterns.length}).`);
      h.changed?.();
      return;
    }
    if (r.problem === 'lit') return setLit(l, true);
    if (r.problem === 'reach' && retry) {
      const g = h.grid();
      const goal = g ? standBeside(g, l.spot) : null;
      if (goal && (await h.walkArrive(goal))) return light(i, false);
      h.toast('Walk up to the lantern to light it.');
      return;
    }
    h.toast(WORDS[r.problem] ?? 'Walk up to the lantern to light it.');
  }

  return {
    sync,
    /** A press on a lantern lights it (true = the press is taken). */
    press(at: Screen): boolean {
      if (lanterns.length === 0 || busy) return false;
      ray.setFromCamera(new THREE.Vector2((at.x / innerWidth) * 2 - 1, -(at.y / innerHeight) * 2 + 1), h.camera());
      const i = lanterns.findIndex((l) => ray.intersectObject(l.group, true).length > 0);
      if (i < 0) return false;
      busy = true;
      void light(i, true).finally(() => (busy = false));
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
