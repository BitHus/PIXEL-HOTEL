// YOUR OWN DOLL AT THE DRAWN TAP (owner 24 Dec: "in minigame screens the player's own doll stands there, not a drawn figure"): the real 3D figure in
// the clothes it wears, made to belong to the drawing (pourDraw.ts): seen straight on without perspective, in the drawing's calm light, with ink lines
// round it and between its parts as wide as the drawing's own. One hand is on the lever wherever that goes, the other rests on the bar.
// Its own small WebGL view (the room's renderer has no see-through canvas), made while you walk to the tap and given back a while after.
// Look only: every number of the pour comes from pour3d.ts.
import * as THREE from 'three';
import { Character } from '../character.ts';
import type { Look } from '../people/look3d.ts';
import { withoutRim } from '../people/blocky/rim.ts';
import type { DollAt, DollFrame } from './pourDraw.ts';

/** Sheet units per cell: the doll next to the tap as the tap stands next to it on the sheet. */
const SCALE = 350;
/** The part of the sheet the doll's picture covers (room for tall hats and wings). */
const BOX = { x: 260, y: 90, w: 760, h: 700 };
/** Where it stands: the middle between its feet, on the sheet (under the bar). */
const FEET = { x: 630, y: 830 };
/** The camera looks down a little, like the drawing on its bar. */
const TILT = 0.12;
/** How far in front of the body (cells, toward the viewer) each hand works. */
const LEVER_Z = 0.1;
const REST_Z = 0.1;
/** Where the free hand lies on the bar (sheet), and how far it slides along when the weight goes over. */
const REST = { x: 750, y: 710, slide: 46 };
/** Ink: the line round the doll and the thinner one between its parts (sheet units), in the colour of the drawing's figures. */
const RIM = 6.5;
const SEAM = 4.5;
const LINE = '#3a2316';
/** The renderer is given back after this long without a pour (ms). */
const IDLE_MS = 45_000;

const V = new THREE.Vector3();
const R = new THREE.Vector3();
const U = new THREE.Vector3();
const B = new THREE.Vector3();

/** Which part of the figure is seen. */
const [WHOLE, HANDS] = [0, 1];
/** The bones of the forearms and hands: there the picture is laid over the lever and the bar once more. */
const ARM_BONES = ['foreL', 'handL', 'foreR', 'handR'];
const FIST_BONES = ['handL', 'handR'];

/** Clothes that hang over the arms: under these the hands would be lost, so they are drawn in front. */
const DRAPES = new Set(['wayfarer_cloak', 'ember_robe', 'monk_robe', 'poncho', 'cloak', 'fur_mantle', 'ember_shawl', 'short_cape', 'pearlscale_mantle', 'vigil_cloak']);
const isDraped = (l: Look): boolean => [l.top, l.outer, l.back].some((id) => id !== undefined && DRAPES.has(id));

/** The parts of a figure that hang on these bones, as a mesh of their own on the same skeleton. */
function partOf(body: THREE.SkinnedMesh, bones: readonly string[]): THREE.SkinnedMesh {
  const from = body.geometry;
  const [index, bone, weight] = [from.index, from.getAttribute('skinIndex'), from.getAttribute('skinWeight')];
  const count = index ? index.count : bone.count;
  const vert = (i: number): number => (index ? index.getX(i) : i);
  const mine = (v: number): boolean => {
    const best = [0, 1, 2, 3].reduce((m, i) => (weight.getComponent(v, i) > weight.getComponent(v, m) ? i : m), 0);
    return bones.includes(body.skeleton.bones[bone.getComponent(v, best)]!.name);
  };
  const geo = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(from.attributes)) geo.setAttribute(name, a);
  const keep: number[] = [];
  for (const { start, count: n, materialIndex } of from.groups.length ? from.groups : [{ start: 0, count, materialIndex: 0 }]) {
    const at = keep.length;
    for (let i = start; i < Math.min(count, start + n); i += 3) {
      const tri = [vert(i), vert(i + 1), vert(i + 2)];
      if (tri.every(mine)) keep.push(...tri);
    }
    if (keep.length > at) geo.addGroup(at, keep.length - at, materialIndex);
  }
  geo.setIndex(keep);
  const out = new THREE.SkinnedMesh(geo, Array.isArray(body.material) ? body.material : [body.material]);
  out.bind(body.skeleton, body.bindMatrix);
  out.frustumCulled = false;
  return out;
}

/** The doll and its camera, without a renderer: what stands where (tested in tapDoll3d.test.ts). */
export class TapPose {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
  readonly c: Character;
  private readonly rig = new THREE.Group();
  private draped = false;
  private body: THREE.SkinnedMesh | null = null;
  /** Forearms and hands (the mask of what lies over the lever), and the hands alone (never lost under a cape). */
  private arms: THREE.SkinnedMesh | null = null;
  private fists: THREE.SkinnedMesh | null = null;
  private readonly wipe = new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  /** Where the free hand lies now (sheet). */
  readonly rest: [number, number] = [REST.x, REST.y];
  private t = 0;
  private lean = 0;
  private glad = 0;

  constructor(look: Look) {
    this.draped = isDraped(look);
    this.c = new Character(TapPose.dress(look), { x: 0, y: 0 }, 0, 0);
    this.c.root.getObjectByName('contactShadow')!.visible = false;
    this.c.left = true;
    this.c.gesture('pour');
    this.rig.add(this.c.root);
    this.scene.add(this.rig);
    // Between the figure and its hands the depth is wiped, so a cape never lies over them (DRAPES).
    this.wipe.onBeforeRender = (r) => r.clearDepth();
    this.wipe.frustumCulled = false;
    this.wipe.renderOrder = 9;
    this.scene.add(this.wipe);
    // The drawing's light: from the top left, soft shade to the right and below, neutral.
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#9a8478', 1.75));
    const key = new THREE.DirectionalLight('#fffaf2', 1.45);
    key.position.set(-2, 3, 4);
    this.scene.add(key);
    const cam = this.camera;
    [cam.left, cam.right] = [(BOX.x - FEET.x) / SCALE, (BOX.x + BOX.w - FEET.x) / SCALE];
    [cam.top, cam.bottom] = [(FEET.y - BOX.y) / SCALE, (FEET.y - BOX.y - BOX.h) / SCALE];
    cam.position.set(0, Math.sin(TILT) * 6, Math.cos(TILT) * 6);
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    cam.matrixWorld.extractBasis(R, U, B);
  }
  /** Both hands work here: what it carries in its hand waits. */
  static dress(look: Look): Look {
    const { hand: _hand, held: _held, ...rest } = look;
    return rest;
  }
  wear(look: Look): void {
    this.c.setLook(TapPose.dress(look));
    this.draped = isDraped(look);
  }
  /** Shows the whole figure, or only its forearms and hands. */
  show(part: number): void {
    const body = this.c.root.children.find((o): o is THREE.SkinnedMesh => o instanceof THREE.SkinnedMesh && o !== this.arms && o !== this.fists)!;
    if (body !== this.body) {
      this.dropHands();
      this.body = body;
      this.c.root.add((this.arms = partOf(body, ARM_BONES)), (this.fists = partOf(body, FIST_BONES)));
      this.fists.renderOrder = 10;
    }
    body.visible = part === WHOLE;
    this.arms!.visible = part === HANDS;
    this.fists!.visible = this.wipe.visible = part === WHOLE && this.draped;
  }
  /** What it wears, each piece through `make`; null = its own again. */
  paint(make: ((m: THREE.Material) => THREE.Material) | null): void {
    this.own ??= this.body!.material as THREE.Material[];
    const list = Array.isArray(this.own) ? this.own : [this.own];
    const mats = make ? list.map(make) : list;
    this.body!.material = Array.isArray(this.own) ? mats : mats[0]!;
    this.arms!.material = this.fists!.material = mats;
    if (!make) this.own = null;
  }
  private own: THREE.Material[] | THREE.Material | null = null;
  private dropHands(): void {
    for (const m of [this.arms, this.fists]) {
      m?.removeFromParent();
      m?.geometry.dispose();
    }
    this.arms = this.fists = null;
  }
  dispose(): void {
    this.dropHands();
    this.wipe.geometry.dispose();
    this.wipe.material.dispose();
    this.c.dispose();
  }
  /** The world point under a place of the sheet, `z` cells in front of the feet. */
  private at(x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 {
    this.camera.matrixWorld.extractBasis(R, U, B);
    return out.set(0, 0, 0).addScaledVector(R, (x - FEET.x) / SCALE).addScaledVector(U, (FEET.y - y) / SCALE).addScaledVector(B, z);
  }
  /** One frame: `grip` = the place of the lever its hand holds, `pull` 0..1 how far that is over. Returns how far out of reach the two hands are (cells). */
  step(dt: number, k: DollAt): [number, number] {
    this.t += dt;
    const c = this.c;
    c.pull = k.pull;
    c.setMood(k.mood === 'glad' ? 'happy' : k.mood === 'shock' ? 'surprised' : 'neutral');
    c.update(k.still ? 1 : dt, k.still ? 0.5 : this.t);
    const ease = k.still ? 1 : Math.min(1, dt * 12);
    // It leans in to a lever that stands up and back with one it pulls; a perfect mug makes it hop, its hands stay where they are.
    this.lean += (k.pull - this.lean) * ease;
    this.glad = k.mood === 'glad' && !k.still ? this.glad + dt : 0;
    const hop = this.glad > 0 && this.glad < 0.7 ? Math.abs(Math.sin(this.glad * 9)) * 0.022 : 0;
    this.rig.position.set(-0.13 + 0.235 * this.lean, hop - 0.02 * this.lean, 0);
    this.rig.rotation.z = 0.03 - 0.09 * this.lean;
    this.rest[0] = REST.x + REST.slide * this.lean;
    this.rig.updateMatrixWorld(true);
    return [c.reachTo('L', this.at(k.grip[0], k.grip[1], LEVER_Z, V)), c.reachTo('R', this.at(this.rest[0], this.rest[1], REST_Z + 0.06 * this.lean, V))];
  }
}

/** Normal and depth of the figure, for the ink between its parts. */
const SURFACE = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  vertexShader: `#include <common>
#include <skinning_pars_vertex>
varying vec3 vN; varying float vZ;
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vN = normalize(transformedNormal); vZ = -mvPosition.z;
}`,
  fragmentShader: `varying vec3 vN; varying float vZ;
void main() { gl_FragColor = vec4(normalize(gl_FrontFacing ? vN : -vN), vZ); }`,
});
const NOTHING = new THREE.MeshBasicMaterial({ visible: false });
const surface = (m: THREE.Material): THREE.Material => (m.transparent ? NOTHING : SURFACE);

/** Lays the figure down with its ink. Colours come in linear, premultiplied by their coverage. */
const INKED = {
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform sampler2D tColor, tSurf, tHands; uniform vec2 px; uniform float rim, seam, hands; uniform vec3 line; varying vec2 vUv;
const int N = 16;
float differs(vec4 a, vec4 b, vec4 m) {
  if (a.a < 0.5 || b.a < 0.5) return 0.0;
  // A step in depth behind which something looks at us (not a round edge turning away), or a fold between two faces.
  float step_ = abs(a.a + b.a - 2.0 * m.a);
  return max(smoothstep(0.035, 0.06, step_) * smoothstep(0.45, 0.65, max(a.z, b.z)), smoothstep(0.75, 1.0, 1.0 - dot(a.xyz, b.xyz)));
}
void main() {
  vec4 c = texture2D(tColor, vUv);
  float cover = clamp(c.a, 0.0, 1.0);
  float ring = cover, near = texture2D(tHands, vUv).a;
  for (int i = 0; i < N; i++) {
    float a = float(i) * 6.2831853 / float(N);
    vec2 d = vec2(cos(a), sin(a)) * px;
    ring = max(ring, max(texture2D(tColor, vUv + d * rim).a, texture2D(tColor, vUv + d * rim * 0.5).a));
    near = max(near, max(texture2D(tHands, vUv + d * rim).a, texture2D(tHands, vUv + d * rim * 0.5).a));
  }
  ring = smoothstep(0.3, 0.8, ring);
  vec4 m = texture2D(tSurf, vUv);
  float ink = 0.0;
  if (m.a > 0.5) {
    for (int i = 0; i < 4; i++) {
      float a = float(i) * 3.14159265 / 4.0;
      vec2 d = vec2(cos(a), sin(a)) * px * seam * 0.5;
      ink = max(ink, differs(texture2D(tSurf, vUv + d), texture2D(tSurf, vUv - d), m));
    }
  }
  if (hands > 0.5) {
    // The hands alone: themselves, their line, and where the figure is behind them only the line between the two.
    float own = clamp(texture2D(tHands, vUv).a, 0.0, 1.0);
    ring *= mix(smoothstep(0.3, 0.8, near), max(own, ink * step(0.3, near)), cover);
  }
  vec3 body = cover > 0.0 ? c.rgb / cover : line;
  // Bright cloth and gold keep their own colour: the light bends off, it never burns out to white.
  float top = max(body.r, max(body.g, body.b)) * 1.04;
  body *= 1.04;
  if (top > 0.6) body *= (0.6 + 0.4 * (1.0 - exp((0.6 - top) / 0.4))) / top;
  vec3 col = mix(line, mix(body, line, ink * 0.85), cover);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * ring, ring);
}`,
};

interface View {
  renderer: THREE.WebGLRenderer;
  color: THREE.WebGLRenderTarget;
  surf: THREE.WebGLRenderTarget;
  hands: THREE.WebGLRenderTarget;
  quad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  flat: THREE.Scene;
}

export class TapDoll {
  private view: View | null = null;
  private dead = false;
  private pose: TapPose | null = null;
  private worn: Look | null = null;
  private idle = 0;
  /** The last picture and what it shows; `saved` = the time since. */
  private shown: { frame: DollFrame; res: number; pull: number; mood: DollAt['mood'] } | null = null;
  private saved = 0;

  /** Makes it ready in the clothes it wears now (cheap when it is). */
  ready(look: Look): boolean {
    if (this.dead) return false;
    window.clearTimeout(this.idle);
    this.idle = window.setTimeout(() => this.drop(), IDLE_MS);
    if (!this.pose) this.pose = new TapPose(look);
    else if (this.worn !== look) this.pose.wear(look);
    this.worn = look;
    this.shown = null;
    this.saved = 0;
    if (this.view) return true;
    try {
      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true });
      const mat = new THREE.ShaderMaterial({ ...INKED, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { tColor: { value: null }, tSurf: { value: null }, tHands: { value: null }, hands: { value: 0 }, px: { value: new THREE.Vector2() }, rim: { value: 1 }, seam: { value: 1 }, line: { value: new THREE.Color(LINE) } } });
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
      quad.frustumCulled = false;
      const flat = new THREE.Scene();
      flat.add(quad);
      const color = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
      const surf = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      const hands = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
      mat.uniforms.tHands!.value = hands.texture;
      mat.uniforms.tColor!.value = color.texture;
      mat.uniforms.tSurf!.value = surf.texture;
      renderer.domElement.addEventListener('webglcontextlost', () => this.drop());
      this.view = { renderer, color, surf, hands, quad, flat };
      // The first picture makes the shaders: do that now, before it is seen.
      this.draw({ grip: [440, 520], pull: 0, mood: 'calm', still: false }, 0, 0.8);
    } catch {
      this.dead = true; // no second WebGL view here: the tap works without the figure
      return false;
    }
    return true;
  }

  /** The doll now; `res` = canvas px per sheet unit. */
  readonly draw = (at: DollAt, dt: number, res: number): DollFrame | null => {
    const { view, pose } = this;
    if (!view || !pose) return null;
    // While the lever stands still it only breathes: every other frame keeps the last picture (a slow phone has the time back).
    const old = this.shown;
    this.saved += dt;
    if (old && old.res === res && old.mood === at.mood && at.mood !== 'glad' && !at.still && Math.abs(old.pull - at.pull) < 0.003 && this.saved < 0.03) return old.frame;
    pose.step(this.saved, at);
    this.saved = 0;
    const asked = res;
    // On a coarse screen the picture is made twice as fine, so its lines stay smooth.
    if (res < 0.7) res *= 2;
    const { renderer, color, surf, hands, quad, flat } = view;
    const [w, h] = [Math.round(BOX.w * res), Math.round(BOX.h * res)];
    const u = quad.material.uniforms;
    if (color.width !== w || color.height !== h) {
      renderer.setSize(w, h * 2, false);
      color.setSize(w, h);
      surf.setSize(w, h);
      hands.setSize(w, h);
      (u.px!.value as THREE.Vector2).set(1 / w, 1 / h);
      u.rim!.value = RIM * res;
      u.seam!.value = SEAM * res;
    }
    pose.show(WHOLE);
    this.shoot(view, pose);
    pose.show(HANDS);
    pose.paint(surface);
    renderer.setRenderTarget(hands);
    renderer.render(pose.scene, pose.camera);
    pose.paint(null);
    // The figure in the upper half of the canvas, the part with its hands alone in the lower.
    renderer.setRenderTarget(null);
    renderer.setScissorTest(true);
    for (const part of [WHOLE, HANDS]) {
      u.hands!.value = part;
      renderer.setViewport(0, part === WHOLE ? h : 0, w, h);
      renderer.setScissor(0, part === WHOLE ? h : 0, w, h);
      renderer.render(flat, pose.camera);
    }
    const frame: DollFrame = { pic: renderer.domElement, pw: w, ph: h, ...BOX, rest: pose.rest };
    this.shown = { frame, res: asked, pull: at.pull, mood: at.mood };
    return frame;
  };

  /** Its colours, then the same pose once more for its surfaces. The glints of rare pieces stay out: the drawing has no loose lights. */
  private shoot({ renderer, color, surf }: View, pose: TapPose): void {
    pose.paint((m) => (m.transparent ? NOTHING : m));
    renderer.setRenderTarget(color);
    withoutRim(() => renderer.render(pose.scene, pose.camera));
    pose.paint(surface);
    renderer.setRenderTarget(surf);
    renderer.render(pose.scene, pose.camera);
    pose.paint(null);
  }

  private drop(): void {
    window.clearTimeout(this.idle);
    const v = this.view;
    this.view = null;
    this.pose?.dispose();
    this.pose = null;
    if (!v) return;
    v.color.dispose();
    v.surf.dispose();
    v.hands.dispose();
    v.quad.geometry.dispose();
    v.quad.material.dispose();
    v.renderer.dispose();
    v.renderer.forceContextLoss();
  }
}
