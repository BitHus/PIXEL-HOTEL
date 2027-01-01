// THE HAND BUTTON (owner 26 Dec, scheme B): ONE big button bottom right in every place, with the picture of what is in your hand; its word
// says what it does now (Punch, Dig, Plant, Hit, Talk). Left of it ONE second button of one size and place: Jump or Roll.
// This file + handButton3d.css hold ALL of their look, place and size: a new look only touches these two. What a press does stays with the
// place: realm/realmHud3d.ts (your land), crypt/fightButtons3d.ts (crypt and mine), square/snow3d.ts and createRoomHand below (rooms).
import './handButton3d.css';
import { el } from '../../ui/dom.ts';
import { pixelIcon, type IconName } from '../../ui/pixelIcons.ts';

/** What the hand holds: its bag picture and, for a digging tool, its own word ('Dig', 'Chop'). null = the bare fist. */
export interface HandPicture {
  id: string;
  url: string;
  verb?: string;
}

let held: HandPicture | null = null;
const faces = new Set<() => void>();

/** The inventory says what is in the hand (game/inventory3d.ts); every hand button follows at once. */
export function setHandPicture(p: HandPicture | null): void {
  if (p?.id === held?.id && p?.url === held?.url) return;
  held = p;
  for (const f of faces) f();
}

export const handPicture = (): HandPicture | null => held;

/** The word on the button: a block is dug, chopped or punched by what you hold. Pure. */
export const handWord = (word: string, p: Pick<HandPicture, 'verb'> | null): string => (word === 'Punch' ? (p?.verb ?? word) : word);

/** An icon, or the picture of a thing (a mug, a dish). */
export type OwnPicture = IconName | { url: string };
const pictureKey = (p: OwnPicture | null): string | null => (p && typeof p === 'object' ? p.url : p);

export interface HandFace {
  /** The word under the picture ('' = none) and, when the button does something else than use the hand, its own picture. */
  set(word: string, icon?: OwnPicture | null): void;
}

/** The face of a hand button: the picture of the hand and one word. `bare` = the picture of an empty hand. */
export function handFace(btn: HTMLElement, word: string, bare: IconName = 'punch'): HandFace {
  btn.classList.add('hb3d-main');
  const pic = el('span', 'hb3d-pic');
  const text = el('span', 'hb3d-word');
  btn.append(pic, text);
  let now = word;
  let own: OwnPicture | null = null;
  let drawn = '';
  const draw = (): void => {
    const w = handWord(now, held);
    if (text.textContent !== w) text.textContent = w;
    text.hidden = w === '';
    const key = pictureKey(own) ?? held?.url ?? bare;
    if (key === drawn) return;
    drawn = key;
    const url = own ? (typeof own === 'object' ? own.url : null) : held?.url;
    if (url) {
      const img = el('img');
      img.src = url;
      img.alt = '';
      img.draggable = false;
      pic.replaceChildren(img);
    } else pic.replaceChildren(pixelIcon((own as IconName | null) ?? bare));
  };
  faces.add(draw);
  draw();
  return {
    set(w, icon = null) {
      if (w === now && pictureKey(icon) === pictureKey(own)) return;
      now = w;
      own = icon;
      draw();
    },
  };
}

/** The second button (Jump, Roll): the same size and place everywhere. */
export function secondFace(btn: HTMLElement, icon: IconName, word: string): SVGSVGElement {
  btn.classList.add('hb3d-second');
  const pic = el('span', 'hb3d-pic');
  const svg = pixelIcon(icon);
  pic.append(svg);
  btn.append(pic, el('span', 'hb3d-word', word));
  return svg;
}

export interface RoomHandHooks {
  /** What the button does here: the word and picture (null = what you hold) of the lit thing beside you, or null (no button). */
  use(): { word: string; icon: OwnPicture | null } | null;
  /** Down and up on the button = a finger on that thing (holding repeats where the thing takes a hold). */
  down(): void;
  up(): void;
}

/** ROOMS, square, park and beach: the hand button shows only while a usable thing is lit beside you. PC: E or F. */
export function createRoomHand(ui: HTMLElement, h: RoomHandHooks): { update(): void } {
  const wrap = el('div', 'hb3d hb3d-room');
  wrap.hidden = true;
  const btn = el('button', 'hb3d-btn');
  btn.type = 'button';
  const face = handFace(btn, '');
  btn.append(el('span', 'key-hint', 'E'));
  wrap.append(btn);
  ui.append(wrap);
  let pointer: number | null = null;
  let key = false;
  let shown: string | null = null;
  const down = (): void => {
    btn.classList.add('down');
    h.down();
  };
  const up = (): void => {
    if (pointer === null && !key) return;
    pointer = null;
    key = false;
    btn.classList.remove('down');
    h.up();
  };
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (pointer !== null || key) return;
    pointer = e.pointerId;
    try {
      btn.setPointerCapture(e.pointerId);
    } catch {
      /* a pointer the browser no longer tracks */
    }
    down();
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) btn.addEventListener(t, (e) => {
    if (e.pointerId === pointer) up(); // a second finger on the button ends nothing
  });
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement | null;
    if (wrap.hidden || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.code !== 'KeyE' && e.code !== 'KeyF') || pointer !== null || key) return;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    e.preventDefault();
    key = true;
    down();
  });
  addEventListener('keyup', (e) => {
    if (key && (e.code === 'KeyE' || e.code === 'KeyF')) up();
  });
  addEventListener('blur', up);
  return {
    update() {
      // While it is pressed the button stays: what it started may take the thing away.
      if (pointer !== null || key) return;
      const use = h.use();
      const w = use?.word ?? null;
      const now = use && `${use.word}|${pictureKey(use.icon) ?? ''}`; // two things may share a word ('Take')
      if (now === shown) return;
      shown = now;
      wrap.hidden = w === null;
      document.body.classList.toggle('room-hand', w !== null);
      if (!use || w === null) return;
      face.set(w, use.icon);
      btn.setAttribute('aria-label', w);
      btn.title = `${w} [E]`;
    },
  };
}
