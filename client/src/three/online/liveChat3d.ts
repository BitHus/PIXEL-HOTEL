// S3 LIVE CHAT CLIENT (owner 7 Dec late: chat approved). In a shared space (castle square, Grand Hotel, a visited room) and ONLY while
// the server has chat on (PB_CHAT, read from /api/health at every hello; chat_refused 'off' hides it again):
// - a line typed in the chat drawer (core/chatDrawer3d.ts, the small pull-down bar) goes to the server as well as to your own bubble;
// - lines of others land in the same log and as a speech bubble over their head (the em3d-bubble look of the own bubble);
// - the Online card lists the people here with Mute / Unmute and Report (rude, spam, unsafe, bad name, other) per player.
// With chat off nothing of this shows: the drawer stays the local log it always was. The server owns the filter, rates, mutes, reports.
import * as THREE from 'three';
import type { LiveServerMessage } from '@pixel-hotel/shared';
import type { ChatBus } from '../core/chatBus.ts';
import { chatOnFromHealth, chatRefusalText, LiveChatModel, REPORT_KINDS, REPORT_LABELS } from './liveChatModel.ts';
import type { LiveSocket } from './liveSocket.ts';
import type { PresenceStore, RemoteAvatar } from './presence.ts';
import { waitWords } from './waitText.ts';

export interface LiveChat3dDeps {
  ui: HTMLElement;
  socket: Pick<LiveSocket, 'chat' | 'mute' | 'report' | 'ready'>;
  store: Pick<PresenceStore, 'you' | 'avatars'>;
  remote: { headOf(sid: number): { x: number; y: number; z: number } | null };
  toScreen(p: THREE.Vector3): { x: number; y: number };
  bus: Pick<ChatBus, 'post' | 'on'>;
  /** GET /api/health of the game server (its `flags` say whether chat is on). */
  health(): Promise<unknown>;
  /** In a shared space now (joined and the server's state is in). */
  inSpace(): boolean;
  toast(text: string): void;
  /** The house rules (ui/houseRulesGate.ts): agreed before the first line goes to others (a new rules version asks again). */
  rules: { ensure(): Promise<boolean> } | null;
  /** The people list changed (the Online card redraws it). */
  changed(): void;
  /** Only a currently listed player present here can be visited from this row. */
  listedHere?(person: { sid: number; name: string }, people: readonly RemoteAvatar[]): boolean;
  visitHere?(name: string, stillListed: () => boolean): Promise<void>;
  /** SEND OUT (online/sendOut3d.ts): in the own room each visitor's row (also who left a moment ago) can be sent out. */
  sendOut?: { here(): boolean; isOut(name: string): boolean; ask(name: string): void };
  /** O3: a space is joined (true also while its connection is away); absent = no 'not sent' marking. */
  joined?(): boolean;
}

/** A report tapped while the connection is away. */
export const REPORT_OFFLINE = 'Report not sent: no connection. Try again in a moment.';
export function requestMute(d: Pick<LiveChat3dDeps, 'toast'> & { socket: Pick<LiveSocket, 'mute'> }, sid: number, on: boolean): void {
  if (!d.socket.mute(sid, on)) d.toast(`${on ? 'Mute' : 'Unmute'} not sent. Check your connection and try again.`);
}
/** O3: the log line for an own line that could not go out. */
export const UNSENT_LINE = 'Not sent: you are offline for a moment. Only you saw that line.';

/** A health check that failed is tried again after this (ms). */
const HEALTH_AGAIN_MS = 10_000;

export interface LiveChat3d {
  readonly on: boolean;
  /** Every server message (from the socket listener). */
  apply(m: LiveServerMessage, now: number): void;
  /** Every frame: places the bubbles over the heads. */
  tick(now: number): void;
  /** Fills the people box of the Online card (names; Mute / Report only while chat is on). */
  renderPeople(box: HTMLElement, now: number): void;
  /** Leaving the space: bubbles go. */
  clear(): void;
  /** A visited room ends (call before clear): the people there stay reportable for a few minutes. */
  roomLeft(now: number): void;
  /** Another session: forget them. */
  forgetRoom(): void;
}

export function createLiveChat3d(d: LiveChat3dDeps): LiveChat3d {
  const model = new LiveChatModel();
  const bubbles = new Map<number, HTMLDivElement>();
  const v = new THREE.Vector3();
  let healthAsk = 0;
  let spaceGeneration = 0;

  // A typed line (or a wheel phrase) of mine: to the space too, while chat is on.
  d.bus.on((l) => {
    if (l.kind !== 'say' || !l.local || !model.on) return;
    // O3: joined but the connection is away (dropped, reconnecting): the line did NOT go out; say so instead of a silent loss.
    if (d.joined?.() && (!d.inSpace() || !d.socket.ready)) return markUnsent(l.text);
    if (!d.inSpace() || !d.socket.ready) return;
    const text = l.text;
    if (!d.rules) return d.socket.chat(text);
    const started = spaceGeneration;
    void d.rules.ensure().then((ok) => {
      if (started !== spaceGeneration || !model.on || !d.inSpace()) return d.toast('Not sent. Only you saw that line.');
      if (ok && !d.socket.ready) markUnsent(text);
      else if (ok) d.socket.chat(text);
      else d.toast('Only you saw that. Agree to the house rules to chat.');
    });
  });

  /** O3: the own bubble (game/emotes3d.ts, filled right after this listener) goes grey with 'not sent'; the log says it too. */
  function markUnsent(text: string): void {
    d.bus.post({ kind: 'system', text: UNSENT_LINE });
    queueMicrotask(() => {
      const own = [...d.ui.querySelectorAll<HTMLElement>('.em3d-bubble:not(.online-chat-bubble)')].find((b) => !b.hidden && b.textContent === text);
      if (!own) return;
      own.classList.add('chat-unsent');
      own.style.filter = 'grayscale(1)';
      own.style.opacity = '0.75';
      const tag = document.createElement('span');
      tag.className = 'chat-unsent-tag';
      tag.textContent = ' (not sent)';
      tag.style.fontStyle = 'italic';
      own.append(tag);
      unsentBubble = { el: own, text };
    });
  }
  let unsentBubble: { el: HTMLElement; text: string } | null = null;
  /** The next own line (or the bubble's end) takes the grey look away again. */
  function clearUnsent(): void {
    const u = unsentBubble;
    if (!u) return;
    if (!u.el.hidden && u.el.textContent === `${u.text} (not sent)`) return;
    u.el.classList.remove('chat-unsent');
    u.el.style.filter = '';
    u.el.style.opacity = '';
    u.el.querySelector('.chat-unsent-tag')?.remove();
    unsentBubble = null;
  }

  function askHealth(ask = ++healthAsk): void {
    void d.health().then(
      (body) => {
        if (ask !== healthAsk) return;
        const was = model.on;
        model.on = chatOnFromHealth(body);
        if (!model.on) clearBubbles();
        if (was !== model.on) d.changed();
      },
      // No answer: chat stays as it was, and is asked again (it used to stay away until the next reconnect).
      () => void setTimeout(() => ask === healthAsk && askHealth(ask), HEALTH_AGAIN_MS),
    );
  }
  function clearBubbles(): void {
    for (const b of bubbles.values()) b.remove();
    bubbles.clear();
  }

  function apply(m: LiveServerMessage, now: number): void {
    if (m.t === 'hello' || m.t === 'space_state') spaceGeneration++;
    if (m.t === 'hello') {
      model.apply(m, null, now);
      return askHealth();
    }
    const was = model.on;
    if (m.t === 'left') model.noteLeft(m.sid, null, now);
    const said = model.apply(m, d.store.you, now);
    if (said) d.bus.post({ kind: 'say', who: said.who, text: said.text, local: false });
    if (m.t === 'chat_refused' && m.reason !== 'off') {
      const text = chatRefusalText(m.reason, m.until, Date.now());
      d.bus.post({ kind: 'system', text });
      d.toast(text);
    } else if (m.t === 'reported') d.toast('Report sent. Thank you.');
    else if (m.t === 'report_refused') d.toast(`Report not sent: too many reports. Wait ${waitWords(m.waitMs)}.`);
    else if (m.t === 'error' && m.code === 'no_member') d.toast('That player is not here any more');
    if (m.t === 'mute_state' || m.t === 'reported' || m.t === 'report_refused' || m.t === 'joined' || m.t === 'left' || m.t === 'space_state' || was !== model.on) d.changed();
  }

  function tick(now: number): void {
    clearUnsent();
    if (!model.on || !d.inSpace()) {
      if (bubbles.size > 0) clearBubbles();
      return;
    }
    const seen = new Set<number>();
    for (const a of d.store.avatars(now)) {
      if (a.self) continue;
      const text = model.bubble(a.sid, now);
      const head = text ? d.remote.headOf(a.sid) : null;
      if (!text || !head) continue;
      seen.add(a.sid);
      let b = bubbles.get(a.sid);
      if (!b) {
        b = document.createElement('div');
        b.className = 'em3d-bubble online-chat-bubble';
        d.ui.append(b);
        bubbles.set(a.sid, b);
      }
      if (b.textContent !== text) b.textContent = text;
      const p = d.toScreen(v.set(head.x, head.y, head.z));
      b.style.left = `${Math.round(p.x)}px`;
      b.style.top = `${Math.round(p.y)}px`;
    }
    for (const [sid, b] of bubbles) {
      if (seen.has(sid)) continue;
      b.remove();
      bubbles.delete(sid);
    }
  }

  function renderPeople(box: HTMLElement, now: number): void {
    box.replaceChildren();
    if (!d.inSpace()) return renderMet(box, now, []);
    const people = d.store.avatars(now);
    // NEWCOMERS VISIBLE: players without an account are counted, never listed (no name, no mute / report / visit: nothing to act on).
    const others = people.filter((a) => !a.self && !a.newcomer);
    const newcomers = people.filter((a) => !a.self && a.newcomer).length;
    const head = document.createElement('span');
    head.className = 'online-people-head';
    head.textContent = others.length + newcomers === 0 ? 'Nobody else here yet.' : `Here now (${others.length + newcomers}):`;
    box.append(head);
    for (const a of others.slice(0, 30)) box.append(personRow(a, people));
    if (newcomers > 0) {
      const line = document.createElement('span');
      line.className = 'online-people-head';
      line.textContent = `${newcomers} newcomer${newcomers === 1 ? '' : 's'} without a name yet`;
      box.append(line);
    }
    // AU-3: someone who said something nasty and walked off can still be muted or reported for a few minutes.
    const gone = model.on ? model.leftLately(now).filter((g) => !others.some((a) => a.sid === g.sid)) : [];
    if (gone.length > 0) {
      const head2 = document.createElement('span');
      head2.className = 'online-people-head';
      head2.textContent = 'Left a moment ago:';
      box.append(head2);
      for (const g of gone) box.append(personRow(g));
    }
    renderMet(box, now, [...others, ...gone]);
  }
  /** SAFETY (28 Dec): the people of the visited room I just left or was put out of: closing the door never stops a report. */
  function renderMet(box: HTMLElement, now: number, listed: readonly { sid: number }[]): void {
    const met = model.on && d.socket.ready ? model.metLately(now).filter((p) => !listed.some((x) => x.sid === p.sid)) : [];
    if (met.length === 0) return;
    const head = document.createElement('span');
    head.className = 'online-people-head';
    head.textContent = 'Met on recent visits:';
    box.append(head);
    for (const p of met) box.append(personRow(p));
  }
  function personRow(a: { sid: number; name: string }, people?: readonly RemoteAvatar[]): HTMLElement {
    const row = document.createElement('div');
    row.className = 'online-people-row';
    row.style.cssText = 'display:flex;gap:6px;align-items:center;flex-wrap:wrap';
    const name = document.createElement('span');
    name.textContent = a.name;
    name.className = 'online-people-name';
    row.append(name);
    const listed = (current: readonly RemoteAvatar[] = d.store.avatars(performance.now())): boolean => !model.isMuted(a.sid) && !model.reported(a.sid) && !!d.listedHere?.(a, current);
    if (d.visitHere && people && listed(people)) {
      const visit = document.createElement('button');
      visit.type = 'button';
      visit.className = 'online-people-visit oc-primary';
      visit.textContent = 'Visit';
      visit.setAttribute('aria-label', `Visit ${a.name}'s room`);
      visit.addEventListener('click', () => void d.visitHere?.(a.name, listed));
      row.append(visit);
    }
    if (model.on) {
      const muted = model.isMuted(a.sid);
      const mute = document.createElement('button');
      mute.type = 'button';
      mute.className = 'online-people-mute';
      mute.style.minHeight = '44px';
      mute.textContent = muted ? 'Unmute' : 'Mute';
      mute.addEventListener('click', () => requestMute(d, a.sid, !muted));
      const report = document.createElement('button');
      report.type = 'button';
      report.className = 'online-people-report';
      report.style.minHeight = '44px';
      report.textContent = model.reported(a.sid) ? 'Reported' : 'Report';
      report.addEventListener('click', () => askKind(row, a.sid));
      row.append(mute, report);
    }
    if (d.sendOut?.here()) {
      const isOut = d.sendOut.isOut(a.name);
      const out = document.createElement('button');
      out.type = 'button';
      out.className = 'online-people-out';
      out.textContent = isOut ? 'Kept out' : 'Send out';
      out.disabled = isOut;
      out.addEventListener('click', () => d.sendOut?.ask(a.name));
      row.append(out);
    }
    return row;
  }
  /** Report: one tap on the reason sends it (the reason is the confirm). */
  function askKind(row: HTMLElement, sid: number): void {
    if (row.querySelector('.online-report-kinds')) return;
    const line = model.lastLineId(sid); // the line on screen when Report was tapped, not a 'hi' said while choosing
    const kinds = document.createElement('div');
    kinds.className = 'online-report-kinds';
    kinds.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;width:100%';
    const why = document.createElement('span');
    why.textContent = 'Why? (recent lines go with it)';
    why.style.width = '100%';
    kinds.append(why);
    for (const k of REPORT_KINDS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.style.minHeight = '44px';
      b.textContent = REPORT_LABELS[k];
      b.addEventListener('click', () => {
        const sent = d.socket.report(sid, k, line ?? model.lastLineId(sid));
        kinds.remove();
        if (sent === false) {
          d.toast(REPORT_OFFLINE);
          d.changed();
        }
      });
      kinds.append(b);
    }
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.style.minHeight = '44px';
    cancel.textContent = 'Cancel';
    cancel.addEventListener('click', () => { kinds.remove(); d.changed(); });
    kinds.append(cancel);
    row.append(kinds);
    // Refresh pauses while reporting. Remove all shortcuts until the next live redraw.
    row.parentElement?.querySelectorAll('.online-people-visit').forEach(b => b.remove());
  }

  return {
    get on() {
      return model.on;
    },
    apply,
    tick,
    renderPeople,
    roomLeft(now) {
      model.noteRoomLeft(d.store.avatars(now).filter((a) => !a.self && !a.newcomer), now);
    },
    forgetRoom: () => model.forgetRoom(),
    clear() {
      spaceGeneration++;
      model.clear();
      clearBubbles();
    },
  };
}
