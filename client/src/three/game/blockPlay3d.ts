// BLOCKS AND PLANTS in 3D play (the 3D port of game/blockInput.ts doBlock): place a block, stack it, punch it (hold repeats at the
// block's cooldown, sliding moves on to the next one), plant a seed (soil or a block top), harvest a ripe plant, splice a second seed
// into a young plant (asks first like 2D), and walk closer when out of reach, then try again. Drawn by three/blocks/ (BlockLayer3d,
// PlantLayer3d: instanced). Every change is a GameAPI call; nothing here decides what is allowed (the problems only pick the toast).
import * as THREE from 'three';
import {
  BLOCK_REACH, BUILD_CELL, blockInCell, blockKey, blockProblem, blockReachOf, bonusesOf, blockStack, blockTapAction, cellOf, getBlockType, getClothing, inReach, isSeedId, plantInCell, plantProblem, rankOf,
  splice, spliceNeedsAsk, type BlockProblem, type BlockResult, type FurnitureItem, type GameAPI, type Point, type Room,
} from '@pixel-hotel/shared';
import { audio3d } from '../audio/audio3d.ts';
import { HoldControl, type HoldResult, type HoldTarget } from '../../input/holdControl.ts';
import type { GainPopups } from '../../ui/gainPopups.ts';
import type { Toast } from '../../ui/toast.ts';
import { askSplice } from '../../game/spliceDialog.ts';
import { guideBlockEvents, guideEvent } from './guideEvents3d.ts';
import { BlockLayer3d } from '../blocks/blocks3d.ts';
import { BLOCK_H, BLOCK_W, cellTop } from '../blocks/blockLayout.ts';
import { PlantLayer3d } from '../blocks/plants3d.ts';
import { HitLabel } from '../blocks/hitLabel.ts';
import type { Screen } from '../core/input.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';

const REFUSALS: Partial<Record<string, string>> = {
  door: 'Keep the door free.',
  door_blocked: 'That would block the way in.',
  inn_door: 'Keep the doorway free.',
  counter_blocked: 'The counter needs a way behind it.',
  seat_blocked: 'Guests could not get to a seat then.',
  wrong_room: 'That block cannot go here.',
  empty: 'None left.',
  not_buildable: 'You cannot build here.',
  no_soil: 'Seeds only grow on soil (the brown beds on the farm).',
  nothing_happens: 'Nothing happens. Both seeds are safe in your bag.',
  already_spliced: 'This cell already holds two seeds.',
  needs_soil: 'This seed needs soil or a block that holds soil (dirt, rich soil).',
  too_many_plants: 'This room cannot hold more plants.',
  stack_full: 'The stack is as high as it goes.',
  stairs: 'Nothing fits on top of stairs.',
  stacked: 'A plant needs a single block, not a stack.',
  taken: '',
};

export interface BlockPlay3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  parent: THREE.Object3D;
  canvas: HTMLCanvasElement;
  me: OwnAvatar3d;
  toast: Toast;
  popups: GainPopups;
  rayAt(s: Screen): THREE.Raycaster;
  /** The ground point under a ray (world px). */
  groundPoint(ray: THREE.Raycaster): Point | null;
  items(): readonly FurnitureItem[];
  /** A block result carried a new room (the room view and the build grid follow). */
  roomChanged(room: Room): void;
  /** The bag changed (counts on the hotbar). */
  bagChanged(): void;
  /** True while building or a panel owns the screen. */
  busy(): boolean;
}

export function setupBlockPlay3d(h: BlockPlay3dHooks) {
  const { api, me, toast } = h;
  const blocks = new BlockLayer3d(h.parent);
  const plants = new PlantLayer3d(h.parent);
  let room: Room | null = null;
  let selected: string | null = null;
  /** The player's block reach with skills (the rule uses blockReachOf too), refreshed whenever the ghost shows up. */
  let reach = BLOCK_REACH;
  let reachAsked = false;
  const refreshReach = (): void => {
    if (reachAsked) return;
    reachAsked = true;
    void api.getPlayer().then((p) => {
      reach = blockReachOf(bonusesOf(p));
      reachAsked = false;
    }, () => (reachAsked = false));
  };
  // VS 14: the name and hit bar over the block being broken (cracked results carry hits / hardness).
  const label = new HitLabel(h.ui);
  let labelAt: { c: number; r: number } | null = null;
  const labelV = new THREE.Vector3();

  const standing = (): Point[] => (me.c.walking ? [] : [{ x: me.pos.x, y: me.pos.y }]);
  const problemOf = (c: number, r: number, stand: Point[]): BlockProblem | null => {
    if (!room || selected === null) return 'empty';
    return isSeedId(selected)
      ? plantProblem(room, h.items(), c, r, { standing: stand, from: null }, undefined, selected)
      : blockProblem(room, h.items(), getBlockType(selected), c, r, { standing: stand, from: null });
  };
  /** A seed is selected and the cell is a block without a plant: a tap plants on its top (a press never punches it). */
  const seedOnBlock = (c: number, r: number): boolean => {
    if (!room || selected === null || !isSeedId(selected) || !blockInCell(room, c, r) || plantInCell(room, c, r)) return false;
    const p = problemOf(c, r, []);
    return p === null || p === 'needs_soil' || p === 'too_many_plants';
  };
  /** A block is selected and the stack has room: a tap stacks it on top. */
  const stackTap = (c: number, r: number): boolean =>
    room !== null &&
    selected !== null &&
    blockInCell(room, c, r) !== null &&
    blockTapAction({ selectedId: selected, selectedIsSeed: isSeedId(selected), hasPlant: plantInCell(room, c, r) !== null, placeProblem: problemOf(c, r, standing()) }) !== 'punch';

  // ---------- One request (the 2D doBlock) ----------
  let spliceAsked: string | null = null;
  let spliceBusy: string | null = null;
  let spliceDeclined: string | null = null;
  h.canvas.addEventListener('pointerdown', () => (spliceDeclined = null));
  const hitOrSplice = async (c: number, r: number): Promise<BlockResult> => {
    if (selected !== null && isSeedId(selected)) {
      const seed = selected;
      const key = `${c},${r},${seed}`;
      if (spliceAsked !== key) {
        if (spliceBusy === key || spliceDeclined === key) return { kind: 'refused', problem: 'taken' };
        spliceBusy = key;
        const preview = await api.previewSplice(c, r, seed);
        if (spliceNeedsAsk(preview)) {
          const yes = await askSplice(h.ui, preview);
          spliceBusy = null;
          if (!yes) {
            spliceDeclined = key;
            return { kind: 'refused', problem: 'taken' };
          }
          spliceAsked = key;
        } else spliceBusy = null;
      }
      const res = await api.spliceSeed(c, r, seed);
      if (res.kind !== 'walk') spliceAsked = null;
      if (!(res.kind === 'refused' && (res.problem === 'ripe' || res.problem === 'already_spliced'))) return res;
    }
    return api.hitPlant(c, r);
  };

  const doBlock = async (kind: 'place' | 'hit', c: number, r: number, id: string | null, o: { tries?: number; line?: boolean; hold?: boolean } = {}): Promise<HoldResult> => {
    if (!room) return 'stop';
    const was = blockStack(room, c, r);
    const wasSeed = plantInCell(room, c, r)?.seed ?? null;
    const res: BlockResult =
      kind === 'place' && id ? (isSeedId(id) ? await api.plantSeed(c, r, id) : await api.placeBlock(c, r, id)) : wasSeed ? await hitOrSplice(c, r) : await api.hitBlock(c, r);
    const soundId = kind === 'place' ? id : was[was.length - 1]?.id ?? null;
    audio3d.block(res.kind, soundId && !wasSeed && !(id && isSeedId(id)) ? { id: soundId, progress: res.kind === 'cracked' ? res.hits / res.hardness : res.kind === 'broken' ? 1 : 0 } : undefined);
    if (res.kind === 'unripe') {
      plants.shake(c, r);
      toast(res.leftMs < 60_000 ? 'Not grown yet: ready in under a minute.' : `Not grown yet: ready in ${Math.max(1, Math.ceil(res.leftMs / 60_000))} min.`);
      return 'stop';
    }
    if (res.kind === 'walk') {
      if (o.line) return 'go';
      const tries = o.tries ?? 0;
      // Too far: walk closer first, then once more (a hold goes on by itself after arriving).
      me.follow(res.path, o.hold || tries >= 2 ? null : () => void doBlock(kind, c, r, id, { tries: tries + 1 }), !o.hold);
      return 'walk';
    }
    if (res.kind === 'refused') {
      if (res.problem === 'cooldown') return 'retry';
      const text = REFUSALS[res.problem];
      if (text && !o.line) toast(text);
      return o.line ? 'go' : 'stop';
    }
    if (res.kind === 'harvested') {
      plants.harvestFx(c, r);
      if (res.clothing) {
        const c = getClothing(res.clothing);
        toast(['New clothes unlocked: ', c ? { name: c.name, rank: rankOf(res.clothing) } : res.clothing, '.']);
      }
      if (res.recipe) toast('New splice recipe found! See the Book, Splice tab.');
    } else if (res.kind === 'spliced') toast('Two seeds in one cell. Wait for it to grow, then punch it.');
    else if (res.kind === 'cracked') {
      const top = was[was.length - 1];
      blocks.punch(c, r, top?.id, { x: me.pos.x / BUILD_CELL, z: me.pos.y / BUILD_CELL }, was.length - 1);
      if (top) {
        label.show(`${c},${r}`, getBlockType(top.id).name, res.hits, res.hardness, performance.now());
        labelAt = { c, r };
      }
    } else if (res.kind === 'broken') {
      label.hide();
      const top = was[was.length - 1];
      if (top) blocks.breakFx(c, r, top.id, was.length - 1);
    }
    guideBlockEvents(res.kind, res.gains, { c, r }, id);
    if (res.kind === 'spliced') {
      // GUIDE V2: the pair's result is the rich soil seed (step 9); the rule is shared/src/splice.ts, read-only here.
      const plant = res.room.plants?.[blockKey(c, r)];
      if (plant?.with && splice(plant.seed, plant.with) === 'rich_soil_seed') guideEvent('rich_soil_spliced', { c, r });
    }
    setRoom(res.room);
    h.roomChanged(res.room);
    h.popups.show(res.gains);
    h.bagChanged();
    return res.kind === 'broken' || res.kind === 'harvested' || res.kind === 'spliced' ? 'stop' : 'go';
  };

  // ---------- What is under the pointer ----------
  /** The block cell (top of its stack) or plant cell under a screen point, else the floor cell, or null. */
  const cellAt = (s: Screen): { c: number; r: number; on: 'block' | 'plant' | 'floor' } | null => {
    const ray = h.rayAt(s);
    const p = plants.pick(ray);
    if (p) return { ...p, on: 'plant' };
    const b = blocks.pick(ray);
    if (b) return { c: b.c, r: b.r, on: 'block' };
    const g = h.groundPoint(ray);
    return g ? { ...cellOf(g), on: 'floor' } : null;
  };
  /** A held thing under the pointer (a block to punch, a plant to harvest), or null. */
  const holdTargetAt = (s: Screen): HoldTarget | null => {
    if (!room || room.kind === 'lakeside' || h.busy()) return null;
    const at = cellAt(s);
    if (!at || at.on === 'floor') return null;
    const { c, r } = at;
    if (blockInCell(room, c, r) && !seedOnBlock(c, r) && !stackTap(c, r)) return { kind: 'block', c, r };
    if (plantInCell(room, c, r) && !blockInCell(room, c, r)) return { kind: 'plant', c, r };
    return null;
  };

  const hold = new HoldControl({
    now: () => performance.now(),
    walking: () => me.c.walking,
    hit: async (t) => {
      if (t.kind === 'block' || t.kind === 'plant') return doBlock('hit', t.c, t.r, null, { hold: true });
      if (t.kind === 'line') return selected === null ? 'stop' : doBlock('place', t.c, t.r, selected, { line: true });
      return 'stop';
    },
  });
  let lineCell = '';

  // ---------- TARGET GHOST (VS 1): the exact cell a tap or hold would act on ----------
  // One reusable group (a translucent box + a solid outline + a dashed outline). In reach: bright, solid outline. Out of reach (the avatar
  // would walk closer first): dim, dashed, grey. PC: on hover with something selected; touch: while the finger is down.
  const ghost = new THREE.Group();
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const fillMat = new THREE.MeshBasicMaterial({ color: 0x63c74d, transparent: true, opacity: 0.35, depthWrite: false });
  const edgeGeo = new THREE.EdgesGeometry(boxGeo);
  const solidMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
  const dashMat = new THREE.LineDashedMaterial({ color: 0xc0cbdc, transparent: true, opacity: 0.55, dashSize: 0.12, gapSize: 0.1 });
  const solidLines = new THREE.LineSegments(edgeGeo, solidMat);
  const dashLines = new THREE.LineSegments(edgeGeo, dashMat);
  dashLines.computeLineDistances();
  for (const o of [new THREE.Mesh(boxGeo, fillMat), solidLines, dashLines]) {
    o.renderOrder = 5;
    ghost.add(o);
  }
  ghost.visible = false;
  h.parent.add(ghost);
  /** The screen point being aimed at (hover or finger down), or null. */
  let aim: Screen | null = null;
  let aimTouch = false;
  const GHOST_PLACE = 0x63c74d;
  const GHOST_BAD = 0xe43b44;
  const GHOST_PUNCH = 0xfeae34;

  /** What the ghost shows for the cell under the pointer: place / plant / stack on it, or punch what is there. */
  const ghostAt = (s: Screen): { c: number; r: number; color: number; punch: boolean } | null => {
    if (!room || room.kind === 'lakeside' || h.busy()) return null;
    const at = cellAt(s);
    if (!at) return null;
    const { c, r } = at;
    const hasBlock = blockInCell(room, c, r) !== null;
    const hasPlant = plantInCell(room, c, r) !== null;
    if (selected !== null && (at.on === 'floor' || stackTap(c, r) || seedOnBlock(c, r))) {
      if (at.on === 'floor' && (hasBlock || hasPlant)) return null;
      return { c, r, color: problemOf(c, r, []) === null ? GHOST_PLACE : GHOST_BAD, punch: false };
    }
    if (at.on !== 'floor' && (hasBlock || hasPlant) && (aimTouch || selected !== null)) return { c, r, color: GHOST_PUNCH, punch: true };
    return null;
  };
  const updateGhost = (): void => {
    const g = aim && room ? ghostAt(aim) : null;
    if (!g || !room) {
      ghost.visible = false;
      return;
    }
    if (!ghost.visible) refreshReach();
    const seed = selected !== null && isSeedId(selected) && !g.punch;
    const hasBlock = blockInCell(room, g.c, g.r) !== null;
    const top = cellTop(room, g.c, g.r);
    const sw = g.punch ? 1.02 : seed ? 0.7 : 1;
    const sy = g.punch ? (hasBlock ? BLOCK_H * 1.02 : 0.8) : (seed ? 0.1 : 1) * BLOCK_H;
    ghost.scale.set(sw * BLOCK_W, sy, sw * BLOCK_W);
    // A punch box wraps the top block (or the plant); a place box sits on the cell top.
    ghost.position.set(g.c + 0.5, g.punch ? top - (hasBlock ? BLOCK_H / 2 : -sy / 2) : top + sy / 2 + 0.005, g.r + 0.5);
    const near = inReach(me.pos, g.c, g.r, reach);
    fillMat.color.set(g.color);
    fillMat.opacity = near ? 0.35 : 0.1;
    solidLines.visible = near;
    dashLines.visible = !near;
    ghost.visible = true;
  };
  h.canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') aim = selected !== null ? { x: e.clientX, y: e.clientY } : null;
    else if (aim) aim = { x: e.clientX, y: e.clientY };
  });
  h.canvas.addEventListener('pointerdown', (e) => {
    aimTouch = e.pointerType !== 'mouse';
    aim = { x: e.clientX, y: e.clientY };
  });
  const aimEnd = (e: PointerEvent): void => {
    if (e.pointerType !== 'mouse') aim = null;
  };
  h.canvas.addEventListener('pointerup', aimEnd);
  h.canvas.addEventListener('pointercancel', aimEnd);
  h.canvas.addEventListener('pointerleave', () => (aim = null));

  function setRoom(next: Room): void {
    if (!room || room.id !== next.id) label.hide();
    room = next;
    const now = Date.now();
    blocks.set(next, now);
    plants.set(next, now);
  }

  return {
    blocks,
    plants,
    setRoom,
    get selected(): string | null {
      return selected;
    },
    /** The hotbar picked a block or seed (null = put away). */
    select(id: string | null): boolean {
      selected = id;
      if (id === null && aim && !aimTouch) aim = null;
      if (id !== null && room?.kind === 'lakeside') toast('Blocks and seeds do not go on the lakeside. Try the farm, the tavern or your room.');
      return true;
    },
    /** A press: a block or plant under it is hit at once and again while held. True = the press is ours. */
    press(s: Screen): boolean {
      const t = holdTargetAt(s);
      if (!t) return false;
      hold.start(t);
      return true;
    },
    /** The held press slid: aim at the block or plant under it now. */
    move(s: Screen): void {
      if (!hold.repeating) return;
      const t = holdTargetAt(s);
      if (t) hold.retarget(t);
    },
    release(): void {
      hold.stop();
    },
    /** A tap with a block or seed selected: place it, stack it or plant it. True = used (else the tap walks). */
    tap(s: Screen): boolean {
      if (!room || selected === null || room.kind === 'lakeside') return false;
      const at = cellAt(s);
      if (!at) return false;
      const { c, r } = at;
      if (seedOnBlock(c, r)) {
        const why = problemOf(c, r, standing());
        if (why === null) void doBlock('place', c, r, selected);
        else toast(REFUSALS[why] ?? '');
        return true;
      }
      if (blockInCell(room, c, r) || plantInCell(room, c, r)) {
        if (!stackTap(c, r)) return false;
        void doBlock('place', c, r, selected);
        return true;
      }
      const problem = problemOf(c, r, standing());
      if (problem === null) {
        void doBlock('place', c, r, selected);
        return true;
      }
      if (problem === 'no_soil') {
        toast(REFUSALS.no_soil!);
        return false;
      }
      if (REFUSALS[problem] && !['wrong_room', 'empty', 'not_buildable', 'taken'].includes(problem)) {
        toast(REFUSALS[problem]!);
        return true;
      }
      return false;
    },
    /** Holding still on the floor with a BLOCK selected places a line of blocks along the cells the pointer passes. True = used. */
    holdPlace(s: Screen): boolean {
      if (!room || selected === null || isSeedId(selected) || room.kind === 'lakeside') return false;
      const at = cellAt(s);
      if (!at || at.on !== 'floor') return lineCell !== '';
      const key = `${at.c},${at.r}`;
      if (lineCell === '') hold.start({ kind: 'line', c: at.c, r: at.r });
      else if (key !== lineCell) hold.push([{ c: at.c, r: at.r }]);
      lineCell = key;
      return true;
    },
    /** A press ended (any): the next hold starts a new line. */
    pressEnded(): void {
      lineCell = '';
    },
    update(dt: number, t: number): void {
      hold.tick();
      updateGhost();
      if (label.key !== null && labelAt && room) {
        const cam = h.rayAt({ x: 0, y: 0 }).camera;
        labelV.set(labelAt.c + 0.5, cellTop(room, labelAt.c, labelAt.r) + 0.25, labelAt.r + 0.5).project(cam);
        const rc = h.canvas.getBoundingClientRect();
        label.place(rc.left + ((labelV.x + 1) / 2) * rc.width, rc.top + ((1 - labelV.y) / 2) * rc.height, performance.now());
      }
      const now = Date.now();
      blocks.update(dt, now);
      plants.update(dt, t, now);
    },
    /** For the e2e hook and the stats line. */
    stats: () => ({ ...blocks.stats(), plants: plants.count(), selected }),
  };
}

export type BlockPlay3d = ReturnType<typeof setupBlockPlay3d>;
