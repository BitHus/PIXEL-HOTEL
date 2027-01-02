// ONLINE CLIENT WIRING (owner 7 Dec late: the real deal, no test page). Part of every build with cloud save (onlineConfig); without it
// this adds nothing at all. A device with a signed-in ACCOUNT (not a guest) that has a public name is ALWAYS online in the castle
// square and the Grand Hotel entrance (no toggle); a visited player room (by public name) is a live space too. Not signed in = solo
// exactly as before. ONE Menu tile: 'Go online' (no account: opens Account, then the public name card) or 'Online' (the Online card:
// status, public name, visit a room by name, your door Open / Closed). Standing on the square or in the lobby joins that space
// (LiveSocket.join), leaving it leaves; the own walks (every OwnAvatar3d.follow: tap, hold, stick),
// a stop, a sit and the wheel's emotes are sent as requests; the server's answers go into the PresenceStore and RemoteAvatars3d draws
// the others. Refusals show as a toast (onlineErrorText). No rules here; the server owns every position.
// WATCH THE SQUARE (owner L20): no account, a guest, or no public name yet = the square and the Grand Hotel entrance are WATCHED
// read-only (LiveSocket.watch, only while /api/health says PB_WATCH): the others are drawn without names, nothing is sent, no card;
// a refusal or a drop holds it WATCH_HOLD_MS (no loop). ONE in-place offer 'Pick a name so others can see you' (once per device).
// TOWN PARK (L2e S2): while the park is on, the lakeside is the live space 'park' (members and watchers, as the square) ONLY while
// /api/health lists PB_PARK (asked at most once a minute while in the park): an older server never gets the id. Bench seats are FIXED
// seats (sit LIVE_FIXED_SEAT_UID + index); the own walk onto a seat is not sent (the sit carries it); seats held by others go to the
// park's townsfolk and bench taps through onlineLinks().parkSeatsHeld.
import type * as THREE from 'three';
import {
  DOORS_POLL_MS, liveRoomKey, liveRoomSpace, liveSpaceDef, parkWirePoint, roomArrival, type AvatarLook, type FurnitureItem, type GameAPI, type LiveSpaceDef, type LiveSpaceId, type LiveWatchSpace, type Point, type Room,
} from '@pixel-hotel/shared';
import { createCloudApi } from '../../api/cloudApi.ts';
import { CLOUD_SESSION_KEY, CLOUD_TIMEOUT_MS, sessionToken, timeLimit } from '../../api/cloudSave.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { askHouseRules } from '../../ui/houseRulesCard.ts';
import { houseRulesGate } from '../../ui/houseRulesGate.ts';
import type { Place3d, VisitPlace3d } from '../game/places3d.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { PlateSource } from '../people/nameplate3d.ts';
import { createLiveChat3d, type LiveChat3dDeps } from './liveChat3d.ts';
import { FINAL_ERRORS, LiveSocket, type SocketLike } from './liveSocket.ts';
import { onlineConfig, type OnlineEnv } from './onlineConfig.ts';
import {
  emoteIdFromLabel, heldFixedSeats, liveSpaceForRoom, onFixedSeat, onlineErrorText, onlineGate, onlineStatusText, onlineTileLabel, parkOnByHealth, quietInRoom, REMOTE_DRAW_MAX,
  refusalAction, REMOTE_DRAW_MAX_PHONE, seatUidAt, WalkThrottle,
} from './onlineSpace.ts';
import { parkOn } from '../square/parkFlag.ts';
import { createPlayerCard3d, type PlayerCard3d } from './playerCard3d.ts';
import { PresenceStore } from './presence.ts';
import { RemoteAvatars3d } from './remoteAvatars3d.ts';
import { createPublicNameCard } from './publicNameCard3d.ts';
import { createTogether, HIGH_FIVE_MS, SELF, togetherLine, type Meeter } from './together.ts';
import { createSendOut3d } from './sendOut3d.ts';
import { createVisit3d, type Visit3d } from './visit3d.ts';
import type { Panels } from '../../ui/panels.ts';
import { createVisitPanel3d, type VisitPanel3d } from './visitPanel3d.ts';
import { createWatchOffer3d } from './watchOffer3d.ts';
import { createGifts3d, type Gifts3d } from './gifts3d.ts';
import { mayWatch, newcomerSends, newcomersOnByHealth, WATCH_HEALTH_MS, WATCH_HOLD_MS, watchAgainDue, watchHealthDue, watchOfferDue, watchOnByHealth, watchWanted } from './watchSquare.ts';
import { TRAVEL_ROOMS_EVENT } from '../game/travelTabs.ts';
import { ROOMS_REFRESH_EVENT, setOnlineLinks } from './onlineLinks.ts';
import { applyDoors, doorsAskDue, doorsSpace, hotelLanding, listedHere, newDoorsState, roomDoors, todayExtrasOf } from './openDoorsModel.ts';
import type { OpenDoor, TodayExtras } from '@pixel-hotel/shared';
import { pageSearch } from '../../api/pageQuery.ts';
import { BUILD_CELL, ghostStage } from '@pixel-hotel/shared';
import { createOnlineDot3d, onlineDotOf } from './onlineDot3d.ts';

/** The stored session is read again at most this often (ms): a sign in / out in the Account panel is seen within it. */
const SESSION_READ_MS = 500;
/** A stop this far from the last walk target is sent as a walk to where the avatar stands (px). */
const STOP_SEND_PX = 4;
/** L2e S2: /api/health is asked for PB_PARK at most this often while in the park (ms); a park refusal holds the park this long. */
const PARK_HEALTH_MS = 60_000;
/** A health check without a good answer changes nothing and is tried again after this (ms). */
const HEALTH_AGAIN_MS = 10_000;
/** Other clothes are sent this long after the last change (trying things on is not a message per tap). */
const LOOK_SEND_MS = 1_500;
/** The own public name is asked again at most this often while unknown (ms). */
const OWN_NAME_RETRY_MS = 15_000;

/** The signed-in username of the stored cloud session (the house rules record is kept per account), or null. */
function sessionUser(storage: SaveStorage): string | null {
  try {
    const raw = storage.get(CLOUD_SESSION_KEY);
    const o = raw === null ? null : (JSON.parse(raw) as { username?: unknown });
    return o && typeof o.username === 'string' && o.username !== '' ? o.username.toLowerCase() : null;
  } catch {
    return null;
  }
}

/** The stored session: its token and whether it is a guest (guests never go online). */
function sessionNow(storage: SaveStorage): { token: string | null; guest: boolean } {
  const token = sessionToken(storage);
  if (!token) return { token: null, guest: false };
  try {
    const o = JSON.parse(storage.get(CLOUD_SESSION_KEY) ?? '{}') as { guest?: unknown };
    return { token, guest: o.guest === true };
  } catch {
    return { token, guest: false };
  }
}

export interface Online3dDeps {
  env: OnlineEnv;
  /** Opens the Account panel (create account / log in): the first step of 'Go online'. */
  openAccount(): void;
  storage: SaveStorage;
  scene: THREE.Scene;
  me: OwnAvatar3d;
  look: AvatarLook;
  /** The room shown now (its id) and whether the realm / a run owns the screen. */
  roomId(): number;
  away(): boolean;
  addToMenu(icon: 'online' | 'room', label: string, title: string, on: () => void): HTMLButtonElement;
  toast(text: string): void;
  chat: LiveChat3dDeps['bus'] & { clear(): void };
  /** D8 emotes together: a small gold puff at this spot (world units). */
  sparkle?(x: number, y: number, z: number): void;
  /** World point -> CSS px (the chat bubbles over remote heads). */
  toScreen(p: THREE.Vector3): { x: number; y: number };
  plates: { addSource(fn: PlateSource): void };
  /** F8 player card: the own avatar waves (the emote wheel's wave, sent to the space). Absent = no Wave button effect. */
  wave?(): void;
  /** S2: the room shown now (kind + items: the own suite's live space def, the visited room's). */
  shown(): { room: Room; items: readonly FurnitureItem[] };
  /** S2 visits (places3d): absent = no Visit tile. */
  visits?: {
    api: GameAPI;
    ui: HTMLElement;
    /** The one-panel system used by Online and Rooms. */
    panels: Panels;
    seats: Place3d;
    show(room: Room, items: FurnitureItem[], at: Point, swapped?: () => void, canEnter?: () => boolean): Promise<boolean>;
    playing?(): boolean;
    openSuite(): Promise<void>;
    attach(v: VisitPlace3d): void;
  };
}

export interface Online3d {
  socket: LiveSocket;
  store: PresenceStore;
  remote: RemoteAvatars3d;
  /** The space joined now (null = none). */
  readonly joined: LiveSpaceId | null;
  /** WATCH: the space watched read-only now (no account / no name), or null. */
  readonly watching: LiveWatchSpace | null;
  /** S2: the visit by name (null without the visits hooks). */
  visit: Visit3d | null;
  /** F8: the player card (a room tap on another player opens it; core/inputRouter3d people hook). */
  card: PlayerCard3d;
  /** L20: gifts (null without the visits hooks). */
  gifts: Gifts3d | null;
  /** S3: live chat is usable now (the server has PB_CHAT and we are in a shared space); the chat bar shows while true. */
  readonly chatOn: boolean;
  /** Every frame (frame loop ticks). */
  tick(now: number): void;
  /** Show the same Rooms panel as the hotel desk. */
  openDoors(): boolean;
  /** JOB 6: the square Today board's live numbers (open doors, other players on the square). */
  todayExtras(): TodayExtras;
  /** JOB 6: the open doors known now (empty while off or not asked) and a visit from a row (house rules first). */
  doorRows(): OpenDoor[];
  visitDoor(name: string): Promise<boolean>;
}

export function setupOnline3d(d: Online3dDeps): Online3d | null {
  const cfg = onlineConfig(d.env);
  if (!cfg) return null;
  const store = new PresenceStore();
  const remote = new RemoteAvatars3d(d.scene);
  const walks = new WalkThrottle();
  const socket = new LiveSocket({
    url: cfg.wsUrl,
    token: () => sessionToken(d.storage),
    makeSocket: (url) => new WebSocket(url) as unknown as SocketLike,
    muteUnconfirmed: () => d.toast('Mute change not confirmed. Check the player list and try again.'),
    setTimer: (fn, ms) => window.setTimeout(fn, ms),
    clearTimer: (id) => window.clearTimeout(id as number),
    random: Math.random, // O3 full jitter: a server restart does not bring everyone back in the same second
  });
  // O3: back on screen or the browser online again = try at once (no waiting out a 30 s step).
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') socket.nudge();
  });
  window.addEventListener('online', () => socket.nudge());
  /** O3 GHOSTS: when the own connection dropped while in a space (performance.now ms), or null. */
  let lostAt: number | null = null;
  const dot = createOnlineDot3d();
  /** The stored session (read every SESSION_READ_MS) and the token a FINAL refusal holds (no reconnect loop for that session). */
  let session = sessionNow(d.storage);
  let sessionReadAt = -Infinity;
  let heldFor: string | null = null;
  /** 'Go online' was tapped while signed out: after the sign in, the public name card follows by itself. */
  let goingOnline = false;
  /** The server closed an idle socket: no join until the player does something again (wake()). */
  let idleOut = false;
  const wake = (): void => {
    idleOut = false;
  };
  const gate = () => onlineGate({ token: session.token, guest: session.guest, heldFor });
  let joined: LiveSpaceId | null = null;
  let look = d.look;
  let wasWalking = false;
  /** I AM STUCK: the avatar was put elsewhere without a walk (more than one block since the last frame): the server hears of it like a stop. */
  let lastPos = { ...d.me.pos };
  const myWire = (): Point => ((joined ?? watching) === 'park' ? parkWirePoint(d.me.pos, defFor('park')?.seats ?? []) : d.me.pos);
  const apart = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
  const jumped = (): boolean => {
    const was = lastPos;
    lastPos = { ...d.me.pos };
    return Math.hypot(was.x - lastPos.x, was.y - lastPos.y) > BUILD_CELL;
  };
  const phone = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const cloud = createCloudApi({ baseUrl: cfg.baseUrl }, d.storage);
  /** /api/health; throws without a good answer (a busy server's 429 has no flags: that is not 'switched off'). */
  const health = async (): Promise<unknown> => {
    const r = await fetch(`${cfg.baseUrl}/api/health`, { signal: timeLimit(CLOUD_TIMEOUT_MS) });
    if (!r.ok) throw new Error(`health ${r.status}`);
    return r.json();
  };
  /** S2: the own public name key (the own suite's live space room:<key>); null until the server told it. */
  let ownKey: string | null = null;
  let ownName: string | null = null;
  let ownAskedAt = -Infinity;
  /** The server answered: 'none' = this account has no public name yet (never join then: the server would refuse). */
  let nameKnown: 'unknown' | 'none' | 'set' = 'unknown';
  /** ON-NAME: the name card opened by itself for this session already (once; the Online card can open it again). */
  let nameOffered = false;
  // ON-NAME: the house rules are kept per signed-in ACCOUNT (username), so the card is asked once, before the first name or visit.
  const uiRoot = d.visits?.ui ?? document.body;
  const rules = houseRulesGate({ storage: d.storage, account: () => sessionUser(d.storage), ask: () => askHouseRules(uiRoot), now: Date.now });
  const nameCard = createPublicNameCard({ ui: uiRoot, cloud, rules, claimed: (name) => nameClaimed(name) });
  function nameClaimed(name: string): void {
    ownName = name;
    ownKey = liveRoomKey(name);
    nameKnown = 'set';
    heldFor = null;
    d.toast(`Online as ${name}: meet others in the square${parkOpen() ? ', the Grand Hotel entrance and the town park' : ' and the Grand Hotel entrance'}.`);
    // Join without a reload: the socket stopped on no_public_name; forget the space so the next tick joins again (start() reconnects).
    leaveSpace();
    joined = null;
    syncTile();
    for (const fn of afterName) fn();
  }
  /** Called after a name was claimed (the Online card shows it). */
  const afterName: (() => void)[] = [];
  /** The Online card (null without the visits hooks); made below. */
  let panel: VisitPanel3d | null = null;
  const v = d.visits;
  // Session polling runs every 500 ms. Check the stored session too on a visit or a shortcut tap.
  const sessionCurrent = (): boolean => gate() === 'ready' && sessionToken(d.storage) === session.token;
  const member = (): string | null => sessionCurrent() ? ownName : null;
  const visit = v
    ? createVisit3d({ api: v.api, cloud, me: d.me, shownRoom: () => d.shown().room, away: d.away, seats: v.seats, show: v.show, ...(v.playing ? { playing: v.playing } : {}), openSuite: v.openSuite, attach: v.attach, toast: d.toast, member, sessionCurrent })
    : null;
  /** The space def a room space draws and seats against: built from the room shown now (the visited view or the own live suite). */
  let roomDef: { room: Room; items: readonly FurnitureItem[]; def: LiveSpaceDef } | null = null;
  function defFor(id: LiveSpaceId): LiveSpaceDef | null {
    if (!id.startsWith('room:')) return liveSpaceDef(id);
    const { room, items } = d.shown();
    if (!roomDef || roomDef.room !== room || roomDef.items !== items || roomDef.def.id !== id) {
      roomDef = { room, items, def: liveRoomSpace(id, room, [...items], roomArrival(room)) };
    }
    return roomDef.def;
  }

  // SEND OUT: the host puts a visitor out of the own suite and keeps them out (player card, the Online card's people and list).
  const sendOut = createSendOut3d({
    ui: uiRoot,
    cloud,
    toast: d.toast,
    ownRoom: () => ownKey !== null && joined === `room:${ownKey}` && store.space === joined,
    session: () => session.token,
    changed: () => panel?.refresh(),
  });

  // S3 chat (only while the server has PB_CHAT on): lines to and from the space, bubbles, Mute / Report on the Online card.
  const chat = createLiveChat3d({
    ui: d.visits?.ui ?? document.body,
    socket,
    store,
    remote,
    toScreen: d.toScreen,
    bus: d.chat,
    health,
    inSpace: () => joined !== null && store.space === joined,
    toast: d.toast,
    rules,
    changed: () => panel?.refresh(),
    listedHere(person, people) {
      const now = performance.now();
      return !!peopleDoorsUntil && store.space === joined && listedHere(person, people, doorsState, joined, doorsMember(), peopleDoorsUntil, now);
    },
    async visitHere(name, stillListed) {
      if (!visit || !stillListed() || !(await rules.ensure())) return;
      if (!panel?.isOpen || !stillListed()) return;
      if (await visit.visit(name)) panel.close();
    },
    joined: () => joined !== null,
    sendOut,
  });
  // WATCH (owner L20): the space watched read-only now, the server's switch (health), and a hold after a refusal or drop.
  let watching: LiveWatchSpace | null = null;
  let watchServerOn: boolean | null = null;
  /** NEWCOMERS VISIBLE (owner 17 Dec): the server shows watchers as newcomers (health PB_NEWCOMERS): only then is the look sent. */
  let newcomersServerOn = false;
  /** NEWCOMERS: this watch socket stands in the watched space as a newcomer now (walks and sits go out). */
  const seenNow = (): boolean => newcomerSends({ watching, granted: socket.newcomer, storeSpace: store.space, standing: store.standing });
  let watchAsking = false;
  let watchAskedAt = -Infinity;
  let watchHeldUntil = 0;
  let watchSentAt = 0;
  function stopWatch(hold = false): void {
    if (!watching) return;
    watching = null;
    socket.stop();
    store.clear();
    remote.clear();
    walks.reset();
    offer.hide();
    if (hold) watchHeldUntil = performance.now() + WATCH_HOLD_MS;
  }
  function askWatchHealth(now: number): void {
    watchAsking = true;
    watchAskedAt = now;
    void health()
      .then((h: unknown) => {
        watchServerOn = watchOnByHealth(h);
        newcomersServerOn = newcomersOnByHealth(h);
      })
      .catch(() => {
        watchAskedAt = now - WATCH_HEALTH_MS + HEALTH_AGAIN_MS;
      })
      .finally(() => {
        watchAsking = false;
      });
  }
  const offer = createWatchOffer3d({ ui: d.visits?.ui ?? document.body, storage: d.storage, pick: () => tapTile() });
  // The square and the hotel entrance poll PB_DOORS. The shared Rooms panel also opens elsewhere.
  let doorsState = newDoorsState();
  let peopleDoorsUntil = 0;
  let refreshAfterVisit = false;
  const roomsOpen = () => v?.panels.open === 'rooms';
  function refreshRooms(): void {
    if (roomsOpen()) globalThis.dispatchEvent(new CustomEvent(ROOMS_REFRESH_EVENT));
  }
  const doorsMember = (): boolean => gate() === 'ready' && nameKnown === 'set' && socket.ready && !socket.watchOnly;
  const currentDoors = () => {
    const landing = !d.away() && hotelLanding(d.roomId());
    return roomDoors(doorsState, {
      member: member(), connected: doorsMember() && (landing || (joined !== null && store.space === joined)),
      joined, landing, visiting: !!visit?.key, recent: visit?.recent ?? null, until: peopleDoorsUntil, now: performance.now(),
    });
  };
  async function visitDoor(name: string, error?: (text: string) => void): Promise<boolean> {
    const user = member();
    if (!visit || !user) return false;
    const again = currentDoors().again === name;
    if (!(await rules.ensure()) || member() !== user) return false;
    // The host may have closed their door while the house rules were open.
    if (again && currentDoors().again !== name) return false;
    return visit.visit(name, error);
  }
  function openDoorsNow(): boolean {
    if (!v) return false;
    globalThis.dispatchEvent(new CustomEvent(TRAVEL_ROOMS_EVENT));
    return true;
  }
  function askDoors(now: number, wanted: boolean): void {
    if (!doorsAskDue(doorsState, { member: doorsMember(), joined, now, wanted })) return;
    doorsState = { ...doorsState, askedAt: now };
    socket.doors();
  }

  socket.onMessage((m) => {
    store.apply(m, performance.now());
    if (m.t === 'doors') {
      refreshAfterVisit = false;
      doorsState = applyDoors(doorsState, m, performance.now());
      peopleDoorsUntil = doorsState.on && doorsSpace(joined) ? performance.now() + DOORS_POLL_MS : 0;
      panel?.refresh();
      refreshRooms();
      return;
    }
    if (watching) {
      // A watcher is silent: no toasts; a refusal holds watching for a while (never a reconnect loop).
      if (m.t === 'error') stopWatch(true);
      // NEWCOMERS: put in the space at the server's arrival spot: walk it to where we stand (as a member does).
      if (m.t === 'space_state' && seenNow()) {
        walks.reset();
        walks.push(myWire());
      }
      return;
    }
    if (m.t === 'space_state') {
      peopleDoorsUntil = 0;
      // Reception needs a new listing even after a short trip. Respect the socket gap until the first reply.
      refreshAfterVisit = !!visit?.recent && doorsSpace(m.space);
      refreshRooms();
    }
    chat.apply(m, performance.now());
    if (m.t === 'space_state') {
      // The server put us on its arrival spot: walk it to where we stand here.
      walks.reset();
      walks.push(myWire());
      // L20: no 'nobody else here yet' toast any more; only a count when someone is here.
      const others = m.members.filter((x) => x.sid !== store.you).length;
      if (others > 0) d.toast(`Online: ${others} other player${others === 1 ? '' : 's'} here`);
    } else if (m.t === 'error') {
      const action = refusalAction(joined, visit?.key ?? null, m);
      // lakePlay3d releases the bench and steps back to the floor when the doll stands.
      if (action === 'stand' && joined === liveSpaceNow() && d.me.c.seated) d.me.c.seated = false;
      // A final refusal holds this session: no reconnect loop and no join until the session changes (or a name is claimed).
      // 'idle' (30 min with only pings) is final for the socket too, but the next own action (walk, sit, emote, chat) comes back.
      if (m.code === 'idle') idleOut = true;
      else if (FINAL_ERRORS.includes(m.code)) heldFor = session.token;
      if (m.code === 'no_public_name') {
        visit?.resetRecent();
        doorsState = newDoorsState();
        // The server has no name for us (claimed nowhere yet, or the name was reset): ask for it.
        ownKey = null;
        ownName = null;
        nameKnown = 'none';
        refreshRooms();
        if (!nameCard.isOpen && !nameOffered) {
          nameOffered = true;
          nameCard.open();
        }
      } else if (action === 'leave') {
        d.toast(onlineErrorText('door_closed'));
        void visit?.leave();
      } else if (m.code === 'door_closed') {
        return; // The visit changed before the next space tick.
      } else if (m.code === 'idle') {
        leaveSpace();
      } else if (m.code === 'space_closed' && joined === 'park') {
        // L2e S2: the park was switched off on the server: out of it quietly, ask again later (the square and rooms are not touched).
        parkServerOn = false;
        parkHeldUntil = performance.now() + PARK_HEALTH_MS;
        leaveSpace();
      } else if (!(joined?.startsWith('room:') && quietInRoom(m.code))) d.toast(onlineErrorText(m.code));
    }
    syncTile();
  });

  // L20 GIFTS: the card's Gift button, the gift box (Menu tile 'Gifts', shown while the server has PB_GIFTS), pending sends retried.
  const gifts: Gifts3d | null = v
    ? createGifts3d({
        ui: v.ui,
        api: v.api,
        cloud,
        toast: d.toast,
        ready: () => gate() === 'ready' && nameKnown === 'set',
        addTile: (label, title, on) => d.addToMenu('online', label, title, on),
      })
    : null;

  // F8 PLAYER CARD: tap another player = a corner card (doll, name, renown title, worn pieces, achievements, Wave / Visit / Mute / Report).
  const card = createPlayerCard3d({
    ui: uiRoot,
    socket,
    store,
    pick: (ray) => remote.pick(ray),
    inSpace: () => joined !== null && store.space === joined,
    wave: () => d.wave?.(),
    ...(visit ? { visit: (name: string) => visit.visit(name) } : {}),
    ...(gifts ? { gift: (name: string) => gifts.pickFor(name) } : {}),
    sendOut,
    toast: d.toast,
  });

  // The own avatar's walks and sits (all of them pass through OwnAvatar3d): sent as requests while in a space.
  const follow = d.me.follow.bind(d.me);
  d.me.follow = (path, arrive = null, ring = false) => {
    const end = path[path.length - 1];
    wake();
    const here = joined ?? (seenNow() ? watching : null);
    if (here && end && !onFixedSeat(defFor(here), end)) walks.push(end);
    follow(path, arrive, ring);
  };
  const sit = d.me.sit.bind(d.me);
  d.me.sit = (at: Point & { index?: number }, yaw, seatY) => {
    sit(at, yaw, seatY);
    wake();
    const here = joined ?? (seenNow() ? watching : null);
    const def = here ? defFor(here) : null;
    const uid = def ? seatUidAt(def, at) : null;
    if (uid !== null && typeof at.index === 'number') socket.sit(uid, at.index);
  };
  let lookTimer: ReturnType<typeof setTimeout> | null = null;
  const setLook = d.me.setLook.bind(d.me);
  d.me.setLook = (l) => {
    look = l;
    setLook(l);
    if (lookTimer !== null) clearTimeout(lookTimer);
    lookTimer = setTimeout(() => {
      lookTimer = null;
      socket.setLook(look);
    }, LOOK_SEND_MS);
  };
  // The emote wheel logs 'emote' lines as You (core/chatWire3d.ts); the label names the emote.
  d.chat.on((l) => {
    if (!l.local) return;
    wake();
    if (!joined || l.kind !== 'emote') return;
    const id = emoteIdFromLabel(l.text);
    if (id) socket.emote(id);
  });
  d.plates.addSource((now, out) => remote.plateSource(now, out));

  const tile = d.addToMenu('online', onlineTileLabel(gate()), 'Online: meet other players in the castle square and the Grand Hotel; visit a room by name', () => tapTile());
  const labelEl = (): HTMLElement | null => tile.querySelector('.gm3d-label');
  function syncTile(): void {
    const el = labelEl();
    if (el) el.textContent = onlineTileLabel(gate());
    panel?.refresh();
  }
  /** The one way to go online: no account = the Account panel (then the name card follows); no name = the name card; else the Online card. */
  function tapTile(): void {
    const g = gate();
    if (g === 'signed_out' || g === 'guest') {
      goingOnline = true;
      d.toast('Make an account and pick a name to meet others.');
      d.openAccount();
      return;
    }
    if (nameKnown === 'none' && !nameCard.isOpen) return nameCard.open();
    if (!panel) return d.toast(onlineStatusText(g, socket.status, ownName, socket.lastError, joined !== null, parkOpen()));
    if (panel.isOpen) panel.close();
    else panel.open();
  }
  const liveSpaceNow = (): LiveSpaceId | null =>
    liveSpaceForRoom(d.roomId(), d.away(), {
      visitKey: visit?.key ?? null,
      ownKey,
      ownSuite: d.shown().room.kind === 'hotel',
      park: parkShown() && parkServerOn === true && performance.now() >= parkHeldUntil,
    });
  // L2e S2: the town park (the lakeside while the park is on) and the server's PB_PARK (health), asked at most once a minute there.
  let parkServerOn: boolean | null = null;
  let parkAsking = false;
  let parkAskedAt = -Infinity;
  let parkHeldUntil = 0;
  const parkShown = (): boolean => parkOn() && !d.away() && d.shown().room.kind === 'lakeside';
  /** The park may be named as a place to meet: on in this game, and the server did not say no. */
  const parkOpen = (): boolean => parkOn() && parkServerOn !== false;
  function askParkHealth(now: number): void {
    if (parkAsking || now - parkAskedAt < PARK_HEALTH_MS || !parkShown()) return;
    parkAsking = true;
    parkAskedAt = now;
    void health()
      .then((h: unknown) => {
        parkServerOn = parkOnByHealth(h);
      })
      .catch(() => {
        parkAskedAt = now - PARK_HEALTH_MS + HEALTH_AGAIN_MS;
      })
      .finally(() => {
        parkAsking = false;
      });
  }
  /** The own public name (the host joins the own suite's space; no name = no join). Asked while unknown, at most every OWN_NAME_RETRY_MS. */
  function askOwnName(now: number): void {
    if (nameKnown !== 'unknown' || now - ownAskedAt < OWN_NAME_RETRY_MS) return;
    ownAskedAt = now;
    const asked = session.token;
    void cloud.publicName().then((r) => {
      if (!r.ok || asked !== session.token) return;
      if (r.value) {
        ownName = r.value;
        ownKey = liveRoomKey(r.value);
        nameKnown = 'set';
      } else {
        nameKnown = 'none';
        // ON-NAME: right after 'Go online' + a sign in, the name card follows by itself.
        if (goingOnline && !nameCard.isOpen) {
          nameOffered = true;
          nameCard.open();
        }
      }
      goingOnline = false;
      syncTile();
      refreshRooms();
    });
  }
  function leaveSpace(): void {
    refreshAfterVisit = false;
    peopleDoorsUntil = 0;
    if (joined?.startsWith('room:') && store.space === joined) chat.roomLeft(performance.now());
    if (joined) socket.leave();
    joined = null;
    refreshRooms();
    card.close();
    chat.clear();
    store.clear();
    remote.clear();
    walks.reset();
    lostAt = null;
  }
  /** A sign in, a sign out or another account: start over (solo until the new session is known). */
  function readSession(now: number): void {
    if (now - sessionReadAt < SESSION_READ_MS) return;
    sessionReadAt = now;
    const s = sessionNow(d.storage);
    if (s.token === session.token && s.guest === session.guest) return;
    session = s;
    visit?.resetRecent();
    stopWatch();
    leaveSpace();
    chat.forgetRoom();
    d.chat.clear();
    socket.stop();
    heldFor = null;
    ownKey = null;
    ownName = null;
    nameKnown = 'unknown';
    nameOffered = false;
    ownAskedAt = -Infinity;
    nameCard.close();
    gifts?.reset();
    doorsState = newDoorsState();
    refreshRooms();
    syncTile();
  }

  // D8 S1 EMOTES TOGETHER: you and another player (or two others) face to face with the same emote (online/together.ts).
  const together = createTogether();
  function meet(now: number, self: boolean): void {
    const figures = remote.figures();
    if (figures.length === 0) return;
    const person = (id: number, name: string, c: (typeof figures)[number]['c']): Meeter => ({ id, name, pos: c.pos, yaw: c.root.rotation.y, gesture: c.gestureNow, walking: c.walking });
    const people = figures.map((f) => person(f.sid, f.name, f.c));
    if (self) people.unshift(person(SELF, '', d.me.c));
    for (const m of together.step(people, now)) {
      const of = (id: number) => (id === SELF ? d.me.c : figures.find((f) => f.sid === id)!.c);
      const [a, b] = [of(m.a.id), of(m.b.id)];
      if (m.emote === 'wave') {
        a.gesture('cheer', HIGH_FIVE_MS);
        b.gesture('cheer', HIGH_FIVE_MS);
      }
      d.sparkle?.((a.root.position.x + b.root.position.x) / 2, Math.max(a.headTopY(), b.headTopY()), (a.root.position.z + b.root.position.z) / 2);
      if (m.a.id === SELF) d.toast(togetherLine(m.emote, m.b.name || 'a friend'));
    }
  }

  let wasReady = false;
  function tick(now: number): void {
    readSession(now);
    gifts?.tick(now);
    askParkHealth(now);
    const ready = gate() === 'ready';
    if (ready) askOwnName(now);
    const want = ready && nameKnown !== 'none' && !idleOut ? liveSpaceNow() : null;
    dot.set(onlineDotOf({ gate: gate(), named: nameKnown === 'set', status: socket.joinRefused ? 'stopped' : socket.status, watchOnly: socket.watchOnly, wanted: want !== null }));
    // Entering the square or the lobby without a public name: the card opens once (the only thing that stands between you and the others).
    if (ready && nameKnown === 'none' && !nameOffered && liveSpaceNow() !== null && !nameCard.isOpen) {
      nameOffered = true;
      nameCard.open();
    }
    if (want && watching) stopWatch();
    if (want !== joined) {
      leaveSpace();
      if (want) {
        joined = want;
        socket.join(want, look);
      }
      syncTile();
    }
    if (socket.ready !== wasReady) refreshRooms();
    wasReady = socket.ready;
    if (doorsState.cacheUntil && now >= doorsState.cacheUntil) {
      doorsState = { ...doorsState, rows: [], cacheUntil: 0 };
      if (visit?.key || hotelLanding(d.roomId())) refreshRooms();
    }
    if (!joined) return watchTick(now);
    if (peopleDoorsUntil && (now >= peopleDoorsUntil || !socket.ready)) {
      peopleDoorsUntil = 0;
      panel?.refresh();
      refreshRooms();
    }
    if (store.space === joined) askDoors(now, refreshAfterVisit || roomsOpen());
    // A stop (stick let go, an arrival short of the target): tell the server where we stand.
    const walking = d.me.c.walking;
    const last = walks.lastSent;
    if ((jumped() || wasWalking) && !walking && !d.me.c.seated && last && apart(last, myWire()) > STOP_SEND_PX) walks.push(myWire());
    wasWalking = walking;
    const send = walks.tick(now);
    if (send) socket.walk(send.x, send.y);
    // O3 GHOSTS: the connection away = the others stay a moment, then go see-through, then go (no frozen figures); the reconnect's
    // space_state brings them back.
    if (socket.ready) lostAt = null;
    else lostAt ??= now;
    const ghost = ghostStage(lostAt, now);
    if (ghost === 'gone' && store.space !== null) store.clear();
    remote.setFaded(ghost === 'faded');
    if (store.space !== joined) {
      remote.clear();
      chat.tick(now);
      return;
    }
    remote.update(store.avatars(now), d.me.pos, phone ? REMOTE_DRAW_MAX_PHONE : REMOTE_DRAW_MAX, defFor(joined), now);
    meet(now, true);
    chat.tick(now);
  }

  /** WATCH: no account / no name: see the square or the Grand Hotel read-only (nothing is sent but the watch itself). */
  function watchTick(now: number): void {
    const space = liveSpaceNow();
    const g = gate();
    const wantsSpace = mayWatch(g, nameKnown) && (space === 'square' || space === 'hotel' || space === 'park');
    if (watchHealthDue({ wantsSpace, asking: watchAsking, askedAt: watchAskedAt, now })) askWatchHealth(now);
    // A watch socket that dropped (the server closed it, a network blip) holds a while, like a refusal.
    if (watching && socket.status === 'stopped') stopWatch(true);
    const w = watchWanted({ gate: g, nameKnown, space, serverOn: watchServerOn, heldUntil: watchHeldUntil, now });
    if (w !== watching) {
      if (watching && !w) stopWatch();
      if (w) {
        if (!watching) {
          store.clear();
          remote.clear();
        }
        watching = w;
        watchSentAt = now;
        // NEWCOMERS: the look goes along only while the server shows newcomers (no look to a server that would not use it).
        socket.watch(w, newcomersServerOn ? look : null);
      }
    }
    if (!watching) return;
    if (store.space !== watching) {
      if (watchAgainDue({ open: socket.ready, watching, shown: store.space, askedAt: watchSentAt, now })) {
        watchSentAt = now;
        socket.watch(watching, newcomersServerOn ? look : null);
      }
      return remote.clear();
    }
    const drawn = store.avatars(now);
    remote.update(drawn, d.me.pos, phone ? REMOTE_DRAW_MAX_PHONE : REMOTE_DRAW_MAX, defFor(watching), now);
    const seen = seenNow();
    if (seen) {
      // NEWCOMERS: the own walks go out like a member's (a stop short of the target too).
      const walking = d.me.c.walking;
      const last = walks.lastSent;
      if ((jumped() || wasWalking) && !walking && !d.me.c.seated && last && apart(last, myWire()) > STOP_SEND_PX) walks.push(myWire());
      wasWalking = walking;
      const send = walks.tick(now);
      if (send) socket.walk(send.x, send.y);
    }
    const others = drawn.filter((a) => !a.self).length;
    // One card at a time: the guide, a panel or a New card (game/staging3d.ts) first.
    const busy = d.visits?.ui.classList.contains('g2-lead') === true || d.visits?.panels.open != null || d.visits?.ui.querySelector('.stage3d:not([hidden])') != null;
    if (watchOfferDue({ watching: true, busy, others, offered: offer.offered })) offer.show(seen);
  }

  // The Online card: status, public name, visit a room by public name, leave, open or close your own door.
  panel = v && visit
    ? createVisitPanel3d({
        ui: v.ui,
        panels: v.panels,
        api: v.api,
        cloud,
        visit,
        rules,
        toast: d.toast,
        people: (box) => chat.renderPeople(box, performance.now()),
        status: () =>
          gate() === 'ready' && joined && socket.joinRefused
            ? `${onlineErrorText(socket.joinRefused)}. You join by yourself as soon as it can.`
            : onlineStatusText(gate(), socket.status, ownName, socket.lastError, joined !== null && store.space === joined, parkOpen()),
        // ON-NAME: the own public name (asked fresh when the card opens) and the way to choose it.
        name: {
          get: async () => {
            if (ownName === null) {
              const asked = session.token;
              const r = await cloud.publicName();
              if (!r.ok || asked !== session.token) return undefined; // no answer, or one for the account of before
              if (r.value) {
                ownName = r.value;
                ownKey = liveRoomKey(r.value);
                nameKnown = 'set';
              } else nameKnown = 'none';
            }
            return ownName;
          },
          choose: () => nameCard.open(),
        },
        // Online went on in another tab or on another device: taking it back is the player's choice (never by itself: the two would keep throwing each other out).
        resume: {
          due: () => gate() === 'held' && socket.lastError === 'replaced',
          go: () => {
            heldFor = null;
            leaveSpace();
            syncTile();
          },
        },
        openDoors: openDoorsNow,
        sentOut: (box) => void sendOut.renderList(box),
      })
    : null;
  if (panel) afterName.push(() => panel.isOpen && panel.open());
  syncTile();
  const api: Online3d = {
    socket,
    store,
    remote,
    get joined() {
      return joined;
    },
    get watching() {
      return watching;
    },
    get chatOn() {
      return chat.on && socket.ready && joined !== null && store.space === joined;
    },
    tick,
    visit,
    card,
    gifts,
    openDoors: openDoorsNow,
    doorRows: () => (doorsState.on === true && doorsMember() ? doorsState.rows : []),
    visitDoor,
    todayExtras() {
      const around = store.space === 'square' ? store.avatars(performance.now()).filter((a) => !a.self).length : 0;
      return todayExtrasOf(doorsState, around);
    },
  };
  // JOB 6: the places (notice board, Today board) and the welcome card reach online through these late links.
  setOnlineLinks({
    openDoors: api.openDoors,
    todayExtras: api.todayExtras,
    doorRows: api.doorRows,
    visitDoor,
    roomDoors: currentDoors,
    goOnline: tapTile,
    giftsWaiting: async () => (gifts ? gifts.waiting() : null),
    openGifts: () => gifts?.openBox(),
    parkSeatsHeld: () => {
      const here = joined ?? watching;
      return here === 'park' && store.space === 'park' ? heldFixedSeats(store.avatars(performance.now())) : new Set<number>();
    },
  });
  if (new URLSearchParams(pageSearch()).has('e2e')) Object.assign(window, { __phOnline: api });
  return api;
}
