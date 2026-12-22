// ONE MATERIAL FOR A WHOLE ROOM (DRAW1 22 Dec, the tavern's draw calls). The palette batch (mergeStatic.ts) already put the COLOUR of plain parts in
// the vertices, but every finish (wood, brass, iron), every glow and every "takes no shadow" part was still its own draw call. Here those go into the
// vertices too: `fin` = roughness, metalness, takes shadow (0 / 1), pattern (nature/paint3d.ts PAT, 0 = plain); `emi` = the light it gives.
// The picture is the same: every value is constant over a part. A material that changes while playing (window glass, a lamp that can go out) says
// userData.live = true and keeps its own call.
import * as THREE from 'three';

let house: THREE.MeshStandardMaterial | null = null;

const SHADOW_CHUNK = THREE.ShaderChunk.lights_fragment_begin.replaceAll('&& receiveShadow )', '&& receiveShadow && vFin.z > 0.5 )');

/** The shared material of every house batch. Never freed. */
export function houseMaterial(): THREE.MeshStandardMaterial {
  if (house) return house;
  house = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  house.name = 'house';
  house.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 fin;\nattribute vec3 emi;\nvarying vec4 vFin;\nvarying vec3 vEmi;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFin = fin;\nvEmi = emi;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vFin;\nvarying vec3 vEmi;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFin.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFin.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vEmi;')
      .replace('#include <lights_fragment_begin>', SHADOW_CHUNK);
  };
  house.customProgramCacheKey = () => 'house1';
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
