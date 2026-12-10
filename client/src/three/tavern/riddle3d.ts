// 2.13 RIDDLE ORDERS + GP2 THE WHOLE ROUND (3D). The rules are shared/src/riddle.ts, riddleGuess.ts and wholeRound.ts; this file only
// draws and asks the GameAPI:
// - a '?' floats over a guest whose riddle is not guessed yet (guestPose.wantedItem hides the wish's own marker);
// - their orders-strip chip shows '?' instead of the item icon (the words in its title);
// - a tap on that guest or chip opens the guess sheet: the words and one button per thing guests can order now (api.riddleChoices);
//   a pick = api.guessRiddle (the order becomes that item and is queued like a tap on any guest) + a toast (right / not quite);
// - the 'whole_round' event: the table cheers, a foam burst over each head, one toast.
import * as THREE from 'three';
import { DRINK_TYPES, FOOD_TYPES, getMaterialType, regularOf, riddleOpen, usualReply, type GameAPI, type MaterialId, type TavernClientEvent } from '@pixel-hotel/shared';
import { USUAL_HOW, USUAL_TITLE, usualChipTitle, usualGuessText } from './regularsText.ts';
import { el } from '../../ui/dom.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { iconBox, panelShell } from '../../ui/panelShell.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Toast } from '../../ui/toast.ts';
import type { Particles3d } from '../core/particles3d.ts';
import type { GuestViews3d } from './guests3d.ts';
import { guessLine, RIDDLE_HOW, riddleChipTitle, riddleQuote, wholeRoundLine } from './riddleText.ts';
import type { TavernStore } from './tavernStore.ts';

export interface Riddle3dHooks {
  api: GameAPI;
  store: TavernStore;
  panels: Panels;
  toast: Toast;
  guests: GuestViews3d;
  scene: THREE.Scene;
  particles?: Particles3d;
}

/** The '?' sprite: its centre over the head, its bob and its size (world units); TOP = its highest point (name tags sit above it). */
const Q_LIFT = 0.55;
const Q_BOB = 0.06;
const Q_SIZE = 0.42;
export const RIDDLE_MARK_TOP = Q_LIFT + Q_BOB + Q_SIZE / 2;

let qTexture: THREE.CanvasTexture | null = null;
/** The '?' marker texture (made once, on first use). */
function questionTexture(): THREE.CanvasTexture {
  if (qTexture) return qTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ead4aa';
  g.strokeStyle = '#3e2731';
  g.lineWidth = 5;
  g.beginPath();
  g.arc(32, 32, 27, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = '#3e2731';
  g.font = 'bold 42px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('?', 32, 35);
  qTexture = new THREE.CanvasTexture(c);
  qTexture.magFilter = THREE.NearestFilter;
  return qTexture;
}

export function setupRiddle3d(ui: HTMLElement, h: Riddle3dHooks) {
  const { api, store, panels, toast } = h;
  const shell = panelShell(ui, 'riddle-panel', 'A riddle');
  const quote = el('div', 'catalog-name riddle-quote');
  const how = el('div', 'catalog-sub riddle-how', RIDDLE_HOW);
  const list = el('div', 'catalog-list riddle-choices');
  shell.body.append(quote, how, list);
  panels.add('riddle', shell.el);
  let current: number | null = null;
  const marks = new Map<number, THREE.Sprite>();
  const root = new THREE.Group();
  root.name = 'riddle-marks';
  h.scene.add(root);

  const openRiddle = (guestId: number) => store.view.guests.find((g) => g.id === guestId && g.phase === 'order' && riddleOpen(g.order));

  async function pick(item: MaterialId): Promise<void> {
    const id = current;
    if (id === null) return;
    // F5-1 THE USUAL: a pick for a regular's usual answers with their reply (warm, or a laugh and the ticket).
    const usual = store.view.guests.find((g) => g.id === id)?.order?.riddle;
    const r = await api.guessRiddle(id, item);
    panels.close();
    current = null;
    if (!r) toast('That cannot be served now.');
    else if (usual?.usual !== undefined) toast(usualGuessText(usualReply(r.hit, id), r.hit, usual.answer));
    else toast(guessLine(item, r.hit, r.tip));
    await store.refresh();
  }

  const draw = (text: string, choices: readonly MaterialId[]): void => {
    quote.textContent = riddleQuote(text);
    list.replaceChildren(
      ...choices.map((id) => {
        const b = el('button', 'btn catalog-row riddle-choice');
        b.type = 'button';
        b.append(iconBox(materialIconUrl(id)), el('div', 'catalog-name', getMaterialType(id).name));
        b.addEventListener('click', () => void pick(id));
        return b;
      }),
    );
  };

  return {
    /** True when this guest has a riddle nobody guessed yet (the tap then opens the guess sheet instead of serving). */
    isRiddle(guestId: number): boolean {
      return openRiddle(guestId) !== undefined;
    },
    /** Opens the guess sheet for this guest. False = no open riddle (any more). */
    async open(guestId: number): Promise<boolean> {
      const g = openRiddle(guestId);
      if (!g) return false;
      const choices = await api.riddleChoices(guestId);
      if (choices.length === 0) return false;
      current = guestId;
      const usualOf = regularOf(g.order!.riddle!.usual);
      shell.title.textContent = usualOf ? `${USUAL_TITLE}: ${usualOf.name}` : 'A riddle';
      how.textContent = usualOf ? USUAL_HOW : RIDDLE_HOW;
      draw(g.order!.riddle!.text, choices);
      panels.show('riddle');
      return true;
    },
    /** The strip chips of riddles: '?' instead of the item icon, the words in the title (after the strip synced). */
    decorateStrip(host: HTMLElement): void {
      for (const chip of host.querySelectorAll<HTMLElement>('.orders-chip[data-guest]')) {
        const g = openRiddle(Number(chip.dataset.guest));
        const img = chip.querySelector('img');
        const has = chip.querySelector('.riddle-q');
        if (g) {
          if (img) img.style.visibility = 'hidden';
          if (!has) {
            const q = el('span', 'riddle-q', '?');
            q.style.position = 'absolute';
            q.style.left = '0';
            q.style.right = '0';
            q.style.top = '2px';
            q.style.textAlign = 'center';
            q.style.fontSize = '22px';
            q.style.pointerEvents = 'none';
            chip.append(q);
          }
          const usualOf = regularOf(g.order!.riddle!.usual);
          chip.title = usualOf ? usualChipTitle(usualOf.name) : riddleChipTitle(g.order!.riddle!.text);
          chip.dataset.riddle = '1';
        } else if (has) {
          has.remove();
          if (img) img.style.visibility = '';
          delete chip.dataset.riddle;
        }
      }
    },
    /** 'whole_round': the table cheers. */
    onEvent(e: TavernClientEvent): void {
      if (e.t === 'pairing') {
        const n = (id: string): string => FOOD_TYPES.find((f) => f.id === id)?.name ?? DRINK_TYPES.find((d) => d.id === id)?.name ?? id;
        toast(`A fine pairing: ${n(e.drink)} with ${n(e.dish)}. The house is talked about.`);
        return;
      }
      if (e.t !== 'whole_round') return;
      for (const id of e.guestIds) {
        const head = h.guests.headOf(id);
        if (head) h.particles?.burst('foam', head.x, head.y + 0.3, head.z, 8, [1, 0.85, 0.4]);
      }
      const first = store.view.guests.find((g) => g.id === e.guestIds[0]);
      if (first) h.guests.react({ x: first.x, y: first.y }, e.guestIds.length, 'cheer', 96);
      toast(wholeRoundLine(e.guestIds.length, e.tip));
    },
    /** Floats a '?' over every guest with an open riddle (call each frame). */
    update(t: number, visible: boolean): void {
      root.visible = visible;
      const want = new Set(store.view.guests.filter((g) => g.phase === 'order' && riddleOpen(g.order)).map((g) => g.id));
      for (const [id, s] of marks) {
        if (want.has(id)) continue;
        root.remove(s);
        s.material.dispose();
        marks.delete(id);
      }
      for (const id of want) {
        const head = h.guests.headOf(id);
        if (!head) continue;
        let s = marks.get(id);
        if (!s) {
          s = new THREE.Sprite(new THREE.SpriteMaterial({ map: questionTexture(), depthTest: false, transparent: true }));
          s.scale.setScalar(Q_SIZE);
          s.renderOrder = 10;
          marks.set(id, s);
          root.add(s);
        }
        s.position.set(head.x, head.y + Q_LIFT + Math.sin(t * 3 + id) * Q_BOB, head.z);
      }
      if (current !== null && panels.open === 'riddle' && !want.has(current)) panels.close();
    },
  };
}
