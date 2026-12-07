// THE ONLINE CARD (Menu > Online; was the S2 'Visit (test)' card): a status line (online as <name>, where the others are), your public
// name (or Choose), a public name field + Visit, Leave while visiting, and YOUR DOOR Open / Closed (the O4 door states through PUT /api/rooms/share; closing it ejects visitors at the server's next sweep).
// The house rules card is asked first (ui/houseRulesGate.ts) before the first visit and before opening the door. No rules here.
// HOOK (artist / ui): the card uses Lantern Dark .ui-panel and plain buttons; class names online-visit* for styling.
import type { GameAPI } from '@pixel-hotel/shared';
import type { CloudApi } from '../../api/cloudApi.ts';
import type { HouseRulesGate } from '../../ui/houseRulesGate.ts';
import type { Visit3d } from './visit3d.ts';

export interface VisitPanelDeps {
  ui: HTMLElement;
  api: Pick<GameAPI, 'getPlayer'>;
  cloud: Pick<CloudApi, 'share' | 'myRooms'>;
  visit: Visit3d;
  rules: HouseRulesGate | null;
  toast(text: string): void;
  /** S3: fills the 'people here' box (names, Mute / Report while chat is on); absent = no box. */
  people?: (box: HTMLElement) => void;
  /** The status line (online as ..., connecting, a refusal); absent = no line. */
  status?: () => string;
  /** ON-NAME: the own public name (null = none yet) and the card to choose it; absent = no name row. */
  name?: { get(): Promise<string | null>; choose(): void };
}

/** The toast of a door change that failed. */
export function doorErrorText(error: string): string {
  if (error === 'no_save') return 'Save to the cloud first (Menu, Account)';
  if (error === 'network') return 'No connection to the server';
  if (error === 'unauthorized') return 'Sign in first (Menu, Account)';
  return 'The door cannot be changed now';
}

export interface VisitPanel3d {
  open(): void;
  close(): void;
  /** Writes the status line again (while open). */
  refresh(): void;
  readonly isOpen: boolean;
}

export function createVisitPanel3d(d: VisitPanelDeps): VisitPanel3d {
  const el = document.createElement('div');
  el.className = 'ui-panel online-visit';
  el.style.cssText = 'position:absolute;left:50%;top:64px;transform:translateX(-50%);z-index:40;padding:12px;display:none;flex-direction:column;gap:8px;min-width:260px;max-width:92vw;';
  el.innerHTML = `
    <div class="online-visit-head" style="display:flex;justify-content:space-between;align-items:center;gap:8px">
      <strong>Online</strong>
      <button type="button" class="online-visit-x" aria-label="Close" style="min-width:44px;min-height:44px">X</button>
    </div>
    <p class="online-visit-status" style="margin:0;max-width:340px"></p>
    <div class="online-people" style="display:flex;flex-direction:column;gap:4px;max-height:40vh;overflow:auto"></div>
    <div class="online-visit-me" style="display:none;gap:8px;align-items:center">
      <span class="online-visit-me-text"></span>
      <button type="button" class="online-visit-choose" style="min-height:44px">Choose your public name</button>
    </div>
    <span class="online-visit-label">Visit a player's room by public name:</span>
    <form class="online-visit-form" style="display:flex;gap:8px">
      <input class="online-visit-name" maxlength="16" autocomplete="off" placeholder="Public name" aria-label="Public name" style="flex:1;min-height:44px" />
      <button type="submit" class="online-visit-go" style="min-height:44px">Visit</button>
    </form>
    <button type="button" class="online-visit-leave" style="min-height:44px;display:none">Leave this room</button>
    <div class="online-visit-door" style="display:flex;gap:8px;align-items:center">
      <span>Your door:</span>
      <button type="button" data-door="open" style="min-height:44px">Open</button>
      <button type="button" data-door="closed" style="min-height:44px">Closed</button>
      <span class="online-visit-door-now"></span>
    </div>`;
  d.ui.appendChild(el);
  const q = <T extends HTMLElement>(s: string): T => el.querySelector(s) as T;
  const input = q<HTMLInputElement>('.online-visit-name');
  const leaveBtn = q<HTMLButtonElement>('.online-visit-leave');
  const doorNow = q<HTMLElement>('.online-visit-door-now');
  let isOpen = false;
  const statusEl = q<HTMLElement>('.online-visit-status');
  const peopleEl = q<HTMLElement>('.online-people');
  const refresh = (): void => {
    if (!isOpen) return;
    if (d.status) statusEl.textContent = d.status();
    // Not while a Report reason is being chosen (a redraw would drop it).
    if (d.people && !peopleEl.querySelector('.online-report-kinds')) d.people(peopleEl);
  };

  const close = (): void => {
    isOpen = false;
    el.style.display = 'none';
  };
  async function showDoor(): Promise<void> {
    const p = await d.api.getPlayer();
    const r = await d.cloud.myRooms();
    const row = r.ok ? r.value.find((x) => x.roomId === p.hotelRoomId) : undefined;
    doorNow.textContent = !r.ok ? '' : row && row.visibility !== 'closed' ? '(open now)' : '(closed now)';
  }
  const open = (): void => {
    isOpen = true;
    el.style.display = 'flex';
    leaveBtn.style.display = d.visit.key ? '' : 'none';
    leaveBtn.textContent = d.visit.key ? `Leave ${d.visit.owner}'s room` : 'Leave this room';
    refresh();
    void showDoor();
    void showName();
  };
  const meRow = q<HTMLElement>('.online-visit-me');
  const meText = q<HTMLElement>('.online-visit-me-text');
  const chooseBtn = q<HTMLButtonElement>('.online-visit-choose');
  async function showName(): Promise<void> {
    if (!d.name) return;
    const name = await d.name.get();
    meRow.style.display = 'flex';
    meText.textContent = name ? `Your public name: ${name}` : 'No public name yet';
    chooseBtn.style.display = name ? 'none' : '';
    refresh();
  }
  chooseBtn.addEventListener('click', () => d.name?.choose());

  q<HTMLButtonElement>('.online-visit-x').addEventListener('click', close);
  q<HTMLFormElement>('.online-visit-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = input.value.trim();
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
      const visibility = b.dataset.door === 'open' ? 'open' : 'closed';
      void (async () => {
        if (visibility === 'open' && d.rules && !(await d.rules.ensure())) return;
        const p = await d.api.getPlayer();
        const r = await d.cloud.share({ roomId: p.hotelRoomId, visibility });
        if (!r.ok) return d.toast(doorErrorText(r.error));
        d.toast(visibility === 'open' ? 'Your door is open: players who know your public name can visit' : 'Your door is closed: visitors leave within a few seconds');
        void showDoor();
      })();
    });
  }

  return {
    open,
    close,
    refresh,
    get isOpen() {
      return isOpen;
    },
  };
}
