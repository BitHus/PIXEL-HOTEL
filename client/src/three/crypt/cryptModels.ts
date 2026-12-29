// 3D crypt models (original, chunky, code-built): props by look, gates, the stairs down, chests, enemies, ground drops.
// Cool and dark stone, bone and iron; warm only where fire burns. Frame: centred on the block, floor y = 0, 1 unit = 32 px.
// Fire spots are returned (fires), never built as meshes here: the world adds its own flickering flames and the light pool.
import * as THREE from 'three';
import { PALETTE, type EnemyKind, type PaletteName } from '@pixel-hotel/shared';
import { bean, capsule, heightShade, SoftPart, softMat } from '../models/softBake.ts';
import { mat, } from '../kit.ts';
import { mergeStatic } from '../room/mergeStatic.ts';
import { CHEST, CHEST_LOOKS, chestParts } from '../mobs/chestShape.ts';
import { lumpGeo, MobKit } from '../mobs/mobKit.ts';
import { flameMesh } from '../fx/flame3d.ts';
import { skullGeo, skullMat } from '../models/skull.ts';
import { bl, bx, cy, iron, glow, rod } from '../models/common.ts';
import { dressGeometry } from '../mine/caveDress3d.ts';
import { gemShapeGeometry } from '../fx/gemShapes.ts';
import type { PropLook } from './cryptLayout.ts';
import { madeProp } from './cryptProps3d.ts';
import { wallPiece, wallPropMaterial } from './cryptWalls3d.ts';

export type Fire = { x: number; y: number; z: number; size: number };

const stone = (): THREE.Material => mat('slate');
const dark = (): THREE.Material => mat('dusk');

/** MOBS + WORLD 22 DEC: the props' stone in the warm greys of the walls (the palette's slate / steel read as blue plastic beside them). */
const ROCK = { deep: '#4a4450', mid: '#6b6570', lit: '#8d8690', pale: '#b5adb0' } as const;
const rockMats = new Map<string, THREE.MeshStandardMaterial>();
function rock(tone: keyof typeof ROCK): THREE.MeshStandardMaterial {
  let m = rockMats.get(tone);
  if (!m) rockMats.set(tone, (m = new THREE.MeshStandardMaterial({ color: ROCK[tone], roughness: 0.95 })));
  return m;
}
/** The soft-baked stone (gates, the guardian) pulled from blue to the same warm grey. */
let warmSoft: THREE.MeshStandardMaterial | null = null;
function warmStone(): THREE.MeshStandardMaterial {
  if (!warmSoft) {
    warmSoft = softMat(0.92).clone() as THREE.MeshStandardMaterial;
    warmSoft.color.set('#ffe2c4');
  }
  return warmSoft;
}
/** MOOD PIECES (26 Dec): the mine's crystals, great mushroom and timber, in two materials for the whole crypt. */
const pieceLit = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 });
const pieceGlow = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.4, emissive: '#ffffff', emissiveIntensity: 0.22 });
function dressPiece(g: THREE.Object3D, kind: 'cluster' | 'bigcap' | 'timber', scale: number): void {
  const { lit, glow: shine } = dressGeometry(kind);
  for (const [geo, m] of [[lit, pieceLit], [shine, pieceGlow]] as const) {
    if (!geo) continue;
    const mesh = new THREE.Mesh(geo, m);
    mesh.scale.setScalar(scale);
    g.add(mesh);
  }
}

/** An old skull with sockets, looking along `yaw`. */
function skullProp(g: THREE.Object3D, x: number, y: number, z: number, s: number, yaw: number): void {
  const k = new THREE.Group();
  k.position.set(x, y, z);
  k.rotation.y = yaw;
  k.add(new THREE.Mesh(skullGeo('far', 0.12 * s), skullMat));
  g.add(k);
}

/** RUN 3D-4 #6: a fresnel RIM on a standard material (the silhouette edge glows `color`, so a dim thing reads on dark stone; no extra draw calls). */
export function addRim(m: THREE.MeshStandardMaterial, color: string, strength = 0.9, power = 2.2): void {
  const c = new THREE.Color(color);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.rimColor = { value: c };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 rimColor;')
      .replace('#include <opaque_fragment>', `float rimK = pow(1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), ${power.toFixed(1)});\n  outgoingLight += rimColor * rimK * ${strength.toFixed(2)};\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `rim${color}${strength}${power}`;
}

/** One rimmed copy per (base material, colour, strength, power): every object of a kind shares it (few materials, same look). */
const rimCache = new Map<string, THREE.MeshStandardMaterial>();
function sharedRim(base: THREE.MeshStandardMaterial, color: string, strength: number, power: number): THREE.MeshStandardMaterial {
  const key = `${color}|${strength}|${power}|${base.uuid}`;
  let m = rimCache.get(key);
  if (!m) {
    m = base.clone();
    addRim(m, color, strength, power);
    rimCache.set(key, m);
  }
  return m;
}

/** Puts the shared rim on every mesh of `g` (call after mergeStatic). Meshes with the same base material get the same rim material. */
export function rimAll(g: THREE.Object3D, color: string, strength = 0.9, power = 2.2): void {
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const one = (m: THREE.Material): THREE.Material => (m instanceof THREE.MeshStandardMaterial ? sharedRim(m, color, strength, power) : m);
    o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
  });
}

/** STATUE R1 (docs/RESEARCH-MODELLING-4DEC.md): the crypt's guardian statue, original: a hooded figure in a long robe with both hands on
 * a sword planted point-down before it. Smooth soft-baked skin (models/softBake.ts), ONE mesh, stone tones by the face: pale on top,
 * dark in the folds and undersides, a little moss at the foot. About 600 triangles. Standing on y0 (the plinth top). */
function cryptGuardian(y0: number): THREE.Mesh {
  const stoneTone = (c: THREE.Vector3, n: THREE.Vector3): PaletteName => (c.y < 0.08 ? 'green' : n.y < -0.4 ? 'steel' : n.y > 0.75 ? 'white' : 'silver');
  const lathe = (pts: [number, number][], seg: number): THREE.BufferGeometry => {
    const l = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
    l.computeVertexNormals();
    return l;
  };
  const s = new SoftPart()
    .add(lathe([[0.27, 0], [0.21, 0.5], [0.2, 0.7], [0.26, 0.8], [0.12, 0.9], [0, 0.92]], 10), stoneTone)
    // The hood over a round head (the face a dark hollow: the hood's front is open, the head sits back in it).
    .add(bean(0.17, 0.17, 0.17, 8, 6), stoneTone, [0, 1.03, -0.03])
    .add(bean(0.12, 0.12, 0.06, 6, 4), (_c, n) => (n.z > 0.3 ? 'dusk' : 'steel'), [0, 1.0, 0.1])
    // The sword: blade, a wide guard, grip and pommel; the hands meet on the grip.
    .add(new THREE.BoxGeometry(0.07, 0.56, 0.03), 'steel', [0, 0.3, 0.27])
    .add(new THREE.BoxGeometry(0.28, 0.05, 0.06), 'silver', [0, 0.6, 0.27])
    .add(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 6), 'steel', [0, 0.69, 0.27])
    .add(bean(0.11, 0.07, 0.07, 6, 4), stoneTone, [0, 0.72, 0.25])
    .add(bean(0.045, 0.045, 0.045, 5, 4), 'silver', [0, 0.8, 0.27]);
  // The arms: from the shoulders down to the hands on the grip.
  for (const sx of [-1, 1]) {
    const a = new THREE.Vector3(sx * 0.22, 0.82, 0.02);
    const b = new THREE.Vector3(sx * 0.06, 0.72, 0.22);
    const cap = capsule(0.06, a.distanceTo(b), 6, 1);
    cap.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
    s.add(cap, stoneTone, [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2]);
  }
  const m = s.mesh(warmStone(), heightShade(0, 1.2, 0.72, 1.05));
  m.position.y = y0;
  // S-20: never merged into the prop chunk (mergeStatic keeps only position / normal / uv: the vertex colours would be dropped).
  m.userData.dynamic = true;
  return m;
}

/** Stone tones of the crypt gate by face: lit tops pale, fronts mid, sides dark, undersides night. */
const gateTone = (_c: THREE.Vector3, n: THREE.Vector3): PaletteName =>
  n.y > 0.7 ? 'steel' : n.y < -0.5 ? 'night' : Math.abs(n.z) > 0.6 ? 'slate' : 'dusk';

const gateGeos = new Map<string, THREE.BufferGeometry>();

/**
 * FIXLIST S-20 (owner: "gate arches standing alone read as doorframes to nowhere"): the crypt gate, original. A ROUND stone arch
 * SET INTO its wall line: two pillars with a plinth and an impost, seven wedge stones and a keystone on a semicircle, square
 * shoulders up to a coping that stands only a little proud of the wall top (1.6), and a raised iron portcullis whose teeth show
 * under the crown (above every hat). Spans x; the caller turns it. `low` = the cut-away version (the walls beside it dropped):
 * only the two pillar feet and their caps, as low as a front wall. ONE soft-baked mesh, one shared vertex-colour material.
 */
export function gateMesh(low: boolean): THREE.Mesh {
  const key = low ? 'low' : 'full';
  let geo = gateGeos.get(key);
  if (!geo) {
    const s = new SoftPart();
    const D = 0.46;
    for (const sx of [-1, 1]) {
      const x = sx * 0.43;
      s.add(new THREE.BoxGeometry(0.34, 0.14, D + 0.06), gateTone, [x, 0.07, 0]);
      if (low) {
        s.add(new THREE.BoxGeometry(0.27, 0.22, D), gateTone, [x, 0.25, 0]);
        s.add(new THREE.BoxGeometry(0.33, 0.06, D + 0.05), gateTone, [x, 0.39, 0]);
        continue;
      }
      // The shaft in three courses (a little jog between them reads as cut stone), then the impost the arch springs from.
      for (let k = 0; k < 3; k++) s.add(new THREE.BoxGeometry(k === 1 ? 0.25 : 0.27, 0.38, D - (k === 1 ? 0.02 : 0)), gateTone, [x, 0.14 + 0.19 + k * 0.385, 0]);
      s.add(new THREE.BoxGeometry(0.34, 0.09, D + 0.06), gateTone, [x, 1.33, 0]);
      // The shoulder above the impost, up to the coping (the arch's square frame: it continues the wall line).
      s.add(new THREE.BoxGeometry(0.24, 0.5, D - 0.04), gateTone, [sx * 0.44, 1.62, 0]);
    }
    if (!low) {
      // Seven wedge stones on a semicircle (centre y 1.375, inner r 0.3, outer r 0.5); the middle one is the proud keystone.
      const cy0 = 1.375;
      for (let i = 0; i < 7; i++) {
        const a = Math.PI - ((i + 0.5) / 7) * Math.PI;
        const isKey = i === 3;
        const r = isKey ? 0.42 : 0.4;
        const box = new THREE.BoxGeometry(isKey ? 0.17 : 0.155, isKey ? 0.26 : 0.2, isKey ? D + 0.08 : D);
        s.add(box, isKey ? (_c, n) => (n.y > 0.7 ? 'silver' : 'steel') : gateTone, [Math.cos(a) * r, cy0 + Math.sin(a) * r, 0], [0, 0, a - Math.PI / 2]);
      }
      // The spandrel band between the arch's back and the coping (no see-through gaps over the shoulders).
      s.add(new THREE.BoxGeometry(1.08, 0.14, D - 0.06), gateTone, [0, 1.8, 0]);
      // The coping: a slab over the whole gate, just proud of the wall top, with a dark drip line under its front edge.
      s.add(new THREE.BoxGeometry(1.2, 0.12, D + 0.1), gateTone, [0, 1.93, 0]);
      s.add(new THREE.BoxGeometry(1.14, 0.04, D + 0.12), 'night', [0, 1.855, 0]);
      // The raised portcullis: three iron teeth peeking out of the crown (tips at about 1.6, over the tallest hat at 1.56).
      for (let i = -1; i <= 1; i++) {
        const x = i * 0.1;
        s.add(new THREE.BoxGeometry(0.04, 0.1, 0.04), 'ink', [x, 1.69, 0]);
        s.add(new THREE.ConeGeometry(0.032, 0.07, 4), 'ink', [x, 1.605, 0], [Math.PI, Math.PI / 4, 0]);
      }
    }
    const m = s.mesh(softMat(0.92), heightShade(0, low ? 0.45 : 1.9, 0.7, 1.06));
    geo = m.geometry;
    gateGeos.set(key, geo);
  }
  const mesh = new THREE.Mesh(geo, warmStone());
  mesh.userData.dynamic = true;
  return mesh;
}

/** Builds one prop; returns the fire spots (local). `seed` varies small things. */
let gemGeos: THREE.BufferGeometry[] | null = null;
export function buildProp(g: THREE.Group, look: PropLook, seed: number, acrossX = true): Fire[] {
  const made = madeProp(g, look, seed);
  if (made) return withFlames(g, made);
  const fires: Fire[] = [];
  const v = (seed % 7) / 7;
  switch (look) {
    case 'gate': {
      // S-20: the round arch set into its wall line (gateMesh); turned when the walls are north and south. The crypt map draws its
      // gates itself (full / low with the walls beside them); this path is for galleries and anything else that builds a prop.
      const a = gateMesh(false);
      if (!acrossX) a.rotation.y = Math.PI / 2;
      g.add(a);
      break;
    }
    case 'door':
      bx(g, 0.9, 1.5, 0.16, 'walnut', 0, 0, -0.3, 0.03);
      for (const y of [0.3, 1.1]) bx(g, 0.94, 0.08, 0.2, iron('dusk'), 0, y, -0.3, 0.01);
      bl(g, 0.06, 'gold', 0.3, 0.75, -0.2, 0);
      break;
    case 'barrel': {
      // 29 DEC: an old cask like the tavern's: a belly, staves of two woods, four iron hoops, a sunk lid with boards; moss on its foot and one stave broken off.
      const k = new THREE.Group();
      k.rotation.y = seed * 1.3;
      g.add(k);
      const prof = [[0.25, 0], [0.305, 0.17], [0.325, 0.36], [0.305, 0.55], [0.25, 0.72]] as const;
      const broken = seed % 3 === 0 ? 2 : -1;
      for (let i = 0; i < 10; i++) {
        const top = i === broken ? 3 : prof.length;
        const pos: number[] = [];
        const at = (j: number, e: number): number[] => { const a = ((i + (e ? 0.97 : 0.03)) / 10) * Math.PI * 2; const [r, y] = prof[j]!; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
        for (let j = 0; j + 1 < top; j++) pos.push(...at(j, 0), ...at(j, 1), ...at(j + 1, 1), ...at(j, 0), ...at(j + 1, 1), ...at(j + 1, 0));
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.computeVertexNormals();
        k.add(new THREE.Mesh(geo, mat(i % 3 === 1 ? 'clay' : 'oak')));
      }
      cy(k, 0.243, 0.24, 0.655, 'outline', 0, 0.02, 0, 10); // the dark inside, seen through the gap of the lost stave
      for (const x of [-0.13, 0, 0.13]) bx(k, 0.12, 0.03, 0.42 - Math.abs(x) * 0.8, x ? 'oak' : 'clay', x, 0.67, 0, 0.006);
      for (const [y, r] of [[0.05, 0.272], [0.2, 0.317], [0.46, 0.32], [0.66, 0.272]] as const) {
        const hoop = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.045, 10, 1, true), iron('dusk'));
        hoop.position.y = y + 0.022;
        k.add(hoop);
      }
      for (const [a, r] of [[0.6, 0.1], [1.3, 0.07], [3.9, 0.09]] as const) bl(k, r, a > 2 ? 'forest' : 'pine', Math.sin(a) * 0.27, 0.02, Math.cos(a) * 0.27, 0).scale.y = 0.6;
      break;
    }
    case 'crate': {
      // S-20 (owner: "plain flat boxes"): a slatted supply crate, original: corner posts, three planks a side with dark gaps, a
      // diagonal brace on every face, iron corner caps and a plank lid. Variants by seed: a smaller crate stacked on top (turned),
      // a burlap sack slumped against it, or straw spilling out of a lid left ajar.
      const crate = (p: THREE.Object3D, s: number, x: number, y: number, z: number, lid: boolean): void => {
        const h = 0.54 * s;
        const w = 0.6 * s;
        bx(p, w - 0.04 * s, h - 0.02, w - 0.04 * s, 'walnut', x, y, z, 0.01); // the dark core shows in the plank gaps
        for (let k = 0; k < 3; k++) {
          const py = y + 0.02 * s + k * (h / 3);
          for (const [dx, dz, ww, dd] of [[0, w / 2 - 0.035 * s, w - 0.1 * s, 0.05 * s], [0, -w / 2 + 0.035 * s, w - 0.1 * s, 0.05 * s], [w / 2 - 0.035 * s, 0, 0.05 * s, w - 0.1 * s], [-w / 2 + 0.035 * s, 0, 0.05 * s, w - 0.1 * s]] as const) {
            bx(p, ww, h / 3 - 0.035 * s, dd, k === 1 ? 'tan' : 'oak', x + dx, py, z + dz, 0.008);
          }
        }
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
          bx(p, 0.09 * s, h, 0.09 * s, 'walnut', x + sx * (w / 2 - 0.045 * s), y, z + sz * (w / 2 - 0.045 * s), 0.01);
          bx(p, 0.1 * s, 0.06 * s, 0.1 * s, iron('dusk'), x + sx * (w / 2 - 0.045 * s), y + h - 0.05 * s, z + sz * (w / 2 - 0.045 * s), 0.008);
        }
        // A diagonal brace across each face (low corner to high corner).
        const len = Math.hypot(w - 0.16 * s, h - 0.1 * s);
        const ang = Math.atan2(h - 0.1 * s, w - 0.16 * s);
        for (let f = 0; f < 4; f++) {
          const t = (f * Math.PI) / 2;
          const br = bx(p, len, 0.06 * s, 0.03 * s, 'walnut', 0, 0, 0, 0.008);
          const out = w / 2 + 0.006;
          br.position.set(x + Math.sin(t) * out, y + h / 2, z + Math.cos(t) * out);
          br.rotation.set(0, t, f % 2 ? ang : -ang, 'YXZ');
        }
        if (lid) {
          for (let k = 0; k < 3; k++) bx(p, w + 0.02 * s, 0.05 * s, (w + 0.02 * s) / 3 - 0.02 * s, k === 1 ? 'tan' : 'oak', x, y + h, z - w / 3 + (k * w) / 3, 0.012);
          bx(p, w + 0.04 * s, 0.03 * s, 0.07 * s, 'walnut', x, y + h + 0.05 * s, z, 0.01);
        }
      };
      crate(g, 1, 0, 0, 0, v <= 0.7);
      if (v > 0.4 && v <= 0.7) {
        const top = new THREE.Group();
        top.position.set(0.04, 0.6, -0.02);
        top.rotation.y = 0.5;
        crate(top, 0.62, 0, 0, 0, true);
        g.add(top);
      } else if (v > 0.7) {
        // Lid knocked askew and straw spilling over the rim.
        const lidG = new THREE.Group();
        lidG.position.set(0.12, 0.56, 0.05);
        lidG.rotation.set(0.08, 0.35, -0.12);
        for (let k = 0; k < 3; k++) bx(lidG, 0.62, 0.05, 0.19, k === 1 ? 'tan' : 'oak', 0, 0, -0.2 + k * 0.2, 0.012);
        g.add(lidG);
        for (let i = 0; i < 6; i++) {
          const a = i * 1.1 + seed;
          rod(g, [Math.cos(a) * 0.1, 0.5, Math.sin(a) * 0.1], [Math.cos(a) * 0.3, 0.62 + (i % 2) * 0.05, Math.sin(a) * 0.3], 0.014, mat('butter'), 4);
        }
      } else {
        // A burlap sack slumped against the crate, tied at the neck.
        const sack = new THREE.Mesh(bean(0.2, 0.17, 0.17, 8, 5), mat('tan'));
        sack.position.set(0.43, 0.16, 0.12);
        sack.rotation.z = -0.3;
        g.add(sack);
        cy(g, 0.06, 0.05, 0.06, 'clay', 0.36, 0.35, 0.12, 6).rotation.z = -0.25;
        cy(g, 0.02, 0.07, 0.08, 'tan', 0.33, 0.4, 0.12, 6).rotation.z = -0.3; // the gathered neck flaring out
      }
      break;
    }
    case 'shelf': {
      // 29 Dec: the made bookcase of the walls twice, back to back (the camera goes round it); until its file is in, the plain one.
      const books = wallPiece('books');
      if (books) {
        for (const turn of [0, Math.PI]) {
          const half = new THREE.Mesh(books.geo, wallPropMaterial());
          half.rotation.y = turn;
          g.add(half);
        }
        skullProp(g, 0.2, 1.49, 0, 0.9, 0.3);
        break;
      }
      // A free-standing bookcase, open on both sides (the camera goes round it): sides, top, foot, a middle board, three rows of books.
      for (const sx of [-1, 1]) bx(g, 0.07, 1.42, 0.42, 'oak', sx * 0.43, 0, 0, 0.012);
      bx(g, 1.0, 0.09, 0.48, 'oak', 0, 1.4, 0, 0.02);
      bx(g, 0.94, 0.1, 0.44, 'walnut', 0, 0, 0, 0.012);
      bx(g, 0.8, 1.34, 0.03, 'walnut', 0, 0.06, 0, 0);
      [0.1, 0.53, 0.96].forEach((y, row) => {
        if (row) bx(g, 0.8, 0.05, 0.4, 'walnut', 0, y - 0.05, 0, 0);
        for (const side of [-1, 1]) {
          let x = -0.39;
          for (let i = 0; x < 0.32; i++) {
            const k = (i * 5 + row * 3 + seed + (side > 0 ? 2 : 0)) % 11;
            const w = 0.13 + (k % 3) * 0.035;
            if (k !== 6) bx(g, w - 0.01, 0.25 + (k % 4) * 0.028, 0.15, (['crimson', 'navy', 'forest', 'plum', 'tan', 'pine'] as const)[k % 6]!, x + w / 2, y, side * 0.1, 0);
            x += w;
          }
        }
      });
      skullProp(g, 0.2, 1.49, 0, 0.9, 0.3);
      break;
    }
    case 'statue':
      // STATUE R1: a hooded stone guardian on a plinth, both hands on a sword planted point-down (cryptGuardian, one soft mesh).
      bx(g, 0.62, 0.28, 0.62, rock('mid'), 0, 0, 0, 0.04);
      bx(g, 0.52, 0.06, 0.52, rock('lit'), 0, 0.28, 0, 0.02);
      g.add(cryptGuardian(0.34));
      break;
    case 'brazier':
      for (let i = 0; i < 3; i++) {
        const t = (i / 3) * Math.PI * 2;
        rod(g, [Math.cos(t) * 0.1, 0.75, Math.sin(t) * 0.1], [Math.cos(t) * 0.26, 0, Math.sin(t) * 0.26], 0.03, iron('dusk'));
      }
      cy(g, 0.28, 0.16, 0.18, iron('dusk'), 0, 0.72, 0, 10);
      cy(g, 0.22, 0.22, 0.04, glow('orange', 1.4), 0, 0.88, 0, 10); // coals ON the bowl's top cap (0.9), never level with it
      fires.push({ x: 0, y: 0.9, z: 0, size: 0.16 });
      break;
    case 'campfire':
      for (let i = 0; i < 6; i++) {
        const t = (i / 6) * Math.PI * 2;
        bl(g, 0.09, 'slate', Math.cos(t) * 0.28, 0.05, Math.sin(t) * 0.28, 0);
      }
      rod(g, [-0.2, 0.05, -0.1], [0.2, 0.12, 0.1], 0.05, mat('walnut'));
      rod(g, [-0.2, 0.12, 0.1], [0.2, 0.05, -0.1], 0.05, mat('walnut'));
      cy(g, 0.12, 0.16, 0.05, glow('orange', 1.2), 0, 0.04, 0, 8);
      fires.push({ x: 0, y: 0.12, z: 0, size: 0.18 });
      break;
    case 'sarcophagus':
      // A stone coffin on a step: panelled sides, a heavy lid with somebody asleep on it, hands on his sword.
      bx(g, 0.78, 0.09, 1.0, rock('deep'), 0, 0, 0, 0.02);
      bx(g, 0.6, 0.38, 0.86, rock('mid'), 0, 0.09, 0, 0.03);
      for (const sx of [-1, 1]) for (const z of [-0.27, 0, 0.27]) bx(g, 0.02, 0.22, 0.18, rock('deep'), sx * 0.302, 0.17, z, 0);
      for (const sz of [-1, 1]) bx(g, 0.36, 0.22, 0.02, rock('deep'), 0, 0.17, sz * 0.432, 0);
      bx(g, 0.72, 0.1, 0.98, rock('lit'), 0, 0.47, 0, 0.03);
      g.add(new THREE.Mesh(lumpGeo(0.38, 0.2, 0.58, 2.8, 9, 5).translate(0, 0.6, 0.12), rock('pale')));
      g.add(new THREE.Mesh(lumpGeo(0.24, 0.2, 0.24, 2.4, 8, 5).translate(0, 0.65, -0.28), rock('pale')));
      bx(g, 0.34, 0.06, 0.24, rock('mid'), 0, 0.56, -0.32, 0.02);
      bx(g, 0.05, 0.03, 0.5, 'silver', 0, 0.695, 0.16, 0);
      bx(g, 0.2, 0.035, 0.05, 'gold', 0, 0.695, -0.06, 0);
      break;
    case 'fountain':
      cy(g, 0.46, 0.5, 0.3, rock('mid'), 0, 0, 0, 14);
      cy(g, 0.4, 0.4, 0.04, glow('cyan', 0.5), 0, 0.27, 0, 14);
      cy(g, 0.08, 0.1, 0.7, rock('lit'), 0, 0.3, 0, 8);
      cy(g, 0.2, 0.06, 0.08, rock('lit'), 0, 0.95, 0, 10);
      break;
    case 'pillar':
      bx(g, 0.56, 0.12, 0.56, rock('deep'), 0, 0, 0, 0.02);
      cy(g, 0.22, 0.26, 0.1, rock('lit'), 0, 0.12, 0, 10);
      cy(g, 0.17, 0.2, 1.5, rock('mid'), 0, 0.2, 0, 10);
      cy(g, 0.205, 0.205, 0.06, rock('lit'), 0, 0.92, 0, 10);
      cy(g, 0.26, 0.18, 0.12, rock('lit'), 0, 1.68, 0, 10);
      bx(g, 0.56, 0.12, 0.56, rock('deep'), 0, 1.8, 0, 0.02);
      break;
    case 'candles':
      // A tall iron stand with three candles round a fat one, wax run down over the plate.
      cy(g, 0.035, 0.035, 0.84, iron('dusk'), 0, 0, 0, 6);
      cy(g, 0.17, 0.2, 0.05, iron('dusk'), 0, 0, 0, 8);
      cy(g, 0.2, 0.08, 0.07, iron('dusk'), 0, 0.82, 0, 8);
      cy(g, 0.17, 0.19, 0.03, 'sand', 0, 0.885, 0, 8);
      for (const [x, z, h, r] of [[0, 0, 0.26, 0.05], [0.13, 0.05, 0.13, 0.033], [-0.12, 0.07, 0.17, 0.035], [0.03, -0.13, 0.15, 0.033]] as const) {
        cy(g, r, r * 1.15, h, 'cream', x, 0.9, z, 6);
        if (x > -0.1) fires.push({ x, y: 0.9 + h, z, size: r > 0.04 ? 0.075 : 0.05 }); // one has gone out
      }
      break;
    case 'bones':
      for (let i = 0; i < 4; i++) {
        const t = seed * 1.3 + i * 1.9;
        const [ax, az, bxx, bz] = [Math.cos(t) * 0.27, Math.sin(t) * 0.27, Math.cos(t + 2.2) * 0.14, Math.sin(t + 2.2) * 0.14];
        rod(g, [ax, 0.035, az], [bxx, 0.045, bz], 0.026, mat('cream'), 4);
        for (const [x, z] of [[ax, az], [bxx, bz]] as const) bx(g, 0.07, 0.06, 0.07, 'cream', x, 0.005, z, 0);
      }
      skullProp(g, 0.06, 0, -0.04, 1, seed);
      if (seed % 3 === 0) {
        skullProp(g, -0.17, 0, 0.1, 0.9, seed + 2);
        skullProp(g, -0.05, 0.17, 0.03, 0.85, seed + 1);
      }
      break;
    case 'rubble':
      for (let i = 0; i < 6; i++) {
        const w = 0.13 + ((seed + i * 3) % 4) * 0.045;
        const b = bx(g, w, w * 0.62, w * 0.8, rock(i % 3 === 0 ? 'lit' : i % 3 === 1 ? 'mid' : 'deep'), Math.cos(i * 2.4 + seed) * (0.06 + i * 0.045), 0, Math.sin(i * 2.4 + seed) * (0.06 + i * 0.045), 0.02);
        b.rotation.y = i * 1.3 + seed;
      }
      break;
    case 'cluster':
      dressPiece(g, 'cluster', 1.15 + v * 0.35);
      break;
    case 'bigcap':
      dressPiece(g, 'bigcap', 1.05 + v * 0.45);
      break;
    case 'timber':
      dressPiece(g, 'timber', 1.1);
      for (let i = 0; i < 4; i++) bx(g, 0.24, 0.16, 0.2, rock(i % 2 ? 'mid' : 'lit'), Math.cos(i * 1.7 + seed) * 0.26, 0, Math.sin(i * 1.7 + seed) * 0.26, 0.03).rotation.y = i * 1.3;
      break;
    case 'heap': {
      // A piece of the roof that came down: big wall blocks tumbled over each other, a drum of a broken pillar on some.
      const tones = ['deep', 'mid', 'lit', 'mid', 'deep', 'lit', 'mid'] as const;
      tones.forEach((tone, i) => {
        const up = i > 4;
        const a = i * 2.4 + seed;
        const d = up ? 0.09 : 0.24;
        const w = up ? 0.34 : 0.36 + ((seed + i * 3) % 3) * 0.06;
        const b = bx(g, w, w * 0.62, w * 0.78, rock(tone), Math.cos(a) * d, up ? 0.2 + (i - 5) * 0.16 : 0, Math.sin(a) * d, 0.035);
        b.rotation.set(up ? 0.22 : (i % 3) * 0.07, a, up ? -0.18 : (i % 2) * 0.09);
      });
      if (seed % 2 === 0) {
        const drum = cy(g, 0.17, 0.17, 0.46, rock('pale'), 0.2, 0.24, 0.14, 10);
        drum.rotation.set(Math.PI / 2, 0, 0.7);
      }
      break;
    }
    case 'gems': {
      // A little heap of the game's own gems.
      if (!gemGeos) gemGeos = [[1, ['navy', 'blue', 'sky']], [5, ['forest', 'green', 'lime']], [10, ['crimson', 'red', 'rose']]].map(([d, ramp]) => gemShapeGeometry(d as 1 | 5 | 10, ramp as [PaletteName, PaletteName, PaletteName], new THREE.Vector3(-0.4, 1, 0.5)));
      for (let i = 0; i < 9; i++) {
        const m = new THREE.Mesh(gemGeos[(i + seed) % 3]!, pieceGlow);
        const a = i * 2.4 + seed;
        const top = i > 6;
        m.scale.setScalar(0.1);
        m.position.set(Math.cos(a) * (top ? 0.05 : 0.09 + i * 0.022), top ? 0.16 : 0.07, Math.sin(a) * (top ? 0.05 : 0.09 + i * 0.022));
        m.rotation.set(i * 0.5, a, i * 0.3);
        g.add(m);
      }
      break;
    }
    case 'web': {
      const m = new THREE.MeshStandardMaterial({ color: PALETTE[19], transparent: true, opacity: 0.35, roughness: 1, side: THREE.DoubleSide, depthWrite: false });
      const web = new THREE.Mesh(new THREE.CircleGeometry(0.42, 6, 0, Math.PI / 2), m);
      web.position.set(-0.48, 1.1, -0.48);
      web.rotation.y = Math.PI / 4;
      g.add(web);
      break;
    }
    case 'banner': {
      // FIXLIST S-11: a banner with no wall behind it hung in mid air at head height (the avatar walks through it: not solid). In the
      // open it is a FALLEN banner: the cloth lies on the floor in two soft folds with its gold band, the pole snapped beside
      // it. Nothing stands above 0.08, so it never reaches the avatar. A banner with a wall to the north hangs on it (cryptMap3d).
      const cloth = seed % 2 ? 'crimson' : 'navy';
      const fold = bx(g, 0.46, 0.022, 0.5, cloth, 0, 0.004, -0.2, 0.008);
      fold.rotation.x = -0.05;
      const tail = bx(g, 0.44, 0.022, 0.4, cloth, 0.02, 0.008, 0.24, 0.008);
      tail.rotation.set(0.07, 0.12, 0);
      bx(g, 0.5, 0.026, 0.06, 'gold', 0, 0.012, -0.44, 0.008);
      rod(g, [-0.34, 0.035, -0.5], [0.22, 0.035, -0.48], 0.022, mat('walnut'));
      rod(g, [0.26, 0.03, -0.42], [0.44, 0.03, -0.2], 0.022, mat('walnut'));
      bl(g, 0.035, 'gold', -0.36, 0.04, -0.5, 0);
      break;
    }
    case 'fungus': {
      // S-20: a glowcap patch ROOTED in a dark moss mound (it read as caps floating in the void): round domed caps with pale gills
      // under them, one big cap and three small, stems that lean out, two loose spores glowing on the moss.
      const moss = new THREE.Mesh(bean(0.3, 0.05, 0.26, 8, 3), mat('pine'));
      moss.position.set(0, 0.01, 0);
      g.add(moss);
      bl(g, 0.07, 'forest', 0.16, 0.03, -0.12, 0).scale.set(1.3, 0.5, 1);
      const capGeo = (r: number): THREE.BufferGeometry => new THREE.SphereGeometry(r, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2);
      for (let i = 0; i < 4; i++) {
        const big = i === 0;
        const a = i * 2.1 + seed * 0.7;
        const d = big ? 0.04 : 0.17;
        const x = Math.cos(a) * d;
        const z = Math.sin(a) * d;
        const h = big ? 0.24 : 0.1 + (i % 2) * 0.05;
        const r = big ? 0.13 : 0.065 + (i % 2) * 0.02;
        const lean = big ? 0 : 0.25;
        const tx = x + Math.cos(a) * lean * h;
        const tz = z + Math.sin(a) * lean * h;
        rod(g, [x, 0.02, z], [tx, h, tz], big ? 0.035 : 0.02, mat('cream'), 6);
        cy(g, r * 0.8, r * 0.55, 0.02, mat('sky'), tx, h - 0.015, tz, 9); // the gills: a pale ring under the cap
        const cap = new THREE.Mesh(capGeo(r), glow('cyan', big ? 1.0 : 0.8));
        cap.position.set(tx, h, tz);
        cap.scale.y = 0.75;
        g.add(cap);
        if (big) for (const [ox, oz] of [[0.05, 0.03], [-0.04, 0.06], [0.01, -0.06]] as const) bl(g, 0.018, 'white', tx + ox, h + 0.08, tz + oz, 0);
      }
      for (const [x, z] of [[-0.2, 0.08], [0.1, 0.2]] as const) bl(g, 0.022, glow('cyan', 1.2), x, 0.06, z, 0);
      break;
    }
    default:
      bx(g, 0.5, 0.35 + v * 0.3, 0.5, 'slate', 0, 0, 0, 0.06);
  }
  return withFlames(g, fires);
}

/** A real flame on every burning spot (brazier, campfire, candles): fx/flame3d.ts animates itself and is never merged. */
function withFlames(g: THREE.Group, fires: Fire[]): Fire[] {
  for (const f of fires) {
    const fl = flameMesh(f.size);
    fl.position.set(f.x, f.y, f.z);
    g.add(fl);
  }
  return fires;
}

/** A vertical glow: bright at the foot, gone at the top (alpha gradient, additive). */
function beamTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1;
  c.height = 32;
  const g = c.getContext('2d')!;
  for (let y = 0; y < 32; y++) {
    g.fillStyle = `rgba(255,255,255,${((y / 31) ** 2).toFixed(3)})`;
    g.fillRect(0, y, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  return t;
}

/**
 * The stairs down at the exit: a dark well with steps sinking into it, a chipped stone frame with tarnished brass edges and cold light between the steps
 * (RUN 3D-3 #6: it must stand out on dark stone; 28 Dec: no arcade portal any more, so the brass is dull and the light stays low). Static parts are merged; returns the beam material (the map pulses it).
 */
export function buildStairs(g: THREE.Group): THREE.MeshBasicMaterial {
  bx(g, 1, 0.06, 1, dark(), 0, -0.02, 0, 0.01);
  for (let i = 0; i < 4; i++) bx(g, 0.8, 0.04, 0.2, stone(), 0, 0.02 - i * 0.002, -0.3 + i * 0.2, 0.01);
  for (let i = 0; i < 4; i++) bx(g, 0.8, 0.05, 0.18, mat('ink'), 0, 0.03, -0.3 + i * 0.2 + 0.02, 0.005).scale.set(1 - i * 0.18, 1, 1);
  for (let i = 0; i < 4; i++) bx(g, 0.78 - i * 0.14, 0.012, 0.035, glow('cyan', 0.9), 0, 0.082, -0.37 + i * 0.2, 0);
  // The frame: stone kerbs on all four sides with a gold edge on top (catches the eye like the chests).
  for (const s of [-1, 1]) {
    bx(g, 0.12, 0.22, 1, 'slate', s * 0.46, 0, 0, 0.02);
    bx(g, 0.05, 0.03, 1.02, glow('oak', 0.3), s * 0.46, 0.22, 0, 0.01);
    bx(g, 0.8, 0.14, 0.1, 'slate', 0, 0, s * 0.46, 0.02);
    bx(g, 0.8, 0.03, 0.05, glow('oak', 0.3), 0, 0.14, s * 0.46, 0.01);
  }
  // Corner stones, one of them broken off, and two chips on the floor.
  for (const [x, z, h] of [[-1, -1, 0.34], [1, -1, 0.31], [-1, 1, 0.33], [1, 1, 0.19]] as const) bx(g, 0.17, h, 0.17, stone(), x * 0.45, 0, z * 0.45, 0.025);
  for (const [x, z, s, a] of [[0.33, 0.4, 0.09, 0.5], [0.24, 0.33, 0.055, 1.1]] as const) bx(g, s, s * 0.7, s, 'slate', x, 0.08, z, 0.01).rotation.y = a;
  mergeStatic(g);
  rimAll(g, '#8fe8ff', 0.6, 2);
  const beamMat = new THREE.MeshBasicMaterial({ color: PALETTE[18], alphaMap: beamTexture(), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.8, 16, 1, true), beamMat);
  beam.position.y = 0.42;
  beam.userData.dynamic = true;
  g.add(beam);
  return beamMat;
}

/** A chest (mobs/chestShape.ts, sheet crypte.png): planks in grey iron, the same recipe as the mimic's (mobs/beasts.ts), or 'golden': GOLD all over with a
 *  red lock (Bouwlijst 67). The lid is a child named 'lid' (hinged at the back). */
const chestProtos = new Map<string, THREE.Group>();
export function buildChest(kind: 'wooden' | 'golden'): THREE.Group {
  let proto = chestProtos.get(kind);
  if (!proto) {
    const k = new MobKit(false);
    k.grade = k.round = true;
    k.finish = { byTone: true, foot: 0.2, key: `chest|${kind}` };
    const lid = k.joint(k.pose, 'lid', 0, CHEST.h, -CHEST.d / 2);
    chestParts(k, k.pose, lid, CHEST_LOOKS[kind]);
    k.bake();
    // A little of its OWN colour in the dark (no light round it), so a chest is still found on dark stone.
    k.glow.self.value = kind === 'golden' ? 0.3 : 0.2;
    lid.userData.dynamic = true;
    chestProtos.set(kind, (proto = k.root));
  }
  // Every chest shares the two meshes; only its lid turns by itself.
  return proto.clone();
}

let coinProto: THREE.Group | null = null;

/** A coin that jumps out of an opened chest. What lies on the floor is a drop shape, the same as in the mine (fx/dropShapes.ts dropModel). */
export function buildCoin(): THREE.Group {
  if (!coinProto) {
    coinProto = new THREE.Group();
    cy(coinProto, 0.11, 0.11, 0.04, mat('gold', 0.25), 0, 0, 0, 12).rotation.x = Math.PI / 2;
  }
  return coinProto.clone();
}

/** Enemy parts the view animates (names): 'body' (squash), 'wingL'/'wingR' (bats). Every mesh gets its own material copy for the flash. */
export function buildEnemy(kind: EnemyKind, mimic: boolean): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Group();
  body.name = 'body';
  g.add(body);
  const eyes = (p: THREE.Object3D, y: number, z: number, gap: number, r = 0.06, col: 'white' | 'red' = 'white'): void => {
    for (const s of [-1, 1]) {
      bl(p, r, col === 'red' ? mat('red', 1.4) : 'white', s * gap, y, z, 1);
      if (col === 'white') bl(p, r * 0.55, 'outline', s * gap, y, z + r * 0.6, 0);
    }
  };
  if (kind === 'slime') {
    const m = new THREE.MeshStandardMaterial({ color: PALETTE[13], roughness: 0.3, metalness: 0, transparent: true, opacity: 0.9, emissive: new THREE.Color(PALETTE[12]), emissiveIntensity: 0.12 });
    const blob = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), m);
    blob.scale.set(1, 0.95, 1);
    blob.position.y = 0;
    body.add(blob);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.35, 0.06, 16), m);
    base.position.y = 0.03;
    body.add(base);
    bl(body, 0.08, 'lime', -0.12, 0.26, 0.1, 1);
    eyes(body, 0.2, 0.24, 0.1, 0.065);
  } else if (kind === 'bat') {
    body.position.y = 1.0;
    bl(body, 0.17, 'plum', 0, 0, 0, 1);
    bl(body, 0.12, 'plum', 0, 0.16, 0.02, 1);
    for (const s of [-1, 1]) {
      const w = new THREE.Group();
      w.name = s < 0 ? 'wingL' : 'wingR';
      w.userData.dynamic = true; // flaps: stays its own mesh, out of the body merge
      w.position.set(s * 0.12, 0.05, 0);
      bx(w, 0.42, 0.04, 0.26, 'night', s * 0.22, 0, 0, 0.01);
      body.add(w);
      bx(body, 0.05, 0.1, 0.05, 'plum', s * 0.07, 0.27, 0, 0.01);
    }
    eyes(body, 0.17, 0.12, 0.05, 0.03, 'red');
  } else {
    // Skeleton (also a woken mimic) and the Bone King: bone boxes, a skull, glowing eyes; the king is bigger with a crown.
    const king = kind === 'bone_king';
    const s = king ? 1.35 : 1;
    body.scale.setScalar(s);
    for (const x of [-1, 1]) {
      bx(body, 0.08, 0.5, 0.08, 'cream', x * 0.1, 0, 0, 0.02);
      bx(body, 0.07, 0.42, 0.07, 'cream', x * 0.24, 0.62, 0.02, 0.02);
    }
    bx(body, 0.3, 0.08, 0.14, 'sand', 0, 0.5, 0, 0.02);
    for (let i = 0; i < 3; i++) bx(body, 0.34 - i * 0.03, 0.05, 0.18, 'cream', 0, 0.66 + i * 0.12, 0, 0.02);
    bx(body, 0.05, 0.42, 0.05, 'sand', 0, 0.56, -0.04, 0.01);
    bx(body, 0.3, 0.28, 0.28, 'cream', 0, 1.06, 0, 0.07);
    bx(body, 0.22, 0.08, 0.2, 'sand', 0, 1.0, 0.06, 0.03);
    eyes(body, 1.2, 0.14, 0.07, 0.04, 'red');
    if (mimic) bx(body, 0.5, 0.3, 0.36, 'oak', 0, 0.2, -0.12, 0.03);
    else rod(body, [0.24, 0.56, 0.05], [0.24, 0.56, 0.52], 0.025, iron('steel'));
    if (king) {
      cy(body, 0.17, 0.17, 0.1, mat('gold', 0.5), 0, 1.34, 0, 8);
      for (let i = 0; i < 5; i++) {
        const t = (i / 5) * Math.PI * 2;
        cy(body, 0.0, 0.04, 0.1, mat('gold', 0.5), Math.cos(t) * 0.15, 1.44, Math.sin(t) * 0.15, 4);
      }
      bx(body, 0.5, 0.7, 0.06, 'crimson', 0, 0.45, -0.17, 0.02);
    }
  }
  // The static body parts merge into ONE mesh per material (a skeleton was ~16 draw calls). Wings stay apart.
  mergeStatic(body);
  // Own material copies so one enemy can flash on its own: one per merged mesh (the flash sets emissive per enemy, so these are not shared).
  // The rim program is the same for every copy of a kind (customProgramCacheKey), so it compiles once.
  const rim = kind === 'slime' ? '#c8ff9a' : kind === 'bat' ? '#e0a0ff' : '#ffe0c0';
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.material = (o.material as THREE.MeshStandardMaterial).clone();
      o.castShadow = false;
      const mm = o.material as THREE.MeshStandardMaterial;
      if (mm instanceof THREE.MeshStandardMaterial) addRim(mm, rim, 1.1, 1.8);
    }
  });
  return g;
}

/** A health bar over an enemy: two sprites (always face the camera); setFrac shrinks the red part from the right. */
/** C-C 19 Dec C: an elder's NAME over its health bar: one sprite, its canvas material shared per name (a handful of elders, never
 *  disposed). World height NAME_TAG_H; drawn over the walls like the bar (no depth test). */
const NAME_TAG_H = 0.24;
const NAME_PX = 32;
const nameMats = new Map<string, { mat: THREE.SpriteMaterial; aspect: number }>();
export function buildNameTag(text: string): THREE.Sprite {
  let m = nameMats.get(text);
  if (!m) {
    const font = "bold 22px 'Pixelify Sans', monospace";
    const probe = document.createElement('canvas').getContext('2d');
    if (probe) probe.font = font;
    const w = Math.ceil((probe?.measureText(text).width ?? text.length * 12) + 16);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = NAME_PX;
    const g = canvas.getContext('2d');
    if (g) {
      g.imageSmoothingEnabled = false;
      g.fillStyle = 'rgba(24,20,37,0.78)';
      g.fillRect(2, 3, w - 4, NAME_PX - 6);
      g.font = font;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#feae34';
      g.fillText(text, w / 2, NAME_PX / 2 + 1);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    m = { mat: new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false }), aspect: w / NAME_PX };
    nameMats.set(text, m);
  }
  const s = new THREE.Sprite(m.mat);
  s.scale.set(NAME_TAG_H * m.aspect, NAME_TAG_H, 1);
  s.renderOrder = 12;
  return s;
}
