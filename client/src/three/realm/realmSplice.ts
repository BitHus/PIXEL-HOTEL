// SG5 on the land. Preview the actual 3D host, since GameAPI.previewSplice reads a room cell.
import { splicePreciousAsk, splicePreview, type GameAPI, type Plant, type SeedId, type SplicePreview } from '@pixel-hotel/shared';

export async function approveRealmSplice(
  plant: Plant,
  seed: SeedId,
  api: Pick<GameAPI, 'getPlayer'>,
  now: () => number,
  current: () => boolean,
  ask: (preview: SplicePreview) => Promise<boolean>,
): Promise<boolean> {
  const player = await api.getPlayer();
  if (!current()) return false;
  const preview = splicePreview(plant, seed, player.splicesFound, now());
  if (!splicePreciousAsk(preview)) return true; // Splice at once (owner 17 Dec); only a precious seed asks. Refusals: realmPlant reports.
  if (!(await ask(preview))) return false;
  return current() && now() < plant.readyAt;
}
