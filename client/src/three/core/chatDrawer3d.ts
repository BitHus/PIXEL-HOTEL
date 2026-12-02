// CHAT DRAWER (2.19, owner 1 Dec: "the chat you slide DOWN"; NOTES 3D DRAWERS; patterns of Growtopia / Pixel Worlds, our own look). Under
// the top bar sits a one-line PEEK: a small chat tab and the latest line, which fades after its reading time. Drag the peek down, tap it
// or press Enter: a Lantern Dark sheet slides down with the scrolling log (each line type in its own colour), an input + Send and a
// shortcut to the phrase wheel. Drag the grab bar up, Escape, or tap the tab again closes it. It is not modal: the room keeps playing.
// Lines come from the chat bus (core/chatBus.ts); typed text goes through the bus (the O3 chat filter) to its outbox.
import { CHAT_OFFLINE_ENABLED, CHAT_TEXT_MAX, readingMs } from '@pixel-hotel/shared';
import { el, typing } from '../../ui/dom.ts';
import { pixelIcon } from '../../ui/pixelIcons.ts';
import { chatRefusedText, type ChatBus, type ChatLine } from './chatBus.ts';
import { chatSpan, createDrawer, type Drawer } from './drawer3d.ts';
import './chatDrawer3d.css';

export interface ChatDrawerHooks {
  ui: HTMLElement;
  bus: ChatBus;
  /** May it open now (no run owns the screen, no panel or menu)? */
  canOpen(): boolean;
  /** The phrase wheel (game/emotes3d.ts). */
  openWheel(): void;
  /** Is chat on at all (owner 1 Dec: online players only)? Default: CHAT_OFFLINE_ENABLED. Off = the peek and sheet are hidden and Enter does nothing. */
  enabled?(): boolean;
}

export interface ChatDrawer {
  readonly drawer: Drawer;
  readonly isOpen: boolean;
  open(focus?: boolean): void;
  close(): void;
}

/** A peek line stays at least this long (ms) before it fades; longer lines stay their reading time. */
const PEEK_MIN_MS = 4000;

const whoText = (l: ChatLine): string => (l.who ? `${l.who}: ` : '');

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

  const peek = el('div', 'ch3d-peek');
  const grab = el('button', 'ch3d-grab');
  grab.type = 'button';
  grab.title = 'Chat (Enter): drag down';
  grab.setAttribute('aria-label', 'Chat: drag down or tap');
  grab.append(pixelIcon('chat'), el('span', 'ch3d-chev'));
  const last = el('div', 'ch3d-last');
  peek.append(grab, last);
  sheet.append(body, peek);
  wrap.append(sheet);
  h.ui.append(wrap);
  const on = (): boolean => (h.enabled ? h.enabled() : CHAT_OFFLINE_ENABLED);
  wrap.hidden = !on();
  const canOpen = (): boolean => on() && h.canOpen();

  const lineEl = (l: ChatLine): HTMLElement => {
    const p = el('div', `ch3d-line ch3d-${l.kind}`);
    if (l.who) p.append(el('span', 'ch3d-who', whoText(l)));
    p.append(document.createTextNode(l.text));
    return p;
  };
  for (const l of h.bus.lines) log.append(lineEl(l));

  let fadeTimer = 0;
  const showPeek = (l: ChatLine): void => {
    last.className = `ch3d-last ch3d-${l.kind}`;
    last.replaceChildren(...(l.who ? [el('span', 'ch3d-who', whoText(l))] : []), document.createTextNode(l.text));
    last.classList.remove('faded');
    window.clearTimeout(fadeTimer);
    fadeTimer = window.setTimeout(() => last.classList.add('faded'), Math.max(PEEK_MIN_MS, readingMs(l.text)));
  };
  last.classList.add('faded');

  h.bus.on((l) => {
    const atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 24;
    log.append(lineEl(l));
    while (log.childElementCount > 100) log.firstElementChild?.remove();
    if (atEnd || !d.isOpen) log.scrollTop = log.scrollHeight;
    if (!d.isOpen) showPeek(l);
  });

  const d = createDrawer({
    side: 'top',
    span: () => chatSpan(innerHeight),
    canOpen,
    apply(p, animate) {
      const span = chatSpan(innerHeight);
      wrap.style.setProperty('--ch-span', `${span}px`);
      sheet.classList.toggle('drawer-anim', animate);
      sheet.style.transform = `translateY(${-Math.round((1 - p) * span)}px)`;
      body.style.visibility = p > 0 ? 'visible' : 'hidden';
      h.ui.classList.toggle('ch3d-on', p > 0);
    },
    changed(open) {
      grab.classList.toggle('on', open);
      if (open) {
        last.classList.add('faded');
        log.scrollTop = log.scrollHeight;
      } else {
        input.blur();
        hint.hidden = true;
      }
    },
  });
  d.grab(grab);
  d.grab(last, { tap: () => d.open() });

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
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (e.key === 'Escape' && d.isOpen && !typing(e)) {
        if (document.querySelector('.confirm-shade') || document.querySelector('.em3d-back:not([hidden])')) return;
        e.stopImmediatePropagation();
        d.close();
        return;
      }
      if (!on()) return;
      if (e.key !== 'Enter' || typing(e) || document.querySelector('.confirm-shade')) return;
      if (e.target instanceof HTMLButtonElement) return; // Enter on a focused button presses it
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
  window.addEventListener('resize', () => d.relayout());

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
  };
}
