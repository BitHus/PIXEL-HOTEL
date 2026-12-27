// Audit 27 Dec: S2 (a made-up save with a huge room), S5 / S6 (report abuse, lost lines), S7 (login lockout), S9 (deleted players in reports).
import { gzipSync } from 'node:zlib';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  buildNavGrid, createNewPlayer, createRoom, LIVE_AUTOMUTE_MS, LIVE_CHAT_LOG_MS, LIVE_REPORT_DONE_KEEP_MS, LIVE_REPORTER_AGE_MS, roomFromView, ROOM_SIDE_MAX, toSaveText, type GameState, type Room,
} from '@pixel-hotel/shared';
import { registerAccount } from './accounts.ts';
import { deleteAccount } from './admin.ts';
import { loadConfig } from './config.ts';
import { openDb, type Db } from './db.ts';
import { createApiServer } from './http.ts';
import { addChatReport, chatContext, chatLine, chatMutedUntil, closeReports, FORMER_PLAYER, listReports, logChat, pruneReports } from './moderation.ts';
import { claimPublicName, loadState } from './rooms.ts';
import { buildRoomView, VIEW_ITEMS_MAX } from './roomView.ts';
import { putSave } from './saves.ts';

const T0 = 1_800_000_000_000;
const DAY = 86_400_000;
let now = T0;
let db: Db;
let base = '';
let close: () => Promise<void>;

beforeEach(async () => {
  now = T0;
  db = openDb(':memory:');
  const server = createApiServer({ config: loadConfig({ PB_BCRYPT_COST: '4', PB_IP_KEY: 'k', PB_TRUST_PROXY: '1' }), db, now: () => now });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  close = () => new Promise<void>((r) => server.close(() => r()));
});
afterEach(async () => {
  await close();
  db.close();
});

async function acc(name: string, at = T0 - 30 * DAY): Promise<number> {
  const r = await registerAccount(db, { username: name, password: 'correct horse', age13: true }, 4, at);
  if (!r.ok) throw new Error(r.error);
  claimPublicName(db, r.accountId, `${name} Pub`);
  return r.accountId;
}

const player = (): GameState => ({ ...createNewPlayer(undefined, 0), playerCreated: true });
const withHotel = (s: GameState, change: Partial<Room>): GameState => ({ ...s, rooms: s.rooms.map((r) => (r.kind === 'hotel' ? { ...r, ...change } : r)) });
const hotelOf = (s: GameState): Room => s.rooms.find((r) => r.kind === 'hotel')!;

describe('S2: a made-up save cannot freeze the server', () => {
  it('a save with a room of an impossible size is refused before it is read; every real room fits', async () => {
    const id = await acc('Alice');
    for (const w of [1e15, ROOM_SIDE_MAX + 1, '1e15', [9e9]] as unknown[]) {
      const text = toSaveText(withHotel(player(), { w: w as number }), T0);
      expect(putSave(db, id, text, T0, 3), String(w)).toEqual({ ok: false, error: 'bad_state' });
      // Also as an old version (the migrations walk the rooms too).
      expect(putSave(db, id, JSON.stringify({ ...JSON.parse(text), version: 40 }), T0, 3)).toEqual({ ok: false, error: 'bad_state' });
    }
    expect(putSave(db, id, toSaveText(player(), T0).replace(/"h":\d+/, '"h":1e999'), T0, 3)).toEqual({ ok: false, error: 'bad_state' });
    expect(putSave(db, id, toSaveText(player(), T0), T0, 3).ok).toBe(true);
    for (const shape of ['square', 'long', 'l_shape', 'plus', 'wide_hall']) for (const l of [1, 2, 3] as const) {
      const r = createRoom(1, 'hotel', l, 1, shape);
      expect(Math.max(r.w, r.h)).toBeLessThan(ROOM_SIDE_MAX);
      const s = withHotel(player(), { shape, level: l, w: r.w, h: r.h });
      expect(buildRoomView(s, hotelOf(s).id, 1)!.room).toMatchObject({ w: r.w, h: r.h, level: l, shape }); // a real room looks as before
    }
  });
  it('one that was stored before the check is not read either', async () => {
    const id = await acc('Alice');
    db.prepare('INSERT INTO saves (account_id, revision, version, saved_at, blob) VALUES (?, 1, 79, 1, ?)').run(id, gzipSync(toSaveText(withHotel(player(), { w: 1e15 }), T0)));
    expect(loadState(db, id)).toBeNull();
  });
  it('the view takes the size from the shape, drops cells off the floor plan and caps the items', () => {
    const s = player();
    const hotel = hotelOf(s);
    const type = s.items.find((i) => i.roomId !== null)!.typeId;
    const cells = Object.fromEntries(Array.from({ length: 5000 }, (_, i) => [`${i % 90},${Math.floor(i / 90)}`, 'bare']));
    const big = { ...withHotel(s, { w: 1e15, h: 1e15, floorCells: cells }), items: Array.from({ length: VIEW_ITEMS_MAX + 500 }, (_, i) => ({ uid: i + 1, typeId: type, ownerId: 1, roomId: hotel.id, x: 96, y: 160, facing: 'down' as const, onItemUid: null })) };
    const view = buildRoomView(big, hotel.id, 1)!;
    expect(view.room).toMatchObject({ w: hotel.w, h: hotel.h });
    expect(Object.keys(view.room.floorCells).length).toBeLessThanOrEqual((hotel.w / 32) * (hotel.h / 32));
    expect(view.items).toHaveLength(VIEW_ITEMS_MAX);
    // A view stored by an older server is put right as well.
    expect(roomFromView({ ...view, room: { ...view.room, w: 1e15, h: 1e15 } })!.room).toMatchObject({ w: hotel.w, h: hotel.h });
  });
  it('the walk grid itself refuses an impossible size', () => {
    const r = createRoom(1, 'hotel', 1, 1);
    for (const w of [1e15, Infinity]) expect(() => buildNavGrid({ ...r, w }, [])).toThrow(RangeError);
  });
});

const report = (by: number, target: number, note: string, at = now) => addChatReport(db, { reporterId: by, targetId: target, space: 'square', kind: 'rude', note, context: [] }, at);

describe('S5: auto-mute cannot be used to silence somebody', () => {
  it('each mute needs 3 new reporters; reporting again never starts one', async () => {
    const t = await acc('Target');
    const r: number[] = [];
    for (let i = 0; i < 6; i++) r.push(await acc(`Rep${i}x`));
    report(r[0]!, t, 'a');
    report(r[1]!, t, 'a');
    expect(report(r[2]!, t, 'a').autoMutedUntil).toBe(T0 + LIVE_AUTOMUTE_MS);
    now += LIVE_AUTOMUTE_MS + 1;
    for (const x of [0, 1, 2, 3, 4, 3, 4]) expect(report(r[x]!, t, 'b').autoMutedUntil).toBeNull();
    expect(chatMutedUntil(db, t, now)).toBeNull();
    expect(report(r[5]!, t, 'b').autoMutedUntil).toBe(now + LIVE_AUTOMUTE_MS);
  });
  it('reports without a said line and reports of brand new accounts are stored but do not mute', async () => {
    const t = await acc('Target');
    for (let i = 0; i < 3; i++) expect(report(await acc(`Old${i}x`), t, '').autoMutedUntil).toBeNull();
    for (let i = 0; i < 3; i++) expect(report(await acc(`New${i}x`, T0 - LIVE_REPORTER_AGE_MS + 1), t, 'a').autoMutedUntil).toBeNull();
    expect(listReports(db)).toHaveLength(6);
  });
});

describe('S6: reports do not flood the list and keep their line', () => {
  it('a second report of the same player is added to the open one: both lines, the worst kind', async () => {
    const [a, t] = [await acc('Alice'), await acc('Target')];
    const one = report(a, t, 'first line');
    expect(addChatReport(db, { reporterId: a, targetId: t, space: 'square', kind: 'unsafe', note: 'second line', context: [{ lineId: 2, name: 'Target Pub', text: 'second line', at: now, target: true }] }, now).reportId).toBe(one.reportId);
    report(a, t, '');
    report(a, t, 'first line');
    expect(listReports(db)).toMatchObject([{ kind: 'chat:unsafe', note: 'first line | second line', context: [{ text: 'second line' }] }]);
    closeReports(db, [one.reportId]);
    expect(report(a, t, 'third').reportId).not.toBe(one.reportId); // a handled one is never reopened
  });
  it('the line and what was said before it come from the chat log, only for the right speaker and place', async () => {
    const [a, t] = [await acc('Alice'), await acc('Target')];
    logChat(db, 'square', a, 'Alice Pub', 'hi', now);
    const id = logChat(db, 'square', t, 'Target Pub', 'nasty', now);
    for (let i = 0; i < 40; i++) logChat(db, 'square', a, 'Alice Pub', `busy ${i}`, now);
    logChat(db, 'hotel', a, 'Alice Pub', 'elsewhere', now);
    expect(chatLine(db, id, 'square', t)).toBe('nasty');
    expect(chatLine(db, id, 'hotel', t)).toBeNull();
    expect(chatLine(db, id, 'square', a)).toBeNull();
    expect(chatContext(db, id, 'square', t, 10).map((l) => [l.text, l.target === true])).toEqual([['hi', false], ['nasty', true]]);
  });
});

describe('S9: a deleted player is gone from the reports too', () => {
  it('the name and the lines go, as speaker, bystander and reporter; the row and the lines of others stay', async () => {
    const [a, t, b] = [await acc('Alice'), await acc('Target'), await acc('Bobby')];
    const l1 = logChat(db, 'square', t, 'Older Name', 'before my new name', now);
    const context = [
      { lineId: l1, name: 'Older Name', text: 'before my new name', at: now },
      { lineId: 900, name: 'Alice Pub', text: 'stop it target pub', at: now },
      { lineId: 901, name: 'Target Pub', text: 'nasty', at: now, target: true },
    ];
    addChatReport(db, { reporterId: a, targetId: t, space: 'room:target pub', kind: 'rude', note: 'nasty', context }, now);
    addChatReport(db, { reporterId: t, targetId: b, space: 'square', kind: 'rude', note: 'bobby said', context: [{ lineId: 902, name: 'Bobby Pub', text: 'bobby said', at: now, target: true }, { lineId: 903, name: 'Target Pub', text: 'secret', at: now }] }, now);
    expect(deleteAccount(db, 'Target')).toEqual({ ok: true });
    const all = JSON.stringify(db.prepare('SELECT * FROM reports').all());
    for (const gone of [/target pub/i, /older name/i, /nasty/, /secret/, /before my new name/]) expect(all).not.toMatch(gone);
    const [r1, r2] = listReports(db);
    expect(r1).toMatchObject({ target: null, reporter: 'Alice', note: '' });
    expect(r1!.context[1]).toMatchObject({ name: 'Alice Pub', text: `stop it ${FORMER_PLAYER}` });
    expect(r2).toMatchObject({ target: 'Bobby', reporter: null, note: 'bobby said' });
  });
  it('only whole words go: a short name inside another word stays', async () => {
    const [a, , b] = [await acc('Alice'), await acc('Target'), await acc('Bobby')];
    db.prepare("UPDATE accounts SET public_name = 'Bob', public_name_key = 'bob' WHERE username = 'Target'").run();
    addChatReport(db, { reporterId: a, targetId: b, space: 'square', kind: 'rude', note: 'bobber, BOB! bob2', context: [] }, now);
    expect(deleteAccount(db, 'Target')).toEqual({ ok: true });
    expect(listReports(db)[0]!.note).toBe(`bobber, ${FORMER_PLAYER}! bob2`);
  });
  it('the texts of handled reports go after 30 days, open ones stay', async () => {
    const [a, b, t] = [await acc('Alice'), await acc('Bobby'), await acc('Target')];
    const done = report(a, t, 'x').reportId;
    report(b, t, 'y');
    closeReports(db, [done]);
    expect(LIVE_REPORT_DONE_KEEP_MS).toBeGreaterThan(LIVE_CHAT_LOG_MS);
    expect(pruneReports(db, now + LIVE_REPORT_DONE_KEEP_MS - 1)).toBe(0);
    expect(pruneReports(db, now + LIVE_REPORT_DONE_KEEP_MS + 1)).toBe(1);
    expect(pruneReports(db, now + LIVE_REPORT_DONE_KEEP_MS + 1)).toBe(0);
    expect(listReports(db, { all: true }).map((r) => r.note).sort()).toEqual(['', 'y']);
  });
});

describe('S7: nobody can lock a player out of the own account', () => {
  const login = (ip: string, password: string) => fetch(`${base}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify({ username: 'Alice', password }) }).then((r) => r.status);
  it('wrong tries of others do not count for the owner; guessing stays limited per address and over all addresses', async () => {
    await acc('Alice');
    expect(await login('10.0.0.1', 'correct horse')).toBe(200); // the owner's own address
    const bully: number[] = [];
    for (let i = 0; i < 12; i++) {
      now += 61_000 / 4;
      bully.push(await login('6.6.6.6', 'wrong one'));
    }
    expect(bully).toEqual([...Array(10).fill(401), 429, 429]);
    expect(await login('10.0.0.2', 'correct horse')).toBe(200); // a new address of the owner
    // Many addresses together: stopped at 100 wrong tries an hour, except where the owner logged in before.
    for (let i = 0; i < 90; i++) expect(await login(`7.7.0.${i}`, 'wrong one')).toBe(401);
    expect(await login('7.7.1.1', 'correct horse')).toBe(429);
    expect(await login('10.0.0.1', 'correct horse')).toBe(200);
  });
});
