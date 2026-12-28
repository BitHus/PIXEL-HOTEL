// TP2 TROPHIES in 3D: feeds the Book's Trophies tab (ui/bookPanel.ts) from GameAPI getTrophies, takes a ready trophy (claimTrophy) and
// says "Trophy ready" once per set per session (client memory only; the Book dot is the lasting sign). Only built when trophiesOn().
// No rules here: rows and the claim come from the API (shared/src/trophies.ts).
import type { GameAPI, Player, TrophyRow } from '@pixel-hotel/shared';
import type { BookPanel } from '../../ui/bookPanel.ts';
import { TROPHY_REFUSED_TOAST, trophyReadyToast, trophyTakenToast } from '../../ui/bookTrophiesText.ts';
import type { Toast } from '../../ui/toast.ts';
import { loadShowpiece } from '../models/showpieces.ts';

export interface Trophies3d {
  /** The Book's Take button. */
  take(id: string): void;
  /** Set once the Book exists. */
  attach(book: BookPanel): void;
  /** After every player refresh: new rows into the Book, the ready toast; resolves to how many trophies are ready (the Book dot). */
  update(p: Player): Promise<number>;
}

export function createTrophies3d(api: GameAPI, toast: Toast, after: () => Promise<void>): Trophies3d {
  let book: BookPanel | null = null;
  let rows: readonly TrophyRow[] = [];
  /** Trophy ids already ready this session (no toast for them again); the first read only fills it (no toast on load). */
  const announced = new Set<string>();
  let seeded = false;
  let busy = false;
  return {
    take(id) {
      if (busy) return; // a double tap sends one claim
      busy = true;
      const name = rows.find((r) => r.id === id)?.trophyName ?? 'Trophy';
      // After the tap's event is done: the claim and the redraw can finish in microtasks, and a Book redraw while the click still
      // bubbles detaches the Take button, which then reads as a tap outside the panel (seen once in the headless check: the Book closed).
      setTimeout(() => {
        void api
          .claimTrophy(id)
          .then(async (r) => {
            // Not saved: the API's own notice (NOT_TAKEN_NOTICE) is the one message.
            if (r?.ok !== false) toast(r ? trophyTakenToast(name) : TROPHY_REFUSED_TOAST);
            await after();
          })
          .finally(() => {
            busy = false;
          });
      }, 0);
    },
    attach(b) {
      book = b;
    },
    async update(p) {
      rows = await api.getTrophies();
      const realm = (await api.getRealm(0)).realm;
      book?.setTrophies(rows, { player: p, realm });
      const ready = rows.filter((r) => r.state === 'ready');
      for (const r of ready) {
        void loadShowpiece(r.trophy).catch(() => undefined); // its shape is there by the time it is placed
        if (seeded && !announced.has(r.trophy)) toast(trophyReadyToast(r.trophyName));
        announced.add(r.trophy);
      }
      seeded = true;
      return ready.length;
    },
  };
}
