// STIRRING OVER YOUR OWN SHOULDER (owner 27 Dec: 'zoveel mogelijk het poppetje erin', sheet Bladen/poppetje-aan-het-werk.png, panel 1): the view glides down
// behind your doll; on the range stands a wide iron pan with what you really cook in it. The doll holds the spoon: its foot runs round inside the rim and
// is the pointer, the green on the rim is where to let go. The food turns along and lags behind, bubbles, steam. Look only: every number is stir3d.ts's.
// Built in code, not in Blender: pan, spoon and step are turned and sawn shapes from models/craft.ts, so they are the range's own iron and wood. The food,
// the steam and the green draw their own light (closeLook3d.ts shader): the green must read the same by day and by candle.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Cook } from '@pixel-hotel/shared';
import { dishArt, isWet, type Food } from '../drawn/dishDraw.ts';
import { reducedMotion } from '../kit.ts';
import { Craft } from '../models/craft.ts';
import { mergeStatic } from '../room/mergeStatic.ts';
import { CloseLook3d, END, shader } from './closeLook3d.ts';
import { easeGlide } from './closeShot.ts';
import { ARMS, COOK, EARS, fistAt, PAN, panDeg, panPoint, panView, SPOON_LONG, SPOON_R, spoonHome } from './panShot.ts';
import { panWall } from './panWall3d.ts';
import { STIR_GREEN } from './stirPlan.ts';

export interface PanPicture {
  /** The close look is wanted. */
  open: boolean;
  food: Cook['food'] | null;
  /** Degrees on the dial while the hand holds; null = it does not. */
  dial: number | null;
  /** How the hold stands, or how the last one went (while its word shows). */
  phase: 'idle' | 'filling' | 'window' | 'over';
  result: 'short' | 'good' | 'long' | null;
}

const V = new THREE.Vector3();
const [Q, E, S] = [new THREE.Quaternion(), new THREE.Euler(), new THREE.Vector3()];
const M = new THREE.Matrix4();
const Y = new THREE.Vector3(0, 1, 0);
const RAD = Math.PI / 180;

/** The pan, its cloth and the cook's step: all that stands still. */
function panAndStep(): THREE.Group {
  const g = new THREE.Group();
  const c = new Craft(0);
  const { r, in: inside, foot, rim } = PAN;
  const h = rim - foot;
  c.turn([[0, 0], [r - 0.075, 0], [r - 0.045, 0.03], [r - 0.03, h - 0.06], [r, h - 0.045], [r, h - 0.008], [r - 0.012, h], [inside + 0.01, h], [inside, h - 0.012], [inside - 0.02, 0.06], [0, 0.05]], 40, 'cast', PAN.x, foot, PAN.z,
    { tones: ['ironDark', 'ironDark', 'cast', 'cast', 'castLit', 'castLit', 'cast', 'castLit', 'ironDark', 'soot'] });
  for (const deg of EARS) {
    c.at([PAN.x, foot + h - 0.055, PAN.z], [0, -deg * RAD, 0], 1, () => {
      c.tube([[r - 0.03, 0, -0.1], [r + 0.05, 0.012, -0.105], [r + 0.115, 0.03, -0.06], [r + 0.125, 0.034, 0], [r + 0.115, 0.03, 0.06], [r + 0.05, 0.012, 0.105], [r - 0.03, 0, 0.1]], 0.027, 'castLit', 8);
    });
  }
  // A red cloth over the ear at the free hand: iron on a fire is hot.
  c.at([PAN.x, foot + h - 0.055, PAN.z], [0, -EARS[0] * RAD, 0], 1, () => {
    c.fleece(r + 0.09, [[-0.06, 0.15, 0.11], [0.05, 0.1, 0.12], [0.08, 0, 0.125], [0.06, -0.09, 0.125], [0.0, -0.155, 0.12], [-0.1, -0.185, 0.115], [-0.2, -0.2, 0.1]], 0.022, 8, 'oxblood');
  });
  // The range's plate, dark from the smoke (the room's is a pale iron that would outshine the pan so near).
  c.board(1.98, 0.145, 0.978, 'iron', 0, 0.7985, 0, { edge: 0.045 });
  // The step: two sawn sides and two boards.
  for (const s of [-1, 1]) c.board(0.05, COOK.step - 0.05, 0.36, 'chestnut', COOK.x + s * 0.24, 0, COOK.z, { edge: 0.012 });
  for (const [i, s] of [-1, 1].entries()) c.board(0.62, 0.05, 0.2, i ? 'castleOak' : 'chestnut', COOK.x, COOK.step - 0.05, COOK.z + s * 0.104, { edge: 0.014, grain: 'x', streaks: 2 });
  c.board(0.44, 0.07, 0.035, 'castleOak', COOK.x, 0.14, COOK.z, { edge: 0.01, grain: 'x' });
  c.finish(g);
  mergeStatic(g); // a set stands outside the room's batches: every loose board would be a draw call
  return g;
}
/** The spoon, its foot at 0 and the handle up: the ladle's round end lies in the food. */
function spoonModel(): THREE.Group {
  const g = new THREE.Group();
  const c = new Craft(0, 0);
  c.turn([[0, -0.035], [0.03, -0.03], [0.05, 0], [0.052, 0.035], [0.036, 0.085], [0.021, 0.14], [0.021, SPOON_LONG - 0.09], [0.03, SPOON_LONG - 0.05], [0.028, SPOON_LONG - 0.015], [0, SPOON_LONG]], 14, 'honey');
  c.finish(g);
  return g;
}

/** What lies in the pan: where (share of its inside), how big and how it is turned. */
const BITS = Array.from({ length: 11 }, (_, i) => {
  const h = Math.abs(Math.sin(i * 127.1) * 43758.5453) % 1;
  const ring = i < 7 ? 0.8 - 0.1 * (i % 2) : 0.36;
  return { a: i < 7 ? (i / 7) * Math.PI * 2 : ((i - 7) / 4) * Math.PI * 2 + 0.5, r: ring, s: 0.8 + 0.4 * h, lag: 0.8 + 0.12 * h, w: i * 1.7, k: i % 3 };
});
/** Food that lies flat: rings, slices, cakes. */
const FLAT: readonly Food[] = ['rings', 'slices', 'cakes', 'fritters', 'steak', 'caps', 'fish', 'saltfish', 'rolls'];
/** Nothing swims in it: a smooth soup or mash. */
const SMOOTH: readonly Food[] = ['soup', 'mash', 'pudding'];

type Mesh<G extends THREE.BufferGeometry = THREE.BufferGeometry> = THREE.Mesh<G, THREE.ShaderMaterial>;

export class PanScene3d extends CloseLook3d {
  private readonly spoon = spoonModel();
  private readonly broth: Mesh;
  private readonly bits: THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly cube = new RoundedBoxGeometry(1, 0.8, 1, 2, 0.16);
  private readonly disc = new THREE.CylinderGeometry(0.6, 0.66, 0.32, 16, 1);
  private readonly green: Mesh;
  private readonly steam: Mesh<THREE.PlaneGeometry>;
  /** The wall behind it, where a bare one stands. */
  private readonly wall: THREE.Group;
  private readonly turned = BITS.map((b) => b.a);
  private food: Cook['food'] | null = null;
  private wet = true;
  private shown = 0;
  /** What a new press still has to catch up (degrees): the picture never jumps. */
  private off = 0;
  private held = false;
  private rest = 0;
  private spin = 0;
  private speed = 0;
  private hot = 0;
  private bad = 0;

  constructor(scene: THREE.Scene) {
    super('panSet', panView, 1.75);
    // The room's steam puffs are balls for a view from far away; the pan has its own steam.
    this.away = (o) => o.name === 'wordSign' || o.name === 'particles3d';
    this.mood = { white: 0.55, lamp: 0.55, sky: 0.8, fill: 0.95 };
    const time = { value: 0 };
    this.wall = panWall(time);
    this.broth = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), shader({ uC: { value: new THREE.Color() }, uL: { value: new THREE.Color() }, uTime: time, uSpin: { value: 0 }, uTip: { value: new THREE.Vector2() }, uMove: { value: 0 }, uWet: { value: 1 } }, `
      uniform vec3 uC; uniform vec3 uL; uniform float uTime; uniform float uSpin; uniform vec2 uTip; uniform float uMove; uniform float uWet;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec2 p = vP.xz; float r = length(p); float a = atan(p.y, p.x);
        vec3 c = uC * mix(1.05, 0.6, smoothstep(0.78, 1.0, r)) * (0.95 + 0.1 * p.x);
        // Pale swirls that turn with the food.
        float s = sin((a - uSpin) * 2.0 + r * 7.5) * 0.5 + 0.5;
        float s2 = sin((a - uSpin * 0.8) * 3.0 + r * 11.0 + 1.3) * 0.5 + 0.5;
        float band = smoothstep(0.08, 0.3, r) * smoothstep(0.95, 0.7, r);
        c = mix(c, uL, band * uWet * (smoothstep(0.86, 1.0, s) * (0.2 + 0.32 * uMove) + smoothstep(0.93, 1.0, s2) * 0.2));
        // The wake behind the spoon, and the ring where it stands in the food.
        float back = mod(atan(uTip.y, uTip.x) - a, 6.28318);
        float tr = length(uTip);
        c = mix(c, uL, uMove * uWet * 0.6 * exp(-back * 1.7) * exp(-pow((r - tr) / 0.1, 2.0)));
        float d = length(p - uTip);
        c = mix(c, uL, 0.55 * uWet * smoothstep(0.05, 0.0, abs(d - 0.21 - 0.015 * sin(uTime * 5.0))));
        c *= mix(0.72, 1.0, smoothstep(0.1, 0.24, d));
        // It simmers: rings that open and burst.
        vec2 g = p * 4.2; vec2 id = floor(g); float q = hash(id);
        float life = fract(uTime * (0.45 + 0.4 * q) + q * 9.0);
        float e = length(fract(g) - 0.5 - 0.22 * vec2(cos(q * 40.0), sin(q * 40.0)));
        float rad = 0.05 + 0.13 * life;
        c = mix(c, uL, step(0.5, q) * step(r, 0.9) * smoothstep(0.045, 0.02, abs(e - rad)) * (1.0 - life) * 0.9);
        gl_FragColor = vec4(c, 1.0);
        ${END}
      }`));
    this.broth.position.set(PAN.x, PAN.stew, PAN.z);
    this.bits = new THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>(this.cube, shader({}, `
      varying vec3 vC;
      void main() {
        vec3 n = normalize(vN);
        float l = smoothstep(-0.5, 1.0, n.y * 0.95 - n.x * 0.3 + n.z * 0.2);
        gl_FragColor = vec4(vC * mix(0.52, 1.12, l), 1.0);
        ${END}
      }`), BITS.length);
    BITS.forEach((_, i) => this.bits.setColorAt(i, new THREE.Color('#fff')));
    this.bits.frustumCulled = false;
    // THE GREEN: laid over the rim, from inside over the top and down the outside.
    const [g0, g1] = [panDeg(STIR_GREEN[0]) * RAD, panDeg(STIR_GREEN[1]) * RAD];
    const o = 0.0045;
    const line = [[PAN.in - 0.002, -0.02], [PAN.in - 0.002, -0.004], [PAN.in + 0.008, o], [PAN.r - 0.01, o], [PAN.r + o, -0.008], [PAN.r + o, -0.045]].map(([x, y]) => new THREE.Vector2(x, y));
    this.green = new THREE.Mesh(new THREE.LatheGeometry(line, 32, Math.PI / 2 - g1, g1 - g0), shader({ uHot: { value: 0 }, uBad: { value: 0 } }, `
      uniform float uHot; uniform float uBad;
      void main() {
        vec3 n = normalize(vN);
        float e = min(vUv.x, 1.0 - vUv.x);
        vec3 c = mix(vec3(0.075, 0.42, 0.035), vec3(0.17, 0.66, 0.07), smoothstep(0.1, 0.8, n.y));
        c = mix(c, vec3(0.36, 0.9, 0.15), max(smoothstep(0.045, 0.03, e), uHot * 0.6));
        c = mix(c, c * 0.55, uBad);
        gl_FragColor = vec4(c, 1.0);
        ${END}
      }`, { side: THREE.DoubleSide }));
    this.green.position.set(PAN.x, PAN.rim, PAN.z);
    this.steam = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.86).translate(0, 0.43, 0), shader({ uTime: time, uK: { value: 1 } }, `
      uniform float uTime; uniform float uK;
      float wisp(float x, float y, float s, float w) {
        float mid = 0.5 + s * 0.2 + 0.1 * sin(y * 5.5 - uTime * 1.5 + s * 2.4) * y + 0.045 * sin(y * 11.0 - uTime * 2.3 + s) * y;
        float wide = w * (0.35 + 0.9 * y);
        float run = 0.7 + 0.3 * sin(y * 7.0 - uTime * 2.6 + s * 3.0);
        return exp(-pow((x - mid) / wide, 2.0)) * run;
      }
      void main() {
        float y = vUv.y;
        float a = (wisp(vUv.x, y, -1.0, 0.055) + wisp(vUv.x, y, 0.95, 0.07)) * smoothstep(0.0, 0.14, y) * smoothstep(1.0, 0.45, y);
        gl_FragColor = vec4(vec3(0.94, 0.945, 0.95), min(0.62, a * 0.42 * uK));
        ${END}
      }`, { transparent: true, depthWrite: false }));
    this.steam.position.set(PAN.x + 0.03, PAN.stew + 0.02, PAN.z - 0.06);
    this.steam.renderOrder = 3;
    // The fire's own shine on the bricks round the mouth.
    const shine = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.8), shader({ uTime: time }, `
      uniform float uTime;
      void main() {
        float d = length(vP.xy * vec2(1.0, 1.25) + vec2(0.0, 0.12));
        float a = exp(-d * d * 7.0) * (0.92 + 0.08 * sin(uTime * 9.0) * sin(uTime * 4.3));
        gl_FragColor = vec4(vec3(1.0, 0.36, 0.12) * a * 0.36, 1.0);
        ${END}
      }`, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    shine.position.set(0, 0.42, 0.5);
    shine.renderOrder = 1;
    this.root.add(shine, panAndStep(), this.broth, this.bits, this.green, this.spoon, this.steam, this.wall);
    this.root.traverse((x) => { x.castShadow = x.receiveShadow = false; x.raycast = () => {}; });
    scene.add(this.root);
  }

  /** Puts the set on the range that stands at `at`: seen from the long side the doll is at (`front` = which way the range looks); `wall` = how far behind it a bare wall stands. */
  place(at: THREE.Vector3, front: THREE.Vector3, doll: THREE.Vector3, wall: number | null): void {
    const near = (doll.x - at.x) * front.x + (doll.z - at.z) * front.z >= -0.2 ? 1 : -1;
    this.yaw = Math.atan2(front.x * near, front.z * near);
    this.put(at);
    this.wall.visible = wall !== null && near === 1;
    this.wall.position.z = -(wall ?? 0);
  }
  /** Where the doll stands on its step (world), and which way it looks. */
  cook(out: THREE.Vector3): THREE.Vector3 {
    return this.root.localToWorld(out.set(COOK.x, COOK.step, COOK.z));
  }
  look(): number {
    return this.yaw + Math.PI + COOK.turn;
  }
  /** How far the doll is there, 0..1. */
  get there(): number {
    return easeGlide(this.k);
  }
  /** How big and how long the arms are now: they grow with the glide. */
  arms(at: 'spoon' | 'cloth'): [stretch: number, girth: number] {
    return [1 + (ARMS[at] - 1) * this.there, 1 + (ARMS.girth - 1) * this.there];
  }
  /** Where the fist goes (world), and the free hand: at the cloth on the ear. */
  fist(out: THREE.Vector3): THREE.Vector3 {
    return this.root.localToWorld(out.set(...fistAt(panDeg(this.shown))));
  }
  ear(out: THREE.Vector3): THREE.Vector3 {
    const p = panPoint(EARS[0], PAN.r + 0.13);
    return this.root.localToWorld(out.set(p.x, PAN.rim, p.z));
  }
  /** Your tray waits on the range's plate, at the far left. */
  tray(out: THREE.Vector3): THREE.Vector3 {
    return this.root.localToWorld(out.set(-0.72, PAN.foot + 0.01, -0.1));
  }
  /** Over the far rim (world): the word of a stir hangs there. */
  rim(out: THREE.Vector3): THREE.Vector3 {
    return this.root.localToWorld(out.set(PAN.x, PAN.rim + 0.05, PAN.z - PAN.r));
  }

  /** The spoon stands with its foot in the food and leans into the hand, wherever the arm has brought it (world). */
  grab(palm: THREE.Vector3): void {
    this.root.worldToLocal(V.copy(palm));
    const p = panPoint(panDeg(this.shown), SPOON_R);
    this.spoon.position.set(p.x, (this.wet ? PAN.stew : PAN.dry) - 0.005, p.z);
    this.spoon.quaternion.setFromUnitVectors(Y, V.sub(this.spoon.position).normalize());
  }

  private dish(food: Cook['food']): void {
    if (food === this.food) return;
    this.food = food;
    const art = dishArt(food);
    this.wet = isWet(art) || SMOOTH.includes(art.food);
    const u = this.broth.material.uniforms;
    const main = new THREE.Color(art.main);
    // Solid food lies in a little fat, in a dark pan.
    (u.uC!.value as THREE.Color).copy(this.wet ? main : new THREE.Color('#4a3a30')).multiplyScalar(this.wet ? 0.92 : 1);
    (u.uL!.value as THREE.Color).copy(main).lerp(new THREE.Color('#fff4e2'), this.wet ? 0.5 : 0.25);
    u.uWet!.value = this.wet ? 1 : 0.35;
    this.broth.position.y = this.wet ? PAN.stew : PAN.dry;
    this.broth.scale.setScalar(this.wet ? PAN.in - 0.006 : PAN.in - 0.014);
    this.bits.geometry = FLAT.includes(art.food) ? this.disc : this.cube;
    this.bits.visible = !SMOOTH.includes(art.food);
    // In a stew two kinds swim about; solid food is the dish itself with a bit of the other here and there.
    BITS.forEach((b, i) => this.bits.setColorAt(i, new THREE.Color(this.wet ? (b.k === 1 ? art.third : art.second) : i % 5 === 3 ? art.second : art.main)));
    this.bits.instanceColor!.needsUpdate = true;
  }

  /** One frame: what the pan looks like now. */
  update(dt: number, p: PanPicture): void {
    const still = reducedMotion();
    this.glideTo(p.open, dt, still);
    if (!this.on) {
      this.shown = this.off = this.speed = 0;
      this.held = false;
      return;
    }
    if (p.food) this.dish(p.food);
    const was = this.shown;
    if (p.dial !== null) {
      if (!this.held) this.off = this.shown > 180 ? this.shown - 360 : this.shown;
      this.off *= Math.exp(-dt * 12);
      this.shown = p.dial + this.off;
      this.rest = 0;
    } else {
      this.rest += dt;
      if (this.rest > 0.75) this.shown = still ? 0 : spoonHome(this.shown, dt);
    }
    this.held = p.dial !== null;
    // The food follows the spoon and turns on a while.
    const step = (((this.shown - was) % 360) + 540) % 360 - 180;
    const w = dt > 0 ? Math.max(0, Math.min(7, (step * RAD) / dt)) : 0;
    this.speed += (w - this.speed) * Math.min(1, dt * (w > this.speed ? 9 : 1.6));
    this.spin += this.speed * 0.6 * dt;
    const u = this.broth.material.uniforms;
    u.uTime!.value = still ? 1 : this.t; // the steam reads the same clock
    u.uSpin!.value = still ? 0 : this.spin;
    u.uMove!.value = still ? 0 : Math.min(1, this.speed / 3);
    const a = panDeg(this.shown) * RAD;
    const size = this.broth.scale.x;
    (u.uTip!.value as THREE.Vector2).set(Math.cos(a), Math.sin(a)).multiplyScalar(SPOON_R / size);
    const top = this.broth.position.y;
    BITS.forEach((b, i) => {
      if (!still) this.turned[i]! += this.speed * 0.6 * b.lag * dt;
      const at = this.turned[i]!;
      // The spoon pushes them aside.
      const gap = Math.abs(((at - a) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
      const push = Math.max(0, 1 - gap / 0.55);
      const r = (b.r > 0.5 ? b.r + 0.06 * push : b.r - 0.12 * push) * size;
      const bob = still ? 0 : Math.sin(this.t * 2.2 + b.w) * 0.005 * (1 + Math.min(1, this.speed / 3));
      const s = (this.wet ? 0.078 : 0.105) * b.s;
      M.compose(V.set(PAN.x + Math.cos(at) * r, top + (this.wet ? s * 0.08 : s * 0.34) + bob, PAN.z + Math.sin(at) * r), Q.setFromEuler(E.set(bob * 20, -at * 1.4 + b.w, bob * 14)), S.setScalar(s));
      this.bits.setMatrixAt(i, M);
    });
    this.bits.instanceMatrix.needsUpdate = true;
    const good = p.phase === 'window' || p.result === 'good';
    this.hot += ((good ? 1 : 0) - this.hot) * Math.min(1, dt * 26);
    this.bad += ((p.phase === 'over' || p.result === 'long' ? 1 : 0) - this.bad) * Math.min(1, dt * 20);
    this.green.material.uniforms.uHot!.value = this.hot * (p.result === 'good' && !still ? 0.75 + 0.25 * Math.sin(this.t * 14) : 1);
    this.green.material.uniforms.uBad!.value = this.bad;
    this.steam.material.uniforms.uK!.value = 0.8 + 0.5 * Math.min(1, this.speed / 3) + (p.result === 'good' ? 0.6 : 0);
    this.steam.rotation.y = 0.26; // toward the eye
  }
}
