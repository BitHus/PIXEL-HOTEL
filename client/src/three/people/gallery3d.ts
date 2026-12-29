// DEV-ONLY 3D avatar gallery (client/three-avatars.html; vite build only builds index.html, so it never ships).
// Every hair, top, bottoms, hat, outer and role, plus the poses, seen with the game camera (orthographic 2:1 iso, yaw 45, 30 down).
// ?turn=0..3 ?zoom=N ?night=1 ?rows=hair,top,bottoms,hat,outer,role,pose,dolls,scene ?guest=N (base look) ?yaw=deg ?pitch=deg
import * as THREE from 'three';
import { SHADOW_ONLY_LAYER } from '../room/mergeStatic.ts';
import { CLOTHING, getFurnitureType, guestLook, PALETTE_NAMES, type AvatarLook, type PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { Character, type Gesture, type Look } from '../character.ts';
import { lookOf, ramp4 } from './look3d.ts';
import { guestLook3d } from './guestDress3d.ts';
import { townLook3d } from '../square/townDress3d.ts';
import { ROLES, roleLook } from './roles3d.ts';
import { furnitureModel } from '../models.ts';
import { itemModel, trayModel } from '../room/itemModel.ts';
import { floatAbove, headTopAt, MARKER_LIFT, sitHipLift } from './blocky/heights.ts';
import { BLOCKY, trayAt } from './blocky/proportions.ts';
import { strikeTiming } from './strike.ts';
import { BLOCKY_MATS } from './blocky/rim.ts';
import { EMOTE_PERIOD_S } from './emotePoses.ts';

const params = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const night = params.get('night') === '1';
scene.background = new THREE.Color(night ? '#141a33' : '#3a4466');
const hemi = new THREE.HemisphereLight(night ? '#6f7fc4' : '#fff4e0', night ? '#2a1a24' : '#8a6a4a', night ? 1.1 : 1.6);
const sun = new THREE.DirectionalLight(night ? '#8ea4ff' : '#ffe9c2', night ? 0.6 : 2.4);
sun.castShadow = true;
sun.shadow.camera.layers.enable(SHADOW_ONLY_LAYER); // the dolls' light shadow twins (people/blocky/dollShadow.ts)
sun.shadow.mapSize.set(2048, 2048);
scene.add(hemi, sun, sun.target);

const base: Look = { ...lookOf(guestLook(Number(params.get('guest') ?? 3))) };
delete base.hat;
const rowsWanted = (params.get('rows') ?? 'hair,top,bottoms,hat,outer,role,pose').split(',');
const people: Character[] = [];
const labels: { el: HTMLElement; at: THREE.Vector3 }[] = [];
const lblRoot = document.getElementById('labels')!;
let row = 0;
function addRow(items: { name: string; look: Look; act?: (c: Character) => void }[]): void {
  items.forEach((it, i) => {
    const c = new Character(it.look, { x: i * 48, y: row * 80 }, 40, i + row * 7);
    it.act?.(c);
    scene.add(c.root);
    people.push(c);
    const el = document.createElement('div');
    el.className = 'lbl';
    el.textContent = it.name;
    lblRoot.appendChild(el);
    labels.push({ el, at: new THREE.Vector3((i * 48) / 32, 0, (row * 80) / 32 + 0.6) });
  });
  row++;
}
const ids = (slot: string): string[] => CLOTHING.filter((c) => c.slot === slot).map((c) => c.id);
if (rowsWanted.includes('dolls')) {
  // DOLL SHEET row: the default look, six clothing combos (clothes are the star), two guests.
  const g3 = guestLook(3);
  const ci = (n: string): number => PALETTE_NAMES.indexOf(n as (typeof PALETTE_NAMES)[number]);
  const C = (name: string, o: Partial<typeof g3>) => ({ name, look: lookOf({ ...g3, ...o }) });
  addRow([
    { name: 'default', look: base },
    C('cook', { skin: ci('tan'), top: 'apron', bottoms: 'trousers', hat: 'cook_cap', shirt: ci('cream'), legs: ci('dusk'), hairStyle: 'bob' }),
    C('knight', { skin: ci('skin'), top: 'jerkin', bottoms: 'breeches', hat: 'knight_helm', outer: 'tabard', shirt: ci('steel'), legs: ci('slate'), hairStyle: 'short' }),
    C('keeper', { skin: ci('sand'), top: 'tunic', bottoms: 'trousers', hat: 'tavern_keeper_hat', outer: 'belt', shirt: ci('crimson'), legs: ci('walnut'), hairStyle: 'curly' }),
    C('mage', { skin: ci('tan'), top: 'ember_robe', bottoms: 'skirt', hat: 'feather_cap', shirt: ci('orchid'), legs: ci('plum'), hairStyle: 'long' }),
    C('traveller', { skin: ci('skin'), top: 'wayfarer_cloak', bottoms: 'baggy', hat: 'hood_coif', outer: 'cloak', shirt: ci('forest'), legs: ci('oak'), hairStyle: 'braids' }),
    C('farmer', { skin: ci('sand'), top: 't_shirt', bottoms: 'overalls', hat: 'straw_hat', shirt: ci('butter'), legs: ci('sky'), hairStyle: 'ponytail' }),
    { name: 'guest 5', look: lookOf(guestLook(5)) },
    { name: 'guest 9', look: lookOf(guestLook(9)) },
  ]);
}
if (rowsWanted.includes('scene')) {
  // DOLL SHEET r2: the doll with real furniture: a bar stool at a bar piece, a chair behind a table (the camera's view of a
  // seated guest), a bed, a waiter with a tray of mugs, and a guest with the order marker over a seated head.
  const y0 = row * 80;
  const fm = (id: string, x: number, z: number, ry = 0): void => {
    const t = getFurnitureType(id);
    const m = furnitureModel(id, t.w, t.d);
    m.position.set(x / 32, 0, z / 32);
    m.rotation.y = ry;
    scene.add(m);
  };
  const seat = (x: number, z: number, yaw: number, y: number, look: Look, name: string, act?: (c: Character) => void): void => {
    const c = new Character(look, { x, y: z }, 40, x);
    c.sit({ x, y: z }, yaw, y);
    act?.(c);
    scene.add(c.root);
    people.push(c);
    const el = document.createElement('div');
    el.className = 'lbl';
    el.textContent = name;
    lblRoot.appendChild(el);
    labels.push({ el, at: new THREE.Vector3(x / 32, 0, z / 32 + 0.9) });
  };
  const g3 = guestLook(3);
  const ci = (n: string): number => PALETTE_NAMES.indexOf(n as (typeof PALETTE_NAMES)[number]);
  const farmer = lookOf({ ...g3, skin: ci('sand'), top: 't_shirt', bottoms: 'overalls', hat: 'straw_hat', shirt: ci('butter'), legs: ci('sky'), hairStyle: 'ponytail' });
  const mage = lookOf({ ...g3, skin: ci('tan'), top: 'ember_robe', bottoms: 'skirt', shirt: ci('orchid'), legs: ci('plum'), hairStyle: 'bob' });
  // Bar stool beside a bar piece (side view), then a chair behind a table facing the camera.
  fm('bar', 32, y0);
  fm('bar_stool', 0, y0);
  seat(0, y0, Math.PI / 2, 0.68, farmer, 'bar stool');
  fm('table', 128, y0 + 16);
  fm('chair', 128, y0 - 16);
  seat(128, y0 - 16, 0, 0.52, mage, 'chair + table');
  const marker = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshStandardMaterial({ color: hex('cream') }));
  marker.position.set(128 / 32, floatAbove(headTopAt(BLOCKY, 0.52 + sitHipLift())) + MARKER_LIFT, (y0 - 16) / 32);
  scene.add(marker);
  // A bed (the doll lies on its back, head on the far end) and a waiter with a tray of mugs.
  fm('bed', 240, y0);
  const sleeper = new Character(lookOf(guestLook(5)), { x: 240, y: y0 }, 40, 3);
  sleeper.lie({ x: 240, y: y0 }, 0);
  scene.add(sleeper.root);
  people.push(sleeper);
  const waiter = new Character(lookOf(guestLook(8), true), { x: 340, y: y0 }, 40, 4);
  waiter.carry(true);
  const tray = new THREE.Group();
  tray.position.set(0, trayAt().y, trayAt().z);
  tray.add(trayModel());
  for (let i = 0; i < 3; i++) {
    const m = itemModel('root_ale');
    m.scale.setScalar(0.8);
    m.position.set((i - 1) * 0.2, 0.03, 0);
    tray.add(m);
  }
  waiter.root.add(tray);
  scene.add(waiter.root);
  people.push(waiter);
  for (const [x, name] of [[240, 'bed'], [340, 'tray']] as const) {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.textContent = name;
    lblRoot.appendChild(el);
    labels.push({ el, at: new THREE.Vector3(x / 32, 0, y0 / 32 + 0.9) });
  }
  row++;
}
// DOLL FACES r3: per row one look (3 hairs bare, 3 hairs under a hat); per column a mood (blink holds the eyes shut).
const blinkers: Character[] = [];
if (rowsWanted.includes('faces')) {
  const looks: [string, string | undefined][] = [['short', undefined], ['bob', undefined], ['spiky', undefined], ['long', 'feather_cap'], ['curly', 'hood_coif'], ['ponytail', 'straw_hat']];
  for (const [hair, hat] of looks) {
    const L = lookOf({ ...guestLook(looks.findIndex((l) => l[0] === hair) * 3 + 1), hairStyle: hair, hat });
    addRow(
      (['neutral', 'happy', 'sad', 'angry', 'surprised', 'blink'] as const).map((m) => ({
        name: `${hair}${hat ? '+hat' : ''} ${m}`,
        look: L,
        act: (c: Character) => (m === 'blink' ? blinkers.push(c) : c.setMood(m)),
      })),
    );
  }
}
// DOLL POLISH r3: 20 guests as the game dresses them (before = lookOf(guestLook), after = guestLook3d: wardrobe + clash rule),
// in two rows of ten each.
for (const [key, dress] of [['guests', (n: number) => lookOf(guestLook(n))], ['guests3d', (n: number) => guestLook3d(guestLook(n))]] as const) {
  if (!rowsWanted.includes(key)) continue;
  for (const half of [0, 10]) addRow(Array.from({ length: 10 }, (_, i) => ({ name: `guest ${half + i + 1}`, look: dress(half + i + 1) })));
}
// VISITORS 23 DEC: 20 townsfolk of a Midwinter day (seeds of the square's folk), two rows of ten.
if (rowsWanted.includes('visitors')) for (const half of [0, 10]) addRow(Array.from({ length: 10 }, (_, i) => {
  const seed = 1000 + (half + i) * 37;
  return { name: `${seed}`, look: townLook3d(guestLook(seed), seed, params.get('winter') !== '0') };
}));
// CLOTHING AUDIT r1: ?rows=audit&slot=top|bottoms|hair|hat|outer&per=4 = every piece of a slot as front / side / back
// (three figures per piece, the label under the front one), `per` pieces per row. &from=N&n=M = a slice of the slot.
if (rowsWanted.includes('audit')) {
  const slot = params.get('slot') ?? 'top';
  const per = Number(params.get('per') ?? 4);
  const from = Number(params.get('from') ?? 0);
  const all = ids(slot).slice(from, from + Number(params.get('n') ?? 99));
  const camYaw = (Number(params.get('yaw') ?? 45) * Math.PI) / 180;
  // A neutral doll; the piece wears its own icon colour (as a shop card shows it).
  const pi = (n: string): number => PALETTE_NAMES.indexOf(n as PaletteName);
  const ab: Look = lookOf({ ...guestLook(3), skin: pi('skin'), hair: pi('walnut'), shirt: pi(slot === 'bottoms' ? 'crimson' : slot === 'outer' ? 'sky' : 'forest'), legs: pi('dusk'), hairStyle: 'short', top: 'long_sleeve', bottoms: 'trousers', hat: undefined, outer: undefined });
  const ic = (id: string) => ramp4((CLOTHING.find((k) => k.id === id)?.icon?.colors?.[0] ?? 'forest') as PaletteName);
  const auditLook = (id: string): Look =>
    slot === 'hair' ? { ...ab, hairStyle: id, hair: ic(id) } : slot === 'hat' ? { ...ab, hat: id } : slot === 'outer' ? { ...ab, outer: id } : slot === 'top' ? { ...ab, top: id, topColor: ic(id) } : { ...ab, bottoms: id, legsColor: ic(id) };
  for (let r0 = 0; r0 < all.length; r0 += per) {
    all.slice(r0, r0 + per).forEach((id, p) => {
      for (let v = 0; v < 3; v++) {
        const x = p * 130 + v * 36;
        const c = new Character(auditLook(id), { x, y: row * 150 }, 40, p + v);
        c.face(camYaw + (v * Math.PI) / 2);
        c.root.rotation.y = camYaw + (v * Math.PI) / 2;
        scene.add(c.root);
        people.push(c);
        if (v) continue;
        const el = document.createElement('div');
        el.className = 'lbl';
        el.textContent = `${id} (${CLOTHING.find((k) => k.id === id)?.rank ?? ''})`;
        lblRoot.appendChild(el);
        labels.push({ el, at: new THREE.Vector3(x / 32, 0, (row * 150) / 32 + 0.7) });
      }
    });
    row++;
  }
}
// EI-A1 RARITY LADDER: ?rows=ei = the 7 pack pieces after a plain doll, each front + back (label = id and rank);
// &sil=1 = black shapes on a light ground (the outline test), labels hidden.
// EI-R2: ?rows=r2 = the same layout for the 14 new pieces (back / hand / face / shoes + poncho, bell skirt, scarf, ruff, pointed hat)
// and two full outfit sets (the set extra sparkles at the feet).
if (rowsWanted.includes('ei') || rowsWanted.includes('r2') || rowsWanted.includes('ids')) {
  const pi = (n: string): number => PALETTE_NAMES.indexOf(n as PaletteName);
  const doll: Look = lookOf({ ...guestLook(3), skin: pi('skin'), hair: pi('walnut'), shirt: pi('forest'), legs: pi('dusk'), shoes: pi('walnut'), hairStyle: 'short', top: 't_shirt', bottoms: 'trousers', hat: undefined, outer: undefined });
  const ic = (id: string) => ramp4((CLOTHING.find((k) => k.id === id)?.icon?.colors?.[0] ?? 'forest') as PaletteName);
  const pieces: [string, Look][] = [
    ['plain doll', doll],
    ['hoodie', { ...doll, top: 'hoodie', topColor: ic('hoodie') }],
    ['jerkin', { ...doll, top: 'jerkin', topColor: ic('jerkin') }],
    ['kilt', { ...doll, top: 'long_sleeve', topColor: ramp4('cream'), bottoms: 'kilt', legsColor: ic('kilt') }],
    ['breeches', { ...doll, top: 'long_sleeve', topColor: ramp4('slate'), bottoms: 'breeches', legsColor: ic('breeches') }],
    ['wayfarer_cloak', { ...doll, top: 'wayfarer_cloak', topColor: ic('wayfarer_cloak') }],
    ['moonweave', { ...doll, top: 'long_sleeve', topColor: ramp4('cream'), bottoms: 'moonweave', legsColor: ic('moonweave') }],
    ['ember_robe', { ...doll, top: 'ember_robe', topColor: ic('ember_robe') }],
  ];
  // EI-A2 r3 review: ?rows=ids&ids=a,b,c = the same layout for any clothing ids (each on the plain doll, in its icon colour)
  if (rowsWanted.includes('ids')) {
    pieces.length = 1;
    for (const id of (params.get('ids') ?? '').split(',').filter(Boolean)) {
      const slot = CLOTHING.find((k) => k.id === id)?.slot;
      if (slot === 'top') pieces.push([id, { ...doll, top: id, topColor: ic(id) }]);
      else if (slot === 'bottoms') pieces.push([id, { ...doll, bottoms: id, legsColor: ic(id) }]);
      else if (slot) pieces.push([id, { ...doll, [slot === 'shoes' ? 'shoesStyle' : slot]: id } as Look]);
    }
  }
  if (rowsWanted.includes('r2')) {
    pieces.length = 1;
    for (const id of ['bedroll_pack', 'short_cape', 'moth_wings', 'tankard', 'hand_lantern', 'orb_staff', 'spectacles', 'clogs', 'pointed_shoes']) {
      const slot = CLOTHING.find((k) => k.id === id)!.slot;
      pieces.push([id, { ...doll, [slot === 'shoes' ? 'shoesStyle' : slot]: id } as Look]);
    }
    pieces.push(['poncho', { ...doll, top: 'poncho', topColor: ic('poncho') }], ['bell_skirt', { ...doll, bottoms: 'bell_skirt', legsColor: ic('bell_skirt') }]);
    pieces.push(['long_scarf', { ...doll, outer: 'long_scarf' }], ['ruff', { ...doll, outer: 'ruff' }], ['pointed_hat', { ...doll, hat: 'pointed_hat' }]);
    const setLook = (ids: Partial<AvatarLook>): Look => lookOf({ ...guestLook(3), skin: pi('skin'), hair: pi('walnut'), shirt: pi('forest'), legs: pi('dusk'), shoes: pi('walnut'), hairStyle: 'short', top: 't_shirt', bottoms: 'trousers', ...ids });
    pieces.push(['hedge_witch set', setLook({ hat: 'pointed_hat', bottoms: 'moonweave', hand: 'orb_staff', back: 'moth_wings' })]);
    pieces.push(['brewmaster set', setLook({ hat: 'tavern_keeper_hat', top: 'apron', hand: 'tankard', shoesStyle: 'clogs' })]);
  }
  // Laid out along the camera's right vector, so the row is straight on screen; front = a 3/4 turn as in play, back = behind.
  const camYaw = (Number(params.get('yaw') ?? 45) * Math.PI) / 180;
  const backs = params.get('back') !== '0';
  const rx = Math.cos(camYaw);
  const rz = -Math.sin(camYaw);
  pieces.forEach(([id, look], p) => {
    for (let v = 0; v < (backs ? 2 : 1); v++) {
      const s = p * (backs ? 84 : 46) + v * 38;
      const at = { x: s * rx, y: s * rz };
      const c = new Character(look, at, 40, p + v);
      const ry = camYaw - 0.45 + v * Math.PI + Number(params.get('dturn') ?? 0); // EI-A2 r3: &dturn=rad turns every doll (side views)
      c.face(ry);
      c.root.rotation.y = ry;
      scene.add(c.root);
      people.push(c);
      if (v) continue;
      const el = document.createElement('div');
      el.className = 'lbl';
      el.textContent = `${id}${p ? ` (${CLOTHING.find((k) => k.id === id)?.rank ?? ''})` : ''}`;
      lblRoot.appendChild(el);
      labels.push({ el, at: new THREE.Vector3(at.x / 32, 0, at.y / 32 + 0.5) });
    }
  });
  row++;
}
// ?rows=wear&wear=top:jerkin,back:short_cape;outer:tabard,shoesStyle:riding_boots = any pieces worn together, a row each: eight sides, walking (two sides), seated.
if (rowsWanted.includes('wear')) for (const set of (params.get('wear') ?? '').split(';')) {
  const look = { ...base, bottoms: 'trousers', ...Object.fromEntries(set.split(',').map((q) => q.split(':'))) } as Look;
  const turned = (a: number) => (c: Character): void => { c.face(a); c.root.rotation.y = a; };
  addRow([
    ...Array.from({ length: 8 }, (_, i) => ({ name: String(i * 45), look, act: turned(((i + 1) * Math.PI) / 4) })),
    { name: 'walk', look, act: (c) => c.walk([c.pos, { x: c.pos.x, y: c.pos.y + 100000 }]) },
    { name: 'walk', look, act: (c) => c.walk([c.pos, { x: c.pos.x, y: c.pos.y - 100000 }]) },
    { name: 'sit', look, act: (c) => c.sit(c.pos, 0) },
  ]);
}
if (rowsWanted.includes('hair'))addRow(ids('hair').map((id) => ({ name: id, look: { ...base, hairStyle: id } })));
if (rowsWanted.includes('top')) addRow(ids('top').map((id) => ({ name: id, look: { ...base, top: id } })));
if (rowsWanted.includes('bottoms')) addRow(ids('bottoms').map((id) => ({ name: id, look: { ...base, bottoms: id } })));
if (rowsWanted.includes('hat')) addRow(ids('hat').map((id) => ({ name: id, look: { ...base, hat: id } })));
if (rowsWanted.includes('outer')) addRow(ids('outer').map((id) => ({ name: id, look: { ...base, outer: id } })));
if (rowsWanted.includes('role')) addRow(Object.keys(ROLES).map((id) => ({ name: id, look: roleLook(id) })));
if (rowsWanted.includes('pose')) {
  const g = (x: Gesture) => (c: Character) => c.gesture(x);
  addRow([
    { name: 'idle', look: base },
    { name: 'walk', look: base, act: (c) => c.walk([c.pos, { x: c.pos.x, y: c.pos.y + 100000 }]) },
    { name: 'sit', look: base, act: (c) => c.sit(c.pos, 0) },
    { name: 'lie', look: base, act: (c) => c.lie(c.pos, 0) },
    { name: 'carry', look: base, act: (c) => c.carry(true) },
    { name: 'wave', look: base, act: g('wave') },
    { name: 'cheer', look: base, act: g('cheer') },
    { name: 'eat', look: base, act: (c) => { c.sit(c.pos, 0); c.gesture('eat'); } },
    { name: 'drink', look: { ...base, held: 'mug' }, act: g('drink') },
    { name: 'happy', look: base, act: (c) => c.setMood('happy') },
    { name: 'sad', look: base, act: (c) => c.setMood('sad') },
  ]);
}
// WINGS 10 DEC: ?rows=wings = the wings in motion, far enough apart to read: idle, walking a small circle at the game speed, seated, star jump.
if (rowsWanted.includes('wings')) {
  const look: Look = { ...base, back: 'moth_wings' };
  const acts: [string, (c: Character) => void][] = [
    ['idle', () => {}],
    ['walk', (c) => { c.speed = 128; const o = { ...c.pos }; c.walk(Array.from({ length: 2400 }, (_, k) => ({ x: o.x + Math.sin(k / 12) * 26, y: o.y + 26 - Math.cos(k / 12) * 26 }))); }],
    ['sit', (c) => c.sit(c.pos, 0)],
    ['jump', (c) => c.gesture('jump')],
  ];
  acts.forEach(([name, act], i) => {
    const c = new Character(look, { x: i * 104, y: row * 80 }, 40, i + 2);
    act(c);
    scene.add(c.root);
    people.push(c);
    const el = document.createElement('div');
    el.className = 'lbl';
    el.textContent = name;
    lblRoot.appendChild(el);
    labels.push({ el, at: new THREE.Vector3((i * 104) / 32, 0, (row * 80) / 32 + 0.6) });
  });
  row++;
}
// O20 TOOLS: ?rows=tools = every held tool idle (shoulder rest) and walking; ?rows=strike&tool=pickaxe&ms=400&face=deg = the hold
// plus 6 frozen frames of one strike (wind-up 60%, top, strike 60%, impact, recoil, return 50%), per row one facing.
const frozen: { c: Character; ms: number; dur: number; before?: boolean }[] = [];
if (rowsWanted.includes('tools')) {
  for (const id of ['pickaxe', 'axe', 'shovel', 'sword', 'rod'] as const) {
    addRow([
      { name: `${id} idle`, look: { ...base, held: id } },
      { name: `${id} walk`, look: { ...base, held: id }, act: (c) => c.walk([c.pos, { x: c.pos.x, y: c.pos.y + 100000 }]) },
    ]);
  }
}
if (rowsWanted.includes('strike')) {
  const tool = (params.get('tool') ?? 'pickaxe') as Look['held'];
  const dur = Number(params.get('ms') ?? 400);
  const T = strikeTiming(dur);
  const at = [-1, T.windup * 0.6, T.windup, T.windup + T.strike * 0.6, T.hitMs, T.hitMs + T.impact, T.hitMs + T.impact + T.back * 0.5];
  const names = ['hold', 'wind-up', 'top', 'strike', 'IMPACT', 'recoil', 'return'];
  // &before=1: the look before O20 (the old grip: pi - 0.8 about x, prongs sideways; the realm punch played 'cheer' 180 ms).
  const before = params.get('before') === '1';
  for (const deg of (params.get('face') ?? '0').split(',').map(Number)) {
    if (before) {
      addRow(
        [-1, 0, 30, 60, 90, 120, 150].map((ms, i) => ({
          name: ms < 0 ? 'old hold' : `old cheer ${ms}ms`,
          look: { ...base, held: tool },
          act: (c: Character) => {
            c.face((deg * Math.PI) / 180);
            c.root.rotation.y = (deg * Math.PI) / 180;
            const h = c.root.getObjectByName('handR')?.children[0];
            h?.rotation.set(Math.PI - 0.8, 0, 0);
            h?.position.set(0, 0, 0);
            if (i > 0) frozen.push({ c, ms, dur: 180, before: true });
          },
        })),
      );
      continue;
    }
    addRow(
      at.map((ms, i) => ({
        name: `${names[i]} ${ms < 0 ? '' : Math.round(ms) + 'ms'}`,
        look: { ...base, held: tool },
        act: (c: Character) => {
          c.face((deg * Math.PI) / 180);
          c.root.rotation.y = (deg * Math.PI) / 180;
          if (ms >= 0) frozen.push({ c, ms, dur });
        },
      })),
    );
  }
}
// EMOTES 3D (4 Dec): ?rows=emotes = per emote one row of 6 frozen frames over one play (laugh, the 4 dances, kiss, jump, wave,
// cheer); &before=1 = what laugh and dance played before (both borrowed 'cheer'); &face=deg turns the figures; &em=laugh,dance1 = only those rows.
const frozenEmote: { c: Character; g: Gesture; at: number }[] = [];
if (rowsWanted.includes('emotes')) {
  const before = params.get('before') === '1';
  const deg = Number(params.get('face') ?? 0);
  const list: [string, Gesture, number][] = before
    ? [['laugh (old)', 'cheer', 0.9], ['dance (old)', 'cheer', 0.9], ['cheer', 'cheer', 0.9], ['wave', 'wave', 0.6]]
    : [['laugh', 'laugh', EMOTE_PERIOD_S.laugh], ['dance 1 hip sway', 'dance1', 1], ['dance 2 hands up', 'dance2', 1], ['dance 3 twirl', 'dance3', 4], ['dance 4 disco', 'dance4', 2], ['blow kiss', 'kiss', EMOTE_PERIOD_S.kiss], ['jump', 'jump', 1], ['cheer', 'cheer', 0.9], ['wave', 'wave', 0.6]];
  const only = params.get('em')?.split(',');
  for (const [name, g, P] of list) {
    if (only && !only.includes(g)) continue;
    addRow(
      [0, 1, 2, 3, 4, 5].map((i) => ({
        name: i === 0 ? name : `${Math.round(((i + 0.5) / 6) * P * 1000)} ms`,
        look: base,
        act: (c: Character) => {
          c.face((deg * Math.PI) / 180);
          c.root.rotation.y = (deg * Math.PI) / 180;
          // Loops are shown one play after the ease-in; the kiss over its one play.
          frozenEmote.push({ c, g, at: (g === 'kiss' ? 0 : P) + ((i + 0.5) / 6) * P });
        },
      })),
    );
  }
}
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: hex('walnut'), roughness: 1 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
if (params.get('sil') === '1') {
  // The black-shape test: every figure flat black on a light ground.
  floor.visible = false;
  scene.background = new THREE.Color('#e8e0d0');
  lblRoot.style.display = 'none';
  // Only the figures: contact shadows and rarity sparks (glints, embers) are not part of the outline.
  const black = new THREE.MeshBasicMaterial({ color: '#000000' });
  const none = new THREE.MeshBasicMaterial({ visible: false });
  for (const c of people) {
    c.root.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (m.isSkinnedMesh) m.material = (Array.isArray(m.material) ? m.material : [m.material]).map((x) => (x === BLOCKY_MATS.spark || x === BLOCKY_MATS.ember ? none : black));
      else if (o !== c.root && !(o as THREE.Bone).isBone) o.visible = false;
    });
  }
}
// WINGS 10 DEC: &wear=back:moth_wings puts a piece on EVERY doll of the page (poses, seats, the bed), to see it move and sit.
const wearAll = params.get('wear')?.split(':');
if (wearAll?.length === 2) for (const c of people) c.setLook({ ...c.look, [wearAll[0]!]: wearAll[1] });
if (params.get('lbl') === '0') lblRoot.style.display = 'none';

const PITCH = Number(params.get('pitch') ?? 30) * (Math.PI / 180);
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -200, 400);
const turn = Number(params.get('turn') ?? 0);
const yaw = (Number(params.get('yaw') ?? 45) * Math.PI) / 180 + (turn * Math.PI) / 2;
const zoom = Number(params.get('zoom') ?? 60);
const target = new THREE.Vector3(Number(params.get('cx') ?? 6), 0.8, Number(params.get('cz') ?? (row * 80) / 64));
const v = new THREE.Vector3();
const clock = new THREE.Clock();
function frame(): void {
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.elapsedTime;
  renderer.setSize(innerWidth, innerHeight);
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(yaw) * Math.cos(PITCH));
  camera.position.copy(target).addScaledVector(dir, 100);
  camera.lookAt(target);
  Object.assign(camera, { left: -innerWidth / zoom / 2, right: innerWidth / zoom / 2, top: innerHeight / zoom / 2, bottom: -innerHeight / zoom / 2 });
  camera.updateProjectionMatrix();
  sun.position.copy(target).add(new THREE.Vector3(Math.sin(yaw - 0.9) * 20, 30, Math.cos(yaw - 0.9) * 20));
  sun.target.position.copy(target);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 120 });
  sun.shadow.camera.updateProjectionMatrix();
  for (const c of people) {
    const fe = frozenEmote.find((f) => f.c === c);
    if (fe) {
      // A frozen emote frame: start it at a fixed clock and settle on its time (emote blends snap at dt 0.05; cheer/wave need a few).
      c.update(0, 1000);
      c.gesture(fe.g);
      for (let k = 0; k < 12; k++) c.update(0.05, 1000 + fe.at);
      continue;
    }
    const fz = frozen.find((f) => f.c === c);
    if (fz) {
      // A frozen strike frame: restart the strike at a fixed clock and step straight to its time (the blend snaps at dt 0.05).
      c.update(0, 1000);
      if (fz.before) c.gesture('cheer', fz.dur);
      else c.strike(fz.dur);
      c.update(0.05, 1000 + fz.ms / 1000);
      continue;
    }
    c.update(dt, t);
    if (c.walking) c.pos = { ...c.pos, y: Math.round(c.pos.y / 80) * 80 }; // walks on the spot (treadmill)
  }
  for (const c of blinkers) c.root.getObjectByName('eyes')?.scale.set(1, 0.12, 1);
  renderer.render(scene, camera);
  for (const l of labels) {
    v.copy(l.at).project(camera);
    l.el.style.transform = `translate(${((v.x + 1) / 2) * innerWidth}px, ${((1 - v.y) / 2) * innerHeight}px) translate(-50%, 0)`;
  }
  requestAnimationFrame(frame);
}
frame();
