// THE GRAND HOTEL (29 Dec 2026; the owner on the sheet hotel-voorstel.png: "they all look good"): a timbered guest house against the castle wall, beside the
// gate. One file with one picture (art-src/blender/build_hotel.py makes it). No word on it: the open door with a warm hall, the striped awning, the
// lanterns, the flags and a guest's luggage say what it is. It sinks with the castle side and wears the castle's material (lit panes, snow).
// Until the file is in, a plain house stands there. Looks only: the door's cells are data (square.hotelDoor).
import * as THREE from 'three';
import { retryDownload } from '../models/retryDownload.ts';
import { painted } from '../nature/paint3d.ts';
import { CASTLE } from './buildingParts3d.ts';
import { castleMaterials, castleShadow, TWIN_ZOOM } from './castleModel3d.ts';
import { dropNorthBacks } from './northBacks.ts';
import { bakedNorth, bakeParts, freeTemplate, joinBaked } from './squareBake.ts';
import { mat } from '../kit.ts';
import { plate, poly, shell } from './townPieces3d.ts';

/** The pieces in the file: the house, the same with a third of its triangles (a phone zoomed out), and the low foot that stays while it is sunk. */
export const HOTEL_PIECES = ['hotel', 'hotel_ver', 'hotel_voet'] as const;
export type HotelPiece = (typeof HOTEL_PIECES)[number];
export interface HotelFile { geo: Record<HotelPiece, THREE.BufferGeometry>; map: THREE.Texture | null }

/** Its front wall's z (the file's own zero), and how far it reaches from the middle of its door. East it ends at the gate tower. */
export const HOTEL = { front: 0.2, left: 3.63, right: 2.03, back: 4.55 } as const;

/** The warm light of the open door: the hall behind it (brightest low in the middle, darker to the arch), and its shine on the leaves, the arch and
 * the underside of the awning. It burns by day too: you must see from the square that you can go in. */
const doorGlow = (doorX: number): string => /* glsl */ `
  {
    vec2 hDoor = vec2(vCasP.x - ${doorX.toFixed(2)}, vCasP.y);
    if (abs(hDoor.x) < 0.84 && hDoor.y < 1.72 && abs(vCasP.z - ${(HOTEL.front - 0.2).toFixed(2)}) < 0.03 && casPane > 0.5) {
      float deep = smoothstep(1.05, 0.1, length(vec2(hDoor.x * 1.25, (hDoor.y - 0.62) * 0.8)));
      vec3 hall = mix(vec3(0.42, 0.11, 0.02), vec3(0.95, 0.46, 0.12), deep);
      // The floor runs in: boards, and a red runner that narrows toward the back.
      float in_ = clamp(hDoor.y / 0.36, 0.0, 1.0);
      vec3 boards = mix(vec3(0.24, 0.1, 0.035), vec3(0.42, 0.18, 0.05), in_);
      hall = mix(mix(boards, vec3(0.26, 0.015, 0.02), step(abs(hDoor.x), 0.42 - 0.18 * in_)), hall, step(0.36, hDoor.y));
      totalEmissiveRadiance = hall;
      diffuseColor.rgb *= 0.3;
    } else if (vCasP.z > ${(HOTEL.front - 0.25).toFixed(2)}) {
      float shine = exp(-dot(vec3(hDoor.x * 0.9, (hDoor.y - 1.1) * 0.8, (vCasP.z - 0.6) * 0.8), vec3(hDoor.x * 0.9, (hDoor.y - 1.1) * 0.8, (vCasP.z - 0.6) * 0.8)) * 0.9);
      totalEmissiveRadiance += casC * vec3(1.0, 0.62, 0.3) * shine * 0.55;
    }
  }`;

/** The house is closed, so its side that looks away from the camera is behind the rest of it: that side is not drawn (a tenth of its triangles).
 * The triangles stand in the order west side, middle, east side; `range` gives the stretch to draw. What stands before the front (awning, doors, balcony)
 * and the flags are thin and seen from both sides: those are always drawn. */
const TURNED = 0.2;
export function sideOrder(geo: THREE.BufferGeometry): (lookX: number) => [number, number] {
  const pos = geo.getAttribute('position');
  const ids = [...(geo.index?.array ?? Array.from({ length: pos.count }, (_v, i) => i))];
  const looks = [0.38, 0.5, 0.68].flatMap((up) => Array.from({ length: 19 }, (_v, i) => {
    const a = ((i - 9) / 9) * 1.68;
    const flat = Math.sqrt(1 - up * up);
    return new THREE.Vector3(Math.sin(a) * flat, up, Math.cos(a) * flat);
  }));
  const east = looks.filter((d) => d.x > TURNED * 0.7);
  const west = looks.filter((d) => d.x < -TURNED * 0.7);
  const parts: [number[], number[], number[]] = [[], [], []];
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i + 2 < ids.length; i += 3) {
    const t = [ids[i]!, ids[i + 1]!, ids[i + 2]!];
    [a, b, c].forEach((v, k) => v.fromBufferAttribute(pos, t[k]!));
    const solid = Math.max(a.z, b.z, c.z) < HOTEL.front - 0.02 && Math.max(a.y, b.y, c.y) < 8;
    const n = b.sub(a).cross(c.sub(a)).normalize();
    const away = (from: readonly THREE.Vector3[]): boolean => solid && from.every((d) => n.dot(d) < 0);
    parts[away(east) ? 0 : away(west) ? 2 : 1].push(...t);
  }
  geo.setIndex(parts.flat());
  const [w, m, e] = parts.map((p) => p.length) as [number, number, number];
  return (x) => (x > TURNED ? [w, m + e] : x < -TURNED ? [0, w + m] : [0, w + m + e]);
}

/** The plain house until the file is in (it also stays when there is no net): walls, a roof and the lit doorway. */
function standIn(doorX: number): THREE.Mesh | null {
  const t = new THREE.Group();
  const { front, left, right, back } = HOTEL;
  const [x0, x1, z0, h, top] = [doorX - left + 0.5, doorX + right - 0.4, front - back + 0.5, 5.3, 7.8];
  painted(shell(t, x1 - x0, h, front - z0, CASTLE.stone(), (x0 + x1) / 2, 0, (front + z0) / 2), 'stone');
  const [mid, zm] = [(x0 + x1) / 2, (front + z0) / 2];
  const rim = [[x0 - 0.3, front + 0.3], [x1 + 0.3, front + 0.3], [x1 + 0.3, z0 - 0.3], [x0 - 0.3, z0 - 0.3]] as const;
  rim.forEach(([x, z], i) => {
    const [u, v] = rim[(i + 1) % 4]!;
    painted(poly(t, CASTLE.teal(), [[x, h, z], [u, h, v], [mid, top, zm]], [(x + u) / 2 - mid, 2, (z + v) / 2 - zm]), 'tiles');
  });
  plate(t, 1.5, 1.7, mat('orange', 0.6), doorX, 0, front + 0.02);
  const b = bakeParts(t);
  freeTemplate(t);
  const geo = joinBaked([...b.solid.map((x) => x.geo), ...(b.glow ? [b.glow] : [])]);
  if (!geo) return null;
  const m = new THREE.Mesh(geo, bakedNorth);
  m.name = 'hotel-stand-in';
  return m;
}

export interface HotelModel {
  /** The file is in: the real house steps in for the plain one. */
  arrive(file: HotelFile): void;
  /** How far the castle side has sunk (1 = whole, 0 = down to its foot); the cut itself is the castle's (castleModel3d.ts). */
  sink(whole: number): void;
  /** After the box cull of this frame: one of the three is drawn (house, light twin, foot), the foot also under a sinking house. */
  afterCull(camera?: THREE.Camera): void;
}

export function buildHotelModel(group: THREE.Group, at: { doorX: number; snow: THREE.Color | null }, cull: (o: THREE.Object3D) => void): HotelModel {
  const plain = standIn(at.doorX);
  if (plain) group.add(plain);
  let mesh: Record<HotelPiece, THREE.Mesh> | null = null;
  let whole = 1;
  let far = false;
  const ranges = new Map<THREE.Mesh, (lookX: number) => [number, number]>();
  const look = new THREE.Vector3();
  return {
    arrive(file) {
      if (mesh) return;
      plain?.removeFromParent();
      plain?.geometry.dispose();
      const [cut, still] = castleMaterials(file.map, at.snow, doorGlow(at.doorX), 'moss'); // cut where the castle is cut
      const add = (name: HotelPiece, m: THREE.Material): THREE.Mesh => {
        const placed = file.geo[name].clone().translate(at.doorX, 0, HOTEL.front);
        const o = new THREE.Mesh(name === 'hotel_voet' ? placed : dropNorthBacks(placed), m);
        o.geometry.computeBoundingSphere();
        o.name = { hotel: 'hotel-house', hotel_ver: 'hotel-house-small', hotel_voet: 'hotel-foot' }[name];
        o.castShadow = name !== 'hotel_voet';
        o.receiveShadow = true;
        if (m === cut) {
          o.customDepthMaterial = castleShadow;
          ranges.set(o, sideOrder(o.geometry));
          // The sun looks from elsewhere: the shadow is thrown by the whole house.
          let now = { start: 0, count: Infinity };
          o.onBeforeShadow = () => { now = { ...o.geometry.drawRange }; o.geometry.setDrawRange(0, Infinity); };
          o.onAfterShadow = () => o.geometry.setDrawRange(now.start, now.count);
        }
        group.add(o);
        cull(o);
        return o;
      };
      mesh = { hotel: add('hotel', cut), hotel_ver: add('hotel_ver', cut), hotel_voet: add('hotel_voet', still) };
      this.afterCull();
    },
    sink(k) {
      whole = k;
    },
    afterCull(camera) {
      if (!mesh) return;
      const c = camera as THREE.OrthographicCamera | undefined;
      if (c?.isOrthographicCamera) far = c.right < c.top && c.zoom < TWIN_ZOOM * (far ? 1.06 : 1);
      if (camera) for (const [o, range] of ranges) o.geometry.setDrawRange(...range(-camera.getWorldDirection(look).x));
      const up = whole >= 0.02;
      mesh.hotel.visible &&= up && !far;
      mesh.hotel_ver.visible &&= up && far;
      mesh.hotel_voet.visible &&= whole < 1;
    },
  };
}

// ---- The file ----------------------------------------------------------------------------------------------------------------------------

/** The pieces out of the loaded scene (also for the tests, which read the file themselves). */
export function hotelPieces(scene: THREE.Object3D): HotelFile {
  const geo = {} as Record<HotelPiece, THREE.BufferGeometry>;
  let map: THREE.Texture | null = null;
  for (const n of HOTEL_PIECES) {
    const m = scene.getObjectByName(n) as THREE.Mesh | undefined;
    if (!m?.isMesh) throw new Error(`hotel.glb has no ${n}`);
    geo[n] = m.geometry;
    map ??= (m.material as THREE.MeshStandardMaterial).map;
  }
  if (map) map.anisotropy = 4;
  return { geo, map };
}

let coming: Promise<HotelFile> | null = null;
/** The file, once for the page. A load that failed may be tried again. */
export function loadHotel(): Promise<HotelFile> {
  coming ??= retryDownload(async () => {
    const [{ GLTFLoader }, { default: url }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('../../assets/models/hotel.glb?url')]);
    return hotelPieces((await new GLTFLoader().loadAsync(url)).scene);
  });
  coming.catch(() => { coming = null; });
  return coming;
}
