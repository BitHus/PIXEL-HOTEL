// F1 HOT SPOTS on the lake (look only; the rules are shared/src/fishSpots.ts, the numbers fishSpotLook.ts): at each spot ripple rings
// spread on the water, two fish shadows circle and bubbles pop up, so a phone player sees where to cast without a word. 3 draw calls
// (rings, shadows, bubbles are one instanced mesh each). Also the WORD POP (F2): one short word ("Perfect!", "Hot spot", ...) rising
// over the bobber, a canvas sprite redrawn per word (1 draw call).
import * as THREE from 'three';
import type { FishSpot } from '@pixel-hotel/shared';
import { FISH_SPOT_RADIUS_PX, getCatchType } from '@pixel-hotel/shared';
import { U } from '../kit.ts';
import { shadowLength } from './fishLook.ts';
import { FISH_WORDS, SPOT_BUBBLES, SPOT_FISH, SPOT_FISH_LAP_MS, SPOT_FISH_ORBIT, SPOT_RINGS, spotBubble, spotRing, type FishWord } from './fishSpotLook.ts';

const MAX_SPOTS = 2;
const RADIUS = FISH_SPOT_RADIUS_PX / U;

function fishShape(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0.5, 0);
  s.bezierCurveTo(0.45, 0.17, 0.05, 0.2, -0.22, 0.08);
  s.lineTo(-0.5, 0.17);
  s.lineTo(-0.42, 0);
  s.lineTo(-0.5, -0.17);
  s.lineTo(-0.22, -0.08);
  s.bezierCurveTo(0.05, -0.2, 0.45, -0.17, 0.5, 0);
  return new THREE.ShapeGeometry(s, 5).rotateX(-Math.PI / 2);
}

export function createFishSpots(waterY: number) {
  const group = new THREE.Group();
  // Rings: additive, the instance colour carries the fade (black = gone).
  const ringGeo = new THREE.RingGeometry(0.9, 1, 32).rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending });
  const rings = new THREE.InstancedMesh(ringGeo, ringMat, MAX_SPOTS * SPOT_RINGS);
  rings.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SPOTS * SPOT_RINGS * 3), 3);
  rings.frustumCulled = false;
  rings.renderOrder = 2;
  const fishGeo = fishShape();
  const fishMat = new THREE.MeshBasicMaterial({ color: 0x0b1a2a, transparent: true, opacity: 0.42, depthWrite: false });
  const fish = new THREE.InstancedMesh(fishGeo, fishMat, MAX_SPOTS * SPOT_FISH);
  fish.frustumCulled = false;
  fish.renderOrder = 2;
  const bubGeo = new THREE.SphereGeometry(0.035, 6, 4);
  const bubMat = new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.85, depthWrite: false });
  const bubbles = new THREE.InstancedMesh(bubGeo, bubMat, MAX_SPOTS * SPOT_BUBBLES);
  bubbles.frustumCulled = false;
  group.add(rings, fish, bubbles);
  /** F3: `len` = the shadows' length: as big as the fish this spot features (a carp shows big, a perch small). */
  let spots: { x: number; z: number; seed: number; len: number }[] = [];
  const lenOf = (id: string): number => {
    const c = getCatchType(id);
    return Math.min(1, shadowLength(((c.minCm ?? 15) + (c.maxCm ?? 30)) / 2));
  };
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const col = new THREE.Color();
  const WARM = new THREE.Color(0xfff2c0);
  const hide = (mesh: THREE.InstancedMesh): void => {
    mesh.count = 0;
  };
  return {
    group,
    /** The spots now (lake px; null or empty = none). */
    set(list: readonly FishSpot[] | null | undefined): void {
      spots = (list ?? []).slice(0, MAX_SPOTS).map((s, i) => ({ x: s.x / U, z: s.y / U, seed: i * 1.7 + (s.x % 7), len: lenOf(s.featured) }));
      group.visible = spots.length > 0;
    },
    /** Per frame (ms of the clock, `reduced` = reduce motion). */
    update(ms: number, reduced: boolean): void {
      if (spots.length === 0) {
        hide(rings);
        hide(fish);
        hide(bubbles);
        return;
      }
      let r = 0;
      let f = 0;
      let b = 0;
      for (const s of spots) {
        for (let i = 0; i < SPOT_RINGS; i++) {
          const ring = spotRing(i, ms + s.seed * 1000, reduced);
          m4.compose(v.set(s.x, waterY + 0.006, s.z), q.identity(), sc.setScalar(Math.max(0.001, ring.scale * RADIUS)));
          rings.setMatrixAt(r, m4);
          rings.setColorAt(r, col.copy(WARM).multiplyScalar(ring.alpha));
          r++;
        }
        for (let i = 0; i < SPOT_FISH; i++) {
          const a = (reduced ? 0 : (ms / SPOT_FISH_LAP_MS) * Math.PI * 2) * (i % 2 ? -1 : 1) + i * Math.PI + s.seed;
          const orbit = SPOT_FISH_ORBIT * RADIUS * (i % 2 ? 0.7 : 1);
          const x = s.x + Math.cos(a) * orbit;
          const z = s.z + Math.sin(a) * orbit;
          // Heading along the circle: the tangent (yaw = atan2(-hz, hx), 0 = head to +x).
          const dir = i % 2 ? -1 : 1;
          const hx = -Math.sin(a) * dir;
          const hz = Math.cos(a) * dir;
          q.setFromAxisAngle(up, Math.atan2(-hz, hx) + (reduced ? 0 : Math.sin(ms / 160 + i) * 0.12));
          m4.compose(v.set(x, waterY + 0.01, z), q, sc.setScalar(s.len * (i % 2 ? 0.75 : 1)));
          fish.setMatrixAt(f++, m4);
        }
        for (let i = 0; i < SPOT_BUBBLES; i++) {
          const k = reduced ? 0.5 : spotBubble(i, ms + s.seed * 700);
          const a = i * 2.4 + s.seed;
          const d = RADIUS * (0.15 + 0.12 * i);
          const size = reduced ? 0.7 : k < 0.85 ? 0.5 + k : 0.0001;
          m4.compose(v.set(s.x + Math.cos(a) * d, waterY + 0.01 + k * 0.05, s.z + Math.sin(a) * d), q.identity(), sc.setScalar(size));
          bubbles.setMatrixAt(b++, m4);
        }
      }
      rings.count = r;
      fish.count = f;
      bubbles.count = b;
      rings.instanceMatrix.needsUpdate = true;
      if (rings.instanceColor) rings.instanceColor.needsUpdate = true;
      fish.instanceMatrix.needsUpdate = true;
      bubbles.instanceMatrix.needsUpdate = true;
    },
    dispose(): void {
      ringGeo.dispose();
      ringMat.dispose();
      fishGeo.dispose();
      fishMat.dispose();
      bubGeo.dispose();
      bubMat.dispose();
    },
  };
}

const POP_MS = 1100;

/** One short word rising over a point (world) and fading: show(word, at), update(dtMs) per frame. */
export function createWordPop() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.center.set(0.5, 0);
  sprite.renderOrder = 11;
  sprite.visible = false;
  let age = POP_MS;
  const from = new THREE.Vector3();
  const draw = (word: FishWord): void => {
    const g = canvas.getContext('2d');
    if (!g) return;
    const w = FISH_WORDS[word];
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.font = `bold 40px ${getComputedStyle(document.documentElement).getPropertyValue('--font').trim() || 'sans-serif'}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 9;
    g.strokeStyle = '#181425';
    g.strokeText(w.text, 128, 34);
    g.fillStyle = w.color;
    g.fillText(w.text, 128, 34);
    tex.needsUpdate = true;
  };
  return {
    sprite,
    /** The word pops at `at` (world). */
    show(word: FishWord, at: THREE.Vector3): void {
      draw(word);
      from.copy(at);
      age = 0;
      sprite.visible = true;
    },
    /** `size` = smaller in the close fishing view (F1), so the word stays in the picture. */
    update(dtMs: number, size = 1): void {
      if (!sprite.visible) return;
      age += dtMs;
      if (age >= POP_MS) {
        sprite.visible = false;
        return;
      }
      const k = age / POP_MS;
      const pop = k < 0.15 ? 0.6 + (k / 0.15) * 0.5 : k < 0.25 ? 1.1 - ((k - 0.15) / 0.1) * 0.1 : 1;
      sprite.scale.set(2.4 * pop * size, 0.6 * pop * size, 1);
      sprite.position.set(from.x, from.y + 0.55 + k * 0.35, from.z);
      mat.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    },
    dispose(): void {
      tex.dispose();
      mat.dispose();
    },
  };
}
