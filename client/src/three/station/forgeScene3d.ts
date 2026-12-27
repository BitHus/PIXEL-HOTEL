// THE FORGE OVER YOUR OWN SHOULDER (owner 27 Dec: 'zoveel mogelijk het poppetje erin', sheet Bladen/poppetje-aan-het-werk.png, panel 6): the view glides
// down behind your doll at the smith's own forge on the square. It holds the bar with the tongs and beats it: the lump comes glowing out of the fire,
// gets longer and flatter with every blow and cools to the metal's own colour. Look only: what is made is forge3d.ts's, the numbers are forgeShot.ts's.
// The hearth and the anvil are made in Blender (round stones, a forged waist); tongs, hammer and stump are turned shapes from models/craft.ts. The set stands OVER
// the town's light copies; the smith behind it is the real one.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { reducedMotion } from '../kit.ts';
import { Craft } from '../models/craft.ts';
import { ANVIL, FIRE } from '../square/stallMarks.ts';
import { CloseLook3d, END, shader } from '../tavern/closeLook3d.ts';
import { easeGlide } from '../tavern/closeShot.ts';
import { ARMS, BAR, barSize, forgeView, HAMMER, headAt, inTheWay, SMITH, swingAt, TONGS, TOP, type Beat, type Swing } from './forgeShot.ts';

export interface ForgePicture {
  /** The close look is wanted. */
  open: boolean;
  /** The colour of the bar on the anvil, null = none yet. */
  metal: string | null;
  beat: Beat | null;
}

const V = new THREE.Vector3();
const [X, Y, Z] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const V2 = new THREE.Vector3();
const V3 = new THREE.Vector3();
export const ASIDE = new THREE.Vector3(-1.5, 0, -0.3);
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const RAD = Math.PI / 180;
/** From the bar's end to the hand. */
const TONGS_WAY = new THREE.Vector3(-0.8, 0.3, 0.36).normalize();
/** Where the bar comes from: the mouth of the fire. */
const FROM_FIRE = new THREE.Vector3(-0.06, 0.16, FIRE.z - ANVIL.z + 0.24);
/** How hot the bar is after 0, 1 and 2 blows, and how long it takes to cool down after the last (s). */
const HEAT = [1, 0.62, 0.34] as const;
const COOL_S = 1.6;
const SPARKS = 16;
const SPARK_S = 0.42;

/** Smooth forged iron: so near, the worn flecks of the shared finish (made for the view from far away) read as marble. */
const IRON = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.08 });
IRON.name = 'forgeIron';
const STONE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 });
STONE.name = 'forgeStone';
const smooth = (g: THREE.Group): THREE.Group => {
  g.traverse((o) => { if (o instanceof THREE.Mesh) o.material = IRON; });
  return g;
};
/** What stands still in wood: the stump with its iron band, and the step. */
function stumpAndStep(): THREE.Group {
  const g = new THREE.Group();
  const c = new Craft(0);
  // The stump: a sawn log with an iron band, paler where it is cut.
  c.turn([[0, 0], [0.4, 0], [0.385, 0.05], [0.365, 0.3], [0.37, 0.4], [0.355, 0.42], [0, 0.42]], 14, 'chestnut', 0, 0, 0, { staves: true, tones: ['chestnut', 'chestnut', 'chestnut', 'chestnut', 'honey', 'honey', 'honey'] });
  // The step.
  for (const s of [-1, 1]) c.board(0.06, SMITH.step - 0.06, 0.4, 'chestnut', SMITH.x + s * 0.24, 0, SMITH.z, { edge: 0.012 });
  for (const [i, s] of [-1, 1].entries()) c.board(0.64, 0.06, 0.22, i ? 'castleOak' : 'chestnut', SMITH.x, SMITH.step - 0.06, SMITH.z + s * 0.114, { edge: 0.014, grain: 'x', streaks: 2 });
  c.band(0.386, 0.25, 0.32, 0.014, 14, 'ironDark');
  c.finish(g);
  return g;
}
/** THE HEARTH AND THE ANVIL (27 Dec, sheet Bladen/smidshaard.png), made in Blender stone by stone (art-src/blender/build_forge.py): the hearth closes round the
 *  town's own light copy (stallModels3d.ts), the anvil stands on the stump. Until it is in, the town's stay. */
async function hearthAndAnvil(ember: THREE.Material): Promise<THREE.Group> {
  const [{ GLTFLoader }, { default: url }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('../../assets/models/forge.glb?url')]);
  const { scene } = await new GLTFLoader().loadAsync(url);
  const looks: Record<string, THREE.Material> = { forgeStone: STONE, forgeIron: IRON, forgeEmber: ember };
  scene.traverse((o) => { if (o instanceof THREE.Mesh) o.material = looks[o.name] ?? STONE; });
  scene.position.set(-ANVIL.x, 0, -ANVIL.z); // it is made in the stall's frame
  return scene;
}
/** The hammer: the fist at 0, the handle up, the head's two faces along z. */
function hammerModel(): THREE.Group {
  const g = new THREE.Group();
  const c = new Craft(0, 0);
  const l = HAMMER.long;
  c.turn([[0, -0.13], [0.026, -0.125], [0.033, -0.09], [0.027, 0], [0.024, l - 0.1], [0.024, l + 0.04], [0, l + 0.05]], 12, 'honey');
  c.finish(g);
  const head = new THREE.Group();
  const f = HAMMER.face;
  c.board(0.165, 0.165, f * 1.24, 'pewter', 0, l - 0.0825, 0, { edge: 0.016 });
  for (const s of [-1, 1]) c.board(0.18, 0.18, f * 0.44, 'pewter', 0, l - 0.09, s * f * 0.78, { edge: 0.026 });
  c.finish(head);
  g.add(smooth(head));
  return g;
}
/** One half of the tongs: from the jaw (past 0) over the rivet to the hand's end; `s` = which side. */
function tongsHalf(s: number): THREE.Group {
  const g = new THREE.Group();
  const c = new Craft(0, 0);
  c.tube([[0.1, 0, s * 0.088], [0.02, 0, s * 0.092], [-0.05, 0, s * 0.062], [-0.11, s * 0.012, 0], [-0.18, s * 0.012, -s * 0.032], [-0.26, 0, -s * 0.038], [-TONGS - 0.07, 0, -s * 0.03]], 0.0185, 'iron', 8);
  if (s > 0) c.turn([[0, -0.036], [0.03, -0.036], [0.034, -0.02], [0.034, 0.03], [0.022, 0.042], [0, 0.044]], 10, 'castLit', -0.11, 0, 0);
  c.finish(g);
  return smooth(g);
}

export class ForgeScene3d extends CloseLook3d {
  private readonly hammer = hammerModel();
  private readonly tongs = new THREE.Group();
  private readonly halves = [tongsHalf(1), tongsHalf(-1)] as const;
  private readonly bar: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly fire: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly sparks: THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private swing: Swing = swingAt(null, 0);
  private metal: string | null = null;
  private hits = 0;
  /** The bar gives way within a few frames, not at once. */
  private give = 0;
  private heat = 0;
  private flare = 0;
  private sparkT = 9;
  private readonly jaw = new THREE.Vector3();

  constructor(scene: THREE.Scene, own: () => THREE.Object3D) {
    super('forgeSet', forgeView, 1.5);
    // The town's sparks and puffs are balls for the view from far away.
    // 27 DEC (play test: a passer-by's hat filled the picture): who walks between the lens and the anvil is not drawn meanwhile.
    this.away = (o) => o.name === 'wordSign' || o.name === 'particles3d'
      || (o.userData.doll === true && o !== own() && o.name !== 'seller_square_anvil' && inTheWay(this.root.worldToLocal(o.getWorldPosition(V3))));
    this.bar = new THREE.Mesh(new RoundedBoxGeometry(1, 1, 1, 3, 0.12).translate(0, 0.5, 0), shader({ uC: { value: new THREE.Color() }, uHot: { value: 0 } }, `
      uniform vec3 uC; uniform float uHot;
      void main() {
        vec3 n = normalize(vN);
        // Clean metal: a light top, a darker front, a shine along the upper edge.
        float l = 0.5 + 0.5 * dot(n, normalize(vec3(0.25, 0.85, 0.45)));
        vec3 c = uC * mix(0.3, 0.86, smoothstep(0.25, 0.98, l));
        c += vec3(0.2) * pow(max(0.0, dot(n, normalize(vec3(0.1, 0.72, 0.68)))), 22.0);
        // Glowing: the middle longest, the ends go first.
        float core = 1.0 - smoothstep(0.1, 0.62, abs(vP.x));
        float h = clamp(uHot * 1.25 - 0.3 * (1.0 - core), 0.0, 1.0);
        vec3 ember = mix(vec3(0.62, 0.055, 0.012), vec3(1.0, 0.36, 0.1), h) * mix(0.74, 1.12, l);
        c = mix(c, ember, smoothstep(0.0, 0.16, h)); // a dull red to the end, never pink
        gl_FragColor = vec4(c, 1.0);
        ${END}
      }`));
    this.fire = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.42).translate(0, 0.21, 0), shader({ uTime: { value: 0 }, uK: { value: 0 } }, `
      uniform float uTime; uniform float uK;
      // One tongue: narrow at the coals, a belly low down, a tip that leans and sways. Below 1 = inside.
      float tongue(vec2 p, float at, float w, float h, float s) {
        float y = p.y / h;
        if (y < 0.0 || y > 1.0) return 9.0;
        float x = p.x - at - (0.022 * sin(p.y * 15.0 - uTime * 6.5 + s) + 0.012 * sin(s * 3.0)) * y * 1.6;
        float half_ = w * (0.62 + 1.55 * y) * pow(1.0 - y, 0.85) * 0.98;
        return abs(x) / max(half_, 0.0005);
      }
      float blaze(vec2 p, float k) {
        float f = 1.0 + 0.18 * uK;
        float a = tongue(p, 0.0, 0.092 * k, (0.33 + 0.03 * sin(uTime * 7.0)) * k * f, 0.0);
        a = min(a, tongue(p, -0.098, 0.066 * k, (0.215 + 0.03 * sin(uTime * 8.7 + 1.0)) * k * f, 2.0));
        a = min(a, tongue(p, 0.1, 0.07 * k, (0.24 + 0.03 * sin(uTime * 7.9 + 4.0)) * k * f, 4.0));
        a = min(a, tongue(p, -0.17, 0.04 * k, (0.11 + 0.02 * sin(uTime * 9.9 + 2.0)) * k * f, 5.0));
        return min(a, tongue(p, 0.175, 0.04 * k, (0.12 + 0.02 * sin(uTime * 9.1 + 3.0)) * k * f, 1.0));
      }
      float in_(float d) { return 1.0 - smoothstep(1.0 - fwidth(d), 1.0 + fwidth(d) * 0.5, d); }
      void main() {
        vec2 p = vec2((vUv.x - 0.5) * 0.5, vUv.y * 0.42);
        float a = in_(blaze(p, 1.0));
        if (a < 0.02) discard;
        vec3 c = mix(vec3(0.84, 0.17, 0.02), vec3(1.0, 0.40, 0.07), in_(blaze(p, 0.8)));
        c = mix(c, vec3(1.0, 0.72, 0.30), in_(blaze(p, 0.52)));
        gl_FragColor = vec4(c, a);
        ${END}
      }`, { transparent: true, depthWrite: false }));
    this.fire.position.set(FIRE.x - ANVIL.x, FIRE.y + 0.05, FIRE.z - ANVIL.z + 0.03);
    this.sparks = new THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>(new THREE.OctahedronGeometry(1, 0), shader({ uK: { value: 0 } }, `
      uniform float uK;
      void main() {
        gl_FragColor = vec4(mix(vec3(1.0, 0.72, 0.36), vec3(0.9, 0.2, 0.03), uK), 1.0);
        ${END}
      }`), SPARKS);
    this.sparks.frustumCulled = false;
    this.sparks.visible = this.bar.visible = false;
    this.tongs.add(...this.halves);
    this.root.add(stumpAndStep(), this.hammer, this.tongs, this.bar, this.fire, this.sparks);
    this.root.traverse((x) => { x.castShadow = x.receiveShadow = false; x.raycast = () => {}; });
    scene.add(this.root);
    void hearthAndAnvil(this.ember).then((m) => {
      m.traverse((x) => { x.raycast = () => {}; });
      this.root.add(m);
    }).catch((e: unknown) => console.warn('[forge] forge.glb did not load, the town\'s hearth stays', e));
  }

  /** The set on the town's anvil (its middle, on the ground). The forge has its back to the wall: there is one side to stand at. */
  place(x: number, z: number): void {
    this.yaw = 0;
    this.put(V.set(x, 0, z));
  }
  /** Where the doll stands on its step (world), and which way it looks. */
  smith(out: THREE.Vector3): THREE.Vector3 {
    return this.root.localToWorld(out.set(SMITH.x, SMITH.step, SMITH.z));
  }
  look(): number {
    return this.yaw + Math.PI + SMITH.turn;
  }
  /** How far the doll is there, 0..1. */
  get there(): number {
    return easeGlide(this.k);
  }
  /** How much longer and stouter an arm is by now (Character.reachTo). */
  arms(which: 'hammer' | 'tongs'): [stretch: number, girth: number] {
    return [1 + (ARMS[which] - 1) * this.there, 1 + (ARMS.girth - 1) * this.there];
  }
  /** Where the fist with the hammer goes, and the one with the tongs (world). */
  fist(out: THREE.Vector3): THREE.Vector3 {
    return this.root.localToWorld(out.set(...this.swing.fist));
  }
  grip(out: THREE.Vector3): THREE.Vector3 {
    return this.root.localToWorld(out.copy(this.jaw).addScaledVector(TONGS_WAY, TONGS));
  }
  /** Hammer and tongs lie in the hands, wherever the arms have brought them (world). */
  grab(hammer: THREE.Vector3, tongs: THREE.Vector3): void {
    // The head goes exactly where the blow lands; the handle runs from it through the fist.
    const a = this.swing.side * RAD;
    const head = this.hammer.position.set(...headAt(this.swing));
    Y.copy(head).sub(this.root.worldToLocal(V.copy(hammer))).normalize();
    X.set(Math.cos(a), 0, -Math.sin(a)).addScaledVector(Y, -X.dot(Y)).normalize();
    this.hammer.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z.crossVectors(X, Y)));
    head.addScaledVector(Y, -HAMMER.long);
    this.root.worldToLocal(V.copy(tongs));
    X.copy(this.jaw).sub(V).normalize();
    Z.crossVectors(X, UP).normalize();
    this.tongs.quaternion.setFromRotationMatrix(M.makeBasis(X, Y.crossVectors(Z, X), Z));
    this.tongs.position.copy(this.jaw);
  }

  private readonly ember = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  private townFire: THREE.Object3D | null = null;
  private smithDoll: THREE.Object3D | null = null;
  /** The smith gives you room: he stands a step back and aside, only in this picture (as the light: moved for the one draw and put back). */
  override draw(scene: THREE.Scene, render: () => void): void {
    if (!this.townFire?.parent) this.townFire = scene.getObjectByName('stallGlow') ?? null;
    if (!this.smithDoll?.parent) this.smithDoll = scene.getObjectByName('seller_square_anvil') ?? null;
    const p = this.smithDoll?.position;
    const was = p && V2.copy(p);
    if (p) p.addScaledVector(ASIDE, this.there);
    super.draw(scene, render);
    if (p && was) p.copy(was);
  }

  /** One frame. */
  update(dt: number, p: ForgePicture): void {
    const still = reducedMotion();
    this.glideTo(p.open, dt, still);
    if (this.townFire) this.townFire.userData.low = this.k > 0.35;
    if (!this.on) {
      this.metal = null;
      this.heat = this.hits = this.give = 0;
      this.sparkT = 9;
      return;
    }
    const b = p.beat;
    if (p.metal !== this.metal) {
      this.metal = p.metal;
      if (p.metal) (this.bar.material.uniforms.uC!.value as THREE.Color).set(p.metal);
    }
    if (b && b.there < 1 && this.hits !== 0) this.hits = this.give = 0; // the next one
    if (b && b.there < 1) {
      this.heat = 1;
      this.flare = 1;
    }
    if (b && b.hits > this.hits) {
      this.hits = b.hits;
      this.sparkT = still ? 9 : 0;
    }
    this.give += (this.hits - this.give) * (still ? 1 : Math.min(1, dt * 30));
    const warm = b && !b.done ? HEAT[this.hits]! : 0;
    this.heat = b && !b.done ? this.heat + (warm - this.heat) * Math.min(1, dt * 9) : Math.max(0, this.heat - (dt * HEAT[2]) / COOL_S);
    this.flare = Math.max(0, this.flare - dt * 1.6);

    const size = barSize(this.give);
    const there = b ? b.there : 1;
    this.swing = swingAt(b?.blow ?? null, size.h, still ? 0.22 : 1);
    // The tongs hold the left end; the bar grows away from them, its middle under the hammer.
    const off = V.copy(FROM_FIRE).multiplyScalar(1 - there);
    off.y += Math.sin(there * Math.PI) * 0.07;
    this.bar.visible = p.metal !== null;
    this.bar.position.set(BAR.x, TOP, BAR.z).add(off);
    this.bar.scale.set(size.w, size.h, size.d);
    this.bar.material.uniforms.uHot!.value = this.heat;
    this.jaw.set(BAR.x - size.w / 2, TOP + (this.bar.visible ? size.h * 0.5 : 0.03), BAR.z).add(off);
    // Closed round the bar; open while it is empty.
    this.halves.forEach((h, i) => (h.rotation.y = (this.bar.visible ? 0 : 0.1) * (i ? 1 : -1)));

    this.fire.material.uniforms.uTime!.value = still ? 1 : this.t;
    this.fire.material.uniforms.uK!.value = still ? 0 : this.flare;
    // The hollow and the coals breathe with the fire that lights them.
    this.ember.color.setScalar(still ? 1 : 1 + 0.07 * Math.sin(this.t * 7.3) + 0.05 * Math.sin(this.t * 11.9) + 0.22 * this.flare);
    this.fly(dt);
  }

  private fly(dt: number): void {
    this.sparkT += dt;
    const k = this.sparkT / SPARK_S;
    this.sparks.visible = k < 1;
    if (k >= 1) return;
    this.sparks.material.uniforms.uK!.value = k;
    const top = TOP + barSize(this.hits).h;
    for (let i = 0; i < SPARKS; i++) {
      const h = Math.abs(Math.sin((i + 1) * 127.1 + this.hits * 31.7) * 43758.5453) % 1;
      const a = (i / SPARKS) * Math.PI * 2 + h;
      const out = 0.55 + 0.75 * h;
      const up = 1.1 + 1.1 * ((h * 7.3) % 1);
      const t = this.sparkT;
      X.set(Math.cos(a) * out, up - 7 * t, Math.sin(a) * out * 0.7);
      V.set(BAR.x + Math.cos(a) * (0.09 + out * t), top + 0.01 + up * t - 3.5 * t * t, BAR.z + Math.sin(a) * (0.08 + out * 0.7 * t));
      const s = 0.0115 * (1 - k * k) * (0.7 + 0.6 * h);
      this.sparks.setMatrixAt(i, M.compose(V, Q.setFromUnitVectors(UP, X.normalize()), Y.set(s, s * 3.2, s)));
    }
    this.sparks.instanceMatrix.needsUpdate = true;
  }
}
