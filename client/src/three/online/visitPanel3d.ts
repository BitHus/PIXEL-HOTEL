// THE ONLINE CARD (Menu > Online; was the S2 'Visit (test)' card): a status line (online as <name>, where the others are), your public
// name (or Choose), a public name field + Visit, Leave while visiting, and YOUR DOOR Open / Closed (the O4 door states through PUT /api/rooms/share; closing it ejects visitors at the server's next sweep).
// The house rules card is asked first (ui/houseRulesGate.ts) before the first visit and before opening the door. No rules here.
// A side panel like every other (ui/panelShell.ts + ui/panels.ts, 27 Dec): one open at a time, Escape and the Menu close it.
// HOOK (artist / ui): plain buttons in the panel body; class names online-visit* for styling.
import type { GameAPI } from '@pixel-hotel/shared';
import type { CloudApi } from '../../api/cloudApi.ts';
import type { HouseRulesGate } from '../../ui/houseRulesGate.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import { createRoomReport, ROOM_REPORT_KINDS } from './roomReport.ts';
import type { Visit3d } from './visit3d.ts';
import './onlineCards3d.css';

export interface VisitPanelDeps {
  ui: HTMLElement;
  panels: Panels;
  api: Pick<GameAPI, 'getPlayer'>;
  cloud: Pick<CloudApi, 'share' | 'myRooms' | 'report'>;
  visit: Visit3d;
  rules: HouseRulesGate | null;
  toast(text: string): void;
  /** S3: fills the 'people here' box (names, Mute / Report while chat is on); absent = no box. */
  people?: (box: HTMLElement) => void;
  /** The status line (online as ..., connecting, a refusal); absent = no line. */
  status?: () => string;
  /** ON-NAME: the own public name (null = none yet, undefined = no answer) and the card to choose it; absent = no name row. */
  name?: { get(): Promise<string | null | undefined>; choose(): void };
  /** Online went to another tab or device: true = offer to take it back here. */
  resume?: { due(): boolean; go(): void };
  /** SEND OUT (online/sendOut3d.ts): fills the 'Kept out' box under the door (empty = nobody). */
  sentOut?: (box: HTMLElement) => void;
  /** JOB 6: opens the open doors list; false = not usable now (the button then hides). Absent = no button. */
  openDoors?: () => boolean;
}

/** The toast of a door change that failed. */
export function doorErrorText(error: string): string {
  if (error === 'no_save') return 'Save to the cloud first (Menu, Account)';
  if (error === 'network') return 'No connection to the server';
  if (error === 'unauthorized') return 'Sign in first (Menu, Account)';
  return 'The door cannot be changed now';
}

/** JOB 6: the door's state after the 'Your door:' buttons. */
export function doorNowText(visibility: string): string {
  if (visibility === 'listed') return '(open, on the list)';
  return visibility === 'open' ? '(open, name only)' : '(closed now)';
}

/** JOB 6: the toast after a door change. */
export function doorToastText(visibility: 'listed' | 'open' | 'closed'): string {
  if (visibility === 'listed') return 'Your door is open and on the Open doors list while you are online';
  if (visibility === 'open') return 'Your door is open: players who know your public name can visit';
  return 'Your door is closed: visitors leave within a few seconds';
}

export interface VisitPanel3d {
  open(): void;
  close(): void;
  /** Writes the status line again (while open). */
  refresh(): void;
  readonly isOpen: boolean;
}

export function createVisitPanel3d(d: VisitPanelDeps): VisitPanel3d {
  const { el, body } = panelShell(d.ui, 'online-visit', 'Online');
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Online');
  body.innerHTML = `
    <p class="online-visit-status"></p>
    <button type="button" class="btn oc-primary online-visit-resume" style="display:none">Play online here</button>
    <div class="online-people"></div>
    <div class="online-visit-me" style="display:none">
      <span class="online-visit-me-text"></span>
      <button type="button" class="btn online-visit-choose">Choose your public name</button>
    </div>
    <button type="button" class="btn oc-primary online-visit-doors" style="display:none">Open doors now</button>
    <div class="online-visit-sec">
      <span class="online-visit-label">Visit a player's room by public name:</span>
      <form class="online-visit-form">
        <input class="online-visit-name" maxlength="32" autocomplete="off" placeholder="Public name" aria-label="Public name" />
        <button type="submit" class="btn online-visit-go">Visit</button>
      </form>
      <button type="button" class="btn online-visit-leave" style="display:none">Leave this room</button>
      <button type="button" class="btn online-room-report" style="display:none"></button>
      <div class="online-room-why" role="group" aria-label="What is wrong with this room?" style="display:none">
        <span class="online-visit-label">What is wrong with this room?</span>
        ${ROOM_REPORT_KINDS.map((k) => `<button type="button" class="btn" data-why="${k.kind}">${k.label}</button>`).join('')}
        <button type="button" class="btn online-room-why-no">Cancel</button>
      </div>
    </div>
    <div class="online-visit-sec online-visit-door" role="group" aria-label="Your door">
      <span class="online-visit-label">Your door:</span>
      <button type="button" class="btn online-door-pick" data-door="listed" aria-pressed="false"><span class="online-door-name">Open, on the list</span><span class="online-door-hint">On the Open doors list while you are online</span></button>
      <button type="button" class="btn online-door-pick" data-door="open" aria-pressed="false"><span class="online-door-name">Open, name only</span><span class="online-door-hint">Only players who know your public name</span></button>
      <button type="button" class="btn online-door-pick" data-door="closed" aria-pressed="false"><span class="online-door-name">Closed</span><span class="online-door-hint">Nobody can come in</span></button>
      <span class="online-visit-door-now"></span>
      <div class="online-out"></div>
    </div>`;
  const q = <T extends HTMLElement>(s: string): T => el.querySelector(s) as T;
  const input = q<HTMLInputElement>('.online-visit-name');
  const leaveBtn = q<HTMLButtonElement>('.online-visit-leave');
  const doorNow = q<HTMLElement>('.online-visit-door-now');
  const statusEl = q<HTMLElement>('.online-visit-status');
  const peopleEl = q<HTMLElement>('.online-people');
  const resumeBtn = q<HTMLButtonElement>('.online-visit-resume');
  resumeBtn.addEventListener('click', () => d.resume?.go());
  // REPORT THIS ROOM: while visiting and a few minutes after (also when the owner closed the door). Leaving never waits for it.
  const reportBtn = q<HTMLButtonElement>('.online-room-report');
  const whyBox = q<HTMLElement>('.online-room-why');
  const drawReport = (): void => {
    const b = report.button();
    reportBtn.style.display = b && !report.asking ? '' : 'none';
    reportBtn.textContent = b?.text ?? '';
    reportBtn.disabled = b?.off ?? true;
    whyBox.style.display = report.asking ? '' : 'none';
  };
  const report = createRoomReport({ cloud: d.cloud, room: () => d.visit.reportable, toast: d.toast, changed: drawReport });
  reportBtn.addEventListener('click', () => report.ask(true));
  q<HTMLButtonElement>('.online-room-why-no').addEventListener('click', () => report.ask(false));
  for (const k of ROOM_REPORT_KINDS) q<HTMLButtonElement>(`[data-why="${k.kind}"]`).addEventListener('click', () => void report.send(k.kind));

  const refresh = (): void => {
    if (d.panels.open !== 'online') return;
    drawReport();
    if (d.status) statusEl.textContent = d.status();
    resumeBtn.style.display = d.resume?.due() ? '' : 'none';
    // Not while a Report reason is being chosen (a redraw would drop it).
    if (d.people && !peopleEl.querySelector('.online-report-kinds')) d.people(peopleEl);
  };

  const close = (): void => {
    if (d.panels.open === 'online') d.panels.close();
  };
  async function showDoor(): Promise<void> {
    const p = await d.api.getPlayer();
    const r = await d.cloud.myRooms();
    const row = r.ok ? r.value.find((x) => x.roomId === p.hotelRoomId) : undefined;
    doorNow.textContent = !r.ok ? '' : doorNowText(row?.visibility ?? 'closed');
    // The chosen door reads as the lit choice (onlineCards3d.css [aria-pressed]).
    const now = r.ok ? (row?.visibility ?? 'closed') : null;
    for (const b of el.querySelectorAll<HTMLButtonElement>('[data-door]')) b.setAttribute('aria-pressed', String(b.dataset.door === now));
  }
  const draw = (): void => {
    leaveBtn.style.display = d.visit.key ? '' : 'none';
    doorsBtn.style.display = d.openDoors ? '' : 'none';
    leaveBtn.textContent = d.visit.key ? `Leave ${d.visit.owner}'s room` : 'Leave this room';
    refresh();
    void showDoor();
    void showName();
    d.sentOut?.(q<HTMLElement>('.online-out'));
  };
  const meRow = q<HTMLElement>('.online-visit-me');
  const meText = q<HTMLElement>('.online-visit-me-text');
  const chooseBtn = q<HTMLButtonElement>('.online-visit-choose');
  async function showName(): Promise<void> {
    if (!d.name) return;
    const name = await d.name.get();
    meRow.style.display = 'flex';
    meText.textContent = name ? `Your public name: ${name}` : name === null ? 'No public name yet' : 'No connection: your public name comes back with it.';
    chooseBtn.style.display = name === null ? '' : 'none';
    refresh();
  }
  chooseBtn.addEventListener('click', () => d.name?.choose());
  const doorsBtn = q<HTMLButtonElement>('.online-visit-doors');
  doorsBtn.addEventListener('click', () => {
    if (!d.openDoors) return;
    close();
    if (!d.openDoors()) d.toast('The open doors list is not open right now');
  });

  q<HTMLFormElement>('.online-visit-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = input.value.trim().replace(/\s+/g, ' ');
    if (!name) return;
    void (async () => {
      if (d.rules && !(await d.rules.ensure())) return;
      if (await d.visit.visit(name)) close();
    })();
  });
  leaveBtn.addEventListener('click', () => {
    close();
    void d.visit.leave();
  });
  for (const b of el.querySelectorAll<HTMLButtonElement>('[data-door]')) {
    b.addEventListener('click', () => {
      const visibility = b.dataset.door === 'listed' ? 'listed' : b.dataset.door === 'open' ? 'open' : 'closed';
      void (async () => {
        if (visibility !== 'closed' && d.rules && !(await d.rules.ensure())) return;
        const p = await d.api.getPlayer();
        const r = await d.cloud.share({ roomId: p.hotelRoomId, visibility });
        if (!r.ok) return d.toast(doorErrorText(r.error));
        d.toast(doorToastText(visibility));
        void showDoor();
      })();
    });
  }

  d.panels.add('online', el, draw);
  return {
    open: () => (d.panels.open === 'online' ? draw() : d.panels.show('online')),
    close,
    refresh,
    get isOpen() {
      return d.panels.open === 'online';
    },
  };
}
