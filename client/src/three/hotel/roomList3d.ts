import { SUITE_PHOTO_EVENT, suitePicture } from './suitePhoto.ts';
import { stepChoice, el } from '../../ui/dom.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import { onlineLinks, ROOMS_REFRESH_EVENT } from '../online/onlineLinks.ts';
import { playerForGo, playerLine, playerRooms, residentForGo, roomsView, type RoomRow } from './roomListModel.ts';
import './roomList3d.css';

const pictures = import.meta.glob('../../assets/hotel/rooms/*.webp', { eager: true, query: '?url&no-inline', import: 'default' }) as Record<string,string>;
function picture(id: string): string {
  const fallback = pictures['../../assets/hotel/rooms/' + id + '.webp'] ?? '';
  return id === 'mine' ? suitePicture() ?? fallback : fallback;
}

interface RoomActions {
  toast(text: string): void;
  residents(): RoomRow[];
  here(): boolean;
  landing(): boolean;
  mine(): void;
  lobby(): void;
  resident(id: string): void;
  offline(): void;
}

export function createRoomList(ui: HTMLElement, panels: Panels, actions: RoomActions) {
  const shell = panelShell(ui, 'hotel-list', 'Grand Hotel');
  const top = el('div', 'hotel-grid');
  const search = el('input', 'hotel-search');
  search.type = 'search';
  search.placeholder = 'Find a room or player';
  search.setAttribute('aria-label', search.placeholder);
  search.enterKeyHint = 'go';
  const notice = el('div', 'hotel-notice');
  notice.setAttribute('role','status');
  const players = el('div', 'hotel-grid');
  const residents = el('div', 'hotel-grid');
  const heading = el('h3', '', "Players’ rooms");
  const heading2 = el('h3', '', "Residents’ rooms");
  shell.body.append(top, search, notice, heading, players, heading2, residents);
  let pending = false;
  const error = (text: string) => { notice.textContent = text; };

  function card(id: string, name: string, sub: string, badge: string, go: () => void) {
    const b = el('button', 'hotel-card');
    b.type = 'button';
    b.dataset.room = id;
    const img = el('img','');
    img.alt = '';
    img.addEventListener('error', () => { img.hidden = true; });
    const url = picture(id);
    if (url) img.src = url;
    else img.hidden = true;
    const photo = el('span','hotel-photo');
    photo.append(img);
    if (badge) photo.append(el('span','hotel-badge', badge));
    b.append(photo, el('strong','',name));
    if (sub) b.append(el('small','',sub));
    b.addEventListener('click', () => { if (!pending && panels.open === 'rooms') go(); });
    return b;
  }

  async function visit(name: string) {
    const links = onlineLinks();
    if (pending || !name) return;
    if (!links) return actions.offline();
    const d = links.roomDoors();
    if (!d.member) return links.goOnline();
    const match = playerRooms(d.rows, '', d.again, d.stale).find(r => r.name.toLowerCase() === name.toLowerCase());
    if (match?.full) return error('Full');
    pending = true;
    error('Visiting…');
    let reason = 'Could not enter the room. Try again.';
    try {
      if (await links.visitDoor(match?.name ?? name, line => { reason = line; })) {
        if (panels.open === 'rooms') panels.close();
        return;
      }
    } catch { reason = 'No connection. Try again.'; }
    finally { pending = false; }
    if (panels.open !== 'rooms') return actions.toast(reason);
    error(reason);
    refresh();
  }

  let lastPlayers = '', lastResidents = '';
  function refresh() {
    if (panels.open !== 'rooms') return;
    const q = search.value.trim();
    const links = onlineLinks();
    const d = links?.roomDoors();
    const here = actions.here();
    const rows = playerRooms(here ? d?.rows ?? [] : [], q, d?.again ?? null, d?.stale);
    const local = roomsView(actions.residents(), q);
    const residentKey = JSON.stringify(local);
    if (lastResidents !== residentKey) {
      residents.replaceChildren(...local.rows.map(r => card(r.id, r.name, r.owner, 'Resident', () => actions.resident(r.id))));
      if (local.empty) residents.append(el('p','hotel-line',local.empty));
      lastResidents = residentKey;
    }
    heading.textContent = "Players’ rooms" + (d?.stale && rows.length ? ' · A moment ago' : '');
    const needsLobby = actions.landing() && d?.member && !d.rows.length;
    const line = needsLobby ? 'Go to the lobby for the latest list' :
      d?.rows.length && here ? 'No matching players.' : playerLine(!!d?.member, here, !!d?.available);
    const playerKey = JSON.stringify([rows, rows.length ? '' : line, !!d?.member]);
    if (lastPlayers === playerKey) return;
    lastPlayers = playerKey;
    const list = rows.map(r => {
      const b = card('player', r.name + "'s room", r.again ? 'Visit again' : r.name, r.badge, () => void visit(r.name));
      // Open doors carry no photos. Give the hotel illustration a stable colour per public name.
      let hue = 0;
      for (const c of r.name.toLowerCase()) hue = (33 * hue + c.charCodeAt(0)) % 360;
      b.style.setProperty('--hotel-hue', hue + 'deg');
      b.disabled = r.full;
      return b;
    });
    players.replaceChildren(...list);
    if (!rows.length) {
      if (needsLobby) {
        const lobby = el('button', 'hotel-line', line);
        lobby.type = 'button';
        lobby.onclick = () => { if (!pending) actions.lobby(); };
        players.append(lobby);
      } else if (!d?.member) {
        const online = el('button','hotel-line',line);
        online.type = 'button';
        online.onclick = () => { const current = onlineLinks(); return current ? current.goOnline() : actions.offline(); };
        players.append(online);
      } else players.append(el('p','hotel-line',line));
    }
  }
  globalThis.addEventListener?.('keydown', (e) => {
    if (panels.open === 'rooms' && !pending) stepChoice(e, shell.el, '.hotel-card');
  }, true);
  search.oninput = () => { error(''); refresh(); };
  search.onkeydown = e => {
    if (e.key === 'Enter' && !e.isComposing && !e.repeat) {
      e.preventDefault();
      if (pending) return;
      const name = search.value.trim();
      const doors = actions.here() ? onlineLinks()?.roomDoors().rows ?? [] : [];
      const residents = actions.residents();
      const id = residentForGo(residents, doors, name);
      if (id) actions.resident(id);
      else void visit(playerForGo(doors, name) ?? name);
    }
  };
  panels.add('rooms', shell.el, () => {
    search.value = '';
    error('');
    top.replaceChildren(card('mine','My room','','',actions.mine),card('lobby','Lobby','','',actions.lobby));
    refresh();
    shell.body.scrollTop = 0;
  });
  globalThis.addEventListener?.(ROOMS_REFRESH_EVENT, refresh);
  globalThis.addEventListener?.(SUITE_PHOTO_EVENT, () => {
    if (panels.open !== 'rooms') return;
    const img = top.querySelector<HTMLImageElement>('[data-room=mine] img');
    if (img) {
      img.hidden = false;
      img.src = picture('mine');
    }
  });
  return { refresh, error };
}

