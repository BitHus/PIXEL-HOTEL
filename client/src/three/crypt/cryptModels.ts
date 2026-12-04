// 3D crypt models (original, chunky, code-built): props by look, gates, the stairs down, chests, enemies, ground drops.
// Cool and dark stone, bone and iron; warm only where fire burns. Frame: centred on the block, floor y = 0, 1 unit = 32 px.
// Fire spots are returned (fires), never built as meshes here: the world adds its own flickering flames and the light pool.
import * as THREE from 'three';
import { PALETTE, RANK_COLORS, type EnemyKind, type PaletteName, type Rank } from '@pixel-hotel/shared';
import { bean, capsule, heightShade, SoftPart, softMat } from '../models/softBake.ts';
import { mat } from '../kit.ts';
import { mergeStatic } from '../room/mergeStatic.ts';
import { flameMesh } from '../fx/flame3d.ts';
import { bl, bx, cy, iron, glow, rod } from '../models/common.ts';
import { CRYPT_LINTEL_Y, type PropLook } from './cryptLayout.ts';

export type Fire = { x: number; y: number; z: number; size: number };

const stone = (): THREE.Material => mat('slate');
const dark = (): THREE.Material => mat('dusk');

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
  const m = s.mesh(softMat(0.9), heightShade(0, 1.2, 0.72, 1.05));
  m.position.y = y0;
  return m;
}

/** Builds one prop; returns the fire spots (local). `seed` varies small things. */
export function buildProp(g: THREE.Group, look: PropLook, seed: number, acrossX = true): Fire[] {
  const fires: Fire[] = [];
  const v = (seed % 7) / 7;
  switch (look) {
    case 'gate': {
      // Two pillars at the block edges and a lintel above the avatar's head; turned when the walls are north and south.
      const a = new THREE.Group();
      for (const s of [-1, 1]) {
        bx(a, 0.26, CRYPT_LINTEL_Y + 0.1, 0.34, 'slate', s * 0.42, 0, 0, 0.03);
        bx(a, 0.32, 0.12, 0.4, 'dusk', s * 0.42, 0, 0, 0.02);
      }
      bx(a, 1.16, 0.3, 0.38, 'slate', 0, CRYPT_LINTEL_Y, 0, 0.04);
      bx(a, 0.22, 0.22, 0.42, 'steel', 0, CRYPT_LINTEL_Y + 0.04, 0, 0.03);
      if (!acrossX) a.rotation.y = Math.PI / 2;
      g.add(a);
      break;
    }
    case 'door':
      bx(g, 0.9, 1.5, 0.16, 'walnut', 0, 0, -0.3, 0.03);
      for (const y of [0.3, 1.1]) bx(g, 0.94, 0.08, 0.2, iron('dusk'), 0, y, -0.3, 0.01);
      bl(g, 0.06, 'gold', 0.3, 0.75, -0.2, 0);
      break;
    case 'barrel':
      cy(g, 0.3, 0.27, 0.72, 'oak', 0, 0, 0, 12);
      for (const y of [0.12, 0.56]) cy(g, 0.315, 0.315, 0.05, iron('dusk'), 0, y, 0, 12);
      cy(g, 0.26, 0.26, 0.03, 'walnut', 0, 0.72, 0, 12);
      break;
    case 'crate':
      bx(g, 0.62, 0.56, 0.62, 'oak', 0, 0, 0, 0.03);
      bx(g, 0.66, 0.08, 0.66, 'walnut', 0, 0.5, 0, 0.02);
      if (v > 0.4) bx(g, 0.44, 0.4, 0.44, 'clay', 0.06, 0.58, -0.04, 0.03);
      break;
    case 'shelf':
      bx(g, 0.9, 1.4, 0.34, 'walnut', 0, 0, -0.26, 0.03);
      for (const y of [0.35, 0.75, 1.1]) {
        bx(g, 0.84, 0.05, 0.3, 'oak', 0, y, -0.22, 0.01);
        for (let i = 0; i < 4; i++) bx(g, 0.1, 0.22, 0.18, (['crimson', 'navy', 'forest', 'plum'] as const)[(i + seed) % 4]!, -0.3 + i * 0.18, y + 0.05, -0.22, 0.01);
      }
      break;
    case 'statue':
      // STATUE R1: a hooded stone guardian on a plinth, both hands on a sword planted point-down (cryptGuardian, one soft mesh).
      bx(g, 0.62, 0.28, 0.62, 'slate', 0, 0, 0, 0.04);
      bx(g, 0.52, 0.06, 0.52, 'steel', 0, 0.28, 0, 0.02);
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
      bx(g, 0.62, 0.5, 0.92, 'slate', 0, 0, 0, 0.04);
      bx(g, 0.68, 0.12, 0.98, 'steel', 0, 0.5, 0, 0.03);
      bx(g, 0.26, 0.06, 0.5, 'silver', 0, 0.62, 0.05, 0.02);
      bl(g, 0.1, 'silver', 0, 0.68, -0.3, 0);
      break;
    case 'fountain':
      cy(g, 0.46, 0.5, 0.3, 'slate', 0, 0, 0, 14);
      cy(g, 0.4, 0.4, 0.04, glow('cyan', 0.5), 0, 0.27, 0, 14);
      cy(g, 0.08, 0.1, 0.7, 'steel', 0, 0.3, 0, 8);
      cy(g, 0.2, 0.06, 0.08, 'steel', 0, 0.95, 0, 10);
      break;
    case 'pillar':
      bx(g, 0.46, 0.14, 0.46, 'dusk', 0, 0, 0, 0.02);
      cy(g, 0.17, 0.19, 1.7, 'slate', 0, 0.12, 0, 10);
      bx(g, 0.44, 0.14, 0.44, 'dusk', 0, 1.8, 0, 0.02);
      break;
    case 'candles':
      cy(g, 0.03, 0.03, 0.9, iron('dusk'), 0, 0, 0, 6);
      cy(g, 0.16, 0.12, 0.05, iron('dusk'), 0, 0, 0, 8);
      for (const [x, z, h] of [[0, 0, 0.18], [0.1, 0.04, 0.12], [-0.09, 0.05, 0.14]] as const) {
        cy(g, 0.03, 0.03, h, 'cream', x, 0.9, z, 6);
        fires.push({ x, y: 0.9 + h, z, size: 0.05 });
      }
      break;
    case 'bones':
      for (let i = 0; i < 4; i++) {
        const t = seed * 1.3 + i * 1.9;
        rod(g, [Math.cos(t) * 0.25, 0.03, Math.sin(t) * 0.25], [Math.cos(t + 2.2) * 0.12, 0.04, Math.sin(t + 2.2) * 0.12], 0.025, mat('cream'));
      }
      bl(g, 0.09, 'cream', 0.08, 0.08, -0.06, 1);
      bl(g, 0.022, 'outline', 0.05, 0.1, 0.02, 0);
      bl(g, 0.022, 'outline', 0.11, 0.1, 0.02, 0);
      break;
    case 'rubble':
      for (let i = 0; i < 5; i++) bl(g, 0.07 + ((seed + i) % 3) * 0.03, i % 2 ? 'slate' : 'dusk', Math.cos(i * 2.4 + seed) * 0.25, 0.04, Math.sin(i * 2.4 + seed) * 0.25, 0);
      break;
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
      // open it is a FALLEN banner: the cloth lies on the floor in two soft folds with its gold band and emblem, the pole snapped beside
      // it. Nothing stands above 0.08, so it never reaches the avatar. A banner with a wall to the north hangs on it (cryptMap3d).
      const cloth = seed % 2 ? 'crimson' : 'navy';
      const fold = bx(g, 0.46, 0.022, 0.5, cloth, 0, 0.004, -0.2, 0.008);
      fold.rotation.x = -0.05;
      const tail = bx(g, 0.44, 0.022, 0.4, cloth, 0.02, 0.008, 0.24, 0.008);
      tail.rotation.set(0.07, 0.12, 0);
      bx(g, 0.5, 0.026, 0.06, 'gold', 0, 0.012, -0.44, 0.008);
      const dia = bx(g, 0.12, 0.02, 0.12, 'gold', 0, 0.022, -0.16, 0.004);
      dia.rotation.y = Math.PI / 4;
      rod(g, [-0.34, 0.035, -0.5], [0.22, 0.035, -0.48], 0.022, mat('walnut'));
      rod(g, [0.26, 0.03, -0.42], [0.44, 0.03, -0.2], 0.022, mat('walnut'));
      bl(g, 0.035, 'gold', -0.36, 0.04, -0.5, 0);
      break;
    }
    case 'fungus':
      for (let i = 0; i < 4; i++) {
        const x = Math.cos(i * 1.7 + seed) * 0.2;
        const z = Math.sin(i * 1.7 + seed) * 0.2;
        const h = 0.08 + (i % 3) * 0.05;
        cy(g, 0.025, 0.03, h, 'cream', x, 0, z, 6);
        cy(g, 0.02, 0.09, 0.06, glow('cyan', 0.9), x, h, z, 8);
      }
      break;
    default:
      bx(g, 0.5, 0.35 + v * 0.3, 0.5, 'slate', 0, 0, 0, 0.06);
  }
  // A real flame on every burning spot (brazier, campfire, candles): fx/flame3d.ts animates itself and is never merged.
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
 * The stairs down at the exit: a dark well with steps sinking into it, a GOLD-trimmed stone frame and a cold glow rising out of it
 * (RUN 3D-3 #6: it must stand out on dark stone). Static parts are merged; returns the beam material (the map pulses it).
 */
export function buildStairs(g: THREE.Group): THREE.MeshBasicMaterial {
  bx(g, 1, 0.06, 1, dark(), 0, -0.02, 0, 0.01);
  for (let i = 0; i < 4; i++) bx(g, 0.8, 0.04, 0.2, stone(), 0, 0.02 - i * 0.002, -0.3 + i * 0.2, 0.01);
  for (let i = 0; i < 4; i++) bx(g, 0.8, 0.05, 0.18, mat('ink'), 0, 0.03, -0.3 + i * 0.2 + 0.02, 0.005).scale.set(1 - i * 0.18, 1, 1);
  cy(g, 0.42, 0.42, 0.02, glow('cyan', 1.1), 0, 0.03, 0, 16);
  // The frame: stone kerbs on all four sides with a gold edge on top (catches the eye like the chests).
  for (const s of [-1, 1]) {
    bx(g, 0.12, 0.22, 1, 'slate', s * 0.46, 0, 0, 0.02);
    bx(g, 0.05, 0.03, 1.02, glow('gold', 0.55), s * 0.46, 0.22, 0, 0.01);
    bx(g, 0.8, 0.14, 0.1, 'slate', 0, 0, s * 0.46, 0.02);
    bx(g, 0.8, 0.03, 0.05, glow('gold', 0.55), 0, 0.14, s * 0.46, 0.01);
  }
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) bl(g, 0.05, glow('gold', 0.8), x * 0.46, 0.26, z * 0.46, 0);
  mergeStatic(g);
  rimAll(g, '#8fe8ff', 0.8, 2);
  const beamMat = new THREE.MeshBasicMaterial({ color: PALETTE[18], alphaMap: beamTexture(), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 1.5, 16, 1, true), beamMat);
  beam.position.y = 0.75;
  beam.userData.dynamic = true;
  g.add(beam);
  return beamMat;
}

/** A chest: wooden (oak and iron) or golden. The lid is a child named 'lid' (hinged at the back). */
export function buildChest(kind: 'wooden' | 'golden'): THREE.Group {
  const g = new THREE.Group();
  const body = kind === 'golden' ? 'gold' : 'oak';
  const band = kind === 'golden' ? 'butter' : 'dusk';
  // RUN 3D-3 #6: gold-trimmed corners and lid rim with a faint glow, so a chest stands out on dark stone (a warm thing in the cold).
  const trim = glow(kind === 'golden' ? 'butter' : 'gold', kind === 'golden' ? 0.7 : 0.45);
  bx(g, 0.62, 0.36, 0.42, body, 0, 0, 0, 0.03);
  for (const s of [-1, 1]) bx(g, 0.06, 0.37, 0.44, iron(band), s * 0.22, 0, 0, 0.01);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) bx(g, 0.05, 0.37, 0.05, trim, x * 0.3, 0, z * 0.2, 0.01);
  bx(g, 0.64, 0.035, 0.45, trim, 0, 0.33, 0, 0.01); // 0.45: never level with the bands' fronts (z-fight)
  const lid = new THREE.Group();
  lid.name = 'lid';
  lid.userData.dynamic = true;
  lid.position.set(0, 0.36, -0.21);
  bx(lid, 0.64, 0.16, 0.44, body, 0, 0, 0.21, 0.05);
  bx(lid, 0.66, 0.035, 0.46, trim, 0, 0.13, 0.21, 0.01);
  bx(lid, 0.12, 0.14, 0.05, glow('gold', 0.9), 0, -0.05, 0.44, 0.01);
  g.add(lid);
  mergeStatic(g);
  rimAll(g, kind === 'golden' ? '#ffd45a' : '#ffa040', 0.85, 2);
  return g;
}

/** A small loot thing on the ground: a coin, a gem, or a cube in the rank's colour. */
export function buildDrop(item: string, rank: Rank): THREE.Group {
  const g = new THREE.Group();
  if (item === 'gold') {
    const c = cy(g, 0.11, 0.11, 0.04, mat('gold', 0.25), 0, 0, 0, 12);
    c.rotation.x = Math.PI / 2;
  } else if (item === 'gem') {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), mat('cyan', 0.6));
    g.add(m);
  } else {
    const col = new THREE.Color(PALETTE[RANK_COLORS[rank]] ?? '#ffffff');
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: rank === 'common' ? 0.15 : 0.6, roughness: 0.6 }));
    g.add(m);
  }
  return g;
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
export function buildHealthBar(): { root: THREE.Group; setFrac(f: number): void } {
  const root = new THREE.Group();
  const w = 0.62;
  const back = new THREE.Sprite(new THREE.SpriteMaterial({ color: PALETTE[25], depthTest: false }));
  back.scale.set(w + 0.06, 0.11, 1);
  const front = new THREE.Sprite(new THREE.SpriteMaterial({ color: PALETTE[8], depthTest: false }));
  front.center.set(0, 0.5);
  front.scale.set(w, 0.07, 1);
  front.position.x = -w / 2;
  back.renderOrder = 10;
  front.renderOrder = 11;
  root.add(back, front);
  return {
    root,
    setFrac(f) {
      front.scale.x = Math.max(0.001, w * Math.min(1, Math.max(0, f)));
    },
  };
}
