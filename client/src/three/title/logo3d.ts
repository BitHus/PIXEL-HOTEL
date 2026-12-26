// 3D TITLE: the chunky "Pocket / Barrel" logo as voxels (one InstancedMesh for the faces, one for the dark rim behind them).
// Own hand-made 5x7 block letters (original, no font file), two lines so it fits a phone. Letters drop in one by one.
import * as THREE from 'three';
import { hex } from '../kit.ts';

/** Hand-made letters, 7 rows; '#' = a voxel. Lowercase sits on rows 2..6, ascenders reach row 0. */
const GLYPHS: Record<string, string[]> = {
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  o: ['....', '....', '.##.', '#..#', '#..#', '#..#', '.##.'],
  c: ['....', '....', '.###', '#...', '#...', '#...', '.###'],
  k: ['#...', '#...', '#..#', '#.#.', '##..', '#.#.', '#..#'],
  e: ['....', '....', '.##.', '#..#', '####', '#...', '.###'],
  t: ['.#..', '.#..', '###.', '.#..', '.#..', '.#..', '..##'],
  a: ['....', '....', '.##.', '...#', '.###', '#..#', '.###'],
  r: ['....', '....', '#.##', '##..', '#...', '#...', '#...'],
  l: ['##', '.#', '.#', '.#', '.#', '.#', '.##'],
};

export interface Logo3d {
  group: THREE.Group;
  /** t = seconds since the logo started; drop-in then a soft idle bob. */
  update(t: number): void;
  /** Jump the drop-in to its end. */
  finish(): void;
  /** The logo already stands (the start picture showed it): no drop-in, one small wave through the letters instead. */
  settle(): void;
  dispose(): void;
}

interface Vox {
  x: number;
  y: number;
  letter: number;
}

function layout(lines: string[]): { vox: Vox[]; w: number; h: number; letters: number } {
  const vox: Vox[] = [];
  let letter = 0;
  let maxW = 0;
  const lineW = lines.map((s) => [...s].reduce((w, ch) => w + GLYPHS[ch]![0]!.length + 1, -1));
  lines.forEach((line, li) => {
    let cx = Math.round((Math.max(...lineW) - lineW[li]!) / 2);
    const top = li * 9;
    for (const ch of line) {
      const g = GLYPHS[ch]!;
      g.forEach((row, ry) => [...row].forEach((c, rx) => c === '#' && vox.push({ x: cx + rx, y: top + ry, letter })));
      cx += g[0]!.length + 1;
      letter++;
    }
    maxW = Math.max(maxW, cx - 1);
  });
  return { vox, w: maxW, h: lines.length * 9 - 2, letters: letter };
}

/** size = width of one voxel in world units. */
export function createLogo3d(size: number): Logo3d {
  const { vox, w, h, letters } = layout(['Pocket', 'Barrel']);
  const group = new THREE.Group();
  const geo = new THREE.BoxGeometry(size, size, size * 2.4);
  const face = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.25, emissive: new THREE.Color(hex('gold')), emissiveIntensity: 0.32 });
  const rimMat = new THREE.MeshStandardMaterial({ color: hex('walnut'), roughness: 0.9 });
  const faces = new THREE.InstancedMesh(geo, face, vox.length);
  // The rim: every voxel again, a bit bigger and further back, so each letter has a dark warm outline from the front.
  const rimGeo = new THREE.BoxGeometry(size * 1.5, size * 1.5, size * 2.4);
  const rim = new THREE.InstancedMesh(rimGeo, rimMat, vox.length);
  const top = new THREE.Color(hex('butter'));
  const mid = new THREE.Color(hex('gold'));
  const low = new THREE.Color(hex('orange'));
  const c = new THREE.Color();
  vox.forEach((v, i) => {
    const row = v.y % 9;
    if (row <= 1) c.copy(top);
    else if (row <= 4) c.copy(mid);
    else c.copy(low);
    if ((v.x + v.y) % 7 === 0) c.lerp(top, 0.35); // a few glints
    faces.setColorAt(i, c);
  });
  faces.frustumCulled = rim.frustumCulled = false; // instances fly in from above: no stale bounding sphere
  group.add(rim, faces);
  const ox = (w - 1) / 2;
  const oy = (h - 1) / 2;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const sc = new THREE.Vector3(1, 1, 1);
  const p = new THREE.Vector3();
  let done = false;
  let wave = false;
  const DROP = 0.09; // s between letters
  const FALL = 0.45;

  const place = (t: number): void => {
    vox.forEach((v, i) => {
      const lt = done ? 99 : t - v.letter * DROP;
      const k = Math.min(1, Math.max(0, lt / FALL));
      // Ease out with one small bounce.
      const fall = k < 1 ? (1 - k) ** 2 * 3 - Math.sin(k * Math.PI) * 0.15 : 0;
      const w = wave ? (t - 0.5 - v.letter * DROP) / FALL : 0;
      const bob = Math.sin(t * 2 + v.letter * 0.6) * 0.04 + (w > 0 && w < 1 ? Math.sin(w * Math.PI) * 0.16 : 0);
      p.set((v.x - ox) * size, (oy - v.y) * size + fall * 2 + bob, 0);
      e.set(0, 0, k < 1 ? (1 - k) * (v.letter % 2 ? 0.6 : -0.6) : Math.sin(t * 1.3 + v.letter) * 0.015);
      q.setFromEuler(e);
      sc.setScalar(k <= 0 ? 0.001 : 1);
      m.compose(p, q, sc);
      faces.setMatrixAt(i, m);
      p.z -= size * 0.45;
      m.compose(p, q, sc);
      rim.setMatrixAt(i, m);
    });
    faces.instanceMatrix.needsUpdate = true;
    rim.instanceMatrix.needsUpdate = true;
  };
  place(0);
  if (faces.instanceColor) faces.instanceColor.needsUpdate = true;

  return {
    group,
    update: place,
    finish: () => {
      done = true;
    },
    settle: () => {
      done = wave = true;
    },
    dispose: () => {
      geo.dispose();
      rimGeo.dispose();
      face.dispose();
      rimMat.dispose();
      faces.dispose();
      rim.dispose();
    },
  };
}

/** Width and height of the logo in voxels (for framing). */
export const LOGO_VOXELS = (() => {
  const l = layout(['Pocket', 'Barrel']);
  return { w: l.w, h: l.h, letters: l.letters };
})();
