// THE CASTLE (29 Dec 2026; the owner on the sheet kasteel-voorstel.png: "that castle has become beautiful"): gatehouse, keep, round towers and the walls with
// their covered walk under slate. One file (art-src/blender/build_castle.py makes it) with one picture; here its pieces get their place, are joined into a
// few meshes that are culled apart, and get one material that knows three things: the lit panes, midwinter's snow and the sinking castle side.
// Until the file is in, a plain stone stand-in keeps the north closed. Looks only, no rules here.
import * as THREE from 'three';
import { ROOF_HUES, type RoofHue } from '@pixel-hotel/shared';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { retryDownload } from '../models/retryDownload.ts';
import { cutShadow, painted } from '../nature/paint3d.ts';
import { CASTLE, ring } from './buildingParts3d.ts';
import { dropNorthBacks } from './northBacks.ts';
import { bakedNorth, bakeParts, freeTemplate, joinBaked } from './squareBake.ts';
import { shell } from './townPieces3d.ts';

/** The pieces in the file. */
export const CASTLE_PIECES = ['poort', 'burcht', 'toren', 'toren_ver', 'muur_west', 'muur_oost', 'muur_achter', 'voet', 'poort_ver', 'burcht_ver'] as const;
export type CastlePiece = (typeof CASTLE_PIECES)[number];
export interface CastleFile { geo: Record<CastlePiece, THREE.BufferGeometry>; map: THREE.Texture | null }

interface Place { piece: CastlePiece; x: number; z: number; k?: number; turn?: number }
/** The meshes and what stands in each. The walls carry their own x (the file is made for the 48-wide town with its gate at 24). */
export const CASTLE_PLACES: Readonly<Record<string, readonly Place[]>> = {
  'castle-gate-west': [{ piece: 'poort', x: 24, z: -0.35 }, { piece: 'muur_west', x: 0, z: -0.5 }],
  'castle-west-tower': [{ piece: 'toren', x: -1.6, z: -0.6 }], // apart: a phone at the gate never sees it (it pays for the Grand Hotel)
  'castle-east': [{ piece: 'muur_oost', x: 0, z: -0.5 }, { piece: 'toren', x: 49.6, z: -0.6, turn: 0.8 }],
  'castle-keep': [{ piece: 'burcht', x: 24.77, z: -6.9 }, { piece: 'toren_ver', x: 19.5, z: -9.1, k: 1.29, turn: 0.4 }],
  'castle-far-west': [-4, 12].map((x) => ({ piece: 'toren_ver', x, z: -16.3 })),
  'castle-far-east': [{ piece: 'muur_achter', x: 0, z: -16.3 }, ...[36, 52].map((x) => ({ piece: 'toren_ver', x, z: -16.3 }) as const)],
};
/** The gate, the keep and the walls beside them have a light twin (ONE mesh for all) for a phone that is zoomed out: there a window is a few pixels wide. */
const TWIN: readonly Place[] = [{ piece: 'poort_ver', x: 24, z: -0.35 }, { piece: 'muur_west', x: 0, z: -0.5 }, { piece: 'muur_oost', x: 0, z: -0.5 }, ...[-1.6, 49.6].map((x) => ({ piece: 'toren_ver', x, z: -0.6, k: 1.14 }) as const), { piece: 'burcht_ver', x: 24.77, z: -6.9 }, { piece: 'toren_ver', x: 19.5, z: -9.1, k: 1.29, turn: 0.4 }];
const TWIN_OF = ['castle-gate-west', 'castle-west-tower', 'castle-east', 'castle-keep'];
/** An upright screen below this zoom (play is 1) draws the twin; it goes again a little above it, so a pinch at the edge does not flicker. */
export const TWIN_ZOOM = 0.76;
/** What is left standing while the castle is sunk: the low whole wall with the round feet of the towers. */
const FOOT: Place = { piece: 'voet', x: 0, z: -0.5 };
/** Only what stands at the town throws a shadow: the keep's would fall behind the wall, away from the town. */
const CASTS = new Set(['castle-gate-west', 'castle-west-tower', 'castle-east']);
/** What a lit pane burns at by day and at night (the picture is bright orange by itself already). */
const PANE_DAY = 0.22;
const PANE_NIGHT = 0.9;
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

/** The height the castle is cut at now, and how bright its panes burn: one castle stands at a time, so its materials live as long as the page. */
const fall = { value: 99 };
const panes = { value: PANE_DAY };
/** The shadow of what sinks (also the hotel's). */
export const castleShadow = cutShadow('vCutP.y > uCut', 'castle', fall);
const kept = new Map<string, [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial]>();
/** The sinking walls' material and the foot's. The hotel beside the gate wears them too, with its own picture and `glow` = its door's light: GLSL that
 * may add to totalEmissiveRadiance (casC = the picture's colour, casPane = a lit pane, vCasP = the place in the town). */
export function castleMaterials(map: THREE.Texture | null, snow: THREE.Color | null, glow = '', roof: RoofHue = 'slate'): [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial] {
  const key = `${snow ? 1 : 0}:${roof}:${glow}`;
  let m = kept.get(key);
  if (!m) kept.set(key, (m = [castleMaterial(map, fall, snow, glow, roof), castleMaterial(map, { value: 99 }, snow, glow, roof)]));
  return m;
}

/** The castle's material. `fall` = the height it is cut at now. Panes: the orange of a lit window burns by itself, as the houses' windows do. Snow lies on
 * every face that looks up; the edges of the rows of slate stay bare and show through a little. */
function castleMaterial(map: THREE.Texture | null, fall: { value: number }, snow: THREE.Color | null, glow: string, roof: RoofHue): THREE.MeshStandardMaterial {
  // Both sides: the backs are left out (northBacks.ts), so at the edge of the turn you meet the inside of the front wall, not a hole.
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uFall = fall;
    s.uniforms.uPane = panes;
    s.uniforms.uRoof = { value: new THREE.Color(ROOF_HUES[roof]) };
    s.uniforms.uSnow = { value: snow ?? new THREE.Color() };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCasP;\nvarying vec3 vCasN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCasP = (modelMatrix * vec4(position, 1.0)).xyz;\nvCasN = mat3(modelMatrix) * normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCasP;\nvarying vec3 vCasN;\nuniform float uFall;\nuniform float uPane;\nuniform vec3 uRoof;\nuniform vec3 uSnow;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        if (vCasP.y > uFall) discard;
        vec3 casC = diffuseColor.rgb;
        float casPane = smoothstep(0.22, 0.4, casC.r) * smoothstep(0.05, 0.1, casC.g / max(casC.r, 0.001)) * (1.0 - smoothstep(0.07, 0.13, casC.b / max(casC.r, 0.001)));
        // The roofs wear the town's own hue (shared config/roofs.ts): the picture's blue or teal slates keep only their light and dark.
        float casRoof = smoothstep(1.4, 2.2, casC.b / max(casC.r, 0.004));
        diffuseColor.rgb = mix(diffuseColor.rgb, uRoof * clamp(dot(casC, vec3(0.2126, 0.7152, 0.0722)) / 0.125, 0.3, 1.35), casRoof);
        ${snow ? `{
          vec3 face = normalize(cross(dFdx(vCasP), dFdy(vCasP))); // the face's own slope: the file's normals are rounded over the rows of slate
          float up = abs(face.y);
          float lie = smoothstep(0.3, 0.38, up) * step(0.0, normalize(vCasN).y + 0.35) * (1.0 - casPane);
          float ribs = 0.88 + 0.26 * clamp(dot(casC, vec3(0.33)) * 3.0, 0.0, 0.46);
          diffuseColor.rgb = mix(diffuseColor.rgb, uSnow * ribs, lie * 0.94);
        }` : ''}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += casC * casPane * uPane;\n' + glow);
  };
  m.customProgramCacheKey = () => `castle2:${snow ? 1 : 0}:${glow}`;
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
  ring(t, 0, 7.2, 3.6, CASTLE.slate(), gateX, 6.4, -6.9, 'tiles', 4).scale.z = 0.56;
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
  /** The same, one mesh per frame: on a weak phone the whole castle at once would be a hitch. */
  arriveSlowly(file: CastleFile): Promise<void>;
  /** How dark the town is (0 day .. 1 night; null = no clock): the panes burn low by day, as every window here does. */
  light(dark: number | null): void;
  /** How far the castle side has sunk (1 = whole, 0 = down to its foot). */
  sink(whole: number): void;
  /** After the box cull of this frame: what has sunk away is not drawn at all. */
  afterCull(camera?: THREE.Camera): void;
}

export function buildCastleModel(group: THREE.Group, at: { gateX: number; w: number; snow: THREE.Color | null }, cull: (o: THREE.Object3D) => void): CastleModel {
  const plain = standIn(at.gateX, at.w);
  if (plain) group.add(plain);
  fall.value = 99;
  const parts: THREE.Mesh[] = [];
  let twin: THREE.Mesh | null = null;
  let small = false;
  let foot: THREE.Mesh | null = null;
  let whole = 1;
  let here = false;
  let building: Promise<void> | null = null;
  /** Builds the castle mesh by mesh (each still hidden), then swaps it for the plain one in one go. */
  function* steps(file: CastleFile): Generator<void> {
    if (here) return;
    here = true;
    const [cut, whole99] = castleMaterials(file.map, at.snow);
    const made: THREE.Mesh[] = [];
    const add = (name: string, geo: THREE.BufferGeometry, m: THREE.Material, casts = CASTS.has(name)): THREE.Mesh => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.name = name;
      mesh.castShadow = casts;
      mesh.receiveShadow = true;
      if (m === cut) mesh.customDepthMaterial = castleShadow;
      made.push(mesh);
      return mesh;
    };
    for (const [name, places] of Object.entries(CASTLE_PLACES)) {
      parts.push(add(name, join(file, places), cut));
      yield;
    }
    twin = add('castle-small', join(file, TWIN), cut, true);
    yield;
    foot = add('castle-foot', join(file, [FOOT]), whole99);
    plain?.removeFromParent();
    plain?.geometry.dispose();
    for (const m of made) {
      group.add(m);
      cull(m);
    }
    model.afterCull();
  }
  const model: CastleModel = {
    arrive(file) {
      for (const _ of steps(file));
    },
    arriveSlowly(file) {
      return (building ??= (async () => {
        for (const _ of steps(file)) await new Promise((r) => requestAnimationFrame(r));
      })());
    },
    light(dark) {
      panes.value = PANE_DAY + (PANE_NIGHT - PANE_DAY) * (dark ?? 0);
    },
    sink(k) {
      whole = k;
      fall.value = k >= 1 ? 99 : k * CASTLE_TOP;
    },
    afterCull(camera) {
      const c = camera as THREE.OrthographicCamera | undefined;
      if (c?.isOrthographicCamera) small = c.right < c.top && c.zoom < TWIN_ZOOM * (small ? 1.06 : 1);
      if (twin) {
        const near = parts.filter((m) => TWIN_OF.includes(m.name));
        twin.visible = small && whole >= 0.02 && near.some((m) => m.visible);
        if (small) for (const m of near) m.visible = false;
      }
      if (whole < 0.02) for (const m of parts) m.visible = false;
      if (foot && whole >= 1) foot.visible = false; // it stands inside the walls: nobody can see it
    },
  };
  return model;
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
