// GOLD AS FURNITURE (owner 2 Dec, shared/src/goldFurni.ts): the display pieces of wallet gold, Habbo-like coin furni in our own family look.
// Small pieces (coins on a little stand, the coin bag, the ingot) sit anywhere on a bar or table top; the gold stack and the vault chest
// stand on the floor. The models: models/treasureCraft.ts (sheet goud1) and rewardCraft.ts; every metal is the shared shine.
import type { Build } from './common.ts';
import { vaultChestCraft } from './rewardCraft.ts';
import { coinBagCraft, coinStandCraft, goldBarCraft, goldStackCraft } from './treasureCraft.ts';

export const GOLD_MODELS: Record<string, Build> = {
  coin_bronze: (g) => coinStandCraft(g, 'bronzeLit', 'bronze', 0.185),
  coin_silver: (g) => coinStandCraft(g, 'silverLit', 'silver', 0.195),
  coin_gold: (g) => coinStandCraft(g, 'goldBright', 'goldLit', 0.205),
  coin_bag: (g) => coinBagCraft(g),
  gold_ingot: (g) => goldBarCraft(g),
  gold_stack: goldStackCraft,
  vault_chest: (g) => vaultChestCraft(g),
};
