import { describe, expect, it } from 'vitest';
import { ROOMS_EMPTY, roomsView, playerForGo, residentForGo, type RoomRow, playerRooms, playerLine, enterFromLand } from './roomListModel.ts';

describe('Grand Hotel', () => {
  const doors = [{name:'Zoë',inside:2},{name:'Mila',inside:0},{name:'Ada',inside:2},{name:'Pip',inside:12}];
  it('pins Visit again once, orders by count then name and marks full rooms', () => {
    const rows = playerRooms(doors, '', 'Mila');
    expect(rows.map(r => r.name)).toEqual(['Mila','Pip','Ada','Zoë']);
    expect(rows.map(r => r.badge)).toEqual(['','Full','2','2']);
    expect(rows[1]?.full).toBe(true);
    expect(playerRooms(doors, " MILA'S ", null)).toHaveLength(1);
    expect(playerRooms(doors, 'nobody', null)).toHaveLength(0);
  });
  it('lets the server recheck a full room when the list is stale', () => {
    expect(playerRooms(doors, 'Pip', null, true)[0]).toMatchObject({ badge: 'Full', full: false });
    expect(playerRooms(doors, 'Pip', null, false)[0]).toMatchObject({ badge: 'Full', full: true });
  });
  it('gives one reason in priority order', () => {
    expect(playerLine(false,false,false)).toMatch(/Go online/);
    expect(playerLine(true,false,false)).toMatch(/square/);
    expect(playerLine(true,true,false)).toMatch(/not available/);
    expect(playerLine(true,true,true)).toMatch(/No player/);
  });
  it('leaves land before requesting a player by name', async () => {
    const order: string[] = [];
    expect(await enterFromLand(async next => {order.push('leave'); await next();}, async () => {order.push('visit'); return true;})).toBe(true);
    expect(order).toEqual(['leave','visit']);
  });
});

describe('roomsView', () => {
  const rows: RoomRow[] = [
    { id: 'a', name: 'First night', owner: 'Old Oak', townsfolk: true },
    { id: 'b', name: 'Moon hall', owner: 'Ann Hearth', townsfolk: true },
  ];
  it('an empty list gives the empty state', () => {
    expect(roomsView([], '')).toEqual({ rows: [], empty: ROOMS_EMPTY });
  });
  it('Go opens an exact resident room or owner, preserving exact player visits', () => {
    expect(residentForGo(rows, [], ' MOON hall ')).toBe('b');
    expect(residentForGo(rows, [], 'ann hearth')).toBe('b');
    expect(residentForGo(rows, [{ name: 'Moon Hall', inside: 0 }], 'moon hall')).toBeUndefined();
  });
  it('keeps an unlisted player name even when one listed room matches part of it', () => {
    const listed = [{ name: 'Mila Jane', inside: 0 }];
    const name = 'Mila';
    expect(playerRooms(listed, name, null)).toHaveLength(1);
    expect(residentForGo(rows, listed, name)).toBeUndefined();
    expect(playerForGo(listed, name) ?? name).toBe(name);
  });
  it('keeps Enter for unlisted player Moon even when only Moon hall is visible', () => {
    const name = 'Moon';
    expect(roomsView(rows, name).rows.map(r => r.name)).toEqual(['Moon hall']);
    expect(residentForGo(rows, [], name)).toBeUndefined();
    expect(playerForGo([], name) ?? name).toBe('Moon');
  });
  it('never completes partial player or resident names', () => {
    const doors = [{ name: 'Hearst', inside: 0 }];
    expect(playerForGo(doors, ' EARs ')).toBeUndefined();
    expect(playerForGo(doors, 'hear')).toBeUndefined();
    expect(playerForGo(doors, ' ')).toBeUndefined();
    expect(playerForGo([...doors, { name: 'Heart', inside: 2 }], 'hear')).toBeUndefined();
    expect(residentForGo(rows, [], ' HEAR ')).toBeUndefined();
    expect(residentForGo(rows, [], 'a')).toBeUndefined();
    expect(residentForGo(rows, [{ name: 'Hearst', inside: 0 }], 'hear')).toBeUndefined();
    expect(residentForGo(rows.slice(0, 1), [], ' ')).toBeUndefined();
  });
  it('keeps the order of the ladder, searches by room and by resident', () => {
    expect(roomsView(rows, '').rows.map((r) => r.id)).toEqual(['a', 'b']);
    expect(roomsView(rows, ' oak ').rows.map((r) => r.id)).toEqual(['a']);
    expect(roomsView(rows, 'MOON').rows.map((r) => r.id)).toEqual(['b']);
  });
  it('limits the empty message to residents when a player matches', () => {
    expect(playerForGo([{ name: 'Pip', inside: 0 }], 'Pip')).toBe('Pip');
    expect(roomsView(rows, 'Pip').empty).toBe('No matching residents.');
  });
});
