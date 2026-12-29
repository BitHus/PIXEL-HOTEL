// PUDDOCK THE GUIDE FROG (owner 29 Dec: "the tutorial frog is still a weak model", "he should become a bit mysterious"): a small frog in a deep teal
// hooded cloak, half-closed knowing eyes and a sly smile, with a crooked staff and a lantern of pale light. Shared by the guide
// (game/guideFrog3d.ts) and the title screen (title/introCast3d.ts). His body is one file (art-src/blender/build_guide_frog.py, its eye domes
// smooth); all that MOVES is made here: the eyes look about, the lids half close, blink and open wide, the free hand comes out of the cloak and
// waves, the staff sways, its light breathes. An emote (a pixel picture on a sprite) pops over his head when he reacts.
// Draw calls while shown: body 1, eyes 1, pupils 2, lids 1, throat 1, staff 1, light 2, and the hand or an emote while they show. No game rules.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { retryDownload } from '../models/retryDownload.ts';

export type FrogEmote = 'heart' | 'star' | 'bang' | 'ask' | 'note';

/** The eye balls and the fist, out of the build script (frog units: he is 0.66 high, facing +z). */
export const FROG_EYE = { x: 0.092, y: 0.55, z: 0.052, r: 0.079 } as const;
const FIST = new THREE.Vector3(-0.121, 0.214, 0.13);
/** How far the lids stand open (radians from half closed): his knowing look, and wide open for joy or a fright. */
const LID_REST = -0.1;
const LID_WIDE = -0.75;
const LID_SHUT = 0.4;

const SKIN = '#96b44f';
const LID = '#87a645';
const LASH = '#40591f';
const CLOTH = '#1f4a52';
const WOOD = '#6d4a38';
const IRON = '#4a4a55';
const LIGHT = '#c9fff0';

function coloured(g: THREE.BufferGeometry, tone: string): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g;
  if (n !== g) g.dispose();
  const c = new THREE.Color(tone);
  const cols = new Float32Array(n.getAttribute('position').count * 3);
  for (let i = 0; i < cols.length; i += 3) cols.set([c.r, c.g, c.b], i);
  n.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  n.deleteAttribute('uv');
  return n;
}
function merged(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return g;
}
const ball = (r: number, x: number, y: number, z: number, tone: string, sy = 1, sz = 1): THREE.BufferGeometry =>
  coloured(new THREE.SphereGeometry(r, 12, 9).scale(1, sy, sz).translate(x, y, z), tone);
const turned = (top: number, low: number, h: number, x: number, y: number, z: number, tone: string, n = 10): THREE.BufferGeometry =>
  coloured(new THREE.CylinderGeometry(top, low, h, n).translate(x, y, z), tone);
/** A round patch of a ball with its middle toward +z, `out` radians turned to the side. */
const patch = (r: number, half: number, out: number, tone: string): THREE.BufferGeometry =>
  coloured(new THREE.SphereGeometry(r, 18, 6, 0, Math.PI * 2, 0, half).rotateX(Math.PI / 2).rotateY(out), tone);

/** Both eye balls (what shows of them in the hood), round the eyes' shared axis. */
const eyesGeometry = (): THREE.BufferGeometry => merged([-1, 1].map((s) => patch(FROG_EYE.r, 0.86, s * 0.16, '#fff1cf').translate(s * FROG_EYE.x, 0, 0)));
/** One big dark pupil with its glint, on its own eye ball's middle. */
const pupilGeometry = (): THREE.BufferGeometry => merged([
  patch(FROG_EYE.r + 0.002, 0.5, 0, hex('ink')),
  coloured(new THREE.SphereGeometry(FROG_EYE.r + 0.004, 10, 3, 0, Math.PI * 2, 0, 0.13).rotateX(Math.PI / 2 - 0.02).rotateY(0.2), '#ffffff'),
]);
/** Both upper lids, a dark lash along the edge; at rotation 0 the edge lies across the middle of the eye. */
const lidsGeometry = (): THREE.BufferGeometry => {
  const half = 1.12;
  const from = Math.PI / 2 - half;
  return merged([-1, 1].flatMap((s) => [
    coloured(new THREE.SphereGeometry(FROG_EYE.r + 0.007, 14, 7, from, half * 2, 0, Math.PI / 2).rotateY(s * 0.16).translate(s * FROG_EYE.x, 0, 0), LID),
    coloured(new THREE.SphereGeometry(FROG_EYE.r + 0.009, 14, 1, from, half * 2, Math.PI / 2 - 0.09, 0.13).rotateY(s * 0.16).translate(s * FROG_EYE.x, 0, 0), LASH),
  ]));
};

/** The crooked staff through his fist, its lantern hanging off the curl; round the fist, so it sways in his hand. */
const LAMP = new THREE.Vector3(-0.335, 0.53, 0.12);
function staffGeometry(): THREE.BufferGeometry {
  const at = [[-0.075, 0, 0.17], [-0.1, 0.1, 0.15], [-0.121, 0.214, 0.137], [-0.172, 0.36, 0.13], [-0.195, 0.48, 0.12], [-0.212, 0.6, 0.12], [-0.25, 0.675, 0.12], [-0.305, 0.69, 0.12], [-0.342, 0.66, 0.12], [-0.335, 0.63, 0.12]];
  const line = new THREE.CatmullRomCurve3(at.map((p) => new THREE.Vector3(...(p as [number, number, number]))));
  const { x, y, z } = LAMP;
  const parts = [
    coloured(new THREE.TubeGeometry(line, 34, 0.0155, 7), WOOD),
    ball(0.019, -0.335, 0.628, 0.12, WOOD),
    ball(0.02, -0.075, 0.01, 0.17, WOOD, 0.8),
    coloured(new THREE.TorusGeometry(0.013, 0.004, 5, 10).translate(x, y + 0.079, z), IRON),
    turned(0.012, 0.05, 0.03, x, y + 0.055, z, IRON),
    turned(0.052, 0.052, 0.012, x, y + 0.037, z, IRON),
    turned(0.047, 0.04, 0.02, x, y - 0.047, z, IRON),
    ball(0.013, x, y - 0.062, z, IRON),
    ...[0, 1, 2, 3, 4].map((i) => turned(0.0045, 0.0045, 0.08, x + Math.sin((i * Math.PI * 2) / 5) * 0.041, y - 0.003, z + Math.cos((i * Math.PI * 2) / 5) * 0.041, IRON, 5)),
  ];
  return merged(parts).translate(-FIST.x, -FIST.y, -FIST.z);
}
/** The free hand in its wide sleeve, up beside the cloak; round the elbow. */
const ELBOW = new THREE.Vector3(0.1, 0.2, 0.06);
function handGeometry(): THREE.BufferGeometry {
  return merged([
    coloured(new THREE.CylinderGeometry(0.052, 0.04, 0.17, 12).translate(0, 0.035, 0), CLOTH),
    ball(0.04, 0, -0.05, 0, CLOTH),
    ball(0.047, 0, 0.12, 0, '#16353b', 0.25),
    ball(0.036, 0, 0.15, 0, SKIN, 1.05, 0.7),
    ...[-0.5, 0, 0.5].map((a) => coloured(new THREE.CapsuleGeometry(0.0125, 0.03, 3, 8).translate(0, 0.045, 0).rotateZ(-a).translate(0, 0.15, 0), SKIN)),
    ...[-0.5, 0, 0.5].map((a) => ball(0.017, Math.sin(a) * 0.068, 0.15 + Math.cos(a) * 0.068, 0, SKIN)),
  ]);
}
/** Until his file is in: the same cloak, hood and muzzle in plain round shapes, so nothing jumps. */
function standIn(): THREE.BufferGeometry {
  return merged([
    turned(0.1, 0.2, 0.26, 0, 0.19, -0.01, CLOTH, 14),
    ball(0.19, 0, 0.45, -0.03, CLOTH, 0.98, 0.8),
    ball(0.075, -0.09, 0.56, 0.03, CLOTH),
    ball(0.075, 0.09, 0.56, 0.03, CLOTH),
    ball(0.14, 0, 0.44, 0.05, SKIN, 0.75, 0.7),
    ball(0.13, 0, 0.4, 0.07, '#e2cdb2', 0.55, 0.75),
    ball(0.055, -0.08, 0.025, 0.07, SKIN, 0.5, 1.4),
    ball(0.055, 0.08, 0.025, 0.07, SKIN, 0.5, 1.4),
    ball(0.035, FIST.x, FIST.y, FIST.z, SKIN),
  ]);
}

/** His body out of the file. Geometry, material and picture are shared by every frog on the page: never dispose them. */
export function frogBodyOf(scene: THREE.Object3D): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
  scene.updateMatrixWorld(true);
  const m = scene.getObjectByName('frog') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  if (m.material.map) m.material.map.anisotropy = 4;
  // A breath of his own light, so the dark cloak keeps its shape in a candlelit room and at night.
  m.material.emissiveMap = m.material.map;
  m.material.emissive.set('#ffffff');
  m.material.emissiveIntensity = 0.27;
  return m;
}
let coming: Promise<ReturnType<typeof frogBodyOf>> | null = null;
function loadBody(): NonNullable<typeof coming> {
  coming ??= retryDownload(async () => {
    const [{ GLTFLoader }, { default: url }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('../../assets/models/guide-frog.glb?url')]);
    return frogBodyOf((await new GLTFLoader().loadAsync(url)).scene);
  });
  coming.catch(() => { coming = null; });
  return coming;
}

/** A soft round spot of light, white in the middle. */
function haloTexture(): THREE.DataTexture {
  const n = 32;
  const d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const r = Math.hypot((i % n) - 15.5, Math.floor(i / n) - 15.5) / 15.5;
    d.fill(Math.round(255 * Math.max(0, 1 - r) ** 2), i * 4, i * 4 + 4);
  }
  const t = new THREE.DataTexture(d, n, n);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// The emote pictures: 12 x 12 pixel grids, one letter per palette name (. = clear), drawn 1:1 on a canvas and shown NEAREST.
const EMOTE_PIX: Record<FrogEmote, string[]> = {
  heart: ['............', '..oo....oo..', '.oRRo..oRRo.', 'oRWRRooRRRRo', 'oRRRRRRRRRRo', 'oRRRRRRRRRCo', '.oRRRRRRRCo.', '..oRRRRRCo..', '...oRRRCo...', '....oRCo....', '.....oo.....', '............'],
  star: ['.....oo.....', '.....oYo....', '....oYYo....', 'ooooYWYYoooo', 'oYYYWYYYYYGo', '.oYYYYYYYGo.', '..oYYYYYGo..', '..oYYGGYGo..', '.oYYGooGYGo.', '.oYGo..oGGo.', 'ooo......ooo', '............'],
  bang: ['....oooo....', '....oYYo....', '....oYYo....', '....oYYo....', '....oYYo....', '....oYGo....', '....oGGo....', '.....oo.....', '....oooo....', '....oYGo....', '....oooo....', '............'],
  ask: ['...oooooo...', '..oSSSSSSo..', '.oSSoooSSSo.', '.ooo...oSSo.', '......oSSo..', '.....oSSo...', '....oSSo....', '....oSoo....', '....ooo.....', '....oSSo....', '....oooo....', '............'],
  note: ['......ooooo.', '......oWWWo.', '......oWooo.', '......oWo...', '......oWo...', '......oWo...', '...oooWWo...', '..oWWWWWo...', '..oWWWWWo...', '...oWWWo....', '....ooo.....', '............'],
};
const EMOTE_TONE: Record<string, PaletteName> = { o: 'outline', R: 'red', C: 'crimson', W: 'white', Y: 'butter', G: 'gold', S: 'sky' };

function emoteTexture(kind: FrogEmote): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 12;
  const ctx = cv.getContext('2d')!;
  EMOTE_PIX[kind].forEach((row, y) => [...row].forEach((ch, x) => {
    const tone = EMOTE_TONE[ch];
    if (!tone) return;
    ctx.fillStyle = hex(tone);
    ctx.fillRect(x, y, 1, 1);
  }));
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface FrogModel {
  /** Put this in the scene; move / turn it. */
  readonly root: THREE.Group;
  /** Hops and squash live here (the root keeps the ground spot and the facing). */
  readonly lift: THREE.Group;
  readonly sac: THREE.Mesh;
  /** Each frame: look about (`look` = -1..1 sideways glance, `up` = -1..1) and the lids (`wide` = 0 his half-closed look .. 1 wide open). */
  face(look: number, up: number, blinkNow: boolean, wide?: number): void;
  /** The free hand comes out of the cloak and waves; `k` = 0..1 through the wave, anything else = tucked away. */
  wave(k: number): void;
  /** Pops an emote over the head for `ms` (null = hide). */
  emote(kind: FrogEmote | null, ms?: number): void;
  /** Each frame: the emote's pop and fade, the lantern's breath and sway (`still` = reduced motion). */
  tick(now: number, still?: boolean): void;
  dispose(): void;
}

export function createFrogModel(): FrogModel {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0, emissive: '#1c1a14' });
  const plain = new THREE.MeshBasicMaterial({ vertexColors: true });
  const body = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(standIn(), mat);
  body.name = 'frog-body';
  const mine = [body.geometry];
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, name: string): THREE.Mesh => {
    mine.push(g);
    const out = new THREE.Mesh(g, m);
    out.name = name;
    return out;
  };
  const eyes = mesh(eyesGeometry(), plain, 'frog-eyes');
  eyes.position.set(0, FROG_EYE.y, FROG_EYE.z);
  const pupil = pupilGeometry();
  const pupils = [-1, 1].map((s) => {
    const p = mesh(pupil, plain, 'frog-pupil');
    p.position.set(s * FROG_EYE.x, FROG_EYE.y, FROG_EYE.z);
    return p;
  });
  const lids = mesh(lidsGeometry(), mat, 'frog-lids');
  lids.position.copy(eyes.position);
  lids.rotation.x = LID_REST;
  const sacMat = new THREE.MeshStandardMaterial({ color: '#efdcc2', roughness: 0.5, metalness: 0 });
  const sac = mesh(new THREE.SphereGeometry(0.052, 12, 9), sacMat, 'frog-throat');
  sac.position.set(0, 0.36, 0.088);
  const staff = new THREE.Group();
  staff.position.copy(FIST);
  const lampAt = LAMP.clone().sub(FIST);
  const paneMat = new THREE.MeshBasicMaterial({ color: LIGHT });
  const pane = mesh(new THREE.CylinderGeometry(0.037, 0.034, 0.075, 10), paneMat, 'frog-light');
  pane.position.copy(lampAt);
  const haloMap = haloTexture();
  const haloMat = new THREE.SpriteMaterial({ map: haloMap, color: '#8fe8d2', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 });
  const halo = new THREE.Sprite(haloMat);
  halo.position.copy(lampAt);
  halo.scale.setScalar(0.52);
  halo.renderOrder = 4;
  staff.add(mesh(staffGeometry(), mat, 'frog-staff'), pane, halo);
  const hand = mesh(handGeometry(), mat, 'frog-hand');
  hand.position.copy(ELBOW);
  hand.visible = false;
  const lift = new THREE.Group();
  lift.add(body, eyes, ...pupils, lids, sac, staff, hand);
  const textures = new Map<FrogEmote, THREE.CanvasTexture>();
  const spriteMat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.visible = false;
  sprite.renderOrder = 5;
  lift.add(sprite);
  const root = new THREE.Group();
  root.name = 'frog';
  root.add(lift);
  let emoteAt = 0;
  let emoteUntil = 0;
  let gone = false;
  if (typeof document !== 'undefined') loadBody().then((b) => {
    if (gone) return;
    body.geometry = b.geometry;
    body.material = b.material;
    body.matrixAutoUpdate = false;
    body.matrix.copy(b.matrixWorld);
  }).catch(() => { /* the plain one stays */ });

  return {
    root,
    lift,
    sac,
    face(look, up, blinkNow, wide = 0) {
      // Shut, the smooth green dome of his head under the eye ball is the closed lid; the lash comes down over it.
      eyes.visible = !blinkNow;
      for (const p of pupils) p.visible = !blinkNow;
      lids.rotation.x = blinkNow ? LID_SHUT : LID_REST + (LID_WIDE - LID_REST) * wide;
      for (const p of pupils) p.rotation.set(0.12 - up * 0.16 - wide * 0.1, look * 0.26, 0);
    },
    wave(k) {
      hand.visible = k > 0 && k < 1;
      if (!hand.visible) return;
      const out = Math.min(1, k / 0.15, (1 - k) / 0.15);
      hand.scale.setScalar(0.3 + 0.7 * out);
      hand.position.set(ELBOW.x + 0.055 * out, ELBOW.y + 0.045 * out, ELBOW.z);
      hand.rotation.z = -0.5 - 0.32 * Math.sin(k * Math.PI * 6) * out;
    },
    emote(kind, ms = 1400) {
      if (!kind) {
        sprite.visible = false;
        emoteUntil = 0;
        return;
      }
      let tex = textures.get(kind);
      if (!tex) {
        tex = emoteTexture(kind);
        textures.set(kind, tex);
      }
      spriteMat.map = tex;
      spriteMat.needsUpdate = true;
      sprite.visible = true;
      emoteAt = performance.now();
      emoteUntil = emoteAt + ms;
    },
    tick(now, still = false) {
      const breath = still ? 0 : Math.sin(now / 640) * 0.6 + Math.sin(now / 233) * 0.4;
      haloMat.opacity = 0.5 + 0.09 * breath;
      halo.scale.setScalar(0.52 + 0.025 * breath);
      staff.rotation.z = still ? 0 : Math.sin(now / 1150) * 0.022;
      if (!sprite.visible) return;
      if (now >= emoteUntil) {
        sprite.visible = false;
        return;
      }
      const k = (now - emoteAt) / 180;
      const pop = k < 1 ? 0.5 + 0.6 * Math.sin((k * Math.PI) / 2) + 0.15 * Math.sin(k * Math.PI) : 1.1;
      const fade = Math.min(1, (emoteUntil - now) / 250);
      sprite.scale.setScalar(0.3 * pop * (0.6 + 0.4 * fade));
      spriteMat.opacity = fade;
      sprite.position.y = 0.85 + Math.min(1, (now - emoteAt) / 600) * 0.06;
    },
    dispose() {
      gone = true;
      root.removeFromParent();
      for (const g of mine) g.dispose();
      for (const m of [mat, plain, sacMat, paneMat, haloMat, spriteMat]) m.dispose();
      haloMap.dispose();
      for (const t of textures.values()) t.dispose();
    },
  };
}
