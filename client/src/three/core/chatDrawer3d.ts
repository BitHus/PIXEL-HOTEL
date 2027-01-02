// CHAT DRAWER (2.19, owner 1 Dec: "the chat you slide DOWN"; NOTES 3D DRAWERS; patterns of Growtopia / Pixel Worlds, our own look).
// CHAT BAR (owner 2 Dec: "as hidden as the inventory: ONE SMALL BAR you pull down"): closed, the chat is only a thin HANDLE BAR at the top
// edge, in the top bar's free gap between the player chip and the OPEN sign (the inventory handle's look, mirrored); no tab, no message
// line. A red UNREAD DOT sits on it when someone else's line arrives while it is closed. Swipe the handle down, tap it or press Enter: a
// Lantern Dark sheet slides down under the top bar with the scrolling log, an input + Send and a shortcut to the phrase wheel. Swipe up
// (the sheet's bottom grip or the handle), tap the handle, or Escape closes it. Not modal: the room keeps playing.
// Lines come from the chat bus (core/chatBus.ts); typed text goes through the bus (the O3 chat filter) to its outbox.
import { CHAT_OFFLINE_ENABLED, CHAT_TEXT_MAX } from '@pixel-hotel/shared';
import { el, typing } from '../../ui/dom.ts';
import { pixelIcon } from '../../ui/pixelIcons.ts';
import { chatRefusedText, type ChatBus, type ChatLine } from './chatBus.ts';
import { chatSpan, createDrawer, type Drawer } from './drawer3d.ts';
import './chatDrawer3d.css';
import { pageSearch } from '../../api/pageQuery.ts';

export interface ChatDrawerHooks {
  ui: HTMLElement;
  bus: ChatBus;
  /** May it open now (no run owns the screen, no panel or menu)? */
  canOpen(): boolean;
  /** The phrase wheel (game/emotes3d.ts). */
  openWheel(): void;
  /** Is chat on at all (owner 1 Dec: online players only)? Default: CHAT_OFFLINE_ENABLED. Off = the peek and sheet are hidden and Enter does nothing. */
  enabled?(): boolean;
  /** CHAT PROOF 8 Dec: S3 live chat is on now (a shared space while the server has PB_CHAT). Read again by syncEnabled(). */
  live?(): boolean;
}

export interface ChatDrawer {
  readonly drawer: Drawer;
  readonly isOpen: boolean;
  open(focus?: boolean): void;
  close(): void;
  /** CHAT PROOF 8 Dec: shows or hides the bar when live chat turns on or off (joining / leaving a space); cheap, call it every frame. */
  syncEnabled(): void;
}

/** The grip under the open sheet (CSS px): part of the slide, so the sheet hides fully above the wrapper. */
const PULL_H = 44;
/** The handle's touch box (CSS px): at most this wide, at least 44 (the touch rule), centred in the top bar's free gap. */
const HANDLE_W = 88;
const HANDLE_MIN_W = 44;

/** Owner 1 Dec: chat is for online players; e2e may force it on with ?e2e&chat to check the layout (CHAT_OFFLINE_ENABLED stays false). */
const e2eChat = (): boolean => {
  const q = new URLSearchParams(pageSearch());
  return q.has('e2e') && q.has('chat');
};

/** Someone else's line (another player): the lines that light the unread dot. Your own lines and local system lines never do. */
export const isUnreadLine = (l: ChatLine, me = 'You'): boolean => (l.kind === 'say' || l.kind === 'emote') && !!l.who && !(l.local ?? l.who === me);

/**
 * Where the handle sits (CSS px): in the gap between the player chip's right edge and the top bar's left edge, `HANDLE_W` wide at most
 * and `HANDLE_MIN_W` at least (4 px clear of both); null when even that does not fit (the handle then hides). CH-1 (13 Dec): with
 * `over` (the middle of the chat sheet) it sits right above the sheet as far as the gap allows (on a wide screen it floated at the top
 * centre, far from the box); without it, centred in the gap.
 */
export function handleSlot(chipRight: number, topLeft: number, over?: number, below = false): { left: number; width: number } | null {
  // In the hotel the place button owns the top gap. The grip has its own row over the sheet.
  if (below && over !== undefined) return { left: Math.round(over - HANDLE_W / 2), width: HANDLE_W };
  const gap = topLeft - chipRight - 8;
  if (gap < HANDLE_MIN_W) return null;
  const width = Math.min(HANDLE_W, gap);
  const lo = chipRight + 4;
  const hi = lo + gap - width;
  const left = over === undefined ? lo + (gap - width) / 2 : Math.min(hi, Math.max(lo, over - width / 2));
  return { left: Math.round(left), width };
}

const whoText = (l: ChatLine): string => l.local === false && l.who === 'You' ? 'You (player): ' : (l.who ? `${l.who}: ` : '');

export function createChatDrawer(h: ChatDrawerHooks): ChatDrawer {
  const wrap = el('div', 'ch3d');
  const sheet = el('div', 'ch3d-sheet');
  const body = el('div', 'ui-panel ch3d-body');
  body.setAttribute('role', 'log');
  body.setAttribute('aria-label', 'Chat');
  const log = el('div', 'ch3d-log');
  log.setAttribute('aria-live', 'polite');
  const row = el('form', 'ch3d-row');
  const input = el('input', 'ch3d-input');
  input.type = 'text';
  input.maxLength = CHAT_TEXT_MAX;
  input.placeholder = 'Say something';
  input.autocomplete = 'off';
  input.setAttribute('enterkeyhint', 'send');
  input.setAttribute('aria-label', 'Chat line');
  const send = el('button', 'btn ch3d-send', 'Send');
  send.type = 'submit';
  const wheel = el('button', 'btn icon-btn ch3d-wheel');
  wheel.type = 'button';
  wheel.title = 'Emotes and phrases (T)';
  wheel.setAttribute('aria-label', 'Emotes and phrases');
  wheel.append(pixelIcon('smile'));
  const hint = el('div', 'ch3d-hint');
  hint.hidden = true;
  row.append(input, send, wheel);
  body.append(log, hint, row);

  // The sheet's bottom grip: swipe it up (or tap it) to close.
  const pull = el('div', 'ch3d-pull');
  pull.append(el('span', 'ch3d-grip'));
  sheet.append(body, pull);
  wrap.append(sheet);

  // The handle bar at the top edge (closed: the only thing of the chat on screen).
  const handle = el('button', 'ch3d-handle');
  handle.type = 'button';
  handle.title = 'Chat (Enter): pull down';
  handle.setAttribute('aria-label', 'Chat: pull down or tap');
  const dot = el('span', 'ch3d-dot');
  dot.hidden = true;
  handle.append(el('span', 'ch3d-grip'), dot);
  h.ui.append(wrap, handle);
  // CHAT PROOF 8 Dec: the bar was decided ONCE at start, so a live space with PB_CHAT on never showed it (nobody could type).
  const on = (): boolean => (h.enabled ? h.enabled() : CHAT_OFFLINE_ENABLED || e2eChat()) || (h.live?.() ?? false);
  let shown = on();
  wrap.hidden = !shown;
  handle.hidden = !shown;
  const canOpen = (): boolean => on() && h.canOpen();

  /** A top bar part's box, or null while it is hidden. */
  const boxOf = (sel: string): DOMRect | null => {
    const r = h.ui.querySelector(sel)?.getBoundingClientRect();
    return r && r.width > 0 ? r : null;
  };
  /** Centres the handle in the top bar's free gap: right of the gems, the lantern and the night clock, left of the gold and the Menu (on a
   *  phone the gold hangs outside its bar's box). No room there: its own row under the bar, as in the hotel, so chat stays reachable. */
  const placeHandle = (): void => {
    const wr = wrap.getBoundingClientRect();
    const over = wr.width > 0 ? wr.left + wr.width / 2 : undefined;
    const from = Math.max(boxOf('.hud3d-info')?.right ?? 56, boxOf('.hud3d-sign')?.right ?? 0, boxOf('.hud3d-night')?.right ?? 0);
    const to = Math.min(boxOf('.hud3d-top')?.left ?? innerWidth - 8, boxOf('.hud3d-goldpill')?.left ?? Infinity);
    const inGap = boxOf('.hud3d-place') ? null : handleSlot(from, to, over);
    const below = inGap === null;
    const slot = inGap ?? handleSlot(from, to, over, true);
    handle.classList.toggle('ch3d-below', below);
    wrap.classList.toggle('ch3d-below', below);
    handle.classList.toggle('ch3d-nofit', slot === null);
    if (!slot) return;
    handle.style.left = `${slot.left}px`;
    handle.style.width = `${slot.width}px`;
  };
  placeHandle();
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(placeHandle);
    for (const sel of ['.hud3d-info', '.hud3d-top', '.hud3d-place', '.hud3d-goldpill', '.hud3d-night']) {
      const e = h.ui.querySelector(sel);
      if (e) ro.observe(e);
    }
  }
  // The top bar may be built after the chat: place again once the page has laid out.
  requestAnimationFrame(() => {
    placeHandle();
    for (const e of h.ui.querySelectorAll('.hud3d-place, .hud3d-signwrap')) new MutationObserver(placeHandle).observe(e, { attributes: true, attributeFilter: ['hidden'] });
  });

  const lineEl = (l: ChatLine): HTMLElement => {
    const p = el('div', `ch3d-line ch3d-${l.kind}`);
    if (l.who) p.append(el('span', 'ch3d-who', whoText(l)));
    p.append(document.createTextNode(l.text));
    return p;
  };
  for (const l of h.bus.lines) log.append(lineEl(l));
  h.bus.onClear(() => {
    log.replaceChildren();
    input.value = '';
    hint.hidden = true;
    dot.hidden = true;
  });
  // CH-1: an empty log says so (CSS :empty), and the sheet is only as tall as its lines (chatDrawer3d.css), never a big empty box.
  log.dataset.empty = 'No messages yet. Say hello!';

  h.bus.on((l) => {
    const atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 24;
    log.append(lineEl(l));
    while (log.childElementCount > 100) log.firstElementChild?.remove();
    if (atEnd || !d.isOpen) log.scrollTop = log.scrollHeight;
    if (!d.isOpen && isUnreadLine(l)) dot.hidden = false;
  });

  const d = createDrawer({
    side: 'top',
    span: () => chatSpan(innerHeight) + PULL_H,
    canOpen,
    apply(p, animate) {
      const span = chatSpan(innerHeight);
      wrap.style.setProperty('--ch-span', `${span}px`);
      sheet.classList.toggle('drawer-anim', animate);
      sheet.style.transform = `translateY(${-Math.round((1 - p) * (span + PULL_H))}px)`;
      body.style.visibility = p > 0 ? 'visible' : 'hidden';
      h.ui.classList.toggle('ch3d-on', p > 0);
    },
    changed(open) {
      handle.classList.toggle('on', open);
      if (open) {
        dot.hidden = true;
        log.scrollTop = log.scrollHeight;
      } else {
        input.blur();
        hint.hidden = true;
      }
    },
  });
  d.grab(handle);
  d.grab(pull);

  row.addEventListener('submit', (e) => {
    e.preventDefault();
    if (input.value.trim() === '') return;
    const r = h.bus.send(input.value);
    if (!r.ok) {
      hint.textContent = chatRefusedText(r.reason);
      hint.hidden = false;
      return;
    }
    hint.hidden = true;
    input.value = '';
    log.scrollTop = log.scrollHeight;
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      d.close();
    }
  });
  input.addEventListener('input', () => (hint.hidden = true));
  wheel.addEventListener('click', () => h.openWheel());

  window.addEventListener(
    'keydown',
    (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (e.key === 'Escape' && d.isOpen && !typing(e)) {
        if (document.querySelector('.confirm-shade') || document.querySelector('.em3d-back:not([hidden])')) return;
        e.stopImmediatePropagation();
        d.close();
        return;
      }
      if (!on()) return;
      if (e.key !== 'Enter' || typing(e) || document.querySelector('.confirm-shade')) return;
      // Enter activates the focused control or places a piece before it opens chat.
      if (e.target instanceof HTMLButtonElement || document.querySelector('.place-bar:not([hidden])')) return;
      if (d.isOpen) {
        e.preventDefault();
        input.focus();
      } else if (canOpen()) {
        e.preventDefault();
        open(true);
      }
    },
    true,
  );
  window.addEventListener('resize', () => {
    d.relayout();
    placeHandle();
  });

  // FIXLIST TESTER 2 DEC EVENING #3: one thing at a time. A side panel that OPENS closes the chat sheet; a chat sheet opened on top of an
  // open panel hides that panel (chatDrawer3d.css, `.ch3d-on .panel`) and it comes back when the chat closes.
  const panelOpen = (): boolean => h.ui.querySelector('.panel:not([hidden]):not(.panel-leaving)') !== null;
  let hadPanel = panelOpen();
  new MutationObserver(() => {
    const now = panelOpen();
    if (now && !hadPanel && d.isOpen) d.close();
    hadPanel = now;
  }).observe(h.ui, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'class'] });

  function open(focus = false): void {
    d.open();
    if (focus && d.isOpen) input.focus();
  }

  return {
    drawer: d,
    get isOpen() {
      return d.isOpen;
    },
    open,
    close: () => d.close(),
    syncEnabled() {
      const now = on();
      if (now === shown) return;
      shown = now;
      if (!now && d.isOpen) d.close();
      wrap.hidden = !now;
      handle.hidden = !now;
      if (now) placeHandle();
      else dot.hidden = true;
    },
  };
}
