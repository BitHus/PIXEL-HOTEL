// 3D tap forgiveness (gap 3): the pure choosing (tapForgivePick.ts) and the module on a real orthographic camera with box models.
import { GUIDE_TAP_PRIORITY, INTERACT_PRIORITY, createNewPlayer, doorZoneRect, getFurnitureType, innDoorSpots, tapOptions, type FurnitureItem, type Guest, type TavernView } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { U } from '../kit.ts';
import { setGuideTarget } from '../core/worldMarkStore.ts';
import { setupTapForgive3d } from './tapForgive3d.ts';
import { aimSamples, boxScreenRect, candPriority, chooseTap3d, forgivePick, itemTapState, type TapCandidate } from './tapForgivePick.ts';

const T = (id: string) => getFurnitureType(id);

describe('boxScreenRect', () => {
  it('projects the 8 corners to their screen rectangle', () => {
    const r = boxScreenRect({ x: 0, y: 0, z: 0 }, { x: 1, y: 2, z: 1 }, (p) => ({ x: p.x * 10 + p.z * 5, y: 100 - p.y * 10 }));
    expect(r).toEqual({ x: 0, y: 80, w: 15, h: 20 });
  });
  it('is null for an empty box', () => {
    expect(boxScreenRect({ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 1 }, (p) => p)).toBeNull();
  });
  it('matches a real orthographic camera (the box covers what the camera shows)', () => {
    const cam = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 100);
    cam.position.set(0, 10, 0);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld();
    const toScreen = (p: { x: number; y: number; z: number }) => {
      const v = new THREE.Vector3(p.x, p.y, p.z).project(cam);
      return { x: ((v.x + 1) / 2) * 100, y: ((1 - v.y) / 2) * 100 };
    };
    const r = boxScreenRect({ x: -1, y: 0, z: -1 }, { x: 1, y: 1, z: 1 }, toScreen)!;
    expect(r.x).toBeCloseTo(40);
    expect(r.w).toBeCloseTo(20);
    expect(r.h).toBeCloseTo(20);
  });
});

describe('itemTapState', () => {
  it('names machines, bar, taps, hatch, kegs, seats and usable decor; plain pieces have none', () => {
    expect(itemTapState(T('stove'), { ready: true })).toEqual({ kind: 'stove', ready: true });
    expect(itemTapState(T('brewing_barrel'))).toEqual({ kind: 'barrel', ready: false });
    expect(itemTapState(T('tap_stand'))).toEqual({ kind: 'taps' });
    expect(itemTapState(T('tap_stand'), { pourWaiting: true })).toEqual({ kind: 'pour' });
    // SERVE 17 DEC: open orders no longer make the bar urgent (its box swallowed taps on the stand and the barrel behind it).
    expect(itemTapState(T('register'))).toEqual({ kind: 'register' });
    expect(itemTapState(T('bar'))?.kind).toBe('bar');
    expect(itemTapState(T('keg_rack'))?.kind).toBe('cask');
    expect(itemTapState(T('serving_hatch'))?.kind).toBe('stash');
    expect(itemTapState(T('chair'))?.kind).toBe('seat');
    expect(itemTapState(T('music_box'))?.kind).toBe('use');
    expect(itemTapState(T('table'))).toBeNull();
    expect(itemTapState(T('plant'))).toBeNull();
  });
});

const cand = (ref: string, x: number, y: number, w: number, h: number, state: TapCandidate<string>['state']): TapCandidate<string> => ({ ref, bounds: { x, y, w, h }, depth: y + h, state });
const touch = tapOptions(true, false);
const mouse = tapOptions(false, false);
const big = tapOptions(true, true);

describe('forgivePick and chooseTap3d', () => {
  const stove = cand('stove', 100, 100, 60, 40, { kind: 'stove' });
  it('a near miss within the finger radius picks the thing; far away picks nothing', () => {
    expect(forgivePick({ x: 100 + 60 + 20, y: 120 }, [stove], touch)?.cand.ref).toBe('stove');
    expect(forgivePick({ x: 100 + 60 + 25, y: 120 }, [stove], mouse)).toBeNull();
    expect(forgivePick({ x: 100 + 60 + 38, y: 120 }, [stove], touch)).toBeNull();
    expect(forgivePick({ x: 100 + 60 + 38, y: 120 }, [stove], big)?.cand.ref).toBe('stove');
    expect(forgivePick({ x: 400, y: 400 }, [stove], big)).toBeNull();
  });
  it('a tiny thing still gets a 44 px box on a phone', () => {
    const mug = cand('taps', 200, 200, 10, 10, { kind: 'taps' });
    const p = forgivePick({ x: 205 + 20, y: 205 }, [mug], touch)!;
    expect(p.hit).toBe(true);
  });
  it('overlapping: the urgent guest beats the seat; a seat beats plain use', () => {
    const chair = cand('chair', 100, 100, 40, 40, { kind: 'seat' });
    const guest = cand('guest', 105, 80, 30, 60, { kind: 'guest', ready: true });
    expect(forgivePick({ x: 120, y: 120 }, [chair, guest], touch)?.cand.ref).toBe('guest');
    const box = cand('box', 100, 100, 40, 40, { kind: 'use' });
    expect(forgivePick({ x: 120, y: 120 }, [box, chair], touch)?.cand.ref).toBe('chair');
  });
  it('chooses like the 2D chooseTap: urgent hit over the exact model, else the exact model, else the near miss unless on a door', () => {
    const guestHit = { cand: cand('g', 0, 0, 1, 1, { kind: 'guest', ready: true }), priority: INTERACT_PRIORITY.urgent, hit: true };
    const guestNear = { ...guestHit, hit: false };
    expect(chooseTap3d({ priority: INTERACT_PRIORITY.seat }, guestHit, false)).toBe(guestHit);
    expect(chooseTap3d({ priority: INTERACT_PRIORITY.urgent }, guestHit, false)).toBe('exact');
    expect(chooseTap3d({ priority: INTERACT_PRIORITY.seat }, guestNear, false)).toBe('exact');
    expect(chooseTap3d(null, guestNear, false)).toBe(guestNear);
    expect(chooseTap3d(null, guestNear, true)).toBeNull();
    expect(chooseTap3d(null, null, false)).toBeNull();
  });
  it('aim samples stay inside the box, nearest to the tap first', () => {
    const s = aimSamples({ x: 0, y: 0, w: 100, h: 50 }, { x: 200, y: 25 });
    expect(s).toHaveLength(26);
    for (const p of s) expect(p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 50).toBe(true);
    expect(s[0]!.x).toBe(90);
  });
});

// ---------- The module on a real camera: boxes as models, a view that picks with the ray ----------
const W = 400;
const H = 400;
const shop = createNewPlayer().rooms.find(r => r.kind === 'shop')!;
function scene(items: FurnitureItem[], tv: TavernView | null = null, portrait = false, station?: (it: FurnitureItem | null) => boolean) {
  const cam = new THREE.OrthographicCamera(-W / 2 / U, W / 2 / U, H / 2 / U, -H / 2 / U, 0.1, 100);
  cam.position.set(0, 20, 0.001);
  cam.lookAt(0, 0, 0);
  if (portrait) {
    const z = doorZoneRect(shop);
    const focus = new THREE.Vector3((z.x + z.w / 2) / U, 0, (z.y + z.h / 2) / U);
    cam.position.copy(focus).add(new THREE.Vector3(10, 7.7, 10));
    cam.lookAt(focus);
    cam.zoom = 0.845; // 320px portrait recording: one cell projects to ~19px across and ~9px down.
    cam.updateProjectionMatrix();
  }
  cam.updateMatrixWorld();
  const models = new Map<number, THREE.Group>();
  for (const it of items) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
    m.position.set(it.x / U, 0.5, it.y / U);
    g.add(m);
    g.userData.uid = it.uid;
    g.updateMatrixWorld(true);
    models.set(it.uid, g);
  }
  const ray = new THREE.Raycaster();
  const rayAt = (s: { x: number; y: number }) => {
    ray.setFromCamera(new THREE.Vector2((s.x / W) * 2 - 1, -(s.y / H) * 2 + 1), cam);
    return ray;
  };
  const toScreen = (p: THREE.Vector3) => {
    const v = p.clone().project(cam);
    return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H };
  };
  const view = {
    room: shop,
    groundPoint(r: THREE.Raycaster) {
      const p = r.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0)), new THREE.Vector3());
      return p && { x: p.x * U, y: p.z * U };
    },
    items,
    model: (uid: number) => models.get(uid),
    pick: (r: THREE.Raycaster) => {
      const hit = r.intersectObjects([...models.values()], true)[0];
      const uid = hit?.object.parent?.userData.uid as number | undefined;
      return uid === undefined ? null : (items.find((i) => i.uid === uid) ?? null);
    },
    pickDoor: (): string | null => null,
  };
  const f = setupTapForgive3d({ ...(station ? { station } : {}), view: view as never, rayAt, toScreen, tavern: () => tv, touch: () => true, bigTaps: () => portrait, now: () => 0 });
  return { f, view, rayAt, toScreen };
}
const item = (uid: number, typeId: string, x: number, y: number): FurnitureItem => ({ uid, typeId, roomId: 1, x, y, facing: 'down', onItemUid: null }) as FurnitureItem;

describe('setupTapForgive3d', () => {
  it('keeps the cellar door inside the brewing barrel touch box usable', () => {
    const s = scene([item(1, 'brewing_barrel', 0, 0)]);
    const edge = { x: W / 2 + U / 2 + 2, y: H / 2 };
    expect(s.view.pick(s.rayAt(edge))).toBeNull();
    expect(forgivePick(edge, s.f.candidates(), s.f.options())?.hit).toBe(true);
    s.view.pickDoor = () => 'tavern_to_cellar';
    expect(s.f.aim(edge)).toEqual(edge);
    expect(s.f.choose({ x: W / 2, y: H / 2 })).toBe('exact');
  });
  it('keeps the cellar threshold usable with the wall cut away', () => {
    const { spot } = innDoorSpots(shop).find(d => d.id === 'tavern_to_cellar')!;
    const s = scene([item(1, 'brewing_barrel', 0, 0)]);
    const edge = { x: W / 2 + U / 2 + 2, y: H / 2 };
    s.view.groundPoint = () => ({ x: spot.x + spot.w / 2, y: spot.y + spot.h / 2 });
    expect(s.f.aim(edge)).toEqual(edge);
    s.view.groundPoint = () => null;
    expect(s.view.pick(s.rayAt(s.f.aim(edge)))?.typeId).toBe('brewing_barrel');
  });
  it.each(['bar', 'chair', 'bar_stool'])('leaves a distant aisle tap free beside the %s on a phone', type => {
    const s = scene([item(1, type, 240, 256)], null, true);
    const centre = s.toScreen(new THREE.Vector3(240 / U, 0.5, 256 / U));
    const floor = { x: centre.x, y: centre.y + 52 };
    const near = { x: centre.x, y: centre.y + 26 };
    expect(s.view.pick(s.rayAt(floor))).toBeNull();
    expect(forgivePick(floor, s.f.candidates(), s.f.options())?.hit).toBe(false);
    expect(s.f.aim(floor)).toEqual(floor);
    expect(s.view.pick(s.rayAt(s.f.aim(near)))?.typeId).toBe(type);
    expect(s.f.choose(centre)).toBe('exact');
  });
  it('keeps clear front mat taps on the floor, even in reach of a seat on a narrow phone', () => {
    const z = doorZoneRect(shop);
    const chair = item(1, 'chair', z.x - 16, z.y - 80);
    const s = scene([chair], null, true);
    const point = (x: number, y: number) => s.toScreen(new THREE.Vector3(x / U, 0, y / U));
    let near = 0;
    for (const [u, v] of [[.72, .23], [.5, .24], [.5, .5], [.25, .25], [.75, .65]] as const) {
      const at = point(z.x + z.w * u, z.y + z.h * v);
      expect(s.view.pick(s.rayAt(at))).toBeNull();
      if (forgivePick(at, s.f.candidates(), s.f.options())) near++;
      expect(s.f.aim(at)).toEqual(at);
    }
    expect(near).toBeGreaterThan(0);
    expect(s.f.choose(point(chair.x, chair.y))).toBe('exact');
    const outside = point(z.x + 12, z.y - 8);
    expect(s.view.pick(s.rayAt(s.f.aim(outside)))?.uid).toBe(chair.uid);
  });
  // Screen centre (200, 200) = world (0, 0); 1 unit = 32 px on screen; a 1-unit box = 32 px.
  it('a near miss beside the stove aims at the stove (the ray at the aim point picks it)', () => {
    const s = scene([item(1, 'stove', 0, 0)]);
    const at = { x: 200 + 16 + 20, y: 200 };
    expect(s.view.pick(s.rayAt(at))).toBeNull();
    const aim = s.f.aim(at);
    expect(s.view.pick(s.rayAt(aim))?.uid).toBe(1);
  });
  it('a tap far from everything stays where it is (it walks)', () => {
    const s = scene([item(1, 'stove', 0, 0)]);
    expect(s.f.aim({ x: 360, y: 360 })).toEqual({ x: 360, y: 360 });
  });
  it('keeps a direct tap on the prep table beside a stove and allows a miss', () => {
    const tv = { roomId: 1, guests: [], tray: [], cooks: [], brews: [] } as unknown as TavernView;
    const s = scene([item(1, 'prep_table', 0, 0), item(2, 'stove', 32, 0)], tv);
    expect(s.f.choose({ x: 200, y: 200 })).toBe('exact');
    expect(s.f.choose({ x: 340, y: 340 })).toBeNull();
  });
  it('THE KITCHEN CHAIN: a tap on a work place is never pulled to the stove beside it', () => {
    const tv = { roomId: 1, guests: [], tray: [], cooks: [], brews: [] } as unknown as TavernView;
    const items = [item(1, 'grain_mill', 0, 0), item(2, 'stove', 32, 0)];
    expect(scene(items, tv).f.choose({ x: 200, y: 200 })).not.toBe('exact'); // chapter closed: a decor piece
    expect(scene(items, tv, false, (it) => it?.typeId === 'grain_mill').f.choose({ x: 200, y: 200 })).toBe('exact');
    // the oven in the wall has no piece: the ray decides
    expect(scene([items[1]!], tv, false, (it) => it === null).f.choose({ x: 200, y: 200 })).toBe('exact');
  });
  it('a real hit on a usable piece stays exact', () => {
    const s = scene([item(1, 'chair', 0, 0), item(2, 'stove', 48, 0)]);
    expect(s.f.choose({ x: 200, y: 200 })).toBe('exact');
  });
  it.each(['beacon_bottle', 'buoy_lamp'])('switches %s when a chair is beside the table', (type) => {
    const s = scene([item(1, type, 0, 0), item(2, 'chair', 32, 0)]);
    expect(s.f.choose({ x: 200, y: 200 })).toBe('exact');
    expect(s.view.pick(s.rayAt(s.f.aim({ x: 232, y: 200 })))?.uid).toBe(2);
  });
  it.each(['song_stand', 'skull_trophy', 'pick_rack', 'best_catch_plaque'])('keeps a tap on %s beside a drum', (type) => {
    const s = scene([item(1, type, 0, 0), item(2, 'hand_drum', 32, 0)]);
    expect(s.f.choose({ x: 200, y: 200 })).toBe('exact');
  });
  it.each(['fish_tank', 'fish_bowl', 'column_tank'])('keeps a tap on the glass of the %s when a chair is within finger range', (type) => {
    const s = scene([item(1, type, 0, 0), item(2, 'chair', 32, 0)]);
    expect(s.f.choose({ x: 200, y: 200 })).toBe('exact');
    expect(s.view.pick(s.rayAt(s.f.aim({ x: 232, y: 200 })))?.uid).toBe(2);
  });
  it('a finger on the counter close to the stand gets Taps, standing still or walking, leaving the rest of the bar alone', () => {
    const tv = { guests: [], tray: [], cooks: [], brews: [] } as unknown as TavernView;
    const bar = item(1, 'bar', 32, 0);
    const stand = { ...item(2, 'tap_stand', 0, 0), onItemUid: bar.uid };
    const s = scene([bar, stand], tv);
    const drift = { x: 219, y: 200 };
    // TAVERN VIEW 22 DEC: also standing still (it opened the Bar panel, the same one the register opens).
    expect(s.view.pick(s.rayAt(s.f.aim(drift)))?.uid).toBe(stand.uid);
    expect(s.view.pick(s.rayAt(s.f.aim({ x: 232, y: 200 })))?.uid).toBe(bar.uid);
    expect(s.view.pick(s.rayAt(s.f.aim(drift, true)))?.uid).toBe(stand.uid);
    expect(s.view.pick(s.rayAt(s.f.aim({ x: 232, y: 200 }, true)))?.uid).toBe(bar.uid);
  });
  it('a walking touch between a stand and the next busy bar section keeps the stand, but a direct hit on that section stays', () => {
    const guest = { id: 8, x: 180, y: 120, path: [], seated: true, facing: 'down', phase: 'order', order: { item: 'root_ale' } } as unknown as Guest;
    const tv = { guests: [guest], tray: [], cooks: [], brews: [] } as unknown as TavernView;
    const stand = { ...item(2, 'tap_stand', 0, 0), onItemUid: 1 };
    const s = scene([item(1, 'bar', -32, 0), stand, item(3, 'bar', 38, 0)], tv);
    const gap = { x: 219, y: 200 };
    expect(s.view.pick(s.rayAt(gap))).toBeNull();
    expect(s.view.pick(s.rayAt(s.f.aim({ x: 184.5, y: 200 }, true)))?.uid).toBe(stand.uid);
    expect(s.view.pick(s.rayAt(s.f.aim(gap, true)))?.uid).toBe(stand.uid);
    expect(s.view.pick(s.rayAt(s.f.aim({ x: 230, y: 200 }, true)))?.uid).toBe(3);
  });
  it('a tap on a plain table uses the nearest usable thing (a chair beside it)', () => {
    const s = scene([item(1, 'table', 0, 0), item(2, 'chair', 40, 0)]);
    const at = { x: 200 + 10, y: 200 };
    expect(s.view.pick(s.rayAt(at))?.typeId).toBe('table');
    expect(s.view.pick(s.rayAt(s.f.aim(at)))?.uid).toBe(2);
  });
  it('plain pieces alone are never picked', () => {
    const s = scene([item(1, 'table', 0, 0)]);
    expect(s.f.choose({ x: 200 + 30, y: 200 })).toBeNull();
  });
  it('a guest with an order beside a chair wins (urgent) and is aimed at its body', () => {
    const guest = { id: 7, x: 40, y: 0, path: [], seated: true, facing: 'down', phase: 'order', order: { item: 'root_ale' } } as unknown as Guest;
    const tv = { guests: [guest], tray: [], cooks: [], brews: [] } as unknown as TavernView;
    const s = scene([item(1, 'chair', 0, 0)], tv);
    const c = s.f.choose({ x: 200 + 22, y: 200 });
    expect(c !== null && c !== 'exact' && c.cand.ref.kind).toBe('guest');
    const aim = s.f.aim({ x: 200 + 22, y: 200 });
    expect(Math.abs(aim.x - (200 + 40))).toBeLessThan(2);
  });
});

describe('serve 17 Dec: taps land on the thing the player means', () => {
  afterEach(() => setGuideTarget(null));
  const guest = { id: 8, x: -200, y: -200, path: [], seated: true, facing: 'down', phase: 'order', order: { item: 'root_ale' } } as unknown as Guest;
  const busy = { roomId: 1, guests: [guest], tray: [], cooks: [], brews: [] } as unknown as TavernView;
  it('the guide piece outranks even an urgent target', () => {
    expect(candPriority({ state: { kind: 'taps' }, guide: true })).toBe(GUIDE_TAP_PRIORITY);
    expect(GUIDE_TAP_PRIORITY).toBeGreaterThan(INTERACT_PRIORITY.urgent);
    const a = cand('guest', 100, 100, 40, 40, { kind: 'guest', ready: true });
    const b = { ...cand('stand', 100, 100, 40, 40, { kind: 'taps' }), guide: true };
    expect(forgivePick({ x: 120, y: 120 }, [a, b], touch)?.cand.ref).toBe('stand');
  });
  it('with orders open a tap on the stand beside the bar is no longer taken by the bar', () => {
    const bar = item(1, 'bar', 0, 0);
    const stand = { ...item(2, 'tap_stand', 32, 0), onItemUid: bar.uid };
    const s = scene([bar, stand], busy);
    expect(s.f.choose({ x: 232, y: 200 })).toBe('exact');
    expect(s.view.pick(s.rayAt(s.f.aim({ x: 232, y: 200 })))?.uid).toBe(stand.uid);
  });
  it('the guide-marked barrel wins a tap that hits the bar in front of it', () => {
    const s = scene([item(1, 'bar', 0, 0), item(2, 'brewing_barrel', 32, 0)], busy);
    const at = { x: 212, y: 200 }; // on the bar, inside the barrel's 44 px touch box
    expect(s.view.pick(s.rayAt(at))?.uid).toBe(1);
    setGuideTarget({ x: 1, y: 1, z: 0, uid: 2 });
    expect(s.view.pick(s.rayAt(s.f.aim(at)))?.uid).toBe(2);
    setGuideTarget(null);
    expect(s.view.pick(s.rayAt(s.f.aim(at)))?.uid).toBe(1);
  });
  it("a tap on the guide's doorstep ring never snaps to the stove beside it", () => {
    const s = scene([item(1, 'stove', 0, 0)]);
    const at = { x: 200 + 16 + 12, y: 200 };
    expect(s.f.choose(at)).not.toBeNull(); // without the ring: the near miss uses the stove
    setGuideTarget({ x: (16 + 24) / U, y: 0, z: 0, door: true });
    expect(s.f.choose(at)).toBeNull();
    expect(s.f.guideDoorAt(at)).not.toBeNull();
    expect(s.f.guideDoorAt({ x: 380, y: 380 })).toBeNull();
  });
});

describe('TAVERN VIEW 22 DEC: the register beside the stand', () => {
  const tv = { guests: [], tray: [], cooks: [], brews: [] } as unknown as TavernView;
  it('a direct tap on the register inside the stand box uses the stand; past the box the register answers', () => {
    const s = scene([item(1, 'register', 32, 0), item(2, 'tap_stand', 0, 0)], tv);
    expect(s.view.pick(s.rayAt({ x: 218, y: 200 }))?.uid).toBe(1);
    expect(s.view.pick(s.rayAt(s.f.aim({ x: 218, y: 200 })))?.uid).toBe(2);
    expect(s.f.choose({ x: 236, y: 200 })).toBe('exact');
  });
});

describe('MISCLICK 21 DEC: refilling a tap must not hit the register', () => {
  const box = { x: 0, y: 0, w: 60, h: 60 };
  const cand = (state: ReturnType<typeof itemTapState>): TapCandidate<string> => ({ ref: 'x', bounds: box, depth: 0, state: state! });
  it('the register and bar rank below a tap stand, a dry stand ranks urgent', () => {
    const reg = candPriority(cand(itemTapState(T('register'))));
    const taps = candPriority(cand(itemTapState(T('tap_stand'))));
    const dry = candPriority(cand(itemTapState(T('tap_stand'), { needsLoad: true })));
    expect(taps).toBeGreaterThan(reg);
    expect(dry).toBeGreaterThan(taps);
    expect(reg).toBeGreaterThan(INTERACT_PRIORITY.seat);
  });
  it('a finger on the exact register inside the stand box uses the stand', () => {
    const stand = forgivePick({ x: 30, y: 30 }, [cand(itemTapState(T('tap_stand')))], tapOptions(true, true))!;
    const reg = { priority: candPriority(cand(itemTapState(T('register')))) };
    expect(chooseTap3d(reg, stand, false)).toBe(stand);
  });
  it('the register alone still answers its exact hit', () => {
    expect(chooseTap3d({ priority: candPriority(cand(itemTapState(T('register')))) }, null, false)).toBe('exact');
  });
});
