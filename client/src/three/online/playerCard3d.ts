// F8 PLAYER CARD (docs/PLAN-NEXT-8DEC.md job 4): tap another player in a shared space (castle square, Grand Hotel entrance, a visited
// room) and a small corner card opens: the doll turning in its clothes (charMaker/preview3d.ts), the public name, the renown rank
// title, the worn pieces named in their rank colour, up to 3 derived achievements, and Wave / Visit room / Mute / Report. The name and
// look show at once (the space already knows them); the rest comes from the server's public profile ({ t: 'profile' }, a whitelist
// built from the stored save: shared/src/net/profile.ts). No free-text bio, no gift (owner question open). No rules here.
// HOOK (artist / ui): Lantern Dark .ui-panel + classes pc3d-* (playerCard3d.css); worn pieces carry data-rank for the rank colours.
// D24 TITLE (19 Dec): the best earned title (profile.title, derived by shared titles.ts) shows right under the name in its rank colour
// (.pc3d-ptitle[data-rank]); no title = the line stays empty and takes no room.
// RB11 TREASURE (20 Dec): the one treasure the player picked in the Book (profile.treasure) is the first achievement line, 'Treasure:
// <name>' in its rank colour (.pc3d-treasure, .pc3d-treasure-name.rank-name); none = no line.
import './onlineCards3d.css';
import './playerCard3d.css';
import {
  achievementText, parsePublicProfile, rankTitle, titleById, treasureInfo, wornPieces, type Rank, type AvatarLook, type ChatReportKind, type LiveServerMessage, type PublicProfile,
} from '@pixel-hotel/shared';
import type * as THREE from 'three';
import { el, textButton } from '../../ui/dom.ts';
import { rankName } from '../../ui/rank.ts';
import { createLookPreview, type LookPreview } from '../charMaker/preview3d.ts';
import { REPORT_OFFLINE, requestMute } from './liveChat3d.ts';
import { REPORT_KINDS, REPORT_LABELS } from './liveChatModel.ts';
import type { LiveSocket } from './liveSocket.ts';
import type { PresenceStore } from './presence.ts';

const PROFILE_AGAIN_MS = 3_000;
const PROFILE_TRIES = 4;

export interface PlayerCardDeps {
  ui: HTMLElement;
  socket: Pick<LiveSocket, 'profile' | 'mute' | 'report' | 'onMessage' | 'ready'>;
  store: Pick<PresenceStore, 'avatars'>;
  /** The drawn remote figure under a ray (RemoteAvatars3d.pick). */
  pick(ray: THREE.Ray): number | null;
  /** True while in a live space (the card only opens there). */
  inSpace(): boolean;
  /** Wave: the own avatar plays the wave emote (sent to the space like a wheel pick). */
  wave(): void;
  /** Visit the suite of this public name (online/visit3d.ts); absent = no Visit button. */
  visit?: (name: string) => Promise<boolean>;
  /** L20 GIFTS: send this player (public name) one common thing (online/gifts3d.ts); absent = no Gift button. */
  gift?: (name: string) => void;
  /** SEND OUT (online/sendOut3d.ts): shown only while the card's player is a visitor in the own room; absent = never. */
  sendOut?: { here(): boolean; ask(name: string): void };
  toast(text: string): void;
}

export interface PlayerCard3d {
  /** A room tap: opens the card when it hits another player; true = the tap was used. */
  tap(ray: THREE.Ray): boolean;
  /** Another player is under the ray now (a press there is not a chop or a cast: the tap opens the card). */
  under(ray: THREE.Ray): boolean;
  open(sid: number): void;
  close(): void;
  readonly isOpen: boolean;
  /** The sid the card shows (e2e), or null. */
  readonly sid: number | null;
}

/** The text of the Visit button for a profile (null = still loading). */
export function visitLabel(p: PublicProfile | null): { text: string; enabled: boolean } {
  if (!p) return { text: 'Visit room', enabled: false };
  return p.room ? { text: 'Visit room', enabled: true } : { text: 'Door closed', enabled: false };
}

/** D24: the card's title line (name + rank colour), or null = no title earned / unknown id. */
export function titleLine(p: PublicProfile | null): { text: string; rank: Rank } | null {
  const t = p?.title ? titleById(p.title) : undefined;
  return t ? { text: t.name, rank: t.rank } : null;
}

/** RB11: the card's treasure (id, name, rank from block data), or null = none picked / not held / unknown id. */
export function treasureLine(p: PublicProfile | null): { id: string; name: string; rank: Rank } | null {
  return p?.treasure ? treasureInfo(p.treasure) : null;
}

export function createPlayerCard3d(d: PlayerCardDeps): PlayerCard3d {
  let box: HTMLElement | null = null;
  let preview: LookPreview | null = null;
  let shown: number | null = null;
  let profile: PublicProfile | null = null;
  /** The name the card was opened for: after a server restart the same number is somebody else. */
  let shownName = '';
  let asking: ReturnType<typeof setTimeout> | null = null;
  let dollKey = '';
  const muted = new Set<number>();
  const reported = new Set<number>();
  /** The last chat line id per member (a report carries it). */
  const lastLine = new Map<number, number>();
  let parts: { name: HTMLElement; ptitle: HTMLElement; title: HTMLElement; worn: HTMLElement; feats: HTMLElement; visit: HTMLButtonElement; mute: HTMLButtonElement; out: HTMLButtonElement; report: HTMLButtonElement; kinds: HTMLElement } | null = null;

  const memberOf = (sid: number): { name: string; look: AvatarLook } | null =>
    d.store.avatars(performance.now()).find((a) => a.sid === sid && !a.self) ?? null;

  function onKey(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || !box) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    close();
  }

  function close(): void {
    preview?.dispose();
    preview = null;
    box?.remove();
    box = null;
    parts = null;
    shown = null;
    profile = null;
    if (asking !== null) clearTimeout(asking);
    asking = null;
    window.removeEventListener('keydown', onKey, true);
  }

  function fill(name: string, look: AvatarLook): void {
    if (!parts || shown === null) return;
    parts.name.textContent = name;
    const pt = titleLine(profile);
    parts.ptitle.textContent = pt?.text ?? '';
    parts.ptitle.hidden = pt === null;
    if (pt) parts.ptitle.dataset.rank = pt.rank;
    parts.title.textContent = profile ? `Renown: ${rankTitle(profile.renownRank)}` : 'Renown: ...';
    parts.worn.replaceChildren();
    for (const w of wornPieces(look)) {
      const row = el('span', 'pc3d-piece', w.name);
      row.dataset.rank = w.rank;
      parts.worn.append(row);
    }
    parts.feats.replaceChildren();
    if (profile) {
      // RB11: the one treasure first, its name in its rank colour (a legendary one sparkles like everywhere else: rankName).
      const t = treasureLine(profile);
      if (t) {
        const li = el('li', 'pc3d-feat pc3d-treasure', 'Treasure: ');
        li.append(rankName('span', 'pc3d-treasure-name', t.name, t.id));
        parts.feats.append(li);
      }
      if (profile.achievements.length === 0 && !t) parts.feats.append(el('li', 'pc3d-feat pc3d-none', 'Just starting out'));
      for (const a of profile.achievements) parts.feats.append(el('li', 'pc3d-feat', achievementText(a)));
    }
    const v = visitLabel(profile);
    parts.visit.textContent = v.text;
    parts.visit.disabled = !v.enabled;
    parts.mute.textContent = muted.has(shown) ? 'Unmute' : 'Mute';
    parts.out.hidden = !d.sendOut?.here();
    parts.report.textContent = reported.has(shown) ? 'Reported' : 'Report';
    parts.report.disabled = reported.has(shown);
    // The doll is rebuilt only when the look really changed (every walk of anyone sends a message).
    const key = JSON.stringify(look);
    if (preview && key !== dollKey) preview.setLook(look);
    dollKey = key;
  }

  function askKind(sid: number): void {
    if (!parts || parts.kinds.childElementCount > 0) return;
    const k = parts.kinds;
    const line = lastLine.get(sid); // the line on screen when Report was tapped, not a 'hi' said while choosing
    k.append(el('span', 'pc3d-why', 'Why? (recent lines go with it)'));
    for (const kind of REPORT_KINDS) {
      k.append(
        textButton(REPORT_LABELS[kind as ChatReportKind], () => {
          if (d.socket.report(sid, kind, line ?? lastLine.get(sid)) === false) d.toast(REPORT_OFFLINE);
          k.replaceChildren();
        }),
      );
    }
    k.append(textButton('Cancel', () => k.replaceChildren()));
  }

  function open(sid: number): void {
    const m = memberOf(sid);
    if (!m) return;
    if (box && shown === sid) return;
    if (!box) build(m.look);
    shown = sid;
    profile = null;
    parts?.kinds.replaceChildren();
    shownName = m.name;
    fill(m.name, m.look);
    askProfile(sid);
  }
  /** The answer can get lost or be refused ('busy'): asked again a few times while the card waits for it. */
  function askProfile(sid: number, left = PROFILE_TRIES): void {
    if (asking !== null) clearTimeout(asking);
    asking = null;
    if (shown !== sid || profile || left === 0) return;
    d.socket.profile(sid);
    asking = setTimeout(() => askProfile(sid, left - 1), PROFILE_AGAIN_MS);
  }

  function build(look: AvatarLook): void {
    box = el('div', 'ui-panel pc3d-card');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Player card');
    const dollBox = el('div', 'pc3d-dollbox');
    preview = createLookPreview('pc3d-doll', look, 1.15);
    dollKey = JSON.stringify(look);
    dollBox.append(preview.el);
    const head = el('div', 'pc3d-head');
    const name = el('div', 'pc3d-name');
    const ptitle = el('div', 'pc3d-ptitle');
    ptitle.hidden = true;
    const title = el('div', 'pc3d-title');
    const worn = el('div', 'pc3d-worn');
    head.append(name, ptitle, title, worn);
    const x = textButton('×', () => close(), 'pc3d-close');
    x.setAttribute('aria-label', 'Close');
    const top = el('div', 'pc3d-top');
    top.append(dollBox, head, x);
    const feats = el('ul', 'pc3d-feats');
    const acts = el('div', 'pc3d-acts');
    const wave = textButton('Wave', () => d.wave(), 'pc3d-wave oc-primary');
    const visit = textButton('Visit room', () => {
      const p = profile;
      if (!p || !d.visit) return;
      close();
      void d.visit(p.name);
    }, 'pc3d-visit');
    const gift = textButton('Gift', () => {
      const m = shown === null ? null : memberOf(shown);
      if (!m || !d.gift) return;
      close();
      d.gift(m.name);
    }, 'pc3d-gift');
    const mute = textButton('Mute', () => shown !== null && requestMute(d, shown, !muted.has(shown)), 'pc3d-mute');
    const report = textButton('Report', () => shown !== null && askKind(shown), 'pc3d-report oc-quiet');
    acts.append(wave);
    if (d.visit) acts.append(visit);
    if (d.gift) acts.append(gift);
    const out = textButton('Send out', () => {
      const m = shown === null ? null : memberOf(shown);
      if (!m || !d.sendOut) return;
      close();
      d.sendOut.ask(m.name);
    }, 'pc3d-out');
    acts.append(mute, out, report);
    const kinds = el('div', 'pc3d-kinds');
    box.append(top, feats, acts, kinds);
    // A tap inside the card never reaches the room.
    for (const ev of ['pointerdown', 'pointerup', 'click', 'wheel'] as const) box.addEventListener(ev, (e) => e.stopPropagation());
    d.ui.append(box);
    parts = { name, ptitle, title, worn, feats, visit, mute, out, report, kinds };
    window.addEventListener('keydown', onKey, true);
  }

  d.socket.onMessage((m: LiveServerMessage) => {
    if (m.t === 'chat') lastLine.set(m.sid, m.lineId);
    else if (m.t === 'mute_state') {
      if (m.on) muted.add(m.sid);
      else muted.delete(m.sid);
    } else if (m.t === 'reported') reported.add(m.sid);
    else if (m.t === 'left' && m.sid === shown) {
      d.toast('That player left');
      return close();
    } else if (m.t === 'space_state') {
      muted.clear();
      reported.clear();
      lastLine.clear();
      if (shown !== null) {
        if (!m.members.some((x) => x.sid === shown && x.name === shownName)) return close();
        profile = null;
        askProfile(shown);
      }
    } else if (m.t === 'profile' && m.sid === shown) {
      profile = parsePublicProfile(m.profile);
    } else if (m.t === 'error' && shown !== null && m.code === 'no_member') return close();
    if (shown !== null && (m.t === 'profile' || m.t === 'mute_state' || m.t === 'reported' || m.t === 'joined' || m.t === 'space_state')) {
      const now = memberOf(shown);
      if (now) fill(now.name, now.look);
    }
  });

  return {
    tap(ray) {
      if (!d.inSpace() || !d.socket.ready) return false;
      const sid = d.pick(ray);
      if (sid === null) return false;
      open(sid);
      return true;
    },
    under(ray) {
      return d.inSpace() && d.socket.ready && d.pick(ray) !== null;
    },
    open,
    close,
    get isOpen() {
      return box !== null;
    },
    get sid() {
      return shown;
    },
  };
}
