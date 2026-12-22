// Opening a pack and selling a spare (step BG8): ask first (confirmBuy, in gems), then the parcels the player taps open one by
// one (R21-PW-D, ui/packBoxes.ts; the rolls were decided at Buy), then float what came above the head (BG3 popups, rank colours,
// sparkle) and say in a toast what is new ("New!" with a Wear it button) and what is a spare ("Spare x2"). Rendering and wiring
// only; the rules and the numbers come from the API.

import { RANKS, getClothing, isMaterialId, ownedClothing, type MaterialId, type GameAPI, type PackFind, type PackType, type Rank, type SurpriseTier } from '@pixel-hotel/shared';
import { confirmBuy } from './confirmBuy.ts';
import type { GainPopups } from './gainPopups.ts';
import { pixelIconUrl } from './pixelIcons.ts';
import { gainIconUrl } from './itemIcon.ts';
import { openPackBoxes } from './packBoxes.ts';
import { newMaterials } from './packBoxesPlan.ts';
import { packFacts } from './packsView.ts';
import { packCoverUrl } from './shopArt.ts';
import type { Toast } from './toast.ts';
import { moneyWords } from './moneyWord.ts';

export interface PackFlowDeps {
  ui: HTMLElement;
  api: GameAPI;
  popups: GainPopups;
  toast: Toast;
  /** Puts a piece of clothing on the avatar and refreshes the Avatar panel. */
  wear(clothingId: string): void;
  /** Refresh the bag and offer one of the rolled seeds for the hotbar. */
  offerSeed?(id: MaterialId, message: string): Promise<void>;
  /** Refreshes the bag, the wallet and the panels after the change. */
  refresh(): Promise<void>;
  /** 'See in Book' in the closing row: can the Book show this thing now, and open it there. */
  book?: { has(id: string): boolean; show(id: string): void };
  /** R21-PW-D: the shared surprise opening's sound, one per parcel. */
  sound?(tier: SurpriseTier): void;
  /** The device's 'reduce effects' choice (prefers-reduced-motion is read by the parcels themselves). */
  reduced?(): boolean;
}

/** The rarest rank among the finds (for the burst's colour). */
export function bestRank(finds: readonly PackFind[]): Rank {
  return finds.reduce<Rank>((best, f) => (RANKS.indexOf(f.rank) > RANKS.indexOf(best) ? f.rank : best), 'common');
}

/** The toast for a pack's finds: new pieces (the rarest gets the Wear it button), spares, or just what went in the bag. */
export function packToast(pack: PackType, finds: readonly PackFind[]): { text: string; wear: string | null; seed?: MaterialId } {
  if (pack.pool === 'seeds') {
    const rank = bestRank(finds);
    const seed = finds.find(f => f.kind === 'material' && f.rank === rank);
    if (seed && isMaterialId(seed.id)) {
      const count = finds.filter(f => f.id === seed.id).length;
      return { text: `${finds.length} block seeds in bag. ${seed.name} ×${count}.`, wear: null, seed: seed.id };
    }
  }
  const clothes = finds.filter((f) => f.kind === 'clothing');
  if (clothes.length === 0) return { text: `${pack.name}: ${finds.length} things are in your bag.`, wear: null };
  const fresh = clothes.filter((f) => f.isNew).sort((a, b) => RANKS.indexOf(b.rank) - RANKS.indexOf(a.rank));
  // Several spares of the same piece in one pack say the highest count once.
  const spares = new Map<string, number>();
  for (const f of clothes) if (!f.isNew) spares.set(f.id, Math.max(spares.get(f.id) ?? 0, f.copies));
  const parts: string[] = [];
  if (fresh.length > 0) parts.push(`New! ${fresh.map((f) => f.name).join(', ')}.`);
  for (const [id, copies] of spares) parts.push(`Spare x${copies}: ${getClothing(id)?.name ?? id}.`);
  return { text: parts.join(' '), wear: fresh[0]?.id ?? null };
}

export function createPackFlow(d: PackFlowDeps): { open(pack: PackType): Promise<void> } {
  let busy = false;
  return {
    async open(pack) {
      if (busy) return;
      const player = await d.api.getPlayer();
      const gems = player.wallet.gems;
      const sure = await confirmBuy(d.ui, {
        name: pack.name,
        detail: pack.pool === 'seeds'
          ? `${pack.rolls} random block seeds. Repeats stack in your bag. See the card for odds.`
          : pack.pool === 'blocks' ? `${pack.rolls} random blocks. Repeats stack in your bag. See the card for odds.`
          : `Gives ${pack.rolls} things. The odds are on the card. Duplicates are possible: extra clothes are kept as spares.`,
        price: pack.gemPrice,
        image: packCoverUrl(pack.id) ?? pixelIconUrl('packs'),
        cls: 'buy-sheet buy-sheet-pack',
        gold: gems,
        currency: 'gems',
        // R21-GT-3: the same facts as the pack's own card (rank band, where it goes, what you have).
        facts: packFacts(pack, ownedClothing(player)),
        title: 'Open this pack?',
        yes: 'Open',
      });
      if (!sure) return;
      busy = true;
      try {
        const res = await d.api.openPack(pack.id);
        if (!res) {
          d.toast(`Not enough ${moneyWords()}.`);
          return;
        }
        // Everything is in the bag already; the bag and the wallet are redrawn behind the parcels.
        void d.refresh();
        const book = await openPackBoxes(d.ui, {
          title: pack.name,
          finds: res.finds,
          iconOf: (f) => gainIconUrl(f.id, f.rank),
          newIds: newMaterials(res.finds, player.seen),
          ...(d.book ? { inBook: d.book.has } : {}),
          ...(d.sound ? { sound: d.sound } : {}),
          ...(d.reduced ? { reduced: d.reduced } : {}),
        });
        // The Book takes the screen: no float or toast over it (all of it was named in the row they just left).
        if (book !== null) return d.book?.show(book);
        d.popups.show(res.gains);
        const t = packToast(pack, res.finds);
        if (t.seed && d.offerSeed) {
          await d.offerSeed(t.seed, t.text);
          return;
        }
        const wear = t.wear;
        d.toast(t.text, wear ? { label: 'Wear it', run: () => d.wear(wear) } : undefined);
        await d.refresh();
      } finally {
        busy = false;
      }
    },
  };
}

