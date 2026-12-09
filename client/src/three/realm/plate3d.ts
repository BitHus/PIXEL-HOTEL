// LAND PLATE S2 (docs/PLAN-LAND-PLATE.md, docs/ART-ONE-WORLD-LOOK.md BASEPLATE): the studded plate under a gen 3 land, floating in a soft sky.
// Draws only (the rules see y 0 as solid unbreakable cells; realmChunks skips drawing them for gen 3). Five draw calls at most:
//   top   = the field (window) + the rim ring as 9 quads, ONE repeating stud texture (mipmaps, anisotropy 4) whose edges are the tile seams;
//   body  = a rounded slab (thickness 0.5, bevel 0.06) under the top;
//   studs = real studs on the rim's outer lattice row, one InstancedMesh (<= 400; none on the low quality tier: texture only);
//   clouds = soft puffs below the plate, one InstancedMesh; sky = one camera-facing gradient quad behind everything (follows the sky colour).
// Numbers in plateLook.ts (pure, tested). Original look: "plate" and "stud", no brand.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { cloudSpots, PLATE_LOOK, plateRect, plateUv, rimStudSpots, topQuads, type PlateWindow } from './plateLook.ts';
import { mix, rgb } from './realmLooks.ts';

/** Build green (ART-ONE-WORLD-LOOK: one hue per place). Field a touch lighter than the rim; the body darker. Endesga mixes only. */
const FIELD = mix(mix(rgb('green'), rgb('lime'), 0.35), rgb('butter'), 0.08);
const RIM = mix(rgb('green'), rgb('forest'), 0.3);
const SIDE = mix(rgb('forest'), rgb('green'), 0.35);
/** The texture's flat value (sRGB 236 = linear ~0.83): the vertex colours are lifted by its inverse so the flat plate shows its colour. */
const FLAT = 236;
const LIFT = 1 / 0.83;

let studTex: THREE.CanvasTexture | null = null;

/** ONE seam tile of the field: SEAM_EVERY x SEAM_EVERY cells of studs (2 x 2 a cell), grey, lit from the top-left; a groove on its edges. */
function studTexture(): THREE.CanvasTexture {
  if (studTex) return studTex;
  const N = PLATE_LOOK.texPx;
  const c = document.createElement('canvas');
  c.width = N;
  c.height = N;
  const x = c.getContext('2d')!;
  const g = (v: number): string => `rgb(${v},${v},${v})`;
  x.fillStyle = g(FLAT);
  x.fillRect(0, 0, N, N);
  const per = PLATE_LOOK.seamEvery / PLATE_LOOK.pitch; // studs along one tile edge
  const s = N / per;
  const r = (PLATE_LOOK.studD / PLATE_LOOK.pitch) * s * 0.5;
  for (let j = 0; j < per; j++)
    for (let i = 0; i < per; i++) {
      const cx = (i + 0.5) * s;
      const cy = (j + 0.5) * s;
      // Contact shadow (bottom-right), lit crescent (top-left), then the stud top in the plate's own value and a soft rim line.
      x.fillStyle = g(176);
      x.beginPath();
      x.arc(cx + r * 0.22, cy + r * 0.26, r * 1.02, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = g(255);
      x.beginPath();
      x.arc(cx - r * 0.12, cy - r * 0.14, r, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = g(FLAT + 6);
      x.beginPath();
      x.arc(cx + r * 0.03, cy + r * 0.04, r * 0.86, 0, Math.PI * 2);
      x.fill();
      x.strokeStyle = g(212);
      x.lineWidth = 1;
      x.beginPath();
      x.arc(cx, cy, r * 0.98, 0.15 * Math.PI, 0.85 * Math.PI);
      x.stroke();
    }
  // The tile seam: a thin groove on the left and top edge (dark), a lit lip on the right and bottom edge (the next tile's groove side).
  x.fillStyle = g(150);
  x.fillRect(0, 0, 2, N);
  x.fillRect(0, 0, N, 2);
  x.fillStyle = g(250);
  x.fillRect(N - 1, 0, 1, N);
  x.fillRect(0, N - 1, N, 1);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  studTex = t;
  return t;
}

export interface Plate3d {
  group: THREE.Group;
  /** Once a frame: the sky quad faces the camera from far behind, in the scene's sky colour. */
  frame(camera: THREE.OrthographicCamera, sky: THREE.Color): void;
  dispose(): void;
}

/** The plate of a land window (footprint columns). `studs` false = texture only (the low quality tier). */
export function createPlate3d(w: PlateWindow, opts: { studs: boolean }): Plate3d {
  const group = new THREE.Group();
  group.name = 'landPlate';
  const R = plateRect(w);
  const owned: { dispose(): void }[] = [];

  // TOP: 9 quads at y = 1 (the top of the y 0 cells), uv on the world (seams on multiples of seamEvery), field / rim vertex colours.
  const quads = topQuads(w);
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  for (const q of quads) {
    const c = (q.field ? FIELD : RIM).map((v) => v * LIFT);
    const b = pos.length / 3;
    for (const [px, pz] of [[q.x0, q.z0], [q.x0, q.z1], [q.x1, q.z1], [q.x1, q.z0]] as const) {
      pos.push(px, 1, pz);
      uv.push(...plateUv(px, pz));
      col.push(c[0]!, c[1]!, c[2]!);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const topGeo = new THREE.BufferGeometry();
  topGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  topGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  topGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  topGeo.setIndex(idx);
  topGeo.computeVertexNormals();
  const topMat = new THREE.MeshStandardMaterial({ map: studTexture(), vertexColors: true, roughness: 0.62, metalness: 0 });
  const top = new THREE.Mesh(topGeo, topMat);
  top.name = 'plateTop';
  top.receiveShadow = true;
  group.add(top);
  owned.push(topGeo, topMat);

  // BODY: a rounded slab, its flat top a hair under the textured top (the bevel shows round the edge).
  const W = R.x1 - R.x0;
  const D = R.z1 - R.z0;
  const bodyGeo = new RoundedBoxGeometry(W, PLATE_LOOK.thick, D, 2, PLATE_LOOK.bevel);
  const bodyMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(SIDE[0], SIDE[1], SIDE[2]), roughness: 0.6, metalness: 0 });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.name = 'plateBody';
  body.position.set((R.x0 + R.x1) / 2, 1 - PLATE_LOOK.thick / 2 - 0.002, (R.z0 + R.z1) / 2);
  body.receiveShadow = true;
  group.add(body);
  owned.push(bodyGeo, bodyMat);

  // RIM STUDS: real studs on the outer lattice row (the plate's silhouette reads as studded at its edge).
  if (opts.studs) {
    const spots = rimStudSpots(w);
    const studGeo = new THREE.CylinderGeometry(PLATE_LOOK.studD / 2, PLATE_LOOK.studD / 2, PLATE_LOOK.studH, 12, 1, false);
    const studMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(RIM[0], RIM[1], RIM[2]), roughness: 0.55, metalness: 0 });
    const studs = new THREE.InstancedMesh(studGeo, studMat, spots.length);
    studs.name = 'plateRimStuds';
    const m = new THREE.Matrix4();
    spots.forEach((p, i) => studs.setMatrixAt(i, m.makeTranslation(p.x, 1 + PLATE_LOOK.studH / 2, p.z)));
    studs.instanceMatrix.needsUpdate = true;
    studs.computeBoundingSphere();
    group.add(studs);
    owned.push(studGeo, studMat);
  }

  // CLOUDS: soft puffs below the plate (floating). Fog stays on: the far ones fade into the sky.
  const spots = cloudSpots(w);
  const cloudGeo = new THREE.SphereGeometry(1, 14, 8);
  const cloudMat = new THREE.MeshLambertMaterial({ color: '#fdf6ec', emissive: new THREE.Color('#dfe8f6'), emissiveIntensity: 0.55 });
  const clouds = new THREE.InstancedMesh(cloudGeo, cloudMat, spots.length);
  clouds.name = 'plateClouds';
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  spots.forEach((s, i) => clouds.setMatrixAt(i, m.compose(new THREE.Vector3(s.x, s.y, s.z), q, new THREE.Vector3(s.sx, s.sy, s.sz))));
  clouds.instanceMatrix.needsUpdate = true;
  clouds.computeBoundingSphere();
  group.add(clouds);
  owned.push(cloudGeo, cloudMat);

  // SKY: a camera-facing quad far behind everything, top a deeper sky, bottom a pale haze (no fog, no depth write, drawn first).
  const skyGeo = new THREE.PlaneGeometry(1, 1);
  const skyCol = new Float32Array(12);
  skyGeo.setAttribute('color', new THREE.BufferAttribute(skyCol, 3));
  const skyMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.name = 'plateSky';
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  group.add(sky);
  owned.push(skyGeo, skyMat);
  const white = new THREE.Color(1, 1, 1);
  const deep = new THREE.Color();
  const pale = new THREE.Color();
  let skyHex = -1;
  const fwd = new THREE.Vector3();

  return {
    group,
    frame(camera, skyColor) {
      const far = camera.far * 0.95;
      camera.getWorldDirection(fwd);
      sky.position.copy(camera.position).addScaledVector(fwd, far);
      sky.quaternion.copy(camera.quaternion);
      sky.scale.set(((camera.right - camera.left) / camera.zoom) * 1.2, ((camera.top - camera.bottom) / camera.zoom) * 1.2, 1);
      const hex = skyColor.getHex();
      if (hex !== skyHex) {
        skyHex = hex;
        deep.copy(skyColor).multiplyScalar(0.86);
        pale.copy(skyColor).lerp(white, 0.42);
        // PlaneGeometry vertex order: top-left, top-right, bottom-left, bottom-right.
        [deep, deep, pale, pale].forEach((c, i) => skyCol.set([c.r, c.g, c.b], i * 3));
        (skyGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
      }
    },
    dispose() {
      for (const o of owned) o.dispose();
      group.clear();
    },
  };
}
