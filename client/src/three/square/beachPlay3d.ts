import type { CameraRig } from '../core/cameraRig.ts';
import { cameraOffset, followTarget, FOLLOW_DEADZONE } from '../core/isoCamera.ts';
import { smoothDamp, FOLLOW_SMOOTH_S } from '../core/mouseFeel.ts';
import { createSnowfall3d } from '../realm/snowfall3d.ts';
import { prefersReducedMotion } from '../core/drawer3d.ts';
import { readEffects } from '../core/particles3d.ts';
import * as THREE from 'three';
import { pageSearch } from '../../api/pageQuery.ts';
import { beachTide, seasonForceFrom, seasonLookAt, getMaterialType, stormBottleProgress, type GameAPI } from '@pixel-hotel/shared';
import { gainIconUrl } from '../../ui/itemIcon.ts';
import { registerBeachGate } from '../../api/beachGate.ts';
import { el, textButton } from '../../ui/dom.ts';
import { Character } from '../character.ts';
import { U, hex, reducedMotion } from '../kit.ts';
import type { Look } from '../people/look3d.ts';
import { roleLook } from '../people/roles3d.ts';
import { createBeachScene, stormLight, stormPier } from './beachScene3d.ts';
import { beachLight } from './beachDress3d.ts';
import { openBeachTrade } from './beachTrade.ts';
import { beachRoute, beachStep, EAST_COAST, throughArch, tideSpots, type Spot } from './beachMove.ts';
import { createSnowLookout, lookoutPile, lookoutStand } from './snowLookout3d.ts';
import { townHour, townTarget } from './townNight3d.ts';
import { beachInput } from './beachMove3d.ts';
import { TOWN_SHORE, waveAt } from './shoreWave.ts';
import { COAST_LIGHT, COAST_SHORE } from './beachCoast3d.ts';
import { coastLean, KEEPER_AT, KEEPER_TALK, keeperLine, LIGHT_LOOK, lighthouseLine, onLighthouse } from './beachKeeper.ts';
import { audio3d } from '../audio/audio3d.ts';
import './beachPlay.css';

const counter = [7, -1] as const;
const steps = { shore: stormPier, lighthouse: stormLight };
const hints = {
  shore: 'Tap the storm bottle on the pier.',
  lighthouse: 'Light the striped tower. Tap the gold star.',
  nella: 'Beacon lit! Bring Nella a shell and driftwood.',
  done: 'Watch the waves: they wash treasures up the sand.',
};
const speed = 5;

/** How near (in tiles) a find is taken by walking over it; the gate allows under 1. */
const WALK_OVER = 0.8;

export function playBeach(panel: HTMLElement, api: GameAPI, look: Look, leave: () => void, tavern?: () => void, bagChanged?: () => void) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(hex('sky'));
  const season = seasonLookAt(Date.now(), seasonForceFrom(pageSearch()));
  const world = createBeachScene(scene, (season?.snow ?? 0) > 0);
  const lookout = createSnowLookout(scene, !!season?.snow);
  const snow = season?.snow ? createSnowfall3d(scene) : null;
  snow?.setOn(readEffects() === 'full' && !prefersReducedMotion());
  // The stage's outdoor rig (day and night, sun from the top-left with soft shadows), so the beach matches the square and the park.
  const sun = new THREE.DirectionalLight();
  sun.position.set(-14, 24, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, far: 80 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  const hemi = new THREE.HemisphereLight();
  // Warm lamp pools at night: the boardwalk gate, Nella's stall and the pier lanterns.
  const lamps = ([[0, 3, -6], [7, 2.6, -2.2], [-4, 1.8, 6.4]] as const).map(([x, y, z]) => {
    const l = new THREE.PointLight(hex('orange'), 0, 9, 1.6);
    l.position.set(x, y, z);
    return l;
  });
  scene.add(sun, hemi, ...lamps);
  let night: boolean | null = null;
  let litExposure = 0;
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 150);
  const player = new Character(look, { x: 0, y: -4.5 * U }, speed * U);
  const nella = new Character(roleLook('fisher'), { x: 7 * U, y: -2 * U }, 0);
  // BIG-BEACH-2 slice 2: Hobb the lighthouse keeper, a shore regular by the stepping stones (words only: no shop, no rewards).
  const keeper = new Character({ ...roleLook('mason'), topColor: roleLook('fisher').topColor }, { x: KEEPER_AT[0] * U, y: KEEPER_AT[1] * U }, 0);
  const keeperRest = Math.PI * 0.3; // looking out over the water, half toward the camera
  keeper.face(keeperRest);
  let keeperSaid = 0, keeperWaved = false, keeperTurnBack = 0;
  scene.add(player.root, nella.root, keeper.root);
  const deck = el('div', 'shore-deck');
  const bar = el('div', 'shore-bar');
  const title = el('div', 'shore-title');
  const clock = el('span', 'shore-clock');
  title.append(el('strong', '', 'South Beach'), clock);
  bar.append(title, textButton('Castle Square', leave, 'shore-back'));
  const note = el('div', 'shore-note', 'Watch the waves: they wash treasures up the sand.');
  note.setAttribute('role', 'status');
  const markers = el('div', 'shore-markers');
  const trade = textButton('Nella \u00b7 Swap', () => visit(), 'shore-nella');
  const foot = el('div', 'shore-foot');
  foot.append(note);
  panel.replaceChildren(deck, markers, trade, bar, foot);
  let live = true;
  let busy = false;
  let trading: (() => void) | null = null;
  const spotted = new Set<number>();
  // Walk-over pickup: the find in the air to the bag, and the ones already tried (until you step away).
  let grabbing: number | null = null;
  const tried = new Set<number>();
  let finds: readonly Spot[] = [];
  let tide: ReturnType<typeof beachTide> | undefined;
  let request = 0;
  let lastWave: number | null = null;
  let stage: ReturnType<typeof stormBottleProgress> | undefined;
  let second = -1;
  let tiles: { spot: Spot; button: HTMLElement }[] = [];
  const distance = ([x,z]: Spot) => Math.hypot(player.pos.x / U - x, player.pos.y / U - z);
  const release = registerBeachGate(api, id => {
    if (!live || !tide) return false;
    if (id.startsWith('beach:swap:')) return !!trading && distance(counter) < 1;
    if (id.startsWith('beach:storm:')) return busy && (stage === 'shore' || stage === 'lighthouse')
      && id === 'beach:storm:' + stage && distance(steps[stage]) < 1;
    return tide.slots.some(i => i === grabbing && id === 'beach:take:' + tide!.id + ':' + i && distance(finds[i]!) < 1);
  });

  const here = (): Spot => [player.pos.x / U, player.pos.y / U];
  function walk(to: Spot, done?: () => void) {
    if (!live || busy || trading) return;
    const path = beachRoute(here(), to);
    if (!path.length) return;
    controls.reset();
    player.walk([player.pos, ...path.map(([x,z]) => ({ x: x * U, y: z * U }))], done);
  }
  function follow(step: keyof typeof steps) {
    if (step !== stage) return;
    walk(steps[step], async () => {
      if (!live || step !== stage) return;
      busy = true;
      const result = await api.craft('beach:storm:' + step).catch(() => null);
      if (!live) return;
      busy = false;
      if (result) { player.gesture('cheer', 460); bagChanged?.(); }
      else note.textContent = 'Try the marked spot again.';
      void refresh();
    });
  }
  function visit() {
    walk(counter, () => {
      player.face(Math.PI);
      nella.gesture('wave', 800);
      trading = openBeachTrade(panel, api, () => {
        bagChanged?.();
        note.textContent = 'New item in your bag.';
        void refresh();
      }, () => { trading = null; }, tavern);
    });
  }
  function collect(i: number) {
    if (!tide || !spotted.has(i) || !tide.slots.includes(i)) return;
    tried.delete(i); // A tap tries again, also when you already stand on it.
    walk(finds[i]!);
  }
  /** Walking over a find takes it, like a block's drop: no stop, no tap. */
  function grab(i: number) {
    const wave = tide!;
    const item = wave.items[i]!;
    const from = tiles.find(m => m.button.dataset.slot === String(i))?.button.getBoundingClientRect();
    grabbing = i;
    tried.add(i);
    void api.craft('beach:take:' + wave.id + ':' + i).then(result => {
      if (!live) return;
      note.textContent = result ? '+1 ' + getMaterialType(item).name + ' in your bag'
        : Date.now() >= wave.nextAt ? 'New tide! Pick a fresh find.' : 'Make room in your bag and try again.';
      if (!result) return;
      if (!player.walking) player.gesture('cheer', 460);
      if (from) flyToBag(item, from);
      bagChanged?.();
    }).catch(() => { note.textContent = 'Could not collect this find.'; }).finally(() => {
      grabbing = null;
      if (live) void refresh();
    });
  }
  function flyToBag(item: string, from: DOMRect) {
    const to = document.querySelector('.hotbar-bag')?.getBoundingClientRect();
    if (!to?.width || reducedMotion()) return;
    const img = el('img');
    img.src = gainIconUrl(item);
    img.alt = '';
    img.style.cssText = 'position:fixed;left:0;top:0;width:32px;height:32px;pointer-events:none;z-index:50';
    document.body.append(img);
    const at = (x: number, y: number, k: number) => ({ transform: `translate(${Math.round(x - 16)}px, ${Math.round(y - 16)}px) scale(${k})` });
    const x = from.x + from.width / 2, y = from.y + from.height / 2;
    const bx = to.x + to.width / 2, by = to.y + to.height / 2;
    img.animate([at(x, y, 1), at((x + bx) / 2, Math.min(y, by) - 60, 1.2), at(bx, by, 0.7)], { duration: 450, easing: 'ease-in' })
      .onfinish = () => img.remove();
  }
  async function refresh() {
    const current = ++request;
    try {
      const p = await api.getPlayer();
      if (!live || current !== request) return;
      lookout?.wardrobe(p, player.look.hat);
      const next = stormBottleProgress(p.seen);
      if (stage !== next) note.textContent = next === 'done' && stage === 'nella' ? 'Beacon bottle packed for home!' : hints[next];
      stage = next;
      world.storm(stage === 'shore', stage === 'nella' || stage === 'done');
      const waveNow = beachTide(p.seen, Date.now());
      if (waveNow.id !== tide?.id) { spotted.clear(); tried.clear(); }
      tide = waveNow;
      second = -1;
      const wave = tide;
      finds = tideSpots(wave.id);
      world.finds(wave, finds);
      tiles = wave.slots.map(i => {
        const item = wave.items[i]!;
        const b = el('button', 'shore-find');
        b.type = 'button';
        b.addEventListener('click', () => collect(i));
        b.hidden = true;
        b.dataset.slot = String(i);
        // Already washed up when the shore loads (or this tide's earlier waves): shown at once, no 'Washed up' line.
        const phase = world.findPhase(i);
        if (phase === 'washed' || phase === 'resting') spotted.add(i);
        b.setAttribute('aria-label', 'Pick up ' + getMaterialType(item).name);
        return { button: b, spot: finds[i]! };
      });
      if (stage === 'shore' || stage === 'lighthouse') {
        const step = stage;
        const b = textButton(step === 'shore' ? '' : '✦', () => follow(step), 'shore-clue shore-' + step);
        b.setAttribute('aria-label', step === 'shore' ? 'Read storm bottle' : 'Light the lighthouse');
        tiles.push({ button: b, spot: steps[step] });
      }
      markers.replaceChildren(...tiles.map(m => m.button));
    } catch {
      if (live && current === request) note.textContent = 'Could not load the shore. Revisit South Beach.';
    }
  }
  void refresh();
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const pos = new THREE.Vector3();
  const controls = beachInput(deck, () => live && !panel.inert && !busy && !trading, e => {
    const r = deck.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1, 1-(e.clientY-r.top)/r.height*2), camera);
    if (!ray.ray.intersectPlane(ground, pos)) return;
    if (lookout?.hit(ray, pos)) {
      const build = () => {
        if (!live || busy || trading || distance(lookoutStand) > 1) return;
        player.face(Math.atan2(lookoutPile[0] - player.pos.x / U, lookoutPile[1] - player.pos.y / U));
        if (lookout.advance() === 'wave') {
          player.gesture('cheer', 460);
          nella.gesture('wave', 800);
        } else player.gesture('punch', 340);
      };
      if (distance(lookoutStand) < 0.75) { player.stop(); build(); }
      else walk(lookoutStand, build);
      return;
    }
    if (Math.hypot(pos.x - 7, pos.z + 3) < 2.4) return visit();
    if (ray.ray.intersectsBox(keeperBox) || Math.hypot(pos.x - KEEPER_AT[0], pos.z - KEEPER_AT[1]) < 0.9) return talkKeeper();
    if (ray.ray.intersectsBox(lightBox) || onLighthouse(pos.x, pos.z)) return lookAtLight();
    if (Math.abs(pos.x) < 1.55 && pos.z < -5.3) return walk([0,-5.7], leave);
    if (pos.z > 5.7 && pos.z < 10.6 && Math.abs(pos.x + 4) < 1) return walk([-4, pos.z]);
    walk([pos.x, pos.z]);
  });
  // Tap targets of the coast's end: the keeper (a body-sized box) and the lighthouse on its rocks (tower and lamp room).
  const keeperBox = new THREE.Box3(new THREE.Vector3(KEEPER_AT[0] - 0.45, 0, KEEPER_AT[1] - 0.45), new THREE.Vector3(KEEPER_AT[0] + 0.45, 1.9, KEEPER_AT[1] + 0.45));
  const lightBox = new THREE.Box3(new THREE.Vector3(COAST_LIGHT[0] - 1.25, 0, COAST_LIGHT[1] - 1.25), new THREE.Vector3(COAST_LIGHT[0] + 1.25, 4.7, COAST_LIGHT[1] + 1.25));
  const toward = ([x, z]: readonly [number, number]) => Math.atan2(x - player.pos.x / U, z - player.pos.y / U);
  function talkKeeper() {
    const say = () => {
      if (!live || busy || trading) return;
      player.face(toward(KEEPER_AT));
      keeper.face(Math.atan2(player.pos.x / U - KEEPER_AT[0], player.pos.y / U - KEEPER_AT[1]));
      keeper.gesture('talk', 1400);
      note.textContent = keeperLine(keeperSaid++, Math.floor(Date.now() / 86_400_000));
      keeperTurnBack = 6;
    };
    if (distance(KEEPER_AT) < 1.6) { player.stop(); say(); }
    else walk(KEEPER_TALK, say);
  }
  function lookAtLight() {
    const look = () => {
      if (!live || busy || trading) return;
      player.face(toward(COAST_LIGHT));
      note.textContent = lighthouseLine(night === true);
    };
    if (distance(LIGHT_LOOK) < 0.9) { player.stop(); look(); }
    else walk(LIGHT_LOOK, look);
  }
  const point = new THREE.Vector3();
  function project(b: HTMLElement, [x,z]: Spot, y: number) {
    point.set(x,y,z).project(camera);
    const left = (point.x + 1) * 50;
    // Never pin a hidden find or character to the edge of the screen.
    b.hidden = Math.abs(point.x) > 1 || Math.abs(point.y) > 1;
    // CALM UI 17 Dec (tester 17: the gold star stood half off the left edge): a clue button stays whole on screen (46 px + its ring).
    b.style.left = b.classList.contains('shore-clue') ? `clamp(28px, ${left}%, calc(100% - 28px))` : left + '%';
    b.style.top = (1 - point.y) * 50 + '%';
  }
  let target = { x: player.pos.x / U, z: player.pos.y / U };
  let followX = { value: target.x, vel: 0 };
  let followZ = { value: target.z, vel: 0 };
  function frame(renderer: THREE.WebGLRenderer, dt: number, t: number, rig: CameraRig, dark = false) {
    // LOOK 18 DEC (M5, tester: the beach stayed dusk-blue at ?hour=12 while the square was in daylight): the stage's toggle starts at
    // night for the indoor look; the beach follows the same clock as the square (?hour=H or the sky clock), else the toggle.
    const clockDark = townTarget(dark, townHour()).pools > 0.5;
    const exposure = renderer.toneMappingExposure;
    if (clockDark !== night || exposure !== litExposure) beachLight(scene, sun, hemi, lamps, (night = clockDark), (litExposure = exposure));
    if (panel.inert && player.walking) player.stop();
    const dir = controls.direction(rig);
    if (dir) {
      const from = here();
      const dx = dir.x * speed * dt, dz = dir.z * speed * dt;
      if (throughArch(from, dx, dz)) return leave();
      const next = beachStep(from, dx, dz);
      if (next === from) player.stop();
      else player.walk([player.pos, { x: next[0] * U, y: next[1] * U }]);
    }
    player.update(dt,t);
    if (!live) return; // A tap on the arch can close the trip on arrival.
    nella.update(dt,t);
    // He is drawn only once you are within a phone screen of him on the coast walk (x 15.5 puts him just past the right edge): before
    // that his body and shadow pass would cost about 3k triangles on the snow beach, which sits near the 110k phone cap.
    keeper.root.visible = player.pos.x / U > KEEPER_AT[0] - 7.4;
    if (keeper.root.visible) keeper.update(dt,t);
    // Hobb waves once when you first come near, and turns back to the sea a while after he has spoken.
    if (!keeperWaved && distance(KEEPER_AT) < 3.2) {
      keeperWaved = true;
      keeper.face(Math.atan2(player.pos.x / U - KEEPER_AT[0], player.pos.y / U - KEEPER_AT[1]));
      keeper.gesture('wave', 900);
      keeperTurnBack = 3;
    }
    if (keeperTurnBack > 0 && (keeperTurnBack -= dt) <= 0) keeper.face(keeperRest);
    // Keep the square camera untouched behind the beach. Only the point we follow changes.
    const town = rig.camera;
    const x = player.pos.x / U, z = player.pos.y / U;
    // Use the town projection and walking response, with a separate follow point for the beach.
    const slack = FOLLOW_DEADZONE * Math.min(1, innerWidth / innerHeight);
    target = followTarget(target, { x, z }, (town.top - town.bottom) * slack / town.zoom);
    // BIG-BEACH-2 slice 2: at the coast's east end the view leans east so the lighthouse stays whole on a phone.
    const lean = coastLean(x, z, rig.yaw, (town.right - town.left) / 2 / town.zoom);
    followX = smoothDamp(followX, target.x + lean.x, FOLLOW_SMOOTH_S, dt);
    followZ = smoothDamp(followZ, target.z + lean.z, FOLLOW_SMOOTH_S, dt);
    const offset = cameraOffset(rig.yaw);
    camera.projectionMatrix.copy(town.projectionMatrix);
    camera.projectionMatrixInverse.copy(town.projectionMatrixInverse);
    camera.quaternion.copy(town.quaternion);
    camera.position.set(followX.value + offset.x, offset.y, followZ.value + offset.z);
    camera.updateMatrixWorld();
    snow?.update(dt, t, { x, y: 0, z });
    // BIG-BEACH-1: finds wash up with the waves (not by coming near). One laid down by a wave shows its marker; it is taken by
    // walking over it once the backwash has drawn off it ('resting').
    const nowS = Date.now() / 1000;
    world.update(t, x, z, nowS);
    if (tide) for (const i of tide.slots) {
      const phase = world.findPhase(i);
      if (!spotted.has(i) && (phase === 'washed' || phase === 'resting')) {
        spotted.add(i);
        if (stage === 'done' && distance(finds[i]!) < 9 && !trading && !busy) note.textContent = 'Washed up: ' + getMaterialType(tide.items[i]!).name;
      }
      if (distance(finds[i]!) >= WALK_OVER) tried.delete(i);
      else if (grabbing === null && !busy && !trading && !panel.inert && phase === 'resting' && !tried.has(i)) grab(i);
    }
    // The surf you hear follows the shore you stand on (the coast walk has its own, slower waves).
    const shore = x > EAST_COAST.x0 ? COAST_SHORE : TOWN_SHORE;
    const surf = waveAt(shore, nowS, x);
    if (surf.k !== lastWave) {
      if (lastWave !== null && !reducedMotion()) audio3d.surf(Math.max(0, 1 - Math.max(0, shore.rest(x) - z) / 12));
      lastWave = surf.k;
    }
    renderer.render(scene,camera);
    for (const m of tiles) {
      const slot = m.button.dataset.slot;
      if (slot !== undefined && !spotted.has(Number(slot))) continue;
      project(m.button, m.spot, slot !== undefined ? 0.3 : reducedMotion() ? 0.4 : 0.4 + Math.sin(t * 3 + m.spot[0]) * 0.1);
    }
    if (distance(counter) > 5) trade.hidden = true;
    else project(trade, [7,-2], 2.35 + 26 * (town.top - town.bottom) / town.zoom / innerHeight);
    const now = Date.now();
    if (tide && second !== Math.floor(now / 1000)) {
      second = Math.floor(now / 1000);
      if (now >= tide.nextAt) void refresh();
      const left = Math.max(0, Math.ceil((tide.nextAt-now)/1000));
      clock.textContent = 'Next tide ' + Math.floor(left/60) + ':' + String(left%60).padStart(2,'0');
    }
  }
  function dispose() {
    live = false;
    controls.dispose();
    release();
    trading?.();
    player.dispose();
    nella.dispose();
    keeper.dispose();
    lookout?.dispose();
    snow?.dispose();
    world.dispose();
    scene.clear();
  }
  function resume(appearance: Look) {
    if (appearance !== player.look) player.setLook(appearance);
    void refresh();
  }
  return { frame, dispose, resume };
}
