import { expect, it } from 'vitest';
import { BAG_SLOTS, MATERIAL_TYPES, createNewPlayer, hitRealmPlant, realmKey, stepRealmDrops } from '@pixel-hotel/shared';
import { fullBagHint, gardenSupper } from './gardenSupper.ts';

it('offers a stove after the crop reaches the bag, even when the seed comes first', () => {
  expect(gardenSupper([{from:'harvest', item:'turnip_seed', qty:1}, {from:'harvest', item:'turnip', qty:3}], { turnip: 3 })?.crop.id).toBe('turnip');
  expect(gardenSupper([{from:'harvest',item:'potato',qty:1}], { potato: 1 })?.crop.id).toBe('potato');
});
it('counts previously held ingredients and never adds the picked crop twice', () => {
  const barley = { from: 'harvest', item: 'barley', qty: 1 } as const;
  expect(gardenSupper([barley], { barley: 1, leek: 1 })?.line).toBe('Barley broth needs 1 more barley.');
  expect(gardenSupper([barley], { barley: 2 })?.line).toBe('Barley broth needs 1 more leek.');
  expect(gardenSupper([barley], { barley: 2, leek: 1 })?.line).toBe('At the stove: Barley broth.');
  expect(gardenSupper([barley], { turnip: 2 })).toBeNull();
});
it('routes to the harvested crop with a ready dish in a mixed pickup', () => {
  expect(gardenSupper([{ from: 'harvest', item: 'barley', qty: 1 }, { from: 'harvest', item: 'turnip', qty: 1 }],
    { barley: 1, turnip: 1 })).toMatchObject({ crop: { id: 'turnip' }, line: 'At the stove: Roasted turnip.' });
});
it('leaves seed-only, dropped, block and splice pickups alone', () => {
  expect(gardenSupper([], {})).toBeNull();
  expect(gardenSupper([{from:'drop', item:'turnip',qty:1}], {turnip: 1})).toBeNull();
  expect(gardenSupper([{from:'harvest',item:'turnip_seed',qty:2}, {from:'harvest',item:'turnip',qty:0},
    {from:'block_break',item:'dirt',qty:1}, {from:'splice',item:'brick',qty:2}], {turnip: 1})).toBeNull();
});

it('does not name a crop from a different pile when another item fails', () => {
  const generic = 'Bag full: make room, then walk over it.';
  const crop = { from:'harvest', item:'turnip', full:true } as const;
  expect(fullBagHint([{...crop, full:false}])).toBe(generic);
  expect(fullBagHint([{...crop, from:'drop'}])).toBe(generic);
  expect(fullBagHint([crop,{...crop, item:'turnip_seed'}])).toBe(generic);
  expect(fullBagHint([{...crop, item:'potato'}])).toBe('Bag full. Make room, then walk over the potato.');
});

it.each([true,false])('harvests into a full bag, existing turnip stack = %s', stacked => {
  const s = createNewPlayer(undefined, 0);
  const host = { x:4,y:3,z:4 };
  const body = { x:4.5,y:4,z:4.5 };
  s.realm.plants[realmKey(host)] = { seed:'turnip_seed',plantedAt:0,readyAt:1000 };
  const fillers = MATERIAL_TYPES.filter(m => !['turnip','turnip_seed','dirt'].includes(m.id)).slice(0,BAG_SLOTS-2);
  s.player.materials = { ...Object.fromEntries(fillers.map(m => [m.id,1])),turnip_seed:1,[stacked?'turnip':'dirt']:1 };
  expect(Object.keys(s.player.materials)).toHaveLength(BAG_SLOTS);
  const start = s.player.wallet.gems;
  const harvest = hitRealmPlant(s,host,2000,0,()=>0,body);
  if (!harvest.ok) throw Error(harvest.problem);
  expect(harvest.roll.gems).toBeGreaterThan(0);
  expect(harvest.roll.seedQty).toBeGreaterThan(0);
  let state = harvest.state;
  const lines: string[] = [];
  for (let at=2100; at<=12000; at+=100) {
    const r = stepRealmDrops(state,body,100,at);
    state = r.state;
    if (r.full.length) lines.push(fullBagHint(state.realm.drops));
  }
  expect(lines).toEqual([]); // owner 24 Dec: a new kind always fits
  expect(state.player.materials.turnip_seed).toBe(1+harvest.roll.seedQty);
  expect(state.player.wallet.gems).toBe(start+harvest.roll.gems);
  expect(state.player.materials.turnip).toBe(Number(stacked)+harvest.roll.qty);
  expect(state.realm.drops).toEqual([]);
  expect(state.player.wallet.gems).toBe(start+harvest.roll.gems);
});
