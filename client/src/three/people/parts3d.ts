// 3D avatar parts: one builder per clothing id (shared/data/clothing.json ids, unchanged) per slot, plus the few 3D role-only
// pieces (ROLE_ONLY, used by people/roles3d.ts). Chunky, original shapes that read the role from the game camera.
// Every builder draws into the bones of the one rig (people/rig3d.ts). Colours: Look ramps [light, base, shade, deep].
import type { PaletteName } from '@pixel-hotel/shared';
import { BONE_INDEX, BONES, type FigureBuilder } from './rig3d.ts';
import { HEAD, headYaw, headZ, ss, under, type HeadPt, type ShellSpec } from './head3d.ts';
import { fixedColors, type Look, type Ramp4 } from './look3d.ts';

type F = FigureBuilder;
type Part = (f: F, L: Look) => void;
/** Hair gets `capped` when a hat sits on it (tall tufts are left out). */
type HairPart = (f: F, H: Ramp4, capped: boolean, L: Look) => void;

// ---------- body and face (always) ----------
export function buildBody(f: F, L: Look): void {
  const S = L.skin;
  // The connected body (people/body3d.ts): head, neck, ears and hands are in the one skin, painted skin colour here.
  // Fallback (no glb yet): a big soft head block (a third of the figure), neck, ears and ball hands.
  if (f.body) f.paint(() => S[1]);
  else {
    // The same round head as the connected body (head3d.ts), so hair and face fit either way.
    f.shell('skinhead', { cover: () => 1, base: 0 }, S);
    f.cyl('chest', 0.1, 0.11, 0.08, S[2], 0, 0.42, 0, 8);
    for (const sx of [-1, 1]) f.ball('head', 0.07, S[1], sx * 0.29, 0.23, 0, 0.55, 1, 0.8);
    f.ball('handL', 0.085, S[1], 0, -0.02, 0, 1, 1, 1, { detail: 1 });
    f.ball('handR', 0.085, S[1], 0, -0.02, 0, 1, 1, 1, { detail: 1 });
  }
  // The face sits FLUSH on the round head (face bones in rig3d.ts; z from the head surface, turned with it).
  const fz = (bone: FaceBone, x: number, y: number, sink = 0.012): number => headZ(BX[bone] + x, BY[bone] + y) - BZ[bone] - sink;
  const fy = (bone: FaceBone, x: number, y: number): number => headYaw(BX[bone] + x, BY[bone] + y);
  // Nose and cheeks.
  for (const sx of [-1, 1]) f.ball('head', 0.05, 'rose', sx * 0.165, 0.15, headZ(sx * 0.165, 0.15) - 0.006, 1.1, 0.75, 0.35, { ry: headYaw(sx * 0.165, 0.15) });
  f.ball('head', 0.045, S[2], 0, 0.19, headZ(0, 0.19) - 0.012, 1, 0.9, 0.7);
  // Eyes (blink = the eyes bone squashed), happy arcs, brows, four mouths (one shown at a time).
  for (const sx of [-1, 1]) {
    const ex = sx * 0.12;
    f.box('eyes', 0.075, 0.12, 0.04, 'ink', ex, -0.06, fz('eyes', ex, 0), 0.025, { ry: fy('eyes', ex, 0) });
    f.box('eyes', 0.028, 0.03, 0.02, 'white', ex - 0.015, 0.015, fz('eyes', ex, 0, -0.012), 0, { ry: fy('eyes', ex, 0) });
    for (const dx of [-0.02, 0.02]) f.box('eyesJoy', 0.05, 0.024, 0.03, 'ink', ex + dx, -0.01, fz('eyesJoy', ex + dx, 0, 0.008), 0, { rz: dx > 0 ? -0.6 : 0.6, ry: fy('eyesJoy', ex, 0) });
  }
  for (const b of ['browL', 'browR'] as const) f.box(b, 0.1, 0.026, 0.03, L.hair[3], 0, -0.013, fz(b, 0, 0, 0.006), 0, { ry: fy(b, 0, 0) });
  f.box('mouth', 0.07, 0.022, 0.02, 'outline', 0, -0.011, fz('mouth', 0, 0, 0.004), 0);
  f.box('mouthSmile', 0.06, 0.024, 0.02, 'outline', 0, -0.02, fz('mouthSmile', 0, -0.01, 0.004), 0);
  for (const sx of [-1, 1]) f.box('mouthSmile', 0.04, 0.022, 0.02, 'outline', sx * 0.04, -0.012, fz('mouthSmile', sx * 0.04, 0, 0.004), 0, { rz: sx * 0.6 });
  f.ball('mouthO', 0.042, 'outline', 0, 0, fz('mouthO', 0, 0, 0.004), 1, 1.1, 0.35);
  f.ball('mouthO', 0.022, 'crimson', 0, -0.01, fz('mouthO', 0, 0, -0.004), 1, 1, 0.4);
  f.box('mouthSad', 0.05, 0.022, 0.02, 'outline', 0, -0.005, fz('mouthSad', 0, 0, 0.004), 0);
  for (const sx of [-1, 1]) f.box('mouthSad', 0.035, 0.022, 0.02, 'outline', sx * 0.035, -0.016, fz('mouthSad', sx * 0.035, 0, 0.004), 0, { rz: -sx * 0.6 });
}
type FaceBone = 'eyes' | 'eyesJoy' | 'browL' | 'browR' | 'mouth' | 'mouthSmile' | 'mouthO' | 'mouthSad';
/** Rest offsets of the face bones from the head bone (rig3d.ts BONES). */
const FACE_BONES = Object.fromEntries(BONES.filter((b) => b[1] === BONE_INDEX.head).map((b) => [b[0], [b[2], b[3], b[4]]])) as Record<string, [number, number, number]>;
const BX = Object.fromEntries(Object.entries(FACE_BONES).map(([k, v]) => [k, v[0]])) as Record<FaceBone, number>;
const BY = Object.fromEntries(Object.entries(FACE_BONES).map(([k, v]) => [k, v[1]])) as Record<FaceBone, number>;
const BZ = Object.fromEntries(Object.entries(FACE_BONES).map(([k, v]) => [k, v[2]])) as Record<FaceBone, number>;

// ---------- shared body pieces ----------
// With the connected body these PAINT regions of the one skin (crisp edges at the build_body.py cut lines: arm y 0.565
// wrist, 0.60 cuff, 0.71 elbow, 0.77/0.80 short sleeve; legs 0.035 sole, 0.14 shoe, 0.18 cuff, 0.25 knee, 0.32 shorts;
// torso front panel z > 0.12, open front |x| < 0.06, back panel z < -0.12). Without it they draw the old boxes.
const torso = (f: F, c: PaletteName, w = 0.52, d = 0.36): void => {
  if (f.body) return f.paint((t) => (t.part === 'torso' ? c : undefined));
  f.box('chest', w, 0.46, d, c, 0, -0.02, 0, 0.11);
  for (const sx of [-1, 1]) f.ball('chest', 0.11, c, sx * 0.25, 0.37, 0, 1, 0.9, 1.05);
};
/** Paints the torso's front panel (z > 0.12), optionally only the open middle strip. */
const front = (f: F, c: PaletteName, strip = false): void =>
  f.paint((t) => (t.part === 'torso' && t.z > 0.12 && (!strip || Math.abs(t.x) < 0.06) ? c : undefined));
/** Sleeves: `upper` and `fore` colours (skin = bare). */
const arms = (f: F, upper: PaletteName, fore: PaletteName, cuff?: PaletteName, wide = 0): void => {
  if (f.body) return f.paint((t) => (t.part !== 'arm' ? undefined : t.y >= 0.71 ? upper : cuff && t.y < 0.6 ? cuff : fore));
  for (const s of ['L', 'R'] as const) {
    f.box(`arm${s}`, 0.15 + wide, 0.24, 0.16 + wide, upper, 0, -0.22, 0, 0.06);
    f.box(`fore${s}`, 0.13 + wide, 0.2, 0.14 + wide, fore, 0, -0.2, 0, 0.05);
    if (cuff) f.box(`fore${s}`, 0.15 + wide, 0.045, 0.16 + wide, cuff, 0, -0.2, 0, 0.02);
  }
};
const shortSleeves = (f: F, c: PaletteName, skin: PaletteName, trim?: PaletteName): void => {
  if (f.body) return f.paint((t) => (t.part !== 'arm' ? undefined : t.y >= 0.8 ? c : t.y >= 0.77 ? (trim ?? c) : skin));
  for (const s of ['L', 'R'] as const) {
    f.box(`arm${s}`, 0.17, 0.13, 0.18, c, 0, -0.12, 0, 0.06);
    if (trim) f.box(`arm${s}`, 0.175, 0.03, 0.185, trim, 0, -0.13, 0, 0.012);
    f.box(`arm${s}`, 0.12, 0.14, 0.13, skin, 0, -0.22, 0, 0.05);
    f.box(`fore${s}`, 0.12, 0.2, 0.13, skin, 0, -0.2, 0, 0.05);
  }
};
const pelvis = (f: F, c: PaletteName): void => {
  if (f.body) return f.paint((t) => (t.part === 'pelvis' ? c : undefined));
  f.box('hips', 0.5, 0.17, 0.35, c, 0, -0.12, 0, 0.07);
};
const legsOf = (f: F, thigh: PaletteName, shin: PaletteName, w = 0, cuff?: PaletteName): void => {
  if (f.body) return f.paint((t) => (t.part !== 'leg' ? undefined : t.y >= 0.25 ? thigh : cuff && t.y < 0.18 ? cuff : shin));
  for (const s of ['L', 'R'] as const) {
    f.box(`thigh${s}`, 0.2 + w, 0.26, 0.21 + w, thigh, 0, -0.25, 0, 0.06);
    f.box(`shin${s}`, 0.17 + w, 0.22, 0.18 + w, shin, 0, -0.22, 0, 0.05);
    if (cuff) f.box(`shin${s}`, 0.19 + w, 0.05, 0.2 + w, cuff, 0, -0.17, 0, 0.02);
  }
};
const belt = (f: F, c: PaletteName, buckle: PaletteName = 'gold'): void => {
  // The body's waist is 0.46 x 0.32: the belt hugs it.
  const [w, d] = f.body ? [0.49, 0.345] : [0.53, 0.38];
  f.box('hips', w, 0.07, d, c, 0, 0.0, 0, 0.03);
  f.box('hips', 0.09, 0.08, 0.03, buckle, 0, -0.005, d / 2, 0.01, { kind: 'metal' });
};
const buttons = (f: F, c: PaletteName, n = 3, z = 0.185): void => {
  for (let i = 0; i < n; i++) f.ball('chest', 0.022, c, 0, 0.32 - i * 0.11, z, 1, 1, 0.6, { detail: 0 });
};
/** Depth squash of hems on the connected body (the hips are wider than deep, so hems are ovals that hug them). */
const oz = (f: F): number => (f.body ? 0.78 : 1);
/** Per figure: the hem radius at the apron's foot (waist aprons lean out over it). */
const HEMS = new WeakMap<F, number>();
/** A hem hanging from the hips (tunics, skirts, robes): it sways with the skirt bone. */
const hem = (f: F, c: PaletteName, len: number, rb: number, trim?: PaletteName, sides = 12): void => {
  // On the connected body the hem starts snug round the hips.
  const o = f.body ? { sz: oz(f) } : undefined;
  const was = HEMS.get(f);
  // The widest hem at the apron's foot (0.35 below the hip) is what a waist apron must clear.
  const at = 0.25 + (rb - 0.25) * Math.min(1, 0.35 / len);
  if (!was || at > was) HEMS.set(f, at);
  f.cyl('skirt', f.body ? 0.25 : 0.27, rb, len, c, 0, -len - 0.02, 0, sides, o);
  if (trim) f.ring('skirt', rb - 0.005, 0.025, trim, 0, -len - 0.01, 0, sides + 4, o);
};

// ---------- tops ----------
export const TOPS: Record<string, Part> = {
  last_table_waistcoat: (f) => {
    torso(f, 'plum');
    arms(f, 'cream', 'cream', 'navy');
    f.box('chest', 0.11, 0.22, 0.02, 'cream', 0, 0.20, 0.18, 0.01);
    for (const sx of [-1, 1]) f.box('chest', 0.06, 0.28, 0.026, 'navy', sx * 0.07, 0.16, 0.195, 0.01, { rz: -sx * 0.35 });
    for (const y of [0.07, 0.15]) f.ball('chest', 0.022, 'gold', 0, y, 0.21, 1, 1, 0.6, { detail: 0, kind: 'metal' });
    f.box('armL', 0.13, 0.23, 0.14, 'cream', -0.12, -0.18, 0, 0.025);
    belt(f, 'walnut');
  },
  t_shirt: (f, L) => {
    const T = L.topColor;
    torso(f, T[1]);
    f.ring('chest', 0.12, 0.026, T[2], 0, 0.43, 0.02);
    shortSleeves(f, T[1], L.skin[1], T[2]);
  },
  long_sleeve: (f, L) => {
    const T = L.topColor;
    torso(f, T[1]);
    f.box('chest', 0.06, 0.32, 0.02, T[2], 0, 0.1, 0.18, 0);
    buttons(f, T[0]);
    arms(f, T[1], T[1], T[2]);
  },
  vest: (f, L) => {
    const T = L.topColor;
    arms(f, 'cream', 'cream', 'sand');
    if (f.body) {
      torso(f, T[1]);
      front(f, 'cream', true);
    } else {
      torso(f, 'cream', 0.5);
      for (const sx of [-1, 1]) f.box('chest', 0.2, 0.42, 0.05, T[1], sx * 0.14, -0.02, 0.165, 0.03);
      f.box('chest', 0.5, 0.42, 0.05, T[1], 0, -0.02, -0.165, 0.03);
      for (const sx of [-1, 1]) f.ball('chest', 0.11, T[1], sx * 0.25, 0.37, 0, 1.05, 0.9, 1.1);
    }
    for (let i = 0; i < 3; i++) f.ball('chest', 0.022, 'gold', 0.06, 0.28 - i * 0.1, 0.195, 1, 1, 0.6, { detail: 0, kind: 'metal' });
  },
  hoodie: (f, L) => {
    const T = L.topColor;
    torso(f, T[1], 0.55, 0.38);
    arms(f, T[1], T[1], T[2], 0.015);
    f.box('chest', 0.44, 0.22, 0.2, T[2], 0, 0.3, -0.19, 0.08);
    f.box('chest', 0.32, 0.12, f.body ? 0.02 : 0.03, T[2], 0, 0.04, f.body ? 0.182 : 0.19, 0.01);
    for (const sx of [-1, 1]) f.box('chest', 0.018, 0.14, 0.018, 'cream', sx * 0.07, 0.24, 0.195, 0);
  },
  apron: (f, L) => {
    const T = L.topColor;
    torso(f, T[1]);
    if (f.body) {
      // Rolled-up sleeves: the shirt to the elbow with a light roll, bare forearms; the bib is the torso's front panel.
      f.paint((t) => (t.part !== 'arm' ? undefined : t.y >= 0.77 ? T[1] : t.y >= 0.71 ? T[0] : L.skin[1]));
      front(f, 'white');
    } else {
      for (const s of ['L', 'R'] as const) {
        f.box(`arm${s}`, 0.15, 0.24, 0.16, T[1], 0, -0.22, 0, 0.06);
        f.box(`arm${s}`, 0.165, 0.06, 0.175, T[0], 0, -0.23, 0, 0.02);
        f.box(`fore${s}`, 0.12, 0.2, 0.13, L.skin[1], 0, -0.2, 0, 0.05);
      }
      f.box('chest', 0.36, 0.42, 0.03, 'white', 0, -0.03, 0.185, 0.012);
    }
    f.box('chest', 0.04, 0.12, 0.03, 'white', -0.12, 0.38, 0.17, 0, { rz: 0.35 });
    f.box('chest', 0.04, 0.12, 0.03, 'white', 0.12, 0.38, 0.17, 0, { rz: -0.35 });
    f.box('hips', 0.44, 0.34, 0.03, 'white', 0, -0.36, 0.195, 0.012);
    f.box('hips', 0.12, 0.08, 0.02, 'cream', 0, -0.2, 0.21, 0.01);
  },
  tunic: (f, L) => {
    const T = L.topColor;
    torso(f, T[1]);
    arms(f, T[1], T[1], T[2]);
    f.box('chest', 0.035, 0.16, 0.02, T[0], -0.045, 0.28, 0.18, 0, { rz: -0.4 });
    f.box('chest', 0.035, 0.16, 0.02, T[0], 0.045, 0.28, 0.18, 0, { rz: 0.4 });
    hem(f, T[1], 0.2, 0.31, T[2]);
    belt(f, 'walnut');
  },
  jerkin: (f, L) => {
    const T = L.topColor;
    arms(f, 'cream', 'cream', 'sand');
    if (f.body) {
      torso(f, T[1]);
      front(f, 'cream', true);
    } else {
      torso(f, 'cream', 0.5);
      f.box('chest', 0.54, 0.4, 0.38, T[1], 0, -0.02, 0, 0.09);
    }
    for (const sx of [-1, 1]) f.ball('chest', 0.12, T[2], sx * 0.26, 0.37, 0, 1, 0.75, 1.05);
    for (let i = 0; i < 3; i++) {
      f.box('chest', 0.08, 0.018, 0.02, T[3], 0, 0.3 - i * 0.1, 0.195, 0, { rz: 0.5 });
      f.box('chest', 0.08, 0.018, 0.02, T[3], 0, 0.3 - i * 0.1, 0.195, 0, { rz: -0.5 });
    }
    hem(f, T[1], 0.1, 0.29, T[3], 8);
    belt(f, T[3]);
  },
  wayfarer_cloak: (f, L) => {
    const T = L.topColor;
    torso(f, T[1]);
    arms(f, T[1], T[1], T[2]);
    hem(f, T[1], 0.16, 0.3);
    belt(f, 'walnut');
    f.cyl('chest', 0.2, 0.37, 0.17, T[2], 0, 0.3, 0, 14);
    f.box('cape', 0.6, 0.86, 0.05, T[2], 0, -0.86, 0, 0.03);
    f.box('chest', 0.38, 0.14, 0.16, T[3], 0, 0.42, -0.2, 0.06);
    f.ball('chest', 0.045, 'gold', 0, 0.38, 0.2, 1, 1, 0.6, { kind: 'metal' });
  },
  ember_robe: (f, L) => {
    const T = L.topColor;
    torso(f, T[1]);
    arms(f, T[1], T[1], 'gold', 0.04);
    hem(f, T[1], 0.44, 0.38, T[0], 14);
    f.ring('skirt', 0.375, 0.022, 'gold', 0, -0.43, 0, 18, { kind: 'glow', sz: oz(f) });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      f.ball('skirt', 0.022, i % 2 ? 'butter' : 'orange', Math.sin(a) * 0.35, -0.36 + (i % 3) * 0.06, Math.cos(a) * 0.35 * oz(f), 1, 1, 1, { detail: 0, kind: 'glow' });
    }
    f.box('chest', 0.06, 0.44, 0.02, 'gold', 0, -0.02, 0.185, 0, { kind: 'metal' });
    f.box('hips', 0.54, 0.07, 0.4, 'gold', 0, -0.01, 0, 0.03, { kind: 'metal' });
  },
  // 3D role-only (roles3d.ts): a brown robe with a rope belt and a hood down the back.
  monk_robe: (f, L) => {
    const T = L.topColor;
    torso(f, T[1]);
    arms(f, T[1], T[1], undefined, 0.04);
    hem(f, T[1], 0.44, 0.37, T[2], 12);
    f.ring('hips', 0.27, 0.025, 'sand', 0, 0.02, 0, 14);
    f.box('hips', 0.03, 0.26, 0.03, 'sand', 0.1, -0.24, 0.24, 0);
    f.box('chest', 0.42, 0.22, 0.18, T[2], 0, 0.3, -0.2, 0.08);
  },
};

// ---------- bottoms ----------
export const BOTTOMS: Record<string, Part> = {
  trousers: (f, L) => {
    const B = L.legsColor;
    pelvis(f, B[1]);
    legsOf(f, B[1], B[1], 0, B[2]);
  },
  shorts: (f, L) => {
    const B = L.legsColor;
    pelvis(f, B[1]);
    if (f.body) return f.paint((t) => (t.part !== 'leg' ? undefined : t.y >= 0.32 ? B[1] : t.y < 0.18 ? 'cream' : undefined));
    for (const s of ['L', 'R'] as const) {
      f.box(`thigh${s}`, 0.21, 0.17, 0.22, B[1], 0, -0.16, 0, 0.06);
      f.box(`thigh${s}`, 0.22, 0.035, 0.23, B[2], 0, -0.17, 0, 0.012);
      f.box(`thigh${s}`, 0.15, 0.14, 0.16, L.skin[1], 0, -0.25, 0, 0.05);
      f.box(`shin${s}`, 0.15, 0.2, 0.16, L.skin[1], 0, -0.2, 0, 0.05);
      f.box(`shin${s}`, 0.17, 0.06, 0.18, 'cream', 0, -0.2, 0, 0.02);
    }
  },
  skirt: (f, L) => {
    const B = L.legsColor;
    pelvis(f, B[1]);
    hem(f, B[1], 0.28, 0.36, B[2], 10);
    legsOf(f, L.skin[1], L.skin[1], -0.04);
  },
  baggy: (f, L) => {
    const B = L.legsColor;
    pelvis(f, B[1]);
    legsOf(f, B[1], B[1], 0.04, f.body ? B[2] : undefined);
    if (!f.body) for (const s of ['L', 'R'] as const) f.box(`shin${s}`, 0.2, 0.06, 0.21, B[2], 0, -0.18, 0, 0.025);
  },
  overalls: (f, L) => {
    const B = L.legsColor;
    pelvis(f, B[1]);
    legsOf(f, B[1], B[1], 0, B[2]);
    // The bib: the torso's lower front panel on the connected body (tops paint later, so it is painted over them).
    if (f.body) f.box('chest', 0.3, 0.26, 0.02, B[1], 0, -0.01, 0.178, 0.01);
    else f.box('chest', 0.36, 0.28, 0.04, B[1], 0, -0.02, 0.18, 0.02);
    f.box('chest', 0.14, 0.08, 0.02, B[2], 0, 0.08, 0.2, 0.01);
    for (const sx of [-1, 1]) {
      f.box('chest', 0.06, 0.24, 0.04, B[1], sx * 0.13, 0.22, 0.17, 0.01);
      f.box('chest', 0.06, 0.4, 0.04, B[1], sx * 0.13, 0.05, -0.18, 0.01);
      f.ball('chest', 0.026, 'gold', sx * 0.13, 0.25, 0.2, 1, 1, 0.6, { detail: 0, kind: 'metal' });
    }
  },
  kilt: (f, L) => {
    const B = L.legsColor;
    pelvis(f, B[1]);
    hem(f, B[1], 0.28, 0.34, B[3], 12);
    f.ring('skirt', f.body ? 0.275 : 0.315, 0.018, 'crimson', 0, -0.12, 0, 16, { sz: oz(f) });
    f.ring('skirt', f.body ? 0.305 : 0.33, 0.014, 'cream', 0, -0.2, 0, 16, { sz: oz(f) });
    f.box('hips', 0.12, 0.12, 0.05, 'walnut', 0, -0.2, f.body ? 0.215 : 0.25, 0.03);
    if (f.body) return f.paint((t) => (t.part !== 'leg' ? undefined : t.y >= 0.25 ? L.skin[1] : 'cream'));
    for (const s of ['L', 'R'] as const) {
      f.box(`thigh${s}`, 0.16, 0.24, 0.17, L.skin[1], 0, -0.25, 0, 0.05);
      f.box(`shin${s}`, 0.17, 0.22, 0.18, 'cream', 0, -0.22, 0, 0.05);
      f.box(`shin${s}`, 0.185, 0.04, 0.195, 'crimson', 0, -0.03, 0, 0.015);
    }
  },
  breeches: (f, L) => {
    const B = L.legsColor;
    pelvis(f, B[1]);
    if (f.body) return legsOf(f, B[1], 'white');
    for (const s of ['L', 'R'] as const) {
      f.box(`thigh${s}`, 0.23, 0.27, 0.24, B[1], 0, -0.26, 0, 0.09);
      f.box(`shin${s}`, 0.19, 0.05, 0.2, B[2], 0, -0.04, 0, 0.02);
      f.box(`shin${s}`, 0.16, 0.2, 0.17, 'white', 0, -0.22, 0, 0.05);
    }
  },
  moonweave: (f, L) => {
    const B = L.legsColor;
    pelvis(f, B[1]);
    hem(f, B[1], 0.44, 0.37, B[0], 14);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      f.ball('skirt', 0.018, 'white', Math.sin(a) * (0.3 + (i % 2) * 0.03), -0.18 - (i % 3) * 0.08, Math.cos(a) * (0.3 + (i % 2) * 0.03) * oz(f), 1, 1, 1, { detail: 0, kind: 'glow' });
    }
    legsOf(f, L.skin[1], L.skin[1], -0.04);
  },
};

/** Shoes (look.shoes colour): chunky boots with a dark sole. */
export function buildShoes(f: F, L: Look): void {
  const S = L.shoes;
  if (f.body) return f.paint((t) => (t.part !== 'foot' ? undefined : t.y < 0.035 ? S[3] : S[1]));
  for (const s of ['L', 'R'] as const) {
    f.box(`shin${s}`, 0.2, 0.11, 0.28, S[1], 0, -0.24, 0.04, 0.045);
    f.box(`shin${s}`, 0.21, 0.03, 0.29, S[3], 0, -0.25, 0.045, 0.01);
  }
}

// ---------- hair: sculpted shells that hug the round head (head3d.ts), plus a few shaped extras ----------
// p.y below is height from the head centre (brows at about +0.09, the head top +0.275); the lines are (front, side, back).
/** Under a hat only the hair below the hat band shows (no volume on top). */
const hatCut = (p: HeadPt): number => 1 - ss(0.12, 0.16, p.y);
/** Lower hanging parts in the shade tone. */
const shadeLow = (p: HeadPt): number => (p.dy < -0.5 ? 2 : 1);
function hair(f: F, H: Ramp4, id: string, capped: boolean, s: ShellSpec): void {
  const spec: ShellSpec = capped ? { ...s, cover: (p) => s.cover(p) * hatCut(p), lift: undefined } : s;
  f.shell(`${id}${capped ? ':c' : ''}`, { tone: shadeLow, ...spec }, H);
}
/** The side bumps on the fringe line: a soft swept fringe instead of a ruler-straight one. */
const swept = (p: HeadPt, at = 0.12, sweep = 0.045): number => at + sweep * (p.x / HEAD.a) - 0.02 * Math.abs(Math.sin(p.x * 22));
const topVol = (amt: number) => (p: HeadPt): number => amt * ss(0, 0.27, p.y);

export const HAIR: Record<string, HairPart> = {
  short: (f, H, c) => hair(f, H, 'short', c, { cover: (p) => under(p, swept(p), 0.0, -0.17), base: 0.03, lift: topVol(0.035) }),
  buzz: (f, H, c) => hair(f, H, 'buzz', c, { cover: (p) => under(p, 0.15, 0.03, -0.15, 0.012), base: 0.012 }),
  long: (f, H, c) =>
    hair(f, H, 'long', c, {
      cover: (p) => under(p, swept(p, 0.115, -0.03), -0.2, -0.27),
      base: 0.035,
      lift: topVol(0.03),
      // The back falls to between the shoulder blades, the sides to the chin, both stand off the shoulders.
      drop: (p) => (0.06 + 0.36 * ss(1.2, 2.4, p.th)) * ss(0.02, -0.22, p.y),
      flare: 0.9,
      openBelow: -0.78,
      seg: [32, 22],
    }),
  ponytail: (f, H, capped) => {
    hair(f, H, 'ponytail', capped, { cover: (p) => under(p, swept(p, 0.125, 0.02), -0.02, -0.16), base: 0.026, lift: topVol(0.02) });
    // The tie and a tapering tail that swings out from the back of the head.
    f.ball('head', 0.055, H[3], 0, 0.33, -0.29, 1, 1, 0.8);
    const tail: [number, number, number][] = [[0.3, -0.35, 0.08], [0.17, -0.385, 0.072], [0.04, -0.38, 0.06], [-0.07, -0.35, 0.045]];
    tail.forEach(([y, z, r], i) => f.ball('head', r, H[i === 3 ? 2 : 1], 0, y, z, 1, 1.35, 0.9));
  },
  braids: (f, H, capped) => {
    hair(f, H, 'braids', capped, { cover: (p) => under(p, swept(p, 0.12, 0), -0.04, -0.19), base: 0.028, lift: topVol(0.02) });
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 4; i++) f.ball('head', 0.062 - i * 0.006, H[i % 2 ? 2 : 1], sx * (0.3 - i * 0.008), 0.1 - i * 0.1, 0.03, 1, 1.15, 1);
      f.ball('head', 0.028, 'crimson', sx * 0.28, -0.3, 0.03, 1, 1, 1, { detail: 0 });
    }
  },
  bob: (f, H, c) =>
    hair(f, H, 'bob', c, {
      cover: (p) => under(p, 0.1 - 0.012 * Math.abs(Math.sin(p.x * 30)), -0.21, -0.2),
      base: 0.04,
      // Rounded volume that flares out near the bottom edge (a bell).
      lift: (p) => 0.025 * ss(0, 0.27, p.y) + 0.045 * ss(0.02, -0.18, p.y),
      drop: (p) => 0.03 * ss(0, -0.2, p.y),
      seg: [32, 22],
    }),
  curly: (f, H, c) =>
    hair(f, H, 'curly', c, {
      cover: (p) => under(p, 0.135 - 0.025 * Math.abs(Math.sin(p.x * 26)), 0.0, -0.18),
      base: 0.045,
      lift: (p) => 0.032 * Math.abs(Math.sin(p.x * 24 + 1) * Math.sin(p.y * 22) + Math.sin(p.z * 24 + 2) * 0.6) + 0.05 * ss(0.08, 0.27, p.y),
      seg: [40, 26],
    }),
  mohawk: (f, H, c) =>
    hair(f, H, 'mohawk', c, {
      cover: (p) => under(p, 0.16, 0.06, -0.14, 0.012),
      base: 0.01,
      // A sculpted ridge front to back, serrated into soft points.
      lift: (p) => 0.2 * Math.exp(-((p.x / 0.05) ** 2)) * ss(-0.08, 0.14, p.y) * (0.72 + 0.28 * Math.cos(p.z * 36)),
      seg: [44, 24],
    }),
  spiky: (f, H, c) =>
    hair(f, H, 'spiky', c, {
      cover: (p) => under(p, 0.12 - 0.03 * Math.abs(Math.sin(p.x * 18)), 0.0, -0.16),
      base: 0.03,
      lift: (p) => {
        let l = 0;
        for (const [x, y, z] of SPIKES) l = Math.max(l, (Math.max(0, p.dx * x + p.dy * y + p.dz * z - 0.9) / 0.1) ** 1.4);
        return 0.19 * l;
      },
      seg: [44, 28],
    }),
  top_knot: (f, H, capped) => {
    hair(f, H, 'top_knot', capped, { cover: (p) => under(p, swept(p, 0.13, 0.02), 0.0, -0.16), base: 0.024 });
    if (!capped) {
      f.ball('head', 0.13, H[1], 0, 0.64, -0.06, 1, 0.85, 1);
      f.ring('head', 0.075, 0.024, 'crimson', 0, 0.56, -0.05, 12);
    }
  },
  crown_braid: (f, H, capped) => {
    hair(f, H, 'crown_braid', capped, { cover: (p) => under(p, swept(p, 0.125, 0), 0.0, -0.16), base: 0.026, lift: topVol(0.015) });
    if (!capped) {
      // A braid wound round the head, resting on it (two tones like plaits).
      f.ring('head', 0.29, 0.045, H[1], 0, 0.45, 0, 18, { sz: 0.9 });
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + 0.2;
        f.ball('head', 0.042, H[0], Math.sin(a) * 0.29, 0.455, Math.cos(a) * 0.262, 1.2, 0.8, 1.2);
      }
      f.ball('head', 0.036, 'white', 0.21, 0.5, 0.2, 1, 1, 1, { detail: 0 });
    }
  },
  // 3D role-only (roles3d.ts): the monk's tonsure, a ring of hair round a bare crown.
  tonsure: (f, H, c) =>
    hair(f, H, 'tonsure', c, {
      cover: (p) => ss(-0.17, -0.13, p.y) * (1 - ss(0.07, 0.11, p.y)) * ss(0.7, 1.0, p.th),
      base: 0.04,
      lift: (p) => 0.012 * Math.abs(Math.sin(p.z * 30)),
    }),
};
/** Directions of the spiky style's spikes (unit-ish, from the head centre). */
const SPIKES: [number, number, number][] = [[0, 0.97, 0.24], [-0.5, 0.82, 0.2], [0.5, 0.82, 0.2], [-0.35, 0.8, -0.48], [0.35, 0.8, -0.48], [0, 0.6, -0.8], [0, 0.72, 0.7]];

// ---------- hats (fixed colours: the clothing icon colours) ----------
type HatPart = (f: F, a: PaletteName, b: PaletteName) => void;
interface HatDef {
  build: HatPart;
  /** Hair under it: 'all' hides the hair, 'front' keeps it low (no tall tufts). */
  hides: 'front' | 'all';
  fallback: [PaletteName, PaletteName];
}
/** Hat bands follow the head (deeper than wide is not round: HEAD.c / HEAD.a). */
const OVAL = HEAD.c / HEAD.a + 0.02;
const brim = (f: F, r: number, c: PaletteName, y = 0.42, h = 0.035): void => f.cyl('head', r, r, h, c, 0, y, 0, 18, { sz: OVAL });

export const HATS: Record<string, HatDef> = {
  straw_hat: { hides: 'front', fallback: ['tan', 'sand'], build: (f, a, b) => {
    brim(f, 0.5, a, 0.42);
    f.cyl('head', 0.22, 0.28, 0.2, b, 0, 0.44, 0, 14, { sz: OVAL });
    f.cyl('head', 0.285, 0.285, 0.05, 'crimson', 0, 0.45, 0, 14, { sz: OVAL });
  } },
  wool_cap: { hides: 'front', fallback: ['crimson', 'clay'], build: (f, a, b) => {
    f.ball('head', 0.33, a, 0, 0.42, -0.01, 1, 0.72, 0.96, { detail: 2 });
    f.cyl('head', 0.315, 0.315, 0.09, b, 0, 0.36, -0.01, 16, { sz: OVAL });
    f.ball('head', 0.09, b, 0, 0.67, -0.02, 1, 1, 1);
  } },
  cook_cap: { hides: 'front', fallback: ['white', 'cream'], build: (f, a, b) => {
    f.cyl('head', 0.3, 0.3, 0.12, a, 0, 0.38, 0, 16, { sz: OVAL });
    f.ball('head', 0.3, a, 0, 0.66, 0, 1.08, 0.75, 1.05, { detail: 2 });
    for (const sx of [-1, 1]) f.ball('head', 0.17, b, sx * 0.17, 0.62, 0.04, 1, 0.9, 1);
  } },
  feather_cap: { hides: 'front', fallback: ['forest', 'green'], build: (f, a, b) => {
    f.cyl('head', 0.22, 0.31, 0.15, a, 0, 0.41, -0.01, 14, { sz: OVAL });
    f.box('head', 0.4, 0.035, 0.16, a, 0, 0.42, 0.27, 0.01, { rx: 0.15 });
    f.cyl('head', 0.31, 0.31, 0.04, b, 0, 0.42, -0.01, 14, { sz: OVAL });
    f.box('head', 0.05, 0.36, 0.02, 'red', -0.2, 0.48, -0.06, 0.02, { rz: 0.75, rx: -0.2 });
    f.box('head', 0.016, 0.3, 0.025, 'crimson', -0.2, 0.5, -0.06, 0, { rz: 0.75, rx: -0.2 });
  } },
  hood_coif: { hides: 'all', fallback: ['green', 'pine'], build: (f, a, b) => {
    // A soft cloth hood hugging the head, open round the face (a trim on the rim), falling into a cowl.
    f.shell('hood', {
      cover: (p) => 1 - ss(0, 0.2, 1.08 - ((p.x / 0.25) ** 2 + ((p.y + 0.02) / 0.19) ** 2)) * ss(0.04, 0.12, p.z),
      base: 0.05,
      lift: (p) => 0.02 * ss(0, 0.27, p.y),
      drop: (p) => 0.13 * ss(-0.1, -0.26, p.y),
      flare: 2.2,
      openBelow: -0.9,
      tone: (p, cov) => (cov < 0.97 && p.dz > 0.2 ? 2 : 1),
      seg: [32, 22],
    }, [a, a, b, b]);
    f.cone('head', 0.12, 0.26, a, 0, 0.18, -0.36, 8, { rx: -2.0 });
    f.cyl('head', 0.27, 0.42, 0.14, b, 0, -0.13, -0.02, 16, { sz: 0.85 });
  } },
  tavern_keeper_hat: { hides: 'front', fallback: ['walnut', 'gold'], build: (f, a, b) => {
    brim(f, 0.42, a, 0.41, 0.04);
    f.cyl('head', 0.21, 0.27, 0.2, a, 0, 0.44, 0, 14, { sz: OVAL });
    f.box('head', 0.08, 0.04, 0.34, 'outline', 0, 0.62, 0, 0.015);
    f.cyl('head', 0.275, 0.275, 0.05, b, 0, 0.45, 0, 14, { kind: 'metal', sz: OVAL });
  } },
  sailor_cap: { hides: 'front', fallback: ['white', 'navy'], build: (f, a, b) => {
    f.cyl('head', 0.309, 0.312, 0.109, b, 0, 0.38, 0, 16, { sz: OVAL });
    f.box('head', 0.42, 0.03, 0.15, b, 0, 0.38, 0.27, 0, { rx: -0.07 });
    f.cyl('head', 0.369, 0.313, 0.096, a, 0, 0.48, 0, 16, { sz: OVAL });
    f.cyl('head', 0.352, 0.377, 0.04, a, 0, 0.57, 0, 16, { sz: OVAL });
    f.ball('head', 0.046, 'gold', 0, 0.439, 0.312 * OVAL, 1, 1, 0.48, { detail: 0, kind: 'metal' });
  } },
  last_table_cap: { hides: 'front', fallback: ['navy', 'cream'], build: (f, a, b) => {
    f.cyl('head', 0.304, 0.312, 0.102, 'dusk', 0, 0.38, 0, 16, { sz: OVAL });
    f.cyl('head', 0.314, 0.316, 0.023, b, 0, 0.43, 0, 16, { sz: OVAL });
    f.cyl('head', 0.26, 0.332, 0.125, a, 0, 0.472, 0, 16, { sz: OVAL, rz: -0.045 });
    f.box('head', 0.4, 0.03, 0.15, a, 0, 0.375, 0.27, 0, { rx: -0.08 });
    // Folded linen and the pin on the right.
    f.cone('head', 0.044, 0.17, b, 0.302, 0.428, 0.055, 4, { rx: -0.28, rz: -0.26 });
    f.cone('head', 0.032, 0.127, 'sand', 0.308, 0.428, 0.075, 4, { rx: 0.25, rz: -0.32 });
    f.ball('head', 0.035, 'gold', 0.324, 0.429, 0.07, 0.62, 1, 1, { detail: 0, kind: 'metal' });
    for (const x of [-0.105, 0.105]) f.ball('head', 0.016, 'gold', x, 0.417, 0.264, 1, 1, 0.6, { detail: 0, kind: 'metal' });
  } },
  fisher_hat: { hides: 'front', fallback: ['navy', 'sky'], build: (f, a, b) => {
    f.cyl('head', 0.3, 0.44, 0.07, a, 0, 0.37, 0, 16, { sz: OVAL });
    f.cyl('head', 0.24, 0.3, 0.2, a, 0, 0.43, 0, 14, { sz: OVAL });
    f.cyl('head', 0.302, 0.302, 0.045, b, 0, 0.45, 0, 14, { sz: OVAL });
    f.ball('head', 0.04, 'crimson', 0.25, 0.5, 0.12, 1, 1, 0.5, { detail: 0 });
  } },
  skull_cap: { hides: 'front', fallback: ['night', 'slate'], build: (f, a, b) => {
    f.ball('head', 0.32, a, 0, 0.38, -0.01, 1, 0.6, 0.94, { detail: 2 });
    f.cyl('head', 0.305, 0.305, 0.05, b, 0, 0.36, -0.01, 16, { sz: OVAL });
    f.ball('head', 0.07, 'cream', 0, 0.5, 0.25, 1, 0.9, 0.4);
    for (const sx of [-1, 1]) f.ball('head', 0.017, 'ink', sx * 0.025, 0.505, 0.275, 1, 1, 0.5, { detail: 0 });
  } },
  flower_crown: { hides: 'front', fallback: ['pine', 'orchid'], build: (f, a, b) => {
    f.ring('head', 0.3, 0.035, a, 0, 0.47, -0.01, 18, { sz: OVAL });
    const cols: PaletteName[] = [b, 'butter', 'rose', 'white'];
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      f.ball('head', 0.055, cols[i % 4]!, Math.sin(ang) * 0.3, 0.5, Math.cos(ang) * 0.3 * OVAL - 0.01, 1, 0.8, 1);
    }
  } },
  knight_helm: { hides: 'all', fallback: ['steel', 'silver'], build: (f, a, b) => {
    // A round great helm over the whole head (eye slit and breaths), a crest ridge and rivets.
    f.shell('helm', { cover: () => 1, base: 0.045, drop: (p) => 0.05 * ss(-0.1, -0.25, p.y), flare: 1.5, openBelow: -0.9, seg: [28, 18] }, [a, a, a, a], { kind: 'metal' });
    const hz = (y: number): number => headZ(0, y) + 0.045;
    f.box('head', 0.42, 0.04, 0.04, 'ink', 0, 0.25, hz(0.27) - 0.01, 0.01, { kind: 'metal' });
    f.box('head', 0.035, 0.17, 0.04, 'ink', 0, 0.07, hz(0.15) - 0.012, 0.01, { kind: 'metal' });
    f.box('head', 0.07, 0.12, 0.5, b, 0, 0.53, -0.01, 0.03, { kind: 'metal' });
    for (const sx of [-1, 1]) f.ball('head', 0.03, b, sx * 0.335, 0.22, 0.03, 1, 1, 1, { detail: 0, kind: 'metal' });
  } },
  gold_crown: { hides: 'front', fallback: ['gold', 'butter'], build: (f, a, b) => {
    f.cyl('head', 0.3, 0.29, 0.11, a, 0, 0.44, 0, 16, { kind: 'metal', sz: OVAL });
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      f.cone('head', 0.06, 0.14, a, Math.sin(ang) * 0.27, 0.54, Math.cos(ang) * 0.27 * OVAL, 5, { kind: 'metal' });
      f.ball('head', 0.025, b, Math.sin(ang) * 0.27, 0.69, Math.cos(ang) * 0.27 * OVAL, 1, 1, 1, { detail: 0, kind: 'metal' });
    }
    f.ball('head', 0.04, 'crimson', 0, 0.5, 0.3, 1, 1, 0.6, { detail: 0 });
  } },
  sunken_crown_hat: { hides: 'front', fallback: ['forest', 'silver'], build: (f, a, b) => {
    f.cyl('head', 0.3, 0.29, 0.1, a, 0, 0.44, 0, 16, { kind: 'metal', sz: OVAL });
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2 + 0.3;
      f.cone('head', 0.055, 0.12 + (i % 2) * 0.05, b, Math.sin(ang) * 0.27, 0.53, Math.cos(ang) * 0.27 * OVAL, 5, { kind: 'metal' });
    }
    for (const x of [-0.22, 0.05, 0.26]) f.box('head', 0.03, 0.18, 0.02, 'pine', x, 0.3, 0.27, 0.01, { rz: x });
    f.ball('head', 0.04, 'rose', -0.12, 0.49, 0.29, 1, 0.8, 0.5, { detail: 0 });
  } },
  miner_lamp_cap: { hides: 'front', fallback: ['orange', 'butter'], build: (f, a, b) => {
    f.ball('head', 0.33, a, 0, 0.4, -0.01, 1, 0.66, 0.96, { detail: 2 });
    f.box('head', 0.44, 0.035, 0.14, a, 0, 0.38, 0.28, 0.01);
    f.cyl('head', 0.08, 0.08, 0.1, 'slate', 0, 0.48, 0.28, 10, { rx: Math.PI / 2, kind: 'metal' });
    f.cyl('head', 0.06, 0.06, 0.02, b, 0, 0.48, 0.38, 10, { rx: Math.PI / 2, kind: 'glow' });
  } },
  // 3D role-only hats (roles3d.ts).
  kettle_helm: { hides: 'front', fallback: ['steel', 'silver'], build: (f, a, b) => {
    f.cyl('head', 0.47, 0.47, 0.04, a, 0, 0.42, 0, 18, { kind: 'metal', sz: OVAL });
    f.ball('head', 0.31, a, 0, 0.44, 0, 1, 0.72, 1, { detail: 2, kind: 'metal' });
    f.ring('head', 0.47, 0.018, b, 0, 0.44, 0, 20, { kind: 'metal', sz: OVAL });
  } },
  merchant_hat: { hides: 'front', fallback: ['plum', 'gold'], build: (f, a, b) => {
    brim(f, 0.48, a, 0.4, 0.05);
    f.ball('head', 0.32, a, 0.04, 0.58, -0.03, 1.1, 0.6, 1.0, { detail: 2 });
    f.cyl('head', 0.33, 0.33, 0.05, b, 0, 0.42, 0, 16, { kind: 'metal', sz: OVAL });
    f.box('head', 0.06, 0.34, 0.02, 'cream', 0.26, 0.5, -0.12, 0.02, { rz: -0.7 });
  } },
  circlet: { hides: 'front', fallback: ['gold', 'sky'], build: (f, a, b) => {
    f.ring('head', 0.295, 0.025, a, 0, 0.44, 0, 20, { kind: 'metal', sz: OVAL });
    f.ball('head', 0.04, b, 0, 0.45, 0.3, 1, 1, 0.6, { detail: 0, kind: 'metal' });
  } },
};

// ---------- outer pieces (fixed colours) ----------
export const OUTER: Record<string, (f: F, a: PaletteName, b: PaletteName) => void> = {
  belt: (f, a, b) => {
    belt(f, a, b);
    f.box('hips', 0.12, 0.13, 0.08, a, 0.2, -0.13, 0.16, 0.035);
    f.ball('hips', 0.02, b, 0.2, -0.04, 0.2, 1, 1, 1, { detail: 0, kind: 'metal' });
  },
  tabard: (f, a, b) => {
    if (f.body) f.paint((t) => (t.part === 'torso' && Math.abs(t.z) > 0.12 ? a : undefined));
    else for (const z of [0.195, -0.195]) f.box('chest', 0.36, 0.5, 0.03, a, 0, -0.06, z, 0.01);
    const hz = f.body ? 0.175 : 0.2;
    f.box('hips', 0.36, 0.26, 0.03, a, 0, -0.32, hz, 0.01);
    f.box('hips', 0.36, 0.26, 0.03, a, 0, -0.32, -hz, 0.01);
    f.box('chest', 0.06, 0.26, 0.02, b, 0, 0.04, f.body ? 0.19 : 0.215, 0, { kind: 'metal' });
    f.box('chest', 0.2, 0.06, 0.02, b, 0, 0.21, f.body ? 0.19 : 0.215, 0, { kind: 'metal' });
    f.box('hips', 0.36, 0.03, 0.035, b, 0, -0.33, hz, 0, { kind: 'metal' });
    belt(f, 'walnut');
  },
  cloak: (f, a, b) => {
    f.box('cape', 0.64, 0.9, 0.05, a, 0, -0.9, 0, 0.03);
    f.cyl('chest', 0.2, 0.36, 0.14, b, 0, 0.33, 0, 14);
    f.box('chest', 0.4, 0.14, 0.16, b, 0, 0.42, -0.2, 0.06);
    f.ball('chest', 0.05, 'gold', 0, 0.4, 0.2, 1, 1, 0.6, { kind: 'metal' });
  },
};

/** The waiter's waist apron (Look.apron, when no outer piece is worn). */
export function buildWaistApron(f: F): void {
  const z = f.body ? 0.175 : 0.2;
  const hemR = HEMS.get(f);
  if (hemR !== undefined) {
    // Over a skirt or tunic hem: the apron hangs from the waist and leans out over the hem (it sways with it).
    const foot = hemR * oz(f) + 0.03;
    f.box('skirt', 0.42, 0.36, 0.025, 'cream', 0, -0.37, foot, 0.01, { rx: -Math.atan2(foot - z, 0.36) });
    f.box('skirt', 0.14, 0.09, 0.02, 'sand', 0.08, -0.25, foot - 0.02, 0.01, { rx: -Math.atan2(foot - z, 0.36) });
  } else f.box('hips', 0.44, 0.34, 0.03, 'cream', 0, -0.37, z, 0.012);
  if (f.body) f.box('hips', 0.49, 0.05, 0.345, 'cream', 0, 0.0, 0, 0.02);
  else f.box('hips', 0.53, 0.05, 0.38, 'cream', 0, 0.0, 0, 0.02);
  if (hemR === undefined) f.box('hips', 0.14, 0.09, 0.02, 'sand', 0.08, -0.22, z + 0.015, 0.01);
}

export const hatDef = (id: string): HatDef | undefined => HATS[id];
export const outerColors = (id: string): [PaletteName, PaletteName] => fixedColors(id, ['walnut', 'gold']);

// r3 doll pieces (free in clothing.json): the old Blender body (BLOCKY_CHARACTERS off) draws its nearest piece.
Object.assign(HAIR, { pigtails: HAIR.braids!, bowl: HAIR.bob!, fluffy: HAIR.curly!, side_swept: HAIR.short! });
Object.assign(TOPS, { smock: TOPS.tunic!, striped_shirt: TOPS.long_sleeve!, kirtle: TOPS.tunic!, doublet: TOPS.long_sleeve! });
Object.assign(BOTTOMS, { patched: BOTTOMS.trousers!, striped_hose: BOTTOMS.trousers! });
// EI-R2 pieces: the old Blender body (BLOCKY_CHARACTERS off) draws its nearest piece; it has no back / hand / face / shoes slot.
Object.assign(TOPS, { poncho: TOPS.tunic! });
Object.assign(BOTTOMS, { bell_skirt: BOTTOMS.skirt! });
Object.assign(HATS, { pointed_hat: HATS.feather_cap! });
Object.assign(OUTER, { long_scarf: OUTER.belt!, ruff: OUTER.tabard! });
// MI-10 four outfits: the old Blender body (BLOCKY_CHARACTERS off) draws its nearest piece.
Object.assign(TOPS, { check_overshirt: TOPS.long_sleeve!, patch_coat: TOPS.tunic!, motley_doublet: TOPS.long_sleeve!, leaf_jerkin: TOPS.tunic! });
Object.assign(BOTTOMS, { vine_wrap: BOTTOMS.trousers! });
Object.assign(HATS, { woodsman_cap: HATS.wool_cap!, plumed_beret: HATS.feather_cap!, peddler_hat: HATS.straw_hat!, reedbrim_hat: HATS.straw_hat! });
Object.assign(OUTER, { pocket_vest: OUTER.last_table_waistcoat! });
Object.assign(OUTER, { rope_sash: OUTER.belt!, coin_purse: OUTER.belt! });
// EI-A3 pieces 20, 22, 24 (18 Dec): the same nearest-piece map.
Object.assign(TOPS, { pauldrons: TOPS.long_sleeve! });
Object.assign(HATS, { jester_cap: HATS.feather_cap! });
Object.assign(OUTER, { fur_mantle: OUTER.cloak! });
// MI-15 Hearth Host: the old Blender body maps the candle crown to the flower crown and the ember shawl to the cloak.
Object.assign(HATS, { candle_crown: HATS.flower_crown! });
Object.assign(OUTER, { ember_shawl: OUTER.cloak! });
// MI-16 faces and footwear: the old Blender body maps the mason's apron to the belt and the herald's sash to the tabard.
Object.assign(OUTER, { mason_apron: OUTER.belt!, herald_sash: OUTER.tabard! });
// M-E mine gear: the old Blender body maps the glowcap helm to the miner lamp cap and the padded mine coat to the tabard.
Object.assign(HATS, { glowcap_helm: HATS.miner_lamp_cap! });
Object.assign(OUTER, { padded_mine_coat: OUTER.tabard! });
// The Hearthkeeper set (level gifts): the same nearest-piece map.
Object.assign(HATS, { hearthkeeper_hat: HATS.feather_cap! });
Object.assign(TOPS, { hearthkeeper_shirt: TOPS.long_sleeve! });
// The rugged outfits (SAVE 85): the same nearest-piece map.
Object.assign(HATS, { tidewatch_hat: HATS.fisher_hat!, sellsword_helm: HATS.knight_helm!, feast_beret: HATS.plumed_beret!, marketday_kerchief: HATS.hood_coif! });
Object.assign(TOPS, { roadworn_jerkin: TOPS.jerkin!, tidewatch_coat: TOPS.patch_coat!, sellsword_gambeson: TOPS.long_sleeve!, feast_doublet: TOPS.doublet!, marketday_dress: TOPS.kirtle! });
Object.assign(BOTTOMS, { roadworn_trousers: BOTTOMS.trousers!, feast_hose: BOTTOMS.breeches! });
Object.assign(OUTER, { roadworn_cloak: OUTER.cloak!, tidewatch_net: OUTER.belt!, sellsword_surcoat: OUTER.tabard!, feast_mantle: OUTER.cloak!, marketday_apron: OUTER.belt! });
// SURPRISE LADDER V6: the old Blender body (off: BLOCKY_CHARACTERS) maps the set pieces to its nearest shapes.
Object.assign(HATS, { lanternfish_hood: HATS.hood_coif!, candle_brim_helm: HATS.kettle_helm!, wardens_cowl: HATS.hood_coif! });
Object.assign(OUTER, { oilskin_slicker: OUTER.cloak!, geode_pauldrons: OUTER.tabard! });
