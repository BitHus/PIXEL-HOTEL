import type { OrthographicCamera, Scene, WebGLRenderer } from 'three';
import type { Room } from '@pixel-hotel/shared';
import { U } from '../kit.ts';
import { el } from '../../ui/dom.ts';
import { panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import { onlineLinks, ROOMS_REFRESH_EVENT } from '../online/onlineLinks.ts';
import { playerLine, playerRooms, roomsView, type RoomRow } from './roomListModel.ts';
import './roomList3d.css';

const pictures = import.meta.glob('../../assets/hotel/rooms/*.webp', { eager: true, query: '?url&no-inline', import: 'default' }) as Record<string,string>;
const suiteKey = 'ph3d:hotelPicture';

function picture(id: string): string {
  if (id === 'mine') {
    try {
      const shot = localStorage.getItem(suiteKey);
      if (shot?.startsWith('data:image/webp;base64,')) return shot;
    } catch { /* Device storage is optional. */ }
  }
  return pictures['../../assets/hotel/rooms/' + id + '.webp'] ?? '';
}

/** Fit the entire suite in the centre crop, independently of the player's zoom and phone orientation. */
export function rememberRoom(renderer: WebGLRenderer, scene: Scene, camera: OrthographicCamera, room: Room): void {
  try {
    const canvas = renderer.domElement;
    const aspect = canvas.width / canvas.height;
    const x = room.w / (2 * U), z = room.h / (2 * U);
    const height = ((x + z) * 1.03 + 1) * Math.max(1, 1.6 / aspect);
    const width = height * aspect;
    const overview = camera.clone();
    overview.zoom = 1;
    overview.left = -width / 2;
    overview.right = width / 2;
    overview.top = height / 2;
    overview.bottom = -height / 2;
    overview.position.set(x + 36, 42, z + 36);
    overview.lookAt(x, 0.7, z);
    overview.updateProjectionMatrix();
    renderer.render(scene, overview);
    const small = document.createElement('canvas');
    small.width = 320;
    small.height = 200;
    const scale = Math.max(320 / canvas.width, 200 / canvas.height);
    const w = canvas.width * scale, h = canvas.height * scale;
    const ctx = small.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(canvas, (320-w)/2, (200-h)/2, w, h);
    localStorage.setItem(suiteKey, small.toDataURL('image/webp', 0.78));
  } catch { /* Keep the fallback even when storage is full. */ }
}

interface RoomActions {
  residents(): RoomRow[];
  here(): boolean;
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
    const match = playerRooms(d.rows, '', d.again).find(r => r.name.toLowerCase() === name.toLowerCase());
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
    error(reason);
    refresh();
  }

  function refresh() {
    if (panels.open !== 'rooms') return;
    const q = search.value.trim();
    const links = onlineLinks();
    const d = links?.roomDoors();
    const here = actions.here();
    const rows = playerRooms(here ? d?.rows ?? [] : [], q, d?.again ?? null);
    const local = roomsView(actions.residents(), q);
    const list = rows.map(r => {
      const b = card('player', r.name + "'s room", r.again ? 'Visit again' : r.name, r.badge, () => void visit(r.name));
      b.disabled = r.full;
      return b;
    });
    heading.textContent = "Players’ rooms" + (d?.stale && rows.length ? ' · A moment ago' : '');
    players.replaceChildren(...list);
    if (!rows.length) {
      const line = d?.rows.length && here ? 'No matching players.' : playerLine(!!d?.member, here, !!d?.available);
      if (!d?.member) {
        const online = el('button','hotel-line',line);
        online.type = 'button';
        online.onclick = () => links ? links.goOnline() : actions.offline();
        players.append(online);
      } else players.append(el('p','hotel-line',line));
    }
    residents.replaceChildren(...local.rows.map(r => card(r.id, r.name, r.owner, 'Resident', () => actions.resident(r.id))));
    if (local.empty) residents.append(el('p','hotel-line',local.empty));
  }
  search.oninput = () => { error(''); refresh(); };
  search.onkeydown = e => {
    if (e.key === 'Enter' && !e.isComposing && !e.repeat) {
      e.preventDefault();
      void visit(search.value.trim());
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
  return { refresh, error };
}

