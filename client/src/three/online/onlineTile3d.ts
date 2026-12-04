// ONLINE S1 CLIENT WIRING (behind onlineTestConfig: VITE_ONLINE_TEST=1 + the cloud flags; without them this adds nothing at all).
// ONE Menu tile 'Online (test)' turns live presence on or off on this device. While on, standing on the castle square or in the Grand
// Hotel lobby joins that shared space (LiveSocket.join), leaving it leaves; the own walks (every OwnAvatar3d.follow: tap, hold, stick),
// a stop, a sit and the wheel's emotes are sent as requests; the server's answers go into the PresenceStore and RemoteAvatars3d draws
// the others. Refusals show as a toast (onlineErrorText). No rules here; the server owns every position.
import type * as THREE from 'three';
import { liveSpaceDef, type AvatarLook, type LiveSpaceId, type Point } from '@pixel-hotel/shared';
import { sessionToken } from '../../api/cloudSave.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { PlateSource } from '../people/nameplate3d.ts';
import { LiveSocket, type SocketLike } from './liveSocket.ts';
import { onlineTestConfig } from './onlineConfig.ts';
import {
  emoteIdFromLabel, liveSpaceForRoom, onlineErrorText, onlineTileLabel, REMOTE_DRAW_MAX, REMOTE_DRAW_MAX_PHONE, seatUidAt, WalkThrottle,
} from './onlineSpace.ts';
import { PresenceStore } from './presence.ts';
import { RemoteAvatars3d } from './remoteAvatars3d.ts';

/** Device key: '1' = the tester switched Online (test) on here. */
export const ONLINE_ON_KEY = 'online-test-on';
/** A stop this far from the last walk target is sent as a walk to where the avatar stands (px). */
const STOP_SEND_PX = 4;

export interface Online3dDeps {
  env: { VITE_ONLINE_TEST?: string; VITE_CLOUD_SAVE?: string; VITE_SERVER_URL?: string };
  storage: SaveStorage;
  scene: THREE.Scene;
  me: OwnAvatar3d;
  look: AvatarLook;
  /** The room shown now (its id) and whether the realm / a run owns the screen. */
  roomId(): number;
  away(): boolean;
  addToMenu(icon: 'online', label: string, title: string, on: () => void): HTMLButtonElement;
  toast(text: string): void;
  chat: { on(fn: (l: { kind: string; who?: string; text: string }) => void): () => void };
  plates: { addSource(fn: PlateSource): void };
}

export interface Online3d {
  socket: LiveSocket;
  store: PresenceStore;
  remote: RemoteAvatars3d;
  /** The space joined now (null = none). */
  readonly joined: LiveSpaceId | null;
  /** Every frame (frame loop ticks). */
  tick(now: number): void;
}

export function setupOnline3d(d: Online3dDeps): Online3d | null {
  const cfg = onlineTestConfig(d.env);
  if (!cfg) return null;
  const store = new PresenceStore();
  const remote = new RemoteAvatars3d(d.scene);
  const walks = new WalkThrottle();
  const socket = new LiveSocket({
    url: cfg.wsUrl,
    token: () => sessionToken(d.storage),
    makeSocket: (url) => new WebSocket(url) as unknown as SocketLike,
    setTimer: (fn, ms) => window.setTimeout(fn, ms),
    clearTimer: (id) => window.clearTimeout(id as number),
  });
  let on = d.storage.get(ONLINE_ON_KEY) === '1';
  let joined: LiveSpaceId | null = null;
  let look = d.look;
  let wasWalking = false;
  const phone = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

  socket.onMessage((m) => {
    store.apply(m, performance.now());
    if (m.t === 'space_state') {
      // The server put us on its arrival spot: walk it to where we stand here.
      walks.reset();
      walks.push(d.me.pos);
      const others = m.members.filter((x) => x.sid !== store.you).length;
      d.toast(`Online: ${others === 0 ? 'nobody else here yet' : `${others} other${others === 1 ? '' : 's'} here`}`);
    } else if (m.t === 'error') {
      d.toast(onlineErrorText(m.code));
    }
    syncTile();
  });

  // The own avatar's walks and sits (all of them pass through OwnAvatar3d): sent as requests while in a space.
  const follow = d.me.follow.bind(d.me);
  d.me.follow = (path, arrive = null, ring = false) => {
    const end = path[path.length - 1];
    if (joined && end) walks.push(end);
    follow(path, arrive, ring);
  };
  const sit = d.me.sit.bind(d.me);
  d.me.sit = (at: Point & { index?: number }, yaw, seatY) => {
    sit(at, yaw, seatY);
    const def = joined ? liveSpaceDef(joined) : null;
    const uid = def ? seatUidAt(def, at) : null;
    if (uid !== null && typeof at.index === 'number') socket.sit(uid, at.index);
  };
  const setLook = d.me.setLook.bind(d.me);
  d.me.setLook = (l) => {
    look = l;
    setLook(l);
  };
  // The emote wheel logs 'emote' lines as You (core/chatWire3d.ts); the label names the emote.
  d.chat.on((l) => {
    if (!joined || l.kind !== 'emote' || l.who !== 'You') return;
    const id = emoteIdFromLabel(l.text);
    if (id) socket.emote(id);
  });
  d.plates.addSource((now, out) => remote.plateSource(now, out));

  const tile = d.addToMenu('online', onlineTileLabel(false, 'off'), 'Online (test): see other testers on the square and in the hotel lobby', () => toggle());
  const labelEl = (): HTMLElement | null => tile.querySelector('.gm3d-label');
  function syncTile(): void {
    const el = labelEl();
    if (el) el.textContent = onlineTileLabel(on, socket.status);
  }
  function toggle(): void {
    if (!on && !sessionToken(d.storage)) return d.toast('Sign in first (Menu, Account)');
    on = !on;
    d.storage.set(ONLINE_ON_KEY, on ? '1' : '0');
    if (on) {
      d.toast(liveSpaceNow() ? 'Online: connecting...' : 'Online on: go to the square or the hotel lobby');
    } else {
      leaveSpace();
      socket.stop();
      d.toast('Online off');
    }
    syncTile();
  }
  const liveSpaceNow = (): LiveSpaceId | null => liveSpaceForRoom(d.roomId(), d.away());
  function leaveSpace(): void {
    if (joined) socket.leave();
    joined = null;
    store.clear();
    remote.clear();
    walks.reset();
  }

  function tick(now: number): void {
    const want = on ? liveSpaceNow() : null;
    if (want !== joined) {
      leaveSpace();
      if (want) {
        joined = want;
        socket.join(want, look);
      }
      syncTile();
    }
    if (!joined) return;
    // A stop (stick let go, an arrival short of the target): tell the server where we stand.
    const walking = d.me.c.walking;
    const last = walks.lastSent;
    if (wasWalking && !walking && !d.me.c.seated && last && Math.hypot(last.x - d.me.pos.x, last.y - d.me.pos.y) > STOP_SEND_PX) walks.push(d.me.pos);
    wasWalking = walking;
    const send = walks.tick(now);
    if (send) socket.walk(send.x, send.y);
    if (store.space !== joined) return remote.clear();
    remote.update(store.avatars(now), d.me.pos, phone ? REMOTE_DRAW_MAX_PHONE : REMOTE_DRAW_MAX, liveSpaceDef(joined), now);
  }

  syncTile();
  const api: Online3d = {
    socket,
    store,
    remote,
    get joined() {
      return joined;
    },
    tick,
  };
  if (new URLSearchParams(location.search).has('e2e')) Object.assign(window, { __phOnline: api });
  return api;
}
