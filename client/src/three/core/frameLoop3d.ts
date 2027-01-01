import { rememberRoom } from '../hotel/suitePhoto.ts';
import { roomApart } from '@pixel-hotel/shared';
// THE ONE FRAME LOOP (3D, split out of main.ts, NOTES MAIN SPLIT; code health 8: every per-frame job runs here, the guides through a
// tick hook instead of their own requestAnimationFrame loops and setIntervals). In the mine or the crypt their own scene and camera
// draw; in the realm its own; else the room. Per-frame scratch objects only (no new vectors per frame). No rules here.
import * as THREE from 'three';
import type { LocalGameAPI } from '../../api/localGameAPI.ts';
import { findSlowScale } from '../../ui/findMoment.ts';
import { feelSlowScale } from '../fx/feelBlink3d.ts';
import { DUST_START_N, DUST_STOP_N, dustStart, dustStep } from '../fx/feelPass.ts';
import type { GainPopups } from '../../ui/gainPopups.ts';
import type { Panels } from '../../ui/panels.ts';
import { audio3d } from '../audio/audio3d.ts';
import type { Build3d } from '../build/build3d.ts';
import type { Cat3d } from '../cat/cat3d.ts';
import type { Crypt3d } from '../crypt/crypt3d.ts';
import type { BlockPlay3d } from '../game/blockPlay3d.ts';
import type { Emotes3d } from '../game/emotes3d.ts';
import { frameDt } from '../game/frameClock.ts';
import type { ItemUse3d } from '../game/itemUse3d.ts';
import type { Places3d } from '../game/places3d.ts';
import type { RoomDrops3d } from '../game/roomDrops3d.ts';
import { flameFactor, flames, reducedMotion } from '../kit.ts';
import type { Mine3d } from '../mine/mine3d.ts';
import { floatAbove } from '../people/blocky/heights.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { Realm3d } from '../realm/realm3d.ts';
import type { RoomView3d } from '../room/roomView.ts';
import type { CameraRig } from './cameraRig.ts';
import type { FishShot } from '../game/fishShot.ts';
import type { FirstView3d } from './firstView3d.ts';
import type { InputRouter3d } from './inputRouter3d.ts';
import { FOLLOW_DEADZONE, ISO_PITCH } from './isoCamera.ts';
import { runStickOn } from './moveMode.ts';
import { townAvatar } from '../square/townFade3d.ts';
import { frameFailed, frameOk, markStarted } from './crashGuard3d.ts';
import { createAvatarXray } from './avatarXray3d.ts';
import type { Particles3d } from './particles3d.ts';
import type { Stage } from './stage.ts';
import { setWorldResting, worldCovered, worldResting } from '../drawn/cover.ts';
import { frameDue, panelRest, roomVisualStep } from './framePace.ts';

export interface FrameLoop3dHooks {
  api: LocalGameAPI;
  stage: Stage;
  rig: CameraRig;
  view: RoomView3d;
  me: OwnAvatar3d;
  panels: Panels;
  first: FirstView3d;
  input: InputRouter3d;
  /** The controls style (CONTROLS BY PLACE): a run reads the stick only when it is on there. */
  controls(): Parameters<typeof runStickOn>[0];
  stats: { frame(now: number): void };
  mine: Mine3d;
  crypt: Crypt3d;
  realm: Realm3d;
  places: Places3d;
  build: Build3d;
  /** Paint mode is on (the view is the painter's, as in build mode). */
  painting(): boolean;
  blocks: BlockPlay3d;
  particles: Particles3d;
  roomDrops: RoomDrops3d;
  usables: ItemUse3d;
  cat: Cat3d;
  popups: GainPopups;
  emotes: Emotes3d;
  /** Jobs that run every frame in every place, before the draw (the guides: game/progress3d.ts tick). */
  ticks: readonly ((now: number) => void)[];
  /** FISHING 10 Dec: a point (world x, z) the standing view eases to (the lake: between the angler and the bobber), null = none. */
  viewFocus?(): { x: number; z: number } | null;
  /** F1: the close fishing view (line out, catch held up), null = none (or switched off: viewFocus only). */
  fishShot?(): FishShot | null;
  /** A close look with its own lens (pouring, tavern/pourScene3d.ts), and from which side it looks; null = the room's camera. */
  eye?(): THREE.Camera | null;
  eyeGround?(): { x: number; z: number } | null;
  /** Draws a frame of that close look (its own light on the same room). */
  drawEye?(render: () => void): void;
  /** Your land: a line is out or a catch held up (the hidden doll and the rod in its hand are then drawn as one, avatarXray3d showHeld). */
  pondHand?(): boolean;
}

export function startFrameLoop3d(h: FrameLoop3dHooks): void {
  const { api, stage, rig, view, me, panels, first, mine, crypt, realm, places, build, blocks, particles, roomDrops, usables, cat, popups, emotes } = h;
  const { stick, stickWalk } = h.input;
  /** Per-frame scratch: the own avatar's head (world) and its screen point. */
  const headAt = new THREE.Vector3();
  const head = { x: 0, y: 0 };
  const avatarAt = { x: 0, z: 0 };
  const homeAt = { at: { x: 0, z: 0 }, hold: false, feet: { x: 0, z: 0 } };
  let last = performance.now();
  let t = 0;
  let frames = 0;
  /** FRAME CAP (framePace.ts): touch screens only; a 90 Hz screen keeps its even beat. */
  const capped = matchMedia('(pointer: coarse)').matches;
  let drawnAt = Number.NEGATIVE_INFINITY;
  const rest = panelRest(() => {
    const el = panels.openEl;
    return (el?.querySelector('.panel-frame') ?? el)?.getBoundingClientRect() ?? null;
  }, () => innerWidth * innerHeight);
  /** TESTER 4 DEC DAY 2 #1: the own doll shows as a soft silhouette where a roof or wall hides it (on the square). */
  const xray = createAvatarXray();
  /** D18 T11: a small dust puff at the feet when a walk starts and when it stops. */
  const dust = dustStart();
  const visualStep = roomVisualStep();
  let suiteOnScreen = false;
  let photoItems: RoomView3d['items'] | undefined;
  let photoRoom: RoomView3d['room'] | undefined;
  let photoAt = Infinity;
  const runTicks = (now: number): void => {
    for (const tick of h.ticks) tick(now);
  };
  // AD4 NO SILENT CRASH (core/crashGuard3d.ts): a throwing frame is caught and noted; frames that keep failing raise the Reload card.
  stage.renderer.setAnimationLoop((now: number) => {
    if (capped && !frameDue(now, drawnAt)) return;
    drawnAt = now;
    try {
      frame(now);
      frameOk();
    } catch (e) {
      frameFailed(e);
    }
  });
  function frame(now: number): void {
    // FIRST LOAD 4: the tavern waits for the square behind the title's picture: nothing to move or draw, and no start yet for SAFE LOAD below.
    if (view.held && !mine.active && !crypt.active && !realm.active) {
      last = now;
      return;
    }
    // SAFE LOAD: a second frame means the first one ran through: the game started, so the save it came from becomes the backup.
    h.stats.frame(now);
    setWorldResting(rest(now, panels.open));
    if (++frames === 2) {
      api.confirmStarted();
      markStarted();
    }
    // FIND MOMENT: a legendary find slows the room's animation for 0.25 s (draw only; the mine and crypt run at full speed).
    const dt = frameDt(now, last) * (mine.active || crypt.active ? 1 : findSlowScale(now) * feelSlowScale(now));
    last = now;
    t += dt;
    // In the mine its own scene and camera draw (mine/mine3d.ts); the room waits behind it.
    if (mine.active || crypt.active) {
      stick.frame();
      stickWalk.update(now);
      if (runStickOn(h.controls())) (mine.active ? mine : crypt).stick(stick.vec);
    }
    // MARKS JITTER FIX (4 Dec): the ticks (guide pointer, nameplates, compass) run AFTER the camera moved this frame, so every overlay
    // projects with the camera the frame is drawn with (before: a frame behind while the yaw eased, so they swung on a turn).
    if (mine.active) {
      mine.frame(dt, t);
      return runTicks(now);
    }
    if (crypt.active) {
      // FIXLIST CX-7: the Bone King and tall skeletons hid the avatar fully: the same see-through silhouette as behind the square's
      // roofs (one extra draw call; it paints only where something nearer covers the doll). Set before the crypt draws this frame.
      xray.update(me.c.root, me.c.root.visible, 'through'); // 24 Dec: behind a foe you show in your own colours; the cream shape lay as a white rag over the fight
      crypt.frame(dt, t);
      return runTicks(now);
    }
    if (realm.active) {
      stick.frame();
      audio3d.frame(dt, realm.walking, panels.open !== null); // footsteps by surface, wind and birds on the land
      // Behind a block or a tree (and in a pit) the hidden part of the doll shows in its own colours, shaded.
      xray.update(me.c.root, me.c.root.visible, h.pondHand?.() ? 'through' : true);
      realm.frame(dt, t);
      return runTicks(now);
    }
    stick.frame();
    stickWalk.update(now);
    me.update(dt, t);
    const puff = dustStep(dust, me.c.walking, now, reducedMotion());
    if (puff) {
      const p = me.c.root.position;
      particles.burst('dust', p.x, p.y + 0.04, p.z, puff === 'start' ? DUST_START_N : DUST_STOP_N, [0.42, 0.36, 0.28]);
    }
    audio3d.frame(dt, me.c.walking, panels.open !== null);
    if (me.c.walking) first.walked = true;
    // The follow slack shrinks on a narrow (portrait) screen, as in the runs: a stick walk sideways never leaves the avatar at the edge.
    const follow = me.c.walking && first.followOn(now);
    // Up on a dune or a tower the view follows the feet: the ground point that lies behind them as the camera looks.
    const up = places.current.lift ? me.c.root.position.y / Math.tan(ISO_PITCH) : 0;
    const back = up > 0 ? rig.ground() : null;
    const [feetX, feetZ] = [me.c.root.position.x - (back ? back.x * up : 0), me.c.root.position.z - (back ? back.z * up : 0)];
    if (follow) {
      avatarAt.x = feetX;
      avatarAt.z = feetZ;
    }
    // FREE LOOK (core/freeLook.ts): the rig always knows where the avatar stands, so a look around eases back onto it.
    homeAt.at.x = feetX;
    homeAt.at.z = feetZ;
    homeAt.feet.x = me.c.root.position.x; // a turn goes round the avatar itself, not round the point behind it
    homeAt.feet.z = me.c.root.position.z;
    homeAt.hold = build.busy || h.painting();
    h.input.buildView(dt);
    // FISHING 10 Dec: standing with a line out, the view eases to frame the angler AND the bobber (no slack: it centres on the pair).
    const focus = follow ? null : (h.viewFocus?.() ?? places.current.focus?.() ?? null);
    rig.setShot(follow ? null : (h.fishShot?.() ?? null));
    rig.update(dt, follow ? avatarAt : focus, focus ? 0 : FOLLOW_DEADZONE * Math.min(1, innerWidth / innerHeight), homeAt);
    runTicks(now); // after the camera step; a guide peek nudge lands before the marks below project
    const g = rig.ground();
    places.current.update(dt, t, Math.atan2(g.x, g.z));
    build.update();
    blocks.update(dt, t);
    particles.update(dt);
    roomDrops.update(dt, t);
    usables.update(dt, t);
    cat.update(dt, t);
    rig.toScreen(headAt.set(me.c.root.position.x, floatAbove(me.c.headTopY()), me.c.root.position.z), head); // DOLL HEIGHTS
    popups.update(head);
    emotes.update(head);
    const eye = h.eye?.() ?? rig.camera;
    const visualDt = visualStep(dt, worldResting(), eye !== rig.camera, places.switching);
    if (visualDt === null) return;
    const still = reducedMotion();
    view.updateVases(visualDt, build.busy, still);
    for (const f of flames) {
      const k = flameFactor(f.phase, t, still);
      f.mesh.scale.set(1, k * 1.08, 1);
      if (f.light) f.light.intensity = f.base * k * (stage.night ? 1 : 0.35);
    }
    view.world.animate(t);
    stage.setWarmth(view.world.hearthWarmth?.() ?? 1); // the hall fire warms the whole room (tavern/hearthWarmth.ts)
    const side = h.eyeGround?.() ?? g;
    view.world.cutaway(side.x, side.z, visualDt);
    view.cutaway(side);
    if (eye === rig.camera) view.fadeBlockers(me.c.root.position, g, now);
    // Only behind the service partition. Stop before the counter so legs stay hidden behind the bar.
    const partition = me.carryingBatch && g.z > 0 ? roomApart(view.room) : null;
    const behind = partition !== null && me.pos.y < partition.shift;
    // Not in a close look at the forge (station/forgeScene3d.ts): the doll's far hand must stay behind the anvil.
    const through = (eye === rig.camera && (places.current.shade === true || townAvatar() !== null)) || view.avatarBehind;
    xray.update(me.c.root, (through || behind) && me.c.root.visible, through ? 'through' : false);
    view.world.cull?.(eye); // SQ3: the square's tight box cull (after every camera move of this frame)
    // RoomView replaces these references on edits. Wait for a pause and keep drag previews out.
    const suite = view.room.kind === 'hotel' && places.own && eye === rig.camera;
    if (suite && !places.switching) {
      if (photoRoom !== view.room || photoItems !== view.items) {
        photoRoom = view.room;
        photoItems = view.items;
        photoAt = now + 650;
      }
      if (now >= photoAt && !build.placer.active && !h.painting()) {
        rememberRoom(stage.renderer, stage.scene, rig.camera, view, side);
        photoAt = Infinity;
      }
    } else {
      if (suiteOnScreen && places.switching && suite) rememberRoom(stage.renderer, stage.scene, rig.camera, view, side);
      photoRoom = photoItems = undefined;
    }
    suiteOnScreen = suite && !places.switching;
    const draw = (): void => stage.renderer.render(stage.scene, eye);
    if (!worldCovered() && (eye !== rig.camera || !worldResting())) eye !== rig.camera && h.drawEye ? h.drawEye(draw) : draw(); // a drawn close look fills a phone's screen
  }
}
