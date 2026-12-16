import * as THREE from 'three';
import { pageSearch } from '../../api/pageQuery.ts';
import { beachTide, seasonForceFrom, seasonLookAt, getMaterialType, stormBottleProgress, type GameAPI } from '@pixel-hotel/shared';
import { registerBeachGate } from '../../api/beachGate.ts';
import { el, textButton } from '../../ui/dom.ts';
import { Character } from '../character.ts';
import { U, hex, reducedMotion } from '../kit.ts';
import type { Look } from '../people/look3d.ts';
import { roleLook } from '../people/roles3d.ts';
import { createBeachScene, stormLight, stormPier } from './beachScene3d.ts';
import { openBeachTrade } from './beachTrade.ts';
import { beachRoute, beachStep, throughArch, tideSpots, type Spot } from './beachMove.ts';
import { beachInput } from './beachMove3d.ts';
import './beachPlay.css';

const counter = [7, -1] as const;
const steps = { shore: stormPier, lighthouse: stormLight };
const hints = {
  shore: 'Tap the storm bottle on the pier.',
  lighthouse: 'Light the striped tower. Tap the gold star.',
  nella: 'Beacon lit! Bring Nella a shell and driftwood.',
  done: 'Tap a find to walk over and collect it.',
};
const speed = 5;

export function playBeach(panel: HTMLElement, api: GameAPI, look: Look, leave: () => void, tavern?: () => void) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(hex('sky'));
  const season = seasonLookAt(Date.now(), seasonForceFrom(pageSearch()));
  const world = createBeachScene(scene, (season?.snow ?? 0) > 0);
  const sun = new THREE.DirectionalLight(hex('cream'), 2);
  sun.position.set(-6, 11, 6);
  scene.add(sun, new THREE.HemisphereLight(hex('white'), hex('sand'), 1.95));
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 150);
  const player = new Character(look, { x: 0, y: -4.5 * U }, speed * U);
  const nella = new Character(roleLook('fisher'), { x: 7 * U, y: -2 * U }, 0);
  scene.add(player.root, nella.root);
  const deck = el('div', 'shore-deck');
  const bar = el('div', 'shore-bar');
  const title = el('div', 'shore-title');
  const clock = el('span', 'shore-clock');
  title.append(el('strong', '', 'South Beach'), clock);
  bar.append(title, textButton('Castle Square', leave, 'shore-back'));
  const note = el('div', 'shore-note', 'Tap a find to walk over and collect it.');
  note.setAttribute('role', 'status');
  const markers = el('div', 'shore-markers');
  const trade = textButton('Nella \u00b7 Swap', () => visit(), 'shore-nella');
  const nearest = textButton('Collect nearest', () => {
    if (!tide) return;
    const i = [...tide.slots].sort((a,b) => distance(finds[a]!) - distance(finds[b]!))[0];
    if (i !== undefined) collect(i);
    else if (stage === 'shore' || stage === 'lighthouse') follow(stage);
    else visit();
  }, 'primary shore-nearest');
  const foot = el('div', 'shore-foot');
  foot.append(note, nearest);
  panel.replaceChildren(deck, markers, trade, bar, foot);
  let live = true;
  let busy = false;
  let trading: (() => void) | null = null;
  let finds: readonly Spot[] = [];
  let tide: ReturnType<typeof beachTide> | undefined;
  let request = 0;
  let stage: ReturnType<typeof stormBottleProgress> | undefined;
  let second = -1;
  let tiles: { spot: Spot; button: HTMLElement }[] = [];
  const distance = ([x,z]: Spot) => Math.hypot(player.pos.x / U - x, player.pos.y / U - z);
  const release = registerBeachGate(api, id => {
    if (!live || !tide) return false;
    if (id.startsWith('beach:swap:')) return !!trading && distance(counter) < 1;
    if (id.startsWith('beach:storm:')) return busy && (stage === 'shore' || stage === 'lighthouse')
      && id === 'beach:storm:' + stage && distance(steps[stage]) < 1;
    return busy && tide.slots.some(i => id === 'beach:take:' + tide!.id + ':' + i && distance(finds[i]!) < 1);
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
      if (result) player.gesture('cheer', 460);
      else note.textContent = 'Try the marked spot again.';
      void refresh();
    });
  }
  function visit() {
    walk(counter, () => {
      player.face(Math.PI);
      nella.gesture('wave', 800);
      trading = openBeachTrade(panel, api, () => {
        note.textContent = 'New item in your bag.';
        void refresh();
      }, () => { trading = null; }, tavern);
    });
  }
  function collect(i: number) {
    const wave = tide;
    if (!wave || !wave.slots.includes(i)) return;
    walk(finds[i]!, () => {
      const item = wave.items[i]!;
      busy = true;
      void api.craft('beach:take:' + wave.id + ':' + i).then(result => {
        if (!live) return;
        note.textContent = result ? '+1 ' + getMaterialType(item).name + ' in your bag'
          : Date.now() >= wave.nextAt ? 'New tide! Pick a fresh find.' : 'Make room in your bag and try again.';
        if (result) player.gesture('cheer', 460);
      }).catch(() => { note.textContent = 'Could not collect this find.'; }).finally(() => {
        busy = false;
        if (live) void refresh();
      });
    });
  }
  async function refresh() {
    const current = ++request;
    try {
      const p = await api.getPlayer();
      if (!live || current !== request) return;
      const next = stormBottleProgress(p.seen);
      if (stage !== next) note.textContent = next === 'done' && stage === 'nella' ? 'Beacon bottle packed for home!' : hints[next];
      stage = next;
      world.storm(stage === 'shore', stage === 'nella' || stage === 'done');
      tide = beachTide(p.seen, Date.now());
      second = -1;
      const wave = tide;
      finds = tideSpots(wave.id);
      world.finds(wave, finds);
      tiles = wave.slots.map(i => {
        const item = wave.items[i]!;
        const b = el('button', 'shore-find');
        b.type = 'button';
        b.addEventListener('click', () => collect(i));
        b.dataset.slot = String(i);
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
      nearest.textContent = tide.active ? 'Collect nearest' : stage === 'shore' ? 'Read bottle' : stage === 'lighthouse' ? 'Light tower' : 'Visit Nella';
    } catch {
      if (live && current === request) note.textContent = 'Could not load the shore. Revisit South Beach.';
    }
  }
  void refresh();
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const pos = new THREE.Vector3();
  const controls = beachInput(deck, () => live && !busy && !trading, e => {
    const r = deck.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1, 1-(e.clientY-r.top)/r.height*2), camera);
    if (!ray.ray.intersectPlane(ground, pos)) return;
    if (Math.hypot(pos.x - 7, pos.z + 3) < 2.4) return visit();
    if (Math.abs(pos.x) < 1.55 && pos.z < -5.3) return walk([0,-5.7], leave);
    if (pos.z > 5.7 && pos.z < 10.6 && Math.abs(pos.x + 4) < 1) return walk([-4, pos.z]);
    walk([pos.x, pos.z]);
  });
  const point = new THREE.Vector3();
  function project(b: HTMLElement, [x,z]: Spot, y: number) {
    point.set(x,y,z).project(camera);
    const left = (point.x + 1) * 50;
    if (b.dataset.slot !== undefined) {
      // The hit area for a loose item must stay over its model, never pinned to a screen edge.
      b.hidden = Math.abs(point.x) > 1 || Math.abs(point.y) > 1;
      b.style.left = left + '%';
    } else b.style.left = THREE.MathUtils.clamp(left, 2600 / innerWidth, 100 - 2600 / innerWidth) + '%';
    b.style.top = (1 - point.y) * 50 + '%';
  }
  function frame(renderer: THREE.WebGLRenderer, dt: number, t: number) {
    const dir = controls.direction();
    if (dir) {
      const from = here();
      const dx = dir.x * speed * dt, dz = dir.z * speed * dt;
      if (throughArch(from, dx, dz)) return leave();
      const next = beachStep(from, dx, dz);
      if (next === from) player.stop();
      else player.walk([player.pos, { x: next[0] * U, y: next[1] * U }]);
    }
    const w = innerWidth, h = innerHeight;
    // Keep the tower and jetty in frame together on a shallow screen, even from the far end of the pier.
    const wide = w >= 600 && w > h;
    const span = Math.max(19.5, (wide ? 22.5 : 20) * w / h);
    const height = span * h / w;
    // Follow farther on narrow screens so both ends of the sand stay playable.
    const x = wide ? THREE.MathUtils.clamp(player.pos.x / U * 0.25, -1.45, 1.45) : player.pos.x / U * 0.42;
    const z = wide ? -2.1 : player.pos.y / U * 0.2;
    camera.left = -span / 2;
    camera.right = span / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.position.set(x + 4, 22, z + 18);
    camera.lookAt(x, 0, z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    player.update(dt,t);
    if (!live) return; // A tap on the arch can close the trip on arrival.
    nella.update(dt,t);
    world.update(t);
    renderer.render(scene,camera);
    for (const m of tiles) project(m.button, m.spot, m.button.dataset.slot !== undefined ? 0.3 : reducedMotion() ? 0.4 : 0.4 + Math.sin(t * 3 + m.spot[0]) * 0.1);
    project(trade, [7,-2], 2.35 + 26 * span / w);
    trade.style.left = 'clamp(54px, ' + trade.style.left + ', calc(100% - 54px))';
    const now = Date.now();
    if (tide && second !== Math.floor(now / 1000)) {
      second = Math.floor(now / 1000);
      if (now >= tide.nextAt) void refresh();
      const left = Math.max(0, Math.ceil((tide.nextAt-now)/1000));
      clock.textContent = tide.slots.length + ' left \u00b7 Next tide ' + Math.floor(left/60) + ':' + String(left%60).padStart(2,'0');
    }
  }
  function dispose() {
    live = false;
    controls.dispose();
    release();
    trading?.();
    player.dispose();
    nella.dispose();
    world.dispose();
    scene.clear();
  }
  return { frame, dispose };
}
