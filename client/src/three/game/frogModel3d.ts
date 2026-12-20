// FROG WITH CHARACTER (artist 18 Dec, owner: "the guide frog is boring, no personality"): the 3D model of the guide frog, shared by the
// guide (game/guideFrog3d.ts) and the title screen (title/title3d.ts). A chibi frog: a big round head with two big eye domes, a cream
// belly, rosy cheeks and a wide smile; the eyes are their own meshes so it BLINKS and LOOKS ABOUT, and an emote bubble (a pixel picture
// on a sprite) pops over its head when it reacts. Three dress styles for the concept sheet; the chosen one is FROG_STYLE.
// Draw calls while shown: body 1 + eyes 1 + pupils 1 + sac 1 + glow 1 (lamp only) + emote 1 (only while it shows). No game rules.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';

/** lamp = the lamplighter (an acorn cap, a little lantern on a crooked stick), wizard = a plum star hat and cape, keeper = a tavern apron and a mug. */
export type FrogStyle = 'lamp' | 'wizard' | 'keeper';
export const FROG_STYLES: readonly FrogStyle[] = ['lamp', 'wizard', 'keeper'];
/** The look the game uses (chosen on the concept sheet docs/art-sheets/intro-frog-18dec/). */
export const FROG_STYLE: FrogStyle = 'lamp';

export type FrogEmote = 'heart' | 'star' | 'bang' | 'ask' | 'note';

/** Where the eyes sit (frog units, before any scale): their shared centre height and the two x positions. */
const EYE_Y = 0.43;
const EYE_X = 0.1;
const EYE_Z = 0.1;

function coloured(g: THREE.BufferGeometry, tone: PaletteName): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g;
  if (n !== g) g.dispose();
  const c = new THREE.Color(hex(tone));
  const cols = new Float32Array(n.getAttribute('position').count * 3);
  for (let i = 0; i < cols.length; i += 3) cols.set([c.r, c.g, c.b], i);
  n.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  n.deleteAttribute('uv');
  return n;
}
const box = (w: number, h: number, d: number, r: number, x: number, y: number, z: number, tone: PaletteName): THREE.BufferGeometry =>
  coloured(new RoundedBoxGeometry(w, h, d, 2, r).translate(x, y, z), tone);
const ball = (r: number, x: number, y: number, z: number, tone: PaletteName, sy = 1, sz = 1): THREE.BufferGeometry =>
  coloured(new THREE.SphereGeometry(r, 12, 9).scale(1, sy, sz).translate(x, y, z), tone);

function bodyGeometry(style: FrogStyle): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    // Body: a squat round block in leaf green with a cream belly; a darker saddle on the back.
    box(0.38, 0.22, 0.36, 0.1, 0, 0.13, -0.02, 'lime'),
    box(0.28, 0.12, 0.08, 0.04, 0, 0.12, 0.15, 'butter'),
    box(0.24, 0.05, 0.22, 0.025, 0, 0.245, -0.08, 'green'),
    // The big head (chibi: wider than the body), two eye domes on top, rosy cheeks, a wide smile with turned-up ends.
    box(0.44, 0.2, 0.32, 0.09, 0, 0.32, 0.03, 'lime'),
    ball(0.095, -EYE_X, EYE_Y - 0.01, EYE_Z - 0.03, 'lime'),
    ball(0.095, EYE_X, EYE_Y - 0.01, EYE_Z - 0.03, 'lime'),
    ball(0.045, -0.165, 0.3, 0.175, 'rose', 0.6, 0.4),
    ball(0.045, 0.165, 0.3, 0.175, 'rose', 0.6, 0.4),
    box(0.16, 0.016, 0.014, 0.006, 0, 0.27, 0.192, 'forest'),
    box(0.03, 0.016, 0.014, 0.006, -0.085, 0.28, 0.188, 'forest'),
    box(0.03, 0.016, 0.014, 0.006, 0.085, 0.28, 0.188, 'forest'),
    // Legs: big folded back legs, two small front hands.
    box(0.11, 0.09, 0.22, 0.04, -0.21, 0.05, -0.08, 'green'),
    box(0.11, 0.09, 0.22, 0.04, 0.21, 0.05, -0.08, 'green'),
    box(0.08, 0.045, 0.1, 0.018, -0.13, 0.022, 0.16, 'green'),
    box(0.08, 0.045, 0.1, 0.018, 0.13, 0.022, 0.16, 'green'),
  ];
  if (style === 'lamp') {
    // An acorn cap on the crown, its little stalk leaning back; a crooked oak stick on the free side of the barrel with a lantern hanging off it.
    parts.push(
      // A folded neckerchief with a brass clasp, in the keeper's colours.
      box(0.395, 0.045, 0.38, 0.022, 0, 0.211, -0.005, 'crimson'),
      coloured(new RoundedBoxGeometry(0.055, 0.105, 0.025, 2, 0.01).rotateZ(0.45).translate(0.123, 0.17, 0.19), 'red'),
      ball(0.027, 0.102, 0.21, 0.196, 'gold'),
      ball(0.105, 0, 0.5, -0.01, 'oak', 0.55, 1),
      ball(0.095, 0, 0.525, -0.01, 'walnut', 0.45, 0.95),
      box(0.025, 0.07, 0.025, 0.01, 0.01, 0.59, -0.03, 'walnut'),
      box(0.03, 0.46, 0.03, 0.012, -0.2, 0.23, 0.17, 'oak'),
      box(0.13, 0.03, 0.03, 0.012, -0.25, 0.46, 0.17, 'oak'),
      box(0.012, 0.06, 0.012, 0.004, -0.3, 0.42, 0.17, 'outline'),
      box(0.1, 0.022, 0.1, 0.008, -0.3, 0.38, 0.17, 'walnut'),
      box(0.1, 0.022, 0.1, 0.008, -0.3, 0.27, 0.17, 'walnut'),
    );
  } else if (style === 'wizard') {
    // A plum pointed hat with a gold band (the star is on it), a short cape over the back.
    parts.push(
      coloured(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 16).translate(0, 0.45, -0.02), 'plum'),
      coloured(new THREE.ConeGeometry(0.1, 0.3, 10).rotateZ(-0.25).translate(0.03, 0.6, -0.03), 'plum'),
      coloured(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 12).translate(0, 0.47, -0.02), 'gold'),
      coloured(new RoundedBoxGeometry(0.06, 0.06, 0.02, 2, 0.01).rotateZ(0.6).translate(0.02, 0.56, 0.06), 'butter'),
      box(0.36, 0.2, 0.04, 0.02, 0, 0.17, -0.2, 'plum'),
    );
  } else {
    // A cream tavern apron on the belly with a strap, a red kerchief on the head, a mug in the right hand.
    parts.push(
      box(0.24, 0.16, 0.03, 0.012, 0, 0.11, 0.185, 'cream'),
      box(0.3, 0.025, 0.04, 0.01, 0, 0.2, 0.175, 'oak'),
      ball(0.14, 0, 0.42, 0.0, 'crimson', 0.4, 0.9),
      box(0.06, 0.05, 0.05, 0.02, 0, 0.42, -0.14, 'crimson'),
      coloured(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 10).translate(0.22, 0.12, 0.17), 'oak'),
      coloured(new THREE.CylinderGeometry(0.047, 0.047, 0.025, 10).translate(0.22, 0.18, 0.17), 'cream'),
      box(0.02, 0.06, 0.03, 0.01, 0.275, 0.12, 0.17, 'walnut'),
    );
  }
  const geo = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  geo.computeVertexNormals();
  return geo;
}

/** Eye whites (both), centred on EYE_Y so a y scale = a blink. */
function eyesGeometry(): THREE.BufferGeometry {
  const a = ball(0.075, -EYE_X, 0, EYE_Z + 0.01, 'white');
  const b = ball(0.075, EYE_X, 0, EYE_Z + 0.01, 'white');
  const g = mergeGeometries([a, b])!;
  a.dispose();
  b.dispose();
  return g;
}

/** Pupils with a white glint (both), a little in front of the whites; moving the mesh = looking about. */
function pupilsGeometry(): THREE.BufferGeometry {
  const parts = [
    ball(0.044, -EYE_X, 0, EYE_Z + 0.084, 'ink', 1.08, 0.43),
    ball(0.044, EYE_X, 0, EYE_Z + 0.084, 'ink', 1.08, 0.43),
    ball(0.011, -EYE_X - 0.015, 0.018, EYE_Z + 0.102, 'white'),
    ball(0.011, EYE_X - 0.015, 0.018, EYE_Z + 0.102, 'white'),
  ];
  const g = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return g;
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
  /** The lamp's glowing pane (lamp style only), for a flicker. */
  readonly glow: THREE.Mesh | null;
  /** Each frame: blink and look about (seconds; `look` = -1..1 sideways glance, `up` = -1..1). */
  face(t: number, look: number, up: number, blinkNow: boolean): void;
  /** Pops an emote over the head for `ms` (null = hide). */
  emote(kind: FrogEmote | null, ms?: number): void;
  /** Each frame for the emote's pop and fade. */
  tick(now: number): void;
  dispose(): void;
}

export function createFrogModel(style: FrogStyle = FROG_STYLE): FrogModel {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0 });
  const body = new THREE.Mesh(bodyGeometry(style), mat);
  // The front of the white is at EYE_Z + 0.085. Keep the pupil and its glint in front even in a sideways glance.
  const eyeMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const lid = new THREE.MeshBasicMaterial({ color: hex('forest') });
  const eyes = new THREE.Mesh(eyesGeometry(), eyeMat);
  eyes.position.y = EYE_Y;
  const pupils = new THREE.Mesh(pupilsGeometry(), eyeMat);
  pupils.position.y = EYE_Y;
  const sacMat = new THREE.MeshStandardMaterial({ color: hex('butter'), roughness: 0.45, metalness: 0 });
  const sac = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), sacMat);
  sac.position.set(0, 0.2, 0.17);
  const lift = new THREE.Group();
  lift.add(body, eyes, pupils, sac);
  let glow: THREE.Mesh | null = null;
  let glowMat: THREE.MeshBasicMaterial | null = null;
  if (style === 'lamp') {
    glowMat = new THREE.MeshBasicMaterial({ color: hex('gold') });
    glow = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.09, 0.075), glowMat);
    glow.position.set(-0.3, 0.325, 0.17);
    lift.add(glow);
  }
  const textures = new Map<FrogEmote, THREE.CanvasTexture>();
  const spriteMat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.visible = false;
  sprite.position.set(0, 0.85, 0);
  sprite.renderOrder = 5;
  lift.add(sprite);
  const root = new THREE.Group();
  root.name = 'frog';
  root.add(lift);
  let emoteAt = 0;
  let emoteUntil = 0;

  return {
    root,
    lift,
    sac,
    glow,
    face(_t, look, up, blinkNow) {
      eyes.material = blinkNow ? lid : eyeMat;
      eyes.scale.y = blinkNow ? 0.14 : 1;
      pupils.visible = !blinkNow;
      pupils.position.x = look * 0.016;
      pupils.position.y = EYE_Y + up * 0.012;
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
    tick(now) {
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
      root.removeFromParent();
      body.geometry.dispose();
      eyes.geometry.dispose();
      pupils.geometry.dispose();
      sac.geometry.dispose();
      glow?.geometry.dispose();
      mat.dispose();
      eyeMat.dispose();
      lid.dispose();
      sacMat.dispose();
      glowMat?.dispose();
      spriteMat.dispose();
      for (const t of textures.values()) t.dispose();
    },
  };
}
