// THE BIG VAULT (30 Dec, owner's own drawing groter-kelder: "the big stair, the big pillars, and your own small character in it"): the cellar with planV 4.
// Blender builds it out of round-edged hewn stones and old timber, lights it with a warm lantern, a cool window and a dim soft sky, and bakes stone,
// shade and light into ONE picture (art-src/blender/build_cellar.py). Here it is drawn unlit: about 1.700 triangles, no lamp of its own. The two real
// lights are for the doll and the player's things only. Where it blocks is a rule (shared room.ts vaultBlockers); this file only draws.
import * as THREE from 'three';
import { VAULT_ARCHES } from '@pixel-hotel/shared';
import { type Box3u, fadeWantedParts } from '../../core/occlusion.ts';
import { retryDownload } from '../../models/retryDownload.ts';

const PARTS = ['floor', 'north', 'west', 'east', 'south', 'stair', 'pillar0', 'pillar1', 'beam', 'worn', 'niche', 'pane', 'wornNiche'] as const;
export type VaultPart = (typeof PARTS)[number];
/** What lies behind a wall: gone while that wall is low (world.ts squashes the near walls), or it would show over its top. */
const BEHIND: Partial<Record<VaultPart, 'north' | 'east'>> = { niche: 'north', wornNiche: 'north', pane: 'east' };
const LOW = 0.6;

/** What hides the doll when the camera turns becomes see-through: its boxes (world units). */
export const TALL: Partial<Record<VaultPart, readonly Box3u[]>> = {
  stair: [{ minX: 0, maxX: 2.7, minY: 0, maxY: 2.6, minZ: 0, maxZ: 6.2 }],
  pillar0: [{ minX: 5.05, maxX: 5.95, minY: 0, maxY: 3, minZ: 3.05, maxZ: 3.95 }],
  pillar1: [{ minX: 12.05, maxX: 12.95, minY: 0, maxY: 3, minZ: 3.05, maxZ: 3.95 }],
  // 0.6 more below and above: the ray starts at the chest, head and legs count too. The second one is the corner piece to the back wall.
  beam: [{ minX: 3.3, maxX: 16, minY: 2.35, maxY: 4, minZ: 3.29, maxZ: 3.71 }, { minX: 3.3, maxX: 3.72, minY: 2.35, maxY: 4, minZ: 0, maxZ: 3.71 }],
};
const SEEN_THROUGH = 0.28;

/** The room's own three lamps (stage.ts): over the stair's foot, the middle and the right half. */
export const VAULT_LAMPS: readonly [number, number][] = [[4.2, 8.2], [8.6, 6], [12.8, 8.4]];

let coming: Promise<Map<VaultPart, THREE.BufferGeometry> & { map?: THREE.Texture }> | null = null;
/** The file and its picture, once for the page. */
export function loadBigVault(): NonNullable<typeof coming> {
  coming ??= retryDownload(async () => {
    const [{ GLTFLoader }, { default: glb }, { default: picture }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('../../../assets/models/cellar.glb?url'), import('../../../assets/models/cellar.webp?url')]);
    const [{ scene }, map] = await Promise.all([new GLTFLoader().loadAsync(glb), new THREE.TextureLoader().loadAsync(picture)]);
    map.colorSpace = THREE.SRGBColorSpace;
    map.flipY = false;
    map.anisotropy = 4;
    const out: Map<VaultPart, THREE.BufferGeometry> & { map?: THREE.Texture } = new Map();
    scene.updateMatrixWorld(true);
    scene.traverse((o) => { if (o instanceof THREE.Mesh) out.set(o.name as VaultPart, o.geometry as THREE.BufferGeometry); });
    out.map = map;
    return out;
  });
  coming.catch(() => { coming = null; });
  return coming;
}

/** The cool beam from the barred window: upright sheets side by side, bright by the pane, gone on the floor. */
function windowBeam(w: number): THREE.Mesh {
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color('#9fc4f2').multiplyScalar(0.16);
  const N = 7;
  for (let i = 0; i < N; i++) {
    const k = i / (N - 1) - 0.5;
    const top = [w - 0.05, 2.82, 3.6 + k * 0.8] as const;
    const low = [w - 0.05, 2.07, 3.6 + k * 0.8] as const;
    const far = [w - 2.85, 0.02, 4.4 + k * 1.36] as const;
    const near = [w - 1.75, 0.02, 4.4 + k * 1.36] as const;
    pos.push(...top, ...low, ...near, ...top, ...near, ...far);
    const s = 0.75 - Math.abs(k);
    for (const e of [1, 1, 0.12, 1, 0.12, 0.05]) col.push(c.r * e * s, c.g * e * s, c.b * e * s);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false }));
  m.raycast = () => {};
  return m;
}

export interface BigVault {
  lights: THREE.PointLight[];
  /** Every frame: what stands between the camera and the doll goes see-through (g = the camera's ground direction). */
  seeThrough(avatar: { x: number; z: number }, g: { x: number; z: number }): void;
}

export function buildBigVault(cols: number, rows: number, worn: boolean, wall: Record<'north' | 'west' | 'east' | 'south', THREE.Group>, group: THREE.Group): BigVault {
  const own = new THREE.Group();
  group.add(own);
  const faded = new Map<VaultPart, { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; on: boolean }>();
  // Dolls, casks and stools still throw a shadow: on a clear sheet just over the floor.
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(cols, rows).rotateX(-Math.PI / 2).translate(cols / 2, 0.013, rows / 2), new THREE.ShadowMaterial({ opacity: 0.42 }));
  shade.receiveShadow = true;
  shade.raycast = () => {};
  const shaft = windowBeam(cols);
  own.add(shade, shaft);
  const behind: { o: THREE.Object3D; of: THREE.Group }[] = [{ o: shaft, of: wall.east }]; // no window in sight = no light falling out of the air
  const lights = [1, 3].map((n) => {
    const l = new THREE.PointLight('#ffb870', 7, 8, 1.3);
    l.position.set(VAULT_ARCHES[n]!, 1.9, 1.4);
    own.add(l);
    return l;
  });
  if (typeof document !== 'undefined' && typeof location !== 'undefined') {
    void loadBigVault().then((file) => {
      const plain = new THREE.MeshBasicMaterial({ map: file.map!, toneMapped: false, fog: false });
      for (const name of PARTS) {
        const g = file.get(name);
        if (!g || (name.startsWith('worn') && !worn)) continue;
        const m = new THREE.Mesh(g, name in TALL ? plain.clone() : plain);
        m.name = `vault:${name}`;
        m.raycast = () => {};
        const back = BEHIND[name];
        (name in wall ? wall[name as keyof typeof wall] : own).add(m);
        if (back) behind.push({ o: m, of: wall[back] });
        if (name in TALL) faded.set(name, { mesh: m, on: false });
      }
    }, () => {}); // no net: the next visit asks again
  }
  return {
    lights,
    seeThrough(avatar, g) {
      for (const b of behind) b.o.visible = b.of.scale.y > LOW;
      for (const [name, f] of faded) {
        const on = fadeWantedParts(f.on, TALL[name]!, avatar, g);
        if (on === f.on) continue;
        f.on = on;
        f.mesh.material.transparent = on;
        f.mesh.material.opacity = on ? SEEN_THROUGH : 1;
        f.mesh.material.depthWrite = !on;
        f.mesh.material.needsUpdate = true;
      }
    },
  };
}
