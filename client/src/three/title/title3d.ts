// 3D TITLE SCREEN (artist 29 Nov; INTRO CAST artist 18 Dec): a game doll greets you on a plank stage in front of a candlelit
// timber tavern (introCast3d.ts: the keeper waves and raises a mug, the guide frog sits on the PocketBarrel barrel), lantern posts,
// snow in winter or rising embers, the chunky voxel logo (logo3d.ts) dropping in, a Play button. Play = the barrel hops, coins tumble out and the camera
// eases into the barrel while a warm fade covers the screen; then the game boots (tavern or character maker). Any tap during the
// drop-in finishes it; any tap during the play-out skips to the end. Own small renderer, fully freed before the game's own.
// No game rules. Skipped with ?notitle or ?e2e.
import * as THREE from 'three';
import { hex, reducedMotion } from '../kit.ts';
import { flameMesh } from '../fx/flame3d.ts';
import { barrel } from '../models/barrel.ts';
import { INTRO_TEXT } from './introText.ts';
import { createLogo3d, LOGO_VOXELS } from './logo3d.ts';
import { BARREL_AT, BARREL_S, createIntroCast, introFrogStyle, introTake } from './introCast3d.ts';
import { introFacade, introFlurry, snowMonth } from './introSet3d.ts';
import { introStreet, STREET_HAZE } from './introStreet3d.ts';
import { titleSound } from './titleSound.ts';
import './title3d.css';
import { pageSearch } from '../../api/pageQuery.ts';
import { frameDue } from '../core/framePace.ts';

const COINS = 30;
const PLAYOUT_S = 1.45;
const FADE_FROM_S = 0.75;
/** The last picture of the title stays while the game builds its first one (titleGone); after this long it goes anyway, ms. */
const STAY_MAX_MS = 8000;
/** One frame for the browser to put that last picture up before the game's start keeps it busy, ms. */
const SETTLE_MS = 50;
const GONE_FADE_MS = 300;
/** The start picture of three.html stays under the title this long while the title fades in over it (title3d.css .coming). */
const POSTER_FADE_MS = 300;
const GRAVITY = 9.8;
/** WIDE SCREENS (owner 23 Dec: "only phone sized on a PC"): from this width / height on the title is a full street picture: logo and Play
 *  on the left, the doll and the frog big on the right, the village behind (introStreet3d.ts). Narrower = the phone picture, unchanged. */
const WIDE_ASPECT = 1.25;
/** The wide picture in world units: what must fit, where it is centred, and the logo's place and size. */
const WIDE = { w: 9.6, h: 5.6, x: -2.25, y: 1.74, tilt: 0.075, logoX: -4.55, logoY: 3.14, logoS: 1.02, logoTurn: 0.14 } as const;

export function titleSkipped(): boolean {
  const q = new URLSearchParams(pageSearch());
  return q.has('notitle') || q.has('e2e');
}

/** FIRST LOAD (coder 20 Dec): the title runs ONCE per page. The small start script (boot3d.ts) shows it while the game's code still loads;
 *  main.ts's own call then gets the same promise. */
let shown: Promise<void> | null = null;

/** Shows the title until Play (or a skip) and its play-out; resolves when the game may boot. `ready` (boot3d.ts) = the game's code is in:
 *  Play before that keeps the title on screen with the candle dots, never an empty page. */
export function runTitle3d(parent: HTMLElement = document.body, ready?: Promise<unknown>): Promise<void> {
  shown ??= showTitle3d(parent, ready);
  return shown;
}

/** The game has something to show (the character maker, the first frame of the tavern): the title's last picture fades away. */
let leave: (() => void) | null = null;
let stayTimer = 0;
/** The first picture takes longer to come (a start on the castle square): the last picture may stay this much longer from now, ms. */
export function titleStay(ms: number): void {
  if (!leave) return;
  window.clearTimeout(stayTimer);
  stayTimer = window.setTimeout(titleGone, ms);
}
export function titleGone(): void {
  window.clearTimeout(stayTimer);
  leave?.();
  leave = null;
}

/** The new player's character is made and the tavern is not there yet: the title's last picture comes back, until titleGone(). */
let comeBack: (() => void) | null = null;
export const titleWait = (): void => comeBack?.();

/** Both ways through Play keep the picture until the maker or the first room is ready. */
function holdPicture(root: HTMLElement, parent: HTMLElement, cover?: HTMLElement): void {
  let removing = 0;
  const fade = (): void => {
    root.classList.add('coming');
    removing = window.setTimeout(() => root.remove(), GONE_FADE_MS);
  };
  comeBack = () => {
    if (leave) return;
    window.clearTimeout(removing);
    cover?.classList.remove('on');
    if (!root.isConnected) parent.appendChild(root);
    void root.offsetWidth; // from clear, so it fades in
    root.classList.remove('coming');
    leave = fade; // no longest stay here: the game's code may still be on its way (main.ts starts the clock)
  };
  leave = fade;
  titleStay(STAY_MAX_MS);
}

function showTitle3d(parent: HTMLElement, ready?: Promise<unknown>): Promise<void> {
  // FIRST LOAD 2 (26 Dec): three.html already shows a picture of THIS scene (#boot-splash, tools/title-poster.mjs). The title fades in over it
  // on the same spot, so the logo stands where it stood (no drop-in on top of a logo that is already there).
  const splash = document.getElementById('boot-splash');
  if (titleSkipped()) {
    splash?.remove();
    return Promise.resolve();
  }
  const early = document.getElementById('boot-play') as HTMLButtonElement | null;
  if (early) early.onclick = null;
  if (splash && early?.disabled) {
    // Play was already pressed while the modules were loading. No renderer or second tap needed.
    early.remove();
    splash.classList.add('title3d', 'gone');
    return Promise.resolve(ready).then(() => holdPicture(splash, parent));
  }
  return new Promise((resolve) => {
    const root = document.createElement('div');
    root.className = splash ? 'title3d coming' : 'title3d';
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    root.appendChild(renderer.domElement);
    const play = early ?? document.createElement('button');
    play.removeAttribute('id');
    play.className = 'title3d-play';
    play.type = 'button';
    play.textContent = INTRO_TEXT.play;
    // INTRO POLISH: one short warm line above Play says what the game is.
    const tag = document.createElement('div');
    tag.className = 'title3d-tag';
    tag.textContent = INTRO_TEXT.titleTag;
    const cover = document.createElement('div');
    cover.className = 'title3d-cover';
    root.append(tag, play, cover);
    parent.appendChild(root);
    let gameIn = ready === undefined;
    ready?.then(() => (gameIn = true), () => undefined); // a failed load shows the error card (boot3d.ts)

    const own: { dispose(): void }[] = [];
    const ownMat = <T extends THREE.Material>(m: T): T => (own.push(m), m);
    const ownGeo = <T extends THREE.BufferGeometry>(g: T): T => (own.push(g), g);

    // Scene: blue night, a cool moon rim from behind, warm candles in front.
    const scene = new THREE.Scene();
    // The phone picture leaves the canvas clear: the night valley behind it is the root's CSS picture (title3d.css). Wide has its own street.
    const wideSky = new THREE.Color('#141a33');
    scene.fog = new THREE.Fog('#141a33', 14, 30);
    scene.add(new THREE.HemisphereLight('#5d6cb0', '#2a1a24', 1.1));
    const moon = new THREE.DirectionalLight('#8ea4ff', 1.4);
    moon.position.set(4, 6, -5);
    scene.add(moon);
    const key = new THREE.DirectionalLight('#ffd9a0', 1.3); // warm key from the front top-left (the house light)
    key.position.set(-3, 5, 6);
    scene.add(key);

    // Plank stage: a round dark rim with warm planks on top and a soft shadow under the barrel.
    const stage = new THREE.Group();
    scene.add(stage);
    stage.add(new THREE.Mesh(ownGeo(new THREE.CylinderGeometry(1.75, 1.85, 0.22, 20)), ownMat(new THREE.MeshStandardMaterial({ color: hex('walnut'), roughness: 0.9 }))));
    stage.children[0]!.position.y = -0.11;
    const plankGeo = ownGeo(new THREE.BoxGeometry(0.42, 0.06, 3.1));
    const plankMats = (['oak', 'clay', 'oak', 'rust'] as const).map((n) => ownMat(new THREE.MeshStandardMaterial({ color: hex(n), roughness: 0.85 })));
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 0.44;
      const len = 2 * Math.sqrt(Math.max(0, 1.62 ** 2 - x * x));
      const pl = new THREE.Mesh(plankGeo, plankMats[i % plankMats.length]);
      pl.scale.z = len / 3.1;
      pl.position.set(x, 0.03, 0);
      stage.add(pl);
    }
    const shadow = new THREE.Mesh(ownGeo(new THREE.CircleGeometry(0.75, 20)), ownMat(new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.35, depthWrite: false })));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.065;
    stage.add(shadow);

    // The PocketBarrel barrel (the shared furniture barrel) beside the doll; the guide frog sits on it (introCast3d.ts).
    const spin = new THREE.Group();
    spin.position.copy(BARREL_AT);
    spin.rotation.y = 0.5;
    scene.add(spin);
    const keg = barrel(spin, 0, 0, 0, BARREL_S);
    shadow.position.set(BARREL_AT.x, 0.065, BARREL_AT.z);
    shadow.scale.setScalar(0.6);
    const take = introTake(pageSearch());
    const cast = createIntroCast(scene, take, introFrogStyle(pageSearch()));
    // The candlelit tavern front behind the stage, two lantern posts, and snow (winter) or embers (introSet3d.ts).
    const facade = introFacade(scene);
    own.push(facade);
    const flurry = introFlurry(scene, new Date().getMonth());
    own.push(flurry);
    const tipLight = take === 'lantern' ? new THREE.PointLight(hex('gold'), 3, 4, 1.5) : null;
    if (tipLight) scene.add(tipLight);
    const tipAt = new THREE.Vector3();

    // Two candles on the stage edge: wax, a flame, a warm point light each (flicker below).
    const flames: { mesh: THREE.Mesh; light: THREE.PointLight; phase: number }[] = [];
    const wax = ownMat(new THREE.MeshStandardMaterial({ color: hex('cream'), roughness: 0.7 }));
    const waxGeo = ownGeo(new THREE.CylinderGeometry(0.08, 0.09, 0.42, 8));
    for (const [x, z, s] of [[-1.35, 0.8, 1], [1.4, 0.6, 0.75]] as const) {
      const w = new THREE.Mesh(waxGeo, wax);
      w.scale.y = s;
      w.position.set(x, 0.06 + 0.21 * s, z);
      const f = flameMesh(0.11); // the chunky layered flame (fx/flame3d.ts), base on the wick
      f.position.set(x, 0.06 + 0.42 * s, z);
      const l = new THREE.PointLight(hex('gold'), 4.5, 7, 1.4);
      l.position.set(x, 0.06 + 0.42 * s + 0.35, z + 0.2);
      scene.add(w, f, l);
      flames.push({ mesh: f, light: l, phase: x });
    }

    // Stars: a few hundred points far behind.
    const starPos = new Float32Array(240 * 3);
    let seed = 11;
    const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 240; i++) starPos.set([(rnd() - 0.5) * 40, rnd() * 18 - 3, -12 - rnd() * 8], i * 3);
    const starGeo = ownGeo(new THREE.BufferGeometry());
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const stars = new THREE.Points(starGeo, ownMat(new THREE.PointsMaterial({ color: hex('butter'), size: 2, sizeAttenuation: false, fog: false })));
    scene.add(stars);

    // INTRO POLISH (ui 15 Dec): a candlelit town behind the stage: two dark gabled houses with warm windows (unlit basic materials, no
    // lights, no fog on the glass) so the title reads as an evening in the tavern street, not an empty night. Cheap: 4 meshes + glass.
    const houseMat = ownMat(new THREE.MeshStandardMaterial({ color: '#2a2238', roughness: 1 }));
    const roofMat = ownMat(new THREE.MeshStandardMaterial({ color: '#3e2731', roughness: 1 }));
    const glassMat = ownMat(new THREE.MeshBasicMaterial({ color: hex('orange'), fog: false }));
    const glowMat = ownMat(new THREE.MeshBasicMaterial({ color: hex('gold'), fog: false, transparent: true, opacity: 0.18, depthWrite: false }));
    const houseGeo = ownGeo(new THREE.BoxGeometry(3, 2.4, 1.6));
    // A 3-sided cylinder laid along x with its apex up = a gable roof (base 2.2 deep, overhangs the 1.6 deep house).
    const roofGeo = ownGeo(new THREE.CylinderGeometry(1.25, 1.25, 3.3, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2));
    const paneGeo = ownGeo(new THREE.PlaneGeometry(0.46, 0.58));
    const glowGeo = ownGeo(new THREE.PlaneGeometry(0.9, 1));
    const neighbours: THREE.Group[] = [];
    // INTRO CAST 18 Dec: they now stand beside the tavern front (introSet3d.ts) as its dark neighbours, one street.
    for (const [x, z, s] of [[-3.5, -5.1, 0.68], [3.6, -5.3, 0.78]] as const) {
      const house = new THREE.Group();
      house.position.set(x, -0.2, z);
      house.scale.setScalar(s);
      const body = new THREE.Mesh(houseGeo, houseMat);
      body.position.y = 1.2;
      const roof = new THREE.Mesh(roofGeo, roofMat);
      roof.scale.y = 0.6; // apex 0.75 above, base 0.375 below its centre
      roof.position.y = 2.4 + 0.375;
      house.add(body, roof);
      for (const [wx, wy] of [[-0.75, 1.5], [0.75, 1.5], [0.75, 0.55]] as const) {
        const glow = new THREE.Mesh(glowGeo, glowMat);
        glow.position.set(wx, wy, 0.81);
        const pane = new THREE.Mesh(paneGeo, glassMat);
        pane.position.set(wx, wy, 0.82);
        house.add(glow, pane);
      }
      scene.add(house);
      neighbours.push(house);
    }

    // The logo above the barrel.
    const logo = createLogo3d(0.12);
    own.push(logo);
    logo.group.position.set(0, 4.35, 0.2);
    scene.add(logo.group);

    // Coins for the play-out (one InstancedMesh, hidden until Play).
    const coinGeo = ownGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.035, 12));
    const coinMat = ownMat(new THREE.MeshStandardMaterial({ color: hex('gold'), metalness: 0.6, roughness: 0.35, emissive: new THREE.Color(hex('orange')), emissiveIntensity: 0.2 }));
    const coins = new THREE.InstancedMesh(coinGeo, coinMat, COINS);
    coins.visible = false;
    coins.frustumCulled = false;
    own.push(coins);
    scene.add(coins);
    const cs = Array.from({ length: COINS }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), delay: 0 }));

    // Camera: fit the stage + logo into the screen (phone portrait: the content sits higher, the Play button goes below).
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);
    const home = new THREE.Vector3();
    const look = new THREE.Vector3();
    let street: ReturnType<typeof introStreet> | null = null;
    let wide = false;
    const setWide = (on: boolean): void => {
      wide = on;
      if (on && !street) own.push((street = introStreet(scene, snowMonth(new Date().getMonth()))));
      street?.setVisible(on);
      scene.background = on ? wideSky : null;
      facade.setWide(on);
      stars.visible = !on;
      for (const n of neighbours) n.visible = !on;
      (scene.fog as THREE.Fog).color.set(on ? STREET_HAZE : '#141a33');
      (scene.fog as THREE.Fog).far = on ? 52 : 30;
      logo.group.position.set(on ? WIDE.logoX : 0, on ? WIDE.logoY : 4.35, 0.2);
      logo.group.rotation.y = on ? WIDE.logoTurn : 0; // toward the camera, so the letters keep even sides
      logo.group.scale.setScalar(on ? WIDE.logoS : 1);
      root.classList.toggle('wide', on);
      if (!on) flurry.setWide(false, 0, 0);
    };
    /** Play and its line stand under the logo (wide): the logo's foot on the screen, in px. */
    const placeButtons = (w: number, h: number): void => {
      camera.updateMatrixWorld();
      const foot = new THREE.Vector3(WIDE.logoX, WIDE.logoY - (LOGO_VOXELS.h / 2 + 0.5) * 0.12 * WIDE.logoS, 0.2).project(camera);
      root.style.setProperty('--title-x', `${Math.round(((foot.x + 1) / 2) * w)}px`);
      root.style.setProperty('--title-y', `${Math.round(((1 - foot.y) / 2) * h)}px`);
    };
    const fit = (): void => {
      const w = innerWidth;
      const h = innerHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const nowWide = camera.aspect >= WIDE_ASPECT;
      if (nowWide !== wide) setWide(nowWide);
      if (wide) {
        const d = Math.max(WIDE.h / 2 / t, WIDE.w / 2 / (t * camera.aspect));
        look.set(WIDE.x, WIDE.y, 0);
        home.set(WIDE.x, look.y + d * WIDE.tilt, d);
        if (state !== 'out') {
          camera.position.copy(home);
          camera.lookAt(look);
          placeButtons(w, h);
        }
        flurry.setWide(true, WIDE.x, d * t * camera.aspect);
        return;
      }
      const needW = 4.8;
      const needH = 6.3;
      const d = Math.max(needH / 2 / t / 0.78, needW / 2 / (t * camera.aspect));
      const visH = 2 * d * t;
      look.set(0, 2.3 - visH * 0.05, 0); // content in the upper part, the Play button below
      home.set(0, look.y + d * 0.28, d);
      if (state !== 'out') camera.position.copy(home);
      camera.lookAt(look);
    };
    let state: 'intro' | 'idle' | 'out' = 'intro';
    if (splash) {
      logo.settle();
      for (let i = 0; i < 20; i++) cast.update(0.05, 0, true); // the dolls stand in their pose, as in the start picture
    }
    fit();
    // The start picture is made from this very scene (tools/title-poster.mjs, ?poster on a local host).
    if (new URLSearchParams(pageSearch()).has('poster')) Object.assign(window, { titlePoster: { scene, camera, renderer, logo } });
    addEventListener('resize', fit);

    // FRAME CAP (core/framePace.ts): a phone of 120 Hz draws the title 60 times a second, like the game. The first frame is always due.
    const capped = matchMedia('(pointer: coarse)').matches;
    let last = performance.now() - 20;
    let t = 0;
    let outAt = 0;
    /** Play came before the game's code: the title waits, and ends the moment the code is in. */
    let held = false;
    let raf = 0;
    let finished = false;

    const finish = (): void => {
      if (finished || !gameIn) return;
      finished = true;
      cancelAnimationFrame(raf);
      removeEventListener('resize', fit);
      removeEventListener('keydown', onKey);
      root.removeEventListener('pointerdown', onPress);
      // Free every GPU resource of this screen; the kit materials of the barrel stay cached for the game.
      keg.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      cast.dispose();
      for (const o of own) o.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
      play.remove();
      // Building the first room takes a slow phone seconds, and a busy page draws nothing new. So the start picture of this same scene comes
      // back, with the dots and a line: at once when Play came early (nothing changes in view), else from under the warm cover of the play-out,
      // and only when the wait is long enough to notice (.late, the cover's own delay). titleGone() takes it all away.
      root.classList.add('gone');
      if (splash) {
        splash.querySelector('.title3d-dots')?.remove();
        splash.style.zIndex = '0'; // under the title's own cover, dots and line
        root.prepend(splash);
      }
      if (!held) {
        cover.style.opacity = '';
        cover.classList.add('on');
        showWaiting(true);
      }
      holdPicture(root, parent, cover);
      setTimeout(resolve, SETTLE_MS);
    };

    /** The dots and a quiet line where Play was; `late` = they come up only when the wait is long enough to notice. */
    const showWaiting = (late: boolean): void => {
      const dots = waitDots();
      tag.textContent = INTRO_TEXT.opening;
      tag.setAttribute('role', 'status');
      tag.classList.remove('gone');
      root.append(dots, tag);
      if (late) for (const e of [dots, tag]) e.classList.add('late'); // the browser runs this by itself, also while the page is busy
    };

    const startOut = (): void => {
      if (state === 'out') return;
      state = 'out';
      outAt = t;
      logo.finish();
      play.disabled = true;
      play.classList.add('pressed');
      tag.classList.add('gone');
      titleSound.coinBurst();
      cast.celebrate();
      titleSound.frog();
      if (!gameIn) {
        held = true;
        showWaiting(false);
      }
      // INTRO POLISH: reduced motion = no hop, no coins, no camera flight: the warm cover fades straight into the game.
      if (reducedMotion() && !held) return finish();
      if (reducedMotion()) return;
      coins.visible = true;
      cs.forEach((c, i) => {
        const a = (i / COINS) * Math.PI * 2 + rnd() * 0.4;
        const out = 0.6 + rnd() * 1.4;
        c.p.set(BARREL_AT.x + Math.cos(a) * 0.15, BARREL_AT.y + 1.0, BARREL_AT.z + Math.sin(a) * 0.15);
        c.v.set(Math.cos(a) * out, 3.6 + rnd() * 2.4, Math.sin(a) * out + 0.4);
        c.r.set(rnd() * 6, rnd() * 6, rnd() * 6);
        c.w.set(rnd() * 14 - 7, rnd() * 10 - 5, rnd() * 14 - 7);
        c.delay = (i % 10) * 0.025;
      });
    };

    const onPress = (e: PointerEvent): void => {
      if (e.target === play) return;
      if (state === 'out') finish();
      else if (state === 'intro') {
        logo.finish();
        state = 'idle';
      }
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (state === 'out') finish();
        else startOut();
      } else if (e.key === 'Escape' && state === 'out') finish();
    };
    play.addEventListener('click', startOut);
    root.addEventListener('pointerdown', onPress);
    addEventListener('keydown', onKey);
    play.focus({ preventScroll: true });

    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    const ease = (k: number): number => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
    const target = new THREE.Vector3(0.25, 1.5, 0.9);
    // Reused every frame of the play-out (no per-frame allocation: 30 coins + camera maths used to make ~35 objects a frame).
    const hidden = new THREE.Vector3(0.001, 0.001, 0.001);
    const camTo = target.clone().add(new THREE.Vector3(0, 0.25, 1.2));
    const lookAt = new THREE.Vector3();

    const frame = (now: number): void => {
      raf = requestAnimationFrame(frame);
      if (capped && !frameDue(now, last)) return;
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      t += dt;
      if (state === 'intro' && t > 1.6) state = 'idle';
      const still = reducedMotion();
      cast.update(dt, t, still);
      flurry.update(dt, still);
      facade.update(t);
      if (tipLight && cast.tip(tipAt)) tipLight.position.copy(tipAt);
      logo.update(t);
      for (const f of flames) {
        const k = 0.85 + Math.sin(t * 9 + f.phase) * 0.08 + Math.sin(t * 23 + f.phase * 3) * 0.06;
        f.light.intensity = 4.5 * k;
        f.mesh.scale.set(1, k, 1);
      }
      if (state === 'out') {
        const o = t - outAt;
        // The barrel hops: squash, pop up, land.
        const hop = o < 0.12 ? -o * 0.8 : Math.max(0, Math.sin(((o - 0.12) / 0.4) * Math.PI)) * 0.35 * (o < 0.52 ? 1 : 0);
        keg.position.y = Math.max(0, hop);
        keg.scale.set(BARREL_S * (o < 0.12 ? 1 + o : 1), BARREL_S * (o < 0.12 ? 1 - o * 1.2 : 1), BARREL_S * (o < 0.12 ? 1 + o : 1)); // its own size (was 1.6: it swallowed the frog)
        spin.rotation.y = 0.5 + Math.min(1, o / 0.6) * Math.PI * 2;
        cs.forEach((c, i) => {
          const ct = o - c.delay;
          if (ct > 0) {
            c.v.y -= GRAVITY * dt;
            c.p.addScaledVector(c.v, dt);
            if (c.p.y < 0.08 && c.v.y < 0 && Math.hypot(c.p.x, c.p.z) < 1.7) {
              c.p.y = 0.08;
              c.v.y *= -0.35;
              c.v.x *= 0.6;
              c.v.z *= 0.6;
            }
            c.r.x += c.w.x * dt;
            c.r.y += c.w.y * dt;
            c.r.z += c.w.z * dt;
          }
          q.setFromEuler(c.r);
          m.compose(c.p, q, ct > 0 ? one : hidden);
          coins.setMatrixAt(i, m);
        });
        coins.instanceMatrix.needsUpdate = true;
        if (held) {
          renderer.render(scene, camera);
          return finish(); // waits by itself until the game's code is in
        }
        // Camera eases into the barrel; the warm cover fades in.
        const k = ease(Math.min(1, o / PLAYOUT_S));
        camera.position.lerpVectors(home, camTo, k);
        camera.lookAt(lookAt.copy(look).lerp(target, k));
        cover.style.opacity = String(Math.min(1, Math.max(0, (o - FADE_FROM_S) / (PLAYOUT_S - FADE_FROM_S))));
        if (o >= PLAYOUT_S) {
          renderer.render(scene, camera);
          finish();
          return;
        }
      }
      renderer.render(scene, camera);
    };
    frame(performance.now());
    // The first picture is drawn: fade in over the start picture, then take that away.
    if (splash) {
      requestAnimationFrame(() => {
        root.classList.remove('coming');
        setTimeout(() => splash.remove(), POSTER_FADE_MS);
      });
    }
  });
}

/** Three breathing candle dots where Play was (the same as in three.html's start picture). */
function waitDots(): HTMLElement {
  const dots = document.createElement('div');
  dots.className = 'title3d-dots';
  dots.setAttribute('aria-hidden', 'true');
  dots.append(document.createElement('i'), document.createElement('i'), document.createElement('i'));
  return dots;
}
