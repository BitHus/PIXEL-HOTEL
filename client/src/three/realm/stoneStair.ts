import {
  breakable, getCell, islandGen, kindOf, nearLava, protectedPlot, realmKey, realmTreeAt, R_AIR, R_WATER,
  standable, steps, type RealmCell, type RealmGrid, type RealmState,
} from '@pixel-hotel/shared';

export interface StoneMove {
  at: RealmCell;
  from: RealmCell;
  kind: string;
  label: string;
}
const directions = [[-1,0],[0,-1],[1,0],[0,1]] as const;

/** A dry staircase in untouched local soil. The floor of every step survives the whole dig.
 * Up to two steps from the player, four orientations each, checked only when requested. */
export function stoneStair(g: RealmGrid, realm: RealmState, feet: RealmCell, now: number,
  flows: (x: number, y: number, z: number) => boolean): StoneMove[] | null {
  if (!islandGen(g.gen) || !standable(g, feet.x, feet.y, feet.z)) return null;
  const starts = [feet];
  const visited = new Set([realmKey(feet)]);
  for (let depth=0; depth<2; depth++) {
    for (const pos of starts.slice()) for (const {cell} of steps(g,pos)) {
      if (visited.has(realmKey(cell)) || nearLava(g,cell.x,cell.y,cell.z)) continue;
      visited.add(realmKey(cell));
      starts.push(cell);
    }
  }
  for (const start of starts) for (const [dx,dz] of directions) {
    const cell = (i: number, depth: number, side = 0): RealmCell => ({
      x: start.x + dx * i + dz * side, y: start.y - depth, z: start.z + dz * i - dx * side,
    });
    if (start.y < 6 || nearLava(g,start.x,start.y,start.z) || kindOf(g,start.x,start.y-1,start.z) !== 'grass') continue;
    const plan: StoneMove[] = [];
    let from = start;
    let ok = true;
    const dig = (at: RealmCell, kind: string, label: string) => {
      const {x,y,z} = at;
      if (!ok || kindOf(g,x,y,z) !== kind || !breakable(g,x,y,z) || protectedPlot(g,x,z)
          || realm.plants[realmKey(at)] || realmTreeAt(realm,g,at,now) || nearLava(g,x,y,z)
          || getCell(g,x,y+1,z) === R_WATER || flows(x,y+1,z)
          || directions.some(([u,v]) => getCell(g,x+u,y,z+v) === R_WATER || flows(x+u,y,z+v))) {
        ok = false;
        return;
      }
      plan.push({at,from,kind,label});
    };
    for (let i=1; i<=4 && ok; i++) {
      const top = cell(i,0);
      if (flows(top.x,top.y,top.z) || getCell(g,top.x,top.y,top.z) !== R_AIR || getCell(g,top.x,top.y+1,top.z) !== R_AIR) ok = false;
      const floor = cell(i,i+1);
      if (kindOf(g,floor.x,floor.y,floor.z) !== (i<=2 ? 't:dirt' : 't:stone')) ok = false;
      for (let j=1; j<=i; j++) dig(cell(i,j), j===1 ? 'grass' : j===4 ? 't:stone' : 't:dirt',
        j===4 ? 'Punch stone' : 'Dig step ' + i + '/4');
      from = cell(i,i);
    }
    if (!ok) continue;
    // Leave the entrance step behind the player intact. The last two rocks share a short gallery.
    dig(cell(4,4,1),'t:stone','Punch stone');
    dig(cell(4,4,-1),'t:stone','Punch stone');
    dig(cell(5,4),'t:stone','Punch stone');
    dig(cell(5,3),'t:dirt','Clear headroom');
    from = cell(5,4);
    dig(cell(6,4),'t:stone','Punch stone');
    const floor = cell(5,5);
    if (ok && kindOf(g,floor.x,floor.y,floor.z) === 't:stone') return plan;
  }
  return null;
}
