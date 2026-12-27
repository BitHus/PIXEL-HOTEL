// CUTTING OVER YOUR OWN SHOULDER (27 Dec, sheet Bladen/poppetje/plank-3.png; the pan's look, panScene3d.ts, is the example): on the prep table lie a thick pale
// board and what you really cut for this dish. The doll holds it with one hand and the cleaver with the other; the cleaver's place is the pointer, the green
// band on the food and on the board is where to tap. What is cut off is a real slice of that shape, thick or thin as you cut it; at the end it all hops into the bowl.
// Built in code: board, bowl and cleaver are sawn and turned shapes (models/craft.ts), the slices must be made while you play. Look only.
import * as THREE from 'three';
import { itemColor } from '../core/itemColor.ts';
import { reducedMotion } from '../kit.ts';
import { Craft } from '../models/craft.ts';
import { mergeStatic } from '../room/mergeStatic.ts';
import { CloseLook3d, END, shader } from './closeLook3d.ts';
import { easeGlide } from './closeShot.ts';
import { ARMS, BOARD, BOWL, CHOP_MS, chopView, COOK, cuttable, FOOD, greenAt, hop, knifeAt, lift, placeOf, SIZE, thick, type Cuttable } from './chopShot.ts';
import { panWall } from './panWall3d.ts';

export interface ChopPicture {
  open: boolean;
  item: string | null;
  /** Where every cut went (chopOffset, 1 .. -1). */
  cuts: readonly number[];
  /** Where the cleaver hangs now over the next cut. */
  off: number;
  /** ms since the last tap; Infinity = none yet. */
  since: number;
  /** All cuts are made. */
  done: boolean;
}

const [V, BY] = [new THREE.Vector3(), new THREE.Vector3()];
const AROUND = 26;

/** A piece of it from `u0` to `u1`, its middle on x 0 and its foot on y 0. uv.y = 0 on the skin, 1 (middle) to 2 (rim) on a cut face; uv.x = the place along it. */
function piece(look: Cuttable, u0: number, u1: number, grow = 0): THREE.BufferGeometry {
  const { flat } = SIZE[look.shape];
  const mid = (placeOf(look.shape, u0) + placeOf(look.shape, u1)) / 2;
  const [pos, uv, index]: [number[], number[], number[]] = [[], [], []];
  const ring = (u: number, k: number, face: number): number => {
    const r = thick(look.shape, u);
    const first = pos.length / 3;
    for (let i = 0; i <= AROUND; i++) {
      const a = (i / AROUND) * Math.PI * 2;
      // Its lower side lies on the board all along, also where it is thin.
      pos.push(placeOf(look.shape, u) - mid, flat * r + Math.cos(a) * (flat * r * k + grow), Math.sin(a) * (r * k + grow));
      uv.push(u, face);
    }
    return first;
  };
  const join = (a: number, b: number): void => {
    for (let i = 0; i < AROUND; i++) index.push(a + i, a + i + 1, b + i, b + i, a + i + 1, b + i + 1);
  };
  const n = Math.max(1, Math.ceil((u1 - u0) / 0.025));
  let last = ring(u0, 1, 0);
  for (let i = 1; i <= n; i++) {
    const next = ring(u0 + ((u1 - u0) * i) / n, 1, 0);
    join(last, next);
    last = next;
  }
  if (grow === 0) {
    join(ring(u0, 0.001, 1), ring(u0, 1, 2));
    join(ring(u1, 1, 2), ring(u1, 0.001, 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function boardAndStep(): THREE.Group {
  const g = new THREE.Group();
  const c = new Craft(0);
  const { x, z, w, d, foot, top } = BOARD;
  c.board(w, top - foot, d, 'honey', x, foot, z, { edge: 0.024, grain: 'x', streaks: 4 });
  c.turn([[0, 0], [0.13, 0], [0.14, 0.02], [0.24, 0.09], [BOWL.r - 0.015, BOWL.h - 0.01], [BOWL.r, BOWL.h], [BOWL.r - 0.03, BOWL.h], [0.2, 0.09], [0.1, 0.045], [0, 0.04]], 30, 'cream', BOWL.x, BOWL.y, BOWL.z);
  for (const s of [-1, 1]) c.board(0.05, COOK.step - 0.05, 0.36, 'chestnut', COOK.x + s * 0.24, 0, COOK.z, { edge: 0.012 });
  for (const s of [-1, 1]) c.board(0.62, 0.05, 0.2, s < 0 ? 'chestnut' : 'castleOak', COOK.x, COOK.step - 0.05, COOK.z + s * 0.104, { edge: 0.014, grain: 'x', streaks: 2 });
  c.finish(g);
  mergeStatic(g); // a set stands outside the room's batches: every loose board would be a draw call
  return g;
}
/** The cleaver: its edge on y 0 under x 0, the blade away from you, the handle toward you in one line with its back. */
function cleaver(): THREE.Group {
  const g = new THREE.Group();
  const c = new Craft(0, 0);
  c.board(0.024, 0.2, 0.4, 'castTop', 0, 0.012, -0.02, { edge: 0.008 });
  c.board(0.01, 0.03, 0.4, 'foam', 0, 0, -0.02, { edge: 0.003, trim: true });
  c.board(0.044, 0.07, 0.035, 'brass', 0, 0.135, 0.195, { edge: 0.008 });
  c.board(0.05, 0.062, 0.24, 'chestnut', 0, 0.139, 0.325, { edge: 0.018, grain: 'z' });
  c.finish(g);
  mergeStatic(g);
  return g;
}

type Mesh = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

export class ChopScene3d extends CloseLook3d {
  private readonly knife = cleaver();
  private readonly mat = shader({ uSkin: { value: new THREE.Color() }, uTip: { value: new THREE.Color() }, uFlesh: { value: new THREE.Color() }, uRings: { value: 0 } }, `
    uniform vec3 uSkin; uniform vec3 uTip; uniform vec3 uFlesh; uniform float uRings;
    void main() {
      vec3 n = normalize(vN);
      float l = mix(0.55, 1.1, smoothstep(-0.5, 1.0, n.y * 0.95 - n.x * 0.15 + n.z * 0.3));
      vec3 c = mix(uSkin, uTip, smoothstep(0.45, 0.95, vUv.x)) * (0.96 + 0.04 * sin(vUv.x * 160.0));
      float r = clamp(vUv.y - 1.0, 0.0, 1.0);
      vec3 f = uFlesh * (1.0 - 0.16 * uRings * smoothstep(0.35, 1.0, sin(r * 22.0)));
      f = mix(f * 1.07, f, smoothstep(0.1, 0.42, r));
      f = mix(f, mix(uSkin, uTip, smoothstep(0.45, 0.95, vUv.x)), smoothstep(0.9, 0.95, r));
      gl_FragColor = vec4(mix(c * l, f * mix(0.78, 1.04, l), step(0.5, vUv.y)), 1.0);
      ${END}
    }`);
  private readonly greenMat = shader({ uHot: { value: 0 } }, `
    uniform float uHot;
    void main() {
      gl_FragColor = vec4(mix(vec3(0.13, 0.56, 0.055), vec3(0.4, 0.95, 0.18), uHot), 1.0);
      ${END}
    }`);
  /** What is still whole, and what was cut off (the first cut first). */
  private readonly whole: Mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat);
  private slices: Mesh[] = [];
  private readonly fish = new THREE.Group();
  private readonly fin: Mesh;
  private readonly green: Mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.greenMat);
  /** The green goes on over the board, toward you, and the cleaver's shadow falls on both. */
  private readonly strip = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.greenMat);
  private readonly shade: THREE.Mesh;
  private readonly wall: THREE.Group;
  private look3: Cuttable | null = null;
  private item: string | null = null;
  private made = -1;
  private end = 1;
  private x = 0;

  constructor(scene: THREE.Scene) {
    super('chopSet', chopView, 1.75);
    // A table in the taproom: a guest who walks between the lens and the board is not drawn; behind the board they are.
    this.away = (o) => o.name === 'wordSign' || o.name === 'particles3d' || (o.parent?.name === 'guests3d' && this.root.worldToLocal(o.getWorldPosition(BY)).z > -0.3);
    this.mood = { white: 0.7, lamp: 0.55, sky: 0.8, fill: 1.05 };
    this.wall = panWall({ value: 1 });
    this.shade = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 1).rotateX(-Math.PI / 2), shader({}, `
      void main() {
        float a = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x) * 0.55;
        gl_FragColor = vec4(0.1, 0.05, 0.04, a);
        ${END}
      }`, { transparent: true, depthWrite: false }));
    // A fish keeps its head in your hand and its tail on the first slice.
    const eye = (s: number, r: number, dark: boolean): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), shader({}, `void main() { gl_FragColor = vec4(${dark ? '0.03, 0.03, 0.05' : '0.9, 0.9, 0.86'}, 1.0);\n${END}\n}`));
      m.position.set(s, 0, 0);
      return m;
    };
    this.fish.add(eye(0, 0.026, false), eye(0.006, 0.017, true));
    this.fish.children[1]!.position.y = 0.014;
    const tail = new THREE.Shape([[0, 0.02], [0.14, 0.13], [0.105, 0], [0.14, -0.13], [0, -0.02]].map(([x, y]) => new THREE.Vector2(x, y)));
    this.fin = new THREE.Mesh(new THREE.ExtrudeGeometry(tail, { depth: 0.018, bevelEnabled: false }).rotateX(-Math.PI / 2), this.mat);
    // Its uv would be read as a place on the food: all of it is skin.
    this.fin.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(this.fin.geometry.attributes.position!.count * 2), 2));
    this.root.add(boardAndStep(), this.whole, this.fish, this.fin, this.green, this.strip, this.shade, this.knife, this.wall);
    this.root.traverse((o) => { o.castShadow = o.receiveShadow = false; o.raycast = () => {}; });
    scene.add(this.root);
  }

  /** Puts the set on the prep table at `at` (`front` = which way the table looks); `wall` = how far behind it a bare wall stands. */
  place(at: THREE.Vector3, front: THREE.Vector3, wall: number | null): void {
    this.yaw = Math.atan2(front.x, front.z);
    this.put(at);
    this.wall.visible = wall !== null;
    this.wall.position.z = -(wall ?? 0);
  }
  cook(out: THREE.Vector3): THREE.Vector3 {
    return this.root.localToWorld(out.set(COOK.x, COOK.step, COOK.z));
  }
  look(): number {
    return this.yaw + Math.PI + COOK.turn;
  }
  get there(): number {
    return easeGlide(this.k);
  }
  arms(at: 'knife' | 'food'): [stretch: number, girth: number] {
    return [1 + (ARMS[at] - 1) * this.there, 1 + (ARMS.girth - 1) * this.there];
  }
  /** The fist round the handle, and the free hand on the end of the food (world). */
  fist(out: THREE.Vector3): THREE.Vector3 {
    return this.knife.localToWorld(out.set(0, 0.17, 0.39));
  }
  hold(out: THREE.Vector3): THREE.Vector3 {
    const s = this.look3?.shape ?? 'root';
    return this.root.localToWorld(out.set(placeOf(s, 0.07), BOARD.top + SIZE[s].flat * thick(s, 0.12) * 1.7, FOOD.z + 0.03));
  }
  tray(out: THREE.Vector3): THREE.Vector3 {
    return this.root.localToWorld(out.set(-0.7, BOARD.foot, -0.3));
  }
  /** Over the food (world): the word hangs there. */
  over(out: THREE.Vector3): THREE.Vector3 {
    return this.root.localToWorld(out.set(-0.1, BOARD.top + 0.45, -0.2));
  }

  private set(m: Mesh, u0: number, u1: number, grow = 0): void {
    m.geometry.dispose();
    m.geometry = piece(this.look3!, u0, u1, grow);
    m.position.set((placeOf(this.look3!.shape, u0) + placeOf(this.look3!.shape, u1)) / 2, BOARD.top, FOOD.z);
    m.rotation.set(0, 0, 0);
    m.scale.setScalar(1);
  }
  /** Makes the pieces for these cuts. */
  private cut(cuts: readonly number[], done: boolean): void {
    const look = this.look3!;
    if (cuts.length < this.made || this.made < 0) {
      for (const s of this.slices) { s.removeFromParent(); s.geometry.dispose(); }
      this.slices = [];
      this.end = 1;
      this.made = 0;
    }
    for (; this.made < cuts.length; this.made++) {
      const at = knifeAt(this.made, cuts[this.made]!);
      const m: Mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat);
      m.raycast = () => {};
      this.set(m, at, this.end);
      this.slices.push(m);
      this.root.add(m);
      this.end = at;
    }
    this.set(this.whole, 0, this.end);
    this.green.visible = this.strip.visible = this.shade.visible = !done;
    if (done) return;
    const [a, b] = greenAt(this.made, this.end);
    this.set(this.green, a, b, 0.012);
    const [xa, xb] = [placeOf(look.shape, a), placeOf(look.shape, b)];
    const [z0, z1] = [FOOD.z + SIZE[look.shape].r * 0.7, BOARD.z + BOARD.d / 2 - 0.03];
    this.strip.scale.set(xb - xa, 1, z1 - z0);
    this.strip.position.set((xa + xb) / 2, BOARD.top + 0.002, (z0 + z1) / 2);
    this.shade.scale.z = z1 - z0;
    this.shade.position.set(0, BOARD.top + 0.004, (z0 + z1) / 2);
  }

  update(dt: number, p: ChopPicture): void {
    const still = reducedMotion();
    this.glideTo(p.open, dt, still);
    if (!this.on) {
      this.made = -1;
      this.item = null;
      return;
    }
    if (p.item && p.item !== this.item) {
      this.item = p.item;
      this.made = -1;
      const l = (this.look3 = cuttable(p.item, itemColor(p.item)));
      const u = this.mat.uniforms;
      (u.uSkin!.value as THREE.Color).set(l.skin);
      (u.uTip!.value as THREE.Color).set(l.tip ?? l.skin);
      (u.uFlesh!.value as THREE.Color).set(l.flesh);
      u.uRings!.value = l.rings ?? 0;
      this.fish.visible = this.fin.visible = l.shape === 'fish';
    }
    const look = this.look3;
    if (!look) return;
    if (this.made !== p.cuts.length) this.cut(p.cuts, p.done);
    const { shape } = look;
    const n = p.cuts.length;
    // The cleaver: down on the last cut, up over the next one, then the sweep.
    const up = Number.isFinite(p.since) ? lift(p.since) : 1;
    const from = n > 0 ? knifeAt(n - 1, p.cuts[n - 1]!) : 1;
    const to = p.done ? from : knifeAt(n, p.off);
    const way = Math.max(0, Math.min(1, (p.since - CHOP_MS.stand) / (CHOP_MS.up - CHOP_MS.stand)));
    this.x = placeOf(shape, from + (to - from) * way);
    const high = 2 * SIZE[shape].r * SIZE[shape].flat + 0.045;
    this.knife.position.set(this.x, BOARD.top + 0.003 + high * up, FOOD.z);
    this.knife.rotation.x = 0.16 * up;
    this.shade.position.x = this.x;
    this.greenMat.uniforms.uHot!.value = p.since >= CHOP_MS.up && !p.done && Math.abs(p.off) <= 0.4 ? 1 : 0.15;
    // The slices lean away from the cleaver and make room for the next one; at the end all of it goes into the bowl.
    const all = [...this.slices, this.whole];
    all.forEach((m, i) => {
      const u0 = i < n ? knifeAt(i, p.cuts[i]!) : 0;
      const u1 = i === 0 ? 1 : i < n ? knifeAt(i - 1, p.cuts[i - 1]!) : this.end;
      const base = (placeOf(shape, u0) + placeOf(shape, u1)) / 2;
      const rest = i < n ? 1 - Math.exp(-(i === n - 1 ? p.since : 999) / 70) : 0;
      const room = i < n ? 0.012 + 0.03 * (n - 1 - i + rest) : 0;
      const k = p.done ? hop(p.since, i) : 0;
      const [bx, bz] = [BOWL.x + Math.cos(i * 2.4) * 0.09, BOWL.z + Math.sin(i * 2.4) * 0.08];
      m.position.set(base + room + (bx - base - room) * k, BOARD.top + (BOWL.y + 0.09 + i * 0.018 - BOARD.top) * k + Math.sin(k * Math.PI) * 0.3, FOOD.z + (bz - FOOD.z) * k);
      m.rotation.set(0, i * 1.7 * k, -0.16 * rest - 1.0 * k);
      m.scale.setScalar(1 - 0.35 * k);
    });
    if (shape === 'fish') {
      const h = SIZE.fish.flat;
      const at = this.whole;
      this.fish.position.copy(V.set(placeOf(shape, 0.1) - (placeOf(shape, 0) + placeOf(shape, this.end)) / 2, h * thick(shape, 0.1) * 1.86, 0.05).applyEuler(at.rotation).multiplyScalar(at.scale.x).add(at.position));
      this.fish.scale.copy(at.scale);
      const last = this.slices[0] ?? this.whole;
      const half = (1 - (n > 0 ? knifeAt(0, p.cuts[0]!) : 0)) * SIZE.fish.long * 0.5;
      this.fin.position.copy(V.set(half - 0.02, 0.012, 0).applyEuler(last.rotation).multiplyScalar(last.scale.x).add(last.position));
      this.fin.rotation.copy(last.rotation);
      this.fin.scale.copy(last.scale);
    }
    this.knife.updateMatrixWorld(true);
  }
}
