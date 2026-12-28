// SEND OUT (27 Dec 2026): the host puts a visitor out of the own hotel room and keeps them out. A button on the player card and on the
// Online card's people rows, only while the host stands in the own live room; it asks first (ui/confirmBuy.ts). The server decides
// (POST /api/rooms/block by public name), ejects at once and refuses the way back in. 'Kept out' under Your door lists them, each with
// 'Let back in'; nobody kept out = no list at all (calm screen). Stored per account on the server, not in the save. No rules here.
import type { SentOutPlayer } from '@pixel-hotel/shared';
import type { CloudApi } from '../../api/cloudApi.ts';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import { el, textButton } from '../../ui/dom.ts';

export interface SendOutDeps {
  ui: HTMLElement;
  cloud: Pick<CloudApi, 'block' | 'sentOut'>;
  toast(text: string): void;
  /** The host is in the own live room now. */
  ownRoom(): boolean;
  /** The signed-in session (another account = the known names are dropped). */
  session(): string | null;
  /** The people rows must be drawn again. */
  changed(): void;
}

export interface SendOut3d {
  here(): boolean;
  isOut(name: string): boolean;
  /** Asks, then sends the player out. */
  ask(name: string): Promise<void>;
  /** Fills the 'Kept out' box. */
  renderList(box: HTMLElement): Promise<void>;
}

/** The toast of a refusal. An older server knows no public names here (bad_request): the door is the way then. */
export function sendOutErrorText(error: string): string {
  if (error === 'network') return 'No connection to the server. Nothing changed';
  if (error === 'rate_limited') return 'Wait a minute, then try again';
  if (error === 'unauthorized') return 'Sign in first (Menu, Account)';
  if (error === 'not_found') return 'The list has changed. Look again';
  if (error === 'no_player') return 'No player has that name any more';
  return 'That did not work. You can close your door (Menu, Online)';
}

/** The row of one kept-out player. Without a name (an admin reset it) the moment they were sent out tells them apart. */
export function sentOutLabel(p: Pick<SentOutPlayer, 'name' | 'at'>): string {
  if (p.name) return p.name;
  return `No name now, sent out ${new Date(p.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`;
}

export function createSendOut3d(d: SendOutDeps): SendOut3d {
  let known = new Set<string>();
  let knownFor: string | null = null;
  let listBox: HTMLElement | null = null;
  let listAsk = 0;
  const names = (): Set<string> => {
    const s = d.session();
    if (s !== knownFor) {
      knownFor = s;
      known = new Set();
    }
    return known;
  };

  async function ask(name: string): Promise<void> {
    const forSession = d.session();
    const ok = await confirmBuy(d.ui, {
      title: 'Send out?',
      name,
      detail: 'They leave your room now and cannot come back in. You can let them back in later: Menu, Online, Your door.',
      price: null,
      noPrice: true,
      yes: 'Send out',
      risky: true,
    });
    if (!ok || d.session() !== forSession) return;
    const r = await d.cloud.block({ publicName: name, blocked: true });
    if (!r.ok) return d.toast(sendOutErrorText(r.error));
    names().add(name);
    d.toast(`${name} is out and cannot come back in`);
    d.changed();
    if (listBox) void renderList(listBox);
  }

  async function letBack(p: SentOutPlayer): Promise<void> {
    if (!p.name) {
      // Nobody can tell who this is by name: never on one tap.
      const forSession = d.session();
      const ok = await confirmBuy(d.ui, {
        title: 'Let back in?',
        name: sentOutLabel(p),
        detail: 'This player has no public name any more. They can visit your room again.',
        price: null,
        noPrice: true,
        yes: 'Let back in',
        risky: true,
      });
      if (!ok || d.session() !== forSession) return;
    }
    const r = await d.cloud.block({ id: p.id, at: p.at, blocked: false });
    if (!r.ok) {
      d.toast(sendOutErrorText(r.error));
      if (r.error === 'not_found' && listBox) await renderList(listBox);
      return;
    }
    if (p.name) names().delete(p.name);
    d.toast(`${p.name ?? 'That player'} can visit you again`);
    d.changed();
    if (listBox) await renderList(listBox);
  }

  async function renderList(box: HTMLElement): Promise<void> {
    listBox = box;
    const mine = ++listAsk;
    const r = await d.cloud.sentOut();
    if (mine !== listAsk) return;
    box.replaceChildren();
    if (!r.ok) return; // offline or an older server: no list
    const set = names();
    set.clear();
    for (const p of r.value) if (p.name) set.add(p.name);
    d.changed();
    if (r.value.length === 0) return;
    box.append(el('span', 'online-visit-label', `Kept out of your room (${r.value.length}):`));
    for (const p of r.value) {
      const row = el('div', 'online-out-row');
      const back = textButton('Let back in', () => {
        back.disabled = true;
        void letBack(p).finally(() => (back.disabled = false));
      });
      back.setAttribute('aria-label', `Let back in: ${sentOutLabel(p)}`);
      row.append(el('span', 'online-people-name', sentOutLabel(p)), back);
      box.append(row);
    }
  }

  return { here: d.ownRoom, isOut: (name) => names().has(name), ask, renderList };
}
