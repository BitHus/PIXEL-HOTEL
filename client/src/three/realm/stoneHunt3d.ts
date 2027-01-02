import {
  breakable, getCell, R_AIR, inRealmReach, kindOf, nearLava, realmKey, realmTreeAt, standable, steps,
  type RealmCell, type RealmGrid, type RealmState,
} from '@pixel-hotel/shared';
import type { Toast } from '../../ui/toast.ts';
import { firstHint } from '../core/hintOnce.ts';
import type { LandMark } from './guideMarkPlan.ts';
import { stoneStair, type StoneMove } from './stoneStair.ts';

interface Site {
  g: RealmGrid;
  realm: RealmState;
  feet: RealmCell;
  now: number;
  flows(x:number, y:number, z:number): boolean;
}
interface Hooks {
  ui: HTMLElement;
  toast: Toast;
  site(): Site | null;
  walk(at: RealmCell): void;
  hit(at: RealmCell): Promise<void>;
}
const same = (a: RealmCell, b: RealmCell) => a.x === b.x && a.y === b.y && a.z === b.z;

/** The optional route never repeats or follows the player to another patch. The ordinary controls stay live. */
export function createStoneHunt(h: Hooks) {
  const box = document.createElement('div');
  box.className = 'stone-hunt';
  const action = document.createElement('button');
  const stop = document.createElement('button');
  stop.textContent = '×';
  stop.setAttribute('aria-label','Stop finding stone');
  box.append(action,stop);
  box.hidden = true;
  h.ui.append(box);
  let plan: StoneMove[] = [];
  let index = 0;
  let offered = false;
  let finished = false;
  let working = false;
  let revision = 0;
  function clear() {
    revision++;
    plan = [];
    index = 0;
    finished = false;
    box.hidden = true;
  }
  stop.onclick = clear;
  function offer() {
    if (offered || !h.site()) return;
    offered = true;
    if (!firstHint('realm.findStone')) return; // once per device, not once per visit (owner 1 Jan: no repeating tips)
    const token = revision;
    h.toast('Dirt seed', {
      label: 'Find stone', keepDuringDoubleTap: true, run() {
        const site = h.site();
        if (!site || revision !== token) return;
        // Accepting the route replaces the one-time arrival card in the same HUD space.
        const deed = h.ui.querySelector<HTMLElement>('.deed3d');
        if (deed) deed.hidden = true;
        const route = stoneStair(site.g,site.realm,site.feet,site.now,site.flows);
        if (!route) return h.toast('Look under flat grass. Dig down one step at a time.');
        plan = route;
        box.hidden = false;
        update();
      },
    });
  }
  function seedFound() {
    offered = true;
    revision++;
    finished = true;
    update();
  }
  function next() {
    if (!plan.length) return null;
    const site = h.site();
    if (!site) { clear(); return null; }
    const {g,feet,realm,now} = site;
    while (index < plan.length) {
      const c = plan[index]!.at;
      if (kindOf(g,c.x,c.y,c.z) !== 'air') break;
      index++;
    }
    const move = plan[index];
    const back = finished || !move;
    const from = move && !finished ? move.from : plan[0]!.from;
    if (Math.hypot(feet.x-from.x,feet.z-from.z)>8 || !standable(g,from.x,from.y,from.z)) { clear(); return null; }
    if (!same(feet,from)) {
      if (!back && index > 0 && !steps(g,feet).some(s => same(s.cell,from))) { clear(); return null; }
      return { cell: from, walk: true, label: back ? 'Walk back up' : !index ? 'Walk to start' : feet.y === from.y ? 'Step ahead' : 'Step down' };
    }
    if (!move || finished) { clear(); return null; }
    const {x,y,z} = move.at;
    if (getCell(g,x,y+1,z) !== R_AIR && getCell(g,feet.x,y,feet.z) !== R_AIR) { clear(); return null; }
    if (kindOf(g,x,y,z) !== move.kind || !breakable(g,x,y,z) || !inRealmReach(feet,move.at,0)
        || realm.plants[realmKey(move.at)] || realmTreeAt(realm,g,move.at,now) || nearLava(g,x,y,z)) {
      clear(); return null;
    }
    return { cell: move.at, walk: false, label: move.label };
  }
  function update(): LandMark | null {
    if (working) return null;
    const n = next();
    if (!n) return null;
    if (action.textContent !== n.label) action.textContent = n.label;
    const {x,y,z} = n.cell;
    return { shape: n.walk ? 'top' : 'block', cell: n.cell, calm: false, at: {x:x+0.5,y:y+(n.walk ? 0.02 : 0.5),z:z+0.5} };
  }
  action.onclick = async () => {
    if (working) return;
    const n = next();
    if (!n || n.label !== action.textContent) { update(); return; }
    if (n.walk) { h.walk(n.cell); return; }
    working = true;
    try { await h.hit(n.cell); }
    finally { working = false; update(); }
  };
  return { offer, seedFound, update, active: () => plan.length > 0, reset() { clear(); offered = false; } };
}
