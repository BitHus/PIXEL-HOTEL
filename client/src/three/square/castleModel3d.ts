// THE CASTLE (29 Dec 2026; the owner on the sheet kasteel-voorstel.png: "that castle has become beautiful"): gatehouse, keep, round towers and the walls with
// their covered walk under slate. One file (art-src/blender/build_castle.py makes it) with one picture; here its pieces get their place, are joined into a
// few meshes that are culled apart, and get one material that knows three things: the lit panes, midwinter's snow and the sinking castle side.
// Until the file is in, a plain stone stand-in keeps the north closed. Looks only, no rules here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { retryDownload } from '../models/retryDownload.ts';
import { painted } from '../nature/paint3d.ts';
import { CASTLE, ring } from './buildingParts3d.ts';
import { dropNorthBacks } from './northBacks.ts';
import { bakedNorth, bakeParts, freeTemplate, joinBaked } from './squareBake.ts';
import { shell } from './townPieces3d.ts';

/** The pieces in the file. */
export const CASTLE_PIECES = ['poort', 'burcht', 'toren', 'toren_ver', 'muur_west', 'muur_oost', 'muur_achter', 'voet'] as const;
export type CastlePiece = (typeof CASTLE_PIECES)[number];
export interface CastleFile { geo: Record<CastlePiece, THREE.BufferGeometry>; map: THREE.Texture | null }

interface Place { piece: CastlePiece; x: number; z: number; k?: number; turn?: number }
/** The meshes and what stands in each. The walls carry their own x (the file is made for the 48-wide town with its gate at 24). */
export const CASTLE_PLACES: Readonly<Record<string, readonly Place[]>> = {
  'castle-west': [{ piece: 'muur_west', x: 0, z: -0.5 }, { piece: 'toren', x: -1.6, z: -0.6 }],
  'castle-gate': [{ piece: 'poort', x: 24, z: -0.35 }],
  'castle-east': [{ piece: 'muur_oost', x: 0, z: -0.5 }, { piece: 'toren', x: 49.6, z: -0.6, turn: 0.8 }],
  'castle-keep': [{ piece: 'burcht', x: 24.77, z: -6.9 }, { piece: 'toren', x: 19.5, z: -9.1, k: 1.12, turn: 0.4 }],
  'castle-far': [{ piece: 'muur_achter', x: 0, z: -16.3 }, ...[-4, 12, 36, 52].map((x) => ({ piece: 'toren_ver', x, z: -16.3 }) as const)],
};
/** What is left standing while the castle is sunk: the low whole wall with the round feet of the towers. */
const FOOT: Place = { piece: 'voet', x: 0, z: -0.5 };
/** Only what stands at the town throws a shadow: the keep's would fall behind the wall, away from the town. */
const CASTS = new Set(['castle-west', 'castle-gate', 'castle-east']);
/** Over the top of the highest roof (the keep's tower, 11.8). */
export const CASTLE_TOP = 12.6;

function join(file: CastleFile, places: readonly Place[]): THREE.BufferGeometry {
  const m = new THREE.Matrix4();
  const one = (p: Place): THREE.BufferGeometry => file.geo[p.piece].clone().applyMatrix4(m.compose(new THREE.Vector3(p.x, 0, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.turn ?? 0), new THREE.Vector3().setScalar(p.k ?? 1)));
  const all = places.map(one);
  const g = places[0] === FOOT ? mergeGeometries(all, false)! : dropNorthBacks(mergeGeometries(all, false)!, 2);
  for (const x of all) x.dispose();
  g.computeBoundingSphere();
  return g;
}

/** The castle's material. `fall` = the height it is cut at now. Panes: the orange of a lit window burns by itself, as the houses' windows do. Snow lies on
 * every face that looks up; the edges of the rows of slate stay bare and show through a little. The hotel beside it wears it too: `glow` = its own
 * light, GLSL that may add to totalEmissiveRadiance (casC = the picture's colour, vCasP = the place in the town). */
export function castleMaterial(map: THREE.Texture | null, fall: { value: number }, snow: boolean, glow = ''): THREE.MeshStandardMaterial {
  // Both sides: the backs are left out (northBacks.ts), so at the edge of the turn you meet the inside of the front wall, not a hole.
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uFall = fall;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCasP;\nvarying vec3 vCasN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCasP = (modelMatrix * vec4(position, 1.0)).xyz;\nvCasN = mat3(modelMatrix) * normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCasP;\nvarying vec3 vCasN;\nuniform float uFall;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        if (vCasP.y > uFall) discard;
        vec3 casC = diffuseColor.rgb;
        float casPane = smoothstep(0.22, 0.4, casC.r) * smoothstep(0.05, 0.1, casC.g / max(casC.r, 0.001)) * (1.0 - smoothstep(0.07, 0.13, casC.b / max(casC.r, 0.001)));
        ${snow ? `{
          vec3 face = normalize(cross(dFdx(vCasP), dFdy(vCasP))); // the face's own slope: the file's normals are rounded over the rows of slate
          float up = abs(face.y);
          float lie = smoothstep(0.3, 0.38, up) * step(0.0, normalize(vCasN).y + 0.35) * (1.0 - casPane);
          float ribs = 0.86 + 0.3 * clamp(dot(casC, vec3(0.33)) * 3.0, 0.0, 0.46);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.66, 0.73, 0.82) * ribs, lie * 0.94);
        }` : ''}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += casC * casPane * 0.85;\n' + glow);
  };
  m.customProgramCacheKey = () => `castle1:${snow ? 1 : 0}:${glow}`;
  return m;
}

/** The plain castle until the file is in: walls, gate towers and keep as bare shapes (it also stays when there is no net). */
function standIn(gateX: number, w: number): THREE.Mesh | null {
  const t = new THREE.Group();
  const stone = CASTLE.stone();
  const wall = (x0: number, x1: number, z: number): void => void painted(shell(t, x1 - x0, 3.3, 0.9, stone, (x0 + x1) / 2, 0, z), 'stone');
  const tower = (x: number, z: number, r: number, h: number, roof: number): void => {
    ring(t, r, r, h, stone, x, 0, z, 'stone');
    ring(t, 0, r + 0.4, roof, CASTLE.slate(), x, h, z, 'tiles');
  };
  wall(-1.6, gateX - 2, -0.6);
  wall(gateX + 2, w + 1.6, -0.6);
  wall(-4, w + 4, -16.3);
  for (const x of [-1.6, w + 1.6]) tower(x, -0.6, 1.4, 4.6, 2.6);
  for (const s of [-1, 1]) tower(gateX + s * 2.37, -0.35, 1.1, 4.4, 2.5);
  painted(shell(t, 9.4, 6.4, 5, stone, gateX, 0, -6.9), 'stone');
  const b = bakeParts(t);
  freeTemplate(t);
  b.glow?.dispose();
  const geo = joinBaked(b.solid.map((x) => x.geo));
  if (!geo) return null;
  const m = new THREE.Mesh(geo, bakedNorth);
  m.name = 'castle-stand-in';
  return m;
}

export interface CastleModel {
  /** The file is in: the real castle steps in for the plain one. */
  arrive(file: CastleFile): void;
  /** How far the castle side has sunk (1 = whole, 0 = down to its foot). */
  sink(whole: number): void;
  /** After the box cull of this frame: what has sunk away is not drawn at all. */
  afterCull(): void;
}

export function buildCastleModel(group: THREE.Group, at: { gateX: number; w: number; snow: boolean }, cull: (o: THREE.Object3D) => void): CastleModel {
  const plain = standIn(at.gateX, at.w);
  if (plain) group.add(plain);
  const fall = { value: 99 };
  const parts: THREE.Mesh[] = [];
  let foot: THREE.Mesh | null = null;
  let whole = 1;
  let here = false;
  return {
    arrive(file) {
      if (here) return;
      here = true;
      plain?.removeFromParent();
      plain?.geometry.dispose();
      const cut = castleMaterial(file.map, fall, at.snow);
      const add = (name: string, geo: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh => {
        const mesh = new THREE.Mesh(geo, m);
        mesh.name = name;
        mesh.castShadow = CASTS.has(name);
        mesh.receiveShadow = true;
        group.add(mesh);
        cull(mesh);
        return mesh;
      };
      for (const [name, places] of Object.entries(CASTLE_PLACES)) parts.push(add(name, join(file, places), cut));
      foot = add('castle-foot', join(file, [FOOT]), castleMaterial(file.map, { value: 99 }, at.snow));
      this.afterCull();
    },
    sink(k) {
      whole = k;
      fall.value = k >= 1 ? 99 : k * CASTLE_TOP;
    },
    afterCull() {
      if (whole < 0.02) for (const m of parts) m.visible = false;
      if (foot && whole >= 1) foot.visible = false; // it stands inside the walls: nobody can see it
    },
  };
}

// ---- The file ----------------------------------------------------------------------------------------------------------------------------

/** The pieces out of the loaded scene (also for the tests, which read the file themselves). */
export function castlePieces(scene: THREE.Object3D): CastleFile {
  const geo = {} as Record<CastlePiece, THREE.BufferGeometry>;
  let map: THREE.Texture | null = null;
  for (const n of CASTLE_PIECES) {
    const m = scene.getObjectByName(n) as THREE.Mesh | undefined;
    if (!m?.isMesh) throw new Error(`castle.glb has no ${n}`);
    geo[n] = m.geometry;
    map ??= (m.material as THREE.MeshStandardMaterial).map;
  }
  if (map) map.anisotropy = 4;
  return { geo, map };
}

let coming: Promise<CastleFile> | null = null;
/** The file, once for the page (its picture and pieces are kept for the next visit). A load that failed may be tried again. */
export function loadCastle(): Promise<CastleFile> {
  coming ??= retryDownload(async () => {
    const [{ GLTFLoader }, { default: url }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('../../assets/models/castle.glb?url')]);
    return castlePieces((await new GLTFLoader().loadAsync(url)).scene);
  });
  coming.catch(() => { coming = null; });
  return coming;
}
