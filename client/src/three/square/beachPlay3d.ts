import * as THREE from 'three';
import { beachTide, getMaterialType, type GameAPI } from '@pixel-hotel/shared';
import { registerBeachGate } from '../../api/beachGate.ts';
import { el, textButton } from '../../ui/dom.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { Character } from '../character.ts';
import { U, hex, reducedMotion } from '../kit.ts';
import type { Look } from '../people/look3d.ts';
import { roleLook } from '../people/roles3d.ts';
import { createBeachScene } from './beachScene3d.ts';
import { openBeachTrade } from './beachTrade.ts';
import './beachPlay.css';

const finds = [[-7, -2], [-5, 3], [1, 4], [6, 2]] as const;
const counter = [7, -1] as const;
type Spot = readonly [number, number];

export function playBeach(panel: HTMLElement, api: GameAPI, look: Look, leave: () => void) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(hex('sky'));
  const world = createBeachScene(scene);
  const sun = new THREE.DirectionalLight(hex('cream'), 2);
  sun.position.set(-6, 11, 6);
  scene.add(sun, new THREE.HemisphereLight(hex('white'), hex('sand'), 1.95));
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 150);
  const player = new Character(look, { x: 0, y: -4.5 * U }, 5 * U);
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
    else visit();
  }, 'primary shore-nearest');
  const foot = el('div', 'shore-foot');
  foot.append(note, nearest);
  panel.replaceChildren(deck, markers, trade, bar, foot);
  let live = true;
  let busy = false;
  let trading: (() => void) | null = null;
  let tide: ReturnType<typeof beachTide> | undefined;
  let loading = false;
  let second = -1;
  let tiles: { spot: Spot; button: HTMLElement }[] = [];
  const distance = ([x,z]: Spot) => Math.hypot(player.pos.x / U - x, player.pos.y / U - z);
  const release = registerBeachGate(api, id => {
    if (!live || !tide) return false;
    if (id.startsWith('beach:swap:')) return !!trading && distance(counter) < 1;
    return busy && tide.slots.some(i => id === 'beach:take:' + tide!.id + ':' + i && distance(finds[i]!) < 1);
  });

  function walk([x,z]: Spot, done?: () => void) {
    if (!live || busy || trading) return;
    // Route around the market and enter the narrow pier from the sand.
    const fromX = player.pos.x / U, fromZ = player.pos.y / U;
    const path = [player.pos];
    if ((fromZ > 5.7) !== (z > 5.7)) path.push({ x: -4 * U, y: 5.55 * U });
    if ((fromZ < -1.35 && x > 4) || (z < -1.35 && fromX > 4)) {
      const turn = { x: 4 * U, y: -1.35 * U };
      path.splice(fromZ > 5.7 ? path.length : 1, 0, turn);
    }
    path.push({ x: x * U, y: z * U });
    player.walk(path, done);
  }
  function visit() {
    walk(counter, () => {
      player.face(Math.PI);
      nella.gesture('wave', 800);
      trading = openBeachTrade(panel, api, () => { note.textContent = 'New item in your bag.'; }, () => { trading = null; });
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
        note.textContent = result ? '+1 ' + getMaterialType(item).name + ' in your bag' : 'The tide changed or your bag is full.';
        if (result) player.gesture('cheer', 460);
      }).catch(() => { note.textContent = 'Could not collect this find.'; }).finally(() => {
        busy = false;
        if (live) void refresh();
      });
    });
  }
  async function refresh() {
    if (loading) return;
    loading = true;
    try {
      const p = await api.getPlayer();
      if (!live) return;
      tide = beachTide(p.seen, Date.now());
      second = -1;
      const wave = tide;
      tiles = wave.slots.map(i => {
        const item = wave.items[i]!;
        const b = textButton('', () => collect(i), 'shore-find');
        b.dataset.slot = String(i);
        b.setAttribute('aria-label', 'Pick up ' + getMaterialType(item).name);
        const icon = el('img');
        icon.src = materialIconUrl(item);
        icon.alt = '';
        b.append(icon);
        return { button: b, spot: finds[i]! };
      });
      markers.replaceChildren(...tiles.map(m => m.button));
      nearest.textContent = tide.active ? 'Collect nearest' : 'Visit Nella';
    } finally { loading = false; }
  }
  void refresh();
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const pos = new THREE.Vector3();
  deck.addEventListener('click', e => {
    const r = deck.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1, 1-(e.clientY-r.top)/r.height*2), camera);
    if (!ray.ray.intersectPlane(ground, pos)) return;
    if (Math.hypot(pos.x - 7, pos.z + 3) < 2.4) return visit();
    if (Math.abs(pos.x) < 1.55 && pos.z < -5.3) return walk([0,-5.7], leave);
    if (pos.z > 5.7 && pos.z < 10.6 && Math.abs(pos.x + 4) < 1) return walk([-4, pos.z]);
    if (pos.x > 4 && pos.z < -1.35) return;
    if (Math.abs(pos.x) > 11.6 || Math.abs(pos.z) > 5.7) return;
    walk([pos.x, pos.z]);
  });
  const point = new THREE.Vector3();
  function project(b: HTMLElement, [x,z]: Spot, y: number) {
    point.set(x,y,z).project(camera);
    b.style.left = THREE.MathUtils.clamp((point.x + 1) * 50, 2600 / innerWidth, 100 - 2600 / innerWidth) + '%';
    b.style.top = (1 - point.y) * 50 + '%';
  }
  function frame(renderer: THREE.WebGLRenderer, dt: number, t: number) {
    const w = innerWidth, h = innerHeight;
    const span = Math.max(19.5, 20 * w / h);
    const height = span * h / w;
    const x = THREE.MathUtils.clamp(player.pos.x / U * 0.25, -1.45, 1.45);
    const z = player.pos.y / U * 0.2;
    camera.left = -span / 2;
    camera.right = span / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.position.set(x + 4, 22, z + 18);
    camera.lookAt(x, 0, z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    player.update(dt,t);
    nella.update(dt,t);
    world.update(t,dt);
    renderer.render(scene,camera);
    for (const m of tiles) project(m.button, m.spot, reducedMotion() ? 0.4 : 0.4 + Math.sin(t * 3 + m.spot[0]) * 0.1);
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
    release();
    trading?.();
    player.dispose();
    nella.dispose();
    world.dispose();
    scene.clear();
  }
  return { frame, dispose };
}
