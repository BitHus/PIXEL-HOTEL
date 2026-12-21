import { expect, it } from 'vitest';
import { createNewPlayer, onMainDoor, saveKey, seededRng, supplyGoal, toSaveText, tryNext, type TavernView } from '@pixel-hotel/shared';
import { LocalGameAPI } from '../../api/localGameAPI.ts';
import { memoryStorage } from '../../api/saveStorage.ts';
import { prepareInn } from '../../api/roomsApi.ts';
import { seedDoor } from './seedDoor.ts';

const start = { ...createNewPlayer(undefined, 1000), playerCreated:true };
const room = start.rooms.find(r=>r.id===start.player.shopRoomId)!;
const view: Pick<TavernView,'roomId'|'tray'|'serveQueue'|'toTap'> = { roomId:room.id, tray:[], serveQueue:[] };
const bag = { potato:1 };
const supply = supplyGoal(bag,true)!;
const goal = tryNext({now:1000,farm:null,commissions:null,brews:[],cooks:[],quests:[],book:[],gear:[],supply})[0]!;
const inside = { x:320, y:200 };

it('links the real Root ale shortage to a reachable mat in the first tavern', async () => {
  expect(goal).toMatchObject({loop:'supply',go:'square',title:expect.stringMatching(/turnips.*root ale/i)});
  let now = 1000;
  const {api} = LocalGameAPI.open(memoryStorage({[saveKey()]:toSaveText(start,now)}),()=>now,seededRng(7));
  prepareInn(api);
  await api.enterRoom(room.id);
  const barrel = start.items.find(i=>i.typeId==='brewing_barrel')!;
  const there = await api.walk({x:barrel.x,y:barrel.y+16});
  expect(there?.length).toBeGreaterThan(1);
  for (let i=0;i<100;i++) { now+=200; api.update(); }
  const mat = seedDoor(room, there!.at(-1)!, view, bag, goal.title)!;
  expect(onMainDoor(room,mat)).toBe(true);
  const path = await api.walk(mat);
  expect(path?.length).toBeGreaterThan(1);
  expect(onMainDoor(room,path!.at(-1)!)).toBe(true);
  expect(seedDoor(room,mat,view,bag,goal.title)).toBeUndefined();
});

it('does not send a keeper with enough seeds or crops back to the seller', () => {
  expect(seedDoor(room,inside,view,{...bag,turnip_seed:1},goal.title)).toBeUndefined();
  expect(seedDoor(room,inside,view,{...bag,turnip:2},goal.title)).toBeUndefined();
  expect(seedDoor(room,inside,view,bag,'Other brew')).toBeUndefined();
});

it('leaves the service route and other rooms alone', () => {
  for (const change of [{toTap:true},{serveQueue:[-12]},{roomId:room.id+1},{tray:[{item:'root_ale' as const}]}]) {
    expect(seedDoor(room,inside,{...view,...change},bag,goal.title)).toBeUndefined();
  }
});
