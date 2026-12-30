// 3D TITLE SCREEN (artist 29 Nov; INTRO CAST artist 18 Dec): a game doll greets you on a plank stage in front of a candlelit
// timber tavern (introCast3d.ts: the keeper waves and raises a mug, the guide frog sits on the PocketBarrel barrel), lantern posts,
// snow in winter or rising embers, the chunky voxel logo (logo3d.ts) dropping in, a Play button. Play = the barrel hops, coins tumble out and the camera
// eases into the barrel while a warm fade covers the screen; then the game boots (tavern or character maker). Any tap during the
// drop-in finishes it; any tap during the play-out skips to the end. Own small renderer, fully freed before the game's own.
// No game rules. Skipped with ?notitle or ?e2e.
import * as THREE from 'three';
import { hex, reducedMotion } from '../kit.ts';
import { flameMesh } from '../fx/flame3d.ts';
import { tappedCask } from '../models/caskCraft.ts';
import { INTRO_TEXT } from './introText.ts';
import { createLogo3d, LOGO_VOXELS } from './logo3d.ts';
import { BARREL_AT, BARREL_S, createIntroCast, introTake } from './introCast3d.ts';
import { introFlurry, introGround } from './introSet3d.ts';
import { titleSound } from './titleSound.ts';
import './title3d.css';
import { pageSearch } from '../../api/pageQuery.ts';
import { frameDue } from '../core/framePace.ts';

const COINS = 30;
const PLAYOUT_S = 1.45;
const FADE_FROM_S = 0.75;
/** How much the picture has grown when the play-out ends. */
const ZOOM = 1.6;
/** The last picture of the title stays while the game builds its first one (titleGone); after this long it goes anyway, ms. */
const STAY_MAX_MS = 8000;
/** One frame for the browser to put that last picture up before the game's start keeps it busy, ms. */
const SETTLE_MS = 50;
const GONE_FADE_MS = 300;
/** The start picture of three.html stays under the title this long while the title fades in over it (title3d.css .coming). */
const POSTER_FADE_MS = 300;
const GRAVITY = 9.8;
/** WIDE SCREENS (owner 23 Dec: "only phone sized on a PC"): from this width / height on the title fills the screen: logo and Play
 *  on the left, the doll and the frog big on the right. Narrower = the phone picture, unchanged. */
const WIDE_ASPECT = 1.25;
/** The wide picture in world units: what must fit, where it is centred, and the logo's place and size. */
const WIDE = { w: 9.6, h: 5.6, x: -2.25, y: 1.74, tilt: 0.075, logoX: -4.55, logoY: 3.14, logoS: 1.02, logoTurn: 0.14 } as const;

/** The phone's logo stands high enough to show the castle between it and the dolls. */
const TALL_LOGO_Y = 4.85;
/** How far the phone's camera looks down (rise per unit of distance): low, so the cobbles under their feet run on into the photo's. */
const TALL_TILT = 0.09;
/** The cask's tap points a little past the camera. */
const CASK_TURN = -0.35;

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

    // The canvas stays clear: behind it stands a photo of the town in the game itself, castle and all (three.html .title3d, tools/title-town.mjs).
    // The doll, the frog's cask and a lantern stand on the cobbles of that photo (owner 30 Dec: their round plank stage did not match), in its light:
    // a blue evening, the moon from behind, a soft warm key from the windows.
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#a9b4e6', '#4c4654', 1.5));
    const moon = new THREE.DirectionalLight('#9fb2ff', 1.5);
    moon.position.set(4, 6, -5);
    scene.add(moon);
    const key = new THREE.DirectionalLight('#ffe6c4', 1.25);
    key.position.set(-3, 5, 6);
    scene.add(key);

    // The tavern's own cask (models/caskCraft.ts) beside the doll; the guide frog sits on it (introCast3d.ts).
    const spin = new THREE.Group();
    spin.position.copy(BARREL_AT);
    spin.rotation.y = CASK_TURN;
    scene.add(spin);
    const keg = new THREE.Group();
    keg.scale.setScalar(BARREL_S);
    tappedCask(keg);
    spin.add(keg);
    const take = introTake(pageSearch());
    const cast = createIntroCast(scene, take);
    // Their shadows on the cobbles, the lantern with its light, and snow (winter) or embers (introSet3d.ts).
    const ground = introGround(scene);
    own.push(ground);
    const flurry = introFlurry(scene, new Date().getMonth());
    own.push(flurry);
    const tipLight = take === 'lantern' ? new THREE.PointLight(hex('gold'), 3, 4, 1.5) : null;
    if (tipLight) scene.add(tipLight);
    const tipAt = new THREE.Vector3();

    // The logo above the barrel.
    const logo = createLogo3d(0.12);
    own.push(logo);
    logo.group.position.set(0, TALL_LOGO_Y, 0.2);
    scene.add(logo.group);

    let seed = 11;
    const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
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
    let wide = false;
    const setWide = (on: boolean): void => {
      wide = on;
      logo.group.position.set(on ? WIDE.logoX : 0, on ? WIDE.logoY : TALL_LOGO_Y, 0.2);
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
      home.set(0, look.y + d * TALL_TILT, d);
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
      root.style.transform = '';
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
      ground.update(t);
      if (tipLight && cast.tip(tipAt)) tipLight.position.copy(tipAt);
      logo.update(t);
      if (state === 'out') {
        const o = t - outAt;
        // The barrel hops: squash, pop up, land.
        const hop = o < 0.12 ? -o * 0.8 : Math.max(0, Math.sin(((o - 0.12) / 0.4) * Math.PI)) * 0.35 * (o < 0.52 ? 1 : 0);
        keg.position.y = Math.max(0, hop);
        keg.scale.set(BARREL_S * (o < 0.12 ? 1 + o : 1), BARREL_S * (o < 0.12 ? 1 - o * 1.2 : 1), BARREL_S * (o < 0.12 ? 1 + o : 1)); // its own size (was 1.6: it swallowed the frog)
        spin.rotation.y = CASK_TURN + Math.min(1, o / 0.6) * Math.PI * 2;
        cs.forEach((c, i) => {
          const ct = o - c.delay;
          if (ct > 0) {
            c.v.y -= GRAVITY * dt;
            c.p.addScaledVector(c.v, dt);
            if (c.p.y < 0.08 && c.v.y < 0) {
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
        // The whole picture grows toward the barrel, dolls and photo together (30 Dec: the camera flew on its own while the photo stood still,
        // so the dolls and the lantern came off the ground); the warm cover fades in.
        const k = ease(Math.min(1, o / PLAYOUT_S));
        if (!root.style.transformOrigin) {
          target.project(camera);
          root.style.transformOrigin = `${(target.x + 1) * 50}% ${(1 - target.y) * 50}%`;
        }
        root.style.transform = `scale(${1 + k * ZOOM})`;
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
