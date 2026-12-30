// YOUR OWN FISH IN THE TANK (30 Dec 2026, owner: "I want to choose which fish swim in each aquarium"): a tap on an aquarium slides the bag up with your fish
// (one place per kind and size); a tap on a fish puts it in, a tap on a fish of the tank takes that very fish back. An empty tank fills itself with your
// best catches, as before. The bag, the flying picture and the dragging are station/stationBag3d.ts. The room moves up a little, so the tank is never behind
// the bag while you choose. No rules here: shared showcase.ts setShown moves the fish. On a visit a tap only makes the fish dart.
import * as THREE from 'three';
import { FISH_SIZE_NAMES, getFurnitureType, getMaterialType, weekIndexOf, weighInTarget, type FishSize, type FurnitureItem, type GameAPI, type MaterialId, type ShowcaseView } from '@pixel-hotel/shared';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import type { Panels } from '../../ui/panels.ts';
import type { CameraRig } from '../core/cameraRig.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { createStationBag } from '../station/stationBag3d.ts';
import type { Fit } from '../station/stationFit.ts';
import type { InvEntry } from './inventoryModel3d.ts';

const SHORT: Readonly<Record<FishSize, string>> = { small: 'S', medium: 'M', large: 'L', huge: 'XL' };
/** One place in the sheet = one kind of one size. */
const keyOf = (id: string, size: FishSize): string => `${id}:${size}`;
const partsOf = (key: string): { id: string; size: FishSize } => {
  const [id, size] = key.split(':') as [string, FishSize];
  return { id, size };
};

/** One tap = one fish in the chosen spot, else the first free one; a hold fills the tank with that kind. */
export function fitTank(slots: ShowcaseView['slots'], have: number, all = false, picked: number | null = null): Fit {
  if (have < 1) return { puts: [], why: 'None left in your bag.' };
  const free = slots.flatMap((s, i) => (s ? [] : [i])).sort((a, b) => Number(b === picked) - Number(a === picked));
  if (free.length === 0) return { puts: [], why: 'The tank is full. Tap a fish in it to take it out.' };
  return { puts: free.slice(0, all ? have : 1).map((slot) => ({ slot, qty: 1 })) };
}

/** The line over the bag while there is room in the tank. */
export function tankLine(v: ShowcaseView, featured: string): string {
  if (v.slots.some((s) => s)) return 'Tap a fish to add it. Tap one in the tank to take it out.';
  const week = v.swim?.find((f) => f.id === featured);
  if (week) return `Fish of the week in here: your ${getMaterialType(week.id as MaterialId).name}, ${week.cm} cm. Tap a fish to choose your own.`;
  return 'Your best catches swim in here. Tap a fish to choose your own.';
}

export interface TankBagHooks {
  api: GameAPI;
  ui: HTMLElement;
  panels: Panels;
  view: RoomView3d;
  rig: Pick<CameraRig, 'setLift' | 'lift'>;
  toScreen(p: THREE.Vector3): { x: number; y: number };
  /** The GameAPI answered with new items: the room, build mode and the bag follow (main.ts itemsChanged). */
  itemsChanged(items: FurnitureItem[]): void;
}
export interface TankBag3d {
  open(uid: number): void;
  /** Every frame. */
  tick(): void;
}

export function setupTankBag3d(h: TankBagHooks): TankBag3d {
  let v: ShowcaseView | null = null;
  let asked = 0;
  let lifted = false;
  const [LOW, HIGH] = [new THREE.Vector3(), new THREE.Vector3()];
  const full = (): boolean => v !== null && v.slots.every((s) => s);

  const set = async (slot: number, id: string | null, size?: FishSize): Promise<boolean> => {
    if (!v) return false;
    const r = await h.api.setShown(v.uid, slot, id, size);
    if (!r) return false;
    v = r.view;
    h.itemsChanged(r.items);
    return true;
  };

  const bag = createStationBag(h.ui, {
    id: 'aquarium',
    title: () => (v ? `${getFurnitureType(v.typeId).name} · ${v.slots.filter((s) => s).length}/${v.slots.length}` : 'Aquarium'),
    hint: () => (v ? tankLine(v, weighInTarget(weekIndexOf(Date.now())).id) : ''),
    empty: 'Free spot: tap a fish in your bag',
    inventory: () => ({}) as never, // `entries` says what is there
    entries: () =>
      (v?.choices ?? []).map((c): InvEntry => ({
        id: keyOf(c.id, c.size!), kind: 'material', icon: materialIconUrl(c.id as MaterialId), tab: 'food', name: `${FISH_SIZE_NAMES[c.size!]} ${c.name}`, rank: c.rank, count: c.count ?? 0, hotbar: null, bagSlot: null,
      })),
    tag: (key) => SHORT[partsOf(key).size],
    slots: () => (v?.slots ?? []).map((s, slot) => ({ slot, icon: s ? materialIconUrl(s.id as MaterialId) : null, name: s ? `${FISH_SIZE_NAMES[s.size!]} ${s.name}` : '', count: s ? 1 : 0, single: true, ...(s ? { note: FISH_SIZE_NAMES[s.size!] } : {}), act: 'Tap to take it out' })),
    fit: (_key, have, all, picked) => fitTank(v?.slots ?? [], have, all, picked),
    put: (key, slot) => set(slot, partsOf(key).id, partsOf(key).size),
    take: (slot) => set(slot, null),
    first: () => (full() ? { line: 'The tank is full. Tap a fish in it to take it out.' } : v?.roomFull ? { line: 'This room is full of fish. Take one out of a tank first.' } : null),
    need: () => ({ line: v?.slots.some((s) => s) ? 'No more fish in your bag. Tap one in the tank to take it out.' : 'No fish in your bag. Catch one at the lake; your best catches swim in here by themselves.' }),
    extra: () => (v && v.slots.filter((s) => s).length > 1 ? {
      label: 'All back',
      run: () => void (async () => {
        for (let i = 0; i < (v?.slots.length ?? 0); i++) if (v?.slots[i]) await set(i, null);
        bag.update();
      })(),
    } : null),
    anchor: () => (box(), h.toScreen(HIGH)),
  });
  h.panels.add('aquarium', bag.el, undefined, () => {
    asked++;
    v = null;
  });

  const BOX = new THREE.Box3();
  /** The bottom and the top of the tank on show. */
  function box(): void {
    const model = v && h.view.model(v.uid);
    if (!model) return;
    BOX.setFromObject(model);
    BOX.getCenter(LOW).setY(BOX.min.y);
    HIGH.copy(LOW).setY(BOX.max.y + 0.1);
  }

  return {
    open(uid) {
      const run = ++asked;
      void h.api.getShowcase(uid).then((now) => {
        if (run !== asked || !now || now.kind !== 'tank' || now.visit) return;
        v = now;
        bag.open();
        h.panels.show('aquarium');
      });
    },
    tick() {
      const on = h.panels.open === 'aquarium' && v !== null;
      if (!on) {
        if (lifted) h.rig.setLift(0);
        lifted = false;
        return;
      }
      box();
      const sheet = bag.el.querySelector('.sb-sheet')?.getBoundingClientRect().height ?? 0;
      const want = innerHeight - sheet - 26;
      h.rig.setLift(Math.max(0, Math.round(h.toScreen(LOW).y + h.rig.lift - want)));
      lifted = true;
      bag.frame();
    },
  };
}
