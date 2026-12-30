// ONE MATERIAL FOR A WHOLE ROOM (DRAW1 22 Dec, the tavern's draw calls). The palette batch (mergeStatic.ts) already put the COLOUR of plain parts in
// the vertices, but every finish (wood, brass, iron), every glow and every "takes no shadow" part was still its own draw call. Here those go into the
// vertices too: `fin` = roughness, metalness, takes shadow (0 / 1), pattern (nature/paint3d.ts PAT, 0 = plain); `emi` = the light it gives.
// The picture is the same: every value is constant over a part. A material that changes while playing (window glass, a lamp that can go out) says
// userData.live = true and keeps its own call.
import * as THREE from 'three';
import { hex } from '../kit.ts';
import { CRISP_GLSL, type Field, flagsField, planksField, plasterField, turned } from '../fx/surfaceTiles.ts';
import { PAT, patternOfColour } from '../nature/paint3d.ts';

let house: THREE.MeshStandardMaterial | null = null;

/** How often a pattern repeats per unit: four boards (each 0.29 wide), five stone courses (each 0.32 high, hewn blocks; at 0.22 they read as a brick grid), the plaster's patches. */
const WOOD_SCALE = 0.85;
const STONE_SCALE = 0.62;
const PLASTER_SCALE = 0.5;
/** DOORS 30 DEC: grain alone, no painted seams: for a board that is a board of its own. It takes the layer no room uses (roof tiles). */
export const GRAIN = PAT.tiles;

const HOUSE_TILES = new Map<number, Field>();
const houseTile = (layer: number): Field => {
  let f = HOUSE_TILES.get(layer);
  if (!f) {
    // Four old boards standing up with grain and a two-pixel seam; five courses of hand-cut stone; trowelled lime.
    f = layer === PAT.planks ? turned(planksField(64, 64, { board: 16, min: 64, gap: 2, seam: 0.45, tones: [0.9, 1.05, 0.97, 1.12], seed: 4 })) : layer === PAT.stone ? flagsField(64, 64, 13, 21, 5, [0.9, 1.04, 0.97, 1.09], 0.45, 0.06) : plasterField(64, 64, 4, 0.07);
    if (layer === GRAIN) {
      // One board as wide as the tile; its lit and dark edges taken off, so nothing but grain is left.
      const one = planksField(64, 64, { board: 64, min: 64, gap: 0, tones: [1.02], seed: 9 });
      for (let x = 0; x < 64; x++) [one.v[x], one.v[63 * 64 + x]] = [one.v[x]! / 1.12, one.v[63 * 64 + x]! / 0.88];
      f = turned(one);
    }
    HOUSE_TILES.set(layer, f);
  }
  return f;
};
/**
 * SURFACES 24 DEC: the room's own paint (fx/surfaceTiles.ts), drawn for a phone (one unit is about 36 px there, a texel about 0.65 px). It was bars
 * of loud light and dark boards; now the tones lie closer and the grain and the cut edges say wood and stone. y runs UP. 1 = the plain colour. Pure.
 */
export function housePatternAt(layer: number, x: number, y: number): number {
  if (layer === PAT.planks) return houseTile(layer).v[(63 - y) * 64 + ((x + 14) % 64)]!; // the seam lies on x 0 and 1
  if (layer === PAT.stone || layer === PAT.plaster || layer === GRAIN) return houseTile(layer).v[(63 - y) * 64 + x]!;
  return 1;
}

const PN = 64;
let paint: THREE.DataArrayTexture | null = null;
/** The room's pattern texture (64 x 64, one channel: value / 2), one layer per PAT number up to plaster. Never freed. */
function housePaint(): THREE.DataArrayTexture {
  if (paint) return paint;
  const layers = PAT.plaster + 1;
  const data = new Uint8Array(PN * PN * layers);
  for (let l = 0; l < layers; l++) for (let y = 0; y < PN; y++) for (let x = 0; x < PN; x++) data[(l * PN + y) * PN + x] = Math.max(0, Math.min(255, Math.round(housePatternAt(l, x, y) * 127.5)));
  paint = new THREE.DataArrayTexture(data, PN, PN, layers);
  paint.format = THREE.RedFormat;
  paint.wrapS = paint.wrapT = THREE.RepeatWrapping;
  paint.magFilter = THREE.LinearFilter;
  paint.minFilter = THREE.LinearMipmapLinearFilter;
  paint.generateMipmaps = true;
  paint.anisotropy = 4;
  paint.unpackAlignment = 1;
  paint.needsUpdate = true;
  return paint;
}

/** The tavern's limewash: off-white, two close shades (24 Dec: it was sand and tan, orange before any candle was lit). */
export const LIMEWASH = ['#dbc9ae', '#d0bda1'].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));

const size = new THREE.Vector3();
const box = new THREE.Box3();
let plaster: Set<number> | null = null;

/**
 * The paint of a part: browns are boards with the grain along the part's longest side (a big panel: boards standing up), big grey faces are
 * fieldstone, big limewashed faces plaster; 0 = plain (small parts, cloth, metal). `kind` furniture: only wooden tops, the grain along the piece.
 */
export function housePattern(o: THREE.Mesh, kind: 'shell' | 'furniture'): number {
  const m = o.material as THREE.MeshStandardMaterial;
  if (m.vertexColors || m.metalness > 0 || m.emissive.getHex() !== 0) return 0;
  // A tone that names its own paint (room/shell/tones.ts), else what its palette colour is made of.
  let pat = (m.userData.pat as number | undefined) ?? patternOfColour(m.color);
  plaster ??= new Set([...[hex('sand'), hex('cream')].map((c) => new THREE.Color(c).getHex()), ...LIMEWASH.map((m) => m.color.getHex())]);
  if (plaster.has(m.color.getHex())) pat = PAT.plaster;
  // Table tops are clay-coloured wood; a clay pot is smaller than this.
  const clayTop = kind === 'furniture' && m.color.getHex() === new THREE.Color(hex('clay')).getHex();
  if (clayTop) pat = PAT.planks;
  if (!pat || (kind === 'furniture' && pat !== PAT.planks)) return 0;
  if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
  box.copy(o.geometry.boundingBox!).applyMatrix4(o.matrixWorld).getSize(size);
  const long = Math.max(size.x, size.y, size.z);
  // In the tavern's walls tan is limewash (a tall panel) or stone (steps, the kitchen's low wall), not wood.
  if (kind === 'shell' && m.color.getHex() === new THREE.Color(hex('tan')).getHex()) pat = size.y > 0.9 ? PAT.plaster : PAT.stone;
  const wood = pat === PAT.planks || pat === GRAIN;
  if (long < (clayTop ? 0.7 : wood ? 0.35 : 0.9)) return 0;
  if (kind === 'furniture') return 8 + pat + (size.x >= size.z ? 0 : 0.5);
  const panel = size.y > 0.3 && Math.max(size.x, size.z) > 0.5;
  return pat + (panel || !wood || size.y === long ? 0.25 : size.x === long ? 0 : 0.5);
}

const SHADOW_CHUNK = THREE.ShaderChunk.lights_fragment_begin.replaceAll('&& receiveShadow )', '&& receiveShadow && vFin.z > 0.5 )');

/** The shared material of every house batch. Never freed. */
export function houseMaterial(): THREE.MeshStandardMaterial {
  if (house) return house;
  house = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  house.name = 'house';
  house.onBeforeCompile = (s) => {
    s.uniforms.uPat = { value: housePaint() };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 fin;\nattribute vec3 emi;\nvarying vec4 vFin;\nvarying vec3 vEmi;\nvarying vec3 vHouP;\nvarying vec3 vHouN;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vFin = fin;
        vEmi = emi;
        mat4 houM = modelMatrix;
        #ifdef USE_BATCHING
          houM = modelMatrix * batchingMatrix;
        #endif
        vHouP = (houM * vec4(position, 1.0)).xyz;
        vHouN = mat3(houM) * normal;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;\nuniform sampler2DArray uPat;\n' + CRISP_GLSL + 'varying vec4 vFin;\nvarying vec3 vEmi;\nvarying vec3 vHouP;\nvarying vec3 vHouN;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vFin.w > 0.5) {
          // vFin.w = pattern + way of the grain / 4 (0 x, 1 y, 2 z) + 8 for furniture (only its tops are painted).
          float houTop = step(7.9, vFin.w);
          float houC = vFin.w - houTop * 8.0;
          float houL = floor(houC + 0.05);
          float houW = floor((houC - houL) * 4.0 + 0.5);
          vec3 houN = normalize(vHouN);
          vec3 houA = houW < 0.5 ? vec3(1.0, 0.0, 0.0) : houW < 1.5 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
          vec3 houB = cross(houA, houN);
          // No paint on the cut end of a beam, nor on a furniture's sides.
          float houK = step(0.5, length(houB)) * mix(1.0, step(0.94, houN.y), houTop);
          vec2 houUv = vec2(dot(vHouP, houB), dot(vHouP, houA));
          bool houG = houL > 2.5 && houL < 3.5;
          float houS = houG ? ${WOOD_SCALE.toFixed(2)} : houL < 1.5 ? ${WOOD_SCALE.toFixed(2)} : houL < 2.5 ? ${STONE_SCALE.toFixed(2)} : ${PLASTER_SCALE.toFixed(2)};
          float houT = crispTile(uPat, houUv * houS, houL, 64.0).r * 2.0;
          // Walls and floors only: a table keeps its own wood.
          diffuseColor.rgb = trueTone(diffuseColor.rgb, (1.0 - houTop) * (houL < 1.5 || houG ? 0.1 : houL < 2.5 ? 0.35 : 0.12));
          diffuseColor.rgb *= mix(1.0, houT, houK);
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFin.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFin.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vEmi;')
      .replace('#include <lights_fragment_begin>', SHADOW_CHUNK);
  };
  house.customProgramCacheKey = () => 'house5';
  return house;
}

/** True when a material's whole look fits in the vertices: plain, solid, front side, no map, no shader of its own, not live. */
export function fitsHouse(m: THREE.Material): m is THREE.MeshStandardMaterial {
  if (m.type !== 'MeshStandardMaterial' || m === house) return false;
  const s = m as THREE.MeshStandardMaterial;
  if (s.transparent || s.opacity < 1 || s.alphaTest > 0 || s.wireframe || s.flatShading || s.side !== THREE.FrontSide || !s.visible || !s.fog || !s.depthWrite || !s.depthTest || !s.colorWrite || s.polygonOffset) return false;
  if (s.map || s.emissiveMap || s.normalMap || s.roughnessMap || s.metalnessMap || s.aoMap || s.lightMap || s.alphaMap || s.bumpMap || s.displacementMap || s.envMap) return false;
  return s.onBeforeCompile === THREE.Material.prototype.onBeforeCompile && !s.userData.ownTexture && !s.userData.live;
}

/** Moves the look of `m` into the vertices of `geo` (changed in place). A geometry with own vertex colours keeps them under a vertex-colour material. */
export function houseVertices(geo: THREE.BufferGeometry, m: THREE.MeshStandardMaterial, receive: boolean, pat = 0): THREE.BufferGeometry {
  const n = (geo.attributes.position as THREE.BufferAttribute).count;
  const old = m.vertexColors ? (geo.attributes.color as THREE.BufferAttribute | undefined) : undefined;
  const col = new Float32Array(n * 3);
  const fin = new Float32Array(n * 4);
  const emi = new Float32Array(n * 3);
  const [c, e, k] = [m.color, m.emissive, m.emissiveIntensity];
  for (let i = 0; i < n; i++) {
    col[i * 3] = c.r * (old ? old.getX(i) : 1);
    col[i * 3 + 1] = c.g * (old ? old.getY(i) : 1);
    col[i * 3 + 2] = c.b * (old ? old.getZ(i) : 1);
    fin[i * 4] = m.roughness;
    fin[i * 4 + 1] = m.metalness;
    fin[i * 4 + 2] = receive ? 1 : 0;
    fin[i * 4 + 3] = pat;
    emi[i * 3] = e.r * k;
    emi[i * 3 + 1] = e.g * k;
    emi[i * 3 + 2] = e.b * k;
  }
  for (const name of Object.keys(geo.attributes)) if (name !== 'position' && name !== 'normal') geo.deleteAttribute(name);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('fin', new THREE.BufferAttribute(fin, 4));
  geo.setAttribute('emi', new THREE.BufferAttribute(emi, 3));
  return geo;
}
