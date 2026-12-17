import { expect, it } from 'vitest';
import { findRealmPath, getCell, kindOf, newGrid, newRealm, R_AIR, R_DIRT, R_GRASS, R_STONE, setCell, standable, steps } from '@pixel-hotel/shared';
import { stoneStair } from './stoneStair.ts';

function patch() {
  const g = newGrid(2,41425,96);
  for (let x=40; x<=56; x++) for (let z=40; z<=56; z++) {
    for (let y=3; y<=8; y++) setCell(g,x,y,z,y===8 ? R_GRASS : y>=6 ? R_DIRT : R_STONE);
  }
  return {g,r:newRealm(41425,undefined,2),start:{x:48,y:9,z:48}};
}

it('opens five real stone faces with a walk back after every break', () => {
  const {g,r,start} = patch();
  const route = stoneStair(g,r,start,0,()=>false)!;
  expect(route.filter(m=>m.kind==='t:stone')).toHaveLength(5);
  let feet = start;
  for (const {at,from,kind} of route) {
    if (feet!==from) expect(steps(g,feet).some(s=>s.cell.x===from.x && s.cell.y===from.y && s.cell.z===from.z)).toBe(true);
    feet=from;
    expect(standable(g,feet.x,feet.y,feet.z)).toBe(true);
    expect(kindOf(g,at.x,at.y,at.z)).toBe(kind);
    expect(getCell(g,at.x,at.y+1,at.z)===R_AIR || getCell(g,feet.x,at.y,feet.z)===R_AIR).toBe(true);
    setCell(g,at.x,at.y,at.z,R_AIR);
    expect(findRealmPath(g,feet,c=>c.x===start.x && c.y===start.y && c.z===start.z,start).reached).toBe(true);
  }
});

it('does not send the player into a stream or through an open shaft', () => {
  const {g,r,start} = patch();
  expect(stoneStair(g,r,start,0,()=>true)).toBeNull();
  for(let x=40;x<=56;x++)for(let z=40;z<=56;z++)setCell(g,x,4,z,R_AIR);
  expect(stoneStair(g,r,start,0,()=>false)).toBeNull();
});
