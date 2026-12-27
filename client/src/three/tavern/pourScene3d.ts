// POURING OVER YOUR OWN SHOULDER (owner 27 Dec: 'Ja, B', sheet Bladen/tapscherm.png): the room's own view glides down behind your doll. On the bar stands one
// big cask with its tap, a big glass mug under it: the stream, the drink with rising bubbles, a head of foam that swells over the rim, and the green
// band in the glass (= let go now). Behind it is your own tavern as it is, with the guests in it. Look only: every number comes from pour3d.ts.
// Built in code, not in Blender: staves, hoops and boards come from models/craft.ts, so the cask is the same family as the cellar's casks; the mug
// and what is in it move every frame. The mug's shaders draw their own light (a glass must read the same by day and by candle); the wood takes the room's.
import * as THREE from 'three';
import { reducedMotion } from '../kit.ts';
import { Craft } from '../models/craft.ts';
import { BOARD_Z, CASK, drinkY, easeGlide, foamT, glide, GRIP, INNER_H, MUG, NOZZLE_Y, overOf, STEP, type Sway, swayStep, viewOf } from './pourShot.ts';

export interface PourPicture {
  /** The close look is wanted. */
  open: boolean;
  /** How full 0..1 (of the glass), and the green in the same measure. */
  level: number;
  band: { bottom: number; height: number };
  color: string;
  /** The tap is open now. */
  running: boolean;
  phase: 'idle' | 'filling' | 'window' | 'over';
  result: 'under' | 'perfect' | 'over' | null;
  /** Counts the mugs: a new number = a fresh glass comes under the tap. */
  mug: number;
}

const V = new THREE.Vector3();
const [EYE, LOOK, UP, FWD] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0), new THREE.Vector3()];
const [Q0, Q1] = [new THREE.Quaternion(), new THREE.Quaternion()];
const M = new THREE.Matrix4();
const START_FOV = 5;
const [CANDLE, SKY] = [new THREE.Color('#fff3e6'), new THREE.Color('#dcdce2')];

/** The colours below are the ones you see: no tone mapping, no lamp. */
const END = '#include <colorspace_fragment>';
const VERT = `varying vec3 vN; varying vec3 vP; varying vec2 vUv;
uniform float uTilt; uniform float uH;
void main() {
  vUv = uv; vP = position;
  vec3 p = position;
  p.y += uTilt * p.x * step(0.5, uv.y) / max(uH, 0.02);
  #ifdef USE_INSTANCING
    vec4 w = instanceMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
  #else
    vec4 w = vec4(p, 1.0); vN = normalize(normalMatrix * normal);
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * w;
}`;
const shader = (uniforms: Record<string, THREE.IUniform>, frag: string, o: THREE.ShaderMaterialParameters = {}): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({ uniforms: { uTilt: { value: 0 }, uH: { value: 1 }, ...uniforms }, vertexShader: VERT, fragmentShader: `varying vec3 vN; varying vec3 vP; varying vec2 vUv;\n${frag}`, ...o });

function tapAndCask(): THREE.Group {
  const g = new THREE.Group();
  const c = new Craft(0.05);
  const [n, R, L] = [30, CASK.r, CASK.long];
  // The cask lies with its head to you.
  c.at([CASK.x, CASK.y, CASK.front - L], [Math.PI / 2, Math.PI / 2, 0], 1, () => {
    const belly = [[R * 0.88, 0.01], [R * 0.96, L * 0.27], [R, L * 0.5], [R * 0.96, L * 0.73], [R * 0.88, L - 0.035]] as const;
    c.turn([[0, 0.01], ...belly, [0, L - 0.035]], n, 'oak', 0, 0, 0, { staves: true, boards: 6, tones: ['castleOak', 'oak', 'oak', 'oak', 'oak', 'oak'] });
    // Its rim is one broad iron ring.
    c.turn([[R * 0.9, L - 0.09], [R * 0.95, L - 0.075], [R * 0.95, L - 0.008], [R * 0.935, L + 0.006], [R * 0.815, L + 0.006], [R * 0.8, L - 0.035]], n, 'ironDark', 0, 0, 0, { trim: true });
    for (const [y0, y1, r] of [[L * 0.6, L * 0.69, 0.985]] as const) {
      c.band(R * r, y0, y1, 0.022, n, 'cast', 0, 0, 0, R * (r - 0.012));
      for (let k = 0; k < n; k += 5) {
        const a = ((k + 1) / n) * Math.PI * 2;
        const rr = (R * r + 0.018) * Math.cos(Math.PI / n);
        c.stud([Math.cos(a) * rr, (y0 + y1) / 2, Math.sin(a) * rr], [Math.cos(a), 0, Math.sin(a)], 0.022, 'castLit');
      }
    }
  });
  // The seams between the head boards.
  for (const x of [-0.26, -0.13, 0, 0.13, 0.26]) c.board(0.009, 2 * Math.sqrt((R * 0.77) ** 2 - x * x), 0.008, 'walnut', CASK.x + x, CASK.y - Math.sqrt((R * 0.77) ** 2 - x * x), CASK.front - 0.034, { edge: 0, trim: true });
  // The cradle: two sawn chocks on two sledges.
  const at = (dx: number): readonly [number, number] => [CASK.x + dx, CASK.y - Math.sqrt((R * 0.95) ** 2 - dx * dx)];
  for (const z of [CASK.front - 0.1, CASK.front - 0.8]) {
    c.sawn([[CASK.x - 0.47, 0.07], [CASK.x + 0.47, 0.07], [CASK.x + 0.47, 0.42], at(0.4), at(0.28), at(0.12), at(-0.12), at(-0.28), at(-0.4), [CASK.x - 0.47, 0.42]], 0.13, 'chestnut', 0, 0, z, { edge: 0.02, grain: 'x' });
  }
  for (const s of [-1, 1]) c.board(0.15, 0.08, 0.86, 'castleOak', CASK.x + s * 0.4, 0, CASK.front - 0.45, { edge: 0.018 });
  // The board the mug stands on, over the edge of the bar toward you, on two brackets.
  for (const [i, z] of [0.34, 0.5, 0.66].entries()) c.board(2.4, 0.05, 0.158, (['chestnut', 'castleOak', 'chestnut'] as const)[i]!, 0, -0.045, z + 0.06, { grain: 'x', streaks: 3, edge: 0.012 });
  c.board(2.4, 0.09, 0.03, 'castleOak', 0, -0.09, BOARD_Z + 0.012, { grain: 'x', edge: 0.01 });
  // The tap: a plate on the head, a stout body, the bent spout down over the mug.
  const [x, y, z] = [MUG.x, 0.655, CASK.front - 0.035];
  c.turn([[0, 0], [0.105, 0], [0.105, 0.03], [0.085, 0.05], [0, 0.05]], 8, 'cast', x, y, z, { rot: [Math.PI / 2, 0, 0] });
  c.turn([[0.05, 0], [0.046, 0.16]], 12, 'castLit', x, y, z + 0.04, { rot: [Math.PI / 2, 0, 0] });
  c.turn([[0.062, 0], [0.066, 0.012], [0.066, 0.045], [0.062, 0.057]], 12, 'castTop', x, y, z + 0.1, { rot: [Math.PI / 2, 0, 0], trim: true });
  c.turn([[0, -0.075], [0.056, -0.075], [0.07, -0.05], [0.07, 0.05], [0.056, 0.075], [0, 0.075]], 12, 'castLit', x, y, MUG.z);
  c.turn([[0.043, NOZZLE_Y], [0.05, NOZZLE_Y + 0.075]], 12, 'castTop', x, 0, MUG.z);
  c.turn([[0.05, NOZZLE_Y - 0.004], [0.054, NOZZLE_Y + 0.02], [0.046, NOZZLE_Y + 0.024]], 12, 'castLit', x, 0, MUG.z, { trim: true });
  c.finish(g);
  return g;
}
/** The lever on the tap: an iron neck and a fat wooden grip that points to the doll's side. It swings round its foot. */
function lever(): THREE.Group {
  const g = new THREE.Group();
  const c = new Craft(0, 0);
  c.turn([[0.034, 0], [0.026, 0.07], [0.034, 0.085], [0, 0.085]], 10, 'castTop');
  c.at([0.035, 0.105, 0], [0, 0, Math.PI / 2 - 0.12], 1, () => c.turn([[0, 0], [0.036, 0.006], [0.046, 0.04], [0.05, 0.14], [0.058, 0.2], [0.05, 0.24], [0, 0.255]], 14, 'amber'));
  c.finish(g);
  g.position.set(MUG.x, 0.655 + 0.07, MUG.z);
  return g;
}

/** Puffs of foam: where each sits (share of the glass's radius), how big and how it goes over the rim. */
const PUFFS = Array.from({ length: 34 }, (_, i) => {
  const ring = i < 16 ? 0 : i < 27 ? 1 : 2;
  const [n, r] = [[16, 0.84], [11, 0.5], [7, 0.16]][ring] as [number, number];
  const a = ((i - [0, 16, 27][ring]!) / n) * Math.PI * 2 + ring * 0.4;
  const h = Math.sin(i * 127.1) * 43758.5453;
  return { x: Math.cos(a) * r, z: Math.sin(a) * r, s: 0.041 + 0.017 * (h - Math.floor(h)), up: [0, 0.55, 0.8][ring]!, rim: ring === 0, a, w: i * 1.7 };
});
/** Runs of foam down the outside when it is too full: round the glass, how far and how fast. */
const RUNS = [[1.25, 0.62, 1], [0.55, 0.36, 0.8], [2.05, 0.44, 0.7], [2.9, 0.3, 0.6], [-0.2, 0.34, 0.75]] as const;
const DROPS = 8;

export class PourScene3d {
  readonly camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  readonly root = new THREE.Group();
  private readonly mug = new THREE.Group();
  private readonly handle = lever();
  private readonly drink: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>;
  private readonly collar: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>;
  private readonly puffs: THREE.InstancedMesh<THREE.IcosahedronGeometry, THREE.ShaderMaterial>;
  private readonly runs: THREE.InstancedMesh<THREE.IcosahedronGeometry, THREE.ShaderMaterial>;
  private readonly drops: THREE.InstancedMesh<THREE.IcosahedronGeometry, THREE.ShaderMaterial>;
  private readonly stream: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>;
  private readonly green: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>;
  private readonly sway: Sway = { a: 0, v: 0 };
  /** 0..1 the glide. */
  private k = 0;
  private yaw = 0;
  private t = 0;
  /** The stream's upper and lower end (heights in the set), and how long the tap is open or shut. */
  private flow = { top: NOZZLE_Y, foot: NOZZLE_Y, on: false, s: 0 };
  private spill = 0;
  private fresh = 1;
  private shownMug = -1;
  private pull = 0;
  private hot = 0;

  constructor(scene: THREE.Scene) {
    this.root.name = 'pourSet';
    this.root.visible = false;
    const { r, h, foot } = MUG;
    const col = { value: new THREE.Color('#e0932b') };
    const time = { value: 0 };
    this.drink = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.018, r - 0.022, 1, 36, 1).translate(0, 0.5, 0), shader({ uC: col, uTime: time }, `
      uniform vec3 uC; uniform float uTime; uniform float uH;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        float k = abs(normalize(vN).z);
        float y = vP.y * uH;
        vec3 c = uC * mix(0.5, 1.06, smoothstep(0.0, 0.75, k)) * mix(0.8, 1.12, smoothstep(0.0, 0.34, y));
        c += uC * 0.35 * smoothstep(0.05, 0.0, abs(vUv.x - 0.93)) * step(vUv.y, 0.999);
        // Bubbles: each column has its own, they rise and sway.
        vec2 g = vec2(vUv.x * 44.0, (y - uTime * 0.085) * 26.0);
        vec2 id = floor(g); float q = hash(id);
        vec2 at = vec2(0.5 + 0.28 * sin(uTime * 2.0 + q * 30.0), 0.5);
        float d = length((fract(g) - at) * vec2(1.0, 0.92));
        float s = 0.1 + 0.2 * hash(id + 7.0);
        c = mix(c, min(vec3(1.0), uC * 1.25 + 0.3), step(0.72, q) * smoothstep(s, s - 0.09, d) * smoothstep(0.2, 0.6, k));
        gl_FragColor = vec4(c, 1.0);
        ${END}
      }`));
    const foamFrag = `uniform float uK;
      void main() {
        vec3 n = normalize(vN);
        float l = smoothstep(-0.75, 0.75, n.y * 0.8 + n.x * -0.25 + n.z * 0.35);
        gl_FragColor = vec4(mix(vec3(0.47, 0.42, 0.37), vec3(0.94, 0.92, 0.885), l) * uK, 1.0);
        ${END}
      }`;
    const foam = shader({ uK: { value: 1 } }, foamFrag);
    this.collar = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.017, r - 0.0175, 1, 36, 1).translate(0, 0.5, 0), shader({ uK: { value: 1 } }, foamFrag));
    const ball = new THREE.IcosahedronGeometry(1, 3);
    this.puffs = new THREE.InstancedMesh(ball, foam, PUFFS.length);
    this.runs = new THREE.InstancedMesh(ball, foam, RUNS.length * 2);
    this.drops = new THREE.InstancedMesh(ball, shader({ uC: col }, `uniform vec3 uC;
      void main() {
        gl_FragColor = vec4(mix(uC, vec3(0.97, 0.93, 0.85), 0.62), 1.0);
        ${END}
      }`), DROPS);
    this.stream = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.024, 1, 14, 6, true).translate(0, 0.5, 0), shader({ uC: col, uTime: time }, `
      uniform vec3 uC; uniform float uTime; uniform float uH;
      void main() {
        float k = abs(normalize(vN).z);
        float y = vP.y * uH;
        float s = 0.5 + 0.5 * sin(y * 95.0 + uTime * 46.0 + sin(vUv.x * 25.0) * 1.6);
        gl_FragColor = vec4(uC * mix(0.72, 1.16, k) + 0.2 * s * k, 1.0);
        ${END}
      }`));
    // The glass: a clear body whose edges and foot catch the light; its far side is a pale film, so the empty glass stands off the dark wood.
    const glassMat = (body: number, edge: number, side: THREE.Side): THREE.ShaderMaterial => shader({ uB: { value: body }, uE: { value: edge } }, `
      uniform float uB; uniform float uE;
      void main() {
        float k = abs(normalize(vN).z);
        float a = uB + uE * pow(1.0 - k, 2.0);
        gl_FragColor = vec4(vec3(0.87, 0.91, 0.945), a);
        ${END}
      }`, { transparent: true, depthWrite: false, side });
    const wall = new THREE.CylinderGeometry(r, r, h - 0.02, 40, 1, true).translate(0, h / 2, 0);
    const back = new THREE.Mesh(wall, glassMat(0.24, 0.3, THREE.BackSide));
    const front = new THREE.Mesh(wall, glassMat(0.05, 0.75, THREE.FrontSide));
    const base = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [r - 0.008, 0], [r + 0.004, 0.008], [r + 0.004, foot - 0.008], [r - 0.006, foot], [0, foot]].map(([a, b]) => new THREE.Vector2(a, b)), 40), glassMat(0.42, 0.5, THREE.FrontSide));
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r - 0.006, 0.0095, 8, 44).rotateX(Math.PI / 2).translate(0, h - 0.008, 0), glassMat(0.55, 0.4, THREE.FrontSide));
    // Two soft shines down the wall (its uv.x runs round the glass).
    const shine = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.0015, r + 0.0015, h - 0.09, 40, 1, true).translate(0, h / 2 + 0.012, 0), shader({}, `
      void main() {
        float a = smoothstep(0.02, 0.012, abs(vUv.x - 0.955)) * 0.6 + smoothstep(0.008, 0.003, abs(vUv.x - 0.99)) * 0.34;
        a *= smoothstep(0.0, 0.05, vUv.y) * smoothstep(1.0, 0.95, vUv.y);
        if (a < 0.01) discard;
        gl_FragColor = vec4(1.0, 1.0, 1.0, a);
        ${END}
      }`, { transparent: true, depthWrite: false }));
    const hy = [0.075, 0.325];
    const bow = new THREE.CatmullRomCurve3([[r - 0.012, hy[0]!], [r + 0.07, hy[0]! - 0.004], [r + 0.118, hy[0]! + 0.045], [r + 0.122, (hy[0]! + hy[1]!) / 2], [r + 0.118, hy[1]! - 0.045], [r + 0.07, hy[1]! + 0.004], [r - 0.012, hy[1]!]].map(([a, b]) => new THREE.Vector3(a, b, 0)), false, 'catmullrom', 0.35);
    const ear = new THREE.Mesh(new THREE.TubeGeometry(bow, 34, 0.024, 10), glassMat(0.4, 0.55, THREE.FrontSide));
    ear.rotation.y = -Math.PI / 2 + GRIP.turn;
    // THE GREEN: painted round the glass, bright edges; it lights up while the level stands in it.
    this.green = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.004, r + 0.004, 1, 40, 1, true), shader({ uHot: { value: 0 }, uH: { value: 1 } }, `
      uniform float uHot; uniform float uH;
      void main() {
        float e = min(vUv.y, 1.0 - vUv.y) * uH;
        float edge = smoothstep(0.0085, 0.006, e);
        float k = abs(normalize(vN).z);
        vec3 c = mix(vec3(0.10, 0.52, 0.045), vec3(0.24, 0.80, 0.11), max(edge, uHot * 0.6));
        gl_FragColor = vec4(c, mix(0.55 + 0.1 * uHot, 1.0, edge) * mix(0.8, 1.0, k));
        ${END}
      }`, { transparent: true, depthWrite: false }));
    [back, this.drink, this.collar, this.puffs, this.runs, this.drops, this.stream].forEach((m, i) => (m.renderOrder = i));
    base.renderOrder = 8; front.renderOrder = 9; ear.renderOrder = 10; rim.renderOrder = 10; this.green.renderOrder = 11; shine.renderOrder = 12;
    this.mug.add(back, this.drink, this.collar, this.puffs, this.runs, base, front, ear, rim, this.green, shine);
    this.root.add(tapAndCask(), this.handle, this.mug, this.drops, this.stream);
    for (const m of [this.puffs, this.runs, this.drops]) m.frustumCulled = false;
    this.root.traverse((o) => { o.castShadow = o.receiveShadow = false; });
    scene.add(this.root);
  }

  /** The close look is (partly) on screen: draw with `camera`. */
  get on(): boolean {
    return this.k > 0;
  }
  /** It has the whole screen. */
  get full(): boolean {
    return this.k >= 1;
  }
  /** The point the hand holds the mug by, and where the other hand rests on the bar (world). */
  grip(out: THREE.Vector3): THREE.Vector3 {
    const a = Math.PI / 2 - GRIP.turn;
    return this.root.localToWorld(out.set(MUG.x + Math.cos(a) * GRIP.out, GRIP.y + this.mug.position.y, MUG.z + Math.sin(a) * GRIP.out));
  }
  rest(out: THREE.Vector3): THREE.Vector3 {
    return this.root.localToWorld(out.set(-0.36, 0.04, BOARD_Z - 0.03));
  }
  /** Your tray with the mugs that are poured already: it stands on the board at your left hand, not in the air (world; how far there 0..1). */
  tray(out: THREE.Vector3): number {
    this.root.localToWorld(out.set(-0.78, 0.012, BOARD_Z - 0.29));
    return easeGlide(this.k);
  }
  /** The rim of the mug (world): the words and flecks hang there. */
  rim(out: THREE.Vector3): THREE.Vector3 {
    return this.root.localToWorld(out.set(MUG.x, MUG.h, MUG.z));
  }
  /** From the bar to the eye, on the ground (which walls are cut away). */
  ground(): { x: number; z: number } {
    return { x: Math.sin(this.yaw), z: Math.cos(this.yaw) };
  }

  /** Where the doll stands while the view is close: a step back and aside (world), eased with the glide. */
  step(out: THREE.Vector3): THREE.Vector3 {
    return out.set(STEP.x, 0, STEP.z).applyAxisAngle(UP, this.yaw).multiplyScalar(easeGlide(this.k));
  }

  /** Draws with the room's candles whiter and softer (owner: no yellow cast): so near, their amber painted wood and skin one orange. Only colours and powers
   *  of the lights that are there change, for this one draw; their number never does (that would build every material again). */
  draw(scene: THREE.Scene, render: () => void): void {
    const e = easeGlide(this.k);
    const was: [THREE.Light, number, THREE.Color][] = [];
    const signs: THREE.Object3D[] = [];
    scene.traverse((o) => {
      // The words on the doors hang for the room's view: so near they would be half a word behind the cask.
      if (o.name === 'wordSign' && o.visible) signs.push(o);
      if (!(o instanceof THREE.Light) || o.intensity === 0) return;
      was.push([o, o.intensity, o.color.clone()]);
      if (o instanceof THREE.PointLight) {
        o.color.lerp(CANDLE, 0.8 * e);
        o.intensity *= 1 - 0.5 * e;
      } else if (o instanceof THREE.HemisphereLight) {
        o.color.lerp(SKY, 0.75 * e);
        o.intensity *= 1 + 0.25 * e;
      }
    });
    for (const o of signs) o.visible = false;
    render();
    for (const o of signs) o.visible = true;
    for (const [l, i, c] of was) {
      l.intensity = i;
      l.color.copy(c);
    }
  }

  /** Puts the set on the bar at `at`, with its front to the doll. */
  place(at: THREE.Vector3, doll: THREE.Vector3): void {
    const [dx, dz] = [doll.x - at.x, doll.z - at.z];
    this.yaw = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? Math.PI / 2 : -Math.PI / 2) : dz > 0 ? 0 : Math.PI;
    this.root.position.copy(at);
    this.root.rotation.y = this.yaw;
    this.root.updateMatrixWorld(true);
  }

  /** One frame: what the pour looks like now. */
  update(dt: number, p: PourPicture): void {
    const still = reducedMotion();
    this.k = glide(this.k, p.open, dt, still);
    this.root.visible = this.k > 0;
    this.root.scale.setScalar(Math.min(1, 0.6 + this.k * 1.6));
    if (!this.on) {
      this.shownMug = -1;
      return;
    }
    this.t += dt;
    if (p.mug !== this.shownMug) {
      // The full one is on your tray, an empty glass comes under the tap.
      this.fresh = this.shownMug === -1 || still ? 1 : 0;
      this.shownMug = p.mug;
      this.spill = 0;
      this.sway.a = this.sway.v = 0;
    }
    this.fresh = Math.min(1, this.fresh + dt / 0.18);
    this.mug.position.set(MUG.x, 0.05 * (1 - this.fresh) ** 2, MUG.z);
    this.mug.scale.setScalar(0.86 + 0.14 * easeGlide(this.fresh) + (p.result === 'perfect' && !still ? 0.02 * Math.abs(Math.sin(this.t * 12)) : 0));

    const uC = (this.drink.material.uniforms.uC as THREE.IUniform<THREE.Color>).value;
    uC.set(p.color).offsetHSL(-0.012, 0, -0.09);
    this.drink.material.uniforms.uTime!.value = still ? 1 : this.t;
    const top = p.band.bottom + p.band.height;
    const over = overOf(p.level, top);
    const y = drinkY(p.level);
    const foam = foamT(p.level, over);

    // The stream: it falls from the nozzle, and when the tap shuts its tail falls after it.
    const f = this.flow;
    const to = Math.min(NOZZLE_Y, y + foam * 0.7);
    if (p.running !== f.on) {
      if (p.running) f.top = f.foot = NOZZLE_Y;
      else if (!still) this.sway.v += 1.5;
      f.on = p.running;
      f.s = 0;
    }
    f.s += dt;
    if (f.on) f.foot = still ? to : Math.max(to, f.foot - dt * 7);
    else f.top = still ? to : Math.max(to, f.top - dt * 6.5);
    f.foot = Math.max(to, Math.min(f.foot, f.top));
    const len = f.top - f.foot;
    this.stream.visible = len > 0.004;
    this.stream.position.set(MUG.x, f.foot, MUG.z);
    const wob = still ? 1 : 1 + 0.07 * Math.sin(this.t * 41) + 0.05 * Math.sin(this.t * 67);
    this.stream.scale.set(wob, Math.max(0.001, len), wob);
    this.stream.material.uniforms.uH!.value = Math.max(0.001, len);
    const hits = f.on && f.foot <= to + 0.001;
    if (hits && !still) this.sway.v += Math.sin(this.t * 23) * 0.9 * dt * 10;
    swayStep(this.sway, still ? 0 : dt);
    const tilt = Math.max(-0.16, Math.min(0.16, this.sway.a)) * Math.min(1, p.level * 6) * (1 - 0.7 * p.level);

    // Drink and foam.
    const dh = Math.max(0.001, y - MUG.foot);
    this.drink.visible = p.level > 0.004;
    this.drink.position.y = MUG.foot;
    this.drink.scale.y = dh;
    this.drink.material.uniforms.uH!.value = dh;
    this.drink.material.uniforms.uTilt!.value = tilt;
    const inside = Math.max(0.001, Math.min(foam * 0.72, MUG.h - 0.01 - y));
    this.collar.visible = this.drink.visible;
    this.collar.position.y = y;
    this.collar.scale.y = inside;
    this.collar.rotation.z = tilt * 0.9;
    const mound = y + foam;
    PUFFS.forEach((q, i) => {
      // Over the rim the outer puffs lean out and hang.
      const out = q.rim ? Math.max(0, mound - MUG.h + 0.03) * 3.2 : 0;
      const r = (MUG.r - 0.018) * Math.min(1.1, 1 + out) - q.s * 0.75 * Math.max(0, 1 - out * 4);
      const breathe = still ? 1 : 1 + 0.07 * Math.sin(this.t * 3 + q.w) + (hits ? 0.1 * Math.sin(this.t * 19 + q.w * 3) : 0);
      const s = q.s * Math.min(1, foam * 22) * (1 + over * 0.45) * breathe;
      const py = mound - s * 0.62 + q.up * (0.018 + 0.05 * over + 0.03 * p.level) - out * 0.03 + tilt * q.x * MUG.r;
      this.puffs.setMatrixAt(i, M.makeScale(s, s * 0.88, s).setPosition(q.x * r, py, q.z * r));
    });
    this.puffs.visible = foam > 0;
    this.puffs.instanceMatrix.needsUpdate = true;

    // Too full: runs of foam down the outside; they stay on the glass until it goes.
    this.spill = Math.max(this.spill, over > 0.12 ? this.spill + dt * (0.5 + 1.9 * over) : 0);
    this.runs.visible = this.spill > 0;
    RUNS.forEach(([a, far, speed], i) => {
      const k = Math.max(0, 1 - Math.exp(-this.spill * speed * 1.5)) * far * MUG.h;
      const r = MUG.r + 0.006;
      const w = 0.026 * Math.min(1, this.spill * 5);
      this.runs.setMatrixAt(i * 2, M.makeScale(w * 0.8, k / 2 + w, w * 0.55).setPosition(Math.cos(a) * r, MUG.h - k / 2, Math.sin(a) * r));
      this.runs.setMatrixAt(i * 2 + 1, M.makeScale(w * 1.12, w * 1.35, w * 0.85).setPosition(Math.cos(a) * r, MUG.h - k - w * 0.4, Math.sin(a) * r));
    });
    this.runs.instanceMatrix.needsUpdate = true;

    // Splashes where the stream lands; two last drops after the tap shuts.
    let any = false;
    for (let i = 0; i < DROPS; i++) {
      let s = 0;
      V.set(MUG.x, 0, MUG.z);
      if (hits && !still) {
        const c = (this.t * 2.6 + i * 0.37) % 1;
        const a = i * 2.4 + Math.floor(this.t * 2.6 + i * 0.37) * 1.3;
        s = 0.0085 * (1 - c * 0.6);
        V.x += Math.cos(a) * (0.025 + c * 0.085);
        V.z += Math.sin(a) * (0.025 + c * 0.085);
        V.y = mound + 0.01 + (0.34 * c - 0.42 * c * c) * 0.5;
      } else if (!f.on && !still && i < 2 && p.level > 0.02) {
        const c = f.s - 0.28 - i * 0.34;
        if (c > 0 && c < 0.2) {
          V.y = NOZZLE_Y - 4.5 * c * c;
          if (V.y > mound) s = 0.013;
        }
      }
      any ||= s > 0;
      this.drops.setMatrixAt(i, M.makeScale(s, s * 1.2, s).setPosition(V));
    }
    this.drops.visible = any;
    this.drops.instanceMatrix.needsUpdate = true;

    // The green, the lever.
    const g = this.green;
    const gh = INNER_H * p.band.height;
    g.position.y = drinkY(p.band.bottom) + gh / 2;
    g.scale.y = gh;
    g.material.uniforms.uH!.value = gh;
    const want = p.phase === 'window' || p.result === 'perfect' ? 1 : 0;
    this.hot += (want - this.hot) * Math.min(1, dt * 26);
    g.material.uniforms.uHot!.value = this.hot;
    this.pull += ((p.running ? 1 : 0) - this.pull) * (still ? 1 : Math.min(1, dt * 24));
    this.handle.rotation.set(0.95 * this.pull, 0, 0);
  }

  /** After the room's camera moved: the lens between its view and the close one. */
  aim(from: THREE.OrthographicCamera, w: number, h: number): void {
    const cam = this.camera;
    const e = easeGlide(this.k);
    const v = viewOf(w, h);
    this.root.localToWorld(EYE.set(...v.eye));
    this.root.localToWorld(LOOK.set(...v.look));
    const dist1 = EYE.distanceTo(LOOK);
    Q1.setFromRotationMatrix(M.lookAt(EYE, LOOK, UP));
    // The room's view has no perspective: a very long lens from far away looks the same, and from there it flies in.
    from.updateMatrixWorld();
    Q0.setFromRotationMatrix(from.matrixWorld);
    FWD.set(0, 0, -1).applyQuaternion(Q0);
    const [from0, axis] = [V.setFromMatrixPosition(from.matrixWorld), FWD];
    const start = from0.addScaledVector(axis, LOOK.clone().sub(from0).dot(axis)).addScaledVector(UP.clone().applyQuaternion(Q0), (from.top + from.bottom) / 2 / from.zoom);
    const rad = Math.PI / 180;
    const h0 = (from.top - from.bottom) / from.zoom;
    const h1 = 2 * dist1 * Math.tan((v.fov / 2) * rad);
    cam.fov = START_FOV + (v.fov - START_FOV) * e;
    cam.aspect = w / h;
    const dist = (h0 * (h1 / h0) ** e) / (2 * Math.tan((cam.fov / 2) * rad));
    cam.quaternion.slerpQuaternions(Q0, Q1, e);
    cam.position.copy(start.lerp(LOOK, e)).addScaledVector(FWD.set(0, 0, -1).applyQuaternion(cam.quaternion), -dist);
    // What stands behind the doll (a wall, the shelves) never comes between.
    cam.near = Math.max(0.62, dist - 45 * (1 - e) - 1.65);
    cam.far = dist + 60;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
}
