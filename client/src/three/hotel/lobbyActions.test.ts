import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { lobbyScene, type Point } from '@pixel-hotel/shared';
import { setupHotel3d, type Hotel3dHooks } from './hotel3d.ts';
import { audio3d } from '../audio/audio3d.ts';

const keeper = vi.hoisted(() => vi.fn());
vi.mock('./lobbyLife3d.ts', () => ({ buildLobbyLife: () => ({ pick: () => null, bell: keeper, dispose() {} }) }));
vi.mock('./lift3d.ts', () => ({ createLiftSheet: () => ({ close() {} }) }));
vi.mock('./residentInfo3d.ts', () => ({ createResidentInfo: () => ({ leave() {} }) }));
vi.mock('../audio/audio3d.ts', () => ({ audio3d: { toy: vi.fn() } }));

it('leaves the welcome chest as scenery, points to Rooms and rings only at the desk', async () => {
  const group = new THREE.Group();
  const toast = vi.fn();
  const me = {
    pos: { x: 288, y: 380 },
    c: { face: vi.fn() },
    follow: vi.fn<(path: Point[], arrive: () => void) => void>(),
  };
  const hotel = setupHotel3d({
    api: {}, view: { group }, me, toast,
    show: async (_scene: unknown, at: Point, swapped: () => void) => {
      me.pos = at;
      swapped();
      return true;
    },
  } as unknown as Hotel3dHooks);
  await hotel.enterLobby();
  try {
    group.updateMatrixWorld(true);
    const targets = new Map<string, THREE.Vector3>();
    group.traverse(o => {
      if (o.userData.hit?.kind === 'piece') targets.set(o.userData.hit.typeId, o.getWorldPosition(new THREE.Vector3()));
    });
    expect(lobbyScene().items.some(i => i.typeId === 'welcome_chest')).toBe(true);
    expect(targets.has('welcome_chest')).toBe(false);
    const tap = async (id: string) => {
      const from = targets.get(id)!.clone().setY(5);
      hotel.place.tap(new THREE.Raycaster(from, new THREE.Vector3(0, -1, 0)), null);
      await Promise.resolve();
      const [path, arrive] = me.follow.mock.calls.at(-1)!;
      me.follow.mockClear();
      return () => { me.pos = path.at(-1)!; arrive(); };
    };
    const read = await tap('welcome_lectern');
    read();
    expect(toast).toHaveBeenCalledWith(expect.stringMatching(/notice board.*room/i));
    const ring = await tap('desk_bell');
    expect(audio3d.toy).not.toHaveBeenCalled();
    expect(keeper).not.toHaveBeenCalled();
    ring();
    expect(Math.hypot(me.pos.x - 288, me.pos.y - 80)).toBeLessThan(32);
    expect(audio3d.toy).toHaveBeenCalledWith('bell');
    expect(keeper).toHaveBeenCalledWith(me.pos);
  } finally { hotel.exit(); }
});
