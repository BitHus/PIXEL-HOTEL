// Read-only visits client (docs/PLAN-ONLINE.md stage A): share own rooms, open a room by visit code, the public Rooms board,
// block and report. Same build flag as the cloud save (cloudConfig: VITE_CLOUD_SAVE=1 + VITE_SERVER_URL, default OFF) and the same
// session (CLOUD_SESSION_KEY, written by cloudSave.ts at login). A visit only ever READS a RoomView; nothing here changes the game.
// Shapes: shared/src/net/protocol.ts. No UI is wired yet (P2 VisitView, ON-10).

import {
  API_PATHS, isVisitResponse, type ApiErrorCode, type BlockRequest, type PublicRoomsPage, type ReportRequest, type SentOutPlayer, type ShareRequest,
  type ShareRow, type VisitResponse, type GiftItem, type GiftView, parseBigCatchView, type BigCatchView,
} from '@pixel-hotel/shared';
import { CLOUD_SESSION_KEY, CLOUD_TIMEOUT_MS, endCloudSession, timeLimit, type CloudConfig } from './cloudSave.ts';
import type { SaveStorage } from './saveStorage.ts';

export type CloudApiError = ApiErrorCode | 'network' | 'bad_answer' | `http_${number}`;
export type CloudApiResult<T> = { ok: true; value: T } | { ok: false; error: CloudApiError; /** rate_limited: ms until it may be tried again, when the server says so. */ waitMs?: number };

export interface CloudApi {
  /** True when a session is stored (signed in through the Account section). */
  signedIn(): boolean;
  giftAccount(): Promise<{ tag: string; current(): boolean } | null>;
  myRooms(): Promise<CloudApiResult<ShareRow[]>>;
  share(req: ShareRequest): Promise<CloudApiResult<ShareRow>>;
  publicRooms(page: number, sort: 'new' | 'stars'): Promise<CloudApiResult<PublicRoomsPage>>;
  /** The read-only view of a shared room. Unknown, private and blocked all give 'no_room'. */
  visit(code: string): Promise<CloudApiResult<VisitResponse>>;
  /** O4: the hotel room of the player with this public name (open or listed). Unknown, closed and blocked all give 'no_room'. */
  visitByName(name: string): Promise<CloudApiResult<VisitResponse>>;
  /** O4: the own public name, or null before it was claimed. */
  publicName(): Promise<CloudApiResult<string | null>>;
  /** O4: claims the public name (once; 'bad_public_name' / 'public_name_taken' / 'public_name_set'). */
  claimPublicName(name: string): Promise<CloudApiResult<string>>;
  report(req: ReportRequest): Promise<CloudApiResult<true>>;
  block(req: BlockRequest): Promise<CloudApiResult<true>>;
  /** SEND OUT: the players kept out of the own rooms (an older server answers 'not_found'). */
  sentOut(): Promise<CloudApiResult<SentOutPlayer[]>>;
  /** L20 GIFTS (server/src/gifts.ts): the own box (on = the server switch PB_GIFTS), send with a once-only key, open, acknowledge, refuse, switch. */
  giftBox(): Promise<CloudApiResult<{ on: boolean; gifts: GiftView[]; off: boolean; sentToday: number }>>;
  giftSend(to: string, item: GiftItem, key: string): Promise<CloudApiResult<number>>;
  giftReceipt(key: string): Promise<CloudApiResult<{ id: number }>>;
  giftClaim(id: number): Promise<CloudApiResult<GiftView>>;
  giftAck(id: number): Promise<CloudApiResult<true>>;
  giftRefuse(id: number): Promise<CloudApiResult<true>>;
  giftSettings(off: boolean): Promise<CloudApiResult<boolean>>;
  /** L2e S3 THE BIG CATCH (server/src/bigCatch.ts, flag PB_BIGCATCH): the shared meter and event (on false = the server has it off). */
  bigCatchState(): Promise<CloudApiResult<{ on: boolean; view: BigCatchView | null; claimed: boolean }>>;
  /** L2e S3: the save's fish TOTAL of today (a resend counts nothing); the fish counted now. */
  bigCatchFish(day: number, total: number): Promise<CloudApiResult<{ counted: number; view: BigCatchView }>>;
  /** L2e S3: one batch of pulls (1..20) into the shared bar. */
  bigCatchReel(pulls: number): Promise<CloudApiResult<{ took: number; landed: boolean; view: BigCatchView }>>;
  /** L2e S3: the server's yes for the keepsake claim of `day` (then LocalGameAPI claimBigCatch(day, true)). */
  bigCatchClaim(day: number): Promise<CloudApiResult<number>>;
}

export function createCloudApi(cfg: CloudConfig, storage: SaveStorage, fetchFn: typeof fetch = (...a) => fetch(...a)): CloudApi {
  const token = (): string | null => {
    try {
      const raw = storage.get(CLOUD_SESSION_KEY);
      const o = raw === null ? null : (JSON.parse(raw) as { token?: unknown });
      return o && typeof o.token === 'string' ? o.token : null;
    } catch {
      return null;
    }
  };

  async function call<T>(path: string, method: 'GET' | 'PUT' | 'POST', body: unknown, check: (b: unknown) => b is T): Promise<CloudApiResult<T>> {
    const t = token();
    if (!t) return { ok: false, error: 'unauthorized' };
    const headers: Record<string, string> = { authorization: `Bearer ${t}` };
    if (body !== undefined) headers['content-type'] = 'application/json';
    let res: Response;
    try {
      res = await fetchFn(cfg.baseUrl + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: timeLimit(CLOUD_TIMEOUT_MS) });
    } catch {
      return { ok: false, error: 'network' };
    }
    let parsed: unknown = null;
    try {
      parsed = await res.json();
    } catch {
      // the status alone tells
    }
    if (res.status === 401) endCloudSession(storage, t); // the session ended: sign in again
    if (res.status < 200 || res.status >= 300) {
      const { error: e, waitMs } = (parsed ?? {}) as { error?: unknown; waitMs?: unknown };
      return { ok: false, error: typeof e === 'string' ? (e as ApiErrorCode) : `http_${res.status}`, ...(typeof waitMs === 'number' && waitMs > 0 ? { waitMs } : {}) };
    }
    return check(parsed) ? { ok: true, value: parsed } : { ok: false, error: 'bad_answer' };
  }

  const isObj = (b: unknown): b is Record<string, unknown> => typeof b === 'object' && b !== null;
  const isShareRow = (b: unknown): b is ShareRow => isObj(b) && typeof b.roomId === 'number' && typeof b.visibility === 'string';
  const isOk = (b: unknown): b is true => isObj(b) && b.ok === true;

  return {
    signedIn: () => token() !== null,
    async giftAccount() {
      try {
        const raw = storage.get(CLOUD_SESSION_KEY);
        if (!raw) return null;
        const s = JSON.parse(raw);
        if (s.guest || typeof s.token !== 'string' || !s.token || typeof s.username !== 'string' || !s.username) return null;
        // Keep both the login name and session token out of the game save.
        const bytes = new TextEncoder().encode('gift:' + s.username.toLowerCase());
        const digest = await crypto.subtle.digest('SHA-256', bytes);
        const tag = Array.from(new Uint8Array(digest, 0, 12), n => n.toString(16).padStart(2, '0')).join('');
        return { tag, current: () => token() === s.token };
      } catch {
        return null;
      }
    },
    async myRooms() {
      const r = await call(API_PATHS.roomsMine, 'GET', undefined, (b): b is { rooms: ShareRow[] } => isObj(b) && Array.isArray(b.rooms) && b.rooms.every(isShareRow));
      return r.ok ? { ok: true, value: r.value.rooms } : r;
    },
    share: (req) => call(API_PATHS.roomsShare, 'PUT', req, isShareRow),
    publicRooms: (page, sort) =>
      call(`${API_PATHS.roomsPublic}?page=${Math.max(0, Math.floor(page))}&sort=${sort}`, 'GET', undefined, (b): b is PublicRoomsPage => isObj(b) && Array.isArray(b.rooms) && typeof b.more === 'boolean'),
    visit: (code) => call(API_PATHS.visit + encodeURIComponent(code.slice(0, 16)), 'GET', undefined, isVisitResponse),
    visitByName: (name) => call(API_PATHS.visitName + encodeURIComponent(name.slice(0, 64)), 'GET', undefined, isVisitResponse),
    async publicName() {
      const r = await call(API_PATHS.publicName, 'GET', undefined, (b): b is { name: string | null } => isObj(b) && (b.name === null || typeof b.name === 'string'));
      return r.ok ? { ok: true, value: r.value.name } : r;
    },
    async claimPublicName(name) {
      const r = await call(API_PATHS.publicName, 'POST', { name }, (b): b is { name: string } => isObj(b) && typeof b.name === 'string');
      return r.ok ? { ok: true, value: r.value.name } : r;
    },
    async report(req) {
      const r = await call(API_PATHS.visitReport, 'POST', req, isOk);
      return r.ok ? { ok: true, value: true } : r;
    },
    async block(req) {
      const r = await call(API_PATHS.roomsBlock, 'POST', req, isOk);
      return r.ok ? { ok: true, value: true } : r;
    },
    async sentOut() {
      const r = await call(API_PATHS.roomsBlocks, 'GET', undefined, (b): b is { players: SentOutPlayer[] } =>
        isObj(b) && Array.isArray(b.players) && b.players.every((p) => isObj(p) && typeof p.id === 'number' && typeof p.at === 'number' && (p.name === null || typeof p.name === 'string')));
      return r.ok ? { ok: true, value: r.value.players } : r;
    },
    giftBox: () =>
      call('/api/gifts?fishSizes=1', 'GET', undefined, (b): b is { on: boolean; gifts: GiftView[]; off: boolean; sentToday: number } =>
        isObj(b) && typeof b.on === 'boolean' && Array.isArray(b.gifts) && typeof b.off === 'boolean' && typeof b.sentToday === 'number'),
    giftReceipt: key => call('/api/gifts/send', 'POST', { key }, (b): b is { id: number } => isObj(b) && typeof b.id === 'number'),
    async giftSend(to, item, key) {
      const r = await call('/api/gifts/send', 'POST', { to, item, key }, (b): b is { id: number } => isObj(b) && typeof b.id === 'number');
      return r.ok ? { ok: true, value: r.value.id } : r;
    },
    async giftClaim(id) {
      const r = await call('/api/gifts/claim?fishSizes=1', 'POST', { id }, (b): b is { gift: GiftView } => isObj(b) && isObj(b.gift) && typeof b.gift.id === 'number');
      return r.ok ? { ok: true, value: r.value.gift } : r;
    },
    async giftAck(id) {
      const r = await call('/api/gifts/ack?fishSizes=1', 'POST', { id }, isOk);
      return r.ok ? { ok: true, value: true } : r;
    },
    async giftRefuse(id) {
      const r = await call('/api/gifts/refuse', 'POST', { id }, isOk);
      return r.ok ? { ok: true, value: true } : r;
    },
    async giftSettings(off) {
      const r = await call('/api/gifts/settings', 'POST', { off }, (b): b is { off: boolean } => isObj(b) && typeof b.off === 'boolean');
      return r.ok ? { ok: true, value: r.value.off } : r;
    },
    async bigCatchState() {
      const r = await call('/api/bigcatch', 'GET', undefined, (b): b is { on: boolean; view: unknown; claimed: boolean } => isObj(b) && typeof b.on === 'boolean' && typeof b.claimed === 'boolean');
      if (!r.ok) return r;
      const view = r.value.view === null ? null : parseBigCatchView(r.value.view);
      if (r.value.on && !view) return { ok: false, error: 'bad_answer' };
      return { ok: true, value: { on: r.value.on, view, claimed: r.value.claimed } };
    },
    async bigCatchFish(day, total) {
      const r = await call('/api/bigcatch/fish', 'POST', { day, total }, (b): b is { counted: number; view: unknown } => isObj(b) && typeof b.counted === 'number');
      const view = r.ok ? parseBigCatchView(r.value.view) : null;
      if (!r.ok) return r;
      return view ? { ok: true, value: { counted: r.value.counted, view } } : { ok: false, error: 'bad_answer' };
    },
    async bigCatchReel(pulls) {
      const r = await call('/api/bigcatch/reel', 'POST', { pulls }, (b): b is { took: number; landed: boolean; view: unknown } => isObj(b) && typeof b.took === 'number' && typeof b.landed === 'boolean');
      const view = r.ok ? parseBigCatchView(r.value.view) : null;
      if (!r.ok) return r;
      return view ? { ok: true, value: { took: r.value.took, landed: r.value.landed, view } } : { ok: false, error: 'bad_answer' };
    },
    async bigCatchClaim(day) {
      const r = await call('/api/bigcatch/claim', 'POST', { day }, (b): b is { day: number } => isObj(b) && typeof b.day === 'number');
      return r.ok ? { ok: true, value: r.value.day } : r;
    },
  };
}
