// THE RUNS (3D, split out of main.ts, NOTES MAIN SPLIT): the dig mine, the crypt and the block realm, each with its own scene and camera,
// their Worlds cards and the resume of a saved run. One backTo for both runs (the place the run's Leave goes back to). No rules here.
import { MINE_UNLOCK_LEVEL, type GameAPI } from '@pixel-hotel/shared';
import type { GainPopups } from '../../ui/gainPopups.ts';
import type { Toast } from '../../ui/toast.ts';
import { audio3d } from '../audio/audio3d.ts';
import type { CameraRig } from '../core/cameraRig.ts';
import { NO_STICK, type MoveMode, type StickVec } from '../core/moveMode.ts';
import type { Stage } from '../core/stage.ts';
import { setupCrypt3d } from '../crypt/crypt3d.ts';
import { U } from '../kit.ts';
import { setupMine3d } from '../mine/mine3d.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { setupRealm3d } from '../realm/realm3d.ts';
import { createShaftHouseSlot } from '../realm/shaftHouse3d.ts';
import type { RoomView3d } from '../room/roomView.ts';
import type { BlockPlay3d } from './blockPlay3d.ts';
import type { Lake3d } from './lakePlay3d.ts';
import type { Places3d } from './places3d.ts';

export interface Runs3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  stage: Stage;
  me: OwnAvatar3d;
  toast: Toast;
  popups: GainPopups;
  view: RoomView3d;
  rig: CameraRig;
  places: Places3d;
  blocks: BlockPlay3d;
  /** The bag, wallet and HUD follow (inventory3d refresh). */
  refresh(): Promise<void>;
  showOpenSign(on: boolean): void;
  /** The player level (the mine's Worlds card gate). */
  level(): number;
  /** CONTROLS BY PLACE: the runs take the stick. */
  runStick(): boolean;
  /** Q8: the stick and keys may steer a run now (no panel or menu open). */
  steerOk(): boolean;
  stick(): StickVec;
  releaseStick(): void;
  moveMode(): MoveMode;
  quickBreak(): boolean;
  /** ONE WORLD trial: the realm's door back to the tavern. */
  oneWorld: boolean;
  /** W6 POND: the lakeside module (rooms3d); the realm fishes its pond with it. */
  lake?: Lake3d;
}

export function setupRuns3d(h: Runs3dHooks) {
  const { api, ui, stage, me, toast, popups, view, places } = h;
  /** Where a run's Leave goes back to (the Worlds name of the room under it). */
  const backTo = (): string => (view.room.kind === 'shop' ? 'tavern' : view.room.kind === 'hotel' ? 'room' : view.room.kind);
  const done = async (): Promise<void> => {
    audio3d.setPlace(view.room.kind);
    await h.refresh();
  };
  // THE DIG MINE (mine/): a run with its own scene and camera; the Worlds card starts it from MINE_UNLOCK_LEVEL; a saved visit resumes.
  const mine = setupMine3d({
    api, ui, stage, me, toast, popups, backTo, done,
    stick: () => (h.runStick() ? NO_STICK : h.stick()),
    steerOk: h.steerOk,
    sfx: (n) => audio3d.sfx(n),
    block: (kind, id, progress) => audio3d.block(kind === 'hit' ? 'cracked' : 'broken', { id, progress }),
    placeControls: () => h.runStick(),
    entered: () => audio3d.setPlace('mine'),
  });
  places.registerRun('mine', { status: 'Explore the caves, find the ladder', locked: () => (h.level() < MINE_UNLOCK_LEVEL ? `Opens at level ${MINE_UNLOCK_LEVEL}` : null), go: () => void mine.askEnter() });
  // THE CRYPT (crypt/): the dungeon run with its own scene and camera; the Worlds card asks (PLAN-3D-UI: no Dungeon button), a saved run resumes.
  const crypt = setupCrypt3d({
    api, ui, stage, me, toast, popups, backTo, done,
    stick: () => (h.runStick() ? NO_STICK : h.stick()),
    steerOk: h.steerOk,
    sfx: (n) => audio3d.sfx(n),
    busy: () => mine.active,
    entered: () => audio3d.setPlace('crypt'),
  });
  places.registerRun('dungeon', { status: 'Fight, open chests, bring loot home', locked: () => null, go: () => void crypt.askEnter() });
  // THE BLOCK REALM (realm/, B1 S3): its own scene and camera; the Worlds card "My realm" goes in, Worlds again comes back.
  const realm = setupRealm3d({
    api, ui, stage, me, toast, popups,
    stick: h.stick,
    moveMode: h.moveMode,
    quickBreak: h.quickBreak,
    block: (kind, info) => audio3d.block(kind, info),
    selected: () => h.blocks.selected,
    entered: () => {
      audio3d.setPlace('farm');
      h.showOpenSign(false);
      h.releaseStick();
      void h.refresh();
    },
    left: async () => {
      audio3d.setPlace(view.room.kind);
      h.showOpenSign(view.room.kind === 'shop');
      if (view.room.kind !== 'lakeside') h.blocks.select(realm.e2e.tool);
      h.rig.jumpTo({ x: me.pos.x / U, z: me.pos.y / U });
      await h.refresh();
    },
    bagChanged: () => void h.refresh(),
    portal: () => h.oneWorld,
    portalUsed: () => void places.backToTavern(),
    shaftHouse: createShaftHouseSlot({ api, ui, toast, mine, crypt, leaveRealm: () => realm.leave() }),
    ...(h.lake ? { lake: h.lake } : {}),
  });
  places.registerRun('realm', { status: 'Build and dig your own land', locked: () => null, go: () => void realm.askEnter(), here: () => realm.active, leave: () => realm.leave() });
  return { mine, crypt, realm };
}

/** A saved mine visit or crypt run resumes (api.getRun). */
export function resumeRun3d(api: GameAPI, runs: ReturnType<typeof setupRuns3d>): void {
  void api.getRun().then((rv) => {
    if (rv?.run.dig) void runs.mine.enter(rv.run, rv.paused);
    else if (rv?.run.place === 'crypt') void runs.crypt.enter(rv.run, rv.paused);
  });
}
